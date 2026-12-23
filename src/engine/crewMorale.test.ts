import { describe, it, expect } from 'vitest';
import { JET_DE_TEST } from './tests.testkit';
import {
  crewTestSuccess,
  facteursDuConstat,
  resolveCrewTest,
  payChoices,
  payChoiceCostBrass,
  isFreePayChoice,
  isPayChoice,
  freePayChoiceId,
  recommendedPayChoiceId,
  maladieFaitRage,
  scoreDuMoral,
} from './crewMorale';
import type { PorteurDeMaladies } from './disease';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { RNG } from './dice';
import { desEnSuite } from './dice.testkit';
import { fixtureText } from '../i18n/fixtureText';

const seq = (values: number[]): RNG => desEnSuite(values);
const source = { book: 'livre-de-moral-du-temoin', page: 1 };
const JAUGE = 'moral-du-temoin';

const facteur = (id: string, sign: -1 | 1, n: number) => ({ id, label: id, effect: { sign, dice: { n, sides: 10 } }, source });

const paies = [
  { facteur: { id: 'paie-genereuse' }, mul: 2 },
  { facteur: { id: 'paie-reguliere' }, mul: 1, recommandee: true },
  { facteur: { id: 'paie-chiche' }, mul: 0.5 },
  { facteur: { id: 'pas-de-paie' }, mul: 0 },
];
type DocumentDuMoral = NonNullable<LivreDeTest['crew-morale.json']>;
const documentDeMoral = {
  id: 'crew-morale', type: 'crew-morale', label: 'Moral du témoin', jauge: { id: JAUGE }, paies,
  circonstances: [
    { fait: 'maladie', facteur: { id: 'maladie-du-temoin' } },
    { fait: 'manqueDeBras', facteur: { id: 'bras-du-temoin' } },
  ],
} as unknown as DocumentDuMoral;

const catalogueDeMoral = (document: Partial<DocumentDuMoral> = {}, regles: LivreDeTest['regles'] = {}) => catalogueDeTest({
  'jauges.json': [{
    id: JAUGE, type: 'jauges', label: 'Moral du témoin', porteur: 'navire', base: 75, cadence: { n: 1, unite: 'semaine' }, source,
    facteurs: [facteur('paie-genereuse', 1, 2), facteur('paie-reguliere', 1, 1), facteur('paie-irreguliere', -1, 1), facteur('paie-chiche', -1, 2), facteur('pas-de-paie', -1, 3)],
  }] as unknown as LivreDeTest['jauges.json'],
  'crew-morale.json': { ...documentDeMoral, ...document },
  'reglesOptionnelles.json': [
    { type: 'reglesOptionnelles', id: 'equipage-zero-dr-succes', label: 'Succès d’équipage à zéro', group: 'Voyage',
      ref: 'MDG 14 l.13', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'mer-moral-maladie-contagieuse-a-bord', label: 'Maladie contagieuse à bord', group: 'Voyage',
      ref: 'MDG 14 l.172', kind: 'flag', default: true },
  ],
  regles,
});
const cat = catalogueDeMoral();

describe('le Moral d’équipage — la jauge que `crew-morale.json` désigne (MDG 14 l.141)', () => {
  it('un équipage neuf en vaut la base ; un navire, son score', () => {
    expect(scoreDuMoral(undefined, cat)).toBe(75);
    expect(scoreDuMoral({ [JAUGE]: { score: 40 }, autre: { score: 9 } }, cat)).toBe(40);
  });

  it('un constat du bord suscite les facteurs que la donnée lui lie, lui seul', () => {
    expect(facteursDuConstat((f) => f === 'maladie', cat)).toEqual(['maladie-du-temoin']);
    expect(facteursDuConstat(() => false, cat)).toEqual([]);
  });
});

