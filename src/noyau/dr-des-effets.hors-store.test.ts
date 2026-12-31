/**
 * Le DR des effets du porteur à tout Test : à toute issue sans changer le verdict au cœur 4e, avant le verdict au cœur 5e, une fois par dé
 * lancé, choisi ou relu, et le plafond de DR d'un Test réussi.
 * LDB 10 l.19 ; LDB 40 l.57 ; CRB 024 l.58-63 ; CRB 065 l.44 ; CRB 076 l.91
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { etapeDuSoinDe, lancerLeSoin, soinTenu } from './soin.testkit';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combatValue } from '../engine/modeDeCombat';
import { resolveMelee } from '../engine/toucheResolue';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { deFixe, desDe } from '../engine/dice.testkit';
import { EMPTY_FLOW, type FlowTest } from '../engine/flowCore';
import { castingBaseValue, castingValue, focalisationValue, incantationArcane } from '../engine/canauxDeMagie';
import { castLandProbability, resolveCasting } from '../engine/testDeMagie';
import { testValue } from '../engine/skills';
import { spells } from '../data';
import { drFixe } from '../engine/tests.testkit';
import { cibleBrute, cibleDe, cibleDuTest, evaluateTest, forcedTR, evaluerLeDeChoisi, estJete, jeterLeDe, type JetDeTest } from '../engine/tests';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { JEU_DE_TEST, JEU_DE_TEST_5E, mettreLeMJ, ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import {
  avecLaSeconde,
  avecLaSecondeInversee,
  drDuJetDeCascade,
  issueEntiere,
  jetDeLEtape,
  jeterLEtape,
  rollBatchParticipant,
  secondReadOf,
} from './jetDeLEtape';
import { resolveFlowTest } from './combat/triggeredTest';
import { donnerUnTourNeuf, heroFaceAUnEnnemi, MELEE } from './combatDeTest.testkit';
import { resolveInlineFlowTest } from './testSansFenetre';
import type { EntreeDuJournal } from '../engine/journal';
import { regleDElanJoue } from '../engine/elan';
import { creatureAttacks } from '../engine/creatureAttacks';
import { enSecret } from './approches';
import { resolveManeuver } from './combatManeuvers';
import { PASSE } from './laissezPasser.testkit';
import { TEST_DE_CHANSON } from './shipCrew';
import { ouvrirLaChanson } from './combat/chansonDeMarin';
import { ACROBATIES } from './combat/desengagement';
import { rangeeDuRole } from './equipageEnCombat.testkit';
import { validerLeSortOppose } from './oppositionAuSort.testkit';
import { prendreLaVoie } from './rompreLeContact.testkit';
import { porteurParId } from './monde/combatants';
import { fermeturesDuFlux } from './verbesOuverts';
import { previsualiserLeTest } from './effets/branches';
import { runFlow } from './effets/effets';
import { frequenceDuDe } from './frequenceDuDe.testkit';
import { previewCast } from './combat/apercu';
import { hitProbability } from './monde/chanceDeToucher';
import { testFlow } from './monde/flow';
import { tableTotale } from '../lib/tableTotale';
import { d100 } from '../engine/dice';
import { idDuTest, testOuvert } from './testDeScene.testkit';

type Coeur = '4e' | '5e';
type Issue = { success: boolean; sl: number };
type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const TALENT_AU_DR: Talent = {
  id: 'au-dr', type: 'talents', label: 'au-dr', source: { book: 'livre-de-base', page: 1 }, max: 1, test: { matches: [{ skill: { id: 'escalade' }, donne: 'drParNiveau' }] },
};
const TALENT_A_L_AVANTAGE: Talent = { ...TALENT_AU_DR, id: 'a-l-avantage', label: 'a-l-avantage', test: { matches: [{ skill: { id: 'escalade' }, donne: 'avantage' }] } };
const TALENT_HORS_COMBAT: Talent = { ...TALENT_AU_DR, id: 'hors-combat', label: 'hors-combat', test: { matches: [{ skill: { id: 'escalade' }, when: { kind: 'not', of: { kind: 'roundDeCombat' } } }] } };
const TALENT_SANS_MALUS: Talent = { ...TALENT_AU_DR, id: 'sans-malus', label: 'sans-malus', test: null, combat: { sansMalusParSeance: true } };
const CATALOGUES: Record<Coeur, Catalogue> = {
  '4e': catalogueAvec({ 'talents.json': [TALENT_AU_DR, TALENT_HORS_COMBAT, TALENT_SANS_MALUS] }, JEU_DE_TEST.composition),
  '5e': catalogueAvec({ 'talents.json': [TALENT_AU_DR, TALENT_A_L_AVANTAGE, TALENT_HORS_COMBAT, TALENT_SANS_MALUS] }, JEU_DE_TEST_5E.composition),
};
const PRIERE = { id: 'temoin', label: 'Témoin', ecole: 'Béni', famille: 'beni', cn: 0, range: null, target: 1, duration: null, desc: '', source: { book: 'LDB', page: 0 } } as never;
const COMPETENCES = ['escalade', 'commandement', 'priere', 'corps-a-corps', 'guerison'] as const;

/** Un porteur à 43 partout dont un effet porte `bonus` DR à chaque Compétence des Tests joués ici. */
const porteur = (bonus: number, over: Parameters<typeof combattantDeTest>[0] = {}): Combatant => combattantDeTest({
  id: 'h', label: 'H', camp: 'groupe', weapons: [MELEE],
  characteristics: { 'capacite-de-combat': 43, force: 43, intelligence: 42, sociabilite: 42 },
  skills: [{ id: 'priere', advances: 1, characteristic: 'sociabilite' }, { id: 'guerison', advances: 1, characteristic: 'intelligence' }, { id: 'commandement', advances: 1, characteristic: 'sociabilite' }],
  activeEffects: bonus ? [{ label: 'DR', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: COMPETENCES.map((id) => ({ skill: { id }, bonus })) }] : [],
  ...over,
});
function banqueAvec(party: Combatant[], coeur: Coeur, desFixes = false): Banc {
  const banc = ouvrirLeBanc({ catalogue: CATALOGUES[coeur], desFixes, cadence: 'manuel' });
  banc.setState({ battle: null, mode: 'exploration', party });
  return banc;
}
afterEach(() => { vi.restoreAllMocks(); });

