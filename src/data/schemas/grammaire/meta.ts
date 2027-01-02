/**
 * MÉTA D'ÉDITION d'un champ de document (#1466 L1a) — le libellé FR et l'aide d'atelier vivent AU
 * MÊME ENDROIT que la forme du champ : `document()` exige une `MetaChamp` par clé de `champs`, si
 * bien qu'un champ ne peut pas exister sans son nom lisible.
 */
import { defDe, enfantsDe } from './descente';
import { z } from 'zod';
import type { TypeEntite } from './ref';
import { entreeDe, type Catalogue, type CleDeListe } from '../catalogue/catalogue';
import { libelleDeLElement } from './cle-d-espace';
import { LIBELLE_AU_LABEL } from './sourcesDeSpecs';
import { tableTotale } from '../../../lib/tableTotale';
import { memoParIdentiteEtDeps } from '../../../lib/memoParIdentite';
import '../../../lib/zodEnFrancais';

type InverseCodex =
  | true
  | { type?: TypeEntite; portee?: 'directe'; detail?: string; operations?: undefined }
  | { cle: 'characteristic' }
  | { operations: Readonly<Partial<Record<string, TypeEntite>>>; type?: TypeEntite; detail?: string };

/** Méta d'édition d'UN champ de premier niveau d'un document. */
export interface MetaChamp {
  texte?: {
    regime: 'narration' | 'document' | 'designation' | 'technique' | 'atelier';
    usage?: string;
    horsContrat?: { motif: 'catalogue' | 'sans-saisie-campagne' | 'sans-rendu-joueur'; preuve: string };
  };
  transparent?: true;
  /** Libellé FR affiché par l'atelier (Codex/Compendium) à la place de la clé technique. */
  label: string;
  /** Aide d'atelier — jamais une prose de document (règle stricte 5 : la prose du RAW vit dans `desc`). Une page construite
   *  ne la porte pas (`sansAidesDAtelier`, `scripts/web/complements.mjs`). #7810 */
  hint?: string;
  /** Valeur que pose l'atelier à la naissance de l'objet qui exige ce champ (`valeurNeuveDe`), et de l'op qui le porte (`newOp`) ; la validation ne la lit
   *  jamais, un champ absent reste refusé. */
  neuve?: unknown;
  /** Widget de saisie demandé, quand la forme zod n'en désigne pas un seul (dérivation : lot L6). */
  widget?: string;
  /** Rang d'affichage dans le formulaire ; à défaut, l'ordre de déclaration des `champs`. */
  ordre?: number;
  /** Références de ce champ publiées dans les sections inverses du Codex. */
  inverseCodex?: InverseCodex;
}

/** Méta EXIGÉE pour chaque clé de `champs` d'un document — une clé de moins = erreur de type. */
export type MetaDesChamps<C> = { [K in keyof C]: MetaChamp };

export interface NomDeNoeud {
  readonly label?: string;
  readonly nom?: string;
  readonly element?: string;
  readonly texte?: MetaChamp['texte'];
  /** Type de la forme canonique, lu par le rapport des consommateurs de la grammaire. */
  readonly typeNomme?: string;
  readonly opacite?: { nature: 'dispatch-op'; raison: string };
  /** La collection du catalogue dont l'entrée de même id nomme chaque valeur (enum) ou chaque clé (objet) du nœud,
   *  lue sous `cat` par `valeursSous` et `libellesDesCles`. */
  readonly libellesAuCatalogue?: CleDeListe;
}

function verifierChamps(noeud: unknown, champs: Readonly<Record<string, MetaChamp>> | undefined): asserts champs is Readonly<Record<string, MetaChamp>> {
  if (champs === undefined) throw new Error('métas de champs absentes');
  const cles = enfantsDe(noeud).flatMap(e => e.cle === undefined ? [] : [e.cle]);
  for (const cle of cles) if (!champs[cle]?.label?.trim()) throw new Error(`champ sans nom : ${cle}`);
  for (const cle of Object.keys(champs)) if (!cles.includes(cle)) throw new Error(`méta sans champ : ${cle}`);
}

export function nommerChamps<N extends z.ZodObject>(noeud: N, champs: MetaDesChamps<N['shape']>, nom: NomDeNoeud = {}): N {
  verifierChamps(noeud, champs);
  z.globalRegistry.add(noeud, { ...noeud.meta(), champs, ...nom });
  return noeud;
}

