/**
 * Câblage RÉEL de « Puissance totale » révisée (`VDM 10 l.55`, option `magie-vdm-incantation`)
 * jusqu'au budget de Surincantation : le DR de l'Incantation Critique augmente du chiffre des
 * DIZAINES du lancer, et cette DR sert à allouer les pas. Passe par la VRAIE action de modale
 * (réglages `incantation.effetCritique` et `incantation.surincantationDuree`) — aucun budget recalculé à la main dans le test.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { CastResult } from '../engine/magic';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { drFixe } from '../engine/tests.testkit';
import { idDeLIncantation } from './incantation.testkit';
import { incantationEnCours, reglerLIncantation } from './etapeDIncantation';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const RULE = 'magie-vdm-incantation';

/** Incantation CRITIQUE (double 44 réussi) à DR 8 = le NI d'Allure démoniaque, figé au jet (`niRequired`).
 *  `LDB 47 l.17` ; `VDM 10 l.55`, `l.196`. */
const critRes: CastResult = { cast: true, roll: 44, target: 90, sl: drFixe(8), isCritical: true, isFumble: false, niRequired: 8 };

function openCast() {
  const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', seed: 3 });
  W.talents = [...(W.talents ?? []), { talentId: 'magie-du-chaos', spec: 'nurgle', times: 1 }];
  W.spells = ['allure-demoniaque'];
  W.characteristics.sociabilite = 40;
  banc.setState({ party: [W] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  banc.getState().ensemencerLeTirage(7);
  const b = banc.getState().battle!;
  const heroC = b.combatants.find((c) => c.label === 'W')!;
  banc.setState({ battle: { ...b, turn: b.order.indexOf(heroC.id), action: 'incantation', selectedSpellId: 'allure-demoniaque', acted: false } });
  cliquerSurLeCombattant(banc.getState, heroC.id);
  reglerLIncantation(banc.setState, { result: critRes });
  banc.getState().jetRegler('cascade', 'effetCritique', 'puissance', idDeLIncantation(banc.getState()));
}

describe('Câblage — « Puissance totale » VDM : +dizaines au DR, donc des pas de Surincantation', () => {
  it('option OFF (LDB 46 l.31) : DR 8 = NI 8 → aucun pas allouable', () => {
    openCast();
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast ?? { duration: 0 }).toMatchObject({ duration: 0 });
  });

  it('option ON : le lancer 44 porte le DR à 12 → 4 DR dépensables sur la Durée (`VDM 10 l.196`)', () => {
    reglerLaPartie(RULE, true);
    openCast();
    banc.getState().jetRegler('cascade', 'surincantationDuree', 5, idDeLIncantation(banc.getState())); // refusé : surplus épuisé
    expect(incantationEnCours(banc.getState())!.overcast).toBeUndefined();
    banc.getState().jetRegler('cascade', 'surincantationDuree', 4, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast).toEqual({ range: 0, zone: 0, duration: 4, targets: 0, damage: 0, option: 0 });
  });

  it('option ON, effet Critique AUTRE que « Puissance totale » : DR 8 = NI 8, aucun pas', () => {
    reglerLaPartie(RULE, true);
    openCast();
    banc.getState().jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(banc.getState()));
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast ?? { duration: 0 }).toMatchObject({ duration: 0 });
  });
});
