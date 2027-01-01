/**
 * VOCABULAIRES DU MOTEUR (#1463) — les tables FERMÉES `id → libellé` que le code déclare et qu'aucun
 * document de `src/data` ne porte, exposées comme ESPACES (`vocabulaire:<nom>`, `grammaire/cle-d-espace.ts`) :
 * une source de spécialisations (`grammaire/sourcesDeSpecs.ts`) y prend son univers ou ses libellés, un type
 * de `TYPES` (`grammaire/ref.ts`) son espace.
 * Le code les fige : la phase 2 de `npm run gen` (`scripts/gen-espaces.mts`) écrit à l'INDEX DES IDS ceux
 * qu'une source prend pour univers ou pool ou qu'un type prend pour espace, et refuse un vocabulaire de LIBELLÉS dont les ids ne sont pas exactement
 * ceux de l'univers de sa source (Tailles : `sizes.json#cranCRB`).
 *
 * Un REGISTRE TS D'ART en est un (#2968 P-art) : sa table est la projection de ses defs
 * (`VOCABULAIRES_D_ART`, option `vocabulaire` de `scripts/docs/lib/cibles-registres.mjs`).
 */
import { DIFFICULTY_NAMES } from '../../../engine/types';
import { sizeCategorySchema } from './valeurs/profil';
import { metalOuGemmeSchema } from './valeurs/armure';
import { exposureLevelSchema } from './valeurs/enums';
import { valeursDe } from './meta';
import { lireCleDEspace, vocabulaireDuFichier } from './cle-d-espace';
import { VOCABULAIRES_D_ART } from '../_vocabulaires-d-art.generated';

/** La table d'un enum nommé (`enumNomme`), qui doit en porter une. */
function tableDe(noeud: unknown, nom: string): Readonly<Record<string, string>> {
  const table = valeursDe(noeud);
  if (!table) throw new Error(`vocabulaire « ${nom} » : son nœud n'est pas un enum nommé.`);
  return table;
}

/** Chaque vocabulaire, par son nom d'espace. Difficultés : `LDB 12 l.143-151` ; Expositions :
 *  `LDB 19 l.33-56` ; Tailles : `LDB 85 l.348-354` ; Métaux et gemmes : `DPG 34 l.289`. */
export const VOCABULAIRES = {
  difficulties: DIFFICULTY_NAMES,
  expositions: tableDe(exposureLevelSchema, 'expositions'),
  tailles: tableDe(sizeCategorySchema, 'tailles'),
  metauxEtGemmes: tableDe(metalOuGemmeSchema, 'metauxEtGemmes'),
  ...VOCABULAIRES_D_ART,
} as const satisfies Record<string, Readonly<Record<string, string>>>;

export type NomDeVocabulaire = keyof typeof VOCABULAIRES;

/** Lecture de l'espace `cle` quand c'est un vocabulaire : ses ids, ou ses libellés (sans doublon), dans
 *  l'ordre de la table ; `undefined` pour une clé de document, et pour une suite nichée d'un vocabulaire,
 *  qui n'est aucun espace (les `specs` d'un de ses ids). LÈVE sur un vocabulaire inconnu, un filtre ou des
 *  champs de libellé : un vocabulaire n'a que ses ids et leurs libellés. */
export function lectureDuVocabulaire(cle: string): { readonly ids: readonly string[] } | undefined {
  const lue = lireCleDEspace(cle);
  const nom = vocabulaireDuFichier(lue.fichier);
  if (nom === undefined) return undefined;
  if (!Object.prototype.hasOwnProperty.call(VOCABULAIRES, nom)) throw new Error(`« ${cle} » : aucun vocabulaire « ${nom} » (\`VOCABULAIRES\`).`);
  if (lue.niche !== undefined) return undefined;
  if (lue.filtre || lue.libelles?.length) throw new Error(`« ${cle} » : un vocabulaire n'a ni filtre, ni champs de libellé.`);
  const table: Readonly<Record<string, string>> = VOCABULAIRES[nom as NomDeVocabulaire];
  return { ids: lue.libelles ? [...new Set(Object.values(table))] : Object.keys(table) };
}
