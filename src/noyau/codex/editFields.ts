/**
 * Inférence de formulaire DEPUIS la donnée (pas de schéma par dataset → un nouveau dataset s'édite
 * tout seul). Métadonnées de RENDU uniquement : décrit comment afficher un champ, sans introduire de
 * structure intermédiaire — on édite les vrais objets de `src/data`. Le Compendium (`formulaireDeLAtelier`) et
 * l'éditeur de carte (`formulaireDe`, `noyau/sceneEditLecture.ts`) y lisent aussi les variantes d'une
 * union (`unionDuNoeud`) et l'élément d'une liste (`elementDuNoeud`).
 */
import type { z } from 'zod';
import { LIBELLES_ENVELOPPE, type CleEnveloppe } from '../../data/schemas/grammaire/document';
import { derouleEnum, libellesDesCles, metaDesChamps, nomDeNoeud, valeursSous, type MetaChamp } from '../../data/schemas/grammaire/meta';
import { declarationDEnfants, defDe, enfantsDe, ouverts, pasDeDonnee, valeursAdmises, type DeclarationDEnfants } from '../../data/schemas/grammaire/descente';
import { collectionDe } from '../../data/schemas/grammaire/collection-cle';
import { aLaFormeDe } from '../../data/schemas/grammaire/formes';
import {
  declarationDeFeuilleDeSpec,
  declarationDeFeuilleDId,
  declarationDeRefASpecialisation,
  estRefEmboitee,
  porteeDeLaFeuille,
  ref,
  specDe,
  type TypeEntite,
} from '../../data/schemas/grammaire/ref';
import { declarationProseNommee } from '../../data/schemas/grammaire/prose';
import { declarationDeTestFixe } from '../../data/schemas/grammaire/mecanique/tests';
import { facteurDeLaJaugeSchema } from '../../data/schemas/grammaire/jauge';
import { choixDeLaFeuilleDId, choixDeLaSpec } from '../../data/schemas/catalogue/choix';
import { estSpecialisable } from '../../data/schemas/catalogue/ids';
import { entreeOuverte } from '../../data/schemas/catalogue/marqueurs';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { enumNomme } from '../../data/schemas/grammaire/valeurs/enums';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { libelleDuLitteral } from '../libelles';
import { estObjet } from '../../lib/objet.mjs';
import { memoParIdentite, memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import { estCheminDerive, type SourceDeLEdition } from '../edition/adresseDeProse';

export type FieldKind = 'text' | 'textarea' | 'number' | 'checkbox' | 'stringList' | 'numberList' | 'source' | 'descRef' | 'recordNumber' | 'recordText' | 'object' | 'json' | 'select' | 'selectList';

export interface FieldDesc {
  key: string;
  /** Libellé FR affiché (`libelleDuChamp`) — AFFICHAGE seul : `key` reste l'identité du champ. */
  label: string;
  kind: FieldKind;
  /** Le champ se VIDE : son nœud admet l'absence (`absenceDuNoeud`) ; sans nœud, il est null/absent sur
   *  au moins une entrée. */
  nullable: boolean;
  /** Valeurs NOMMÉES d'un champ ÉNUMÉRÉ (`kind: 'select'`, ou `'selectList'` pour une LISTE de valeurs de
   *  l'enum) — `valeur → libellé FR`, lues SUR LE NŒUD. */
  valeurs?: Readonly<Record<string, string>>;
  /** NŒUD zod du champ, quand l'appelant en tient un — ce que le sous-formulaire redescend pour
   *  retrouver les libellés de valeurs de SES propres champs (#1694). */
  noeud?: unknown;
  /** Valeur POSÉE par le def (littéral d'enveloppe) : elle s'AFFICHE, elle ne se saisit pas. */
  fige?: boolean;
  /** Bornes d'un champ `number` lues sur son nœud (`bornesDuNoeud`). */
  bornes?: BornesDuNombre;
  /** Le CONTEXTE du porteur du formulaire où vit ce champ (`formulaireDe`, `noyau/sceneEditLecture.ts`) : ce qu'il offre
   *  sous lui, et ses choix ; d'un record, les clés qu'il offre (`champsDuRecord`). */
  contexte?: ContexteDuChamp;
}

/** Un choix que le contexte d'un porteur pose : la valeur qu'il écrit, son libellé, et pourquoi il est refusé (`null` :
 *  admis). */
export interface ChoixDuContexte { valeur: unknown; libelle: string; refus: string | null }

/** Le contexte du porteur d'un formulaire, à un chemin de sa donnée : le chemin est-il offert (`cheminOffert`), s'y
 *  écrit-il entier, retrait compris, là où la donnée vaut `actuelle` (`ecritureOfferte`), et les choix qu'il y pose, dans
 *  leur ordre (`choixDuChamp`), qui priment sur ceux du nœud (`choixDuNoeud`, `variantesAChoisir`) ; `undefined` : ceux
 *  du nœud. */
export interface ContexteDuChamp {
  /** Le catalogue dans lequel le formulaire offre ses choix. */
  catalogue: Catalogue;
  offert: (chemin: readonly (string | number)[]) => boolean;
  ecrivable: (chemin: readonly (string | number)[], actuelle: unknown) => boolean;
  /** Le champ au chemin est-il exigé par un porteur qu'il traverse (`exigeParSonPorteur`), ou, clé d'un record, par
   *  ce record ? */
  exige: (chemin: readonly (string | number)[]) => boolean;
  choix: (chemin: readonly (string | number)[]) => readonly ChoixDuContexte[] | undefined;
  /** Le `Source/` que désignent les adresses de prose du porteur. */
  source: SourceDeLEdition;
}

/** Ce qu'un nœud NOMBRE admet : un entier ou non, entre sa borne basse et sa borne haute (`null` : sans borne). */
export interface BornesDuNombre { entier: boolean; min: number | null; max: number | null }

/** Une valeur d'un champ à choix, et son libellé. */
export interface ValeurDuChoix { valeur: string | number | boolean; libelle: string }

function kindOf(key: string, v: unknown): FieldKind {
  // `source` = composite {book,page} SEULEMENT quand la donnée l'est réellement — un `source` MAISON
  // (littéral string, ex. `axes.json` #409, aucune page RAW à citer) retombe sur l'inférence générique
  // (chaîne courte) plutôt que le widget livre/page (qui écraserait la valeur par un objet au 1er edit).
  if (key === 'source' && v != null && typeof v === 'object') return 'source';
  if (key === 'desc') return 'textarea';
  // `descRef` = ADRESSE d'un passage du `Source/` (#1389) : livre/chapitre/section/fragments, avec une
  // empreinte que l'auteur ne saisit JAMAIS. L'inférence générique en ferait un sous-formulaire d'objet.
  if (key === 'descRef') return 'descRef';
  if (typeof v === 'string') return v.length > 80 ? 'textarea' : 'text';
  if (typeof v === 'number') return 'number';
  if (typeof v === 'boolean') return 'checkbox';
  // Tableau d'objets = json (un éditeur dédié le sort du repli ; chaînes = stringList, nombres = numberList).
  if (Array.isArray(v)) {
    if (v.every((x) => typeof x === 'string')) return 'stringList';
    if (v.every((x) => typeof x === 'number')) return 'numberList';
    return 'json';
  }
  if (v && typeof v === 'object') {
    if ('book' in (v as object) && 'page' in (v as object)) return 'source';
    const vals = Object.values(v as Record<string, unknown>);
    // Record homogène : valeurs toutes nombres → grille de nombres ; toutes chaînes → grille de textes.
    if (vals.length > 0 && vals.every((x) => typeof x === 'number' || x === null)) return 'recordNumber';
    if (vals.length > 0 && vals.every((x) => typeof x === 'string')) return 'recordText';
    // Objet de config hétérogène → sous-formulaire inféré
    // (récursif) plutôt que JSON brut — chaque sous-champ retrouve son kind structuré.
    return 'object';
  }
  return 'text';
}

const SANS_FORME = Symbol('sans forme');

/** Un nœud de la fermeture `ouverts` qui ne porte aucune forme de valeur à lui seul : enveloppe,
 *  union, intersection, `lazy`, `pipe` (ses enfants transparents la portent), ou `transform`. */
export const estTransparent = (noeud: unknown): boolean =>
  defDe(noeud)?.type === 'transform' || enfantsDe(noeud).some((e) => e.segment === '' || e.segment.startsWith('|') || e.segment.startsWith('&'));

/** Échantillon d'une forme CONCRÈTE de la fermeture : la valeur dont `kindOf` tire le kind. */
function echantillonDeForme(noeud: unknown): unknown {
  const def = defDe(noeud);
  const enfant = (segment: string) => enfantsDe(noeud).find((e) => e.segment === segment)?.noeud;
  switch (def?.type) {
    case 'string': return '';
    case 'number': return 0;
    case 'boolean': return false;
    case 'enum': return Object.values(def.entries ?? {})[0] ?? SANS_FORME;
    case 'literal': return (def.values as unknown[] | undefined)?.find((v) => v != null) ?? SANS_FORME;
    case 'object': return {};
    case 'record': {
      const v = echantillonDu('', enfant('{}'));
      return v === SANS_FORME ? {} : { '': v };
    }
    case 'array': {
      const e = echantillonDu('', enfant('[]'));
      return [e === SANS_FORME ? {} : e];
    }
    default: return SANS_FORME;
  }
}

/** Les échantillons des formes concrètes de la fermeture canonique (`ouverts`), retenus par identité du nœud. */
const echantillonsDuNoeud = memoParIdentite((noeud: object): readonly unknown[] => ouverts([noeud]).filter((n) => !estTransparent(n)).map(echantillonDeForme));

/** Échantillon de la valeur qu'admet `noeud`, lu sur sa fermeture canonique (`echantillonsDuNoeud`) ; `SANS_FORME`
 *  quand ses formes concrètes ne partagent pas un même kind, ou qu'aucune n'a de contrôle typé. */
function echantillonDu(key: string, noeud: unknown): unknown {
  const echantillons = noeud !== null && typeof noeud === 'object' ? echantillonsDuNoeud(noeud) : [];
  if (!echantillons.length || echantillons.includes(SANS_FORME)) return SANS_FORME;
  return new Set(echantillons.map((e) => kindOf(key, e))).size === 1 ? echantillons[0] : SANS_FORME;
}

/** Kind d'un champ DÉCLARÉ qu'aucun échantillon ne porte : celui que `kindOf` donne à un échantillon de
 *  son nœud ; `json` quand le nœud n'en a pas. */
export function kindDuNoeud(key: string, noeud: unknown): FieldKind {
  const e = echantillonDu(key, noeud);
  return e === SANS_FORME ? 'json' : kindOf(key, e);
}

/** La seule forme de `seuleForme`, retenue par identité du nœud de schéma. */
const seuleFormeDuNoeud = memoParIdentite((noeud: object): unknown => {
  const formes = ouverts([noeud]).filter((n) => !estTransparent(n));
  return formes.length === 1 ? formes[0] : undefined;
});

/** La seule forme concrète de la fermeture `ouverts` du nœud ; `undefined` quand elle en a plusieurs ou aucune, et hors
 *  d'un nœud, dont la fermeture est vide. */
const seuleForme = (noeud: unknown): unknown => (noeud !== null && typeof noeud === 'object' ? seuleFormeDuNoeud(noeud) : undefined);

/** Les bornes du nœud quand sa seule forme est un nombre ; `undefined` sinon. */
export function bornesDuNoeud(noeud: unknown): BornesDuNombre | undefined {
  const n = seuleForme(noeud);
  if (defDe(n)?.type !== 'number') return undefined;
  const nombre = n as { isInt: boolean; minValue: number | null; maxValue: number | null };
  const borne = (v: number | null): number | null => (v !== null && Number.isFinite(v) ? v : null);
  return { entier: nombre.isInt, min: borne(nombre.minValue), max: borne(nombre.maxValue) };
}

/** La valeur de départ que déclare la méta (`MetaChamp.neuve`) du champ `cle` du nœud objet `noeud` ; `undefined` sans elle. */
export const neuveDuChamp = (noeud: unknown, cle: string): unknown => metaDesChamps(seuleForme(noeud))?.[cle]?.neuve;

/** Le nombre NEUF du nœud dont la seule forme est un nombre : 0 si ses bornes l'admettent ; sinon sa borne la plus
 *  proche de 0 ; d'une borne exclue, le nombre à un pas d'elle, ou le milieu de ses bornes si ce pas les dépasse ;
 *  `undefined` hors d'un nombre. */
export function nombreNeufDuNoeud(noeud: unknown): number | undefined {
  const n = seuleForme(noeud);
  const bornes = bornesDuNoeud(noeud);
  if (!bornes) return undefined;
  const exclue = (sens: string) => (defDe(n)?.checks ?? []).some((c) => defDe(c)?.check === sens && defDe(c)?.inclusive === false);
  const { entier, min, max } = bornes;
  const minExclu = exclue('greater_than'), maxExclu = exclue('less_than');
  if (min !== null && (min > 0 || (min === 0 && minExclu))) {
    if (!minExclu) return entier ? Math.ceil(min) : min;
    const pas = entier ? Math.floor(min) + 1 : min + 1;
    return max === null || pas < max || (pas === max && !maxExclu) ? pas : (min + max) / 2;
  }
  if (max !== null && (max < 0 || (max === 0 && maxExclu))) {
    if (!maxExclu) return entier ? Math.floor(max) : max;
    const pas = entier ? Math.ceil(max) - 1 : max - 1;
    return min === null || pas > min || (pas === min && !minExclu) ? pas : (min + max) / 2;
  }
  return 0;
}

/** Les bornes du nombre que le nœud admet parmi les formes de sa fermeture, quand la valeur `valeur` est ce nombre ou
 *  absente : l'Indice chiffré d'une formule (`formuleSansTirageSchema`) ; `undefined` sinon. */
export function bornesAuPoint(noeud: unknown, valeur: unknown): BornesDuNombre | undefined {
  if (valeur !== undefined && typeof valeur !== 'number') return undefined;
  const nombre = ouverts([noeud]).find((n) => defDe(n)?.type === 'number');
  return nombre === undefined ? undefined : bornesDuNoeud(nombre);
}

/** Les champs DÉCLARÉS de `champsDeclares`, retenus par identité du nœud de schéma. */
const champsDeclaresDuNoeud = memoParIdentite((noeud: object): readonly (readonly [string, unknown])[] | undefined => {
  const n = seuleForme(noeud);
  if (defDe(n)?.type !== 'object') return undefined;
  return enfantsDe(n).flatMap((e) => (e.cle === undefined ? [] : [[e.cle, e.noeud] as const]));
});

/** Les champs DÉCLARÉS du nœud quand sa seule forme est un objet, dans l'ordre de sa déclaration, chacun avec son
 *  nœud ; `undefined` sinon, et hors d'un nœud. */
export const champsDeclares = (noeud: unknown): readonly (readonly [string, unknown])[] | undefined =>
  noeud !== null && typeof noeud === 'object' ? champsDeclaresDuNoeud(noeud) : undefined;

/** Les valeurs d'un champ À CHOIX, chacune nommée, lues sur la fermeture de son nœud : la réunion, sans doublon, des
 *  entrées de chacune de ses références `idDe` fermées, sa sous-liste comprise
 *  (`choixDeLaFeuilleDId`), des spécialisations de chacune de ses feuilles `specDe` dont l'entrée est FERMÉE
 *  (`choixDeLaSpec`, `entreeOuverte`), une entrée ouverte restant un texte, et des valeurs de ses énumérations et
 *  littéraux membres ; sinon, de sa seule forme,
 *  les valeurs d'une énumération (`valeursSous`), d'un littéral (`libelleDuLitteral`), faux et vrai d'un
 *  booléen ; de plusieurs formes qui sont chacune un choix (une union de littéraux), la réunion, sans doublon, de leurs
 *  valeurs ; `undefined` pour tout autre nœud. Retenues par nœud et catalogue. */
export const choixDuNoeud = (noeud: unknown, cat: Catalogue = catalogueDuProcessus()): readonly ValeurDuChoix[] | undefined =>
  noeud !== null && typeof noeud === 'object' ? choixRetenus(noeud, [cat], () => lireChoix(noeud, cat)) : undefined;

const choixRetenus = memoParIdentiteEtDeps<object, readonly ValeurDuChoix[] | undefined>();

function lireChoix(noeud: object, cat: Catalogue): readonly ValeurDuChoix[] | undefined {
  const formes = ouverts([noeud]);
  const feuilles = formes.map(declarationDeFeuilleDId).filter((d): d is NonNullable<typeof d> => d !== undefined && !d.portee);
  const specs = formes.map(declarationDeFeuilleDeSpec).filter((d): d is NonNullable<typeof d> => d !== undefined && !entreeOuverte(d.type, d.id, cat));
  if (feuilles.length || specs.length) {
    const vus = new Set<unknown>();
    const membres = formes.filter((n) => !estTransparent(n) && ['enum', 'literal'].includes(defDe(n)?.type ?? '')).flatMap((n) => choixDuNoeud(n, cat) ?? []);
    const entrees = [...feuilles.flatMap((f) => choixDeLaFeuilleDId(f, cat)), ...specs.flatMap((f) => choixDeLaSpec(f, cat))];
    return [...entrees.map((e): ValeurDuChoix => ({ valeur: e.id, libelle: e.label })), ...membres]
      .filter((o) => !vus.has(o.valeur) && !!vus.add(o.valeur));
  }
  const n = seuleForme(noeud);
  if (n === undefined) {
    const branches = formes.filter((f) => !estTransparent(f)).map((f) => choixDuNoeud(f, cat));
    if (branches.length < 2 || branches.some((b) => b === undefined)) return undefined;
    const vus = new Set<unknown>();
    return (branches as ValeurDuChoix[][]).flat().filter((o) => !vus.has(o.valeur) && !!vus.add(o.valeur));
  }
  const def = defDe(n);
  const nommees = (valeurs: readonly (string | number | boolean)[], libelle: (v: string | number | boolean) => string): ValeurDuChoix[] => valeurs.map((valeur) => ({ valeur, libelle: libelle(valeur) }));
  switch (def?.type) {
    case 'enum': {
      const noms = valeursSous(n, cat);
      return nommees(Object.values(def.entries ?? {}) as string[], (v) => noms?.[v as string] ?? (v as string));
    }
    case 'literal': {
      const valeurs = def.values as unknown[];
      const primitives = valeurs.every((v): v is string | number | boolean => ['string', 'number', 'boolean'].includes(typeof v));
      return primitives ? nommees(valeurs as (string | number | boolean)[], (v) => libelleDuLitteral(v) ?? String(v)) : undefined;
    }
    case 'boolean': return nommees([false, true], (v) => libelleDuLitteral(v)!);
    default: return undefined;
  }
}

/** Le nœud ÉLÉMENT de rang `rang` du nœud quand sa seule forme est une liste (`[]`, le même à tout rang) ou un tuple
 *  (`[rang]`, `undefined` au-delà de son arité, `ariteDuNoeud`) ; `undefined` sinon. */
export function elementDuNoeud(noeud: unknown, rang = 0): unknown {
  const n = seuleForme(noeud);
  const type = defDe(n)?.type;
  const segment = type === 'array' ? '[]' : type === 'tuple' ? `[${rang}]` : undefined;
  return segment === undefined ? undefined : enfantsDe(n).find((e) => e.segment === segment)?.noeud;
}

/** L'arité du nœud quand sa seule forme est un tuple, le nombre de ses éléments positionnés (`[N]`) : une liste de
 *  longueur fixe ; `undefined` sinon. */
export function ariteDuNoeud(noeud: unknown): number | undefined {
  const n = seuleForme(noeud);
  return defDe(n)?.type === 'tuple' ? enfantsDe(n).filter((e) => /^\[\d+\]$/.test(e.segment)).length : undefined;
}

/** Le champ de l'élément de rang `rang` de la liste du champ `liste` (`elementDuNoeud`), au contexte de la liste. */
export function champDeLElement(liste: FieldDesc, rang: number): FieldDesc {
  const noeud = elementDuNoeud(liste.noeud, rang);
  const kind = kindDuNoeud('', noeud);
  const bornes = kind === 'number' ? bornesDuNoeud(noeud) : undefined;
  const forme = seuleForme(liste.noeud);
  const tupleFixe = defDe(forme)?.type === 'tuple' && !enfantsDe(forme).some(({ segment }) => segment === '[...]');
  const label = (tupleFixe ? nomDeNoeud(noeud)?.nom : undefined) ?? `${liste.label} ${rang + 1}`;
  return { key: String(rang), label, kind, nullable: false, noeud, ...(bornes ? { bornes } : {}), ...(liste.contexte ? { contexte: liste.contexte } : {}) };
}

/** Le nœud de la clé et celui de la valeur du nœud quand sa seule forme est un record, et les clés que zod y exige
 *  (clés finies, hors `z.partialRecord`) ; `undefined` sinon. */
export function recordDuNoeud(noeud: unknown): { cle: unknown; valeur: unknown; exigees: readonly string[] } | undefined {
  const n = seuleForme(noeud);
  const def = defDe(n);
  if (def?.type !== 'record') return undefined;
  const enfant = (segment: string) => enfantsDe(n).find((e) => e.segment === segment)?.noeud;
  const cle = enfant('{clé}');
  return { cle, valeur: enfant('{}'), exigees: def.partial ? [] : [...(cle as z.ZodType<string>)._zod.values ?? []].map(String) };
}

/** Les champs du record du champ `record` (`recordDuNoeud`), de donnée `donnee`, au chemin `ici` : une entrée par clé
 *  admise que son contexte y pose (`FieldDesc.contexte`), sinon par valeur de sa clé (`choixDuNoeud`), puis par clé que
 *  la donnée porte hors d'elles ; chacune nommée par le libellé de sa clé, vidable, puisqu'elle se retire de son record,
 *  sauf là où son contexte l'exige (`ContexteDuChamp.exige`), au contexte du record. */
export function champsDuRecord(record: FieldDesc, donnee: Record<string, unknown>, ici: readonly (string | number)[], cat: Catalogue = catalogueDuProcessus()): FieldDesc[] {
  const { cle, valeur } = recordDuNoeud(record.noeud)!;
  const offertes = record.contexte?.choix(ici)?.filter((c) => c.refus === null) ?? choixDuNoeud(cle, cat) ?? [];
  const cles = [...offertes.map((o) => ({ cle: String(o.valeur), libelle: o.libelle })), ...Object.keys(donnee).filter((k) => !offertes.some((o) => o.valeur === k)).map((k) => ({ cle: k, libelle: k }))];
  const kind = kindDuNoeud('', valeur);
  const bornes = kind === 'number' ? bornesDuNoeud(valeur) : undefined;
  return cles.map((c) => ({ key: c.cle, label: c.libelle, kind, nullable: !record.contexte?.exige([...ici, c.cle]), noeud: valeur, ...(bornes ? { bornes } : {}), ...(record.contexte ? { contexte: record.contexte } : {}) }));
}

/** Le champ `f` est-il un record (`recordDuNoeud`) dont les clés sont posées au chemin `ici` : par son contexte
 *  (`FieldDesc.contexte`), sinon par les valeurs de son nœud de clé (`choixDuNoeud`) ? Un record à clé ouverte que rien
 *  ne pose ne l'est pas. */
export function clesPosees(f: FieldDesc, ici: readonly (string | number)[], cat: Catalogue = catalogueDuProcessus()): boolean {
  const record = recordDuNoeud(f.noeud);
  return record !== undefined && (f.contexte?.choix(ici) ?? choixDuNoeud(record.cle, cat)) !== undefined;
}

/** Une variante d'une union : la valeur de son discriminant (vide : la variante d'une union à présence qui ne le porte
 *  pas, `discriminantDePresence`), son libellé et son nœud. */
export interface VarianteDuNoeud { readonly cle: string; readonly libelle: string; readonly noeud: unknown }

/** Une union dont chaque variante est nommée : son nœud, son discriminant, ses variantes. */
export interface UnionDuNoeud { readonly noeud: unknown; readonly discriminant: string; readonly variantes: readonly VarianteDuNoeud[] }

/** Les branches d'union du nœud (`|N`). */
const branchesDe = (n: unknown): unknown[] => enfantsDe(n).filter((e) => e.segment.startsWith('|')).map((e) => e.noeud);

/** Le discriminant d'une union SIMPLE, qui se lit à la forme de ses branches : l'unique clé que chacune de ses branches
 *  objet déclare à une seule valeur littérale texte, sauf une, qui ne la déclare pas ; `undefined` sans elle. */
function discriminantDePresence(n: unknown): string | undefined {
  const def = defDe(n);
  if (def?.type !== 'union' || def.discriminator !== undefined) return undefined;
  const branches = branchesDe(n).map((b) => ({ cles: champsDeclares(b)?.map(([cle]) => cle), admises: valeursAdmises(b) }));
  if (branches.length < 2 || branches.some((b) => b.cles === undefined)) return undefined;
  const litterale = (admises: ReadonlySet<unknown> | undefined) => admises?.size === 1 && typeof [...admises][0] === 'string';
  const candidates = [...new Set(branches.flatMap((b) => b.cles!))].filter((cle) =>
    branches.filter((b) => !b.cles!.includes(cle)).length === 1 && branches.every((b) => !b.cles!.includes(cle) || litterale(b.admises[cle])));
  return candidates.length === 1 ? candidates[0] : undefined;
}

/** Les variantes d'une union SIMPLE, sans discriminant : chaque branche, de clé son rang, nommée par son nœud, sinon par
 *  le libellé de la première de ses clés déclarées qu'aucune autre branche ne déclare ; `undefined` si une branche est
 *  sans nom. */
function variantesSansDiscriminant(n: unknown): VarianteDuNoeud[] | undefined {
  const def = defDe(n);
  if (def?.type !== 'union' || def.discriminator !== undefined) return undefined;
  const branches = branchesDe(n).map((b) => ({ noeud: b, cles: champsDeclares(b)?.map(([cle]) => cle) ?? [] }));
  if (branches.length < 2) return undefined;
  const variantes = branches.map((b, rang) => {
    const propre = b.cles.find((c) => branches.every((o) => o === b || !o.cles.includes(c)));
    return { cle: String(rang), libelle: nomDeNoeud(b.noeud)?.label ?? (propre === undefined ? undefined : metaDesChamps(b.noeud)?.[propre]?.label), noeud: b.noeud };
  });
  return variantes.every((v): v is VarianteDuNoeud => v.libelle !== undefined) ? variantes : undefined;
}

/** Le nœud d'union de `noeud`, à travers ses enveloppes à un seul enfant transparent (optionnel, `lazy`…) : une union
 *  discriminée, une union à présence (`discriminantDePresence`) ou sans discriminant (`variantesSansDiscriminant`), ou
 *  un nœud qui répartit ses enfants déclarés (`declarationDEnfants`) ; `undefined` sans lui. */
function noeudDUnion(noeud: unknown): unknown {
  const vus = new Set<unknown>();
  for (let n = noeud; n && !vus.has(n);) {
    if (declarationDEnfants(n) || defDe(n)?.discriminator !== undefined || discriminantDePresence(n) !== undefined || variantesSansDiscriminant(n) !== undefined) return n;
    vus.add(n);
    const enfants = enfantsDe(n);
    if (enfants.length !== 1 || enfants[0].segment !== '') return undefined;
    n = enfants[0].noeud;
  }
  return undefined;
}

/** Le libellé de la branche `option`, de valeur `cle` au discriminant `discriminant` : celui de son nœud (`nommerNoeud`),
 *  sinon celui de cette valeur dans l'énumération nommée qui porte son discriminant. */
function libelleDeLaBranche(option: unknown, discriminant: string, cle: string, cat: Catalogue): string | undefined {
  return nomDeNoeud(option)?.label ?? ouverts(pasDeDonnee(ouverts([option]), discriminant)).map((n) => valeursSous(n, cat)?.[cle]).find((l) => l !== undefined);
}

/** Les charges d'un répartiteur, dans leur ordre déclaré à travers les groupes transparents. */
function variantesDOperations(
  declaration: DeclarationDEnfants,
  chemin: ReadonlySet<DeclarationDEnfants> = new Set(),
): VarianteDuNoeud[] | undefined {
  if (chemin.has(declaration)) return undefined;
  const visites = new Set(chemin).add(declaration);
  const variantes: VarianteDuNoeud[] = [];
  for (const { segment, noeud } of declaration.enfants) {
    if (segment === '') {
      const groupe = declarationDEnfants(noeud);
      const feuilles = groupe && variantesDOperations(groupe, visites);
      if (!feuilles) return undefined;
      variantes.push(...feuilles);
      continue;
    }
    const libelle = nomDeNoeud(noeud)?.label;
    if (libelle === undefined) return undefined;
    variantes.push({ cle: segment.slice(1), libelle, noeud });
  }
  return variantes;
}

/** L'union du nœud, chacune de ses variantes nommée : d'une répartition d'ops (`payloads-op`), chaque op typée, nommée
 *  par son payload ; d'une union discriminée, chaque branche, de
 *  l'unique valeur de son discriminant (`libelleDeLaBranche`) ; d'une union à présence, de même, la branche qui ne porte
 *  pas son discriminant de clé vide, nommée par son nœud ; d'une union sans discriminant, chaque branche
 *  (`variantesSansDiscriminant`). `undefined` hors d'une union, ou si une variante est sans nom. Retenue par nœud et catalogue. */
export const unionDuNoeud = (noeud: unknown, cat: Catalogue = catalogueDuProcessus()): UnionDuNoeud | undefined =>
  noeud !== null && typeof noeud === 'object' ? unionRetenue(noeud, [cat], () => lireUnion(noeud, cat)) : undefined;

const unionRetenue = memoParIdentiteEtDeps<object, UnionDuNoeud | undefined>();

function lireUnion(noeud: object, cat: Catalogue): UnionDuNoeud | undefined {
  const n = noeudDUnion(noeud);
  if (n === undefined) return undefined;
  const declaration = declarationDEnfants(n);
  if (declaration) {
    const variantes = variantesDOperations(declaration);
    return variantes && { noeud: n, discriminant: 'op', variantes };
  }
  const presence = discriminantDePresence(n);
  const sansDiscriminant = presence !== undefined || defDe(n)!.discriminator !== undefined ? undefined : variantesSansDiscriminant(n);
  const discriminant = presence ?? defDe(n)!.discriminator ?? '';
  if (sansDiscriminant) return { noeud: n, discriminant, variantes: sansDiscriminant };
  const variantes = branchesDe(n).map((b) => {
    const lues = valeursAdmises(b)[discriminant];
    const admises = [...(lues ?? [])];
    const cle = presence !== undefined && lues === undefined ? '' : admises.length === 1 && typeof admises[0] === 'string' ? admises[0] : undefined;
    return { cle, libelle: cle === undefined ? undefined : libelleDeLaBranche(b, discriminant, cle, cat), noeud: b };
  });
  const nommees = variantes.filter((v): v is VarianteDuNoeud => v.cle !== undefined && v.libelle !== undefined);
  return nommees.length === variantes.length ? { noeud: n, discriminant, variantes: nommees } : undefined;
}

/** La variante de l'union `u` où se lit la valeur `valeur` : celle de son discriminant (absent : la variante de clé
 *  vide), que sa co-descente ouvre (`ouverts`) ; d'une union sans discriminant, la première, dans l'ordre du parse,
 *  dont la valeur a la forme (`aLaFormeDe`), sinon la seule que dessinent ses clés (`formeDeLaValeur`) ; `undefined` sans elle. */
export function varianteCourante(u: UnionDuNoeud, valeur: unknown): VarianteDuNoeud | undefined {
  if (valeur === null || valeur === undefined) return undefined;
  if (u.discriminant === '') {
    const formee = u.variantes.find((v) => aLaFormeDe(v.noeud, valeur));
    if (formee) return formee;
    const dessinees = u.variantes.filter((v) => formeDeLaValeur(v.noeud, valeur) !== undefined);
    return dessinees.length === 1 ? dessinees[0] : undefined;
  }
  if (typeof valeur !== 'object') return undefined;
  const lu = (valeur as Record<string, unknown>)[u.discriminant] ?? '';
  const ouvertes = ouverts([u.noeud], valeur);
  return u.variantes.find((v) => v.cle === lu && ouvertes.includes(v.noeud));
}

/** La seule forme objet de la fermeture du nœud, la valeur `valeur` ouverte (`ouverts`), dont les clés déclarées portent
 *  toutes celles de la valeur : la branche d'une union sans variantes nommées que la valeur dessine ; `undefined` sans
 *  elle, ou quand plusieurs la portent. */
function formeDeLaValeur(noeud: unknown, valeur: unknown): unknown {
  if (!estObjet(valeur)) return undefined;
  const cles = Object.keys(valeur);
  const formes = ouverts([noeud], valeur).filter((n) => defDe(n)?.type === 'object' && cles.every((k) => enfantsDe(n).some((e) => e.cle === k)));
  return formes.length === 1 ? formes[0] : undefined;
}

/** Où s'écrivent les champs de la valeur `valeur` du nœud : à travers ses unions, le nœud de leur variante courante
 *  (`varianteCourante`), et les discriminants que tiennent leurs choix ; puis, d'une union sans variantes nommées, la
 *  branche que dessine la valeur (`formeDeLaValeur`) ; `undefined` quand une union n'a pas de variante courante. */
export function formeAuPoint(noeud: unknown, valeur: unknown, cat: Catalogue = catalogueDuProcessus()): { noeud: unknown; tenus: string[] } | undefined {
  const tenus: string[] = [];
  let n = noeud;
  for (let u = unionDuNoeud(n, cat); u; u = unionDuNoeud(n, cat)) {
    const v = varianteCourante(u, valeur);
    if (v === undefined) return undefined;
    if (u.discriminant !== '') tenus.push(u.discriminant);
    n = v.noeud;
  }
  return { noeud: formeDeLaValeur(n, valeur) ?? n, tenus };
}

/** Les valeurs du nœud `noeud` sont-elles des entrées, d'un catalogue ou d'une portée locale : sa fermeture porte-t-elle
 *  une référence (`idDe`, `ref` d'une portée locale, ou référence emboîtée `{ id }`) ? */
export const designeDesEntrees = (noeud: unknown): boolean =>
  ouverts([noeud]).some((n) => declarationDeFeuilleDId(n) !== undefined || porteeDeLaFeuille(n) !== undefined || estRefEmboitee(n));

/** L'identité que tient, à son élément `element`, la liste de nœud `liste` (`listeCle`, `collectionDe`) : sa clé, qui se
 *  change par son geste dédié, qui la propage, sauf une référence (`designeDesEntrees`) ; aucune d'une liste sans clé. */
export function identiteTenue(liste: unknown, element: unknown): string[] {
  const cle = cleTenue(liste, element);
  return cle ? [cle[0]] : [];
}

/** La clé d'identité que tient la liste `liste` à son élément `element` (`identiteTenue`), et son nœud. */
function cleTenue(liste: unknown, element: unknown): readonly [string, unknown] | undefined {
  const marque = ouverts([liste]).map((n) => collectionDe(n)).find((m) => m?.forme === 'liste');
  const cle = marque && ouverts([elementDuNoeud(liste)], element).flatMap((n) => champsDeclares(n) ?? []).find(([c]) => c === marque.nom);
  return cle && !designeDesEntrees(cle[1]) ? cle : undefined;
}

/** La clé d'identité que tient la liste `liste` à son élément `element` (`identiteTenue`) est-elle figée par le code :
 *  ses valeurs sont un choix fermé de son nœud (`choixDuNoeud`), un littéral ou un enum que le moteur déclare, jamais
 *  une donnée d'auteur ? */
export function identiteFigee(liste: unknown, element: unknown = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  const cle = cleTenue(liste, element);
  return cle !== undefined && choixDuNoeud(cle[1], cat) !== undefined;
}

/** Les éléments à ajouter à la liste `liste` de nœud `noeud` dont la clé d'identité est figée par le code sur plusieurs valeurs
 *  (`identiteFigee`) : l'élément neuf `neuf`, une fois à chaque valeur de clé qu'aucun élément ne tient ; `undefined` de toute
 *  autre liste. MyEdO/game#5210 */
export function elementsACleLibre(noeud: unknown, liste: readonly unknown[], neuf: unknown, cat: Catalogue = catalogueDuProcessus()): { valeur: unknown; libelle: string }[] | undefined {
  const cle = cleTenue(noeud, neuf);
  const valeurs = cle && choixDuNoeud(cle[1], cat);
  if (!valeurs || valeurs.length < 2 || !estObjet(neuf)) return undefined;
  const tenues = new Set(liste.map((e) => (estObjet(e) ? e[cle[0]] : undefined)));
  return valeurs.filter((o) => !tenues.has(o.valeur)).map((o) => ({ valeur: { ...neuf, [cle[0]]: o.valeur }, libelle: o.libelle }));
}

/** La fermeture `ouverts` du nœud offre-t-elle une forme OBJET à clés déclarées qui porte toutes les
 *  clés de l'échantillon (pour une union, la variante objet que l'échantillon satisfait) ? */
function admetUnObjetDeclare(noeud: unknown, echantillon: unknown): boolean {
  if (!estObjet(echantillon)) return false;
  return ouverts([noeud], echantillon).some((n) => {
    if (defDe(n)?.type !== 'object') return false;
    const cles = new Set(enfantsDe(n).flatMap((e) => (e.cle === undefined ? [] : [e.cle])));
    return cles.size > 0 && Object.keys(echantillon).every((k) => cles.has(k));
  });
}

/** Kind d'un champ VU : son nœud tranche d'abord — un objet à clés déclarées est `object`, jamais un
 *  record ; `kindOf` classe le reste. */
function kindDuChampVu(key: string, noeud: unknown, echantillon: unknown): FieldKind {
  const kind = kindOf(key, echantillon);
  return (kind === 'recordNumber' || kind === 'recordText') && admetUnObjetDeclare(noeud, echantillon) ? 'object' : kind;
}

/** L'absence qu'admet le NŒUD : `{ vide: undefined }` s'il admet `undefined`, `{ vide: null }` s'il
 *  n'admet que `null`, `false` s'il n'admet ni l'un ni l'autre ; `undefined` sans nœud. */
export function absenceDuNoeud(noeud: unknown): { vide: null | undefined } | false | undefined {
  return noeud !== null && typeof noeud === 'object' ? absenceRetenue(noeud) : undefined;
}

/** L'absence qu'admet chaque nœud (`absenceDuNoeud`) : un schéma construit ne change plus. */
const absenceRetenue = memoParIdentite((noeud: object): { vide: null | undefined } | false | undefined => {
  const n = noeud as { safeParse?: (v: unknown) => { success: boolean } };
  if (!n.safeParse) return undefined;
  if (n.safeParse(undefined).success) return { vide: undefined };
  return n.safeParse(null).success ? { vide: null } : false;
});

/** Valeur qu'émet un champ VIDÉ : `undefined` quand son nœud l'admet, `null` sinon (nœud qui n'admet
 *  que `null`, ou champ hors schéma). */
export function videDuNoeud(noeud: unknown): null | undefined {
  const absence = absenceDuNoeud(noeud);
  return absence ? absence.vide : null;
}

/** Le NŒUD du champ admet-il l'absence ? `undefined` quand l'appelant ne tient pas de nœud. */
export function admetLAbsence(noeud: unknown): boolean | undefined {
  const absence = absenceDuNoeud(noeud);
  return absence === undefined ? undefined : absence !== false;
}

/** Les Tests fixes que déclare la fermeture de chaque nœud (`ouverts`, `declarationDeTestFixe`). */
const testsFixesSous = memoParIdentite((noeud: object) => ouverts([noeud]).flatMap((n) => declarationDeTestFixe(n) ?? []));

/** Le champ au bout du chemin de longueur `longueur`, dont `noeudsDuPrefixe(j)` sont les nœuds du préfixe de longueur
 *  `j` (`longueur` : ceux du champ), est-il EXIGÉ par le porteur de son Test : le grand-parent déclare un Test fixe
 *  (`declarationDeTestFixe`), le parent ouvre ce Test, et le champ est l'un de ceux qu'il exige, chacun lu à son nœud
 *  (`ouverts`) ? Son absence n'est alors pas admise, quoi qu'en dise son nœud (`admetLAbsence`). */
export function exigeParSonPorteur(noeudsDuPrefixe: (j: number) => readonly unknown[], longueur: number): boolean {
  if (longueur < 2) return false;
  const fixes = noeudsDuPrefixe(longueur - 2).flatMap((n) => (n !== null && typeof n === 'object' ? testsFixesSous(n) : []));
  if (!fixes.length) return false;
  const [tests, champs] = [longueur - 1, longueur].map((j) => ouverts(noeudsDuPrefixe(j)));
  return fixes.some((fixe) => tests.includes(fixe.test) && ouverts(fixe.exiges).some((e) => champs.includes(e)));
}

/** Le nœud admet-il une LISTE ? `undefined` sans nœud. */
export function admetUneListe(noeud: unknown): boolean | undefined {
  return noeud === undefined ? undefined : ouverts([noeud]).some((n) => defDe(n)?.type === 'array');
}

/**
 * RÉGIME de libellé d'un champ : à quel étage du document il vit, et quelle méta d'édition le nomme.
 * L'enveloppe (`id`/`desc`/`source`…) n'existe qu'au PREMIER NIVEAU : un `maison` de bande de coût
 * (`naval-traits.json install.installation.bands[]`) ou un `id` d'op (`activities.json issues[].ops[]`)
 * PARTAGE la clé d'un champ d'enveloppe sans en être un. `LIBELLES_ENVELOPPE` est indexée par
 * `CleEnveloppe` (`grammaire/document.ts`), et ces clés ne décrivent que le premier niveau —
 * `document()` refuse d'ailleurs une méta dessus. Y appliquer le nom d'enveloppe nommerait un champ
 * qui n'existe pas à cet étage.
 */
export interface RegimeDeLibelle {
  /** Méta d'édition du document, par le canal registre (`SchemaDef.meta`) — champs de premier niveau. */
  meta?: Readonly<Record<string, MetaChamp>>;
  /** NŒUD OBJET du niveau édité (`noeudObjet`, `schemas/validate.ts`) — porteur des libellés de
   *  VALEURS de ses champs, à TOUTE profondeur : le libellé du CHAMP est un autre axe (`meta`). */
  noeud?: unknown;
  /** `document` = champ de premier niveau ; `profondeur` = sous-champ (méta dérivée : lot #1466 L6). */
  niveau?: 'document' | 'profondeur';
}

/**
 * Cascade du LIBELLÉ d'un champ (#1466 L1a, point 6), au régime `document` : clé d'ENVELOPPE → table
 * FR de la fabrique (`LIBELLES_ENVELOPPE`, seule détentrice de ces noms puisque `document()` refuse
 * une méta dessus) ; sinon méta d'édition du def ; sinon la clé technique — seam d'extinction à
 * mesure de l'adoption (L1b #1467).
 *
 * Au régime `profondeur`, un sous-champ se nomme par SON nœud objet sous `cat` (`libellesDesCles`), lu
 * sur la fermeture `ouverts` (optionnel, union) — ni l'enveloppe ni la méta du document, qui décrivent
 * le PREMIER NIVEAU ; à défaut, sa clé technique.
 *
 * EXCLUSION : `type` sur un document SANS méta (donc sans handle) n'est pas le type de document mais
 * un DISCRIMINANT de charge utile (characteristics/qualities/skills/trappings/spells, mesuré) — le
 * libeller « Type de document » mentirait à l'écran.
 */
export function libelleDuChamp(key: string, { meta, noeud, niveau = 'document' }: RegimeDeLibelle = {}, cat: Catalogue = catalogueDuProcessus()): string {
  if (niveau === 'profondeur') return ouverts([noeud]).map((n) => libellesDesCles(n, cat)?.[key]).find((l) => l !== undefined) ?? key;
  // Lecture sur les PROPRES clés de la table (jamais la chaîne de prototypes : `toString` rendrait
  // une fonction là où l'écran attend une chaîne).
  if (Object.prototype.hasOwnProperty.call(LIBELLES_ENVELOPPE, key) && !(key === 'type' && !meta)) return LIBELLES_ENVELOPPE[key as CleEnveloppe];
  return meta?.[key]?.label ?? key;
}

/** Champs (ordre = 1re apparition), type inféré du 1er échantillon non-null de chaque clé — et, pour
 *  un tableau, de l'UNION de ses éléments sur toutes les entrées ; libellé par `libelleDuChamp`
 *  (la `meta` du def, quand il en a une, arrive par le registre de schémas).
 *  Au régime `profondeur`, un nœud objet NOMMÉ sous `cat` (`libellesDesCles`) dont les échantillons n'ont que des clés
 *  déclarées, ou dérivées d'une adresse de prose (`estCheminDerive`), offre TOUS ses champs, dans l'ordre de sa déclaration : un champ qu'aucun échantillon ne
 *  porte prend son kind de son nœud. */
export function inferFields(entries: Record<string, unknown>[], regime: RegimeDeLibelle = {}, cat: Catalogue = catalogueDuProcessus()): FieldDesc[] {
  const vues: string[] = [];
  for (const e of entries) for (const k of Object.keys(e)) if (!vues.includes(k)) vues.push(k);
  const ferme = ouverts([regime.noeud]);
  const declares = regime.niveau === 'profondeur' ? ferme.map((n) => libellesDesCles(n, cat)).find((m) => m !== undefined) : undefined;
  const declaree = (k: string): boolean => Object.prototype.hasOwnProperty.call(declares, k) || entries.some((e) => estCheminDerive(regime.noeud, e, [k]));
  const keys = declares && vues.every(declaree) ? Object.keys(declares) : vues;
  const enfants = ferme.flatMap(enfantsDe);
  return keys.map((key) => {
    let sample: unknown;
    let sawNull = false;
    // Un TABLEAU se classe sur l'UNION de ses éléments à travers TOUTES les entrées : `every` est VRAI
    // à vide, donc un premier échantillon `[]` (fréquent en tête de dataset) ne prouve RIEN sur la forme
    // des éléments — et une liste d'OBJETS ne peut jamais tomber en `stringList`/`numberList` (#1548).
    // DEUX cliquets : `editfields-union-elements.test.ts` tient l'ALGORITHME (union vs premier
    // échantillon) sur des entrées forgées ; `editfields-listes-objets.test.ts` confronte le kind
    // inféré à la forme de la DONNÉE réelle de toutes les catégories éditables, en profondeur.
    const elements: unknown[] = [];
    let tableaux = 0;
    let scalaires = 0;
    for (const e of entries) {
      const v = e[key];
      if (v == null) { sawNull = true; continue; }
      if (Array.isArray(v)) { elements.push(...v); tableaux++; } else scalaires++;
      if (sample === undefined) sample = v;
    }
    const echantillon = Array.isArray(sample) ? elements : sample;
    // Un champ ÉNUMÉRÉ se rend en `select` : ses options ET leurs libellés viennent de son NŒUD
    // (`valeursSous`, #1694), jamais de la donnée observée — une valeur qu'aucune entrée ne porte encore
    // reste proposable, et une valeur inconnue de l'enum n'est pas proposée. Le NŒUD vaut à TOUTE
    // profondeur : un champ énuméré de sous-formulaire se nomme comme un champ de racine.
    const noeud = enfants.find((e) => e.cle === key)?.noeud;
    const valeurs = valeursSous(noeud, cat);
    // Le VIDABLE et la valeur vide se lisent sur le NŒUD ; l'échantillon ne tranche qu'un champ hors schéma.
    const absence = absenceDuNoeud(noeud);
    const nullable = absence === undefined ? sawNull || sample === undefined : absence !== false;
    if (valeurs) return { key, label: libelleDuChamp(key, regime, cat), kind: (derouleEnum(noeud)?.liste ? 'selectList' : 'select') as FieldKind, nullable, valeurs, noeud };
    // Un champ qui porte ici un tableau, là un scalaire (union `booléen | chaînes`) n'a aucun contrôle
    // structuré qui rende ses deux formes : il s'édite en JSON.
    // Le texte d'une prose nommée (`proseNommee`) se saisit sur plusieurs lignes.
    const infere = tableaux && scalaires ? 'json' : !vues.includes(key) ? kindDuNoeud(key, noeud) : kindDuChampVu(key, noeud, echantillon);
    const kind = infere === 'text' && ferme.some((n) => declarationProseNommee(n)?.champ === key) ? 'textarea' : infere;
    const bornes = kind === 'number' ? bornesDuNoeud(noeud) : undefined;
    return { key, label: libelleDuChamp(key, regime, cat), kind, nullable, noeud, ...(bornes ? { bornes } : {}) };
  });
}

/** Les champs qu'offre le formulaire de la valeur objet `donnee` du nœud `noeud` (`inferFields` au régime `profondeur`),
 *  sans les clés `tenus` : les discriminants que tient le choix d'une variante (`formeAuPoint`), l'identité que tient sa
 *  liste (`identiteTenue`). */
export function champsOfferts(noeud: unknown, donnee: Record<string, unknown>, tenus: readonly string[] = [], cat: Catalogue = catalogueDuProcessus()): FieldDesc[] {
  return inferFields([donnee], { noeud, niveau: 'profondeur' }, cat)
    .filter((f) => !tenus.includes(f.key))
    .map((f) => ({ ...f, noeud: noeudDuChampAuPoint(noeud, donnee, f.key, f.noeud, cat) }));
}

/** Les feuilles `specDe`, retenues par entrée : le nœud d'un champ est stable d'un appel à l'autre. */
const FEUILLES_DE_SPEC_AU_POINT = new Map<string, unknown>();

/** Le nœud du champ `cle`, déclaré `declare`, de l'objet `point` de nœud `noeud` : le `spec` d'une référence à
 *  spécialisation (`declarationDeRefASpecialisation`) est la feuille `specDe` de l'entrée que désigne son `id`, quand
 *  elle est spécialisable sous `cat` (`estSpecialisable`) ; le facteur d'une op `jauge`, l'un de ceux de la jauge que
 *  l'objet désigne (`facteurAuPoint`) ; sinon `declare`. */
export function noeudDuChampAuPoint(noeud: unknown, point: unknown, cle: string | number, declare: unknown, cat: Catalogue = catalogueDuProcessus()): unknown {
  if (declare === facteurDeLaJaugeSchema) {
    const jauge = estObjet(point) && estObjet(point.jauge) && typeof point.jauge.id === 'string' ? entreeDe('jauges', point.jauge.id, cat) : undefined;
    return jauge?.facteurs.length ? facteurAuPoint(jauge.facteurs) : declare;
  }
  const id = estObjet(point) ? point.id : undefined;
  if (cle !== 'spec' || typeof id !== 'string') return declare;
  const type = ouverts([noeud]).map(declarationDeRefASpecialisation).find((d) => d !== undefined)?.type;
  return type && estSpecialisable(type, id, cat) ? feuilleDeSpecAuPoint(type, id) : declare;
}

/** La référence à l'un des facteurs `facteurs` d'une jauge, chacun à son libellé, retenue par leur identité. */
const facteurAuPoint = memoParIdentite((facteurs: EntreeDuDataset<'jauges'>['facteurs']) => ref(enumNomme(Object.fromEntries(facteurs.map((f) => [f.id, f.label])))));

/** La feuille `specDe(type, id)`, facultative comme le `spec` qu'elle lit, retenue (`FEUILLES_DE_SPEC_AU_POINT`). */
function feuilleDeSpecAuPoint(type: TypeEntite, id: string): unknown {
  const cle = `${type}\u0000${id}`;
  if (!FEUILLES_DE_SPEC_AU_POINT.has(cle)) FEUILLES_DE_SPEC_AU_POINT.set(cle, specDe(type, id).optional());
  return FEUILLES_DE_SPEC_AU_POINT.get(cle);
}
