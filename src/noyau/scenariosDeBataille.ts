/**
 * LE SCÉNARIO D'UNE RENCONTRE DU TOUR (`ReglageDuTour.scenarios`) : qui défend, le scénario tiré à sa situation, et sa fin
 * posée sur une copie de la scène de son plateau. Dérivé de la graine du tour et de l'état du monde, jamais sauvé.
 * Valeur d'adaptation MyEdO/game#5215
 */
import { tenantDe } from '../engine/factions';
import type { ExposureLevel } from '../engine/corruption';
import { interpolate } from '../i18n';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { hash32, seedStream, tirerAuPoids } from '../lib/hash';
import { compagnieParId, membresDebout, tenantDeLaCompagnie } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Jeu } from './etat';
import { CAMPS_ADVERSES, type CampDeLaRencontre } from '../engine/relations';
import { introductionDuScenario, nombreDArrivees } from './objectifDeBataille';
import { bordsDuDeploiement } from './monde/bordsDuPlateau';
import { casesDuRect, tientDebout } from './monde/combatGeometry';
import type { Pt } from './monde/path';
import { isDescriptiveZone, rectJouable, startOf, type EncounterDef, type Scene, type SceneEffectZone, type VictoryCondition } from './monde/scene';
import { clesDeLaRencontre, plateauDeLaRencontre } from './tourDeCampagne/rencontre';
import { type RencontreDuTour } from './tourDeCampagne/etat';
import { tableTotale } from '../lib/tableTotale';

/** Où en est le lieu d'une rencontre : tenu par la faction, la compagnie ou le héros d'un camp (`tenu`), par aucun des
 *  deux (`libre`), ou sur une route (`chemin`). */
export type SituationDeBataille = 'tenu' | 'libre' | 'chemin';

/** La fin d'un scénario, en plus de l'élimination et de la déroute : `bords`, un camp gagne quand `nombre` de ses membres
 *  debout sont au bord à atteindre (`bordsDuDeploiement`) : chaque attaquant à celui du défenseur, ou chaque camp à celui d'en face (`pour`) ; `lieux`, à la fin du Round
 *  `auRound`, gagne le camp qui tient le plus de lieux du plateau (`lieuxDuPlateau`), un seul tiré au sort ou tous
 *  (`combien`), le défenseur à égalité ; `rapporter`, le camp dont un porteur d'un objet du scénario est à son propre bord. */
export type FinDeScenario =
  | { genre: 'bords'; pour: 'attaquant' | 'tous'; nombre: number }
  | { genre: 'lieux'; combien: 'un' | 'tous'; auRound: number }
  | { genre: 'rapporter' };

/** Un nombre à tirer, du plus petit au plus grand compris. */
type Fourchette = readonly [min: number, max: number];

/** Les objets qu'un scénario met en jeu : `nombre` exemplaires de l'objet `objet` au sol entre les deux bords (`sol`),
 *  `nombre` par camp, un par porteur (`porteurs`), ou cachés dans un des lieux du plateau (`cache`) ; ce que chacun contient,
 *  et l'Influence corruptrice à laquelle il expose qui le porte. */
export interface ObjetsDeScenario {
  objet: string;
  ou: 'sol' | 'porteurs' | 'cache';
  nombre: Fourchette;
  contenu?: readonly { objet: string; nombre: Fourchette }[];
  exposition?: ExposureLevel;
}

/** Un scénario de bataille du jeu : son nom, la phrase dite à chaque camp selon qu'il attaque ou défend (`{nombre}` : le nombre des
 *  arrivées, `ScenarioTire.nombres`), ses situations,
 *  son poids au tirage, et sa fin propre ; absente, la bataille garde l'objectif de sa rencontre. Ses objets, et le Round
 *  où entre la moitié du défenseur, tirée au sort et laissée hors du plateau (`reserve`). */
export interface ScenarioDeBataille {
  id: string;
  label: string;
  annonce: { attaque: string; defense: string };
  situations: readonly SituationDeBataille[];
  poids: number;
  fin?: FinDeScenario;
  objets?: ObjetsDeScenario;
  reserve?: { auRound: number };
}

/** Un objet du scénario tiré : lui, ce qu'il contient, et sa case, son porteur, ou le lieu qui le cache. */
export interface ObjetTire { objet: string; contenu: string[]; ou: { case: Pt } | { porteur: string } | { cache: string } }

/** Le scénario d'une rencontre, ses camps, le rang de celui qui défend (`RencontreDuTour.camps`), les autres attaquant, les lieux du plateau qu'il
 *  dispute ou fait fouiller, ses objets, les membres de la réserve du défenseur, et pour une fin aux bords le nombre
 *  d'arrivées que dit la phrase de chaque camp (`nombreDArrivees`) : le sien s'il vise un bord, sinon le plus petit des attaquants. */
