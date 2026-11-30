import { formatDice } from '../../../engine/dice';
import { formuleDeMonnaie } from '../../../engine/money';
import { CHAR_LABELS, type CharKey, type QualityInstance } from '../../../engine/types';
import { listeEt, t, type MsgKey } from '../../../i18n';
import type { PlayerText } from '../../../i18n/playerText';
import { garanti } from '../../../lib/garanti';
import { dataLabel } from '../dataLabel';
import { DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE } from '../_cles-de-dataset.generated';
import { libelleDeLElement, lireCleDEspace, suivreLeChemin } from '../grammaire/cle-d-espace';
import type { RefASpecialisation } from '../grammaire/ref';
import type { ClasseDeQualite, DotationDePossession, Somme } from '../grammaire/reference';
import { LIBELLE_AU_LABEL, SOURCES_DE_SPECS, type SourceDeSpecs } from '../grammaire/sourcesDeSpecs';
import type { CountSpec } from '../grammaire/valeurs';
import { VOCABULAIRES } from '../grammaire/vocabulaires';
import { entreeDe, entreeDeLaCollection, type Catalogue, type EntreeDuDataset } from './catalogue';
import { estDotationDArgent, estMention, type BrancheDeDotation } from './objets';

/** Le sigle du livre qui porte la source, ou son id si le catalogue ne le contient pas. */
export function bookAbr(id: string | null | undefined, cat: Catalogue): PlayerText {
  return dataLabel(id ? entreeDe('books', id, cat)?.abbr : '', id ?? '');
}

/** Le libellé d'authoring qui distingue deux entrées homonymes par le sigle de leur livre. */
export function libelleDAuteur(entree: { readonly label: string; readonly source?: { readonly book: string } | undefined }, cat: Catalogue): PlayerText {
  const label = dataLabel(entree.label);
  return entree.source ? t('ref.libelleAvecSigle', { label, sigle: bookAbr(entree.source.book, cat) }) : label;
}

type SpecEntry = NonNullable<EntreeDuDataset<'skills'>['specs']>[number];

export function specEntryLabel(e: SpecEntry): PlayerText {
  return dataLabel(libelleDeLElement(e, LIBELLE_AU_LABEL.champs), e.id);
}

/** Libellé d'affichage d'un id selon la déclaration de sa source de spécialisation. */
export function libelleDeSource(
  decl: SourceDeSpecs,
  entree: (id: string) => Readonly<Record<string, unknown>> | undefined,
): (id: string) => string {
  const libelle = decl.libelle;
  if ('vocabulaire' in libelle) {
    const table: Readonly<Record<string, string>> = VOCABULAIRES[libelle.vocabulaire];
    return (id) => table[id] ?? id;
  }
  return (id) => {
    const e = entree(id);
    return (e && libelleDeLElement(e, libelle.champs)) ?? id;
  };
}

type EntreeNommable = Readonly<Record<string, unknown>> & { readonly id: string };

const entreeDeCollection = (collection: unknown, id: string, cat: Catalogue): EntreeNommable | undefined =>
  Array.isArray(collection) ? entreeDeLaCollection<EntreeNommable>(collection, id, cat) : undefined;

/** Libellé d'un id dans l'univers de la source de spécialisation. */
export function libelleDeSpecSource(source: keyof typeof SOURCES_DE_SPECS, specId: string, cat: Catalogue): string {
  const decl = SOURCES_DE_SPECS[source];
  const { fichier } = lireCleDEspace(decl.univers);
  const d = DATASET_DE_L_ESPACE[fichier];
  return libelleDeSource(decl, (id) => d && entreeDeCollection(suivreLeChemin(Reflect.get(cat, d.fichier), d.chemin), id, cat))(specId);
}

/** Libellé de spécialisation sous le catalogue passé. */
export function specLabel(category: string, refId: string, specId: string, cat: Catalogue): PlayerText {
  const def = category === 'skills' ? entreeDe('skills', refId, cat) : category === 'talents' ? entreeDe('talents', refId, cat) : undefined;
  if (def?.specsSource) return dataLabel(libelleDeSpecSource(def.specsSource, specId, cat));
  const entry = def?.specs?.find((s) => s.id === specId);
  return entry ? specEntryLabel(entry) : dataLabel(specId);
}

function libelleNu(category: string, id: string, cat: Catalogue): string | undefined {
  switch (category) {
    case 'qualitySubtypes': return entreeDe('qualitySubtypes', id, cat)?.label;
    case 'breathTypes': return entreeDe('breathTypes', id, cat)?.label;
    case 'damageTypes': return entreeDe('damageTypes', id, cat)?.label;
    case 'qualityTypes': return entreeDe('qualityTypes', id, cat)?.label;
  }
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_LA_CATEGORIE, category)) return undefined;
  const d = DATASET_DE_LA_CATEGORIE[category];
  const label = entreeDeCollection(suivreLeChemin(Reflect.get(cat, d.fichier), d.chemin), id, cat)?.label;
  return typeof label === 'string' ? label : undefined;
}

/** Libellé d'une référence, avec sa spécialisation ou son choix. */
export function refLabel(category: string, ref: RefASpecialisation, repli: string | undefined, cat: Catalogue): PlayerText {
  if (ref.choix != null) return choixLabel(category, ref.id, ref.choix, cat);
  const base = dataLabel(libelleNu(category, ref.id, cat), repli ?? ref.id);
  return ref.spec ? t('ref.auChoix', { base, mot: specLabel(category, ref.id, ref.spec, cat) }) : base;
}

