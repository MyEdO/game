import { describe, expect, it } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import { redigerLEntree, tonDeLEntree } from './journal';

describe('Chirurgie au journal (#4574)', () => {
  const soignant = fixtureText('Doc');
  const patient = fixtureText('Patient');

  it('dit le résultat de l’opération simple sans cumul (CRB 038 l.88)', () => {
    const operation = { sorte: 'chirurgie', phase: 'operation', soignant, patient } as const;
    expect(redigerLEntree({ ...operation, reussie: true })).toBe('Doc opère Patient avec succès.');
    expect(redigerLEntree({ ...operation, reussie: false })).toBe('Doc échoue à opérer Patient.');
  });

  it('distingue les passes et conserve le signe des DR et le cumul (LDB 10 l.184, CRB 038 l.142+192)', () => {
    const passe = { sorte: 'chirurgie', phase: 'passe', soignant, patient, cible: 7 } as const;
    expect(redigerLEntree({ ...passe, acte: 'chirurgie', dr: -2, cumul: 0 })).toBe('Doc opère Patient — passe : DR −2 (total 0/7).');
    expect(redigerLEntree({ ...passe, acte: 'reeducation', dr: 2, cumul: 4 })).toBe('Doc rééduque Patient — passe : DR +2 (total 4/7).');
  });

  it('annonce la perte du cumul à l’interruption (LDB 12 l.170-174)', () => {
    const interruption = { sorte: 'chirurgie', phase: 'interruption', soignant } as const;
    expect(redigerLEntree(interruption)).toBe("Doc interrompt l'opération — le travail est à refaire.");
    expect(tonDeLEntree(interruption)).toBe('neutre');
  });
});
