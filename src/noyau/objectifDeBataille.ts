/**
 * L'OBJECTIF D'UNE BATAILLE (`EncounterDef.victoryCondition`, #197) : les buts au sol qu'il pose et qui les tient, et
 * l'issue qu'il donne au groupe. Lu par la fin du combat (`checkBattleOver`), le but de l'IA (`butDeLIA`) et l'écran.
 * MyEdO/game#5215
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { IssueDuGroupe } from '../engine/combat';
import { absentDuMonde, isOutOfAction, partiDebout, reviendraDansLaRencontre } from '../engine/conditions';
import { chebyshev } from '../engine/grid';
import { campDeNature, campOf, type Camp } from '../engine/relations';
import { itemLabel } from '../engine/items/don';
import { isInanimate } from '../engine/structures';
import { effetAgissant } from '../engine/suspension';
import type { Combatant, ItemInstance } from '../engine/types';
import { garanti } from '../lib/garanti';
import { herosPlaces } from './compagnies';
import type { BattleState, Jeu, ReserveDeScenario, ScenarioEnBataille } from './etat';
import { inBattleId, possessionEnJeu } from './monde/combatants';
import { inRect } from './monde/combatGeometry';
import { sansTourPropre } from './mount';
import { pointDeCase, type Pt } from './monde/path';
import { sceneZoneTiles } from './monde/zones';
import { structureIsDown, type EncounterDef, type Scene, type VictoryCondition } from './monde/scene';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { evalCondition, walkFlow } from '../engine/flowCore';
import { conditionCtxDe } from './bourseFlow';

/** Un camp d'une rencontre (`campSchema`). */
export type CampDeLaRencontre = Extract<VictoryCondition, { type: 'reachZone' }>['arrivees'][number]['camp'];

/** Le camp des combattants de chaque camp d'une rencontre (`campOf`), et l'issue du groupe quand il gagne. */
export const CAMPS: Readonly<Record<CampDeLaRencontre, { camp: Camp; issue: IssueDuGroupe }>> = {
  groupe: { camp: 'groupe', issue: 'victoire' }, ennemis: { camp: 'hostile', issue: 'defaite' },
};

/** Le message d'introduction du scénario `scenario` au camp `camp` : son nom et la phrase de son rôle. PUR. */
export const introductionDuScenario = ({ label, annonce }: Pick<ScenarioEnBataille, 'label' | 'annonce'>, camp: CampDeLaRencontre): string => `${label}. ${annonce[camp]}`;

/** L'introduction que lit le camp du groupe, et celle que lit l'autre camp à sa place (`pourLeLecteur`). PUR. */
export const introductionAdverse = (scenario: Pick<ScenarioEnBataille, 'label' | 'annonce'>): readonly [string, string] =>
  [introductionDuScenario(scenario, 'groupe'), introductionDuScenario(scenario, 'ennemis')];

/** `c` est-il un combattant engagé de `camp` : ni objet inanimé (`isInanimate`), ni possession en jeu
 *  (`possessionEnJeu`, #4804), ni bête sans tour propre (`sansTourPropre`). */
const estEngageDuCamp = (s: Pick<Jeu, 'possessions' | 'battle'>, c: Combatant, camp: Camp, cat: Catalogue, campDe: (c: Combatant) => Camp = campOf): boolean =>
  campDe(c) === camp && !isInanimate(c) && !possessionEnJeu(s, c.id) && !(s.battle && sansTourPropre(s.battle.combatants, c, cat));

/** `c` tient-il `camp` ouvert dans l'issue du combat (`checkBattleOver`, `butsAuSol`) ? Un combattant engagé de ce camp
 *  (`estEngageDuCamp`), en action ou qui y reviendra (`reviendraDansLaRencontre`). Son camp est le courant, sauf pour la
 *  sortie du groupe, qui lit `campDeNature` : un héros retourné tient encore son groupe.
 *  LDB 13 l.19 ; CRB 033 l.19 ; MDG 13 l.119 ; MDG 14 l.128 ; LDB 14 l.184 ; CRB 036 l.243 */
export function tientSonCamp(s: Pick<Jeu, 'possessions' | 'battle'>, c: Combatant, camp: Camp, cat: Catalogue, campDe?: (c: Combatant) => Camp): boolean {
  return estEngageDuCamp(s, c, camp, cat, campDe) && (!isOutOfAction(c, cat) || reviendraDansLaRencontre(c));
}

/** Un combattant tient-il encore le groupe (`tientSonCamp`, camp de nature) ? Retourné, tant que l'effet qui le retourne
 *  s'achève en Rounds, ou que quelqu'un se bat encore au camp du groupe : le combat finit toujours. LDB 13 l.19 */
