/**
 * LE SCÉNARIO D'UNE RENCONTRE DU TOUR (`ReglageDuTour.scenarios`) : qui défend, le scénario tiré à sa situation, et sa fin
 * posée sur une copie de la scène de son plateau. Dérivé de la graine du tour et de l'état du monde, jamais sauvé.
 * Valeur d'adaptation MyEdO/game#5215
 */
import type { z } from 'zod';
import type { Id } from '../data/schemas/grammaire/ref';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { scenarioDeBatailleSchema } from '../data/schemas/defs-scenes/reglages';
import { tenantDe } from '../engine/factions';
import type { AnnonceDEvenement } from '../data/schemas/grammaire/evenementDeRound';
import type { ExposureLevel } from '../engine/corruption';
import { interpolate } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { hash32, seedStream, tirerAuPoids } from '../lib/hash';
import { maxBy } from '../engine/pick';
import { compagnieParId, enLice, membresDebout, tenantDeLaCompagnie, menaceDe } from './compagnies';
import { estRentreeDefendre } from './croisement';
import type { IdDeCompagnie } from './designations';
import { factionQuiTient } from './carteEnVue';
import type { Compagnie, Jeu} from './etat';
import { CAMPS_ADVERSES, type CampDeLaRencontre } from '../engine/relations';
import { introductionDuScenario, nombreDArrivees } from './objectifDeBataille';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { bordsDuDeploiement, milieuDuPlateau } from './monde/bordsDuPlateau';
import { casesDuRect, inRect, tientDebout } from './monde/combatGeometry';
import { tileKey, type Pt } from './monde/path';
import { isDescriptiveZone, rectJouable, startOf, type EncounterDef, type Scene, type SceneEffectZone, type VictoryCondition } from './monde/scene';
import { clesDeLaRencontre, plateauDeLaRencontre } from './tourDeCampagne/rencontre';
import { type RencontreDuTour } from './tourDeCampagne/etat';
import { placeById } from './worldMap';
import { tableTotale } from '../lib/tableTotale';
import type { PersonneEnBataille } from './etatDeBataille';

/** Un scénario de bataille du jeu (`scenarioDeBatailleSchema`), ses objets et ses situations. */
export type ScenarioDeBataille = z.output<typeof scenarioDeBatailleSchema>;
type ObjetsDeScenario = NonNullable<ScenarioDeBataille['objets']>;
type SituationDeBataille = ScenarioDeBataille['situations'][number];

/** Un objet du scénario tiré : lui, ce qu'il contient, et sa case, son porteur, le lieu qui le cache, ou celui dont il gît au fond de l'eau. */
export interface ObjetTire { objet: string; contenu: string[]; ou: { case: Pt } | { porteur: string } | { cache: string } | { fond: string } }

/** La personne du scénario tirée : son personnage de campagne et sa case, l'autel au pied duquel elle est attachée, ou les lieux où elle erre ; sa prime. */
interface PersonneTiree { preset: string; pos: Pt; autel?: { decor: IdDuDecor; aSesPieds?: IdDuDecor; pos: Pt }; itineraire: string[]; prime: string[] }
type IdDuDecor = NonNullable<NonNullable<ScenarioDeBataille['personne']>['liee']>['decor'];

/** Les entités que le scénario ajoute au plateau : sa personne, et l'autel où elle est attachée. */
const PERSONNE = 'personne-du-scenario', AUTEL = 'autel-du-scenario', A_SES_PIEDS = 'pied-de-l-autel';

/** Le scénario d'une rencontre, ses camps, le rang de celui qui défend (`RencontreDuTour.camps`), les autres attaquant, les lieux du plateau qu'il
 *  dispute ou fait fouiller, ses objets, sa personne, les membres de la réserve du défenseur, les chefs présents qui ont déjà défendu ce lieu (`chefsQuiOntDefendu`), les camps qui ont pu piéger le plateau (`campsPiegeurs`), et pour une fin aux bords le nombre
 *  d'arrivées que dit la phrase de chaque camp (`nombreDArrivees`) : le sien s'il vise un bord, sinon le plus petit des attaquants. */
