/**
 * LES MIRACLES DE RANALD ET DE TAAL ET LES SORTS DE SLAANESH, joués par la porte du jeu : chacun fait ce que son livre annonce.
 * DSLF 018 ; DSLF 019 ; DSLF 022 ; DSLF 024 ; DSLF 079 ; PDTC 27
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { JEU_DE_TEST_5E, SANS_DEROUTE, catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { aiDriven } from './netOwnership';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { runFlow } from './effets/effets';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { castTargetBlock, refusDIncanter } from './combat/incantation';
import { effectiveSpellOf } from './combat/surincantation';
import { etatDeTourNeuf } from './combat/tour';
import { combatConditionCtx } from './combat/flowEval';
import { avecLaPosition } from './compagnies';
import { faitsDuLieu } from './faitsDuLieu';
import { type Scene } from './monde/scene';
import { testFlow } from './monde/flow';
import { discTiles } from './monde/zones';
import { fireTriggers } from './declenchement';
import { carteEcrite } from './worldMap';
import { tableTotale } from '../lib/tableTotale';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { effectiveChar } from '../engine/characteristics';
import { penaliteDeLocalisationVisee } from '../engine/combatFeatures/dispatch';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { conditionGating } from '../engine/porteeDUnTest';
import { hasCondition, removeActiveEffects } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { EMPTY_FLOW } from '../engine/flowCore';
import { evalCondition } from '../engine/conditionsDuFlux';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { testValue } from '../engine/skills';
import { dailyFoodUpkeep, rationCount } from '../engine/provisions';
import { idDeLaStructure, structureCombatant } from '../engine/structures';
import { drFixe } from '../engine/tests.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Combatant, ItemInstance, Weapon } from '../engine/types';
import { applyOps } from '../engine/ops';
import { charDRBonusOf, skillDRBonusLines } from '../engine/ops/passifs';
import { campOf } from '../engine/relations';
import { sonParvient } from '../engine/voix';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { texteAuJournal } from '../hote/journal';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

type Coeur = '4e' | '5e';
const FM = 40;
const jet = (dr: number): CastResult => ({ cast: true, roll: 42, target: 80, sl: drFixe(dr), isCritical: false, isFumble: false, niRequired: 0 });
const pion = (id: string, camp: Combatant['camp'], x: number, plus: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id, label: id, camp, pos: { x, y: 5 }, fate: 0, wounds: blessuresDeBase(60), ...plus, characteristics: { 'force-mentale': FM, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 40, ...plus.characteristics },
} as Partial<Combatant>);
const INVOCATION = [{ talentId: 'invocation', times: 1 }] as never;
/** Un adversaire hors de cause : le combat ne finit pas sans lui. */
const loin = () => pion('loin', 'ennemis', 29);
const mage = (plus: Partial<Combatant> = {}) => pion('mage', 'groupe', 5, { talents: INVOCATION, ...plus });
const objet = (id: string): ItemInstance => ({ ...itemFromTrappingById(id, idsDeTest)!, uid: id });

