/**
 * LE BATEAU D'UN VOYAGE : celui qu'une compagnie possède et mène sur la rivière ou en mer, sans payer de passage, au tour de
 * campagne (`TrajetDuTour.bateau`), où il l'attend à quai, sa coque et ses avaries. MyEdO/game#6516, MyEdO/game#8024 ;
 * Lustria 83 l.15-16, l.96, l.129-158
 */
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { isOutOfAction } from '../engine/poseDesEtats';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
import { abimeDuBateauSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { cargoTotalEnc } from '../engine/cargo';
import { catalogueDu } from '../engine/catalogueDu';
import { hasCondition } from '../engine/conditions';
import { procedureDeLaVoie, vaParLaProcedure, vaSurLeFleuve } from '../engine/coque';
import { entreeDeNarration } from '../engine/journal';
import { nomDe } from '../engine/nom';
import type { PassiveMod } from '../engine/ops/passifs';
import { possessionCapacity, possessionLabel, possessionLoadEnc, type Possession, type PossessionLocation } from '../engine/possession';
import { effectiveSize, sizeShipboardEnc } from '../engine/size';
import type { BateauDesVoyageurs } from '../engine/travelStages';
import { vehicleCombatant } from '../engine/vehicle';
import { maxBy } from '../engine/pick';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { avarieDeLaPropulsion, mApresAvarie, propulsionAvarieeDuNavire, type PropulsionEnVigueur } from '../engine/shipCritical';
import { relaieSesBordees } from '../engine/seaNavigation';
import { peutTenter } from '../engine/skills';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { compagnieDeLaPossession, compagnieParId, effectifDeLaCompagnie, possessionLaOuEstLeGroupe } from './compagnies';
import type { IdDeCompagnie, IdDePossession } from './designations';
import type { EtatObserve, Jeu } from './etat';
import type { Get, Set } from './flowTypes';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { estLeNavireDeCampagne, reprendreLaCoque, type CombattantDeRencontreOuTrajet } from './monde/coqueDeCampagne';
import { routeEnMer, type MapRoute } from './worldMap';

type AbimeDuBateau = (typeof abimeDuBateauSchema.options)[number];
export type BateauPossede = Possession & { nature: 'navire' };
/** Ce que lit le chargement d'un bateau à quai (`bateauxAQuai`, `chargeHorsVrac`). */
export type EtatDuQuai = Pick<EtatObserve, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'> & Partial<CatalogueDeLaPartie>;
type EtatDuBateau = Pick<EtatObserve, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tourDeCampagne'> & Partial<Pick<Jeu, 'vessel' | 'travelPlan'>> & Partial<CatalogueDeLaPartie>;

/** Les propulsions de la fiche `vehicleId` qui la meuvent à la main de son équipage. */
const propulsionsMenees = (vehicleId: string, cat: Catalogue) =>
  (entreeDe('vehicles', vehicleId, cat)?.propulsions ?? []).flatMap((p) => ('crew' in p && p.crew !== undefined && p.m !== undefined ? [{ m: p.m, crew: p.crew, propulsion: p.propulsion.id }] : []));

/** Le bateau `vehicleId` a-t-il une voile ? Lustria 83 l.16, l.150-154 */
const aUneVoile = (vehicleId: string, cat: Catalogue): boolean =>
  propulsionsMenees(vehicleId, cat).some(({ propulsion }) => entreeDe('propulsions', propulsion, cat)?.vent === 'voiles');

/** La propulsion que `n` personnes donnent au bateau `vehicleId` : la plus vive de celles qu'elles suffisent à servir, à vitesse égale celle qui en demande le moins. Lustria 83 l.15, l.150-158 */
const propulsionMenee = (vehicleId: string, n: number, cat: Catalogue) =>
  propulsionsMenees(vehicleId, cat).filter(({ crew }) => crew <= n).sort((a, b) => b.m - a.m || a.crew - b.crew)[0];

/** Le Mouvement du bateau `vehicleId` que mènent `n` personnes (`propulsionMenee`), 0 sans propulsion. Lustria 83 l.15 */
export const mouvementDuBateau = (vehicleId: string, n: number, cat: Catalogue): number => propulsionMenee(vehicleId, n, cat)?.m ?? 0;

/** Le bateau `vehicleId` que mènent `n` personnes vogue-t-il de nuit (`relaieSesBordees`). MDG 78 l.75 */
export const bateauVogueDeNuit = (vehicleId: string, n: number, cat: Catalogue): boolean => {
  const menee = propulsionMenee(vehicleId, n, cat);
  return menee !== undefined && relaieSesBordees(menee.crew, n, entreeDe('vehicles', vehicleId, cat)?.ship?.crew, cat);
};

/** Les bateaux que la compagnie `id` a là où elle se tient, à quai ou avec elle. PUR. Lustria 86 l.72 */
export function bateauxAQuai(s: EtatDuQuai, id: IdDeCompagnie): BateauPossede[] {
  return s.possessions.filter((p): p is BateauPossede => p.nature === 'navire' && !p.destroyed
    && compagnieDeLaPossession(s, p) === id && possessionLaOuEstLeGroupe(s, p, id));
}

/** Ceux qui montent à bord avec la compagnie `id`. */
const gensABord = (s: EtatDuQuai, id: IdDeCompagnie) => effectifDeLaCompagnie(s, id).filter((h) => !h.dead);

/** Une avarie du bateau `p` l'empêche-t-elle d'avancer : l'un de ses États met son Mouvement à zéro. PUR. Lustria 83 l.139 */
export const bateauArrete = (p: BateauPossede, cat: Catalogue): boolean =>
  (p.conditions ?? []).some(({ id }) => entreeDe('etats', id, cat)?.passive?.some((op) => op.op === 'moveScale' && op.num === 0));

/** L'Encombrement que prennent hors du vrac, sur le bateau `p` de la compagnie `id`, ses biens, ce qu'on y a embarqué, et ceux que ses places
 *  d'équipage ne logent pas. PUR. MDG 54 l.21-37 */
export function chargeHorsVrac(s: EtatDuQuai, id: IdDeCompagnie, p: BateauPossede): number {
  const cat = catalogueDu(s);
  const places = entreeDe('vehicles', p.vehicleId, cat)?.ship?.crew ?? 0;
  return gensABord(s, id).slice(places).reduce((enc, h) => enc + sizeShipboardEnc(cat)[effectiveSize(h.size)], possessionLoadEnc({ ...p, cargo: [] }, s.possessions, cat));
}

/** Pourquoi le bateau `p` de la compagnie `id` ne part pas : trop peu de bras pour lui, ou trop chargé de ce qu'il porte et de ceux
 *  que ses places d'équipage ne logent pas ; `null` : il part. PUR. Lustria 83 l.150-158 ; MDG 54 l.21-37 */
export function refusDeNaviguer(s: EtatDuBateau, id: IdDeCompagnie, p: BateauPossede): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const n = gensABord(s, id).filter((h) => !isOutOfAction(h, cat)).length;
  if (mouvementDuBateau(p.vehicleId, n, cat) <= 0) return { motif: 'equipageSousLeMinimum', n, minimum: Math.min(...propulsionsMenees(p.vehicleId, cat).map(({ crew }) => crew)) };
  return chargeHorsVrac(s, id, p) + cargoTotalEnc(p.cargo ?? []) > (possessionCapacity(p, cat) ?? 0) ? { motif: 'vehiculeTropCharge', vehicule: dataLabel(possessionLabel(p, cat)) } : null;
}

