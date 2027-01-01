/**
 * Une bataille à trois camps : l'alliance d'ouverture, sa rupture et une alliance neuve en cours de combat, et ce que chacune
 * change au ciblage, à l'IA, à l'Avantage et à l'issue (MyEdO/game#5210 ; MyEdO/game#5275). Réserves : AA 84 l.11-13.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { draineCascade, draineEtapes } from '../cascade.testkit';
import { donnerUnTourNeuf, heroDuDuel, ouvrirLeCombat } from '../combatDeTest.testkit';
import { refusDOuvrirLeFlow, runFlow } from '../effets/effets';
import { buildEncounter, type AuthoredEnemy } from '../monde/encounterAuthoring';
import { hoverTargeting } from '../targeting';
import { campDesigne } from '../blocs';
import { validateScene } from '../validateScene';
import type { EncounterDef, Scene } from '../monde/scene';
import { testScene } from '../../scenes/scene.testkit';
import { entreeDeJalon } from '../../engine/journal';
import { mirrorPools, type AdvantagePools } from '../../engine/advantagePool';
import { isEngagedWith } from '../../engine/engagement';
import { campOf, type CampDeLaRencontre } from '../../engine/relations';
import type { Combatant } from '../../engine/types';
import type { FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import { checkBattleOver } from './finDeCombat';
import { jouerLaFinDuRound } from './passageDuTour';
import { buildAiInput } from './vueIA';

let banc: Banc;
const g = () => banc.getState();
const bataille = () => g().battle!;
const qui = (id: string): Combatant => bataille().combatants.find((c) => c.id === id)!;
const bandit = (x: number, y: number, camp?: CampDeLaRencontre): AuthoredEnemy => ({ creature: { id: 'mutant' }, pos: { x, y }, ...(camp ? { camp } : {}) } as AuthoredEnemy);
const ranger = (camp: CampDeLaRencontre, avec?: CampDeLaRencontre): FlowDeScene => ({ kind: 'effet', effet: { type: 'changerDeBloc', camp, ...(avec ? { avec } : {}) } });

/** Deux ennemis (`e0`, `e1`) et deux du troisième camp (`t2`, `t3`), le péage, face à un héros. */
function scene(reste: Partial<EncounterDef> = {}): Scene {
  const base = testScene();
  const { entities, encounter } = buildEncounter({ id: 'trois', enemies: [bandit(9, 4), bandit(9, 6), bandit(4, 4, 'camp-3'), bandit(4, 6, 'camp-3')] });
  return { ...base, triggers: [], entities: [...base.entities, ...entities], encounters: [...base.encounters, { ...encounter, camps: [{ camp: 'camp-3', label: 'le péage', avec: 'groupe' }], ...reste }] };
}
const E0 = 'enemy-trois-0', E1 = 'enemy-trois-1', T2 = 'enemy-trois-2', T3 = 'enemy-trois-3';
let H = '';

function combattre(reste: Partial<EncounterDef> = {}, regles: Record<string, boolean> = {}): void {
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ ...SANS_DEROUTE, ...regles }), desFixes: true });
  const h = heroDuDuel();
  H = h.id;
  ouvrirLeCombat(banc, scene(reste), [h], 'trois');
  donnerUnTourNeuf(banc, h.id, { movedPreAction: false });
}
const jouer = (flow: FlowDeScene): void => { runFlow(g, banc.setState, flow); };
/** Le héros au contact de `id` peut-il l'attaquer ? */
function visee(id: string): boolean {
  const h = qui(H);
  h.pos = { x: qui(id).pos!.x + 1, y: qui(id).pos!.y };
  donnerUnTourNeuf(banc, H, { movedPreAction: false });
  return hoverTargeting(g, qui(H), qui(id)).kind === 'ok';
}
const viseesDeLIA = (id: string): string[] => buildAiInput(qui(id), g).heroes.map((c) => c.id).sort();
const abattre = (...ids: string[]): void => { for (const id of ids) qui(id).dead = true; };
const conclure = (): void => { checkBattleOver(g, banc.setState); draineCascade(g); };

