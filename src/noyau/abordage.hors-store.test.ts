/**
 * L'abordage d'un pont à l'autre (#6523) : deux barges bord à bord. Sans Plat-bord, le pont ne couvre pas et l'on passe en
 * marchant (MDG 56 l.170) ; le Plat-bord installé (MSRC 39 l.107) borde le pont principal d'une Structure qui s'enjambe à
 * son allège (LDB 15 l.55), par-dessus laquelle on frappe avec son couvert (arbitrage #4105 du 2026-11-13), et qui couvre
 * au tir qui se tient sur le pont (AA 76 l.15). Entre deux ponts qui diffèrent de plus d'un pas, une escalade facile, sans
 * Test, à demi-vitesse, dans les deux sens (LDB 15 l.53, l.55 ; CRB 032 l.13), le Plat-bord y ajoutant son allège
 * (LDB 15 l.55) ; la vue et le contact s'y jugent par le relief, et un Grimpant y passe d'un pas normal (LDB 85 l.160-162).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { refDeRegle } from '../engine/reglesChiffrees';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import {
  BARGE,
  NAVIRE_A_PORTE,
  PLAT_BORD,
  bargeDuLivreDeTest,
  navireAPorteDuLivreDeTest,
  platBordDuLivreDeTest,
  vehiculeDuLivreDeTest,
} from './navireDuLivreDeTest.testkit';
import { pontsDeLaFiche } from './pontsDeLaFiche';
import { buildScene } from './mapSpec';
import { sceneEnJeu } from './lisiere';
import { pontsAuContact, provenanceDesNavires, type PoseDemandee } from './planDeNavire';
import { deplacerLeNavire } from './monde/sceneInstance';
import { aretesA } from './monde/wallIndex';
import { reachable, traverseeDe, tileKey, type Pt } from './monde/path';
import { casesDeLArete, setStructureDown, structureIsDown, type Scene, type SceneEntity } from './monde/scene';
import { mouvementDeLaChute, planFranchissement } from './fallMove';
import { sceneMetresPerTile } from '../geometry/grid';
import { capacitesDuPas, franchissementsDeLaScene } from './aretes';
import { aretesDeLaScene, toutesLesAretesDeLaScene } from './monde/aretes';
import { distanceDeContact } from './monde/footprint';
import { lineOfSightCover } from './monde/lineOfSight';
import { placeCombatant } from './monde/spawn';
import { donnerUnTourNeuf } from './combatDeTest.testkit';
import { attackEnv } from './combat/environnement';
import { runEnemyAI } from './combat/tourDeLIA';
import type { Get } from './flowTypes';
import { montantDe, type Combatant, type Weapon } from '../engine/types';
import { poserLEtat } from '../engine/poseDesEtats';
import { decorBoiteDeTest } from './monde/sceneCatalogue.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ligneDe } from '../engine/modLine.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { sauverLeBanc, chargerSurLeBanc } from './persistance/save.testkit';
import { COND } from '../engine/etatsNommes';

/** Une barge du livre de test au pont principal à 1,95 m, plus d'un pas au-dessus de celui de `BARGE` (0,8 m). */
const HAUTE = 'barge-haute-du-livre-de-test';
/** Une barge du livre de test à la Pénalité de Couvert Complexe (AA 76 l.28). */
const COMPLEXE = 'barge-complexe-du-livre-de-test';
const bargeComplexe = bargeDuLivreDeTest(COMPLEXE);
/** Un décor de pont au couvert moyen. */
const CAISSE = { ...decorBoiteDeTest(idDeFixture('prop', 'caisse-de-pont-du-livre-de-test')), cover: 'moyenne' as const };
const CAT = catalogueAvec({
  'vehicles.json': [
    bargeDuLivreDeTest(),
    bargeDuLivreDeTest(HAUTE, 1.95),
    navireAPorteDuLivreDeTest(),
    { ...bargeComplexe, hull: { ...bargeComplexe.hull!, couvertPenalty: 'complexe' } },
  ],
  'props.json': [CAISSE],
  ...platBordDuLivreDeTest(),
});
const PONT = 1;