function leGroupeTient(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, cat: Catalogue): boolean {
  const debout = battle.combatants.filter((c) => tientSonCamp(s, c, 'groupe', cat, campDeNature));
  return debout.some((c) => campOf(c) === 'groupe' || effetAgissant(c, 'allegeance')?.duration.scale === 'rounds')
    || (debout.length > 0 && battle.combatants.some((c) => tientSonCamp(s, c, 'groupe', cat)));
}

/** `camp` a-t-il fui, plus un des siens debout ? Rien ne vient plus le renforcer. MSRC 14 l.163 */
export const aFuiLeCombat = (s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, camp: Camp, cat: Catalogue): boolean =>
  battle.combatants.some((c) => estEngageDuCamp(s, c, camp, cat) && c.exitReason === 'fuite') && !battle.combatants.some((c) => tientSonCamp(s, c, camp, cat));

/** La réserve (`ScenarioEnBataille.reserve`) que `camp` a hors du plateau : elle le tient ouvert tant qu'elle n'est pas
 *  entrée, sauf s'il a fui (`aFuiLeCombat`). */
export function reserveDuCamp(s: Pick<Jeu, 'possessions' | 'battle'>, battle: BattleState, camp: Camp, cat: Catalogue): ReserveDeScenario | undefined {
  const reserve = battle.scenario?.reserve;
  if (!reserve || CAMPS[reserve.camp].camp !== camp) return undefined;
  return aFuiLeCombat(s, battle, camp, cat) ? undefined : reserve;
}

/** La bataille que rien n'a encore conclue. */
export const batailleEnCours = (s: Pick<Jeu, 'battle'>): BattleState | null => (s.battle && !s.battle.over ? s.battle : null);

/** Les membres de la rencontre `encounterId` de `scene` absents de la bataille `battle` : ceux qui l'y rejoindraient. MyEdO/game#5211 */
export const membresAttendus = (scene: Scene | null, battle: BattleState, encounterId: string): NonNullable<EncounterDef['members']> =>
  (scene?.encounters.find((e) => e.id === encounterId)?.members ?? []).filter((m) => !inBattleId(battle, m.entityId.id) && scene?.entities.some((e) => e.id === m.entityId.id));

/** Un évènement d'un Round à venir (`BattleState.auRound`), sa condition tenue, amène-t-il à `camp` un renfort : la rencontre
 *  qu'il engage a des membres à ce camp, encore attendus (`membresAttendus`) ? Il tient alors son camp ouvert, comme une
 *  réserve, sauf s'il a fui (`aFuiLeCombat`). MyEdO/game#5211 */
function renfortAVenir(s: EtatDuCamp, battle: BattleState, camp: Camp, cat: Catalogue): boolean {
  const amene = (flow: Flow): boolean => !walkFlow(flow, (n) => (n.kind === 'effet' && n.effet.type === 'startCombat'
    && membresAttendus(s.scene, battle, n.effet.encounter.id).some((m) => CAMPS[m.side === 'allie' ? 'groupe' : 'ennemis'].camp === camp) ? 'stop' : undefined));
  return !!battle.auRound?.some(({ when, flow }) => amene(flow) && (!when || evalCondition(when, conditionCtxDe(s), cat))) && !aFuiLeCombat(s, battle, camp, cat);
}

/** L'état où se lit qui tient encore un camp. */
export type EtatDuCamp = Pick<Jeu, 'possessions' | 'battle' | 'scene'> & Parameters<typeof conditionCtxDe>[0];

/** `camp` a-t-il encore quelqu'un au combat : un des siens debout (`tientSonCamp`, `leGroupeTient`), sa réserve (`reserveDuCamp`), ou un
 *  renfort à venir (`renfortAVenir`) ? */
export const campAuCombat = (s: EtatDuCamp, battle: BattleState, camp: Camp, cat: Catalogue): boolean =>
  (camp === 'groupe' ? leGroupeTient(s, battle, cat) : battle.combatants.some((c) => tientSonCamp(s, c, camp, cat))) || !!reserveDuCamp(s, battle, camp, cat)
  || renfortAVenir(s, battle, camp, cat);

/** Ce que vaut au groupe un camp qu'il ne tient plus : la fuite si un de ses héros est parti debout ou absent du monde, sinon la défaite. */
export type SortieDuGroupe = Exclude<IssueDuGroupe, 'victoire'>;

