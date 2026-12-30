/**
 * Une coque routière n'est pas un navire (EDOC 047 l.25, MDG 70 l.5).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect, beforeEach } from 'vitest';
import type { EntreeDuJournal } from '../engine/journal';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { applyCriticalToTarget } from './combat/critique';
import { runEnemyAI } from './combat/tourDeLIA';
import { isWalkable, type Scene } from './monde/scene';
import { createHero } from '../engine/character';
import { nomDe } from '../engine/nom';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { coteDeLEmpreinte, footprintN, footprintTiles, rayonDuCorps } from './monde/footprint';
import { occupied } from './monde/combatGeometry';
import { tileKey } from './monde/path';
import { placeCombatant } from './monde/spawn';
import { translaterFormation } from './monde/shipPostes';
import { decalage } from './translationDeLaScene';
import { capEnCombat, coquesDeLaScene } from './planDeNavire';
import { bassinDeLaCaraque } from './planDeNavire.testkit';
import { coquesEnVue } from './visionDuGroupe';
import { buildScene } from './mapSpec';
import { garanti } from '../lib/garanti';
import { sourceDeLaGraine } from './rollSeam';
import { findVehicleById } from '../data';
import { tableDeLaCoque } from '../engine/shipBuild';
import { vehicleCombatant } from '../engine/vehicle';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { refDeRegle } from '../engine/reglesChiffrees';
import { ligneDe } from '../engine/modLine.testkit';
import { fearSourceFor, sourceCombattant } from '../engine/psychology';
import { avecLesCapsDuGeste } from './orientation';
import { emptyScene } from './monde/sceneNeuve';

/** Une coque qui n'est PAS un navire (`profilNavalDe` : pas de facette `ship`) — EDOC 047 l.25, MDG 70 l.5. */
const diligence = (id = 'dil', pos = { x: 7, y: 5 }): Combatant => spawnEnemy({ vehicule: 'diligence' }, id, pos, sourceDeLaGraine);
const cogue = (id = 'nav', pos = { x: 5, y: 5 }): Combatant => spawnEnemy({ vehicule: 'cogue' }, id, pos, sourceDeLaGraine);

let banc: Banc;

const poser = (combatants: Combatant[], over: Record<string, unknown> = {}): void => {
  banc.setState({
    battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [] } as never,
    party: [], scene: emptyScene('scene-test', 20, 20), travelPlan: null, facing: {}, vessel: null, journal: [], ...over,
  } as never);
};

describe('coque routière (EDOC 047 l.25) : ni Critique, ni collision, ni IA de navire', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    banc.getState().ensemencerLeTirage(7);
  });

  it('un Critique sur une diligence ne lève pas, ne compte aucune Blessure Critique, ne pose aucun État et journalise le refus', () => {
    const dil = diligence();
    poser([dil]);
    const avant = { conditions: [...dil.conditions], criticalWounds: dil.criticalWounds };
    const log: EntreeDuJournal[] = [];
    expect(applyCriticalToTarget(dil, 'corps', 0, log, banc.setState, { get: banc.getState })).toBe('aucune');
    expect(dil.criticalWounds).toBe(avant.criticalWounds);
    expect(dil.conditions).toEqual(avant.conditions);
    expect(log).toEqual([{ sorte: 'sansObjet', nom: nomDe(dil), raison: { motif: 'critiqueEcartee', cause: 'sansTable' } }]);
  });

  it.each(['foreuse-naine', 'draisine-miniere'] as const)('un Critique met hors d’usage : %s (DPG 28 l.49, l.61)', (vehicule) => {
    const engin = spawnEnemy({ vehicule }, 'engin', { x: 7, y: 5 }, sourceDeLaGraine);
    poser([engin]);
    const log: EntreeDuJournal[] = [];
    expect(applyCriticalToTarget(engin, 'corps', 0, log, banc.setState, { get: banc.getState })).toBe('subie');
    expect(engin.conditions.map((e) => e.id)).toEqual(['vehicule-hors-d-usage']);
    expect(engin.criticalWounds ?? 0).toBe(0);
    expect(log).toHaveLength(1);
  });

  it("un navire qui avance sur une diligence ne résout aucune collision : aucune des deux coques n'encaisse", () => {
    const nav = cogue();
    const dil = diligence();
    poser([nav, dil], { facing: { nav: 'E' } });
    const avant = { nav: nav.wounds.current, dil: dil.wounds.current };
    banc.getState().avancerLeNavire('nav', 3);
    const b = banc.getState().battle!;
    expect(b.combatants.find((c) => c.id === 'dil')!.wounds.current).toBe(avant.dil);
    expect(b.combatants.find((c) => c.id === 'nav')!.wounds.current).toBe(avant.nav);
  });

  it("une diligence ENNEMIE à son tour face à un navire de héros ne joue pas l'IA de navire et ne lève pas", () => {
    const nav = cogue('nav', { x: 3, y: 5 });
    nav.camp = 'groupe';
    const dil = diligence('dil', { x: 10, y: 5 });
    poser([nav, dil], { facing: { nav: 'E', dil: 'W' } });
    banc.setState({ battle: { ...banc.getState().battle!, turn: 1 } });
    expect(() => runEnemyAI(banc.getState, banc.setState, 'dil')).not.toThrow();
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'dil')!.pos).toEqual({ x: 10, y: 5 });
  });
});

