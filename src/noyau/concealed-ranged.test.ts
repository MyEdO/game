import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect } from 'vitest';
import { attackEnv, modificateursDeVisibiliteDuTir } from './combat/environnement';
import type { Get } from './flowTypes';
import { attackModifiers, combineMods } from '../engine/modificateursDAttaque';
import { montantDe, type Combatant, type LigneDeModificateur, type Weapon } from '../engine/types';
import type { Scene } from './monde/scene';
import { ligneDe } from '../engine/modLine.testkit';
import { ligneDeValeur, refDeRegle } from '../engine/reglesChiffrees';
import { lignesDeVisibilite, refDuDegre } from '../engine/ciel';
import { catalogueSousLesTempsDeTest, voyageSous } from './meteoDuLieu.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';

/**
 * L'environnement d'attaque sous la météo du lieu (`meteoDuLieu`) : la pénombre (LDB 14 l.75), le temps
 * (EDOC 052 l.29, l.33, l.78 ; LDB 14 l.76) et la visibilité (MDG 63 l.74-83), sommés sous le plafond (LDB 14 l.93).
 */
const bow = { name: 'Arc', type: 'distance' } as unknown as Weapon;
const sword = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;
const mk = (id: string, camp: 'groupe' | 'ennemis', x: number): Combatant =>
  combattantDeTest({ id, label: id, camp, size: 'moyenne', pos: { x, y: 5 }, conditions: [], talents: [], liveTraits: [], skills: [], weapons: [], movement: 4, advantage: elanFixe(0),
     characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
     wounds: blessuresDeBase(12), armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });
const scene = (over: Partial<Scene> = {}): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'exterieur', metresPerTile: 2,
     layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [], ...over }) as unknown as Scene;
const CAT = catalogueSousLesTempsDeTest();
const PENOMBRE = ligneDeValeur('cible-dissimulee', 'penombre', undefined, CAT)!.value;
const MIDI = 12 * 60;
const MINUIT = 23 * 60;

const envDe = (o: { scene: Scene; gameTime?: number; travelPlan?: unknown; weapon?: Weapon; cibleX?: number }) => {
  const attacker = mk('att', 'groupe', 5);
  const target = mk('tgt', 'ennemis', o.weapon === sword ? 6 : o.cibleX ?? 8);
  const get = (() => ({ scene: o.scene, travelPlan: o.travelPlan ?? null, battle: { combatants: [attacker, target], movementUsed: 0 }, facing: {}, gameTime: o.gameTime ?? MIDI, catalogue: CAT })) as unknown as Get;
  const weapon = o.weapon ?? bow;
  const res = attackEnv(get, attacker, target, weapon, { tirImmobile: true });
  return { ...res, get, attacker };
};
const negatives = (env: LigneDeModificateur[]) => env.filter((m) => montantDe(m) < 0).map((m) => [m.ref, montantDe(m)]);

describe('Pénombre (LDB 14 l.75) : la cible du tir est dissimulée, −20', () => {
  it('de nuit dehors, sans lumière → la ligne de la pénombre', () => {
    expect(negatives(envDe({ scene: scene(), gameTime: MINUIT }).env)).toEqual([[refDeRegle('cible-dissimulee'), PENOMBRE]]);
  });
  it('de jour → aucune', () => {
    expect(negatives(envDe({ scene: scene() }).env)).toEqual([]);
  });
});

describe('Exemple RAW LDB 14 l.93 — « le Test devient simplement Très Difficile (-30) au lieu de recevoir une pénalité de -40 »', () => {
  it('cible dissimulée PRODUITE par la scène + Localisation visée : somme brute −40, plafonnée à −30', () => {
    const attacker = mk('att', 'groupe', 5);
    const target = mk('tgt', 'ennemis', 8);
    const get = (() => ({ scene: scene(), travelPlan: null, battle: { combatants: [attacker, target], movementUsed: 0 }, facing: {}, gameTime: MINUIT, catalogue: CAT })) as unknown as Get;
    const env = attackEnv(get, attacker, target, bow, { tirImmobile: true }).env;
    const mods = attackModifiers(attacker, target, bow, { kind: 'distance', location: 'tete', env }, CAT).mods;
    expect(ligneDe(env, refDeRegle('cible-dissimulee'))).toMatchObject({ value: -20 });
    expect(ligneDe(mods, refDeRegle('viser-une-localisation'))?.value).toBe(-20);
    expect(mods.filter((m) => m.value < 0).reduce((s, m) => s + m.value, 0)).toBe(-40);
    const livre = livreDe(CAT);
    const plafonnee = (extremes: boolean) => combineMods(mods, catalogueDeTest({ ...livre, regles: { ...livre.regles, 'difficultes-extremes': extremes } }));
    expect(plafonnee(false)).toBe(-30);
    expect(plafonnee(true), 'les Difficultés extrêmes portent le plafond à −50 (EDO 81 l.57)').toBe(-40);
  });
});

