/**
 * L'IA mesure sa cible comme la résolution (`distanceDeLAttaque`), empreinte et hauteur comprises ; l'arc d'une pièce se
 * juge vers le corps visé (#5872). LDB 15 l.12 ; LDB 14 l.173-185 ; MDG 57 l.45
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { MELEE, donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { buildAiInput } from './combat/vueIA';
import { distanceDeLAttaque, firedAttackBlock } from './combat/environnement';
import { arsenalDe, moyensDe, situationDe } from './monde/ai/montee';
import { distanceDe, fpDist } from './monde/ai/lecture';
import { dangerAt } from './monde/ai/valeurs';
import { placeCombatant } from './monde/spawn';
import { combattantDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 20, qualities: [], uid: 'arc' };

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
/** Un tireur ennemi face à `cible`, qu'une butte d'une case élève de `butte` mètres. */
const face = (cible: SurchargeDeCombattant, { armes = [ARC], butte = 0, autres = [] }: { armes?: Weapon[]; butte?: number; autres?: Combatant[] } = {}) => {
  const tireur = combattantDeTest({ id: 'tireur', camp: 'ennemis', pos: { x: 1, y: 10 }, weapons: armes });
  const grande = combattantDeTest({ id: 'grande', camp: 'groupe', pos: { x: 5, y: 2 }, weapons: [ARC], ...cible });
  poser(banc, [tireur, grande, ...autres], 'tireur');
  const scene = emptyScene('butte', 12, 12);
  if (butte) scene.layers[0].height = scene.layers[0].tiles.map((_, i) => (i === grande.pos!.y * 12 + grande.pos!.x ? butte : 0));
  banc.setState({ scene });
  placeCombatant(grande, scene, grande.pos!);
  donnerUnTourNeuf(banc, 'tireur');
  return { tireur, grande, ia: moyensDe(arsenalDe(situationDe(buildAiInput(tireur, banc.getState)))) };
};

describe('la distance de l’IA est celle de la résolution', () => {
  it.each([
    ['une coque de cinq cases de côté', { footprint: 5 }, 0, 4],
    ['un homme sur une butte, plus haut qu’il n’est loin', { pos: { x: 3, y: 8 } }, 24, 12],
  ] as const)('%s', (_, cible, butte, attendue) => {
    const { tireur, grande, ia } = face(cible, { butte });
    const mesure = (): number => distanceDeLAttaque(banc.getState(), tireur, grande, ARC);
    expect(mesure()).toBe(attendue);
    expect(fpDist(ia, grande)).toBe(attendue);
    const ailleurs = { x: 0, y: 7 };
    const vue = distanceDe(ia, ailleurs, grande);
    tireur.pos = ailleurs;
    expect(vue).toBe(mesure());
  });
});

const ARC_COURT: Weapon = { ...ARC, range: 4 };

it('l’IA craint le tir d’un grand corps à portée, l’ancre au-delà', () => {
  const crainte = (footprint: number): number => dangerAt(face({ pos: { x: 1, y: 1 }, footprint, weapons: [ARC_COURT] }).ia, { x: 1, y: 10 });
  expect(crainte(1)).toBe(0);
  expect(crainte(5)).toBeGreaterThan(0);
});

it.each([['proue', null], ['babord', { motif: 'tirHorsArc' }]] as const)('la pièce de %s tire sur le corps d’une grande coque droit devant, l’ancre par le travers', (mountSide, attendu) => {
  const piece: Weapon = { ...ARC, uid: 'piece', range: 75, mountSide };
  const canonnier = combattantDeTest({ id: 'canonnier', camp: 'groupe', pos: { x: 5, y: 8 }, weapons: [piece] });
  const support = combattantDeTest({ id: 'support', camp: 'groupe', pos: { x: 5, y: 8 }, weapons: [], crewIds: ['canonnier'] });
  const { tireur } = face({}, { armes: [MELEE], autres: [canonnier, support] });
  Object.assign(tireur, { pos: { x: 1, y: 1 }, footprint: 5 });
  banc.setState({ facing: { support: 'N' } });
  expect(firedAttackBlock(banc.getState, canonnier, tireur, 'piece')).toEqual(attendu && expect.objectContaining(attendu));
});