function ouvrir(coeur: Coeur, tous: Combatant[], scene: Partial<Scene> = {}, enCombat = true): Banc {
  const catalogue = coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc(SANS_DEROUTE);
  const banc = ouvrirLeBanc({ catalogue, ...(coeur === '5e' ? { jeu: JEU_DE_TEST_5E } : {}), desFixes: true });
  for (const c of tous) if (c.items?.length) recomputeLoadout(c, catalogue);
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: enCombat ? 'battle' : 'exploration', scene: { ...emptyScene('scene-test', 30, 11), metresPerTile: 1, ...scene }, gameTime: 720, journal: [], partyPos: { x: 5, y: 5 },
    party: tous.filter((c) => c.camp === 'groupe'),
    battle: enCombat ? { ...etatDeTourNeuf(), combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null } : null,
  });
  return banc;
}
const lu = (b: Banc, id: string): Combatant => (b.getState().battle?.combatants ?? b.getState().party).find((c) => c.id === id)!;
const cat = (b: Banc) => b.getState().catalogue;
interface Lancer { sur?: string[]; choix?: string; centre?: { x: number; y: number }; rayon?: number; dr?: number; objet?: string; de?: number; test?: number }
/** `mage` lance `id`, réussi à `dr` DR, et joue ses étapes, les dés de Test à `test`, les autres à `de`. */
function lancer(b: Banc, id: string, { sur = ['mage'], choix, centre, rayon = 2, dr = 0, objet: uid, de, test }: Lancer = {}): void {
  const auteur = lu(b, 'mage');
  const spell = effectiveSpellOf({ spellId: id, effetAuChoix: choix } as Parameters<typeof effectiveSpellOf>[0], auteur, cat(b))!;
  const cibles = sur.map((x) => lu(b, x));
  const jouer = () => applyCast(b.getState, b.setState, PASSE, auteur, cibles, spell, jet(dr), false, undefined, {
    ...(uid ? { objetsVises: { [cibles[0].id]: uid } } : {}),
    ...(centre ? { pose: { centre, cases: discTiles(centre, rayon), forme: { kind: 'disque', rayon } } } : {}),
  });
  lesDesA(de ?? 5, test ?? 50, jouer);
  draineCascade(b.getState, 200, (e) => (e.target != null ? test : de), (e) => (e.options?.some((o) => o.key === choix) ? choix : undefined));
}
const dites = (b: Banc): string => {
  const s = b.getState();
  return [...s.journal, ...(s.battle?.log ?? []).map((e) => e.entree)].flatMap((e) => texteAuJournal(e, s) ?? []).join('\n');
};
/** Le Round finit et le suivant s'ouvre, les dés de Test posés à `de`. */
const finDuRound = (b: Banc, de?: number): void => {
  b.setState((s) => ({ battle: { ...s.battle!, turn: s.battle!.order.length - 1 } }));
  advanceTurn(b.getState, b.setState);
  draineCascade(b.getState, 40, (e) => (e.target != null ? de : undefined));
  if (b.getState().pendingRoundStart) b.getState().fenetreValider('debutDuRound');
};
/** Le geste que `id` offre au mage. */
function jouerLeGeste(b: Banc, id: string): void {
  if (b.getState().battle) donnerUnTourNeuf(b, 'mage');
  b.getState().jouerLeGesteOffert('mage', `spells/${id}`);
  draineCascade(b.getState, 20);
}
const sort = (b: Banc, id: string) => effectiveSpellOf({ spellId: id } as never, lu(b, 'mage'), cat(b))!;
const refus = (b: Banc, id: string, sur = 'mage') => (refusDIncanter(b.getState(), lu(b, 'mage'), sort(b, id) as never) ?? castTargetBlock(b.getState, lu(b, 'mage'), sort(b, id) as never, lu(b, sur))?.refus)?.motif;
/** Le groupe se tient en un lieu dont la région est de `milieu`. */
const auSite = (b: Banc, milieu: string): void => {
  const id = 'site', provenanceDesMilieux = { maison: 'fixture' };
  const worldMap = carteEcrite({ id: 'carte', label: 'Carte', regions: [{ id, label: id, milieux: [milieu], provenanceDesMilieux }], places: [{ id, label: id, pos: { x: 0, y: 0 }, scene: { id }, region: { id } }], routes: [] } as never);
  b.setState({ worldMap, ...avecLaPosition(b.getState(), { lieu: lieuDeTest(id) }) });
};
const effetsDe = (c: Combatant, id: string) => (c.activeEffects ?? []).filter((e) => e.sourceSpellId === id);
const echoir = (b: Banc, id: string, sortId: string): void => {
  const c = lu(b, id);
  jouerLesFinsDEffet(b.getState, b.setState, c, removeActiveEffects(c, (e) => e.sourceSpellId === sortId, [], cat(b)));
  draineCascade(b.getState, 40);
};

