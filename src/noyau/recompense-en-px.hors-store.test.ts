/**
 * Récompense en PX : l'op `px` à formule sur le groupe, et le barème de chaque édition (`bareme`). LDB 51 l.232-249 ;
 * CRB 076 l.127-138
 */
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { MODELES_DE_PROGRESSION, POSTES_DE_RECOMPENSE } from '../engine/modeleDeProgression';
import { mecaniqueDe } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { REGIMES_DU_MONDE } from '../data/schemas/grammaire/mecanique/regimes';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { Formula } from '../engine/ops/formules';
import type { Combatant } from '../engine/types';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const heros = (id: string, over: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, label: id.toUpperCase(), camp: 'groupe', xp: 0, ...over });
const pxDuGroupe = (amount: Formula): Effect => ({ type: 'ops', on: 'groupe', ops: [{ op: 'px', amount }] });
const xp = (id: string) => banc.getState().party.find((h) => h.id === id)!.xp;

describe('op `px` sur le groupe', () => {
  it('chaque héros vivant reçoit le montant de la formule, un mort rien ; son fait au journal', () => {
    banc.setState({ party: [heros('a'), heros('b', { xp: 40 }), heros('m', { dead: true })], journal: [] });
    applyEffects(banc.getState, banc.setState, [pxDuGroupe({ times: { of: 3, facteur: 10 } })]);
    expect([xp('a'), xp('b'), xp('m')]).toEqual([30, 70, 0]);
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'px')).toEqual([
      expect.objectContaining({ genre: 'px', cible: 'a', valeur: 30 }),
      expect.objectContaining({ genre: 'px', cible: 'b', valeur: 30 }),
    ]);
    expect(banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'px' ? [e.nom] : [])), 'la ligne de journal de chaque fait').toEqual(['A', 'B']);
  });

  it('le barème se lit sur le modèle de chaque héros : un poste de l’autre édition vaut 0', () => {
    banc.setState({ party: [heros('q'), heros('c', { progression: '5e' })], journal: [] });
    applyEffects(banc.getState, banc.setState, [pxDuGroupe({ sum: [{ bareme: 'survie' }, { bareme: 'seance/bonne' }] })]);
    expect({ '4e': xp('q'), '5e': xp('c') }).toEqual({ '4e': 100, '5e': 50 });
  });

  it('la valeur choisie d’un poste à fourchette', () => {
    banc.setState({ party: [heros('c', { progression: '5e' })], journal: [] });
    applyEffects(banc.getState, banc.setState, [pxDuGroupe({ bareme: 'objectifPrincipal', value: 60 })]);
    expect(xp('c')).toBe(60);
  });
});

describe('barème de récompense', () => {
  it('les postes des deux modèles sont uniques', () => {
    const postes = Object.values(MODELES_DE_PROGRESSION).flatMap((m) => Object.keys(m.recompenses));
    expect(new Set(postes).size).toBe(postes.length);
    expect([...POSTES_DE_RECOMPENSE].sort()).toEqual([...postes].sort());
  });

  const px = (amount: unknown) => mecaniqueDe(REGIMES_DU_MONDE).gameOp.safeParse({ op: 'px', amount }).success;

  it('le schéma refuse un poste inconnu, une valeur hors fourchette, une valeur sur un poste fixe', () => {
    expect({
      fixe: px({ bareme: 'survie' }),
      fourchette: px({ bareme: 'bonus', value: 25 }),
      inconnu: px({ bareme: 'heroisme' }),
      horsFourchette: px({ bareme: 'bonus', value: 51 }),
      sansValeur: px({ bareme: 'objectifMineur' }),
      valeurSurFixe: px({ bareme: 'seance/bonne', value: 100 }),
    }).toEqual({ fixe: true, fourchette: true, inconnu: false, horsFourchette: false, sansValeur: false, valeurSurFixe: false });
  });
});
