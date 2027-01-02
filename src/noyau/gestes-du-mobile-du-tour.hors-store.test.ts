/**
 * Les gestes d'arête du mobile du tour en combat (`gestesDuMobileDuTour`, #5217) : le bord du tablier de
 * `pont-vitrine` offre la chute volontaire (LDB 15 l.82) au seul mobile du tour qui peut encore se déplacer. Le haut
 * d'une échelle offre deux gestes, la chute à dessein et la descente en escalade (#6634), en combat comme en
 * exploration (`gestesDExploration`), depuis la case du mobile comme depuis une case à rejoindre.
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
import { testScene } from '../scenes/scene.testkit';
import { scenario as pontVitrine } from '../scenes/test-scenarios/pont-vitrine';
import { gestesDExploration, gestesDuMobileDuTour } from './gestesDExploration';
import { type Scene } from './monde/scene';
import { emptyScene } from './monde/sceneNeuve';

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
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  b.combatants.filter((c) => c.camp === 'ennemis').forEach((e) => (e.dead = true));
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
    expect(offre?.gestes, 'le saut du bord nord du tablier').toEqual([{ verbe: 'franchirLArete', args: [{ x: 7, y: 5, z: 1 }, 'chute'] }]);
    g().franchirLArete({ x: 7, y: 5, z: 1 }, 'chute');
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
    banc.setState({ battle: { ...b, turn: b.order.findIndex((id) => b.combatants.find((c) => c.id === id)!.camp === 'ennemis') } });
    expect(gestesDuMobileDuTour(g())).toEqual([]);
  });

  it('sans Mouvement : aucune offre, et le geste joué se refuse en le disant', () => {
    const H = auBordDuTablier();
    banc.setState({ battle: { ...g().battle!, movementUsed: 999 } });
    expect(gestesDuMobileDuTour(g())).toEqual([]);
    g().franchirLArete({ x: 7, y: 5, z: 1 }, 'chute');
    expect(g().pendingCascade).toBeNull();
    expect(g().refus?.raison).toEqual({ motif: 'mouvementEpuise', qui: nomDe(H) });
  });
});

/** Un plateau de deux cases (2,0) et (3,0) à 4 m, au-dessus du sol : l'arête N de (2,1) porte une échelle, un mur ferme
 *  l'ouest de (2,0). */
function plateauALEchelle(): Scene {
  const s = emptyScene('scene-test', 4, 4);
  s.layers[0].height = Array.from({ length: 16 }, (_, i) => (i === 2 || i === 3 ? 4 : 0));
  s.walls = [{ x: 2, y: 1, side: 'N', climb: { kind: 'ladder' } }, { x: 1, y: 0, side: 'E' }];
  return s;
}
const SAUTER = t('arete.sauterEnBas', { m: 4 });
const DESCENDRE = t('arete.descendreEnEscalade');
const DESCENDRE_AU_TOUR = t('arete.echelle', { geste: t('arete.descendreEnEscalade'), gravis: 0, reste: 4 });
const PIED = { x: 2, y: 1, z: 0 };

describe('le haut d’une échelle : la chute à dessein ET la descente en escalade, deux gestes (#6634)', () => {
  it('combat : le mobile du tour reçoit les deux gestes de l’arête, chacun son argument', () => {
    banc = ouvrirLeBanc();
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    g().lancerLaScene(testScene());
    g().lancerLeCombat('enc-mutants');
    g().fenetreValider('debutDuRound');
    const scene = plateauALEchelle();
    const b = g().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    b.combatants.filter((c) => c.camp === 'ennemis').forEach((e) => (e.dead = true));
    H.engagedWith = [];
    placeCombatant(H, scene, { x: 2, y: 0, z: 0 });
    banc.setState({ scene, journal: [], refus: null });
    donnerUnTourNeuf(banc, H.id, { movedPreAction: false, reachable: new Map(), preview: null });
    const arete = { de: H.pos, vers: PIED };
    expect(gestesDuMobileDuTour(g()).filter((x) => x.libelle === SAUTER || x.libelle === DESCENDRE_AU_TOUR)).toEqual([
      { libelle: SAUTER, gestes: [{ verbe: 'franchirLArete', args: [PIED, 'chute'] }], arete },
      { libelle: DESCENDRE_AU_TOUR, gestes: [{ verbe: 'franchirLArete', args: [PIED, 'escalade'] }], arete },
    ]);
  });

  it('exploration : depuis la case du groupe, puis depuis une case à rejoindre', () => {
    banc = ouvrirLeBanc();
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })], battle: null, journal: [] });
    g().lancerLaScene(plateauALEchelle());
    const gestesDeLEchelle = () => gestesDExploration(g()).filter((x) => x.gestes.some((y) => y.verbe === 'franchirLArete' && (y.args[0] as { y: number }).y === PIED.y && (y.args[0] as { x: number }).x === PIED.x));

    banc.setState({ partyPos: { x: 2, y: 0, z: 0 } });
    expect(gestesDeLEchelle()).toEqual([
      { libelle: SAUTER, gestes: [{ verbe: 'franchirLArete', args: [PIED, 'chute'] }] },
      { libelle: DESCENDRE, gestes: [{ verbe: 'franchirLArete', args: [PIED, 'escalade'] }] },
    ]);

    banc.setState({ partyPos: { x: 3, y: 0, z: 0 } });
    const rejoindre = { verbe: 'cliquerLaCase', args: [{ x: 2, y: 0, z: 0 }] };
    expect(gestesDeLEchelle()).toEqual([
      { libelle: t('exploration.ailleurs', { geste: SAUTER, x: 2, y: 0 }), gestes: [rejoindre, { verbe: 'franchirLArete', args: [PIED, 'chute'] }] },
      { libelle: t('exploration.ailleurs', { geste: DESCENDRE, x: 2, y: 0 }), gestes: [rejoindre, { verbe: 'franchirLArete', args: [PIED, 'escalade'] }] },
    ]);
  });
});