/** La sortie du groupe, `null` tant qu'il a quelqu'un au combat (`campAuCombat`). Ses héros engagés (`herosPlaces`), l'un
 *  parti debout et plus aucun qui tienne, en réserve ni à venir devant un adversaire au combat, l'en sortent même quand des alliés
 *  qui les suivaient restent dans la scène. MyEdO/game#7448 ; LDB 13 l.19 ; CRB 033 l.19 */
export function sortieDuGroupe(s: EtatDuCamp & Pick<Jeu, 'party' | 'detenus' | 'compagnies'>, battle: BattleState, cat: Catalogue): SortieDuGroupe | null {
  const heros = herosPlaces(s).flatMap((h) => inBattleId(battle, h.id) ?? []).filter((c) => campDeNature(c) === 'groupe');
  const rompu = heros.some(partiDebout) && !heros.some((c) => tientSonCamp(s, c, 'groupe', cat, campDeNature)) && !reserveDuCamp(s, battle, 'groupe', cat)
    && !renfortAVenir(s, battle, 'groupe', cat) && campAuCombat(s, battle, 'hostile', cat);
  if (campAuCombat(s, battle, 'groupe', cat) && !rompu) return null;
  return heros.some((c) => partiDebout(c) || absentDuMonde(c)) ? 'fuite' : 'defaite';
}

/** Les objets du scénario de `battle` que porte `c`. */
export const objetsDuScenarioPortes = (battle: BattleState, c: Combatant): ItemInstance[] =>
  (c.items ?? []).filter((i) => battle.scenario?.objets.includes(i.uid));

/** Les objets du scénario de `battle` au sol (`Jeu.objetsAuSol`) : le décor qui montre chacun, et l'objet. */
export const objetsDuScenarioAuSol = (s: Pick<Jeu, 'objetsAuSol'>, battle: BattleState): { entityId: string; objet: ItemInstance }[] =>
  (battle.scenario ? Object.entries(s.objetsAuSol).flatMap(([entityId, [objet]]) => (battle.scenario!.objets.includes(objet.uid) ? [{ entityId, objet }] : [])) : []);

/** Les membres qu'une arrivée demande à un camp de `effectif` engagés : `nombre`, borné à sa moitié, arrondie au-dessus. */
export const nombreDArrivees = (nombre: number, effectif: number): number => Math.min(nombre, Math.max(1, Math.ceil(effectif / 2)));

/** Un but au sol de la bataille : ses cases, son nom quand la scène le nomme, les combattants de chaque camp qui s'y
 *  tiennent (`tientSonCamp`) ; pour une arrivée, le camp qui la gagne, le nombre qu'il lui faut et s'il doit porter un
 *  objet du scénario ; pour un objet du scénario au sol, son décor et son uid ; pour un lieu à fouiller, `aFouiller`. */
export interface ButAuSol {
  cases: Pt[];
  nom?: string;
  debout: Readonly<Record<CampDeLaRencontre, number>>;
  arrivee?: { camp: CampDeLaRencontre; nombre: number; avecLObjet?: true };
  objet?: { entityId: string; key: string };
  aFouiller?: true;
}

/** Les buts au sol de la bataille `battle` : ceux de son objectif `vc`, une arrivée par camp de `reachZone`, son nombre
 *  borné à la moitié, arrondie au-dessus, de l'effectif engagé de ce camp, ou un lieu par zone de `tenirLesZones` ; puis
 *  ceux de son scénario, chaque lieu qui reste à fouiller et chacun de ses objets au sol. PUR. */
