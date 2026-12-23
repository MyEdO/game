/**
 * KIT DE TEST du PARTAGE par identité (#2097) : ce qu'une racine de l'état atteint, les objets des
 * SOURCES de donnée (catalogue `src/data`, paquet de test du commun, scènes, narratif de campagne), et le verdict de la garde
 * de résultat posée après chaque test par `src/test-setup-noyau.ts`.
 */
import { SPEC_SOURCES, SYMPTOM_SEVERITIES } from '../data';
import { versionDesDatasets } from '../data/versionDataset';
import { estUneDonneeGelee } from '../lib/gelerProfond';
import { memoParIdentite } from '../lib/memoParIdentite';

/** `o` est-il un objet littéral ou un tableau, seuls parcourus ? Une instance de classe ne l'est pas. */
function estParcouru(o: unknown): o is object {
  if (o === null || typeof o !== 'object') return false;
  const proto = Object.getPrototypeOf(o);
  return Array.isArray(o) || proto === Object.prototype || proto === null;
}

/** Chaque objet littéral ou tableau atteignable depuis `racine`, avec son premier chemin de propriétés. */
export function atteignables(racine: unknown, chemin: string, vus = new Map<object, string>()): Map<object, string> {
  const pile: [unknown, string][] = [[racine, chemin]];
  while (pile.length) {
    const [o, p] = pile.pop()!;
    if (!estParcouru(o) || vus.has(o)) continue;
    vus.set(o, p);
    for (const [k, v] of Object.entries(o)) pile.push([v, `${p}.${k}`]);
  }
  return vus;
}

/** Les documents du catalogue et du paquet de test du commun (`src/scenes/fixtures`), avec les registres de données construits
 *  en TypeScript. */
const SOURCES_DU_CATALOGUE: readonly unknown[] = [
  ...Object.values(import.meta.glob('/src/data/**/*.json', { eager: true, import: 'default' })),
  ...Object.values(import.meta.glob('/src/scenes/fixtures/**/*.json', { eager: true, import: 'default' })),
  SPEC_SOURCES,
  SYMPTOM_SEVERITIES,
];

/** Un ensemble d'objets du catalogue, rebâti par `batir` à chaque version des documents vivants. */
function parVersion(batir: () => Set<object>): () => Set<object> {
  let retenu: { version: number; objets: Set<object> } | undefined;
  return () => {
    const version = versionDesDatasets();
    if (retenu?.version !== version) retenu = { version, objets: batir() };
    return retenu.objets;
  };
}

/** Les objets du catalogue. */
export const objetsDuCatalogue = parVersion(() => new Set(atteignables(SOURCES_DU_CATALOGUE, 'catalogue').keys()));

/** Les objets atteignables depuis `racine`, hors de ceux gelés comme donnée : `partagesDeLEtat` les nomme à leur marque,
 *  et `gelerProfond` a marqué tout ce qu'ils tiennent. */
function objetsNonGeles(racine: unknown): Set<object> {
  const objets = new Set<object>();
  const pile: unknown[] = [racine];
  while (pile.length) {
    const o = pile.pop();
    if (!estParcouru(o) || estUneDonneeGelee(o) || objets.has(o)) continue;
    objets.add(o);
    for (const v of Object.values(o)) pile.push(v);
  }
  return objets;
}

const catalogueNonGele = parVersion(() => objetsNonGeles(SOURCES_DU_CATALOGUE));

/** Les chemins de `racine` qui atteignent un objet du catalogue par identité. */
export function cheminsVersLeCatalogue(racine: unknown, chemin: string): string[] {
  const cat = objetsDuCatalogue();
  return [...atteignables(racine, chemin)].filter(([o]) => cat.has(o)).map(([, p]) => p);
}

/**
 * Clés de l'état qui ne sont PAS des racines de l'état mutable mais des SOURCES de donnée, chacune
 * avec sa raison. Toute autre clé est une racine : une clé neuve est couverte d'office.
 */
export const RACINES_EXCLUES: Readonly<Record<string, string>> = {
  scene: 'document de la scène courante',
  campaignNarratif: 'narratif de la campagne chargée',
  campaignDoc: 'paquet de la campagne chargée (scènes, carte, narratif)',
  worldMap: 'carte du monde du projet, lue et jamais écrite en jeu (le même objet que `campaignDoc.worldMap`)',
  catalogue: 'catalogue de la partie (`CatalogueDeLaPartie`), composé des documents de la bibliothèque',
};

/** Les objets non gelés d'une source de donnée immuable par contrat (scène, narratif, catalogue de la partie). */
const objetsDe = memoParIdentite((source: object) => objetsNonGeles(source));

/**
 * Les chemins de l'état mutable qui atteignent une DONNÉE : un objet gelé comme donnée
 * (`estUneDonneeGelee`), un objet du catalogue, ou un objet d'une source — les clés `RACINES_EXCLUES`
 * de `etat`, et `autresSources` (scènes du registre). Les racines sont les autres clés de `etat`. Une
 * constante gelée à sa définition (`EMPTY_FLOW`) est immuable : la partager n'est pas une faute. Seul
 * le premier objet partagé d'une branche est nommé, pas ce qu'il contient.
 */
export function partagesDeLEtat(etat: object, autresSources: readonly unknown[] = []): string[] {
  const vus = new Map<object, string>();
  const cles: Readonly<Record<string, unknown>> = { ...etat };
  for (const [cle, valeur] of Object.entries(cles)) {
    if (cle in RACINES_EXCLUES) continue;
    atteignables(valeur, cle, vus);
  }
  if (!vus.size) return [];
  const cat = catalogueNonGele();
  const sources = [...Object.keys(RACINES_EXCLUES).map((cle) => cles[cle]), ...autresSources];
  const ensembles = sources.filter((s): s is object => s !== null && typeof s === 'object').map(objetsDe);
  const fautes = new Map<string, string>();
  for (const [o, chemin] of vus) {
    if (Object.isFrozen(o) && !estUneDonneeGelee(o)) continue;
    const ou = estUneDonneeGelee(o) ? 'gelé' : cat.has(o) ? 'catalogue' : ensembles.some((e) => e.has(o)) ? 'scène ou narratif' : null;
    if (ou) fautes.set(chemin, ou);
  }
  return [...fautes]
    .filter(([chemin]) => !fautes.has(chemin.slice(0, chemin.lastIndexOf('.'))))
    .map(([chemin, ou]) => `${chemin} → ${ou}`);
}

/** Verdict de la garde de partage, jouée après chaque test (`src/test-setup-noyau.ts`) : les chemins de l'état vers une donnée, ou `null`. */
export function messagePartage(partages: readonly string[]): string | null {
  if (!partages.length) return null;
  return (
    `État mutable laissé PARTAGÉ avec une donnée par ce test (#2097), ${partages.length} chemin(s) :\n`
    + `${partages.slice(0, 12).join('\n')}\n`
    + `Copier à la COUTURE qui a stocké la donnée. Un test qui bâtit son état hors des coutures du jeu passe `
    + `par leur porte (\`spawnEnemy\`…).`
  );
}