export function choixLabel(category: string, id: string, choix: NonNullable<RefASpecialisation['choix']>, cat: Catalogue): PlayerText {
  const base = refLabel(category, { id }, undefined, cat);
  if (choix === 'toutes') return t('ref.auChoix', { base, mot: t('ref.motToutes') });
  return Array.isArray(choix) && choix.length
    ? t('ref.auChoix', { base, mot: ouListe(choix.map((o) => specLabel(category, id, o, cat))) })
    : t('ref.auChoix', { base, mot: t('ref.motAuChoix') });
}

export function ouListe(options: readonly string[]): PlayerText {
  return dataLabel(options.join(` ${t('ref.ou')} `));
}

/** LDB 62 l.33, l.66 ; AA 08 l.136, l.304 */
export function qualityRefLabel(q: QualityInstance, cat: Catalogue): PlayerText {
  const base = refLabel('qualities', q, undefined, cat);
  if (q.majoration != null) return dataLabel(base + ' +' + q.majoration);
  if (q.value == null) return base;
  const unite = entreeDe('qualities', q.id, cat)?.indice?.unite;
  return dataLabel(unite ? base + ' (' + q.value + unite + ')' : base + ' ' + q.value);
}

/** Ce que déclare un Test : sa Compétence par RÉFÉRENCE (la Spé vit DANS la référence, emplacement `choix`
 *  compris) ou sa Caractéristique. */
export type TestDeclare = { readonly skill?: RefASpecialisation; readonly characteristic?: CharKey; readonly crewTestType?: string };
/** LDB 14 l.155 ; LDB 46 l.24 ; MDG 15 l.144-145 */
export function testSkillLabel(test: { readonly skill: RefASpecialisation } | { readonly characteristic: CharKey }, cat: Catalogue): PlayerText;
export function testSkillLabel(test: TestDeclare, cat: Catalogue): PlayerText | undefined;
export function testSkillLabel(test: TestDeclare, cat: Catalogue): PlayerText | undefined {
  if (test.skill) return refLabel('skills', test.skill, undefined, cat);
  if (test.crewTestType) {
    const typeDeTest = entreeDe('crewTestTypes', test.crewTestType, cat);
    return dataLabel(garanti(typeDeTest, test.crewTestType, 'type de Test d’équipage').label);
  }
  return test.characteristic ? dataLabel(CHAR_LABELS[test.characteristic]) : undefined;
}

/** Libellé d'un nœud `{ pick, of }` (`Parmi`) aux libellés d'options `options` : « 2 parmi : a, b », ou « a ou b ». */
export function libelleDuParmi(pick: number, options: PlayerText[]): PlayerText {
  return pick > 1 ? dataLabel(t('ref.parmi', { n: pick }) + ' ' + options.join(', ')) : ouListe(options);
}

/** Clé du libellé d'un emplacement « Atouts au choix », par classe de qualité. */
const CLE_DE_QUALITE_AU_CHOIX = { qualite: 'ref.qualiteAuChoix', haute: 'ref.hauteQualiteAuChoix' } as const satisfies Record<ClasseDeQualite, MsgKey>;
/** Le libellé de catalogue d'une dotation de possession, au catalogue que nomme son `type`. */
function libelleDeLaPossession(ref: DotationDePossession, cat: Catalogue): PlayerText {
  switch (ref.type) {
    case 'vehicle':
      return dataLabel(entreeDe('vehicles', ref.id, cat)?.label, ref.id);
    case 'creature':
      return dataLabel(entreeDe('creatures', ref.id, cat)?.label, ref.id);
    case 'engin':
      return refLabel('siegeEngines', ref, undefined, cat);
  }
}
/** LDB 08 l.1130 */
export function trappingRefLabel(ref: BrancheDeDotation, cat: Catalogue): PlayerText {
  if ('pick' in ref) return libelleDuParmi(ref.pick, ref.of.map((option) => trappingRefLabel(option, cat)));
  if ('lot' in ref) return dataLabel(listeEt(ref.lot.map((objet) => trappingRefLabel(objet, cat))));
  if (estDotationDArgent(ref)) return dataLabel(libelleDeLaSomme(ref));
  const base = 'wildcard' in ref
    ? (ref.groupe ? t('ref.armeDuGroupeAuChoix', { groupe: dataLabel(entreeDe('weaponGroups', ref.groupe.id, cat)?.label, ref.groupe.id) }) : t('ref.armeAuChoix'))
    : 'text' in ref
      ? ref.text
      : estMention(ref)
        ? ref.label
        : !('type' in ref)
          ? refLabel('trappings', ref, undefined, cat)
          : libelleDeLaPossession(ref, cat);
  const quantite: CountSpec | undefined = 'count' in ref ? ref.count : undefined;
  const count = quantite ? ('fixed' in quantite ? ` (${quantite.fixed})` : ` (${formatDice(quantite.roll)})`) : '';
  if ('qualityChoice' in ref && ref.qualityChoice) return t(CLE_DE_QUALITE_AU_CHOIX[ref.qualityChoice], { base: base + count });
  const quality = 'qualities' in ref && ref.qualities?.length ? ` (${ref.qualities.map((q) => qualityRefLabel(q, cat)).join(', ')})` : '';
  const libelle = base + count + quality;
  return 'valeur' in ref && ref.valeur ? t('ref.valant', { base: libelle, somme: libelleDeLaSomme(ref.valeur) }) : dataLabel(libelle);
}
/** La formule joueur d'une somme (« 3d10 pistoles d'argent », « 20 couronnes d'or »). */
export const libelleDeLaSomme = (s: Somme): string => formuleDeMonnaie('fixed' in s.count ? { n: 0, sides: 0, plus: s.count.fixed } : s.count.roll, s.monnaie);