export interface ScenarioTire { scenario: ScenarioDeBataille; camps: readonly CampDeLaRencontre[]; defenseur: number; lieux: SceneEffectZone[]; objets: ObjetTire[]; reserve: string[]; nombres?: number[] }

/** Le scénario qu'ouvre le combat (`lancerLeCombat`) : son nom, la phrase de chaque camp, ses objets, l'exposition de
 *  leurs porteurs, les lieux à fouiller, et la réserve d'un camp, ses membres et le Round où elle entre. */
export interface PoseDuScenario {
  label: string;
  annonce: Partial<Record<CampDeLaRencontre, string>>;
  objets: ObjetTire[];
  exposition?: ExposureLevel;
  aFouiller: string[];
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
  const debout = tientDebout(scene, depart, new Set());
  return casesDuRect(milieu).filter((p) => debout(p.x, p.y));
}

/** Un nombre de la fourchette, par un nombre du flux. */
const nombreTire = ([min, max]: Fourchette, tirage: () => number): number => min + Math.floor(tirage() * (max - min + 1));

/** `n` éléments distincts de `liste`, ou tous s'il y en a moins, un nombre du flux chacun. */
function tirerDistincts<T>(liste: readonly T[], n: number, tirage: () => number): T[] {
  const reste = [...liste];
  return Array.from({ length: Math.min(n, liste.length) }, () => reste.splice(Math.floor(tirage() * reste.length), 1)[0]);
}

/** La minute où la compagnie `id` est arrivée au lieu `lieu` : celle du départ d'où vient son dernier fait `arrivee`
 *  (`EtatDeJeu.faitsDuTour`) ; sans arrivée, elle y a toujours été. */
function minuteDArrivee(s: Pick<Jeu, 'faitsDuTour'>, id: IdDeCompagnie, lieu: string): number {
  const origines = s.faitsDuTour.flatMap(({ fait }) => (fait.genre === 'arrivee' && fait.compagnie.id === id && fait.lieu.id === lieu ? [fait.origine] : []));
  const depart = s.faitsDuTour.find(({ rang }) => rang === origines[origines.length - 1])?.fait;
  return depart?.genre === 'depart' ? depart.arrivee : -Infinity;
}

/** La situation de la rencontre `r` et le rang du camp qui y défend : au lieu tenu, celui qui compte une compagnie de son tenant
 *  (`tenantDeLaCompagnie`) ; au lieu libre, le premier arrivé ; `null` quand rien ne les départage. */
function situationDe(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): { situation: SituationDeBataille; defenseur: number | null } {
  if (!('lieu' in r)) return { situation: 'chemin', defenseur: null };
  const tenant = tenantDe(s, r.lieu);
  const tient = r.camps.findIndex((camp) => camp.some((id) => tenantDeLaCompagnie(s, tenant, garanti(compagnieParId(s, id), id, 'compagnie de la rencontre'))));
  if (tient >= 0) return { situation: 'tenu', defenseur: tient };
  const arrivees = r.camps.map((camp) => Math.min(...camp.map((id) => minuteDArrivee(s, id, r.lieu.lieu))));
  const premiere = Math.min(...arrivees);
  return { situation: 'libre', defenseur: arrivees.filter((m) => m === premiere).length > 1 ? null : arrivees.indexOf(premiere) };
}

/** Le scénario de la rencontre `r` du monde `s` sur son plateau `scene`, tiré au poids parmi ceux du réglage que sa
 *  situation admet et que le plateau peut jouer ; `null` sans aucun. La suite (`seedStream`) est dérivée du tour à clé propre : le défenseur
 *  que rien ne départage, puis le scénario, puis son lieu, ses objets et sa réserve. Les lieux à fouiller sont ceux du
 *  plateau, ses objets au sol se posent sur le plateau de sa rencontre (`plateauDeLaRencontre`). PUR. */
