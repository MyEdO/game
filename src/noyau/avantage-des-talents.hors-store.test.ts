/**
 * L'Avantage qu'un Talent donne à un Test, joué par le noyau : sur la ligne avant le jet, compté une fois au dé, ôté au
 * porteur distrait, sa Condition lue sur la partie, et dans les chances que l'aperçu et l'IA annoncent (#6791).
 * CRB 021 l.5, l.199, l.340 ; CRB 024 l.50-54
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { attackModifiers, defenseModifiers } from '../engine/modificateursDAttaque';
import { attackTestOf, defenseTestOf } from '../engine/modeDeCombat';
import { combattantDeTest, distraitDeTest } from '../engine/combattantDeTest.testkit';
import { EMPTY_FLOW, type FlowTest } from '../engine/flowCore';
import { cibleDe, cibleDuJetDeCombat, cibleDuTest, jeterLeDe, type JetDeTest } from '../engine/tests';
import { seuilDeReussite } from '../engine/probabilitesDeTest';
import { getTestPolicy } from '../engine/testPolicy';
import type { Combatant, LigneDeSource, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { JEU_DE_TEST, JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { heroFaceAUnEnnemi, MELEE } from './combatDeTest.testkit';
import { jetDeLaRangee, jetDeLEtape, jeterLEtape } from './jetDeLEtape';
import { bandeTriggeredTest } from './combat/testsSubis';
import { resolveFlowTest } from './combat/triggeredTest';
import { previsualiserLeTest } from './effets/branches';
import { runFlow } from './effets/effets';
import { hitProbability } from './monde/chanceDeToucher';
import { testFlow } from './monde/flow';
import { designeGaranti } from './ligneDeJet';
import { frequenceDuDe } from './frequenceDuDe.testkit';
import { monoStep } from './rollSeam';
import { chancesDuJet, conditionsTenues, seuilDuJet } from './soldeDuJet';
import { sourcesDAvantage } from '../engine/porteeDUnTest';
import { difficulteDEntreeEnFrenesie } from '../engine/psychology';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { fixtureText } from '../i18n/fixtureText';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { jeterLeRole } from './equipageEnCombat.testkit';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const talent = (id: string, matches: NonNullable<Talent['test']>['matches']): Talent =>
  ({ id, type: 'talents', label: id, source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: { matches } });
const TALENTS = [
  talent('au-test', [{ skill: { id: 'escalade' }, donne: 'avantage' }, { skill: { id: 'corps-a-corps' }, donne: 'avantage' }, { skill: { id: 'esquive' }, donne: 'avantage' }, { characteristic: 'force-mentale', donne: 'avantage' }]),
  talent('au-round', [{ skill: { id: 'commandement' }, when: { kind: 'roundDeCombat' }, donne: 'avantage' }]),
  talent('au-poison', [{ menace: 'poison', donne: 'avantage' }]),
];
const CAT_5E = catalogueAvec({ 'talents.json': TALENTS }, JEU_DE_TEST_5E.composition);
const CAT_4E = catalogueAvec({ 'talents.json': [] }, JEU_DE_TEST.composition);
const ESCALADE = { skill: { id: 'escalade' as const } };
const AU_TEST = 'talents/au-test';

const porteur = (id = 'au-test', over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', weapons: [MELEE], talents: [{ talentId: id, times: 1 }], characteristics: { force: 43, sociabilite: 43 }, ...over,
});
const causes = (sources: readonly LigneDeSource[] | undefined): string[] => (sources ?? []).map((s) => s.cause);

function banqueAvec(h: Combatant, cat: Catalogue = CAT_5E): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat });
  banc.setState({ battle: null, party: [h] });
  return banc;
}
afterEach(() => { vi.restoreAllMocks(); });

describe('la source d’un Talent, sur la ligne avant le jet et une fois au dé', () => {
  it('Test de scène : la ligne porte la source, le dé la compte une fois', () => {
    const banc = banqueAvec(porteur());
    runFlow(banc.getState, banc.setState, testFlow({ ...ESCALADE, difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(causes(testOuvert(banc.getState())!.sources)).toEqual([AU_TEST]);
    imposerLesD100(61);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    expect(testOuvert(banc.getState())!).toMatchObject({ roll: 16, success: true, soldeDAvantage: 1 });
  });

  it('étape de cascade : la ligne porte la source, le dé la compte une fois', () => {
    const h = porteur();
    banqueAvec(h);
    const etape = monoStep({
      id: 'e', kind: 'frenesie', label: fixtureText('Étape'), actor: h, ligne: { test: { characteristic: 'force-mentale' } }, difficulty: difficulteDEntreeEnFrenesie(CAT_5E),
      stake: stakeRef('flux', 'frenesie-test', undefined, CAT_5E),
    }, CAT_5E)!;
    if (!etape.teste) throw new Error('étape sans Test');
    expect(causes(cibleDe(etape).sources)).toEqual([AU_TEST]);
    expect(jeterLEtape(jetDeLEtape(etape), etape, 61).soldeDAvantage).toBe(1);
  });

  it.each<[string, (h: Combatant) => { sources: LigneDeSource[]; teste: JetDeTest['teste'] }]>([
    ['attaque', (h) => ({ sources: attackModifiers(h, combattantDeTest(), MELEE, { kind: 'melee' }, CAT_5E).sources, teste: attackTestOf(h, MELEE, 'melee', { cat: CAT_5E }) })],
    ['Parade', (h) => ({ sources: defenseModifiers(h, 'parade', undefined, MELEE, CAT_5E).sources, teste: designeGaranti(defenseTestOf(h, 'parade', MELEE, undefined, CAT_5E), 'Parade') })],
    ['Esquive', (h) => ({ sources: defenseModifiers(h, 'esquive', undefined, undefined, CAT_5E).sources, teste: designeGaranti(defenseTestOf(h, 'esquive', undefined, undefined, CAT_5E), 'Esquive') })],
  ])('%s : le monteur la porte, le dé la compte une fois', (_cas, monter) => {
    const h = porteur();
    banqueAvec(h);
    const { sources, teste } = monter(h);
    expect(causes(sources)).toEqual([AU_TEST]);
    const policy = getTestPolicy(CAT_5E);
    const cible = cibleDuJetDeCombat(43, 'intermediaire', 0, policy);
    const deja = { ...cible, sources };
    expect([cible, deja].map((c) => jeterLeDe({ porteur: h.id, teste }, 61, c, undefined, policy, CAT_5E).soldeDAvantage)).toEqual([1, 1]);
  });

  it('un porteur distrait ne la compte pas ; la 4e n’en a aucune', () => {
    const jet: JetDeTest = { porteur: 'h', teste: ESCALADE };
    const cible = cibleDuTest(43, 'intermediaire', 0);
    banqueAvec(porteur('au-test', { activeEffects: [distraitDeTest()] }));
    expect(jeterLeDe(jet, 61, cible, undefined, undefined, CAT_5E).roll).toBe(61);
    banqueAvec(porteur('grimpeur'), CAT_4E);
    expect(jeterLeDe(jet, 61, cible, undefined, undefined, CAT_4E)).toMatchObject({ roll: 61, sl: -2 });
  });

  it('la menace du jet : sa source, et aucune sans elle', () => {
    banqueAvec(porteur('au-poison'));
    const cible = cibleDuTest(43, 'intermediaire', 0);
    const jet: JetDeTest = { porteur: 'h', teste: { skill: { id: 'resistance' } } };
    expect([{ ...jet, menace: 'poison' as const }, jet].map((j) => jeterLeDe(j, 61, cible, undefined, undefined, CAT_5E).roll)).toEqual([16, 61]);
  });
});

describe('la Condition d’un Talent se juge sur la partie (CRB 021 l.340)', () => {
  it('Commandement en combat, puis hors combat', () => {
    const banc = banqueAvec(porteur());
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.talents = [{ talentId: 'au-round', times: 1 }];
    const jet: JetDeTest = { porteur: H.id, teste: { skill: { id: 'commandement' } } };
    const lue = () => [
      causes(sourcesDAvantage(H, jet.teste, conditionsTenues(banc.getState()), CAT_5E)),
      jeterLeDe(jet, 61, cibleDuTest(43, 'intermediaire', 0), undefined, undefined, CAT_5E).roll,
    ];
    expect(lue()).toEqual([['talents/au-round'], 16]);
    banc.setState({ battle: null, party: [H] });
    expect(lue()).toEqual([[], 61]);
  });
});

/** Un Test de donnée, ses deux branches vides. */
const noeud = (test: FlowTest) => ({ kind: 'test' as const, test, reussite: EMPTY_FLOW, echec: EMPTY_FLOW });
const ENJEU = { from: { kind: 'etat', id: 'a-terre' } } as const;
const ORDRE: FlowTest = { skill: { id: 'commandement' }, difficulty: 'intermediaire', stake: ENJEU };
const VENIN: FlowTest = { skill: { id: 'resistance' }, difficulty: 'intermediaire', menace: 'poison', stake: ENJEU };

