/**
 * LA CLÉ D'UN ÉLÉMENT 3D résolue contre la donnée (#2972 v4, « `cle` par catégorie » ; #3114, #3113) : chaque champ de clé
 * résolu y trouve son entrée, dont le libellé nomme l'élément à l'écran. Une ligne par champ de clé résolu (`CHAMPS`),
 * jamais par catégorie.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { kitDEscalierSchema, kitDeToitSchema, kitSchema } from '../../data/schemas/defs/scene/structureAppearance';
import { valeursDe } from '../../data/schemas/grammaire/meta';
import { ligneDeGardeRobe, pieceOuVariante } from './gardeRobe';

export type CodeDEcartDeCle = 'cle-inconnue' | 'piece-hors-categorie';

interface EcartDeCle {
  readonly code: CodeDEcartDeCle;
  /** Le champ de clé fautif. */
  readonly champ: string;
  readonly detail: string;
}

interface ChampDeCle {
  readonly find: (id: string, cat: Catalogue) => { readonly label: string; readonly categorie?: string } | undefined;
  /** Ce que l'id désigne, dans le détail d'un écart. */
  readonly quoi: string;
}

/** La coque ou l'engin que désigne une clé `definition` (#2987). */
export function definitionDeVehicule(id: string, cat: Catalogue) {
  const vehicule = entreeDe('vehicles', id, cat);
  return vehicule?.hull ? vehicule : entreeDe('siegeEngines', id, cat);
}

/** Chaque champ de clé résolu, et l'entrée de la donnée que son id désigne. */
const CHAMPS = {
  tete: { find: (id, cat) => ligneDeGardeRobe('tete', id, cat), quoi: 'tête de `garde-robe.json`' },
  coiffure: { find: (id, cat) => ligneDeGardeRobe('coiffure', id, cat), quoi: 'coiffure de `garde-robe.json`' },
  piece: { find: pieceOuVariante, quoi: 'pièce ni variante de `garde-robe.json`' },
  apparence: { find: (id, cat) => entreeDe('apparences', id, cat), quoi: 'apparence de `apparences.json`' },
  definition: {
    find: (id, cat) => {
      const fiche = definitionDeVehicule(id, cat);
      if (!fiche) return undefined;
      const livre = fiche.source?.book;
      return { label: livre === undefined ? fiche.label : `${fiche.label} (${entreeDe('books', livre, cat)?.abbr ?? livre})` };
    },
    quoi: 'coque de `vehicles.json` ni engin de `siege-engines.json`',
  },
  amelioration: {
    find: (id, cat) => {
      const trait = entreeDe('navalTraits', id, cat);
      return trait?.kind === 'amelioration' ? trait : undefined;
    },
    quoi: 'Amélioration de `naval-traits.json`',
  },
  prop: { find: (id, cat) => entreeDe('props', id, cat), quoi: 'décor de `props.json`' },
  kit: {
    find: (id: string) => {
      const familles = [['arete', kitSchema], ['escalier', kitDEscalierSchema], ['toit', kitDeToitSchema]] as const;
      for (const [categorie, schema] of familles) {
        const label = valeursDe(schema)?.[id];
        if (label !== undefined) return { label, categorie };
      }
      return undefined;
    },
    quoi: 'famille de kit d’arête (`kitSchema`), d’escalier (`kitDEscalierSchema`) ni de toit (`kitDeToitSchema`)',
  },
} as const satisfies Readonly<Record<string, ChampDeCle>>;

/** Un champ de clé résolu (`CHAMPS`). */
export type ChampDeCleResolu = keyof typeof CHAMPS;

const champDeCle = (champ: string): ChampDeCle | undefined => (Object.prototype.hasOwnProperty.call(CHAMPS, champ) ? CHAMPS[champ as ChampDeCleResolu] : undefined);

/** Les écarts de la clé `cle` d'un élément de catégorie `categorie` à la donnée du jeu : un id qu'aucune entrée ne porte, ou
 *  une pièce d'une autre catégorie. */
export function ecartsDeCleDElement(categorie: string, cle: Readonly<Record<string, string>>, cat: Catalogue = catalogueDuProcessus()): EcartDeCle[] {
  return Object.entries(cle).flatMap(([champ, id]): EcartDeCle[] => {
    const resolu = champDeCle(champ);
    if (!resolu) return [];
    const entree = resolu.find(id, cat);
    if (!entree) return [{ code: 'cle-inconnue', champ, detail: `${id} n’est aucune ${resolu.quoi}` }];
    return entree.categorie === undefined || entree.categorie === categorie ? [] : [{ code: 'piece-hors-categorie', champ, detail: `${id} est une pièce \`${entree.categorie}\`, pas \`${categorie}\`` }];
  });
}

/** Le libellé de l'entrée que désigne le premier champ résolu de la clé `cle`, `undefined` si aucun ne résout. */
export function libelleDeCleDElement(cle: Readonly<Record<string, string | undefined>>, cat: Catalogue = catalogueDuProcessus()): string | undefined {
  for (const [champ, id] of Object.entries(cle)) {
    const entree = id === undefined ? undefined : champDeCle(champ)?.find(id, cat);
    if (entree) return entree.label;
  }
  return undefined;
}