describe('coque routière au combat : la scène porte son corps, que seule la conduite déplace (#4471, #7491)', () => {
  const ANCRE = { x: 6, y: 6 };
  /** Une cour où la diligence est membre de la rencontre, le combat lancé par le jeu. */
  const auCombat = () => {
    banc = ouvrirLeBanc();
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    const cour: Scene = emptyScene('cour', 14, 14);
    cour.entities = [{ id: 'depart', kind: 'heroStart', pos: { x: 1, y: 1 } }, { id: 'dil', kind: 'personnage', vehicule: { id: 'diligence' }, pos: { ...ANCRE } }];
    cour.encounters = [{ id: 'enc', members: [{ entityId: { id: 'dil' } }] }];
    banc.getState().lancerLaScene(cour);
    banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
    const s = banc.getState();
    return { dil: s.battle!.combatants.find((c) => c.id === 'dil')!, heros: s.battle!.combatants.find((c) => c.camp === 'groupe')! };
  };
  it('une avance déplace la diligence et son entité, ses cases tenues par la scène seule, celles qu’elle quitte rendues', () => {
    const { dil, heros } = auCombat();
    expect(banc.getState().avancerLeNavire('dil', 3)).toBe(3);
    const s = banc.getState();
    const ici = { x: ANCRE.x, y: ANCRE.y - 3 };
    expect([dil.pos, s.scene!.entities.find((e) => e.id === 'dil')!.pos]).toMatchObject([ici, ici]);
    const occ = occupied(null, s.battle!, heros, catalogueDuProcessus());
    const tenues = (pos: typeof ANCRE) => footprintTiles(pos, 2).map((c) => [isWalkable(s.scene!, c.x, c.y, 0), occ.has(tileKey(c.x, c.y, 0))]);
    expect([tenues(ici), tenues(ANCRE)]).toEqual([Array(4).fill([false, false]), Array(4).fill([true, false])]);
  });

  it('une poussée (`translaterFormation`) et une pose (`placeCombatant`, Effet `to`) refusées', () => {
    const { dil } = auCombat();
    const { battle, scene } = banc.getState();
    expect(translaterFormation(battle!.combatants, scene, [dil.id], decalage(1, 0))).toBeNull();
    expect(placeCombatant(dil, scene, { x: 9, y: 9 })).toBe(false);
    expect(dil.pos).toMatchObject(ANCRE);
  });

  it('son cap est celui de la scène : sans cap d’auteur, le nord, jamais tournée vers l’ennemi ni par un geste', () => {
    const { dil, heros } = auCombat();
    expect([banc.getState().facing.dil, capEnCombat(banc.getState(), 'dil')]).toEqual([undefined, 'N']);
    banc.getState().orienterVers(dil, heros);
    expect([banc.getState().facing.dil, capEnCombat(banc.getState(), 'dil')]).toEqual([undefined, 'N']);
  });
});

