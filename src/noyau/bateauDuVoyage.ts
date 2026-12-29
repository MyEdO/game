/**
 * LE BATEAU D'UN VOYAGE : celui qu'une compagnie possède et mène sur la rivière, sans payer de passeur, au tour de campagne
 * (`TrajetDuTour.bateau`), où il l'attend à quai, sa coque et ses avaries. MyEdO/game#6516 ; Lustria 83 l.15-16, l.96,
 * l.129-158
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { abimeDuBateauSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { catalogueDu } from '../engine/catalogueDu';
import { hasCondition, isOutOfAction } from '../engine/conditions';
import { procedureDeLaVoie, vaSurLeFleuve } from '../engine/coque';
import { entreeDeNarration, type RaisonDuRefus } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { PassiveMod } from '../engine/ops/passifs';
import { possessionCapacity, possessionLabel, possessionLoadEnc, type Possession, type PossessionLocation } from '../engine/possession';
import { effectiveSize, sizeShipboardEnc } from '../engine/size';
import type { TravelMode } from '../engine/travel';
import type { BateauDesVoyageurs } from '../engine/travelStages';
import { vehicleCombatant } from '../engine/vehicle';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { compagnieDeLaPossession, effectifDeLaCompagnie, possessionLaOuEstLeGroupe } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { reprendreLaCoque, type CombattantDeRencontreOuTrajet } from './monde/coqueDeCampagne';
import { routeEnMer, type MapRoute } from './worldMap';

type AbimeDuBateau = (typeof abimeDuBateauSchema.options)[number];
export type BateauPossede = Possession & { nature: 'navire' };
type EtatDuBateau = Pick<Jeu, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tourDeCampagne'> & Partial<CatalogueDeLaPartie>;

/** Les propulsions de la fiche `vehicleId` qui la meuvent à la main de son équipage. */
const propulsionsMenees = (vehicleId: string, cat: Catalogue) =>
  (entreeDe('vehicles', vehicleId, cat)?.propulsions ?? []).flatMap((p) => ('crew' in p && p.crew !== undefined && p.m !== undefined ? [{ m: p.m, crew: p.crew, propulsion: p.propulsion.id }] : []));

/** Le bateau `vehicleId` a-t-il une voile ? Lustria 83 l.16, l.150-154 */
const aUneVoile = (vehicleId: string, cat: Catalogue): boolean =>
  propulsionsMenees(vehicleId, cat).some(({ propulsion }) => entreeDe('propulsions', propulsion, cat)?.vent === 'voiles');

/** Le Mouvement du bateau `vehicleId` que mènent `n` personnes : la meilleure de ses propulsions qu'elles suffisent à servir, 0 sans
 *  elle. Lustria 83 l.15, l.150-158 */
export const mouvementDuBateau = (vehicleId: string, n: number, cat: Catalogue): number =>
  Math.max(0, ...propulsionsMenees(vehicleId, cat).filter(({ crew }) => crew <= n).map(({ m }) => m));

/** Les bateaux de rivière que la compagnie `id` a là où elle se tient, à quai ou avec elle. PUR. Lustria 86 l.72 */
export function bateauxAQuai(s: EtatDuBateau, id: IdDeCompagnie): BateauPossede[] {
  const cat = catalogueDu(s);
  return s.possessions.filter((p): p is BateauPossede => p.nature === 'navire' && !p.destroyed && vaSurLeFleuve(p.vehicleId, cat)
    && compagnieDeLaPossession(s, p) === id && possessionLaOuEstLeGroupe(s, p, id));
}

/** Ceux qui montent à bord avec la compagnie `id`. */
const gensABord = (s: EtatDuBateau, id: IdDeCompagnie) => effectifDeLaCompagnie(s, id).filter((h) => !h.dead);

/** Pourquoi le bateau `p` de la compagnie `id` ne part pas : trop peu de bras pour lui, ou trop chargé de ce qu'il porte et de ceux
 *  que ses places d'équipage ne logent pas ; `null` : il part. PUR. Lustria 83 l.150-158 ; MDG 12 l.21-37 */
