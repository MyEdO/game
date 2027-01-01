import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { finishCombatEnd } from './combat/victoire';
import { removeEntities } from './combatPlacement';
import { seatPoseOf, seatSlotsOf } from './monde/seating';
import { createHero } from '../engine/character';
import { inanimateCombatant } from '../engine/inanimate';
import { isInanimate } from '../engine/structures';
import { vehicleCombatant } from '../engine/vehicle';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { NAVIRE_A_PORTE, navireAPorteDuLivreDeTest, vehiculeDuLivreDeTest } from './navireDuLivreDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { reliefEtToitureDeTest, testScene } from '../scenes/scene.testkit';
import { type Scene, type SceneEntity } from './monde/scene';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Identité UNIFIÉE SceneEntity ↔ Combatant : le combattant spawné GARDE l'id de l'entité de scène
 * qui l'a enrôlé (jamais un ré-ID `enemy-${i}`). Conséquences vérifiées ici : parité d'apparence
 * explo↔combat (même seed), et réconciliation post-combat (les vaincus quittent la scène).
 */

function startFixtureCombat() {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero], battle: null });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
}

function enrolledEntityIds(): string[] {
  const enc = banc.getState().scene!.encounters.find((e) => e.id === 'enc-mutants')!;
  return (enc.members ?? []).map((m) => m.entityId.id);
}

describe('Identité unifiée SceneEntity ↔ Combatant (fix embuscade)', () => {
  it('les ennemis spawnés portent l’id de leur SceneEntity (plus de enemy-${i})', () => {
    startFixtureCombat();
    const enemyIds = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.id).sort();
    expect(enemyIds).toEqual([...enrolledEntityIds()].sort());
    // Chaque id de combattant correspond bien à une entité de la scène.
    const entIds = new Set(banc.getState().scene!.entities.map((e) => e.id));
    for (const id of enemyIds) expect(entIds.has(id)).toBe(true);
  });

  it('victoire : les ennemis vaincus quittent la scène ; un badaud non enrôlé reste', () => {
    startFixtureCombat();
    // Badaud non enrôlé (PNJ d'ambiance) : doit survivre à la fin du combat.
    const sc = banc.getState().scene!;
    banc.setState({ scene: { ...sc, entities: [...sc.entities, { id: 'badaud', kind: 'personnage', pos: { x: 2, y: 2 }, creature: { id: 'mutant' } }] } });

    const ids = enrolledEntityIds();
    const b = banc.getState().battle!;
    for (const c of b.combatants) if (c.camp === 'ennemis') c.dead = true;
    banc.setState({ battle: { ...b } });
    checkBattleOver(banc.getState, banc.setState);
    // Les mutants portent le Trait Corruption (Mineure) → cascade de fin de combat (Test `influences-corruptrices`
    // INFLUENÇABLE) AVANT l'écran de victoire. On la résout pour atteindre la victoire (+ réconciliation).
    draineCascade(banc.getState);

    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    const remaining = new Set(banc.getState().scene!.entities.map((e) => e.id));
    for (const id of ids) expect(remaining.has(id)).toBe(false);
    expect(remaining.has('badaud')).toBe(true);
  });

  it('défaite : les ennemis survivants restent dans la scène', () => {
    startFixtureCombat();
    const ids = enrolledEntityIds();
    const b = banc.getState().battle!;
    for (const c of b.combatants) if (c.camp === 'groupe') c.dead = true;
    banc.setState({ battle: { ...b } });
    checkBattleOver(banc.getState, banc.setState);

    expect(banc.getState().battle!.over?.groupe).toBe('defaite');
    const remaining = new Set(banc.getState().scene!.entities.map((e) => e.id));
    for (const id of ids) expect(remaining.has(id)).toBe(true);
  });
});

