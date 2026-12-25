/** La porte d'une infraction ouverte sur le scénario `pretre-et-commandements` : la main au prêtre de Sigmar, le Nain à son contact, le
 *  coup demandé (`cliquerLeCombattant`). LDB 40 l.25-31 ; MyEdO/game#7680 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { HEROS, idDe, scenario } from './test-scenarios/pretre-et-commandements';
import { lancementDuScenario } from './test-scenarios/_shared';
import type { Banc } from '../noyau/banc.testkit';
import { jouerLInitiative } from '../noyau/cascade.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';

export function ouvrirUneInfraction(banc: Banc): void {
  const jeu = banc.getState;
  lancerLeScenario(jeu, banc.setState, lancementDuScenario(scenario, idsDeTest, jeu().catalogue));
  jouerLInitiative(jeu);
  jeu().fenetreValider('debutDuRound');
  banc.abandonner();
  const battle = jeu().battle!;
  const { pos } = battle.combatants.find((c) => c.id === HEROS.sigmar)!;
  banc.setState({ battle: {
    ...battle, turn: battle.order.indexOf(HEROS.sigmar),
    combatants: battle.combatants.map((c) => (c.id === idDe('nain') ? { ...c, pos: { ...pos!, x: pos!.x + 1 } } : c)),
  } });
  jeu().cliquerLeCombattant(idDe('nain'), { confirm: true });
}

/** Ce que l'option « Persister » de cette porte dit : l'acte, le dieu, le prix. */
export const PRIX_DU_NAIN = 'Infraction (Sigmar) : S’en prendre à un Nain. 2 Points de Péché à l’acte accompli.';
