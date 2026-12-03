// La serrure des lectures brutes (#5037, #5573) dans un worker Vitest, qui l'installe par son setup
// (`vitest.config.ts`). Ce module n'est d'aucun projet et n'atteint pas la porte par ses imports statiques : la porte et
// la passerelle s'importent dynamiquement. Une cible lue sous passe est ABSENTE (une lecture admise rend ENOENT ou un
// dossier vide) ; seul le témoin du cas imbriqué liste un dossier présent, sous la passe de la porte.
// eslint-disable-next-line murs/ordre-total-imports -- le test APPELLE le globSync public pour prouver que la serrure juge le module appelant ; aucun ordre n'est consommé
import { globSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';

const DEPOT = fileURLToPath(new URL('..', import.meta.url));
const ABSENT = join(DEPOT, 'projets', 'roguelite', 'sonde-de-la-serrure-vitest');
const REFUS = /couvre projets\/ sans passe qui l'admette/;

it('une lecture brute de projets/ est refusée ; la passerelle la lit sous la passe de la porte', async () => {
  expect(() => readFileSync(ABSENT)).toThrow(REFUS);
  const { porteDuProjet } = await import('../scripts/guards/lib/porteDesProjets.mjs');
  const { listerDossier } = await import('../scripts/guards/lib/lister.mjs');
  expect(() => listerDossier(ABSENT, { absent: 'vide' })).toThrow(REFUS);
  expect(listerDossier(ABSENT, { porte: porteDuProjet('roguelite'), absent: 'vide' })).toEqual([]);
});

it('une lecture brute de Source/, zone armée par la configuration, est refusée, et la passerelle sans passe aussi', async () => {
  const absent = join(DEPOT, 'Source', 'sonde-de-la-serrure-vitest');
  const refus = /couvre Source\/ sans passe/;
  expect(() => readFileSync(absent)).toThrow(refus);
  const { listerDossier } = await import('../scripts/guards/lib/lister.mjs');
  expect(() => listerDossier(absent, { absent: 'vide' })).toThrow(refus);
});

it('une lecture publique que node rappelle sous une lecture enveloppée se juge pour le module de test, pas pour l’intercepteur', async () => {
  const { porteDuProjet } = await import('../scripts/guards/lib/porteDesProjets.mjs');
  const { listerDossier } = await import('../scripts/guards/lib/lister.mjs');
  const temoin = listerDossier(join(DEPOT, 'projets', 'roguelite', 'src', 'ui'), { porte: porteDuProjet('roguelite') });
  expect(temoin.filter((nom) => nom.endsWith('.ts')).length).toBeGreaterThan(0);
  expect(globSync('{..,x}/projets/roguelite/src/ui/*.ts', { cwd: join(DEPOT, 'src') })).toEqual([]);
});
