import { poserLesBlessures } from '../engine/characteristics';
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { hasCondition } from '../engine/conditions';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import type { Terrain } from '../data/schemas/defs-scenes/scene';
import { testScene } from '../scenes/test-fixture';
import { seedBattleRng } from './battleRng';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { draineCascade } from './cascade.testkit';
import { subirLeCritiqueDeStructure } from './critiqueDeStructure.testkit';
import { couvertDArete } from './monde/lineOfSight';
import type { Scene } from './monde/scene';
import { spawnEnemy } from './monde/spawn';
import { garanti } from '../lib/garanti';
import { cranDeCouvertEnMoins } from '../engine/cover';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Le mur est de (2,2) sous un chemin de ronde à 4 m ; un héros est dessus, un autre derrière, l'assaillant en face. */
const A = { x: 2, y: 2, side: 'E' as const };
const DESSUS = { x: 2, y: 2, z: 1 }, DERRIERE = { x: 2, y: 2 }, EN_FACE = { x: 6, y: 2 };

function siege(structure = 'mur-de-chateau', pieces: string[] = []) {
  const scene: Scene = structuredClone(testScene());
  const n = scene.dimensions.w * scene.dimensions.h;
  scene.walls = [{ x: A.x, y: A.y, side: A.side, structure }];
  scene.layers = [...scene.layers, { z: 1, tiles: new Array<Terrain>(n).fill('herbe'), height: new Array<number>(n).fill(4) }];
  banc.getState().ensemencerLeTirage(1);
  banc.setState({ party: [1, 2].map((seed) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${seed}`, seed })) });
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = garanti(banc.getState().battle, 'siege', 'combat');
  const [dessus, derriere] = b.combatants.filter((c) => c.camp === 'groupe');
  const [assaillant, ...loin] = b.combatants.filter((c) => c.camp === 'ennemis');
  Object.assign(dessus, { pos: { ...DESSUS } });
  Object.assign(derriere, { pos: { ...DERRIERE } });
  Object.assign(assaillant, { pos: { ...EN_FACE } });
  loin.forEach((c, i) => Object.assign(c, { pos: { x: 12, y: 8 + i } }));
  for (const c of [dessus, derriere]) Object.assign(c, { items: [], armour: {}, characteristics: { ...c.characteristics, endurance: 30 } });
  const engins = pieces.map((engin, i) => spawnEnemy({ engin }, `piece-${i}`, { ...DESSUS }, sourceDeLaGraine, { postes: [{ engin: { id: engin }, crewIds: [] }] }));
  banc.setState({ battle: { ...b, combatants: [...b.combatants, ...engins] } });
  const S = garanti(b.combatants.find((c) => c.bodyShape === 'structure'), 'siege', 'Structure');
  return { S, dessus: dessus.id, derriere: derriere.id, assaillant: assaillant.id };
}

const en = (id: string): Combatant => garanti(banc.getState().battle?.combatants.find((c) => c.id === id), id, 'combattant');
const perdues = (id: string): number => en(id).wounds.max - en(id).wounds.current;

/** La rangée au dé `de`, puis chaque dé qu'elle ouvre à `suite`. */
function critique(S: Combatant, de: number, assaillant: string, suite: number): void {
  subirLeCritiqueDeStructure(banc, S, de, { auteurId: assaillant });
  draineCascade(banc.getState, 30, () => suite);
}

const couvertDe = (id: string, assaillant: string) =>
  couvertDArete(garanti(banc.getState().scene, id, 'scène'), en(assaillant) as never, en(id) as never, (mur) => mur, banc.getState().catalogue);

describe('Critique de Structure : ce qu’il fait à qui s’y tient ou s’y abrite (AA 77 l.26-35)', () => {
  it('Ébréchée : un seul des deux, au hasard, reçoit le Bonus d’Endurance de la Structure en Dégâts', () => {
    const atteints = Array.from({ length: 8 }, (_, graine) => {
      const s = siege();
      seedBattleRng(graine);
      critique(s.S, 10, s.assaillant, 1);
      return [perdues(s.dessus), perdues(s.derriere)].join(' ');
    });
    expect([...new Set(atteints)].sort()).toEqual(['0 3', '3 0']);
  });

  it.each([[40, 'surpris'], [65, 'a-terre']])('la rangée au dé %i ne laisse %s que celui qui est dessus et rate son Athlétisme', (rangee, etat) => {
    const s = siege();
    critique(s.S, rangee, s.assaillant, 99);
    expect([hasCondition(en(s.dessus), etat), hasCondition(en(s.derriere), etat)]).toEqual([true, false]);
  });

  it('Secouée : l’Athlétisme réussi évite l’État', () => {
    const s = siege();
    critique(s.S, 40, s.assaillant, 1);
    expect(hasCondition(en(s.dessus), 'surpris')).toBe(false);
  });

  it('Percée : le couvert perd un cran à chaque fois ; Enfoncée : il n’en reste rien', () => {
    const s = siege();
    const entier = couvertDe(s.derriere, s.assaillant);
    critique(s.S, 55, s.assaillant, 1);
    expect(couvertDe(s.derriere, s.assaillant)).toBe(cranDeCouvertEnMoins(entier));
    critique(s.S, 55, s.assaillant, 1);
    expect(couvertDe(s.derriere, s.assaillant)).toBe(cranDeCouvertEnMoins(cranDeCouvertEnMoins(entier)));
    critique(s.S, 93, s.assaillant, 1);
    expect(couvertDe(s.derriere, s.assaillant)).toBe('none');
    expect([perdues(s.dessus), perdues(s.derriere)]).toEqual([3, 0]);
  });

  it('Pluie d’échardes : tous deux reçoivent les débris', () => {
    const s = siege();
    critique(s.S, 75, s.assaillant, 1);
    expect([perdues(s.dessus), perdues(s.derriere)]).toEqual([3, 3]);
  });

  it.each([{ jet: 99, z: 0, metres: [4] }, { jet: 1, z: 1, metres: [] as number[] }])('Effondrement partiel : au jet $jet, la chute se mesure jusqu’au sol ($metres)', ({ jet, z, metres }) => {
    const s = siege();
    const avant = banc.getState().battle!.log.length;
    subirLeCritiqueDeStructure(banc, s.S, 85, { auteurId: s.assaillant });
    draineCascade(banc.getState, 30, (e) => (e.kind === 'operationsDe' || e.de ? 1 : jet));
    expect(en(s.dessus).pos?.z ?? 0).toBe(z);
    expect(faitsDe(banc.getState().battle!.log.slice(avant).map((l) => l.entree)).flatMap((f) => (f.genre === 'chute' ? [f.valeur] : []))).toEqual(metres);
  });

  it('Effondrement partiel : la pièce plus lourde que la moitié de la Limite tombe hors service, la plus légère reste', () => {
    const s = siege('mur-a-ossature-en-bois', ['canon-petit', 'pierrier']);
    const enc = (id: string) => en(id).postes![0].item.enc;
    expect([enc('piece-0') > 15, enc('piece-1') > 15]).toEqual([true, false]);
    critique(s.S, 85, s.assaillant, 1);
    expect(['piece-0', 'piece-1'].map((id) => [en(id).pos?.z ?? 0, !!en(id).postes![0].horsService])).toEqual([[0, true], [1, false]]);
  });

  it('Effondrement : qui est derrière reçoit les débris, qui est dessus les Blessures restantes et sa chute au Test raté, les pièces tombent', () => {
    const s = siege('mur-de-pierre-aa', ['baliste']);
    poserLesBlessures(s.S, { ...s.S.wounds, current: 10 });
    subirLeCritiqueDeStructure(banc, s.S, 97, { auteurId: s.assaillant });
    draineCascade(banc.getState, 30, () => 1);
    expect([perdues(s.derriere), perdues(s.dessus), en(s.dessus).pos?.z ?? 0]).toEqual([3, 7, 0]);
    expect([en('piece-0').pos?.z ?? 0, en('piece-0').postes![0].horsService]).toEqual([0, true]);
    expect(banc.getState().battle!.combatants.some((c) => c.id === s.S.id)).toBe(false);
  });
});
