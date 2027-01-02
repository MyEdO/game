/** Les UNIONS de formes et les tirages d'une liste d'options. */
import { nommerChamps, nommerNoeud } from './meta';
import { z } from 'zod';
import { marquerProduit } from './interne/produits';
import { listeSansCle } from './liste-sans-cle';
import { FENETRE_DE_FORME, sousLaFenetre } from './lectures-d-ids';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { ref, type RefASpecialisation, specRef, type TypeEntite } from './ref';

/** Une issue zod, et, d'une union, celles de chacune de ses branches. */
interface IssueDeParse { readonly code: string; readonly message: string; readonly errors?: readonly (readonly IssueDeParse[])[] }

/** Une issue de FORME : la valeur n'a pas la silhouette de la branche (type, clé, ou valeur d'un littéral ou d'une
 *  énumération) ; d'une union, aucune de ses branches n'a la sienne. */
const estDeForme = (issue: IssueDeParse): boolean =>
  ['invalid_type', 'unrecognized_keys', 'invalid_value'].includes(issue.code) || (issue.code === 'invalid_union' && (issue.errors ?? []).every((b) => b.some(estDeForme)));

/** La valeur `valeur` a-t-elle la forme du nœud `noeud` : son parse, sous la fenêtre de forme (chaque id admis, aucun
 *  raffinement de catalogue), n'y lève aucune issue de forme (`estDeForme`) ? Retenue par nœud, puis par valeur objet ou liste. */
export const aLaFormeDe = (noeud: unknown, valeur: unknown): boolean =>
  (valeur !== null && typeof valeur === 'object' ? formesRetenues(noeud as z.ZodType)(valeur) : jugerLaForme(noeud as z.ZodType, valeur));

const jugerLaForme = (noeud: z.ZodType, valeur: unknown): boolean =>
  sousLaFenetre(FENETRE_DE_FORME, () => !(noeud.safeParse(valeur).error?.issues as readonly IssueDeParse[] | undefined)?.some(estDeForme));
const formesRetenues = memoParIdentite((noeud: z.ZodType) => memoParIdentite((valeur: object) => jugerLaForme(noeud, valeur)));

/**
 * UNION DE FORMES — union dont les branches se distinguent par leur silhouette (`{ id }`, `{ id, spec }`,
 * `{ pick, of }`…). Une valeur refusée par toutes l'est par le message de la PREMIÈRE branche dont elle a
 * la forme (aucune issue de type ni de clé) — celui d'`idDe` nomme l'id et son catalogue —, jamais par
 * l'« Entrée invalide » générique d'une union.
 */
export function unionDeFormes<const B extends readonly [z.ZodType, ...z.ZodType[]]>(branches: B): z.ZodUnion<B> {
  return z.union(branches, { error: messageDeFormes });
}

/** Le message d'une union de formes (`unionDeFormes`), pour l'union qui garde le type de ses branches. */
export function messageDeFormes(iss: z.core.$ZodRawIssue): string | undefined {
  const parBranche = (iss as IssueDeParse).errors ?? [];
  return parBranche.find((b) => b.length > 0 && !b.some(estDeForme))?.[0]?.message;
}

/**
 * Choix « n parmi » : `{ pick, of: [...] }` (liste énumérée) ou `{ pick, table }` (tirage sur une
 * table d100).
 *
 * Une entrée de `of` est l'UNION des trois façons de désigner une option : référence nue `ref(type)`,
 * référence à spécialisation `specRef(type)` (`{id, spec}` XOR `{id, choix}`, validée contre le pool
 * de l'entrée À TRAVERS l'`of`), ou un `pick` IMBRIQUÉ (`parmi`).
 *
 * `optionsDuPorteur` ouvre l'`of` aux formes que le PORTEUR admet en plus des trois ci-dessus —
 * même composition FERMÉE que l'`extra` de `ref()`/`specRef()` : le porteur déclare ce qu'il
 * accepte, la fabrique ne connaît aucun cas particulier (cf. `avancement.ts`, `tirageSurTable`).
 */
export function pick<T extends TypeEntite, O = never>(type: T, optionsDuPorteur: readonly z.ZodType<O>[] = []): z.ZodType<Parmi<number, O | RefASpecialisation>> {
  return parmi<O | RefASpecialisation, number>([nommerNoeud(ref(type), { label: 'référence' }), specRef(type), ...optionsDuPorteur], nombreDeTirages());
}

/**
 * Le nœud `{ pick, of }` : `pick` est le nœud `nombre` que le porteur admet, une entrée de `of` est l'une des
 * `options` ou un `{ pick, of }` IMBRIQUÉ — la récursion se referme sur le nœud LUI-MÊME. Le seul constructeur du
 * nœud ; il n'ajoute aucune option (cf. `pick`, `formesDeDotation` de `reference.ts`).
 */
export function parmi<O, N extends number>(options: readonly z.ZodType<O>[], nombre: z.ZodType<N>): z.ZodType<Parmi<N, O>> {
  const option: z.ZodType<O | Parmi<N, O>> = z.lazy(() => unionDeFormes([noeud, ...options]));
  const noeud: z.ZodType<Parmi<N, O>> = marquerProduit(nommerChamps(z.strictObject({ pick: nombre, of: listeSansCle(z.array(option).min(1)) }), { pick: { label: "sélection" }, of: { label: "contenu" } }), 'pick', 'of');
  return noeud;
}

/** FORME de sortie d'un nœud `{ pick, of }` (`parmi`) — DÉCLARÉE, même raison que `RefASpecialisation` : `N`, le
 *  nombre que le porteur admet ; une option est une forme `O` ou un `{ pick, of }` imbriqué. */
export interface Parmi<N extends number, O> { pick: N; of: (O | Parmi<N, O>)[] }

/** Le nombre `n` d'un « n parmi » ou d'un tirage. */
const nombreDeTirages = (): z.ZodNumber => z.number().int().positive();

/**
 * Tirage sur table : `{ pick, table }` — `pick` tirages sur la table que désigne `table`, le nœud de
 * référence que le PORTEUR déclare.
 */
export function tirageSurTable<T>(table: z.ZodType<T>): z.ZodType<{ pick: number; table: T }> {
  return marquerProduit(nommerChamps(z.strictObject({ pick: nombreDeTirages(), table }), { pick: { label: "sélection" }, table: { label: "table" } }), 'pick', 'table', { table });
}
