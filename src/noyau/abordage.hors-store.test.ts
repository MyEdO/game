/**
 * L'abordage d'un pont à l'autre (#6523) : deux barges bord à bord. Sans Plat-bord, le pont ne couvre pas et l'on passe en
 * marchant (MDG 12 l.364) ; le Plat-bord installé (MSRC 12 l.111) borde le pont principal d'une Structure qui s'enjambe à
 * son allège (LDB 15 l.55), par-dessus laquelle on frappe avec son couvert (arbitrage #4105 du 2026-11-13), et qui couvre
 * au tir qui se tient sur le pont (AA 10 l.23).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { refDeRegle } from '../engine/reglesChiffrees';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { BARGE, PLAT_BORD, bargeDuLivreDeTest, platBordDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { pontsDeLaFiche } from './pontsDeLaFiche';
import { buildScene } from './mapSpec';
import { sceneEnJeu } from './lisiere';
import { provenanceDesNavires, type PoseDemandee } from './planDeNavire';
import { deplacerLeNavire } from './monde/sceneInstance';
import { aretesA } from './monde/wallIndex';
import { reachable, type Pt } from './monde/path';
import { setStructureDown, structureIsDown, type Scene, type SceneEntity } from './monde/scene';
import { planFranchissement } from './fallMove';
import { capaciteDuPas } from './aretes';
import { attackEnv, runEnemyAI } from './combatFlow';
import type { Get } from './flowTypes';
import { montantDe, type Combatant, type Weapon } from '../engine/types';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ligneDe } from '../engine/modLine.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { sauverLeBanc, chargerSurLeBanc } from './persistance/save.testkit';

const CAT = catalogueAvec({ 'vehicles.json': [bargeDuLivreDeTest()], ...platBordDuLivreDeTest() });
const PONT = 1;

/** La barge `id` au cap O, son empreinte en (x, y) : ses ponts de 5 × 3 cases de (x − 1, y) à (x + 3, y + 2). */
const barge = (id: string, x: number, y: number, platBord: boolean): SceneEntity =>
  ({ id, kind: 'personnage', vehicule: { id: BARGE }, pos: { x, y }, facing: 'O', ...(platBord ? { upgrades: [{ id: PLAT_BORD }] } : {}) });

/** Une rade de 16 × 12 cases d'eau, la barge `a` (ponts y 3-5) bord à bord avec la barge `b` (ponts y 6-8) : l'arête
 *  partagée est le côté nord des cases (5..9, 6) du pont principal. */
const rade = (platBord: boolean, autres: SceneEntity[] = []): Scene => buildScene({
  id: 'rade', label: 'Rade', size: [16, 12], terrain: 'eau', entities: [barge('a', 6, 3, platBord), barge('b', 6, 6, platBord), ...autres],
}, CAT);

const surLePont = (x: number, y: number): Required<Pt> => ({ x, y, z: PONT });
const coque = (id: string, platBord: boolean): Combatant =>
  combattantDeTest({ id, creatureId: BARGE, ...(platBord ? { upgrades: [{ id: PLAT_BORD }] } : {}) });
const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 3 }, qualities: [] } as unknown as Weapon;
const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

