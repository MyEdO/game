/**
 * LE SCÉNARIO D'UNE RENCONTRE DU TOUR (`ReglageDuTour.scenarios`) : qui défend, le scénario tiré à sa situation, et sa fin
 * posée sur une copie de la scène de son plateau. Dérivé de la graine du tour et de l'état du monde, jamais sauvé.
 * Valeur d'adaptation MyEdO/game#5215
 */
import type { z } from 'zod';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { scenarioDeBatailleSchema } from '../data/schemas/defs-scenes/reglages';
import { tenantDe } from '../engine/factions';
import type { AnnonceDEvenement } from '../data/schemas/grammaire/evenementDeRound';
import type { ExposureLevel } from '../engine/corruption';
import { interpolate } from '../i18n';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { hash32, seedStream, tirerAuPoids } from '../lib/hash';
import { compagnieParId, enLice, membresDebout, tenantDeLaCompagnie, menaceDe } from './compagnies';
import { estRentreeDefendre } from './croisement';
import type { IdDeCompagnie } from './designations';
import type { Compagnie, Jeu } from './etat';
import { introductionDuScenario, nombreDArrivees, type CampDeLaRencontre } from './objectifDeBataille';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { tientDebout } from './monde/combatGeometry';
import type { Pt } from './monde/path';
import type { RectDeCases } from '../data/schemas/grammaire/valeurs/plan';
import { isDescriptiveZone, rectJouable, startOf, type EncounterDef, type Scene, type SceneEffectZone, type VictoryCondition } from './monde/scene';
import { clesDeLaRencontre, plateauDeLaRencontre } from './tourDeCampagne/rencontre';
import { type RencontreDuTour } from './tourDeCampagne/etat';
import { placeById } from './worldMap';

/** Un scénario de bataille du jeu (`scenarioDeBatailleSchema`), ses objets et ses situations. */
export type ScenarioDeBataille = z.output<typeof scenarioDeBatailleSchema>;
type ObjetsDeScenario = NonNullable<ScenarioDeBataille['objets']>;
type SituationDeBataille = ScenarioDeBataille['situations'][number];

/** Un objet du scénario tiré : lui, ce qu'il contient, et sa case, son porteur, ou le lieu qui le cache. */
export interface ObjetTire { objet: string; contenu: string[]; ou: { case: Pt } | { porteur: string } | { cache: string } }

/** Le scénario d'une rencontre, le camp qui défend (son rang dans `RencontreDuTour.camps`), les lieux du plateau qu'il
 *  dispute ou fait fouiller, ses objets, les membres de la réserve du défenseur, les chefs présents qui ont déjà défendu ce lieu (`chefsQuiOntDefendu`), et pour une fin aux bords le nombre
 *  d'arrivées que dit la phrase de chaque camp (`nombreDArrivees`) : celui de l'attaquant, ou quand les deux y visent le sien. */
export interface ScenarioTire { scenario: ScenarioDeBataille; defenseur: 0 | 1; lieux: SceneEffectZone[]; objets: ObjetTire[]; reserve: string[]; aguerris: string[]; nombres?: [number, number]; evenement?: EvenementTire }

/** Ce qui surviendra dans la bataille d'une rencontre du tour (`ReglageDuTour.evenementsDeBataille`), au Round où il survient. */
interface EvenementTire { round: number; annonce: AnnonceDEvenement; flow: FlowDeScene }

/** Le scénario qu'ouvre le combat (`lancerLeCombat`) : son nom, la phrase de chaque camp, ses objets, l'exposition de
 *  leurs porteurs, les lieux à fouiller, les chefs aguerris au lieu (`ScenarioTire`), et la réserve d'un camp, ses membres et le Round où elle entre. */
export interface PoseDuScenario {
  label: string;
  annonce: Record<CampDeLaRencontre, string>;
  objets: ObjetTire[];
  exposition?: ExposureLevel;
  aFouiller: string[];
  aguerris: string[];
  reserve?: { camp: CampDeLaRencontre; membres: string[]; auRound: number };
}

const CAMPS: readonly [CampDeLaRencontre, CampDeLaRencontre] = ['groupe', 'ennemis'];

/** Les lieux nommés du plateau `scene` : ses zones descriptives (`isDescriptiveZone`) hors pièces d'un bâtiment. */
export const lieuxDuPlateau = (scene: Scene): SceneEffectZone[] =>
  (scene.effectZones ?? []).filter((z) => isDescriptiveZone(z) && z.presentation === undefined);

/** Profondeur en cases du bord d'un camp. Valeur d'adaptation MyEdO/game#5215 */
const PROFONDEUR_DU_BORD = 2;

