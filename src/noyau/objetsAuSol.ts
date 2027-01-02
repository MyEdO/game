/**
 * LES OBJETS AU SOL (#3741, #3744) : un objet qu'un porteur pose, ou qu'un combattant lâche (`crochetDuSol`), devient un
 * décor de la scène vivante, à sa case, et ce qu'il est (l'objet, puis le contenu de son contenant, uids et état intacts)
 * vit dans `Jeu.objetsAuSol`, par l'id de ce décor (`deposerAuSol`, seul écrivain). Le ramasser le remet sur un combattant
 * et retire le décor par le funnel des retraits (`removeEntity`), qui retire l'entrée. Le décor survit au départ de la
 * scène comme toute entité changée en jeu (`SceneMutation.entitesChangees`) ; il s'offre à ramasser par `actionsDe`.
 */
import { gacherLaVisee } from './visee';
import { estIncessible } from '../engine/gages';
import type { EntreeDuJournal, SourceDuFait } from '../engine/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import type { Combatant, ItemInstance } from '../engine/types';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { joueLObjetVise } from '../engine/faitsDOp';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { allongeDeLaPrise } from '../engine/items/reception';
import { itemLabel } from '../engine/items/don';
import { lacherLaTenue } from '../engine/items/lacher';
import { refusDOter } from '../engine/items/mecanisme';
import { poserLInventaire } from '../engine/items/pose';
import { entreeDeFait, type Applique } from '../engine/faits';
import { receveurDuLot, refusDEquiperLHomme, refusDePrendreALHomme, type EtatDesRangs } from './lieutenants';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { SceneEntity } from './monde/scene';
import type { Pt } from './monde/path';
import { refusDInventaire } from './verrousDeFiche';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { refuserGeste } from './refusVisible';
import { mettreAPart, objetsDuPorteur, lotDeLObjet, patchDuTransfert, porteurDeLObjet, porteurLocalise, resolveCarrier, type Carrier } from './monde/carrier';
import { possessionLabel } from '../engine/possession';
import { aPorteeDe } from './monde/exploreNav';
import { acteursEnJeu, meneurDuMonde } from './monde/combatants';
import { decorInapercu } from './visionDuGroupe';
import { removeEntity } from './combatPlacement';
import { etatDeLaBarre } from './actionRegistry';
import { refusHorsDAction } from './refusDuTour';
import { entiteDAction, ev, evLines, journaliser, prolonger } from './combatLog';
import { bouclierDuBinome } from './combat/surnombre';
import { bus, EVT } from './bus';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import type { NomDeDonnee } from '../i18n/playerText';

/** Le décor qui montre un objet posé au sol : le petit sac du catalogue des décors (`props.json`), non bloquant. */
const DECOR_DE_L_OBJET_AU_SOL = 'bourse';

/** Le nom d'un porteur. */
export const nomDuPorteur = (c: Carrier, cat: Catalogue = catalogueDuProcessus()): NomDeDonnee => (c.nature === 'heros' ? nomDe(c.hero) : dataLabel(possessionLabel(c.possession, cat)));

/** Pourquoi l'objet `uid` ne se pose pas au sol hors combat, `null` s'il se pose : en combat, l'inventaire de la fiche
 *  est fermé (`refusDInventaire`) ; personne ne le porte ; aucune scène ; son porteur n'est pas en scène : ni un héros engagé au
 *  groupe, ni une possession qui le suit (`porteurLocalise`, MyEdO/game#5251, MyEdO/game#5474) ; une arme
 *  conjurée, qui ne vit que le temps de son Sort, ne quitte pas son lanceur, ni l'équipement d'un franc-tireur le sien
 *  (`estIncessible`), ni son bien un homme de main (`refusDePrendreALHomme`) ; une pièce que son mécanisme retient (`refusDOter`). */