beforeEach(() => combattre());

describe('deux camps alliés', () => {
  it('ne se visent pas, ni par la main du joueur, ni par l’IA, chacun vise le troisième', () => {
    expect([visee(T2), visee(E0)]).toEqual([false, true]);
    expect([viseesDeLIA(T2), viseesDeLIA(E0)]).toEqual([[E0, E1], [T2, T3, H].sort()]);
  });

  it('gagnent ensemble quand le dernier adversaire tombe', () => {
    abattre(E0, E1);
    conclure();
    expect(bataille().over).toEqual({ groupe: 'victoire', ennemis: 'defaite', 'camp-3': 'victoire' });
  });
});

describe('l’alliance rompue en combat', () => {
  it.each([['demandée par l’allié', 'camp-3'], ['demandée par le groupe, qui nomme le bloc', 'groupe']] as const)('%s : chacun vise les deux autres, et le journal la dit', (_nom, camp) => {
    jouer(ranger(camp));
    expect([visee(T2), visee(E0)]).toEqual([true, true]);
    expect([viseesDeLIA(T2), viseesDeLIA(E0)]).toEqual([[E0, E1, H].sort(), [T2, T3, H].sort()]);
    const [de, autre] = camp === 'groupe' ? ['groupe', 'camp-3'] as const : ['camp-3', 'groupe'] as const;
    expect(bataille().log.map((e) => e.entree)).toContainEqual(entreeDeJalon({ flux: 'combat', moment: 'rupture', camp: campDesigne(bataille(), de), avec: [campDesigne(bataille(), autre)] }));
  });

  it('le dernier bloc debout gagne seul', () => {
    jouer(ranger('camp-3'));
    abattre(E0, E1);
    checkBattleOver(g, banc.setState);
    expect(bataille().over).toBeNull();
    abattre(T2, T3);
    conclure();
    expect(bataille().over).toEqual({ groupe: 'victoire', ennemis: 'defaite', 'camp-3': 'defaite' });
  });

  it('un évènement sans Round joue au premier Round qui s’ouvre quand l’allié n’a plus que la moitié des siens, une fois', () => {
    combattre({ auRound: [{ when: { kind: 'forceDuCamp', camp: 'camp-3', atOrBelowPercent: 50 }, flow: ranger('camp-3') }] });
    const ouvrir = (round: number) => { jouerLaFinDuRound(g, banc.setState, { round, lignes: [] }); draineEtapes(g, 60); };
    ouvrir(2);
    expect([campOf(qui(T3)), bataille().auRound!.length]).toEqual(['groupe', 1]);
    abattre(T2);
    ouvrir(3);
    expect([campOf(qui(T3)), bataille().auRound]).toEqual(['camp-3', []]);
  });
});

describe('l’alliance nouée en combat', () => {
  it('le camp quitte son allié pour l’autre : les engagements entre nouveaux alliés tombent, les autres tiennent', () => {
    const lier = (a: string, b: string) => { qui(a).engagedWith = [...qui(a).engagedWith ?? [], b]; qui(b).engagedWith = [...qui(b).engagedWith ?? [], a]; };
    lier(T2, E0);
    lier(H, E0);
    jouer(ranger('camp-3', 'ennemis'));
    expect([isEngagedWith(qui(T2), qui(E0)), isEngagedWith(qui(H), qui(E0))]).toEqual([false, true]);
    expect([campOf(qui(T2)), campOf(qui(H)), viseesDeLIA(T2), viseesDeLIA(E0)]).toEqual(['ennemis', 'groupe', [H], [H]]);
  });

  it('le même rangement ne change rien et ne se dit pas', () => {
    const avant = bataille().log.length;
    jouer(ranger('camp-3', 'groupe'));
    expect([bataille().log.length, campOf(qui(T2))]).toEqual([avant, 'groupe']);
  });
});