/** La barge `id` du type `ref` au cap O, son empreinte en (x, y) : ses ponts de 5 × 3 cases de (x − 1, y) à (x + 3, y + 2). */
const barge = (id: string, ref: string, x: number, y: number, platBord: boolean): SceneEntity =>
  ({ id, kind: 'personnage', vehicule: { id: ref }, pos: { x, y }, facing: 'O', ...(platBord ? { upgrades: [{ id: PLAT_BORD }] } : {}) });

/** Une rade de 16 × 12 cases d'eau, le navire `a` du type `refDeA` (ponts y 3-5) bord à bord avec le navire `b` du type
 *  `refDeB` (ponts y 6-8) : l'arête partagée est le côté nord des cases (5..9, 6) de leurs ponts. */
const rade = (platBord: boolean, autres: SceneEntity[] = [], refDeB = BARGE, refDeA = BARGE): Scene => buildScene({
  id: 'rade', label: 'Rade', size: [16, 12], terrain: 'eau', entities: [barge('a', refDeA, 6, 3, platBord), barge('b', refDeB, 6, 6, platBord), ...autres],
}, CAT);

const surLePont = (x: number, y: number): Required<Pt> => ({ x, y, z: PONT });
/** La case de `p`, sa couche comprise (0 quand la position la tait). */
const caseDe = (p: Pt | undefined): Required<Pt> => ({ x: p!.x, y: p!.y, z: p!.z ?? 0 });

const BAS: Required<Pt> = { x: 7, y: 5, z: PONT };
/** La case du pont de `NAVIRE_A_PORTE` (couche 0, à 0 m) voisine de `HAUT`. */
const BAS0: Required<Pt> = { x: 7, y: 5, z: 0 };
const HAUT: Required<Pt> = { x: 7, y: 6, z: PONT };

/** Les arêtes d'escalade de `scene` posée dont les deux cases sont aux ponts de deux navires différents. */
const flancs = (scene: Scene): string[] => {
  const { cases } = provenanceDesNavires(scene, CAT);
  return (scene.walls ?? []).filter((w) => {
    if (!w.climb || (w.side !== 'N' && w.side !== 'E')) return false;
    const [p, q] = casesDeLArete(w.x, w.y, w.side).map((c) => cases.get(`${c.x},${c.y},${w.z ?? 0}`));
    return !!p && !!q && p !== q;
  }).map((w) => `${w.x},${w.y},${w.side},${w.z ?? 0}`).sort();
};

const coque = (id: string, platBord: boolean, type = BARGE): Combatant =>
  combattantDeTest({ id, creatureId: type, bodyShape: 'vehicule', ...(platBord ? { upgrades: [{ id: PLAT_BORD }] } : {}) });
const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 3 }, qualities: [] } as unknown as Weapon;
const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

/** La ligne de couvert de l'attaque de `de` sur `vers` à l'arme `arme`, dans la rade posée avec `autres`, la barge `b` du
 *  type `refDeB`, la cible au corps `corps` et Surprise si `surpris`. */
