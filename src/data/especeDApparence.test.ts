/**
 * `especeDApparence` (#1897) : l'id d'espèce rules passe tel quel — aucun libellé n'entre dans l'espèce d'apparence.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { species, especeDApparence, DEFAULT_RACE_ID } from './index';
import { setDataset, resetData } from './overrides';
import { especeDApparenceSchema, messageDEspeceInconnue } from './schemas/grammaire/valeurs';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { idsDe } from './schemas/catalogue/ids';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { SPECIES_BODY_SHAPE } from '../engine/bodyForm';

afterEach(resetData);

/** Le parse de l'espèce d'apparence `id` sous le catalogue du processus. */
const espece = (id: string) => parserSousCatalogue(especeDApparenceSchema, id, catalogueDuProcessus());

describe('especeDApparence — id stable, jamais dérivé du libellé', () => {
  it('renommer le libellé d’une espèce ne change pas son espèce d’apparence', () => {
    const avant = especeDApparence('nains');
    setDataset('species', species.map((s) => (s.id === 'nains' ? { ...s, label: 'Nains des Montagnes' } : s)));
    expect(especeDApparence('nains')).toBe(avant);
    expect(espece(especeDApparence('nains')).success).toBe(true);
  });

  it('∀ espèce jouable, l’espèce d’apparence est son id', () => {
    expect(species.filter((s) => especeDApparence(s.id) !== s.id).map((s) => s.id)).toEqual([]);
  });

  it('toute espèce à forme de corps est un id de catalogue vivant', () => {
    const catalogues = [idsDe('species', catalogueDuProcessus()), idsDe('creature', catalogueDuProcessus()), idsDe('raceAppearance', catalogueDuProcessus())];
    for (const id of Object.keys(SPECIES_BODY_SHAPE)) {
      expect(catalogues.some((ids) => ids.has(id)), id).toBe(true);
      expect(espece(id).data).toBe(id);
    }
  });

  it('refuse une espèce inconnue', () => {
    expect(espece('toString').success).toBe(false);
    expect(espece('forme-inconnue').error?.issues[0]?.message).toBe(messageDEspeceInconnue('forme-inconnue'));
  });

  it('sans argument, la race par défaut déclarée en donnée', () => {
    expect(especeDApparence(undefined)).toBe(DEFAULT_RACE_ID);
    expect(espece(DEFAULT_RACE_ID).success).toBe(true);
  });
});
