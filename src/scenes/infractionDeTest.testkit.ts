/** Le scénario `pretre-et-commandements` ouvert à la main du prêtre de Sigmar, le Nain à son contact : la porte d'une infraction, le
 *  coup demandé (`cliquerLeCombattant`), ou une zone en pose. LDB 40 l.25-31 ; MyEdO/game#7680 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { HEROS, idDe, scenario } from './test-scenarios/pretre-et-commandements';
import { lancementDuScenario } from './test-scenarios/_shared';
import type { Banc } from '../noyau/banc.testkit';
import { jouerLInitiative } from '../noyau/cascade.testkit';
import { lancerLeScenario } from '../noyau/lancementDeScenario';
import { idDeLIncantation, jeterLIncantation } from '../noyau/incantation.testkit';

/** Le scénario ouvert à la main du prêtre de Sigmar, le Nain à son contact. */
function aLaMainDuPretre(banc: Banc): void {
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
}

export function ouvrirUneInfraction(banc: Banc): void {
  aLaMainDuPretre(banc);
  banc.getState().cliquerLeCombattant(idDe('nain'), { confirm: true });
}

/** La Comète à deux queues du prêtre de Sigmar, jetée et réussie, sa zone à poser ; le banc ouvert aux dés fixes. LDB 47 l.15 */
export function mettreUneZoneEnPose(banc: Banc): void {
  const jeu = banc.getState;
  const COMETE = 'comete-a-deux-queues';
  aLaMainDuPretre(banc);
  const battle = jeu().battle!;
  banc.setState({ battle: { ...battle, combatants: battle.combatants.map((c) => (c.id === HEROS.sigmar
    ? { ...c, spells: [COMETE], talents: [...c.talents, { talentId: 'invocation', spec: 'sigmar', times: 1 }] } : c)) } });
  jeu().incanterLeSort(HEROS.sigmar, COMETE);
  jeterLIncantation(jeu());
  jeu().jetImposerLeResultat('cascade', 13, idDeLIncantation(jeu()));
  jeu().jetValider('cascade');
}

/** Ce que l'option « Persister » de cette porte dit : l'acte, le dieu, le prix. */
export const PRIX_DU_NAIN = 'Infraction (Sigmar) : S’en prendre à un Nain. 2 Points de Péché à l’acte accompli.';
