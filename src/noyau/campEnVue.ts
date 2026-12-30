/**
 * LA CARTE VUE DU CAMP (`noyau/camps.ts`, MyEdO/game#7875) : le camp du groupe, et chaque lieu de la carte : s'il est à sa portée ou à
 * lui, ce qu'il rapporte et ce qu'il ouvre à qui le tient, les lieux où il mène, les ordres qui s'y donnent. Lecteur PUR.
 */
import type { ExposureLevel } from '../engine/corruption';
import { evalCondition, refusDAcces, walkFlow, type ConditionCtx } from '../engine/flowCore';
import { aidesDuLieu } from '../engine/magicEnvironment';
import { nomDe } from '../engine/nom';
import { politiqueDIncantation } from '../engine/politiqueDIncantation';
import { sortsConnus } from '../engine/sortsDuPnj';
import { isPrayerFamily } from '../engine/combatFeatures/types';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { GesteFermable } from './actionsDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { accueille, campDe, enTreve, estPerdu, lieuxAPortee, lieuxTenus } from './camps';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { meilleurEclaireur } from './eclaireurs';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { chefDeBande } from './lieutenants';
import { logisDuCamp } from './lieuFlow';
import { recruteAuService } from './metiers';
import { expositionDesDecors } from './monde/footprint';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { idDuPnjDuRegistre } from './monde/sceneNpc';
import { fouilleAVenir, type FouilleAVenir } from './sites';
import { batailleDuLieu, chefsQuiOntDefendu, type BatailleDuLieu } from './scenariosDeBataille';
import { gesteDeTenir, gestesDuCamp, type GesteDuCamp } from './tourDeCampagne/gestes';
import { refusDEnvoyerUnEclaireur, refusDePasserChezSoi } from './tourDeCampagne/cloture';
import { lieuxHorsDeVue } from './vueDesBandes';
import { placeServices, type MapPlace } from './worldMap';

/** Une chose que rapporte un lieu à qui le tient : de l'argent, en sous ; `n` unités d'un objet, gardé à la réserve (`coffre`) si le jeu la tient ; l'un des objets d'une table ; une Exposition à la
 *  Corruption ; l'hostilité d'une faction ; ou l'avantage `nom` que ses `ops` valent à toute la bande. */
export type ApportDuLieu =
  | { genre: 'bourse'; sous: number }
  | { genre: 'objet'; objet: Id<'trapping'>; n: number; coffre?: true }
  | { genre: 'tirage'; objets: { objet: Id<'trapping'>; n: number }[] }
  | { genre: 'exposition'; niveau: ExposureLevel }
  | { genre: 'hostilite'; faction: Id<'faction'> }
  | { genre: 'avantage'; nom: string; ops: readonly GameOp[] };

/** Un établissement que le lieu ouvre à qui le tient ; `icone` : celle de sa sorte ; `vend` : ce qu'on y trouve (`desc` de sa sorte) ; `recrute` : on y engage ; `qui` : le personnage de sa scène qui le tient. */
export interface OuvertureDuLieu { id: string; nom: string; icone?: string; vend: string | null; recrute: boolean; qui: { id: string; nom: string } | null }

/** Ce que la magie d'un lieu y change : les DR qu'il ajoute à la Focalisation de chaque Vent ; `rateGrave` : une Incantation imparfaite mineure
 *  des lanceurs de la bande y devient majeure. EDOC 13 l.215 ; CRB 070 l.127-129 */
export interface MagieDuQuartier { aides: { vents: readonly string[]; dr: number }[]; rateGrave: boolean }

/** Un lieu vu du camp ; `sien` : le groupe le tient, et y passe par `passer` ; `treve` : un camp où nul ne se bat (`enTreve`) ; `ferme` : ce camp n'accueille pas la bande (`accueille`), qui n'y va pas ; `perdu` : c'était son repaire (`estPerdu`) ; `peril` : ce que sa fouille cache de corrompu (`perilDeLaFouille`) ;
 *  `bataille` : celle qui s'y livrerait ce tour-ci (`batailleDuLieu`), `aguerri` : le nom du chef de la bande s'il y a déjà défendu (`chefsQuiOntDefendu`) ;
 *  `eclairer` : y envoyer `heros`, ses chances sur cent d'y bien voir, `null` à un lieu en vue ; `eclaireur` : celui qui y est déjà parti. */
