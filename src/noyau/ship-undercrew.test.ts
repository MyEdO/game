import { describe, it, expect } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { shipUndercrew } from './shipCrew';
import type { Combatant } from '../engine/types';
import type { Get } from './flowTypes';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

// Coque hors campagne (#2853 lecture 4) : réputée à sa Caractéristique Équipage (cogue 15, vehicles.json) moins ses
// `crewIds` hors d'état (`exposedCrew`), contre le (É) de sa voile (8) ; Taille Moyenne, petit équipage (MDG 12 l.303).
const crewman = (id: string): Combatant =>
  ({ id, name: id, kind: 'ennemi', pos: { x: 0, y: 0 }, wounds: { current: 5, max: 5 } }) as unknown as Combatant;
const crew = Array.from({ length: 15 }, (_, i) => crewman(`m${i}`));
const cogue = {
  id: 'ship', name: 'Cogue', kind: 'ennemi', bodyShape: 'vehicule', creatureId: 'cogue',
  pos: { x: 5, y: 5 }, crewIds: crew.map((c) => c.id),
} as unknown as Combatant;
const combatants = [cogue, ...crew];
const get = (() => ({})) as unknown as Get;
/** Le Talent de qui vaut deux marins sur des eaux `milieu`, et `c` qui le porte. */
const gabierSur = (milieu: 'maritime' | 'fluvial') => catalogueAvec({ 'talents.json': [{ id: 'gabier-du-banc', type: 'talents', label: 'Gabier du banc', source: { book: 'core-rulebook-5e', page: 1 }, max: 1, test: null, combat: { compteDoubleDansLEquipage: milieu } }] });
const enGabier = (c: Combatant): Combatant => ({ ...c, talents: [{ talentId: 'gabier-du-banc', times: 1 }] });
/** Les `n` premiers marins tombés à 0 Blessure. */
const tues = (n: number) => combatants.map((c, i) => (i >= 1 && i <= n ? (blessuresSurLeProfil({ ...c, wounds: blessuresDeBase(5, 0) }) as Combatant) : c));

describe('shipUndercrew d’une coque hors campagne — son Équipage moins ses marins hors d’état, contre son (É) (MDG 12 l.41 ; MDG 14 l.55)', () => {
  it('équipage complet → aucune pénalité', () => {
    expect(shipUndercrew(get, cogue, combatants)).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
  });

  it('7 marins tués → 8 présents, le (É) tenu → aucune pénalité', () => {
    expect(shipUndercrew(get, cogue, tues(7))).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
  });

  it('8 marins tués → 7 présents sous le (É) d’un petit équipage → −2 DR, plafond Succès Minime', () => {
    expect(shipUndercrew(get, cogue, tues(8))).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true });
  });

  it.each([['maritime', 0], ['fluvial', -2]] as const)('le marin valide qui vaut deux marins sur des eaux « %s » en remplace un tombé, sur ses seules eaux (CRB 021 l.452, l.732)', (milieu, dr) => {
    const catalogue = gabierSur(milieu);
    expect(shipUndercrew((() => ({ catalogue })) as unknown as Get, cogue, tues(8).map((c) => (c.id === 'm14' ? enGabier(c) : c))).dr).toBe(dr);
  });
});

// Cogue de campagne : 4 héros et 4 inscrits contre le (É) 8 de sa voile. En combat, les héros jouent leur copie de la
// file (`battle.combatants`) ; le groupe (`party`) garde l'état d'avant la rencontre.
describe('shipUndercrew du navire de campagne — ses héros aptes dans leur état en jeu et ses inscrits, contre son (É) (MDG 12 l.41 ; MDG 14 l.55)', () => {
  const heros = ['a', 'b', 'c', 'd'].map((id) => blessuresSurLeProfil({ ...crewman(id), kind: 'heros', conditions: [], wounds: blessuresDeBase(10) }) as Combatant);
  const coque = { ...cogue, kind: 'heros', navireDeCampagneUid: 'navire-1', crewIds: heros.map((h) => h.id) } as unknown as Combatant;
  const vessel = { uid: 'navire-1', vehicleId: 'cogue', crew: [{ roleId: 'mousse', count: 4 }] };
  const enBataille = (tombe: boolean) => [coque, ...heros.map((h, i) => ({ ...structuredClone(h), ...(tombe && i === 0 ? { dead: true } : {}) }))];
  const getEnCombat = (combattants: Combatant[]) => (() => ({ vessel, party: heros, compagnies: [], battle: { combatants: combattants } })) as unknown as Get;

  it('8 à bord en combat → aucune pénalité', () => {
    const file = enBataille(false);
    expect(shipUndercrew(getEnCombat(file), coque, file)).toEqual({ tranches: 0, dr: 0, capSuccesMinime: false });
  });

  it('un héros tombe dans la bataille → 3 héros aptes et 4 inscrits, 7 sous le (É) → −2 DR, plafond Succès Minime', () => {
    const file = enBataille(true);
    expect(shipUndercrew(getEnCombat(file), coque, file)).toEqual({ tranches: 1, dr: -2, capSuccesMinime: true });
  });

  it.each([['maritime', 0], ['fluvial', -2]] as const)('le héros qui vaut deux marins sur des eaux « %s » en remplace un tombé, sur ses seules eaux (CRB 021 l.452, l.732)', (milieu, dr) => {
    const catalogue = gabierSur(milieu);
    const file = enBataille(true).map((c) => (c.id === 'b' ? enGabier(c) : c));
    const get = (() => ({ ...getEnCombat(file)(), catalogue })) as unknown as Get;
    expect(shipUndercrew(get, coque, file).dr).toBe(dr);
  });
});
