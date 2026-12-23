/**
 * LES PRÉPARATIFS D'UN TRAJET (MyEdO/game#5602) : ce que la route demande à ses voyageurs, déduit des règles qui lisent
 * leur sac, les vivres de ses jours, le temps de sa saison, le Test au départ de son profil de voyage, ses Activités
 * réservées à qui tient un objet. Une route, un temps, une Activité ou un objet neuf y entre par sa donnée.
 * LDB 18 l.326-338 ; EDOC 08 l.27, l.54-90, l.131, l.163 ; CRB 100 l.46 ; Lustria 83 l.17
 */
import { activitesDEtape, refusCandidatActivite } from '../engine/activities';
import { itemCapability, type CapaciteDObjet } from '../engine/capabilities';
import { catalogueDu } from '../engine/catalogueDu';
import { objetsQuiCouvrent, walkConditionLeaves, walkFlow, type Condition, type FlowTest } from '../engine/flowCore';
import { unitesDuTrapping } from '../engine/items';
import { BANDAGES } from '../engine/healing';
import { plaiesOuvertesActives } from '../engine/plaiesOuvertes';
import { rationCount, rationsPour, vivresAssuresParmi } from '../engine/provisions';
import { ligneDeRegle } from '../engine/reglesChiffrees';
import { saisonDuProfil, temperatureDef, weatherCondition, type ProfilDeVoyage } from '../engine/travelStages';
import type { Combatant } from '../engine/types';
import { collectionDuCatalogue, ouvertParSaRegle, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Jeu } from './etat';
import { marcheursDe } from './voyageursDuTrajet';
import type { VoyageursDuTrajet } from './compagnies';
import { lignee, profilDeVoyageDeLaRoute, regionDe, routeSansEtape, type MapRoute } from './worldMap';

/** Un tronçon du trajet : sa route, et les jours qu'elle prend. */
export interface Troncon { route: MapRoute; jours: number }

/** Ce qu'un préparatif sert : la faim, les plaies à panser, un vêtement contre les intempéries, l'abri et le couchage du camp, la carte du
 *  trajet, l'objet qui aide à s'orienter, celui qu'une Activité de la route exige. */
export type SorteDePreparatif = 'vivres' | 'pansement' | 'vetement' | 'abri' | 'couchage' | 'carte' | 'orientation' | 'activite';

/** Un objet qui répond à un préparatif : son trapping, et les sujets, routes ou régions, dont l'un le spécialise. */
export interface ObjetDuPreparatif { id: string; sujets?: readonly string[] }

/** Un préparatif du trajet : sa sorte, l'Activité qui l'exige, ses voies, dont une suffit, chacune ses objets ensemble ;
 *  ce qu'il en faut, ce que les voyageurs en portent, et les unités qui manquent à chacun, par id ; `duGroupe`, un seul
 *  porteur vaut pour tous. */
export interface Preparatif {
  sorte: SorteDePreparatif;
  activite?: string;
  voies: readonly (readonly ObjetDuPreparatif[])[];
  requis: number;
  present: number;
  duGroupe: boolean;
  manques: Readonly<Record<string, number>>;
}

/** Les objets du commerce qui passent `garde`, une voie chacun. */
const voiesDuCommerce = (cat: Catalogue, garde: (o: Trapping) => boolean): ObjetDuPreparatif[][] =>
  collectionDuCatalogue('trappings', cat).filter((o) => o.price !== null && o.price !== 'ND' && ouvertParSaRegle(o, cat) && garde(o)).map((o) => [{ id: o.id }]);
type Trapping = ReturnType<typeof collectionDuCatalogue<'trappings'>>[number];