export function refusDePoser(s: Pick<Jeu, 'battle' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'possessions' | 'scene'> & Partial<CatalogueDeLaPartie>, uid: string): RaisonDuRefus | null {
  const verrou = refusDInventaire(s);
  if (verrou) return verrou;
  const porteurId = porteurDeLObjet(s, uid);
  const porteur = porteurId ? resolveCarrier(s, porteurId) : undefined;
  if (!porteur) return { motif: 'objetSansPorteur' };
  const objet = objetsDuPorteur(porteur).find((i) => i.uid === uid)!;
  const cat = catalogueDu(s);
  if (!s.scene) return { motif: 'poserSansScene', objet: dataLabel(itemLabel(objet, cat)) };
  const engage = s.party.some((h) => h.id === (porteur.nature === 'heros' ? porteur.hero.id : porteur.possession.ownerId));
  if (porteurLocalise(s, porteur).location?.kind !== 'avec' || !engage) return { motif: 'poserHorsDuGroupe', porteur: nomDuPorteur(porteur, cat), objet: dataLabel(itemLabel(objet, cat)) };
  if (objet.conjured) return { motif: 'poserConjure', objet: dataLabel(itemLabel(objet, cat)) };
  if (porteur.nature === 'heros' && estIncessible(porteur.hero, objet, cat)) return { motif: 'objetIncessible', objet: dataLabel(itemLabel(objet, cat)) };
  return (porteur.nature === 'heros' ? refusDePrendreALHomme(s, porteur.hero, lotDeLObjet(porteur.hero.items ?? [], uid)) : null) ?? refusDOter(objet, cat);
}

/** Pourquoi l'objet `uid` ne se pose pas au sol en combat, la barre ouverte à l'actif `actif`, `null` s'il se pose : l'actif
 *  est hors de combat (LDB 16 l.113) ; il n'est pas à lui ; une arme conjurée ; l'équipement d'un franc-tireur (`estIncessible`), le bien d'un homme de main (`refusDePrendreALHomme`) ; une pièce que son mécanisme
 *  retient (`refusDOter`). */
function refusDePoserEnCombat(s: Jeu & CatalogueDeLaPartie, actif: Combatant, uid: string): RaisonDuRefus | null {
  const cat = s.catalogue;
  const horsDeCombat = refusHorsDAction(actif, cat);
  if (horsDeCombat) return horsDeCombat;
  const objet = (actif.items ?? []).find((i) => i.uid === uid);
  if (!objet) return { motif: 'poserHorsDuTour', qui: nomDe(actif) };
  if (objet.conjured) return { motif: 'poserConjure', objet: dataLabel(itemLabel(objet, cat)) };
  if (estIncessible(actif, objet, cat)) return { motif: 'objetIncessible', objet: dataLabel(itemLabel(objet, cat)) };
  return refusDePrendreALHomme(s, actif, lotDeLObjet(actif.items ?? [], uid)) ?? refusDOter(objet, cat);
}

/** Fait naître à la case `pos` le décor qui montre le lot `lot` (son objet en tête, nommé par lui) et l'y range dans
 *  `objetsAuSol` : seul écrivain d'un objet au sol. */
export function deposerAuSol(get: Get, set: Set, lot: ItemInstance[], pos: Pt): void {
  const { catalogue, forgerUnId } = get();
  const decor: SceneEntity = { id: forgerUnId('depot-au-sol'), kind: 'prop', decor: { id: DECOR_DE_L_OBJET_AU_SOL }, label: itemLabel(lot[0], catalogue), pos: { x: pos.x, y: pos.y }, ...(pos.z ? { z: pos.z } : {}) };
  set((e) => ({ scene: { ...e.scene!, entities: [...e.scene!.entities, decor] }, objetsAuSol: { ...e.objetsAuSol, [decor.id]: lot } }));
  bus.emit(EVT.SCENE_DIRTY);
}

/** L'objet déséquipé et sorti de son contenant. */
const libre = (objet: ItemInstance): ItemInstance => ({ ...objet, equipped: false, inside: undefined });

