/**
 * TIR AMI d'une ZdE (retour playtest 2026-06-27 : « pour tuer 2 adversaires, le perso a lancé un sort de
 * zone qui a mis KO 3 alliés »). Une ZdE indiscriminée pleut sur TOUS dans le rayon ; l'IA doit évaluer le
 * mal fait aux ALLIÉS couverts (dégâts ET ÉTATS) et NE PAS s'auto-nuke. Le bug : l'ancien calcul ne comptait
 * que les DÉGÂTS → une ZdE de CONTRÔLE (qui « KO » par un État) n'avait aucune pénalité d'ami.
 */
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import type { EnemyTurnInput, CastableSpell } from './ai/contrat';
import { spellTargetHarm } from './valeurDUneManoeuvre';
import type { Combatant } from '../../engine/types';
import type { SpellData } from '../../data';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { idDeFixture } from '../../data/idDeFixture.testkit';
import { emptyScene } from './sceneNeuve';

// Sort de ZONE de CONTRÔLE (sonne tous les couverts) — ZÉRO dégât : tout le « mal » passe par l'État.
const SONNE_AOE: SpellData = {
  id: idDeFixture('spell', 'nuee-etourdissante'), type: 'spells', label: 'Nuée étourdissante', ecole: 'sort', subType: null, famille: 'arcane', cn: 0,
  range: null, target: null, duration: null, desc: '', source: { book: 'LDB', page: 0 },
  effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'sonne' } }] } }] },
};

const castable = (): CastableSpell => ({ id: SONNE_AOE.id, data: SONNE_AOE, range: 20, shape: { area: { kind: 'disque', rayon: 3 } }, landProb: () => 1, focusState: 'none' });
const scene = emptyScene('scene-test', 20, 20);
const PROFIL = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, agilite: 30, initiative: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as const;
function mk(id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }): Combatant {
  const c = combattantDeTest({ id, label: id, camp, pos, wounds: blessuresDeBase(12), characteristics: PROFIL,
    items: [{ ...itemFromTrappingById('epee', idsDeTest)!, equipped: true }] });
  recomputeLoadout(c);
  return c;
}
function input(enemy: Combatant, heroes: Combatant[], squad: Combatant[]): EnemyTurnInput {
  return { enemy, heroes, scene, env: { blocked: new Set([...heroes, ...squad].map((c) => `${c.pos!.x},${c.pos!.y}`)) }, movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [castable()], squad };
}

describe('IA — tir ami d’une ZdE de contrôle', () => {
  it('spellTargetHarm compte l’ÉTAT infligé (pas seulement les dégâts) : > 0 pour une ZdE de contrôle', () => {
    const caster = mk('c', 'ennemis', { x: 0, y: 0 });
    const target = mk('t', 'groupe', { x: 1, y: 0 });
    expect(spellTargetHarm(caster, target, SONNE_AOE)).toBeGreaterThan(0); // l'étourdissement pèse
  });

  it('NE lance PAS la ZdE si elle prend plus d’alliés que d’ennemis (auto-nuke évité)', () => {
    const caster = mk('e', 'ennemis', { x: 5, y: 5 });
    const foe = mk('h', 'groupe', { x: 10, y: 10 });           // 1 ennemi
    const a1 = mk('a1', 'ennemis', { x: 10, y: 9 });           // 2 alliés DANS le rayon de l'unique centre (la cible)
    const a2 = mk('a2', 'ennemis', { x: 9, y: 10 });
    const action = chooseEnemyAction(input(caster, [foe], [a1, a2]));
    expect(action.kind).not.toBe('incantationDeZone'); // 1 ennemi vs 2 alliés sonnés → net < 0 → pas de ZdE
  });

  it('lance la ZdE quand elle ne touche QUE des ennemis (aucun allié dans le rayon)', () => {
    const caster = mk('e', 'ennemis', { x: 5, y: 5 });
    const f1 = mk('h1', 'groupe', { x: 10, y: 10 });
    const f2 = mk('h2', 'groupe', { x: 10, y: 11 });           // 2 ennemis groupés, alliés ailleurs
    const ally = mk('a', 'ennemis', { x: 5, y: 6 });            // allié LOIN du rayon
    const action = chooseEnemyAction(input(caster, [f1, f2], [ally]));
    expect(action.kind).toBe('incantationDeZone');
  });
});