export interface LieuVuDuCamp { id: IdDeLieu; aPortee: boolean; sien: boolean; treve: boolean; ferme: boolean; perdu: boolean; apports: ApportDuLieu[]; fouille: FouilleAVenir | null; magie: MagieDuQuartier; ouvertures: OuvertureDuLieu[]; bataille: BatailleDuLieu | null; aguerri: string | null; gestes: GesteDuCamp[]; passer: GesteFermable | null; eclairer: (GesteFermable & { heros: string; chances: number }) | null; eclaireur: string | null }

/** La carte vue du camp `camp` ; `logis` : le nom de son logis (`logisDuCamp`), `null` : le lieu même ; `revenir` : le geste qui y ramène le groupe passé chez lui, `null` à son camp ; `rester` : l'ordre d'y passer le tour. */
export interface CampEnVue { camp: IdDeLieu; logis: string | null; revenir: GesteFermable | null; rester: GesteFermable; lieux: LieuVuDuCamp[] }

/** Les objets du catalogue que donnent les ops `ops`, chacun à son nombre fixe, un sinon. */
const objetsDonnes = (ops: readonly GameOp[]): { objet: Id<'trapping'>; n: number }[] =>
  ops.flatMap((op) => (op.op === 'giveTrapping' && op.objet && 'id' in op.objet ? [{ objet: op.objet.id as Id<'trapping'>, n: typeof op.count === 'number' ? op.count : 1 }] : []));

/** Ce que l'op `op` d'un lieu vaut à qui le tient sous la faction `faction`. */
function apportsDeLOp(op: GameOp, faction: Id<'faction'> | undefined): ApportDuLieu[] {
  switch (op.op) {
    case 'money': return typeof op.montant.brass === 'number' ? [{ genre: 'bourse', sous: op.montant.brass }] : [];
    case 'giveTrapping': return objetsDonnes([op]).map((o) => ({ genre: 'objet', ...o }));
    case 'rollTable': return [{ genre: 'tirage', objets: (op.entries ?? []).flatMap((e) => objetsDonnes(e.ops ?? [])) }];
    case 'corruptionExposure': return op.niveau ? [{ genre: 'exposition', niveau: op.niveau }] : [];
    case 'poserAttitude': return op.relation.attitude === 'hostile' && op.relation.faction.id === faction ? [{ genre: 'hostilite', faction: op.faction.id }] : [];
    default: return [];
  }
}

/** Ce que rapporte le lieu `lieu` (`MapPlace.rapporte`), ses branches prises sous `ctx`. */
function apportsDuLieu({ rapporte }: MapPlace, ctx: ConditionCtx, cat: Catalogue, faction: Id<'faction'> | undefined): ApportDuLieu[] {
  const apports: ApportDuLieu[] = [];
  if (rapporte) walkFlow(rapporte, (noeud) => {
    if (noeud.kind === 'si') return evalCondition(noeud.condition, ctx, cat) ? 'alors' : 'sinon';
    if (noeud.kind !== 'effet' || noeud.effet.type !== 'ops') return;
    const { on, label, ops } = noeud.effet;
    apports.push(...(on === 'groupe' && label !== undefined ? [{ genre: 'avantage' as const, nom: label, ops }] : ops.flatMap((op) => apportsDeLOp(op, faction))));
  });
  return apports;
}

/** Les établissements du lieu `lieu` ouverts sous `ctx` (`refusDAcces`) à qui le tient. */
function ouverturesDuLieu(lieu: MapPlace, ctx: ConditionCtx, cat: Catalogue): OuvertureDuLieu[] {
  const scene = sceneDuRegistre(lieu.scene.id);
  return placeServices(lieu, scene, cat).filter((x) => !x.acces || refusDAcces(x.acces, ctx, cat) === null).map((x) => {
    const tenancier = scene?.entities.find((e) => e.kind === 'personnage' && e.etablissement?.id === x.id);
    return { id: x.id, nom: x.label, ...(x.icon && { icone: x.icon }), vend: x.desc ?? null, recrute: recruteAuService(x), qui: scene && tenancier?.label ? { id: idDuPnjDuRegistre(scene.id, tenancier.id), nom: tenancier.label } : null };
  });
}