export interface ScenarioTire { scenario: ScenarioDeBataille; camps: readonly CampDeLaRencontre[]; defenseur: number; lieux: SceneEffectZone[]; objets: ObjetTire[]; personne?: PersonneTiree; reserve: string[]; aguerris: string[]; piegeurs: number[]; nombres?: number[]; evenement?: EvenementTire }

/** Ce qui surviendra dans la bataille d'une rencontre du tour (`ReglageDuTour.evenementsDeBataille`), au Round où il survient. */
interface EvenementTire { round: number; annonce: AnnonceDEvenement; flow: FlowDeScene }

/** Le scénario qu'ouvre le combat (`lancerLeCombat`) : son nom, la phrase de chaque camp, ses objets, l'exposition de
 *  leurs porteurs et si le fuyard les lâche, sa personne, le camp au milieu du plateau (`encercle`), les lieux à fouiller, les chefs aguerris au lieu, les camps piégeurs (`ScenarioTire`), et la réserve d'un camp, ses membres et le Round où elle entre. */
export interface PoseDuScenario {
  label: string;
  annonce: Partial<Record<CampDeLaRencontre, string>>;
  objets: ObjetTire[];
  exposition?: ExposureLevel;
  lachesEnFuite?: true;
  personne?: PersonneEnBataille;
  encercle?: CampDeLaRencontre;
  aFouiller: string[];
  aguerris: string[];
  piegeurs?: CampDeLaRencontre[];
  reserve?: { camp: CampDeLaRencontre; membres: string[]; auRound: number };
}

/** Les lieux nommés du plateau `scene` : ses zones descriptives (`isDescriptiveZone`) hors pièces d'un bâtiment. */
export const lieuxDuPlateau = (scene: Scene): SceneEffectZone[] =>
  (scene.effectZones ?? []).filter((z) => isDescriptiveZone(z) && z.presentation === undefined);

/** Les cases du plateau `scene` entre les deux bords de `enc`, à la moitié centrale de l'axe qui les sépare, où l'on tient
 *  debout depuis le départ du groupe (`tientDebout`). */
function casesEntreLesBords(scene: Scene, enc: EncounterDef, cat: Catalogue): Pt[] {
  const depart = garanti(startOf(scene), scene.id, 'départ du groupe');
  const zone = rectJouable(scene);
  const [{ bord }] = bordsDuDeploiement(scene, enc, 1, cat);
  const milieu = bord.w < zone.w
    ? { ...zone, x: zone.x + Math.floor(zone.w / 4), w: Math.ceil(zone.w / 2) }
    : { ...zone, y: zone.y + Math.floor(zone.h / 4), h: Math.ceil(zone.h / 2) };
  const debout = tientDebout(scene, depart, new Set(), cat);
  return casesDuRect(milieu).filter((p) => debout(p.x, p.y));
}

/** Un nombre de la fourchette, par un nombre du flux. */
const nombreTire = ([min, max]: ObjetsDeScenario['count'], tirage: () => number): number => min + Math.floor(tirage() * (max - min + 1));

/** `n` éléments distincts de `liste`, ou tous s'il y en a moins, un nombre du flux chacun. */
function tirerDistincts<T>(liste: readonly T[], n: number, tirage: () => number): T[] {
  const reste = [...liste];
  return Array.from({ length: Math.min(n, liste.length) }, () => reste.splice(Math.floor(tirage() * reste.length), 1)[0]);
}

/** Les objets des lots `lots`, chacun en son nombre. */
const lotsTires = (lots: ObjetsDeScenario['contenu'], tirage: () => number): string[] =>
  (lots ?? []).flatMap((l) => Array.from({ length: nombreTire(l.count, tirage) }, () => l.objet));

/** Les cases `cases` du plateau `scene` où nul personnage ne se tient. */
const sansPersonne = (scene: Scene, cases: readonly Pt[]): Pt[] =>
  cases.filter((p) => !scene.entities.some((e) => e.kind === 'personnage' && e.pos.x === p.x && e.pos.y === p.y && !e.z));

