/**
 * `consumeReverseToken` (LDB 23 l.209/218 — Entraînement au Combat / Observer une cible) : jeton
 * d'inversion de Test CONSOMMABLE « pour votre prochaine aventure », posé par l'op `grantReverseToken`
 * (`ActiveEffect.reverseToken`, `duration:{scale:'adventure'}`).
 */
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { avantageDuTest, consumeReverseToken, reverseAvailable } from './reverseToken';
import { applyOps } from './ops';
import type { Combatant } from './types';
import { desDuTest } from './dice.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { finDEffet } from './conditions';
import type { Applique } from './faits';
import { cibleDuTest } from './tests';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { getTestPolicy } from './testPolicy';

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
    expect(avantageDuTest(c, RAGOT, 71, cibleDuTest(50), CAT)).toEqual({ roll: 17, dr: 0, solde: 1, consommes: [{ porteur: c, effet: c.activeEffects![0] }] });
  });
});

describe('l’inversion cessible à un allié (Lustria 88 l.60)', () => {
  const RENCONTRE = { characteristic: 'force', contexte: 'rencontreDExpedition' } as const;
  const patrouilleur = (cat: typeof CAT, cessible = true): Combatant => {
    const c = combattantDeTest({ id: 'patrouilleur' });
    applyOps(c, [{ op: 'grantReverseToken', contexte: 'rencontreDExpedition', ...(cessible ? { cessible: true } : {}) }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: cat, label: 'Patrouille' });
    return c;
  };
  const testeur = () => combattantDeTest({ id: 'testeur' });

  it('sert le Test d’un compagnon et quitte son porteur ; hors de son contexte, d’un mort ou non cessible, elle ne sert pas', () => {
    const porteur = patrouilleur(CAT);
    const offerte = (q: object, siens: Combatant[]) => reverseAvailable(testeur(), { ...RENCONTRE, ...q, allies: () => siens }, 71, cibleDuTest(50), undefined, undefined, CAT);
    expect([offerte({}, [porteur]), offerte({ contexte: undefined }, [porteur]), offerte({}, [{ ...porteur, dead: true }]), offerte({}, [patrouilleur(CAT, false)])]).toEqual([true, false, false, false]);
    expect(consumeReverseToken(testeur(), { ...RENCONTRE, allies: () => [porteur] }, [], CAT)).toBe(true);
    expect(porteur.activeEffects).toEqual([]);
  });

  it('au 5e, inverser est l’Avantage du jet : l’inversion s’engage d’office quand elle sauve le Test, jamais autrement (CRB 024 l.50-54)', () => {
    const cat = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
    const porteur = patrouilleur(cat);
    const jouer = (roll: number) => avantageDuTest(testeur(), { ...RENCONTRE, allies: () => [porteur] }, roll, cibleDuTest(50, undefined, 0, getTestPolicy(cat)), cat);
    expect([jouer(41), jouer(88)], 'réussi, ou raté dans les deux sens').toEqual([null, null]);
    expect(jouer(71)).toEqual({ roll: 17, dr: 0, solde: 1, consommes: [{ porteur, effet: porteur.activeEffects![0] }] });
  });

  it('au 5e, une inversion illimitée compte parmi les sources d’Avantage', () => {
    const cat = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
    const c = testeur();
    applyOps(c, [{ op: 'grantReverseToken', characteristic: 'force', illimite: true }], { auteurId: null, idNeuf: idsDeTest, rng: desDuTest, catalogue: cat, label: 'Communion' });
    const jouer = (roll: number) => avantageDuTest(c, RENCONTRE, roll, cibleDuTest(50, undefined, 0, getTestPolicy(cat)), cat);
    expect(jouer(71)).toEqual({ roll: 17, dr: 0, solde: 1, consommes: [] });
    expect(jouer(55)).toMatchObject({ solde: 1, consommes: [] });
  });

  it('au 5e, le DR que le porteur apporte décide de l’engagement (CRB 024 l.50-63)', () => {
    const cat = composer(LIVRE_D_EXPOSITION, { coeur: '5e', regles: {} });
    const porteur = patrouilleur(cat);
    const jouer = (roll: number, dr: number) => avantageDuTest(testeur(), { ...RENCONTRE, allies: () => [porteur] }, roll, cibleDuTest(50, undefined, 0, getTestPolicy(cat)), cat, dr);
    expect(jouer(61, 0)?.consommes, 'raté sans lui : l’inversion sauve').toHaveLength(1);
    expect(jouer(61, 2), 'réussi grâce à lui : l’inversion reste').toBeNull();
    expect(jouer(71, -5), 'perdu dans les deux sens : l’inversion reste').toBeNull();
  });
});
