/**
 * L'OBJECTIF D'UNE BATAILLE (`EncounterDef.victoryCondition`, #197) : les buts au sol qu'il pose et qui les tient, et
 * l'issue qu'il donne au groupe. Lu par la fin du combat (`checkBattleOver`), le but de l'IA (`butDeLIA`) et l'écran.
 * MyEdO/game#5215
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IssueDuCamp, IssuesDesCamps } from '../engine/toucheResolue';
import { absentDuMonde, partiDebout, reviendraDansLaRencontre } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { chebyshev } from '../engine/grid';
import { bandeDe, CAMPS_ADVERSES, campOf, type Camp, type CampDeLaRencontre } from '../engine/relations';
import { itemLabel } from '../engine/items/don';
import { isInanimate } from '../engine/structures';
import { effetAgissant } from '../engine/suspension';
import type { Combatant, ItemInstance } from '../engine/types';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { blocDuCamp, blocsAdverses, blocsDe, campsDuBloc, campsPresents } from './blocs';
import { herosPlaces } from './compagnies';
import type { BattleState, ReserveDeScenario, ScenarioEnBataille } from './etatDeBataille';
import type { Jeu } from './etat';
import { inBattleId, possessionEnJeu } from './monde/combatants';
import { inRect } from './monde/combatGeometry';
import { sansTourPropre } from './mount';
import { pointDeCase, type Pt } from './monde/path';
import { sceneZoneTiles } from './monde/zones';
import { structureIsDown, type EncounterDef, type Scene, type VictoryCondition } from './monde/scene';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { evalCondition } from '../engine/conditionsDuFlux';
import { walkFlow } from '../engine/flowCore';
import { conditionCtxDe } from './bourseFlow';

/** La fin que donne au groupe la victoire du bloc `gagnant`. */
export const finSi = (gagnant: CampDeLaRencontre): FinDeLObjectif => ({ issue: gagnant === 'groupe' ? 'victoire' : 'defaite', gagnant });

/** Le message d'introduction du scénario `scenario` au camp `camp` : son nom et la phrase de son rôle. PUR. */
export const introductionDuScenario = ({ label, annonce }: Pick<ScenarioEnBataille, 'label' | 'annonce'>, camp: CampDeLaRencontre): string => {
  const phrase = garanti(annonce[camp], camp, 'phrase du scénario');
  return `${label}. ${phrase}`;
};

/** L'introduction que chaque camp lit du scénario `scenario`, à son rang. PUR. MyEdO/game#5210 */
export const introductionsDesCamps = (scenario: Pick<ScenarioEnBataille, 'label' | 'annonce'>): string[] =>
  CAMPS_ADVERSES.flatMap((camp) => (scenario.annonce[camp] === undefined ? [] : [introductionDuScenario(scenario, camp)]));

/** `c` est-il un combattant engagé de `camp` : ni objet inanimé (`isInanimate`), ni possession en jeu
 *  (`possessionEnJeu`, #4804), ni bête sans tour propre (`sansTourPropre`). */
const estEngageDuCamp = (s: Pick<Jeu, 'possessions' | 'battle'>, c: Combatant, camp: Camp, cat: Catalogue, campDe: (c: Combatant) => Camp = campOf): boolean =>
  campDe(c) === camp && !isInanimate(c) && !possessionEnJeu(s, c.id) && !(s.battle && sansTourPropre(s.battle.combatants, c, cat));

/** `c` tient-il `camp` ouvert dans l'issue du combat (`checkBattleOver`, `butsAuSol`) ? Un combattant engagé de ce camp
 *  (`estEngageDuCamp`), en action ou qui y reviendra (`reviendraDansLaRencontre`). Son camp est le bloc où il se bat (`campOf`),
 *  sauf pour un camp nommé, qui le lit par `bandeDe`, et la sortie du groupe, par `Combatant.camp` : un héros retourné tient
 *  encore son groupe.
 *  LDB 13 l.19 ; CRB 033 l.19 ; MDG 62 l.9 ; MDG 73 l.73 ; LDB 14 l.182 ; CRB 036 l.243 */
export function tientSonCamp(s: Pick<Jeu, 'possessions' | 'battle'>, c: Combatant, camp: Camp, cat: Catalogue, campDe?: (c: Combatant) => Camp): boolean {
  return estEngageDuCamp(s, c, camp, cat, campDe) && (!isOutOfAction(c, cat) || reviendraDansLaRencontre(c));
}