export function metaDesChamps<N extends z.ZodObject>(noeud: N, options: { exigees: true }): MetaDesChamps<N['shape']>;
export function metaDesChamps<N extends z.ZodObject>(noeud: N): MetaDesChamps<N['shape']> | undefined;
export function metaDesChamps(noeud: unknown): Readonly<Record<string, MetaChamp>> | undefined;
export function metaDesChamps(noeud: unknown, options?: { exigees: true }): Readonly<Record<string, MetaChamp>> | undefined {
  const champs = (noeud as { meta?: () => { champs?: Readonly<Record<string, MetaChamp>> } } | null)?.meta?.()?.champs;
  if (options?.exigees) verifierChamps(noeud, champs);
  return champs;
}

export function nomDeNoeud(noeud: unknown): NomDeNoeud | undefined {
  return (noeud as { meta?: () => NomDeNoeud } | null)?.meta?.();
}

export function nommerNoeud<N extends z.ZodType>(noeud: N, nom: NomDeNoeud): N {
  z.globalRegistry.add(noeud, { ...noeud.meta(), ...nom });
  return noeud;
}

/** La variante `noeud` d'une union (`Condition`, `Flow`, sélecteur, fenêtre, cible, objectif de victoire), nommée
 *  `label` à l'affichage. */
export const variante = <T extends z.ZodType>(label: string, noeud: T): T => nommerNoeud(noeud, { label });

export function metasExtra(extra: Record<string, z.ZodType> | undefined): Readonly<Record<string, MetaChamp>> {
  return Object.fromEntries(Object.entries(extra ?? {}).map(([cle, noeud]) => {
    const nom = nomDeNoeud(noeud);
    if (!nom?.nom) throw new Error(`champ ajouté sans nom : ${cle}`);
    return [cle, { label: nom.nom, ...(nom.texte ? { texte: nom.texte } : {}) }];
  }));
}

/** Nœud énuméré tel que `meta.ts` le lit : la `.meta()` que `enumNomme` y a posée. */
type NoeudEnum = { meta?: () => unknown };

/**
 * NOYAU d'enum d'un nœud — le nœud `z.enum` lui-même, `undefined` si le nœud n'est pas énuméré. Le
 * déroulé descend d'un nœud à son enfant quand `enfantsDe` (`grammaire/descente.ts`) en rend UN seul,
 * de segment `''` ou `[]`, sans lire le type du nœud : il traverse donc optionnel, nullable, défaut,
 * lecture seule, cible d'un `lazy`, élément de liste, et aussi `.catch`, `z.promise` et `z.success`,
 * dont l'univers de valeurs n'est pas celui de leur enfant. Il s'arrête sur tout nœud à plusieurs
 * enfants (union, pipe, intersection), sur tout autre segment, et sur un nœud déjà traversé. UNIQUE
 * déroulé du dépôt : `optionsEnum` (`grammaire/document.ts`) le compose, la lecture des libellés
 * ci-dessous aussi.
 */
export function noyauEnum(noeud: unknown): NoeudEnum | undefined {
  return derouleEnum(noeud)?.noyau;
}

type EnumDeroule = { readonly noyau: NoeudEnum; readonly liste: boolean };

/** Le déroulé de chaque nœud (`derouleEnum`) : un schéma construit ne change plus. Celui qu'arrête un `lazy` dont le
 *  getter lève encore (`enfantsDe`) n'est pas retenu. */
const DEROULES = new WeakMap<object, { readonly deroule: EnumDeroule | undefined }>();

/** Le déroulé lui-même : le noyau d'enum, et `liste` quand un élément de liste (segment `[]`) a été
 *  traversé — le champ porte alors PLUSIEURS valeurs de l'enum, jamais une seule. */
export function derouleEnum(noeud: unknown): EnumDeroule | undefined {
  if (noeud === null || typeof noeud !== 'object') return undefined;
  const connu = DEROULES.get(noeud);
  if (connu) return connu.deroule;
  const retenir = (deroule?: EnumDeroule): EnumDeroule | undefined => (DEROULES.set(noeud, { deroule }), deroule);
  const traverses = new Set<unknown>();
  let liste = false;
  for (let n: unknown = noeud; n && !traverses.has(n); ) {
    const type = defDe(n)?.type;
    if (type === 'enum') return retenir({ noyau: n as NoeudEnum, liste });
    traverses.add(n);
    const enfants = enfantsDe(n);
    if (type === 'lazy' && !enfants.length) return undefined;
    if (enfants.length !== 1 || (enfants[0].segment !== '' && enfants[0].segment !== '[]')) return retenir();
    if (enfants[0].segment === '[]') liste = true;
    n = enfants[0].noeud;
  }
  return retenir();
}

