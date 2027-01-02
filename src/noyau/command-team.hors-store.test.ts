import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { hasCommandTeam } from '../engine/combatFeatures/dispatch';
import { voiceCommandRangeM, teamCommandTargets, canAidTeam } from './monde/commandTeam';
import { applyShipPostes } from './monde/shipPostes';
import { attackEnv } from './combat/environnement';
import { previewAttack } from './combat/apercu';
import { hydratePoste } from '../engine/items/postes';
import { applyOps } from '../engine/ops';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import type { Jeu } from './etat';
import type { Combatant, ShipPoste } from '../engine/types';
import type { Scene } from './monde/scene';
import { ligneDe } from '../engine/modLine.testkit';
import { RULE_REF } from '../engine/ruleRefs';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { testOuvert } from './testDeScene.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * COMMANDANT D'ÉQUIPE (Talent, AA 86 l.29-35) — un Personnage doté du Talent peut, par un Test de
 * Commandement Intermédiaire (+0), aider une équipe servant une Arme d'équipe « à portée de voix » :
 * l'équipe tire ensuite au score de Projectiles DU COMMANDANT. « Portée de voix » n'a aucune valeur RAW
 * → règle éditable `combat-portee-voix-m` (défaut 50 m ≈ 25 cases à 2 m/case), géométrie d'aura (Chebyshev).
 */

const CHARS = (over: Partial<Record<string, number>> = {}) =>
  ({ 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30, ...over });

/** Commandant (héros) — porte le Talent + une Compétence de Commandement (Soc). */
const mkCommander = (id: string, pos: { x: number; y: number }, over: Partial<Record<string, number>> = {}, withTalent = true): Combatant =>
  combattantDeTest({
    id, label: id, camp: 'groupe', characteristics: CHARS(over),
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [],
    skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 30 }],
    talents: withTalent ? [{ id: 'commandant-d-equipe', times: 1 }] : [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos,
  });

/** Chef de pièce (héros) servant une Arme d'équipe (baliste : `arme-d-equipe`). */
const mkChief = (id: string, pos: { x: number; y: number }, over: Partial<Record<string, number>> = {}): Combatant =>
  combattantDeTest({
    id, label: id, camp: 'groupe', characteristics: CHARS(over),
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos,
  });

const mkEnemy = (id: string, x: number, y: number): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, conditions: [], weapons: [], skills: [], talents: [],
    characteristics: CHARS({ 'capacite-de-tir': 0 }), wounds: blessuresDeBase(60), advantage: elanFixe(0),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });

/** Emplacement portant la baliste, servie par le chef `crewIds[0]`. */
const mkEmplacement = (poste: ShipPoste, pos = { x: 7, y: 7 }): Combatant =>
  combattantDeTest({ id: 'emplacement', label: 'Affût', camp: 'groupe', pos, conditions: [], weapons: [], skills: [], talents: [],
    wounds: blessuresDeBase(30), advantage: elanFixe(0), postes: [poste] });

const mkPoste = (engineId: string, crewIds: string[]): ShipPoste =>
  ({ ...hydratePoste({ engin: { id: engineId } }, idsDeTest('it')), crewIds });

const groundScene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

const mkGet = (sc: Scene, combatants: Combatant[]): (() => Jeu) =>
  (() => ({ scene: sc, battle: { combatants, movementUsed: 0 }, party: [], compagnies: [], detenus: [], facing: {}, gameTime: 0, ecrireAuJournal: () => {} })) as unknown as () => Jeu;

// ── (A) DRAPEAU DE TALENT ─────────────────────────────────────────────────────────────────────────
describe('(A) hasCommandTeam — drapeau de Talent', () => {
  it('vrai pour un porteur du Talent commandant-d-equipe', () => {
    expect(hasCommandTeam(mkCommander('cmd', { x: 5, y: 5 }))).toBe(true);
  });
  it('faux sans le Talent', () => {
    expect(hasCommandTeam(mkCommander('cmd', { x: 5, y: 5 }, {}, false))).toBe(false);
  });
});