export function refusDeNaviguer(s: EtatDuBateau, id: IdDeCompagnie, p: BateauPossede): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const gens = gensABord(s, id);
  const n = gens.filter((h) => !isOutOfAction(h, cat)).length;
  if (mouvementDuBateau(p.vehicleId, n, cat) <= 0) return { motif: 'equipageSousLeMinimum', n, minimum: Math.min(...propulsionsMenees(p.vehicleId, cat).map(({ crew }) => crew)) };
  const places = entreeDe('vehicles', p.vehicleId, cat)?.ship?.crew ?? 0;
  const enTrop = gens.slice(places).reduce((enc, h) => enc + sizeShipboardEnc(cat)[effectiveSize(h.size)], 0);
  return possessionLoadEnc(p, s.possessions, cat) + enTrop > (possessionCapacity(p, cat) ?? 0) ? { motif: 'vehiculeTropCharge', vehicule: dataLabel(possessionLabel(p, cat)) } : null;
}

/** La route `route` se fait-elle sur l'eau d'un fleuve ou d'un lac : sa voie, sinon un bateau de rivière parmi ses modes, hors de la mer. */
const seNavigue = (route: MapRoute, cat: Catalogue): boolean =>
  !routeEnMer(route, cat) && (route.voie ? procedureDeLaVoie(route.voie.id, cat) === 'fleuve' : route.modes.some((m) => vaSurLeFleuve(m, cat)));

/** Les bateaux de la compagnie `id` qui peuvent prendre d'ici la route `route`. PUR. */
export const bateauxDeLaRoute = (s: EtatDuBateau, id: IdDeCompagnie, route: MapRoute): BateauPossede[] => (seNavigue(route, catalogueDu(s)) ? bateauxAQuai(s, id) : []);

/** Le bateau que la compagnie `id` mènerait en `mode` sur `route` : le premier de ce modèle qui part (`refusDeNaviguer`) ; sans un qui
 *  parte, le premier, sauf là où la route vend ce passage. PUR. */
export function bateauDeLaRoute(s: EtatDuBateau, id: IdDeCompagnie, route: MapRoute, mode: TravelMode): BateauPossede | undefined {
  const siens = bateauxDeLaRoute(s, id, route).filter((p) => p.vehicleId === mode);
  return siens.find((p) => refusDeNaviguer(s, id, p) === null) ?? (route.modes.includes(mode) ? undefined : siens[0]);
}

const coqueAbimee = (p: BateauPossede): boolean => !!p.wounds && p.wounds.current < p.wounds.max;

/** Le bateau que la compagnie `id` a pour elle maintenant : celui de son trajet, sinon, à quai où elle se tient, le premier que le voyage a
 *  abîmé, ou le premier. PUR. */
export function bateauDeLaCompagnie(s: EtatDuBateau, id: IdDeCompagnie): BateauPossede | undefined {
  const trajet = s.tourDeCampagne?.trajets[id];
  if (trajet) return s.possessions.find((p): p is BateauPossede => p.uid === trajet.bateau && p.nature === 'navire' && !p.destroyed);
  const aQuai = bateauxAQuai(s, id);
  return aQuai.find((p) => coqueAbimee(p) || !!p.conditions?.length) ?? aQuai[0];
}

/** Le bateau `apres` une feuille jouée en route, `avant` elle : les Blessures qu'elle lui rend et les avaries qu'elle lève ne tiennent que
 *  jusqu'au bout de l'expédition (`rafistolage`). PUR. Lustria 83 l.96 */
export function repareEnRoute(avant: BateauPossede, apres: BateauPossede): BateauPossede {
  const rendues = avant.wounds ? Math.max(0, (apres.wounds?.current ?? avant.wounds.max) - avant.wounds.current) : 0;
  const levees = (avant.conditions ?? []).filter(({ id }) => !apres.conditions?.some((x) => x.id === id));
  if (!rendues && !levees.length) return apres;
  const { blessures = 0, avaries = [] } = avant.rafistolage ?? {};
  return { ...apres, rafistolage: { blessures: blessures + rendues, avaries: [...avaries, ...levees] } };
}

/** L'expédition finie, le bateau `uid` reperd ce qu'on n'a réparé qu'en route ; à quai, il garde une Blessure, valeur maison.
 *  Lustria 83 l.96 */