/** Ceux de `ids` que vise la zone du Sort `id`. */
const affectes = (b: Banc, id: string, ids: string[]): string[] => {
  const cible = sort(b, id).target as unknown as { affects: never }, lieu = faitsDuLieu(b.getState);
  return ids.filter((x) => evalCondition(cible.affects, combatConditionCtx(lu(b, x), { label: '', caster: lu(b, 'mage'), now: 0, catalogue: cat(b) }, lieu), cat(b)));
};
/** Le Test de `skill` que le mage passe hors combat, dé à `de` ; `auChoix` : il y joue son modificateur. */
function tester(b: Banc, skill: string, de: number, auChoix = false): number {
  runFlow(b.getState, b.setState, testFlow({ skill: { id: skill as never }, difficulty: 'intermediaire', drRequis: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
  if (auChoix) b.getState().jetJouerLeModificateur('cascade', idDuTest(b.getState()));
  imposerLesD100(de);
  b.getState().jetLancer('cascade', idDuTest(b.getState()));
  const sl = testOuvert(b.getState())!.sl!;
  b.getState().jetValider('cascade');
  return sl;
}
const scene = () => { const b = ouvrir('4e', [mage({ fortune: 0 })], {}, false); b.setState({ cadence: 'manuel' } as never); return b; };
afterEach(() => { vi.restoreAllMocks(); });

describe('Ranald, les rôdeurs et les joueurs (DSLF 018, DSLF 019)', () => {
  it.each([['sons-lointains', false], ['empathie-parfaite', true], ['detection-du-vice', true]] as const)('%s : l’intention ou la Motivation de la cible se dit au lanceur (Motivation : %s)', (id, motive) => {
    const b = ouvrir('4e', [mage({ characteristics: { initiative: 90 } as never }), pion('e', 'ennemis', 7, { characteristics: { 'force-mentale': 5 } as never })]);
    lancer(b, id, { sur: ['e'], test: 60 });
    expect([/veut votre perte/.test(dites(b)), /pousse e /.test(dites(b)), /e n’a rien à vous apprendre/.test(dites(b))]).toEqual([id !== 'detection-du-vice', motive, id === 'sons-lointains']);
  });
  it('Règne du silence rend sourd qui est dedans, et ce qu’ils disent s’entend dehors', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 15), pion('hors', 'groupe', 22)]);
    lancer(b, 'regne-du-silence', { sur: [], centre: { x: 15, y: 5 } });
    const entend = (de: string, a: string) => sonParvient(lu(b, de), lu(b, a));
    expect([entend('hors', 'e'), entend('e', 'hors'), entend('mage', 'hors')]).toEqual([false, true, true]);
  });
  it('Visage du pauvre met hors du monde tout ce qui a de la valeur, une heure par DR, une au moins', () => {
    for (const [dr, heures] of [[0, 1], [3, 3]]) {
      const b = ouvrir('4e', [mage({ items: [objet('dague'), objet('sac-a-dos')] })], {}, false);
      lancer(b, 'visage-du-pauvre', { dr });
      const cache = () => lu(b, 'mage').items!.filter((i) => i.horsDuMonde).map((i) => i.uid);
      b.getState().avancerLHorloge(heures * 60 - 1);
      expect(cache()).toEqual(['dague', 'sac-a-dos']);
      b.getState().avancerLHorloge(2);
      draineCascade(b.getState, 40, () => 50);
      expect(cache()).toEqual([]);
    }
  });
  it('Visage du pauvre cache aussi l’argent : la bourse semble vide, et rend son compte, avec ce qu’il a reçu depuis', () => {
    const b = ouvrir('4e', [withBourseMoney(mage({ items: [objet('dague')] }), { gold: 3, silver: 0, brass: 0 }, idsDeTest)], {}, false);
    const pleine = bourseBrass(lu(b, 'mage'));
    lancer(b, 'visage-du-pauvre', { dr: 0 });
    expect([pleine > 0, bourseBrass(lu(b, 'mage'))]).toEqual([true, 0]);
    applyOps(lu(b, 'mage'), [{ op: 'money', montant: { brass: 5 } }], { catalogue: b.getState().catalogue, idNeuf: idsDeTest, auteurId: null });
    expect(bourseBrass(lu(b, 'mage'))).toBe(5);
    b.getState().avancerLHorloge(61);
    draineCascade(b.getState, 40, () => 50);
    expect([bourseBrass(lu(b, 'mage')), lu(b, 'mage').items!.filter((i) => i.money).length]).toEqual([pleine + 5, 1]);
  });
  it('S’en sortir à la parole : +8 DR à un seul Test de Charme, au choix', () => {
    const nu = tester(scene(), 'charme', 60), b = scene();
    lancer(b, 's-en-sortir-a-la-parole');
    expect([tester(b, 'charme', 60), tester(b, 'charme', 60, true), tester(b, 'charme', 60)]).toEqual([nu, nu + 8, nu]);
  });
  it('Un mensonge colossal : un d10 et le DR de la Prière au prochain Test de Charme, à lui seul', () => {
    const nu = tester(scene(), 'charme', 60), b = scene();
    lancer(b, 'un-mensonge-colossal', { de: 7, dr: 2 });
    expect([tester(b, 'charme', 60), tester(b, 'charme', 60)]).toEqual([nu + 9, nu]);
  });
  it('Fortune généreuse : une inversion par allié, perdue passé Bonus de Sociabilité Rounds', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7), loin()]);
    expect([refus(b, 'fortune-genereuse', 'loin') !== undefined, refus(b, 'fortune-genereuse', 'h')]).toEqual([true, undefined]);
    lancer(b, 'fortune-genereuse', { sur: ['h'] });
    const jetons = () => lu(b, 'h').activeEffects!.filter((e) => e.reverseToken).length;
    expect(jetons()).toBe(1);
    for (let i = 0; i < 4; i++) finDuRound(b);
    expect(jetons()).toBe(0);
  });
  it('Crise de confiance : −20 au Test de Sociabilité, pas aux autres', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7)]);
    const vals = () => (['sociabilite', 'intelligence'] as const).map((characteristic) => testValue(lu(b, 'e'), { characteristic }, undefined, cat(b)));
    const [soc, int] = vals();
    lancer(b, 'crise-de-confiance', { sur: ['e'] });
    expect(vals()).toEqual([soc - 20, int]);
  });
  it.each([['tirages-0', 1, 1], ['tirages-1', 6, 2], ['tirages-3', 6, 4], ['tirages-1', 7, -1], ['tirages-5', 10, -1]] as const)('Forcer la main du hasard, %s au dé %i : %i DR', (choix, de, dr) => {
    const nu = tester(scene(), 'charme', 60), b = scene();
    lancer(b, 'forcer-la-main-du-hasard', { choix, de });
    expect(tester(b, 'charme', 60, dr > 0)).toBe(nu + dr);
    expect(tester(b, 'charme', 60)).toBe(nu);
  });
  it('Faire monter les enjeux : la réussite est stupéfiante, l’échec impressionnant, une fois', () => {
    const b = scene();
    lancer(b, 'faire-monter-les-enjeux');
    const reussi = tester(b, 'charme', 38, true);
    lancer(b, 'faire-monter-les-enjeux');
    const rate = tester(b, 'charme', 45, true);
    expect([reussi, rate, tester(b, 'charme', 45)]).toEqual([6, -4, 0]);
  });
});

