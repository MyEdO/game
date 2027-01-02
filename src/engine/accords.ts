/**
 * LES ACCORDS ENTRE FACTIONS (MyEdO/game#7712), en fonctions pures : qui est partie à un accord (`accords.json`), le cran qu'il tient entre
 * elles, et ce qui décide à l'accepter. Sous la règle optionnelle `diplomatie`. LDB 54 l.84-86 ; MCLB 45 l.34
 */
import type { Attitude } from '../data/schemas/grammaire/faction';
import type { Id } from '../data/schemas/grammaire/ref';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { gravite } from './entente';

/** Une partie à un accord : une faction que l'ordinateur mène, ou la compagnie d'un joueur. */
export type PartieDAccord = { readonly faction: { readonly id: Id<'faction'> } } | { readonly compagnie: { readonly id: string } };

/** Un accord en cours. */
export interface AccordConclu {
  readonly nature: { readonly id: Id<'accord'> };
  /** Celle qui doit, quand l'accord porte un dû, puis l'autre. */
  readonly entre: readonly [PartieDAccord, PartieDAccord];
  readonly depuis: number;
  /** Ce que doit la première : la minute de l'échéance, `regle` une fois versé pour elle, `servi` si la seconde, qu'elle loue, l'a gagné depuis la dernière, et les versements qui ont manqué de suite. */
  readonly du?: { readonly echeance: number; readonly regle?: true; readonly servi?: true; readonly manques: number };
  /** Le héros marié. */
  readonly epoux?: string;
  /** La Faveur promise qui l'a emporté. LDB 23 l.137-149 */
  readonly faveur?: string;
  /** Le lieu remis à la première. */
  readonly fief?: { readonly id: IdDeLieu };
}

/** Une proposition d'accord faite il y a peu : ses parties dans l'ordre de `AccordConclu.entre`, le rang de celle qui propose, la minute, et si on l'a refusée, ou si l'accord a été trahi. */
export interface Pourparler extends Pick<AccordConclu, 'nature' | 'entre'> {
  readonly de: 0 | 1;
  readonly le: number;
  readonly refuse?: 'refuse' | 'trahi';
}

/** Les valeurs d'un accord : ses délais, en semaines, les manques qui le rompent, ce qui pèse à l'accepter, et les forces qui décident l'ordinateur à trahir ou à proposer. Donnée maison. EDOC 027 l.7 */
export const valeursDesAccords = (cat: Catalogue) => garanti(entreeDe('regles', 'diplomatie', cat)?.valeursDesAccords, 'diplomatie', 'valeurs des accords');

/** Les parties `a` et `b` sont-elles la même. */
export const memePartie = (a: PartieDAccord, b: PartieDAccord): boolean =>
  ('compagnie' in a ? 'compagnie' in b && a.compagnie.id === b.compagnie.id : 'faction' in b && a.faction.id === b.faction.id);

/** Le rang de la partie `p` dans `entre` ; `undefined` : elle n'en est pas. */
export const rangDansLAccord = (entre: AccordConclu['entre'], p: PartieDAccord): 0 | 1 | undefined =>
  (memePartie(entre[0], p) ? 0 : memePartie(entre[1], p) ? 1 : undefined);

/** Les parties `a` et `b` sont-elles celles de `entre`, dans un ordre ou l'autre. */
export const sontLies = (entre: AccordConclu['entre'], a: PartieDAccord, b: PartieDAccord): boolean =>
  entre.some((x, i) => memePartie(x, a) && memePartie(entre[1 - i], b));

/** L'attitude la moins grave des accords `accords` qu'admet `lie`, et de `sans` ; un accord ne fait jamais moins bien que l'entente. */
export const attitudeSousAccord = (sans: Attitude, accords: readonly AccordConclu[], lie: (x: AccordConclu) => boolean, cat: Catalogue): Attitude =>
  accords.reduce<Attitude>((pire, x) => {
    const cran = lie(x) ? entreeDe('accords', x.nature.id, cat)?.cran : undefined;
    return cran !== undefined && gravite(cran) < gravite(pire) ? cran : pire;
  }, sans);

/** Ce qui pousse une partie à accepter : son entente envers qui propose, celle que l'accord demande, combien de fois plus d'hommes a qui propose, et s'ils sont en guerre avec la même. */
export interface Enjeux { readonly entente: number; readonly attendue: number; readonly rapport: number; readonly ennemiCommun: boolean }

/** Ce qu'il manque, négatif, ou reste, à une proposition pour être acceptée, `dr` DR de la parole compris : à 0, elle l'est. Donnée maison. LDB 54 l.84-86 ; DSLF 100 l.9-11 */
export const interet = ({ entente, attendue, rapport, ennemiCommun }: Enjeux, cat: Catalogue, dr = 0): number => {
  const { pasDEntente, doublements } = valeursDesAccords(cat);
  return entente - attendue + pasDEntente * (Math.min(doublements, Math.max(0, Math.floor(Math.log2(rapport)))) + (ennemiCommun ? 1 : 0) + dr);
};

/** Le DR qu'il faut pour que la proposition soit acceptée. */
export const drQuIlFaut = (enjeux: Enjeux, cat: Catalogue): number => Math.ceil(-interet(enjeux, cat) / valeursDesAccords(cat).pasDEntente);