const testDeScene = (h: Combatant, coeur: Coeur): Banc => {
  const banc = banqueAvec([h], coeur, true);
  runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' }, difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
  return banc;
};
const issueDeScene = (banc: Banc): Issue => {
  const p = testOuvert(banc.getState())!;
  return { success: p.success!, sl: p.sl! };
};
/** L'étape de cascade d'un Test déclenché de `skill` par le porteur `h` en combat. */
function etapeDeclenchee(h: Combatant, skill: 'commandement' | 'priere', coeur: Coeur) {
  const banc = banqueAvec([h], coeur);
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  Object.assign(H, { characteristics: h.characteristics, skills: h.skills, talents: [], activeEffects: h.activeEffects, castPenalties: h.castPenalties });
  const test: FlowTest = { skill: { id: skill }, difficulty: 'intermediaire', stake: { from: { kind: 'etat', id: 'a-terre' } } };
  resolveFlowTest({ get: banc.getState, set: banc.setState, target: H, caster: E, label: 'Ordre' }, { kind: 'test', test, reussite: EMPTY_FLOW, echec: EMPTY_FLOW }, EMPTY_FLOW);
  const etape = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
  if (!etape.teste || etape.target == null) throw new Error('étape sans Test');
  return { ...etape, teste: etape.teste, target: etape.target };
}
const declenche = (h: Combatant, skill: 'commandement' | 'priere', de: number, coeur: Coeur): Issue => {
  const etape = etapeDeclenchee(h, skill, coeur);
  const { success, sl } = drDuJetDeCascade(etape, jeterLEtape(jetDeLEtape(etape), etape, de));
  return { success, sl };
};

const SITES: Record<string, (bonus: number, de: number, coeur: Coeur) => Issue> = {
  'Test de scène': (bonus, de, coeur) => {
    const banc = testDeScene(porteur(bonus), coeur);
    imposerLesD100(de);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    return issueDeScene(banc);
  },
  'Test déclenché en cascade': (bonus, de, coeur) => declenche(porteur(bonus), 'commandement', de, coeur),
  incantation: (bonus, de, coeur) => {
    const h = porteur(bonus);
    banqueAvec([h], coeur);
    const r = resolveCasting(h, PRIERE, d100(deFixe(de)), 'intermediaire', 0, {}, {}, {}, [], CATALOGUES[coeur]);
    return { success: r.cast, sl: r.sl };
  },
  attaque: (bonus, de, coeur) => {
    const h = porteur(bonus);
    banqueAvec([h], coeur);
    const cible = combattantDeTest({ id: 'e', camp: 'ennemis', wounds: blessuresDeBase(50) });
    const r = resolveMelee(h, cible, MELEE, desDe(deFixe(de)), { defense: 'aucune' }, CATALOGUES[coeur]);
    return { success: r.hit, sl: r.netSL };
  },
  soin: (bonus, de, coeur) => {
    const banc = banqueAvec([
      porteur(bonus, { items: [{ uid: 'b', label: 'Bandage', trappingId: 'bandages', kind: 'misc', enc: 0, equipped: false, qualities: [] }] }),
      combattantDeTest({ camp: 'groupe', id: 'patient', wounds: blessuresDeBase(24, 2) }),
    ], coeur, true);
    banc.getState().ouvrirLeMedecin('patient');
    imposerLesD100(de);
    lancerLeSoin(banc);
    const p = soinTenu(banc.getState())!;
    return { success: p.success!, sl: p.sl! };
  },
};