describe('un Test déclenché en combat montre avant le jet la source que son dé compte (CRB 021 l.340)', () => {
  const duel = () => {
    const banc = banqueAvec(porteur());
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.talents = [{ talentId: 'au-round', times: 1 }];
    return { banc, H, E };
  };

  it('étape simple', () => {
    const { banc, H, E } = duel();
    resolveFlowTest({ get: banc.getState, set: banc.setState, target: H, caster: E, label: 'Ordre' }, noeud(ORDRE), EMPTY_FLOW);
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    if (!etape.teste) throw new Error('étape sans Test');
    expect(causes(cibleDe(etape).sources)).toEqual(['talents/au-round']);
    expect(jeterLEtape(jetDeLEtape(etape), etape, 61)).toMatchObject({ soldeDAvantage: 1 });
  });

  it('étape opposée, côté défenseur', () => {
    const { banc, H, E } = duel();
    resolveFlowTest({ get: banc.getState, set: banc.setState, target: H, caster: E, label: 'Ordre' }, noeud({ ...ORDRE, opposed: { attacker: 'force-mentale' } }), EMPTY_FLOW);
    const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    if (!etape.teste) throw new Error('étape sans Test');
    expect(causes(cibleDe(etape).sources)).toEqual(['talents/au-round']);
    expect(jeterLEtape(jetDeLEtape(etape), etape, 61)).toMatchObject({ soldeDAvantage: 1 });
  });

  it('bande de testeurs', () => {
    const { banc, H } = duel();
    const [rangee] = bandeTriggeredTest(banc.getState, banc.setState, [H], noeud(ORDRE), 'bande')!.participants!;
    expect(causes(cibleDe(rangee).sources)).toEqual(['talents/au-round']);
    expect(jeterLEtape(jetDeLaRangee(rangee), rangee, 61)).toMatchObject({ soldeDAvantage: 1 });
  });
});

