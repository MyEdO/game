/** La récolte d'une créature : sa rareté, sa dangerosité, et ce qui ne se récolte pas. ZI 13 l.278-385 ; MyEdO/game#738 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { rareteDeLaCreature } from '../data/schemas/catalogue/porteurs';
import { validateDataset } from '../data/schemas/validate';
import { groupsFor } from '../engine/groups';
import { costPerEnc, harvestYield, rareteDeLaPiece } from '../engine/harvest';
import { formatMoney } from '../engine/money';
import { harvestProfileFor } from './recolteDeLaCreature';
import { spawnEnemy } from './monde/spawn';
import { sourceDeLaGraine } from './rollSeam';
import { valeurDuCombattant } from './valeurDuCombattant';

const cat = catalogueDuProcessus();
const de = (id: string) => entreeDe('creatures', id, cat)!;
const valeurDe = (id: string) => valeurDuCombattant(spawnEnemy({ ref: id }, id, undefined, sourceDeLaGraine, undefined, cat), cat)!;

describe('la récolte imprimée au livre', () => {
  // ZI 13 l.337
  it('la Cockatrice garde la rareté et la dangerosité de sa ligne', () => {
    const profil = harvestProfileFor('cockatrice', cat)!;
    expect(profil).toEqual({ rarity: 'exotique', danger: 'menacante' });
    expect(formatMoney(costPerEnc(profil))).toBe('6 CO');
  });

  // ZI 13 l.319-385
  it('chaque ligne imprimée l’emporte sur le calcul', () => {
    const imprimees = collectionDuCatalogue('creatures', cat).filter((c) => c.harvest?.danger);
    expect(imprimees.length).toBeGreaterThan(0);
    expect(imprimees.map((c) => harvestProfileFor(c.id, cat))).toEqual(imprimees.map((c) => ({ rarity: c.harvest!.rarity, danger: c.harvest!.danger })));
  });

  // ZI 13 l.401
  it('les pièces pourries d’un monstre Exotique gardent leur valeur, celles d’un Rare la perdent', () => {
    expect(formatMoney(harvestYield(harvestProfileFor('troll-des-rivieres', cat)!, 'grande', 0, 'pourri').total)).toBe('0 sc');
    expect(harvestYield(harvestProfileFor('dragon-de-la-foret', cat)!, 'enorme', 0, 'pourri').total.gold).toBeGreaterThan(0);
  });
});

describe('la rareté d’une créature sans ligne imprimée', () => {
  it('une variante prend celle de son espèce, et sa pièce la dit', () => {
    expect(de('jeune-loup').harvest).toBeUndefined();
    expect(rareteDeLaCreature(de('jeune-loup'), cat)).toBe(rareteDeLaCreature(de('loup'), cat));
    expect(rareteDeLaPiece({ trappingId: cat['recolte.json'].piece.id, spec: 'jeune-loup' }, cat)).toBe('commune');
  });

  it('une variante reçoit de son espèce les Groupes qu’elle n’a plus à dire', () => {
    expect(['jeune-loup', 'troll-hcvm', 'zombie-gardien'].map((id) => [de(id).grantGroups, groupsFor({ creature: de(id) }, cat)])).toEqual([
      [undefined, ['bete', 'predateur']],
      [undefined, ['bete', 'monstres', 'trolls']],
      [undefined, ['mort-vivant', 'squelettes-et-zombies']],
    ]);
  });

  it('un individu nommé dont l’espèce se récolte est Unique', () => {
    expect(de('l-abominable-halagrundsor')).toMatchObject({ named: true, genre: { id: 'geant' } });
    expect([rareteDeLaCreature(de('geant'), cat), rareteDeLaCreature(de('l-abominable-halagrundsor'), cat)]).toEqual(['rare', 'unique']);
  });

  it('un membre d’un Groupe sans récolte, ses variantes et ses individus nommés ne se récoltent pas', () => {
    expect(de('gobelin').grantGroups).toContain('peau-verte');
    expect(de('gobelin-des-forets')).toMatchObject({ genre: { id: 'gobelin' } });
    expect(de('prototype-du-clan-skryre')).toMatchObject({ named: true, genre: { id: 'rat-ogre' } });
    const sansRecolte = ['gobelin', 'gobelin-des-forets', 'prototype-du-clan-skryre', 'humain'];
    expect(sansRecolte.map((id) => rareteDeLaCreature(de(id), cat))).toEqual([null, null, null, null]);
    expect(sansRecolte.map((id) => harvestProfileFor(id, cat))).toEqual([undefined, undefined, undefined, undefined]);
  });

  // ZI 13 l.367
  it('la ligne imprimée d’une variante l’emporte sur le Groupe de son espèce', () => {
    expect(harvestProfileFor('rat-ogre', cat)).toBeUndefined();
    expect(harvestProfileFor('rat-ogre-briseur-d-os', cat)).toEqual({ rarity: 'exotique', danger: 'menacante' });
  });
});

describe('la dangerosité par la valeur du profil', () => {
  const HORS_D_ATTEINTE = { inoffensive: 0, inquietante: Infinity, menacante: Infinity, mortelle: Infinity };
  /** Le catalogue où seule la dangerosité `danger` s'atteint, au seuil `seuil`. */
  const auSeuil = (danger: 'inquietante' | 'menacante' | 'mortelle', seuil: number): Catalogue => ({
    ...cat,
    'recolte.json': { ...cat['recolte.json'], seuilParDangerosite: { ...HORS_D_ATTEINTE, [danger]: seuil } },
  });

  it.each(['inquietante', 'menacante', 'mortelle'] as const)('%s s’atteint à son seuil, pas sous lui', (danger) => {
    const valeur = Math.floor(valeurDe('troll'));
    expect([auSeuil(danger, valeur), auSeuil(danger, valeur + 1)].map((c) => harvestProfileFor('troll', c)!.danger)).toEqual([danger, 'inoffensive']);
  });

  it('les seuils du jeu rangent chaque créature sans dangerosité imprimée', () => {
    const seuils = Object.entries(cat['recolte.json'].seuilParDangerosite).sort(([, a], [, b]) => b - a);
    const calculees = collectionDuCatalogue('creatures', cat).filter((c) => !c.harvest?.danger && rareteDeLaCreature(c, cat));
    const attendue = (id: string) => seuils.find(([, seuil]) => seuil <= Math.max(0, valeurDe(id)))![0];
    expect(calculees.map((c) => [c.id, harvestProfileFor(c.id, cat)!.danger])).toEqual(calculees.map((c) => [c.id, attendue(c.id)]));
    expect(new Set(calculees.map((c) => attendue(c.id)))).toEqual(new Set(seuils.map(([danger]) => danger)));
  });
});

