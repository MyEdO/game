/** Garde de la source unique : `scripts/corpus/guards/ref-couvre-guard.test.mjs`. */
import { describe, it, expect } from 'vitest';
import { memeSpecialisation, refCouvre } from './ref';

describe('refCouvre — une référence couvre une entrée du même id (LDB 09 l.44)', () => {
  it('sans `spec` : toutes les Spécialisations de l’id ; avec `spec` : la sienne seule', () => {
    expect(refCouvre({ id: 'metier' }, { id: 'metier', spec: 'forgeron' })).toBe(true);
    expect(refCouvre({ id: 'metier' }, { id: 'metier' })).toBe(true);
    expect(refCouvre({ id: 'metier', spec: 'forgeron' }, { id: 'metier', spec: 'forgeron' })).toBe(true);
    expect(refCouvre({ id: 'metier', spec: 'forgeron' }, { id: 'metier', spec: 'apothicaire' })).toBe(false);
    expect(refCouvre({ id: 'metier', spec: 'forgeron' }, { id: 'metier' })).toBe(false);
    expect(refCouvre({ id: 'metier' }, { id: 'voile', spec: 'forgeron' })).toBe(false);
    expect(refCouvre({ id: 'metier' }, { id: undefined })).toBe(false);
  });
});

describe('memeSpecialisation — l’identité d’instance (LDB 09 l.44 ; LDB 10 l.17)', () => {
  it('absente et vide se confondent ; deux Spécialisations distinctes non', () => {
    expect(memeSpecialisation(undefined, undefined)).toBe(true);
    expect(memeSpecialisation(undefined, '')).toBe(true);
    expect(memeSpecialisation('forgeron', 'forgeron')).toBe(true);
    expect(memeSpecialisation('forgeron', undefined)).toBe(false);
    expect(memeSpecialisation('forgeron', 'apothicaire')).toBe(false);
  });
});
