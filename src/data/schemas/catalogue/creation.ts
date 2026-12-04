import type { CouleurDePersonnage } from '../../../engine/types';
import type { PlayerText } from '../../../i18n/playerText';
import { dataLabel } from '../dataLabel';
import { garanti } from '../../../lib/garanti';
import { deDeLaTableTiree } from '../../../engine/tables';
import type { TirageDeTalents } from '../grammaire/avancement';
import type { RaceKey } from '../grammaire/valeurs';
import { collectionDuCatalogue, entreeDe, type Catalogue } from './catalogue';
import { FICHIER_DU_TABLEAU } from '../defs/names';

/** La seule table dont les races des rangées égalent les races ouvertes. LDB 04 l.93-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121 */
export function tableDesRacesAleatoires(races: ReadonlySet<RaceKey>, cat: Catalogue) {
  const tables = collectionDuCatalogue('especesAleatoires', cat).filter((table) => {
    const racesDeLaTable = new Set(table.entries.map(({ id }) =>
      garanti(entreeDe('species', id, cat), id, 'espèce du Tableau des Races aléatoires').refChar));
    return racesDeLaTable.size === races.size && [...races].every((race) => racesDeLaTable.has(race));
  });
  return garanti(tables.length === 1 ? tables[0] : undefined, [...races].join(', '), `table unique du Tableau des Races aléatoires (${tables.length} trouvée(s)) pour les races`);
}

/** Le dé du Tableau des Signes astrologiques. ADE II 03 l.36-63 */
export const starDie = (cat: Catalogue) => deDeLaTableTiree(cat['stars.json']);

/** Le dé du sous-tirage des Signes astrologiques. ADE II 03 l.36-63 */
export const deDuSousTirageDesSignes = (cat: Catalogue) => deDeLaTableTiree(cat['stars.json'].sub);

/** Le document de la race `race`. */
export const documentDeRace = (race: RaceKey, cat: Catalogue) => garanti(entreeDe('names', race, cat), race, 'document de race');

/** Un tableau de couleur : son dé, commun aux races, et ses rangées dans le document de chaque race. LDB 05 l.742-768 */
export type TableauDeCouleur = keyof typeof FICHIER_DU_TABLEAU;

/** Le document du tableau de couleur `tableau`, qui porte son dé, s'il est au catalogue. */
export const documentDuTableau = (tableau: TableauDeCouleur, cat: Catalogue) => cat[FICHIER_DU_TABLEAU[tableau]];

/** Les dés des détails physiques. LDB 05 l.701-768 */
export const deDAge = (race: RaceKey, cat: Catalogue) => documentDeRace(race, cat).age.dice;
export const deDeTaille = (race: RaceKey, cat: Catalogue) => documentDeRace(race, cat).taille.dice;
export const deDuTableauDeCouleur = (tableau: TableauDeCouleur, cat: Catalogue) =>
  deDeLaTableTiree(garanti(documentDuTableau(tableau, cat), tableau, 'tableau de couleur').tirage);

/** Le catalogue porte-t-il ce que `tirerLesDetails` lit : les documents de race et les deux tableaux de couleur ? */
export const porteLesDetails = (cat: Catalogue): boolean =>
  !!(cat['names.json'] && documentDuTableau('eyes', cat) && documentDuTableau('hairs', cat));

/** Le document de Talents aléatoires désigné par le tirage d'une espèce. LDB 05 l.514-531 */
export function tableDeTalents({ id }: TirageDeTalents['table'], cat: Catalogue) {
  const table = garanti(entreeDe('talentsAleatoires', id, cat), id, 'table de Talents aléatoires');
  return { entries: table.entries, die: deDeLaTableTiree(table) };
}

/** Libellé de la rangée de couleur, ou libellé déjà résolu d'une ancienne fiche. */
export function libelleDeCouleur(tableau: TableauDeCouleur, choix: CouleurDePersonnage | undefined, cat: Catalogue): PlayerText | null {
  if (!choix) return null;
  if ('label' in choix) return dataLabel(choix.label);
  const rangee = entreeDe('names', choix.colonne, cat)?.[tableau].entries.find((r) => r.id === choix.id);
  return rangee ? dataLabel(rangee.label) : null;
}
