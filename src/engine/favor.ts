/**
 * FAVEURS — LDB 23 l.137-149, « FAITES-MOI UNE FAVEUR ! ». Noyau PUR : la forme d'une Faveur due et
 * le seuil d'Activités qui l'acquitte. Le flux (création, progression, rupture) vit dans
 * `noyau/favorFlow.ts` ; l'authoring de scène la pose par l'Effet `grantFavor`.
 */

import type { Id } from '../data/schemas/grammaire/ref';
import type { IdDeLieu } from '../lib/idDeLieu';

/** L'importance d'une faveur due. */
export type FavorLevel = 'mineure' | 'majeure' | 'importante';

/** Les niveaux de Faveur, du moindre au plus haut. LDB 23 l.143-149 */
export const NIVEAUX_DE_FAVEUR: readonly FavorLevel[] = ['mineure', 'majeure', 'importante'];

/** Sens d'une Faveur : `due` PAR le héros (LDB 23 l.139), `acquise`, due AU héros (LDB 22 l.12 ; CRB 047 l.85). */
export type SensDeFaveur = 'due' | 'acquise';

/** Une Faveur d'UN héros — la source parle au singulier (« vous », l.141 « votre Niveau ») :
 *  le héros qui l'a contractée ou gagnée la porte, pas le groupe. */
export interface Favor {
  id: string;
  heroId: string;
  niveau: FavorLevel;
  sens: SensDeFaveur;
  /** L'autre partie (PNJ, faction…) : créancier d'une Faveur due, débiteur d'une Faveur acquise. */
  owedTo: string;
  /** La compagnie à qui elle est due, quand c'en est une. MyEdO/game#7128 */
  creancier?: string;
  /** La faction à qui elle est due, pour un accord qu'elle a passé. MyEdO/game#7712 */
  faction?: Id<'faction'>;
  /** Nature de la Faveur (texte libre d'auteur/résolveur). */
  desc: string;
  /** Le lieu où elle a été contractée : celui où se tenait le groupe. Lustria 87 l.83 */
  lieu?: IdDeLieu;
  /** Activités CONSÉCUTIVES déjà consacrées à l'acquittement (Majeure : « deux Activités
   *  consécutives ou plus », l.149) — fenêtre retenue et remise à 0 par
   *  `resetInterruptedFavorProgress` (`noyau/favorFlow.ts`). */
  progress: number;
}

/** Activités CONSÉCUTIVES requises pour acquitter par le biais d'Activités — `null` = jamais
 *  acquittable ainsi (Importante, l.151 : « jouées comme des aventures complètes »). */
export function favorRequiredActivities(level: FavorLevel): number | null {
  if (level === 'mineure') return 1; // l.147 : « vous pouvez entreprendre une Activité »
  if (level === 'majeure') return 2; // l.149 : « deux Activités consécutives ou plus »
  return null; // l.151
}

/** Une Faveur telle que la lit une Condition (`MondeEnLecture.faveurs`) : son id, son héros, son sens, son niveau et le
 *  lieu où elle a été contractée. */
export type FaveurEnLecture = Pick<Favor, 'id' | 'heroId' | 'sens' | 'niveau' | 'lieu'>;

/** Ce que lit la recherche des Faveurs : les Faveurs de la partie, dans l'ordre où elles ont été contractées, le
 *  lieu évalué et le continent d'un lieu (sa région racine). */
export interface VueDesFaveurs {
  readonly faveurs: readonly FaveurEnLecture[];
  readonly lieuEvalue?: IdDeLieu;
  readonly continentDe: (lieu: IdDeLieu) => string | undefined;
}

/** Les Faveurs de sens `sens` des héros `heroIds`, aux niveaux `niveaux`, de la plus haute à la moindre, ex aequo la plus
 *  ancienne d'abord (tri stable) ; sous `continent`, celles contractées sur le continent du lieu évalué : la région racine de leur
 *  lieu est la sienne, définie des deux côtés. Une Faveur sans lieu, ou un lieu sans région, n'est sur aucun continent.
 *  Lustria 87 l.83 */
export function faveursDe(vue: VueDesFaveurs, sens: SensDeFaveur, heroIds: readonly string[], niveaux: readonly FavorLevel[], continent?: true): FaveurEnLecture[] {
  const ici = continent && vue.lieuEvalue !== undefined ? vue.continentDe(vue.lieuEvalue) : undefined;
  const surLeContinent = (f: FaveurEnLecture) => ici !== undefined && f.lieu !== undefined && vue.continentDe(f.lieu) === ici;
  return vue.faveurs
    .filter((f) => f.sens === sens && heroIds.includes(f.heroId) && niveaux.includes(f.niveau) && (!continent || surLeContinent(f)))
    .sort((a, b) => NIVEAUX_DE_FAVEUR.indexOf(b.niveau) - NIVEAUX_DE_FAVEUR.indexOf(a.niveau));
}
