/**
 * LES OPS DU MONDE DE LA TENUE (MyEdO/game#5473, plan `docs/plans/2026-12-01-lieu-unique.md` § 3.2, § 3.4, § 3.6) : ce
 * que `changerDeTenant`, `presenceDeFaction` et `poserAttitude` écrivent dans l'état (`Jeu.tenants`, les présences de
 * `Jeu.worldMap`, `Jeu.attitudes`), jamais dans le document d'auteur, et leur refus pur. Joué par le canal des ops du
 * monde (`noyau/opsDuMonde.ts`).
 */
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { MapPlace, WorldMap } from './worldMap';
import type { OpDeLaTenue } from '../engine/ops';
import { cleDuNoeud, refDeLieuDe, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import type { Tenant } from '../data/schemas/grammaire/faction';
import type { Id } from '../data/schemas/grammaire/ref';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { noeudDe, tenantDesigne } from '../engine/factions';
import { t } from '../i18n';

type ChangerDeTenant = Extract<OpDeLaTenue, { op: 'changerDeTenant' }>;
type EtatDeLaTenue = Pick<Jeu, 'worldMap' | 'tenants' | 'attitudes' | 'etats' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>;
type Presences = readonly Id<'faction'>[];

/** Le porteur `p` dont les présences deviennent `ecrire(les siennes)`, retirées si vides. */
function avecLesPresences<P extends { presences?: Id<'faction'>[] }>(p: P, ecrire: (presences: Presences) => Id<'faction'>[]): P {
  const { presences: _presences, ...sans } = p;
  const presences = ecrire(p.presences ?? []);
  return { ...sans, ...(presences.length ? { presences } : {}) } as P;
}

/** La carte `carte` où les présences du nœud `ref` deviennent `ecrire(les siennes)`. */
function carteRepeuplee(carte: WorldMap, ref: RefDeLieu, ecrire: (presences: Presences) => Id<'faction'>[]): WorldMap {
  const lieu = (p: MapPlace): MapPlace => (ref.etablissement === undefined
    ? avecLesPresences(p, ecrire)
    : { ...p, services: (p.services ?? []).map((sv) => (sv.id === ref.etablissement ? avecLesPresences(sv, ecrire) : sv)) });
  return { ...carte, places: carte.places.map((p) => (p.id === ref.lieu ? lieu(p) : p)) };
}

/** Le refus d'une op qui désigne le nœud `ref` : la carte de l'état ne le porte pas. */
const refusDuNoeud = (s: Pick<Jeu, 'worldMap'>, ref: RefDeLieu): string | null =>
  (noeudDe(s.worldMap, ref) ? null : t('op.tenue.lieuInconnu', { lieu: ref.etablissement ?? ref.lieu }));

/** Le refus d'une op qui désigne la faction `id` : le catalogue de la partie (`catalogueDu`) ne la porte pas. */
const refusDeLaFaction = (s: Partial<CatalogueDeLaPartie>, id: Id<'faction'>): string | null =>
  (entreeDe('factions', id, catalogueDu(s)) ? null : t('op.tenue.factionInconnue', { faction: id }));

/** Le tenant que pose `o` sur l'état `s` ; `null` : il retire le tenant ; `undefined` : la désignation ne résout pas. */
const tenantPose = (o: ChangerDeTenant, s: Pick<Jeu, 'etats' | 'compagnieDuGroupe'>): Tenant | null | undefined =>
  (o.tenant === null ? null : tenantDesigne(o.tenant, s));

/** Le refus pur de l'op de la tenue `o` sur l'état `s` : un nœud absent de la carte de l'état, une faction inconnue du
 *  catalogue de la partie, un héros ou une compagnie que l'état ne désigne pas ; `null` : elle se joue. */
export function refusDeLOpDeLaTenue(o: OpDeLaTenue, s: EtatDeLaTenue): string | null {
  switch (o.op) {
    case 'changerDeTenant': {
      const tenant = tenantPose(o, s);
      if (tenant === undefined) return refusDuNoeud(s, refDeLieuDe(o.lieu)) ?? t('op.tenue.tenantIndesigne');
      return refusDuNoeud(s, refDeLieuDe(o.lieu)) ?? (tenant !== null && 'faction' in tenant ? refusDeLaFaction(s, tenant.faction.id) : null);
    }
    case 'presenceDeFaction': return refusDuNoeud(s, refDeLieuDe(o.lieu)) ?? refusDeLaFaction(s, o.faction.id);
    case 'poserAttitude': return refusDeLaFaction(s, o.faction.id) ?? refusDeLaFaction(s, o.relation.faction.id);
  }
}

/** L'état où l'op de la tenue `o` s'est jouée ; une op refusée (`refusDeLOpDeLaTenue`) le laisse tel quel. PUR. */
export function apresLOpDeLaTenue(o: OpDeLaTenue, s: EtatDeLaTenue): Pick<Jeu, 'worldMap' | 'tenants' | 'attitudes'> {
  const { worldMap, tenants, attitudes } = s;
  if (refusDeLOpDeLaTenue(o, s) !== null) return { worldMap, tenants, attitudes };
  switch (o.op) {
    case 'changerDeTenant':
      return { worldMap, attitudes, tenants: { ...tenants, [cleDuNoeud(refDeLieuDe(o.lieu))]: tenantPose(o, s) ?? null } };
    case 'presenceDeFaction': {
      const id = o.faction.id;
      return { tenants, attitudes, worldMap: carteRepeuplee(worldMap!, refDeLieuDe(o.lieu), (presences) => {
        const autres = presences.filter((f) => f !== id);
        return o.presente ? [...autres, id] : autres;
      }) };
    }
    case 'poserAttitude':
      return { worldMap, tenants, attitudes: { ...attitudes, [o.faction.id]: { ...attitudes[o.faction.id], [o.relation.faction.id]: o.relation.attitude } } };
  }
}

/** Joue l'op de la tenue `o` sur l'état de la partie. */
export function jouerLOpDeLaTenue(get: Get, set: Set, o: OpDeLaTenue): [] {
  set(apresLOpDeLaTenue(o, get()));
  return [];
}
