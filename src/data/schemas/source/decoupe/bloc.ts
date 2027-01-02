/** Le bloc, la section et l'adresse d'un chapitre ; le texte de ses lignes, balises retirées. */
import type { z } from 'zod';
import type { fragmentBlocsSchema } from '../../grammaire/valeurs/source.ts';
import type { descRefSchemaDe, fragmentCelluleSchema } from '../../grammaire/valeurs/prose.ts';
import { ANCRE_FOLIO, FOLIO_ATTR, ancreVide } from '../ancre-vide.ts';
import { sansGlypheDeNiveau } from '../glyphes-de-niveau.ts';

/** Bloc d'affichage : le markdown rendu, sa ligne de début dans le fichier du chapitre, le folio
 *  courant à son ouverture, ses marqueurs internes. */
export interface Bloc { md: string; line: number; folio: number | null; folios: number[] }

/** Section adressable d'un chapitre (`slug` + `occ` = son adresse). */
export interface Section {
  slug: string;
  occ: number;
  title: string;
  level: number;
  line: number;
  folio: number | null;
  blocks: Bloc[];
}

/** Chapitre parsé. */
export interface ChapitreParse { sections: Section[] }

/** Fragment de BLOCS : l'INTERVALLE du fil (`filDuChapitre`) qui va du bloc `b0` de `sec#secOcc` au
 *  bloc `b1` de `finSec#finSecOcc` — par défaut la section de départ, et alors ABSENTE (forme
 *  canonique, `fragmentBlocs`) —, empreinte comprise. */
export type FragmentBlocs = z.infer<typeof fragmentBlocsSchema>;

/** Fragment de CELLULE : case d'une table, adressée par clé de ligne × nom de colonne (`colonnesDe`). `table`
 *  (`TableDeSection.cle`) n'est posé que si la clé de ligne est ambiguë entre les tables de la section. */
export type FragmentCellule = z.infer<typeof fragmentCelluleSchema>;

export type Fragment = FragmentBlocs | FragmentCellule;

/** Adresse complète d'une prose : jusqu'à `MAX_FRAGMENTS` fragments d'un même chapitre d'un même livre. */
export type DescRef = z.infer<ReturnType<typeof descRefSchemaDe>>;

/** Longueur normalisée minimale d'un texte DISCRIMINANT (en deçà, l'adresse n'est pas discriminante).
 *  Une `cellule` n'y est pas soumise — voir la règle D, `resoudreAdresse`. */
export const MIN_FRAGMENT = 40;
/** Nombre maximal de fragments d'une adresse. */
export const MAX_FRAGMENTS = 3;
/** Longueur d'amorce testée avant de tenter un run complet (filtre bon marché). */
export const PROBE = 24;

const SPAN_TAG = /<\/?span[^>]*>/g;
export const HEADING = /^(?:<span[^>]*>\s*<\/span>\s*)*(#{1,6})\s+(.*)$/;
export const OPENS_ON_FOLIO = /^\s*<span[^>]*data-folio(?:-vide)?=/;
export const TERMINAL = /[.!?»”:;]$/;
export const TRAILING_DECOR = /[*_`~\s]+$/;
export const OPENS_EMPHASIS = /^\s*\*/;
export const BULLET = /^\s*(?:[-*•]|\d+[.)])\s/;
/** Intitulé en gras, deux-points dans le gras ou juste après lui (`**Possessions :**`, `**Trappings**:`). */
export const INTITULE = /\*\*[^*]+(?::\s*\*\*|\*\*\s*:)/;
/** Clé de ligne de table trop positionnelle pour adresser (fourchette d100, numéro nu). */
export const RANGE_KEY = /^\d+\s*[-–—]?\s*\d*$/;

/** Retire les balises `<span>` (le contenu textuel est conservé). */
export const stripSpans = (s: string): string => s.replace(SPAN_TAG, '');

/** Ligne de table Markdown, balises `<span>` retirées : une rangée ouverte par une ancre de page en est une. */
export const estLigneDeTable = (ligne: string): boolean => stripSpans(ligne).trim().startsWith('|');

/** Ancres de page VIDES (`ancreVide`) marquées `data-folio-vide` : elles coupent encore un paragraphe
 *  (`OPENS_ON_FOLIO`), mais ne portent aucun folio (`FOLIO_ATTR`) — ni roulant, ni dans `folios`. */
export const marquerAncresVides = (t: string): string =>
  t.replace(ANCRE_FOLIO, (m: string, _folio: string, debut: number) =>
    (ancreVide(t, debut + m.length) ? m.replace('data-folio=', 'data-folio-vide=') : m));

/** Folios (`data-folio`) portés par un fragment de texte, dans l'ordre. */
export function foliosIn(s: string): number[] {
  const out: number[] = [];
  for (const m of s.matchAll(FOLIO_ATTR)) out.push(Number(m[1]));
  return out;
}

/** Titre affichable d'un heading : markdown d'emphase et `#` de fermeture retirés. */
export const cleanTitle = (s: string): string =>
  stripSpans(s).replace(/#+\s*$/, '').replace(/[*_`]/g, '').trim();

/** LE titre d'une section, lu du corps de sa ligne `HEADING` : son titre affichable (`cleanTitle`), sans
 *  le glyphe de niveau de Carrière qui l'ouvre (`sansGlypheDeNiveau`). Titre affiché, comparé et slugifié. */
export const titreDeSection = (corps: string): string => cleanTitle(sansGlypheDeNiveau(stripSpans(corps).trim()));

/** Md d'un TITRE de section tel que le fil le rend (`filDuChapitre`) et que le texte libre le
 *  traduit (`unitesDuTexte`) : son titre (`titreDeSection`, `Section.title`) en gras. */
export const mdDuTitre = (titreAffichable: string): string => `**${titreAffichable}**`;
