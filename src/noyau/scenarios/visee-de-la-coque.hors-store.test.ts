import type { BattleState } from '../etatDeBataille';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { ouvrirLeCombat, heroDuDuel } from '../combatDeTest.testkit';
import { testScenarios } from '../../scenes/test-scenarios';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { poserLesNavires, provenanceDesNavires } from '../planDeNavire';
import { buildOpaque, distanceDeCombat, cibleDegagee, losClear, makeLosMemo, pointVise } from '../monde/lineOfSight';
import { coteDeLEmpreinte, footprintChebyshev, footprintN, footprintTiles } from '../monde/footprint';
import { verticalTiles } from '../monde/relief';
import { placeCombatant } from '../monde/spawn';
import { heightAt, isWalkable, plancherPresent, tileAt, type Scene } from '../monde/scene';
import { regardSurLaGrille } from '../monde/opacite';
import { terrainDeCoque } from '../monde/terrain';
import { sceneMetresPerTile } from '../../geometry/grid';
import { advanceTurn } from '../combat/passageDuTour';
import { attackEnv, distanceDeLAttaque } from '../combat/environnement';
import { buildAiInput } from '../combat/vueIA';
import { chooseEnemyAction } from '../monde/ai';
import type { Combatant, Weapon } from '../../engine/types';
import { attaqueEnCours } from '../combat/attaqueEnCours';

/**
 * #4106 : une coque de navire posée par ses ponts (`surSesPonts`) se vise à la case du pont le plus haut de son empreinte
 * la plus proche du tireur qui soit en Ligne de Vue (`pointVise`), par chaque site qui vise une cible. LDB 13 l.114.
 */
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

type Case = { x: number; y: number; z: number; size: 'moyenne' };
const g = () => banc.getState();
const construire = (id: string) => testScenarios.find((s) => s.id === id)!.construire(idsDeTest, g().catalogue);
const cle = (c: Case) => `${c.x},${c.y},${c.z}`;
const BARGE_ENNEMIE = 'barge-pirate';
const ARC = (): Weapon => ({ uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 1 }, range: 30, qualities: [], loaded: true } as unknown as Weapon);

/** Les cases tenables du dehors : praticables, nage comprise, hors flottaison et hors cases des navires. */
function dehors(raw: Scene, scene: Scene): Case[] {
  const prov = provenanceDesNavires(raw, g().catalogue);
  const nage = new Set(['eau']);
  const out: Case[] = [];
  for (const { z } of scene.layers) for (let y = 0; y < scene.dimensions.h; y++) for (let x = 0; x < scene.dimensions.w; x++) {
    if (!isWalkable(scene, x, y, z, nage, g().catalogue)) continue;
    if (prov.flottaison.has(`${x},${y},0`) || prov.cases.has(`${x},${y},${z}`)) continue;
    out.push({ x, y, z, size: 'moyenne' });
  }
  return out;
}

/** La case `c` se tient à pied sec, sans nager. */
const aPiedSec = (scene: Scene, c: Case): boolean => isWalkable(scene, c.x, c.y, c.z, undefined, g().catalogue);

/** La case de plancher la plus haute de chaque colonne de l'empreinte de `coque`. */
function pontHaut(scene: Scene, coque: Combatant): Case[] {
  return footprintTiles(coque.pos!, footprintN(coque)).flatMap(({ x, y }) => {
    const zs = scene.layers.map((l) => l.z).filter((z) => plancherPresent(scene, x, y, z, g().catalogue));
    if (!zs.length) return [];
    const z = zs.reduce((a, b) => (heightAt(scene, x, y, b) > heightAt(scene, x, y, a) ? b : a));
    return [{ x, y, z, size: 'moyenne' }];
  });
}

