/** LA TABLE D'UNE PARTIE EN LIGNE (MyEdO/game#5325) : les joueurs qui la tiennent, la bande que chacun mène et où il en est,
 *  avant la partie comme en attendant la semaine. */
import type { Bouton, Entite, Ligne } from './elements';

/** Les zones de la table. */
export interface ZonesDeLaTable {
  /** le nom de la table ou la semaine, et ce qu'elle attend, en ligne. */
  'table.titre': Entite[];
  /** le code qui y mène. */
  'table.code': Ligne[];
  /**
   * chaque siège en entité : le nom de son joueur, la faction de sa bande (`faction`) et son écu (`Entite.blason`), où il en
   * est (`etat`, au ton `reussite` quand il est prêt, `neutre` quand il joue, `alerte` quand il a quitté), les figures à
   * montrer, son chef en tête (`Portrait`), et la puce `vous` au sien ; un siège libre n'a ni écu ni figure, et dit en ligne
   * comment le prendre.
   */
  'table.joueurs': Entite[];
  /** ce que le joueur fait de la table. */
  'table.gestes': Bouton[];
}
