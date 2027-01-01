import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import { EnemyTurnInput } from './ai/contrat';
import { EMPTY_FLOW } from '../../engine/flowCore';
import { gestesDesEffets } from '../../engine/gesteOffert';
import type { Combatant, Weapon } from '../../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { emptyScene } from './sceneNeuve';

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

describe('IA — auto-récupération d’État (LDB 16 l.66/l.84)', () => {
  it('En flammes + frénétique : ignore le feu et attaque (Frénésie)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { conditions: [{ id: 'en-flammes', value: 1 }], psychState: [{ type: 'frenesie' }] });
    const h = mk('h', 'groupe', { x: 5, y: 6 });
    const action = chooseEnemyAction(input(e, [h]));
    expect(action.kind).toBe('melee');
  });

  it('En flammes + Immunité (Feu) : rien à éteindre, il attaque (LDB 85 l.174)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { conditions: [{ id: 'en-flammes', value: 1 }], traits: [{ id: 'immunite', arg: 'feu' }] });
    const h = mk('h', 'groupe', { x: 5, y: 6 });
    const action = chooseEnemyAction(input(e, [h]));
    expect(action.kind).toBe('melee');
  });

  const acide = { label: 'Acide', bonus: 0, duration: { scale: 'rounds', left: 9 }, source: { kind: 'sort', id: 'inscription' }, gesteOffert: { flow: EMPTY_FLOW } } as never;
  it('l’acide sur l’armure s’enlève faute de mieux, jamais au lieu d’une attaque, ni si la porte le refuse (VDM 33 l.165)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { activeEffects: [acide] });
    const loin = mk('h', 'groupe', { x: 9, y: 9 }), contact = mk('h', 'groupe', { x: 5, y: 6 });
    const joue = (h: Combatant, plus: Partial<EnemyTurnInput> = {}) => chooseEnemyAction(input(e, [h], { movement: 0, gestesOfferts: [{ gesteId: 'spells/inscription' }], ...plus }));
    expect(joue(loin)).toEqual({ kind: 'gesteOffert', gesteId: 'spells/inscription' });
    expect(joue(contact).kind).toBe('melee');
    expect([joue(loin, { sansAction: true }).kind, joue(loin, { gestesOfferts: [] }).kind]).toEqual(['fin', 'fin']);
  });

  it.each([['sort', 'gesteOffert'], ['talent', 'fin']])('un geste offert par un %s à choix : l’IA l’estime à l’option que le jeu prendra', (kind, attendu) => {
    const soigne = (amount: number) => ({ label: `${amount}`, flow: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'heal', amount }] } } });
    const flow = { kind: 'choix', options: [{ label: 'rien', flow: EMPTY_FLOW }, soigne(1), soigne(4)] };
    const geste = { label: 'Geste', bonus: 0, duration: { scale: 'rounds', left: 9 }, source: { kind, id: 'inscription' }, gesteOffert: { flow } } as never;
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { activeEffects: [geste], wounds: blessuresDeBase(10, 2) });
    const gesteId = gestesDesEffets(e)[0].id;
    expect(chooseEnemyAction(input(e, [mk('h', 'groupe', { x: 9, y: 9 })], { movement: 0, gestesOfferts: [{ gesteId, cibleId: 'h' }] })).kind).toBe(attendu);
  });

  it('Empêtré mais cible déjà au contact : attaque (Empêtré ne bloque pas l’Action)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { conditions: [{ id: 'empetre', value: 1, pionsLies: [{ rang: 1, entrave: { sourceId: 'h' } }] }] });
    const h = mk('h', 'groupe', { x: 5, y: 6 }); // adjacent
    const action = chooseEnemyAction(input(e, [h], { movement: 0 }));
    expect(action.kind).toBe('melee');
  });
});
