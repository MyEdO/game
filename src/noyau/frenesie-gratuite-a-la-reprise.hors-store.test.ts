import { poserLElan } from '../engine/elan';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { testScene } from '../scenes/scene.testkit';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { doAttack } from './combat/porterLeCoup';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { poserLesBlessures } from '../engine/characteristics';

// LDB 21 l.33 ; LDB 85 l.41-43 — #4011 (G4).
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const g = () => banc.getState();

/** Ce qui tient la main après la défense de l'Action d'un Frénétique, à son tour, contre un héros surfacé. */
type Fenetre = 'aucune' | 'assommante' | 'sauvegarde' | 'deviation' | 'assautFeroce';

/** Le tour du Frénétique E : son Action frappe H, la défense de H échoue, chaque fenêtre qui suit se joue.
 *  Rend E relu et le tour d'avant, une fois que la file a rendu la main (fenêtre ouverte ou tour passé). */
function jouer(fenetre: Fenetre) {
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  E.weapons = [armeDeTest(fenetre === 'assommante' ? 'marteau-a-bec-de-corbin' : 'dague')];
  E.psychState = [{ type: 'frenesie' }];
  poserLesBlessures(H, blessuresDeBase(200, 200, H));
  if (fenetre === 'assautFeroce') { E.talents = [...(E.talents ?? []), { talentId: 'assaut-feroce', times: 1 }]; poserLElan(E, 3); }
  if (fenetre === 'sauvegarde') H.traits = [...(H.traits ?? []), { id: 'protection', value: 6 }];
  if (fenetre === 'deviation') { reglerLaPartie('combat-deviation-critique', true); H.armour = { tete: 2, brasG: 2, brasD: 2, corps: 2, jambeG: 2, jambeD: 2 }; }
  banc.setState({ battle: { ...g().battle!, turn: g().battle!.order.indexOf(E.id) } });
  if (fenetre === 'deviation') imposerLesD100(11, 23, 11, 23, 11, 23, 11, 23);
  else imposerLesD100(20, 23, 20, 23, 20, 23, 20, 23, 20, 23, 20, 23);
  doAttack(g, banc.setState, PASSE, E, H);
  const tour = g().battle!.turn;
  const defenseEchoue = () => { g().jetLancer('cascade', idDeLaDefense(g())); g().jetImposerLeResultat('cascade', 97, idDeLaDefense(g())); g().jetValider('cascade'); };
  defenseEchoue();
  if (fenetre === 'assautFeroce') {
    expect(defenseEnCours(g())?.attackerId, 'la gratuite d’Assaut féroce ouvre SA défense').toBe(E.id);
    defenseEchoue();
  }
  for (let i = 0; i < 6 && g().pendingCascade && !defenseEnCours(g()); i++) avanceEtapeCascade(g, (etape) => (etape.kind === 'sauvegarde' ? 1 : undefined));
  banc.jusquA((s) => s.battle!.turn !== tour || !!defenseEnCours(s), 10);
  return { E: g().battle!.combatants.find((c) => c.id === E.id)!, tour };
}

describe('Frénésie : la gratuite d’Arme part quelle que soit la fenêtre qui rend le tour (LDB 21 l.33)', () => {
  it.each<Fenetre>(['aucune', 'assommante', 'sauvegarde', 'deviation', 'assautFeroce'])('après la défense, fenêtre « %s » : la gratuite d’Arme est déclarée avant que le tour passe', (fenetre) => {
    const { E, tour } = jouer(fenetre);
    expect(g().battle!.turn, 'le tour reste au Frénétique').toBe(tour);
    expect(defenseEnCours(g())?.attackerId, 'la défense de sa gratuite d’Arme est ouverte').toBe(E.id);
    g().jetLancer('cascade', idDeLaDefense(g())); g().jetImposerLeResultat('cascade', 97, idDeLaDefense(g())); g().jetValider('cascade');
    const frenetique = g().battle!.combatants.find((c) => c.id === E.id)!;
    expect(frenetique.freeAttacksThisTurn?.['arme'] ?? 0, 'la gratuite d’Arme de la Frénésie est comptée à sa frappe').toBe(1);
  });
});
