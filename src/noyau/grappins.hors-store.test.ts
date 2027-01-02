/**
 * Les lignes de grappin (#6523) : deux barges du livre de test sur une rade, quatre rangées d'eau entre leurs ponts ; deux
 * lanceurs jettent chacun une corde (BE 3, B 8) sur le pont de la barge du groupe. MSRC 43 l.68-74 ; EDO 80 l.13-17
 */
import { personnagesDeScene } from './monde/acteurDeScene';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { BARGE, bargeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { buildScene } from './mapSpec';
import { sceneEnJeu } from './lisiere';
import { pontsAuContact, provenanceDesNavires } from './planDeNavire';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { franchirLeTour } from './combat/passageDuTour';
import { runEnemyAI } from './combat/tourDeLIA';
import { attackEnv } from './combat/environnement';
import { resolveAttack } from './combat/resolution';
import { inBattleId } from './monde/combatants';
import { combattantEnVue } from './visionDuGroupe';
import { validTargets } from './targeting';
import { estAmarree } from './grappins';
import { degatsDEnfoncement } from '../engine/woundsCalc';
import { porteurDeCritique } from '../engine/critical';
import { estUnHeros, campOf } from '../engine/relations';
import { isOutOfAction } from '../engine/poseDesEtats';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { ligneDe } from '../engine/modLine.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { tileAt, type Scene, type SceneEntity } from './monde/scene';
import type { Combatant, Weapon } from '../engine/types';
import type { Get } from './flowTypes';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { capterLeJournal } from '../hote/journal.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { manoeuvreEnCours } from './equipageEnCombat.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

const CAT = catalogueAvec({ 'vehicles.json': [bargeDuLivreDeTest()] });
const PONT = 1;

/** La barge `id` au cap O : ses ponts de 5 × 3 cases de (x − 1, y) à (x + 3, y + 2). */
const barge = (id: string, x: number, y: number, corps: Partial<SceneEntity> = {}): SceneEntity =>
  ({ id, kind: 'personnage', vehicule: { id: BARGE }, pos: { x, y }, facing: 'O', ...corps });

const pirate = (id: string, x: number, y: number): SceneEntity => ({ id, kind: 'personnage', z: PONT, pos: { x, y },
  statblock: { type: 'statblock', label: 'Pirate', char: { M: 4, B: 12, 'capacite-de-combat': 40, force: 30, endurance: 30, agilite: 30, initiative: 30, 'force-mentale': 30 } } });

/** Une rade de 16 × 14 cases d'eau : la barge pirate `p` (ponts y 1-3), la barge du groupe `g` (ponts y 8-10), quatre
 *  rangées d'eau entre elles ; les lanceurs `l1`, `l2` sur le pont de `p`, le départ du groupe sur celui de `g`. */
const rade = (autres: SceneEntity[] = [], deroute?: NonNullable<Scene['encounters']>[number]['deroute']): Scene => {
  const s = buildScene({
    id: 'rade-des-grappins', label: 'Rade', size: [16, 14], terrain: 'eau',
    entities: [barge('p', 6, 1, { equipage: personnagesDeScene('l1', 'l2') }), barge('g', 6, 8), pirate('l1', 6, 3), pirate('l2', 8, 3),
      { id: 'depart', kind: 'heroStart', z: PONT, pos: { x: 7, y: 10 } }, ...autres],
  }, CAT);
  s.encounters = [{
    id: 'enc',
    members: [{ entityId: { id: 'p' } }, { entityId: { id: 'g' }, camp: 'groupe' }, { entityId: { id: 'l1' } }, { entityId: { id: 'l2' } }, ...autres.map((e) => ({ entityId: { id: e.id } }))],
    grappins: [{ coque: { id: 'p' }, target: { id: 'g' }, lanceurs: [{ id: 'l1' }, { id: 'l2' }], BE: 3, B: 8 }],
    ...(deroute ? { deroute } : {}),
  }];
  return s;
};

const ARC = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 48, reload: 0, qualities: [], loaded: true } as unknown as Weapon;
const GOURDIN = { uid: 'gourdin', label: 'Gourdin', type: 'melee', damage: { plusBF: false, flat: 1 }, qualities: [] } as unknown as Weapon;
const EPEE = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

