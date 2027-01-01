/**
 * L'issue d'un Test sous le cœur `5e` (#6162), jouée sous le jeu des tests 5e (`JEU_DE_TEST_5E`), depuis les exemples du
 * CRB : CRB 024 l.14, l.24-27, l.39, l.43-48, l.58-63, l.67-75, l.81-83, l.97-108, l.120-140 ; CRB 036 l.19, l.72-74 ;
 * CRB 076 l.111-113 ; arbitrage du 2026-12-06 sur #6162 (`+0` bat `−0`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuBanc, catalogueDuJeu5e } from './banc.testkit';
import { FLOWS } from './rollFlowSpecs';
import {
  cibleBrute,
  cibleDuJetDeCombat,
  cibleDuTest,
  evaluateTest,
  poserLeModulateurDesJets,
  reverseRoll,
  jetPose,
  jeterLeDe,
  type TestResult,
} from '../engine/tests';
import { slTier } from '../engine/paliersDeTest';
import { opposedReasons, resolveOpposed } from '../engine/testOppose';
import { seuilDeReussite } from '../engine/probabilitesDeTest';
import { setDesFixes } from '../engine/fixedDie';
import { jetsEnVue } from './jetsEnVue';
import { rollLine } from './ligneDeJet';
import { applierDe } from './cascade';
import { opposedCascadeRoll, oppositionDeLEtape } from './jetDeLEtape';
import { sequenceCumulsDeLaManche } from './sequenceCore';
import { getTestPolicy } from '../engine/testPolicy';
import { resetRule, rule, setRule } from '../engine/policy';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { regle, regleActive } from '../data/schemas/catalogue/catalogue';
import { composeDifficulty } from '../engine/modificateursDAttaque';
import { jeterLAttaque } from '../engine/combat';
import { DIFFICULTE_PAR_DEFAUT, libelleDeDifficulte, type Combatant } from '../engine/types';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { JET_DE_TEST } from '../engine/tests.testkit';
import { t } from '../i18n';
import type { CascadeRoll, CascadeStep } from './pendings/cascade';
import { cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import { monoStep } from './rollSeam';
import { cleDeFixture } from './noyau.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { jetSeul, poserAuRound, testEtendu } from './testEtendu.testkit';
import { extendedTestStep } from '../engine/testEtendu';

const CAT_5E = catalogueDuJeu5e();
const p5 = () => getTestPolicy(CAT_5E);
const issue = (r: Pick<TestResult, 'success' | 'sl'>) => ({ success: r.success, sl: r.sl });
/** Le d100 `roll` d'un Test de valeur `valeur` à la Difficulté `d`, hors combat. */
const jet = (roll: number, valeur: number, d: Parameters<typeof cibleDuTest>[1] = DIFFICULTE_PAR_DEFAUT) =>
  evaluateTest(roll, cibleDuTest(valeur, d, 0, p5()), undefined, p5());

const heros = (id: string, talents: Combatant['talents'] = []): Combatant => blessuresSurLeProfil({
  id, name: id, label: id, camp: 'groupe', characteristics: { force: 40, dexterite: 40, agilite: 40, endurance: 40, 'force-mentale': 40, 'capacite-de-combat': 45, 'capacite-de-tir': 45, initiative: 40, intelligence: 40, sociabilite: 40 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], traumas: [], resilience: 0, fortune: 0, weapons: [unarmedWeapon()], items: [],
  armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents, movement: 4, bodyShape: 'humanoide', pos: { x: 0, y: 0 },
}) as unknown as Combatant;

