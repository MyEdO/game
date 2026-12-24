/**
 * L'état de l'intermède en cours que ses ops écrivent : les MODIFICATEURS de la période (ops d'intermède,
 * `estOpDIntermede`), et le budget d'Activités, dépensé par un point unique. LDB 22 ; LDB 23 l.5 ; ADE II 8 l.65
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import { estOpDePeriodeDeLEntreprise, gelerOpsCtx, type GameOp, type OpDIntermede, type OpsCtx } from '../engine/ops';
import { activityById, objetDeLOuvrage, type ActivityDef } from '../engine/activities';
import type { InterludeHeroState, LotDeCloture } from './interludeFlow';
import { activitesNettes, coutDeLActivite, modificateursDeLActivite, offreDe, ouvrageEnCours, rangeeDuModificateur } from './verdictsDInterlude';
import { nomDe, nomOuAbsence } from '../engine/nom';
import {
  entreeDeFait,
  faitDArgent,
  faitDObjet,
  faitDePossession,
  nomDeSource,
  objetPossede,
  sourceDuLot,
} from '../engine/faits';
import { entreeDeDonnee, entreeDeRefus, type EntreeDuJournal, type RaisonDuRefus, type SourceDuFait } from '../engine/journal';
import { rangeesNommees } from '../data/effectTables';
import {
  objetLePlusPrecieux,
  objetTenu,
  prisesEntieres,
  recevoirLObjet,
  recomputeLoadout,
  retirerLesUnites,
  unitesDeLObjet,
} from '../engine/items';
import { extendedTestStep } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { degatsSubis, isRepairable, remettreEnEtat } from '../engine/repair';
import type { Combatant, EffectSource, ItemInstance, OuvrageEnCours } from '../engine/types';
import type { CommandeDOuvrage, ObjetEnJeu, PorteurDuFlow } from './pendings';
import { dataLabel } from '../data';
import { possessionLabel } from '../engine/possession';
import { animauxDuHeros } from './dressageDInterlude';
import { actorStatus } from '../engine/social';
import { fromBrass, toBrass, toMoney } from '../engine/money';
import { genreDArtefactDe } from '../engine/qualities/craftEconomy';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { qualitesDuMultiensemble } from '../data/schemas/catalogue/objets';
import { campOf } from '../engine/relations';
import { garanti } from '../lib/garanti';
import { dosesEnPlusDeLOuvrage } from '../engine/combatFeatures/dispatch';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { conditionCtxDe, creditBourse, faitsDuMouvement } from './bourseFlow';
import { acquitterLaFaveur, courtiserUnMecene, refusDeCourtiserUnMecene } from './favorFlow';
import { faveursDuesDe } from '../engine/favor';
import { pushReveal } from './combatEffects';
import { applyOpsDeLActivite } from './activityIssue';
import { ecrireLesPorteurs, porteurDeLObjet } from './monde/carrier';
import { ecrireActeur } from './monde/combatants';
import { herosDeLInterlude, membreParId } from './compagnies';
import { pushStep, type CascadeApplier } from './cascade';
import type { CascadeStep } from './pendings';
import { choiceStep } from './rollSeam';
import { dansLaRegion, lieuDuGroupe, ouSeTient, regionDe, type Region } from './worldMap';
import {
  avecLEntreprise, ecrireLesEntreprises, entrepriseAvecEffet, entrepriseDe, entrepriseDuHeros, entrepriseRemboursee, sorteDeLEntreprise, sourceLaPlusPrise,
  type EtatDesEntreprises, type IdDeSource,
} from './entreprises';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { IdDeRegion } from '../lib/idDeLieu';
import { leverLesMarques } from './marques';
import { t } from '../i18n';

/** Les ops d'intermède qui MODULENT la période (toutes, sauf celles jouées sur-le-champ : la planque pillée, les
 *  Activités du groupe, l'argent par Échelon, l'objet amélioré, la Faveur acquise, la Faveur acquittée, l'expédition financée, l'ouvrage
 *  commandé, retardé, perdu ou avancé et la dette remboursée). */
type OpModulante = Exclude<OpDIntermede, { op: 'planquePillee' | 'activitesDuGroupe' | 'argentParEchelon' | 'reparerUnObjet' | 'faveurAcquise' | 'faveurAcquittee' | 'modificateurDuMarche' | 'financerUneExpedition' | 'retarderLOuvrage' | 'recommencerLOuvrage' | 'avancerLOuvrage' | 'commanderUnOuvrage' | 'rembourser' }>;

type OpDuMarcheDIntermede = Extract<OpDIntermede, { op: 'modificateurDuMarche' }>;

/** CRB 046 l.5, l.89 ; LDB 22 l.64 */
export type ModificateurDuMarcheDIntermede = Pick<OpDuMarcheDIntermede, 'prixDesAlimentsPct' | 'prixDesMateriauxPct' | 'disponibiliteNonExotique'> & {
  source: string;
  region?: IdDeRegion;
};

/** L'état que lisent les modificateurs du marché. */
export type EtatDuMarche = Parameters<typeof ouSeTient>[0] & Pick<Jeu, 'worldMap' | 'modificateursDuMarcheDIntermede'>;

/** Où se lit un prix du marché : la région où il se tient, `undefined` hors de toute région. */
type PositionDuMarche = { region: Region | undefined };

/** La région où se tient le groupe (`ouSeTient`, `regionDe`). MyEdO/game#5490 */
export const regionOuSeTientLeGroupe = (s: EtatDuMarche): Region | undefined => regionDe(s.worldMap, ouSeTient(s));

/** Un modificateur de la période : l'op d'intermède qui l'a posé, sans sa portée (`groupe` dit où il s'écrit), la
 *  rangée du Tableau des Événements qui l'a tirée (`source`, id stable) ou, sans elle, le libellé de son lot (`label`), et la Source de l'Entreprise qu'il vise, résolue
 *  quand il se pose (`sourceId`, de `sourceVisee`). ADE3 09 l.35 */
export type ModificateurDIntermede = (OpModulante extends infer O ? O extends unknown ? Omit<O, 'groupe'> : never : never) & { source?: string; label?: string; sourceId?: IdDeSource };