/** Sort l'objet `uid` et le contenu de son contenant (`lotDeLObjet`) des objets `objets` du porteur `porteurId`
 *  (`patchDuTransfert`, armes re-dérivées), l'objet déséquipé et libre, et les dépose à la case `pos` (`deposerAuSol`).
 *  Rend les faits du dépôt, sous `source`. */
function deposerDuPorteur(get: Get, set: Set, porteurId: string, objets: readonly ItemInstance[], uid: string, pos: Pt, source?: SourceDuFait): EntreeDuJournal[] {
  const [objet, ...contenu] = lotDeLObjet(objets, uid);
  const lot: ItemInstance[] = [libre(objet), ...contenu.map((i) => ({ ...i, equipped: false }))];
  const { patch, faits, lots: [quitte] } = patchDuTransfert(get(), [{ de: porteurId, lot }], get().catalogue, source);
  set(patch);
  deposerAuSol(get, set, quitte, pos);
  return faits;
}

/** Le combattant `c` lâche à la case `pos` l'objet `uid` et le contenu de son contenant (`deposerDuPorteur`). */
export const lacherDuPorteur = (get: Get, set: Set, c: Combatant, uid: string, pos: Pt): EntreeDuJournal[] =>
  deposerDuPorteur(get, set, c.id, c.items ?? [], uid, pos);

/** Pose au sol l'objet `uid` et le contenu de son contenant (`deposerDuPorteur`). Hors combat, à la case du groupe ; en
 *  combat, à celle de l'actif qui le porte, Action gratuite (`depot` de `actions.json`). `unites` : d'un paquet, ce qui s'en pose
 *  hors combat (`mettreAPart`). */
export function poserLObjet(get: Get, set: Set, uid: string, unites?: number): void {
  const s = get();
  const barre = etatDeLaBarre(s);
  if (s.battle && barre.forme !== 'ouverte') return void refuserGeste(get, set, barre.raison);
  const actif = barre.forme === 'ouverte' ? barre.active : undefined;
  const refus = s.battle ? refusDePoserEnCombat(s, actif!, uid) : refusDePoser(s, uid);
  if (refus) return void refuserGeste(get, set, refus);
  const porteur: Carrier = actif ? { nature: 'heros', hero: actif } : resolveCarrier(s, porteurDeLObjet(s, uid)!)!;
  const porteurId = porteur.nature === 'heros' ? porteur.hero.id : porteur.possession.uid;
  gacherLaVisee(s.battle, actif, 'autre', s.catalogue);
  const part = actif ? uid : mettreAPart(get, set, porteurId, uid, unites);
  const faits = deposerDuPorteur(get, set, porteurId, objetsDuPorteur(actif ? porteur : resolveCarrier(get(), porteurId)!), part, actif?.pos ?? s.partyPos, { entite: entiteDAction('depot')! });
  journaliser(get, set, faits, 'objet', { actorId: porteurId, entite: actif ? entiteDAction('depot') : undefined });
}

/** Dépose seul à la case `pos`, libre, l'objet `objet` qui a déjà quitté son porteur (`laisserTomber`). */
export function lacherAuSol(get: Get, set: Set, objet: ItemInstance, pos: Pt): void {
  deposerAuSol(get, set, [libre(objet)], pos);
}

/** Le crochet d'`applyOps` qui dépose au sol, à la case du combattant, l'objet qu'il lâche (`OpsCtx.onLacher`, op
 *  `disarm`) : l'objet a déjà quitté le combattant que l'op mute en place, la copie de combat qui fait foi. Un
 *  assaillant sans case (`serieSubie`, `spawnEnemy`) n'a pas de sol où le déposer. Il porte le résolveur des objets du
 *  narratif (`objetDuNarratif`), qui dit l'arme fixée à la main, comme `armeADesarmer`. ADE II 12 l.93 */
