/** L'Engloutisseur (LSS 53), l'Idole sauvage et son Rituel (LSS 55), le feu de soufre (LSS 54), le canon des Barbe-de-Bronze
 *  (LSS 32) et les deux maladies du Clan Morbidus (LSS 61), par la donnée du dépôt. */
import { beforeEach, describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { issueDeMarge } from '../engine/issueDeTest';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { attackModifiers } from '../engine/modificateursDAttaque';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { applyContraction, contractionDue } from '../engine/disease';
import { makeRNG } from '../engine/dice';
import { auxDes, tickDisease } from '../engine/maladie.testkit';
import { incidentDeTir } from '../engine/oups';
import type { TraitInstance } from '../engine/statEntry';
import type { Combatant, Weapon } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { appliquerLaManoeuvreSurCible } from './effetsDeManoeuvre';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';

const CAT = catalogueDuProcessus();
const SCENE = { id: 's', label: 'Karak', dimensions: { w: 12, h: 12 }, layers: [{ z: 0, tiles: Array(144).fill('sol') }], entities: [], dialogues: [], triggers: [] } as never;
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
const get = () => banc.getState();
const relu = (id: string) => get().battle!.combatants.find((c) => c.id === id)!;
const etat = (id: string, quoi: string) => relu(id).conditions.find((c) => c.id === quoi);

/** `bete` face au héros « h », en combat. */
function combat(bete: Combatant): Combatant {
  const heros = combattantDeTest({ id: 'h', camp: 'groupe', pos: { x: 3, y: 1 }, characteristics: { endurance: 30, force: 30, agilite: 1 }, wounds: blessuresDeBase(60) });
  const tous = [bete, heros];
  banc.setState({
    scene: SCENE, party: [heros], pendingLogQueue: [],
    battle: { combatants: tous, order: tous.map((c) => c.id), turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: true } as never,
  });
  get().ensemencerLeTirage(3);
  return relu(bete.id);
}
const nee = (ref: string) => Object.assign(spawnEnemy({ ref }, 'b', { x: 1, y: 1 }, sourceDeLaGraine), { camp: 'ennemis' as const });
const frapper = (bete: Combatant, cle: string) => {
  appliquerLaManoeuvreSurCible(get, banc.setState, { attackerId: bete.id, targetId: 'h', def: attaqueDeCle(bete.traits!, cle, CAT)!.def, indice: 12, issues: { attaquant: issueDeMarge(2), cible: issueDeMarge(-2) } });
  draineEtapes(get, 10);
};

describe('Engloutisseur (LSS 53 l.23-37)', () => {
  it('sa Morsure empêtre, à sa Force ; une Morsure ordinaire non', () => {
    frapper(combat(nee('engloutisseur')), 'morsure');
    expect(etat('h', 'empetre')).toMatchObject({ value: 1, pionsLies: [{ entrave: { sourceId: 'b', escapeStrength: 55 } }] });
    frapper(combat({ ...nee('engloutisseur'), traits: [{ id: 'morsure', value: 8 }] }), 'morsure');
    expect(etat('h', 'empetre')).toBeUndefined();
  });
});

describe('Souffle de feu de soufre (LSS 54 l.29-33)', () => {
  it('la cible touchée brûle, est aveuglée et deux fois empoisonnée', () => {
    const souffle: TraitInstance[] = [{ id: 'souffle', value: 17, arg: 'soufre' }];
    frapper(combat(combattantDeTest({ id: 'b', camp: 'ennemis', pos: { x: 1, y: 1 }, traits: souffle })), 'souffle');
    expect(['en-flammes', 'aveugle', 'empoisonne'].map((e) => etat('h', e)?.value)).toEqual([1, 1, 2]);
  });
});

describe('Canon des Barbe-de-Bronze (LSS 32 l.43)', () => {
  it('son Incident de Tir ne vient que d’un double pair, à la différence du canon moyen (DPG 27 l.58)', () => {
    const incidents = (engin: string) => {
      const canon = { ...entreeDe('siegeEngines', engin, CAT)!, uid: 'c', type: 'distance' } as unknown as Weapon;
      return [44, 55, 94, 96].filter((jet) => incidentDeTir(canon, jet, CAT) !== null);
    };
    expect([incidents('canon-barbe-de-bronze'), incidents('canon-moyen')]).toEqual([[44], [44, 94, 96]]);
  });

  const ligne = (engin: string, distanceTiles: number) => {
    const { range, qualities } = entreeDe('siegeEngines', engin, CAT)!;
    const canon = { uid: 'c', label: 'c', type: 'distance', range, qualities, damage: { plusBF: false, flat: 14 }, hand: 'main', hands: 2 } as unknown as Weapon;
    const m = attackModifiers(combattantDeTest({ id: 't', weapons: [canon] }), combattantDeTest({ id: 'v' }), canon, { kind: 'distance', distanceTiles, metresPerTile: 2, resolveTrapping: () => undefined }, CAT);
    return m.mods.filter((l) => l.ref && 'id' in l.ref && l.ref.id === 'portee-d-une-arme').map((l) => Math.sign(l.value));
  };
  it('aucune pénalité à Longue ni à Extrême portée, le bonus de près reste', () => {
    const portees = [2, 60, 110];
    expect(portees.map((d) => ligne('canon-moyen', d))).toEqual([[1], [-1], [-1]]);
    expect(portees.map((d) => ligne('canon-barbe-de-bronze', d))).toEqual([[1], [], []]);
  });
});

describe('Maladies du Clan Morbidus (LSS 61 l.95-113)', () => {
  const contracter = (c: Combatant, id: string) => { applyContraction(c, id, false, auxDes(makeRNG(4)), 0, undefined, CAT); return c.diseases!.find((d) => d.id === id)!; };
  it('Poumon écumant : un Skaven en est atteint sans être Blessé', () => {
    const symptomes = (c: Combatant) => contracter(c, 'poumon-ecumant').symptoms.map((s) => s.symptom);
    expect(symptomes(combattantDeTest({ id: 'n' }))).toEqual(['touxEternuements', 'persistant', 'malaise', 'blesse']);
    expect(symptomes(combattantDeTest({ id: 's', groups: ['skaven'] }))).toEqual(['touxEternuements', 'persistant', 'malaise']);
  });
  it('Fièvre du ventre noir : passé l’Incubation, elle se déclare', () => {
    const c = combattantDeTest({ id: 'n', wounds: blessuresDeBase(20) });
    const dz = contracter(c, 'fievre-du-ventre-noir');
    expect([dz.phase, dz.persistDifficulty, contractionDue(c, dz.id, CAT)]).toEqual(['incubation', 'intermediaire', false]);
    tickDisease(c, dz.minutesLeft, auxDes(makeRNG(4)), () => undefined);
    expect(c.diseases!.find((d) => d.id === dz.id)?.phase).toBe('active');
  });
});