/** Le modificateur `m` posé pour l'Entreprise de l'établissement `ref`, la Source qu'il vise résolue : la plus prise
 *  (`sourceLaPlusPrise`) sous `sourceVisee` `laPlusPrise`, ou la Source nommée. ADE3 09 l.35 ; ADE3 19 l.29 ; valeur maison (M22, #5481) */
function viseeDe(s: EtatDesEntreprises, ref: RefDeLieu | undefined, m: ModificateurDIntermede): ModificateurDIntermede {
  const visee = 'sourceVisee' in m ? m.sourceVisee : undefined;
  const sourceId = !ref || visee === undefined ? undefined : visee === 'laPlusPrise' ? sourceLaPlusPrise(s, ref)?.id : visee.id;
  return sourceId === undefined ? m : { ...m, sourceId };
}

/** L'op `o` se pose-t-elle sur l'Entreprise du héros plutôt que sur lui : un effet de la période de l'Entreprise
 *  (`estOpDePeriodeDeLEntreprise`), ou une op étendue à tous ses investisseurs (`investisseurs`). ADE3 09 l.15, l.35 */
const surLEntreprise = (o: OpModulante): boolean => estOpDePeriodeDeLEntreprise(o) || ('investisseurs' in o && o.investisseurs === true);

/** Pose le modificateur `m` de l'op `o` sur l'Entreprise de chacun des héros `heroIds`, une fois par Entreprise et par
 *  rangée `source`, jusqu'à la clôture de l'interlude, ou jusqu'à l'ouverture du suivant sous `pourLaProchaineAventure`
 *  `jusquALaFin`. ADE3 09 l.15, l.35, l.115, l.135 */
function poserSurLEntreprise(get: Get, set: Set, o: OpModulante, m: ModificateurDIntermede, heroIds: readonly string[]): void {
  const jusqua = 'pourLaProchaineAventure' in o && o.pourLaProchaineAventure === 'jusquALaFin' ? 'aventure' : 'cloture';
  const refs = new Map(heroIds.flatMap((id) => {
    const ref = entrepriseDuHeros(get(), id);
    return ref ? [[cleDuNoeud(ref), ref] as const] : [];
  }));
  for (const ref of refs.values()) {
    const deja = m.source !== undefined && (entrepriseDe(get(), ref)?.periode ?? []).some((x) => x.op.op === m.op && x.op.source === m.source);
    if (!deja) ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseAvecEffet(e, { op: viseeDe(get(), ref, m), jusqua })));
  }
}

/** Le refus PUR de l'op d'intermède `o` sur l'état `s` : la Faveur due au mécène du lieu (`refusDeCourtiserUnMecene`) ;
 *  `null` : elle se joue. Lustria 86 l.38 */
export const refusDeLOpDIntermede = (s: Jeu, o: OpDIntermede): RaisonDuRefus | null =>
  (o.op === 'faveurAcquise' && o.mecene ? refusDeCourtiserUnMecene(s) : null);

/** Joue l'op d'intermède `o` pour les héros `heroIds` : un modificateur posé sur chacun, ou sur le groupe (`groupe`,
 *  la vérification de faillite), une fois par rangée source ; la planque pillée vide sur-le-champ les planques des
 *  héros ; l'expédition financée attend l'interlude suivant, l'ouvrage commandé son échéance ; l'objet en jeu `objet` est retardé ou perdu ; l'ouvrage `ouvrage` de l'Activité `activite` avance ; la Faveur acquise est gagnée de la rangée `source`, ou due à un notable, à un membre d'une carrière ou au mécène du lieu du groupe ; la Faveur rappelée
 *  est acquittée ; l'interdit de Revenus `auLieu` tient au héros (`interdireLesRevenusIci`) ; la dette de l'Entreprise du héros est remboursée. Rend les lignes du journal. Hors intermède, l'op n'a
 *  pas d'objet : elle crie. LDB 22 l.5, l.12, l.107, l.111 ; CRB 047 l.85 ; Lustria 86 l.38 ; Lustria 87 l.31, l.83 ;
 *  Lustria 88 l.76-78 ; ADE3 07 l.15 ; ADE II 04 l.79-83, l.111-115 ; DPG 33 l.49 ; Salzenmund 71 l.96 */
