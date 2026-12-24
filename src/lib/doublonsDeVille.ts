/**
 * Les ids d'une ville qui doivent rester uniques entre ses secteurs, que son chargement exige : ceux des secteurs, ceux
 * des quais et des pontons ensemble, ceux de chaque genre de tracé du terrain, ceux des emprises, ceux des bâtiments et ceux des décors. Pur et sans import : le serveur des villes
 * (`hotes/godot/servir.mjs`) le charge sous node seul, et `lireVille` (`src/scenes/villes/ville.ts`) le partage.
 */

/** Un secteur de ville, tel que le fichier le porte : seuls ses ids comptent ici. */
export interface SecteurAuxIds {
  id: string;
  emprises?: readonly unknown[];
  batiments?: readonly { id: string }[];
  quais?: readonly { id: string }[];
  pontons?: readonly { id: string }[];
  courbesDeNiveau?: readonly { id: string }[];
  terrasses?: readonly { id: string }[];
  montees?: readonly { id: string }[];
  sols?: readonly { id: string }[];
  decors?: readonly unknown[];
}

/** Chaque espace d'ids, et ce que son id identifie, dans le message d'un double. */
const ESPACES = { secteur: 'de secteur', ouvrageFluvial: 'de quai ou de ponton', courbe: 'de courbe de niveau', terrasse: 'de terrasse', montee: 'de montée', sol: 'de sol', emprise: 'd’emprise', batiment: 'de bâtiment', decor: 'de décor' } as const;
/** L'espace d'ids où un id se trouve en double. */
export type EspaceDIds = keyof typeof ESPACES;

/** Un id en double : son espace, puis le secteur qui le porte en premier et celui qui le porte en second, dans l'ordre
 *  de la ville. */
export interface DoublonDeVille {
  id: string;
  espace: EspaceDIds;
  premier: string;
  second: string;
}

const idDe = (x: unknown): string | undefined =>
  typeof x === 'object' && x !== null && typeof (x as { id?: unknown }).id === 'string' ? (x as { id: string }).id : undefined;

/** Le premier id en double de `secteurs`, dans l'ordre de la ville, parmi ses espaces ; `undefined` s'il n'y en a
 *  aucun. */
export function doublonDeVille(secteurs: readonly SecteurAuxIds[]): DoublonDeVille | undefined {
  const vus: Record<EspaceDIds, Map<string, string>> = {
    secteur: new Map(), ouvrageFluvial: new Map(), courbe: new Map(), terrasse: new Map(), montee: new Map(), sol: new Map(), emprise: new Map(), batiment: new Map(), decor: new Map(),
  };
  for (const secteur of secteurs) {
    const espaces: [EspaceDIds, readonly unknown[]][] = [
      ['secteur', [secteur]],
      ['ouvrageFluvial', [...(secteur.quais ?? []), ...(secteur.pontons ?? [])]],
      ['courbe', secteur.courbesDeNiveau ?? []],
      ['terrasse', secteur.terrasses ?? []],
      ['montee', secteur.montees ?? []],
      ['sol', secteur.sols ?? []],
      ['emprise', secteur.emprises ?? []],
      ['batiment', secteur.batiments ?? []],
      ['decor', secteur.decors ?? []],
    ];
    for (const [espace, elements] of espaces) {
      for (const element of elements) {
        const id = idDe(element);
        if (id === undefined) continue;
        const premier = vus[espace].get(id);
        if (premier !== undefined) return { id, espace, premier, second: secteur.id };
        vus[espace].set(id, secteur.id);
      }
    }
  }
  return undefined;
}

/** Le message d'un id en double : l'id, son espace et ses deux secteurs. */
export const messageDuDoublon = ({ id, espace, premier, second }: DoublonDeVille): string =>
  `Identifiant ${ESPACES[espace]} en double : ${id}, dans les secteurs ${premier} et ${second}.`;