describe.each(Object.keys(SITES))('%s : le DR d’un effet du porteur (LDB 10 l.19 ; CRB 024 l.58-63)', (site) => {
  const joue = SITES[site];
  /** Le dé au seuil exact, réussi à 0 DR sans l'effet ; le dé de la même dizaine au-dessus du seuil, raté à 0 DR. */
  const seuilDe = (coeur: Coeur): number => {
    const seuil = Array.from({ length: 95 }, (_, i) => 95 - i).find((de) => joue(0, de, coeur).success)!;
    expect([seuil % 11 === 0, seuil % 10 < 9], 'prémisse : ni double au seuil, ni dizaine pleine').toEqual([false, true]);
    return seuil;
  };
  const auDessus = (seuil: number) => ((seuil + 1) % 11 === 0 ? seuil + 2 : seuil + 1);

  it('5e : −1 fait échouer le dé au seuil, +1 sauve le dé juste au-dessus, chacun compté une fois', () => {
    const seuil = seuilDe('5e');
    const [nu, moins] = [0, -1].map((b) => joue(b, seuil, '5e'));
    expect([nu.success, moins.success]).toEqual([true, false]);
    const [rate, sauve] = [0, 1].map((b) => joue(b, auDessus(seuil), '5e'));
    expect([rate.success, sauve.success]).toEqual([false, true]);
    expect([moins.sl - nu.sl, sauve.sl - rate.sl]).toEqual([-1, 1]);
  });

  it('4e : aucun verdict ne bouge, chaque issue reçoit le DR une fois', () => {
    const seuil = seuilDe('4e');
    const lus = [-1, 0, 1].map((b) => joue(b, seuil, '4e'));
    expect(lus.map((r) => r.success)).toEqual([true, true, true]);
    expect(lus.map((r) => r.sl - lus[1].sl)).toEqual([-1, 0, 1]);
    const rates = [-1, 0, 1].map((b) => joue(b, auDessus(seuil), '4e'));
    expect(rates.map((r) => r.success)).toEqual([false, false, false]);
    expect(rates.map((r) => r.sl - rates[1].sl)).toEqual([-1, 0, 1]);
  });
});

describe('le DR de l’effet, une fois sur un dé choisi, relu ou annoncé (CRB 024 l.58-63)', () => {
  const ESCALADE: JetDeTest = { porteur: 'h', teste: { skill: { id: 'escalade' } } };
  const cible = () => cibleDuTest(43, 'intermediaire', 0);

  it('le dé fixé d’un Test de scène rend l’issue du dé lancé', () => {
    const banc = testDeScene(porteur(-1), '5e');
    imposerLesD100(12);
    banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 43, idDuTest(banc.getState()));
    expect(issueDeScene(banc)).toEqual(SITES['Test de scène'](-1, 43, '5e'));
    expect(issueDeScene(banc)).toEqual({ success: false, sl: -1 });
  });

  it('un résultat imposé, relu puis choisi de nouveau, garde son DR', () => {
    banqueAvec([porteur(2)], '5e');
    const lance = jeterLeDe(ESCALADE, 21, cible());
    expect(lance).toMatchObject({ sl: 4, success: true });
    expect(evaluateTest(21, cibleBrute(lance)).sl).toBe(4);
    const choisi = evaluerLeDeChoisi(ESCALADE, 21, cible());
    expect(choisi).toMatchObject({ sl: 4, success: true });
    const force = forcedTR(ESCALADE, 21, cible(), { plancher: choisi.sl });
    expect(evaluateTest(21, cibleBrute(force)).sl).toBe(4);
    expect(evaluerLeDeChoisi(ESCALADE, 21, cibleDe(force)).sl).toBe(4);
    expect(jeterLeDe(ESCALADE, 21, cibleDe(force)).sl).toBe(4);
  });

  it.each([-2, 1])('un DR de %i : les chances annoncées sont la fréquence du dé', (bonus) => {
    const h = porteur(bonus);
    const banc = banqueAvec([h], '5e');
    const lu = previsualiserLeTest(banc.getState(), ['h'], { test: { skill: { id: 'escalade' }, difficulty: 'intermediaire' } })!;
    const frequence = frequenceDuDe(h, lu.teste, cibleDe(lu.ligne), CATALOGUES['5e']);
    expect(lu.chances).toBe(frequence / 100);
    expect(frequence).not.toBe(frequenceDuDe(porteur(0), lu.teste, cibleDe(lu.ligne), CATALOGUES['5e']));
  });

  it.each([-2, 0, 1])('un DR de %i : les estimations d’incantation et de touche sont la fréquence du dé', (bonus) => {
    const frequence = (site: string) => Array.from({ length: 100 }, (_, i) => SITES[site](bonus, i + 1, '5e').success).filter(Boolean).length / 100;
    const h = porteur(bonus);
    expect(castLandProbability(h, PRIERE, { env: {} }, CATALOGUES['5e'])).toBeCloseTo(frequence('incantation'), 10);
    const ennemi = combattantDeTest({ id: 'e', camp: 'ennemis', wounds: blessuresDeBase(50) });
    expect(hitProbability(h, ennemi, MELEE, { kind: 'melee' }, CATALOGUES['5e'])).toBeCloseTo(frequence('attaque'), 10);
  });

  it('le DR borné à un Domaine juge le seul sort de ce Domaine, une fois (CRB 046 l.17)', () => {
    const sort = (domaine: string) => ({ id: 'arcane', label: 'Arcane', ecole: 'Magie des Arcanes', famille: 'arcane', domain: { id: domaine }, cn: 0 }) as never;
    const mage = (bonus: number) => porteur(0, {
      skills: [{ id: 'langue', spec: 'magick', advances: 1, characteristic: 'intelligence' }],
      activeEffects: [{ label: 'Augures', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: [{ skill: { id: 'langue', spec: 'magick' }, domaine: 'cieux', bonus }] }],
    });
    const lance = (bonus: number, domaine: string, de: number, coeur: Coeur): Issue => {
      const h = mage(bonus);
      banqueAvec([h], coeur);
      const r = resolveCasting(h, sort(domaine), d100(deFixe(de)), 'intermediaire', 0, {}, {}, {}, [], CATALOGUES[coeur]);
      return { success: r.cast, sl: r.sl };
    };
    expect([lance(0, 'cieux', 43, '5e'), lance(-1, 'cieux', 43, '5e'), lance(-1, 'feu', 43, '5e'), lance(1, 'cieux', 47, '5e')])
      .toEqual([{ success: true, sl: 0 }, { success: false, sl: -1 }, { success: true, sl: 0 }, { success: true, sl: 1 }]);
    expect([lance(1, 'cieux', 43, '4e'), lance(1, 'feu', 43, '4e'), lance(1, 'cieux', 47, '4e')])
      .toEqual([{ success: true, sl: 1 }, { success: true, sl: 0 }, { success: false, sl: 1 }]);
  });

  it('le DR d’un Talent sans contexte juge le dé en 5e, s’ajoute à la réussite en 4e', () => {
    const sous = (coeur: Coeur, de: number): Issue => {
      const banc = testDeScene(porteur(0, { talents: [{ talentId: 'au-dr', times: 1 }] }), coeur);
      imposerLesD100(de);
      banc.getState().jetLancer('cascade', idDuTest(banc.getState()));
      return issueDeScene(banc);
    };
    expect([sous('5e', 47), sous('4e', 47), sous('5e', 32), sous('4e', 32)])
      .toEqual([{ success: true, sl: 1 }, { success: false, sl: 0 }, { success: true, sl: 2 }, { success: true, sl: 2 }]);
  });
});