describe('checkBattleOver — un camp sans personne en action est vaincu, quel qu’objet inanimé lui reste (LDB 13 l.19 ; MDG 62 l.9 ; MDG 73 l.73)', () => {
  const chariot = vehiculeDuLivreDeTest('chariot-du-livre-de-test');
  const chariotTerrestre = { ...chariot, voies: [{ voie: { id: 'terrestre' as const } }] };
  const vehicules = { 'vehicles.json': [navireAPorteDuLivreDeTest(), chariotTerrestre] };
  const CAT = catalogueAvec(vehicules, catalogueDuBanc(SANS_DEROUTE).composition);
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

  const porteurs: [string, (id: string) => Combatant][] = [
    ['coque navale sans équipage', (id) => vehicleCombatant(entreeDe('vehicles', NAVIRE_A_PORTE, CAT)!, id, undefined, CAT)!],
    ['coque terrestre', (id) => vehicleCombatant(entreeDe('vehicles', chariot.id, CAT)!, id, undefined, CAT)!],
    ['engin inerte', (id) => inanimateCombatant({ id, label: 'Baliste', refId: 'baliste', bodyShape: 'engin', inert: true })],
  ];
  const poser = (porteur: (id: string) => Combatant, id: string, camp: 'ennemis' | 'groupe'): Combatant => {
    const c = porteur(id);
    c.camp = camp; c.pos = { x: 1, y: 1 };
    banc.getState().battle!.combatants.push(c);
    return c;
  };
  const aTerre = (camp: 'ennemis' | 'groupe') => { for (const c of banc.getState().battle!.combatants) if (c.camp === camp && !isInanimate(c)) c.dead = true; };
  const constater = () => { banc.setState({ battle: { ...banc.getState().battle! } }); checkBattleOver(banc.getState, banc.setState); draineCascade(banc.getState); };

  it.each(porteurs)('%s HOSTILE : les ennemis à terre → victoire', (_, porteur) => {
    startFixtureCombat();
    poser(porteur, 'porteur-hostile', 'ennemis');
    aTerre('ennemis');
    constater();
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it.each(porteurs)('%s du GROUPE : les héros à terre → défaite', (_, porteur) => {
    startFixtureCombat();
    poser(porteur, 'porteur-allie', 'groupe');
    aTerre('groupe');
    constater();
    expect(banc.getState().battle!.over?.groupe).toBe('defaite');
  });

  it('à la clôture de la fin de combat (`finishCombatEnd`), la coque alliée sans équipage ne garde pas le groupe en vie', () => {
    startFixtureCombat();
    poser(porteurs[0][1], 'coque-alliee', 'groupe');
    aTerre('groupe');
    banc.setState({ battle: { ...banc.getState().battle! } });
    finishCombatEnd(banc.getState, banc.setState, { groupe: 'defaite', ennemis: 'victoire' });
    expect(banc.getState().battle!.over?.groupe).toBe('defaite');
  });

  it('contre-témoin : un ennemi debout à côté de la coque hostile garde la bataille ouverte', () => {
    startFixtureCombat();
    poser(porteurs[0][1], 'coque-hostile', 'ennemis');
    const [, ...tombes] = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis' && !isInanimate(c));
    for (const c of tombes) c.dead = true;
    constater();
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('une monture de scène hostile debout, les autres ennemis à terre : la bataille reste ouverte (LDB 14 l.182 ; CRB 036 l.243)', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero], battle: null });
    banc.getState().lancerLaScene(testScene());
    const sc = banc.getState().scene!;
    banc.setState({ scene: { ...sc, encounters: sc.encounters.map((e) => ({ ...e, members: (e.members ?? []).map((m, i) => (i === 0 ? { ...m, mount: true } : m)) })) } });
    banc.getState().lancerLeCombat('enc-mutants');
    const ennemis = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');
    expect(ennemis.filter((c) => c.mountable).length, 'prémisse : une monture de scène').toBe(1);
    for (const c of ennemis.filter((x) => !x.mountable)) c.dead = true;
    constater();
    expect(banc.getState().battle!.over).toBeNull();
  });

  it('une coque terrestre hostile spawnée par la scène, sa créature à terre → victoire', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero], battle: null });
    const sc = testScene();
    const [garde] = sc.encounters[0].members!;
    banc.getState().lancerLaScene({
      ...sc,
      entities: [...sc.entities, { id: 'chariot', kind: 'personnage', vehicule: { id: chariot.id }, pos: { x: 12, y: 4 } }],
      encounters: [{ ...sc.encounters[0], members: [garde, { entityId: { id: 'chariot' }, camp: 'ennemis' }] }],
    });
    banc.getState().lancerLeCombat('enc-mutants');
    const battle = banc.getState().battle!;
    expect(battle.combatants.filter((c) => c.camp === 'ennemis').map((c) => [c.id, isInanimate(c)]), 'prémisse').toEqual([[garde.entityId.id, false], ['chariot', true]]);
    aTerre('ennemis');
    constater();
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it('l’équipage d’une coque fuit en déroute : la coque est prise dans la même passe → victoire (MDG 65 l.68 ; MSRC 43 l.72-74)', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueAvec(vehicules, catalogueDuBanc({ 'deroute-seuil-fuite': 50 }).composition) });
    startFixtureCombat();
    const coque = poser(porteurs[0][1], 'coque-en-deroute', 'ennemis');
    coque.crewIds = enrolledEntityIds();
    const [tombe1, tombe2, fuyard] = coque.crewIds.map((id) => banc.getState().battle!.combatants.find((c) => c.id === id)!);
    tombe1.dead = true; tombe2.dead = true;
    banc.setState({ battle: { ...banc.getState().battle! } });
    checkBattleOver(banc.getState, banc.setState);
    expect([fuyard.exitReason, coque.exitReason], 'une seule passe : la fuite, puis la prise').toEqual(['fuite', 'prise']);
    draineCascade(banc.getState);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it.each([[1, 'repousse'], [0, undefined]] as const)('woundsThreshold sur une créature à %s Blessure : sortie du combat, %s (EDO 33 l.20)', (blessures, sortie) => {
    startFixtureCombat();
    const b = banc.getState().battle!;
    const cible = b.combatants.find((c) => c.camp === 'ennemis')!;
    poserLesBlessures(cible, { ...cible.wounds, current: blessures });
    banc.setState({ battle: { ...b, victoryCondition: { type: 'woundsThreshold', targetId: { id: cible.id }, atOrBelowPercent: 35 } } });
    constater();
    expect(cible.exitReason).toBe(sortie);
  });

  describe('woundsThreshold sur une coque à équipage (MDG 79 l.58)', () => {
    const coqueEquipee = (): Combatant => {
      startFixtureCombat();
      const coque = poser(porteurs[0][1], 'coque-cible', 'ennemis');
      coque.crewIds = enrolledEntityIds();
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, victoryCondition: { type: 'woundsThreshold', targetId: { id: coque.id }, atOrBelowPercent: 50 } } });
      return coque;
    };

    it('l’équipage à terre, la coque prise au-dessus du seuil → victoire', () => {
      const coque = coqueEquipee();
      aTerre('ennemis');
      constater();
      expect(coque.exitReason, 'prémisse : la coque est prise').toBe('prise');
      expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    });

    it('la coque coulée au-dessus du seuil, son équipage par-dessus bord → victoire', () => {
      const coque = coqueEquipee();
      poserLEtat(coque, 'naufrage', 1, CAT, { auteur: null });
      constater();
      expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    });
  });
});