export function crochetDuSol(get: Get, set: Set): Required<Pick<OpsCtx, 'onLacher' | 'resolveTrapping'>> {
  return {
    onLacher: (porteur: Combatant, objet: ItemInstance) => { if (porteur.pos) lacherAuSol(get, set, objet, porteur.pos); },
    resolveTrapping: objetDuNarratif(get().campaignNarratif, get().catalogue),
  };
}

/** `c` lâche au sol, à sa case, le bouclier du binôme qu'il tient (`bouclierDuBinome`), et le journal le dit.
 *  ZI 44 l.53 ; #4202 */
export function lacherLeBouclierDuBinome(get: Get, set: Set, c: Combatant): void {
  const jeu = get();
  const bouclier = jeu.battle ? bouclierDuBinome(jeu.scene, jeu.battle.combatants, c, jeu.catalogue) : undefined;
  if (!bouclier || !c.weapons.includes(bouclier)) return;
  const chute: Applique = [];
  const fait = lacherLaTenue(c, bouclier, jeu.forgerUnId, crochetDuSol(get, set).onLacher, chute, jeu.catalogue);
  const b = get().battle!;
  b.log = prolonger(get(), b.log, [ev('fuite', entreeDeFait(c, fait), c.id), ...evLines(chute, 'etat', c.id)]);
}

/** Remet le lot du décor `entityId` au combattant `receveurId` (`patchDuTransfert` : une Bourse rejoint la sienne) et
 *  retire le décor (`removeEntity`, qui retire son entrée d'`objetsAuSol`). Rend les faits du ramassage. */
export function ramasserDuSol(get: Get, set: Set, entityId: string, receveurId: string): EntreeDuJournal[] {
  const { catalogue, objetsAuSol } = get();
  const { patch, faits } = patchDuTransfert(get(), [{ vers: receveurId, lot: objetsAuSol[entityId].map(({ lachePar: _lache, ...i }) => i) }], catalogue, { entite: entiteDAction('ramassage')! });
  set(patch);
  removeEntity(get, set, entityId);
  return faits;
}

/** Les objets que le groupe n'a plus en main : ceux qui gisent au sol de la scène, et ceux que tient un autre et qui viennent d'un des siens
 *  (`ItemInstance.provenance`), chacun à sa case. VDM 45 l.207 */
export function objetsPerdus(s: Partial<Pick<Jeu, 'objetsAuSol'>> & Pick<Jeu, 'scene' | 'party'> & Parameters<typeof acteursEnJeu>[0]): { id: string; label: string; pos?: Pt }[] {
  const cat = catalogueDu(s), siens = new Set(s.party.map((h) => h.id));
  const entree = (it: ItemInstance, pos: Pt | undefined) => ({ id: it.uid, label: itemLabel(it, cat), pos });
  return [
    ...(s.scene?.entities ?? []).flatMap((e) => (s.objetsAuSol?.[e.id] ?? []).map((it) => entree(it, e.pos))),
    ...acteursEnJeu(s).filter((c) => !siens.has(c.id)).flatMap((c) => (c.items ?? []).filter((it) => it.provenance !== undefined && siens.has(it.provenance)).map((it) => entree(it, c.pos))),
  ];
}

/** `c` les mains vides, pour seules possessions le lot `lot`. */
export const porteurDuLot = (c: Combatant, lot: readonly ItemInstance[]): Combatant => ({ ...c, weapons: [], loadouts: [], items: structuredClone([...lot]) });

/** Joue `ops` sur `c` (`applyOps`) : celles qui jouent un objet en jeu posé au sol (`joueLObjetVise`), sur son lot, qui y reste ; un
 *  objet qui quitte le monde passe d'abord, avec son lot, aux possessions de `c`, qui l'en retirera. #6255 */
