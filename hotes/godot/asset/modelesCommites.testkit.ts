import { copyFileSync, existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fichiersDuModele } from './modeles.ts';
import { CACHE_DES_MODELES, DOSSIER_DES_MODELES, recupererModeles, type ModeleEpingle } from './release.ts';

type ModelesAPoser = { source?: string; cache?: string; ids?: readonly string[] };

/** Pose les modèles épinglés de `source` sous un dossier de test, que `retirer` efface ; les seuls `ids` s'ils sont donnés. */
export async function poserLesModelesCommites({ source = DOSSIER_DES_MODELES, cache = CACHE_DES_MODELES, ids }: ModelesAPoser = {}): Promise<{ dossier: string; modeles: readonly ModeleEpingle[]; retirer: () => void }> {
  const dossier = mkdtempSync(join(tmpdir(), 'modeles-commites-'));
  const retirer = (): void => rmSync(dossier, { recursive: true, force: true });
  try {
    const { manifeste, provenance, glb } = fichiersDuModele('');
    const noms = new Set(ids ? ids.flatMap((id) => Object.values(fichiersDuModele(id))).filter((nom) => existsSync(join(source, nom))) : readdirSync(source));
    for (const nom of noms) {
      const estMetadata = nom.endsWith(manifeste) || nom.endsWith(provenance);
      const glbDuManifeste = nom.endsWith(glb) && noms.has(fichiersDuModele(nom.slice(0, -glb.length)).manifeste);
      if (estMetadata || glbDuManifeste) copyFileSync(join(source, nom), join(dossier, nom));
    }
    return { dossier, modeles: await recupererModeles({ dossier, cache, journal: () => {} }), retirer };
  } catch (e) {
    retirer();
    throw e;
  }
}

/** Les modèles commités (`poserLesModelesCommites`), disponibles jusqu'au retour de `lire`. */
export async function avecModelesCommites<T>(
  lire: (dossier: string, modeles: readonly ModeleEpingle[]) => T | Promise<T>, options?: ModelesAPoser,
): Promise<T> {
  const { dossier, modeles, retirer } = await poserLesModelesCommites(options);
  try { return await lire(dossier, modeles); } finally { retirer(); }
}