describe('removeEntities — retrait par lot (brique partagée)', () => {
  it('retire les ids donnés en un seul passage, ignore les inconnus, conserve le reste', () => {
    const scene: Scene = {
      type: 'scene', id: 's', label: '', dimensions: { w: 4, h: 4 }, ...reliefEtToitureDeTest(),
      layers: [{ z: 0, tiles: new Array(16).fill('herbe') }],
      entities: (['a', 'b', 'c'] as const).map((id): SceneEntity => ({ id, kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 } })),
      dialogues: [], triggers: [], encounters: [], flags: {},
    };
    let stored: Scene = scene;
    let auSol: Record<string, unknown[]> = { a: [], b: [] };
    const get = (() => ({ scene: stored, party: [], objetsAuSol: auSol, fichesDesPnj: [] })) as never;
    const set = ((patch: { scene: Scene; objetsAuSol: Record<string, unknown[]> }) => { stored = patch.scene; auSol = patch.objetsAuSol; }) as never;
    removeEntities(get, set, ['a', 'c', 'inconnu']);
    expect(stored.entities.map((e) => e.id)).toEqual(['b']);
    expect(Object.keys(auSol), 'l’objet au sol d’un décor retiré sort dans la même écriture').toEqual(['b']);
  });

  it('une suppression NETTOIE l’assise dans la MÊME écriture de scène (meuble ou corps)', () => {
    const assis = { kind: 'entite' as const, entityId: { id: 'pnj-1' } };
    const fixture = (): Scene => ({
      type: 'scene', id: 's', label: '', dimensions: { w: 6, h: 6 }, ...reliefEtToitureDeTest(),
      layers: [{ z: 0, tiles: new Array(36).fill('herbe') }],
      entities: [
        { id: 'table-1', kind: 'prop', pos: { x: 2, y: 2 }, decor: { id: 'table-ronde-4-tabourets' }, facing: 'N' },
        { id: 'pnj-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 2, y: 1 } }, // abord NORD : la `pos` d'un attablé
      ] as SceneEntity[],
      dialogues: [], triggers: [], encounters: [], flags: {},
      seatAssignments: { 'table-1': { 'place-1': assis } },
    });
    for (const retire of ['table-1', 'pnj-1']) {
      let stored: Scene = fixture();
      const get = (() => ({ scene: stored, party: [], objetsAuSol: {}, fichesDesPnj: [] })) as never;
      const set = ((patch: { scene: Scene }) => { stored = patch.scene; }) as never;
      removeEntities(get, set, [retire]);
      expect(seatPoseOf(stored, assis), `« ${retire} » retiré`).toBeNull();
      expect(stored.seatAssignments, `« ${retire} » retiré`).toEqual({});
    }
  });
});

