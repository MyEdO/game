/**
 * LES EFFECTIFS (MyEdO/game#7672) : les hommes en nombre d'un lieu ou d'une compagnie (`EffectifDuLieu`), comptés, ajoutés,
 * retirés et perdus. PUR.
 */
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { EffectifDuLieu } from '../data/schemas/grammaire/effectif';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import type { Season } from './travelStages';

/** Le poste d'un homme de l'effectif d'un lieu. */
export type PosteDuLieu = keyof EffectifDuLieu;
/** Les postes d'un lieu, dans l'ordre où ils se lisent et se servent. */
export const POSTES_DU_LIEU = ['garnison', 'guet', 'milice'] as const satisfies readonly PosteDuLieu[];
/** Des hommes d'un même profil. */
export type Troupe = NonNullable<EffectifDuLieu['garnison']>[number];
/** Ce qu'est un homme dans l'effectif d'un lieu : son poste et son profil, et ce qu'il reste de Blessures à un blessé. */
export interface HommeDuLieu { readonly poste: PosteDuLieu; readonly id: Troupe['id']; readonly blessure?: number }

/** Les blessés d'une ligne de `nombre` gens, `blessures` avant elle : celui que `sorti` désigne la quitte, `entres` y entrent, et
 *  les gens valides en partent les premiers. LDB 18 l.292-294. PUR. */
export function blessesDUneLigne(blessures: readonly number[] | undefined, nombre: number, sorti?: number, entres: readonly number[] = []): { blessures?: number[] } {
  const rang = sorti === undefined ? -1 : (blessures ?? []).indexOf(sorti);
  const restent = [...(blessures ?? []).filter((_, i) => i !== rang), ...entres].slice(0, Math.max(0, nombre));
  return restent.length ? { blessures: restent } : {};
}

/** Les valeurs d'une escarmouche : ce que vaut un défenseur derrière ses murs, les hommes qu'un camp met au plateau, et les saisons où une milice prend les armes. Donnée maison. MSRC 40 l.269 */
export const valeursDeLEscarmouche = (cat: Catalogue) => garanti(entreeDe('regles', 'escarmouche-hors-scene', cat)?.valeursDeLEscarmouche, 'escarmouche-hors-scene', 'valeurs d’une escarmouche');

/** Ce que l'effectif `e` peut mettre en armes à la saison `saison` : sa garnison, et sa milice à ses saisons. MSRC 40 l.269 */
export const effectifEnArmes = (e: EffectifDuLieu, saison: Season, cat: Catalogue): EffectifDuLieu =>
  (valeursDeLEscarmouche(cat).saisonsDeLaMilice.includes(saison) ? e : { ...e, milice: [] });

/** Le nombre d'hommes de l'effectif `e`, à son seul poste `poste` s'il est donné. */
export const nombreDHommes = (e: EffectifDuLieu | undefined, poste?: PosteDuLieu): number =>
  POSTES_DU_LIEU.filter((p) => poste === undefined || p === poste).flatMap((p) => e?.[p] ?? []).reduce((n, t) => n + t.count, 0);

/** L'effectif `e` où `nombre` hommes de plus (de moins, négatif) tiennent le rôle `homme` ; une troupe vide en sort, son poste
 *  y reste. Retirer plus d'hommes qu'il n'en a est une faute de l'appelant. */
export function avecLesHommes(e: EffectifDuLieu, { poste, id, blessure }: HommeDuLieu, nombre: number): EffectifDuLieu {
  const troupes = e[poste] ?? [];
  const avant = troupes.find((t) => t.id === id)?.count ?? 0;
  const apres = garanti(avant + nombre >= 0 ? avant + nombre : undefined, id, 'hommes à retirer de l’effectif');
  const autres = troupes.map((t) => (t.id === id ? { id, count: apres, ...blessesDUneLigne(t.blessures, apres, blessure) } : t)).filter((t) => t.count > 0);
  return { ...e, [poste]: avant === 0 && apres > 0 ? [...autres, { id, count: apres }] : autres };
}

/** L'effectif `e` où il reste `reste` Blessures à l'homme `homme`, `undefined` : aucune ne lui manque. LDB 18 l.292-294 */
export const avecLeBlesse = (e: EffectifDuLieu, { poste, id, blessure }: HommeDuLieu, reste: number | undefined): EffectifDuLieu => ({
  ...e, [poste]: e[poste]?.map((t) => (t.id === id ? { id, count: t.count, ...blessesDUneLigne(t.blessures, t.count, blessure, reste === undefined ? [] : [reste]) } : t)),
});