/** Les cases du milieu du plateau `scene` (`milieuDuPlateau`) où l'on tient debout. */
const casesDuMilieu = (scene: Scene, enc: EncounterDef, cat: Catalogue): Pt[] =>
  sansPersonne(scene, casesEntreLesBords(scene, enc, cat)).filter((p) => inRect(p, milieuDuPlateau(scene)));

/** Une case du milieu du plateau `scene`, sinon entre les deux bords, par un nombre du flux. */
function caseAuMilieu(scene: Scene, enc: EncounterDef, tirage: () => number, cat: Catalogue): Pt {
  const milieu = casesDuMilieu(scene, enc, cat);
  const [p] = tirerDistincts(milieu.length ? milieu : casesEntreLesBords(scene, enc, cat), 1, tirage);
  return garanti(p, scene.id, 'case au milieu du plateau');
}

/** Les cases du milieu du plateau `scene` où dresser un autel : on en fait le tour, et l'on se tient à son pied. */
function placesDAutel(scene: Scene, enc: EncounterDef, cat: Catalogue): Pt[] {
  const cases = casesDuMilieu(scene, enc, cat), libre = new Set(cases.map((p) => tileKey(p.x, p.y)));
  return cases.filter((p) => !scene.entities.some((e) => e.kind === 'prop' && e.pos.x === p.x && e.pos.y === p.y)
    && [-1, 0, 1].every((dx) => [-1, 0, 1].every((dy) => libre.has(tileKey(p.x + dx, p.y + dy)))));
}

/** La minute où la compagnie `id` est arrivée au lieu `lieu` : celle du départ d'où vient son dernier fait `arrivee`
 *  (`EtatDeJeu.faitsDuTour`) ; sans arrivée, elle y a toujours été. */
function minuteDArrivee(s: Pick<Jeu, 'faitsDuTour'>, id: IdDeCompagnie, lieu: string): number {
  const origines = s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'arrivee' && fait.compagnie.id === id && fait.lieu.id === lieu ? [fait.origine] : []));
  const depart = s.faitsDuTour.find(({ rang }) => rang === origines[origines.length - 1])?.fait;
  return depart?.genre === 'depart' ? depart.arrivee : -Infinity;
}

/** La situation du lieu `lieu` quand personne n'y rentre. */
const situationDuLieu = (s: Jeu, lieu: IdDeLieu): 'gardee' | 'tenu' | 'libre' =>
  (s.compagnies.some((c) => c.position?.lieu === lieu && menaceDe(s, c) !== undefined && enLice(s, c)) ? 'gardee' : tenantDe(s, { lieu }) === null ? 'libre' : 'tenu');

/** La situation de la rencontre `r` et le rang du camp qui y défend : celui qui compte une menace, sinon une compagnie rentrée défendre le lieu ou de son tenant
 *  (`tenantDeLaCompagnie`), sinon le premier arrivé ; `null` quand rien ne les départage. */
function situationDe(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): { situation: SituationDeBataille; defenseur: number | null } {
  if (!('lieu' in r)) return { situation: 'chemin', defenseur: null };
  const gardien = r.camps.findIndex((camp) => camp.some((id) => menaceDe(s, compagnieParId(s, id)) !== undefined));
  if (gardien !== -1) return { situation: 'gardee', defenseur: gardien ? 1 : 0 };
  const tenant = tenantDe(s, r.lieu);
  const situation = r.camps.flat().some((id) => estRentreeDefendre(s, id, r.lieu.lieu)) ? 'rentre' : situationDuLieu(s, r.lieu.lieu);
  const tient = r.camps.findIndex((camp) => camp.some((id) => tenantDeLaCompagnie(s, tenant, garanti(compagnieParId(s, id), id, 'compagnie de la rencontre'))));
  if (tient >= 0) return { situation, defenseur: tient };
  const arrivees = r.camps.map((camp) => Math.min(...camp.map((id) => minuteDArrivee(s, id, r.lieu.lieu))));
  const premiere = Math.min(...arrivees);
  return { situation, defenseur: arrivees.filter((m) => m === premiere).length > 1 ? null : arrivees.indexOf(premiere) };
}

