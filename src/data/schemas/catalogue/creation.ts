import type { CouleurDePersonnage } from '../../../engine/types';
import type { PlayerText } from '../../../i18n/playerText';
import { dataLabel } from '../dataLabel';
import { garanti } from '../../../lib/garanti';
import { deDeLaTableTiree } from '../../../engine/tables';
import type { TirageDeTalents } from '../grammaire/avancement';
import type { RaceKey } from '../grammaire/valeurs';
import { collectionDuCatalogue, entreeDe, type Catalogue } from './catalogue';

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

/** Les dés des détails physiques, lus dans les trois documents du catalogue. LDB 05 l.701-768 */
export const deDAge = (race: RaceKey, cat: Catalogue) => cat['details.json'].age[race];
export const deDeTaille = (race: RaceKey, cat: Catalogue) => cat['details.json'].taille[race];
export const deDesYeux = (cat: Catalogue) => deDeLaTableTiree(cat['eyes.json']);
export const deDesCheveux = (cat: Catalogue) => deDeLaTableTiree(cat['hairs.json']);

export const porteLesDetails = (cat: Catalogue): boolean =>
  !!(cat['details.json'] && cat['eyes.json'] && cat['hairs.json']);

/** Le document de Talents aléatoires désigné par le tirage d'une espèce. LDB 05 l.514-531 */
export function tableDeTalents({ id }: TirageDeTalents['table'], cat: Catalogue) {
  const table = garanti(entreeDe('talentsAleatoires', id, cat), id, 'table de Talents aléatoires');
  return { entries: table.entries, die: deDeLaTableTiree(table) };
}

/** Libellé de la cellule de couleur, ou libellé déjà résolu d'une ancienne fiche. */
export function libelleDeCouleur(table: 'eyes' | 'hairs', choix: CouleurDePersonnage | undefined, cat: Catalogue): PlayerText | null {
  if (!choix) return null;
  if ('label' in choix) return dataLabel(choix.label);
  const ligne = entreeDe(table, choix.id, cat);
  if (!ligne) return null;
  return dataLabel(ligne.color[choix.colonne] ?? ligne.color.humain ?? '');
}