/** Un combattant tient-il encore le groupe (`tientSonCamp`, camp de nature) ? Retourné, tant que l'effet qui le retourne
 *  s'achève en Rounds, ou que quelqu'un se bat encore au camp du groupe : le combat finit toujours. LDB 13 l.19 */
function leGroupeTient(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, cat: Catalogue): boolean {
  const debout = battle.combatants.filter((c) => tientSonCamp(s, c, 'groupe', cat, (x) => x.camp));
  return debout.some((c) => campOf(c) === 'groupe' || effetAgissant(c, 'allegeance')?.duration.scale === 'rounds')
    || (debout.length > 0 && battle.combatants.some((c) => tientSonCamp(s, c, 'groupe', cat)));
}

/** `camp` a-t-il fui, plus un des siens debout ? Rien ne vient plus le renforcer. MSRC 43 l.72 */
export const aFuiLeCombat = (s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, camp: Camp, cat: Catalogue): boolean =>
  battle.combatants.some((c) => estEngageDuCamp(s, c, camp, cat, bandeDe) && c.exitReason === 'fuite') && !battle.combatants.some((c) => tientSonCamp(s, c, camp, cat, bandeDe));

/** La réserve (`ScenarioEnBataille.reserve`) que `camp` a hors du plateau : elle le tient ouvert tant qu'elle n'est pas
 *  entrée, sauf s'il a fui (`aFuiLeCombat`). */
export function reserveDuCamp(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, camp: Camp, cat: Catalogue): ReserveDeScenario | undefined {
  const reserve = battle.scenario?.reserve;
  if (!reserve || reserve.camp !== camp) return undefined;
  return aFuiLeCombat(s, battle, camp, cat) ? undefined : reserve;
}

/** La bataille que rien n'a encore conclue. */
export const batailleEnCours = (s: Pick<Jeu, 'battle'>): BattleState | null => (s.battle && !s.battle.over ? s.battle : null);

/** Les membres de la rencontre `encounterId` de `scene` absents de la bataille `battle` : ceux qui l'y rejoindraient. MyEdO/game#5211 */
export const membresAttendus = (scene: Scene | null, battle: BattleState, encounterId: string): NonNullable<EncounterDef['members']> =>
  (scene?.encounters.find((e) => e.id === encounterId)?.members ?? []).filter((m) => !inBattleId(battle, m.entityId.id) && scene?.entities.some((e) => e.id === m.entityId.id));

/** Un évènement d'un Round à venir (`BattleState.auRound`), nommé, sa condition tenue, amène-t-il à `camp` un renfort : la rencontre
 *  qu'il engage a des membres à ce camp, encore attendus (`membresAttendus`) ? Il tient alors son camp ouvert, comme une
 *  réserve, sauf s'il a fui (`aFuiLeCombat`). MyEdO/game#5211 */
function renfortAVenir(s: EtatDuCamp, battle: BattleState, camp: Camp, cat: Catalogue): boolean {
  const amene = (flow: Flow): boolean => !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'startCombat'
    && membresAttendus(s.scene, battle, n.effet.encounter.id).some((m) => (m.camp ?? 'ennemis') === camp) ? 'stop' : undefined));
  return !!battle.auRound?.some(({ round, when, flow }) => round !== undefined && amene(flow) && (!when || evalCondition(when, conditionCtxDe(s), cat))) && !aFuiLeCombat(s, battle, camp, cat);
}

/** L'état où se lit qui tient encore un camp. */
export type EtatDuCamp = Pick<Jeu, 'possessions' | 'battle' | 'scene'> & Parameters<typeof conditionCtxDe>[0];

/** Le camp `camp` attend-il quelqu'un : sa réserve (`reserveDuCamp`), ou un renfort à venir (`renfortAVenir`) ? */
const campAttendu = (s: EtatDuCamp, battle: BattleState, camp: CampDeLaRencontre, cat: Catalogue): boolean =>
  !!reserveDuCamp(s, battle, camp, cat) || renfortAVenir(s, battle, camp, cat);

/** Les combattants engagés des blocs `blocs` (`estEngageDuCamp`), et ceux d'entre eux qui ne tiennent plus leur camp (`tientSonCamp`). MyEdO/game#5215 */
export function pertesDesBlocs(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, blocs: readonly Camp[], cat: Catalogue): { engages: number; tombes: number } {
  const tiennent = blocs.flatMap((bloc) => battle.combatants.filter((c) => estEngageDuCamp(s, c, bloc, cat)).map((c) => tientSonCamp(s, c, bloc, cat)));
  return { engages: tiennent.length, tombes: tiennent.filter((tient) => !tient).length };
}

