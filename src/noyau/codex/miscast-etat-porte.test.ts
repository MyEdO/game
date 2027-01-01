/**
 * Rendu Codex d'une rangée de miscast dont le palier `onFailHard` pose un État PORTÉ à durée en Rounds : UNE chip
 * d'État, sa durée propre au badge (`categories/magie.ts::miscastOpRow`) ; et une perte de Blessures qui porte ses drapeaux
 * `jusquAZero` et `critiqueAZero`. Les rangées sont celles que ce fichier déclare.
 */
import { describe, it, expect } from 'vitest';
import { CODEX } from './registry';
import type { CodexRow } from './fiche';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { conditionLabel } from '../../data';

poserLeDataset('imparfaites', (livre) => livre.map((t) => t.id !== 'miscast-colere' ? t : { ...t, entries: [{
  id: 'colere-de-fixture', min: 1, max: 100, label: 'Colère de fixture',
  test: {
    test: { skill: { id: 'resistance' }, difficulty: 'difficile' }, echec: [],
    onFailHard: { dr: -4, ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1, carried: true, durationRounds: { dice: { n: 1, sides: 10 } } }] },
  },
  source: { book: 'livre-de-base', page: 1 },
}, {
  id: 'perte-de-fixture', min: 1, max: 100, label: 'Perte de fixture',
  ops: [{ op: 'wounds', amount: 2, ignoreTB: true, jusquAZero: true }, { op: 'wounds', amount: 3, critiqueAZero: true }],
  source: { book: 'livre-de-base', page: 1 },
}] }));

function rangee(id = 'colere-de-fixture'): CodexRow[] {
  const item = CODEX.find((c) => c.key === 'imparfaiteRows')!.items.find((i) => i.id === id)!;
  return (item.sections ?? []).flatMap((s) => s.rows);
}

describe('Codex — palier d’une rangée de miscast qui pose un État porté', () => {
  it('le palier « −4 DR » contient EXACTEMENT une chip de l’État, de 1d10 Rounds', () => {
    const rows = rangee();
    const palier = rows.findIndex((r) => r.t === 'sub' && r.label === 'Échec ≤ DR -4');
    expect(palier, 'le palier reste nommé').toBeGreaterThanOrEqual(0);
    const label = conditionLabel('inconscient');
    expect(rows.slice(palier + 1)).toEqual([{ t: 'ref', category: 'etats', id: 'inconscient', label, show: label, badge: '1d10 Round(s)' }]);
  });
});

describe('Codex — drapeaux d’une perte de Blessures (CRB 042 l.41, l.53)', () => {
  it('la perte dit qu’elle s’arrête à 0 Blessure, ou ouvre le Critique à 0 Blessure', () => {
    expect(rangee('perte-de-fixture')).toEqual([
      { t: 'kv', cle: 'codex.fiche.blessures', k: 'Blessures', v: '2 (ignorant le Bonus d’Endurance), s’arrête à 0 Blessure' },
      { t: 'kv', cle: 'codex.fiche.blessures', k: 'Blessures', v: '3, Critique à 0 Blessure' },
    ]);
  });
});