describe('le refus au schéma', () => {
  const RIEN_NE_LE_DIT = /rien ne dit si cette créature se récolte/;
  /** Les fautes du bestiaire où le Troll, sans récolte ni Groupe, prend `surcharge`. */
  const fautes = (surcharge: object) => {
    const { harvest: _harvest, grantGroups: _groupes, ...nu } = de('troll');
    return validateDataset('creatures.json', [...collectionDuCatalogue('creatures', cat).filter((c) => c.id !== 'troll'), { ...nu, ...surcharge }], cat);
  };

  it('un profil dont rien ne dit s’il se récolte est refusé', () => {
    expect(fautes({})).toMatch(RIEN_NE_LE_DIT);
  });

  it.each([
    ['sa rareté et sa raison maison', { harvest: { rarity: 'rare', maison: 'Comme le Troll des rivières.' } }],
    ['un genre qui se récolte', { genre: { id: 'loup' } }],
    ['un Groupe sans récolte', { grantGroups: ['demon'] }],
    ['sa raison propre', { sansRecolte: 'Sans chair.' }],
    ['les règles de Personnage', { followsCharacterRules: true }],
  ])('%s suffit', (_nom, surcharge) => {
    expect(fautes(surcharge) ?? '').not.toMatch(RIEN_NE_LE_DIT);
  });

  it('une rareté sans ligne imprimée ni raison maison est refusée, comme une récolte et sa négation', () => {
    expect(fautes({ harvest: { rarity: 'rare' } })).toMatch(/dis la raison maison de la rareté/);
    expect(fautes({ harvest: { rarity: 'rare', maison: 'x' }, sansRecolte: 'y' })).toMatch(/garde l’une des deux/);
  });
});