describe('issue d’un Test au 5e', () => {
  it('Difficile suit le catalogue de la ligne même si le banc joue une autre édition (CRB 024 l.58-63 ; CRB 024 l.74)', () => {
    const banc = ouvrirLeBanc();
    const ligne = { valeur: 50, valeurEtrangere: true, difficulty: 'difficile' } as const;
    expect(rollLine(ligne, banc.getState().catalogue).target).toBe(30);
    expect(rollLine(ligne, CAT_5E)).toMatchObject({ target: 50, drComptes: -2 });
  });

  it('la politique du cœur 5e ne lit aucune règle optionnelle du 4e', () => {
    expect(p5()).toMatchObject({ autoSuccessMax: 5, autoFailMin: 96, targetMax: Number.POSITIVE_INFINITY, etendu: { drMinimum: true, critique: true, sousZero: 'echoue' } });
  });

  it('Markus : Discrétion 39, dé 41, Difficulté Moyenne (+2 DR) : réussite +1 (CRB 024 l.120)', () => {
    expect(issue(jet(41, 39, 'accessible'))).toEqual({ success: true, sl: 1 });
  });

  it('le 66 de Markus : échec et double, Maladresse au moins −5 (CRB 024 l.124)', () => {
    expect(issue(jet(66, 39, 'accessible'))).toEqual({ success: false, sl: -5 });
  });

  it('le 11 sous Difficile (−1 DR), Athlétisme 30 : réussite et double, Critique au moins +5 (CRB 024 l.126)', () => {
    expect(issue(jet(11, 30, 'complexe'))).toEqual({ success: true, sl: 5 });
  });

  it('un SL final nul se lit au dé : +0 sous la valeur, −0 au-dessus (CRB 024 l.24-27)', () => {
    expect(issue(jet(41, 45))).toEqual({ success: true, sl: 0 });
    expect(issue(jet(48, 45))).toEqual({ success: false, sl: 0 });
  });

  it('les bandes automatiques sont contredites par le DR : 03 réussit à +0, 98 échoue à −0 (CRB 024 l.39)', () => {
    expect(issue(jet(3, 10, 'tresDifficile'))).toEqual({ success: true, sl: 0 });
    expect(issue(jet(98, 120))).toEqual({ success: false, sl: 0 });
  });

  it('une valeur de 105 n’a pas de plafond : dé 50, +5 (CRB 024 l.14)', () => {
    expect(issue(jet(50, 105))).toEqual({ success: true, sl: 5 });
  });

  it('un double de Mêlée en combat ne touche pas au SL ; hors combat, il le porte à +5 (CRB 036 l.72-74)', () => {
    const combat = evaluateTest(33, cibleDuJetDeCombat(50, 'intermediaire', 0, p5()), undefined, p5());
    expect({ ...issue(combat), isDouble: combat.isDouble }).toEqual({ success: true, sl: 2, isDouble: true });
    expect(issue(jet(33, 50))).toEqual({ success: true, sl: 5 });
  });

  it('les paliers du Tableau des Résultats (CRB 024 l.97-108)', () => {
    expect([0, 1, -2, 3, -4, 5].map((sl) => slTier(sl, p5().paliers))).toEqual(['minime', 'normal', 'normal', 'impressionnant', 'impressionnant', 'stupefiant']);
  });
});

