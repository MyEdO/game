import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import {
  servablePostes,
  serveAtPoste,
  leaveChef,
  isPosteManned,
  applyShipPostes,
  servingCrewPresent,
  serveTargetPoste,
  posteCrewSplit,
  isCrewQualified,
} from './monde/shipPostes';
import { firedWeapon } from './combat/arme';
import { hasQuality } from '../engine/qualities/dispatch';
import { jouerLOffre, offreDuGeste } from './combat/tourPilote';
import { constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { resolveAttack } from './combat/resolution';
import { buildAiInput } from './combat/vueIA';
import { runEnemyAI } from './combat/tourDeLIA';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { availableAttacks } from './effetsDeManoeuvre';
import { hoverTargeting } from './targeting';
import { chooseEnemyAction } from './monde/ai';
import type { EnemyTurnInput } from './monde/ai/contrat';
import { hydratePoste } from '../engine/items/postes';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unarmedWeapon } from '../engine/items/mainsNues';
import { poserLEtat } from '../engine/poseDesEtats';
import { loseWounds } from '../engine/conditions';
import { crewedPenalty } from '../engine/crewedWeapon';
import { seedBattleRng } from './battleRng';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Combatant, ShipPoste, FireArc } from '../engine/types';
import type { Scene } from './monde/scene';
import { initialNet } from './etat'; // `resolveAttack` lit `net` (surfaçage de la défense, #989) — l'état forgé le porte
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty';
import { entiteDeLaLigne } from './combatLog';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * « SERVIR CETTE PIÈCE » (manning runtime, MDG 54-70) — l'action de combat KIND-AGNOSTIQUE par laquelle
 * tout combattant (héros / PNJ / ennemi) ADJACENT à un emplacement portant un poste NON servi en devient le
 * chef : il prend la tête de l'équipage (`crewIds[0]`), pose le lien `mannedPoste`, et l'arme de siège dérivée
 * apparaît dans ses `weapons` (taguée `mountSide`). RÉUTILISE la logique de service d'`applyShipPostes`
 * (factorisée en `serveChef`). « Quitter la pièce » (`leaveChef`) libère le poste pour un autre.
 *
 * « Tout le monde peut servir une arme de siège » (user) → la disponibilité (`servablePostes`) et la mutation
 * (`serveAtPoste`/`leaveChef`) ne regardent JAMAIS le `kind` ; l'affordance JOUEUR (`servirLePoste`/
 * `quitterLePoste`) et l'énumération IA (`buildAiInput.servablePostes` → `chooseEnemyAction` candidat
 * `manPoste`) consomment la MÊME source.
 */

const CHARS = (CT = 75) =>
  ({ 'capacite-de-combat': 30, 'capacite-de-tir': CT, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 });

const mkActor = (id: string, camp: 'groupe' | 'neutre' | 'ennemis', pos: { x: number; y: number }, CT = 75): Combatant =>
  combattantDeTest({
    id, label: id, camp, characteristics: CHARS(CT),
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos,
  });

const mkCrewman = (id: string, alive = true): Combatant =>
  combattantDeTest({ id, label: id, camp: 'neutre', conditions: [], weapons: [], skills: [], talents: [], characteristics: CHARS(30) as never,
    dead: !alive, wounds: blessuresDeBase(5, alive ? 5 : 0) });

const mkEnemyTarget = (id: string, x: number, y: number, E = 30, wounds = 60): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, conditions: [], weapons: [], skills: [], talents: [],
    characteristics: { ...CHARS(0), endurance: E }, wounds: blessuresDeBase(wounds), advantage: elanFixe(0),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });

/** Emplacement AU SOL : une SceneEntity NON-navire qui PORTE la pièce (`postes`). */
const mkEmplacement = (poste: ShipPoste, pos = { x: 5, y: 5 }): Combatant =>
  combattantDeTest({ id: 'emplacement', label: 'Affût de baliste', camp: 'ennemis', pos, conditions: [], weapons: [],
    bodyShape: 'engin', characteristics: { ...CHARS(0), endurance: 50 }, inert: true, wounds: blessuresDeBase(35), advantage: elanFixe(0), postes: [poste] });

const mkPoste = (engineId: string, crewIds: string[] = [], side?: FireArc): ShipPoste =>
  ({ ...hydratePoste({ engin: { id: engineId }, side }, idsDeTest('it')), crewIds });

const groundScene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

const input = (enemy: Combatant, heroes: Combatant[], extra: Partial<EnemyTurnInput> = {}): EnemyTurnInput => ({
  enemy, heroes, scene: emptyScene('scene-test', 12, 12),
  env: { blocked: new Set(heroes.map((h) => `${h.pos!.x},${h.pos!.y}`)) },
  movement: enemy.movement, manoeuvresSurSoiOffertes: [], spells: [], ...extra,
});

