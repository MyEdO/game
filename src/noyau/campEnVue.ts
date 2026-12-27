/**
 * LA CARTE VUE DU CAMP (`noyau/camps.ts`, MyEdO/game#7875) : le camp du groupe, et chaque lieu de la carte : s'il est à sa portée ou à
 * lui, ce qu'il rapporte et ce qu'il ouvre à qui le tient, les lieux où il mène, les ordres qui s'y donnent. Lecteur PUR.
 */
import type { ExposureLevel } from '../engine/corruption';
import { evalCondition, refusDAcces, walkFlow, type ConditionCtx } from '../engine/flowCore';
import type { GameOp } from '../engine/ops';
import { catalogueDu } from '../engine/catalogueDu';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { GesteFermable } from './actionsDuNoyau';
import { conditionCtxDe } from './bourseFlow';
import { campDe, enTreve, lieuxAPortee, lieuxTenus } from './camps';
import { compagnieParId } from './compagnies';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { logisDuCamp } from './lieuFlow';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { gesteDeTenir, gestesDuCamp, refusDePasserChezSoi, type GesteDuCamp } from './tourDeCampagne';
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

/** Un lieu vu du camp ; `sien` : le groupe le tient, et y passe par `passer` ; `treve` : un camp où nul ne se bat (`enTreve`). */
export interface LieuVuDuCamp { id: IdDeLieu; aPortee: boolean; sien: boolean; treve: boolean; apports: ApportDuLieu[]; ouvertures: OuvertureDuLieu[]; mene: IdDeLieu[]; gestes: GesteDuCamp[]; passer: GesteFermable | null }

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
    case 'corruptionExposure': return op.level ? [{ genre: 'exposition', niveau: op.level }] : [];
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
    recrute: x.offres.some((o) => !walkFlow(o.flow, (n) => (n.kind === 'effet' && n.effet.type === 'offrirDesRecrues' ? 'stop' : undefined))),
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
  return {
    camp, logis: logisDuCamp(s, c)?.label ?? null, revenir: c.position?.lieu === camp ? null : passer(camp), rester: gesteDeTenir(s, c.id),
    lieux: carte.places.filter((p) => p.id !== camp).map((p) => {
      // Ce que le lieu vaudrait au groupe, une fois à lui.
      const sien = conditionCtxDe({ ...s, tenants: { ...s.tenants, [p.id]: c.faction ? { faction: { id: c.faction } } : { compagnie: { id: c.id } } } }, c.id);
      return {
        id: p.id, aPortee: portee.has(p.id), sien: siens.has(p.id), treve: enTreve(s, p.id), apports: apportsDuLieu(p, sien, cat, c.faction), ouvertures: ouverturesDuLieu(p, sien, cat),
        mene: [...new Set(routesConnues(carte, p.id, ctx).map((r) => otherEnd(r, p.id)))].filter((l) => l !== camp),
        gestes: gestes.filter((g) => g.lieu === p.id), passer: siens.has(p.id) ? passer(p.id) : null,
      };
    }),
  };
}