export function jouerLOpDIntermede(get: Get, set: Set, o: OpDIntermede, heroIds: readonly string[], { source, label, objet, ouvrage, activite }: Pick<PorteurDuFlow, 'source' | 'objet' | 'ouvrage' | 'activite'> & { label?: string } = {}): EntreeDuJournal[] {
  const itl = get().interlude;
  if (!itl) throw new Error(t('if.opHorsIntermede'));
  if (o.op === 'modificateurDuMarche') {
    const rangee = garanti(source, o.op, 'rangée du marché');
    return poserLeModificateurDuMarche(get, set, o, rangee);
  }
  if (o.op === 'planquePillee') return pillerLesPlanques(get, set, heroIds, o.objetSousLeButin, sourceDuLot({ label }));
  if (o.op === 'argentParEchelon') return heroIds.flatMap((id) => verserSelonLEchelon(get, set, id, o, sourceDuLot({ label })));
  if (o.op === 'reparerUnObjet') return heroIds.flatMap((id) => choisirUnObjet(get, set, id, o));
  if (o.op === 'activitesDuGroupe') return depenserParLeGroupe(get, set, o.n, heroIds, sourceDuLot({ label }));
  if (o.op === 'faveurAcquise' && o.mecene) {
    for (const id of heroIds) courtiserUnMecene(get, set, id, o.level);
    return [];
  }
  if (o.op === 'faveurAcquise') {
    const deQui = nomDeSource({ label: rangeesNommees().find((r) => r.rangee.id === source)?.rangee.label ?? label });
    const ici = lieuDuGroupe(get());
    const carriere = o.envers && refLabel('careers', o.envers, undefined, get().catalogue);
    // Lustria 87 l.31 ; LDB 23 l.100
    const creancier = carriere !== undefined ? (ici ? t('favor.carriere.owedTo', { carriere, lieu: ici.label }) : carriere)
      : o.sens === 'due' && ici ? t('favor.notable.owedTo', { lieu: ici.label }) : deQui;
    for (const id of heroIds) get().accorderLaFaveur(id, o.level, creancier, deQui, o.sens ?? 'acquise');
    return [];
  }
  if (o.op === 'faveurAcquittee') return heroIds.flatMap((id) => rappelerLaDette(get, set, o, id));
  if (o.op === 'financerUneExpedition') {
    financerUneExpedition(get, set, o, heroIds);
    return [];
  }
  if (o.op === 'commanderUnOuvrage') return commanderUnOuvrage(get, set, o, heroIds);
  if (o.op === 'retarderLOuvrage' || o.op === 'recommencerLOuvrage') {
    const enJeu = garanti(objet, o.op, 'objet en jeu');
    return heroIds.flatMap((id) => reprendreLOuvrage(get, set, id, enJeu, o, sourceDuLot({ label })));
  }
  if (o.op === 'avancerLOuvrage') return heroIds.flatMap((id) => avancerLOuvrage(get, set, id, garanti(ouvrage, o.op, 'ouvrage du Flow'), o, activite));
  if (o.op === 'rembourser') return heroIds.flatMap((id) => rembourserLaDette(get, set, o, id));
  if (o.op === 'activiteOfferte' && o.auFamilier) return heroIds.map((id) => offrirAuFamilier(get, set, id, source));
  if (o.op === 'revenusInterdits' && o.auLieu) {
    interdireLesRevenusIci(get, set, heroIds);
    return [];
  }
  if (o.op === 'activitesDIntermede' && itl.phase !== 'tirage') return varierLesActivites(get, set, o, heroIds, label);
  const { groupe, ...op } = { groupe: undefined, ...o };
  const pose = structuredClone({ ...op, ...(source ? { source } : {}) }) as ModificateurDIntermede; // #2097
  const m: ModificateurDIntermede = label === undefined || rangeeDuModificateur(pose, get().catalogue) ? pose : { ...pose, label };
  if (surLEntreprise(o)) {
    poserSurLEntreprise(get, set, o, m, heroIds);
    return [];
  }
  if (groupe || o.op === 'failliteBancaire') {
    const deGroupe = itl.modificateurs ?? [];
    if (!source || !deGroupe.some((x) => x.op === m.op && x.source === source)) set({ interlude: { ...itl, modificateurs: [...deGroupe, m] } });
    return [];
  }
  const perHero = { ...itl.perHero };
  for (const id of heroIds) if (perHero[id]) perHero[id] = { ...perHero[id], modificateurs: [...(perHero[id].modificateurs ?? []), viseeDe(get(), entrepriseDuHeros(get(), id), m)] };
  set({ interlude: { ...itl, perHero } });
  return [];
}

/** Offre au familier que vise la composition du héros `heroId` une des Activités de son espèce (`activitesDuFamilier`), sans
 *  budget, jusqu'à la clôture ; rend l'entrée du journal qui le dit. VDM 02 l.783-790 */
function offrirAuFamilier(get: Get, set: Set, heroId: string, source: string | undefined): EntreeDuJournal {
  const s = get();
  const itl = garanti(s.interlude, heroId, 'interlude ouvert');
  const uid = garanti(itl.perHero[heroId]?.composition?.cibles.animalUid, heroId, 'familier visé par la composition');
  const familier = garanti(animauxDuHeros(s, { id: heroId }, { auFamilier: true }).find((p) => p.uid === uid), uid, 'familier du héros');
  const espece = garanti(entreeDe('species', familier.corps?.species, s.catalogue), uid, 'espèce du familier');
  const activites = garanti(espece.activitesDuFamilier, uid, 'Activités de l’espèce');
  const st = itl.perHero[uid] ?? { left: 0, granted: 0, revenueBrass: 0 };
  const offre: ModificateurDIntermede = { op: 'activiteOfferte', activites: [...activites], ...(source ? { source } : {}) };
  set({ interlude: { ...itl, perHero: { ...itl.perHero, [uid]: { ...st, modificateurs: [...(st.modificateurs ?? []), offre] } } } });
  return entreeDeDonnee({ category: 'species', id: espece.id }, { nature: 'activiteOfferteAuFamilier', nom: dataLabel(possessionLabel(familier, s.catalogue)), activites: [...activites] });
}

/** Interdit à chaque héros `heroIds` ses Revenus dans la ville du lieu où se tient le groupe
 *  (`Combatant.revenusInterditsAux`) ; sans objet hors d'un lieu. Salzenmund 71 l.96 */
function interdireLesRevenusIci(get: Get, set: Set, heroIds: readonly string[]): void {
  const ici = lieuDuGroupe(get())?.id;
  if (ici === undefined) return;
  set(ecrireActeur(get(), heroIds, (h) => ({ ...h, revenusInterditsAux: [...(h.revenusInterditsAux ?? []).filter((x) => x !== ici), ici] })));
}

/** Chaque héros `heroIds` finance l'expédition `o`, en attente jusqu'à l'ouverture de l'interlude suivant
 *  (`pendingOrders`), sa mise figée par la composition de l'Activité. Lustria 88 l.76-78 */
function financerUneExpedition(get: Get, set: Set, o: Extract<OpDIntermede, { op: 'financerUneExpedition' }>, heroIds: readonly string[]): void {
  const mise = garanti(o.mise, o.op, 'mise posée par la composition (`flowDeLActivite`)');
  set({ pendingOrders: [...get().pendingOrders, ...heroIds.map((heroId) => ({ genre: 'expedition' as const, heroId, table: o.table.id, mise }))] });
}

/** Chaque héros `heroIds` commande l'ouvrage que la composition de l'Activité a figé : né à ses Qualités, il attend
 *  (`pendingOrders`) `facteurDeDelai` fois le temps de création de son genre. ADE II 04 l.79, l.83 */