/** La scène posée du scénario et la coque de l'entité `id`, posée à son ancre par `placeCombatant`. */
function navire(scenario: string, id: string): { raw: Scene; scene: Scene; coque: Combatant } {
  const raw = construire(scenario).scene;
  const scene = poserLesNavires(raw, g().catalogue);
  const e = raw.entities.find((x) => x.id === id)!;
  const coque = { id, footprint: coteDeLEmpreinte(e, g().catalogue) } as Combatant;
  placeCombatant(coque, scene, { x: e.pos.x, y: e.pos.y, z: e.z ?? 0 });
  return { raw, scene, coque };
}

/** Le pirate qui tient le camp de la barge. */
const TIMONIER = 'pirate-1';

/** La scène d'embuscade-fluviale où la barge des pirates, posée par ses ponts, reste en place et en lice : sans lignes de
 *  grappin qui la halent, ni équipage dont la chute la livrerait, son camp tenu par le seul `TIMONIER`. LDB 13 l.19 */
function sceneALaBargeSeule(): Scene {
  const scene = construire('embuscade-fluviale').scene;
  const horsDuCombat = new Set(scene.entities.filter((e) => !e.vehicule && e.id !== TIMONIER).map((e) => e.id));
  return {
    ...scene,
    entities: scene.entities.filter((e) => !horsDuCombat.has(e.id))
      .map(({ crewIds, ...e }) => (e.id === BARGE_ENNEMIE ? e : { ...e, ...(crewIds && { crewIds }) })),
    encounters: scene.encounters.map(({ grappins: _grappins, members, ...enc }) =>
      ({ ...enc, ...(members && { members: members.filter((m) => !horsDuCombat.has(m.entityId.id)) }) })),
  };
}

/** Le combat d'embuscade-fluviale réduit au héros, à la coque et au `TIMONIER`, le héros armé d'un arc à Tir rapide en
 *  `pos`. */
function combatContreLaCoque(pos: Case): { H: Combatant; coque: Combatant } {
  ouvrirLeCombat(banc, sceneALaBargeSeule(), [heroDuDuel()], 'enc-fluvial');
  const b = g().battle!;
  const coque = b.combatants.find((c) => c.id === BARGE_ENNEMIE)!;
  const H = b.combatants.find((c) => c.camp === 'groupe' && !c.aiControlled)!;
  for (const c of b.combatants) if (c !== H && c !== coque && c.id !== TIMONIER) c.dead = true;
  H.weapons = [ARC()];
  H.talents = [...(H.talents ?? []), { talentId: 'tir-rapide', times: 1 }];
  placeCombatant(H, g().scene, pos);
  return { H, coque };
}

