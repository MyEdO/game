/**
 * Les deux ouvertures d'un tour pilotées sur un banc (`ouvrirLeTour`, combat/oups) : le tour suivant du même Round
 * (`advanceTurn`) et le premier tour d'un Round neuf (franchissement, pause de début de Round, `ouvrirLeRound`).
 */
import type { Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import { advanceTurn } from './combat/passageDuTour';
import { combatAdvanceBlocked } from './combatGate';
import { battleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { entiteDeLaLigne } from './combatLog';
import { tientLeTour } from './monde/combatants';

/** Tous les dés de combat (`battleRng`) posés sur `n`, ramené à l'étendue de chaque dé (1 : réussite d'un d100, 100 :
 *  échec). */
export function deDeCombat(n: number): void {
  battleRng().int = (min: number, max: number) => Math.min(max, Math.max(min, n));
}

/** Passe la main de `actifId` au combattant qui le suit dans l'ordre du Round, `suivantId` : le tour suivant du même
 *  Round s'ouvre (`advanceTurn`). */
export function ouvrirLeTourSuivant(banc: Banc, actifId: string, suivantId: string): void {
  const b = banc.getState().battle!;
  const reste = b.order.filter((id) => id !== actifId && id !== suivantId);
  const order = [actifId, suivantId, ...reste];
  banc.setState({ battle: { ...b, order, baseOrder: order, turn: 0 } });
  advanceTurn(banc.getState, banc.setState);
}

/** Ouvre le tour de `iaId`, que l'IA conduit, après celui d'`actifId` (`ouvrirLeTourSuivant`), et le joue jusqu'à ce
 *  qu'une fenêtre tienne la main (`combatAdvanceBlocked`) ou que le tour passe. */
export function jouerLeTourDeLIA(banc: Banc, actifId: string, iaId: string): void {
  ouvrirLeTourSuivant(banc, actifId, iaId);
  banc.jusquA((s) => combatAdvanceBlocked(s) || !tientLeTour(s.battle, iaId));
}

/** L'Action du tour que prend le Test de Force Mentale d'entrée en Frénésie que `jouer` ouvre (étape `frenesie`,
 *  `etapeDeFrenesie`) : vrai si, son jet écrit au journal, l'Action est prise avant la fin du tour ; `undefined` sans ce
 *  Test. */
export function actionALaClotureDeLaFrenesie(banc: Banc, jouer: () => void): boolean | undefined {
  let action: boolean | undefined;
  let tourDuJet: number | undefined;
  const fin = banc.subscribe((etat, prev) => {
    if (action !== undefined || !etat.battle) return;
    if (tourDuJet === undefined) {
      const neuves = etat.battle.log.slice(prev.battle?.log.length ?? 0);
      if (neuves.some((l) => l.entree.sorte === 'jet' && entiteDeLaLigne(l)?.kind === 'action' && entiteDeLaLigne(l)?.id === 'frenesie')) tourDuJet = etat.battle.turn;
    }
    if (tourDuJet === undefined) return;
    if (etat.battle.turn !== tourDuJet) action = false;
    else if (etat.battle.acted) action = true;
  });
  try {
    jouer();
  } finally {
    fin();
  }
  return tourDuJet === undefined ? undefined : action ?? false;
}

/** Franchit le Round depuis le dernier de l'ordre : l'ordre du Round suivant est `ordre` (puis les autres), le
 *  franchissement joue ses crochets (`onRoundEnd`, dont les effets `onRoundStart` du Round qui s'ouvre). La séquence de
 *  fin de Round ou la pause de début de Round reste due : `lancerLeRoundDu` la clôt. */
export function franchirLeRound(banc: Banc, ordre: readonly string[]): void {
  const b = banc.getState().battle!;
  const order = [...ordre, ...b.order.filter((id) => !ordre.includes(id))];
  banc.setState({ battle: { ...b, order, baseOrder: order, turn: order.length - 1 } });
  advanceTurn(banc.getState, banc.setState);
}

/** Joue la séquence due jusqu'à sa clôture (`draineCascade`), puis valide la pause de début de Round si elle est due : le
 *  premier tour du Round s'ouvre. */
export function lancerLeRoundDu(p: { getState: () => JeuDuNoyau }): void {
  draineCascade(p.getState);
  if (p.getState().pendingRoundStart) p.getState().fenetreValider('debutDuRound');
}
