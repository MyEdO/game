/**
 * Le Type du Sort Souffle d'un lanceur de Magie du Chaos : celui de son dieu, à défaut de dieu celui du Domaine de la famille
 * du Chaos ; un Domaine des Arcanes garde le sien. Le Sort est une fixture à la forme de sa donnée. LDB 47 l.509 ; CRB 070 l.445-453 ; #7056
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, SANS_DEROUTE } from './banc.testkit';
import { souffleDuSort } from './combat/crochets';
import { sortDeTest } from './sortDeTest.testkit';
import type { SpellData } from '../data';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { TalentInstance } from '../engine/types';
import { garanti } from '../lib/garanti';

const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const DOMAINES = collectionDuCatalogue('domains', catalogueDuBanc(SANS_DEROUTE));
const DU_CHAOS = garanti(DOMAINES.find((d) => d.famille === 'chaos'), 'chaos', 'domaine de la famille');
const HORS_TABLE = garanti(DOMAINES.find((d) => d.arcane && d.arcane.id !== 'feu' && d.arcane.id !== 'poison'), 'arcane', 'domaine hors de la table');
const DE_FEU = garanti(DOMAINES.find((d) => d.arcane?.id === 'feu'), 'feu', 'domaine de Feu');

const indice = { bonusOf: 'endurance' };
const types = (feu: number, poison: number) => [
  { type: { id: 'feu' }, damage: feu, domaines: [], dieux: ['tzeentch'] },
  { type: { id: 'poison' }, damage: poison, domaines: [DU_CHAOS.id], dieux: ['nurgle', 'slaanesh'] },
];
const souffle = (nom: string, champs: object) => sortDeTest(nom, { family: 'arcane', commun: true, missile: true, ...champs } as Partial<SpellData>);
const AVEC = souffle('souffle-a-table', { breathAttack: { indice, types: types(0, 0) }, variants: [{ when: { coeur: '5e' }, breathAttack: { indice, types: types(5, 2) } }] });
const SANS = souffle('souffle-sans-table', { breathAttack: { indice } });
const catalogue = (coeur: Coeur) => catalogueDeTest({ ...livre, coeur, 'spells.json': [...(livre['spells.json'] ?? []), AVEC, SANS] as never });

function souffler(coeur: Coeur, talent: Omit<TalentInstance, 'times'>, sort = AVEC) {
  const cat = catalogue(coeur);
  const caster = combattantDeTest({ id: 'l', label: 'L', characteristics: { endurance: 40 }, talents: [{ ...talent, times: 1 }], spells: [sort.id] });
  const spell = garanti(entreeDe('spells', sort.id, cat), sort.id, 'sort');
  return souffleDuSort(caster, spell, garanti(spell.breathAttack, sort.id, 'Souffle du Sort'), {}, cat);
}
const chaos = (spec?: string) => ({ talentId: 'magie-du-chaos', ...(spec ? { spec } : {}) });

describe('un lanceur de Magie du Chaos (LDB 47 l.509 ; CRB 070 l.445-453)', () => {
  it.each([
    ['4e', 'tzeentch', 'feu', 4], ['4e', 'nurgle', 'poison', 4], ['4e', 'slaanesh', 'poison', 4], ['4e', undefined, 'poison', 4],
    ['5e', 'tzeentch', 'feu', 9], ['5e', 'nurgle', 'poison', 6], ['5e', undefined, 'poison', 6],
  ] as const)('%s, dieu %s : %s, %i Dégâts', (coeur, dieu, type, degats) => {
    const s = souffler(coeur, chaos(dieu));
    expect([s.type, s.indice]).toEqual([type, degats]);
    expect(JSON.stringify(s.def.effects), 'le Souffle blesse').toContain('"op":"wounds"');
  });

  it('un dieu que la table ne nomme pas ne reçoit pas le Type du lanceur sans dieu', () => {
    expect(souffler('4e', chaos('khorne')).type).toBeUndefined();
  });
});

describe('un Domaine des Arcanes garde son Type et ses Dégâts, table ou non', () => {
  it.each([HORS_TABLE, DE_FEU].map((d) => [d.id, d.arcane!.id] as const))('4e, %s : %s', (spec, type) => {
    const talent = { talentId: 'magie-des-arcanes', spec };
    expect(souffler('4e', talent).type).toBe(type);
    expect(souffler('4e', talent)).toEqual(souffler('4e', talent, SANS));
  });
});
