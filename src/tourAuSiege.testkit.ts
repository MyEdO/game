/** Le tour de campagne résolu au siège de l'hôte pour les suites, ses reprises programmées rejouées comme les rejoue un
 *  hôte sans minuteur. MyEdO/game#5982 */
import { auSiege, gesteDuDestin } from './hote/geste.testkit';
import type { PartieAuGroupe } from './hote/partie';
import { draineCascade, poseSansEffet } from './noyau/cascade.testkit';
import { horlogeVirtuelle } from './noyau/horlogeVirtuelle';
import type { ResultatDeLAppel } from './noyau/partie/appels';

/** Rejoue sur `o`, comme un hôte sans minuteur (`horlogeVirtuelle`), chaque reprise que programme le résultat `r`, ou, sans
 *  lui, un verbe joué hors de la porte depuis le dernier appel. */
const reprendre = (o: PartieAuGroupe, r = o.partie.reprendreLaCadence()): void => void horlogeVirtuelle((id) => o.jetons.programmes(o.jetons.reprendre(id)), o.jetons.programmes(r)).vider();

/** `r`, chacune de ses reprises rejouée (`reprendre`). */
export function avecSesReprises<R extends ResultatDeLAppel>(o: PartieAuGroupe, r: R): R {
  reprendre(o, r);
  return r;
}

/** Le siège de l'hôte résout le tour (`auSiege`), son temps joué jusqu'à la première séquence ou à sa clôture. */
export const resoudreAuSiege = (o: PartieAuGroupe): ResultatDeLAppel => avecSesReprises(o, auSiege(o, 'resoudreLeTour'));

/** Draine la séquence ouverte de `o` (`draineCascade`), puis ce que la suite du tour rouvre, jusqu'au repos, chaque Destin
 *  demandé dépensé (`gesteDuDestin`) ; rend les genres d'étape joués. */
export function draineLeTour(o: PartieAuGroupe, max?: number, poser?: Parameters<typeof draineCascade>[2], choisir?: Parameters<typeof draineCascade>[3]): string[] {
  const vues: string[] = [];
  do {
    vues.push(...draineCascade(() => o.partie.etat(), max, poser, choisir));
    reprendre(o);
    for (let menace = o.partie.etat().pendingFateSave; menace; menace = o.partie.etat().pendingFateSave) avecSesReprises(o, o.partie.envoyer(gesteDuDestin(menace)));
  } while (o.partie.etat().pendingCascade);
  return vues;
}

/** Le choix d'une bande qui attaque toute autre qu'elle croise (`ReglageDuTour.croisement`), aucun aux autres étapes. MyEdO/game#7875 */
export const attaquerAuCroisement: Parameters<typeof draineCascade>[3] = (etape) => (etape.kind === 'croisement' ? 'attaquer' : undefined);

/** Joue `jouer` ; la séquence qui l'arrête, l'Étape d'un trajet ou l'Entretien d'un jour, est drainée et la suite du tour
 *  jouée (`draineLeTour`), chaque dé de table d'effets qui a une rangée sans effet posé sur elle (`poseSansEffet`), les
 *  autres et les Tests tirés. MyEdO/game#7221 */
export function drainerCeQuiArrete(o: PartieAuGroupe, jouer: () => void): void {
  try {
    jouer();
  } catch (erreur) {
    const { pendingCascade, pendingFateSave } = o.partie.etat();
    if (!pendingCascade && !pendingFateSave) throw erreur;
    draineLeTour(o, 200, poseSansEffet);
  }
}
