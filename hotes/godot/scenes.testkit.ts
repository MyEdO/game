/**
 * Les zones qu'une scène du projet Godot déclare (`Zone`, `projet/scripts/zone.gd`), lues au texte du `.tscn` : le chemin
 * de leur nœud, leur source et les ids qu'elles nomment, pour les tests qui jugent où un élément de la vue se range.
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PROJET = join(dirname(fileURLToPath(import.meta.url)), 'projet');

/** Les nœuds du texte `texte` d'une scène, dans l'ordre du fichier : le nom de chacun, son `parent` (absent à la racine),
 *  s'il instancie une scène, et son bloc jusqu'à l'en-tête suivant. */
export function noeudsDeLaScene(texte: string): { nom: string; parent: string | undefined; instance: boolean; bloc: string }[] {
  return texte.split(/\n(?=\[)/).flatMap((bloc) => {
    const attributs = /^\[node ([^\]]*)\]/.exec(bloc)?.[1];
    if (attributs === undefined) return [];
    return [{ nom: /\bname="([^"]*)"/.exec(attributs)?.[1] ?? '', parent: /\bparent="([^"]*)"/.exec(attributs)?.[1], instance: /\binstance=/.test(attributs), bloc }];
  });
}

/** Le chemin du nœud `n` depuis la racine de sa scène : vide pour la racine. */
export const cheminDuNoeud = (n: { nom: string; parent: string | undefined }): string => (n.parent === undefined ? '' : n.parent === '.' ? n.nom : `${n.parent}/${n.nom}`);

/** Les zones de la scène `scene` (chemin sous `projet/`), dans l'ordre du fichier : le chemin de chacune depuis la racine
 *  de la scène, sa source, et les ids qu'elle nomme, `null` quand elle prend ce qu'aucune zone de sa source ne nomme. */
export function zonesDeLaScene(scene: string): { noeud: string; source: string; ids: string[] | null }[] {
  return noeudsDeLaScene(readFileSync(join(PROJET, scene), 'utf8')).flatMap((n) => {
    const source = n.bloc.match(/\nsource = "([^"]*)"/);
    if (!source) return [];
    const ids = n.bloc.match(/\nids = PackedStringArray\(([^)]*)\)/);
    return [{ noeud: n.parent === undefined ? n.nom : cheminDuNoeud(n), source: source[1], ids: ids ? [...ids[1].matchAll(/"([^"]*)"/g)].map((m) => m[1]) : null }];
  });
}

/** Si les `ids` d'une zone nomment `id` : tel quel, ou par une famille (un id fini par `/` dont `id` commence),
 *  comme `Zone._nomme`. */
export const nomme = (ids: readonly string[], id: string): boolean => ids.some((i) => i === id || (i.endsWith('/') && id.startsWith(i)));