describe('Ranald, le Trompeur et le Protecteur (DSLF 022, DSLF 024)', () => {
  it.each([[99, true], [1, false]] as const)('Embobiner, le Calme au dé %i : la cible obéit %s, un Round', (test, obeit) => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), loin()]);
    const seul = () => aiDriven(b.getState(), lu(b, 'e'));
    lancer(b, 'embobiner', { sur: ['e'], test });
    expect(seul()).toBe(!obeit);
    finDuRound(b); finDuRound(b);
    expect(seul()).toBe(true);
  });
  it.each([[1, ['capacite-de-combat', 'intelligence']], [6, ['sociabilite', 'initiative']], [8, ['intelligence', 'force']]] as const)('Malice de Ranald au dé %i : %j prises à la cible, contre elle seule', (de, prises) => {
    const forte = tableTotale(['capacite-de-combat', 'intelligence', 'sociabilite', 'initiative', 'force'], () => 70);
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7, { characteristics: forte as never }), loin()]);
    const face = (qui: string) => Object.keys(forte).filter((characteristic) => testValue(lu(b, 'mage'), { characteristic, adversaire: lu(b, qui) } as never, undefined, cat(b)) === 70).sort();
    lancer(b, 'malice-de-ranald', { sur: ['e'], de });
    if (de > 6) {
      donnerUnTourNeuf(b, 'mage');
      b.getState().jouerLeGesteOffert('mage', 'spells/malice-de-ranald', 'e');
      draineCascade(b.getState, 20, undefined, (e) => (e.options?.some((o) => o.key === 'force') ? 'force' : undefined));
      expect(b.getState().battle!.acted).toBe(false);
    }
    expect([face('e'), face('loin')]).toEqual([[...prises].sort(), []]);
  });
  it('Retour à l’envoyeur : la pire attaque du plus fort s’ajoute au coup du plus faible, une fois', () => {
    const fort = { force: 60, endurance: 60, 'capacite-de-combat': 60 } as never, faible = { force: 30, endurance: 30, 'capacite-de-combat': 30 } as never;
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 10, { characteristics: faible }), pion('e', 'ennemis', 11, { characteristics: fort })]);
    lancer(b, 'retour-a-l-envoyeur', { sur: ['h'] });
    const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] } as unknown as Weapon;
    const frapper = (de: string, sur: string, woundsLost: number) => {
      const avant = lu(b, sur).wounds.current;
      applyAttackResult(b.getState, b.setState, lu(b, de), lu(b, sur), epee, { hit: true, attackerRoll: 30, netSL: 3, location: 'corps', damage: 12, woundsLost, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST } as AttackResult, { suite: { passe: PASSE } });
      return avant - lu(b, sur).wounds.current;
    };
    expect([frapper('e', 'h', 7), frapper('h', 'e', 3), frapper('h', 'e', 3)]).toEqual([7, 10, 3]);
  });
  const or = (plus: Partial<Combatant> = {}) => pion('h', 'groupe', 7, { career: 'artiste', careerLevel: 4, fortune: 1, ...plus });
  it('Lutte des classes : l’Or seul, un jour par niveau et un par DR ; le fidèle de Ranald n’en souffre pas', () => {
    const b = ouvrir('4e', [mage(), or(), pion('p', 'groupe', 8, { career: 'artisan', careerLevel: 3 })], {}, false);
    expect([refus(b, 'lutte-des-classes', 'p'), refus(b, 'lutte-des-classes', 'h')]).toEqual(['conditionDeLancement', undefined]);
    const val = () => testValue(lu(b, 'h'), { characteristic: 'agilite' }, undefined, cat(b)), nu = val();
    lancer(b, 'lutte-des-classes', { sur: ['h'], dr: 1 });
    const maudit = () => [val() - nu, effetsDe(lu(b, 'h'), 'lutte-des-classes').length > 0];
    b.getState().avancerLHorloge(3 * 1440 - 1);
    expect(maudit()).toEqual([-10, true]);
    b.getState().avancerLHorloge(2);
    expect(maudit()).toEqual([0, false]);
    const f = ouvrir('4e', [mage(), or({ talents: [{ talentId: 'beni', spec: 'ranald', times: 1 }] as never })], {}, false);
    lancer(f, 'lutte-des-classes', { sur: ['h'] });
    expect(effetsDe(lu(f, 'h'), 'lutte-des-classes')).toEqual([]);
  });
  it('Serrez les rangs ne touche que les alliés de Bronze', () => {
    const rang = (careerLevel: number) => ({ career: 'artisan', careerLevel });
    const b = ouvrir('4e', [mage(), pion('bronze', 'groupe', 7, rang(1)), pion('argent', 'groupe', 8, rang(3)), pion('e', 'ennemis', 9, rang(1))]);
    expect(affectes(b, 'serrez-les-rangs', ['bronze', 'argent', 'e'])).toEqual(['bronze']);
  });
  it('Sous ma protection : le Calme chaque matin, Exténué s’il rate, jusqu’à l’amende honorable', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7)], {}, false);
    lancer(b, 'sous-ma-protection', { sur: ['h'] });
    const passer = (heures: number) => { b.getState().avancerLHorloge(heures * 60); draineCascade(b.getState, 40, () => 100); return stacks(lu(b, 'h'), 'extenue'); };
    // Midi, minuit, 5 h, 7 h, midi, 7 h le surlendemain.
    expect([0, 12, 5, 2, 5, 19].map(passer)).toEqual([0, 0, 0, 1, 1, 2]);
    b.getState().jouerLeGesteOffert('h', 'spells/sous-ma-protection');
    draineCascade(b.getState, 20);
    expect(effetsDe(lu(b, 'h'), 'sous-ma-protection')).toEqual([]);
  });
});