describe.each(['4e', '5e'] as const)('au cœur %s, un Test de Prière réussi plafonné à 0 DR (LDB 40 l.57 ; CRB 065 l.44)', (coeur) => {
  const puni = (bonus = 0) => porteur(bonus, { castPenalties: [{ label: 'Colère', skill: 'priere', maxZeroDR: true, rounds: 9 }] as never });

  it('Test déclenché : la réussite rend 0 DR, l’échec garde le sien', () => {
    expect([12, 72].map((de) => declenche(puni(), 'priere', de, coeur))).toEqual([{ success: true, sl: 0 }, declenche(porteur(0), 'priere', 72, coeur)]);
    expect(declenche(porteur(0), 'priere', 12, coeur).sl).toBeGreaterThan(0);
    expect(declenche(puni(2), 'priere', 12, coeur)).toEqual({ success: true, sl: 0 });
  });

  it('une autre Compétence garde son DR ; l’incantation d’une Prière est plafonnée par la même cible', () => {
    expect(declenche(puni(), 'commandement', 12, coeur)).toEqual(declenche(porteur(0), 'commandement', 12, coeur));
    const h = puni();
    banqueAvec([h], coeur);
    expect(resolveCasting(h, PRIERE, d100(deFixe(12)), 'intermediaire', 0, {}, {}, {}, [], CATALOGUES[coeur])).toMatchObject({ cast: true, sl: 0 });
  });
});