/**
 * Valeurs NOMMÉES d'un nœud énuméré (`valeur → libellé FR`), telles que `enumNomme` les a posées SUR
 * LE NŒUD (`grammaire/valeurs/enums.ts`) — `undefined` si le nœud n'est pas un enum, ou si son enum n'est
 * pas nommé (stock décroissant, `valeurs-de-champ.test.ts`). L'ordre des clés EST celui des options :
 * elles en sont la source. C'est ce qui fait d'un champ un `select` : ses options ET leurs noms
 * viennent de la déclaration du nœud.
 */
export function valeursDe(noeud: unknown): Readonly<Record<string, string>> | undefined {
  const valeurs = (noyauEnum(noeud)?.meta?.() as { valeurs?: Readonly<Record<string, string>> } | undefined)?.valeurs;
  return valeurs && Object.keys(valeurs).length ? valeurs : undefined;
}

/** Les options `[valeur, libellé]` d'un nœud énuméré nommé (`valeursDe`), dans l'ordre de sa déclaration ;
 *  aucune pour un nœud non nommé. */
export function optionsDuNoeud(noeud: unknown): [string, string][] {
  return Object.entries(valeursDe(noeud) ?? {});
}

/**
 * LIBELLÉ FR d'une VALEUR d'un nœud énuméré — lecture canonique de l'enum nommé (#1694), partagée par
 * le Codex (groupe/sous-titre/fait), le `select` de l'atelier et tout site d'affichage. Repli sur la
 * valeur BRUTE : la donnée reste lisible tant qu'un nœud n'est pas nommé.
 */
export function libelleDeValeur(noeud: unknown, valeur: string): string {
  return valeursDe(noeud)?.[valeur] ?? valeur;
}

/** Les valeurs (enum) ou les clés (objet) d'un nœud qui déclare `libellesAuCatalogue`, chacune nommée par le libellé de
 *  l'entrée de même id de cette collection sous `cat`, sinon par son id ; `undefined` sans la déclaration. */
function libellesAuCatalogue(noeud: unknown, cat: Catalogue): Readonly<Record<string, string>> | undefined {
  const n = noyauEnum(noeud) ?? noeud;
  const cle = nomDeNoeud(n)?.libellesAuCatalogue;
  if (cle === undefined) return undefined;
  const def = defDe(n);
  const ids = def?.type === 'enum' ? Object.values(def.entries as Record<string, string>) : enfantsDe(n).flatMap((e) => (e.cle === undefined ? [] : [e.cle]));
  return tableTotale(ids, (id) => libelleDeLElement(entreeDe(cle, id, cat) ?? {}, LIBELLE_AU_LABEL.champs) ?? id);
}

/** Valeurs NOMMÉES d'un nœud énuméré sous `cat` : celles écrites sur le nœud (`valeursDe`), sinon celles de sa
 *  collection (`libellesAuCatalogue`). */
export const valeursSous = (noeud: unknown, cat: Catalogue): Readonly<Record<string, string>> | undefined =>
  valeursDe(noeud) ?? libellesAuCatalogue(noeud, cat);

const libellesRetenus = memoParIdentiteEtDeps<object, Readonly<Record<string, string>> | undefined>();

/** Libellé de chaque clé d'un nœud objet sous `cat` : sa méta écrite (`metaDesChamps`), sinon sa collection
 *  (`libellesAuCatalogue`) ; `undefined` hors d'un nœud. Retenus par nœud et catalogue. */
export function libellesDesCles(noeud: unknown, cat: Catalogue): Readonly<Record<string, string>> | undefined {
  if (noeud === null || typeof noeud !== 'object') return undefined;
  return libellesRetenus(noeud, [cat], () => {
    const champs = metaDesChamps(noeud);
    return champs ? tableTotale(Object.keys(champs), (cle) => champs[cle].label) : libellesAuCatalogue(noeud, cat);
  });
}
