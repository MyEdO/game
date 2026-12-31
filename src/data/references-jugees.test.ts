import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { catalogueDuDocument, defsDeDocument } from '../../scripts/docs/lib/slots-registre.mjs';
import { lireDocuments } from '../../scripts/docs/lib/classement-des-valeurs.mjs';
import { fileURLToPath } from 'node:url';
import { idDe, specDe } from './schemas/grammaire/ref';
import { referencesNonJugees, specsHorsCatalogue, type DocumentAJuger } from './referencesJugees.testkit';

const { brutParNom } = lireDocuments(fileURLToPath(new URL('../..', import.meta.url)));
const DOCUMENTS = defsDeDocument().flatMap((d): DocumentAJuger[] => (brutParNom.has(d.file) ? [{ file: d.file, schema: d.schema, donnee: brutParNom.get(d.file), cat: catalogueDuDocument(d.file) }] : []));

/** Les Spécialisations que le livre ouvre au-delà du catalogue. LDB 09 l.40 */
const SPECS_LIBRES = [
  // MSRC 72 l.373
  'savoir:Wittgendorf',
  // Le guet du guide de Frenchy.
  'savoir:local',
  // EERC 068 l.17-43
  'savoir-vivre:demons',
];

describe('chaque référence de la donnée est jugée', () => {
  it('aucun id d’entrée ne se lit sous une chaîne que le parse ne juge pas', () => {
    expect(referencesNonJugees(DOCUMENTS), 'poser `idDe`, `ref`, `refs` ou `specDe` sur le champ').toEqual([]);
  });

  it('chaque Spécialisation est au catalogue de son entrée, hors celles que le livre laisse libres', () => {
    expect(specsHorsCatalogue(DOCUMENTS)).toEqual([...SPECS_LIBRES].sort());
  });

  it('mord sur une chaîne libre, et pas sur la feuille d’id', () => {
    const doc = (lieu: z.ZodType): DocumentAJuger => ({ cat: catalogueDuDocument('x.json'), file: 'x.json', schema: z.array(z.strictObject({ id: z.string(), lieu })), donnee: [{ id: 'x', lieu: 'altdorf' }] });
    expect(referencesNonJugees([doc(z.string())])).toEqual(['x.json › [].lieu (« altdorf »)']);
    expect(referencesNonJugees([doc(idDe('location'))])).toEqual([]);
    expect(specsHorsCatalogue([{ file: 'x.json', cat: catalogueDuDocument('x.json'), schema: z.strictObject({ metier: specDe('skill', 'metier') }), donnee: { metier: 'sulpteur' } }])).toEqual(['metier:sulpteur']);
  });
});