const mkGet = (sc: Scene, combatants: Combatant[], facing: Record<string, string> = {}): (() => JeuDuNoyau) =>
  (() => ({ suspendedCascades: [], scene: sc, battle: { combatants, movementUsed: 0 }, facing, catalogue: banc.getState().catalogue, gameTime: 0, net: initialNet(), ecrireAuJournal: () => {} })) as unknown as () => JeuDuNoyau;

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (A) DISPONIBILITÉ kind-agnostique — `servablePostes` voit un poste NON servi pour un combattant adjacent.
// ───────────────────────────────────────────────────────────────────────────────────────────────
it('le premier chargement de la pièce capture une munition compatible du catalogue de la partie', () => {
  const origine = banc.getState().catalogue;
  ouvrirLeBanc({ catalogue: origine });
  const catalogueDeLaPiece = (munition: 'carreau-de-baliste' | 'carreau-nain-norse') => catalogueDeTest({
    ...livreDe(origine),
    'siege-engines.json': origine['siege-engines.json'].map((engin) => engin.id === 'baliste'
      ? { ...engin, munitions: [munition] }
      : engin),
  });
  const a = catalogueDeLaPiece('carreau-de-baliste');
  const b = catalogueDeLaPiece('carreau-nain-norse');
  for (const [cat, munition] of [[a, 'carreau-de-baliste'], [b, 'carreau-nain-norse'], [a, 'carreau-de-baliste']] as const) {
    const poste = hydratePoste({
      engin: { id: 'baliste' }, munitions: { 'carreau-de-baliste': 1, 'carreau-nain-norse': 1 },
    }, 'poste-du-catalogue', origine);
    const chef = mkActor('chef', 'neutre', { x: 5, y: 6 });
    serveAtPoste(PASSE, chef, poste, [chef], cat);
    expect(poste).toMatchObject({ loaded: true, loadedAmmoUid: `poste-du-catalogue-${munition}` });
    expect(chef.weapons).toHaveLength(1);
  }
});