describe('la menace d’un Test suit chacun de ses porteurs (CRB 021 l.105)', () => {
  it('Test de chacun : la rangée porte la menace, sa source et le dé la compte', () => {
    const banc = banqueAvec(porteur('au-poison'));
    runFlow(banc.getState, banc.setState, noeud({ ...VENIN, chacun: 'tous' }));
    const [rangee] = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeChacun')!.participants!;
    expect(rangee.menace).toBe('poison');
    expect(causes(cibleDe(rangee).sources)).toEqual(['talents/au-poison']);
    expect(jeterLEtape(jetDeLaRangee(rangee), rangee, 61)).toMatchObject({ roll: 16, soldeDAvantage: 1 });
  });

  it.each([['au-test', ESCALADE], ['au-poison', { characteristic: 'sociabilite' }]])('Test de chacun à deux voies : %s, la voie la plus sûre compte l’Avantage du Talent (Lustria 83 l.117)', (id, voie) => {
    const banc = banqueAvec(porteur(id, { characteristics: { force: 43, sociabilite: 45 } }));
    runFlow(banc.getState, banc.setState, noeud({ ...ESCALADE, difficulty: 'intermediaire', stake: ENJEU, ou: [{ characteristic: 'sociabilite' }], chacun: 'tous' }));
    const [rangee] = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeChacun')!.participants!;
    expect(rangee.teste).toEqual(voie);
  });

  it('étape mono : la menace déclarée par le sujet de sa ligne passe à l’étape', () => {
    const h = porteur('au-poison');
    banqueAvec(h);
    const etape = monoStep({
      id: 'e', kind: 'frenesie', label: fixtureText('Étape'), actor: h, ligne: { test: { skill: { id: 'resistance' }, menace: 'poison' } }, difficulty: 'intermediaire',
      stake: stakeRef('flux', 'frenesie-test', undefined, CAT_5E),
    }, CAT_5E)!;
    if (!etape.teste) throw new Error('étape sans Test');
    expect([etape.menace, causes(cibleDe(etape).sources)]).toEqual(['poison', ['talents/au-poison']]);
    expect(jeterLEtape(jetDeLEtape(etape), etape, 61).soldeDAvantage).toBe(1);
  });
});

