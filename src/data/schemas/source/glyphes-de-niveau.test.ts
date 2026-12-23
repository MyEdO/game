import { describe, expect, it } from 'vitest';
import { sansGlypheDeNiveau } from './glyphes-de-niveau.ts';

describe('sansGlypheDeNiveau — le glyphe de niveau de Carrière en tête de titre (#5362)', () => {
  it('retire le chiffre cerclé des Niveaux 2 à 5 devant le titre en gras', () => {
    expect(sansGlypheDeNiveau('② **Animal Familiar**')).toBe('**Animal Familiar**');
    expect(sansGlypheDeNiveau('⑤ **Animal Familiar**')).toBe('**Animal Familiar**');
  });

  it('retire la marque du Niveau 1, minuscule ou majuscule, devant le titre en gras', () => {
    expect(sansGlypheDeNiveau('h **Apprenti Sorcier**')).toBe('**Apprenti Sorcier**');
    expect(sansGlypheDeNiveau('H **Apprenti Sorcier**')).toBe('**Apprenti Sorcier**');
  });

  it('laisse intacte une lettre qui est un mot du titre', () => {
    expect(sansGlypheDeNiveau('H Haffenstadt…194')).toBe('H Haffenstadt…194');
    expect(sansGlypheDeNiveau('**H. Secret Library**')).toBe('**H. Secret Library**');
  });
});
