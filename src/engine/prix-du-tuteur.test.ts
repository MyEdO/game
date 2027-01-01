/**
 * Le prix du tuteur (`prixDuTuteur`) : une valeur liée que son dé définit, en sous de cuivre, payée par le héros, lue sur
 * son modèle de progression. LDB 23 l.70, l.134 ; CRB 048 l.216, l.226
 */
import { lierLesTirages } from './tiragesDeFlow';
import { describe, expect, it } from 'vitest';
import { prixDuTuteur } from './apprentissage';
import { combattantDeTest } from './combattantDeTest.testkit';
import { totalDuDe, type DiceSpec } from './dice';
import { valeurAuxDes, valeurLiee } from './formule';
import type { Combatant } from './types';
import type { CleDeProgression } from './modeleDeProgression';
import type { Prix } from '../data/schemas/grammaire/mecanique/valeursDOp';

const heros = (cle: CleDeProgression): Combatant => combattantDeTest({ camp: 'groupe', ...(cle === '5e' ? { progression: cle } : {}) });

/** Le prix `prix` de `h`, chaque dé à la face `face`. */
const auxDes = (prix: Prix, h: Combatant, face: (s: DiceSpec) => number): number =>
  valeurLiee(lierLesTirages(prix, (de) => valeurAuxDes(de, h, face)).montant.brass, h);
/** Le prix au plus bas et au plus haut de ses dés. */
const bornes = (prix: Prix, h: Combatant): [number, number] => [auxDes(prix, h, (s) => totalDuDe(s, s.n)), auxDes(prix, h, (s) => totalDuDe(s, s.n * s.sides))];

describe('prixDuTuteur', () => {
  it.each([
    { progression: '4e' as const, demande: { talent: 300 }, attendu: [72, 720] },
    { progression: '4e' as const, demande: { talent: 100 }, attendu: [24, 240] },
    { progression: '5e' as const, demande: { talent: 100 }, attendu: [48, 480] },
    { progression: '4e' as const, demande: { entrainement: { advanced: false, xpCost: 50 } }, attendu: [51, 60] },
    { progression: '4e' as const, demande: { entrainement: { advanced: true, xpCost: 50 } }, attendu: [102, 120] },
    { progression: '5e' as const, demande: { entrainement: { advanced: false, xpCost: 50 } }, attendu: [50, 50] },
    { progression: '5e' as const, demande: { entrainement: { advanced: true, xpCost: 50 } }, attendu: [100, 100] },
  ])('$progression, $demande : $attendu sous, payés par le héros', ({ progression, demande, attendu }) => {
    const h = heros(progression);
    const prix = prixDuTuteur(h, demande);
    expect([bornes(prix, h), prix.payeur]).toEqual([attendu, 'heros']);
  });
});