describe('Test opposé au 5e', () => {
  it('Salundra +3 contre l’orc +2 : elle l’emporte de +1 (CRB 024 l.138)', () => {
    const salundra = jet(23, 55);
    const orc = jet(23, 45);
    expect([salundra.sl, orc.sl]).toEqual([3, 2]);
    expect(resolveOpposed(salundra, orc, p5())).toMatchObject({ winner: 'attaquant', netSL: 1, decidedBy: 'dr' });
  });

  it('l’orc −2 contre Salundra −4 : il l’emporte de +2 (CRB 024 l.140)', () => {
    const orc = jet(50, 30);
    const salundra = jet(56, 15);
    expect([orc.sl, salundra.sl]).toEqual([-2, -4]);
    expect(resolveOpposed(orc, salundra, p5())).toMatchObject({ winner: 'attaquant', netSL: 2 });
  });

  it('+0 bat −0, quel que soit le camp (arbitrage du 2026-12-06)', () => {
    const plus = jet(41, 45);
    const moins = jet(48, 45);
    expect(resolveOpposed(moins, plus, p5()).winner).toBe('defenseur');
    expect(resolveOpposed(plus, moins, p5()).winner).toBe('attaquant');
  });

  it('à issue égale, l’initiateur l’emporte et sa ligne le dit (CRB 024 l.83)', () => {
    const o = resolveOpposed(jet(24, 45), jet(34, 55), p5());
    expect(o).toMatchObject({ winner: 'attaquant', decidedBy: 'initiateur', netSL: 0 });
    expect(opposedReasons(o)).toEqual([{ by: 'initiateur' }, undefined]);
  });

  it('à issue égale, le défenseur initiateur l’emporte et la raison va à sa ligne (CRB 024 l.83)', () => {
    const o = resolveOpposed(jet(24, 45), jet(34, 55), p5(), 'defenseur');
    expect(o).toMatchObject({ winner: 'defenseur', decidedBy: 'initiateur', netSL: 0 });
    expect(opposedReasons(o)).toEqual([undefined, { by: 'initiateur' }]);
  });
});

describe('Test étendu au 5e (CRB 076 l.111-113)', () => {
  it('une réussite apporte au moins +1, un échec retire au moins 1', () => {
    expect(extendedTestStep(2, { success: true, sl: 0, isDouble: false }, 5, p5())).toMatchObject({ sl: 1, total: 3, echoue: false });
    expect(extendedTestStep(2, { success: false, sl: 0, isDouble: false }, 5, p5())).toMatchObject({ sl: -1, total: 1, echoue: false });
  });

  it('un Round sur un double apporte au moins +5 réussi, retire au moins 5 raté (CRB 076 l.111)', () => {
    expect(extendedTestStep(2, { success: true, sl: 2, isDouble: true }, 20, p5())).toMatchObject({ sl: 5, total: 7, echoue: false });
    expect(extendedTestStep(4, { success: false, sl: -1, isDouble: true }, 20, p5())).toMatchObject({ sl: -5, total: 0, echoue: true });
    expect(extendedTestStep(2, { success: true, sl: 2, isDouble: false }, 20, p5())).toMatchObject({ sl: 2, total: 4 });
  });

  it('au cœur 4e, un double ne change pas le DR du Round (LDB 12 l.170-185)', () => {
    expect(extendedTestStep(2, { success: true, sl: 2, isDouble: true }, 20, getTestPolicy(catalogueDuBanc()))).toMatchObject({ sl: 2, total: 4 });
  });

  it.each([['perdu', 0], ['acquis', 1]] as const)('un cumul qui passe sous 0 fait échouer le Test ; sous la règle « %s », il garde %i DR (CRB 076 l.113)', (rupture, total) => {
    const policy = getTestPolicy(catalogueDuJeu5e({ 'test-etendu-rupture': rupture }));
    expect(extendedTestStep(1, { success: false, sl: -2, isDouble: false }, 5, policy)).toEqual({ total, done: false, repart: rupture === 'acquis', echoue: true, sl: -2 });
  });

  it.each([
    { rupture: 'perdu' as const, suite: null },
    { rupture: 'acquis' as const, suite: { round: 2, total: 1 } },
  ])('un Test étendu de scène qui passe sous 0, sous la règle « $rupture » : se ferme, ou joue le Round suivant à son acquis, dans la limite de ses Rounds', ({ rupture, suite }) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e({ 'test-etendu-rupture': rupture }) });
    const h = heros('H');
    banc.setState({ battle: null, party: [h] });
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul(h.id, 40), label: 'Forcer', drCible: 10, tentativesMax: 2 });
    const rompre = (compte = {}) => {
      poserAuRound(banc, { result: { ...jet(70, 40), target: 40 } }, compte);
      banc.getState().jetValider('cascade');
      const ouvert = testEtendu(banc.getState());
      return ouvert && { round: ouvert.round, total: ouvert.total };
    };
    expect(rompre({ total: 1 })).toEqual(suite);
    if (suite) expect(rompre(), 'le dernier Round permis').toBeNull();
  });

  it.each([
    { rupture: 'perdu' as const, dispel: undefined },
    { rupture: 'acquis' as const, dispel: { spellId: 'malefice', spellCasterId: 'ennemi', total: 1 } },
  ])('une Dissipation qui échoue laisse le Sort ; sous la règle « $rupture », le cumul du lanceur la suit', ({ rupture, dispel }) => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e({ 'test-etendu-rupture': rupture }) });
    const effet = { label: 'Maléfice', characteristic: 'agilite', bonus: -10, duration: { scale: 'rounds', left: 9 }, spell: { spellId: 'malefice', ni: 5, casterId: 'ennemi', label: 'Maléfice' } };
    const mage = { ...heros('mage'), dispel: { spellId: 'malefice', spellCasterId: 'ennemi', total: 1 } };
    const cible = { ...heros('cible'), camp: 'ennemis', pos: { x: 5, y: 5 }, activeEffects: [effet] } as unknown as Combatant;
    banc.setState({ battle: { combatants: [mage, cible], order: ['mage', 'cible'], turn: 0, round: 1, acted: false, over: false, log: [] } as never });
    const step = { id: 'dissipation', kind: 'dissipation', label: 'Maléfice', actorId: 'mage', result: jetPose(jet(70, 50)), extendedDrTarget: 5,
      meta: { lanceur: 'mage', sort: 'malefice', lanceurDuSort: 'ennemi', libelle: 'Maléfice' } };
    applierDe('dissipation')!(banc.getState, banc.setState, step as never, undefined, { steps: [], index: 0 });
    const [m, c] = banc.getState().battle!.combatants;
    expect({ dispel: m.dispel, effets: c.activeEffects?.length }).toEqual({ dispel, effets: 1 });
  });
});