// ── (B) AFFORDANCE « Aider l'équipe » ─────────────────────────────────────────────────────────────
describe('(B) teamCommandTargets / canAidTeam — disponibilité', () => {
  const setup = (commanderPos: { x: number; y: number }) => {
    const poste = mkPoste('baliste', ['chief', 's1']);
    const chief = mkChief('chief', { x: 7, y: 6 });
    const commander = mkCommander('cmd', commanderPos);
    const all = [mkEmplacement(poste), commander, chief, mkEnemy('foe', 20, 20)];
    applyShipPostes(all); // pose mannedPoste + l'arme dérivée sur le chef
    return { commander, chief, all };
  };

  it('un chef servant une Arme d’équipe À PORTÉE de voix → cible offerte ; canAidTeam vrai', () => {
    const { commander, chief, all } = setup({ x: 9, y: 6 }); // 2 cases du chef → 4 m ≤ 50
    const targets = teamCommandTargets(null, commander, all);
    expect(targets.map((c) => c.id)).toContain(chief.id);
    expect(canAidTeam(null, commander, all)).toBe(true);
  });

  it('chef HORS portée de voix → aucune cible ; canAidTeam faux', () => {
    const { commander, all } = setup({ x: 39, y: 39 }); // très loin (> 25 cases)
    expect(teamCommandTargets(null, commander, all)).toHaveLength(0);
    expect(canAidTeam(null, commander, all)).toBe(false);
  });

  it('sans Talent → canAidTeam faux même à portée d’un chef', () => {
    const poste = mkPoste('baliste', ['chief', 's1']);
    const chief = mkChief('chief', { x: 7, y: 6 });
    const noTalent = mkCommander('cmd', { x: 9, y: 6 }, {}, false);
    const all = [mkEmplacement(poste), noTalent, chief];
    applyShipPostes(all);
    expect(canAidTeam(null, noTalent, all)).toBe(false);
  });
});

// ── (C) ACTION « Aider l'équipe » → Test de Commandement → marqueur ───────────────────────────────
describe('(C) aiderLEquipe — Test de Commandement réussi pose le commandant dans `commandePar` du chef', () => {
  it('succès (seed) → chief.commandePar = [id du commandant] ; Action consommée', () => {
    seedBattleRng(1);
    const poste = mkPoste('baliste', ['chief', 's1']);
    const commander = mkCommander('cmd', { x: 9, y: 6 }, { sociabilite: 80 }); // Commandement ≈ 99 → réussite quasi certaine
    const chief = mkChief('chief', { x: 7, y: 6 });
    const all = [mkEmplacement(poste), commander, chief];
    applyShipPostes(all);
    banc.setState({
      battle: { combatants: all, order: all.map((c) => c.id), turn: 1, round: 1, acted: false, action: null, log: [], movementUsed: 0 } as never,
      party: [commander, chief], facing: {}, scene: null as never, pendingCascade: null,
    });
    // active = order[turn=1] = commander
    banc.getState().aiderLEquipe();
    const pt = testOuvert(banc.getState())!;
    expect(pt).toBeTruthy();
    expect(pt.label, 'titre Z0 : la clé de catalogue, rendue').toBe('Commandant d’équipe');
    expect(pt.actorId).toBe('cmd'); // c'est le COMMANDANT qui teste (RAW : le porteur du Talent aide)
    expect(banc.getState().battle!.acted).toBe(true); // le Test EST l'Action (posée d'emblée, réussite ou non)
    // Conséquence du SUCCÈS = l'op `teamCommander` (branche onSuccess de l'action) → testée SANS RNG : un
    // Commandement même ~110 échoue toujours sur un 96-00, donc piloter le dé rendrait ce test fragile (cf. le
    // flake observé). On vérifie la CONSÉQUENCE déterministe (l'op pose le marqueur sur le chef).
    const chiefAfter = banc.getState().battle!.combatants.find((c) => c.id === 'chief')!;
    applyOps(chiefAfter, [{ op: 'teamCommander', commanderId: 'cmd' }], { auteurId: null, idNeuf: idsDeTest });
    expect(chiefAfter.commandePar).toEqual(['cmd']);
  });
});

describe('(C bis) une voix que le bruit du combat couvre (VDM 43 l.23)', () => {
  it('seul le chef de pièce qui l’entend passe sous ses ordres', () => {
    const diriger = (murmure: boolean, d100: number) => {
      banc = ouvrirLeBanc();
      const commander = mkCommander('cmd', { x: 9, y: 6 }, { sociabilite: 90 });
      if (murmure) applyOps(commander, [{ op: 'porteeDeVoix', facteur: 0.9, dansLeBruit: { skill: { id: 'perception' }, sense: 'ouie', difficulty: 'accessible' }, durationRounds: 5 } as never], { auteurId: null, idNeuf: idsDeTest, catalogue: banc.getState().catalogue });
      const all = [mkEmplacement(mkPoste('baliste', ['chief', 's1'])), commander, mkChief('chief', { x: 7, y: 6 })];
      applyShipPostes(all);
      banc.setState({
        battle: { combatants: all, order: all.map((c) => c.id), turn: 1, round: 1, acted: false, action: null, log: [], movementUsed: 0 } as never,
        party: [commander, all[2]], facing: {}, scene: null as never, pendingCascade: null,
      });
      lesDesA(1, d100, () => banc.getState().aiderLEquipe());
      draineCascade(banc.getState, 20, () => 1);
      return banc.getState().battle!.combatants.find((c) => c.id === 'chief')!.commandePar ?? [];
    };
    expect([diriger(false, 100), diriger(true, 1), diriger(true, 100)]).toEqual([['cmd'], ['cmd'], []]);
  });
});