function commanderUnOuvrage(get: Get, set: Set, o: Extract<OpDIntermede, { op: 'commanderUnOuvrage' }>, heroIds: readonly string[]): EntreeDuJournal[] {
  const { catalogue, forgerUnId } = get();
  const { id: vise, spec, qualites } = garanti(o.ouvrage, o.op, 'ouvrage posé par la composition (`flowDeLActivite`)');
  const { id } = garanti(entreeDe('trappings', vise, catalogue), vise, 'Possession commandée');
  const semaines = semainesDeCreation(id, catalogue) * o.facteurDeDelai;
  return heroIds.map((heroId) => {
    const h = garanti(membreParId(get(), heroId), heroId, 'héros qui commande');
    const objet = garanti(objetDeLOuvrage({ id, ...(spec === undefined ? {} : { spec }), qualities: qualites }, h, forgerUnId, catalogue), id, 'ouvrage commandé');
    mettreAuTravail(get, set, heroId, objet, semaines, { semaines, artisans: o.artisans });
    return entreeDeDonnee({ category: 'trappings', id }, { nature: 'ouvrageAuTravail', etat: 'commande', nom: nomDe(h), semaines });
  });
}

/** Les semaines qu'il faut pour créer un artefact du genre de la Possession `trappingId`. ADE II 04 l.25-36 */
const semainesDeCreation = (trappingId: string | undefined, cat: Catalogue): number =>
  garanti(genreDArtefactDe(garanti(entreeDe('trappings', trappingId, cat), trappingId ?? 'ouvrage', 'Possession de l’ouvrage'), cat)?.semaines, trappingId ?? 'ouvrage', 'temps de création du genre');

/** L'ouvrage `objet` du héros `heroId` attend `semaines` semaines, son produit fini à jeter sous les termes `commande`. */
function mettreAuTravail(get: Get, set: Set, heroId: string, objet: ItemInstance, semaines: number, commande?: CommandeDOuvrage): void {
  const pretLe = dayIndex(get().gameTime) + semaines * joursParSemaine(get().catalogue);
  set({ pendingOrders: [...get().pendingOrders, { genre: 'ouvrage', heroId, objet, pretLe, ...(commande ? { commande } : {}) }] });
}

/** Reprend au héros `heroId` l'objet en jeu : perdu, remis au travail par l'artisan de sa commande, ou en retard, attendu (`pendingOrders`) le pourcentage de l'op `o` du
 *  temps de création de son genre (`genreDArtefactDe`), en semaines entières. ADE II 04 l.111, l.114-115 */