/** Les voies d'une Condition d'objets : chaque branche d'un `any`, les branches d'un `all` ensemble. */
function voiesDeLaCondition(cond: Condition): ObjetDuPreparatif[][] {
  switch (cond.kind) {
    case 'any': return cond.of.flatMap(voiesDeLaCondition);
    case 'all': return cond.of.map(voiesDeLaCondition).reduce<ObjetDuPreparatif[][]>((a, b) => a.flatMap((x) => b.map((y) => [...x, ...y])), [[]]);
    case 'hasItem': return [[{ id: cond.objet.id }]];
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

const porteLaCapacite = (h: Combatant, cap: CapaciteDObjet): boolean => (h.items ?? []).some((i) => itemCapability(i, cap));

/** Les vivres des `jours` jours de route, chaque sac le sien ; aucun sous des vivres assurés. LDB 18 l.338 ; Lustria 88 l.68 */
function vivres(voyageurs: readonly Combatant[], jours: number, cat: Catalogue): Preparatif[] {
  if (vivresAssuresParmi(voyageurs)) return [];
  const compte = voyageurs.map((h) => ({ id: h.id, requis: rationsPour(h, jours, cat), porte: rationCount(h) }));
  return [{
    sorte: 'vivres', voies: voiesDuCommerce(cat, (o) => o.capabilities?.isRations === true), duGroupe: false,
    requis: compte.reduce((n, c) => n + c.requis, 0), present: compte.reduce((n, c) => n + Math.min(c.porte, c.requis), 0),
    manques: Object.fromEntries(compte.filter((c) => c.porte < c.requis).map((c) => [c.id, c.requis - c.porte])),
  }];
}

/** Les jours de route que couvre un Bandage à qui le porte. Valeur maison MyEdO/game#5602 */
const JOURS_PAR_BANDAGE = 4;

/** Les Bandages des `jours` jours de route, chacun les siens, là où une plaie non pansée s'infecte (`plaiesOuvertesActives`).
 *  CRB 038 l.31 */
function pansements(voyageurs: readonly Combatant[], jours: number, cat: Catalogue): Preparatif[] {
  if (!plaiesOuvertesActives(cat)) return [];
  const parTete = Math.ceil(jours / JOURS_PAR_BANDAGE);
  const compte = voyageurs.map((h) => ({ id: h.id, porte: unitesDuTrapping([h], BANDAGES) }));
  return [{
    sorte: 'pansement', voies: [[{ id: BANDAGES }]], duGroupe: false, requis: parTete * voyageurs.length,
    present: compte.reduce((n, c) => n + Math.min(c.porte, parTete), 0),
    manques: Object.fromEntries(compte.filter((c) => c.porte < parTete).map((c) => [c.id, parTete - c.porte])),
  }];
}

/** Ce que demande le temps que la saison des `profils` traversés peut lever : le vêtement et l'abri qu'une température
 *  compte (`equipement`), et sous `nuits`, des nuits en route, le couchage d'une température froide. EDOC 08 l.54-90 ;
 *  CRB 100 l.46 */
function contreLeTemps(voyageurs: readonly Combatant[], profils: readonly ProfilDeVoyage[], gameTime: number, nuits: boolean, cat: Catalogue): Preparatif[] {
  const temperatures = profils.flatMap((profil) => saisonDuProfil(gameTime, profil, cat).entries).flatMap(({ weather }) => {
    const { temperature } = weatherCondition(weather.id, cat);
    const def = temperature && temperatureDef(temperature.id, cat);
    return def && ouvertParSaRegle(def, cat) ? [def] : [];
  });
  const capacites = [...new Set(temperatures.flatMap((d) => d.equipement?.capacites ?? []))];
  const abri = temperatures.some((d) => d.equipement?.abri) && regle('exposition-tente-annule', cat);
  const couchage = nuits && temperatures.some((d) => d.exposure === 'froid') && ligneDeRegle('exposition', 'couchage', {}, cat);
  const capables = (cap: CapaciteDObjet) => voiesDuCommerce(cat, (o) => o.capabilities?.[cap] === true);
  return [
    ...capacites.map((cap) => pourChacun('vetement', capables(cap), voyageurs, (h) => porteLaCapacite(h, cap))),
    ...(abri ? [pourTous('abri', capables('isShelter'), voyageurs, (h) => porteLaCapacite(h, 'isShelter'))] : []),
    ...(couchage ? [pourChacun('couchage', capables('couchage'), voyageurs, (h) => porteLaCapacite(h, 'couchage'))] : []),
  ];
}

/** Les Tests qu'un profil de voyage pose au départ. EDOC 08 l.27 ; Lustria 83 l.17 */
function testsAuDepart(profil: ProfilDeVoyage): FlowTest[] {
  const tests: FlowTest[] = [];
  if (profil.orientation) walkFlow(profil.orientation, (n) => { if (n.kind === 'test') tests.push(n.test); });
  return tests;
}

/** L'objet couvrant le trajet que lisent les Tests au départ de la route `route`, un par objet. EDOC 08 l.163 */
function cartesDeLaRoute(s: Pick<Jeu, 'worldMap'>, voyageurs: readonly Combatant[], route: string, profil: ProfilDeVoyage): Preparatif[] {
  const couvrants = new Set<string>();
  for (const test of testsAuDepart(profil)) {
    for (const cond of [...(test.difficultyBy ?? []).map((d) => d.cond), ...(test.modificateurs ?? []).flatMap((m) => m.when ?? [])]) {
      walkConditionLeaves(cond, (c) => { if (c.kind === 'hasItem' && c.duTrajet) couvrants.add(c.objet.id); });
    }
  }
  const regions = lignee(s.worldMap, regionDe(s.worldMap, { route })).map((r) => r.id);
  return [...couvrants].map((id) => pourTous('carte', [[{ id, sujets: [route, ...regions] }]], voyageurs, (h) => unitesDuTrapping(objetsQuiCouvrent([h], { routes: [route], regions }), id) > 0));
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

/** Les objets du commerce dont le passif sert une Compétence des Tests au départ des `profils`. EDOC 08 l.27 */
function pourSOrienter(voyageurs: readonly Combatant[], profils: readonly ProfilDeVoyage[], cat: Catalogue): Preparatif[] {
  const competences = new Set(profils.flatMap(testsAuDepart).flatMap((test) => [test, ...(test.ou ?? [])]).flatMap((v) => (v.skill ? [v.skill.id] : [])));
  const aides = voiesDuCommerce(cat, (o) => (o.passive ?? []).some((p) => (p.op === 'skillMod' || p.op === 'skillDRBonus') && p.skill !== undefined && competences.has(p.skill.id)));
  return aides.length ? [pourTous('orientation', aides, voyageurs, (h) => aides.some(([{ id }]) => unitesDuTrapping([h], id) > 0))] : [];
}

/** Ce qu'exigent les Activités des `profils` réservées à qui tient un objet, une fois chacune. EDOC 08 l.131 */
const pourLesActivites = (voyageurs: readonly Combatant[], profils: readonly ProfilDeVoyage[], cat: Catalogue): Preparatif[] =>
  [...new Map(profils.flatMap((profil) => activitesDEtape(profil, undefined, cat)).map((def) => [def.id, def])).values()].flatMap((def) => {
    const voies = def.when ? voiesDeLaCondition(def.when).filter((v) => v.length > 0) : [];
    return voies.length ? [{ ...pourTous('activite', voies, voyageurs, (h) => refusCandidatActivite(h, def, cat)?.motif !== 'accesReserve'), activite: def.id }] : [];
  });

/** Les préparatifs des `voyageurs` qui suivent le `trajet`, tronçon après tronçon, ceux de survie d'abord ; une route à
 *  auberges nourrit et loge, et sans le voyage par Étapes, ou sur une route sans Étape,
 *  seuls les vivres et les Bandages se lisent. PUR. */
export function preparatifsDuTrajet(s: Jeu & Partial<CatalogueDeLaPartie>, voyageurs: VoyageursDuTrajet, trajet: readonly Troncon[]): Preparatif[] {
  const cat = catalogueDu(s);
  const membres = marcheursDe(s, voyageurs).filter((h) => !h.dead);
  const dehors = trajet.filter(({ route }) => !route.inns);
  const jours = dehors.reduce((n, troncon) => n + troncon.jours, 0);
  const survie = jours > 0 ? [...vivres(membres, jours, cat), ...pansements(membres, jours, cat)] : [];
  if (!regle('voyage-etapes', cat)) return survie;
  const profilDe = ({ route }: Troncon) => profilDeVoyageDeLaRoute(s.worldMap, route.id, cat);
  const distincts = (troncons: readonly Troncon[]) => [...new Set(troncons.map(profilDe))];
  const parEtapes = trajet.filter(({ route }) => !routeSansEtape(s.worldMap, route.id));
  const tous = distincts(parEtapes);
  return [
    ...survie,
    ...contreLeTemps(membres, distincts(parEtapes.filter(({ route }) => !route.inns)), s.gameTime, jours > 1, cat),
    ...reunirLesCartes(parEtapes.flatMap((troncon) => cartesDeLaRoute(s, membres, troncon.route.id, profilDe(troncon)))),
    ...pourSOrienter(membres, tous, cat),
    ...pourLesActivites(membres, tous, cat),
  ];
}
