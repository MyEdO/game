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
import { sauver, stockage } from '../sauvegarde';
import { habillageDe } from './habillage';

/** Sauve la partie `e` dont le `combat` de la salle est ouvert, puis ouvre son écran, habillé de la destination
 *  `destination`, à la cadence et aux dés fixés du joueur (`poserLesPreferencesDuJoueur`) : le combat entré y reprend
 *  le résultat de son entrée, puis la reprise de ses automates quand la cadence change ; le combat repris d'une partie
 *  rechargée (`J.combatRepris`), la reprise de ses automates (`reprendreLaCadence`). La rencontre close, la partie
 *  reprend son pilotage (`reprendreLePilotage`) et `fin` reçoit le récit de la salle soldée, avec son combat. */
export function ouvrirLeCombatDeSalle(e: J.PartieDuRoguelite, combat: J.CombatDeSalle | Pick<J.CombatDeSalle, 'solder'>, destination: string, fin: (recit: J.RecitDeSalle) => void): void {
  sauver(e);
  const reprise = poserLesPreferencesDuJoueur(e.session, stockage());
  ouvrirLeCombat(document.querySelector<HTMLElement>('#combat')!, {
    partie: { ...e.session, lignes: 0, jour: null },
    recus: 'entree' in combat ? [combat.entree, ...(reprise ? [reprise] : [])] : [reprise ?? e.session.partie.reprendreLaCadence()],
    dessins: dessinsDeLaPage(() => e.session.partie.etat()),
    stockage: stockage(),
    habillage: habillageDe(destination),
    fin: (issue) => {
      reprendreLePilotage();
      fin(combat.solder(issue));
    },
  });
}

/** Rouvre en source figée le `combat` joué d'une salle de la destination `destination` dans la partie `e`, aux dessins de
 *  la page, que `fin` referme. */
export function revoirLeCombat(e: J.PartieDuRoguelite, combat: IssueDuCombat, destination: string, fin: () => void): void {
  ouvrirLeCombat(document.querySelector<HTMLElement>('#combat')!, {
    issue: combat, suite: '', dessins: dessinsDeLaPage(() => e.session.partie.etat()), fin, stockage: stockage(), habillage: habillageDe(destination),
  });
}