function reprendreLOuvrage(get: Get, set: Set, heroId: string, { uid, commande }: ObjetEnJeu, o: Extract<OpDIntermede, { op: 'retarderLOuvrage' | 'recommencerLOuvrage' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const { catalogue } = get();
  const h = structuredClone(garanti(membreParId(get(), heroId), heroId, 'héros de l’ouvrage'));
  const porte = garanti(h.items?.find((i) => i.uid === uid), uid, 'objet en jeu');
  const { inside: _, tenuDepuis: _tenue, ...objet } = porte;
  const ouvrage = { category: 'trappings', id: garanti(objet.trappingId, uid, 'Possession de l’ouvrage') } as const;
  const faits: EntreeDuJournal[] = [];
  retirerLesUnites(h, prisesEntieres(h, [porte]), faits, source, catalogue);
  set(ecrireLesPorteurs(get(), { [heroId]: () => structuredClone(h.items ?? []) }, catalogue));
  if (o.op === 'recommencerLOuvrage') {
    if (!o.auxFraisDeLArtisan || !commande) return faits;
    mettreAuTravail(get, set, heroId, objet, commande.semaines, commande);
    return [entreeDeDonnee(ouvrage, { nature: 'ouvrageAuTravail', etat: 'recommence', nom: nomDe(h), semaines: commande.semaines })];
  }
  const semaines = Math.ceil((semainesDeCreation(objet.trappingId, catalogue) * o.pct) / 100);
  mettreAuTravail(get, set, heroId, objet, semaines);
  return [entreeDeDonnee(ouvrage, { nature: 'ouvrageAuTravail', etat: 'enRetard', nom: nomDe(h), semaines })];
}

/** Écrit l'ouvrage `uid` de `h` : à sa place, engagé à la suite s'il est neuf, retiré sans `ouvrage`. SEULE écriture de
 *  `Combatant.ouvrages`. LDB 23 l.102 */
export function ecrireLOuvrage(h: Combatant, uid: string, ouvrage: Omit<OuvrageEnCours, 'uid'> | undefined): void {
  const ecrit = ouvrage ? [{ ...ouvrage, uid }] : [];
  const connus = h.ouvrages ?? [];
  h.ouvrages = connus.some((o) => o.uid === uid) ? connus.flatMap((o) => (o.uid === uid ? ecrit : [o])) : [...connus, ...ecrit];
}

/** Le héros `h` reçoit l'ouvrage `objet`, sous l'Activité `activite` ; rend la ligne qui le dit. */
export function recevoirLOuvrage(h: Combatant, objet: ItemInstance, activite: EffectSource | undefined, cat: Catalogue): EntreeDuJournal {
  recevoirLObjet(h, objet, cat);
  return entreeDeFait(h, faitDePossession(h, objetPossede(objet, cat), unitesDeLObjet(objet)), activite ? { entite: activite } : undefined);
}

/** L'objet de l'ouvrage achevé `uid` de `h` naît chez lui, à ses Qualités et à ce que lui laisse son composant, sous l'Activité `activite`, et
 *  l'ouvrage s'éteint ; de son Métier `metier`, aux doses que ses Talents y ajoutent (`dosesEnPlusDeLOuvrage`) ; rend l'objet et la ligne qui le dit.
 *  LDB 23 l.78 ; ADE II 04 l.102 ; ZI 13 l.447-466, l.804 ; CRB 021 l.149, l.482 */
export function naitreLOuvrage(get: Get, h: Combatant, uid: string, activite: EffectSource | undefined, metier?: RefDesignee): { objet: ItemInstance; ligne: EntreeDuJournal } | undefined {
  const cat = get().catalogue;
  const { objet: { trappingId, spec }, qualites, composant, concoction } = garanti(ouvrageEnCours(h, uid), uid, 'ouvrage d’Artisanat');
  const t = entreeDe('trappings', trappingId, cat);
  const deForce = composant?.prisDeForce ? t?.fabrication?.composant?.prisDeForce ?? [] : [];
  const objet = objetDeLOuvrage({ id: trappingId, spec, qualities: qualitesDuMultiensemble([...qualites, ...deForce], cat) }, h, get().forgerUnId, cat);
  ecrireLOuvrage(h, uid, undefined);
  if (!objet) return undefined;
  const doses = t && metier ? dosesEnPlusDeLOuvrage(h, metier, t, cat) : 0;
  if (doses) objet.qty = unitesDeLObjet(objet) + doses;
  if (concoction !== undefined) objet.concoction = concoction;
  if (t?.preparation && composant) objet.preparee = { le: get().gameTime, etat: composant.etat };
  return { objet, ligne: recevoirLOuvrage(h, objet, activite, cat) };
}

/** L'ouvrage `uid` de `h` au cumul `fait` de son Test étendu, repris de zéro s'il `echoue` ; rend la ligne qui le dit.
 *  LDB 23 l.78 ; CRB 076 l.113 */
export function cumulerLOuvrage(h: Combatant, uid: string, fait: number, echoue: boolean, cat: Catalogue): EntreeDuJournal {
  const enCours = garanti(ouvrageEnCours(h, uid), uid, 'ouvrage d’Artisanat');
  const cumul = echoue ? 0 : fait;
  ecrireLOuvrage(h, uid, { ...enCours, fait: cumul });
  return { sorte: 'etendu', test: 'ouvrage', porteur: nomDe(h), objet: refLabel('trappings', { id: enCours.objet.trappingId }, undefined, cat), cible: enCours.cible, cumul, ...(echoue ? { echoue: true } : {}) };
}

/** Pose les Qualités de l'ouvrage achevé `uid` de `h`, leur argument et leur défaut, sur l'objet possédé `objetUid`, chez son porteur (`porteurDeLObjet`), sous
 *  son Activité (`applyOpsDeLActivite`), et l'ouvrage s'éteint ; rend ce qui le dit. `h` est muté, un autre porteur s'écrit. DPG 33 l.9 */
function poserLOuvrage(get: Get, set: Set, h: Combatant, uid: string, objetUid: string): EntreeDuJournal[] {
  const { catalogue } = get();
  const { activite, qualites, objet: { spec }, defaut, phrase } = garanti(ouvrageEnCours(h, uid), uid, 'ouvrage achevé');
  const id = garanti(porteurDeLObjet(get(), objetUid), objetUid, 'porteur de l’objet ouvré');
  const porteur = id === h.id ? h : structuredClone(garanti(membreParId(get(), id), id, 'héros porteur'));
  const def = garanti(activityById(activite, catalogue), activite, 'Activité de l’ouvrage');
  const lignes = applyOpsDeLActivite(get, set, porteur, def, [{
    op: 'poserDesQualites', qualites: qualitesDuMultiensemble(qualites, catalogue).map((q) => (spec === undefined ? q : { ...q, arg: spec })), ...(defaut ? { defaut: 'latent' as const } : {}),
  }], undefined, { objet: objetUid, gravure: { par: h.id, ...(phrase === undefined ? {} : { phrase }) } });
  ecrireLOuvrage(h, uid, undefined);
  if (porteur !== h) set(ecrireActeur(get(), id, () => porteur));
  return lignes;
}

/** Poursuit l'ouvrage `uid` de `h` de ce que rend son Test étendu : à sa cible il naît, ou se pose sur l'objet possédé
 *  (`poserLOuvrage`), sinon il avance, au Métier `metier` de ce Test ; rend la ligne qui le dit, sous l'Activité `activite`. LDB 23 l.78, l.102 ; LDB 12 l.174 ; #897 */
export function poursuivreLOuvrage(get: Get, set: Set, h: Combatant, uid: string, { total, done, echoue }: Pick<ReturnType<typeof extendedTestStep>, 'total' | 'done' | 'echoue'>, activite: EffectSource | undefined, metier?: RefDesignee): EntreeDuJournal[] {
  if (!done) return [cumulerLOuvrage(h, uid, total, echoue, get().catalogue)];
  const possede = garanti(ouvrageEnCours(h, uid), uid, 'ouvrage poursuivi').objet.uid;
  if (possede !== undefined) return poserLOuvrage(get, set, h, uid, possede);
  const ne = naitreLOuvrage(get, h, uid, activite, metier);
  return ne ? [ne.ligne] : [];
}

/** Avance de `o.dr` DR l'ouvrage `uid` du héros `heroId` ; sous `defaut`, il prend un défaut, qu'il ne prend qu'une fois.
 *  Un ouvrage achevé n'avance plus. DPG 33 l.49 */
function avancerLOuvrage(get: Get, set: Set, heroId: string, uid: string, o: Extract<OpDIntermede, { op: 'avancerLOuvrage' }>, activite: string | undefined): EntreeDuJournal[] {
  const h = structuredClone(garanti(membreParId(get(), heroId), heroId, 'héros de l’ouvrage'));
  const enCours = ouvrageEnCours(h, uid);
  if (!enCours || (o.defaut && enCours.defaut)) return [];
  if (o.defaut) ecrireLOuvrage(h, uid, { ...enCours, defaut: true });
  const progres = extendedTestStep(enCours.fait, { success: true, sl: o.dr, isDouble: false }, enCours.cible, getTestPolicy(get().catalogue));
  const lignes = poursuivreLOuvrage(get, set, h, uid, progres, activite === undefined ? undefined : { kind: 'activite', id: activite });
  set(ecrireActeur(get(), heroId, () => h));
  return lignes;
}

/** Le héros `heroId` rembourse la dette de son Entreprise (`entrepriseDuHeros`) du montant que la composition de
 *  l'Activité a figé et que sa prise a payé (`entrepriseRemboursee`) ; rend l'entrée du journal qui le dit, aucune sans
 *  Entreprise. ADE3 07 l.15 */
function rembourserLaDette(get: Get, set: Set, o: Extract<OpDIntermede, { op: 'rembourser' }>, heroId: string): EntreeDuJournal[] {
  const montant = garanti(o.montant, o.op, 'montant posé par la composition (`flowDeLActivite`)');
  const ref = entrepriseDuHeros(get(), heroId);
  if (!ref) return [];
  ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseRemboursee(e, heroId, montant)));
  const remboursee = garanti(entrepriseDe(get(), ref), cleDuNoeud(ref), 'Entreprise remboursée');
  return [entreeDeDonnee({ category: 'lieuxServices', id: sorteDeLEntreprise(get(), ref) }, { nature: 'detteRemboursee', nom: nomOuAbsence(herosDeLInterlude(get()).find((h) => h.id === heroId), 'heros', heroId), montant, reste: remboursee.dette?.montant ?? 0 })];
}