let banc: Banc;
beforeEach(() => {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CAT });
  banc.getState().ensemencerLeTirage(7);
});

const de = (id: string): Combatant => inBattleId(banc.getState().battle, id)!;
const heros = (): Combatant => banc.getState().battle!.combatants.find((c) => c.camp === 'groupe' && !c.creatureId)!;
const ligneDeP = (): number => banc.getState().scene!.entities.find((e) => e.id === 'p')!.pos.y;
const bord = (c: Combatant): string | undefined => provenanceDesNavires(banc.getState().scene!, CAT).cases.get(`${c.pos!.x},${c.pos!.y},${c.pos!.z ?? 0}`);

function auCombat(autres: SceneEntity[] = [], deroute?: Parameters<typeof rade>[1], nHeros = 1): void {
  banc.setState({ party: Array.from({ length: nHeros }, (_, i) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: 1 + i })) });
  banc.getState().lancerLaScene(rade(autres, deroute));
  banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
  draineEtapes(banc.getState);
  const h = heros();
  h.weapons = [...h.weapons, EPEE];
}

/** Franchit la fin du Round en cours par le flux réel. */
function finirLeRound(): void {
  const b = banc.getState().battle!;
  banc.setState({ battle: { ...b, turn: b.order.length - 1 } });
  franchirLeTour(banc.getState, banc.setState);
  banc.reprendreLesEnAttente();
}

/** Le héros, posé en `pos` sur le pont de `g`, frappe `cible` de `arme` par une résolution réelle. */
function frapper(cible: Combatant, pos = { x: cible.pos!.x, y: cible.pos!.y + 1, z: PONT }, arme = EPEE) {
  const h = heros();
  h.pos = pos;
  const r = resolveAttack(banc.getState, h, cible, arme, jeterLeD100)!;
  applyAttackResult(banc.getState, banc.setState, h, cible, arme, r.res, { suite: { passe: PASSE } });
  draineCascade(banc.getState);
  return r.res;
}

/** Rompt la corde `id` par des coups réels. */
function rompre(id: string): void {
  for (let i = 0; i < 40 && inBattleId(banc.getState().battle, id); i++) frapper(de(id));
  expect(inBattleId(banc.getState().battle, id), `la corde ${id} est rompue`).toBeUndefined();
}

