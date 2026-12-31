import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from './elan.testkit';
import { findTrappingById } from '../data';
import { describe, it, expect } from 'vitest';
import { attackModifiers, defenseModifiers, baseTestModLines } from './modificateursDAttaque';
import { lignesDuCiel } from './ciel';
import { Combatant, Weapon, type ModLine } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

/**
 * CONFORMANCE TRANSVERSALE du canal météo « Tests physiques » (EDOC 052 l.35, #341). LE test qui aurait
 * attrapé le trou de la DÉFENSE (et de l'Empoignade) AVANT l'audit : il déroule LA MÊME condition (pluie
 * diluvienne) sur les QUATRE familles de Test physique — ATTAQUE (CC/CT), DÉFENSE (Parade→CC / Esquive→Ag),
 * ACTIVITÉ de voyage (carac de la compétence), FORCE brute (Empoignade) — et exige que le −10 arrive dans
 * les quatre via LE MÊME canal (`lignesDuCiel`, lu depuis `Combatant.ciel`). Si l'Empoignade
 * l'obtient GRATUITEMENT (sans câblage propre), le canal est au bon étage. `pluie` simple → RIEN partout ;
 * pas de double-compte à l'attaque.
 */
const mk = (over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', name: 'X', camp: 'ennemis',
    characteristics: { 'capacite-de-combat': 50, 'capacite-de-tir': 50, force: 30, endurance: 30, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], movement: 4,
    ...over,
  })) as unknown as Combatant;

const sword: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] };
const bow: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] };
const DELUGE = 'pluie-diluvienne';
const METEO = (mods: ModLine[]) => mods.filter((m) => m.ref?.category === 'weatherConditions');

describe('#341 — canal météo « Tests physiques » : les 4 familles traversent LE MÊME canal', () => {
  it('pluie diluvienne → −10 à l’ATTAQUE (CC en mêlée, CT au tir), une seule ligne', () => {
    const melee = METEO(attackModifiers(mk({ ciel: { temps: DELUGE } }), mk(), sword, { kind: 'melee' }).mods);
    expect(melee).toHaveLength(1); // pas de double-compte
    expect(melee[0].value).toBe(-10);
    const ranged = METEO(attackModifiers(mk({ ciel: { temps: DELUGE } }), mk(), bow, { kind: 'distance', distanceTiles: 5, metresPerTile: 2, resolveTrapping: findTrappingById }).mods);
    expect(ranged.map((m) => m.value)).toEqual([-10]);
  });

  it('pluie diluvienne → −10 à la DÉFENSE, Parade (CC) ET Esquive (Agilité)', () => {
    const d = mk({ ciel: { temps: DELUGE }, weapons: [sword] });
    expect(METEO(defenseModifiers(d, 'parade', undefined, sword).mods).map((m) => m.value)).toEqual([-10]);
    expect(METEO(defenseModifiers(d, 'esquive').mods).map((m) => m.value)).toEqual([-10]);
  });

  it('pluie diluvienne → −10 à une ACTIVITÉ de voyage physique (carac de la compétence)', () => {
    // La rangée d'Activité passe SA carac au même canal (ici Agilité, physique) → −10.
    expect(lignesDuCiel({ temps: DELUGE }, { ck: 'agilite' }).map((m) => m.value)).toEqual([-10]);
    expect(lignesDuCiel({ temps: DELUGE }, { ck: 'sociabilite' })).toEqual([]); // carac NON physique → rien
  });

  it('pluie diluvienne → −10 à l’EMPOIGNADE (Force brute) GRATUITEMENT via baseTestMods', () => {
    const grappler = mk({ ciel: { temps: DELUGE } });
    expect(baseTestModLines(grappler, 'force', {}, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0)).toBe(baseTestModLines(mk({ ciel: undefined }), 'force', {}, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0) - 10);
    // Désengagement / coup dans le dos (CC brut) : même canal.
    expect(baseTestModLines(mk({ ciel: { temps: DELUGE } }), 'capacite-de-combat', {}, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0)).toBe(-10);
  });

  it('pluie SIMPLE → aucune pénalité « Tests physiques » nulle part (attaque/défense/force)', () => {
    expect(METEO(attackModifiers(mk({ ciel: { temps: 'pluie' } }), mk(), sword, { kind: 'melee' }).mods)).toEqual([]);
    expect(METEO(defenseModifiers(mk({ ciel: { temps: 'pluie' }, weapons: [sword] }), 'esquive').mods)).toEqual([]);
    expect(baseTestModLines(mk({ ciel: { temps: 'pluie' } }), 'force', {}, catalogueDuProcessus()).reduce((n, l) => n + l.value, 0)).toBe(0);
    expect(lignesDuCiel({ temps: 'pluie' }, { ck: 'agilite' })).toEqual([]);
  });
});
