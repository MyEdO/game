import { describe, it, expect } from 'vitest';
import { JET_DE_TEST } from './tests.testkit';
import {
  moraleBase,
  crewTestSuccess,
  type MoraleBand,
  type MoraleFactor,
  moraleBand,
  recalcMorale,
  resolveCrewTest,
  payChoices,
  payChoiceCostBrass,
  isPayChoice,
  findMoraleFactor,
  maladieFaitRage,
} from './crewMorale';
import type { PorteurDeMaladies } from './disease';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { makeRNG, type RNG } from './dice';
import { desEnSuite } from './dice.testkit';
import { fixtureText } from '../i18n/fixtureText';

const seq = (values: number[]): RNG => desEnSuite(values);
const source = { book: 'livre-de-moral-du-temoin', page: 1 };

const facteur = (id: string, sign: -1 | 1, n: number, wageMul?: number): MoraleFactor =>
  ({ id, label: id, effect: { sign, dice: { n, sides: 10 } }, wageMul, source });

const facteurInitial = [
  facteur('paie-genereuse', 1, 2, 2),
  facteur('capitaine-competent', 1, 2),
  { ...facteur('paie-reguliere', 1, 1, 1), recommendedPay: true },
  facteur('paie-irreguliere', -1, 1),
  facteur('capitaine-lache', -1, 2),
  facteur('paie-chiche', -1, 2, 0.5),
  facteur('pas-de-paie', -1, 3, 0),
];

const bande = (id: string, min: number | null, max: number | null, captainCmdDR: number, crewTestDR: number, desertionRoll?: number): MoraleBand =>
  ({ id, min, max, captainCmdDR, crewTestDR, desertionRoll, label: id, desc: id, source });

const documentDeMoral = {
  id: 'moral-du-temoin', type: 'crew-morale', label: 'Moral du témoin', base: 75, source,
  factors: facteurInitial,
  bands: [
    bande('mene-de-main-de-maitre', 101, null, 2, 1),
    bande('excellent-equipage', 76, 100, 1, 0),
    bande('equipage-satisfait', 51, 75, 0, 0, 4),
    bande('canailles', null, 50, -1, -1, 16),
  ],
} satisfies NonNullable<LivreDeTest['crew-morale.json']>;

const catalogueDeMoral = (
  document: NonNullable<LivreDeTest['crew-morale.json']> = documentDeMoral,
  regles: LivreDeTest['regles'] = {},
) => catalogueDeTest({
  'crew-morale.json': document,
  'reglesOptionnelles.json': [
    { type: 'reglesOptionnelles', id: 'equipage-zero-dr-succes', label: 'Succès d’équipage à zéro', group: 'Voyage',
      ref: 'MDG 14 l.13', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'mer-moral-maladie-contagieuse-a-bord', label: 'Maladie contagieuse à bord', group: 'Voyage',
      ref: 'MDG 14 l.172', kind: 'flag', default: true },
  ],
  regles,
});
const cat = catalogueDeMoral();

/**
 * MORAL d'équipage (MDG 14) — système PROPRE à la Mer des Griffes (aucun équivalent LDB/AA). Le code
 * est générique ; la donnée (facteurs + bandes) vit dans `crew-morale.json`. Les « Tests d'équipage »
 * réutilisent la primitive de Soutien (testée ailleurs) — on ne teste ici que le Moral.
 */
