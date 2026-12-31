/**
 * Au déplacement libre (#7456), le contact, le niveau et les portes se lisent au bâti de la ville, sur la rue du n° 48.
 * LDB 15 l.12 ; LDB 62 l.161-162 ; LDB 13 l.114 ; LDB 85 l.373-374 ; LDB 14 l.177
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import type { SpellData } from '../data';
import { scenario as rueDu48 } from '../scenes/test-scenarios/rue-du-48';
import { testScene } from '../scenes/scene.testkit';
import { PASSE } from './laissezPasser.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import type { BattleState } from './etatDeBataille';
import { applyEffects } from './effets/effets';
import { portesDuMobile } from './marcheDuGroupe';
import { chooseEnemyAction } from './monde/ai';
import { combatantAtTile, combatantsWithinRadius, moveEnv } from './monde/combatGeometry';
import { decorVise } from './monde/decorVise';
import { espaceDeLaScene, memeNiveau } from './monde/espaceDeLaScene';
import { auContact, distanceDeContact } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import { basculerLaPorteBatie } from './monde/gestesDePorte';
import { type Scene, type SceneEntity } from './monde/scene';
import { applyMutation, captureMutation } from './monde/sceneInstance';
import type { Pt } from './monde/path';
import { positionPosee } from './monde/poseDuCorps';
import { terrainSousLeCorps } from './monde/spawn';

const cat = catalogueDuProcessus();
const M = 2;
let n = 0;
const rue: Scene = { ...rueDu48.construire(() => `e${n++}`, cat).scene, encounters: testScene().encounters };
const porte = espaceDeLaScene(rue, cat).bati.portes.find((p) => p.id.startsWith('emprise|greffe-sud|'))!;
const ouverte = basculerLaPorteBatie(rue, porte);

/** Un point à `long` mètres le long du mur de la porte et à `vers` mètres de son plan, la rue du côté positif. */
const SEUIL = { x: 29.9324, y: 39.1172 };
const auMur = (long: number, vers: number) => ({ x: SEUIL.x + (vers * porte.nx + long * porte.nz) / M, y: SEUIL.y + (vers * porte.nz - long * porte.nx) / M });
const pose = (p: { x: number; y: number; z?: number }, over: Partial<Combatant> = {}, scene = rue): Combatant =>
  combattantDeTest({ id: `${p.x},${p.y},${p.z ?? 0}`, ...over, pos: positionPosee(scene, p, cat) } as Partial<Combatant>);
/** Contact, distance de contact et distance de combat de deux corps, le même résultat dans les deux sens. */
function mesure(a: Combatant, b: Combatant, scene = rue) {
  const lu = (x: Combatant, y: Combatant) => ({ contact: auContact(scene, x, y, cat), m: distanceDeContact(scene, x, y, cat) * M, combat: distanceDeCombat(scene, x, y, cat) * M });
  expect(lu(b, a)).toEqual(lu(a, b));
  return lu(a, b);
}
const RUE = { x: 29.7, y: 41 };
const CHAMBRE = { x: 30.313, y: 38.733 };
/** Un point de la première volée du greffe, 1,65 case de long pour un étage. */
const surLaVolee = (x: number) => ({ x, y: 35.472, z: (x - 30.516) / 1.65 });