export function scenarioDeLaRencontre(s: Jeu & Partial<CatalogueDeLaPartie>, r: Extract<RencontreDuTour, { camps: unknown }>, scene: Scene): ScenarioTire | null {
  const { graine, numero } = garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour de la rencontre');
  const tirage = seedStream(hash32('scenario', graine, numero, ...clesDeLaRencontre(r)));
  const auSort = Math.floor(tirage() * r.camps.length);
  const { situation, defenseur } = situationDe(s, r);
  const defend = defenseur ?? auSort;
  const membres = (camp: number): string[] => r.camps[camp].flatMap((id) => membresDebout(s, id).map((h) => h.id));
  const lieux = lieuxDuPlateau(scene);
  const jouables = (s.reglageDuTour?.scenarios ?? []).filter((x) => x.situations.includes(situation) && ((x.fin?.genre !== 'lieux' && x.objets?.ou !== 'cache') || lieux.length > 0)
    && (!x.reserve || membres(defend).length > 1));
  if (!jouables.length) return null;
  const scenario = tirerAuPoids(jouables, tirage);
  const { fin, objets, reserve } = scenario;
  const nombresAuxBords = ({ pour, nombre }: Extract<FinDeScenario, { genre: 'bords' }>): number[] => {
    const siens = r.camps.map((_, camp) => nombreDArrivees(nombre, membres(camp).length));
    return siens.map((n, camp) => (pour === 'tous' || camp !== defend ? n : Math.min(...siens.filter((_, autre) => autre !== defend))));
  };
  const disputes = fin?.genre === 'lieux' ? (fin.combien === 'tous' ? lieux : tirerDistincts(lieux, 1, tirage)) : objets?.ou === 'cache' ? lieux : [];
  const places = (o: ObjetsDeScenario): ObjetTire['ou'][] => {
    if (o.ou === 'porteurs') return r.camps.flatMap((_, camp) => tirerDistincts(membres(camp), nombreTire(o.nombre, tirage), tirage).map((porteur) => ({ porteur })));
    if (o.ou === 'cache') return tirerDistincts(lieux, nombreTire(o.nombre, tirage), tirage).map(({ id }) => ({ cache: id }));
    const { rencontre } = plateauDeLaRencontre(s, r);
    const enc = garanti(scene.encounters.find((e) => e.id === rencontre), scene.id, 'rencontre du plateau');
    return tirerDistincts(casesEntreLesBords(scene, enc, catalogueDu(s)), nombreTire(o.nombre, tirage), tirage).map((p) => ({ case: p }));
  };
  return {
    scenario, camps: CAMPS_ADVERSES.slice(0, r.camps.length), defenseur: defend, lieux: disputes,
    objets: objets ? places(objets).map((ou) => ({
      objet: objets.objet, ou,
      contenu: (objets.contenu ?? []).flatMap((c) => Array.from({ length: nombreTire(c.nombre, tirage) }, () => c.objet)),
    })) : [],
    ...(fin?.genre === 'bords' ? { nombres: nombresAuxBords(fin) } : {}),
    reserve: reserve ? tirerDistincts(membres(defend), Math.floor(membres(defend).length / 2), tirage) : [],
  };
}

/** L'objectif que la fin de `tire` donne à la rencontre `enc` du plateau `scene`, en camps de la rencontre. */
function objectifDuScenario({ scenario: { fin }, camps, defenseur, lieux }: ScenarioTire, scene: Scene, enc: EncounterDef, cat: Catalogue): VictoryCondition | undefined {
  if (!fin) return enc.victoryCondition;
  if (fin.genre === 'lieux') return { type: 'tenirLesZones', zones: lieux.map(({ id }) => id), auRound: fin.auRound, egalite: camps[defenseur] };
  const bords = bordsDuDeploiement(scene, enc, camps.length, cat);
  if (fin.genre === 'rapporter') return { type: 'reachZone', arrivees: camps.map((camp, rang) => ({ camp, rect: bords[rang].bord, count: 1, avecLObjet: true })) };
  return {
    type: 'reachZone',
    arrivees: camps.flatMap((camp, rang) => (fin.pour === 'tous' ? [{ camp, rect: bords[rang].enFace, count: fin.nombre }]
      : rang === defenseur ? [] : [{ camp, rect: bords[defenseur].bord, count: fin.nombre }])),
  };
}

/** La phrase du scénario `tire` à chaque camp de la rencontre, à son rôle. */
const annonceDe = ({ scenario: { annonce }, camps, defenseur, nombres }: ScenarioTire): PoseDuScenario['annonce'] =>
  tableTotale(camps, (_, rang) => interpolate(defenseur === rang ? annonce.defense : annonce.attaque, nombres && { nombre: nombres[rang] }));

/** Ce que le combat de la rencontre reçoit du scénario `tire`. PUR. */
export function poseDuScenario(tire: ScenarioTire): PoseDuScenario {
  const { scenario: { label, objets, reserve }, camps, defenseur } = tire;
  return {
    label, annonce: annonceDe(tire), objets: tire.objets,
    ...(objets?.exposition ? { exposition: objets.exposition } : {}),
    aFouiller: objets?.ou === 'cache' ? tire.lieux.map(({ id }) => id) : [],
    ...(reserve ? { reserve: { camp: camps[defenseur], membres: tire.reserve, auRound: reserve.auRound } } : {}),
  };
}

/** Le plateau `scene` au scénario `tire` de sa rencontre `rencontre` : une copie dont la rencontre porte l'objectif du
 *  scénario, et dont le message d'introduction dit au groupe son nom et sa phrase, à son rôle. PUR. */
export function sceneDuScenario(scene: Scene, rencontre: string, tire: ScenarioTire, cat: Catalogue = catalogueDuProcessus()): Scene {
  return {
    ...scene,
    startMessage: { texte: introductionDuScenario({ label: tire.scenario.label, annonce: annonceDe(tire) }, 'groupe') },
    encounters: scene.encounters.map((e) => (e.id === rencontre ? { ...e, victoryCondition: objectifDuScenario(tire, scene, e, cat) } : e)),
  };
}
