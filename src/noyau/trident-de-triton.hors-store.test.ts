import { describe, it, expect, beforeEach } from 'vitest';
import type { Combatant, Weapon } from '../engine/types';
import { toucheAuJetPose } from '../engine/toucheResolue';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { buildActorView } from '../engine/actorView';
import { evalCondition } from '../engine/conditionsDuFlux';
import { stacks } from '../engine/pionsDEtat';
import { effectiveMovement } from '../engine/encumbrance';
import { totalEncumbrance } from '../engine/items/charge';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { seedBattleRng } from './battleRng';
import { applyAttackResult } from './combat/toucheDuCoup';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { critiquesDeNavireDe, jetDe } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Naufrageuse du Trident de Triton par la chaîne d'attaque réelle (`applyAttackResult`) : MDG 91 l.50 ;
 * arbitrage du 2026-11-15, #4202 ; MDG 68 l.20. Un seul coup : sans Assaut féroce, LDB 10 l.78.
 */
const triton = (): Combatant => {
  const t = spawnEnemy({ ref: 'triton' }, 'tri', { x: 5, y: 5 }, sourceDeLaGraine);
  t.label = 'Triton';
  t.talents = (t.talents ?? []).filter((x) => x.talentId !== 'assaut-feroce');
  return t;
};
const trident = (t: Combatant): Weapon => t.weapons!.find((w) => w.trappingId === 'trident-de-triton')!;
/** Une cogue à Endurance 1 : ses Tests d'Endurance échouent hors réussite automatique. */
const cogue = (): Combatant => {
  const c = spawnEnemy({ vehicule: 'cogue' }, 'nav', { x: 6, y: 5 }, sourceDeLaGraine);
  c.characteristics.endurance = 1;
  return c;
};
const humain = (id: string, label: string): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: 2 });
  h.id = id; h.camp = 'ennemis'; h.pos = { x: 6, y: 6 };
  return h;
};
const poser = (combatants: Combatant[]): void => {
  banc.setState({
    battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] } as never,
    party: combatants.filter((c) => c.camp === 'groupe'), scene: emptyScene('scene-test', 20, 20), travelPlan: null, facing: {}, vessel: null,
    journal: [], pendingCascade: null, suspendedCascades: [], pendingFateSave: null,
  } as never);
};
/** CC réussi, DR 2 : 43 sans double, 44 en double (Coup Critique, LDB 13). */
const jet = (roll: number) => ({ label: 'CC', base: 60, modifier: 0, target: 60, roll, success: verdictFixe(true), sl: drFixe(2), difficulty: 'intermediaire' as const });
/** Les Tests d'Endurance de la cogue y échouent tous. */
const SEED = 5;
/** Le d100 de Localisation du Critique de navire. MDG 68 l.9-18 */
const COQUE = 50;

/** Un héros du groupe au contact de la coque : le journal nomme ce que le groupe voit (#4017). */
const temoin = (): Combatant => {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'Témoin', seed: 3 });
  h.id = 'temoin'; h.pos = { x: 7, y: 5 };
  return h;
};
/** Le Triton frappe `cible`, à l'emplacement `vise` s'il en vise un (EDOC 047 l.5) : un jet en double n'inverse jamais vers l'équipage. */
const frapper = (cible: Combatant, roll: number, autres: Combatant[] = [], vise?: string): Combatant => {
  const t = triton();
  poser([t, cible, temoin(), ...autres]);
  seedBattleRng(SEED);
  const w = trident(t);
  applyAttackResult(banc.getState, banc.setState, t, cible, w, toucheAuJetPose(t, cible, w, jet(roll), 2, { deFace: false, ...(vise && { emplacement: { id: vise } }) }), { suite: { passe: PASSE } });
  jouerLaFile(banc.getState, { localisation: COQUE, critique: 1 });
  return banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
};
/** Les Difficultés des Tests d'Endurance du journal de combat, dans leur ordre. */
const testsDEndurance = (): string[] => banc.getState().battle!.log.flatMap(({ entree: e }) =>
  (jetDe({ characteristic: 'endurance' }).asymmetricMatch(e) && e.sorte === 'jet' && 'teste' in e.camp.sujet ? [e.camp.sujet.difficulte] : []));

