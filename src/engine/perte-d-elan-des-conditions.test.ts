/**
 * L'élan perdu à la pose d'un État : à toute pose au cœur 4e (LDB 16 l.7) ; au cœur 5e, au seul pion gagné d'une
 * Condition du livre (CRB 042 l.7, l.15-29), mesuré par `faitsDesPoses`, et la réaction au gain d'un État
 * (`onConditionGained`) une fois par pose gagnée (CRB 021 l.518).
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { setConditionGainedHook, type ReactionALEtat } from './pionsDEtat';
import { poserLEtat } from './poseDesEtats';
import { combattantDeTest } from './combattantDeTest.testkit';
import { elanDe } from './elan';
import { elanFixe } from './elan.testkit';
import type { Coeur } from './modeleDeProgression';

const etat = (id: string, champs: object) => ({ id, type: 'etats' as const, label: id, desc: id, marqueCouleur: '#606060', ...champs });
const SURPRIS = 'surpris-de-fixture';
const SONNE = 'sonne-de-fixture';
const MARQUEUR = 'marqueur-de-fixture';
const sous = (coeur: Coeur): Catalogue => catalogueAvec({ 'etats.json': [
  etat(SURPRIS, { condition: true, nonCumulable: true }),
  etat(SONNE, { condition: true, perStack: true }),
  etat(MARQUEUR, {}),
].map((e) => ({ ...e, source: sourceDuCoeur(coeur) })) } as never, { regles: {}, coeur });

describe('élan perdu à la pose d’un État', () => {
  let reactions: string[];
  let precedente: ReactionALEtat | undefined;
  beforeEach(() => {
    reactions = [];
    precedente = setConditionGainedHook((_c, id) => { reactions.push(id); });
  });
  afterEach(() => { setConditionGainedHook(precedente); });

  /** L'élan de 1 d'un porteur de `portes` après la pose de `n` pions de `id` sous `coeur`, et les réactions. */
  function poser(coeur: Coeur, id: string, n: number, portes: string[] = []): { elan: number; reactions: string[] } {
    const c = combattantDeTest({ advantage: elanFixe(1), conditions: portes.map((p) => ({ id: p, value: 1 })) });
    poserLEtat(c, id, n, sous(coeur), { auteur: null });
    return { elan: elanDe(c), reactions };
  }

  it('5e : la re-pose d’une Condition non cumulable déjà portée ne gagne rien, ne perd rien, ne réagit pas', () => {
    expect(poser('5e', SURPRIS, 1, [SURPRIS])).toEqual({ elan: 1, reactions: [] });
  });

  it('témoin 4e : la même re-pose perd l’élan et réagit', () => {
    expect(poser('4e', SURPRIS, 1, [SURPRIS])).toEqual({ elan: 0, reactions: [SURPRIS] });
  });

  it('5e : trois pions d’une Condition en une pose, une perte et une réaction', () => {
    expect(poser('5e', SONNE, 3)).toEqual({ elan: 0, reactions: [SONNE] });
  });

  it('5e : un marqueur gagné ne fait pas perdre l’élan, et réagit', () => {
    expect(poser('5e', MARQUEUR, 1)).toEqual({ elan: 1, reactions: [MARQUEUR] });
  });

  it('témoin 4e : un marqueur posé perd l’élan', () => {
    expect(poser('4e', MARQUEUR, 1)).toEqual({ elan: 0, reactions: [MARQUEUR] });
  });
});
