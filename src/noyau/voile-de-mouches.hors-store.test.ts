/**
 * Voile de mouches (LRCC 23 l.399-409) : aura mobile du lanceur (op `aura`) et malus aux tirs qui le visent (op
 * `incomingAttackMod`), lancés par le flux d'incantation réel (`castSpell`, `forcerLaReussite`).
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { combatTestPenalty } from '../engine/porteeDUnTest';
import { pendingPlusExtensions } from '../engine/conditions';
import { advanceTurn } from './combat/passageDuTour';
import { seedBattleRng } from './battleRng';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { dissipateSpell } from '../engine/dispel';
import { actorIn } from './monde/combatants';
import { sceneMetresPerTile } from '../geometry/grid';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

const NET_SOLO = { mode: 'local' as const, mySeat: 0, gmSeat: undefined, ownership: {} };
const lire = (id: string) => actorIn(banc.getState(), id)!;
const malus = (id: string) => combatTestPenalty(lire(id));

/** Lanceur W (Bonus de FM 4) en (10,10), allié A et ennemi E au contact de la nuée, ennemi F hors de portée à l'ouest. */
function terrain() {
  const wiz = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
  const ally = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 13 });
  banc.setState({ party: [wiz, ally] });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  const b = banc.getState().battle!;
  const W = b.combatants.find((c) => c.camp === 'groupe' && c.label === 'W')!;
  const A = b.combatants.find((c) => c.camp === 'groupe' && c.label === 'A')!;
  const [E, F, ...reste] = b.combatants.filter((c) => c.camp === 'ennemis');
  reste.forEach((e) => (e.dead = true));
  const caseM = sceneMetresPerTile(banc.getState().scene);
  const cases = (m: number) => Math.floor(m / caseM);
  W.characteristics['force-mentale'] = 40;
  W.pos = { x: 10, y: 10 };
  A.pos = { x: 10 + cases(4), y: 10 };
  E.pos = { x: 10, y: 10 + cases(4) };
  F.pos = { x: 10 - cases(4) - 3, y: 10 };
  banc.setState({ net: { ...banc.getState().net, ...NET_SOLO }, pendingCascade: null, pendingLogQueue: [] });
  donnerUnTourNeuf(banc, W.id, { movedPreAction: false });
  applyEffects(banc.getState, banc.setState, [{ type: 'castSpell', caster: { kind: 'entite', entityId: { id: W.id } }, spell: { id: 'nuee-de-mouches' }, target: { kind: 'entite', entityId: { id: W.id } }, mode: 'forcerLaReussite' }]);
  return { W: W.id, A: A.id, E: E.id, F: F.id, caseM };
}

/** Les malus de tir « Voile de mouches » que subit un tir de `tireur` contre `cible`. */
const lignesDeTirSur = (cible: string, tireur: string) => () => {
  const t = lire(tireur);
  return attackModifiers(t, lire(cible), t.weapons[0]!, { kind: 'distance' }).mods.filter((l) => l.label === 'Voile de mouches');
};

/** Fins de Round réelles jusqu'à l'échéance de la durée « + » (LDB 47 l.309) : le sort de `W` attend son offre. */
function jusquAuGel(W: string) {
  for (let round = 0; round < 4 && !banc.getState().pendingCascade; round++) {
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.length - 1 } });
    advanceTurn(banc.getState, banc.setState);
    if (!banc.getState().pendingCascade) banc.getState().fenetreValider('debutDuRound');
  }
  expect(pendingPlusExtensions(lire(W)).map((o) => o.sourceSpellId)).toEqual(['nuee-de-mouches']);
}

const etapesDuSort = (kind: string, W: string) => banc.getState().pendingCascade!.participants.filter((s) => s.kind === kind && s.actorId === W);