/** La route `route` se fait-elle sur l'eau d'un fleuve ou d'un lac : sa voie, sinon un bateau de rivière parmi ses modes, hors de la mer. */
export const seNavigue = (route: MapRoute, cat: Catalogue): boolean =>
  !routeEnMer(route, cat) && (route.voie ? procedureDeLaVoie(route.voie.id, cat) === 'fleuve' : route.modes.some((m) => vaSurLeFleuve(m, cat)));

/** Le bateau `vehicleId` va-t-il sur l'eau de la route `route` : la mer, ou son fleuve (`seNavigue`), par l'une de ses voies. PUR. */
export const suitLaRoute = (vehicleId: string, route: MapRoute, cat: Catalogue): boolean =>
  (routeEnMer(route, cat) ? vaParLaProcedure(vehicleId, 'mer', cat) : seNavigue(route, cat) && vaSurLeFleuve(vehicleId, cat));

/** Les bateaux de la compagnie `id` qui peuvent prendre d'ici la route `route`. PUR. */
export function bateauxDeLaRoute(s: EtatDuBateau, id: IdDeCompagnie, route: MapRoute): BateauPossede[] {
  const cat = catalogueDu(s);
  return seNavigue(route, cat) || routeEnMer(route, cat) ? bateauxAQuai(s, id).filter((p) => suitLaRoute(p.vehicleId, route, cat)) : [];
}

