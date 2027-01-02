/**
 * LES PRÉPARATIFS D'UN TRAJET (MyEdO/game#5602) : ce que la route demande à ses voyageurs, déduit des règles qui lisent
 * leur sac, les vivres de ses jours, le temps de sa saison, le Test au départ de son profil de voyage, ses Activités
 * réservées à qui tient un objet. Une route, un temps, une Activité ou un objet neuf y entre par sa donnée.
 * LDB 18 l.324-336 ; EDOC 050 l.9, EDOC 052 l.9-41, EDOC 053 l.5, l.37 ; CRB 100 l.46 ; Lustria 83 l.17
 */
import { degreDuCiel } from '../engine/ciel';
import { refusCandidatActivite } from '../engine/equipageDEtape';
import { activitesDeVoyage } from '../engine/postesDEtape';
import { itemCapability, type CapaciteDObjet } from '../engine/capabilities';
import { placesDAbriDe } from '../engine/exposure';
import { catalogueDu } from '../engine/catalogueDu';
import { objetsQuiCouvrent } from '../engine/conditionsDuFlux';
import { walkConditionLeaves, walkFlow, type Condition, type FlowTest } from '../engine/flowCore';
import { unitesDuTrapping } from '../engine/items/inventaire';
import { BANDAGES } from '../engine/healing';
import { plaiesOuvertesActives } from '../engine/plaiesOuvertes';
import { manquesDeVivres, rationsPour } from '../engine/provisions';
import { ligneDeRegle } from '../engine/reglesChiffrees';
import { type ProfilDeVoyage, type SaisonDeMeteo } from '../engine/travelStages';
import type { Combatant, Difficulty } from '../engine/types';
import { collectionDuCatalogue, estPropose, ouvertParSaRegle, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import { joursANourrir, marcheursDe, profilDuTrajet } from './voyageursDuTrajet';
import type { VoyageursDuTrajet } from './compagnies';
import {
  lignee,
  regionDe,
  routeEnMer,
  routeSansEtape,
  type MapRoute,
} from './worldMap';
import { saisonDeLaRoute } from './meteoDeLaRoute';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Un tronçon du trajet : sa route, les jours qu'elle prend et ses Étapes. */
export interface Troncon { route: MapRoute; jours: number; etapes?: number; contourne?: boolean }

/** Ce qu'un préparatif sert : la faim, les plaies à panser, un vêtement contre les intempéries, l'abri et le couchage du camp, la carte du
 *  trajet, l'objet qui aide à s'orienter, celui qu'une Activité de la route exige. */
export type SorteDePreparatif = 'vivres' | 'pansement' | 'vetement' | 'abri' | 'couchage' | 'carte' | 'orientation' | 'activite';

/** Les sortes sans lesquelles la route blesse : la faim et le temps. LDB 18 l.324-336 ; EDOC 052 l.9-41 */
export const SORTES_NECESSAIRES: readonly SorteDePreparatif[] = ['vivres', 'vetement', 'abri', 'couchage'];

/** Ce qu'un préparatif apporte au Test au départ : un modificateur, un DR, la Difficulté qu'il lui donne ou les crans dont
 *  il la décale. EDOC 050 l.9 */
export type AideDuPreparatif = { mod: number } | { dr: number } | { difficulte: Difficulty } | { crans: number };

/** Un objet qui répond à un préparatif : son trapping, et les sujets, routes ou régions, dont l'un le spécialise. */
export interface ObjetDuPreparatif { id: string; sujets?: readonly string[] }

/** Un préparatif du trajet : sa sorte, l'Activité qui l'exige, ses voies, dont une suffit, chacune ses objets ensemble ;
 *  ce qu'il en faut, ce que les voyageurs en portent, et les unités qui manquent à chacun, par id ; `duGroupe`, un seul
 *  porteur vaut pour tous ; `aide`, ce qu'il apporte au Test au départ. */
export interface Preparatif {
  sorte: SorteDePreparatif;
  activite?: string;
  voies: readonly (readonly ObjetDuPreparatif[])[];
  requis: number;
  present: number;
  duGroupe: boolean;
  manques: Readonly<Record<string, number>>;
  aide?: AideDuPreparatif;
}

/** L'id d'un préparatif parmi ceux d'un trajet : sa sorte, et l'Activité ou l'objet qui le distingue. */
export const idDuPreparatif = ({ sorte, activite, voies }: Pick<Preparatif, 'sorte' | 'activite' | 'voies'>): string =>
  [sorte, activite ?? voies[0]?.map(({ id, sujets }) => [id, ...(sujets ?? [])].join('.')).join('.') ?? ''].join(':');

type Trapping = ReturnType<typeof collectionDuCatalogue<'trappings'>>[number];
/** L'objet `o` se vend-il, à un prix, sous les règles et les livres de la partie ? */
const duCommerce = (o: Trapping, cat: Catalogue): boolean => typeof o.price === 'object' && o.price !== null && ouvertParSaRegle(o, cat) && estPropose(o, cat);
/** Les objets du commerce qui passent `garde`, une voie chacun. */
const voiesDuCommerce = (cat: Catalogue, garde: (o: Trapping) => boolean): ObjetDuPreparatif[][] =>
  collectionDuCatalogue('trappings', cat).filter((o) => duCommerce(o, cat) && garde(o)).map((o) => [{ id: o.id }]);

/** Les voies d'une Condition d'objets : chaque branche d'un `any`, les branches d'un `all` ensemble. */
function voiesDeLaCondition(cond: Condition): ObjetDuPreparatif[][] {
  switch (cond.kind) {
    case 'any': return cond.of.flatMap(voiesDeLaCondition);
    case 'all': return cond.of.map(voiesDeLaCondition).reduce<ObjetDuPreparatif[][]>((a, b) => a.flatMap((x) => b.map((y) => [...x, ...y])), [[]]);
    case 'hasItem': return cond.objet && cond.natureDObjet !== 'sauvage' && cond.natureDObjet !== 'cru' ? [[{ id: cond.objet.id }]] : [[]];
    default: return [[]];
  }
}

/** Un préparatif où chaque voyageur porte le sien, présent chez qui passe `tenu`. */
function pourChacun(sorte: SorteDePreparatif, voies: Preparatif['voies'], voyageurs: readonly Combatant[], tenu: (h: Combatant) => boolean): Preparatif {
  const sans = voyageurs.filter((h) => !tenu(h));
  return { sorte, voies, requis: voyageurs.length, present: voyageurs.length - sans.length, duGroupe: false, manques: Object.fromEntries(sans.map((h) => [h.id, 1])) };
}

/** Un préparatif dont un seul porteur vaut pour tous, présent si l'un d'eux passe `tenu`. */
const pourTous = (sorte: SorteDePreparatif, voies: Preparatif['voies'], voyageurs: readonly Combatant[], tenu: (h: Combatant) => boolean): Preparatif =>
  ({ sorte, voies, requis: 1, present: voyageurs.some(tenu) ? 1 : 0, duGroupe: true, manques: {} });

/** Une tente de plus tant que les voyageurs n'y tiennent pas tous (`placesDAbri`) : celles qui logent qui reste dehors, à
 *  défaut les plus grandes. LDB 74 l.62 ; CRB 100 l.62 */
function abriPourTous(voyageurs: readonly Combatant[], cat: Catalogue): Preparatif {
  const places = (o: Trapping): number => o.capabilities?.placesDAbri ?? 0;
  const plusGrande = Math.max(...collectionDuCatalogue('trappings', cat).filter((o) => duCommerce(o, cat)).map(places));
  const dehors = voyageurs.length - placesDAbriDe(voyageurs);
  const voies = voiesDuCommerce(cat, (o) => places(o) > 0 && places(o) >= Math.min(dehors, plusGrande));
  return { sorte: 'abri', voies, requis: 1, present: dehors > 0 ? 0 : 1, duGroupe: true, manques: {} };
}

const porteLaCapacite = (h: Combatant, cap: CapaciteDObjet): boolean => (h.items ?? []).some((i) => itemCapability(i, cap));

/** Les vivres des `jours` jours de route, les sacs mis en commun ; aucun quand ils sont tous assurés. LDB 18 l.336 */
function vivres(voyageurs: readonly Combatant[], jours: number, cat: Catalogue): Preparatif[] {
  if (jours <= 0) return [];
  const requis = voyageurs.reduce((n, h) => n + rationsPour(h, jours, cat), 0);
  const manques = manquesDeVivres(voyageurs, jours, cat);
  return [{
    sorte: 'vivres', voies: voiesDuCommerce(cat, (o) => o.capabilities?.isRations === true), duGroupe: false,
    requis, present: requis - [...manques.values()].reduce((n, m) => n + m, 0),
    manques: Object.fromEntries([...manques].map(([h, m]) => [h.id, m])),
  }];
}

/** Les jours de route que couvre un Bandage à qui le porte. Valeur maison MyEdO/game#5602 */
const JOURS_PAR_BANDAGE = 4;

/** Les Bandages des `jours` jours de route, chacun les siens, là où une plaie non pansée s'infecte (`plaiesOuvertesActives`).
 *  CRB 038 l.31 */
function pansements(voyageurs: readonly Combatant[], jours: number, cat: Catalogue): Preparatif[] {
  if (!plaiesOuvertesActives(cat)) return [];
  const parTete = Math.ceil(jours / JOURS_PAR_BANDAGE);
  const compte = voyageurs.map((h) => ({ id: h.id, porte: unitesDuTrapping([h], BANDAGES, cat) }));
  return [{
    sorte: 'pansement', voies: [[{ id: BANDAGES }]], duGroupe: false, requis: parTete * voyageurs.length,
    present: compte.reduce((n, c) => n + Math.min(c.porte, parTete), 0),
    manques: Object.fromEntries(compte.filter((c) => c.porte < parTete).map((c) => [c.id, parTete - c.porte])),
  }];
}

/** Ce que demande le temps que les `saisons` traversées peuvent lever : le vêtement et l'abri qu'une température
 *  compte (`equipement`), et sous `nuits`, des nuits en route, l'abri du camp et le couchage d'une température froide.
 *  EDOC 052 l.9-41 ; LDB 09 l.552 ; CRB 100 l.46 */
function contreLeTemps(voyageurs: readonly Combatant[], saisons: readonly SaisonDeMeteo[], nuits: boolean, cat: Catalogue): Preparatif[] {
  const temperatures = saisons.flatMap(({ entries }) => entries).flatMap(({ temps }) => {
    if (!temps) return [];
    const { temperature } = degreDuCiel('temps', temps.id, cat);
    const def = temperature && degreDuCiel('temperature', temperature.id, cat);
    return def && ouvertParSaRegle(def, cat) ? [def] : [];
  });
  const capacites = [...new Set(temperatures.flatMap((d) => d.equipement?.capabilities ?? []))];
  const abri = nuits || (temperatures.some((d) => d.equipement?.abri) && regle('exposition-tente-annule', cat));
  const couchage = nuits && temperatures.some((d) => d.exposure === 'froid') && ligneDeRegle('exposition', 'couchage', {}, cat);
  const capables = (cap: CapaciteDObjet) => voiesDuCommerce(cat, (o) => o.capabilities?.[cap] === true);
  return [
    ...capacites.map((cap) => pourChacun('vetement', capables(cap), voyageurs, (h) => porteLaCapacite(h, cap))),
    ...(abri ? [abriPourTous(voyageurs, cat)] : []),
    ...(couchage ? [pourChacun('couchage', capables('couchage'), voyageurs, (h) => porteLaCapacite(h, 'couchage'))] : []),
  ];
}

/** Les Tests qu'un profil de voyage pose au départ. EDOC 050 l.9 ; Lustria 83 l.17 */
export function testsAuDepart(profil: ProfilDeVoyage): FlowTest[] {
  const tests: FlowTest[] = [];
  if (profil.orientation) walkFlow(profil.orientation, (n) => { if (n.kind === 'test') tests.push(n.test); });
  return tests;
}

/** L'objet couvrant le trajet que lisent les Tests au départ de la route `route`, un par objet, et ce qu'il leur apporte.
 *  EDOC 053 l.37 */
function cartesDeLaRoute(s: Pick<Jeu, 'worldMap'>, voyageurs: readonly Combatant[], route: string, profil: ProfilDeVoyage, cat: Catalogue = catalogueDuProcessus()): Preparatif[] {
  const couvrants = new Map<string, AideDuPreparatif | null>();
  const lire = (cond: Condition | undefined, aide: AideDuPreparatif | null) => {
    if (cond) walkConditionLeaves(cond, (c) => { if (c.kind === 'hasItem' && c.objet && c.duTrajet) couvrants.set(c.objet.id, aide); });
  };
  for (const test of testsAuDepart(profil)) {
    // lecture déclarée : l'objet que nomme chaque Condition s'emporte avant que le Test ne se décide
    for (const d of test.difficultyBy ?? []) lire(d.when, 'crans' in d ? { crans: d.crans } : { difficulte: d.difficulty });
    for (const { when, mod } of test.modificateurs ?? []) lire(when, typeof mod === 'number' ? { mod } : null);
  }
  const regions = lignee(s.worldMap, regionDe(s.worldMap, { route })).map((r) => r.id);
  return [...couvrants].map(([id, aide]) => ({ ...pourTous('carte', [[{ id, sujets: [route, ...regions] }]], voyageurs, (h) => unitesDuTrapping(objetsQuiCouvrent([h], { routes: [route], regions }), id, cat) > 0), ...(aide && { aide }) }));
}

/** Le même objet couvrant par une même région, demandé une fois : les sujets communs des deux demandes. */
const sujetsCommuns = (a: Preparatif, b: Preparatif): string[] => {
  const [[x], [y]] = [a.voies[0], b.voies[0]];
  return x.id === y.id ? x.sujets!.filter((sujet) => y.sujets!.includes(sujet)) : [];
};

/** Les cartes des routes du trajet, celles d'une même région réunies. */
const reunirLesCartes = (cartes: readonly Preparatif[]): Preparatif[] => cartes.reduce<Preparatif[]>((reunies, carte) => {
  const i = reunies.findIndex((r) => sujetsCommuns(r, carte).length > 0);
  if (i < 0) return [...reunies, carte];
  const r = reunies[i];
  return reunies.map((x, j) => (j === i ? { ...r, voies: [[{ id: r.voies[0][0].id, sujets: sujetsCommuns(r, carte) }]], present: Math.min(r.present, carte.present) } : x));
}, []);

/** Chaque objet du commerce dont le passif sert une Compétence des Tests au départ des `profils`, et son apport.
 *  EDOC 050 l.9 */
function pourSOrienter(voyageurs: readonly Combatant[], profils: readonly ProfilDeVoyage[], cat: Catalogue): Preparatif[] {
  const competences = new Set(profils.flatMap(testsAuDepart).flatMap((test) => [test, ...(test.ou ?? [])]).flatMap((v) => (v.skill ? [v.skill.id] : [])));
  const sert = (skill: { id: string } | undefined) => skill !== undefined && competences.has(skill.id);
  const aideDe = (o: Trapping): AideDuPreparatif | undefined => (o.passive ?? []).flatMap((p): AideDuPreparatif[] => {
    if (p.op === 'skillMod' && sert(p.skill) && typeof p.mod === 'number') return [{ mod: p.mod }];
    return p.op === 'skillDRBonus' && sert(p.skill) && typeof p.bonus === 'number' ? [{ dr: p.bonus }] : [];
  })[0];
  return collectionDuCatalogue('trappings', cat).filter((o) => duCommerce(o, cat)).flatMap((o) => {
    const aide = aideDe(o);
    return aide ? [{ ...pourTous('orientation', [[{ id: o.id }]], voyageurs, (h) => unitesDuTrapping([h], o.id, cat) > 0), aide }] : [];
  });
}

/** Ce qu'exigent les Activités des `profils` réservées à qui tient un objet, une fois chacune. EDOC 053 l.5 */
const pourLesActivites = (voyageurs: readonly Combatant[], profils: readonly ProfilDeVoyage[], cat: Catalogue): Preparatif[] =>
  activitesDeVoyage(profils, cat).flatMap((def) => {
    const voies = def.when ? voiesDeLaCondition(def.when).filter((v) => v.length > 0) : [];
    return voies.length ? [{ ...pourTous('activite', voies, voyageurs, (h) => refusCandidatActivite(h, def, cat)?.motif !== 'accesReserve'), activite: def.id }] : [];
  });

/** Les préparatifs des `voyageurs` qui suivent le `trajet`, tronçon après tronçon, ceux de survie d'abord ; une route à
 *  auberges nourrit et loge, une route de mer loge à bord (MDG 15 l.9), et sans le voyage par Étapes, ou sur une route sans Étape,
 *  seuls les vivres et les Bandages se lisent. PUR. */
export function preparatifsDuTrajet(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, trajet: readonly Troncon[]): Preparatif[] {
  const cat = catalogueDu(s);
  const membres = marcheursDe(s, voyageurs).filter((h) => !h.dead);
  const dehors = trajet.filter(({ route }) => !route.inns);
  const jours = dehors.reduce((n, troncon) => n + troncon.jours, 0);
  const survie = jours > 0 ? [...vivres(membres, joursANourrir(s, membres, dehors), cat), ...pansements(membres, jours, cat)] : [];
  if (!regle('voyage-etapes', cat)) return survie;
  const profilDe = ({ route, contourne }: Troncon) => profilDuTrajet(s.worldMap, route.id, contourne, cat);
  const parEtapes = trajet.filter(({ route }) => !routeSansEtape(s.worldMap, route.id));
  const tous = [...new Set(parEtapes.map(profilDe))];
  const parEtapesDehors = parEtapes.filter(({ route }) => !route.inns);
  const nuits = parEtapesDehors.filter(({ route }) => !routeEnMer(route, cat)).reduce((n, troncon) => n + troncon.jours, 0) > 1;
  const saisons = [...new Map(parEtapesDehors.map(({ route }) => saisonDeLaRoute(s, route.id, cat)).map((saison) => [saison.id, saison])).values()];
  return [
    ...survie,
    ...contreLeTemps(membres, saisons, nuits, cat),
    ...reunirLesCartes(parEtapes.flatMap((troncon) => cartesDeLaRoute(s, membres, troncon.route.id, profilDe(troncon), cat))),
    ...pourSOrienter(membres, tous, cat),
    ...pourLesActivites(membres, tous, cat),
  ];
}