export function butsAuSol(s: Pick<Jeu, 'battle' | 'objetsAuSol' | 'possessions'>, vc: VictoryCondition | undefined, battle: BattleState, scene: Scene | null, cat: Catalogue): ButAuSol[] {
  if (!scene) return [];
  const debout = (dedans: (p: Pt, c: Combatant) => boolean): ButAuSol['debout'] => {
    const n = ({ camp }: { camp: Camp }) => battle.combatants.filter((c) => tientSonCamp(s, c, camp, cat) && !c.outOfRencontre && c.pos && dedans(c.pos, c)).length;
    return { groupe: n(CAMPS.groupe), ennemis: n(CAMPS.ennemis) };
  };
  const surCases = (cases: readonly Pt[]) => debout((p) => cases.some((c) => c.x === p.x && c.y === p.y && (c.z ?? 0) === (p.z ?? 0)));
  const lieu = (id: string): ButAuSol => {
    const zone = garanti(scene.effectZones?.find((z) => z.id === id), id, 'zone de l’objectif');
    const cases = sceneZoneTiles(zone);
    return { cases, nom: zone.label, debout: surCases(cases) };
  };
  const arrivees = vc?.type === 'reachZone' ? vc.arrivees : [];
  return [
    ...(vc?.type === 'tenirLesZones' ? vc.zones.map(lieu) : []),
    ...arrivees.map(({ camp, rect, count: nombre, avecLObjet }) => ({
      cases: scene.layers.flatMap(({ z }) => Array.from({ length: rect.w * rect.h }, (_, i) => pointDeCase(rect.x + (i % rect.w), rect.y + Math.floor(i / rect.w), z))),
      debout: debout((p, c) => inRect(p, rect) && (!avecLObjet || objetsDuScenarioPortes(battle, c).length > 0)),
      arrivee: { camp, ...(avecLObjet ? { avecLObjet } : {}), nombre: nombreDArrivees(nombre, battle.combatants.filter((c) => estEngageDuCamp(s, c, CAMPS[camp].camp, cat)).length) },
    })),
    ...(battle.scenario?.cache?.aFouiller ?? []).map((id): ButAuSol => ({ ...lieu(id), aFouiller: true })),
    ...objetsDuScenarioAuSol(s, battle).map(({ entityId, objet }): ButAuSol => {
      const decor = garanti(scene.entities.find((e) => e.id === entityId), entityId, 'décor de l’objet du scénario');
      const cases = [pointDeCase(decor.pos.x, decor.pos.y, decor.z ?? 0)];
      return { cases, nom: itemLabel(objet, cat), debout: surCases(cases), objet: { entityId, key: objet.uid } };
    }),
  ];
}

/** Le but au sol de l'IA : les cases d'où il se sert, et l'objet du scénario qui s'y ramasse. */
export interface ButDeLIA { cases: Pt[]; ramasser?: { entityId: string; key: string } }

/** Les cases d'où l'on ramasse l'objet posé en `p` (`ramasserLObjet`) : à une case, au même étage. */
const autourDe = (p: Pt): Pt[] => [-1, 0, 1].flatMap((dy) => [-1, 0, 1].map((dx) => pointDeCase(p.x + dx, p.y + dy, p.z ?? 0)));

/** Le but au sol que l'IA donne au combattant `c` : chaque but qui sert son camp prend ses membres debout les plus
 *  proches, au nombre qu'il demande (l'arrivée, son nombre, parmi les porteurs d'un objet du scénario quand elle les
 *  veut ; le lieu à tenir, un de plus que l'adversaire n'y en a ; le lieu à fouiller et l'objet au sol, un) ;
 *  `undefined` pour les autres, qui se battent. PUR. */
export function butDeLIA(s: Pick<Jeu, 'battle' | 'objetsAuSol' | 'possessions'>, battle: BattleState, scene: Scene, c: Combatant, cat: Catalogue): ButDeLIA | undefined {
  const camp = (['groupe', 'ennemis'] as const).find((x) => CAMPS[x].camp === campOf(c));
  if (!camp) return undefined;
  const adverse = camp === 'groupe' ? 'ennemis' : 'groupe';
  const buts = butsAuSol(s, battle.victoryCondition, battle, scene, cat).filter((b) => !b.arrivee || b.arrivee.camp === camp);
  const places = buts.map((b) => b.arrivee?.nombre ?? (b.objet || b.aFouiller ? 1 : b.debout[adverse] + 1));
  const cibles = buts.map((b): ButDeLIA => (b.objet ? { cases: b.cases.flatMap(autourDe), ramasser: b.objet } : { cases: b.cases }));
  const pris = new Set<string>();
  const couples = buts.flatMap((b, i) => battle.combatants.flatMap((m) => (tientSonCamp(s, m, CAMPS[camp].camp, cat) && m.pos && (!b.arrivee?.avecLObjet || objetsDuScenarioPortes(battle, m).length)
    ? [{ i, id: m.id, distance: Math.min(...cibles[i].cases.map((p) => chebyshev(p, m.pos!))) }] : [])));
  for (const { i, id } of couples.sort((a, b) => a.distance - b.distance || a.i - b.i || (a.id < b.id ? -1 : 1))) {
    if (!places[i] || pris.has(id)) continue;
    if (id === c.id) return cibles[i];
    pris.add(id);
    places[i]--;
  }
  return undefined;
}

/** Le nombre de lieux, parmi les buts au sol `buts`, que tient chaque camp : ceux où il a le plus de combattants. PUR. */
export const lieuxTenus = (buts: readonly ButAuSol[]): ButAuSol['debout'] => ({
  groupe: buts.filter(({ debout }) => debout.groupe > debout.ennemis).length,
  ennemis: buts.filter(({ debout }) => debout.ennemis > debout.groupe).length,
});