/** La magie du lieu `lieu`, pour la bande `membres`. */
function magieDuQuartier({ scene: { id } }: MapPlace, membres: readonly Combatant[], cat: Catalogue): MagieDuQuartier {
  const scene = sceneDuRegistre(id);
  const lance = membres.some((c) => sortsConnus(c, cat).some((x) => !isPrayerFamily(entreeDe('spells', x, cat)?.famille)));
  return {
    aides: aidesDuLieu(scene?.magie ?? {}, cat),
    rateGrave: lance && !!scene && politiqueDIncantation('influenceCorruptrice', cat).tableRelevee === true && expositionDesDecors(scene, null, cat) !== null,
  };
}

/** La carte vue du camp du groupe ; `null` sans camp (`campDe`). PUR. */
export function campEnVue(s: Jeu & CatalogueDeLaPartie): CampEnVue | null {
  const c = compagnieParId(s, s.compagnieDuGroupe);
  const camp = c && campDe(s, c);
  if (!c || camp === undefined || !s.worldMap) return null;
  const cat = catalogueDu(s), carte = s.worldMap;
  const ctx = conditionCtxDe(s, c.id);
  const portee = new Set(lieuxAPortee(s, c, ctx).map((p) => p.id)), siens = new Set(lieuxTenus(s, c).map((p) => p.id));
  const gestes = gestesDuCamp(s, c.id), membres = effectifDeLaCompagnie(s, c.id);
  const passer = (lieu: IdDeLieu): GesteFermable => ({ geste: { verbe: 'passerChezSoi', args: [c.id, lieu] }, refus: refusDePasserChezSoi(s, c.id, lieu) });
  const chef = chefDeBande(s, c.id);
  const horsDeVue = new Set(s.reglageDuTour?.eclaireurs ? lieuxHorsDeVue(s, c) : []), eclaireur = meilleurEclaireur(s, c);
  const parti = c.eclaireur && membres.find((h) => h.id === c.eclaireur!.membre), enVoyage = parti ? nomDe(parti) : null;
  return {
    camp, logis: logisDuCamp(s, c)?.label ?? null, revenir: c.position?.lieu === camp ? null : passer(camp), rester: gesteDeTenir(s, c.id),
    lieux: carte.places.filter((p) => p.id !== camp).map((p) => {
      // Ce que le lieu vaudrait au groupe, une fois à lui.
      const sien = conditionCtxDe({ ...s, tenants: { ...s.tenants, [p.id]: c.faction ? { faction: { id: c.faction } } : { compagnie: { id: c.id } } } }, c.id);
      const treve = enTreve(s, p.id), ferme = treve && !accueille(p, c);
      return {
        id: p.id, aPortee: portee.has(p.id) && !ferme, sien: siens.has(p.id), treve, ferme, perdu: estPerdu(s, c, p), apports: apportsDuLieu(p, sien, cat, c.faction).map((a) => (a.genre === 'objet' && s.reglageDuTour?.coffre?.objets.includes(a.objet) ? { ...a, coffre: true } : a)), fouille: fouilleAVenir(s, p, c.id), magie: magieDuQuartier(p, membres, cat), ouvertures: ouverturesDuLieu(p, sien, cat),
        bataille: treve ? null : batailleDuLieu(s, p.id, c), aguerri: chef && chefsQuiOntDefendu(s, p.id).has(chef.id) ? nomDe(chef) : null,
        gestes: gestes.filter((g) => g.lieu === p.id), passer: siens.has(p.id) ? passer(p.id) : null,
        eclairer: horsDeVue.has(p.id) && eclaireur && c.eclaireur?.lieu !== p.id ? { geste: { verbe: 'envoyerUnEclaireur', args: [c.id, p.id] }, refus: refusDEnvoyerUnEclaireur(s, c.id, p.id), heros: eclaireur.heros, chances: eclaireur.chances } : null,
        eclaireur: c.eclaireur?.lieu === p.id ? enVoyage : null,
      };
    }),
  };
}