describe('les cordes à l’ouverture (MSRC 43 l.68)', () => {
  it('une corde par lanceur sur le pont de la barge visée, au bord face aux lanceurs, objet du camp neutre hors des bandes', () => {
    auCombat();
    const b = banc.getState().battle!;
    const cordes = ['corde-l1', 'corde-l2'].map(de);
    expect(cordes.map((c) => [bord(c), c.pos!.y, c.pos!.z, campOf(c), c.wounds.max, c.characteristics.endurance])).toEqual([['g', 8, PONT, 'neutre', 8, 30], ['g', 8, PONT, 'neutre', 8, 30]]);
    expect(Object.values(b.bandes ?? {}).flatMap((x) => x!.effectif)).not.toContain('corde-l1');
    expect(b.amarrages).toEqual([{ coque: 'p', cible: 'g', reunies: false, cordes: [{ corde: 'corde-l1', lanceur: 'l1' }, { corde: 'corde-l2', lanceur: 'l2' }] }]);
  });

  it('un objet : sans tour, ni héros, ni Critique ; frappé, ni défense ni Localisation (EDO 80 l.13)', () => {
    auCombat();
    const corde = de('corde-l1');
    expect([banc.getState().battle!.order.includes(corde.id), estUnHeros(corde), porteurDeCritique(corde)]).toEqual([false, false, 'inerte']);
    let res = frapper(corde);
    for (let i = 0; i < 20 && !res.hit; i++) res = frapper(de('corde-l1'));
    expect([res.hit, res.location, res.defenderRoll]).toEqual([true, undefined, undefined]);
  });

  it.each([
    ['une épée', EPEE],
    ['un gourdin trop léger pour l’entamer', GOURDIN],
  ])('ses Blessures sont celles d’EDO 80 : le DR plus la moitié des Dégâts de l’arme, moins le BE, au plancher 0 (%s)', (_, arme) => {
    auCombat();
    heros().weapons = [...heros().weapons, arme];
    const vues: (number | undefined)[] = [];
    for (let i = 0; i < 20 && vues.length < 3; i++) {
      const res = frapper(de('corde-l1'), undefined, arme);
      if (!res.hit) continue;
      expect(res.woundsLost).toBe(degatsDEnfoncement(heros(), arme, res.netSL, 3, 99, CAT));
      vues.push(res.woundsLost);
      if (!inBattleId(banc.getState().battle, 'corde-l1')) break;
    }
    expect(vues.length).toBeGreaterThan(0);
    if (arme === GOURDIN) expect(vues, 'aucun minimum d’une Blessure (EDO 80 l.17)').toContain(0);
  });

  it('en vue du groupe et ciblable par sa case ; le héros qui la coupe est sans couvert au tir (MSRC 43 l.70)', () => {
    auCombat();
    const corde = de('corde-l1');
    const h = heros();
    h.pos = { x: corde.pos!.x, y: corde.pos!.y + 1, z: PONT };
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(h.id) } });
    expect(combattantEnVue(banc.getState(), corde)).toBe(true);
    expect(validTargets(banc.getState).map((c) => c.id)).toContain('corde-l1');
    const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 3 }, qualities: [] } as unknown as Weapon;
    const tireur = combattantDeTest({ id: 'tireur', camp: 'ennemis', pos: { x: 7, y: 2, z: PONT } });
    const get = (() => ({ ...banc.getState(), scene: sceneEnJeu(rade(), CAT), battle: { ...banc.getState().battle!, combatants: [...banc.getState().battle!.combatants, tireur] } })) as unknown as Get;
    expect(ligneDe(attackEnv(get, tireur, h, arc).env, refDeRegle('cible-sous-couverture'))).toBeUndefined();
  });
});

describe('le halage (MSRC 43 l.70)', () => {
  it('une rangée par Round, au contact à la fin du 4e, le bord des pirates emporté', () => {
    auCombat();
    const lignes: number[] = [];
    for (let r = 0; r < 4; r++) {
      finirLeRound();
      lignes.push(ligneDeP());
    }
    expect(lignes).toEqual([2, 3, 4, 5]);
    expect([bord(de('l1')), de('l1').pos!.y]).toEqual(['p', 7]);
    expect(pontsAuContact(banc.getState().scene!, 'p', 'g', CAT)).toBe(true);
    expect(banc.getState().battle!.amarrages![0].reunies).toBe(true);
  });

  it('un nageur dans le couloir ne retient pas la barge : elle le pousse à l’eau libre, au contact à la fin du 4e Round', () => {
    auCombat([{ ...pirate('nageur', 7, 4), z: 0 }]);
    const lignes: number[] = [];
    for (let r = 0; r < 4; r++) {
      finirLeRound();
      lignes.push(ligneDeP());
      const { scene } = banc.getState(), { x, y, z = 0 } = de('nageur').pos!;
      expect([tileAt(scene!, x, y, z, CAT), provenanceDesNavires(scene!, CAT).flottaison.get(`${x},${y},${z}`), de('nageur').dansLEau], `Round ${r + 1}`).toEqual(['eau', undefined, true]);
    }
    expect(lignes).toEqual([2, 3, 4, 5]);
    expect(banc.getState().battle!.amarrages![0].reunies).toBe(true);
  });
});