/** La Faveur que doit le héros `heroId` et que son créancier rappelle (`faveursDuesDe`, la plus haute, ex aequo la plus
 *  ancienne), acquittée (`acquitterLaFaveur`) ; rend l'entrée du journal qui le dit, aucune sans telle Faveur.
 *  Lustria 87 l.83 */
function rappelerLaDette(get: Get, set: Set, o: Extract<OpDIntermede, { op: 'faveurAcquittee' }>, heroId: string): EntreeDuJournal[] {
  const [rappelee] = faveursDuesDe(conditionCtxDe(get()).monde!, [heroId], o.niveaux, o.continent);
  const favor = rappelee && get().favors.find((f) => f.id === rappelee.id);
  return favor ? [acquitterLaFaveur(get, set, favor)] : [];
}

/** CRB 046 l.5, l.89 ; LDB 22 l.64 */
function poserLeModificateurDuMarche(get: Get, set: Set, o: OpDuMarcheDIntermede, source: string): EntreeDuJournal[] {
  const s = get();
  const region = o.aLaRegionDuTirage ? regionOuSeTientLeGroupe(s)?.id : undefined;
  if (o.aLaRegionDuTirage && region === undefined) {
    const entree = entreeDeDonnee({ category: 'effectTableRows', id: source }, { nature: 'recolteSansRegion' });
    pushReveal(get, set, { kind: 'effet', title: t('if.drawTitle'), lines: [entree] }, { purpose: 'interlude' });
    return [entree];
  }
  const { prixDesAlimentsPct, prixDesMateriauxPct, disponibiliteNonExotique } = o;
  const dejaPose = s.modificateursDuMarcheDIntermede.some((m) => m.region === region && (region === undefined
    ? m.source === source
    : m.prixDesAlimentsPct === prixDesAlimentsPct && m.prixDesMateriauxPct === prixDesMateriauxPct && m.disponibiliteNonExotique === disponibiliteNonExotique));
  if (dejaPose) return [];
  set({ modificateursDuMarcheDIntermede: [
    ...s.modificateursDuMarcheDIntermede, { source, region, prixDesAlimentsPct, ...(prixDesMateriauxPct === undefined ? {} : { prixDesMateriauxPct }), disponibiliteNonExotique },
  ] });
  return [];
}

/** Les modificateurs du marché qui touchent `position`, par défaut la région du groupe : sans région, ou tirés dans sa
 *  région ou l'une de ses régions parentes (`dansLaRegion`). LDB 22 l.64 ; MyEdO/game#5490 */
export function modificateursDuMarche(s: EtatDuMarche, position?: PositionDuMarche): ModificateurDuMarcheDIntermede[] {
  const region = position ? position.region : regionOuSeTientLeGroupe(s);
  return s.modificateursDuMarcheDIntermede.filter((effet) => effet.region === undefined || dansLaRegion(s.worldMap, effet.region, region));
}

export function motifDuRefusDuPrixDesAliments(s: Jeu, position?: PositionDuMarche): { raison: RaisonDuRefus; entree: EntreeDuJournal } | null {
  const region = position ? position.region : regionOuSeTientLeGroupe(s);
  if (region !== undefined) return null;
  const hausseRegionale = s.modificateursDuMarcheDIntermede.find((m) => m.region !== undefined && (m.prixDesAlimentsPct ?? 0) > 0);
  return hausseRegionale ? {
    raison: { motif: 'prixDesAlimentsRegionInconnue' },
    entree: entreeDeDonnee({ category: 'effectTableRows', id: hausseRegionale.source }, { nature: 'prixDesAlimentsSansRegion' }),
  } : null;
}

export function refusDuPrixDesAliments(s: Jeu, position?: PositionDuMarche): RaisonDuRefus | null {
  return motifDuRefusDuPrixDesAliments(s, position)?.raison ?? null;
}

export function facteurDuPrixDesAliments(s: Jeu, position?: PositionDuMarche): number {
  return modificateursDuMarche(s, position).reduce((facteur, effet) => facteur * (1 + (effet.prixDesAlimentsPct ?? 0) / 100), 1);
}

/** Ce que coûtent `brass` sous de cuivre de matériaux d'Artisanat ou de réparation à la région du groupe, au moins un sou
 *  s'ils en coûtent. LSS 41 l.101 */
export function coutDesMateriaux(s: EtatDuMarche, brass: number): number {
  const facteur = modificateursDuMarche(s).reduce((f, effet) => f * (1 + (effet.prixDesMateriauxPct ?? 0) / 100), 1);
  return facteur === 1 || brass <= 0 ? brass : Math.max(1, Math.floor(brass * facteur));
}

/** Le genre de l'étape où le héros choisit l'objet qu'améliore `reparerUnObjet` ; son applier est
 *  `appliquerLeChoixDUnObjet`. */
const CHOIX_D_UN_OBJET = 'choixDUnObjet' as const;

/** Les objets du héros `h` qu'une main d'artisan reprend : ses armes et ses armures tenues à l'unité, une arme réduite à
 *  l'état improvisé exceptée (`isRepairable`). LSS 41 l.113 ; LDB 62 l.135 */
const objetsAAmeliorer = (h: Combatant, cat: Catalogue): ItemInstance[] => (h.items ?? []).filter((it) =>
  (it.kind === 'melee' || it.kind === 'distance' || it.kind === 'armor') && unitesDeLObjet(it) === 1 && (degatsSubis(it) === 0 || isRepairable(it, cat)));

/** L'étape où le héros `heroId` choisit l'objet que l'op `o` remet en état ou améliore, le premier endommagé par défaut ;
 *  sans objet, aucune. LSS 41 l.113 */