describe('les réserves d’Avantage', () => {
  const poser = (advantagePools: AdvantagePools): void => {
    banc.setState({ battle: { ...bataille(), advantagePools } });
    mirrorPools(advantagePools, bataille().combatants);
  };
  beforeEach(() => combattre({}, { 'combat-aa-avantage-groupe': true }));

  it('qui part emporte sa part, au prorata de ses combattants, arrondie en dessous ; qui s’allie la verse', () => {
    poser({ groupe: 4, ennemis: 3 });
    jouer(ranger('camp-3'));
    expect(bataille().advantagePools).toEqual({ groupe: 2, ennemis: 3, 'camp-3': 2 });
    jouer(ranger('camp-3', 'ennemis'));
    expect(bataille().advantagePools).toEqual({ groupe: 2, ennemis: 5 });
  });
});

describe('un but et une fuite à soi', () => {
  it('le camp qui tient la zone deux Rounds de suite gagne, son allié avec lui', () => {
    banc.actions.ensemencerLeTirage(1);
    const effectZones = [{ id: 'pont', label: 'Le pont', area: { kind: 'rect', x: 1, y: 1, w: 1, h: 1 } }] as Scene['effectZones'];
    const sc = { ...scene({ camps: [{ camp: 'camp-3', avec: 'groupe', victoire: { kind: 'lieuTenu', camp: 'camp-3', zone: { id: 'pont' }, rounds: 2 } }] }), effectZones };
    const h = heroDuDuel();
    ouvrirLeCombat(banc, sc, [h], 'trois');
    qui(T2).pos = { x: 1, y: 1 };
    const finir = (round: number) => { jouerLaFinDuRound(g, banc.setState, { round, lignes: [] }); draineCascade(g); };
    finir(2);
    expect([bataille().over, bataille().tenues]).toEqual([null, { pont: { groupe: 1, 'camp-3': 1 } }]);
    finir(3);
    expect(bataille().over).toEqual({ groupe: 'victoire', ennemis: 'defaite', 'camp-3': 'victoire' });
  });

  it('le camp que sa Condition met en fuite quitte le combat, et les autres le finissent', () => {
    combattre({ camps: [{ camp: 'camp-3', fuite: { kind: 'forceDuCamp', camp: 'camp-3', atOrBelowPercent: 50 } }] });
    abattre(T2);
    checkBattleOver(g, banc.setState);
    expect([qui(T3).exitReason, bataille().over]).toEqual(['fuite', null]);
    abattre(E0, E1);
    conclure();
    expect(bataille().over).toEqual({ groupe: 'victoire', ennemis: 'defaite', 'camp-3': 'fuite' });
  });
});

describe('le groupe sorti d’une bataille à trois camps', () => {
  it('sans autre joueur, le combat finit là, et les camps encore debout l’emportent', () => {
    jouer(ranger('camp-3'));
    abattre(H);
    conclure();
    expect(bataille().over).toEqual({ groupe: 'defaite', ennemis: 'victoire', 'camp-3': 'victoire' });
  });
});

describe('hors d’un combat', () => {
  it('l’effet est refusé, et `validateScene` le signale où il ne peut jouer', () => {
    banc.setState({ battle: null });
    expect(refusDOuvrirLeFlow(g(), ranger('camp-3'))).toEqual({ motif: 'horsCombat', effet: 'changerDeBloc' });
    const fautes = (sc: Scene) => validateScene([sc], undefined, undefined, g().catalogue).filter((i) => i.message.includes('ne se joue qu’en combat'));
    expect(fautes(scene({ onVictory: ranger('camp-3') }))).toHaveLength(1);
    expect(fautes({ ...scene(), triggers: [{ id: 'z', rect: { x: 1, y: 1, w: 1, h: 1 }, flow: ranger('camp-3') }, { id: 'c', camp: 'groupe', rect: { x: 1, y: 1, w: 1, h: 1 }, flow: ranger('camp-3') }] })).toHaveLength(1);
  });
});