describe('un Test étendu dont le cumul passe sous 0 échoue comme à court d’essais (CRB 076 l.113)', () => {
  it('dans une séquence, le camp dont le cumul passe sous 0 perd la course', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const seq = { definition: 'course', manche: 1, cumuls: { joueur: 1, adversaire: 2 }, parametres: { target: 10 }, chargeUtile: {} };
    const { perdants } = sequenceCumulsDeLaManche(seq, { joueur: { success: false, sl: -2, isDouble: false }, adversaire: { success: true, sl: 1, isDouble: false } });
    expect(perdants).toEqual(['joueur']);
  });
});

describe('Difficulté au 5e', () => {
  it('se dit en DR (CRB 024 l.74)', () => {
    expect(libelleDeDifficulte('difficile', '5e')).toBe('Difficile (−2 DR)');
  });

  it('les circonstances restent en lignes, la Difficulté déclarée s’affiche, sans plafond (CRB 024 l.58-63)', () => {
    const circonstances = [{ label: 'brouillard', value: -20, famille: 'circonstance' as const }, { label: 'Localisation visée', value: -20, famille: 'circonstance' as const }];
    expect(composeDifficulty('intermediaire', circonstances, CAT_5E)).toEqual({ difficulty: 'intermediaire', mods: circonstances, circCombined: -40 });
  });
});

describe('règles du 4e sous le cœur 5e', () => {
  it('une règle optionnelle du 4e lue sous le 5e lève, surcharge comprise ; un lecteur piloté par la donnée la lit inactive', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const refus = t('houseRules.refus.horsCoeur', { id: 'test-dr-rapide', coeur: '5e' });
    expect(() => regle('test-dr-rapide', CAT_5E)).toThrow(refus);
    expect(() => rule('test-dr-rapide')).toThrow(refus);
    setRule('test-dr-rapide', true);
    try {
      expect(() => rule('test-dr-rapide')).toThrow(refus);
    } finally {
      resetRule('test-dr-rapide');
    }
    expect(regleActive('test-dr-rapide', CAT_5E)).toBeUndefined();
  });

  it('la voie d’inversion manuelle n’est pas offerte : Studieux sur une Recherche étendue (CRB 024 l.50-54)', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    banc.setState({ battle: null, party: [heros('H', [{ talentId: 'studieux', times: 1 }] as Combatant['talents'])] });
    banc.getState().ouvrirLeTestEtendu({ jet: jetSeul('H', 55, { skill: { id: 'recherche' } }), label: 'Recherche', drCible: 5 });
    poserAuRound(banc, { result: { ...jet(64, 55), target: 55 } });
    expect(FLOWS.cascadeEnBande.reverseAvailable(banc.getState, 'H')).toBe(false);
    expect(FLOWS.cascadeEnBande.fermetures(banc.getState, 'H').inverser).toBe('nonOffert');
  });
});