/** Les blocs adverses du groupe qui ont encore quelqu'un au combat : un des leurs debout (`tientSonCamp`), ou un de leurs camps
 *  attendu (`campAttendu`). MyEdO/game#5210 */
export const blocsAdversesAuCombat = (s: EtatDuCamp, battle: BattleState, cat: Catalogue): CampDeLaRencontre[] =>
  blocsAdverses(battle).filter((bloc) => battle.combatants.some((c) => tientSonCamp(s, c, bloc, cat)) || campsDuBloc(battle, bloc).some((camp) => campAttendu(s, battle, camp, cat)));

/** Les blocs qui ont pris part à `battle`. */
const blocsPresents = (battle: BattleState): CampDeLaRencontre[] => blocsDe(battle, campsPresents(battle));

/** L'issue de chaque camp présent de `battle` à la fin `fin`, les blocs adverses `adverses` encore au combat. Gagnent les camps du
 *  bloc que la fin nomme, sinon ceux de ces blocs, hors du groupe ; l'allié du groupe encore debout a l'issue du groupe ; les autres
 *  ont fui si l'un des leurs est parti debout. PUR. MyEdO/game#5210 */
export function issuesDesCamps(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, { issue, gagnant }: FinDeLObjectif, adverses: readonly CampDeLaRencontre[], cat: Catalogue): IssuesDesCamps {
  const gagne = (bloc: CampDeLaRencontre): boolean => (gagnant ? bloc === gagnant : adverses.includes(bloc));
  const issueDe = (camp: CampDeLaRencontre): IssueDuCamp => {
    const bloc = blocDuCamp(battle, camp);
    if (gagne(bloc)) return 'victoire';
    if (bloc === 'groupe' && battle.combatants.some((c) => tientSonCamp(s, c, camp, cat, bandeDe))) return issue;
    return battle.combatants.some((c) => c.camp === camp && partiDebout(c)) ? 'fuite' : 'defaite';
  };
  return { ...tableTotale(campsPresents(battle), issueDe), groupe: issue };
}

/** Ce que vaut au groupe un camp qu'il ne tient plus : la fuite si un de ses héros est parti debout ou absent du monde, sinon la défaite. */
export type SortieDuGroupe = Exclude<IssueDuCamp, 'victoire'>;

/** La sortie du groupe, `null` tant qu'il a quelqu'un au combat (`leGroupeTient`, `campAttendu`). Ses héros engagés (`herosPlaces`), l'un
 *  parti debout et plus aucun qui tienne, en réserve ni à venir devant un adversaire au combat, l'en sortent même quand des alliés
 *  qui les suivaient restent dans la scène. MyEdO/game#7448 ; LDB 13 l.19 ; CRB 033 l.19 */
export function sortieDuGroupe(s: EtatDuCamp & Pick<Jeu, 'party' | 'detenus' | 'compagnies'>, battle: BattleState, cat: Catalogue): SortieDuGroupe | null {
  const heros = herosPlaces(s).flatMap((h) => inBattleId(battle, h.id) ?? []).filter((c) => c.camp === 'groupe');
  const rompu = heros.some(partiDebout) && !heros.some((c) => tientSonCamp(s, c, 'groupe', cat, (x) => x.camp)) && !reserveDuCamp(s, battle, 'groupe', cat)
    && !renfortAVenir(s, battle, 'groupe', cat) && blocsAdversesAuCombat(s, battle, cat).length > 0;
  if ((leGroupeTient(s, battle, cat) || campAttendu(s, battle, 'groupe', cat)) && !rompu) return null;
  return heros.some((c) => partiDebout(c) || absentDuMonde(c)) ? 'fuite' : 'defaite';
}

/** Les objets du scénario de `battle` que porte `c`. */
export const objetsDuScenarioPortes = (battle: BattleState, c: Combatant): ItemInstance[] =>
  (c.items ?? []).filter((i) => battle.scenario?.objets.includes(i.uid));

/** Les objets du scénario de `battle` au sol (`Jeu.objetsAuSol`) : le décor qui montre chacun, et l'objet. */
export const objetsDuScenarioAuSol = (s: Pick<Jeu, 'objetsAuSol'>, battle: BattleState): { entityId: string; objet: ItemInstance }[] =>
  (battle.scenario ? Object.entries(s.objetsAuSol).flatMap(([entityId, [objet]]) => (battle.scenario!.objets.includes(objet.uid) ? [{ entityId, objet }] : [])) : []);

