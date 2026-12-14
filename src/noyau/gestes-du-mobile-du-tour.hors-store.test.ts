/**
 * Les gestes d'arête du mobile du tour en combat (`gestesDuMobileDuTour`, #5217) : le bord du tablier de
 * `pont-vitrine` offre la chute volontaire (LDB 15 l.82) au seul mobile du tour qui peut encore se déplacer.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { createHero } from '../engine/character';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { placeCombatant } from './monde/spawn';
import { testScene } from '../scenes/test-fixture';
import { scenario as pontVitrine } from '../scenes/test-scenarios/pont-vitrine';
import { gestesDuMobileDuTour } from './gestesDExploration';

let banc: Banc;
afterEach(() => banc.abandonner());
const g = () => banc.getState();

/** Le combat posé sur `pont-vitrine`, le héros au bord nord du tablier (7, 6, 1), à son tour, adversaires morts. */
function auBordDuTablier() {
  banc = ouvrirLeBanc();
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero] });
  g().lancerLaScene(testScene());
  g().lancerLeCombat('enc-mutants');
  g().fenetreValider('debutDuRound');
  const scene = pontVitrine.construire(idsDeTest, g().catalogue).scene;
  const b = g().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  b.combatants.filter((c) => c.kind === 'ennemi').forEach((e) => (e.dead = true));
  H.engagedWith = [];
  placeCombatant(H, scene, { x: 7, y: 6, z: 1 });
  banc.setState({ scene, journal: [], refus: null });
  donnerUnTourNeuf(banc, H.id, { movedPreAction: false, reachable: new Map(), preview: null });
  return H;
}

describe('gestesDuMobileDuTour — le bord du tablier en combat (#5217)', () => {
  it('le mobile du tour reçoit le saut du bord ; joué, la chute pleine le pose au sol et ouvre son 1d10 de Dégâts', () => {
    const H = auBordDuTablier();
    const offre = gestesDuMobileDuTour(g()).find((x) => x.gestes[0].verbe === 'franchirLArete');
    expect(offre?.gestes, 'le saut du bord nord du tablier').toEqual([{ verbe: 'franchirLArete', args: [{ x: 7, y: 5, z: 1 }] }]);
    const [geste] = offre!.gestes;
    g().franchirLArete(geste.args[0] as never);
    const p = g().pendingCascade!;
    expect(p.participants[p.cursor]).toMatchObject({ kind: 'declaration-de-chute', actorId: H.id, meta: { chute: { metres: 2, initiateurId: H.id } } });
    const avant = H.wounds.current;
    avanceEtapeCascade(g, undefined, () => 'sauter');
    const { x, y, z = 0 } = g().battle!.combatants.find((c) => c.id === H.id)!.pos!;
    expect([x, y, z], 'au sol, sous le bord du tablier').toEqual([7, 5, 0]);
    draineCascade(g);
    expect(g().battle!.combatants.find((c) => c.id === H.id)!.wounds.current, '3 × 2 m + 1d10 − BE').toBeLessThan(avant);
  });

  it('hors du tour du héros : aucune offre', () => {
    auBordDuTablier();
    const b = g().battle!;
    banc.setState({ battle: { ...b, turn: b.order.findIndex((id) => b.combatants.find((c) => c.id === id)!.kind === 'ennemi') } });
    expect(gestesDuMobileDuTour(g())).toEqual([]);
  });

  it('sans Mouvement : aucune offre, et le geste joué se refuse en le disant', () => {
    const H = auBordDuTablier();
    banc.setState({ battle: { ...g().battle!, movementUsed: 999 } });
    expect(gestesDuMobileDuTour(g())).toEqual([]);
    g().franchirLArete({ x: 7, y: 5, z: 1 });
    expect(g().pendingCascade).toBeNull();
    expect(g().refus?.texte).toBe(t('geste.refus.mouvementEpuise', { name: nomDe(H) }));
  });
});
