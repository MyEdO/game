/**
 * Un modificateur de Test posé par un Sort, à chaque site du noyau : le contexte que le site pose, la partie adverse, la
 * cible du Sort, et le modificateur que le premier jet de sa portée éteint. LDB 46 l.182-192 ; LDB 21 l.31 ; VDM 27 l.177 ;
 * VDM 45 l.208 ; VDM 51 l.310 ; VDM 69 l.237, l.251
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { deFixe } from '../engine/dice.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { cibleDuTest, estJete, jeterLeDe } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ditParLeGeste, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { tirerLesVents } from './combat/roundHooks';
import { ouvrirLesReperages } from './combat/turnHooks';
import { runFlow } from './effets/effets';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { etapeDeFrenesie } from './combat/etapes';
import { doAttack } from './combat/porterLeCoup';
import { initialNet, type Jeu } from './etat';
import { jetsEnVue } from './jetsEnVue';
import { testFlow } from './monde/flow';
import { intentAllowedFor } from './netOwnership';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { fermeturesDuFlux } from './verbesOuverts';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { jetSeul, jeterAuRound, testEtendu } from './testEtendu.testkit';
import { jeterLeRole } from './equipageEnCombat.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
let e1: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => (s().battle?.combatants ?? s().party).find((c) => c.id === id)!;
/** Pose `op` sur `id` comme un Sort de cinq Rounds. */
const poser = (id: string, op: object, ctx: Partial<OpsCtx> = {}): void => {
  applyOps(lu(id), [op as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'sort de fixture', source: { kind: 'sort', id: 'alerte' }, defaultDurationRounds: 5, ...ctx });
  if (s().battle) banc.setState({ battle: { ...s().battle! } });
};
const effets = (id: string): number => (lu(id).activeEffects ?? []).filter((e) => e.source?.id === 'alerte').length;
const enCombat = (): void => {
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  [e1] = combatReduit(banc, testScene(), party, 2).E.map((c) => c.id);
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
  banc.setState({ lightLevel: 1 });
};
beforeEach(() => { banc = ouvrirLeBanc({ cadence: 'manuel' }); enCombat(); });
afterEach(() => { vi.restoreAllMocks(); });

/** L'écart que pose `poseur` sur ce que `lire` rend, chaque lecture sur un combat neuf. */
const ecart = (lire: () => number, poseur: () => void): number => { const nu = lire(); banc = ouvrirLeBanc({ cadence: 'manuel' }); enCombat(); poseur(); return lire() - nu; };

describe('le contexte que pose chaque site', () => {
  const contre = (contexte: string, amount = 10) => ({ op: 'testMod', amount, contexte });

  it('Intimider : le Test de l’adversaire résiste à une influence (VDM 27 l.177)', () => {
    const calme = () => {
      s().tenterDIntimider('intimider', e1);
      return s().pendingCascade!.participants.find((p) => p.kind === 'intimider')!.meta!.opposed!.aT.target;
    };
    expect(ecart(calme, () => poser(e1, contre('influence')))).toBe(10);
    banc = ouvrirLeBanc({ cadence: 'manuel' }); enCombat();
    expect(ecart(calme, () => poser(e1, contre('localiser')))).toBe(0);
  });

  it('repérer un inaperçu localise quelqu’un, sous le malus que porte l’inaperçu (VDM 69 l.251)', () => {
    const INAPERCU = { op: 'inapercu', forme: 'invisible', reperage: { characteristic: 'initiative', difficulty: 'intermediaire' } };
    const cible = () => {
      poser(e1, INAPERCU);
      ouvrirLesReperages(banc.getState, banc.setState, lu('h1'));
      return s().pendingCascade!.participants.find((p) => p.kind === 'reperage')!.target!;
    };
    expect(ecart(cible, () => poser('h1', contre('localiser')))).toBe(10);
    banc = ouvrirLeBanc({ cadence: 'manuel' }); enCombat();
    expect(ecart(cible, () => poser(e1, { op: 'incomingTestMod', amount: -20, contexte: 'localiser' }))).toBe(-20);
  });

  it('entrer en Frénésie (LDB 21 l.31)', () => {
    const cible = () => etapeDeFrenesie(banc.getState, lu('h1'))!.target!;
    expect(ecart(cible, () => poser('h1', contre('frenesie')))).toBe(10);
  });

  it('percevoir les Vents par la Seconde vue (LDB 46 l.182-192)', () => {
    const cible = () => {
      lu('h1').talents = [{ talentId: 'seconde-vue', times: 1 }];
      tirerLesVents(banc.getState, banc.setState);
      return s().pendingCascade!.participants.find((p) => p.kind === 'ventsReperes')!.target!;
    };
    expect(ecart(cible, () => poser('h1', contre('secondeVue')))).toBe(10);
  });
});