/** Le plateau `scene` a-t-il ce que veut le scénario `x` : des lieux à disputer, à fouiller ou à parcourir, de l'eau où puiser, la place d'un autel ? */
function plateauLePermet({ fin, objets, personne }: ScenarioDeBataille, scene: Scene, cat: Catalogue): boolean {
  const lieux = lieuxDuPlateau(scene);
  if ((fin?.genre === 'lieux' || objets?.ou === 'cache' || (personne && !personne.liee)) && !lieux.length) return false;
  if (objets?.lieux && !lieux.some(({ id }) => objets.lieux!.includes(id))) return false;
  const enc = scene.encounters.find((e) => e.adversaire);
  return !personne?.liee || (!!enc && placesDAutel(scene, enc, cat).length > 0);
}

/** Les scénarios du réglage que la situation `situation` admet, que le plateau `scene` peut jouer et où défend l'une des factions `defense`. */
const scenariosJouables = (s: Jeu, situation: SituationDeBataille, scene: Scene, defense: readonly (Id<'faction'> | undefined)[], cat: Catalogue): ScenarioDeBataille[] => (s.reglageDuTour?.scenarios ?? [])
  .filter((x) => x.situations.includes(situation) && (!x.defenseurs || x.defenseurs.some((f) => defense.includes(f))) && plateauLePermet(x, scene, cat));

/** Le scénario de toute bataille du tour au lieu `lieu`, de plateau `scene`, si nulle bande n'y rentre : tiré d'avance au poids, chacun à clé propre, et gardé
 *  tant que le lieu l'admet, même s'il change de tenant dans le tour ; `undefined` sans aucun. PUR. */
export function scenarioDuLieu(s: Jeu, lieu: IdDeLieu, scene: Scene, cat: Catalogue = catalogueDuProcessus()): ScenarioDeBataille | undefined {
  const { graine, numero } = garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour du lieu');
  const jouables = scenariosJouables(s, situationDuLieu(s, lieu), scene, [factionQuiTient(s, lieu)], cat);
  return maxBy(jouables, ({ id, poids }) => Math.log(seedStream(hash32('scenario-du-lieu', graine, numero, lieu, id))()) / poids)?.item;
}

/** Ce que la bande `c` sait d'avance d'une bataille au lieu `lieu` (`scenarioDuLieu`) : son nom, sa phrase au rôle qu'elle y aurait, et le nom de
 *  celle qu'ouvre une bande qui rentre le défendre ; `null` sans scénario. PUR. */
export interface BatailleDuLieu { label: string; annonce: string; siOnRentre: string | null }
export function batailleDuLieu(s: Jeu, lieu: IdDeLieu, c: Compagnie, cat: Catalogue = catalogueDuProcessus()): BatailleDuLieu | null {
  const scene = sceneAuteurDuRegistre(garanti(s.worldMap && placeById(s.worldMap, lieu), lieu, 'lieu de la bataille').scene.id);
  const scenario = scene && s.tourDeCampagne && scenarioDuLieu(s, lieu, scene, cat);
  if (!scenario) return null;
  const tenant = tenantDe(s, { lieu });
  const { annonce, fin } = scenario;
  return {
    label: scenario.label,
    annonce: interpolate(tenantDeLaCompagnie(s, tenant, c) ? annonce.defense : annonce.attaque, fin?.genre === 'bords' ? { nombre: fin.count } : undefined),
    siOnRentre: (s.reglageDuTour?.defense && tenant && situationDuLieu(s, lieu) !== 'gardee' && scenariosJouables(s, 'rentre', scene, [factionQuiTient(s, lieu)], cat)[0]?.label) || null,
  };
}

/** Les chefs qui ont gagné la bataille où leur bande était rentrée défendre le lieu `lieu` (faits `defense` et `issue` du même tour). PUR. */
export const chefsQuiOntDefendu = (s: Pick<Jeu, 'faitsDuTour'>, lieu: IdDeLieu): ReadonlySet<string> => new Set(s.faitsDuTour.flatMap(({ fait: d }) =>
  (d.genre === 'defense' && d.chef && d.lieu.id === lieu && s.faitsDuTour.some(({ fait: i }) => i.genre === 'issue' && i.numero === d.numero && 'lieu' in i && i.lieu.id === lieu && i.vainqueurs?.some((v) => v.id === d.compagnie.id)) ? [d.chef.id] : [])));

