import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Id } from '../data/schemas/grammaire/ref';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { rareteDeLaCreature } from '../data/schemas/catalogue/porteurs';
import { harvestSizeOf, harvestYield, pieceDUneDesCreatures, type HarvestProfile } from './harvest';
import { formatMoney } from './money';
import type { SizeCategory } from './size';

const ID_DE_CREATURE = 'creature-privee-de-recolte';
const ID_DE_TALENT = 'talent-prive-de-taille' as Id<'talent'>;
const SOURCE = { book: 'LDB', page: 1 } as const;

const exotique = { rarity: 'exotique', danger: 'menacante' } satisfies HarvestProfile;
const rare = { rarity: 'rare', danger: 'inquietante' } satisfies HarvestProfile;

function catalogueDeRecolte(harvest: HarvestProfile, size: SizeCategory) {
  return catalogueDeTest({
    'creatures.json': [{
      id: ID_DE_CREATURE, type: 'creatures', label: 'Créature du banc', source: SOURCE,
      title: null, folder: null, char: { B: 10 }, traits: [], optionals: [], skills: [],
      talents: [{ id: ID_DE_TALENT }], trappings: [], spells: [], appearance: { species: 'humain' }, harvest: { ...harvest, uses: '' },
    }],
    'talents.json': [{
      id: ID_DE_TALENT, type: 'talents', label: 'Talent du banc', source: SOURCE,
      max: 1, test: null, size,
    }],
  });
}

const cataloguePetit = catalogueDeRecolte(rare, 'petite');

describe('harvest — Précieuses Entrailles (ZI)', () => {
  // ZI 13 l.304-316, LDB 10 l.943
  it('relit le profil et le même talent de taille sous A, B, puis A', () => {
    const catalogueGrand = catalogueDeRecolte(exotique, 'grande');
    const lire = (cat: typeof catalogueGrand) => {
      const creature = entreeDe('creatures', ID_DE_CREATURE, cat)!;
      const profil = { rarity: rareteDeLaCreature(creature, cat)!, danger: creature.harvest!.danger! };
      const taille = harvestSizeOf(creature, cat);
      const resultat = harvestYield(profil, taille, 0, 'conserve');
      return { profil, taille, enc: resultat.enc, total: formatMoney(resultat.total) };
    };
    const a = { profil: exotique, taille: 'grande', enc: 4, total: '24 CO' };
    const b = { profil: rare, taille: 'inf-moyenne', enc: 1, total: '1 CO' };
    expect([lire(catalogueGrand), lire(cataloguePetit), lire(catalogueGrand)]).toEqual([a, b, a]);
  });

  // ZI 13 l.415
  it('exemple du livre, 4 Enc et le prix selon la conservation', () => {
    const conserve = harvestYield(exotique, 'grande', 0, 'conserve');
    expect(conserve.enc).toBe(4);
    expect(formatMoney(conserve.total)).toBe('24 CO');
    expect(formatMoney(harvestYield(exotique, 'grande', 0, 'pourri').total)).toBe('3 CO');
  });

  // ZI 13 l.403-406
  it('Frais double le prix standard', () => {
    expect(formatMoney(harvestYield(exotique, 'grande', 0, 'frais').total)).toBe('48 CO');
  });

  // ZI 13 l.304-310
  it('produit la quantité exploitable selon la Taille', () => {
    expect((['inf-moyenne', 'moyenne', 'grande', 'enorme', 'monstrueuse'] as const)
      .map((taille) => harvestYield(exotique, taille, 0, 'conserve').enc)).toEqual([1, 2, 4, 8, 16]);
  });

  // ZI 13 l.316
  it('chaque Degré d’échec retire un cran de quantité, jusqu’à 0', () => {
    expect(harvestYield(exotique, 'grande', 0, 'conserve').enc).toBe(4);
    expect(harvestYield(exotique, 'grande', -1, 'conserve').enc).toBe(2);
    expect(harvestYield(exotique, 'grande', -2, 'conserve').enc).toBe(1);
    expect(harvestYield(exotique, 'grande', -3, 'conserve').enc).toBe(0);
    expect(harvestYield(exotique, 'grande', -5, 'conserve')).toMatchObject({ enc: 0, total: { gold: 0, silver: 0, brass: 0 } });
    expect(harvestYield(exotique, 'enorme', -2, 'conserve').enc, 'exemple du livre').toBe(2);
  });

  // ZI 13 l.306-310
  it('lit la Taille par l’id du Trait', () => {
    expect(harvestSizeOf({ traits: [{ id: 'taille', arg: 'monstrueuse' }] }, cataloguePetit)).toBe('monstrueuse');
  });

  // ZI 13 l.306
  it('« Inférieure à Moyenne » regroupe les trois catégories sous Moyenne', () => {
    expect(harvestSizeOf({ traits: [{ id: 'taille', arg: 'petite' }] }, cataloguePetit)).toBe('inf-moyenne');
    expect(harvestSizeOf({ traits: [{ id: 'taille', arg: 'tresPetite' }] }, cataloguePetit)).toBe('inf-moyenne');
    expect(harvestSizeOf({ traits: [{ id: 'taille', arg: 'minuscule' }] }, cataloguePetit)).toBe('inf-moyenne');
  });

  // LDB 10 l.943
  it('lit le Talent de Taille quand le profil est sans Trait Taille', () => {
    const talents = [{ id: ID_DE_TALENT }];
    expect(harvestSizeOf({ talents }, cataloguePetit)).toBe('inf-moyenne');
    expect(harvestSizeOf({ traits: [{ id: 'taille', arg: 'grande' }], talents }, cataloguePetit)).toBe('grande');
  });

  it('donne la Taille Moyenne à un profil sans Trait ni Talent de Taille', () => {
    expect(harvestSizeOf({ traits: [{ id: 'bestial' }, { id: 'vol' }] }, cataloguePetit)).toBe('moyenne');
    expect(harvestSizeOf({}, cataloguePetit)).toBe('moyenne');
  });
});

// ZI 13 l.762
it('chaque créature d’un composant essentiel se récolte, sur elle ou sur une de son genre', () => {
  const cat = catalogueDuProcessus();
  const pieces = collectionDuCatalogue('trappings', cat).filter((t) => t.specsSource === 'creatures')
    .flatMap(({ id }) => collectionDuCatalogue('creatures', cat).filter((c) => rareteDeLaCreature(c, cat)).map((c) => ({ trappingId: id, spec: c.id })));
  const sansPiece = collectionDuCatalogue('trappings', cat).flatMap((t) => (t.fabrication?.composant?.creatures ?? [])
    .filter((c) => !pieces.some((p) => pieceDUneDesCreatures(p, [c], cat))).map((c) => `${t.id} : ${c}`));
  expect(sansPiece).toEqual([]);
});
