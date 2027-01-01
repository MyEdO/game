import { describe, it, expect } from 'vitest';
import type { SpellRange, SpellTarget } from './spellRange';
import { formatSpellRange, formatSpellTarget } from './spellRangeFormat';

describe('spellRangeFormat — affichage DÉRIVÉ de la Portée et de la Cible', () => {
  const ranges: [SpellRange, string][] = [
    [{ kind: 'self' }, 'Vous'],
    [{ kind: 'touch' }, 'Contact'],
    [{ kind: 'distance', value: 6, unite: 'm' }, '6 mètres'],
    [{ kind: 'distance', value: { charOf: 'force-mentale' }, unite: 'm' }, '(Force Mentale) mètres'],
    [{ kind: 'distance', value: { bonusOf: 'initiative' }, unite: 'km' }, '(Bonus d’Initiative) kilomètres'],
    [{ kind: 'distance', value: { times: { of: { charOf: 'force-mentale' }, facteur: 0.5 } }, unite: 'm' }, '(Force Mentale ÷ 2) mètres'],
    [{ kind: 'distance', value: { times: { of: { bonusOf: 'sociabilite' }, facteur: 2 } }, unite: 'm' }, '(Bonus de Sociabilité × 2) mètres'],
    [{ kind: 'distance', value: 10, unite: 'm', maximum: true }, '10 mètres (maximum)'],
    [{ kind: 'special', texte: 'Voir texte' }, 'Voir texte'],
  ];
  for (const [r, prose] of ranges) it(`portée ${JSON.stringify(r)}`, () => expect(formatSpellRange(r)).toBe(prose));

  const targets: [SpellTarget, string][] = [
    [{ kind: 'self' }, 'Vous'],
    [{ kind: 'count', n: 1 }, '1 cible'],
    [{ kind: 'count', n: 1, maximum: true }, '1 cible (maximum)'],
    [{ kind: 'count', n: 3 }, '3 cibles'],
    [{ kind: 'area', span: 'diameter', metres: 8 }, 'ZdE diamètre 8 mètres'],
    [{ kind: 'area', span: 'diameter', metres: 8, maximum: true }, 'ZdE diamètre 8 mètres (maximum)'],
    [{ kind: 'area', span: 'radius', metres: { bonusOf: 'sociabilite' } }, 'ZdE rayon (Bonus de Sociabilité) mètres'],
    [{ kind: 'special', texte: 'Spécial' }, 'Spécial'],
  ];
  for (const [t, prose] of targets) it(`cible ${JSON.stringify(t)}`, () => expect(formatSpellTarget(t)).toBe(prose));
});