describe('Voile de mouches — aura mobile du lanceur (LRCC 23 l.409)', () => {
  it('dès le lancer : allié et ennemi au contact de la nuée à −20 aux Tests, le lanceur épargné, hors de portée rien', () => {
    const { W, A, E, F } = terrain();
    expect(malus(A)).toBe(-20);
    expect(malus(E)).toBe(-20);
    expect(malus(W)).toBe(0);
    expect(malus(F)).toBe(0);
  });

  it('un tir contre le lanceur subit −20, une attaque de mêlée non ; dans la nuée, le tireur cumule les deux malus', () => {
    const { W, E, F } = terrain();
    const lignes = (id: string, kind: 'melee' | 'distance') => {
      const tireur = lire(id);
      return attackModifiers(tireur, lire(W), tireur.weapons[0]!, { kind }).mods.filter((l) => l.label === 'Voile de mouches').map((l) => l.value);
    };
    expect(lignes(F, 'distance')).toEqual([-20]);
    expect(lignes(F, 'melee')).toEqual([]);
    expect(lignes(E, 'distance')).toEqual([-20, -20]);
  });

  it('l’essaim se déplace avec le lanceur : qui sort de la nuée est libéré, qui y entre est frappé', () => {
    const { W, A, E, F } = terrain();
    banc.getState().cliquerLaCase({ x: 7, y: 10 }, undefined, { confirm: true });
    expect(lire(W).pos).toMatchObject({ x: 7, y: 10 });
    expect(malus(A)).toBe(0);
    expect(malus(E)).toBe(0);
    expect(malus(F)).toBe(-20);
  });

  it('à la fin du sort, aura et malus de tir disparaissent', () => {
    const { W, A, E, F } = terrain();
    const battle = banc.getState().battle!;
    dissipateSpell(battle.combatants, 'nuee-de-mouches', W, []);
    banc.setState({ battle: { ...battle } });
    expect(malus(A)).toBe(0);
    expect(malus(E)).toBe(0);
    const tireur = lire(F);
    expect(attackModifiers(tireur, lire(W), tireur.weapons[0]!, { kind: 'distance' }).mods.filter((l) => l.label === 'Voile de mouches')).toEqual([]);
  });

  it('aux fins de Round réelles, la durée « + » échue gèle l’aura ; le renoncement la lève', () => {
    const { W, A, E, F } = terrain();
    const lignesDeTir = lignesDeTirSur(W, F);
    jusquAuGel(W);
    expect([malus(A), malus(E)]).toEqual([-20, -20]);
    expect(lignesDeTir()).toHaveLength(1);

    const choix = etapesDuSort('sortProlongeChoix', W)[0]!;
    banc.getState().jetRegler('cascade', 'choix', 'non', choix.id);
    banc.getState().jetValider('cascade');
    expect([malus(A), malus(E)]).toEqual([0, 0]);
    expect(lignesDeTir()).toEqual([]);
  });

  it('la prolongation est UNE offre pour le sort : un choix, un Test, et l’aura comme le malus de tir durent un Round de plus', () => {
    const { W, A, E, F } = terrain();
    lire(W).characteristics['force-mentale'] = 95;
    jusquAuGel(W);
    const effetsGeles = lire(W).activeEffects!.filter((e) => e.awaitingExtension).length;
    expect(effetsGeles, 'prémisse : le sort a posé plusieurs effets').toBeGreaterThan(1);
    expect(etapesDuSort('sortProlongeChoix', W)).toHaveLength(1);

    banc.getState().jetRegler('cascade', 'choix', 'oui', etapesDuSort('sortProlongeChoix', W)[0]!.id);
    banc.getState().jetValider('cascade');
    const tests = etapesDuSort('sortProlongeTest', W);
    expect(tests).toHaveLength(1);
    seedBattleRng(5);
    banc.getState().jetLancer('cascade', tests[0]!.id);
    banc.getState().jetValider('cascade');

    expect(pendingPlusExtensions(lire(W))).toEqual([]);
    expect(lire(W).activeEffects!.filter((e) => e.sourceSpellId === 'nuee-de-mouches').map((e) => e.duration)).toEqual(
      Array.from({ length: effetsGeles }, () => ({ scale: 'rounds', left: 1 })),
    );
    expect([malus(A), malus(E)]).toEqual([-20, -20]);
    expect(lignesDeTirSur(W, F)()).toHaveLength(1);
  });
});