/** Le bateau `uid` de la compagnie `id`, s'il peut prendre d'ici la route `route` ; `undefined` sans lui, ou sans `uid`. PUR. */
export const bateauDeLaRoute = (s: EtatDuBateau, id: IdDeCompagnie, route: MapRoute, uid: IdDePossession | undefined): BateauPossede | undefined =>
  (uid === undefined ? undefined : bateauxDeLaRoute(s, id, route).find((p) => p.uid === uid));

/** Une propulsion du bateau, `menee` quand il avance par elle à la main de sa compagnie. */
export type PropulsionTenue = PropulsionEnVigueur & { menee: boolean };

/** La propulsion du bateau `p` de la compagnie `id` sur la route `route` : parmi celles qui le meuvent encore, que ses bras servent et que l'un
 *  d'eux sait mener (`menee`), la plus rapide, avaries comptées (`mApresAvarie`) ; à défaut la première qui le meut. PUR. MDG 60 l.7-14 ; MDG 54 l.21 ; LDB 09 l.30 */
export function propulsionTenue(s: EtatDuQuai, id: IdDeCompagnie, p: BateauPossede, route: MapRoute): PropulsionTenue | null {
  const cat = catalogueDu(s);
  const bras = gensABord(s, id).filter((h) => !isOutOfAction(h, cat));
  const tenue = ({ crew, competence }: Pick<PropulsionEnVigueur, 'crew' | 'competence'>) => crew <= bras.length && bras.some((h) => peutTenter(h, { skill: competence }, cat));
  const coque = coqueDuBateau(p, cat);
  const menees = propulsionsDuNavire(p.vehicleId, p.upgrades, route.voie?.id, cat).map((x) => ({ ...x, avarie: avarieDeLaPropulsion(x.propulsion, coque, cat) }))
    .filter((x) => !x.avarie.bloque && tenue(x));
  const menee = maxBy(menees, ({ m, avarie }) => mApresAvarie(m, avarie))?.item;
  if (menee) return { ...menee, menee: true };
  const propulsion = propulsionAvarieeDuNavire(p.vehicleId, p.upgrades, route.voie?.id, coque, undefined, cat);
  return propulsion && { ...propulsion, menee: false };
}

/** Le bateau d'où la compagnie `id` guette d'ici la route `route` : le premier de ceux qui peuvent la prendre (`bateauxDeLaRoute`), qui part
 *  (`refusDeNaviguer`) et qu'elle sait mener (`propulsionTenue`) ; `undefined` sans lui. PUR. Valeur maison. MyEdO/game#8024 */