/** Le nombre d'objets du scénario que portent les combattants debout de chaque bloc de `battle`. PUR. MyEdO/game#5215 */
export function objetsTenus(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, cat: Catalogue): DeboutParBloc {
  return tableTotale(blocsPresents(battle), (bloc) => battle.combatants.filter((c) => tientSonCamp(s, c, bloc, cat) && !c.outOfRencontre)
    .reduce((n, c) => n + objetsDuScenarioPortes(battle, c).length, 0));
}

/** Les cases `a` et `b` se touchent-elles, au même étage ? */
export const voisines = (a: Pt, b: Pt): boolean => chebyshev(a, b) <= 1 && (a.z ?? 0) === (b.z ?? 0);

/** La personne du scénario de `battle`, tant qu'elle est debout sur le plateau. */
export function personneDebout(battle: BattleState, cat: Catalogue): Combatant | undefined {
  const elle = battle.scenario?.personne && inBattleId(battle, battle.scenario.personne.id);
  return elle?.pos && !isOutOfAction(elle, cat) ? elle : undefined;
}

/** `c` mène-t-il la personne du scénario, à son côté ? */
const mene = (battle: BattleState, c: Combatant, p: Pt, cat: Catalogue): boolean => {
  const elle = battle.scenario?.personne?.escorte === c.id ? personneDebout(battle, cat) : undefined;
  return !!elle && voisines(elle.pos!, p);
};

/** `c` est-il la personne du scénario de `battle` ? */
export const estLaPersonneDuScenario = ({ scenario }: BattleState, c: Combatant): boolean => scenario?.personne?.id === c.id;

/** La personne du scénario, encore attachée et vivante au bout du Round de son lien, y meurt. */
export const personneImmolee = (battle: BattleState, cat: Catalogue): boolean => {
  const lien = battle.scenario?.personne?.lien;
  return !!lien?.tient && battle.round > lien.auRound && !!personneDebout(battle, cat);
};

/** Les membres qu'une arrivée demande à un camp de `effectif` engagés : `nombre`, borné à sa moitié, arrondie au-dessus. */
export const nombreDArrivees = (nombre: number, effectif: number): number => Math.min(nombre, Math.max(1, Math.ceil(effectif / 2)));

/** Les combattants que chaque bloc a debout en un lieu, ou les lieux qu'il tient ; absent, aucun. */
export type DeboutParBloc = Readonly<Partial<Record<CampDeLaRencontre, number>>>;

/** Un but au sol de la bataille : ses cases, son nom quand la scène le nomme, les combattants de chaque bloc qui s'y
 *  tiennent (`tientSonCamp`) ; pour une arrivée, le camp qui la gagne, le nombre qu'il lui faut et s'il doit porter un
 *  objet du scénario ou mener sa personne ; pour un objet du scénario au sol, son décor et son uid ; pour un lieu à fouiller, `aFouiller` ; pour un
 *  lieu d'eau, les objets qui restent au `fond` ; pour la personne du scénario, le bloc qu'elle suit, ou celui qui la tient attachée. */
export interface ButAuSol {
  cases: Pt[];
  nom?: string;
  debout: DeboutParBloc;
  arrivee?: { camp: CampDeLaRencontre; nombre: number; avecLObjet?: true; avecLaPersonne?: true };
  objet?: { entityId: string; key: string };
  aFouiller?: true;
  fond?: number;
  personne?: { escorte?: Camp; attacheePar?: CampDeLaRencontre };
}

/** Les combattants debout de chaque bloc présent dont la case tient dans `dedans`. */
function deboutParBloc(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, dedans: (p: Pt, c: Combatant) => boolean, cat: Catalogue): DeboutParBloc {
  const n = (bloc: Camp) => battle.combatants.filter((c) => tientSonCamp(s, c, bloc, cat) && !c.outOfRencontre && c.pos && dedans(c.pos, c)).length;
  return tableTotale(blocsPresents(battle), n);
}

const dansLesCases = (cases: readonly Pt[]) => (p: Pt): boolean => cases.some((c) => c.x === p.x && c.y === p.y && (c.z ?? 0) === (p.z ?? 0));

