import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { drainPendingLog, enfilerAuJournal } from './effets/journal';
import { entreeDeNarration } from '../engine/journal';
import { fixtureText } from '../i18n/fixtureText';

describe('file différée du journal (#4574) : elle transporte des entrées', () => {
  it('rend les entrées enfilées entières, dans l’ordre, attribuées à leur combattant, et se vide', () => {
    const banc = ouvrirLeBanc();
    const premiere = { ...entreeDeNarration(fixtureText('a')), deFixe: true as const };
    const seconde = { ...entreeDeNarration(fixtureText('b')), rattache: true as const };
    enfilerAuJournal(banc.getState, banc.setState, [premiere], 'c1');
    enfilerAuJournal(banc.getState, banc.setState, [seconde], 'c2');
    const evenements = drainPendingLog(banc.getState, banc.setState);
    expect(evenements.map((e) => e.actorId)).toEqual(['c1', 'c2']);
    expect(evenements.map((e) => e.kind)).toEqual(['detail', 'detail']);
    expect(evenements.map((e) => e.entree)).toEqual([
      { sorte: 'narration', texte: 'a', deFixe: true },
      { sorte: 'narration', texte: 'b', rattache: true },
    ]);
    expect(banc.getState().pendingLogQueue).toEqual([]);
  });
});