describe('Choix de paie du Conseil de bord (#229) — `paies` EN DONNÉE (crew-morale.json)', () => {
  it('les choix sont les paies de la donnée, dans son ordre ; un autre facteur n’en est pas un', () => {
    expect(payChoices(cat).map((c) => c.factorId)).toEqual(['paie-genereuse', 'paie-reguliere', 'paie-chiche', 'pas-de-paie']);
    for (const c of payChoices(cat)) expect(isPayChoice(c.factorId, cat)).toBe(true);
    expect(isPayChoice('paie-irreguliere', cat)).toBe(false);
  });
  it('la paie recommandée et la paie gratuite viennent de la donnée', () => {
    expect(recommendedPayChoiceId(cat)).toBe('paie-reguliere');
    expect(freePayChoiceId(cat)).toBe('pas-de-paie');
    expect(['pas-de-paie', 'paie-chiche', 'inconnu'].map((id) => isFreePayChoice(id, cat))).toEqual([true, false, false]);
  });
  it('solde versée = barème × multiplicateur (généreuse ×2, régulière ×1, chiche ×½, pas-de-paie ×0)', () => {
    expect(payChoiceCostBrass(288, 'paie-genereuse', cat)).toBe(576);
    expect(payChoiceCostBrass(288, 'paie-reguliere', cat)).toBe(288);
    expect(payChoiceCostBrass(288, 'paie-chiche', cat)).toBe(144);
    expect(payChoiceCostBrass(288, 'pas-de-paie', cat)).toBe(0);
    expect(payChoiceCostBrass(288, 'inconnu', cat)).toBe(0);
  });
  it('éditer une paie en donnée change la solde versée ET la liste des choix offerts', () => {
    const plusDePaie = catalogueDeMoral({ paies: paies.map((p) => (p.facteur.id === 'paie-genereuse' ? { ...p, mul: 3 } : p)) as DocumentDuMoral['paies'] });
    const autresPaies = catalogueDeMoral({ paies: [...paies.filter((p) => p.facteur.id !== 'paie-chiche'), { facteur: { id: 'paie-irreguliere' }, mul: 0.75 }] as DocumentDuMoral['paies'] });
    expect([cat, plusDePaie, cat].map((c) => payChoiceCostBrass(288, 'paie-genereuse', c))).toEqual([576, 864, 576]);
    expect(isPayChoice('paie-chiche', autresPaies)).toBe(false);
    expect(payChoices(autresPaies).map((c) => c.factorId)).not.toContain('paie-chiche');
    expect(payChoiceCostBrass(288, 'paie-irreguliere', autresPaies)).toBe(216);
  });
});

describe('resolveCrewTest — Test d’équipage (somme des DR, rôle essentiel doublé, DR plats du navire)', () => {
  it('additionne les DR ; le rôle ESSENTIEL compte double', () => {
    const r = resolveCrewTest(
      [{ value: 60, jet: JET_DE_TEST, essential: true, label: 'Capitaine' }, { value: 50, jet: JET_DE_TEST, label: 'Marin' }],
      'intermediaire', seq([20, 30]),
    );
    expect(r.contributions[0].counted).toBe(r.contributions[0].sl * 2); // essentiel ×2
    expect(r.contributions[1].counted).toBe(r.contributions[1].sl);
    expect(r.baseTotal).toBe(r.contributions[0].counted + r.contributions[1].counted);
    expect(r.total).toBe(r.baseTotal);
  });

  it('les DR plats (`extraDR` : palier de Moral, Manque de bras…) s’ajoutent au total, jamais doublés', () => {
    const r = resolveCrewTest([{ value: 50, jet: JET_DE_TEST, essential: true, label: 'Timonier' }], 'intermediaire', seq([30]), -3);
    expect(r.total).toBe(r.baseTotal - 3);
  });
});

describe('#4243 — `maladieFaitRage` : maladie déclarée du collectif, hors règle des Personnages (MDG 14 l.172)', () => {
  const collectif = (phase: 'incubation' | 'active'): PorteurDeMaladies => ({
    id: 'equipage', label: fixtureText("l'équipage"), kind: 'heros', diseases: [{ id: 'scorbut', symptoms: [], phase, minutesLeft: 1, durationMinutes: 1 }],
  });

  it('maladie DÉCLARÉE du collectif → vrai, règle `mer-moral-maladie-contagieuse-a-bord` désactivée comprise', () => {
    const sansContagion = catalogueDeMoral({}, { 'mer-moral-maladie-contagieuse-a-bord': false });
    expect(maladieFaitRage([], collectif('active'), sansContagion)).toBe(true);
  });

  it('collectif en incubation, ou absent → faux', () => {
    expect(maladieFaitRage([], collectif('incubation'), cat)).toBe(false);
    expect(maladieFaitRage([], undefined, cat)).toBe(false);
  });
});

it('le succès à zéro DR suit le catalogue passé (MDG 14 l.13)', () => {
  const b = catalogueDeMoral({}, { 'equipage-zero-dr-succes': true });
  expect([cat, b, cat].map((courant) => crewTestSuccess(0, courant))).toEqual([false, true, false]);
});
