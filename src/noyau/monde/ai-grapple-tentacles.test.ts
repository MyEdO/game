import { projeterLesEtats } from '../../engine/conditions';
import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import { EnemyTurnInput } from './ai/contrat';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { emptyScene } from './sceneNeuve';

// IA — Tentacules (LDB 85 l.405) : « vous pouvez utiliser une Action d'Attaque GRATUITE pour résoudre
// l'Empoignade AU LIEU de l'Action de la créature ». Une créature qui TIENT une Empoignade par un TENTACULE
// n'est donc PAS verrouillée sur la lutte (contrairement au verrou générique LOT B) : le tentacule tient
// pendant que le corps garde son Action normale. La Langue préhensile (p.340) n'a PAS cette dérogation
// (« voir page 163 ») → elle est VERROUILLÉE comme tout grappleur (LOT B). Décision PURE.

const MELEE: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };

function mk(id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp, pos,
    wounds: blessuresDeBase(10), weapons: [MELEE], characteristics: {} as never,
    advantage: elanFixe(0), conditions: [], armour: {} as never, skills: [], talents: [], movement: 4,
    ...opts,
  }) as Combatant;
}
const scene = emptyScene('scene-test', 12, 12);
function input(enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput {
  return { enemy, heroes, scene, env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra };
}

/** Empoigné (côté tenant) : `grapplingWith` + État *Empêtré* (posés ensemble, LDB 14 l.157). */
function holds(e: Combatant, hId: string): void {
  e.grapplingWith = [hId];
  projeterLesEtats(e, [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: hId } }] }]);
}

describe('IA — Tentacules/Langue : l’Empoignade tenue ne VERROUILLE pas la créature (LDB 85 l.405/213)', () => {
  it('prise tenue par un Tentacule → action NORMALE (pas { grapple }) : le membre tient pendant que le corps agit', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { traits: [{ id: 'tentacules', value: 9, count: 2 }] });
    holds(e, 'h');
    e.prisesParMembre = { h: 'tentacules' };
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)}); // adjacent → la créature attaque normalement
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a.kind).not.toBe('empoignade'); // PAS verrouillée sur la lutte
    expect(a.kind).not.toBe('liberation'); // ni reléguée à « se libérer » : elle prend une vraie Action
  });

  it('porteur de Tentacules qui tient sa prise d’autre chose qu’un tentacule → VERROUILLÉ sur le Test opposé', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { traits: [{ id: 'tentacules', value: 9, count: 2 }] });
    holds(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)});
    expect(chooseEnemyAction(input(e, [h], { movement: 0 }))).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'test' });
  });

  it('Langue préhensile + grapplingWith → VERROUILLÉE sur le Test opposé (pas de dérogation p.343, règle générale p.163)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { traits: [{ id: 'langue-prehensile', value: 9 }] });
    holds(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)});
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'test' }); // Langue = grappleur ordinaire, LOT B
  });

  it('contraste : SANS trait tentacule/langue, l’Empoigné reste VERROUILLÉ sur le Test opposé (LOT B inchangé)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 });
    holds(e, 'h');
    const h = mk('h', 'groupe', { x: 5, y: 6 }, { advantage: elanFixe(0)});
    const a = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(a).toEqual({ kind: 'empoignade', targetId: 'h', resolution: 'test' });
  });
});