describe('Temps du lieu au tir et en mêlée (EDOC 052 l.29, l.33, l.78 ; LDB 14 l.76)', () => {
  it('une scène de pluie sous un jour de pluie diluvienne ne compte qu’UN temps au tir : celui du jour', () => {
    const { env } = envDe({ scene: scene({ meteo: { temps: { id: 'pluie' } } }), travelPlan: voyageSous('pluie-diluvienne') });
    expect(negatives(env)).toEqual([[refDeRegle('tir-sous-la-pluie-diluvienne'), ligneDeValeur('tir-sous-la-pluie-diluvienne', 'pluie-diluvienne', undefined, CAT)!.value]]);
  });
  it('pluie authorée hors voyage → son modificateur de tir', () => {
    expect(negatives(envDe({ scene: scene({ meteo: { temps: { id: 'pluie' } } }) }).env)).toEqual([[refDeRegle('tir-sous-la-pluie'), ligneDeValeur('tir-sous-la-pluie', 'pluie', undefined, CAT)!.value]]);
  });
  it('pluie diluvienne : aucune ligne en mêlée (EDOC 052 l.33 ne règle que le tir)', () => {
    expect(negatives(envDe({ scene: scene({ meteo: { temps: { id: 'pluie-diluvienne' } } }), weapon: sword }).env)).toEqual([]);
  });
  it('blizzard : tir impossible (EDOC 052 l.78), attaque de mêlée sous sa règle d’attaque (LDB 14 l.76)', () => {
    const blizzard = scene({ meteo: { temps: { id: 'blizzard' } } });
    expect(envDe({ scene: blizzard }).blocked).toBe('temps');
    expect(negatives(envDe({ scene: blizzard, weapon: sword }).env)).toEqual([[refDeRegle('climat-extreme'), ligneDeValeur('climat-extreme', 'climat-extreme', undefined, CAT)!.value]]);
  });
  it('un temps sans règle d’attaque ni modificateur de tir : aucune ligne de combat', () => {
    expect(negatives(envDe({ scene: scene({ meteo: { temps: { id: 'neige' } } }), weapon: sword }).env)).toEqual([]);
  });
  it('en intérieur, le lieu n’a pas de temps : le jour de pluie diluvienne ne pèse pas', () => {
    expect(negatives(envDe({ scene: scene({ ambiance: 'interieur' }), travelPlan: voyageSous('pluie-diluvienne') }).env)).toEqual([]);
  });
});

describe('Visibilité du lieu au tir : la seule pénalité graduée de MDG 63 l.74-83, jamais la cible dissimulée', () => {
  const brouillard = scene({ meteo: { visibilite: { id: 'brouillard' } } });
  it('brouillard authoré : aucune ligne à l’environnement, son malus de DR au-delà de sa distance', () => {
    const { env, get, attacker } = envDe({ scene: brouillard, cibleX: 20 });
    expect(negatives(env)).toEqual([]);
    expect(modificateursDeVisibiliteDuTir(get, attacker, 100).map((m) => [m.ref, m.dr])).toEqual([[refDuDegre('visibilite', 'brouillard'), (lignesDeVisibilite('brouillard', 100, CAT)[0]?.dr ?? 0)]]);
    expect(modificateursDeVisibiliteDuTir(get, attacker, 0)).toEqual([]);
  });
  it('en mer, la visibilité du jour l’emporte sur celle de la scène', () => {
    const { get, attacker } = envDe({ scene: brouillard, travelPlan: { sea: { weather: { visibilite: 'puree-de-pois' } } } });
    expect(modificateursDeVisibiliteDuTir(get, attacker, 100).map((m) => m.dr)).toEqual([(lignesDeVisibilite('puree-de-pois', 100, CAT)[0]?.dr ?? 0)]);
  });
  it('la nuit et la visibilité sont deux conditions qui se somment (LDB 14 l.93)', () => {
    const { env, get, attacker } = envDe({ scene: brouillard, gameTime: MINUIT, cibleX: 20 });
    expect(negatives(env)).toEqual([[refDeRegle('cible-dissimulee'), PENOMBRE]]);
    expect(modificateursDeVisibiliteDuTir(get, attacker, 100).map((m) => m.dr)).toEqual([(lignesDeVisibilite('brouillard', 100, CAT)[0]?.dr ?? 0)]);
  });
});