describe('(A) Disponibilité — « Servir cette pièce » est offerte à TOUT combattant adjacent (camp-agnostique)', () => {
  it.each(['groupe', 'neutre', 'ennemis'] as const)('un combattant du camp %s adjacent à un emplacement non servi → action disponible', (camp) => {
    const poste = mkPoste('baliste');
    const actor = mkActor('actor', camp, { x: 5, y: 6 });
    const list = servablePostes(banc.getState().scene, actor, [mkEmplacement(poste), actor]);
    expect(list).toHaveLength(1);
    expect(list[0].poste.item.uid).toBe(poste.item.uid);
  });

  it('ADJACENCE — un combattant NON adjacent à l’emplacement → action indisponible', () => {
    const poste = mkPoste('baliste');
    const far = mkActor('far', 'groupe', { x: 5, y: 10 }); // 5 cases au sud de l'emplacement (5,5)
    expect(servablePostes(banc.getState().scene, far, [mkEmplacement(poste), far])).toHaveLength(0);
  });

  it('POSTE SERVI — reste REJOIGNABLE en renfort (Arme d’équipe) ; pas re-offert à un membre déjà de l’équipage', () => {
    const poste = mkPoste('baliste', ['chef']);
    const emplacement = mkEmplacement(poste);
    const chef = mkActor('chef', 'neutre', { x: 5, y: 6 });
    const other = mkActor('other', 'neutre', { x: 6, y: 5 });
    const all = [emplacement, chef, other];
    applyShipPostes(all); // chef devient le servant (mannedPoste posé)
    expect(isPosteManned(poste, all)).toBe(true);
    expect(servablePostes(banc.getState().scene, other, all)).toHaveLength(1); // servi, mais on peut le REJOINDRE en renfort (« on peut être plusieurs à servir »)
    expect(servablePostes(banc.getState().scene, chef, all)).toHaveLength(0); // le chef est déjà dans l’équipage → pas re-offert
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (B) SERVICE — `serveAtPoste` : devient chef (crewIds[0]) + `mannedPoste` + arme de siège octroyée. PUR.
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(B) Service — `serveAtPoste` rend chef tout combattant (mannedPoste, crewIds[0], arme dérivée)', () => {
  it.each(['groupe', 'neutre', 'ennemis'] as const)('un combattant du camp %s sert : mannedPoste + tête d’équipage + baliste dans weapons', (camp) => {
    const poste = mkPoste('baliste', ['s1']); // s1 présent mais ne sert pas → poste non servi
    const actor = mkActor('gunner', camp, { x: 5, y: 6 });
    serveAtPoste(PASSE, actor, poste, [actor]); // s1 absent de la liste → non servi → devient CHEF
    expect(actor.mannedPoste!.item.uid).toBe(poste.item.uid);
    expect(poste.crewIds![0]).toBe('gunner'); // inséré EN TÊTE
    const w = actor.weapons.find((x) => x.uid === poste.item.uid);
    expect(w?.type).toBe('distance');
    expect(w?.subType).toBe('armes-de-siege');
  });

  it('le chef servant peut TIRER la pièce (firedWeapon → resolveAttack, seed fixe)', () => {
    seedBattleRng(1);
    const poste = mkPoste('baliste', ['s1']);
    const gunner = mkActor('gunner', 'groupe', { x: 5, y: 5 }, 80);
    gunner.skills = [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }] as never;
    const s1 = mkCrewman('s1');
    s1.skills = [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }] as never; // équipe COMPLÈTE et qualifiée
    const cible = mkEnemyTarget('cible', 8, 5, 30, 60);
    const all = [mkEmplacement(poste), gunner, s1, cible];
    serveAtPoste(PASSE, gunner, poste, all);
    const w = firedWeapon((id) => entreeDe('trappings', id, banc.getState().catalogue), banc.getState().scene, gunner, cible, poste.item.uid, all);
    expect(w.uid).toBe(poste.item.uid); // c'est bien la baliste servie qui tire
    const get = mkGet(groundScene(), all, { gunner: 'N' });
    const r = resolveAttack(get, gunner, cible, w, jeterLeD100, undefined, false, false, false);
    expect(r).not.toBeNull();
    expect(r!.res.hit).toBe(true);
    expect(r!.res.woundsLost ?? 0).toBeGreaterThan(0);
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (C) RELEASE — `leaveChef` : retire le lien, sort de l'équipage, retire l'arme ; la pièce redevient servable.
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(C) Release — « Quitter la pièce » libère le poste pour un autre', () => {
  it('Quitter → mannedPoste retiré, id hors crewIds, arme retirée, re-servable par un autre', () => {
    const poste = mkPoste('baliste');
    const emplacement = mkEmplacement(poste);
    const chef = mkActor('chef', 'groupe', { x: 5, y: 6 });
    const other = mkActor('other', 'groupe', { x: 6, y: 5 });
    const all = [emplacement, chef, other];

    serveAtPoste(PASSE, chef, poste, all);
    expect(isPosteManned(poste, all)).toBe(true);
    expect(servablePostes(banc.getState().scene, other, all)).toHaveLength(1); // servi mais rejoignable en renfort

    leaveChef(chef, poste, all);
    expect(chef.mannedPoste).toBeUndefined();
    expect(poste.crewIds).not.toContain('chef');
    expect(chef.weapons.some((w) => w.uid === poste.item.uid)).toBe(false);
    expect(isPosteManned(poste, all)).toBe(false);
    expect(servablePostes(banc.getState().scene, other, all)).toHaveLength(1); // libérée → un autre peut servir
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (D) AFFORDANCE JOUEUR — `servirLePoste` / `quitterLePoste` (actions du noyau) sur le héros actif.
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(D) Affordance joueur — store `servirLePoste` / `quitterLePoste`', () => {
  const setup = (mannedByActive = false) => {
    const poste = mkPoste('baliste', mannedByActive ? [] : ['s1']);
    const hero = mkActor('hero', 'groupe', { x: 5, y: 6 }, 80);
    const s1 = mkCrewman('s1');
    const emplacement = mkEmplacement(poste);
    if (mannedByActive) serveAtPoste(PASSE, hero, poste, [emplacement, hero, s1]);
    banc.setState({
      battle: { combatants: [emplacement, hero, s1], order: ['hero', 'emplacement', 's1'], turn: 0, round: 1, acted: false, log: [], crewActed: {} } as never,
      party: [hero], facing: {}, scene: groundScene() as never,
      pendingCleave: null, pendingDualStrike: null, pendingCascade: null,
    });
    return { poste, hero };
  };

  it('le héros ACTIF prend la pièce adjacente : mannedPoste, crewIds[0], baliste, SANS coûter l’Action', () => {
    const { poste } = setup();
    banc.getState().servirLePoste();
    const st = banc.getState();
    const hero = st.battle!.combatants.find((c) => c.id === 'hero')!;
    expect(hero.mannedPoste!.item.uid).toBe(poste.item.uid);
    expect(poste.crewIds![0]).toBe('hero');
    expect(hero.weapons.some((w) => w.uid === poste.item.uid)).toBe(true);
    expect(st.battle!.acted).toBe(false); // LDB 13 l.106
    expect(entiteDeLaLigne(st.battle!.log.slice(-1)[0]), 'le geste nomme son action').toEqual({ kind: 'action', id: 'service-poste' });
  });

  it('Sonné, le héros prend quand même la pièce : son verrou est l’Action (LDB 16 l.125, LDB 13 l.106)', () => {
    const { poste, hero } = setup();
    poserLEtat(hero, 'sonne', 1, catalogueDuProcessus());
    banc.getState().servirLePoste();
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'hero')!.mannedPoste?.item.uid).toBe(poste.item.uid);
  });

  it('Quitter libère la pièce : mannedPoste retiré, arme retirée, SANS coûter l’Action', () => {
    const { poste } = setup(true);
    banc.getState().quitterLePoste();
    const st = banc.getState();
    const hero = st.battle!.combatants.find((c) => c.id === 'hero')!;
    expect(hero.mannedPoste).toBeUndefined();
    expect(hero.weapons.some((w) => w.uid === poste.item.uid)).toBe(false);
    expect(st.battle!.acted).toBe(false); // LDB 13 l.106
    expect(entiteDeLaLigne(st.battle!.log.slice(-1)[0]), 'le geste nomme son action').toEqual({ kind: 'action', id: 'abandon-poste' });
  });

  it('Engagé, le héros prend puis quitte la pièce, toujours sans Action (LDB 13 l.106, arbitrage #3595 du 2026-11-07)', () => {
    const { poste } = setup();
    const st0 = banc.getState().battle!;
    st0.combatants.find((c) => c.id === 'hero')!.engagedWith = ['s1'];
    banc.getState().servirLePoste();
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'hero')!.mannedPoste?.item.uid).toBe(poste.item.uid);
    banc.getState().quitterLePoste();
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'hero')!.mannedPoste).toBeUndefined();
    expect(banc.getState().battle!.acted).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (E) AFFORDANCE IA — l'énumération d'actions d'un combattant IA adjacent inclut « Servir cette pièce ».
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(E) Affordance IA — un combattant IA adjacent PEUT servir', () => {
  it('`servablePostes` voit le poste pour un ENNEMI adjacent (énumération kind-agnostique)', () => {
    const poste = mkPoste('baliste');
    const enemy = mkActor('e', 'ennemis', { x: 5, y: 6 });
    expect(servablePostes(banc.getState().scene, enemy, [mkEmplacement(poste), enemy])).toHaveLength(1);
  });

  it('`buildAiInput` surface les postes servables dans l’entrée de décision IA', () => {
    const poste = mkPoste('baliste');
    const enemy = mkActor('e', 'ennemis', { x: 5, y: 6 });
    const all = [mkEmplacement(poste), enemy, mkEnemyTarget('hero', 1, 1)];
    // (le « hero » ici est juste un combattant adverse pour peupler la scène — kind enemy ne gêne pas buildAiInput)
    banc.setState({
      battle: { combatants: all, order: all.map((c) => c.id), turn: 1, round: 1, acted: false, log: [] } as never,
      party: [], partyPos: { x: 0, y: 0 }, facing: {}, scene: groundScene() as never, gameTime: 0, lightLevel: 1,
    });
    const aiInput = buildAiInput(enemy, banc.getState);
    expect(aiInput.servablePostes).toEqual([poste.item.uid]);
  });

  it('`chooseEnemyAction` PEUT retourner `manPoste` (faute d’attaque/approche jouable)', () => {
    const enemy = mkActor('e', 'ennemis', { x: 5, y: 6 });
    enemy.movement = 0; // immobile → aucune approche ; sans arme → aucune attaque
    const far = mkEnemyTarget('hero', 1, 1);
    far.camp = 'groupe' as never;
    const action = chooseEnemyAction(input(enemy, [far], { servablePostes: ['baliste-x'] }));
    expect(action.kind).toBe('servirLePoste');
    expect(action).toMatchObject({ posteUid: 'baliste-x' });
  });

  it('le tour de l’IA prend la pièce sans dépenser l’Action, puis re-décide (LDB 13 l.106, arbitrage #3595)', () => {
    const poste = mkPoste('baliste');
    const enemy = mkActor('e', 'ennemis', { x: 5, y: 6 });
    enemy.movement = 0; // immobile → aucune approche
    enemy.weapons = [unarmedWeapon()]; // à mains nues → aucune attaque à portée
    const hero = mkEnemyTarget('hero', 5, 10);
    hero.camp = 'groupe' as never;
    hero.weapons = [unarmedWeapon()];
    const all = [mkEmplacement(poste), enemy, hero];
    banc.setState({
      battle: { combatants: all, order: ['e', 'emplacement', 'hero'], turn: 0, round: 1, acted: false, log: [], crewActed: {} } as never,
      party: [hero], partyPos: { x: 0, y: 0 }, facing: {}, scene: groundScene() as never, gameTime: 0, lightLevel: 1,
    });
    clearAiTurnLog();
    runEnemyAI(banc.getState, banc.setState, 'e');
    expect(poste.crewIds![0]).toBe('e'); // chef de la pièce
    expect(aiTurnLog().map((t) => t.action).join()).not.toMatch(/manPoste$/); // l'Action reste à jouer : l'IA a re-décidé
  });

  it('sans poste servable, le même ennemi immobile/désarmé passe la main (pas de candidat fantôme)', () => {
    const enemy = mkActor('e', 'ennemis', { x: 5, y: 6 });
    enemy.movement = 0;
    const far = mkEnemyTarget('hero', 1, 1);
    far.camp = 'groupe' as never;
    expect(chooseEnemyAction(input(enemy, [far])).kind).toBe('fin');
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (F) ÉQUIPE — « Arme d'équipe (Indice) » (AA 79 l.5-7) : on REJOINT une pièce en SUPPORT (pas un
//     remplacement-takeover). RAW : « ils peuvent nommer l'un d'entre eux pour effectuer le Test » (le CHEF =
//     `crewIds[0]`, seul à tirer) ; « les membres supplémentaires n'ont aucun impact sur l'efficacité… mais
//     peuvent aider à la déplacer ou compenser les pertes » (support = `crewIds[1..]`, compte dans l'Indice).
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(F) Équipe — REJOINDRE une pièce servie en renfort (chef = seul tireur ; support = effectif d’Indice)', () => {
  const arb = () => [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }] as never;

  it('(a) un 2e adjacent REJOINT en SUPPORT : appendu APRÈS le chef, mannedPoste posé, mais SANS arme de tir', () => {
    const poste = mkPoste('baliste');
    const chef = mkActor('chef', 'groupe', { x: 5, y: 6 });
    const renfort = mkActor('renfort', 'groupe', { x: 6, y: 5 });
    const all = [mkEmplacement(poste), chef, renfort];
    serveAtPoste(PASSE, chef, poste, all); // pièce NON servie → CHEF
    expect(poste.crewIds).toEqual(['chef']);
    serveAtPoste(PASSE, renfort, poste, all); // pièce SERVIE → SUPPORT
    expect(poste.crewIds).toEqual(['chef', 'renfort']); // appendu APRÈS le chef
    expect(renfort.mannedPoste!.item.uid).toBe(poste.item.uid); // occupe bien la pièce
    // recomputeLoadout chef-gated (items/armesDuPorteur.ts) : SEUL le chef dérive l'arme de tir.
    recomputeLoadout(chef);
    recomputeLoadout(renfort);
    expect(chef.weapons.some((w) => w.uid === poste.item.uid)).toBe(true);
    expect(renfort.weapons.some((w) => w.uid === poste.item.uid)).toBe(false); // le support ne TIRE pas
  });

  it('(b) effectif ≥ Indice → le chef tire NET (recharge normale) ; en sous-nombre → pénalité (recharge ×2)', () => {
    const poste = mkPoste('baliste'); // Arme d'équipe 2, Recharge 3
    const chef = mkActor('chef', 'groupe', { x: 5, y: 6 }); chef.skills = arb();
    const renfort = mkActor('renfort', 'groupe', { x: 6, y: 5 }); renfort.skills = arb();
    const cible = mkEnemyTarget('cible', 9, 6);
    const all = [mkEmplacement(poste), chef, renfort, cible];
    serveAtPoste(PASSE, chef, poste, all); // chef
    serveAtPoste(PASSE, renfort, poste, all); // support → présents 2 = Indice 2
    expect(servingCrewPresent(chef, all)).toBe(2);
    const wFull = firedWeapon((id) => entreeDe('trappings', id, banc.getState().catalogue), banc.getState().scene, chef, cible, poste.item.uid, all);
    expect(wFull.reload).toBe(3); // effectif complet → recharge normale (pas de ×2)
    expect(hasQuality(wFull, 'arme-d-equipe')).toBe(false); // équipage RÉEL résolu → retirée
    // le support s'en va → présents 1 < Indice 2 : sous-effectif
    leaveChef(renfort, poste, all);
    expect(servingCrewPresent(chef, all)).toBe(1);
    expect(crewedPenalty(1, 2).reloadFactor).toBe(2);
    expect(firedWeapon((id) => entreeDe('trappings', id, banc.getState().catalogue), banc.getState().scene, chef, cible, poste.item.uid, all).reload).toBe(6); // Recharge 3 ×2 (sous-effectif)
  });

  it('(c) SEUL le chef (crewIds[0]) se voit offrir l’option de tir « Servir … » ; le support, non', () => {
    const poste = mkPoste('baliste');
    const chef = mkActor('chef', 'groupe', { x: 5, y: 6 });
    const renfort = mkActor('renfort', 'groupe', { x: 6, y: 5 });
    const all = [mkEmplacement(poste), chef, renfort];
    serveAtPoste(PASSE, chef, poste, all);
    serveAtPoste(PASSE, renfort, poste, all);
    recomputeLoadout(chef);
    recomputeLoadout(renfort);
    const battle = { combatants: all, acted: false } as never;
    expect(availableAttacks(banc.getState().scene, chef, battle).map((o) => o.id)).toContain('poste'); // le chef peut TIRER la pièce
    expect(availableAttacks(banc.getState().scene, renfort, battle).map((o) => o.id)).not.toContain('poste'); // le support ne tire pas
  });

  it('(d) SUCCESSION — si le chef quitte alors qu’un support reste, ce dernier devient chef (arme + crewIds[0])', () => {
    const poste = mkPoste('baliste');
    const chef = mkActor('chef', 'groupe', { x: 5, y: 6 });
    const renfort = mkActor('renfort', 'groupe', { x: 6, y: 5 });
    const all = [mkEmplacement(poste), chef, renfort];
    serveAtPoste(PASSE, chef, poste, all);
    serveAtPoste(PASSE, renfort, poste, all);
    leaveChef(chef, poste, all); // le chef part → succession
    expect(poste.crewIds).toEqual(['renfort']); // promu en TÊTE, le chef sortant retiré
    expect(renfort.mannedPoste!.item.uid).toBe(poste.item.uid);
    expect(renfort.weapons.some((w) => w.uid === poste.item.uid)).toBe(true); // le nouveau chef hérite de l'arme (peut tirer)
    expect(isPosteManned(poste, all)).toBe(true); // la pièce reste servie (pas « occupée mais muette »)
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (G) HOVER + CLIC sur la pièce — REJOINDRE par le token (parité « clic = attaque » des adversaires).
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(G) Token — `serveTargetPoste` + clic-pièce rejoignent l’équipe (mêmes chemins que la hotbar)', () => {
  it('serveTargetPoste : pièce adjacente servable → son poste ; déjà servant ou non adjacent → undefined', () => {
    const poste = mkPoste('baliste');
    const hull = mkEmplacement(poste, { x: 5, y: 5 });
    const hero = mkActor('hero', 'groupe', { x: 5, y: 6 });
    const far = mkActor('far', 'groupe', { x: 5, y: 12 });
    const all = [hull, hero, far];
    expect(serveTargetPoste(banc.getState().scene, hero, hull, all)?.item.uid).toBe(poste.item.uid);
    expect(serveTargetPoste(banc.getState().scene, far, hull, all)).toBeUndefined(); // non adjacent
    serveAtPoste(PASSE, hero, poste, all); // hero sert
    expect(serveTargetPoste(banc.getState().scene, hero, hull, all)).toBeUndefined(); // sert déjà une pièce
  });

  it('servirLePoste(posteUid) sert la pièce DÉSIGNÉE (clic), pas juste la première', () => {
    const posteA = mkPoste('baliste');
    const posteB = mkPoste('baliste');
    const hullA = mkEmplacement(posteA, { x: 5, y: 5 });
    hullA.id = 'hullA';
    const hullB = mkEmplacement(posteB, { x: 7, y: 6 });
    hullB.id = 'hullB';
    const hero = mkActor('hero', 'groupe', { x: 6, y: 6 }, 80); // adjacent aux DEUX
    banc.setState({
      battle: { combatants: [hullA, hullB, hero], order: ['hero', 'hullA', 'hullB'], turn: 0, round: 1, acted: false, log: [], crewActed: {} } as never,
      party: [hero], facing: {}, scene: groundScene() as never,
      pendingCleave: null, pendingDualStrike: null, pendingCascade: null,
    });
    banc.getState().servirLePoste(posteB.item.uid);
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'hero')!;
    expect(h.mannedPoste!.item.uid).toBe(posteB.item.uid); // c'est bien la pièce B (ciblée) qui est servie
    expect(posteB.crewIds![0]).toBe('hero');
    expect(posteA.crewIds ?? []).not.toContain('hero');
  });

  it('cliquerLaCase sur la pièce sert le héros actif (clic-token = action « Servir », via ATTACK_MODE)', () => {
    const poste = mkPoste('baliste');
    const hull = mkEmplacement(poste, { x: 5, y: 5 });
    const hero = mkActor('hero', 'groupe', { x: 5, y: 6 }, 80);
    banc.setState({
      battle: { combatants: [hull, hero], order: ['hero', 'emplacement'], turn: 0, round: 1, acted: false, log: [], crewActed: {} } as never,
      party: [hero], facing: {}, scene: groundScene() as never,
      pendingCleave: null, pendingDualStrike: null, pendingCascade: null,
    });
    cliquerSurLeCombattant(banc.getState, 'emplacement');
    const h = banc.getState().battle!.combatants.find((c) => c.id === 'hero')!;
    expect(h.mannedPoste!.item.uid).toBe(poste.item.uid); // le clic-token a servi la pièce
    expect(poste.crewIds![0]).toBe('hero');
  });
});

describe('(G bis) La pièce se vise, se brise et libère ses servants (#1595)', () => {
  const engager = (combatants: Combatant[], selectedAttack?: string) => banc.setState({
    battle: { combatants, order: ['hero'], turn: 0, round: 1, acted: false, movementUsed: 0, action: null, log: [], crewActed: {}, selectedAttack } as never,
    party: combatants.filter((c) => c.camp === 'groupe'), facing: {}, scene: groundScene() as never,
    pendingCleave: null, pendingDualStrike: null, pendingCascade: null,
  });
  const arme = (c: Combatant): Combatant => { c.weapons = [{ label: 'Hache', type: 'melee', uid: 'hache', damage: { plusBF: true, flat: 4 }, qualities: [] }]; return c; };

  it('servie par l’adversaire, elle ne se rejoint pas et se frappe', () => {
    const poste = mkPoste('baliste');
    const hull = mkEmplacement(poste);
    const hero = arme(mkActor('hero', 'groupe', { x: 5, y: 6 })), chef = mkActor('chef', 'ennemis', { x: 5, y: 4 });
    const all = [hull, hero, chef];
    serveAtPoste(PASSE, chef, poste, all);
    expect(servablePostes(groundScene(), hero, all)).toHaveLength(0);
    expect(servablePostes(groundScene(), mkActor('renfort', 'ennemis', { x: 4, y: 4 }), all)).toHaveLength(1);
    engager(all);
    expect(hoverTargeting(banc.getState, hero, hull)).toMatchObject({ kind: 'ok', title: hero.weapons[0].label });
  });

  it('sans servant, le clic la sert ; sous une attaque armée, il la frappe', () => {
    const hull = mkEmplacement(mkPoste('baliste'));
    const hero = arme(mkActor('hero', 'groupe', { x: 5, y: 6 }));
    engager([hull, hero]);
    expect(hoverTargeting(banc.getState, hero, hull)).toMatchObject({ kind: 'ok', line: 'solid', base: 0 });
    engager([hull, hero], 'arme');
    expect(hoverTargeting(banc.getState, hero, hull)).toMatchObject({ kind: 'ok', title: hero.weapons[0].label });
  });

  it('un héros au pilote frappe la pièce sans servant qu’il vise, sans la servir', () => {
    const hull = mkEmplacement(mkPoste('baliste'));
    engager([hull, arme(mkActor('hero', 'groupe', { x: 5, y: 6 }))]);
    const hero = () => banc.getState().battle!.combatants.find((c) => c.id === 'hero')!;
    jouerLOffre(banc.getState, offreDuGeste(banc.getState, hero(), undefined), hull);
    expect(hero().mannedPoste).toBeUndefined();
    expect(banc.getState().pendingCascade).not.toBeNull();
  });

  it('l’IA frappe l’homme debout à son contact, pas la pièce qu’un coup achèverait', () => {
    const enemy = arme(mkActor('e', 'ennemis', { x: 5, y: 6 }));
    const hull = { ...mkEmplacement(mkPoste('baliste')), camp: 'groupe' as const }, hero = arme(mkActor('hero', 'groupe', { x: 5, y: 7 }));
    hull.wounds = { ...hull.wounds, current: 1 };
    expect(chooseEnemyAction(input(enemy, [hull, hero]))).toMatchObject({ targetId: 'hero' });
    expect(chooseEnemyAction(input(enemy, [hull]))).toMatchObject({ targetId: 'emplacement' });
  });

  it('à 0 Blessure, elle est détruite et son chef ne la tient plus', () => {
    const poste = mkPoste('baliste');
    const hull = mkEmplacement(poste);
    const hero = mkActor('hero', 'groupe', { x: 5, y: 6 }), chef = mkActor('chef', 'ennemis', { x: 5, y: 4 });
    const all = [hull, hero, chef];
    serveAtPoste(PASSE, chef, poste, all);
    engager(all);
    loseWounds(hull, 34, 'hero', [], null);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(chef.mannedPoste).toBe(poste);
    loseWounds(hull, 1, 'hero', [], null);
    constaterLesMisesHorsDeCombat(banc.getState, banc.setState);
    expect(hull).toMatchObject({ dead: true, postes: [] });
    expect(chef.mannedPoste).toBeUndefined();
    expect(chef.weapons.some((w) => w.uid === poste.item.uid)).toBe(false);
  });
});

// ───────────────────────────────────────────────────────────────────────────────────────────────
// (H) QUALIFICATION D'ÉQUIPE — « Compétence Projectiles APPROPRIÉE » (AA 79 l.5/28) : seul un servant
//     possédant la Projectiles du GROUPE de la pièce compte dans l'effectif ; un servant à Arc sur une baliste
//     (Groupe Arbalète) « n'est pas considéré comme un membre de l'équipe » (Exemple 1, AA 79 l.28). Les corps
//     supplémentaires non qualifiés AIDENT (déplacent/compensent) mais NE comptent PAS (AA 79 l.7).
// ───────────────────────────────────────────────────────────────────────────────────────────────
describe('(H) Qualification — seul l’équipage avec la Projectiles du Groupe de la pièce compte (AA 79 l.3-22)', () => {
  const proj = (spec: string) => [{ id: 'projectiles', spec, characteristic: 'capacite-de-tir', advances: 10 }] as never;

  it('chef QUALIFIÉ (Arbalète) compte (=1) ; +1 renfort qualifié → effectif 2 (=Indice, plus de sous-effectif)', () => {
    const poste = mkPoste('baliste'); // baliste = Groupe Arbalète, Arme d'équipe 2
    const chef = mkActor('chef', 'neutre', { x: 5, y: 6 }); chef.skills = proj('arbalete');
    const renfort = mkActor('renfort', 'neutre', { x: 6, y: 5 }); renfort.skills = proj('arbalete');
    const all = [mkEmplacement(poste), chef, renfort];
    serveAtPoste(PASSE, chef, poste, all);
    expect(servingCrewPresent(chef, all)).toBe(1); // chef seul, qualifié → effectif 1/2
    serveAtPoste(PASSE, renfort, poste, all);
    expect(servingCrewPresent(chef, all)).toBe(2); // 2 qualifiés = Indice → effectif complet 2/2
  });

  it('renfort NON qualifié (Arc sur une baliste-Arbalète) → occupe la pièce mais N’augmente PAS l’effectif (Exemple 1, AA 79 l.28)', () => {
    const poste = mkPoste('baliste');
    const chef = mkActor('chef', 'neutre', { x: 5, y: 6 }); chef.skills = proj('arbalete');
    const archer = mkActor('archer', 'neutre', { x: 6, y: 5 }); archer.skills = proj('arc'); // mauvais Groupe
    const all = [mkEmplacement(poste), chef, archer];
    serveAtPoste(PASSE, chef, poste, all);
    serveAtPoste(PASSE, archer, poste, all); // rejoint en support…
    expect(poste.crewIds).toEqual(['chef', 'archer']); // … occupe bien la pièce
    expect(servingCrewPresent(chef, all)).toBe(1); // … mais ne compte PAS (Arc ≠ Arbalète)
    const { qualified, aides } = posteCrewSplit(poste, all);
    expect(qualified.map((c) => c.id)).toEqual(['chef']);
    expect(aides.map((c) => c.id)).toEqual(['archer']); // corps présent qui « aide » (AA 79 l.7), greyé dans le tooltip
  });

  it('chef NON qualifié (Arc seul) → effectif 0 malgré un chef présent (le cas « Chef + 0 effectif » à expliquer)', () => {
    const poste = mkPoste('baliste');
    const chef = mkActor('chef', 'neutre', { x: 5, y: 6 }); chef.skills = proj('arc');
    const all = [mkEmplacement(poste), chef];
    serveAtPoste(PASSE, chef, poste, all);
    expect(isPosteManned(poste, all)).toBe(true); // pièce « occupée »…
    expect(servingCrewPresent(chef, all)).toBe(0); // … mais effectif 0 (chef non qualifié) → tooltip cohérent
  });

  it('isCrewQualified — feedback « Servir » du héros actif : vrai avec la Projectiles du Groupe, faux sinon', () => {
    const poste = mkPoste('baliste');
    const qualifie = mkActor('q', 'groupe', { x: 5, y: 6 }); qualifie.skills = proj('arbalete');
    const profane = mkActor('p', 'groupe', { x: 5, y: 6 }); profane.skills = proj('arc');
    expect(isCrewQualified(qualifie, poste)).toBe(true);
    expect(isCrewQualified(profane, poste)).toBe(false);
  });
});