describe('Localisation au 5e (CRB 036 l.19)', () => {
  it('sous Avantage, le dé de l’attaque est le dé retenu, dont la Localisation inverse les chiffres', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const avant = poserLeModulateurDesJets((_jet, roll) => ({ roll: reverseRoll(roll), dr: 0, solde: 1 }));
    try {
      const attaque = jeterLAttaque(JET_DE_TEST, 71, cibleDuJetDeCombat(45, 'intermediaire', 0, p5()), 45, heros('D'), 'melee', [], CAT_5E);
      expect(issue(attaque)).toEqual({ success: true, sl: 3 });
      expect([attaque.roll, reverseRoll(attaque.roll)]).toEqual([17, 71]);
    } finally {
      poserLeModulateurDesJets(avant);
    }
  });

  it('le DR que l’Avantage ajoute s’évalue sur le dé retenu et se trace à part', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const avant = poserLeModulateurDesJets((_jet, roll) => ({ roll: reverseRoll(roll), dr: 1, solde: 2 }));
    try {
      const attaque = jeterLAttaque(JET_DE_TEST, 71, cibleDuJetDeCombat(45, 'intermediaire', 0, p5()), 45, heros('D'), 'melee', [], CAT_5E);
      expect({ ...issue(attaque), roll: attaque.roll, drDAvantage: attaque.drDAvantage }).toEqual({ success: true, sl: 4, roll: 17, drDAvantage: 1 });
    } finally {
      poserLeModulateurDesJets(avant);
    }
  });
});

