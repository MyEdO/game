/**
 * LE SIÈGE D'UNE PLACE (MyEdO/game#7708) : les vivres d'un lieu enfermé, la faim de sa garnison, ce qu'elle consent pour se
 * rendre, et ce que le camp coûte à l'assiégeant. AA 21 l.261-263 ; ADE II 27 l.42 ; valeurs maison
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { SIZE_ORDER, type SizeCategory } from './size';
import { isDoorEdgeStructure } from './structures';
import { traitCapability } from './traits/dispatch';
import type { PorteurDeTraitsDesignes } from './suspension';

/** La Taille de la plus petite des `structures` d'une enceinte qui soit une porte et cède à qui n'a pas d'Arme de Siège ; `undefined` : aucune. ADE II 29 l.191 */
export const tailleDeLaPorte = (structures: readonly string[], cat: Catalogue): SizeCategory | undefined => structures
  .flatMap((id) => entreeDe('structures', id, cat) ?? []).filter((x) => isDoorEdgeStructure(x) && !traitCapability(x, 'structImpenetrable', cat))
  .map((x) => x.size).sort((a, b) => SIZE_ORDER[a] - SIZE_ORDER[b])[0];

/** Des murs n'arrêtent pas l'assaillant de Taille `size` aux Traits `traits` : il vole, les gravit, passe dessous ou au travers, ou il a la Taille de leur porte `porte` (`tailleDeLaPorte`), qu'il enfonce à mains nues.
 *  AA 77 l.7 ; LDB 85 l.160-162 ; valeur maison */
export const passeLesMurs = ({ size, ...porteur }: PorteurDeTraitsDesignes & { readonly size: SizeCategory }, porte: SizeCategory | undefined, cat: Catalogue): boolean =>
  (['fly', 'autoClimb', 'franchitLesMurs'] as const).some((cap) => traitCapability(porteur, cap, cat)) || (porte !== undefined && SIZE_ORDER[size] >= SIZE_ORDER[porte]);

/** Les conditions de reddition, de la plus douce à la plus dure. EERC 102 l.45 */
export const CONDITIONS_DE_REDDITION = ['libreSortie', 'prisonniers', 'pillage'] as const;
/** Une condition de reddition d'une place, parmi `CONDITIONS_DE_REDDITION`. */
export type ConditionDeReddition = (typeof CONDITIONS_DE_REDDITION)[number];

/** Les vivres d'une place, tant qu'ils ne sont pas pleins ou qu'un siège l'enferme : ses rations, d'un homme et d'un jour ; ses jours
 *  de faim (`faim`) ; le jour (`dayIndex`) jusqu'où son chef retient la garnison affamée (`tenueJusquA`) ; la minute de la dernière
 *  sommation (`sommee`) ; la condition la plus dure qu'elle a dite à l'assiégeant (`offre`) ; `enfermee` : le siège ferme ses routes depuis la clôture du dernier tour. */
export interface VivresDUnePlace { readonly rations: number; readonly faim?: number; readonly tenueJusquA?: number; readonly sommee?: number; readonly offre?: ConditionDeReddition; readonly enfermee?: true }

/** Les jours que garde une place close pour ses hommes. EERC 103 l.29 ; valeur maison */
export const JOURS_DE_RESERVE = 28;
/** Les jours sans vivres au bout desquels une garnison se rend ou se disperse. ADE II 27 l.42 */
export const JOURS_SANS_VIVRES = 2;
/** Les jours de résistance où une garnison consent à chaque condition. Valeur maison. */
const SEUILS: Record<ConditionDeReddition, number> = { libreSortie: 7, prisonniers: 0, pillage: -4 };
/** Ce que valent à la résistance des secours en marche, et un assaut que l'assiégeant est de taille à gagner. Valeurs maison. */
const ESPOIR_DE_SECOURS = 14;
const MURS_INTENABLES = -7;
/** La part des hommes d'un camp que la maladie prend par semaine, et en hiver. AA 21 l.261 ; valeurs maison */
const MALADIE_DU_CAMP = 1 / 20;
const MALADIE_D_HIVER = 1 / 10;

/** Les rations d'une place de `hommes` hommes qui garde `reserve` jours de vivres, ses vivres `v` absents : le plein. */
export const rationsDe = (v: VivresDUnePlace | undefined, hommes: number, reserve: number): number => v?.rations ?? hommes * reserve;

/** Les vivres `v` d'une place de `hommes` hommes après `jours` jours. Enfermée, ses `bouches` mangent chacune une ration par jour, et chaque
 *  jour qu'elles ne couvrent pas compte à la faim ; libre, elle regagne une ration par homme et par jour jusqu'à `reserve` jours, et sa faim passe ;
 *  `undefined` : pleins. */
export function vivresApres(v: VivresDUnePlace | undefined, { hommes, bouches, jours, reserve }: { hommes: number; bouches: number; jours: number; reserve: number }): VivresDUnePlace | undefined {
  const rations = rationsDe(v, hommes, reserve);
  if (!v?.enfermee) {
    const pleines = hommes * reserve;
    return rations + hommes * jours >= pleines ? undefined : { rations: rations + hommes * jours };
  }
  const nourris = bouches ? Math.min(jours, Math.floor(rations / bouches)) : jours;
  const faim = (v.faim ?? 0) + jours - nourris;
  return { ...v, rations: nourris < jours ? 0 : rations - bouches * jours, ...(faim ? { faim } : {}) };
}

/** Ce que tient encore une place, en jours : ceux de ses vivres `v` pour ses `bouches`, ou moins ceux de sa faim ; plus
 *  si des secours approchent (`secours`), moins si l'assiégeant est de taille à l'emporter d'assaut (`intenable`). */
export const resistanceDe = (v: VivresDUnePlace | undefined, { hommes, bouches, reserve, secours, intenable }: { hommes: number; bouches: number; reserve: number; secours: boolean; intenable: boolean }): number =>
  (v?.faim ? -v.faim : Math.floor(rationsDe(v, hommes, reserve) / bouches)) + (secours ? ESPOIR_DE_SECOURS : 0) + (intenable ? MURS_INTENABLES : 0);

/** À la résistance `resistance`, la garnison consent-elle à la condition `condition`. */
export const consent = (resistance: number, condition: ConditionDeReddition): boolean => resistance <= SEUILS[condition];

const maladie = (hiver: boolean): number => (hiver ? MALADIE_D_HIVER : MALADIE_DU_CAMP);

/** Les morts de `hommes` assiégeants en `semaines` semaines de camp. */
export const mortsAuCamp = (hommes: number, semaines: number, hiver: boolean): number => Math.round(hommes * (1 - (1 - maladie(hiver)) ** semaines));

/** `assiegeants` hommes enfermeront-ils encore `defenseurs` hommes au bout de `jours` jours de vivres, la faim comprise, les
 *  semaines de `parSemaine` jours. */
export const tiendraJusquALaFaim = ({ assiegeants, defenseurs, jours, hiver, parSemaine }: { assiegeants: number; defenseurs: number; jours: number; hiver: boolean; parSemaine: number }): boolean =>
  assiegeants - mortsAuCamp(assiegeants, Math.floor((jours + JOURS_SANS_VIVRES) / parSemaine), hiver) >= defenseurs;
