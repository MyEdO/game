/**
 * Le combat d'une salle du roguelite, joué dans la partie de la compagnie par l'écran des pions (`hotes/pions/ecranDeCombat.ts`) :
 * le roguelite lui donne la scène `#combat` de sa page, l'habillage de la destination (`./habillage`), les dessins de la
 * page et son stockage, et en reçoit l'issue du combat, que la solde de la salle raconte ; et la revue d'un combat joué,
 * en source figée.
 */
import * as J from '../jeu';
import { poserLesPreferencesDuJoueur, reprendreLePilotage, type IssueDuCombat } from '../noyau';
import { ouvrirLeCombat } from '../../../../hotes/pions/ecranDeCombat';
import { dessinsDeLaPage } from '../../../../hotes/pions/page';
import { stockage } from '../sauvegarde';
import { habillageDe } from './habillage';

/** Ouvre l'écran du combat entré `combat` de la partie `e`, habillé de la destination `destination`, à la cadence et
 *  aux dés fixés du joueur (`poserLesPreferencesDuJoueur`), dont la reprise suit le résultat de l'entrée ; la rencontre close, la partie reprend son pilotage
 *  (`reprendreLePilotage`) et `fin` reçoit le récit de la salle soldée, avec son combat. */
export function ouvrirLeCombatDeSalle(e: J.PartieDuRoguelite, combat: J.CombatDeSalle, destination: string, fin: (recit: J.RecitDeSalle) => void): void {
  const reprise = poserLesPreferencesDuJoueur(e.session, stockage());
  ouvrirLeCombat(document.querySelector<HTMLElement>('#combat')!, {
    partie: { ...e.session, lignes: 0, jour: null },
    recus: reprise ? [combat.entree, reprise] : [combat.entree],
    dessins: dessinsDeLaPage(() => e.session.partie.etat()),
    stockage: stockage(),
    habillage: habillageDe(destination),
    fin: (issue) => {
      reprendreLePilotage();
      fin(combat.solder(issue));
    },
  });
}

/** Rouvre en source figée le `combat` joué d'une salle de la destination `destination`, que `fin` referme. */
export function revoirLeCombat(combat: IssueDuCombat, destination: string, fin: () => void): void {
  ouvrirLeCombat(document.querySelector<HTMLElement>('#combat')!, { issue: combat, suite: '', fin, stockage: stockage(), habillage: habillageDe(destination) });
}