/** Le relevé de fin de Round des zones d'effet de `scene` : chaque camp du bloc qui a strictement le plus de combattants debout dans
 *  la zone la tient un Round de plus, tout autre recommence ; `undefined` si nul n'en tient. PUR. MyEdO/game#5210 */
export function tenuesDuRound(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, scene: Scene | null, cat: Catalogue): BattleState['tenues'] {
  const tenues = (scene?.effectZones ?? []).flatMap((zone) => {
    const bloc = blocEnTete(deboutParBloc(s, battle, dansLesCases(sceneZoneTiles(zone)), cat));
    return bloc ? [[zone.id, tableTotale(campsDuBloc(battle, bloc), (camp) => (battle.tenues?.[zone.id]?.[camp] ?? 0) + 1)]] : [];
  });
  return tenues.length ? Object.fromEntries(tenues) : undefined;
}

/** Les buts au sol de la bataille `battle` : ceux de son objectif `vc`, une arrivée par camp de `reachZone`, son nombre
 *  borné à la moitié, arrondie au-dessus, de l'effectif engagé de son bloc, ou un lieu par zone de `tenirLesZones` ; puis
 *  ceux de son scénario, chaque lieu qui reste à fouiller, celui de l'eau où il en reste, sa personne debout et chacun de ses objets au sol. PUR. */
export function butsAuSol(s: Pick<Jeu, 'battle' | 'objetsAuSol' | 'possessions'>, vc: VictoryCondition | undefined, battle: BattleState, scene: Scene | null, cat: Catalogue): ButAuSol[] {
  if (!scene) return [];
  const debout = (dedans: (p: Pt, c: Combatant) => boolean) => deboutParBloc(s, battle, dedans, cat);
  const surCases = (cases: readonly Pt[]) => debout(dansLesCases(cases));
  const lieu = (id: string): ButAuSol => {
    const zone = garanti(scene.effectZones?.find((z) => z.id === id), id, 'zone de l’objectif');
    const cases = sceneZoneTiles(zone);
    return { cases, nom: zone.label, debout: surCases(cases) };
  };
  const arrivees = vc?.type === 'reachZone' ? vc.arrivees : [];
  return [
    ...(vc?.type === 'tenirLesZones' ? vc.zones.map(lieu) : []),
    ...arrivees.map(({ camp, rect, count: nombre, avecLObjet, avecLaPersonne }) => ({
      cases: scene.layers.flatMap(({ z }) => Array.from({ length: rect.w * rect.h }, (_, i) => pointDeCase(rect.x + (i % rect.w), rect.y + Math.floor(i / rect.w), z))),
      debout: debout((p, c) => inRect(p, rect) && (!avecLObjet || objetsDuScenarioPortes(battle, c).length > 0) && (!avecLaPersonne || mene(battle, c, p, cat))),
      arrivee: { camp, ...(avecLObjet ? { avecLObjet } : {}), ...(avecLaPersonne ? { avecLaPersonne } : {}), nombre: nombreDArrivees(nombre, battle.combatants.filter((c) => estEngageDuCamp(s, c, blocDuCamp(battle, camp), cat)).length) },
    })),
    ...(battle.scenario?.cache?.aFouiller ?? []).map((id): ButAuSol => ({ ...lieu(id), aFouiller: true })),
    ...(battle.scenario?.fond ? [{ ...lieu(battle.scenario.fond.lieu), fond: battle.scenario.fond.lots.length }] : []),
    ...laPersonne(s, battle, cat),
    ...objetsDuScenarioAuSol(s, battle).map(({ entityId, objet }): ButAuSol => {
      const decor = garanti(scene.entities.find((e) => e.id === entityId), entityId, 'décor de l’objet du scénario');
      const cases = [pointDeCase(decor.pos.x, decor.pos.y, decor.z ?? 0)];
      return { cases, nom: itemLabel(objet, cat), debout: surCases(cases), objet: { entityId, key: objet.uid } };
    }),
  ];
}

/** Les combattants debout de chaque bloc au côté de la personne `elle` du scénario. */
export const autourDElle = (s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, elle: Combatant, cat: Catalogue): DeboutParBloc => deboutParBloc(s, battle, (p) => voisines(p, elle.pos!), cat);