describe('Taal (DSLF 079)', () => {
  it('Secousse de Taal : 1d10 + DR Dégâts aux constructions de la zone, leur Bonus d’Endurance déduit', () => {
    const mur = { x: 9, y: 5, side: 'E', door: true, structure: 'porte' } as never as NonNullable<Scene['walls']>[number];
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 10)], { walls: [mur] } as never);
    const id = idDeLaStructure(mur);
    b.setState((s) => ({ battle: { ...s.battle!, combatants: [...s.battle!.combatants, { ...structureCombatant(entreeDe('structures', 'porte', cat(b))!, id, cat(b)), pos: { x: 9, y: 5 }, structureEdge: { x: 9, y: 5, side: 'E', z: 0 } } as Combatant] } }));
    const avant = lu(b, id).wounds.current;
    lancer(b, 'secousse-de-taal', { sur: ['e'], centre: { x: 9, y: 5 }, de: 4, dr: 2, test: 100 });
    expect([avant - lu(b, id).wounds.current, hasCondition(lu(b, 'e'), 'a-terre')]).toEqual([6 - 2, true]);
  });
  it('Festin de la nature enrichit six aliments glanés, jamais une ration achetée ; un seul nourrit quatre jours', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 6)], {}, false);
    const h = () => lu(b, 'h');
    applyOps(h(), [{ op: 'giveTrapping', objet: { id: 'ration' } }, { op: 'giveTrapping', objet: { id: 'ration' }, provenance: 'nature', count: 7 }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat(b) });
    lancer(b, 'festin-de-la-nature', { sur: ['h'] });
    const riches = () => h().items!.filter((i) => i.etat?.id === 'nourrissant');
    expect([riches().length, riches().every((i) => i.sauvage), rationCount(h(), cat(b))]).toEqual([6, true, 2]);
    b.getState().utiliserLObjet(riches()[0].uid);
    draineCascade(b.getState, 20);
    expect(riches()).toHaveLength(5);
    poserLInventaire(lu(b, 'h'), []);
    const jours = Array.from({ length: 5 }, () => { const repu = dailyFoodUpkeep(h(), () => null, 30, () => {}, cat(b)).ate; b.getState().avancerLHorloge(1440); return repu; });
    expect(jours).toEqual([true, true, true, true, false]);
  });
  it('Paix de Taal calme les bêtes, qui n’attaquent plus, jusqu’à ce qu’on les attaque', () => {
    const bete = (id: string, x: number, plus: object = {}) => pion(id, 'ennemis', x, { groups: ['bete'], characteristics: { intelligence: 15 }, ...plus } as never);
    const b = ouvrir('4e', [mage(), bete('loup', 9), bete('rusee', 10, { characteristics: { intelligence: 40 } }), bete('mutante', 11, { traits: [{ id: 'mutation' }] }), pion('homme', 'ennemis', 12, { characteristics: { intelligence: 20 } as never })]);
    expect(affectes(b, 'paix-de-taal', ['loup', 'rusee', 'mutante', 'homme'])).toEqual(['loup']);
    lancer(b, 'paix-de-taal', { sur: ['loup'], centre: { x: 9, y: 5 } });
    const interdit = () => [...conditionGating(lu(b, 'loup'), cat(b)).interdit.keys()].sort();
    expect(interdit()).toEqual(['distance', 'melee']);
    fireTriggers(b.getState, lu(b, 'loup'), 'onAttacked', { set: b.setState });
    expect(interdit()).toEqual([]);
  });
  it('Bénédiction de la rivière : +4 DR de Natation, sauf en mer', () => {
    const nage = (milieu: string) => { const b = scene(); auSite(b, milieu); lancer(b, 'benediction-de-la-riviere'); return skillDRBonusLines(lu(b, 'mage'), { id: 'natation' }, {}, cat(b)).map((l) => l.dr); };
    expect([nage('riviere'), nage('mer')]).toEqual([[4], []]);
  });
  it('Vent sauvage : dans la zone ni tir ni pied ferme, le lanceur excepté', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7), loin()]);
    lancer(b, 'vent-sauvage', { sur: [], centre: { x: 5, y: 5 }, rayon: 4 });
    const tir = (id: string) => conditionGating(lu(b, id), cat(b)).interdit.has('distance');
    expect(['mage', 'e', 'loin'].map(tir)).toEqual([false, true, false]);
    const dr = (id: string) => (['capacite-de-combat', 'agilite', 'force'] as const).map((c) => charDRBonusOf(lu(b, id), c, cat(b)).reduce((n, l) => n + l.dr, 0));
    expect([dr('e'), dr('mage')]).toEqual([[-2, -2, 0], [0, 0, 0]]);
    finDuRound(b, 100);
    expect(['mage', 'e', 'loin'].map((id) => hasCondition(lu(b, id), 'a-terre'))).toEqual([false, true, false]);
  });
});

