/**
 * LES MODÈLES 3D EN RELEASE (#2948) : un GLB
 * et sa source `.blend` ne vivent pas dans git, mais comme fichiers des Releases du dépôt, nommés par leur SHA-256 et
 * rangés dans la Release du premier caractère de leur nom (`releaseDe`). Le dépôt commite, par modèle, le manifeste
 * (`<id>.manifeste.json`) et la provenance (`<id>.provenance.json`), qui porte l'empreinte. `recupererModeles` tire de
 * sa Release le GLB qui manque dans le cache, le vérifie et le dépose sous le nom que le dossier des modèles attend ;
 * `publierAssets` y verse ceux qui n'y sont pas. Un modèle dont la provenance
 * porte `hors_release` (`CLE_HORS_RELEASE`) vit sur le poste seulement : ni dans une Release, ni suivi par git
 * (`suivisHorsRelease`). Les textures du sol et les sons y vivent de même (`./epingles.ts`, #3476).
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { dirname, extname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ecrireTexteAtomique } from '../../../scripts/guards/lib/ecritureJsonAtomique.mjs';
import { CLE_HORS_RELEASE, DOSSIER_DES_MODELES, FICHIER_DE_LICENCE } from './dossierDeProduction.ts';
import { EMPREINTE, sha256 } from './empreinte.ts';
import { estObjet } from '../../../src/lib/objet.mjs';
import { lireGlb } from './glb.ts';
import { estBase, fichiersDuModele, indexerModeles, validerModele, type BaseLivree, type EntreeDeModele } from './modeles.ts';

/** Le dépôt dont les Releases portent les modèles. */
export const DEPOT = 'MyEdO/game';

/** Le préfixe du tag des Releases des modèles : leurs fichiers sont nommés par leur contenu, une version par tag
 *  n'ajouterait rien. */
export const PREFIXE_DES_RELEASES = 'modeles-3d';

/** La Release du fichier `nom` (`nomDAsset`), par le premier caractère hexadécimal de son empreinte : GitHub plafonne
 *  une Release à 1 000 fichiers (#4823). */
export const releaseDe = (nom: string): string => `${PREFIXE_DES_RELEASES}-${nom[0]}`;

/** Le cache des fichiers tirés de la Release, hors de l'arbre : la CI le met en cache sous ce chemin (`ci.yml`). */
export const CACHE_DES_MODELES = join(homedir(), '.cache', 'wfrp-modeles-3d');

/** Lève, au nom de `nom`, si la somme de `octets` n'est pas `attendue`. */
export function verifierSomme(nom: string, octets: Uint8Array, attendue: string): void {
  const somme = sha256(octets);
  if (somme !== attendue) throw new Error(`${nom} : SHA-256 ${somme}, ${attendue} attendue`);
}

/** La somme SHA-256 du fichier `chemin`, ou `null` s'il est absent. */
const sommeDuFichier = (chemin: string): string | null => (existsSync(chemin) ? sha256(readFileSync(chemin)) : null);

/** Le marqueur des fichiers vérifiés et des manifestes acceptés (`verifiesDu`), dans le cache. */
export const MARQUEUR_DES_VERIFIES = 'verifies.json';

/** La racine du dépôt : `empreinteDesSources` y lit les sources par leur chemin relatif. */
const RACINE_DU_DEPOT = fileURLToPath(new URL('../../..', import.meta.url));

/** Le chemin, relatif à la racine du dépôt, de l'import relatif `specifieur` du module `depuis` (relatif aussi), tel
 *  que Vite le résout, ou `undefined`. */
const resoudreLImport = (depuis: string, specifieur: string): string | undefined =>
  ['', '.ts', '.tsx', '.mjs', '.js', '/index.ts'].map((suffixe) => join(dirname(depuis), specifieur) + suffixe).find((c) => existsSync(resolve(RACINE_DU_DEPOT, c)) && statSync(resolve(RACINE_DU_DEPOT, c)).isFile());