/** La ligne de couvert de l'attaque de `de` sur `vers` à l'arme `arme`, dans la rade posée. */
function couvertDeLAttaque(platBord: boolean, de: Pt, vers: Pt, arme: Weapon): number | undefined {
  const attaquant = combattantDeTest({ id: 'att', kind: 'ennemi', pos: de });
  const cible = combattantDeTest({ id: 'cib', kind: 'heros', pos: vers });
  const combatants = [attaquant, cible, coque('a', platBord), coque('b', platBord)];
  const get = (() => ({ scene: sceneEnJeu(rade(platBord), CAT), battle: { combatants, movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: CAT })) as unknown as Get;
  const ligne = ligneDe(attackEnv(get, attaquant, cible, arme).env, refDeRegle('cible-sous-couverture'));
  return ligne && montantDe(ligne);
}

describe('barge contre barge, bord à bord (#6523)', () => {
  it('sans Plat-bord : on passe d’un pont à l’autre en marchant, et la mêlée de pont à pont est sans couvert (MDG 12 l.364)', () => {
    const scene = sceneEnJeu(rade(false), CAT);
    expect(reachable(scene, surLePont(7, 5), 1, { blocked: new Set() }, CAT).has('7,6,1')).toBe(true);
    expect(couvertDeLAttaque(false, surLePont(7, 6), surLePont(7, 5), epee)).toBeUndefined();
  });

  it('Plat-bord installé : l’arête partagée s’enjambe à son allège (LDB 15 l.55), jamais en marchant', () => {
    const scene = sceneEnJeu(rade(true), CAT);
    expect(reachable(scene, surLePont(7, 5), 1, { blocked: new Set() }, CAT).has('7,6,1')).toBe(false);
    expect(planFranchissement(scene, surLePont(7, 5), surLePont(7, 6), CAT)).toEqual({ kind: 'enjamber', to: surLePont(7, 6), allege: 1 });
    expect(capaciteDuPas(scene, surLePont(7, 5), surLePont(7, 6))).toBe('enjamber');
  });

  it('Plat-bord installé : la mêlée par-dessus (arbitrage #4105) et le tir (MSRC 12 l.111) sont à −20', () => {
    expect(couvertDeLAttaque(true, surLePont(7, 6), surLePont(7, 5), epee)).toBe(-20);
    expect(couvertDeLAttaque(true, surLePont(7, 8), surLePont(7, 5), arc)).toBe(-20);
  });

  it('le couvert au tir vaut sur tout le pont, loin du bord (MSRC 12 l.111, AA 10 l.23)', () => {
    expect(couvertDeLAttaque(true, surLePont(9, 4), surLePont(6, 4), arc)).toBe(-20);
    expect(couvertDeLAttaque(false, surLePont(9, 4), surLePont(6, 4), arc)).toBeUndefined();
  });

  it('la coque visée ne se couvre pas de son propre pont (AA 10 l.23 : le couvert est celui des cibles sur la Structure)', () => {
    const attaquant = combattantDeTest({ id: 'att', kind: 'ennemi', pos: surLePont(7, 4) });
    const visee = { ...coque('b', true), pos: surLePont(7, 7) };
    const get = (() => ({ scene: sceneEnJeu(rade(true), CAT), battle: { combatants: [attaquant, coque('a', true), visee], movementUsed: 0 }, facing: {}, gameTime: 12 * 60, catalogue: CAT })) as unknown as Get;
    expect(ligneDe(attackEnv(get, attaquant, visee, arc).env, refDeRegle('cible-sous-couverture'))).toBeUndefined();
  });

  it('deux Plats-bords au contact : un seul segment par arête partagée', () => {
    const scene = sceneEnJeu(rade(true), CAT);
    for (let x = 5; x <= 9; x++) expect(aretesA(scene, x, 6, 'N', PONT), `arête (${x}, 6, N)`).toHaveLength(1);
  });
});

describe('le pourtour du pont principal (MSRC 12 l.111)', () => {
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
  /** La rade au combat : les deux barges à Plat-bord et `autres` membres de la rencontre, le héros sur le pont de `a`. */
  const auCombat = (autres: SceneEntity[] = []) => {
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    const auteur = rade(true, [{ id: 'depart', kind: 'heroStart', z: PONT, pos: { x: 7, y: 4 } }, ...autres]);
    auteur.encounters = [{ id: 'enc', members: [{ entityId: { id: 'a' } }, { entityId: { id: 'b' } }, ...autres.map((e) => ({ entityId: { id: e.id } }))] }];
    banc.getState().lancerLaScene(auteur);
    banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
    return (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  };
  const bord = (p: Pt | undefined) => p && provenanceDesNavires(banc.getState().scene!, CAT).cases.get(`${p.x},${p.y},${p.z ?? 0}`);

  it('l’IA hostile enjambe le Plat-bord et monte à bord', () => {
    const pirate: SceneEntity = { id: 'pirate', kind: 'personnage', z: PONT, pos: { x: 7, y: 6 },
      statblock: { type: 'statblock', label: 'Pirate', char: { M: 4, B: 12, 'capacite-de-combat': 40, force: 30, endurance: 30, agilite: 30, initiative: 30 } } };
    const combattant = auCombat([pirate]);
    expect(bord(banc.getState().battle!.combatants.find((c) => c.kind === 'heros')!.pos)).toBe('a');
    expect(bord(combattant('pirate').pos)).toBe('b');
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf('pirate'), acted: false, action: null, movementUsed: 0 } });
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
});