/** Chaque troupe de l'effectif `e`, sous son poste. */
export const troupesDe = (e: EffectifDuLieu | undefined): (HommeDuLieu & { readonly nombre: number })[] =>
  POSTES_DU_LIEU.flatMap((poste) => (e?.[poste] ?? []).map(({ id, count: nombre }) => ({ poste, id, nombre })));

/** L'effectif `e` augmenté de tous les hommes de `ajout`. */
export const reunis = (e: EffectifDuLieu, ajout: EffectifDuLieu | undefined): EffectifDuLieu =>
  troupesDe(ajout).reduce((somme, { nombre, ...homme }) => avecLesHommes(somme, homme, nombre), e);

/** L'effectif `e` après `pertes` morts, au plus tous : chaque troupe perd sa part, et les restes de la division vont aux
 *  plus grandes parts entamées, à égalité dans l'ordre des troupes. Valeur maison. */
export function apresLesPertes(e: EffectifDuLieu, pertes: number): EffectifDuLieu {
  const total = nombreDHommes(e);
  const morts = Math.min(pertes, total);
  if (morts <= 0) return e;
  const parts = troupesDe(e).map((t) => ({ ...t, morts: Math.floor((t.nombre * morts) / total), reste: (t.nombre * morts) % total }));
  const dus = morts - parts.reduce((n, p) => n + p.morts, 0);
  const enPlus = new Set([...parts].sort((a, b) => b.reste - a.reste).slice(0, dus));
  return parts.reduce((apres, p) => avecLesHommes(apres, p, -(p.morts + (enPlus.has(p) ? 1 : 0))), e);
}

/** L'effectif `e`, ses hommes comptés sans leurs Blessures. */
const sansBlesses = (e: EffectifDuLieu): EffectifDuLieu =>
  tableTotale(POSTES_DU_LIEU.filter((p) => e[p] !== undefined), (p) => e[p]?.map(({ id, count: nombre }) => ({ id, count: nombre })));

/** Les hommes de l'effectif `avant` qui ne sont plus dans `apres`, où nul n'est entré. */
export const manquantsEntre = (avant: EffectifDuLieu, apres: EffectifDuLieu): EffectifDuLieu =>
  troupesDe(apres).reduce((x, { nombre, ...homme }) => avecLesHommes(x, homme, -nombre), sansBlesses(avant));

/** Les hommes de l'effectif `e` que `borne` compte aussi, au même rôle. */
export const communs = (e: EffectifDuLieu, borne: EffectifDuLieu | undefined): EffectifDuLieu =>
  troupesDe(e).reduce<EffectifDuLieu>((x, { nombre, ...homme }) => avecLesHommes(x, homme, Math.min(nombre, borne?.[homme.poste]?.find((t) => t.id === homme.id)?.count ?? 0)), {});

/** L'effectif `e` réduit à ses postes `postes`. */
export const auxPostes = (e: EffectifDuLieu, postes: readonly PosteDuLieu[]): EffectifDuLieu =>
  tableTotale(POSTES_DU_LIEU.filter((p) => e[p] !== undefined && postes.includes(p)), (p) => e[p]);

/** Ce qu'une lecture du Guet lit d'un lieu. */
export interface LieuAGuet {
  readonly presenceDuGuet?: number;
  readonly guet?: { readonly complet: number };
  readonly effectif?: EffectifDuLieu;
}

/** Les parts de son complet où la présence d'un Guet change. Valeurs maison. DSLF 084 l.9-22 */
export const paliersDuGuet = (cat: Catalogue) => garanti(entreeDe('regles', 'presence-du-guet', cat)?.paliersDuGuet, 'presence-du-guet', 'paliers du Guet');

/** Ce que le lieu `l` ajoute au dé de la présence du Guet : son trait écrit, et, où ses hommes sont comptés, un de plus dès le
 *  renfort (`paliersDuGuet`), un de moins sous le complet, deux de moins sous le creux ; `undefined` : aucun Guet n'y
 *  veille, faute de trait ou d'un seul homme au poste. SEULE lecture du trait. DSLF 084 l.9, l.13-22 ; paliers maison */
export function presenceDuGuet(l: LieuAGuet | undefined, cat: Catalogue): number | undefined {
  if (l?.presenceDuGuet === undefined || !l.guet) return l?.presenceDuGuet;
  const part = 100 * nombreDHommes(l.effectif, 'guet') / l.guet.complet;
  const { renfortPct, creuxPct } = paliersDuGuet(cat);
  if (part === 0) return undefined;
  return l.presenceDuGuet + (part >= renfortPct ? 1 : part >= 100 ? 0 : part >= creuxPct ? -1 : -2);
}