/** Le but qu'est la personne du scénario de `battle`, à sa case. */
function laPersonne(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, cat: Catalogue): ButAuSol[] {
  const elle = personneDebout(battle, cat);
  if (!elle) return [];
  const { escorte, lien } = battle.scenario!.personne!, guide = escorte ? inBattleId(battle, escorte) : undefined;
  const cases = [pointDeCase(elle.pos!.x, elle.pos!.y, elle.pos!.z ?? 0)];
  return [{ cases, nom: dataLabel(elle.label), debout: autourDElle(s, battle, elle, cat), personne: { ...(guide ? { escorte: campOf(guide) } : {}), ...(lien?.tient ? { attacheePar: lien.camp } : {}) } }];
}

/** Le but au sol de l'IA : les cases d'où il se sert, et l'objet du scénario qui s'y ramasse. */
export interface ButDeLIA { cases: Pt[]; ramasser?: { entityId: string; key: string } }

/** Les cases au contact de `p`, au même étage : d'où l'on ramasse l'objet qui y est posé (`ramasserLObjet`). */
export const autourDe = (p: Pt): Pt[] => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => pointDeCase(p.x + dx, p.y + dy, p.z ?? 0)));

/** La distance où qui mène la personne du scénario l'attend, et combien vont à la fois puiser au fond, la rejoindre ou garder son autel. MyEdO/game#5215 */
const PAS_D_ESCORTE = 3, PUISEURS = 2, RAVISSEURS = 2;

/** Les cases d'où `m` sert le but `b`, et l'objet qui s'y ramasse : au fond de l'eau, là où nul autre n'est debout à côté (`puiserAuFond`) ;
 *  pour qui mène la personne, le bord où il l'amène tant qu'elle suit, sinon son côté. PUR. */
function cibleDe(s: Pick<Jeu, 'battle' | 'possessions'>, battle: BattleState, b: ButAuSol, m: Combatant, cat: Catalogue): ButDeLIA {
  if (b.objet) return { cases: b.cases.flatMap(autourDe), ramasser: b.objet };
  if (b.personne) return { cases: b.cases.flatMap(autourDe) };
  if (b.fond) return { cases: b.cases.filter((p) => estSeulEn(s, battle, m, p, cat)) };
  const elle = b.arrivee?.avecLaPersonne ? personneDebout(battle, cat) : undefined;
  return { cases: elle && m.pos && chebyshev(elle.pos!, m.pos) > PAS_D_ESCORTE ? autourDe(elle.pos!) : b.cases };
}

/** Nul combattant debout autre que `m` ne se tient-il à une case de `p` ? */
export const estSeulEn = (s: Pick<Jeu, 'battle' | 'possessions'>, battle: BattleState, m: Combatant, p: Pt, cat: Catalogue): boolean =>
  !battle.combatants.some((c) => c.id !== m.id && c.pos && !c.outOfRencontre && campOf(c) !== 'neutre' && tientSonCamp(s, c, campOf(c), cat) && voisines(c.pos, p));

/** Les membres du bloc `bloc` que demande le but `b` : l'arrivée, son nombre ; l'objet au sol et le lieu à fouiller, un ; l'eau, `PUISEURS` ; la
 *  personne du scénario, un si elle erre, aucun s'il la mène, `RAVISSEURS` pour la prendre ou garder son autel ; le lieu à tenir, un de plus que tout autre bloc n'y en a. */
function placesAuBut(battle: BattleState, b: ButAuSol, bloc: CampDeLaRencontre): number {
  if (b.arrivee) return b.arrivee.nombre;
  if (b.objet || b.aFouiller) return 1;
  if (b.fond) return PUISEURS;
  if (b.personne) return b.personne.escorte === bloc ? 0 : b.personne.escorte || b.personne.attacheePar ? RAVISSEURS : 1;
  return Math.max(0, ...blocsPresents(battle).filter((x) => x !== bloc).map((x) => b.debout[x] ?? 0)) + 1;
}

/** Le but au sol que l'IA donne au combattant `c` : chaque but qui sert son bloc prend ses membres debout les plus
 *  proches, au nombre qu'il demande (`placesAuBut`), parmi les porteurs d'un objet du scénario ou qui mène sa personne quand l'arrivée les
 *  veut, aux cases d'où chacun le sert (`cibleDe`) ; qui remmène la personne à son autel y va ; `undefined` pour les autres, qui se battent. PUR. */