function couvertDeLAttaque(platBord: boolean, de: Pt, vers: Pt, arme: Weapon,
  { refDeB = BARGE, corps = {}, surpris = false, autres = [] }: { refDeB?: string; corps?: Partial<Combatant>; surpris?: boolean; autres?: SceneEntity[] } = {}): number | undefined {
  const attaquant = combattantDeTest({ id: 'att', camp: 'ennemis', pos: de });
  const cible = combattantDeTest({ id: 'cib', camp: 'groupe', pos: vers, ...corps });
  if (surpris) poserLEtat(cible, COND.surpris, 1, CAT);
  const combatants = [attaquant, cible, coque('a', platBord), coque('b', platBord, refDeB)];
  const get = (() => ({ scene: sceneEnJeu(rade(platBord, autres, refDeB), CAT), battle: { combatants, movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: CAT })) as unknown as Get;
  const ligne = ligneDe(attackEnv(get, attaquant, cible, arme).env, refDeRegle('cible-sous-couverture'));
  return ligne && montantDe(ligne);
}

describe('barge contre barge, bord à bord (#6523)', () => {
  it('sans Plat-bord : on passe d’un pont à l’autre en marchant, et la mêlée de pont à pont est sans couvert (MDG 56 l.170)', () => {
    const scene = sceneEnJeu(rade(false), CAT);
    expect(reachable(scene, surLePont(7, 5), 1, { blocked: new Set() }, CAT).has('7,6,1')).toBe(true);
    expect(couvertDeLAttaque(false, surLePont(7, 6), surLePont(7, 5), epee)).toBeUndefined();
  });

  it('Plat-bord installé : l’arête partagée s’enjambe à son allège (LDB 15 l.55), jamais en marchant', () => {
    const scene = sceneEnJeu(rade(true), CAT);
    expect(reachable(scene, surLePont(7, 5), 1, { blocked: new Set() }, CAT).has('7,6,1')).toBe(false);
    expect(planFranchissement(scene, surLePont(7, 5), surLePont(7, 6), CAT)).toEqual({ kind: 'enjamber', to: surLePont(7, 6), allege: 1 });
    expect(capacitesDuPas(scene, surLePont(7, 5), surLePont(7, 6))).toEqual(['enjamber']);
  });

  it('Plat-bord installé : la mêlée par-dessus (arbitrage #4105) et le tir (MSRC 39 l.107) sont à −20', () => {
    expect(couvertDeLAttaque(true, surLePont(7, 6), surLePont(7, 5), epee)).toBe(-20);
    expect(couvertDeLAttaque(true, surLePont(9, 8), surLePont(9, 5), arc)).toBe(-20);
  });

  it('le couvert au tir vaut sur tout le pont, loin du bord (MSRC 39 l.107, AA 76 l.15)', () => {
    expect(couvertDeLAttaque(true, surLePont(9, 4), surLePont(6, 4), arc)).toBe(-20);
    expect(couvertDeLAttaque(false, surLePont(9, 4), surLePont(6, 4), arc)).toBeUndefined();
  });

  it('la coque visée ne se couvre pas de son propre pont (AA 76 l.15 : le couvert est celui des cibles sur la Structure)', () => {
    const attaquant = combattantDeTest({ id: 'att', camp: 'ennemis', pos: surLePont(7, 4) });
    const visee = { ...coque('b', true), pos: surLePont(7, 7) };
    const get = (() => ({ scene: sceneEnJeu(rade(true), CAT), battle: { combatants: [attaquant, coque('a', true), visee], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: CAT })) as unknown as Get;
    expect(ligneDe(attackEnv(get, attaquant, visee, arc).env, refDeRegle('cible-sous-couverture'))).toBeUndefined();
  });

  it('deux Plats-bords au contact : un seul segment par arête partagée', () => {
    const scene = sceneEnJeu(rade(true), CAT);
    for (let x = 5; x <= 9; x++) expect(aretesA(scene, x, 6, 'N', PONT), `arête (${x}, 6, N)`).toHaveLength(1);
  });
});

describe('le couvert propre de la barge, au tir sur qui se tient sur son pont (AA 76 l.15 ; AA 76 l.28 ; LDB 16 l.133-139)', () => {
  const tir = (opts: Parameters<typeof couvertDeLAttaque>[4] = {}, platBord = false) =>
    couvertDeLAttaque(platBord, surLePont(7, 5), surLePont(7, 8), arc, { refDeB: COMPLEXE, ...opts });
  const caisse: SceneEntity = { id: 'caisse', kind: 'prop', z: PONT, pos: { x: 7, y: 7 }, decor: { id: CAISSE.id } } as SceneEntity;

  it('le héros sur le pont d’une barge Complexe : −10', () => {
    expect(tir()).toBe(-10);
  });

  it('le même héros Surpris : aucune ligne de couvert, Plat-bord installé ou non', () => {
    expect(tir({ surpris: true })).toBeUndefined();
    expect(tir({ surpris: true }, true)).toBeUndefined();
    expect(couvertDeLAttaque(true, surLePont(9, 8), surLePont(9, 5), arc, { surpris: true }), 'le Plat-bord de l’arête traversée').toBeUndefined();
  });

  it('Surpris derrière un décor couvrant : la ligne du décor reste', () => {
    expect(tir({ surpris: true, autres: [caisse] })).toBe(-20);
  });

  it('un objet inanimé sur le pont : aucune ligne de couvert', () => {
    expect(tir({ corps: { bodyShape: 'objet' } })).toBeUndefined();
  });

  it('la mêlée de pont à pont reste sans couvert (MDG 56 l.170)', () => {
    expect(couvertDeLAttaque(false, surLePont(7, 5), surLePont(7, 6), epee, { refDeB: COMPLEXE })).toBeUndefined();
  });
});

describe('le pourtour du pont principal (MSRC 39 l.107)', () => {
  it('borde exactement le dehors de la coque au pont principal, jamais le toit de cabine', () => {
    const aretes = (pontsDeLaFiche(BARGE, CAT).apportDe(PLAT_BORD)?.walls ?? []).map((w) => `${w.x},${w.y},${w.side},${w.z}`).sort();
    const attendues = [
      ...[0, 1, 2, 3, 4].flatMap((x) => [`${x},0,N,1`, `${x},2,S,1`]),
      ...[0, 1, 2].flatMap((y) => [`0,${y},O,1`, `4,${y},E,1`]),
    ].sort();
    expect(aretes).toEqual(attendues);
  });
});

describe('l’arête partagée abattue, puis un navire s’écarte (#6523)', () => {
  const auteur = rade(true);
  const abattue = setStructureDown(structuredClone(sceneEnJeu(auteur, CAT)), 7, 6, 'N', PONT, true);
  const segment = (s: Scene, y: number) => aretesA(s, 7, y, 'N', PONT)[0];
  const ecarter = (id: string, vers: PoseDemandee) => deplacerLeNavire(abattue, auteur, id, vers, CAT)!;

  it('le navire dont le segment n’est pas posé s’écarte : la brèche reste à l’autre, son bord s’en va debout', () => {
    const apres = ecarter('a', { pos: { x: 6, y: 1 }, facing: 'O' });
    expect(structureIsDown(apres, segment(apres, 6))).toBe(true);
    expect(structureIsDown(apres, segment(apres, 4))).toBe(false);
  });

  it('le navire dont le segment est posé s’écarte : sa brèche part avec lui, le bord de l’autre est debout', () => {
    const apres = ecarter('b', { pos: { x: 6, y: 8 }, facing: 'O' });
    expect(structureIsDown(apres, segment(apres, 6))).toBe(false);
    expect(structureIsDown(apres, segment(apres, 8))).toBe(true);
  });
});

describe('au combat, sur les deux barges (#6523)', () => {
  let banc: Banc;
  beforeEach(() => {
    resetSceneRegistry();
    banc = ouvrirLeBanc({ catalogue: CAT });
    banc.getState().ensemencerLeTirage(7);
  });
  /** La rade au combat (`rade`) et `autres` membres de la rencontre, le héros parti de la case `depart` du pont. */
  const auCombat = ({ autres = [], depart = surLePont(7, 4), platBord = true, refDeB = BARGE, refDeA = BARGE }: { autres?: SceneEntity[]; depart?: Pt; platBord?: boolean; refDeB?: string; refDeA?: string } = {}) => {
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    const auteur = rade(platBord, [{ id: 'depart', kind: 'heroStart', z: depart.z ?? 0, pos: { x: depart.x, y: depart.y } }, ...autres], refDeB, refDeA);
    auteur.encounters = [{ id: 'enc', members: [{ entityId: { id: 'a' } }, { entityId: { id: 'b' } }, ...autres.map((e) => ({ entityId: { id: e.id } }))] }];
    banc.getState().lancerLaScene(auteur);
    banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
    return (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  };
  /** Un pirate hostile de la rencontre, posé en `pos` du pont principal. */
  const pirate = (pos: Pt): SceneEntity => ({ id: 'pirate', kind: 'personnage', z: pos.z ?? 0, pos: { x: pos.x, y: pos.y },
    statblock: { type: 'statblock', label: 'Pirate', char: { M: 4, B: 12, 'capacite-de-combat': 40, force: 30, endurance: 30, agilite: 30, initiative: 30 } } });
  const bord = (p: Pt | undefined) => p && provenanceDesNavires(banc.getState().scene!, CAT).cases.get(`${p.x},${p.y},${p.z ?? 0}`);

  it('l’IA hostile enjambe le Plat-bord et monte à bord', () => {
    const combattant = auCombat({ autres: [pirate(surLePont(7, 6))] });
    expect(bord(banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!.pos)).toBe('a');
    expect(bord(combattant('pirate').pos)).toBe('b');
    donnerUnTourNeuf(banc, 'pirate');
    runEnemyAI(banc.getState, banc.setState, 'pirate');
    banc.reprendreLesEnAttente();
    expect(bord(combattant('pirate').pos)).toBe('a');
  });

  it('la sauvegarde rend la brèche du Plat-bord portée par le navire qui avance', () => {
    auCombat();
    banc.setState({ scene: setStructureDown(banc.getState().scene!, 7, 3, 'N', PONT, true) });
    expect(banc.getState().avancerLeNavire('a', 2)).toBe(2);
    const { scene } = banc.getState();
    expect(structureIsDown(scene!, aretesA(scene!, 5, 3, 'N', PONT)[0])).toBe(true);
    const texte = sauverLeBanc(banc);
    const relu = ouvrirLeBanc({ catalogue: CAT });
    chargerSurLeBanc(relu, texte);
    relu.recomposer(CAT);
    expect(relu.getState().scene).toEqual(scene);
  });

  describe('d’un pont à l’autre, plus d’un pas plus haut', () => {
    it.each([
      { platBord: false, cout: 2 },
      { platBord: true, cout: 3 },
    ])('le héros monte puis redescend par `franchirLArete`, $cout cases chaque fois (Plat-bord $platBord)', ({ platBord, cout }) => {
      auCombat({ depart: BAS, platBord, refDeB: HAUTE });
      const heros = () => banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
      placeCombatant(heros(), banc.getState().scene, BAS, CAT);
      for (const [de, vers] of [[BAS, HAUT], [HAUT, BAS]]) {
        expect(heros().pos).toMatchObject(de);
        donnerUnTourNeuf(banc, heros().id);
        banc.getState().franchirLArete(vers, 'escalade');
        expect(heros().pos).toMatchObject(vers);
        expect(banc.getState().battle!.movementUsed).toBe(cout);
        expect(banc.getState().pendingCascade ?? null, 'aucune chute ouverte').toBeNull();
      }
    });

    it.each([
      { sens: 'monte à bord', heros: { x: 7, y: 7, z: PONT }, depart: BAS, arrivee: 'b' },
      { sens: 'descend à bord', heros: { x: 7, y: 4, z: PONT }, depart: HAUT, arrivee: 'a' },
    ])('l’IA hostile $sens en escalade, sans ouvrir de chute', ({ heros, depart, arrivee }) => {
      const combattant = auCombat({ autres: [pirate(depart)], depart: heros, refDeB: HAUTE });
      expect(bord(combattant('pirate').pos)).not.toBe(arrivee);
      donnerUnTourNeuf(banc, 'pirate');
      runEnemyAI(banc.getState, banc.setState, 'pirate');
      banc.reprendreLesEnAttente();
      expect(bord(combattant('pirate').pos)).toBe(arrivee);
      expect(banc.getState().pendingCascade?.participants.some((e) => e.kind === 'declaration-de-chute' || e.kind === 'chute-volontaire') ?? false, 'aucune chute ouverte').toBe(false);
    });
  });

  describe('d’un pont bas de la couche 0 au pont haut de la couche 1 (#6633)', () => {
    it.each([
      { platBord: false, cout: 2 },
      { platBord: true, cout: 3 },
    ])('le héros monte puis redescend par `franchirLArete`, sans Test, $cout cases chaque fois (Plat-bord $platBord)', ({ platBord, cout }) => {
      auCombat({ depart: BAS0, platBord, refDeA: NAVIRE_A_PORTE, refDeB: HAUTE });
      const heros = () => banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
      placeCombatant(heros(), banc.getState().scene, BAS0, CAT);
      for (const [de, vers] of [[BAS0, HAUT], [HAUT, BAS0]]) {
        expect(caseDe(heros().pos)).toEqual(de);
        donnerUnTourNeuf(banc, heros().id);
        banc.getState().franchirLArete(vers, 'escalade');
        expect(caseDe(heros().pos)).toEqual(vers);
        expect(banc.getState().battle!.movementUsed).toBe(cout);
        expect(banc.getState().battle!.acted, 'sans Test').toBe(false);
        expect(banc.getState().pendingCascade ?? null, 'ni Test ni chute ouverts').toBeNull();
      }
    });

    it('l’IA hostile monte à bord en escalade, sans ouvrir de chute', () => {
      const combattant = auCombat({ autres: [pirate(BAS0)], depart: { x: 7, y: 7, z: PONT }, platBord: false, refDeA: NAVIRE_A_PORTE, refDeB: HAUTE });
      expect(bord(combattant('pirate').pos)).toBe('a');
      donnerUnTourNeuf(banc, 'pirate');
      runEnemyAI(banc.getState, banc.setState, 'pirate');
      banc.reprendreLesEnAttente();
      expect(bord(combattant('pirate').pos)).toBe('b');
      expect(banc.getState().pendingCascade?.participants.some((e) => e.kind === 'declaration-de-chute' || e.kind === 'chute-volontaire') ?? false, 'aucune chute ouverte').toBe(false);
    });

    it.each([
      { vue: 'en vue', de: { x: 7, y: 7 }, heros: { x: 6, y: 4 } },
      { vue: 'en vue', de: { x: 7, y: 7 }, heros: { x: 7, y: 3 } },
      { vue: 'en vue', de: { x: 7, y: 6 }, heros: { x: 7, y: 3 } },
      { vue: 'hors de vue', de: { x: 7, y: 8 }, heros: { x: 7, y: 4 } },
    ])('l’IA hostile du pont haut, en $de.x,$de.y, descend en escalade et frappe le héros $vue du pont bas, en $heros.x,$heros.y, le même tour (#6932)', ({ de, heros }) => {
      const combattant = auCombat({ autres: [pirate({ ...de, z: PONT })], depart: { ...heros, z: 0 }, platBord: false, refDeA: NAVIRE_A_PORTE, refDeB: HAUTE });
      donnerUnTourNeuf(banc, 'pirate');
      runEnemyAI(banc.getState, banc.setState, 'pirate');
      banc.jusquA((s) => s.pendingCascade != null);
      const cible = banc.getState().battle!.combatants.find((c) => c.camp === 'groupe')!;
      expect([bord(combattant('pirate').pos), distanceDeContact(banc.getState().scene, combattant('pirate'), cible, CAT)]).toEqual(['a', 1]);
      expect(banc.getState().pendingCascade?.participants[0].kind).toBe('jetDAttaque');
    });
  });
});

describe('un pont bas de la couche 0 contre un pont haut de la couche 1, 1,95 m d’écart (#6633)', () => {
  const scene = sceneEnJeu(rade(false, [], HAUTE, NAVIRE_A_PORTE), CAT);

  it('le flanc entier porte l’escalade, à la couche du pont bas', () => {
    expect([5, 6, 7, 8, 9].map((x) => !!aretesA(scene, x, 6, 'N', 0).some((w) => w.climb))).toEqual([true, true, true, true, true]);
  });

  it('monter est l’escalade ; du haut, l’escalade ou la chute à dessein : 2 cases d’escalade dans les deux sens (LDB 15 l.53-55, l.82)', () => {
    expect(capacitesDuPas(scene, BAS0, HAUT)).toEqual(['escalade']);
    expect(capacitesDuPas(scene, HAUT, BAS0)).toEqual(['chute', 'escalade']);
    expect(planFranchissement(scene, HAUT, BAS0, CAT)).toEqual({ kind: 'fall', metres: 1.95, to: BAS0 });
    const par = (de: Pt) => franchissementsDeLaScene(scene, CAT).find((f) => f.de.x === de.x && f.de.y === de.y && f.de.z === de.z && f.vers.y !== de.y);
    expect([par(BAS0), par(HAUT)].map((f) => [caseDe(f?.arrivee), f?.mouvement])).toEqual([[HAUT, 2], [BAS0, 2]]);
  });

  it('un Grimpant passe d’un pas normal (LDB 85 l.160-162)', () => {
    const traverse = traverseeDe(combattantDeTest({ traits: [{ id: 'grimpant' }] }), false, CAT);
    expect(reachable(scene, BAS0, 1, { blocked: new Set(), traverse }, CAT).get('7,6,1')).toBe(1);
    expect(reachable(scene, HAUT, 1, { blocked: new Set(), traverse }, CAT).get(tileKey(BAS0.x, BAS0.y, BAS0.z))).toBe(1);
    expect(reachable(scene, BAS0, 1, { blocked: new Set() }, CAT).has('7,6,1')).toBe(false);
  });
});

describe('le pont bas sous un toit, contre la coque du navire haut percée d’une porte et d’une fenêtre (#6633)', () => {
  const rangs = (rang: string) => ['+ + + + + +', rang, '+ + + + + +', rang, '+ + + + + +', rang, '+ + + + + +'].join('\n');
  /** Le pont de 5 × 3 cases à 0 m, sous un toit qui le couvre entier à 2,5 m. */
  const bas: ReturnType<typeof vehiculeDuLivreDeTest> = { ...vehiculeDuLivreDeTest('navire-couvert-du-livre-de-test'), ponts: [[rangs(' c c c c c '), rangs(' r r r r r ')], { c: 0, r: 2.5 }] };
  /** Le pont de 5 × 3 cases à 1,95 m, sur une coque dont le bord nord, à la couche 0, est un mur, une porte, une fenêtre,
   *  un mur, un mur. */
  const haut: ReturnType<typeof vehiculeDuLivreDeTest> = {
    ...vehiculeDuLivreDeTest('navire-a-coque-percee-du-livre-de-test'),
    ponts: [[rangs('           ').replace('+ + + + + +', '+-+:+o+-+-+'), rangs(' p p p p p ')], { p: 1.95 }],
  };
  const cat = catalogueAvec({ 'vehicles.json': [bas, haut] });
  const scene = sceneEnJeu(buildScene({
    id: 'rade', label: 'Rade', size: [16, 12], terrain: 'eau', entities: [barge('a', bas.id, 6, 3, false), barge('b', haut.id, 6, 6, false)],
  }, cat), cat);

  it('seule la coque nue reçoit l’escalade, jamais sa porte ni sa fenêtre', () => {
    expect([5, 6, 7, 8, 9].map((x) => !!aretesA(scene, x, 6, 'N', 0).some((w) => w.climb))).toEqual([true, false, false, true, true]);
  });
});

describe.each([
  { platBord: false, cout: 2 },
  { platBord: true, cout: 3 },
])('deux ponts au contact, 1,15 m d’écart, Plat-bord $platBord (#6523)', ({ platBord, cout }) => {
  const scene = sceneEnJeu(rade(platBord, [], HAUTE), CAT);

  it(`le flanc entier porte l’escalade : les pions en dessinent un${platBord ? ' mur (le Plat-bord)' : 'e échelle'}`, () => {
    const cles = [5, 6, 7, 8, 9].map((x) => `${x},6,N,${PONT}`);
    expect(flancs(scene)).toEqual(cles);
    expect(aretesDeLaScene(scene, CAT).filter((a) => cles.includes(a.cle))).toEqual([]);
    expect(toutesLesAretesDeLaScene(scene, CAT).filter((a) => cles.includes(a.cle)).map((a) => a.piece)).toEqual(cles.map(() => (platBord ? 'mur' : 'echelle')));
  });

  it('d’un pont à l’autre : au contact (1) et en vue', () => {
    const bas = combattantDeTest({ id: 'bas' });
    const haut = combattantDeTest({ id: 'haut' });
    placeCombatant(bas, scene, BAS, CAT);
    placeCombatant(haut, scene, HAUT, CAT);
    expect([bas.pos!.h, haut.pos!.h]).toEqual([0.8, 1.95]);
    expect(distanceDeContact(scene, bas, haut, CAT)).toBe(1);
    expect(lineOfSightCover(scene, bas.pos!, haut.pos!, [], undefined, CAT).blocked).toBe(false);
  });

  it(`monter est l’escalade ; du haut, l’escalade ou la chute à dessein ; ${cout} cases d’escalade dans les deux sens`, () => {
    expect(capacitesDuPas(scene, BAS, HAUT)).toEqual(['escalade']);
    expect(capacitesDuPas(scene, HAUT, BAS)).toEqual(['chute', 'escalade']);
    const chute = planFranchissement(scene, HAUT, BAS, CAT);
    expect(chute).toEqual({ kind: 'fall', metres: 1.95 - 0.8, to: BAS, ...(platBord ? { allege: 1 } : {}) });
    if (chute.kind !== 'fall') throw new Error('du haut, la chute');
    expect(mouvementDeLaChute(chute, false, sceneMetresPerTile(scene), CAT), 'le pas, et l’allège du Plat-bord').toBe(platBord ? 2 : 1);
    const par = (de: Pt) => franchissementsDeLaScene(scene, CAT).find((f) => f.de.x === de.x && f.de.y === de.y && f.de.z === de.z);
    expect([par(BAS), par(HAUT)].map((f) => [f?.arrivee, f?.mouvement])).toEqual([[HAUT, cout], [BAS, cout]]);
  });

  it('un Grimpant passe d’un pas normal (LDB 85 l.160-162)', () => {
    const traverse = traverseeDe(combattantDeTest({ traits: [{ id: 'grimpant' }] }), false, CAT);
    expect(reachable(scene, BAS, 1, { blocked: new Set(), traverse }, CAT).get('7,6,1')).toBe(1);
    expect(reachable(scene, HAUT, 1, { blocked: new Set(), traverse }, CAT).get('7,5,1')).toBe(1);
    expect(reachable(scene, BAS, 1, { blocked: new Set() }, CAT).has('7,6,1')).toBe(false);
  });
});

describe('le Plat-bord du flanc abattu (#6523)', () => {
  /** La rade, Plat-bord installé, barge haute, chaque segment du flanc abattu. */
  const abattu = (): Scene => [5, 6, 7, 8, 9].reduce((sc, x) => setStructureDown(sc, x, 6, 'N', PONT, true), sceneEnJeu(rade(true, [], HAUTE), CAT) as Scene);

  it('de haut en bas, la chute ou l’escalade, et le relais de l’IA gagne l’escalade ; de bas en haut, l’escalade seule', () => {
    const scene = abattu();
    expect(capacitesDuPas(scene, HAUT, BAS)).toEqual(['chute', 'escalade']);
    expect(capacitesDuPas(scene, BAS, HAUT)).toEqual(['escalade']);
    const par = (de: Pt) => franchissementsDeLaScene(scene, CAT).filter((f) => f.de.x === de.x && f.de.y === de.y && f.de.z === de.z && f.vers.y !== de.y);
    expect(par(HAUT).map((f) => [f.geste, f.arrivee])).toEqual([['escalade', BAS]]);
    expect(par(BAS).map((f) => [f.geste, f.arrivee])).toEqual([['escalade', HAUT]]);
  });
});

describe('contre-épreuve : deux ponts de même hauteur au contact (#6523)', () => {
  it.each([false, true])('deux barges basses bord à bord n’ont aucun flanc d’escalade (Plat-bord %s)', (platBord) => {
    const scene = sceneEnJeu(rade(platBord), CAT);
    expect(pontsAuContact(scene, 'a', 'b', CAT)).toBe(true);
    expect(flancs(scene)).toEqual([]);
  });
});