export function lacherLeRafistolage(get: Get, set: Set, uid: string): void {
  const p = get().possessions.find((x): x is BateauPossede => x.uid === uid && x.nature === 'navire');
  if (!p?.rafistolage) return;
  const { rafistolage: { blessures, avaries }, ...sans } = p;
  const coque = coqueDuBateau(p, get().catalogue);
  const { max } = coque.wounds;
  const conditions = [...(p.conditions ?? []), ...avaries.filter(({ id }) => !p.conditions?.some((x) => x.id === id))];
  const wounds = { current: Math.max(1, (p.wounds?.current ?? max) - blessures), max };
  set((s: Jeu) => ({ possessions: s.possessions.map((x) => (x.uid === uid ? { ...sans, ...(blessures ? { wounds } : {}), ...(conditions.length ? { conditions } : {}) } : x)) }));
  get().ecrireAuJournal(entreeDeNarration(t('fleuve.rafistolage', { nom: nomDe(coque) })));
}

/** Le bateau `uid` largue ou jette ses amarres : avec ceux qu'il porte, ou à quai d'un lieu. */
export const amarrerLeBateau = (set: Set, uid: string, location: PossessionLocation): void =>
  set((s: Jeu) => ({ possessions: s.possessions.map((p) => (p.uid === uid ? { ...p, location } : p)) }));

/** Ce que les Conditions lisent d'un bateau de modèle `vehicleId`, possédé (`p`) ou d'un passeur. */
export const bateauEnLecture = (vehicleId: string, p: BateauPossede | undefined, cat: Catalogue): BateauDesVoyageurs => ({
  possede: !!p, voile: aUneVoile(vehicleId, cat), coque: !!p && coqueAbimee(p), avaries: !!p?.conditions?.length,
});

/** Le bateau de la compagnie `id` pour ses Conditions : le sien (`bateauDeLaCompagnie`), sinon celui du passeur qui la porte ; `undefined`
 *  sans bateau. PUR. */
export function bateauDesConditions(s: EtatDuBateau, id: IdDeCompagnie): BateauDesVoyageurs | undefined {
  const cat = catalogueDu(s);
  const sien = bateauDeLaCompagnie(s, id);
  if (sien) return bateauEnLecture(sien.vehicleId, sien, cat);
  const mode = s.tourDeCampagne?.trajets[id]?.mode;
  return mode !== undefined && vaSurLeFleuve(mode, cat) ? bateauEnLecture(mode, undefined, cat) : undefined;
}

/** Ce que le voyage a abîmé du bateau de la compagnie `id`. PUR. Lustria 83 l.96 */
export const abimesDuBateau = (s: EtatDuBateau, id: IdDeCompagnie): AbimeDuBateau[] => {
  const bateau = bateauDesConditions(s, id);
  return abimeDuBateauSchema.options.filter((abime) => bateau?.[abime]);
};

/** La coque du bateau `p`, à son état (`reprendreLaCoque`). */
export function coqueDuBateau(p: BateauPossede, cat: Catalogue): CombattantDeRencontreOuTrajet {
  const coque = garanti(vehicleCombatant(garanti(entreeDe('vehicles', p.vehicleId, cat), p.vehicleId, 'fiche du bateau'), p.uid, undefined, cat), p.vehicleId, 'coque du bateau');
  coque.label = dataLabel(possessionLabel(p, cat));
  reprendreLaCoque(coque, p, cat);
  return coque;
}

/** Les Compétences qui mènent un bateau. Lustria 83 l.140-146, l.154-158 */
const COMPETENCES_DE_MANOEUVRE = [{ id: 'ramer' }, { id: 'voile' }] as const;

/** Ce que le bateau `p` fait aux Tests de Ramer et de Voile de ceux qui le mènent : la manœuvre de son modèle, en DR, et le modificateur de
 *  chacune de ses avaries. Lustria 83 l.140, l.142, l.154-156 */
export function passifsDuBateau(p: BateauPossede, cat: Catalogue): PassiveMod[] {
  const skills = [...COMPETENCES_DE_MANOEUVRE];
  const dr = entreeDe('vehicles', p.vehicleId, cat)?.manoeuvre ?? 0;
  const coque = coqueDuBateau(p, cat);
  const etats = (coque.conditions ?? []).flatMap(({ id }) => (hasCondition(coque, id, cat) ? entreeDe('etats', id, cat) ?? [] : []));
  return [
    ...(dr ? [{ op: { op: 'testMod', amount: dr, unite: 'dr', skills } as const, src: { category: 'vehicles', id: p.vehicleId } as const, label: coque.label }] : []),
    ...etats.flatMap((etat) => (etat.passive ?? []).flatMap((op) => (op.op === 'testMod' ? [{ op: { ...op, skills }, src: { category: 'etats', id: etat.id } as const, label: etat.label }] : []))),
  ];
}