/** L'évènement que connaîtra la bataille de la rencontre `r`, tiré à clé propre ; `undefined` sans réglage, ou quand le sort n'en veut pas. PUR. */
function evenementDeLaRencontre(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): EvenementTire | undefined {
  const reglage = s.reglageDuTour?.evenementsDeBataille;
  if (!reglage) return undefined;
  const { graine, numero } = garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour de la rencontre');
  const tirage = seedStream(hash32('evenement-de-bataille', graine, numero, ...clesDeLaRencontre(r)));
  if (tirage() * 100 >= reglage.chance) return undefined;
  const { annonce, flow } = structuredClone(tirerAuPoids(reglage.liste, tirage)); // #2097
  return { round: nombreTire(reglage.auRound, tirage), annonce, flow };
}

/** Les rangs des camps de la rencontre `r` qui ont eu le temps de piéger son plateau au scénario `scenario` : celui qu'il nomme (`piegeurs`), le
 *  défenseur `defend` au seul lieu qu'il tient ou garde, et toute bande qui y a tendu son embuscade ce tour-ci. PUR. CRB 027 l.102-104 */
function campsPiegeurs(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>, { piegeurs }: ScenarioDeBataille, situation: SituationDeBataille, defend: number): number[] {
  const installe = situation === 'tenu' || situation === 'gardee';
  const embusquees = new Set(s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'embuscade' && fait.numero === s.tourDeCampagne!.numero ? [fait.bande.id] : [])));
  return r.camps.flatMap((camp, rang) => (camp.some((id) => embusquees.has(id)) || (rang === defend ? piegeurs === 'defense' && installe : piegeurs === 'attaque') ? [rang] : []));
}

/** Le scénario de la rencontre `r` du monde `s` sur son plateau `scene` : celui de son lieu (`scenarioDuLieu`), sinon tiré au poids parmi
 *  ceux que sa situation et son plateau admettent (`scenariosJouables`) ; `null` sans aucun. La suite (`seedStream`) est dérivée du tour à clé propre : le défenseur
 *  que rien ne départage, puis le scénario, puis son lieu, ses objets, sa réserve et sa personne. Les lieux à fouiller sont ceux du
 *  plateau, ses objets au sol se posent sur le plateau de sa rencontre (`plateauDeLaRencontre`) ; et ce qui y surviendra (`evenementDeLaRencontre`). PUR. */
