/**
 * LES DEUX PASSES d'un Flow de Sort (`spellFlowFor`, #1463 β2) : une feuille suit son `on` ; un nœud
 * interactif (`test`, `choix`) se joue ENTIER dans une seule passe, jamais deux fois pour une même cible.
 */
import { describe, it, expect } from 'vitest';
import { aUnePasseDuLanceur } from './marcheDuFlux';
import { spellFlowFor, type Condition } from './flowCore';
import type { Flow } from '../data/schemas/defs-scenes/effets';

const feuille = (on: 'target' | 'caster', text: string): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'narrative', texte: text }] } });
const VIDE: Flow = { kind: 'sequence', etapes: [] };
const choix = (yes: Flow, no: Flow): Flow => ({ kind: 'choix', invite: 'Choisir', options: [{ id: 'oui', label: 'Oui', flow: yes }, { id: 'non', label: 'Non', flow: no }] });
const test = (success: Flow, fail: Flow): Flow => ({ kind: 'test', test: { skill: { id: 'esquive' }, difficulty: 'intermediaire' }, reussite: success, echec: fail });

describe('spellFlowFor', () => {
  it('une feuille suit son `on`', () => {
    const f: Flow = { kind: 'sequence', etapes: [feuille('target', 'c'), feuille('caster', 'l')] };
    expect(spellFlowFor(f, 'target')).toEqual({ kind: 'sequence', etapes: [feuille('target', 'c'), VIDE] });
    expect(spellFlowFor(f, 'caster')).toEqual({ kind: 'sequence', etapes: [VIDE, feuille('caster', 'l')] });
  });

  it('un nœud aux feuilles des deux `on` se joue entier dans la passe de la cible, et seulement là', () => {
    for (const noeud of [choix(feuille('target', 'c'), feuille('caster', 'l')), test(feuille('caster', 'l'), feuille('target', 'c'))]) {
      expect(spellFlowFor(noeud, 'target')).toEqual(noeud);
      expect(spellFlowFor(noeud, 'caster')).toEqual(VIDE);
    }
  });

  it('un nœud aux seules feuilles du lanceur se joue dans sa passe', () => {
    const noeud = choix(feuille('caster', 'l'), feuille('caster', 'm'));
    expect(spellFlowFor(noeud, 'caster')).toEqual(noeud);
    expect(spellFlowFor(noeud, 'target')).toEqual(VIDE);
  });

  it('un `si` qui lit la cible se joue entier dans sa passe ; un `si` qui ne la lit pas se partage', () => {
    const dr: Condition = { kind: 'slThreshold', op: '>=', value: 2 };
    const compare = (sujet: 'target' | 'caster', valeur: 'target' | 'caster'): Condition =>
      ({ kind: 'compare', subject: { who: sujet, characteristic: 'force-mentale' }, op: '<', value: { who: valeur, characteristic: 'force-mentale' } });
    const si = (condition: Condition): Flow => ({ kind: 'si', condition, alors: feuille('target', 'c'), sinon: feuille('caster', 'l') });
    const cible: Condition = { kind: 'relation', who: 'target', is: 'neutre' };
    for (const c of [cible, { kind: 'not', of: cible }, { kind: 'any', of: [dr, cible] }, compare('target', 'caster'), compare('caster', 'target')] satisfies Condition[]) {
      expect(spellFlowFor(si(c), 'target')).toEqual(si(c));
      expect(spellFlowFor(si(c), 'caster')).toEqual(VIDE);
      expect(aUnePasseDuLanceur(si(c))).toBe(false);
    }
    for (const c of [dr, compare('caster', 'caster')]) {
      expect(spellFlowFor(si(c), 'target')).toEqual({ ...si(c), sinon: VIDE });
      expect(spellFlowFor(si(c), 'caster')).toEqual({ ...si(c), alors: VIDE });
      expect(aUnePasseDuLanceur(si(c))).toBe(true);
    }
  });
});