export const bateauDuGuet = (s: EtatDuBateau, id: IdDeCompagnie, route: MapRoute): BateauPossede | undefined =>
  bateauxDeLaRoute(s, id, route).find((p) => refusDeNaviguer(s, id, p) === null && !!propulsionTenue(s, id, p, route)?.menee);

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
 *  jusqu'au bout de l'expédition (`blessuresRafistolees`, `avariesRafistolees`). PUR. Lustria 83 l.96 */
export function repareEnRoute(avant: BateauPossede, apres: BateauPossede): BateauPossede {
  const rendues = avant.wounds ? Math.max(0, (apres.wounds?.current ?? avant.wounds.max) - avant.wounds.current) : 0;
  const { blessuresRafistolees: blessures = 0, avariesRafistolees: avaries = [] } = avant;
  const levees = (avant.conditions ?? []).filter(({ id }) => ![...(apres.conditions ?? []), ...avaries].some((x) => x.id === id));
  if (!rendues && !levees.length) return apres;
  return { ...apres, blessuresRafistolees: blessures + rendues, avariesRafistolees: [...avaries, ...levees] };
}

/** L'expédition finie, le bateau `uid` reperd ce qu'on n'a réparé qu'en route ; à quai, il garde une Blessure, valeur maison.
 *  Lustria 83 l.96 */
export function lacherLeRafistolage(get: Get, set: Set, uid: string): void {
  const p = get().possessions.find((x): x is BateauPossede => x.uid === uid && x.nature === 'navire');
  if (!p?.blessuresRafistolees && !p?.avariesRafistolees) return;
  const { blessuresRafistolees: blessures = 0, avariesRafistolees: avaries = [], ...sans } = p;
  const coque = coqueDuBateau(p, get().catalogue);
  const { max } = coque.wounds;
  const conditions = [...(p.conditions ?? []), ...avaries.filter(({ id }) => !p.conditions?.some((x) => x.id === id))];
  const wounds = { current: Math.max(1, (p.wounds?.current ?? max) - blessures), max };
  set((s: Jeu) => ({ possessions: s.possessions.map((x) => (x.uid === uid ? { ...sans, ...(blessures ? { wounds } : {}), ...(conditions.length ? { conditions } : {}) } : x)) }));
  get().ecrireAuJournal(entreeDeNarration(t('fleuve.rafistolage', { nom: nomDe(coque) })));
}

/** Faute de qui répare, les voyageurs bricolent ce qui arrête leur bateau `uid` (`bateauArrete`) : il repart, l'avarie ne tient que jusqu'au
 *  bout de l'expédition (`repareEnRoute`). Lustria 83 l.139 */
export const bricolerLeBateau = (set: Set, uid: IdDePossession, cat: Catalogue): void => set((s: Jeu) => ({
  possessions: s.possessions.map((p) => (p.uid !== uid || p.nature !== 'navire' ? p
    : repareEnRoute(p, { ...p, conditions: p.conditions?.filter((c) => !bateauArrete({ ...p, conditions: [c] }, cat)) }))),
}));

/** Quand la compagnie `id` quitte son lieu, ses bateaux qu'aucun trajet ne porte y restent à quai. Lustria 86 l.72 */
export function laisserLesBateauxAQuai(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const lieu = compagnieParId(s, id)?.position?.lieu;
  if (lieu === undefined) return;
  for (const p of bateauxAQuai(s, id)) if (p.location.kind === 'avec-son-proprietaire') amarrerLeBateau(set, p.uid, { kind: 'au-lieu', ref: { lieu } });
}

/** Le héros `heroId` parti avec ses biens, le bateau qui porte sa compagnie reste à elle : au premier de ses membres vivants qui reste. */
export function gardienDuBateau(s: EtatDuBateau, heroId: string): { uid: IdDePossession; ownerId: string } | undefined {
  const trajet = Object.entries(s.tourDeCampagne?.trajets ?? {}).find(([, t]) => t?.bateau !== undefined && s.possessions.some((p) => p.uid === t.bateau && p.ownerId === heroId));
  const reste = trajet && gensABord(s, trajet[0]).find((h) => h.id !== heroId);
  return reste && { uid: trajet[1]!.bateau!, ownerId: reste.id };
}

