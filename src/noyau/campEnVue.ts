/**
 * LA CARTE VUE DU CAMP (`noyau/camps.ts`, MyEdO/game#7875) : le camp du groupe, et chaque lieu de la carte : s'il est à sa portée ou à
 * lui, ce qu'il rapporte et ce qu'il ouvre à qui le tient, les lieux où il mène, les ordres qui s'y donnent. Lecteur PUR.
 */
import type { ExposureLevel } from '../engine/corruption';
import { evalCondition, refusDAcces, walkFlow, type ConditionCtx } from '../engine/flowCore';
import { nomDe } from '../engine/nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { GesteFermable } from './actionsDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { accueille, campDe, enTreve, estPerdu, lieuxAPortee, lieuxTenus } from './camps';
import { compagnieParId, effectifDeLaCompagnie } from './compagnies';
import { meilleurEclaireur } from './eclaireurs';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { logisDuCamp } from './lieuFlow';
import { recruteAuService } from './metiers';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { gesteDeTenir, gestesDuCamp, type GesteDuCamp } from './tourDeCampagne/gestes';
import { refusDEnvoyerUnEclaireur, refusDePasserChezSoi } from './tourDeCampagne/cloture';
import { lieuxHorsDeVue } from './vueDesBandes';
import { otherEnd, placeServices, routesConnues, type MapPlace } from './worldMap';

/** Une chose que rapporte un lieu à qui le tient : de l'argent, en sous ; `n` unités d'un objet ; l'un des objets d'une table ; une Exposition à la
 *  Corruption ; ou l'hostilité d'une faction. */
export type ApportDuLieu =
  | { genre: 'bourse'; sous: number }
  | { genre: 'objet'; objet: Id<'trapping'>; n: number }
  | { genre: 'tirage'; objets: { objet: Id<'trapping'>; n: number }[] }
  | { genre: 'exposition'; niveau: ExposureLevel }
  | { genre: 'hostilite'; faction: Id<'faction'> };

/** Un établissement que le lieu ouvre à qui le tient ; `recrute` : on y engage. */
export interface OuvertureDuLieu { id: string; nom: string; recrute: boolean }

/** Un lieu vu du camp ; `sien` : le groupe le tient, et y passe par `passer` ; `treve` : un camp où nul ne se bat (`enTreve`) ; `ferme` : ce camp n'accueille pas la bande (`accueille`), qui n'y va pas ; `perdu` : c'était son repaire (`estPerdu`) ;
 *  `eclairer` : y envoyer `heros`, ses chances sur cent d'y bien voir, `null` à un lieu en vue ; `eclaireur` : celui qui y est déjà parti. */
export interface LieuVuDuCamp { id: IdDeLieu; aPortee: boolean; sien: boolean; treve: boolean; ferme: boolean; perdu: boolean; apports: ApportDuLieu[]; ouvertures: OuvertureDuLieu[]; mene: IdDeLieu[]; gestes: GesteDuCamp[]; passer: GesteFermable | null; eclairer: (GesteFermable & { heros: string; chances: number }) | null; eclaireur: string | null }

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
    if (noeud.kind === 'effet' && noeud.effet.type === 'ops') apports.push(...noeud.effet.ops.flatMap((op) => apportsDeLOp(op, faction)));
  });
  return apports;
}

/** Les établissements du lieu `lieu` ouverts sous `ctx` (`refusDAcces`) à qui le tient. */
const ouverturesDuLieu = (lieu: MapPlace, ctx: ConditionCtx, cat: Catalogue): OuvertureDuLieu[] =>
  placeServices(lieu, sceneDuRegistre(lieu.scene.id), cat).filter((x) => !x.acces || refusDAcces(x.acces, ctx, cat) === null).map((x) => ({
    id: x.id, nom: x.label,
    recrute: recruteAuService(x),
  }));

/** La carte vue du camp du groupe ; `null` sans camp (`campDe`). PUR. */
export function campEnVue(s: Jeu & CatalogueDeLaPartie): CampEnVue | null {
  const c = compagnieParId(s, s.compagnieDuGroupe);
  const camp = c && campDe(s, c);
  if (!c || camp === undefined || !s.worldMap) return null;
  const cat = catalogueDu(s), carte = s.worldMap;
  const ctx = conditionCtxDe(s, c.id);
  const portee = new Set(lieuxAPortee(s, c, ctx).map((p) => p.id)), siens = new Set(lieuxTenus(s, c).map((p) => p.id));
  const gestes = gestesDuCamp(s, c.id);
  const passer = (lieu: IdDeLieu): GesteFermable => ({ geste: { verbe: 'passerChezSoi', args: [c.id, lieu] }, refus: refusDePasserChezSoi(s, c.id, lieu) });
  const horsDeVue = new Set(s.reglageDuTour?.eclaireurs ? lieuxHorsDeVue(s, c) : []), eclaireur = meilleurEclaireur(s, c);
  const parti = c.eclaireur && effectifDeLaCompagnie(s, c.id).find((h) => h.id === c.eclaireur!.membre), enVoyage = parti ? nomDe(parti) : null;
  return {
    camp, logis: logisDuCamp(s, c)?.label ?? null, revenir: c.position?.lieu === camp ? null : passer(camp), rester: gesteDeTenir(s, c.id),
    lieux: carte.places.filter((p) => p.id !== camp).map((p) => {
      // Ce que le lieu vaudrait au groupe, une fois à lui.
      const sien = conditionCtxDe({ ...s, tenants: { ...s.tenants, [p.id]: c.faction ? { faction: { id: c.faction } } : { compagnie: { id: c.id } } } }, c.id);
      const treve = enTreve(s, p.id), ferme = treve && !accueille(p, c);
      return {
        id: p.id, aPortee: portee.has(p.id) && !ferme, sien: siens.has(p.id), treve, ferme, perdu: estPerdu(s, c, p), apports: apportsDuLieu(p, sien, cat, c.faction), ouvertures: ouverturesDuLieu(p, sien, cat),
        mene: [...new Set(routesConnues(carte, p.id, ctx).map((r) => otherEnd(r, p.id)))].filter((l) => l !== camp),
        gestes: gestes.filter((g) => g.lieu === p.id), passer: siens.has(p.id) ? passer(p.id) : null,
        eclairer: horsDeVue.has(p.id) && eclaireur && c.eclaireur?.lieu !== p.id ? { geste: { verbe: 'envoyerUnEclaireur', args: [c.id, p.id] }, refus: refusDEnvoyerUnEclaireur(s, c.id, p.id), heros: eclaireur.heros, chances: eclaireur.chances } : null,
        eclaireur: c.eclaireur?.lieu === p.id ? enVoyage : null,
      };
    }),
  };
}
