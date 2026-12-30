/** Les GLB et les dossiers d’essai des modèles modulaires. */
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256 } from './empreinte.ts';
import { ecrireGlb } from './glb.ts';
import { importerPersonnage as importerDuDepot } from './importer.ts';
import { GLB_DE_BASE } from './modeles.testkit.ts';

/** Les constructions d'essai des éléments sur base qu'importent ces tests : un `modele.py` par clé (`constructionManquante`,
 *  `importer.ts`). */
const CONSTRUCTIONS = (() => {
  const dossier = mkdtempSync(join(tmpdir(), 'constructions-'));
  for (const id of ['rigide--epee', 'accessoire--plumet', 'accessoire--baudrier', 'armure--baudrier']) {
    mkdirSync(join(dossier, 'humanoide', id), { recursive: true });
    writeFileSync(join(dossier, 'humanoide', id, 'modele.py'), '');
  }
  return dossier;
})();
export const importerPersonnage: typeof importerDuDepot = (a) => importerDuDepot({ constructions: CONSTRUCTIONS, ...a });

/** Un GLB minimal : en-tête glTF 2 et chunk JSON portant `nodes` et `animations`. */
export function glb(noeuds: readonly string[], animations: readonly string[], options: { skinned?: readonly string[]; joints?: readonly string[] } = {}): Uint8Array {
  return ecrireGlb({ asset: { version: '2.0' }, nodes: noeuds.map((name, mesh) => ({ name, mesh, ...(mesh === 0 ? { children: noeuds.map((_, i) => i).slice(1) } : {}), ...(options.skinned?.includes(name) ? { skin: 0 } : {}) })), meshes: noeuds.map(() => ({ primitives: [{ material: 0 }] })), materials: [{ name: 'texture_de_lame' }], skins: [{ joints: (options.joints ?? noeuds).map(n => noeuds.indexOf(n)) }], animations: animations.map((name) => ({ name })) }, null);
}

/** L'empreinte du GLB de la base de test (`GLB_DE_BASE`). */
export const EMPREINTE = sha256(GLB_DE_BASE);
/** Le nom de dépôt d'un texte de licence CC0 de contenu `texte` (`nomDeLicence`, `importer.ts`). */
export const nomCC0 = (texte: string) => `LICENSE-CC0-1.0-${sha256(Buffer.from(texte)).slice(0, 16)}.txt`;

export const dossiers: string[] = [];
export const temporaire = () => {
  const d = mkdtempSync(join(tmpdir(), 'asset-2948-'));
  dossiers.push(d);
  return d;
};

/** Chaque fichier du dossier `d` et ses octets. */
export const photo = (d: string) => readdirSync(d).sort().map((f) => [f, readFileSync(join(d, f)).toString('base64')]);

/** Un téléchargement qui sert `fichiers` par URL, 404 ailleurs, et consigne les URL demandées. */
export const serveur = (fichiers: Record<string, Uint8Array>) => {
  const demandes: string[] = [];
  const telecharger = async (url: string) => {
    demandes.push(url);
    const octets = fichiers[url];
    return { ok: !!octets, status: octets ? 200 : 404, arrayBuffer: async () => (octets ?? new Uint8Array()).slice().buffer };
  };
  return { demandes, telecharger };
};

export const muet = () => {};