function choisirUnObjet(get: Get, set: Set, heroId: string, o: Extract<OpDIntermede, { op: 'reparerUnObjet' }>): [] {
  const cat = get().catalogue;
  const h = membreParId(get(), heroId);
  const objets = h ? objetsAAmeliorer(h, cat) : [];
  if (!objets.length) return [];
  const qualite = dataLabel(refLabel('qualities', o.qualite, undefined, cat));
  const step = choiceStep({
    id: `${CHOIX_D_UN_OBJET}-${heroId}`, kind: CHOIX_D_UN_OBJET, actorId: heroId, icon: 'voyage/reparer', label: t('step.choixDUnObjet'),
    options: objets.map((it) => ({
      key: it.uid,
      label: degatsSubis(it) > 0 ? t('if.objetARemettreEnEtat', { objet: it.label }) : t('if.objetAAmeliorer', { objet: it.label, qualite }),
    })),
    defaultChoice: (objets.find((it) => degatsSubis(it) > 0) ?? objets[0]).uid,
    meta: { reparerUnObjet: [structuredClone(o)] },
  });
  if (step) pushStep(set, step, 'interlude');
  return [];
}

/** L'objet choisi est remis en état s'il est endommagé, sinon il gagne la qualité de l'étape, ajoutée à celle qu'il porte
 *  déjà quand elle a un Indice. LSS 41 l.113 ; LDB 60 l.26 */
export function appliquerLeChoixDUnObjet(get: Get, set: Set, step: CascadeStep, heros: Combatant | undefined): ReturnType<CascadeApplier> {
  const cat = get().catalogue;
  const qualite = step.meta?.reparerUnObjet?.[0].qualite;
  const objet = heros && objetsAAmeliorer(heros, cat).find((it) => it.uid === step.chosen);
  if (!heros || !objet || !qualite) return;
  const abime = degatsSubis(objet) > 0;
  set((s) => ecrireActeur(s, heros.id, (h) => {
    const clone: Combatant = structuredClone(h);
    const it = garanti(clone.items?.find((i) => i.uid === objet.uid), objet.uid, 'objet choisi');
    if (abime) remettreEnEtat(it, cat);
    else {
      const portee = it.qualities.find((q) => q.id === qualite.id);
      if (!portee) it.qualities.push(structuredClone(qualite));
      else if (qualite.value !== undefined) portee.value = (portee.value ?? 0) + qualite.value;
    }
    recomputeLoadout(clone, cat);
    return clone;
  }));
  return { applique: [abime
    ? entreeDeFait(heros, faitDObjet(heros, objetTenu(objet), 'reparee'))
    : entreeDeDonnee({ category: 'qualities', id: qualite.id }, { nature: 'objetAmeliore', nom: nomDe(heros), objet: dataLabel(objet.label) })] };
}

/** Vide les planques des héros `heroIds` ; sous `objetSousLeButin` sous de cuivre de butin (planque absente comprise),
 *  leur objet le plus précieux est pris aussi, sous `source`. LDB 22 l.107 */
function pillerLesPlanques(get: Get, set: Set, heroIds: readonly string[], objetSousLeButin: number | undefined, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const bank = get().bank ?? [];
  const catalogue = get().catalogue;
  const lignes: EntreeDuJournal[] = [];
  for (const id of heroIds) {
    const planques = bank.filter((b) => b.heroId === id && b.kind === 'planque');
    const butin = planques.reduce((n, b) => n + b.brass, 0);
    const h = membreParId(get(), id);
    if (h && planques.length) lignes.push(entreeDeFait(h, { genre: 'depot', cible: h.id, camp: campOf(h), depot: 'planque', montant: butin, valeur: -1 }, source));
    const objet = objetSousLeButin !== undefined && butin < objetSousLeButin && h ? objetLePlusPrecieux(h, catalogue) : undefined;
    if (h && objet) {
      const vole = structuredClone(h);
      const faits: EntreeDuJournal[] = [];
      retirerLesUnites(vole, prisesEntieres(vole, [objet]), faits, source, catalogue);
      set(ecrireLesPorteurs(get(), { [id]: () => structuredClone(vole.items ?? []) }, catalogue));
      lignes.push(...faits);
    }
  }
  set({ bank: (get().bank ?? []).filter((b) => !(b.kind === 'planque' && heroIds.includes(b.heroId))) });
  return lignes;
}

/** Verse au héros `heroId` la somme de son Échelon (`o`) : dans sa bourse sur-le-champ, ou, à `aLaCloture`, avec les
 *  sommes remises après le gaspillage (`revenueBrass`). CRB 047 l.13, l.33 */