/** Le but `b` est-il atteint par le camp qu'il attend ? */
const estAtteint = (b: ButAuSol): boolean => !!b.arrivee && b.debout[b.arrivee.camp] >= b.arrivee.nombre;

/** Le camp `camp` a-t-il perdu un duel au premier sang ? NADJ 06 l.175-177 */
const premierSangDe = (battle: BattleState, camp: Camp): boolean =>
  battle.combatants.some((c) => campOf(c) === camp && c.exitReason === 'firstBlood');

/** Ce qui a fini une bataille à but au sol : un camp sorti du combat, l'arrivée atteinte, les mains vides ou porteuse d'un
 *  objet du scénario (`avecLObjet`), ou les lieux que chaque camp tient à la fin du Round `round`. */
export type RaisonDeLIssue =
  | { genre: 'elimination' | 'arrivee' | 'objet' }
  | { genre: 'lieux'; round: number; tenus: ButAuSol['debout'] };

/** La fin qu'un objectif donne au groupe : son issue, et sa raison quand il a un but au sol. */
export interface FinDeLObjectif { issue: IssueDuGroupe; raison?: RaisonDeLIssue }

/** La fin que l'objectif `vc` donne au groupe, `null` tant qu'aucun camp ne l'a rempli. Absent = `allEnemiesDead`.
 *  `auCombat` dit la sortie du groupe (`sortieDuGroupe`) et si l'adversaire a encore quelqu'un au combat (`campAuCombat`) : à
 *  un but au sol, un camp qui n'a plus personne perd, avant tout décompte ; les deux anéantis, l'issue est celle d'`allEnemiesDead`. PUR. #197 */
export function issueDeLObjectif(s: Pick<Jeu, 'battle' | 'objetsAuSol' | 'possessions'>, vc: VictoryCondition | undefined, battle: BattleState, scene: Scene | null, auCombat: { sortieDuGroupe: SortieDuGroupe | null; ennemis: boolean }, cat: Catalogue): FinDeLObjectif | null {
  const victoireSi = (remplie: boolean): FinDeLObjectif | null => (remplie ? { issue: 'victoire' } : null);
  const adversaireAneanti = victoireSi(!auCombat.ennemis);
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
      const atteint = butsAuSol(s, vc, battle, scene, cat).find(estAtteint)?.arrivee;
      return atteint ? { issue: CAMPS[atteint.camp].issue, raison: { genre: atteint.avecLObjet ? 'objet' : 'arrivee' } } : null;
    }
    case 'tenirLesZones': {
      const aneanti = elimination();
      if (aneanti || battle.round <= vc.auRound) return aneanti;
      const tenus = lieuxTenus(butsAuSol(s, vc, battle, scene, cat));
      const { groupe, ennemis } = tenus;
      return { issue: CAMPS[groupe === ennemis ? vc.egalite : groupe > ennemis ? 'groupe' : 'ennemis'].issue, raison: { genre: 'lieux', round: vc.auRound, tenus } };
    }
    case 'woundsThreshold': {
      if (vc.targetId === undefined) return victoireSi(!auCombat.ennemis);
      // MDG 15 l.137
      const target = inBattleId(battle, vc.targetId.id);
      return victoireSi(!auCombat.ennemis || (!!target && auSeuilDeBlessures(target, vc.atOrBelowPercent)));
    }
    case 'firstBlood':
      // Les DEUX fins du RAW restent actives en parallèle (NADJ 06 l.175-177) : premier sang — marqué
      // PAR-COUP par `resolveFirstBlood` (applyAttackResult, au moment où les Blessures d'UN coup sont
      // connues), sweep déclaratif ici, le camp qui saigne perd (`premierSangDe`) — OU incapacité standard à
      // 0 Blessure (`!auCombat.ennemis`, MÊME prédicat que `allEnemiesDead`, déjà porté par `isOutOfAction`).
      if (!auCombat.ennemis || premierSangDe(battle, 'hostile')) return { issue: CAMPS.groupe.issue };
      return premierSangDe(battle, 'groupe') ? { issue: CAMPS.ennemis.issue } : null;
  }
}

/** `c` est-il à `pct` % de ses Blessures de départ OU MOINS ? MDG 15 l.137, l.145 */
export const auSeuilDeBlessures = (c: Combatant, pct: number): boolean => !!c.wounds && c.wounds.max > 0 && c.wounds.current * 100 <= c.wounds.max * pct;