/** Les bords des deux camps de la rencontre `enc` sur le plateau `scene`, dans l'ordre de `RencontreDuTour.camps` : au
 *  rectangle jouable (`rectJouable`), le côté où chacun se déploie, le groupe à `heroStart` (`startOf`), l'adverse à son
 *  point d'entrée, sur le plus long axe qui les sépare. */
export function bordsDuDeploiement(scene: Scene, enc: EncounterDef, profondeur = PROFONDEUR_DU_BORD): [RectDeCases, RectDeCases] {
  const groupe = garanti(startOf(scene), scene.id, 'départ du groupe');
  const adverse = garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], enc.id, 'ancre de l’adversaire');
  const zone = rectJouable(scene);
  const enLargeur = Math.abs(adverse.x - groupe.x) >= Math.abs(adverse.y - groupe.y);
  const bas = { ...zone, ...(enLargeur ? { w: profondeur } : { h: profondeur }) };
  const haut = { ...bas, ...(enLargeur ? { x: zone.x + zone.w - profondeur } : { y: zone.y + zone.h - profondeur }) };
  return (enLargeur ? groupe.x <= adverse.x : groupe.y <= adverse.y) ? [bas, haut] : [haut, bas];
}

/** Les cases du plateau `scene` entre les deux bords de `enc`, à la moitié centrale de l'axe qui les sépare, où l'on tient
 *  debout depuis le départ du groupe (`tientDebout`). */
function casesEntreLesBords(scene: Scene, enc: EncounterDef): Pt[] {
  const depart = garanti(startOf(scene), scene.id, 'départ du groupe');
  const zone = rectJouable(scene);
  const [bord] = bordsDuDeploiement(scene, enc);
  const milieu = bord.w < zone.w
    ? { ...zone, x: zone.x + Math.floor(zone.w / 4), w: Math.ceil(zone.w / 2) }
    : { ...zone, y: zone.y + Math.floor(zone.h / 4), h: Math.ceil(zone.h / 2) };
  const debout = tientDebout(scene, depart, new Set());
  return Array.from({ length: milieu.w * milieu.h }, (_, i) => ({ x: milieu.x + (i % milieu.w), y: milieu.y + Math.floor(i / milieu.w) }))
    .filter((p) => debout(p.x, p.y));
}

/** Un nombre de la fourchette, par un nombre du flux. */
const nombreTire = ([min, max]: ObjetsDeScenario['nombre'], tirage: () => number): number => min + Math.floor(tirage() * (max - min + 1));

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

/** La situation du lieu `lieu` quand personne n'y rentre. */
const situationDuLieu = (s: Jeu, lieu: IdDeLieu): 'gardee' | 'tenu' | 'libre' =>
  (s.compagnies.some((c) => c.position?.lieu === lieu && menaceDe(s, c) !== undefined && enLice(s, c)) ? 'gardee' : tenantDe(s, { lieu }) === null ? 'libre' : 'tenu');

/** La situation de la rencontre `r` et le camp qui y défend : celui qui compte une menace, sinon une compagnie rentrée défendre le lieu ou de son tenant
 *  (`tenantDeLaCompagnie`), sinon le premier arrivé ; `null` quand rien ne les départage. */
function situationDe(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>): { situation: SituationDeBataille; defenseur: 0 | 1 | null } {
  if (!('lieu' in r)) return { situation: 'chemin', defenseur: null };
  const gardien = r.camps.findIndex((camp) => camp.some((id) => menaceDe(s, compagnieParId(s, id)) !== undefined));
  if (gardien !== -1) return { situation: 'gardee', defenseur: gardien ? 1 : 0 };
  const tenant = tenantDe(s, r.lieu);
  const tient = r.camps.map((camp) => camp.some((id) => tenantDeLaCompagnie(s, tenant, garanti(compagnieParId(s, id), id, 'compagnie de la rencontre'))));
  const situation = r.camps.flat().some((id) => estRentreeDefendre(s, id, r.lieu.lieu)) ? 'rentre' : situationDuLieu(s, r.lieu.lieu);
  if (tient[0] || tient[1]) return { situation, defenseur: tient[0] ? 0 : 1 };
  const [a, b] = r.camps.map((camp) => Math.min(...camp.map((id) => minuteDArrivee(s, id, r.lieu.lieu))));
  return { situation, defenseur: a === b ? null : a < b ? 0 : 1 };
}

/** Les scénarios du réglage que la situation `situation` admet et que le plateau `scene` peut jouer. */
const scenariosJouables = (s: Jeu, situation: SituationDeBataille, scene: Scene): ScenarioDeBataille[] => (s.reglageDuTour?.scenarios ?? [])
  .filter((x) => x.situations.includes(situation) && ((x.fin?.genre !== 'lieux' && x.objets?.ou !== 'cache') || lieuxDuPlateau(scene).length > 0));

