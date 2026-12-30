import { describe, it, expect } from 'vitest';
import { SCHEMA_DEFS } from '../../data/schemas/_registry.generated';
import { EXEMPTS } from '../../data/schemas/exposition-derivee';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { bibliothequeDe, composer } from '../../data/schemas/catalogue/catalogue';
import { coeurSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { categoryByKey, CODEX } from './registry';

/**
 * Contrats d'EXPOSITION du Codex (#1472), part du REGISTRE : le registre Codex VIVANT (`CODEX`) face
 * aux documents qui le servent. Ses clés sont celles que les defs déclarent PAR CONSTRUCTION
 * (`CODEX_SPECS satisfies Record<CleCodex, …>`, `_cles-de-dataset.generated.ts`). Les contrats de la
 * dérivation seule : `src/data/schemas/exposition-contrats.test.ts`.
 *  (b bis) aucune catégorie vide sous chacun des cœurs ;
 *  (c) exempt ∧ exposé = ROUGE, nominatif ;
 *  (d) la fiche unique d'un document unique porte l'id de ce document (#1564).
 */

describe('exposition Codex — contrats de la dérivation (#1472)', () => {
  it('(b bis) chaque catégorie déclarée porte des items sous l’un des cœurs — aucune catégorie vide (mapping périmé)', () => {
    const cat = catalogueDuProcessus();
    const vides = coeurSchema.options.map((coeur) => composer(bibliothequeDe(cat), { ...cat.composition, coeur }))
      .reduce((restent, sous) => restent.filter((cle) => !categoryByKey(cle, bibliothequeDe(sous), sous)!.items.length), CODEX.map((c) => c.key));
    expect(vides, `Catégorie(s) Codex déclarée(s) mais VIDE(s) :\n${vides.join('\n')}`).toEqual([]);
  });

  it('(c) exempt ∧ exposé = ROUGE : aucune catégorie du Codex n’est servie par un document exempté', () => {
    const parFichier = new Map(SCHEMA_DEFS.map((d) => [d.file, d]));
    const fautifs: string[] = [];
    for (const cle of CODEX.map((c) => c.key)) {
      for (const [fichier, exempt] of Object.entries(EXEMPTS)) {
        const def = parFichier.get(fichier);
        const edit = def?.exposition?.edit;
        const routes = edit && 'niche' in edit ? Object.keys(edit.niche.categories) : [];
        if (routes.includes(cle)) fautifs.push(`${fichier} : exempté (${exempt.kind}) mais route la catégorie « ${cle} »`);
      }
    }
    const exemptsAvecCles = Object.keys(EXEMPTS).filter((f) => {
      const codex = parFichier.get(f)?.exposition?.codex;
      return codex && 'keys' in codex;
    });
    expect(
      [...fautifs, ...exemptsAvecCles.map((f) => `${f} : exempté ET porteur de \`codex.keys\``)],
      'Document(s) à la fois EXEMPTÉ et EXPOSÉ au Codex — trancher : exposer (retirer l’exempt) ou retirer les clés.',
    ).toEqual([]);
  });

  it('(d) la fiche unique d’un document unique porte l’id de son document (#1564)', () => {
    const cat = catalogueDuProcessus();
    const fiches = SCHEMA_DEFS.flatMap(({ file, exposition }) => {
      const { codex, edit } = exposition ?? {};
      if (!codex || !('keys' in codex) || !edit || !('object' in edit)) return [];
      const [fiche, ...autres] = categoryByKey(codex.keys[0], bibliothequeDe(cat), cat)!.items;
      return autres.length ? [] : [{ file, fiche: fiche.id, document: (cat as unknown as Record<string, { id: string }>)[file].id }];
    });
    expect(fiches.length).toBeGreaterThan(10);
    expect(fiches.filter((x) => x.fiche !== x.document)).toEqual([]);
  });
});
