import { readdir, readFile, mkdir, rename, rm, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DESTINATIONS, ENTREES_OUTIL, SURFACE_CLAUDE, SURFACE_CODEX, buildExpectedOutputs, collectDiffs, validateRolePairs } from './compat-core.mjs';
import { INDEX } from '../guards/lib/git/reperes.mjs';
import { depotDe } from '../guards/lib/gitPorte.mjs';
import { ecrireBlob, poserDansIndex } from '../guards/lib/git/ecriture.mjs';
import { lireEnLot, listerImage } from '../guards/lib/git/images.mjs';
import { refusDeGit, reussi } from '../guards/lib/git/verdict.mjs';
import { SKILLS, racineDuManifeste } from '../mods/racines.mjs';
import { manifestesReguliersDeLIndex } from '../mods/manifestesIndex.mjs';

const CE_MODULE = fileURLToPath(import.meta.url);
const RACINE_DU_DEPOT = join(dirname(CE_MODULE), '..', '..');
const posix = (chemin) => chemin.replaceAll('\\', '/');
/** Le dossier des registres (`chargerRegistres`), relatif à la racine du dépôt. */
const DOSSIER_DES_REGISTRES = posix(relative(RACINE_DU_DEPOT, join(dirname(CE_MODULE), '..', 'hooks')));

/** Ce que `snapshot` lit : des fichiers, et des dossiers parcourus en entier. */
const FICHIERS_LUS = [SURFACE_CLAUDE, SURFACE_CODEX];
const DOSSIERS_LUS = [SKILLS.slice(0, -1), '.agents/skills', '.claude/agents', '.codex/agents'];
/** Les entrées NON-JS d'une production : ce que `snapshot` lit hors des `DESTINATIONS`. */
export const ENTREES_DU_PRODUCTEUR = [...FICHIERS_LUS, ...DOSSIERS_LUS].filter((rel) => !DESTINATIONS.some((r) => rel === r || rel.startsWith(`${r}/`)));
/** Les modules des registres (`chargerRegistres`), relatifs à la racine du dépôt. */
export const MODULES_DES_REGISTRES = ENTREES_OUTIL.map(({ module }) => `${DOSSIER_DES_REGISTRES}/${module}`);
/** Les racines du CODE d'une production : leur clôture d'imports (`clotureDImports`) en est la source ;
 *  les registres y sont nommés, chargés par un import calculé (`chargerRegistres`). */
export const RACINES_DU_PRODUCTEUR = [posix(relative(RACINE_DU_DEPOT, CE_MODULE)), ...MODULES_DES_REGISTRES];

/** Les registres des points d'entrée (`ENTREES_OUTIL`), lus dans les modules de `scripts/hooks/`. */
export async function chargerRegistres(dossierHooks = join(RACINE_DU_DEPOT, DOSSIER_DES_REGISTRES)) {
  return new Map(await Promise.all(ENTREES_OUTIL.map(async ({ script, module, exporte }) =>
    [script, (await import(pathToFileURL(join(dossierHooks, module)).href))[exporte]])));
}

async function snapshot(root) {
  const files = new Map();
  async function visit(rel) {
    for (const entry of await readdir(join(root, rel), { withFileTypes: true }).catch(() => [])) {
      const child = join(rel, entry.name).replaceAll('\\', '/');
      if (entry.isDirectory()) await visit(child);
      else if (!racineDuManifeste(child) || entry.isFile()) files.set(child, await readFile(join(root, child)));
    }
  }
  for (const rel of FICHIERS_LUS) {
    const data = await readFile(join(root, rel)).catch(() => null);
    if (data) files.set(rel, data);
  }
  for (const rel of DOSSIERS_LUS) await visit(rel);
  return files;
}

/**
 * Les dépendances de `runCompat` qui jouent la production sur l'INDEX du dépôt de `cwd` (celui que lit
 * git sous `env`, `GIT_INDEX_FILE` compris) : `snapshot` lit les blobs de l'index, `atomicWrite` et
 * `rm` posent (retirent) l'entrée dans l'index, puis sur le disque si le disque suivait l'index et que
 * `disque` le permet (l'essai à blanc des portes, `scripts/git-hooks/essai.mjs`, n'écrit que l'index).
 * @param {{ cwd: string, env?: NodeJS.ProcessEnv, disque?: boolean }} lieu
 */