describe('un aéronef au combat : sa Taille compte pour le toucher, ni pour son empreinte ni pour la Peur (DPG 28 l.23)', () => {
  const HEROS = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  const appareil = (id: string) => spawnEnemy({ vehicule: id }, 'vol', { x: 9, y: 5 }, sourceDeLaGraine);
  const APPAREILS = [['gyrocoptere', 1, 40], ['gyrobombardier', 1, 40], ['ballon-de-guerre', 2, 40], ['dirigeable-petit', 2, 60], ['dirigeable-moyen', 3, 60], ['dirigeable-grand', 4, 60]] as const;

  it.each(APPAREILS)('%s : empreinte de %i, +%i au tir, +10 en mêlée au plus petit', (id, cote, auTir) => {
    const c = appareil(id);
    expect([footprintN(c), rayonDuCorps(c, 2), coteDeLEmpreinte({ id: 'vol', kind: 'personnage', pos: { x: 0, y: 0 }, vehicule: { id } } as never)]).toEqual([cote, cote, cote]);
    const cat = catalogueDuProcessus();
    const lignes = (kind: 'distance' | 'melee') => attackModifiers(HEROS, c, { label: 'Arme', type: kind, damage: { plusBF: false, flat: 4 }, qualities: [] }, { kind, env: [] } as never, cat).mods;
    expect(ligneDe(lignes('distance'), refDeRegle('taille-cible-au-tir'))?.value).toBe(auTir);
    expect(ligneDe(lignes('melee'), refDeRegle('taille-cible-au-tir'))).toBeUndefined();
    expect(ligneDe(lignes('melee'), refDeRegle('taille-modificateurs-en-combat'))?.value).toBe(10);
  });

  it.each(APPAREILS)('%s ennemi ne fait ni Peur ni Terreur, une créature de sa Taille si (LDB 85 l.383)', (id) => {
    const c = appareil(id);
    expect(fearSourceFor(HEROS, sourceCombattant(c))).toBeNull();
    expect(fearSourceFor(HEROS, sourceCombattant({ ...c, bodyShape: undefined }))?.kind).toBe('terreur');
  });
});

describe('un véhicule mobile ne vire que par son déplacement ou sa manœuvre', () => {
  const HEROS = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  const enVol = () => {
    banc = ouvrirLeBanc();
    const vol = spawnEnemy({ vehicule: 'dirigeable-moyen' }, 'vol', { x: 9, y: 5 }, sourceDeLaGraine);
    poser([{ ...HEROS, pos: { x: 2, y: 5 } }, vol]);
    return vol;
  };
  const caps = () => { const { facing } = banc.getState(); return [facing[HEROS.id], facing.vol]; };

  it('à l’ouverture, sans cap écrit, il garde le nord ; un corps vivant fait face à l’ennemi', () => {
    enVol();
    banc.getState().orienterLesCombattants();
    expect(caps()).toEqual(['E', 'N']);
  });

  it('un geste d’attaque ou de Sort ne le tourne pas, qu’il en soit la cible ou l’auteur', () => {
    const vol = enVol(), aPied = banc.getState().battle!.combatants.find((c) => c.id === HEROS.id)!;
    banc.setState({ facing: { [HEROS.id]: 'N', vol: 'N' } });
    banc.setState((s) => avecLesCapsDuGeste(s, [[aPied, vol], [vol, aPied]]));
    expect(caps()).toEqual(['E', 'N']);
    banc.getState().orienterVers(vol, aPied);
    expect(caps()).toEqual(['E', 'N']);
  });

  it('son déplacement et sa manœuvre l’orientent', () => {
    enVol();
    banc.setState({ facing: { vol: 'N' } });
    banc.getState().orienterSelonLeChemin('vol', [{ x: 9, y: 5 }, { x: 8, y: 5 }]);
    expect(banc.getState().facing.vol).toBe('O');
    banc.getState().virerLeNavire('vol', 2);
    expect(banc.getState().facing.vol).toBe('N');
  });
});