export function butDeLIA(s: Pick<Jeu, 'battle' | 'objetsAuSol' | 'possessions'>, battle: BattleState, scene: Scene, c: Combatant, cat: Catalogue): ButDeLIA | undefined {
  const bloc = campOf(c), personne = battle.scenario?.personne;
  if (bloc === 'neutre') return undefined;
  if (personne?.lien && !personne.lien.tient && personne.escorte === c.id && blocDuCamp(battle, personne.lien.camp) === bloc) return { cases: autourDe(personne.lien.autel) };
  const buts = butsAuSol(s, battle.victoryCondition, battle, scene, cat).filter((b) => !b.arrivee || blocDuCamp(battle, b.arrivee.camp) === bloc);
  const places = buts.map((b) => placesAuBut(battle, b, bloc));
  const sert = (b: ButAuSol, m: Combatant): boolean => (!b.arrivee?.avecLObjet || objetsDuScenarioPortes(battle, m).length > 0) && (!b.arrivee?.avecLaPersonne || personne?.escorte === m.id);
  const pris = new Set<string>();
  const couples = buts.flatMap((b, i) => battle.combatants.flatMap((m) => {
    if (!places[i] || !tientSonCamp(s, m, bloc, cat) || !m.pos || !sert(b, m)) return [];
    const cible = cibleDe(s, battle, b, m, cat);
    return cible.cases.length ? [{ i, id: m.id, cible, distance: Math.min(...cible.cases.map((p) => chebyshev(p, m.pos!))) }] : [];
  }));
  for (const { i, id, cible } of couples.sort((a, b) => a.distance - b.distance || a.i - b.i || (a.id < b.id ? -1 : 1))) {
    if (!places[i] || pris.has(id)) continue;
    if (id === c.id) return cible;
    pris.add(id);
    places[i]--;
  }
  return undefined;
}

/** Le bloc qui a strictement le plus dans `comptes`, `undefined` à égalité de tête. PUR. */
export function blocEnTete(comptes: DeboutParBloc): CampDeLaRencontre | undefined {
  const [premier, second] = (Object.entries(comptes) as [CampDeLaRencontre, number][]).sort(([, a], [, b]) => b - a);
  return premier && premier[1] > (second?.[1] ?? 0) ? premier[0] : undefined;
}

/** Le nombre de lieux, parmi les buts au sol `buts`, que tient chaque bloc : ceux où il a strictement le plus de combattants. PUR. */
export function lieuxTenus(buts: readonly ButAuSol[]): DeboutParBloc {
  const tenants = buts.map(({ debout }) => blocEnTete(debout));
  const blocs = [...new Set(buts.flatMap(({ debout }) => Object.keys(debout) as CampDeLaRencontre[]))];
  return tableTotale(blocs, (bloc) => tenants.filter((t) => t === bloc).length);
}

/** Le but `b` est-il atteint par le bloc du camp qu'il attend ? */
const estAtteint = (battle: BattleState, b: ButAuSol): boolean => !!b.arrivee && (b.debout[blocDuCamp(battle, b.arrivee.camp)] ?? 0) >= b.arrivee.nombre;

/** Le bloc `bloc` a-t-il perdu un duel au premier sang ? NADJ 21 l.125-127 */
const premierSangDe = (battle: BattleState, bloc: Camp): boolean =>
  battle.combatants.some((c) => campOf(c) === bloc && c.exitReason === 'firstBlood');

/** Ce qui a fini une bataille à but au sol : un camp sorti du combat, l'arrivée atteinte, les mains vides, porteuse d'un
 *  objet du scénario (`avecLObjet`) ou menant sa personne (`avecLaPersonne`), cette personne morte à l'autel, ou les lieux ou les objets que chaque bloc tient à la fin du Round `round`. */
export type RaisonDeLIssue =
  | { genre: 'elimination' | 'arrivee' | 'objet' | 'personne' | 'immolation' }
  | { genre: 'lieux' | 'butin'; round: number; tenus: DeboutParBloc };

/** La fin d'une bataille : l'issue du groupe, le bloc qui gagne, absent quand gagne qui tient encore, et sa raison quand elle vient
 *  d'un but au sol. */
export interface FinDeLObjectif { issue: IssueDuCamp; gagnant?: CampDeLaRencontre; raison?: RaisonDeLIssue }

/** La fin que l'objectif `vc` donne au groupe, `null` tant qu'aucun camp ne l'a rempli. Absent = `allEnemiesDead`.
 *  `auCombat` dit la sortie du groupe (`sortieDuGroupe`) et si un adversaire a encore quelqu'un au combat (`blocsAdversesAuCombat`) : à
 *  un but au sol, un camp qui n'a plus personne perd, avant tout décompte ; tous anéantis, l'issue est celle d'`allEnemiesDead` à deux
 *  blocs, et à plus, la sortie du groupe, nul ne gagnant. PUR. #197 ; MyEdO/game#5210 */