describe('le bonus contre la cible du Sort (VDM 51 l.310)', () => {
  const OP = { op: 'testMod', amount: 20, characteristic: 'capacite-de-combat', when: { kind: 'interlocuteur', cibleDuSort: true } };
  const e2 = () => s().battle!.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id)[1];
  const contre = (id: string) => attackModifiers(lu('h1'), lu(id), MELEE, { kind: 'melee' }, s().catalogue).mods.reduce((n, l) => n + l.value, 0);

  it('l’attaque de la cible le reçoit, celle d’un tiers non, sauvegarde relue comprise', () => {
    const [nu, nuDuTiers] = [contre(e1), contre(e2())];
    poser('h1', OP, { victime: lu(e1) });
    expect([contre(e1) - nu, contre(e2()) - nuDuTiers]).toEqual([20, 0]);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(s(), '2026-12-24T00:00:00Z')), null, s().catalogue);
    if (typeof lue === 'string') throw new Error(lue);
    const relus = chargerLaSave(lue, s().catalogue).etat.battle!.combatants;
    expect(relus.find((c) => c.id === 'h1')!.activeEffects!.find((e) => e.source?.id === 'alerte')!.passive).toEqual([{ ...OP, when: { kind: 'interlocuteur', cibleDuSort: e1 } }]);
  });
});

describe('le modificateur du seul prochain jet (VDM 45 l.208)', () => {
  const PROCHAIN = { op: 'testMod', amount: 20, skills: [{ id: 'escalade' }], usage: 'prochain' };
  /** Le Test de scène de `skill` que jette `h1`, au d100 `de`, resté ouvert. */
  const tester = (skill: string, ...des: number[]) => {
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: skill as never }, difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    imposerLesD100(...des);
    s().jetLancer('cascade', idDuTest(s()));
    return testOuvert(s())!;
  };
  const enScene = (op?: object) => {
    const h = { ...heroDuDuel(), id: 'h1', label: 'h1', fortune: 3 } as Combatant;
    banc = ouvrirLeBanc({ cadence: 'manuel' });
    banc.setState({ battle: null, mode: 'exploration', party: [h] });
    if (op) poser('h1', op);
  };

  it('le Test de sa portée le reçoit et l’éteint ; un autre ne le touche pas', () => {
    enScene();
    const nu = tester('escalade', 50).target;
    enScene(PROCHAIN);
    tester('ragot', 50);
    expect(effets('h1')).toBe(1);
    enScene(PROCHAIN);
    expect(tester('escalade', 50).target - nu).toBe(20);
    expect(effets('h1')).toBe(0);
  });

  it.each([['en pourcentage', PROCHAIN], ['en DR', { ...PROCHAIN, amount: 2, unite: 'dr' }]])('la relance du même Test garde le bonus %s', (_, op) => {
    enScene(op);
    const { target, sl } = tester('escalade', 95, 95);
    s().jetRelancer('cascade', idDuTest(s()));
    expect(testOuvert(s())).toMatchObject({ target, sl, roll: 95 });
    expect(effets('h1')).toBe(0);
  });

  it('le jet de l’IA l’éteint aussi, l’attaque qu’elle porte et le Test de sa cible', () => {
    poser(e1, { op: 'testMod', amount: 20, characteristic: 'capacite-de-combat', usage: 'prochain' });
    poser('h1', { op: 'incomingAttackMod', mode: 'melee', amount: 20, usage: 'prochain' });
    poser('h2', { op: 'incomingAttackMod', mode: 'melee', amount: 20, usage: 'prochain' });
    imposerLesD100(40);
    doAttack(banc.getState, banc.setState, PASSE, lu(e1), lu('h1'));
    expect([effets(e1), effets('h1'), effets('h2')]).toEqual([0, 0, 1]);
  });

  it('le Test opposé d’une étape l’éteint chez l’opposant', () => {
    poser(e1, { op: 'testMod', amount: 20, characteristic: 'force-mentale', usage: 'prochain' });
    s().tenterDIntimider('intimider', e1);
    expect(effets(e1)).toBe(0);
  });

  it('un Round d’un Test étendu l’éteint', () => {
    enScene({ ...PROCHAIN, skills: [{ id: 'crochetage' }] });
    lu('h1').skills = [{ id: 'crochetage', characteristic: 'dexterite', advances: 10 }] as never;
    s().ouvrirLeTestEtendu({ jet: jetSeul('h1', 55, { skill: { id: 'crochetage' } }), label: 'Serrure', drCible: 5 });
    imposerLesD100(50);
    jeterAuRound(banc);
    expect(estJete(testEtendu(s())!.rangees[0].result)).toBe(true);
    expect(effets('h1')).toBe(0);
  });

  it('un rôle d’équipage l’éteint', () => {
    poser('h1', { op: 'testMod', amount: 20, usage: 'prochain' });
    expect(jeterLeRole(s, lu('h1'), 'capitaine', deFixe(40)).roll).toBe(40);
    expect(effets('h1')).toBe(0);
  });
});