describe('le contact de deux corps', () => {
  it('se prend à 1,99 m et plus à 2,02 m', () => {
    const a = pose(RUE);
    expect(mesure(a, pose({ x: RUE.x, y: RUE.y + 1.99 / M }))).toMatchObject({ contact: true, m: expect.closeTo(1.99, 5) });
    expect(mesure(a, pose({ x: RUE.x, y: RUE.y + 2.02 / M }))).toMatchObject({ contact: false, m: expect.closeTo(2.02, 5) });
  });

  it('un Grand touche de plus loin, de ce que son corps dépasse celui d’un homme', () => {
    const homme = pose(RUE), a = (m: number, size?: Combatant['size']) => mesure(homme, pose({ x: RUE.x, y: RUE.y + m / M }, { size }));
    expect([a(2.4), a(2.4, 'grande'), a(2.5, 'grande')].map((r) => r.contact)).toEqual([false, true, false]);
    expect(a(2.4, 'grande').m).toBeCloseTo(2.4 - (0.8 - 0.36), 5);
    expect(a(0.1, 'grande').m).toBe(0);
  });

  it('ne passe ni un mur ni une porte close, passe la porte ouverte ; la distance de combat les ignore', () => {
    const [dehors, dedans, auDela, derriere] = [auMur(0, 0.7), auMur(0, -0.7), auMur(1.6, 0.7), auMur(1.6, -0.7)].map((p) => pose(p));
    expect(mesure(dehors, dedans)).toMatchObject({ contact: false, m: Infinity, combat: expect.closeTo(1.4, 3) });
    expect(mesure(dehors, dedans, ouverte)).toMatchObject({ contact: true, m: expect.closeTo(1.4, 3) });
    expect([rue, ouverte].map((s) => mesure(auDela, derriere, s).contact)).toEqual([false, false]);
    expect(mesure(dehors, auDela).contact).toBe(true);
  });

  it('ne passe pas un plancher, se prend sur une volée et de sa tête au palier', () => {
    const enorme = (x: number, z: number) => pose({ ...CHAMBRE, x, z }, { size: 'enorme' });
    expect(mesure(enorme(CHAMBRE.x, 1), enorme(CHAMBRE.x, 2))).toMatchObject({ contact: false, m: Infinity, combat: expect.closeTo(3.32 - 2 * 1.14, 2) });
    const volee = [31.1, 31.7, 32.1].map((x) => pose(surLaVolee(x))), palier = pose({ x: 32.6, y: 35.472, z: 1 });
    expect([mesure(volee[0], volee[1]), mesure(volee[2], palier), mesure(volee[0], palier)].map((r) => r.contact)).toEqual([true, true, false]);
    expect(mesure(volee[0], volee[1]).m).toBeCloseTo(Math.hypot(1.2, 3 * 0.6 / 1.65), 5);
  });
});

describe('le niveau et la place d’un corps', () => {
  it('le niveau suit la cote, à une enjambée près', () => {
    expect(memeNiveau(rue, { ...CHAMBRE, z: 1 }, { ...CHAMBRE, z: 2 }, cat)).toBe(false);
    expect(memeNiveau(rue, surLaVolee(31.1), surLaVolee(31.3), cat)).toBe(true);
    expect(memeNiveau(rue, surLaVolee(31.1), surLaVolee(31.6), cat)).toBe(false);
    expect(pose({ ...CHAMBRE, z: 2 }).pos!.h).toBeCloseTo(6.32, 6);
  });

  it('le survol désigne le corps dont le disque couvre le point, à son étage', () => {
    const [bas, haut] = [1, 2].map((z) => pose({ ...CHAMBRE, z }, { id: `etage-${z}` }));
    const sous = (dm: number, z: number) => combatantAtTile(rue, [bas, haut], CHAMBRE.x + dm / M, CHAMBRE.y, z, cat)?.id;
    expect([sous(0.35, 1), sous(0.35, 2), sous(0.37, 2), sous(0, 0)]).toEqual(['etage-1', 'etage-2', undefined, undefined]);
  });

  it('une aire prend le corps qu’elle touche, à son niveau', () => {
    const a = (m: number, size?: Combatant['size']) => pose({ x: RUE.x, y: RUE.y + m / M }, { id: `${m}`, size });
    expect(combatantsWithinRadius(rue, RUE, 0, 3 / M, [a(3.4, 'grande'), a(2.9), a(3.1), a(3.5, 'grande')]).map((c) => c.id)).toEqual(['2.9', '3.4']);
    const [bas, haut] = [1, 2].map((z) => pose({ ...CHAMBRE, z }, { id: `etage-${z}` }));
    expect(combatantsWithinRadius(rue, { ...CHAMBRE, z: 2 }, 0, 3, [bas, haut])).toEqual([haut]);
  });

  it('l’environnement d’un mobile porte les corps des autres, le plus petit traversé sans arrêt, et son rayon', () => {
    const corps = [pose(RUE, { id: 'mobile', size: 'moyenne' }), pose({ x: 30, y: 41 }, { id: 'grand', size: 'grande' }), pose({ x: 31, y: 41 }, { id: 'petit', size: 'petite' })];
    const env = moveEnv(rue, { combatants: corps, zones: [] } as unknown as BattleState, corps[0], cat);
    expect(env).toMatchObject({ rayonM: 0.36, corps: [{ p: corps[1].pos, rayonM: 0.8 }], corpsTraverses: [{ p: corps[2].pos }] });
    expect([env.blocked.size, env.noStop?.size]).toEqual([0, 0]);
    corps[1].mountId = 'mobile';
    corps[0].riderId = 'grand';
    expect(moveEnv(rue, { combatants: corps, zones: [] } as unknown as BattleState, corps[0], cat).corps).toEqual([]);
  });

  it('le terrain sous un corps est celui de la ville, partout', () => {
    expect(terrainSousLeCorps(rue, { ...CHAMBRE, z: 2 }, cat)).toBe(rue.layers[0].tiles[0]);
  });
});