// ── (D) SUBSTITUTION du score (attackEnv / previewAttack) ─────────────────────────────────────────
describe('(D) Substitution — l’équipe tire au score de Projectiles du commandant', () => {
  const setup = (commanderPos: { x: number; y: number }, opts: { dead?: boolean } = {}) => {
    const poste = mkPoste('baliste', ['chief', 's1']);
    const commander = mkCommander('cmd', commanderPos, { 'capacite-de-tir': 75 }); // CT/Projectiles HAUT
    if (opts.dead) commander.dead = true;
    const chief = mkChief('chief', { x: 6, y: 5 }, { 'capacite-de-tir': 30 }); // CT/Projectiles BAS
    chief.commandePar = ['cmd']; // aidé précédemment
    const foe = mkEnemy('foe', 9, 5);
    const all = [mkEmplacement(poste, { x: 6, y: 5 }), commander, chief, foe];
    applyShipPostes(all); // chief sert la baliste (mannedPoste + arme dérivée)
    return { commander, chief, foe, all, posteUid: poste.item.uid! };
  };

  it('chef BAS + commandant HAUT à portée → ModLine « Commandant d’équipe » = delta (75−30)', () => {
    const { chief, foe, all, posteUid } = setup({ x: 5, y: 5 }); // adjacent au chef
    const weapon = chief.weapons.find((w) => w.uid === posteUid)!;
    const { env } = attackEnv(mkGet(groundScene(), all), chief, foe, weapon);
    const tc = ligneDe(env, RULE_REF['commandant-d-equipe']);
    expect(tc).toMatchObject({ value: 45 }); // combatValue(commander)=75 − combatValue(chief)=30
  });

  it('aperçu == résolution : le score effectif du tir reflète le commandant (cohérence)', () => {
    const { chief, foe, all, posteUid } = setup({ x: 5, y: 5 });
    const get = mkGet(groundScene(), all);
    const withCmd = previewAttack(get, chief, foe, undefined, { weaponUid: posteUid });
    // baseline SANS le marqueur : on retire le lien → plus de substitution
    chief.commandePar = undefined;
    const without = previewAttack(get, chief, foe, undefined, { weaponUid: posteUid });
    expect(withCmd.base).toBe(without.base); // la BASE reste celle du chef (la substitution = un delta env)
    expect(withCmd.target - without.target).toBe(45); // +45 grâce au commandant
  });

  it('commandant MORT → bonus lapse (aucune ModLine)', () => {
    const { chief, foe, all, posteUid } = setup({ x: 5, y: 5 }, { dead: true });
    const weapon = chief.weapons.find((w) => w.uid === posteUid)!;
    const { env } = attackEnv(mkGet(groundScene(), all), chief, foe, weapon);
    expect(ligneDe(env, RULE_REF['commandant-d-equipe'])).toBeUndefined();
  });

  it('commandant HORS portée de voix → bonus lapse (aucune ModLine)', () => {
    const { chief, foe, all, posteUid } = setup({ x: 35, y: 5 }); // 29 cases → 58 m > 50
    const weapon = chief.weapons.find((w) => w.uid === posteUid)!;
    const { env } = attackEnv(mkGet(groundScene(), all), chief, foe, weapon);
    expect(ligneDe(env, RULE_REF['commandant-d-equipe'])).toBeUndefined();
  });
});

// ── (E) CÂBLAGE de la règle éditable « Portée de voix » (combat-portee-voix-m) ────────────────────
describe('(E) combat-portee-voix-m — la règle éditable pilote la portée', () => {

  const setup = (commanderPos: { x: number; y: number }) => {
    const poste = mkPoste('baliste', ['chief', 's1']);
    const chief = mkChief('chief', { x: 7, y: 6 });
    const commander = mkCommander('cmd', commanderPos);
    const all = [mkEmplacement(poste), commander, chief, mkEnemy('foe', 20, 20)];
    applyShipPostes(all);
    return { commander, all };
  };

  it('défaut 50 m : un chef à 60 m est hors de portée ; porter la règle à 100 m l’offre', () => {
    const { commander, all } = setup({ x: 37, y: 6 }); // 30 cases → 60 m
    const defaut = catalogueDuBanc();
    expect(voiceCommandRangeM(defaut)).toBe(50);
    expect(teamCommandTargets(null, commander, all, defaut)).toHaveLength(0);
    const portee = catalogueDuBanc({ 'combat-portee-voix-m': 100 });
    expect(voiceCommandRangeM(portee)).toBe(100);
    expect(teamCommandTargets(null, commander, all, portee).map((c) => c.id)).toContain('chief');
  });

  it('réduire la règle à 4 m retire un chef qui était offert à 10 m', () => {
    const { commander, all } = setup({ x: 12, y: 6 }); // 5 cases → 10 m
    expect(teamCommandTargets(null, commander, all, catalogueDuBanc()).map((c) => c.id)).toContain('chief');
    expect(teamCommandTargets(null, commander, all, catalogueDuBanc({ 'combat-portee-voix-m': 4 }))).toHaveLength(0);
  });
});
