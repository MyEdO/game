import { elanFixe } from '../engine/elan.testkit';
import { ligneDeRegle, refDeRegle } from '../engine/reglesChiffrees';
import { describe, it, expect } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { scenario } from '../scenes/test-scenarios/a-bord-de-la-caraque';
import { poserLesNavires, provenanceDesNavires } from './planDeNavire';
import { basculerLesVolets } from './monde/fermetures';
import { aDesVolets } from './monde/scene';
import type { Pt } from './monde/path';
import { attackEnv } from './combat/environnement';
import type { Get } from './flowTypes';
import type { Combatant, Weapon, ShipPoste } from '../engine/types';
import type { Scene } from './monde/scene';
import type { LigneDeModificateur } from '../engine/types';
import { ligneDe } from '../engine/modLine.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

/**
 * #248 — COUVERT DE PONT au calcul de touche. Un défenseur SERVANT un poste couvert (MSRC 39 l.107,
 * Plat-bord = « couverture moyenne » → tir Difficile −20 ; Sabord/Murs blindés = totale −30) reçoit sa
 * classe par le MÊME chemin que le couvert de terrain (`couvertLePlusProtecteur`, puis la rangée de la classe dans
 * `cible-sous-couverture`) — aucun modificateur parallèle. Mêlée non affectée.
 */
const bow = { name: 'Arc', type: 'distance' } as unknown as Weapon;
const sword = { name: 'Épée', type: 'melee' } as unknown as Weapon;
const mk = (id: string, camp: 'groupe' | 'ennemis', x: number): Combatant =>
  (blessuresSurLeProfil({ id, name: id, camp, size: 'moyenne', pos: { x, y: 5 }, conditions: [], talents: [], liveTraits: [], skills: [], weapons: [], movement: 4, loaded: true, advantage: elanFixe(0),
     characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
     wounds: blessuresDeBase(12), armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } })) as unknown as Combatant;
const clearScene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'jour', metresPerTile: 2,
     layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

/** Coque-témoin portant un poste dont `tgt` fait partie de l'équipage (source `crewPosteOf`). Hors LdV
 *  (sans `pos`) → jamais compté comme occupant/bloqueur. `cover` absent = servant à découvert. */
const hullServing = (cover?: 'moyenne' | 'totale', upgrades?: { id: string }[]): Combatant =>
  ({ id: 'hull', name: 'coque', camp: 'ennemis', conditions: [], wounds: { current: 30, max: 30 },
     ...(upgrades ? { creatureId: 'cogue', upgrades } : {}),
     postes: [{ crewIds: ['tgt'], cover } as unknown as ShipPoste] }) as unknown as Combatant;

function envFor(weapon: Weapon, hull?: Combatant) {
  const attacker = mk('att', 'ennemis', 5); // enemy : pas de « Tir en bougeant » par défaut (bruit héros)
  const target = mk('tgt', 'ennemis', 8);
  const combatants = hull ? [attacker, target, hull] : [attacker, target];
  const get = (() => ({ scene: clearScene(), battle: { combatants, movementUsed: 0 }, facing: {}, gameTime: 12 * 60 })) as unknown as Get;
  return attackEnv(get, attacker, target, weapon).env;
}
const cover = (env: LigneDeModificateur[]) => ligneDe(env, refDeRegle('cible-sous-couverture'));

describe('#248 — couvert de pont raccordé au calcul de touche', () => {
  it('tir contre servant à poste `totale` → −30 (Sabord/Murs blindés)', () => {
    expect(cover(envFor(bow, hullServing('totale')))).toMatchObject({ value: -30 });
  });
  it('tir contre servant à poste `moyenne` → −20 (Plat-bord, « couverture moyenne » = Difficile)', () => {
    expect(cover(envFor(bow, hullServing('moyenne')))).toMatchObject({ value: -20 });
  });
  it('tir contre servant d’un poste à découvert sur une coque à Sabord → −30 (MDG 56 l.168)', () => {
    expect(cover(envFor(bow, hullServing(undefined, [{ id: 'sabord' }])))).toMatchObject({ value: -30 });
  });
  it('tir contre cible SANS couvert (aucun poste) → aucune ligne de couvert', () => {
    expect(envFor(bow)).toEqual([]);
    expect(envFor(bow, hullServing(undefined))).toEqual([]); // servant à découvert (poste sans cover)
  });
  it('MÊLÉE contre servant à poste `totale` → NON affectée (aucune ligne de couvert)', () => {
    expect(cover(envFor(sword, hullServing('totale')))).toBeUndefined();
  });
});

