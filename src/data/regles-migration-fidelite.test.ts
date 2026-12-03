/**
 * FIDÉLITÉ DES MIGRATIONS #1887 — les adresses de `regles.json` sont celles que les scripts committés
 * rendent, rejoués DANS L'ORDRE sur la pré-image contre le `Source/` de l'arbre :
 *  - `scripts/migrations/2026-09-28-1887-regles-desc-vers-descref.mjs` ;
 *  - `scripts/migrations/2026-10-05-1887-regles-adresses-prouvees.mjs` ;
 *  - `scripts/migrations/2026-10-06-1887-regles-navigation-progression.mjs`.
 * L'aller-retour compare ce que les migrations POSSÈDENT, la projection `id → { desc, descRef }` : le
 * reste de l'entrée (`label`, `source`…) se cure hors d'elles, comme toute entrée ABSENTE de la pré-image
 * (née adressée, hors migration) ou de l'arbre (retirée, hors migration). Le rejeu sur l'arbre est no-op, au texte.
 *
 * Patron : `migration-b2c-fidelite.test.ts` (aller-retour par le VRAI script, rejeu no-op). La
 * pré-image est `regles.json` au PARENT du commit qui ajoute la PREMIÈRE migration. L'aller-retour et le rejeu se jouent
 * DANS la porte du Source (`violationsDuLecteur`), au lecteur des livres que les tables citent, qui ne rend que les écarts.
 */
import { describe, it, expect } from 'vitest';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { ADRESSES as ADRESSES_PREMIERE, FICHIER, migrer as migrerPremiere } from '../../scripts/migrations/2026-09-28-1887-regles-desc-vers-descref.mjs';
import { ADRESSES as ADRESSES_SECONDE, migrer as migrerSeconde } from '../../scripts/migrations/2026-10-05-1887-regles-adresses-prouvees.mjs';
import { ADRESSES as ADRESSES_TROISIEME, migrer as migrerTroisieme } from '../../scripts/migrations/2026-10-06-1887-regles-navigation-progression.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const PREMIERE = 'scripts/migrations/2026-09-28-1887-regles-desc-vers-descref.mjs';
const git = (...args: string[]) => execFileSync('git', args, { cwd: RACINE, encoding: 'utf8', maxBuffer: 1 << 26 });

function preImage(): string {
  const ajout = git('log', '--diff-filter=A', '--format=%H', '--', PREMIERE).trim().split('\n').filter(Boolean).pop();
  return git('show', `${ajout ? `${ajout}^` : 'HEAD'}:${FICHIER}`);
}

/** Ce que les migrations possèdent : `id → { desc, descRef }`, dans l'ordre du fichier. */
const projection = (texte: string) =>
  (JSON.parse(texte) as { id: string; desc?: unknown; descRef?: unknown }[]).map(({ id, desc, descRef }) => ({ id, desc, descRef }));

/** Les livres que citent les entrées de `texte` adressées par les trois tables, par `book` : le domaine du lecteur des
 *  migrations. */
function livresCites(texte: string): { book: string }[] {
  const tables = new Set([ADRESSES_PREMIERE, ADRESSES_SECONDE, ADRESSES_TROISIEME].flatMap((t) => Object.keys(t)));
  return (JSON.parse(texte) as { id: string; source?: { book?: string } }[])
    .filter((e) => tables.has(e.id) && typeof e.source?.book === 'string').map((e) => ({ book: e.source!.book as string }));
}

/** Les échecs d'une migration, nommés par son étape. */
const echecsDe = (etape: string, r: { echecs: string[] }) => r.echecs.map((echec) => `${etape} : ${echec}`);

describe('migrations #1887 regles — aller-retour et rejeu', () => {
  it('la pré-image migrée par les trois scripts rend les adresses de l’arbre, et le rejeu est no-op', () => {
    const arbre = readFileSync(join(RACINE, FICHIER), 'utf8');
    const avant = preImage();
    expect(projection(avant), 'pre-image identique a l’arbre : l’aller-retour ne prouverait rien').not.toEqual(projection(arbre));
    const possedes = new Set(projection(avant).map((e) => e.id));
    const vivants = new Set(projection(arbre).map((e) => e.id));
    const attendues = new Map(projection(arbre).filter((e) => possedes.has(e.id)).map((e) => [e.id, e]));

    const ecarts = violationsDuLecteur((lecteur) => {
      const premiere = migrerPremiere(avant, lecteur);
      const seconde = migrerSeconde(premiere.texte, ADRESSES_SECONDE, lecteur);
      const troisieme = migrerTroisieme(seconde.texte, lecteur);
      const migrees = projection(troisieme.texte).filter((e) => vivants.has(e.id));
      const rejeux = [
        ['rejeu 2026-09-28', migrerPremiere(arbre, lecteur)],
        ['rejeu 2026-10-05', migrerSeconde(arbre, ADRESSES_SECONDE, lecteur)],
        ['rejeu 2026-10-06', migrerTroisieme(arbre, lecteur)],
      ] as const;
      return [
        ...echecsDe('2026-09-28', premiere), ...echecsDe('2026-10-05', seconde), ...echecsDe('2026-10-06', troisieme),
        ...(JSON.stringify(migrees.map((e) => e.id)) === JSON.stringify([...attendues.keys()]) ? [] : ['ids migrés ≠ ids de l’arbre, ou dans un autre ordre']),
        ...migrees.filter((e) => !isDeepStrictEqual(attendues.get(e.id), e)).map((e) => `${e.id} : migrée ≠ arbre`),
        ...rejeux.flatMap(([etape, rejeu]) => [
          ...echecsDe(etape, rejeu),
          ...(rejeu.gestes.length === 0 ? [] : [`${etape} : ${rejeu.gestes.length} geste(s)`]),
          ...(rejeu.texte === arbre ? [] : [`${etape} : texte réécrit`]),
        ]),
      ];
    }, { cites: livresCites(avant) });
    expect(ecarts).toEqual([]);
  });
});