export function issueDeLObjectif(s: Pick<Jeu, 'battle' | 'objetsAuSol' | 'possessions'>, vc: VictoryCondition | undefined, battle: BattleState, scene: Scene | null, auCombat: { sortieDuGroupe: SortieDuGroupe | null; adverses: boolean }, cat: Catalogue): FinDeLObjectif | null {
  const victoireSi = (remplie: boolean): FinDeLObjectif | null => (remplie ? finSi('groupe') : null);
  const adversaireAneanti = !auCombat.adverses && auCombat.sortieDuGroupe && blocsPresents(battle).length > 2 ? { issue: auCombat.sortieDuGroupe } : victoireSi(!auCombat.adverses);
  const elimination = (): FinDeLObjectif | null => {
    const aneanti = adversaireAneanti ?? (auCombat.sortieDuGroupe && { issue: auCombat.sortieDuGroupe });
    return aneanti && { ...aneanti, raison: { genre: 'elimination' } };
  };
  switch (vc?.type) {
    case undefined:
    case 'allEnemiesDead':
      return adversaireAneanti;
    case 'destroyStructure':
      return victoireSi(!!scene && structureIsDown(scene, vc.edge));
    case 'surviveRounds':
      return victoireSi(battle.round > vc.rounds);
    case 'reachZone': {
      const aneanti = elimination();
      if (aneanti) return aneanti;
      const atteint = butsAuSol(s, vc, battle, scene, cat).find((b) => estAtteint(battle, b))?.arrivee;
      if (atteint) return { ...finSi(blocDuCamp(battle, atteint.camp)), raison: { genre: atteint.avecLaPersonne ? 'personne' : atteint.avecLObjet ? 'objet' : 'arrivee' } };
      return personneImmolee(battle, cat) ? { ...finSi(blocDuCamp(battle, battle.scenario!.personne!.lien!.camp)), raison: { genre: 'immolation' } } : null;
    }
    case 'tenirLesZones': {
      const aneanti = elimination();
      if (aneanti || battle.round <= vc.auRound) return aneanti;
      const tenus = lieuxTenus(butsAuSol(s, vc, battle, scene, cat));
      return { ...finSi(blocEnTete(tenus) ?? blocDuCamp(battle, vc.egalite)), raison: { genre: 'lieux', round: vc.auRound, tenus } };
    }
    case 'tenirLesObjets': {
      const aneanti = elimination();
      if (aneanti || battle.round <= vc.auRound) return aneanti;
      const tenus = objetsTenus(s, battle, cat);
      return { ...finSi(blocEnTete(tenus) ?? blocDuCamp(battle, vc.egalite)), raison: { genre: 'butin', round: vc.auRound, tenus } };
    }
    case 'woundsThreshold': {
      if (vc.targetId === undefined) return adversaireAneanti;
      // MDG 79 l.58
      const target = inBattleId(battle, vc.targetId.id);
      return adversaireAneanti ?? victoireSi(!!target && auSeuilDeBlessures(target, vc.atOrBelowPercent));
    }
    case 'firstBlood': {
      // Le premier sang, marqué par coup (`resolveFirstBlood`), ou l'incapacité. NADJ 21 l.125-127
      if (adversaireAneanti) return adversaireAneanti;
      const indemnes = blocsPresents(battle).filter((bloc) => !premierSangDe(battle, bloc));
      return indemnes.length > 1 ? null : finSi(indemnes[0] ?? 'groupe');
    }
  }
}

/** La fin que donne le premier camp dont la Condition de victoire tient (`CampDeBataille.victoire`) ; `null` sans elle. PUR.
 *  MyEdO/game#5210 */
export function finDUnCamp(s: EtatDuCamp, battle: BattleState, cat: Catalogue): FinDeLObjectif | null {
  const camp = CAMPS_ADVERSES.find((c) => { const but = battle.camps?.[c]?.victoire; return but && evalCondition(but, conditionCtxDe(s), cat); });
  return camp ? finSi(blocDuCamp(battle, camp)) : null;
}

/** `c` est-il à `pct` % de ses Blessures de départ OU MOINS ? MDG 79 l.58, l.66 */
export const auSeuilDeBlessures = (c: Combatant, pct: number): boolean => !!c.wounds && c.wounds.max > 0 && c.wounds.current * 100 <= c.wounds.max * pct;
