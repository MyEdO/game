import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';
import { BaseSequencer, type TestSpecification } from 'vitest/node';
// @ts-expect-error - plugin ESM JS (pas de types)
import { proseSource } from './scripts/source/prose-source-plugin.mjs';
import { EXCLUSIONS_DE_LA_SUITE, RACINES_DE_LA_SUITE } from './scripts/guards/lib/racinesDeLaSuite.mjs';
import { argumentsDeGenerationCode, verdictDeGenerationCode } from './scripts/gates/generationCode.mjs';
import {
  DELAI_DE_TEST_MS,
  TAS_DE_RENOUVELLEMENT_MO,
  TAS_WORKER_MO,
  environnementDe,
  grouperParEnvironnement,
  lourdsDAbord,
  JEUNE_ESPACE_MO,
  VARIABLE_PARTIE,
} from './scripts/test/partition.mjs';
import { exportsEnValeurs } from './scripts/test/exportsEnValeurs.mjs';
import { forksRenouveles } from './scripts/test/ouvriers.mjs';
import { ARMEMENT_DU_SOURCE, envDeRendu } from './scripts/guards/lib/serrureDesProjets.mjs';

// La zone Source/ s'arme sous test (#5573) : ce processus, où joue `proseSource()`, et ses workers forks qui en héritent ;
// la génération de `registry-gen` n'est pas un test.
process.env[ARMEMENT_DU_SOURCE] = '1';

const racine = fileURLToPath(new URL('.', import.meta.url));

/** L'ordre de Vitest, la tête de la suite d'abord (`lourdsDAbord`), un environnement après l'autre : un worker ne sert que le sien
 *  (`grouperParEnvironnement`). */
class LourdsDAbord extends BaseSequencer {
  override async sort(fichiers: TestSpecification[]): Promise<TestSpecification[]> {
    const lourds = lourdsDAbord(await super.sort(fichiers), ({ moduleId }) => relative(racine, moduleId).split(sep).join('/'));
    return grouperParEnvironnement(lourds, ({ moduleId }) => environnementDe(readFileSync(moduleId, 'utf8')));
  }
}

export default defineConfig({
  plugins: [
    {
      // L'écran de combat chargé sous `?page=N` est celui d'une autre page : les modules qui tiennent son état le sont aussi.
      name: 'une-page-par-ecran-de-combat',
      enforce: 'pre',
      resolveId(source: string, importateur?: string) {
        const page = importateur?.match(/\?page=\w+$/)?.[0];
        return page && /^\.\/(?:cadreDuCombat|figurinesDuCombat|animationDuCoup)$/.test(source) ? `${resolve(dirname(importateur!), source)}.ts${page}` : undefined;
      },
    },
    {
      name: 'registry-gen',
      buildStart() {
        // Une partie de la suite suit un `npm ci`, qui vient d'écrire ces cibles ; le job `docs` les vérifie. #5041
        if (process.env[VARIABLE_PARTIE] !== undefined) return;
        const generation = spawnSync(process.execPath, ['scripts/docs/build-all.mjs', ...argumentsDeGenerationCode(true)], {
          cwd: racine,
          env: envDeRendu(),
          stdio: 'inherit',
        });
        const verdict = verdictDeGenerationCode(generation.status);
        if (verdict === 'differe') console.warn('registry-gen : vérification différée, l’écrivain des dérivés est tenu');
        if (verdict === 'echec') throw new Error(`registry-gen : cibles de code en échec (exit ${generation.status ?? generation.signal}) — npm run gen`);
      },
    },
    proseSource(),
    exportsEnValeurs(),
  ],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'node',
    include: RACINES_DE_LA_SUITE.map(({ motif }) => motif),
    exclude: [...EXCLUSIONS_DE_LA_SUITE],
    // `proseSource()` matérialise la prose de Source/, hors de la clé de ce cache (#5544).
    fsModuleCache: false,
    isolate: false,
    restoreMocks: true,
    pool: forksRenouveles(TAS_DE_RENOUVELLEMENT_MO),
    execArgv: [`--max-old-space-size=${TAS_WORKER_MO}`, `--max-semi-space-size=${JEUNE_ESPACE_MO}`],
    logHeapUsage: true,
    reporters: ['default', fileURLToPath(new URL('./scripts/test/dureesVitest.mjs', import.meta.url))],
    sequence: { sequencer: LourdsDAbord },
    testTimeout: DELAI_DE_TEST_MS,
    hookTimeout: DELAI_DE_TEST_MS,
    // Les tests `concurrent` d'un banc de lint partent ensemble, en une passe (`creerBancLint`).
    maxConcurrency: 200,
    setupFiles: [
      fileURLToPath(new URL('./scripts/gates/vitestSansEcriture.mjs', import.meta.url)),
      fileURLToPath(new URL('./scripts/guards/lib/intercepterLecturesDesProjets.mjs', import.meta.url)),
      resolve(racine, 'src/test-setup-noyau.ts'),
    ],
  },
});
