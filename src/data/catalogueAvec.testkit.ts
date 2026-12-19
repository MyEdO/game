/**
 * Le CATALOGUE d'une suite qui juge une porte (#5070) : la base vivante, plus les entrées que la suite déclare. Une entrée
 * déclarée vit dans le catalogue sans exister dans l'index des ids ni dans la base vivante.
 */
import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { composer, fichierDuDataset, livreAugmente, type Catalogue, type CleDeListe, type Composition } from './schemas/catalogue/catalogue';
import type { Livre } from './schemas/catalogue/composition';
import type { LivreDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';

/** Les rangées d'un document à rangées (`entries`). */
type DocumentARangees = { readonly entries: readonly unknown[] };

/** Le catalogue de la base vivante sous `composition` (défaut : celle de `catalogueDuProcessus`), chaque document de `ajouts` augmenté,
 *  après ses entrées vivantes, des entrées que la suite déclare : un document-liste de ses entrées, un document à
 *  rangées des rangées (`entries`) du document déclaré. */
export function catalogueAvec(ajouts: Omit<LivreDeTest, 'regles'>, composition: Composition = catalogueDuProcessus().composition): Catalogue {
  const fichiers = Object.entries(ajouts);
  const listes = Object.fromEntries(fichiers.filter(([fichier]) => Array.isArray(BIBLIOTHEQUE[fichier]))) as Livre;
  const rangees = fichiers.filter(([fichier]) => !Array.isArray(BIBLIOTHEQUE[fichier])).map(([fichier, ajout]) => {
    const vivant = BIBLIOTHEQUE[fichier] as DocumentARangees;
    return [fichier, { ...vivant, entries: [...vivant.entries, ...(ajout as DocumentARangees).entries] }];
  });
  return composer({ ...BIBLIOTHEQUE, ...livreAugmente(BIBLIOTHEQUE, listes), ...Object.fromEntries(rangees) }, composition);
}

/** La source d'une entrée de fixture offerte au cœur `coeur` (`offertASonEdition`) : le livre de base de ce cœur. #1816 */
export const sourceDuCoeur = (coeur: Coeur) => ({ book: coeur === '5e' ? 'core-rulebook-5e' : 'livre-de-base', page: 1 });

/** Une réserve de `characteristics.json` et l'une de ses dépenses (`options`), à leur type de fixture. */
type ReserveDeTest = NonNullable<LivreDeTest['characteristics.json']>[number];
type DepenseDeTest = NonNullable<ReserveDeTest['options']>[number];

/** Une dépense de réserve de fixture (`characteristics.options`), sourcée au livre de base du cœur `coeur`. #6166 */
export const depense = (id: string, coeur: Coeur, champs: Partial<DepenseDeTest> = {}): DepenseDeTest =>
  ({ id, label: id, desc: 'Dépense de fixture.', source: sourceDuCoeur(coeur), ...champs });

/** Une réserve de fixture (`characteristics.json`) : ses dépenses du LDB, et celles de sa variante 5e quand la suite les déclare. #6166 */
export const reserve = (id: ReserveDeTest['id'], options: DepenseDeTest[], options5e?: DepenseDeTest[]): ReserveDeTest => ({
  id, type: 'characteristics', abr: '', label: id, nature: 'compteur', desc: 'Réserve de fixture.', source: sourceDuCoeur('4e'),
  options, ...(options5e ? { variants: [{ when: { coeur: '5e' }, options: options5e }] } : {}),
});

/** Le document du dataset `cle` de `bibliotheque`, où chaque entrée de `fixtures` remplace celle de même id. #6166 */
export const remplacerLesEntrees = (bibliotheque: Readonly<Record<string, unknown>>, cle: CleDeListe, fixtures: readonly { id: string }[]) => ({
  [fichierDuDataset(cle)]: (bibliotheque[fichierDuDataset(cle)] as readonly { id: string }[]).map((e) => fixtures.find((f) => f.id === e.id) ?? e),
});