describe('amarrées, les barges ne manœuvrent pas (MSRC 43 l.70)', () => {
  it('le geste du barreur est refusé, et l’IA de la coque pirate ne la bouge pas, une corde tenant puis au Round 5 une fois réunies', () => {
    auCombat();
    const h = heros();
    de('g').crewIds = [h.id];
    for (const round of [1, 5]) {
      while (banc.getState().battle!.round < round) finirLeRound();
      banc.getState().fenetreValider('debutDuRound');
      const b = banc.getState().battle!;
      expect(estAmarree(b, 'g')).toBe(true);
      banc.setState({ battle: { ...b, turn: b.order.indexOf(h.id), acted: false } });
      banc.getState().manoeuvrerLeNavire(h.id);
      expect(manoeuvreEnCours(banc.getState())).toBeUndefined();
      expect(banc.getState().refus?.raison, 'le geste refusé, la barge amarrée').toEqual({ motif: 'navireAmarre', navire: nomDe(de('g')) });
      const pose = () => { const e = banc.getState().scene!.entities.find((x) => x.id === 'p')!; return [e.pos, e.facing]; };
      const avant = pose();
      const b2 = banc.getState().battle!;
      banc.setState({ battle: { ...b2, order: ['p', ...b2.order.filter((id) => id !== 'p')], turn: 0, acted: false, tourEnCours: undefined } });
      const journal = capterLeJournal(banc);
      runEnemyAI(banc.getState, banc.setState, 'p');
      banc.reprendreLesEnAttente();
      expect([pose(), journal], 'ni manœuvre ni Test de son équipage').toEqual([avant, []]);
    }
  });
});

describe('le lanceur tient sa ligne (MSRC 43 l.68)', () => {
  it('sa corde entière, l’IA du lanceur passe son tour, son arc à portée ; sa corde rompue, il agit', () => {
    auCombat();
    banc.getState().fenetreValider('debutDuRound');
    de('l1').weapons = [ARC];
    const b = banc.getState().battle!;
    const pv = heros().wounds.current;
    banc.setState({ battle: { ...b, turn: b.order.indexOf('l1'), acted: false, tourEnCours: undefined } });
    const journal = capterLesEntrees(banc);
    runEnemyAI(banc.getState, banc.setState, 'l1');
    banc.avancer(2000);
    const apresLeTour = banc.getState().battle!;
    expect([apresLeTour.round, apresLeTour.order[apresLeTour.turn]], 'son tour est passé').not.toEqual([b.round, 'l1']);
    expect(journal.length, 'un tour passé à tenir sa ligne, sans tir').toBeGreaterThan(0);
    expect(journal, 'rien d’autre que tenir sa ligne').toEqual(journal.map(() => ({ sorte: 'grappin', fait: { genre: 'tient', nom: nomDe(de('l1')) } })));
    expect([de('l1').pos!.y, heros().wounds.current]).toEqual([3, pv]);
    rompre('corde-l1');
    const b2 = banc.getState().battle!;
    banc.setState({ battle: { ...b2, turn: b2.order.indexOf('l1'), acted: false, tourEnCours: undefined } });
    const apres = capterLesEntrees(banc);
    runEnemyAI(banc.getState, banc.setState, 'l1');
    banc.reprendreLesEnAttente();
    expect(apres.filter((e) => e.sorte === 'grappin'), 'sa corde rompue, il ne la tient plus').toEqual([]);
  });
});