describe('Naufrageuse (MDG 91 l.50) — coque ennemie, jets résolus', () => {
  it('touche avec Dégâts : un Test Complexe, échec → Voie d’eau 1', () => {
    const nav = frapper(cogue(), 43);
    expect(testsDEndurance()).toEqual(['complexe']);
    expect(banc.getState().battle!.log.map((e) => e.entree), 'le testeur est nommé par son label').toContainEqual(jetDe({ characteristic: 'endurance' }, { nom: 'Cogue' }));
    expect(stacks(nav, 'voie-d-eau')).toBe(1);
  });

  it('touche critique de coque : les deux Tests, échecs → Voie d’eau 1 puis 3', () => {
    const nav = frapper(cogue(), 44);
    expect(critiquesDeNavireDe(banc.getState().battle!.log.map((e) => e.entree)), 'le Critique est pris par la coque').not.toHaveLength(0);
    expect(testsDEndurance()).toEqual(['complexe', 'difficile']);
    expect(stacks(nav, 'voie-d-eau')).toBe(4);
  });

  it('Critique encaissé par un marin (MDG 68 l.20) : le seul Test Complexe', () => {
    const marin = humain('mar', 'Marin');
    const coque = cogue();
    coque.crewIds = [marin.id];
    const nav = frapper(coque, 44, [marin], 'equipage');
    expect(critiquesDeNavireDe(banc.getState().battle!.log.map((e) => e.entree)), 'le marin encaisse').toContainEqual({ localisation: 'equipage', marin: 'Marin' });
    expect(testsDEndurance()).toEqual(['complexe']);
    expect(stacks(nav, 'voie-d-eau')).toBe(1);
  });

  it('touche critique sur une créature non navire : aucun Test', () => {
    const cible = humain('cible', 'Cible');
    cible.characteristics.endurance = 1;
    poserLesBlessures(cible, blessuresDeBase(200, 200, cible));
    const apres = frapper(cible, 44);
    expect(apres.dead || apres.wounds.current <= 0, 'la cible survit au coup').toBe(false);
    expect(testsDEndurance()).toEqual([]);
    expect(stacks(apres, 'voie-d-eau')).toBe(0);
  });
});

describe('Naufrageuse — coque du groupe, cadence manuelle', () => {
  it('chaque Test est une étape `testDeclenche` de la coque, à sa difficulté', () => {
    const coque = cogue();
    coque.camp = 'groupe';
    frapper(coque, 44);
    const etapes = banc.getState().pendingCascade!.participants.filter((p) => p.kind === 'testDeclenche');
    expect(etapes.map((p) => [p.actorId, p.difficulty])).toEqual([['nav', 'difficile'], ['nav', 'complexe']]);
  });
});

describe('Condition `navire` (#4202)', () => {
  const navire = (c: Combatant): boolean => evalCondition({ kind: 'navire', who: 'target' }, { flags: {}, gameTime: 0, target: buildActorView(c) });
  it('vraie pour une coque de navire, fausse pour un personnage et pour une armée', () => {
    expect(navire(cogue())).toBe(true);
    expect(navire(humain('h', 'H'))).toBe(false);
    const armee = humain('a', 'Armée');
    armee.bodyShape = 'army';
    expect(navire(armee)).toBe(false);
  });
});

describe('Encombrement du trident (MDG 91 l.48 ; LDB 61 l.35-40 ; #7836)', () => {
  it('Triton se déplace de son Mouvement imprimé ; un autre qui le ramasse ne bouge plus, un autre objet aussi lourd arrête Triton', () => {
    const t = triton();
    const arme = t.items!.find((i) => i.trappingId === 'trident-de-triton')!;
    const h = humain('h', 'H');
    expect([totalEncumbrance(t), effectiveMovement(t)]).toEqual([250, 10]);
    expect(effectiveMovement({ ...h, items: [arme] })).toBe(0);
    expect(effectiveMovement({ ...t, items: [...t.items!, { ...arme, uid: 'ramasse', possessionDeDepart: undefined }] })).toBe(0);
  });
});
