import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { liveMorphRef } from './formeDEmprunt';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const cat = catalogueDeTest({
  'creatures.json': [{
    id: 'forme-de-test', type: 'creatures', label: 'Forme de test', titre: null, folder: 'Bêtes de test',
    char: { M: 4, 'capacite-de-combat': 35, 'capacite-de-tir': null, force: 55, endurance: 45, initiative: 20, agilite: 25, dexterite: 15, intelligence: 10, 'force-mentale': 15, sociabilite: null, B: 10 },
    traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, source: { book: 'livre-de-base', page: 315 },
  }],
});
const forme = idDeFixtureSousCatalogue('creature', 'forme-de-test', undefined, cat);

function combatant(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'T', camp: 'groupe', species: 'humain',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 40, agilite: 40, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, items: [], activeEffects: [], traits: [],
    ...over,
  }) as Combatant;
}

/** #17 — l'op `polymorph` pose l'id de la forme (morphRef) le temps de l'effet. LDB 48 l.23, l.25 */
describe('#17 polymorph → apparence', () => {
  it('pose un morphRef temporisé sur la durée du sort, et le fait `polymorph` de cette durée', () => {
    const c = combatant();
    const metamorphose: GameOp = { op: 'polymorph', creatures: [forme], remplace: ['force'] };
    const a = applyOps(c, [metamorphose], { idNeuf: idsDeTest, caster: c, defaultDurationRounds: 6, catalogue: cat } as OpsCtx);
    expect(liveMorphRef(c)).toBe(forme);
    expect(c.activeEffects!.some((e) => e.morphRef === forme && e.duration.scale === 'rounds')).toBe(true);
    expect(a[a.length - 1]).toEqual(expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'effet', op: metamorphose, duree: { rounds: 6 } }) }));
  });

  it('forme de base : liveMorphRef = undefined', () => {
    expect(liveMorphRef(combatant())).toBeUndefined();
  });
});
