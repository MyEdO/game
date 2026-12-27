import type { Jeu } from '../etat';
import type { CatalogueDeLaPartie } from '../machinerieDuNoyau';
import type { ScheduledEffect } from '../pendings/echeances';
import { actorIn } from '../monde/combatants';

/** L'un de ceux que l'entrée `e` tient au repos est parti, mort ou blessé depuis. LDB 43 l.20 */
export const soinRompu = (s: Jeu & CatalogueDeLaPartie, e: ScheduledEffect): boolean => !!e.interruptible?.entre.some((id) => {
  const c = actorIn(s, id);
  return !c || !!c.dead || (c.soinJusqua ?? 0) < e.executeAt;
});

/**
 * L'application a RENDU LA MAIN (#1508, #2689) : un dé est ouvert à la porte ou un geste joueur est ouvert, un
 * porteur tient la suite (`comptePorteursDeSuite`), et l'appelant DOIT lui confier la sienne au lieu de poursuivre.
 * Une valeur DISTINCTE d'un journal vide : « aucune ligne » et « pas encore joué » sont deux états différents, et seul
 * le second oblige l'appelant à confier sa suite.
 */
export const MAIN_RENDUE = Symbol('#2689 main rendue : un porteur tient la suite');

/**
 * CE QUE REND TOUT POINT D'APPLICATION d'Effets/d'ops (#1508) : `MAIN_RENDUE` si l'application a
 * ouvert un porteur de suite (dé à la porte ou geste joueur : l'appelant DOIT confier sa suite), `undefined` sinon.
 *
 * Le type est la LEUR à tous — `applyLeafOps`, `applyEffects`, `applyEffectsLoot`, `runFlow`, le `flush`
 * des walkers : un maillon qui rendrait `void` couperait le signal, et l'appelant appliquerait sa suite
 * PAR-DESSUS un dé en vol.
 *
 * Un appelant a DEUX formes, et pas de troisième : il confie sa suite (`confierLaSuite`), ou il passe
 * par `jouerFlowEntier` ci-dessous — qui NOMME le fait qu'il n'a pas de suite. Un appel dont le retour
 * tombe par terre n'est ni l'un ni l'autre, et le scan de forme le refuse
 * (`roll-seam-exclusivity-guard.test.ts`).
 */
export type SignalDeSuite = typeof MAIN_RENDUE | undefined;

/**
 * CONSOMME le signal là où RIEN NE SUIT (#1508) : l'instruction suivante du site est son `return` ou
 * la fin de sa fonction. Une déférance laisse simplement la cascade OUVERTE — le dé se joue, sa
 * conséquence se dit, et il n'y a aucune suite à confier.
 *
 * Exceptions nommées, toutes deux une avance du CURSEUR de la cascade après l'appel :
 * - la suite d'une sortie d'hôte (`cascade.sortirDeLHote`, `jetValider('attaque')` et `jetValider('defense')`,
 *   #5636) : un coup suspendu sur une ÉTAPE (sauvegarde, Déviation) l'a poussée dans la fenêtre d'insertion de
 *   l'hôte, et le curseur avance DESSUS.
 * - l'applier du dernier dé d'une Maladresse (`combat/registre.appliquerLeDeDeLaCasse`) : l'après-coup qui tient
 *   la main a poussé ses étapes DERRIÈRE la sienne, et le curseur avance dessus.
 *
 * Ce qui suit AILLEURS (horloge, dialogue, retrait de décor, seam de Test raté) n'est PAS exempté :
 * c'est une `Cloture`, confiée avec la suite.
 *
 * Le type et le lint acceptent un appel de fonction dont la valeur rendue est jetée.
 */
export function jouerFlowEntier(_applique: SignalDeSuite): void {
  // Rien : la valeur est CONSOMMÉE par le seul fait d'être nommée ici (cf. contrat ci-dessus).
}

/**
 * CONSOMME le signal d'un lot qui NE PEUT PAS ouvrir de dé (#1508) — le site applique une donnée
 * LITTÉRALE dont le type d'Effet n'a pas de canal de dés (`giveTrapping`, feuille d'argent littérale…), et
 * ce qui le suit ne pourrait donc jamais passer devant un dé.
 *
 * Ce n'est pas une exemption, c'est un FAIL-FAST : si un jour ce lot atteint la porte, il lève ICI,
 * nommément, au lieu d'inverser l'ordre en silence. Un site qui « ne devrait pas » différer et le
 * ferait est un fait à connaître, pas une perte à découvrir au journal.
 */
export function nePeutPasDifferer(applique: SignalDeSuite, site: string): void {
  if (applique === MAIN_RENDUE) {
    throw new Error(`#1508 — « ${site} » a ouvert un dé à la porte alors que sa donnée n'en porte pas : `
      + 'ce qui suit ce site jouerait devant le dé. Lui confier une continuation (`confierLaSuite`).');
  }
}