/** Les imports et exports relatifs d'un module, dynamiques compris. */
const IMPORT_RELATIF = /\b(?:from|import)\s*\(?\s*['"](\.{1,2}\/[^'"]+)['"]/g;

/** L'empreinte SHA-256 des fichiers atteints par les imports relatifs du validateur, lue depuis `RACINE_DU_DEPOT`.
 *  La marche suit les imports des dialectes que `resoudreLImport` essaie pour les modules sans extension. Un fichier
 *  explicitement importé hors de ces dialectes, comme un JSON, contribue par ses octets en tant que feuille. */
export function empreinteDesSources(entree: string): string {
  const vus = new Set<string>();
  const pile = [relative(RACINE_DU_DEPOT, entree)];
  while (pile.length) {
    const fichier = pile.pop() as string;
    if (vus.has(fichier)) continue;
    vus.add(fichier);
    if (!/\.(?:ts|tsx|mjs|js)$/.test(fichier)) continue;
    for (const [, specifieur] of readFileSync(resolve(RACINE_DU_DEPOT, fichier), 'utf8').matchAll(IMPORT_RELATIF)) {
      const cible = resoudreLImport(fichier, specifieur as string);
      if (cible !== undefined) pile.push(cible);
    }
  }
  const empreinte = createHash('sha256');
  for (const fichier of [...vus].sort()) {
    const chemin = resolve(RACINE_DU_DEPOT, fichier);
    empreinte.update(chemin).update(readFileSync(chemin));
  }
  return empreinte.digest('hex');
}

/** L'empreinte du validateur des modèles (`validerModele`, `./modeles.ts`), calculée une fois par processus. */
let empreinteDuValidateur: string | undefined;
const validateur = (): string => (empreinteDuValidateur ??= empreinteDesSources(resolve(dirname(fileURLToPath(import.meta.url)), 'modeles.ts')));

/** Ce que le marqueur garde d'un manifeste accepté contre son GLB : la clé de ce verdict (`verdictsDuDossier`), et les
 *  os qui portent les meshes rigides du GLB (`osDesRigides`). */
interface Acceptation {
  readonly cle: string;
  readonly os: readonly string[];
}
const estAcceptation = (v: unknown): v is Acceptation => estObjet(v) && typeof v.cle === 'string' && Array.isArray(v.os) && v.os.every((o) => typeof o === 'string');

/** Les fichiers du projet vérifiés par leur somme et les manifestes acceptés contre leur GLB, notés dans le cache
 *  `cache` (`MARQUEUR_DES_VERIFIES`). Pour un fichier, par chemin, la taille, la date et l'empreinte du fichier à sa
 *  dernière vérification réussie : `inchange` dit qu'il a encore la taille et la date notées pour cette empreinte, sa
 *  somme ne se recalcule pas. Un fichier altéré sans que changent sa taille ni sa date passe donc pour vérifié, comme
 *  sous make ou rsync ; retirer le marqueur force la vérification complète. Pour un manifeste, par chemin, la clé de
 *  son dernier verdict d'acceptation (`accepte`, `accepter`, `verdictsDuDossier`) ; aucun refus ne s'y note. `ecrire`
 *  oublie ce qui n'est plus sur le disque. Un marqueur absent ou illisible ne note rien. */
export function verifiesDu(cache: string): {
  inchange(chemin: string, empreinte: string): boolean;
  noter(chemin: string, empreinte: string): void;
  accepte(chemin: string, cle: string): readonly string[] | undefined;
  accepter(chemin: string, cle: string, os: readonly string[]): void;
  ecrire(): void;
} {
  const marqueur = join(cache, MARQUEUR_DES_VERIFIES);
  let sommes: Record<string, string> = {};
  let acceptes: Record<string, Acceptation> = {};
  try {
    const lu: unknown = JSON.parse(readFileSync(marqueur, 'utf8'));
    if (estObjet(lu) && estObjet(lu.sommes)) sommes = Object.fromEntries(Object.entries(lu.sommes).filter((e): e is [string, string] => typeof e[1] === 'string'));
    if (estObjet(lu) && estObjet(lu.acceptes)) acceptes = Object.fromEntries(Object.entries(lu.acceptes).filter((e): e is [string, Acceptation] => estAcceptation(e[1])));
  } catch {
    sommes = {};
  }
  const signature = (chemin: string, empreinte: string): string => {
    const { size, mtimeMs } = statSync(chemin);
    return `${size}:${mtimeMs}:${empreinte}`;
  };
  const presents = <T>(notes: Record<string, T>) => Object.fromEntries(Object.entries(notes).filter(([chemin]) => existsSync(chemin)));
  return {
    inchange: (chemin, empreinte) => existsSync(chemin) && sommes[chemin] === signature(chemin, empreinte),
    noter: (chemin, empreinte) => {
      sommes[chemin] = signature(chemin, empreinte);
    },
    accepte: (chemin, cle) => (acceptes[chemin]?.cle === cle ? acceptes[chemin].os : undefined),
    accepter: (chemin, cle, os) => {
      acceptes[chemin] = { cle, os };
    },
    ecrire: () => ecrireTexteAtomique(marqueur, JSON.stringify({ sommes: presents(sommes), acceptes: presents(acceptes) })),
  };
}

/** Les os, sans doublon, qui portent les meshes sans skin du GLB `octets` (`lireGlb`). */
export const osDesRigides = (octets: Uint8Array): string[] => [...new Set(lireGlb(octets).meshes.flatMap((m) => (m.skinne || m.os === null ? [] : [m.os])))];

/** Le verdict d'un manifeste du dossier : accepté, avec les os de ses meshes rigides (`osDesRigides`), ou refusé. */
export type VerdictDuDossier = { readonly ok: true; readonly os: readonly string[] } | { readonly ok: false; readonly refus: readonly string[] };

/** Chaque manifeste de `dossier` jugé contre son GLB (`validerModele`), les bases d'abord, un élément contre la base
 *  du dossier qu'il nomme ; `erreurs` porte le manifeste illisible et le GLB qui ne s'ouvre pas. Un manifeste que le
 *  marqueur du cache `cache` (`verifiesDu`) accepte sous la même clé ne se rejuge pas : la clé tient la taille et la
 *  date de son GLB et l'empreinte de son contenu, pour un élément celles de sa base, et l'empreinte du validateur
 *  (`empreinteDesSources`) : une règle changée rejuge tout. Un refus se rejuge à chaque appel. `valides` compte les manifestes
 *  jugés pour de bon. */
export function verdictsDuDossier(dossier: string, cache: string = CACHE_DES_MODELES): {
  readonly verdicts: readonly { readonly id: string; readonly brut: unknown; readonly verdict: VerdictDuDossier }[];
  readonly erreurs: readonly string[];
  readonly valides: number;
} {
  const { entrees, erreurs } = manifestesDesModeles(dossier);
  const verifies = verifiesDu(cache);
  const glb = (id: string) => join(dossier, fichiersDuModele(id).glb);
  const signatures = new Map<string, string>();
  for (const { id, brut } of entrees) {
    try {
      const { size, mtimeMs } = statSync(glb(id));
      signatures.set(id, `${size}:${mtimeMs}:${sha256(new TextEncoder().encode(JSON.stringify(brut)))}`);
    } catch (e) {
      erreurs.push(`${fichiersDuModele(id).glb} : ${(e as NodeJS.ErrnoException).code ?? (e as Error).message}`);
    }
  }
  const livrees = entrees.filter((e) => signatures.has(e.id)).sort((a, b) => Number(estBase(b.brut)) - Number(estBase(a.brut)));
  const nomDeBase = (brut: unknown): string | undefined => (estObjet(brut) && typeof brut.base === 'string' ? brut.base : undefined);
  const basesLivrees = new Map(livrees.filter((e) => estBase(e.brut)).map((e) => [nomDeBase(e.brut) as string, e]));
  const cleDe = ({ id, brut }: EntreeDeModele): string => {
    const base = estBase(brut) ? undefined : basesLivrees.get(nomDeBase(brut) ?? '');
    return [validateur(), signatures.get(id), ...(base ? [signatures.get(base.id)] : [])].join('|');
  };
  const octets = new Map<string, Uint8Array>();
  const lire = (id: string): Uint8Array => octets.get(id) ?? octets.set(id, readFileSync(glb(id))).get(id) as Uint8Array;
  const bases = new Map<string, BaseLivree>();
  const baseDe = (brut: unknown): ReadonlyMap<string, BaseLivree> => {
    const nom = nomDeBase(brut);
    const base = estBase(brut) || nom === undefined ? undefined : basesLivrees.get(nom);
    if (nom !== undefined && base && !bases.has(nom)) bases.set(nom, { brut: base.brut, octets: lire(base.id) });
    return bases;
  };
  let valides = 0;
  const verdicts = livrees.map((entree) => {
    const { id, brut } = entree;
    const manifeste = join(dossier, fichiersDuModele(id).manifeste);
    const cle = cleDe(entree);
    const garde = verifies.accepte(manifeste, cle);
    if (garde !== undefined) return { id, brut, verdict: { ok: true, os: garde } as const };
    valides++;
    const v = validerModele(brut, lire(id), baseDe(brut));
    if (!v.ok) return { id, brut, verdict: v };
    const os = osDesRigides(lire(id));
    verifies.accepter(manifeste, cle, os);
    return { id, brut, verdict: { ok: true, os } as const };
  });
  verifies.ecrire();
  return { verdicts, erreurs, valides };
}

/** Le fichier `chemin` gardé s'il a la somme `attendue` ; sinon les octets de `tirer()`, vérifiés au nom de `nom`
 *  (`verifierSomme`), écrits atomiquement sous `chemin` (`ecrireTexteAtomique`). */
export async function enCacheOuTire(chemin: string, attendue: string, nom: string, tirer: () => Promise<Uint8Array>): Promise<void> {
  if (sommeDuFichier(chemin) === attendue) return;
  const octets = await tirer();
  verifierSomme(nom, octets, attendue);
  ecrireTexteAtomique(chemin, octets);
}

/** Les extensions d'un fichier de la Release. */
export const EXTENSIONS_D_ASSET = ['glb', 'blend', 'jpg', 'webp', 'png', 'ogg', 'mp3'] as const;
type ExtensionDAsset = (typeof EXTENSIONS_D_ASSET)[number];

/** Le nom, dans la Release, du fichier d'empreinte `empreinte`. */
export const nomDAsset = (empreinte: string, extension: ExtensionDAsset): string => `${empreinte}.${extension}`;

/** L'URL publique du fichier `nom` de sa Release (`releaseDe`). */
export const urlDAsset = (nom: string): string => `https://github.com/${DEPOT}/releases/download/${releaseDe(nom)}/${nom}`;

/** Le point d'API de la Release `release` : ses fichiers, chacun avec l'URL d'API de ses octets (#3680). */
export const urlApiDeLaRelease = (release: string): string => `https://api.github.com/repos/${DEPOT}/releases/tags/${release}`;

export { DOSSIER_DES_MODELES };

/** La licence d'un composant, telle que la production la déclare dans `components.<id>.asset`. */
export interface LicenceDeComposant {
  /** `license_basis` : sur quoi la production fonde la licence. */
  readonly base: string;
  /** La valeur des lignes `# license` de `explicit_header`, l'en-tête du fichier source. */
  readonly en_tete: readonly string[];
  /** `packs[].announced_license` : la licence que la page du pack annonce. */
  readonly annoncees: readonly string[];
}

/** La licence d'un pack, que déclare un fichier `LICENSE*.txt` du dossier de production (`licenceDeclaree`). */
export interface LicenceDePack {
  /** Le nom du texte déposé, dérivé de son identifiant SPDX et de son empreinte (`importer.ts`). */
  readonly fichier: string;
  readonly licence: string;
}

/** Un pack source du modèle (`packs_sources.<pack>` du dossier de production) : clips, corps ou tout autre. */
export interface PackSource {
  readonly pack: string;
  /** Le nom de la source, fichier ou dossier (le `data` de MPFB), sans son chemin. */
  readonly fichier: string;
  readonly sha256: string;
  /** Le texte de licence déposé qu'il porte (`LicenceDePack.fichier`), partagé ou non avec d'autres packs. */
  readonly licence: string;
}

/** La provenance commitée d'un modèle (`fichiersDuModele(id).provenance`). */
export interface Provenance {
  readonly model: string;
  readonly model_sha256: string;
  /** L'empreinte de la source `.blend`, versée dans la Release à côté du GLB, si la production en livre une. */
  readonly source_sha256?: string;
  readonly importe_le: string;
  readonly licences: Readonly<Record<string, LicenceDeComposant>>;
  readonly licences_de_pack: readonly LicenceDePack[];
  readonly packs_sources: readonly PackSource[];
  /** La raison verbatim d'une production hors Release (`CLE_HORS_RELEASE`) : le modèle vit sur le poste seulement. */
  readonly hors_release?: string;
}

/** Les ids des fichiers de `fichiers` qui portent le nom `nom` de `fichiersDuModele`. */
const idsPar = (fichiers: readonly string[], nom: 'manifeste' | 'provenance'): Set<string> => {
  const suffixe = fichiersDuModele('')[nom];
  return new Set(fichiers.filter((f) => f.endsWith(suffixe)).map((f) => f.slice(0, -suffixe.length)));
};

/** Le JSON du fichier `chemin`, ou l'écart qui nomme le fichier illisible. */
function lireJsonNomme(chemin: string, nom: string): { readonly valeur: unknown } | { readonly erreur: string } {
  try {
    return { valeur: JSON.parse(readFileSync(chemin, 'utf8')) };
  } catch (e) {
    return { erreur: `${nom} : JSON illisible (${(e as Error).message})` };
  }
}

/** Un modèle que sa provenance épingle : le nom de son GLB dans le projet, son empreinte, les textes de licence
 *  qu'elle nomme (`licences_de_pack[].fichier`) et, hors Release, sa raison. */
export interface ModeleEpingle {
  readonly id: string;
  readonly model: string;
  readonly empreinte: string;
  readonly licences: readonly string[];
  readonly hors_release?: string;
}

export function manifestesDesModeles(dossier: string): { entrees: EntreeDeModele[]; erreurs: string[] } {
  const entrees: EntreeDeModele[] = [];
  const erreurs: string[] = [];
  if (!existsSync(dossier)) return { entrees, erreurs };
  for (const id of idsPar(readdirSync(dossier).sort(), 'manifeste')) {
    const nom = fichiersDuModele(id).manifeste;
    const lu = lireJsonNomme(join(dossier, nom), nom);
    if ('erreur' in lu) erreurs.push(lu.erreur);
    else entrees.push({ id, brut: lu.valeur });
  }
  return { entrees, erreurs };
}

/** Les modèles du dossier `dossier`, épinglés par leur provenance, ou les écarts : un manifeste sans provenance, une
 *  provenance sans manifeste, une provenance illisible, un `model` autre que `<id>.glb`, une empreinte qui n'est pas
 *  un SHA-256. */
export function modelesEpingles(dossier: string): { readonly modeles: readonly ModeleEpingle[]; readonly erreurs: readonly string[] } {
  const fichiers = readdirSync(dossier).sort();
  const manifestes = idsPar(fichiers, 'manifeste');
  const provenances = idsPar(fichiers, 'provenance');
  const erreurs = [
    ...[...manifestes].filter((id) => !provenances.has(id)).map((id) => `${fichiersDuModele(id).manifeste} : provenance ${fichiersDuModele(id).provenance} absente`),
    ...[...provenances].filter((id) => !manifestes.has(id)).map((id) => `${fichiersDuModele(id).provenance} : manifeste ${fichiersDuModele(id).manifeste} absent`),
  ];
  const modeles: ModeleEpingle[] = [];
  const lus = manifestesDesModeles(dossier);
  erreurs.push(...lus.erreurs, ...indexerModeles(lus.entrees).refus);
  for (const id of provenances) {
    const f = fichiersDuModele(id);
    const lu = lireJsonNomme(join(dossier, f.provenance), f.provenance);
    if ('erreur' in lu) {
      erreurs.push(lu.erreur);
      continue;
    }
    const p = estObjet(lu.valeur) ? lu.valeur : {};
    if (p.model !== f.glb) erreurs.push(`${f.provenance} : model « ${String(p.model)} », ${f.glb} attendu`);
    else if (typeof p.model_sha256 !== 'string' || !EMPREINTE.test(p.model_sha256)) erreurs.push(`${f.provenance} : model_sha256 « ${String(p.model_sha256)} » n'est pas un SHA-256`);
    else {
      const licences = (Array.isArray(p.licences_de_pack) ? p.licences_de_pack : []).flatMap((l) => (estObjet(l) && typeof l.fichier === 'string' ? [l.fichier] : []));
      const horsRelease = p[CLE_HORS_RELEASE];
      modeles.push({ id, model: f.glb, empreinte: p.model_sha256, licences, ...(typeof horsRelease === 'string' ? { hors_release: horsRelease } : {}) });
    }
  }
  return { modeles, erreurs };
}

/** Les fichiers de `suivis` (noms suivis par git dans le dossier des modèles) qui n'ont pas à l'être : ceux d'un modèle
 *  de `modeles` hors Release (`<id>.*`), et tout texte de licence qu'aucun modèle publié ne nomme. */
export function suivisHorsRelease(modeles: readonly ModeleEpingle[], suivis: readonly string[]): string[] {
  const publies = modeles.filter((m) => m.hors_release === undefined);
  const licencesPubliees = new Set(publies.flatMap((m) => m.licences));
  const prefixes = modeles.filter((m) => m.hors_release !== undefined).map((m) => `${m.id}.`);
  return suivis.filter((f) => prefixes.some((p) => f.startsWith(p)) || (FICHIER_DE_LICENCE.test(f) && !licencesPubliees.has(f)));
}

/** Un fichier de la Release : son nom au projet et son empreinte. */
export interface FichierEpingle {
  readonly fichier: string;
  readonly empreinte: string;
}

/** Un fichier absent de la Release : elle répond 404 sur son empreinte. */
export class AssetIntrouvable extends Error {
  constructor({ fichier, empreinte }: FichierEpingle, release: string, url: string, constat = 'HTTP 404') {
    super(`${fichier} (${empreinte}) : ${constat} sur ${url}, absent de la Release ${release} de ${DEPOT}`);
    this.name = 'AssetIntrouvable';
  }
}

/** Une Release qui ne répond pas : réseau coupé, ou tout statut HTTP autre que 404. */
export class ReleaseInjoignable extends Error {
  constructor({ fichier, empreinte }: FichierEpingle, release: string, url: string, raison: string) {
    super(`${fichier} (${empreinte}) : Release ${release} de ${DEPOT} injoignable sur ${url} (${raison})`);
    this.name = 'ReleaseInjoignable';
  }
}

export type Telecharger = (url: string, init?: { readonly headers: Readonly<Record<string, string>> }) => Promise<{ readonly ok: boolean; readonly status: number; arrayBuffer(): Promise<ArrayBuffer> }>;

/** Les octets rendus par `url`, `{ status }` sur un statut autre que 2xx, `{ raison }` sur une erreur réseau avant ou
 *  pendant le corps de la réponse. */
async function demander(telecharger: Telecharger, url: string, headers: Readonly<Record<string, string>> = {}): Promise<Uint8Array | { readonly status?: number; readonly raison: string }> {
  try {
    const reponse = await telecharger(url, { headers });
    if (!reponse.ok) return { status: reponse.status, raison: `HTTP ${reponse.status}` };
    try {
      return new Uint8Array(await reponse.arrayBuffer());
    } catch (e) {
      return { raison: `corps de la réponse interrompu : ${(e as Error).message}` };
    }
  } catch (e) {
    return { raison: (e as Error).message };
  }
}

/** La liste des fichiers de la Release `release` (`urlApiDeLaRelease`), lue une fois par `Telecharger` et par Release :
 *  nom → URL d'API de ses octets, ou `{ raison }` quand l'API ne répond pas. */
const listesDeLaRelease = new WeakMap<Telecharger, Map<string, Promise<ReadonlyMap<string, string> | { readonly raison: string }>>>();
const listeDeLaRelease = (telecharger: Telecharger, release: string) => {
  const listes = listesDeLaRelease.get(telecharger) ?? new Map();
  listesDeLaRelease.set(telecharger, listes);
  const lue = listes.get(release) ?? demander(telecharger, urlApiDeLaRelease(release), { accept: 'application/vnd.github+json' }).then((reponse) => {
    if (!(reponse instanceof Uint8Array)) return reponse;
    const lu: unknown = JSON.parse(new TextDecoder().decode(reponse));
    const assets: unknown[] = estObjet(lu) && Array.isArray(lu.assets) ? lu.assets : [];
    return new Map(assets.flatMap((a) => (estObjet(a) && typeof a.name === 'string' && typeof a.url === 'string' ? [[a.name, a.url] as const] : [])));
  });
  listes.set(release, lue);
  return lue;
};

/** Les octets de `epingle`, d'extension `extension`, tirés de sa Release (`releaseDe`) : par son lien direct, puis, sur
 *  toute autre réponse qu'un 404 ou une erreur réseau, par le point d'API de cette Release (`urlApiDeLaRelease`, #3680) ;
 *  `AssetIntrouvable` sur un 404 ou un fichier que la Release ne liste pas, `ReleaseInjoignable` quand les deux chemins
 *  échouent. */
export async function tirerDeLaRelease(epingle: FichierEpingle, extension: ExtensionDAsset, telecharger: Telecharger, journal: (ligne: string) => void): Promise<Uint8Array> {
  const nom = nomDAsset(epingle.empreinte, extension);
  const release = releaseDe(nom);
  const url = urlDAsset(nom);
  journal(`[release] ${epingle.fichier} : téléchargement de ${url}`);
  const direct = await demander(telecharger, url);
  if (direct instanceof Uint8Array) return direct;
  if (direct.status === 404) throw new AssetIntrouvable(epingle, release, url);
  const api = urlApiDeLaRelease(release);
  journal(`[release] ${epingle.fichier} : ${direct.raison} sur le lien direct, nouvel essai par ${api}`);
  const liste = await listeDeLaRelease(telecharger, release);
  if ('raison' in liste) throw new ReleaseInjoignable(epingle, release, url, `${direct.raison} ; API : ${liste.raison}`);
  const urlDAPI = liste.get(nom);
  if (urlDAPI === undefined) throw new AssetIntrouvable(epingle, release, api, `${nom} non listé`);
  const octets = await demander(telecharger, urlDAPI, { accept: 'application/octet-stream' });
  if (!(octets instanceof Uint8Array)) throw new ReleaseInjoignable(epingle, release, url, `${direct.raison} ; API : ${octets.raison}`);
  return octets;
}

/** Dépose dans `dossier` le GLB de chaque modèle épinglé et le garde dans le cache `cache` : le GLB du projet s'il a
 *  la somme épinglée (le cache s'en amorce), sinon celui du cache, sinon tiré de la Release ; tout fichier se vérifie
 *  par sa somme et s'écrit atomiquement, sauf le GLB du projet inchangé depuis sa dernière vérification (`verifiesDu`).
 *  Chaque manifeste se juge ensuite contre son GLB (`verdictsDuDossier`). Lève à la première provenance fausse, au
 *  premier fichier introuvable ou de somme fausse, au premier manifeste refusé. */
export async function recupererModeles({ dossier, cache = CACHE_DES_MODELES, telecharger = fetch, journal = console.log }: {
  dossier: string;
  cache?: string;
  telecharger?: Telecharger;
  journal?: (ligne: string) => void;
}): Promise<readonly ModeleEpingle[]> {
  const { modeles, erreurs } = modelesEpingles(dossier);
  if (erreurs.length) throw new Error(`modèles mal épinglés :\n  ${erreurs.join('\n  ')}`);
  const verifies = verifiesDu(cache);
  let resommes = 0;
  for (const modele of modeles) {
    const enCache = join(cache, nomDAsset(modele.empreinte, 'glb'));
    const dansLeProjet = join(dossier, modele.model);
    if (verifies.inchange(dansLeProjet, modele.empreinte)) continue;
    resommes++;
    const duProjet = sommeDuFichier(dansLeProjet) === modele.empreinte;
    if (modele.hors_release !== undefined && !duProjet) throw new Error(`[hors-release] ${modele.model} (${modele.empreinte}) : ${modele.hors_release} ; absent de la Release, GLB du poste attendu (reconstruire puis réimporter)`);
    await enCacheOuTire(enCache, modele.empreinte, modele.model, async () => (duProjet ? readFileSync(dansLeProjet) : tirerDeLaRelease({ fichier: modele.model, empreinte: modele.empreinte }, 'glb', telecharger, journal)));
    if (!duProjet) ecrireTexteAtomique(dansLeProjet, readFileSync(enCache));
  }
  const { verdicts, erreurs: illisibles, valides } = verdictsDuDossier(dossier, cache);
  if (illisibles.length) throw new Error(`modèles illisibles :\n  ${illisibles.join('\n  ')}`);
  for (const { id, verdict } of verdicts) {
    if (!verdict.ok) throw new Error(`${fichiersDuModele(id).manifeste} refusé contre ${fichiersDuModele(id).glb} :\n  ${verdict.refus.join('\n  ')}`);
  }
  const notes = verifiesDu(cache);
  for (const modele of modeles) notes.noter(join(dossier, modele.model), modele.empreinte);
  notes.ecrire();
  journal(`[modèles] ${modeles.length} modèle(s), ${resommes} vérifié(s) par leur SHA-256, ${valides} manifeste(s) validé(s) contre leur GLB, les autres inchangés depuis leur vérification ; cache ${cache}`);
  return modeles;
}

/** Un fichier à verser dans la Release : son chemin local, son nom d'asset (`nomDAsset`). */
export interface AssetAPublier {
  readonly chemin: string;
  readonly nom: string;
}

/** Le GLB de chaque modèle épinglé de `dossier` que la Release porte, sous le nom de son empreinte ; un modèle tenu hors
 *  Release n'y va pas. Lève sur les modèles mal épinglés. */
export function modelesAPublier(dossier: string = DOSSIER_DES_MODELES): AssetAPublier[] {
  const { modeles, erreurs } = modelesEpingles(dossier);
  if (erreurs.length) throw new Error(`modèles mal épinglés :\n  ${erreurs.join('\n  ')}`);
  return modeles.filter((m) => m.hors_release === undefined).map((m) => ({ chemin: join(dossier, m.model), nom: nomDAsset(m.empreinte, 'glb') }));
}

/** Lance `gh` avec `args` : son code de sortie et ses sorties. */
export type Gh = (args: readonly string[]) => { readonly status: number | null; readonly stdout: string; readonly stderr: string };

const ghReel: Gh = (args) => {
  const r = spawnSync('gh', args, { encoding: 'utf8', timeout: 600_000 });
  return { status: r.error ? null : r.status, stdout: r.stdout ?? '', stderr: r.error ? r.error.message : (r.stderr ?? '') };
};

/** Verse dans sa Release (`releaseDe`, créée au premier appel, en préversion) chacun des `assets` qu'elle ne porte pas
 *  encore, une fois par nom (plusieurs modèles peuvent partager un GLB). Rend les noms versés ; lève, avant tout
 *  versement, sur un fichier dont l'empreinte n'est pas celle de son nom, et, avec la sortie de `gh`, à son premier échec. */
export function publierAssets(assets: readonly AssetAPublier[], gh: Gh = ghReel): readonly string[] {
  const appeler = (args: readonly string[]) => {
    const r = gh(args);
    if (r.status !== 0) throw new Error(`gh ${args.join(' ')} : code ${String(r.status)}\n${r.stderr.trim()}`);
    return r.stdout;
  };
  const presentsDans = (release: string): ReadonlySet<string> => {
    const vue = gh(['release', 'view', release, '--repo', DEPOT, '--json', 'assets']);
    if (vue.status === 0) return new Set((JSON.parse(vue.stdout) as { assets: { name: string }[] }).assets.map((a) => a.name));
    if (!/release not found/i.test(vue.stderr)) throw new Error(`gh release view ${release} : code ${String(vue.status)}\n${vue.stderr.trim()}`);
    const prefixe = release.slice(PREFIXE_DES_RELEASES.length + 1);
    appeler(['release', 'create', release, '--repo', DEPOT, '--prerelease', '--latest=false', '--title', `Modèles 3D ${prefixe}`, '--notes', `Modèles 3D du projet Godot, nommés par leur SHA-256 (#2948), dont le nom commence par ${prefixe} : chaque fichier va à la Release ${PREFIXE_DES_RELEASES}-<premier caractère de son nom>, GitHub plafonnant une Release à 1 000 fichiers (#4823). Chaque fichier est épinglé par la provenance commitée hotes/godot/projet/modeles/<id>.provenance.json.`]);
    return new Set();
  };
  const parRelease = new Map<string, AssetAPublier[]>();
  for (const [i, a] of assets.entries()) {
    if (assets.findIndex((b) => b.nom === a.nom) !== i) continue;
    const release = releaseDe(a.nom);
    parRelease.set(release, [...(parRelease.get(release) ?? []), a]);
  }
  const aVerser = [...parRelease].flatMap(([release, lot]) => {
    const presents = presentsDans(release);
    const manquants = lot.filter((a) => !presents.has(a.nom));
    return manquants.length ? [[release, manquants] as const] : [];
  });
  if (!aVerser.length) return [];
  for (const a of aVerser.flatMap(([, lot]) => lot)) {
    const empreinte = sha256(readFileSync(a.chemin));
    if (a.nom !== `${empreinte}${extname(a.nom)}`) throw new Error(`${a.chemin} : empreinte ${empreinte}, ${a.nom} attendu`);
  }
  const etape = mkdtempSync(join(tmpdir(), 'wfrp-modeles-3d-'));
  try {
    for (const [release, lot] of aVerser) {
      const chemins = lot.map((a) => {
        const copie = join(etape, a.nom);
        copyFileSync(a.chemin, copie);
        return copie;
      });
      appeler(['release', 'upload', release, '--repo', DEPOT, ...chemins]);
    }
  } finally {
    rmSync(etape, { recursive: true, force: true });
  }
  return aVerser.flatMap(([, lot]) => lot.map((a) => a.nom));
}