describe('un Test d’équipage : la ligne rendue avec le dé porte la source qu’il compte (MDG 72 l.9)', () => {
  it('capitaine au Commandement, en combat', () => {
    const banc = banqueAvec(porteur());
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.talents = [{ talentId: 'au-round', times: 1 }];
    const result = jeterLeRole(banc.getState, H, 'capitaine', { int: () => 61 });
    expect(result).toMatchObject({ soldeDAvantage: 1 });
    expect(causes(result.sources)).toEqual(['talents/au-round']);
  });
});

describe('les chances annoncées sont la fréquence du dé (#6791)', () => {
  it.each<[string, Combatant, number]>([
    ['Avantage du Talent', porteur(), 1],
    ['Désavantage d’un État', porteur('au-round', { conditions: [{ id: 'aveugle', value: 1 }] }), -1],
    ['Avantage et Désavantage annulés', porteur('au-test', { conditions: [{ id: 'aveugle', value: 1 }] }), 0],
  ])('%s', (_cas, h, sens) => {
    const banc = banqueAvec(h);
    const nues = previsualiserLeTest(banqueAvec(porteur('au-round')).getState(), ['h'], { test: { ...ESCALADE, difficulty: 'intermediaire' } })!.chances;
    banc.setState({ party: [h] });
    const { ligne, chances, teste } = previsualiserLeTest(banc.getState(), ['h'], { test: { ...ESCALADE, difficulty: 'intermediaire' } })!;
    expect(chances).toBe(frequenceDuDe(h, teste, cibleDe(ligne), CAT_5E) / 100);
    expect(Math.sign(chances - nues)).toBe(sens);
  });

  it('un jet sans fiche garde les chances de sa cible ; un DR du porteur pèse comme au dé', () => {
    const h = porteur('au-round', { conditions: [{ id: 'extenue', value: 2 }] });
    const banc = banqueAvec(h);
    const cible = cibleDuTest(43, 'intermediaire', 0);
    const jet = { porteur: 'h', teste: ESCALADE };
    const seuil = seuilDuJet(banc.getState(), jet, cible);
    expect(seuil, 'le seuil annoncé avant le dé est celui que son journal dira (MyEdO/game#7540)')
      .toBe(seuilDeReussite(jeterLeDe(jet, 50, cible, undefined, undefined, CAT_5E), undefined, CAT_5E));
    expect(seuil).toBeLessThan(43);
    expect(chancesDuJet(banc.getState(), jet, cible)).toBe(frequenceDuDe(h, ESCALADE, cible, CAT_5E) / 100);
  });

  it('l’IA compte l’Avantage de l’attaquant', () => {
    const [avec, sans] = ['au-test', 'au-round'].map((id) => hitProbability(porteur(id), combattantDeTest(), MELEE as Weapon, { kind: 'melee' }, CAT_5E));
    expect(avec).toBeGreaterThan(sans);
  });
});