describe('le groupe ne voit une coque terrestre que là où il la voit (#4471)', () => {
  const heros = () => [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })];
  /** Un pré où une rencontre pose une diligence et un brigand, en embuscade ou non, sous `lumiere`. */
  const pre = (hidden: boolean, lumiere: 'jour' | 'nuit', x: number): Scene => buildScene({
    id: 'pre', label: 'Pré', size: [30, 8], terrain: 'herbe', ambientLight: lumiere, heroStart: [1, 4],
    encounters: [{ id: 'emb', hidden, enemies: [
      { vehicule: { id: 'diligence' }, pos: { x, y: 3 }, label: 'Diligence' },
      { creature: { id: 'humain' }, pos: { x: 3, y: 4 }, label: 'Brigand' },
    ] }],
  });
  const lancer = (scene: Scene) => {
    banc = ouvrirLeBanc();
    banc.setState({ party: heros() });
    banc.getState().lancerLaScene(scene);
    return garanti(banc.getState().scene!.entities.find((e) => e.vehicule), 'diligence', 'entité de la rencontre').id;
  };

  it('en exploration, connue, elle se montre', () => {
    const vue = lancer(pre(false, 'jour', 18));
    expect(coquesEnVue(banc.getState(), banc.getState().scene!).map((c) => c.id)).toEqual([vue]);
  });

  it('en exploration, en embuscade, jamais', () => {
    lancer(pre(true, 'jour', 18));
    expect(coquesEnVue(banc.getState(), banc.getState().scene!)).toEqual([]);
  });

  it('au combat, hors de vue de nuit, elle ne se montre pas ; un navire posé par ses ponts, le plateau, toujours', () => {
    const id = lancer(pre(false, 'nuit', 26));
    banc.getState().lancerLeCombat('emb', undefined, { noSurprise: true });
    expect(coquesDeLaScene(banc.getState().scene!).map((c) => c.id)).toEqual([id]);
    expect(coquesEnVue(banc.getState(), banc.getState().scene!)).toEqual([]);
    const bassin = bassinDeLaCaraque('N');
    const enEmbuscade = { ...bassin, entities: bassin.entities.map((e) => (e.vehicule ? { ...e, combat: { hiddenUntilCombat: true } } : e)) };
    expect(coquesEnVue(banc.getState(), enEmbuscade).map((c) => c.id)).toEqual(['c1']);
  });
});

describe('une bataille née d’un trajet : ses coques sont sur sa voie (MSRC 29 l.7-17 ; MDG 68 l.7-18)', () => {
  /** La table de coque du véhicule `id`, membre d'une rencontre lancée pendant un trajet sur `voie`, ou hors trajet. */
  const tableEnBataille = (id: string, voie?: string) => {
    banc = ouvrirLeBanc();
    banc.setState({ party: [createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 })] });
    const lieu: Scene = emptyScene('rade', 20, 20);
    lieu.entities = [{ id: 'depart', kind: 'heroStart', pos: { x: 1, y: 1 } }, { id: 'coque', kind: 'personnage', vehicule: { id }, pos: { x: 10, y: 10 } }];
    lieu.encounters = [{ id: 'enc', members: [{ entityId: { id: 'coque' } }] }];
    banc.getState().lancerLaScene(lieu);
    if (voie) banc.setState({ travelPlan: { routeId: 'r', km: 1, mode: 'mer', vehicle: vehicleCombatant(garanti(findVehicleById('barge-fluviale'), 'barge', 'véhicule'), 'trajet', voie) } } as never);
    banc.getState().lancerLeCombat('enc', undefined, { noSurprise: true });
    return tableDeLaCoque(banc.getState().battle!.combatants.find((c) => c.id === 'coque')!)?.id;
  };

  it('la barge lit la table de la voie du trajet, la sienne hors trajet', () => {
    expect([tableEnBataille('barge-fluviale'), tableEnBataille('barge-fluviale', 'maritime'), tableEnBataille('barge-fluviale', 'fluvial')]).toEqual(['navire-fluvial', 'navire', 'navire-fluvial']);
  });

  it('un trajet par terre ne prête pas sa table routière à une barge ; un trajet en mer garde la sienne au véhicule routier', () => {
    expect([tableEnBataille('barge-fluviale', 'terrestre'), tableEnBataille('charrette', 'maritime')]).toEqual(['navire-fluvial', 'vehicule-a-deux-roues']);
  });
});
