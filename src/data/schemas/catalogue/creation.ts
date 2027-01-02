import type { CouleurDePersonnage, ReferenceDeCouleur } from '../../../engine/types';
import type { PlayerText } from '../../../i18n/playerText';
import { dataLabel } from '../dataLabel';
import { garanti } from '../../../lib/garanti';
import { deDeLaTableTiree } from '../../../engine/tables';
import type { TirageDeTalents } from '../grammaire/avancement';
import { collectionDuCatalogue, entreeDe, type Catalogue } from './catalogue';
import { FICHIER_DU_TABLEAU } from '../defs/personnages/races';
import type { TableauDeCouleurDeRace } from '../grammaire/documentDeRace';
import { pluriel } from '../../../i18n';

/** La seule table dont les races des rangées égalent les races ouvertes. LDB 04 l.93-101 ; NADJ 50 l.11-20 ; ADE II 08 l.11-20 */
export function tableDesRacesAleatoires(races: ReadonlySet<string>, cat: Catalogue) {
  const tables = collectionDuCatalogue('especesAleatoires', cat).filter((table) => {
    const racesDeLaTable = new Set<string>(table.entries.map(({ id }) =>
      garanti(entreeDe('species', id, cat), id, 'espèce du Tableau des Races aléatoires').refChar.id));
    return racesDeLaTable.size === races.size && [...races].every((race) => racesDeLaTable.has(race));
  });
  return garanti(tables.length === 1 ? tables[0] : undefined, [...races].join(', '), `table unique du Tableau des Races aléatoires (${tables.length} trouvée${pluriel(tables.length)}) pour les races`);
}

/** Le dé du Tableau des Signes astrologiques. ADE II 18 l.9-36 */
export const starDie = (cat: Catalogue) => deDeLaTableTiree(cat['stars.json']);

/** Le dé du sous-tirage des Signes astrologiques. ADE II 18 l.9-36 */
export const deDuSousTirageDesSignes = (cat: Catalogue) => deDeLaTableTiree(cat['stars.json'].sub);

/** Le document de la race `race`. */
export const documentDeRace = (race: string, cat: Catalogue) => garanti(entreeDe('races', race, cat), race, 'document de race');

/** Un tableau de couleur : son dé, commun aux races, et ses rangées dans le document de chaque race. LDB 06 l.426-452 */
export type TableauDeCouleur = keyof typeof FICHIER_DU_TABLEAU;

/** Le document du tableau de couleur `tableau`, qui porte son dé, s'il est au catalogue. */
export const documentDuTableau = (tableau: TableauDeCouleur, cat: Catalogue) => cat[FICHIER_DU_TABLEAU[tableau]];

/** Les dés des détails physiques. LDB 06 l.385-452 */
export const deDAge = (race: string, cat: Catalogue) => documentDeRace(race, cat).age.dice;
export const deDeTaille = (race: string, cat: Catalogue) => documentDeRace(race, cat).taille.dice;
export const deDuTableauDeCouleur = (tableau: TableauDeCouleur, cat: Catalogue) =>
  deDeLaTableTiree(garanti(documentDuTableau(tableau, cat), tableau, 'tableau de couleur').tirage);

/** Le catalogue porte-t-il ce que `tirerLesDetails` lit : les documents de race et les deux tableaux de couleur ? */
export const porteLesDetails = (cat: Catalogue): boolean =>
  !!(cat['races.json'] && documentDuTableau('yeux', cat) && documentDuTableau('cheveux', cat));

/** Le document de Talents aléatoires désigné par le tirage d'une espèce. LDB 06 l.198-215 */
export function tableDeTalents({ id }: TirageDeTalents['table'], cat: Catalogue) {
  const table = garanti(entreeDe('talentsAleatoires', id, cat), id, 'table de Talents aléatoires');
  return { entries: table.entries, die: deDeLaTableTiree(table) };
}

/** La rangée du tableau `tableau` que désigne `choix`, au document de sa race. */
export const rangeeTiree = (tableau: TableauDeCouleur, choix: ReferenceDeCouleur, cat: Catalogue) =>
  entreeDe('races', choix.colonne, cat)?.[tableau].entries.find((r) => r.id === choix.id);

/** La couleur que désigne `choix` pour `tableau` : la rangée du document de sa race, ou celle que propose la fiche 5e de
 *  son espèce (`especesCrb`). LDB 06 l.426-452 ; CRB 008 l.49-51 */
export const rangeeDeCouleur = (tableau: TableauDeCouleur, choix: ReferenceDeCouleur, cat: Catalogue): Pick<TableauDeCouleurDeRace['entries'][number], 'id' | 'label' | 'couleur'> | undefined =>
  rangeeTiree(tableau, choix, cat) ?? entreeDe('especesCrb', choix.colonne, cat)?.physique?.[tableau].find((r) => r.id === choix.id);

/** Libellé de la rangée de couleur, ou libellé déjà résolu d'une ancienne fiche. */
export function libelleDeCouleur(tableau: TableauDeCouleur, choix: CouleurDePersonnage | undefined, cat: Catalogue): PlayerText | null {
  if (!choix) return null;
  if ('label' in choix) return dataLabel(choix.label);
  const rangee = rangeeDeCouleur(tableau, choix, cat);
  return rangee ? dataLabel(rangee.label) : null;
}

/** La couleur du nuancier de la rangée tirée (#5415) ; aucune pour une couleur au choix ou un libellé d'ancienne fiche. */
export const couleurTiree = (tableau: TableauDeCouleur, choix: CouleurDePersonnage | undefined, cat: Catalogue) =>
  choix && !('label' in choix) ? rangeeDeCouleur(tableau, choix, cat)?.couleur : undefined;