/** Le scénario de toute bataille du tour au lieu `lieu`, de plateau `scene`, si nulle bande n'y rentre : tiré d'avance au poids, à clé propre ;
 *  `undefined` sans aucun. PUR. */
export function scenarioDuLieu(s: Jeu, lieu: IdDeLieu, scene: Scene): ScenarioDeBataille | undefined {
  const { graine, numero } = garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour du lieu');
  const jouables = scenariosJouables(s, situationDuLieu(s, lieu), scene);
  return jouables.length ? tirerAuPoids(jouables, seedStream(hash32('scenario-du-lieu', graine, numero, lieu))) : undefined;
}

/** Ce que la bande `c` sait d'avance d'une bataille au lieu `lieu` (`scenarioDuLieu`) : son nom, sa phrase au rôle qu'elle y aurait, et le nom de
 *  celle qu'ouvre une bande qui rentre le défendre ; `null` sans scénario. PUR. */
export interface BatailleDuLieu { label: string; annonce: string; siOnRentre: string | null }
export function batailleDuLieu(s: Jeu, lieu: IdDeLieu, c: Compagnie): BatailleDuLieu | null {
  const scene = sceneAuteurDuRegistre(garanti(s.worldMap && placeById(s.worldMap, lieu), lieu, 'lieu de la bataille').scene.id);
  const scenario = scene && s.tourDeCampagne && scenarioDuLieu(s, lieu, scene);
  if (!scenario) return null;
  const tenant = tenantDe(s, { lieu });
  const { annonce, fin } = scenario;
  return {
    label: scenario.label,
    annonce: interpolate(tenantDeLaCompagnie(s, tenant, c) ? annonce.defense : annonce.attaque, fin?.genre === 'bords' ? { nombre: fin.nombre } : undefined),
    siOnRentre: (s.reglageDuTour?.defense && tenant && situationDuLieu(s, lieu) !== 'gardee' && scenariosJouables(s, 'rentre', scene)[0]?.label) || null,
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
  const { annonce, flow } = tirerAuPoids(reglage.liste, tirage);
  return { round: nombreTire(reglage.auRound, tirage), annonce, flow };
}

/** Le scénario de la rencontre `r` du monde `s` sur son plateau `scene` : celui de son lieu (`scenarioDuLieu`), sinon tiré au poids parmi
 *  ceux que sa situation et son plateau admettent (`scenariosJouables`) et que ses camps peuvent jouer ; `null` sans aucun. La suite (`seedStream`) est dérivée du tour à clé propre : le défenseur
 *  que rien ne départage, puis le scénario, puis son lieu, ses objets et sa réserve. Les lieux à fouiller sont ceux du
 *  plateau, ses objets au sol se posent sur le plateau de sa rencontre (`plateauDeLaRencontre`) ; et ce qui y surviendra (`evenementDeLaRencontre`). PUR. */
export function scenarioDeLaRencontre(s: Jeu, r: Extract<RencontreDuTour, { camps: unknown }>, scene: Scene): ScenarioTire | null {
  const { graine, numero } = garanti(s.tourDeCampagne, 'tourDeCampagne', 'tour de la rencontre');
  const tirage = seedStream(hash32('scenario', graine, numero, ...clesDeLaRencontre(r)));
  const auSort: 0 | 1 = tirage() < 0.5 ? 0 : 1;
  const { situation, defenseur } = situationDe(s, r);
  const defend = defenseur ?? auSort;
  const membres = (camp: 0 | 1): string[] => r.camps[camp].flatMap((id) => membresDebout(s, id).map((h) => h.id));
  const lieux = lieuxDuPlateau(scene);
  const jouables = scenariosJouables(s, situation, scene).filter((x) => !x.reserve || membres(defend).length > 1);
  if (!jouables.length) return null;
  const duLieu = 'lieu' in r && situation !== 'rentre' ? scenarioDuLieu(s, r.lieu.lieu, scene) : undefined;
  const scenario = duLieu && jouables.includes(duLieu) ? duLieu : tirerAuPoids(jouables, tirage);
  const { fin, objets, reserve } = scenario;
  const evenement = evenementDeLaRencontre(s, r);
  const disputes = fin?.genre === 'lieux' ? (fin.combien === 'tous' ? lieux : tirerDistincts(lieux, 1, tirage)) : objets?.ou === 'cache' ? lieux : [];
  const places = (o: ObjetsDeScenario): ObjetTire['ou'][] => {
    if (o.ou === 'porteurs') return ([0, 1] as const).flatMap((camp) => tirerDistincts(membres(camp), nombreTire(o.nombre, tirage), tirage).map((porteur) => ({ porteur })));
    if (o.ou === 'cache') return tirerDistincts(lieux, nombreTire(o.nombre, tirage), tirage).map(({ id }) => ({ cache: id }));
    const { rencontre } = plateauDeLaRencontre(s, r);
    const enc = garanti(scene.encounters.find((e) => e.id === rencontre), scene.id, 'rencontre du plateau');
    return tirerDistincts(casesEntreLesBords(scene, enc), nombreTire(o.nombre, tirage), tirage).map((p) => ({ case: p }));
  };
  return {
    scenario, defenseur: defend, lieux: disputes, ...(evenement && { evenement }),
    objets: objets ? places(objets).map((ou) => ({
      objet: objets.objet, ou,
      contenu: (objets.contenu ?? []).flatMap((c) => Array.from({ length: nombreTire(c.nombre, tirage) }, () => c.objet)),
    })) : [],
    ...(fin?.genre === 'bords' ? { nombres: [0, 1].map((camp) => nombreDArrivees(fin.nombre, membres(fin.pour === 'tous' ? camp as 0 | 1 : defend === 1 ? 0 : 1).length)) as [number, number] } : {}),
    reserve: reserve ? tirerDistincts(membres(defend), Math.floor(membres(defend).length / 2), tirage) : [],
    aguerris: 'lieu' in r ? [...membres(0), ...membres(1)].filter((id) => chefsQuiOntDefendu(s, r.lieu.lieu).has(id)) : [],
  };
}

/** L'objectif que la fin de `tire` donne à la rencontre `enc` du plateau `scene`, en camps de la rencontre. */
function objectifDuScenario({ scenario: { fin }, defenseur, lieux }: ScenarioTire, scene: Scene, enc: EncounterDef): VictoryCondition | undefined {
  if (!fin) return enc.victoryCondition;
  if (fin.genre === 'lieux') return { type: 'tenirLesZones', zones: lieux.map(({ id }) => id), auRound: fin.auRound, egalite: CAMPS[defenseur] };
  const bords = bordsDuDeploiement(scene, enc);
  if (fin.genre === 'rapporter') return { type: 'reachZone', arrivees: ([0, 1] as const).map((camp) => ({ camp: CAMPS[camp], rect: bords[camp], count: 1, avecLObjet: true })) };
  return {
    type: 'reachZone',
    arrivees: ([0, 1] as const).filter((camp) => fin.pour === 'tous' || camp !== defenseur).map((camp) => ({ camp: CAMPS[camp], rect: bords[1 - camp], count: fin.nombre })),
  };
}

/** La phrase du scénario `tire` à chaque camp de la rencontre, à son rôle. */
function annonceDe({ scenario: { annonce }, defenseur, nombres }: ScenarioTire): PoseDuScenario['annonce'] {
  const [groupe, ennemis] = ([0, 1] as const).map((camp) => interpolate(defenseur === camp ? annonce.defense : annonce.attaque, nombres && { nombre: nombres[camp] }));
  return { groupe, ennemis };
}

/** Ce que le combat de la rencontre reçoit du scénario `tire`. PUR. */
export function poseDuScenario(tire: ScenarioTire): PoseDuScenario {
  const { scenario: { label, objets, reserve }, defenseur } = tire;
  return {
    label, annonce: annonceDe(tire), objets: tire.objets,
    ...(objets?.exposition ? { exposition: objets.exposition } : {}),
    aFouiller: objets?.ou === 'cache' ? tire.lieux.map(({ id }) => id) : [],
    aguerris: tire.aguerris,
    ...(reserve ? { reserve: { camp: CAMPS[defenseur], membres: tire.reserve, auRound: reserve.auRound } } : {}),
  };
}

/** Le plateau `scene` au scénario `tire` de sa rencontre `rencontre` : une copie dont la rencontre porte l'objectif du
 *  scénario et l'évènement qui y surviendra, et dont le message d'introduction dit au groupe son nom et sa phrase, à son rôle. PUR. */
export function sceneDuScenario(scene: Scene, rencontre: string, tire: ScenarioTire): Scene {
  return {
    ...scene,
    startMessage: { texte: introductionDuScenario({ label: tire.scenario.label, annonce: annonceDe(tire) }, 'groupe') },
    encounters: scene.encounters.map((e) => (e.id === rencontre ? { ...e, victoryCondition: objectifDuScenario(tire, scene, e), ...(tire.evenement && { auRound: [...e.auRound ?? [], tire.evenement] }) } : e)),
  };
}