/**
 * #1680 ligne 15 — le couvert d'une STRUCTURE D'ARÊTE arrive au JET par le même chemin (rangée de
 * `cible-sous-couverture`). `AA 76 l.15` : la Pénalité de Couvert d'une Structure EST la Difficulté par
 * défaut d'un assaillant qui tire sur qui s'y abrite. Les deux structures ci-dessous sont celles que la
 * Diligence porte réellement : `mur-a-ossature-en-bois` (Complexe −10, 516 arêtes) et
 * `cloture-en-clayonnage` (Intermédiaire +0, 19 arêtes — le canon ne lui accorde aucune protection).
 */
describe('#1680 — le couvert d’une Structure d’arête arrive au calcul de touche', () => {
  /** Tireur en (5,5), cible en (8,8) : approche DIAGONALE dont un seul contournement est muré — le tir
   *  passe par l'extrémité, et l'arête N de la cible l'abrite. */
  const envAvecArete = (structure?: string, window?: boolean) => {
    const attacker = mk('att', 'ennemis', 5);
    const target = { ...mk('tgt', 'ennemis', 8), pos: { x: 8, y: 8 } } as Combatant;
    const scene = { ...clearScene(), walls: structure ? [{ x: 8, y: 8, side: 'N', structure, ...(window ? { window } : {}) }] : [] } as unknown as Scene;
    const get = (() => ({ scene, battle: { combatants: [attacker, target], movementUsed: 0 }, facing: {}, gameTime: 12 * 60 })) as unknown as Get;
    return attackEnv(get, attacker, target, bow).env;
  };

  it('mur à ossature en bois (Complexe) → ligne « Couvert (imparfaite) » à −10 au jet', () => {
    const ligne = cover(envAvecArete('mur-a-ossature-en-bois'))!;
    expect(ligne).toEqual(ligneDeRegle('cible-sous-couverture', 'imparfaite'));
    expect(ligne).toMatchObject({ value: -10 });
  });

  it('clôture en clayonnage (Intermédiaire) → AUCUNE ligne : le canon lui donne +0', () => {
    expect(cover(envAvecArete('cloture-en-clayonnage'))).toBeUndefined();
  });

  it('la même arête FENÊTRÉE perd son cran (AA 77 l.30) → plus aucune ligne de couvert', () => {
    expect(cover(envAvecArete('mur-a-ossature-en-bois', true))).toBeUndefined();
  });

  it('témoin sans arête → aucune ligne de couvert', () => {
    expect(cover(envAvecArete())).toBeUndefined();
  });
});

describe('le Sabord d’un navire posé dans la scène (MDG 56 l.168)', () => {
  const cat = catalogueDuProcessus();
  const enScene = (): Scene => poserLesNavires(scenario.construire(idsDeTest, cat).scene, cat);
  /** Le couvert du servant posé en `cible`, tiré de `depuis`, à bord de la caraque du scénario, ses volets ouverts ou clos. */
  const vise = (depuis: Pt, cible: Pt, ouverts: boolean) => {
    const scene = enScene();
    const navire = scene.entities.find((e) => e.vehicule)!;
    const vue = ouverts ? scene.walls!.filter(aDesVolets).reduce(basculerLesVolets, scene) : scene;
    const coque = { ...hullServing(undefined, navire.upgrades as { id: string }[]), id: navire.id, creatureId: 'caraque', postes: [] };
    const [att, tgt] = [{ ...mk('att', 'ennemis', 0), pos: depuis }, { ...mk('tgt', 'ennemis', 0), pos: cible }];
    const get = (() => ({ scene: vue, battle: { combatants: [att, tgt, coque], movementUsed: 0 }, facing: {}, gameTime: 12 * 60 })) as unknown as Get;
    const { env, blocked } = attackEnv(get, att, tgt, bow);
    return blocked ?? cover(env);
  };

  it('ouvert, il couvre totalement qui se tient derrière ; clos, aucun tir ne passe', () => {
    const scene = enScene();
    const { x, y, z = 0 } = scene.walls!.find((w) => aDesVolets(w) && w.side === 'N')!;
    const { cases } = provenanceDesNavires(scene, cat);
    const [dedans, dx] = cases.has(`${x},${y},${z}`) ? [{ x, y, z }, -1] : [{ x, y: y - 1, z }, 1];
    const dehors = { x, y: dedans.y + dx * 2, z };
    expect([vise(dehors, dedans, true), vise(dehors, dedans, false)]).toEqual([expect.objectContaining({ value: -30 }), 'ligneDeVue']);
  });

  it('sur le pont, il ne couvre personne', () => {
    expect(vise({ x: 13, y: 4, z: 2 }, { x: 14, y: 4, z: 2 }, true)).toBeUndefined();
  });
});
