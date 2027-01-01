/** Les références des paquets livrés, jugées au parse (#1463). */
import { describe, expect, it } from 'vitest';
import { fileURLToPath } from 'node:url';
import { catalogueDuDocument, defsDeDocument } from '../../../scripts/docs/lib/slots-registre.mjs';
import { lireDocuments, listerDocuments } from '../../../scripts/docs/lib/documents-de-donnee.mjs';
import { cheminsDesProjetsLivres } from '../../../scripts/guards/lib/projetsLivres.mjs';
import { referencesNonJugees, specsHorsCatalogue } from '../../../src/data/referencesJugees.testkit';

const RACINE = fileURLToPath(new URL('../../../', import.meta.url));
const PAQUETS = cheminsDesProjetsLivres(RACINE);
const { brutParNom } = lireDocuments(RACINE, PAQUETS);
const noms = new Set(listerDocuments(RACINE, PAQUETS).filter((d) => PAQUETS.includes(d.chemin)).map((d) => d.nom));
const DOCUMENTS = defsDeDocument(PAQUETS).filter((d) => noms.has(d.file)).map((d) => ({ file: d.file, schema: d.schema, donnee: brutParNom.get(d.file), cat: catalogueDuDocument(d.file) }));

describe('chaque référence des paquets livrés est jugée', () => {
  it('chaque paquet livré est lu', () => {
    expect(DOCUMENTS).toHaveLength(PAQUETS.length);
  });

  it('aucun id d’entrée ne se lit sous une chaîne que le parse ne juge pas', () => {
    expect(referencesNonJugees(DOCUMENTS), 'poser `idDe`, `ref`, `refs` ou `specDe` sur le champ').toEqual([]);
  });

  it('chaque Spécialisation est au catalogue de son entrée, hors celles que le livre laisse libres', () => {
    // LDB 09 l.40 ; EDO 28 l.125
    expect(specsHorsCatalogue(DOCUMENTS)).toEqual(['dressage:Ours', 'metier:Faussaire', 'savoir-vivre:Ouvriers', 'savoir:Bögenhafen', 'savoir:Kislev', 'savoir:Mathématiques']);
  });
});
