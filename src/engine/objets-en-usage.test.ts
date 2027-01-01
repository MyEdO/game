/**
 * Ce qu'un objet en usage impose aux Tests d'autrui (Compétence, contexte, milieu), ce qu'il prête aux siens, et ce que
 * sa consommation pose pour le jour ou pour une heure. ADE II 21 l.492-503
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MINUTES_PER_DAY } from './clock';
import { combattantDeTest } from './combattantDeTest.testkit';
import { combatTestPenalty } from './porteeDUnTest';
import { sujetDeContraction } from './disease';
import { idsDeTest } from './idsDeTest.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { recomputeLoadout } from './items/armesDuPorteur';
import { seMetEnUsage } from './items/port';
import { trappingDuCatalogue } from './items/naissance';
import { applyOps } from './ops';
import { incomingAttackLines, incomingTestLines } from './ops/passifs';
import { eviterLePremier } from './premierEvite';
import { testValue } from './skills';
import { montantDe, type Combatant } from './types';
import { poserLInventaire } from './items/pose';
import { MALADIES_DE_TEST } from './maladie.testkit';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
const source = { book: 'livre-du-banc', page: 1 };
const objet = (id: string, champs: Partial<Pick<Objet, 'passive' | 'effects'>>): Objet => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, ...champs,
});
const cat = catalogueAvec({
  'maladies.json': MALADIES_DE_TEST,
  'trappings.json': [
    objet('manteau', { passive: [
      { op: 'incomingAttackMod', mode: 'distance', amount: -20, environments: ['rural', 'sauvage'] },
      { op: 'incomingTestMod', skills: [{ id: 'perception' }], amount: -20, environments: ['rural', 'sauvage'] },
    ] }),
    objet('faux', { passive: [{ op: 'incomingTestMod', skills: [{ id: 'perception' }], amount: -30, contexte: 'document' }] }),
    objet('semelles', { passive: [{ op: 'incomingTestMod', skills: [{ id: 'pistage' }], amount: -20 }] }),
    objet('viole', { passive: [{ op: 'skillMod', skill: { id: 'musicien', spec: 'luth' }, mod: 10 }] }),
    objet('faience', { passive: [{ op: 'testMod', amount: 10, skills: [{ id: 'resistance' }], contexte: 'contraction' }] }),
    objet('coupe', { effects: [{ trigger: 'onKill', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'effetDurable', effet: 'sang-frais', durationHours: 1 }] } } }] }),
    objet('caillou', {}),
  ],
});
const recevoir = (id: string) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
function porteur(...ids: string[]): Combatant {
  const c = combattantDeTest({ id: 'h', label: 'Hans', camp: 'groupe', skills: [{ id: 'musicien', spec: 'luth', characteristic: 'dexterite', advances: 10 }, { id: 'musicien', spec: 'harpe', characteristic: 'dexterite', advances: 10 }] });
  poserLInventaire(c, ids.map((id) => ({ ...recevoir(id), uid: id, equipped: true })));
  recomputeLoadout(c, cat);
  return c;
}
const somme = (lignes: Parameters<typeof montantDe>[0][]): number => lignes.reduce((n, l) => n + montantDe(l), 0);

describe('l’attaque subie par le porteur, selon le milieu (ADE II 21 l.502)', () => {
  const subie = (canal: 'melee' | 'distance', milieu?: 'rural' | 'urbain') => somme(incomingAttackLines(porteur('manteau'), canal, milieu ? { milieu } : {}, cat));
  it('−20 au tir en milieu rural, rien en ville, au corps à corps ni hors de tout milieu', () => {
    expect([subie('distance', 'rural'), subie('distance', 'urbain'), subie('distance'), subie('melee', 'rural')]).toEqual([-20, 0, 0, 0]);
  });
});

describe('le Test opposé au porteur (ADE II 21 l.496, l.499, l.502)', () => {
  const subi = (id: string, ...[sujet, milieu]: [Parameters<typeof incomingTestLines>[1], Parameters<typeof incomingTestLines>[2]?]) =>
    somme(incomingTestLines(porteur(id), sujet, milieu, cat).surLaCible);
  it.each([
    ['le milieu nommé', 'manteau', { skill: { id: 'perception' } }, 'sauvage', -20],
    ['un autre milieu', 'manteau', { skill: { id: 'perception' } }, 'urbain', 0],
    ['le contexte nommé', 'faux', { skill: { id: 'perception' }, contexte: 'document' }, undefined, -30],
    ['hors du contexte', 'faux', { skill: { id: 'perception' } }, undefined, 0],
    ['la Compétence nommée', 'semelles', { skill: { id: 'pistage' } }, undefined, -20],
    ['une autre Compétence', 'semelles', { skill: { id: 'perception' } }, undefined, 0],
  ] as const)('%s', (_, id, sujet, milieu, attendu) => {
    expect(subi(id, sujet, milieu)).toBe(attendu);
  });
});

it('le bonus de Compétence ne vaut que pour la spécialisation nommée (ADE II 21 l.494)', () => {
  const gain = (spec: string) => testValue(porteur('viole'), { skill: { id: 'musicien', spec } }, undefined, cat) - testValue(porteur(), { skill: { id: 'musicien', spec } }, undefined, cat);
  expect([gain('luth'), gain('harpe')]).toEqual([10, 0]);
});

it('le bonus contre l’attrape d’une maladie ne vaut que pour elle (ADE II 21 l.492)', () => {
  const c = porteur('faience');
  const { contexte } = sujetDeContraction('infection-de-test', cat);
  expect([combatTestPenalty(c, { skill: { id: 'resistance' }, contexte }, cat), combatTestPenalty(c, { skill: { id: 'resistance' } }, cat)]).toEqual([10, 0]);
});

it('se met en usage l’objet à passif ou à effet, pas les autres, ni celui dont l’effet joue sans usage', () => {
  expect(['manteau', 'coupe', 'caillou', 'malepierre-brute'].map((id) => seMetEnUsage(recevoir(id), trappingDuCatalogue(cat), cat))).toEqual([true, true, false, false]);
});

describe('ce que pose la boisson (ADE II 21 l.501)', () => {
  const MIDI = 3 * MINUTES_PER_DAY + 12 * 60;
  const boire = (c: Combatant, op: Parameters<typeof applyOps>[1][number]) => applyOps(c, [op], { idNeuf: idsDeTest, now: MIDI, catalogue: cat, auteurId: null });
  it('la première Blessure critique du jour s’évite jusqu’à minuit, une fois', () => {
    const c = porteur();
    boire(c, { op: 'premierEvite', quoi: 'blessureCritique', periode: 'jour' });
    expect(c.activeEffects!.map((e) => e.duration)).toEqual([{ scale: 'clock', until: 4 * MINUTES_PER_DAY }]);
    expect([1, 2].map(() => eviterLePremier(c, { quoi: 'blessureCritique' }, cat))).toEqual([true, false]);
  });
  it('un effet durable en heures finit à l’horloge', () => {
    const c = porteur();
    boire(c, { op: 'effetDurable', effet: 'sang-frais', durationHours: 1 });
    expect(c.activeEffects!.map((e) => [e.effectId, e.duration])).toEqual([['sang-frais', { scale: 'clock', until: MIDI + 60 }]]);
  });
});
