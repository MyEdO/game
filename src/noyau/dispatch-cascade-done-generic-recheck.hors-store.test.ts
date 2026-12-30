import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import { cascadeDeTest } from './cascade.testkit';
import { cleDeFixture } from './noyau.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreeDeNarration } from '../engine/journal';
import { fixtureText } from '../i18n/fixtureText';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Verrou STRUCTUREL (#345, correction juge ronde 3) : `dispatchCascadeDone` (combat/clotureDeLaCascade.ts) re-vérifie
 * `checkBattleOver` à la clôture de N'IMPORTE QUELLE cascade, pas seulement `purpose:'combat'`. Aucun
 * purpose non-combat ne coexiste avec un combat AUJOURD'HUI, mais le garde précédent ne routait le
 * re-check QUE dans la branche `purpose==='combat'` — un futur purpose ouvert en combat (ex. un Test
 * d'Avantage `purpose:'test'` déjà tiré pendant un combat, `gagnerLAvantage` de combat/gestes/attaque.ts)
 * referait le trou d'écrasement/victoire-manquée sans qu'aucun test ne le voie.
 *
 * Ce test construit l'état HYPOTHÉTIQUE (combat actif + cascade `purpose:'test'` pendante + dernier
 * ennemi déjà mort) — inatteignable par le jeu actuel pour CE purpose précis — afin de figer le
 * comportement générique : la clôture de cette cascade doit enchaîner la Victoire, jamais rester
 * silencieuse (ni écraser, ni perdre la fin de combat).
 */
const get = () => banc.getState();

const ambusher = (): Combatant =>
  combattantDeTest({ id: 'e', camp: 'ennemis', label: 'Bandit',
    characteristics: { agilite: 40, perception: 30, endurance: 30, initiative: 30 } as never,
    wounds: blessuresDeBase(10, 0), dead: true, conditions: [], skills: [], items: [], weapons: [],
    movement: 4, advantage: elanFixe(0), traits: [] });

describe('dispatchCascadeDone — re-check TOUT-PURPOSE de checkBattleOver (#345, fix structurel)', () => {
  beforeEach(() => { banc.setState({ scene: null, party: [], battle: null, pendingVictory: null, pendingCascade: null }); });

  it('cascade purpose "test" (hypothétique) close en combat, dernier ennemi déjà mort → la Victoire s\'enchaîne (pas d\'écrasement, pas de silence)', () => {
    seedBattleRng(3);
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const heroClone = { ...hero, camp: 'groupe' as const };
    banc.setState({
      party: [hero],
      battle: { combatants: [heroClone, ambusher()], order: [hero.id, 'e'], turn: 0, round: 1, log: [], over: null } as never,
      pendingVictory: null,
      // Cascade `purpose:'test'` HYPOTHÉTIQUE encore pendante en plein combat (aujourd'hui `test` ne
      // coexiste avec `battle` que dans des contextes déjà routés ailleurs — ce n'est PAS le cas générique
      // visé, d'où l'injection directe plutôt qu'un chemin de jeu réel). Étape d'AFFICHAGE (toujours prête).
      pendingCascade: cascadeDeTest(
        [{ id: 'hypo-1', kind: cleDeFixture('hypoDisplayStep'), actorId: hero.id, outcome: [{ entree: entreeDeNarration(fixtureText('note')) }] }],
        { title: fixtureText('Étape hypothétique') },
      ),
    });

    // Clôture de la cascade PAR LES ACTIONS réelles (pas de `checkBattleOver` rappelé à la main) : le
    // seul step est une « affichage », toujours prêt → `jetValider('cascade')` la ferme d'un coup.
    get().jetValider('cascade');

    // Le re-check générique doit avoir statué : combat terminé, Victoire enchaînée (le dernier ennemi
    // était déjà mort AVANT l'ouverture de la cascade hypothétique).
    expect(get().pendingCascade).toBeNull(); // pas d'écrasement silencieux : rien ne reste bloqué
    expect(get().battle!.over?.groupe).toBe('victoire');
    expect(get().pendingVictory).toBeTruthy();
  });
});