describe('Test combiné : la seconde lecture reçoit de son porteur ce que reçoit la première, pour SA Compétence (LDB 12 l.206 ; CRB 024 l.50-63)', () => {
  const COMBINE = {
    teste: { skill: { id: 'commandement' } }, target: 43,
    second: { label: 'Escalade', teste: { skill: { id: 'escalade' } }, target: 43 },
  } as const;
  const jet: JetDeTest = { porteur: 'h', teste: COMBINE.teste };
  const effet = (id: string, bonus: number): Partial<Combatant> => ({ activeEffects: [{ label: 'DR', bonus: 0, duration: { scale: 'rounds', left: 9 }, drBonus: [{ skill: { id }, bonus }] }] });
  const lances = (over: Partial<Combatant>, de: number, coeur: Coeur) => {
    banqueAvec([porteur(0, over)], coeur);
    return drDuJetDeCascade(COMBINE, jeterLEtape(jet, COMBINE, de));
  };
  const issues = (r: ReturnType<typeof lances>) => [r, secondReadOf(COMBINE.second, r)!].map(({ success, sl }) => ({ success, sl }));
  const [OUI, NON] = [true, false].map((success) => (sl: number) => ({ success, sl }));

  it('un DR de la seconde Compétence ne juge qu’elle, celui de la première que la première', () => {
    expect(issues(lances(effet('escalade', -1), 43, '5e'))).toEqual([OUI(0), NON(-1)]);
    expect(issues(lances(effet('commandement', -1), 43, '5e'))).toEqual([NON(-1), OUI(0)]);
  });

  it('un DR commun aux deux se compte une fois à chacune, et l’issue entière prend la plus faible', () => {
    const r = lances({ activeEffects: porteur(1).activeEffects }, 47, '5e');
    expect(issues(r)).toEqual([OUI(1), OUI(1)]);
    expect(issueEntiere({ ...COMBINE, result: r })).toMatchObject({ success: true, sl: 1 });
    const rate = lances(effet('escalade', -1), 43, '5e');
    expect(issueEntiere({ ...COMBINE, result: rate })).toMatchObject({ success: false, sl: -1 });
  });

  it('l’Avantage de la seconde Compétence inverse le dé pour elle seule', () => {
    const [a, b] = issues(lances({ talents: [{ talentId: 'a-l-avantage', times: 1 }] }, 81, '5e'));
    expect([a.success, b]).toEqual([false, OUI(3)]);
  });

  it('le dé choisi compte à chaque lecture le DR de sa Compétence, comme le dé jeté', () => {
    const jete = lances(effet('escalade', 1), 23, '5e');
    const choisi = avecLaSeconde(jet, COMBINE, evaluerLeDeChoisi(jet, 23, cibleDuTest(43)), evaluerLeDeChoisi);
    expect(issues(drDuJetDeCascade(COMBINE, choisi))).toEqual(issues(jete));
    expect(issues(jete)).toEqual([OUI(2), OUI(3)]);
  });

  it.each(['4e', '5e'] as const)('au cœur %s, le dé inversé se relit contre les deux cibles mesurées', (coeur) => {
    const pose = lances(coeur === '5e' ? effet('escalade', 1) : {}, 71, coeur);
    const inverse = avecLaSecondeInversee(evaluateTest(17, cibleBrute(pose)), pose);
    expect(inverse.secondeLecture).toMatchObject({ roll: 17, success: true, sl: coeur === '5e' ? 4 : 3 });
  });

  const nus = (coeur: Coeur, de: number) => issues(lances({}, de, coeur));
  const AU_DR: Partial<Combatant> = { talents: [{ talentId: 'au-dr', times: 1 }] };

  it.each([['le Talent', AU_DR, 0], ['l’effet', effet('escalade', 1), 1]])('au cœur 4e, %s de la seconde Compétence ajoute son DR à la seule seconde lecture, ratée %i (LDB 10 l.19 ; LDB 12 l.202-208)', (_quoi, over, surUnEchec) => {
    const [a, b] = nus('4e', 32);
    expect([a.success, b.success]).toEqual([true, true]);
    expect(issues(lances(over, 32, '4e'))).toEqual([a, { ...b, sl: b.sl + 1 }]);
    const [c, d] = nus('4e', 72);
    expect([c.success, d.success]).toEqual([false, false]);
    expect(issues(lances(over, 72, '4e'))).toEqual([c, { ...d, sl: d.sl + surUnEchec }]);
  });

  it('au cœur 4e, le DR de la première Compétence ne va qu’à la première lecture', () => {
    const [a, b] = nus('4e', 32);
    expect(issues(lances(effet('commandement', 1), 32, '4e'))).toEqual([{ ...a, sl: a.sl + 1 }, b]);
  });

  it('au cœur 5e, le DR de l’effet et du Talent reste compté une seule fois', () => {
    for (const over of [AU_DR, effet('escalade', 1)]) expect(issues(lances(over, 32, '5e'))).toEqual(issues(lances(over, 32, '5e')));
  });

  it.each(['4e', '5e'] as const)('au cœur %s, le dé inversé ne garde pas le DR de réussite du dé posé', (coeur) => {
    const pose = lances({ talents: [{ talentId: 'hors-combat', times: 1 }] }, 32, coeur);
    const relu = drDuJetDeCascade(COMBINE, avecLaSecondeInversee(evaluateTest(23, cibleBrute(pose)), pose));
    expect(issues(relu)).toEqual(issues(drDuJetDeCascade(COMBINE, jeterLEtape(jet, COMBINE, 23))));
  });
});

describe.each(['4e', '5e'] as const)('au cœur %s, le lancement lit les modificateurs du Test ordinaire de sa Compétence, une fois (LDB 14 l.93)', (coeur) => {
  const cat = CATALOGUES[coeur];
  const mage = (over: Partial<Combatant> = {}) => combattantDeTest({
    id: 'h', camp: 'groupe', characteristics: { sociabilite: 40, intelligence: 40, 'force-mentale': 40 },
    skills: [
      { id: 'priere', characteristic: 'sociabilite', advances: 5 },
      { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 5 },
      { id: 'focalisation', characteristic: 'force-mentale', advances: 5 },
    ], ...over,
  });
  const valeurs = (c: Combatant) => ({
    priere: [castingValue(c, { skill: { id: 'priere' } }, cat), testValue(c, { skill: { id: 'priere' } }, undefined, cat)],
    langue: [castingValue(c, incantationArcane(), cat), testValue(c, { skill: { id: 'langue', spec: 'magick' } }, undefined, cat)],
    focalisation: [focalisationValue(c, { id: 'focalisation' }, cat), testValue(c, { skill: { id: 'focalisation' } }, undefined, cat)],
  });
  const porte = (id: 'priere' | 'langue' | 'focalisation', mod: number): Partial<Combatant> =>
    ({ activeEffects: [{ label: 'Mod', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [{ op: 'skillMod', skill: { id }, mod }] }] });

  it.each(['priere', 'langue', 'focalisation'] as const)('un `skillMod` de −10 à %s', (id) => {
    const nu = valeurs(mage());
    expect(valeurs(mage(porte(id, -10)))).toEqual({ ...nu, [id]: nu[id].map((v) => v - 10) });
  });

  it('la mutation « Langue pendante » pèse sur l’incantation, et l’aperçu nomme sa ligne', () => {
    const pendante = structuredClone(entreeDe('mutations', 'langue-pendante', catalogueDuProcessus())!);
    const c = mage({ mutations: [{ ...pendante, roll: 1 }] as never });
    const nu = valeurs(mage());
    expect(valeurs(c)).toEqual({ ...nu, langue: nu.langue.map((v) => v - 10) });
    const lu = previewCast(banqueAvec([c], coeur).getState(), { missile: false }, c, c, spells.find((s) => s.famille === 'arcane')!, { success: false }, cat);
    expect(lu.mods).toEqual([expect.objectContaining({ label: pendante.label, value: -10 })]);
    expect(lu.base + lu.mods.reduce((n, l) => n + l.value, 0)).toBe(lu.target);
  });
});

