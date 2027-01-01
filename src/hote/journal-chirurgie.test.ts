import { describe, expect, it } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import { redigerLEntree } from './journal';
import { tonDeLEntree } from './recitDuCoup';

describe('Chirurgie au journal (#4574)', () => {
  const soignant = fixtureText('Doc');
  const patient = fixtureText('Patient');

  it('dit le résultat de l’opération simple sans cumul (CRB 038 l.88)', () => {
    const operation = { sorte: 'chirurgie', phase: 'operation', soignant, patient } as const;
    expect(redigerLEntree({ ...operation, reussie: true })).toBe('Doc opère Patient avec succès.');
    expect(redigerLEntree({ ...operation, reussie: false })).toBe('Doc échoue à opérer Patient.');
  });

  it('annonce la perte du cumul à l’interruption (LDB 12 l.170-174)', () => {
    const interruption = { sorte: 'chirurgie', phase: 'interruption', soignant } as const;
    expect(redigerLEntree(interruption)).toBe("Doc interrompt l'opération — le travail est à refaire.");
    expect(tonDeLEntree(interruption)).toBe('neutre');
  });
});
