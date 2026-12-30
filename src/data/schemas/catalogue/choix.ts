import { estObjet } from '../../../lib/objet.mjs';
import { DATASET_DE_L_ESPACE, type CleDeDataset, type DatasetDeCategorie } from '../_cles-de-dataset.generated';
import { cleNichee, libelleDeLElement, lireCleDEspace, pasDeLaSuite, suivreLeChemin, vocabulaireDuFichier } from '../grammaire/cle-d-espace';
import { espaceDe, type FeuilleDeSpec, type FeuilleDId, type TypeEntite } from '../grammaire/ref';
import { LIBELLE_AU_LABEL } from '../grammaire/sourcesDeSpecs';
import { VOCABULAIRES, type NomDeVocabulaire } from '../grammaire/vocabulaires';
import { collectionDuCatalogue, type Catalogue } from './catalogue';
import { catalogueSpecs, idsDe, idsDeLaSousListe, listesHorsDesDomaines } from './ids';
import { libelleDAuteur, specLabel } from './libelles';

interface ChoixDeCatalogue { id: string; label: string }

/** Le dataset dont la collection constitue l'espace de `type`, son filtre ôté. */
function collectionDuType(type: TypeEntite): DatasetDeCategorie | undefined {
  const { fichier, niche } = lireCleDEspace(espaceDe(type));
  const espace = cleNichee(fichier, niche ?? '');
  return Object.prototype.hasOwnProperty.call(DATASET_DE_L_ESPACE, espace) ? DATASET_DE_L_ESPACE[espace] : undefined;
}

/** Le dataset de l'espace de `type`, s'il en porte un. */
function datasetDeLEspaceDuType(type: TypeEntite): CleDeDataset | undefined {
  return collectionDuType(type)?.cle;
}

/** Les entrées de l'espace, dans l'ordre de sa collection, de son vocabulaire ou de ses ids. */
function entreesDuType(type: TypeEntite, cat: Catalogue): readonly ChoixDeCatalogue[] {
  if (type === 'engin') {
    return collectionDuCatalogue('siegeEngines', cat).map((engin) => ({ id: engin.id, label: libelleDAuteur(engin, cat) }));
  }
  const d = collectionDuType(type);
  if (d !== undefined) {
    return (suivreLeChemin(Reflect.get(cat, d.fichier), d.chemin) ?? []) as readonly ChoixDeCatalogue[];
  }
  const { fichier, niche } = lireCleDEspace(espaceDe(type));
  const nom = vocabulaireDuFichier(fichier) as NomDeVocabulaire | undefined;
  if (nom !== undefined) return Object.entries(VOCABULAIRES[nom]).map(([id, label]) => ({ id, label }));
  const pas = pasDeLaSuite(niche ?? '');
  const lues = pas.every((p): p is { champ: string } => 'champ' in p) ? suivreLeChemin(Reflect.get(cat, fichier), pas) : undefined;
  const entrees = Array.isArray(lues) ? lues.filter(estObjet) : [];
  return [...idsDe(type, cat)].map((id) => ({
    id,
    label: libelleDeLElement(entrees.find((e) => e.id === id) ?? {}, LIBELLE_AU_LABEL.champs) ?? id,
  }));
}

/** Les choix d'une feuille d'id, dans l'ordre de sa source et restreints aux ids admis sous `cat`. */
export function choixDeLaFeuilleDId({ type, sousListe }: Pick<FeuilleDId, 'type' | 'sousListe'>, cat: Catalogue): ChoixDeCatalogue[] {
  const admis = sousListe === undefined ? idsDe(type, cat) : new Set(idsDeLaSousListe(type, sousListe, cat));
  return entreesDuType(type, cat).filter((e) => admis.has(e.id)).map(({ id, label }) => ({ id, label }));
}

/** Les spécialisations d'une feuille, nommées sous `cat`. */
export function choixDeLaSpec({ type, id }: FeuilleDeSpec, cat: Catalogue): ChoixDeCatalogue[] {
  const categorie = datasetDeLEspaceDuType(type) ?? '';
  return [
    ...catalogueSpecs(type, id, cat).map((spec) => ({ id: spec, label: specLabel(categorie, id, spec, cat) })),
    ...(type === 'trait' ? listesHorsDesDomaines(id, cat) : []),
  ];
}