export function dependancesDeLIndex({ cwd, env, disque = true }) {
  const depot = depotDe(cwd, { env });
  let lu = new Map();
  /** Le disque de `rel` porte-t-il le blob de l'index lu ? Sinon, un travail non stagé y vit : il reste. */
  const disqueSuitLIndex = async (rel) => {
    const disque = await readFile(join(depot.cwd, rel)).catch(() => null);
    const index = lu.get(rel) ?? null;
    return disque === null || index === null ? disque === index : disque.equals(index);
  };
  return {
    async snapshot() {
      const chemins = [...new Set(listerImage(depot, INDEX, ...FICHIERS_LUS, ...DOSSIERS_LUS))];
      const manifestes = new Set(manifestesReguliersDeLIndex(depot, chemins));
      const textes = lireEnLot(depot, INDEX, chemins.filter((rel) => !racineDuManifeste(rel) || manifestes.has(rel)));
      lu = new Map([...textes].filter(([, texte]) => texte !== null).map(([rel, texte]) => [rel, Buffer.from(texte, 'utf8')]));
      return lu;
    },
    async atomicWrite(root, rel, data) {
      const surDisque = await disqueSuitLIndex(rel);
      const sha = exiger(ecrireBlob(depot, data), `blob de ${rel}`).trim();
      exiger(poserDansIndex(depot, { index: undefined, entrees: [{ chemin: rel, mode: '100644', sha }] }), `index de ${rel}`);
      if (surDisque && disque) await atomicWrite(root, rel, data);
    },
    async rm(chemin, options) {
      const rel = posix(relative(depot.cwd, chemin));
      const surDisque = await disqueSuitLIndex(rel);
      exiger(poserDansIndex(depot, { index: undefined, entrees: [{ chemin: rel, retirer: true }] }), `index de ${rel}`);
      if (surDisque && disque) await rm(chemin, options);
    },
  };
}

/** La sortie d'une écriture git réussie ; un refus LÈVE, nommé par `quoi`. */
function exiger(union, quoi) {
  if (!reussi(union)) throw new Error(`${quoi} : ${refusDeGit(union)}`);
  return union.valeur.stdout;
}

function validationDiagnostics(files) {
  const claude = new Map();
  const codex = new Map();
  for (const [path, bytes] of files) {
    if (path.startsWith('.claude/agents/') && path.endsWith('.md')) claude.set(path.slice(15, -3), bytes.toString('utf8'));
    if (path.startsWith('.codex/agents/') && path.endsWith('.toml')) codex.set(path.slice(14, -5), bytes.toString('utf8'));
  }
  return validateRolePairs(claude, codex);
}

const sleep = (milliseconds) => new Promise((resolveSleep) => setTimeout(resolveSleep, milliseconds));

export async function atomicWrite(root, rel, data, io = {}) {
  const operations = { mkdir, writeFile, rename, rm, randomUUID, sleep, ...io };
  const destination = join(root, rel);
  const temporary = `${destination}.agents-sync-${operations.randomUUID()}`;
  await operations.mkdir(dirname(destination), { recursive: true });
  await operations.writeFile(temporary, data);
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await operations.rename(temporary, destination);
      return;
    } catch (error) {
      if (!['EPERM', 'EBUSY'].includes(error.code) || attempt === 2) {
        await operations.rm(temporary, { force: true });
        throw error;
      }
      await operations.sleep(10 * (attempt + 1));
    }
  }
}

export async function runCompat({ root, mode }, dependencies = {}) {
  if (!['sync', 'check'].includes(mode)) throw new Error(`mode invalide: ${mode}`);
  const takeSnapshot = dependencies.snapshot ?? snapshot;
  const writeAtomically = dependencies.atomicWrite ?? atomicWrite;
  const remove = dependencies.rm ?? rm;
  const registres = dependencies.registres ?? await chargerRegistres();
  const actual = await takeSnapshot(root);
  const expected = buildExpectedOutputs(actual, registres);
  const diagnostics = [...collectDiffs(expected, actual), ...validationDiagnostics(actual)];
  if (mode === 'sync') {
    const unsafe = diagnostics.filter((item) => item.safe === false || item.type.startsWith('unsafe-'));
    if (unsafe.length) return diagnostics;
    for (const item of diagnostics.filter((entry) => entry.safe)) {
      const data = expected.files.get(item.destination);
      if (data) await writeAtomically(root, item.destination, data);
      else if (item.type === 'orphan') await remove(join(root, item.destination), { force: true });
    }
    const refreshed = await takeSnapshot(root);
    return [...collectDiffs(buildExpectedOutputs(refreshed, registres), refreshed), ...validationDiagnostics(refreshed)];
  }
  return diagnostics;
}

if (import.meta.main) {
  const mode = process.argv[2];
  const root = resolve(process.argv[3] ?? RACINE_DU_DEPOT);
  const diagnostics = await runCompat({ root, mode });
  if (diagnostics.length) {
    process.stderr.write(`${diagnostics.map((d) => `${d.family}:${d.type}:${d.destination}: ${d.message}`).join('\n')}\n`);
    process.exitCode = 1;
  }
}
