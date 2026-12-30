import { elanFixe } from '../../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { chooseEnemyAction } from './ai';
import { EnemyTurnInput } from './ai/contrat';
import { emptyScene } from './scene';
import type { Combatant, Weapon } from '../../engine/types';
import { psychologies, traits } from '../../data';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { poserLeDataset } from '../../data/datasetDeTest.testkit';
import { ciblePsy } from '../../engine/psych/ciblage';
import { blessuresDeBase, blessuresSurLeProfil } from '../../engine/combattantDeTest.testkit';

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

describe('Frénésie/Haine IA — contrainte de cible (LDB 21, P3)', () => {
  it('Haine active : vise un membre du groupe haï (pas le plus faible hors groupe)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { psychState: [{ type: 'haine', cible: ciblePsy.groupe('elfe'), active: true }] });
    const hated = mk('hated', 'groupe', { x: 5, y: 6 }, { wounds: blessuresDeBase(10), groups: ['elfe'] }); // costaud mais haï
    const weak = mk('weak', 'groupe', { x: 5, y: 4 }, { wounds: blessuresDeBase(10, 1), groups: ['humain'] }); // faible mais non haï
    const action = chooseEnemyAction(input(e, [hated, weak]));
    const tid = (action as { targetId?: string; thenTargetId?: string }).targetId ?? (action as { thenTargetId?: string }).thenTargetId;
    expect(tid).toBe('hated');
  });

  it('Animosité active mais aucun membre du groupe visible → ciblage normal (le plus faible)', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { psychState: [{ type: 'animosite', cible: ciblePsy.groupe('elfe'), active: true }] });
    const weak = mk('weak', 'groupe', { x: 5, y: 6 }, { wounds: blessuresDeBase(10, 1), groups: ['humain'] });
    const tough = mk('tough', 'groupe', { x: 5, y: 4 }, { wounds: blessuresDeBase(10), groups: ['humain'] });
    const action = chooseEnemyAction(input(e, [weak, tough]));
    const tid = (action as { targetId?: string; thenTargetId?: string }).targetId ?? (action as { thenTargetId?: string }).thenTargetId;
    expect(tid).toBe('weak'); // pas de groupe haï présent → comportement habituel
  });

  /** Q10 A, #3045 : « la pulsion vise les membres » — le vivier lit l'APPARTENANCE, pas la vue perçue. */
  const traitAGroupe = traits.find((t) => t.capabilities?.grantGroups?.length);
  const groupe = traitAGroupe?.capabilities?.grantGroups?.[0] ?? '';
  const cible = (tid: ReturnType<typeof chooseEnemyAction>) =>
    (tid as { targetId?: string; thenTargetId?: string }).targetId ?? (tid as { thenTargetId?: string }).thenTargetId;

  it('vivier par appartenance : un membre dont le Groupe est DISSIMULÉ reste visé (#3045)', () => {
    expect(traitAGroupe).toBeDefined();
    const pulsion = psychologies.find((p) => p.attackDR?.vs === 'group');
    expect(pulsion).toBeDefined();
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { psychState: [{ type: pulsion!.id, cible: ciblePsy.groupe(groupe), active: true }] });
    const membre = mk('membre', 'groupe', { x: 5, y: 6 }, { traits: [{ id: traitAGroupe!.id, hidden: true }] });
    const faible = mk('faible', 'groupe', { x: 5, y: 4 }, { wounds: blessuresDeBase(10, 1) });
    expect(cible(chooseEnemyAction(input(e, [membre, faible])))).toBe('membre');
  });

  it('le vivier ne se restreint que pour une affliction dont la donnée vise le groupe (`attackDR.vs`)', () => {
    const autre = psychologies.find((p) => p.targets && p.attackDR?.vs !== 'group');
    expect(autre).toBeDefined();
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { psychState: [{ type: autre!.id, cible: ciblePsy.groupe(groupe), active: true }] });
    const membre = mk('membre', 'groupe', { x: 5, y: 6 }, { traits: [{ id: traitAGroupe!.id }] });
    const faible = mk('faible', 'groupe', { x: 5, y: 4 }, { wounds: blessuresDeBase(10, 1) });
    expect(cible(chooseEnemyAction(input(e, [membre, faible])))).toBe('faible');
  });
});

describe('Les proies qu’une fiche préfère (LSS 55 l.45)', () => {
  poserLeDataset('creatures', (livre) => [...livre, { ...livre.find((c) => c.id === 'loup')!, id: 'friand-d-elfes', proies: ['elfe'] }] as never);
  const visee = (creatureId: string, ...heroes: Combatant[]) => {
    const a = chooseEnemyAction(input(mk('e', 'ennemis', { x: 5, y: 5 }, { creatureId }), heroes, { catalogue: catalogueDuProcessus() })) as { targetId?: string; thenTargetId?: string };
    return a.targetId ?? a.thenTargetId;
  };
  const faible = mk('faible', 'groupe', { x: 5, y: 4 }, { wounds: blessuresDeBase(10, 1), groups: ['humain'] });
  const elfe = mk('elfe', 'groupe', { x: 5, y: 6 }, { groups: ['elfe'] });

  it('une créature fictive choisit sa proie par sa seule fiche, et attaque les autres quand elle n’en a pas', () => {
    expect([visee('friand-d-elfes', faible, elfe), visee('loup', faible, elfe), visee('friand-d-elfes', faible)]).toEqual(['elfe', 'faible', 'faible']);
  });

  it('la Haine passe avant elles', () => {
    const e = mk('e', 'ennemis', { x: 5, y: 5 }, { creatureId: 'friand-d-elfes', psychState: [{ type: 'haine', cible: ciblePsy.groupe('humain'), active: true }] });
    expect(chooseEnemyAction(input(e, [faible, elfe], { catalogue: catalogueDuProcessus() }))).toMatchObject({ targetId: 'faible' });
  });
});