export function appliquerJusquAuSol(get: Get, set: Set, c: Combatant, ops: GameOp[], ctx: OpsCtx): Applique {
  const uids = [ctx.objet ?? []].flat();
  const [decor, lot] = Object.entries(get().objetsAuSol).find(([, l]) => l.some((i) => uids.includes(i.uid))) ?? [];
  if (decor === undefined || !lot) return applyOps(c, ops, ctx);
  if (ops.some((o) => o.op === 'horsDuMonde')) {
    poserLInventaire(c, [...(c.items ?? []), ...structuredClone(lot)]);
    removeEntity(get, set, decor);
    return applyOps(c, ops, ctx);
  }
  const auSol = porteurDuLot(c, lot);
  const lignes = [...applyOps(auSol, ops.filter(joueLObjetVise), ctx), ...applyOps(c, ops.filter((o) => !joueLObjetVise(o)), ctx)];
  set((e) => ({ objetsAuSol: { ...e.objetsAuSol, [decor]: [...auSol.items ?? []] } }));
  return lignes;
}

/** Le groupe atteint-il l'entité `ent` : à sa portée (`aPorteeDe`), ou à celle de la plus longue main des siens (`allongeDeLaPrise`), pour ce
 *  que pèse l'objet qu'elle garde au sol ; jamais un décor inaperçu (`decorInapercu`). DSLF 018 l.23 */
export const aPorteeDuGroupe = (s: Pick<Jeu, 'scene' | 'objetsAuSol' | 'partyPos' | 'party'> & Partial<CatalogueDeLaPartie>, ent: SceneEntity): boolean =>
  !decorInapercu(s, ent) && aPorteeDe(s.scene, s.partyPos, ent, catalogueDu(s), Math.max(0, ...s.party.map((h) => allongeDeLaPrise(h, s.objetsAuSol[ent.id]?.[0].enc ?? 0, catalogueDu(s)))));

/** Pourquoi `receveurId` (le meneur sans lui) ne ramasse pas hors combat l'objet `key` du décor `entityId`, `null` s'il le
 *  ramasse : le décor ne montre pas cet objet posé au sol (un décor authoré se fouille, `jouerAction`) ; le groupe n'est
 *  pas à sa portée (`aPorteeDuGroupe`) ; le receveur n'est pas un héros du groupe, ou
 *  un homme de main s'équipe seul (`refusDEquiperLHomme`). */
export function refusDeRamasserHorsCombat(s: Pick<Jeu, 'scene' | 'objetsAuSol' | 'partyPos'> & EtatDesRangs & CatalogueDeLaPartie, entityId: string, key: string, receveurId: string | undefined): RaisonDuRefus | null {
  const ent = s.scene?.entities.find((e) => e.id === entityId);
  if (!ent || decorInapercu(s, ent) || s.objetsAuSol[entityId]?.[0]?.uid !== key) return { motif: 'ramasserInconnu' };
  if (!aPorteeDuGroupe(s, ent)) return { motif: 'ramasserHorsDePortee', objet: dataLabel(itemLabel(s.objetsAuSol[entityId][0], s.catalogue)) };
  const receveur = s.party.find((h) => h.id === receveurId);
  return receveur ? refusDEquiperLHomme(s, receveur, s.objetsAuSol[entityId]) : { motif: 'ramasserSansHeros' };
}

/** Ramasse hors combat l'objet `key` posé au sol du décor `entityId` : le héros `heroId` le reçoit ; sans lui, le meneur, ou
 *  le premier du groupe qui le peut (`receveurDuLot`). */
export function ramasserHorsCombat(get: Get, set: Set, entityId: string, key: string, heroId?: string): void {
  const meneur = meneurDuMonde(get(), get().catalogue);
  const receveurId = heroId ?? (meneur && receveurDuLot(get(), [meneur, ...get().party], get().objetsAuSol[entityId] ?? [])?.id);
  const refus = refusDeRamasserHorsCombat(get(), entityId, key, receveurId);
  if (refus) return void refuserGeste(get, set, refus);
  get().ecrireAuJournal(ramasserDuSol(get, set, entityId, receveurId!));
}