export function scenarioDeLaRencontre(s: Jeu & Partial<CatalogueDeLaPartie>, r: Extract<RencontreDuTour, { camps: unknown }>, scene: Scene): ScenarioTire | null {
  const { graine, numero } = garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour de la rencontre');
  const cat = catalogueDu(s), tirage = seedStream(hash32('scenario', graine, numero, ...clesDeLaRencontre(r)));
  const auSort = Math.floor(tirage() * r.camps.length);
  const { situation, defenseur } = situationDe(s, r);
  const defend = defenseur ?? auSort;
  const membres = (camp: number): string[] => r.camps[camp].flatMap((id) => membresDebout(s, id).map((h) => h.id));
  const lieux = lieuxDuPlateau(scene);
  const jouables = scenariosJouables(s, situation, scene, r.camps[defend].map((id) => compagnieParId(s, id)?.faction), cat).filter((x) => (!x.reserve || membres(defend).length > 1));
  if (!jouables.length) return null;
  const duLieu = 'lieu' in r && situation !== 'rentre' ? scenarioDuLieu(s, r.lieu.lieu, scene, cat) : undefined;
  const scenario = duLieu && jouables.includes(duLieu) ? duLieu : tirerAuPoids(jouables, tirage);
  const { fin, objets, reserve, personne } = scenario;
  const evenement = evenementDeLaRencontre(s, r);
  const nombresAuxBords = ({ pour, count }: Extract<NonNullable<ScenarioDeBataille['fin']>, { genre: 'bords' }>): number[] => {
    const siens = r.camps.map((_, camp) => nombreDArrivees(count, membres(camp).length));
    return siens.map((n, camp) => (pour === 'tous' || camp !== defend ? n : Math.min(...siens.filter((_, autre) => autre !== defend))));
  };
  const disputes = fin?.genre === 'lieux' ? (fin.combien === 'tous' ? lieux : tirerDistincts(lieux, 1, tirage)) : objets?.ou === 'cache' ? lieux : [];
  const encounter = (): EncounterDef => garanti(scene.encounters.find((e) => e.id === plateauDeLaRencontre(s, r).rencontre), scene.id, 'rencontre du plateau');
  const places = (o: ObjetsDeScenario): ObjetTire['ou'][] => {
    if (o.ou === 'porteurs') return r.camps.flatMap((_, camp) => tirerDistincts(membres(camp), nombreTire(o.count, tirage), tirage).map((porteur) => ({ porteur })));
    if (o.ou === 'cache') return tirerDistincts(lieux, nombreTire(o.count, tirage), tirage).map(({ id }) => ({ cache: id }));
    if (o.ou === 'convoi') {
      const porteurs = tirerDistincts(membres(defend), Infinity, tirage);
      return Array.from({ length: nombreTire(o.count, tirage) }, (_, i) => ({ porteur: porteurs[i % porteurs.length] }));
    }
    if (o.ou === 'fond') {
      const [{ id: fond }] = tirerDistincts(lieux.filter(({ id }) => o.lieux!.includes(id)), 1, tirage);
      return Array.from({ length: nombreTire(o.count, tirage) }, () => ({ fond }));
    }
    return tirerDistincts(casesEntreLesBords(scene, encounter(), cat), nombreTire(o.count, tirage), tirage).map((p) => ({ case: p }));
  };
  const laPersonne = ({ preset, prime, liee }: NonNullable<ScenarioDeBataille['personne']>): PersonneTiree => {
    if (!liee) return { preset, prime: lotsTires(prime, tirage), pos: caseAuMilieu(scene, encounter(), tirage, cat), itineraire: tirerDistincts(lieux, Infinity, tirage).map(({ id }) => id) };
    const [autel] = tirerDistincts(placesDAutel(scene, encounter(), cat), 1, tirage);
    return { preset, prime: lotsTires(prime, tirage), pos: { x: autel.x, y: autel.y + 1 }, autel: { decor: liee.decor, ...(liee.aSesPieds ? { aSesPieds: liee.aSesPieds } : {}), pos: autel }, itineraire: [] };
  };
  return {
    scenario, camps: CAMPS_ADVERSES.slice(0, r.camps.length), defenseur: defend, lieux: disputes, ...(evenement && { evenement }),
    objets: objets ? places(objets).map((ou) => ({
      objet: objets.objet, ou,
      contenu: lotsTires(objets.contenu, tirage),
    })) : [],
    ...(fin?.genre === 'bords' ? { nombres: nombresAuxBords(fin) } : {}),
    reserve: reserve ? tirerDistincts(membres(defend), Math.floor(membres(defend).length / 2), tirage) : [],
    ...(personne ? { personne: laPersonne(personne) } : {}),
    piegeurs: campsPiegeurs(s, r, scenario, situation, defend),
    aguerris: 'lieu' in r ? [...membres(0), ...membres(1)].filter((id) => chefsQuiOntDefendu(s, r.lieu.lieu).has(id)) : [],
  };
}

/** L'objectif que la fin de `tire` donne à la rencontre `enc` du plateau `scene`, en camps de la rencontre. */
function objectifDuScenario({ scenario: { fin, personne }, camps, defenseur, lieux }: ScenarioTire, scene: Scene, enc: EncounterDef, cat: Catalogue): VictoryCondition | undefined {
  if (!fin) return enc.victoryCondition;
  if (fin.genre === 'lieux') return { type: 'tenirLesZones', zones: lieux.map(({ id }) => id), auRound: fin.auRound, egalite: camps[defenseur] };
  if (fin.genre === 'butin') return { type: 'tenirLesObjets', auRound: fin.auRound, egalite: camps[defenseur] };
  const bords = bordsDuDeploiement(scene, enc, camps.length, cat);
  if (fin.genre === 'ramener') return { type: 'reachZone', arrivees: camps.flatMap((camp, rang) => (personne?.liee && rang === defenseur ? [] : [{ camp, rect: bords[rang].bord, count: 1, avecLaPersonne: true as const }])) };
  if (fin.genre === 'rapporter') return { type: 'reachZone', arrivees: camps.map((camp, rang) => ({ camp, rect: bords[rang].bord, count: 1, avecLObjet: true })) };
  return {
    type: 'reachZone',
    arrivees: camps.flatMap((camp, rang) => (fin.pour === 'tous' ? [{ camp, rect: bords[rang].enFace, count: fin.count }]
      : rang === defenseur ? [] : [{ camp, rect: bords[defenseur].bord, count: fin.count }])),
  };
}