describe('ouverture de combat — un PNJ enrôlé ASSIS se lève', () => {
  it('sa place est libérée AVANT la pose du combat ; le voisin non enrôlé reste attablé', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero], battle: null });
    banc.getState().lancerLaScene(testScene());
    const sc = banc.getState().scene!;
    const enrole = sc.encounters.find((e) => e.id === 'enc-mutants')!.members![0].entityId.id;
    const pos = sc.entities.find((e) => e.id === enrole)!.pos;
    // Table posée au NORD de l'enrôlé, cap `N` : son abord SUD est exactement la case de l'enrôlé, et
    // son abord NORD celle du badaud. RÈGLE : la `pos` d'un attablé EST l'abord de sa place.
    const table = { x: pos.x, y: pos.y - 1 };
    const entities: SceneEntity[] = [
      ...sc.entities,
      { id: 'table-1', kind: 'prop', pos: table, decor: { id: 'table-ronde-4-tabourets' }, facing: 'N' },
      { id: 'badaud', kind: 'personnage', pos: { x: table.x, y: table.y - 1 }, creature: { id: 'mutant' } },
    ];
    const combattant = { kind: 'entite' as const, entityId: { id: enrole } };
    const badaud = { kind: 'entite' as const, entityId: { id: 'badaud' } };
    banc.setState({ scene: { ...sc, entities, seatAssignments: { 'table-1': { 'place-3': combattant, 'place-1': badaud } } } });
    // Les deux attablés sont bien posés sur l'abord de LEUR place (le document est sain).
    for (const [slotId, o] of [['place-3', combattant], ['place-1', badaud]] as const) {
      const place = seatSlotsOf(banc.getState().scene!, 'table-1').find((p) => p.slotId === slotId)!;
      const ent = banc.getState().scene!.entities.find((e) => e.id === o.entityId.id)!;
      expect({ x: ent.pos.x, y: ent.pos.y }, `« ${o.entityId.id} »`).toEqual({ x: place.approach.x, y: place.approach.y });
    }
    expect(seatPoseOf(banc.getState().scene!, combattant)).not.toBeNull();

    banc.getState().lancerLeCombat('enc-mutants');

    expect(seatPoseOf(banc.getState().scene!, combattant)).toBeNull();
    expect(seatPoseOf(banc.getState().scene!, badaud)).toMatchObject({ slotId: 'place-1' });
  });
});