describe('Moral d’équipage — données verbatim + recalcul hebdomadaire', () => {
  it('débute à 75 (nouveau capitaine / nouvel équipage)', () => {
    expect(moraleBase(cat)).toBe(75);
  });

  it('chaque facteur porte id stable, libellé et effet ; 4 bandes contiguës couvrant tout le spectre', () => {
    expect(documentDeMoral.factors.length).toBeGreaterThan(0);
    for (const f of documentDeMoral.factors) expect(findMoraleFactor(f.id, cat)).toEqual(f);
    expect(new Set([30, 60, 80, 120].map((score) => moraleBand(score, cat).id)).size).toBe(4);
  });

  it('bandes d’EFFET (DR + désertion) classées par score', () => {
    expect(moraleBand(120, cat).id).toBe('mene-de-main-de-maitre'); // 101+ : Cmd +2 DR, équipage +1 DR
    expect(moraleBand(120, cat)).toMatchObject({ captainCmdDR: 2, crewTestDR: 1 });
    expect(moraleBand(80, cat).id).toBe('excellent-equipage'); // 76-100 : Cmd +1 DR
    expect(moraleBand(80, cat)).toMatchObject({ captainCmdDR: 1, crewTestDR: 0 });
    expect(moraleBand(60, cat).id).toBe('equipage-satisfait'); // 51-75 : désertion sur 04-
    expect(moraleBand(60, cat).desertionRoll).toBe(4);
    expect(moraleBand(30, cat).id).toBe('canailles'); // 50- : Cmd/équipage -1 DR, désertion sur 16-
    expect(moraleBand(30, cat)).toMatchObject({ captainCmdDR: -1, crewTestDR: -1, desertionRoll: 16 });
  });

  it('recalcul hebdo : les facteurs ACTIFS montent/descendent le Moral (dés signés, déterministe)', () => {
    // « Pas de paie » (−3d10) + « capitaine lâche » (−2d10) font dégringoler le Moral.
    const down = recalcMorale(75, ['pas-de-paie', 'capitaine-lache'], makeRNG(1), cat);
    expect(down.delta).toBeLessThan(0);
    expect(down.score).toBe(75 + down.delta);
    expect(down.rolls.map((r) => r.id)).toEqual(['pas-de-paie', 'capitaine-lache']);
    // « Paie généreuse » (+2d10) + « capitaine compétent » (+2d10) le font remonter.
    const up = recalcMorale(50, ['paie-genereuse', 'capitaine-competent'], makeRNG(1), cat);
    expect(up.delta).toBeGreaterThan(0);
    expect(up.score).toBe(50 + up.delta);
  });

  it('un id de facteur inconnu est ignoré (pas de NaN, pas de plantage)', () => {
    const r = recalcMorale(75, ['inexistant'], makeRNG(1), cat);
    expect(r.delta).toBe(0);
    expect(r.score).toBe(75);
    expect(r.rolls).toEqual([]);
  });

  it('borne basse : un score très négatif retombe sur « canailles » (findTableEntry)', () => {
    expect(moraleBand(-200, cat).id).toBe('canailles');
    expect(moraleBand(50, cat).id).toBe('canailles'); // 50 = borne haute de la bande basse
    expect(moraleBand(51, cat).id).toBe('equipage-satisfait');
  });
});

describe('Choix de paie du Conseil de bord (#229) — barème `wageMul` EN DONNÉE (crew-morale.json)', () => {
  it('les choix sont les facteurs de Moral portant un `wageMul` (par id)', () => {
    expect(payChoices(cat).map((c) => c.factorId)).toEqual(expect.arrayContaining(['paie-genereuse', 'paie-reguliere', 'paie-chiche', 'pas-de-paie']));
    for (const c of payChoices(cat)) { expect(findMoraleFactor(c.factorId, cat)).toBeTruthy(); expect(isPayChoice(c.factorId, cat)).toBe(true); }
    expect(isPayChoice('paie-irreguliere', cat)).toBe(false); // facteur circonstanciel (régularité subie), PAS un montant choisi
  });
  it('solde versée = barème × multiplicateur (généreuse ×2, régulière ×1, chiche ×½, pas-de-paie ×0)', () => {
    expect(payChoiceCostBrass(288, 'paie-genereuse', cat)).toBe(576);
    expect(payChoiceCostBrass(288, 'paie-reguliere', cat)).toBe(288);
    expect(payChoiceCostBrass(288, 'paie-chiche', cat)).toBe(144);
    expect(payChoiceCostBrass(288, 'pas-de-paie', cat)).toBe(0);
    expect(payChoiceCostBrass(288, 'inconnu', cat)).toBe(0);
  });
  // CÂBLAGE : le barème vit dans crew-morale.json (éditable au Codex, catégorie `crewMoraleFactors`).
  it('éditer `wageMul` en donnée change la solde versée ET la liste des choix offerts', () => {
    const remplace = (id: string, wageMul: number | undefined) => catalogueDeMoral({
      ...documentDeMoral,
      factors: facteurInitial.map((f) => f.id === id ? { ...f, wageMul } : f),
    });
    const plusDePaie = remplace('paie-genereuse', 3);
    const sansPaieChiche = remplace('paie-chiche', undefined);
    const paieIrreguliere = remplace('paie-irreguliere', 0.75);
    expect([cat, plusDePaie, cat].map((c) => payChoiceCostBrass(288, 'paie-genereuse', c))).toEqual([576, 864, 576]);
    expect(isPayChoice('paie-chiche', sansPaieChiche)).toBe(false);
    expect(payChoices(sansPaieChiche).map((c) => c.factorId)).not.toContain('paie-chiche');
    expect(isPayChoice('paie-irreguliere', paieIrreguliere)).toBe(true);
    expect(payChoiceCostBrass(288, 'paie-irreguliere', paieIrreguliere)).toBe(216);
  });
  it('recalcMorale expose un jet PAR facteur (procès-verbal du conseil)', () => {
    const r = recalcMorale(75, ['paie-chiche'], makeRNG(1), cat);
    expect(r.rolls).toHaveLength(1);
    expect(r.rolls[0]).toMatchObject({ id: 'paie-chiche' });
    expect(r.rolls[0].rolled).toBe(r.delta);
  });
});