describe.each(['4e', '5e'] as const)('au cœur %s, le `skillMod` que porte chaque donnée joue au Test de sa Compétence, bonus comme malus, une fois', (coeur) => {
  const cat = CATALOGUES[coeur];
  type OpSkillMod = Extract<GameOp, { op: 'skillMod' }>;
  const skillModsDe = (o: unknown): OpSkillMod[] => {
    if (!o || typeof o !== 'object') return [];
    return (o as GameOp).op === 'skillMod' ? [o as OpSkillMod] : Object.values(o).flatMap(skillModsDe);
  };
  /** Les Compétences que bougent les `skillMod` de `entree` posés sur un porteur nu, par id, et de combien. */
  const ecarts = (entree: object): Record<string, number> => {
    const nu = porteur(0);
    const c = structuredClone(nu);
    const ops = skillModsDe(entree);
    applyOps(c, ops, { auteurId: null, idNeuf: idsDeTest, label: 'Témoin', defaultDurationRounds: 3, now: 0, catalogue: cat });
    const valeur = (x: Combatant, id: string) => testValue(x, { skill: { id } }, undefined, cat);
    return tableTotale([...new Set([...ops.map((o) => o.skill.id), 'survie-en-exterieur'])], (id) => valeur(c, id) - valeur(nu, id));
  };
  it.each([
    ...(coeur === '4e' ? [['drunkenness', 'bravoure-marienburgher', { calme: 20 }], ['spells', 'langue-bestiale', { 'emprise-sur-les-animaux': 20, dressage: 20 }]] as const : []),
    ['trappings', 'fleur-de-lune', { calme: 20 }],
    ['trappings', 'racine-de-mandragore', { calme: 20 }],
    ['spells', 'grace-de-ranald', { discretion: 10 }],
    ['seaShanties', 'tous-a-la-vigie', { perception: 10 }],
    ['effectTables', 'evenements-criminels', { intimidation: 10, charme: -10 }],
  ] as const)('%s/%s', (jeu, id, attendu) => {
    expect(ecarts(entreeDe(jeu, id, cat)!)).toEqual({ ...attendu, 'survie-en-exterieur': 0 });
  });

  it('le bonus d’une arme maudite vaut aux coups portés avec elle, pas avec une autre (VDM 78 l.52)', () => {
    const dague = { ...MELEE, uid: 'dague', subType: 'base', trappingId: 'dague-voleuse-de-chance' };
    const arme = (passive: unknown): Combatant => porteur(0, {
      weapons: [MELEE, dague],
      items: [{ uid: 'dague', label: 'Dague', trappingId: 'dague-voleuse-de-chance', kind: 'melee', enc: 0, equipped: true, qualities: [], passive }] as never,
    });
    const maudite = arme(entreeDe('trappings', 'dague-voleuse-de-chance', cat)!.passive);
    const ecart = (w: typeof MELEE) => combatValue(maudite, 'melee', w, cat) - combatValue(arme([]), 'melee', w, cat);
    expect([ecart(dague), ecart(MELEE)]).toEqual([20, 0]);
  });
});

describe('la Désorientation : −1 DR à tout Test d’Agilité, de Dextérité ou d’Intelligence (Lustria 79 l.140)', () => {
  const malade = (skill: string, coeur: Coeur, de: number, atteint: boolean) => {
    const h = porteur(0, atteint ? { diseases: [{ id: 'thought-fog', phase: 'active', symptoms: [{ symptom: 'desorientation-lustria' }] }] as never } : {});
    banqueAvec([h], coeur);
    const { success, sl } = jeterLeDe({ porteur: 'h', teste: { skill: { id: skill } } }, de, cibleDuTest(43));
    return { success, sl };
  };
  it.each([['4e', true], ['5e', false]] as const)('au cœur %s, un DR de moins, réussi ou raté ; le dé au seuil reste réussi : %s', (coeur, seuilTenu) => {
    for (const skill of ['athletisme', 'crochetage', 'guerison']) {
      expect(malade(skill, coeur, 43, true)).toEqual({ success: seuilTenu, sl: -1 });
      expect(malade(skill, coeur, 72, true)).toEqual({ success: false, sl: malade(skill, coeur, 72, false).sl - 1 });
    }
    expect(malade('charme', coeur, 43, true)).toEqual({ success: true, sl: 0 });
  });
});

