/** Les fiches de dossier de chapitre du jeu de rôle (#2290) : chaque fiche commitée de `dossiers/` passe le chargeur
 *  (`chargerDossiers`, `scripts/raw/lib/dossiers.mjs`), son `<ABBR>` est le sigle d'un livre extrait de
 *  `src/data/books.json` et son chapitre a un fichier, lu par la porte du Source (`violationsDesLivres`, #5573), ses `id`
 *  sont uniques et au format `ID_D_ENTREE`. */
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { chargerDossiers } from '../../../scripts/raw/lib/dossiers.mjs';
// @ts-expect-error - module ESM JS (pas de types)
import { livreDuSigle, livreExtraitDe } from '../../../scripts/raw/_lib.mjs';
import { violationsDesLivres } from '../../../scripts/source/porteDuSource.mjs';
import { ID_D_ENTREE } from '../../../src/data/schemas/source/dossier';

const DOSSIERS = chargerDossiers(fileURLToPath(new URL('../dossiers', import.meta.url)));

/** Une fiche dont le sigle nomme un livre extrait, citée à la porte par son livre. */
interface FicheCitee { book: string; chemin: string; abbr: string; nn: string }

describe('les fiches de dossier de chapitre du jeu de rôle', () => {
  it('le dossier porte des fiches', () => {
    expect(DOSSIERS.length).toBeGreaterThan(0);
  });

  it('chaque fiche commitée est au schéma, sigle et chapitre résolus', () => {
    const sansLivre = DOSSIERS.flatMap(({ chemin, abbr }) => {
      const livre = livreDuSigle(abbr);
      if (!livre) return [`${chemin} : « ${abbr} » n'est le sigle d'aucun livre de src/data/books.json`];
      return livreExtraitDe(livre.id) ? [] : [`${chemin} : ${abbr} n'est pas un livre extrait (books.json, \`dir\`)`];
    });
    expect(sansLivre).toEqual([]);
    const cites: FicheCitee[] = DOSSIERS.map(({ chemin, abbr, nn }) => ({ book: livreDuSigle(abbr).id, chemin, abbr, nn }));
    const sansChapitre = violationsDesLivres(
      (_, deLivre, lecteur) => deLivre
        .filter(({ book, nn }) => lecteur.lire(book, nn) === null)
        .map(({ chemin, abbr, nn }) => `${chemin} : ${abbr} ${nn} n'a aucun fichier chapitre`),
      { cites },
    );
    expect(sansChapitre).toEqual([]);
  });

  it('ids globaux uniques par fiche, au format `<ABBR>-<NN>#<id>`', () => {
    for (const { chemin, ids } of DOSSIERS) {
      expect(new Set(ids).size, `${chemin} : id en double`).toBe(ids.length);
      for (const id of ids) expect(id, chemin).toMatch(ID_D_ENTREE);
    }
  });
});