describe('un jet relu garde le DR de sa Difficulté (CRB 024 l.58-63, l.67-75 ; CRB 076 l.91)', () => {
  /** Une étape sous Difficile (−2 DR), valeur 50, d'un héros qui a 2 points de Fortune. */
  const annoncer = () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    const etape = monoStep({
      id: 'e', kind: cleDeFixture('test'), label: fixtureText('Étape'), actor: heros('H'), montee: rollLine({ valeur: 50, valeurEtrangere: true, difficulty: 'difficile' }, CAT_5E),
      difficulty: 'difficile', teste: { skill: { id: 'athletisme' } }, stake: stakeRef('flux', 'frenesie-test', undefined, CAT_5E),
    }, CAT_5E)!;
    banc.setState({ battle: null, party: [{ ...heros('H'), fortune: 2 }], pendingCascade: cascadeDeTest([etape]) });
    return banc.getState;
  };
  const ouvrir = () => {
    const get = annoncer();
    get().jetLancer('cascade', 'e');
    return get;
  };
  const pose = (get: ReturnType<typeof ouvrir>) => get().pendingCascade!.participants[0].result as CascadeRoll;

  it('la ligne annonce, avant le dé comme après, le plus haut dé qui réussit sous ses −2 : 39 pour 50 (CRB 024 l.24-27, l.91-93)', () => {
    const lue = (get: ReturnType<typeof ouvrir>) => jetsEnVue(get())[0].lignes[0];
    expect(lue(annoncer())).toMatchObject({ cible: 39, jet: null, modsDR: [{ dr: -2 }] });
    expect(lue(ouvrir())).toMatchObject({ cible: 39, modsDR: [{ dr: -2 }] });
  });

  it('un dé réussit si et seulement s’il ne dépasse pas le seuil annoncé, à toute Difficulté ; au 4e, le seuil est la cible', () => {
    for (const valeur of [7, 30, 39, 50, 88]) for (const drComptes of [-6, -2, -1, 0, 2, 6]) {
      const seuil = seuilDeReussite({ target: valeur, drComptes }, p5());
      const cible = cibleDuTest(valeur, DIFFICULTE_PAR_DEFAUT, 0, p5(), drComptes);
      expect(Array.from({ length: 100 }, (_, i) => evaluateTest(i + 1, cible, undefined, p5()).success), `${valeur} et ${drComptes} DR`).toEqual(Array.from({ length: 100 }, (_, i) => i + 1 <= seuil));
    }
    expect(seuilDeReussite({ target: 30, drComptes: 2 }, p5()), 'l’exemple du livre, à 30 (CRB 024 l.120)').toBe(49);
    expect(seuilDeReussite({ target: 30, drComptes: 2 }, getTestPolicy(ouvrirLeBanc().getState().catalogue))).toBe(30);
  });

  it('un jet rangé se réévalue sur sa cible avec ses −2 : 45 contre 50 reste −1', () => {
    const r = jetPose(jet(45, 50, 'difficile'));
    expect(issue(evaluateTest(r.roll, cibleBrute(r), undefined, p5()))).toEqual({ success: false, sl: -1 });
  });

  it('le jet posé porte ses −2', () => {
    const get = ouvrir();
    expect(issue(pose(get))).toEqual(issue(jet(pose(get).roll, 50, 'difficile')));
  });

  it('la relance jette un dé neuf sous les mêmes −2', () => {
    const get = ouvrir();
    get().jetRelancer('cascade', 'e');
    expect(issue(pose(get))).toEqual(issue(jet(pose(get).roll, 50, 'difficile')));
  });

  it('le dé choisi s’évalue sous les mêmes −2 : 30 contre 50 donne +0', () => {
    setDesFixes(true);
    try {
      const get = ouvrir();
      get().jetImposerLeResultat('cascade', 30, 'e');
      expect(issue(pose(get))).toEqual({ success: true, sl: 0 });
    } finally {
      setDesFixes(false);
    }
  });
});

describe('le jet rangé d’une étape opposée garde son Avantage (CRB 024 l.50-54)', () => {
  it('l’opposition relue depuis l’étape rangée égale celle du jet neuf, DR d’Avantage compris', () => {
    ouvrirLeBanc({ catalogue: CAT_5E });
    const policy = getTestPolicy(CAT_5E);
    const aT = evaluateTest(40, cibleDuTest(50, DIFFICULTE_PAR_DEFAUT, 0, policy), 50, policy);
    const avant = poserLeModulateurDesJets((_jet, roll) => ({ roll, dr: 1, solde: 2 }));
    try {
      const ecarts = Array.from({ length: 100 }, (_, i) => i + 1).filter((roll) => {
        const t = jeterLeDe(JET_DE_TEST, roll, cibleDuTest(35, DIFFICULTE_PAR_DEFAUT, 0, policy), 35, policy);
        const range = opposedCascadeRoll(t, { aT }, t.target, 35);
        const step: CascadeStep = {
          difficulty: DIFFICULTE_PAR_DEFAUT, teste: TESTE_DE_TEST, id: 's', kind: cleDeFixture('tally'), actorId: 'h', label: fixtureText('s'), rollLabel: 'Défense',
          base: 35, target: t.target, result: null, meta: { opposed: { aT, attackerName: fixtureText('a'), attackerLabel: fixtureText('a') } },
        };
        return oppositionDeLEtape(step, range)!.netSL !== resolveOpposed(aT, { ...t, base: 35 }).netSL;
      });
      expect(ecarts).toEqual([]);
    } finally {
      poserLeModulateurDesJets(avant);
    }
  });
});
