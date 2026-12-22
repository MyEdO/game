/**
 * LE REJEU DES TEXTURES ÉPINGLÉES (#4527) : chaque texture du catalogue (`projet/textures/`, `epingles.ts`) se
 * refabrique depuis sa source CC0 par le traitement que sa provenance consigne, sauf celle dont la `source` dit les
 * octets fournis (`FOURNIE`), que le rejeu refuse. La provenance est la seule recette :
 * `source` nomme la page, l'archive et le fichier pris, la texture du catalogue dont elle dérive (« ; dérivée de
 * <fichier> »), ou dit qu'aucune image ne la précède (`FABRIQUEE`) ; `traitement` porte les arguments d'ImageMagick,
 * entre l'image lue et l'image écrite, ou, pour une texture fabriquée, tout ce qui précède l'image écrite : son
 * générateur, graine comprise (`-seed`), en tête. Les octets
 * rendus dépendent de la version d'ImageMagick et de sa libjpeg : une texture est reproduite quand ses pixels sont
 * ceux de l'épinglée (`verdictDuRejeu`).
 */
import { spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { sha256 } from './empreinte.ts';
import { DOSSIER_DES_TEXTURES } from './dossierDeProduction.ts';
import type { ProvenanceFabriquee } from './epingles.ts';
import type { Telecharger } from './release.ts';

/** Le cache des sources téléchargées, hors de l'arbre. */
export const CACHE_DES_SOURCES = join(homedir(), '.cache', 'wfrp-sources-de-textures');

/** D'où vient l'image que le traitement lit : une texture du catalogue, un fichier téléchargé, seul ou pris dans
 *  une archive, ou aucune pour une texture que le traitement fabrique ; `fournie` : ses octets ne se refabriquent pas. */
export type Origine =
  | { readonly fournie: true }
  | { readonly fabriquee: true }
  | { readonly deriveeDe: string }
  | { readonly url: string; readonly fichier: string; readonly archive?: string };

/** La `source` d'une texture que son traitement fabrique sans image lue. */
export const FABRIQUEE = 'fabriquée par ImageMagick, sans image source';
/** Ce que dit la `source` d'une texture dont les octets sont fournis. */
const FOURNIE = /^image générée par Codex pour l'utilisateur\b| ; octets du prototype d'Ubersreik, dist\/assets\/[\w-]+\.(?:webp|png)$/;
const DERIVEE = / ; dérivée de ([\w.-]+\.jpg)$/;
const AMBIENTCG = /^https:\/\/ambientcg\.com\/view\?id=\w+ \(([\w-]+\.zip) : ([\w-]+\.jpg)\)$/;
const POLYHAVEN = /^https:\/\/polyhaven\.com\/a\/(\w+) \((\w+_(1k|2k)\.jpg), [^()]+\)$/;

/** L'origine que nomme la `source` d'une provenance, ou lève sur une forme qu'aucun site connu ne porte. */
export function origineDe(source: string): Origine {
  if (source === FABRIQUEE) return { fabriquee: true };
  if (FOURNIE.test(source)) return { fournie: true };
  const derivee = DERIVEE.exec(source);
  if (derivee) return { deriveeDe: derivee[1] as string };
  const ambientcg = AMBIENTCG.exec(source);
  if (ambientcg) return { url: `https://ambientcg.com/get?file=${ambientcg[1]}`, archive: ambientcg[1] as string, fichier: ambientcg[2] as string };
  const polyhaven = POLYHAVEN.exec(source);
  if (polyhaven) return { url: `https://dl.polyhaven.org/file/ph-assets/Textures/jpg/${polyhaven[3]}/${polyhaven[1]}/${polyhaven[2]}`, fichier: polyhaven[2] as string };
  throw new Error(`source « ${source} » : ni ambientCG « <page> (<archive>.zip : <fichier>.jpg) », ni Poly Haven « <page> (<fichier>_<1k|2k>.jpg, <auteur>) », ni « … ; dérivée de <fichier>.jpg », ni « ${FABRIQUEE} », ni « image générée par Codex pour l'utilisateur… », ni « … ; octets du prototype d'Ubersreik, dist/assets/<fichier> »`);
}

const IMAGEMAGICK = 'ImageMagick : ';

/** Les arguments d'ImageMagick que consigne `traitement`, ou lève s'il n'en est pas un. */
export function argumentsDeTraitement(traitement: string): string[] {
  if (!traitement.startsWith(IMAGEMAGICK)) throw new Error(`traitement « ${traitement} » : « ${IMAGEMAGICK}<arguments> » attendu`);
  return traitement.slice(IMAGEMAGICK.length).split(' ');
}

/** La sortie de `commande args`, ou lève sur son échec. */
function executer(commande: string, args: readonly string[]): string {
  const execution = spawnSync(commande, args, { encoding: 'utf8' });
  if (execution.error) throw new Error(`${commande} : ${execution.error.message}`);
  if (execution.status !== 0) throw new Error(`${commande} ${args.join(' ')} : code de sortie ${execution.status}\n${execution.stderr}`);
  return execution.stdout;
}

/** Vrai si les images `a` et `b` décodent aux mêmes pixels (`compare -metric AE` : 0 égales, 1 différentes). */
function memesPixels(a: string, b: string): boolean {
  const comparaison = spawnSync('compare', ['-metric', 'AE', a, b, 'null:'], { encoding: 'utf8' });
  if (comparaison.error) throw new Error(`compare : ${comparaison.error.message}`);
  if (comparaison.status !== 0 && comparaison.status !== 1) throw new Error(`compare ${a} ${b} : code de sortie ${comparaison.status}\n${comparaison.stderr}`);
  return comparaison.status === 0;
}

/** Ce qu'un rejeu dit d'une texture : ses octets sont ceux de l'épinglée, ses pixels seuls le sont (un autre encodeur
 *  JPEG), ou elle en diffère. */
export type VerdictDuRejeu = 'octets' | 'pixels' | 'differente';

/** Le verdict de la texture rejouée dans `rejouee`, de somme `somme`, contre l'épinglée de somme `epinglee` déposée
 *  dans `deposee` (`recupererEpingles`) : sans les mêmes octets, leurs pixels se comparent (`pixels`). */
export const verdictDuRejeu = (somme: string, epinglee: string, rejouee: string, deposee: string, pixels: (a: string, b: string) => boolean = memesPixels): VerdictDuRejeu =>
  somme === epinglee ? 'octets' : pixels(rejouee, deposee) ? 'pixels' : 'differente';

/** Le chemin, dans le cache `cache`, du fichier source d'`origine` : téléchargé s'il y manque, sorti de son archive. */
async function sourceEnCache(origine: Extract<Origine, { url: string }>, cache: string, telecharger: Telecharger): Promise<string> {
  const fichier = join(cache, origine.fichier);
  if (existsSync(fichier)) return fichier;
  mkdirSync(cache, { recursive: true });
  const reponse = await telecharger(origine.url);
  if (!reponse.ok) throw new Error(`${origine.url} : HTTP ${reponse.status}`);
  const tire = join(cache, origine.archive ?? `${origine.fichier}.partiel`);
  writeFileSync(tire, new Uint8Array(await reponse.arrayBuffer()));
  if (origine.archive) executer('unzip', ['-o', '-q', tire, origine.fichier, '-d', cache]);
  else renameSync(tire, fichier);
  return fichier;
}

/** Les textures de `provenance` rejouées dans un dossier : la somme SHA-256 de chaque fichier écrit. */
type Rejouer = (noms: readonly string[], provenance: Readonly<Record<string, ProvenanceFabriquee>>, sortie: string) => Promise<ReadonlyMap<string, string>>;

/** Refabrique dans `sortie` les textures `noms` de `provenance`, et celles dont elles dérivent, chacune après celle
 *  qu'elle lit, par `convertir` (ImageMagick `convert`, ses arguments) ; rend la somme SHA-256 de chaque fichier écrit.
 *  Lève sur un nom que la provenance n'épingle pas, ou dont les octets sont fournis. */
export async function rejouerLesTextures(
  noms: readonly string[], provenance: Readonly<Record<string, ProvenanceFabriquee>>, sortie: string,
  { cache = CACHE_DES_SOURCES, telecharger = fetch, convertir = (args) => executer('convert', args) }: { cache?: string; telecharger?: Telecharger; convertir?: (args: readonly string[]) => void } = {},
): Promise<Map<string, string>> {
  const sommes = new Map<string, string>();
  const rejouer = async (nom: string): Promise<string> => {
    const ecrit = join(sortie, nom);
    if (sommes.has(nom)) return ecrit;
    const entree = provenance[nom];
    if (!entree) throw new Error(`${nom} : absent de la provenance des textures`);
    const origine = origineDe(entree.source);
    if ('fournie' in origine) throw new Error(`${nom} : octets fournis, aucun rejeu ne les refabrique (source « ${entree.source} »)`);
    const lu = 'fabriquee' in origine ? [] : ['deriveeDe' in origine ? await rejouer(origine.deriveeDe) : await sourceEnCache(origine, cache, telecharger)];
    convertir([...lu, ...argumentsDeTraitement(entree.traitement), ecrit]);
    sommes.set(nom, sha256(readFileSync(ecrit)));
    return ecrit;
  };
  for (const nom of noms) await rejouer(nom);
  return sommes;
}

/** Épingle les textures `noms` du dossier `dossier` : toutes rejouées hors de lui (`rejouer`), puis elles seules
 *  déposées et leurs sommes inscrites à sa provenance, l'ordre des entrées gardé ; une texture dont l'une dérive se
 *  rejoue sans s'épingler. Rend la somme de chacune. Un rejeu qui lève n'écrit rien au dossier. */
export async function epinglerLesTextures(noms: readonly string[], dossier = DOSSIER_DES_TEXTURES, rejouer: Rejouer = rejouerLesTextures): Promise<Map<string, string>> {
  const chemin = join(dossier, 'provenance.json');
  const provenance = JSON.parse(readFileSync(chemin, 'utf8')) as Record<string, ProvenanceFabriquee>;
  const temporaire = mkdtempSync(join(tmpdir(), 'wfrp-textures-'));
  try {
    const rejouees = await rejouer(noms, provenance, temporaire);
    const sommes = new Map(noms.map((nom) => [nom, rejouees.get(nom) as string]));
    for (const [nom, somme] of sommes) {
      copyFileSync(join(temporaire, nom), join(dossier, nom));
      provenance[nom] = { ...(provenance[nom] as ProvenanceFabriquee), sha256: somme };
    }
    writeFileSync(chemin, `${JSON.stringify(provenance, null, 2)}\n`);
    return sommes;
  } finally {
    rmSync(temporaire, { recursive: true });
  }
}