describe('les cordes coupées (MSRC 43 l.70 ; EDO 80 l.17)', () => {
  it('rompue à 0 Blessure, retirée de la bataille, sans Test de déroute', () => {
    auCombat();
    const journal = capterLeJournal(banc);
    rompre('corde-l1');
    expect(banc.getState().battle!.log.map((e) => e.entree)).toContainEqual({ sorte: 'grappin', fait: { genre: 'rompue', nom: 'Ligne de grappin (Pirate)' } });
    expect(journal.join()).not.toContain(t('deroute.test'));
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('toutes rompues avant le contact : le groupe s’échappe', () => {
    auCombat();
    rompre('corde-l1');
    rompre('corde-l2');
    const b = banc.getState().battle;
    expect(b === null || b.over?.groupe === 'victoire').toBe(true);
  });

  it('toutes rompues une fois réunies : pas d’échappée', () => {
    auCombat();
    for (let r = 0; r < 4; r++) finirLeRound();
    rompre('corde-l1');
    rompre('corde-l2');
    expect(banc.getState().battle!.over).toBeNull();
    expect(estAmarree(banc.getState().battle!, 'p')).toBe(true);
    expect(isOutOfAction(de('p'), CAT)).toBe(false);
  });
});

describe('pontsAuContact', () => {
  it('deux barges bord à bord se touchent, écartées d’une rangée non', () => {
    const scene = (y: number) => sceneEnJeu(buildScene({ id: 'contact', label: 'Rade', size: [16, 12], terrain: 'eau', entities: [barge('a', 6, 3), barge('b', 6, y)] }, CAT), CAT);
    expect([pontsAuContact(scene(6), 'a', 'b', CAT), pontsAuContact(scene(7), 'a', 'b', CAT)]).toEqual([true, false]);
  });
});

describe('la morale de l’attaque pirate (MSRC 43 l.72-74)', () => {
  const MORALE = { premierTest: 0, difficulty: 'accessible', abordage: { difficulty: 'intermediaire', fuiteDesAbordeurs: 50 } } as const;
  const CAT_AA = catalogueAvec({ 'vehicles.json': [bargeDuLivreDeTest()] }, { ...CAT.composition, regles: { 'combat-aa-blessures': 'aa' } });
  const GRIFFES = { label: 'Griffes', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;

  beforeEach(() => {
    resetSceneRegistry();
    banc = ouvrirLeBanc({ catalogue: CAT_AA, cadence: 'manuel', desFixes: true });
  });

  /** Une touche réelle de `par` qui ôte à `id` toutes ses Blessures : la Mort subite le met hors de combat (AA 45 l.43). */
  function abattre(id: string, par = heros()): void {
    const cible = de(id);
    const n = cible.wounds.current;
    applyAttackResult(banc.getState, banc.setState, par, cible, GRIFFES, naitreLaTouche({
      attackerRoll: 30, netSL: 0, location: 'corps', damage: n, woundsLost: n, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee'), { suite: { passe: PASSE } });
  }
  const deroutes = () => [banc.getState().pendingCascade, ...banc.getState().suspendedCascades].flatMap((c) => c?.participants ?? []).filter((e) => e.kind === 'deroute');
  const difficulteDeLaDeroute = () => deroutes()[0]?.difficulty;

  it('la morale de la rencontre remplace la règle optionnelle : un Test Accessible dès la première perte', () => {
    auCombat([pirate('t1', 7, 2)], MORALE);
    abattre('t1');
    expect(difficulteDeLaDeroute()).toBe('accessible');
  });

  it('la morale de la rencontre est celle de ses adversaires : le groupe garde la règle optionnelle', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueAvec({ 'vehicles.json': [bargeDuLivreDeTest()] }, { ...CAT.composition, regles: { 'deroute-seuil-premier-test': 100 } }), cadence: 'manuel', desFixes: true });
    auCombat([pirate('t1', 7, 2)], MORALE, 2);
    const [chef, victime] = banc.getState().battle!.combatants.filter((c) => c.camp === 'groupe' && !c.creatureId);
    chef.skills = [...chef.skills, { id: 'commandement', characteristic: 'sociabilite', advances: 10 }];
    abattre(victime.id, de('t1'));
    expect(deroutes().map((e) => e.meta?.bande), 'une perte du groupe sous la règle optionnelle à 100 %').toEqual([]);
    abattre('t1');
    expect(deroutes().map((e) => [e.meta?.bande, e.difficulty])).toEqual([['ennemis', 'accessible']]);
  });

  it('au contact, à l’abordage : ses abordeurs relevés, un Test Intermédiaire, la fuite à plus de la moitié d’abordeurs tués', () => {
    auCombat([pirate('t1', 7, 2), pirate('r1', 9, 2)], MORALE);
    for (let r = 0; r < 4; r++) finirLeRound();
    ['l1', 'l2', 't1'].forEach((id, i) => { de(id).pos = { x: 7 + i, y: 8, z: PONT }; });
    abattre('t1');
    const bande = banc.getState().battle!.bandes!.ennemis!;
    expect([bande.aLAbordage, [...(bande.abordeurs ?? [])].sort()]).toEqual([true, ['l1', 'l2', 't1']]);
    expect(difficulteDeLaDeroute()).toBe('intermediaire');
    abattre('l1');
    expect([de('l2').exitReason, de('r1').exitReason]).toEqual(['fuite', 'fuite']);
  });
});
