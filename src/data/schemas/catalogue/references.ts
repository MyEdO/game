/**
 * Le parse sous un CATALOGUE passé (#5070, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, point 2) : le schéma
 * garde la forme, et chaque id et chaque faute croisée se juge contre les documents de `cat` (`sousLeCatalogue`,
 * `grammaire/ref.ts`).
 */
import type { z } from 'zod';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from './catalogue';
import { CATEGORIE_CODEX_DU_FICHIER, ESPACES_DU_FICHIER } from '../_cles-de-dataset.generated';
import { idsDeLEspace, lectureDeLEspace, renvoiDeLEspace, type AccesAuxDocuments, type LectureDEspace } from '../grammaire/collection-cle';
import { lireCleDEspace, vocabulaireDuFichier } from '../grammaire/cle-d-espace';
import { lectureDuVocabulaire } from '../grammaire/vocabulaires';
import type { BrancheDeDotation } from './objets';
import { espaceDe, type RefTypee } from '../grammaire/ref';
import { sousLeCatalogue, type LectureDIds } from '../grammaire/lectures-d-ids';
import { memoParIdentite } from '../../../lib/memoParIdentite';

/** Les documents de `cat`, tels qu'un lecteur d'espace les reçoit, leurs espaces de noms lus au plan généré
 *  (`ESPACES_DU_FICHIER`) ; `undefined` : `cat` ne porte pas ce document. */
const accesAuxDocumentsDe = (cat: Catalogue): AccesAuxDocuments => (fichier) => {
  const racine: unknown = Reflect.get(cat, fichier);
  return racine === undefined ? undefined : { espaces: ESPACES_DU_FICHIER[fichier] ?? [], racine };
};

/** Le renvoi de l'espace `cle` vers son univers, sur les documents de `cat`. */
export const renvoiSousCatalogue = (cle: string, cat: Catalogue): string | undefined => renvoiDeLEspace(cle, accesAuxDocumentsDe(cat));

const AUCUN: ReadonlySet<string> = new Set();

type LectureEnEnsemble = { readonly ids: ReadonlySet<string> } | Exclude<LectureDEspace, { readonly ids: unknown }> | undefined;

/** La lecture des ids de chaque espace de `cat`, mémoïsée par son identité : un vocabulaire du moteur, sinon le document
 *  de `cat`, l'univers d'une `specsSource` suivi (`idsDeLEspace`). Un document que `cat` ne porte pas se lit vide ; une
 *  clé qu'aucun espace ne porte se lit `undefined`. */
export const lecteurDe = memoParIdentite((cat: Catalogue): LectureDIds => {
  const acces = accesAuxDocumentsDe(cat);
  const lues = new Map<string, LectureEnEnsemble>();
  const lire = (cle: string): LectureEnEnsemble => {
    if (!lues.has(cle)) {
      const lecture = lectureDuVocabulaire(cle) ?? lectureDeLEspace(cle, acces);
      lues.set(cle, lecture && ('ids' in lecture ? { ids: new Set(lecture.ids) } : lecture));
    }
    return lues.get(cle);
  };
  return (cle) => {
    const ids = idsDeLEspace(cle, lire);
    if (ids) return ids;
    const { fichier } = lireCleDEspace(cle);
    return vocabulaireDuFichier(fichier) === undefined && acces(fichier) === undefined ? AUCUN : undefined;
  };
});

/** Le jugement `juger`, chaque id et chaque faute croisée qu'il lit jugés contre `cat`. */
export const jugerSousCatalogue = <T>(cat: Catalogue, juger: () => T): T => sousLeCatalogue(lecteurDe(cat), cat, juger);

/** Le parse de `valeur` par `schema`, chaque id et chaque faute croisée jugés contre `cat` : le résultat de `safeParse`. */
export const parserSousCatalogue = <S extends z.ZodType>(schema: S, valeur: unknown, cat: Catalogue): z.ZodSafeParseResult<z.output<S>> =>
  jugerSousCatalogue(cat, () => schema.safeParse(valeur));

/** FICHE Codex d'une référence typée : l'id, dans la catégorie que déclare le fichier de l'espace de son
 *  type (`CATEGORIE_CODEX_DU_FICHIER`). LÈVE, en le nommant, sur un type dont le fichier n'a pas de
 *  catégorie unique : seuls les types PROJETÉS l'exigent. */
export function cibleCodex(r: RefTypee): { category: string; id: string } {
  const espace = espaceDe(r.type);
  const category = CATEGORIE_CODEX_DU_FICHIER[lireCleDEspace(espace).fichier];
  if (category === undefined) throw new Error(`cibleCodex : « ${espace} » (type « ${r.type} ») ne déclare pas une catégorie Codex unique — la fiche de « ${r.id} » ne s'ouvre nulle part.`);
  return { category, id: r.id };
}

/** La fiche Codex que désigne une dotation : celle de sa possession typée, sinon de son objet ; `undefined` pour une
 *  somme, une mention, un texte ou un emplacement. */
export const cibleDeLaDotation = (ref: BrancheDeDotation): { category: string; id: string } | undefined =>
  ('type' in ref ? cibleCodex(ref) : 'id' in ref ? { category: 'trappings', id: ref.id } : undefined);

/** Index inverse de `grantsManeuvers` et de la `manoeuvre` d'une pièce, mémoïsé par catalogue. */
const porteurParManoeuvreOctroyee = memoParIdentite((cat: Catalogue) => new Map<string, PorteurDeManoeuvre>(
  [
    ...[...collectionDuCatalogue('traits', cat), ...collectionDuCatalogue('symptoms', cat)].flatMap((p) => (p.grantsManeuvers ?? []).map((r) => [r.id, p] as const)),
    ...collectionDuCatalogue('siegeEngines', cat).flatMap((p) => (p.manoeuvre ? [[p.manoeuvre.id, p] as const] : [])),
  ],
));
/** L'entrée qui octroie une Manœuvre et en porte la prose : un Trait, un symptôme, ou la pièce qui la joue. */
export type PorteurDeManoeuvre = EntreeDuDataset<'traits'> | EntreeDuDataset<'symptoms'> | EntreeDuDataset<'siegeEngines'>;
export function porteurDeLaManoeuvre(id: string, cat: Catalogue): PorteurDeManoeuvre | undefined {
  return porteurParManoeuvreOctroyee(cat).get(id);
}
