/**
 * L'ENTRÉE QU'UN CHOIX ENGAGE (MyEdO/game#6587) : le dieu que sert un Talent de Prière, le Domaine qu'étudie un Talent de magie ou une Focalisation,
 * l'Entreprise qui se fonde, l'espèce, la carrière, le signe astral d'un héros. Celles dont la donnée porte une `presentation` se choisissent sur
 * leur propre écran.
 */
import { isPrayerFamily } from '../engine/combatFeatures/types';
import type { Status } from '../engine/money';
import type { Combatant } from '../engine/types';
import { rangeeDuSigne } from '../engine/creation';
import { statutAuMoins } from '../engine/social';
import type { SpellData } from '../data';
import type { IdDeCouche } from '../data/schemas/paysages';
import type { PresentationDuChoix } from '../data/schemas/grammaire/presentation';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { entreeDeSpecSource } from '../data/schemas/catalogue/libelles';
import { dessinDuSort, origineDuSort } from './dessinDuSort';
import { sourceAuCatalogue, SOURCES_DE_SPECS } from '../data/schemas/grammaire/sourcesDeSpecs';

/** Les collections dont une entrée se présente au joueur qui la choisit. */
const COLLECTIONS_SPECIALISEES = ['gods', 'domains'] as const;
export type CollectionPresentee = (typeof COLLECTIONS_SPECIALISEES)[number] | 'lieuxServices' | 'species' | 'careers' | 'stars';
/** Une entrée à présenter : sa collection et son id. */
export interface EntreePresentee { collection: CollectionPresentee; id: string }

/** Ce que la donnée dit d'une entrée qui se présente : sa `presentation`, celle de la race d'une espèce, de la classe d'une carrière sous le `nomCourt` de celle-ci, de la rangée d'un signe. */
export function presentationDeLEntree({ collection, id }: EntreePresentee, cat: Catalogue): PresentationDuChoix | undefined {
  switch (collection) {
    case 'species': { const espece = entreeDe('species', id, cat); return espece && entreeDe('races', espece.refChar.id, cat)?.presentation; }
    case 'careers': {
      const carriere = entreeDe('careers', id, cat), classe = carriere && entreeDe('classes', carriere.class.id, cat)?.presentation;
      return classe && { ...classe, nomCourt: carriere.nomCourt };
    }
    case 'stars': { const signe = entreeDe('stars', id, cat); return signe && (signe.presentation ?? rangeeDuSigne(signe, cat).presentation); }
    default: return entreeDe(collection, id, cat)?.presentation;
  }
}
/** L'entrée `id` de `collection`, à étaler sur ce qui l'offre (`presentee`) ; rien quand elle ne se présente pas. */
export const presenteeDe = (collection: CollectionPresentee, id: string, cat: Catalogue): { presentee?: EntreePresentee } => (presentationDeLEntree({ collection, id }, cat) ? { presentee: { collection, id } } : {});

/** Un sort ou une Prière à apprendre, sur son écran : son dessin, la gravure du Domaine ou du dieu dont `lanceur` le tient, sinon celle de l'étude. */
export interface SortPresente { id: string; dessin: string; gravure: IdDeCouche; priere: boolean }
/** La gravure sous laquelle s'apprend une magie sans Domaine ni dieu. */
export const GRAVURE_DE_L_ETUDE = 'classe-etude';
export const sortPresente = (s: SpellData, lanceur: Combatant, cat: Catalogue): SortPresente =>
  ({ id: s.id, dessin: dessinDuSort(s, lanceur, cat), gravure: origineDuSort(s, lanceur, cat)?.presentation?.gravure ?? GRAVURE_DE_L_ETUDE, priere: isPrayerFamily(s.famille) });

/** L'entrée que la spécialisation de `ref` engage, à étaler sur ce qui l'offre (`presentee`) ; rien quand elle n'en engage aucune qui se présente. */
export function presenteeDeLaRef(categorie: 'skills' | 'talents', ref: RefDesignee, cat: Catalogue): { presentee?: EntreePresentee } {
  const source = ref.spec === undefined ? undefined : entreeDe(categorie, ref.id, cat)?.specsSource;
  if (!source || !sourceAuCatalogue(source)) return {};
  const entree = entreeDeSpecSource(source, ref.spec!, cat);
  const collection = COLLECTIONS_SPECIALISEES.find((c) => SOURCES_DE_SPECS[source].univers.startsWith(`${c}.json`));
  return collection && entree ? presenteeDe(collection, entree.id, cat) : {};
}

/** Le Statut au meilleur duquel travaille qui tient une Entreprise de la sorte `sorte` : à son premier niveau, puis à son dernier. ADE3 08 l.7 */
export function revenusDeLEntreprise({ niveaux = [] }: EntreeDuDataset<'lieuxServices'>): { depart: Status; sommet: Status } | null {
  const statuts = niveaux.map(({ apporte: a }) => [...(a?.sources ?? []).map((x) => x.statut), ...(a?.releves ?? []).map((x) => x.statut), ...(a?.releveAuChoix ? [a.releveAuChoix] : [])]);
  const meilleur = (de: readonly Status[]): Status => de.reduce((a, b) => statutAuMoins(a, b));
  return statuts[0]?.length ? { depart: meilleur(statuts[0]), sommet: meilleur(statuts.flat()) } : null;
}