/** Le bateau `uid` largue ou jette ses amarres : avec ceux qu'il porte, ou à quai d'un lieu, au bout d'une traversée de `milles`
 *  (`lastVoyageMilles`). MDG 81 l.59 */
export const amarrerLeBateau = (set: Set, uid: string, location: PossessionLocation, milles?: number): void =>
  set((s: Jeu) => ({ possessions: s.possessions.map((p) => (p.uid !== uid ? p : p.nature === 'navire' && milles !== undefined ? { ...p, location, lastVoyageMilles: milles } : { ...p, location })) }));

/** Ce que les Conditions lisent d'un bateau de modèle `vehicleId`, possédé (`p`) ou d'un passeur. */
export const bateauEnLecture = (vehicleId: string, p: BateauPossede | undefined, cat: Catalogue): BateauDesVoyageurs => ({
  possede: !!p, voile: aUneVoile(vehicleId, cat), coque: !!p && coqueAbimee(p), avaries: !!p?.conditions?.length,
});

/** Le bateau de la compagnie `id` pour ses Conditions : le sien (`bateauDeLaCompagnie`), sinon celui du passeur qui la porte ; `undefined`
 *  sans bateau. Hors du tour, le navire de campagne qui porte le groupe. PUR. */
export function bateauDesConditions(s: EtatDuBateau, id: IdDeCompagnie): BateauDesVoyageurs | undefined {
  const cat = catalogueDu(s);
  const sien = bateauDeLaCompagnie(s, id);
  if (sien) return bateauEnLecture(sien.vehicleId, sien, cat);
  if (id === s.compagnieDuGroupe && !s.tourDeCampagne && s.vessel && s.travelPlan && estLeNavireDeCampagne(s.travelPlan.vehicle, s.vessel)) {
    const { vehicleId, wounds, conditions } = s.vessel;
    return { possede: true, voile: aUneVoile(vehicleId, cat), coque: !!wounds && wounds.current < wounds.max, avaries: !!conditions?.length };
  }
  const mode = s.tourDeCampagne ? s.tourDeCampagne.trajets[id]?.mode : id === s.compagnieDuGroupe ? s.travelPlan?.mode : undefined;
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

/** Ce que la manœuvre du modèle `vehicleId` fait aux Tests de Ramer et de Voile de ceux qu'il porte, en DR. Lustria 83 l.152-154 */
export function passifsDuModele(vehicleId: string, cat: Catalogue): PassiveMod[] {
  const fiche = garanti(entreeDe('vehicles', vehicleId, cat), vehicleId, 'fiche du bateau');
  return fiche.manoeuvre ? [{ op: { op: 'testMod', amount: fiche.manoeuvre, unite: 'dr', skills: [...COMPETENCES_DE_MANOEUVRE] } as const, src: { category: 'vehicles', id: vehicleId } as const, label: fiche.label }] : [];
}

/** Ce que le bateau `p` fait aux Tests de Ramer et de Voile de ceux qui le mènent : la manœuvre de son modèle (`passifsDuModele`), et le modificateur de
 *  chacune de ses avaries. Lustria 83 l.140, l.142, l.154-156 */
export function passifsDuBateau(p: BateauPossede, cat: Catalogue): PassiveMod[] {
  const skills = [...COMPETENCES_DE_MANOEUVRE];
  const coque = coqueDuBateau(p, cat);
  const etats = (coque.conditions ?? []).flatMap(({ id }) => (hasCondition(coque, id, cat) ? entreeDe('etats', id, cat) ?? [] : []));
  return [
    ...passifsDuModele(p.vehicleId, cat),
    ...etats.flatMap((etat) => (etat.passive ?? []).flatMap((op) => (op.op === 'testMod' ? [{ op: { ...op, skills }, src: { category: 'etats', id: etat.id } as const, label: etat.label }] : []))),
  ];
}