function verserSelonLEchelon(get: Get, set: Set, heroId: string, o: Extract<OpDIntermede, { op: 'argentParEchelon' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  const st = get().interlude?.perHero[heroId];
  if (!h || !st) return [];
  const tier = actorStatus(h).tier;
  const montant = o.parEchelon.find((p) => p.echelon === tier)?.montant;
  const brass = montant ? toBrass(toMoney(montant)) : 0;
  if (!brass) return [];
  if (o.aLaCloture) {
    const itl = garanti(get().interlude, heroId, 'interlude ouvert');
    set({ interlude: { ...itl, perHero: { ...itl.perHero, [heroId]: { ...st, revenueBrass: st.revenueBrass + brass } } } });
    return [{ sorte: 'differe', echeance: 'cloture', fait: faitDArgent(h, brass), nom: nomDe(h) }];
  }
  creditBourse(get, set, heroId, fromBrass(brass));
  return faitsDuMouvement(get(), { [heroId]: fromBrass(brass) }, 1, source);
}

/** Varie sur-le-champ, le tirage dénoué, le budget d'Activités des héros visés par `o`, ou de tout le groupe (`groupe`),
 *  jamais sous zéro ; rend le fait de chaque variation. DSLF 099 l.35 */
function varierLesActivites(get: Get, set: Set, o: Extract<OpDIntermede, { op: 'activitesDIntermede' }>, heroIds: readonly string[], label: string | undefined): EntreeDuJournal[] {
  const perHero = { ...get().interlude?.perHero };
  const lignes = (o.groupe ? Object.keys(perHero) : heroIds).flatMap((id): EntreeDuJournal[] => {
    const st = perHero[id];
    const heros = membreParId(get(), id);
    const valeur = st && Math.max(-st.left, Math.min(o.delta, Math.max(0, (st.plafond ?? Infinity) - st.granted)));
    if (!heros || !valeur) return [];
    perHero[id] = { ...st, left: st.left + valeur, ...(st.plafond !== undefined && valeur > 0 && { granted: st.granted + valeur }) };
    return [entreeDeFait(heros, { genre: 'activites', cible: id, camp: campOf(heros), valeur }, sourceDuLot({ label }))];
  });
  set((s) => (s.interlude ? { interlude: { ...s.interlude, perHero } } : {}));
  return lignes;
}

/** Dépense `n` Activités du groupe sur les budgets nets (`activitesNettes`), celles des héros `heroIds` d'abord, puis
 *  celles des autres participants dans leur ordre ; refusée, et dite, quand le groupe n'en a pas autant. CRB 047 l.85 */
function depenserParLeGroupe(get: Get, set: Set, n: number, heroIds: readonly string[], source: SourceDuFait | undefined): EntreeDuJournal[] {
  const perHero = get().interlude?.perHero ?? {};
  const ordre = [...heroIds.filter((id) => perHero[id]), ...Object.keys(perHero).filter((id) => !heroIds.includes(id))].filter((id) => membreParId(get(), id));
  const total = ordre.reduce((k, id) => k + activitesNettes(get(), id), 0);
  if (total < n) return [entreeDeRefus({ motif: 'activitesDuGroupeManquantes', total, n })];
  let reste = n;
  return ordre.flatMap((id) => {
    const k = Math.min(reste, activitesNettes(get(), id));
    if (!k) return [];
    depenserDesActivites(get, set, id, k);
    reste -= k;
    const h = garanti(membreParId(get(), id), id, 'participant de l’interlude');
    return [entreeDeFait(h, { genre: 'activites', cible: h.id, camp: campOf(h), valeur: -k }, source)];
  });
}

/** Dépense ce que coûte au héros `heroId` l'Activité `cout` (`coutDeLActivite`), prise par la Source `sourceId` de son
 *  Entreprise s'il y a lieu, ou `cout` Activités, `patch` fusionné dans la même écriture : POINT UNIQUE d'écriture du
 *  budget de downtime et des Activités prises (`activitesPrises`). L'Activité que la période lui offre consomme l'offre (`offreDe`) au lieu du budget ; elle
 *  use les modificateurs `uneFois` qui la touchent, et lève les marques qu'elle lève (`leverLesMarques`). Un budget
 *  insuffisant est refusé en amont par le verdict du geste (`refusDActivite`) ; arrivé ici, il crie. LDB 23 l.5 ;
 *  ADE II 8 l.65 ; CRB 047 l.45, l.49, l.57 ; ADE3 09 l.119 */
export function depenserDesActivites(get: Get, set: Set, heroId: string, cout: number | Pick<ActivityDef, 'id' | 'endeavours' | 'consultationLibre'> = 1, patch: Partial<InterludeHeroState> = {}, sourceId?: IdDeSource): void {
  const itl = get().interlude;
  const st = itl?.perHero[heroId];
  const n = typeof cout === 'number' ? cout : coutDeLActivite(get(), heroId, cout, sourceId);
  const disponible = activitesNettes({ interlude: itl }, heroId);
  if (!itl || !st || disponible < n) throw new Error(`budget d'Activités insuffisant pour ${heroId} : ${disponible} < ${n}`);
  const offre = typeof cout === 'number' ? -1 : offreDe(get(), heroId, cout.id, sourceId);
  const uses = typeof cout === 'number' ? [] : modificateursDeLActivite(get(), heroId, cout.id).filter((m) => m.uneFois);
  const modificateurs = st.modificateurs?.filter((m, i) => i !== offre && !uses.some((x) => x === m));
  set({ interlude: { ...itl, perHero: { ...itl.perHero, [heroId]: {
    ...st, ...patch, left: st.left - n, ...(modificateurs ? { modificateurs } : {}),
    ...(typeof cout === 'number' ? {} : { activitesPrises: [...(st.activitesPrises ?? []), cout.id] }),
  } } } });
  if (typeof cout !== 'number') leverLesMarques(get, set, heroId, cout.id);
}

/** L'op `o` n'agit-elle que pendant la prochaine aventure (`pourLaProchaineAventure` `pendant`) ? LDB 22 l.48 */
const pendantLaProchaineAventure = (o: GameOp): boolean => 'pourLaProchaineAventure' in o && o.pourLaProchaineAventure === 'pendant';

/** Ajoute le lot `lot` aux issues que la clôture de l'interlude applique au héros `heroId` (`closeOps`, `cloreLInterlude`),
 *  sur l'état du moment : POINT UNIQUE d'écriture des issues différées. */
export function differerALaCloture(get: Get, set: Set, heroId: string, lot: LotDeCloture): void {
  const itl = get().interlude;
  const st = itl?.perHero[heroId];
  if (!itl || !st || !lot.ops.length) return;
  set({ interlude: { ...itl, perHero: { ...itl.perHero, [heroId]: { ...st, closeOps: [...(st.closeOps ?? []), lot] } } } });
}

/** Pendant un interlude, les ops de `ops` « pendant la prochaine aventure » qui visent le héros `heroId` de l'interlude partent
 *  à ses issues différées sous le contexte gelé de `ctx` (`differerALaCloture`), pour qu'aucune n'agisse avant l'aventure ;
 *  rend celles qui s'appliquent maintenant. POINT UNIQUE de routage des rangées, des séjours et des issues d'Activité.
 *  LDB 23 l.209 ; Lustria 86 l.82, l.90 */
export function reporterALaProchaineAventure(get: Get, set: Set, heroId: string, ops: readonly GameOp[], ctx: OpsCtx): GameOp[] {
  const aReporter = get().interlude?.perHero[heroId] ? ops.filter(pendantLaProchaineAventure) : [];
  if (aReporter.length) differerALaCloture(get, set, heroId, { ops: structuredClone(aReporter), ctx: gelerOpsCtx(ctx) }); // #2097
  return ops.filter((o) => !aReporter.includes(o));
}