describe('#4106 — la coque se vise au pont le plus haut de son empreinte', () => {
  it.each([
    ['a-bord-de-la-caraque', 'caraque'],
    ['a-bord-de-la-barge', 'barge'],
    ['embuscade-fluviale', BARGE_ENNEMIE],
  ])('%s : la coque est en vue de chaque case du dehors qui voit une case du pont le plus haut de son empreinte', (scenario, id) => {
    const { raw, scene, coque } = navire(scenario, id);
    expect(coque.surSesPonts).toBe(true);
    const voit = makeLosMemo(scene).clear;
    const pont = pontHaut(scene, coque);
    const cases = dehors(raw, scene);
    const vues = cases.filter((c) => cibleDegagee(scene, c, coque, voit)).map(cle);
    const attendues = cases.filter((c) => pont.some((p) => voit(c, p))).map(cle);
    expect(vues, `${vues.length} cases du dehors sur ${cases.length} voient la coque`).toEqual(attendues);
    expect(vues.length).toBeGreaterThan(0);
    for (const c of cases) expect(pont.map(cle)).toContain(cle(pointVise(scene, c, coque, voit) as Case));
  });

  it('la distance de tir vers la coque se mesure à la hauteur de la case visée', () => {
    const { raw, scene, coque } = navire('embuscade-fluviale', BARGE_ENNEMIE);
    const voit = makeLosMemo(scene).clear;
    const mpt = sceneMetresPerTile(scene);
    const mesures = dehors(raw, scene).map((c) => {
      const tireur = combattantDeTest({ id: 'tireur' });
      placeCombatant(tireur, scene, c);
      const horizontal = footprintChebyshev(tireur.pos!, 1, coque.pos!, footprintN(coque));
      const visee = Math.max(horizontal, verticalTiles(tireur.pos!.h ?? 0, pointVise(scene, c, coque, voit).h ?? 0, mpt));
      const ancre = Math.max(horizontal, verticalTiles(tireur.pos!.h ?? 0, coque.pos!.h ?? 0, mpt));
      return { tireur, visee, ancre };
    });
    const temoin = mesures.find((m) => m.visee !== m.ancre);
    expect(temoin, 'une case du dehors dont la distance à la case visée diffère de la distance à l’ancre').toBeDefined();
    for (const m of mesures) expect(distanceDeCombat(scene, m.tireur, coque)).toBe(m.visee);
  });

  it('le Tir rapide hors tour vise la coque par sa case visée', () => {
    const { raw, scene, coque: posee } = navire('embuscade-fluviale', BARGE_ENNEMIE);
    const voit = makeLosMemo(scene).clear;
    const pos = dehors(raw, scene).filter((c) => aPiedSec(scene, c) && cibleDegagee(scene, c, posee, voit) && !voit(c, posee.pos!))
      .sort((a, b) => footprintChebyshev(a, 1, posee.pos!, footprintN(posee)) - footprintChebyshev(b, 1, posee.pos!, footprintN(posee)))[0];
    expect(pos, 'une case de la rive qui ne voit la coque que par sa case visée').toBeDefined();
    const { H, coque } = combatContreLaCoque(pos);
    for (let i = 0; i < 8 && !g().pendingRoundStart; i++) advanceTurn(g, banc.setState);
    expect(g().pendingRoundStart).toBeTruthy();
    g().declencherLeTirPreventif(H.id, coque.id);
    expect(g().refus?.raison).toBeUndefined();
    expect(attaqueEnCours(g())?.targetId).toBe(coque.id);
  });

  it('le tir du joueur sur la coque se résout depuis chaque case qui ne la voit que par sa case visée', () => {
    const { raw, scene, coque: posee } = navire('embuscade-fluviale', BARGE_ENNEMIE);
    const voit = makeLosMemo(scene).clear;
    const cases = dehors(raw, scene).filter((c) => cibleDegagee(scene, c, posee, voit) && !voit(c, posee.pos!));
    expect(cases.length).toBeGreaterThan(0);
    const { H, coque } = combatContreLaCoque(cases[0]);
    const bloquees = cases.filter((c) => {
      placeCombatant(H, g().scene, c);
      return attackEnv(g, H, coque, H.weapons![0]).blocked;
    }).map(cle);
    expect(bloquees, `${bloquees.length} cases bloquées sur ${cases.length}`).toEqual([]);
  });

  it('l’IA tire sur la coque qu’elle ne voit que par sa case visée', () => {
    const { raw, scene, coque: posee } = navire('embuscade-fluviale', BARGE_ENNEMIE);
    const voit = makeLosMemo(scene).clear;
    const pos = dehors(raw, scene).filter((c) => aPiedSec(scene, c) && cibleDegagee(scene, c, posee, voit) && !voit(c, posee.pos!))
      .sort((a, b) => footprintChebyshev(a, 1, posee.pos!, footprintN(posee)) - footprintChebyshev(b, 1, posee.pos!, footprintN(posee)))[0];
    expect(pos, 'une case de la rive qui ne voit la coque que par sa case visée').toBeDefined();
    const { H, coque } = combatContreLaCoque(pos);
    const tour = buildAiInput(H, g);
    const action = chooseEnemyAction({ ...tour, heroes: tour.heroes.filter((c) => c.id === coque.id) });
    expect(action).toMatchObject({ kind: 'tir', targetId: coque.id });
  });

  it('une cible ordinaire, dans la cale sous le pont, se vise à sa propre case', () => {
    const { raw, scene } = navire('a-bord-de-la-caraque', 'caraque');
    const prov = provenanceDesNavires(raw, g().catalogue);
    const cale = [...prov.cases.keys()].map((k) => { const [x, y, z] = k.split(',').map(Number); return { x, y, z }; })
      .find((c) => scene.layers.some((l) => l.z !== c.z && plancherPresent(scene, c.x, c.y, l.z, g().catalogue) && heightAt(scene, c.x, c.y, l.z) > heightAt(scene, c.x, c.y, c.z)))!;
    expect(cale, 'une case de la caraque sous un plancher').toBeDefined();
    const humain = combattantDeTest({ id: 'humain' });
    placeCombatant(humain, scene, cale);
    const voit = makeLosMemo(scene).clear;
    for (const c of dehors(raw, scene)) {
      expect(pointVise(scene, c, humain, voit)).toEqual({ ...humain.pos, size: 'moyenne' });
      expect(cibleDegagee(scene, c, humain, voit)).toBe(losClear(scene, c, humain.pos!));
    }
  });

  it('la distance de tir se mesure à la case visée sous la fumée du combat (#5870)', () => {
    const { raw, scene, coque } = navire('a-bord-de-la-caraque', 'caraque');
    const mpt = sceneMetresPerTile(scene);
    const nette = makeLosMemo(scene).clear;
    const temoins = dehors(raw, scene).map((c) => {
      const tireur = combattantDeTest({ id: 'tireur' });
      placeCombatant(tireur, scene, c);
      const visee = pointVise(scene, c, coque, nette);
      const tiles = [{ x: visee.x, y: visee.y, z: c.z }];
      const battle = { combatants: [tireur, coque], zones: [{ id: 'fumee', kind: 'fumee', label: 'Fumée', tiles, blocksLoS: true, rounds: 9 }] } as unknown as BattleState;
      const enfumee = pointVise(scene, c, coque, makeLosMemo(scene, { fumee: tiles }).clear);
      const mesure = (h: number) => Math.max(footprintChebyshev(tireur.pos!, 1, coque.pos!, footprintN(coque)), verticalTiles(tireur.pos!.h ?? 0, h, mpt));
      return { distance: distanceDeLAttaque({ ...g(), scene, battle }, tireur, coque, ARC(), g().catalogue), attendue: mesure(enfumee.h ?? 0), nette: mesure(visee.h ?? 0) };
    });
    expect(temoins.map((m) => m.distance)).toEqual(temoins.map((m) => m.attendue));
    expect(temoins.some((m) => m.attendue !== m.nette), 'une case d’où la fumée change la distance').toBe(true);
  });

  it.each(['a-bord-de-la-caraque', 'a-bord-de-la-barge', 'embuscade-fluviale'])('%s : la coque arrête un regard qui passe sous son premier pont, pas celui qui passe au-dessus (#5854)', (scenario) => {
    const cat = g().catalogue;
    const scene = poserLesNavires(construire(scenario).scene, cat);
    const occ = buildOpaque(scene, cat);
    const coque = terrainDeCoque(cat);
    const colonnes = Array.from({ length: occ.w * occ.h }, (_, i) => ({ x: i % occ.w, y: Math.floor(i / occ.w) })).filter((c) => tileAt(scene, c.x, c.y, 0, cat) === coque);
    expect(colonnes.length).toBeGreaterThan(0);
    for (const c of colonnes) {
      const pont = Math.min(...scene.layers.filter(({ z }) => plancherPresent(scene, c.x, c.y, z, cat) && tileAt(scene, c.x, c.y, z, cat) !== coque).map(({ z }) => heightAt(scene, c.x, c.y, z)));
      const de = { x: c.x - 1, y: c.y }, vers = { x: c.x + 1, y: c.y };
      const nu = { ...occ, walls: new Set<string>(), aretes: new Map(), sols: occ.sols.map((h, i) => (i === c.y * occ.w + c.x ? h : -Infinity)) };
      const passe = (h: number) => !regardSurLaGrille(scene, cat, nu, de, vers, h, [h], true).arrete;
      expect([passe(pont - 0.1), passe(pont + 0.1)], `colonne ${c.x},${c.y}, pont à ${pont} m`).toEqual([false, true]);
    }
  });
});
