import { idsDeTest } from '../engine/idsDeTest.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { etapeTenue, prendreLaVoie } from './rompreLeContact.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

// #1097 — l'Esquive de Désengagement (LDB 15 l.43) lit les lignes d'Esquive du contexte : monté −20 (LDB 14 l.182).
describe('Désengagement : Esquive du cavalier', () => {
  /** La cible de l'Esquive jetée au Désengagement, le héros `monte` ou à pied. */
  function esquiver(monte: boolean): number {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const [E, ...rest] = b.combatants.filter((c) => c.camp === 'ennemis');
    rest.forEach((e) => (e.dead = true));
    H.size = 'moyenne'; E.size = 'moyenne';
    H.engagedWith = [E.id]; E.engagedWith = [H.id];
    if (monte) H.mountId = 'monture-sonde';
    donnerUnTourNeuf(banc, H.id);
    banc.getState().rompreLEngagement();
    prendreLaVoie(banc.getState, 'esquive');
    const { id } = etape();
    banc.getState().jetLancer('cascade', id);
    return etape().target!;
  }
  const etape = () => etapeTenue(banc.getState(), 'esquiveDuDesengagement')!;

  it('le cavalier esquive à −20 de son homologue à pied', () => {
    const pied = esquiver(false);
    expect(esquiver(true)).toBe(pied - 20);
  });

  it('relance par Chance : même −20', () => {
    const premier = esquiver(true);
    const { id, actorId } = etape();
    const mover = banc.getState().battle!.combatants.find((c) => c.id === actorId)!;
    mover.fortune = 1;
    banc.getState().jetRelancer('cascade', id);
    expect(mover.fortune).toBe(0);
    expect(etape().target).toBe(premier);
  });
});
