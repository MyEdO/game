import { t } from '../../../i18n';
import type { PlayerText } from '../../../i18n/playerText';
import { dataLabel } from '../dataLabel';
import { DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE } from '../_cles-de-dataset.generated';
import { libelleDeLElement, lireCleDEspace, suivreLeChemin } from '../grammaire/cle-d-espace';
import type { RefASpecialisation } from '../grammaire/ref';
import { LIBELLE_AU_LABEL, SOURCES_DE_SPECS, type SourceDeSpecs } from '../grammaire/sourcesDeSpecs';
import { VOCABULAIRES } from '../grammaire/vocabulaires';
import { entreeDe, entreeDeLaCollection, type Catalogue, type EntreeDuDataset } from './catalogue';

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