/** La phrase du scénario `tire` à chaque camp de la rencontre, à son rôle. */
const annonceDe = ({ scenario: { annonce }, camps, defenseur, nombres }: ScenarioTire): PoseDuScenario['annonce'] =>
  tableTotale(camps, (_, rang) => interpolate(defenseur === rang ? annonce.defense : annonce.attaque, nombres && { nombre: nombres[rang] }));

/** Ce que le combat de la rencontre reçoit du scénario `tire`. PUR. */
export function poseDuScenario(tire: ScenarioTire): PoseDuScenario {
  const { scenario: { label, objets, reserve, personne: reglage, encercle }, camps, defenseur, personne } = tire;
  const liee = reglage?.liee;
  return {
    label, annonce: annonceDe(tire), objets: tire.objets,
    ...(objets?.exposition ? { exposition: objets.exposition } : {}),
    ...(objets?.lachesEnFuite ? { lachesEnFuite: true } : {}),
    ...(encercle ? { encercle: camps[defenseur] } : {}),
    ...(personne ? { personne: {
      id: PERSONNE, itineraire: personne.itineraire, prime: personne.prime,
      ...(liee && personne.autel ? { lien: { camp: camps[defenseur], autel: personne.autel.pos, auRound: liee.auRound, tient: true, ...(liee.offrande ? { offrande: structuredClone(liee.offrande) } : {}) } } : {}),
    } } : {}),
    aFouiller: objets?.ou === 'cache' ? tire.lieux.map(({ id }) => id) : [],
    aguerris: tire.aguerris,
    ...(tire.piegeurs.length ? { piegeurs: tire.piegeurs.map((rang) => camps[rang]) } : {}),
    ...(reserve ? { reserve: { camp: camps[defenseur], membres: tire.reserve, auRound: reserve.auRound } } : {}),
  };
}

/** Le plateau `scene` au scénario `tire` de sa rencontre `rencontre` : une copie dont la rencontre porte l'objectif du
 *  scénario, l'évènement qui y surviendra et sa personne, au pied de son autel, et dont le message d'introduction dit au groupe son nom et sa phrase, à son rôle. PUR. */
export function sceneDuScenario(scene: Scene, rencontre: string, tire: ScenarioTire, cat: Catalogue = catalogueDuProcessus()): Scene {
  const { personne } = tire;
  const entites: Scene['entities'] = personne ? [
    { id: PERSONNE, kind: 'personnage', presetId: personne.preset, pos: personne.pos },
    ...(personne.autel ? [{ id: AUTEL, kind: 'prop' as const, decor: { id: personne.autel.decor }, pos: personne.autel.pos }] : []),
    ...(personne.autel?.aSesPieds ? [{ id: A_SES_PIEDS, kind: 'prop' as const, decor: { id: personne.autel.aSesPieds }, pos: personne.pos }] : []),
  ] : [];
  return {
    ...scene,
    entities: [...scene.entities, ...entites],
    startMessage: { texte: introductionDuScenario({ label: tire.scenario.label, annonce: annonceDe(tire) }, 'groupe') },
    encounters: scene.encounters.map((e) => (e.id === rencontre ? { ...e, victoryCondition: objectifDuScenario(tire, scene, e, cat), ...(personne && { members: [...e.members ?? [], { entityId: { id: PERSONNE }, camp: 'neutre' as const }] }), ...(tire.evenement && { auRound: [...e.auRound ?? [], tire.evenement] }) } : e)),
  };
}