describe('une porte de la ville s’actionne au contact', () => {
  const heros = combattantDeTest({ id: 'heros', camp: 'groupe' } as Partial<Combatant>);
  const figurant = (p: { x: number; y: number }): SceneEntity => ({ id: 'figurant', kind: 'personnage', creature: { id: 'humain' }, pos: p }) as SceneEntity;

  /** La partie sur `scene`, le mobile du monde (le groupe, ou l'actif du combat) en `p`. */
  function auMonde(mode: 'exploration' | 'battle', p: { x: number; y: number }, scene = rue, autres: Combatant[] = []) {
    const banc = ouvrirLeBanc({ catalogue: cat }), actif = { ...heros, pos: positionPosee(scene, p, cat) };
    const battle = { combatants: [actif, ...autres], order: [actif.id], turn: 0, zones: [], log: [], round: 1 } as unknown as BattleState;
    banc.setState({ scene, mode, party: [heros], partyPos: p, battle: mode === 'battle' ? battle : null });
    const g = banc.getState;
    return { banc, g, actionner: () => g().actionnerLaPorte(porte.id), etat: () => portesDuMobile(g()).find((x) => x.id === porte.id)?.kind, refus: () => g().refus?.raison.motif };
  }

  it.each(['exploration', 'battle'] as const)('ouverte puis fermée (%s), l’espace ne se refaisant qu’à son mouvement', (mode) => {
    const p = auMonde(mode, auMur(0, 1.5));
    const depart = espaceDeLaScene(p.g().scene!, cat), passe = () => espaceDeLaScene(p.g().scene!, cat).pour(0.36).cheminsDepuis(auMur(0, 1.5)).cout(auMur(0, -1.2)) !== null;
    expect([p.etat(), passe()]).toEqual(['door-closed', false]);
    expect([p.actionner(), p.etat(), passe()]).toEqual([true, 'door-open', true]);
    const ouvert = espaceDeLaScene(p.g().scene!, cat);
    expect(espaceDeLaScene({ ...p.g().scene!, flags: { ...p.g().scene!.flags, autre: true } }, cat)).toBe(ouvert);
    expect(ouvert).not.toBe(depart);
    expect([p.actionner(), p.etat(), passe()]).toEqual([true, 'door-closed', false]);
  });

  it.each(['exploration', 'battle'] as const)('fracassée par qui la touche, elle s’ouvre ; hors d’atteinte, rien ne se brise (%s, LSS 55 l.45)', (mode) => {
    const briser = (vers: number) => {
      const p = auMonde(mode, auMur(0, vers));
      const avant = p.etat();
      applyEffects(p.g, p.banc.setState, [{ type: 'ops', on: 'heros', heroId: heros.id, ops: [{ op: 'porteDuDecor', geste: 'briser', renverse: ['porte'] }] }] as never);
      return [avant, p.etat()];
    };
    expect(briser(1.5)).toEqual(['door-closed', 'door-open']);
    expect(briser(3)).not.toContain('door-open');
  });

  it.each(['exploration', 'battle'] as const)('refusée hors du contact (%s)', (mode) => {
    const p = auMonde(mode, auMur(0, 2.1));
    expect([p.actionner(), p.refus()]).toEqual([false, 'accesHorsDePortee']);
    expect(auMonde(mode, auMur(0, 1.99)).actionner()).toBe(true);
  });

  it('refusée sur la course de son battant : le mobile, un figurant, un combattant ; un mort n’y est plus', () => {
    const dansLaCourse = auMur(0, -0.4), dehors = auMur(0, 1.5);
    expect(auMonde('exploration', dansLaCourse).actionner()).toBe(false);
    for (const scene of [rue, ouverte]) {
      const p = auMonde('exploration', dehors, { ...scene, entities: [...scene.entities, figurant(dansLaCourse)] });
      expect([p.actionner(), p.refus()]).toEqual([false, 'corpsDansLaPorte']);
    }
    const garde = pose(dansLaCourse, { id: 'garde' });
    expect(auMonde('battle', dehors, ouverte, [garde]).actionner()).toBe(false);
    expect(auMonde('battle', dehors, ouverte, [{ ...garde, dead: true }]).actionner()).toBe(true);
  });

  it('« Coup de vent » la claque, sauf un corps sur sa course ; LDB 47 l.107', () => {
    const claquee = (scene: Scene) => {
      const { banc, g, etat } = auMonde('exploration', auMur(0, 1.5), scene), sort = g().catalogue['spells.json']!.find((x) => x.id === 'coup-de-vent') as SpellData;
      applyCast(g, banc.setState, PASSE, g().party[0], [decorVise(g().scene, porte.id, cat)!], sort, { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult, false, undefined, {});
      return etat();
    };
    expect([claquee(ouverte), claquee({ ...ouverte, entities: [...ouverte.entities, figurant(auMur(0, -0.4))] })]).toEqual(['door-closed', 'door-open']);
  });

  it('l’IA qu’elle enferme s’écarte de sa course, puis l’ouvre, d’un côté comme de l’autre (#7605)', () => {
    const arme = { weapons: [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }], movement: 4 } as unknown as Partial<Combatant>;
    const decision = (ici: Pt, la: Pt) => {
      const moi = pose(ici, { ...arme, id: 'moi', camp: 'ennemis' }), lui = pose(la, { ...arme, id: 'lui', camp: 'groupe' });
      const p = auMonde('battle', ici, rue, [lui]), battle = { ...p.g().battle!, combatants: [moi, lui], order: ['moi', 'lui'], movementUsed: 0, reachable: new Map() };
      return chooseEnemyAction({ enemy: moi, heroes: [lui], scene: rue, env: moveEnv(rue, battle, moi, cat), movement: 4, spells: [], manoeuvresSurSoiOffertes: [], perceived: () => new Set(), catalogue: cat });
    };
    for (const [ici, la] of [[auMur(0, -0.7), RUE], [auMur(-0.7, -0.8), RUE], [auMur(0.7, -0.8), RUE], [RUE, CHAMBRE]] as const) {
      const pas = decision(ici, la);
      if (pas.kind !== 'deplacement') throw new Error(`il devait s’écarter : ${JSON.stringify(pas)}`);
      expect(decision(pas.to, la)).toEqual({ kind: 'ouvrirLaPorte', porte: porte.id, thenTargetId: 'lui' });
      expect(auMonde('battle', pas.to).actionner()).toBe(true);
    }
  });

  it('la sauvegarde garde son état', () => {
    const p = auMonde('exploration', auMur(0, 1.5));
    p.actionner();
    const rejouee = applyMutation(rue, JSON.parse(JSON.stringify(captureMutation(p.g().scene!, rue))));
    expect(auMonde('exploration', auMur(0, 1.5), rejouee).etat()).toBe('door-open');
  });
});
