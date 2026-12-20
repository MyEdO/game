/**
 * `consumeReverseToken` (LDB 23 l.209/218 — Entraînement au Combat / Observer une cible) : jeton
 * d'inversion de Test CONSOMMABLE « pour votre prochaine aventure », posé par l'op `grantReverseToken`
 * (`ActiveEffect.reverseToken`, `duration:{scale:'adventure'}`).
 */
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { avantageDuTest, consumeReverseToken } from './reverseToken';
import { applyOps } from './ops';
import type { Combatant } from './types';
import { desDuTest } from './dice.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { finDEffet } from './conditions';
import type { Applique } from './faits';
import { cibleDuTest } from './tests';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const CAT = catalogueDeTest({ 'reglesOptionnelles.json': REGLES_DES_FLUX });

const mk = (): Combatant => combattantDeTest({ label: 'X' });

describe('consumeReverseToken (LDB 23 l.209/218)', () => {
  it('0 excédent : sans jeton, rien à consommer', () => {
    expect(consumeReverseToken(mk(), { skill: { id: 'corps-a-corps' } }, [], CAT)).toBe(false);
  });

  it('cas nominal : jeton scopé à une Compétence — consommé UNE fois, puis épuisé', () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'corps-a-corps' }}], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Entraînement au Combat' });
    expect(consumeReverseToken(c, { skill: { id: 'corps-a-corps' } }, [], CAT)).toBe(true);
    expect(consumeReverseToken(c, { skill: { id: 'corps-a-corps' } }, [], CAT)).toBe(false); // épuisé
  });

  it("scope : ne couvre pas une AUTRE Compétence que celle du jeton", () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'corps-a-corps' }}], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Entraînement au Combat' });
    expect(consumeReverseToken(c, { skill: { id: 'projectiles' } }, [], CAT)).toBe(false);
    expect(consumeReverseToken(c, { skill: { id: 'corps-a-corps' } }, [], CAT)).toBe(true); // toujours là
  });

  it("jeton SANS `skill` (Observer une cible, l.218) : couvre tout Test", () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Observer une cible' });
    expect(consumeReverseToken(c, { skill: { id: 'ragot' } }, [], CAT)).toBe(true);
  });

  it('le jeton consommé dit sa fin au recueil (LDB 23 l.209 ; #6994)', () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'corps-a-corps' }}], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Entraînement au Combat' });
    const recueil: Applique = [];
    consumeReverseToken(c, { skill: { id: 'corps-a-corps' } }, recueil, CAT);
    expect(recueil).toEqual([finDEffet(c, { label: 'Entraînement au Combat' })]);
  });

  it("expiration adventure : posé avec `duration:{scale:'adventure'}` (purgé à l'interlude suivant)", () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'corps-a-corps' }}], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Entraînement au Combat' });
    expect(c.activeEffects?.[0].duration).toEqual({ scale: 'adventure' });
  });
});

/** L'Avantage et le Désavantage de Test, sources posées par `grantReverseToken` à `sens` (CRB 024 l.50-54). */
describe('avantageDuTest (CRB 024 l.50-54)', () => {
  const RAGOT = { skill: { id: 'ragot' } } as const;
  const avec = (...sens: ('avantage' | 'desavantage')[]): Combatant => {
    const c = mk();
    for (const s of sens) applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'ragot' }, sens: s, illimite: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Source' });
    return c;
  };

  it('Avantage : les chiffres s’inversent quand l’issue s’améliore (71 → 17), jamais sinon (12 reste 12)', () => {
    expect(avantageDuTest(avec('avantage'), RAGOT, 71, cibleDuTest(50), CAT)).toEqual({ roll: 17, dr: 0, solde: 1, consommes: [] });
    expect(avantageDuTest(avec('avantage'), RAGOT, 12, cibleDuTest(50), CAT)).toEqual({ roll: 12, dr: 0, solde: 1, consommes: [] });
  });

  it('Désavantage : les chiffres s’inversent quand l’issue empire (19 → 91), jamais sinon (91 reste 91)', () => {
    expect(avantageDuTest(avec('desavantage'), RAGOT, 19, cibleDuTest(50), CAT)).toEqual({ roll: 91, dr: 0, solde: -1, consommes: [] });
    expect(avantageDuTest(avec('desavantage'), RAGOT, 91, cibleDuTest(50), CAT)).toEqual({ roll: 91, dr: 0, solde: -1, consommes: [] });
  });

  it('Avantage et Désavantage s’annulent, source pour source', () => {
    expect(avantageDuTest(avec('avantage', 'desavantage'), RAGOT, 71, cibleDuTest(50), CAT)).toBeNull();
    expect(avantageDuTest(avec('avantage', 'avantage', 'desavantage'), RAGOT, 71, cibleDuTest(50), CAT)).toEqual({ roll: 17, dr: 0, solde: 1, consommes: [] });
  });

  it('chaque source après la première : +1 DR d’Avantage, −1 DR de Désavantage', () => {
    expect(avantageDuTest(avec('avantage', 'avantage', 'avantage'), RAGOT, 12, cibleDuTest(50), CAT)).toEqual({ roll: 12, dr: 2, solde: 3, consommes: [] });
    expect(avantageDuTest(avec('desavantage', 'desavantage'), RAGOT, 19, cibleDuTest(50), CAT)).toEqual({ roll: 91, dr: -1, solde: -2, consommes: [] });
  });

  it('portée : une source ne vaut que sur les Tests de sa Compétence, et pas l’inversion offerte au joueur', () => {
    expect(avantageDuTest(avec('avantage'), { skill: { id: 'charme' } }, 71, cibleDuTest(50), CAT)).toBeNull();
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'ragot' } }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Observer une cible' });
    expect(avantageDuTest(c, RAGOT, 71, cibleDuTest(50), CAT)).toBeNull();
  });

  it('une source d’intermède ne vaut qu’entre deux aventures, une source d’aventure que pendant l’aventure', () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', skill: { id: 'ragot' }, sens: 'avantage', illimite: true, entreDeuxAventures: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Festivities' });
    expect(avantageDuTest(c, { ...RAGOT, horsAventure: true }, 71, cibleDuTest(50), CAT)?.roll).toBe(17);
    expect(avantageDuTest(c, RAGOT, 71, cibleDuTest(50), CAT)).toBeNull();
    expect(avantageDuTest(avec('avantage'), { ...RAGOT, horsAventure: true }, 71, cibleDuTest(50), CAT)).toBeNull();
  });

  it('une source à usage unique n’est consommée que si elle a changé l’issue', () => {
    const c = mk();
    applyOps(c, [{ op: 'grantReverseToken', sens: 'avantage' }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: CAT, label: 'Grand Procession' });
    expect(avantageDuTest(c, RAGOT, 12, cibleDuTest(50), CAT)?.consommes, 'un 12 ne s’améliore pas : la source attend').toEqual([]);
    expect(avantageDuTest(c, RAGOT, 71, cibleDuTest(50), CAT)).toEqual({ roll: 17, dr: 0, solde: 1, consommes: [c.activeEffects![0]] });
  });
});