describe('le bonus au choix de son porteur (PDTC 27 l.363 ; DSLF 018 l.51 ; DSLF 019 l.21)', () => {
  const AU_CHOIX = { op: 'testMod', amount: 20, skills: [{ id: 'escalade' }], usage: 'auChoix' };
  const ouvrir = (skill = 'escalade') => runFlow(banc.getState, banc.setState, testFlow({ skill: { id: skill as never }, difficulty: 'intermediaire', drRequis: 0, noSupport: true }, EMPTY_FLOW, EMPTY_FLOW));
  const enScene = (...ops: object[]) => {
    banc = ouvrirLeBanc({ cadence: 'manuel' });
    banc.setState({ battle: null, mode: 'exploration', pendingCascade: null, party: [{ ...heroDuDuel(), id: 'h1', label: 'h1', fortune: 3 } as Combatant] });
    for (const op of ops) poser('h1', op);
  };
  const fermeture = () => fermeturesDuFlux(s(), 'cascade', idDuTest(s())).jouerLeModificateur;
  const annonce = () => { const [l] = jetsEnVue(s())[0].lignes; if (l.genre !== 'test') throw new Error('un Test est attendu'); return l; };

  it('sans le jouer, le Test n’en reçoit rien et l’effet reste ; il se joue avant le dé, et se refuse après', () => {
    enScene();
    ouvrir();
    const nu = annonce().cible;
    expect(fermeture()).toBe('nonOffert');
    enScene(AU_CHOIX);
    ouvrir();
    expect([annonce().cible, fermeture()]).toEqual([nu, null]);
    imposerLesD100(95);
    s().jetLancer('cascade', idDuTest(s()));
    expect([effets('h1'), fermeture()]).toEqual([1, 'jetLance']);
    expect(ditParLeGeste(banc, () => s().jetJouerLeModificateur('cascade', idDuTest(s()))).refus).toEqual({ motif: 'jetFerme', fermeture: 'jetLance' });
    expect(effets('h1')).toBe(1);
  });

  it('hors de sa portée, il n’est pas offert', () => {
    enScene(AU_CHOIX);
    ouvrir('ragot');
    expect(fermeture()).toBe('nonOffert');
  });

  it.each([['en pourcentage', AU_CHOIX, 2], ['en DR', { ...AU_CHOIX, amount: 3, unite: 'dr' }, 3]] as const)('joué %s, il s’annonce, s’éteint au dé, et compte à la relance', (_, op, dr) => {
    enScene();
    ouvrir();
    imposerLesD100(95, 95);
    s().jetLancer('cascade', idDuTest(s()));
    const nu = testOuvert(s())!.sl!;
    enScene(op);
    ouvrir();
    s().jetJouerLeModificateur('cascade', idDuTest(s()));
    expect([effets('h1'), fermeture(), annonce().sources?.map((x) => x.sens)]).toEqual([1, 'dejaPris', ['modificateur']]);
    imposerLesD100(95, 95);
    s().jetLancer('cascade', idDuTest(s()));
    expect(effets('h1')).toBe(0);
    expect(testOuvert(s())!.sl! - nu).toBe(dr);
    s().jetRelancer('cascade', idDuTest(s()));
    expect(testOuvert(s())).toMatchObject({ roll: 95, sl: nu + dr });
  });

  it('un bonus de Sort plus fort sur le même Test le rend sans gain, donc non offert (LDB 46 l.122)', () => {
    enScene(AU_CHOIX);
    applyOps(lu('h1'), [{ ...AU_CHOIX, amount: 30, usage: undefined } as unknown as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'autre sort', source: { kind: 'sort', id: 'carreau' }, defaultDurationRounds: 5 });
    ouvrir();
    expect(fermeture()).toBe('nonOffert');
  });

  it('en coop, seul le siège du porteur le joue', () => {
    enScene(AU_CHOIX);
    ouvrir();
    const etat: Jeu = { ...s(), net: { ...initialNet(), mode: 'hote', seats: [0, 1], ownership: { h1: 1 } } as Jeu['net'] };
    expect([0, 1].map((siege) => intentAllowedFor(etat, siege, 'jetJouerLeModificateur', ['cascade', idDuTest(etat)]))).toEqual([false, true]);
  });

  it('l’IA le joue au premier Test de sa portée, pas à un autre', () => {
    const jet = (contexte?: 'oppose') => jeterLeDe({ porteur: e1, teste: { characteristic: 'force-mentale' }, ...(contexte ? { contexte } : {}) }, 50, cibleDuTest(40), undefined, undefined, s().catalogue);
    const nu = jet('oppose').target;
    poser(e1, { op: 'testMod', amount: 20, usage: 'auChoix', contexte: 'oppose' });
    expect([jet().target, effets(e1)]).toEqual([nu, 1]);
    expect([jet('oppose').target, effets(e1)]).toEqual([nu + 20, 0]);
    expect(jet('oppose').target).toBe(nu);
  });
});
