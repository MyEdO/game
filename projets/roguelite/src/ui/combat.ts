/**
 * Le combat d'une salle du roguelite, joué dans la partie de la compagnie par l'écran des pions (`hotes/pions/ecranDeCombat.ts`) :
 * le roguelite lui donne la scène `#combat` de sa page, l'habillage de la destination (`./habillage`), les dessins de la
 * page et son stockage, et en reçoit la rencontre close, que la solde de la salle raconte.
 */
import * as J from '../jeu';
import { poserLesPreferencesDuJoueur, reprendreLePilotage } from '../noyau';
import { ouvrirLeCombat } from '../../../../hotes/pions/ecranDeCombat';
import { dessinsDeLaPage } from '../../../../hotes/pions/page';
import { stockage } from '../sauvegarde';
import { habillageDe } from './habillage';

/** Ouvre l'écran du combat entré `combat` de la partie `e`, habillé de la destination `destination`, à la cadence et
 *  aux dés fixés du joueur (`poserLesPreferencesDuJoueur`), dont la reprise suit le résultat de l'entrée ; la rencontre close, la partie reprend son pilotage
 *  (`reprendreLePilotage`) et `fin` reçoit le récit de la salle soldée. */
export function ouvrirLeCombatDeSalle(e: J.PartieDuRoguelite, combat: J.CombatDeSalle, destination: string, fin: (recit: J.RecitDeSalle) => void): void {
  const reprise = poserLesPreferencesDuJoueur(e.session, stockage());
  ouvrirLeCombat(document.querySelector<HTMLElement>('#combat')!, {
    partie: { ...e.session, lignes: 0, jour: null },
    recus: reprise ? [combat.entree, reprise] : [combat.entree],
    dessins: dessinsDeLaPage(() => e.session.partie.etat()),
    stockage: stockage(),
    habillage: habillageDe(destination),
    fin: (close) => {
      reprendreLePilotage();
      fin(combat.solder(close));
    },
  });
}