describe.each(['4e', '5e'] as const)('au cœur %s, le dé jeté lit les DR que sa ligne annonce, piloté ou non (TOS 28 l.198 ; CRB 024 l.58-75)', (coeur) => {
  type Portee = Pick<Extract<GameOp, { op: 'testMod' }>, 'characteristic'>;
  const cat = CATALOGUES[coeur];
  const lu = ({ success, sl }: Issue): Issue => ({ success, sl });
  const subir = (c: Combatant, portee: Portee | null) => {
    if (portee) applyOps(c, [{ op: 'testMod', amount: -4, unite: 'dr', ...portee }], { auteurId: null, idNeuf: idsDeTest, label: 'Volonté effilochée', defaultDurationRounds: 60, now: 0, catalogue: cat });
  };
  /** Un héros et son adversaire, à 60 partout, dont `qui` subit −4 DR de portée `portee`. */
  const combat = (qui: 'H' | 'E', portee: Portee | null, desFixes = true) => {
    const banc = ouvrirLeBanc({ catalogue: cat, desFixes, cadence: 'manuel' });
    const pions = heroFaceAUnEnnemi(banc, testScene());
    for (const c of [pions.H, pions.E]) Object.assign(c, { talents: [], traits: [], activeEffects: [], characteristics: { ...c.characteristics, agilite: 60, 'capacite-de-combat': 60, 'force-mentale': 60 } });
    pions.E.skills = [];
    subir(pions[qui], portee);
    return { banc, ...pions };
  };
  type Joue = (portee: Portee | null, leve?: true) => Issue;
  /** Le dé de l'étape courante, ou de sa rangée `rangee`, tombé sur 23, ses malus levés d'abord quand `leve` ; chacun compte les DR de sa ligne. */
  const lancer = (banc: Banc, rangee?: string, leve?: true): Issue => {
    const flux = rangee ? 'cascadeEnBande' : 'cascade';
    const courante = () => {
      const { participants, cursor } = banc.getState().pendingCascade!;
      return rangee ? participants[cursor].participants!.find((r) => r.id === rangee)! : participants[cursor];
    };
    const { id, actorId } = { actorId: rangee, ...courante() };
    if (leve) {
      const jeteur = porteurParId(banc.getState(), actorId!)!;
      jeteur.talents = [...jeteur.talents, { talentId: 'sans-malus', times: 1 }];
      expect(fermeturesDuFlux(banc.getState(), flux, id).jouerSansMalus, 'la levée s’offre').toBeNull();
      banc.getState().jetJouerSansMalus(flux, id);
    }
    imposerLesD100(23, 23);
    banc.getState().jetLancer(flux, id);
    const { result, target, modsDR = [] } = courante();
    if (!estJete(result)) throw new Error('étape sans jet');
    if (!leve) expect(result.drComptes ?? 0, 'la ligne et son dé').toBe(modsDR.reduce((n, l) => n + l.dr, 0));
    return { success: coeur === '4e' ? result.roll <= target! : result.sl >= 0, sl: result.sl };
  };
  /** Le souffle de `de` sur `sur`, son jet figé réussi : la défense naît avec lui. */
  const souffler = (banc: Banc, de: Combatant, sur: Combatant): void => {
    de.traits = [{ id: 'souffle', value: 14, arg: 'feu' }];
    const { def, indice } = creatureAttacks(de.traits, cat).find((a) => a.kind === 'souffle')!;
    resolveManeuver(banc.getState, banc.setState, PASSE, de, def, indice, evaluateTest(31, cibleDuTest(50)), 0, sur);
  };
  /** Le jet que le journal dit de `nom`, qu'aucune fenêtre n'a montré. */
  const jetDit = (entrees: readonly EntreeDuJournal[], { label }: Combatant): Issue => {
    const camps = entrees.flatMap((e) => (e.sorte === 'jet' ? [e.camp] : e.sorte === 'opposition' ? [e.attaquant, e.defenseur] : [])).filter(({ nom }) => nom === label);
    expect(camps).toHaveLength(1);
    return { success: camps[0].roll <= camps[0].cible, sl: camps[0].dr! };
  };
  const SITES_DU_DE: Record<string, [NonNullable<Portee['characteristic']>, Joue]> = {
    'Test sans fenêtre': ['force-mentale', (portee) => {
      const { banc, E } = combat('E', portee);
      imposerLesD100(23);
      const epreuve = testFlow({ skill: { id: 'calme' }, difficulty: 'intermediaire', label: 'Épreuve' }, EMPTY_FLOW, EMPTY_FLOW);
      return jetDit(resolveInlineFlowTest(E, E, epreuve, { label: 'Épreuve', auteurId: null, idNeuf: idsDeTest, now: 0, catalogue: cat }, banc.getState), E);
    }],
    'défense d’une manœuvre sans fenêtre': ['agilite', (portee) => {
      const { banc, H, E } = combat('E', portee);
      imposerLesD100(23, 23, 23, 23);
      const avant = banc.getState().battle!.log.length;
      souffler(banc, H, E);
      return jetDit(banc.getState().battle!.log.slice(avant).map(({ entree }) => entree), E);
    }],
    'résistance à un Sort': ['force-mentale', (portee) => {
      const { banc, H, E } = combat('E', portee);
      const spellId = coeur === '4e' ? 'fauche-demon' : 'facon-d-ame';
      H.spells = [spellId];
      E.groups = ['demon'];
      mettreLeMJ(banc);
      validerLeSortOppose(banc, H.id, E.id, { cast: true, roll: 30, target: 70, sl: drFixe(1), base: castingBaseValue(H, incantationArcane()), isCritical: false, isFumble: false } as never, spellId);
      return lancer(banc, E.id);
    }],
    soin: ['intelligence', (portee, leve) => {
      const h = porteur(0, { items: [{ uid: 'b', label: 'Bandage', trappingId: 'bandages', kind: 'misc', enc: 0, equipped: false, qualities: [] }] });
      subir(h, portee);
      const banc = banqueAvec([h, combattantDeTest({ camp: 'groupe', id: 'patient', wounds: blessuresDeBase(24, 2) })], coeur, true);
      banc.getState().ouvrirLeMedecin('patient');
      etapeDuSoinDe(banc);
      return lancer(banc, undefined, leve);
    }],
    'Chanson de marin': ['sociabilite', (portee, leve) => {
      const { banc, H } = combat('H', portee);
      Object.assign(H, { characteristics: { ...H.characteristics, sociabilite: 60 }, skills: [{ ...TEST_DE_CHANSON.skill, advances: 1, characteristic: 'sociabilite' }], talents: [{ talentId: 'chanson-de-marin', spec: 'tous-a-la-vigie', times: 1 }] });
      ouvrirLaChanson(banc.getState, banc.setState, combattantDeTest({ id: 'navire', camp: 'neutre', bodyShape: 'vehicule', creatureId: 'cogue', crewIds: [H.id] }), 'tous-a-la-vigie');
      return lancer(banc, undefined, leve);
    }],
    'rôle d’équipage': ['initiative', (portee) => {
      const h = porteur(0, { characteristics: { initiative: 43 } });
      subir(h, portee);
      const banc = banqueAvec([h], coeur);
      const rangee = rangeeDuRole(banc.getState, h, 'vigie');
      const result = rollBatchParticipant(rangee, deFixe(23), undefined, cat);
      expect(result.drComptes ?? 0, 'la ligne et son dé').toBe(rangee.modsDR?.reduce((n, l) => n + l.dr, 0) ?? 0);
      return lu(result);
    }],
    'Test tiré en secret': ['force-mentale', (portee) => {
      const h = porteur(0, { characteristics: { 'force-mentale': 43 } });
      subir(h, portee);
      banqueAvec([h], coeur);
      const { jet, cible } = enSecret(h, { skill: { id: 'calme' } }, 'intermediaire', cat);
      return lu(jeterLeDe(jet, 23, cible, undefined, undefined, cat));
    }],
    'défense d’une manœuvre en fenêtre': ['agilite', (portee, leve) => {
      const { banc, H, E } = combat('H', portee);
      H.skills = [...H.skills.filter(({ id }) => id !== 'esquive'), { id: 'esquive', characteristic: 'agilite', advances: 20 }];
      souffler(banc, E, H);
      return lancer(banc, undefined, leve);
    }],
    'porte enfoncée': ['capacite-de-combat', (portee, leve) => {
      const { banc, H } = combat('H', portee);
      banc.getState().enfoncerLaPorte({ label: 'Porte', doorBE: 0, doorB: 90, heroIds: [H.id] });
      return lancer(banc, H.id, leve);
    }],
    ...Object.fromEntries((regleDElanJoue('desengagementParAcrobaties', cat) ? ['esquive', 'acrobaties'] as const : ['esquive'] as const).map((voie): [string, [NonNullable<Portee['characteristic']>, Joue]] => [`désengagement par ${voie}`, ['agilite', (portee, leve) => {
      const { banc, H, E } = combat('H', portee);
      H.skills = [{ ...ACROBATIES, characteristic: 'agilite', advances: 1 }];
      H.engagedWith = [E.id]; E.engagedWith = [H.id];
      donnerUnTourNeuf(banc, H.id);
      banc.getState().rompreLEngagement();
      prendreLaVoie(banc.getState, voie);
      return lancer(banc, undefined, leve);
    }]])),
  };

  it.each(Object.keys(SITES_DU_DE))('%s : −4 DR de sa Caractéristique ou sans Caractéristique, rien d’une autre', (site) => {
    const [characteristic, joue] = SITES_DU_DE[site];
    const nu = joue(null);
    expect(nu.success, 'prémisse : le dé réussit sans l’effet').toBe(true);
    const sousLEffet = { success: coeur === '4e' || nu.sl >= 4, sl: nu.sl - 4 };
    expect([joue({ characteristic }), joue({}), joue({ characteristic: 'force' })]).toEqual([sousLEffet, sousLEffet, nu]);
  });

  it.each(['soin', 'Chanson de marin', 'défense d’une manœuvre en fenêtre', 'porte enfoncée', 'désengagement par acrobaties', 'désengagement par esquive'].filter((site) => SITES_DU_DE[site]))('%s : joué sans modificateur négatif, il ne perd plus ces DR (CRB 021 l.652)', (site) => {
    const [characteristic, joue] = SITES_DU_DE[site];
    expect(joue({ characteristic }, true)).toEqual(joue(null));
  });
});