describe('resolveCrewTest — Test d’équipage (somme des DR, rôle essentiel doublé, DR de Moral)', () => {
  it('additionne les DR ; le rôle ESSENTIEL compte double ; le DR de Moral s’applique au total', () => {
    const r = resolveCrewTest(
      [{ value: 60, jet: JET_DE_TEST, essential: true, label: 'Capitaine' }, { value: 50, jet: JET_DE_TEST, label: 'Marin' }],
      'intermediaire', 80, seq([20, 30]), 0, cat, // band 76-100 → crewTestDR 0
    );
    expect(r.contributions[0].counted).toBe(r.contributions[0].sl * 2); // essentiel ×2
    expect(r.contributions[1].counted).toBe(r.contributions[1].sl);
    expect(r.baseTotal).toBe(r.contributions[0].counted + r.contributions[1].counted);
    expect(r.moraleDR).toBe(0);
    expect(r.total).toBe(r.baseTotal);
  });

  it('un Moral bas (« canailles ») applique -1 DR au total ; extraDR (Manque de bras) s’ajoute', () => {
    const r = resolveCrewTest([{ value: 50, jet: JET_DE_TEST, label: 'Timonier' }], 'intermediaire', 30, seq([30]), -2, cat); // band ≤50 → -1 DR
    expect(r.moraleDR).toBe(-1);
    expect(r.total).toBe(r.baseTotal - 1 - 2);
  });
});

describe('#4243 — `maladieFaitRage` : maladie déclarée du collectif, hors règle des Personnages (MDG 14 l.172)', () => {
  const collectif = (phase: 'incubation' | 'active'): PorteurDeMaladies => ({
    id: 'equipage', label: fixtureText("l'équipage"), kind: 'heros', diseases: [{ id: 'scorbut', symptoms: [], phase, minutesLeft: 1, durationMinutes: 1 }],
  });

  it('maladie DÉCLARÉE du collectif → vrai, règle `mer-moral-maladie-contagieuse-a-bord` désactivée comprise', () => {
    const sansContagion = catalogueDeMoral(documentDeMoral, { 'mer-moral-maladie-contagieuse-a-bord': false });
    expect(maladieFaitRage([], collectif('active'), sansContagion)).toBe(true);
  });

  it('collectif en incubation, ou absent → faux', () => {
    expect(maladieFaitRage([], collectif('incubation'), cat)).toBe(false);
    expect(maladieFaitRage([], undefined, cat)).toBe(false);
  });
});

it('la bande de Moral et le succès à zéro DR suivent le catalogue passé', () => {
  const b = catalogueDeMoral({
    ...documentDeMoral,
    base: 80,
    bands: documentDeMoral.bands.map((rangee) => rangee.id === 'excellent-equipage' ? { ...rangee, crewTestDR: 3 } : rangee),
  }, { 'equipage-zero-dr-succes': true });
  const resultats = [cat, b, cat].map((courant) => ({
    base: moraleBase(courant), dr: resolveCrewTest([], 'intermediaire', 80, seq([]), 0, courant).total,
    succes: crewTestSuccess(0, courant),
  }));
  expect(resultats).toEqual([
    { base: 75, dr: 0, succes: false },
    { base: 80, dr: 3, succes: true },
    { base: 75, dr: 0, succes: false },
  ]);
});