describe('Slaanesh (PDTC 27)', () => {
  it.each(['geste', 'combat'] as const)('Endurer l’excès : les Exténué ne pèsent plus, puis reviennent avec 1 Blessure (%s)', (fin) => {
    const b = ouvrir('4e', [mage({ conditions: [{ id: 'extenue', value: 2 }] as never }), loin()]);
    const val = () => testValue(lu(b, 'mage'), { characteristic: 'agilite' }, undefined, cat(b)), las = val();
    lancer(b, 'endurer-l-exces');
    expect(val()).toBeGreaterThan(las);
    if (fin === 'geste') jouerLeGeste(b, 'endurer-l-exces'); else fireTriggers(b.getState, lu(b, 'mage'), 'onCombatStart', { set: b.setState });
    expect([val(), lu(b, 'mage').wounds.current, effetsDe(lu(b, 'mage'), 'endurer-l-exces')]).toEqual([las, 59, []]);
  });
  it('Regard lubrique : un tir visé sans malus, jusqu’à l’attaque', () => {
    const b = ouvrir('4e', [mage(), pion('e', 'ennemis', 7)]);
    const malus = () => penaliteDeLocalisationVisee(lu(b, 'mage'), -20, 'distance', 'corps', { label: 'Arc', type: 'distance', damage: { flat: 0 }, qualities: [] } as unknown as Weapon, {} as never, cat(b), lu(b, 'e'));
    const avant = malus();
    lancer(b, 'regard-lubrique', { sur: ['e'] });
    expect([avant, malus()]).toEqual([-20, 0]);
    fireTriggers(b.getState, lu(b, 'mage'), 'onAttackResolved', { set: b.setState });
    expect(malus()).toBe(-20);
  });
  it('Aura de consentement : l’Initiative de chacun tombe à 10 (4e) ; au cœur 5, le Tour se perd sur une Résistance ratée', () => {
    const b = ouvrir('4e', [mage(), pion('a', 'ennemis', 7), pion('b', 'ennemis', 8)]);
    lancer(b, 'aura-de-consentement', { sur: ['a', 'b'] });
    expect(['mage', 'a', 'b'].map((x) => effectiveChar(lu(b, x), 'initiative', cat(b)))).toEqual([40, 10, 10]);
    const c = ouvrir('5e', [mage(), pion('h', 'groupe', 7), loin()]);
    lancer(c, 'aura-de-consentement', { sur: ['h'] });
    finDuRound(c, 99);
    expect([!!lu(c, 'h').loseNextAction, effectiveChar(lu(c, 'h'), 'initiative', cat(c))]).toEqual([true, 40]);
  });
  it('Caresse de succube : Exténué, puis Aveuglé et Assourdi à chaque heure ratée, puis Inconscient ; il reste Exténué', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7, { characteristics: { initiative: 40 } as never })], {}, false);
    const etats = () => ['extenue', 'aveugle', 'assourdi', 'inconscient'].map((x) => stacks(lu(b, 'h'), x));
    lancer(b, 'caresse-de-succube', { sur: ['h'], test: 100 });
    const suite = [etats()];
    for (let i = 0; i < 4; i++) { b.getState().avancerLHorloge(60); draineCascade(b.getState, 40, () => 100); suite.push(etats()); }
    expect(suite).toEqual([[1, 0, 0, 0], [1, 1, 1, 0], [1, 2, 2, 1], [1, 3, 3, 1], [1, 0, 0, 0]]);
  });
  it.each([['convocation-de-demonette', 1], ['convocation-de-meute-de-demonettes', 4]] as const)('%s : %i démonettes du camp du lanceur, qui n’obéissent qu’à elles', (id, n) => {
    const b = ouvrir('4e', [mage(), loin()]);
    lancer(b, id);
    const nees = b.getState().battle!.combatants.filter((c) => c.summon);
    expect(nees.map((c) => [campOf(c), aiDriven(b.getState(), c)])).toEqual(Array.from({ length: n }, () => ['groupe', true]));
  });
  it('Délicieuse torture ôte Brisé et le refuse tant qu’elle dure', () => {
    const b = ouvrir('4e', [mage(), pion('h', 'groupe', 7, { conditions: [{ id: 'brise', value: 2 }] as never }), loin()]);
    lancer(b, 'delicieuse-torture', { sur: ['h'] });
    const briser = () => { applyOps(lu(b, 'h'), [{ op: 'condition', id: { id: 'brise' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat(b), label: 'peur' } as never); return stacks(lu(b, 'h'), 'brise'); };
    expect(briser()).toBe(0);
    echoir(b, 'h', 'delicieuse-torture');
    expect(briser()).toBe(1);
  });
  it('Toilette lève la souillure', () => {
    const b = ouvrir('4e', [mage()], {}, false);
    applyOps(lu(b, 'mage'), [{ op: 'effetDurable', effet: 'souille' } as never], { auteurId: null, idNeuf: idsDeTest, catalogue: cat(b), label: 'boue' } as never);
    const avant = lu(b, 'mage').activeEffects!.length;
    lancer(b, 'toilette');
    expect([avant, lu(b, 'mage').activeEffects!.length]).toEqual([1, 0]);
  });
});
