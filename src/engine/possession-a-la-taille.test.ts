/**
 * Possessions à la Taille de qui les reçoit : la version de Taille d'un objet ordinaire, son Encombrement et son prix, et
 * ce qu'il en coûte d'utiliser une possession faite pour une autre Taille. ADE II 12 l.5, l.7, l.106, l.108 ;
 * CRB 087 l.56 ; arbitrage #4091 (2026-12-20)
 */
import { describe, it, expect } from 'vitest';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { attackModifiers } from './modificateursDAttaque';
import { craftCatalog } from './activities';
import { itemFromTrappingById } from './items/gabarit';
import { totalEncumbrance } from './items/charge';
import { encDeLObjet } from './qualities/dispatch';
import { facteurDePrixALaNaissance, facteurDePrixDeLObjet, impossibleHorsDeSaTaille } from './size';
import { horsDeSaTailleMods } from './wearPenalty';
import { lignesDe } from './modLine.testkit';
import { refDeRegle } from './reglesChiffrees';
import { REGLES_DU_COMBAT } from './armesDeTest.testkit';
import { BAREME_DE_TEST } from './ouvrages.testkit';
import { tableTotale } from '../lib/tableTotale';
import type { SizeCategory } from './size';
import type { ItemInstance, Weapon } from './types';

const source = { book: 'archives-de-l-empire-2', page: 31 } as const;
type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Taille = SizeCategory;
const TAILLES: readonly Taille[] = ['minuscule', 'tresPetite', 'petite', 'moyenne', 'grande', 'enorme', 'monstrueuse'];
const barre = (f: (t: Taille, i: number) => number) => tableTotale(TAILLES, f);
const CRANS: Record<Taille, number> = { minuscule: 0, tresPetite: 0, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };

const objet = (id: string, champs: Partial<Objet>): Objet => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: 'commune', qualities: [],
  price: { gold: 0, silver: 10, brass: 0 }, enc: 1, source, ...champs,
} as Objet);
const arme = (id: string, champs: Partial<Objet> = {}): Objet =>
  objet(id, { categorie: 'melee', subType: { id: 'base' }, reach: 'Moyenne', damage: { plusBF: true, flat: 4 }, ...champs } as Partial<Objet>);
const armure = (id: string, champs: Partial<Objet> = {}): Objet =>
  objet(id, { accord: 'feminin', categorie: 'armor', subType: { id: 'cuir-souple' }, localisation: 'Corps', pa: 1, enc: 2, ...champs } as Partial<Objet>);

const livre = (coeur: '4e' | '5e'): LivreDeTest => ({
  coeur,
  'regles.json': [{
    id: 'possession-pas-a-sa-taille', type: 'regles', label: 'Possession pas prévue pour sa taille', source,
    rangees: [{ id: 'possession-pas-a-sa-taille', label: 'Possession pas à sa taille', value: -20, famille: 'jet' }],
  }, BAREME_DE_TEST],
  'reglesOptionnelles.json': REGLES_DU_COMBAT,
  'skills.json': [{ id: 'langue', type: 'skills', label: 'Langue', source, characteristic: 'intelligence', acces: 'avancee' }],
  'sizes.json': {
    id: 'sizes', type: 'sizes', label: 'Barèmes de la fixture', source, value: {}, provenanceDeLaValeur: { maison: 'fixture' },
    blessures: BLESSURES_DU_BANC, cranCRB: CRANS, compteAuSurnombre: barre(() => 1), shipboardEnc: barre((_, i) => i), vehicleEnc: barre((_, i) => i), footprintSide: barre(() => 1),
    versionDePossession: {
      facteurs: { grande: { enc: 2, price: 2 } }, sauf: ['nourriture-boisson-et-hebergement'], armureParCran: { enc: 1, price: 2 },
      impossiblesHorsDeTaille: ['pistolet-a-repetition'], groupesImpossiblesTropPetits: [],
    },
  },
  'trappings.json': [
    arme('epee-de-fixture'),
    arme('massue-de-fixture', { sizeFor: 'grande', enc: 3 }),
    arme('pistolet-a-repetition', { categorie: 'ranged', subType: { id: 'base' } } as unknown as Partial<Objet>),
    armure('veste-de-fixture'),
    armure('calotte-de-fixture', { localisation: 'Tête', enc: 1 }),
    objet('ration-de-fixture', { subType: { id: 'nourriture-boisson-et-hebergement' } }),
    objet('lorgnon-de-fixture', { passive: [{ op: 'skillMod', skill: { id: 'langue' }, mod: 20 }] } as Partial<Objet>),
  ],
});
const C4 = catalogueDeTest(livre('4e'));
const C5 = catalogueDeTest(livre('5e'));

const ne = (id: string, taille: Taille | undefined, cat = C4): ItemInstance =>
  itemFromTrappingById(id, idsDeTest, undefined, taille ? { taille } : {}, cat)!;
const ogre = (items: ItemInstance[], weapons: Weapon[] = []) => combattantDeTest({ size: 'grande', items, weapons });
const PAS_A_SA_TAILLE = refDeRegle('possession-pas-a-sa-taille');

describe('naissance à la Taille de qui reçoit (ADE II 12 l.5, l.7, l.106)', () => {
  it('une possession ordinaire naît à la Taille de l’ogre, et ordinaire chez un humain', () => {
    expect(ne('epee-de-fixture', 'grande').sizeFor).toBe('grande');
    expect(ne('epee-de-fixture', 'moyenne').sizeFor).toBeUndefined();
    expect(ne('epee-de-fixture', undefined).sizeFor).toBeUndefined();
  });

  it('une famille sans version (la nourriture, réglée à part) naît ordinaire chez l’ogre', () => {
    expect(ne('ration-de-fixture', 'grande').sizeFor).toBeUndefined();
  });

  it('un objet fait pour une Taille naît à la sienne, chez tout porteur', () => {
    expect(ne('massue-de-fixture', 'moyenne').sizeFor).toBe('grande');
    expect(ne('massue-de-fixture', 'grande').sizeFor).toBe('grande');
  });
});

describe('Encombrement et prix de la version de Taille (ADE II 12 l.106 ; CRB 087 l.56)', () => {
  it('au 4e, la version ogre d’une possession vaut deux fois son Encombrement et son prix', () => {
    const epee = ne('epee-de-fixture', 'grande');
    expect(encDeLObjet(epee, C4)).toBe(2);
    expect(facteurDePrixDeLObjet(epee, C4)).toBe(2);
    expect(facteurDePrixALaNaissance({ categorie: 'melee', subType: { id: 'base' } }, 'grande', C4)).toBe(2);
    const veste = ne('veste-de-fixture', 'grande');
    expect([encDeLObjet(veste, C4), facteurDePrixDeLObjet(veste, C4)]).toEqual([4, 2]);
  });

  it('l’objet fait pour sa Taille garde son Encombrement et son prix', () => {
    const massue = ne('massue-de-fixture', 'grande');
    expect([encDeLObjet(massue, C4), facteurDePrixDeLObjet(massue, C4)]).toEqual([3, 1]);
  });

  it('au 5e, une armure gagne +1 Encombrement et double de prix par cran au-dessus de la Moyenne ; une arme suit la version', () => {
    const veste = ne('veste-de-fixture', 'grande', C5);
    expect([encDeLObjet(veste, C5), facteurDePrixDeLObjet(veste, C5)]).toEqual([3, 2]);
    const epee = ne('epee-de-fixture', 'grande', C5);
    expect([encDeLObjet(epee, C5), facteurDePrixDeLObjet(epee, C5)]).toEqual([2, 2]);
  });

  it('l’Artisanat chiffre ses matériaux au prix de la version où l’ouvrage naît chez l’artisan', () => {
    const materiaux = (artisan: Taille | undefined) => craftCatalog(C4, artisan).find((o) => o.id === 'epee-de-fixture')?.materialsBrass;
    expect(materiaux('grande')).toBe(2 * materiaux(undefined)!);
    expect(materiaux('moyenne')).toBe(materiaux(undefined));
  });

  it('l’Encombrement porté par l’ogre compte la version de chaque objet', () => {
    expect(totalEncumbrance(ogre([ne('epee-de-fixture', 'grande'), ne('ration-de-fixture', 'grande')]), C4)).toBe(2 + 1);
  });
});

describe('utiliser une possession hors de sa Taille (ADE II 12 l.108)', () => {
  const global = (mods: ReturnType<typeof horsDeSaTailleMods>) => mods.map((m) => m.op);

  it('porter des pièces hors de sa Taille : une seule pénalité à tous les Tests, quel que soit le nombre de pièces', () => {
    const pieces = [ne('veste-de-fixture', 'moyenne'), ne('calotte-de-fixture', 'moyenne')].map((i) => ({ ...i, equipped: true }));
    expect(global(horsDeSaTailleMods(ogre(pieces), C4))).toEqual([{ op: 'testMod', amount: -20 }]);
  });

  it('porter des pièces à sa Taille : aucune pénalité', () => {
    const pieces = [ne('veste-de-fixture', 'grande')].map((i) => ({ ...i, equipped: true }));
    expect(horsDeSaTailleMods(ogre(pieces), C4)).toEqual([]);
  });

  it('tenir un outil hors de sa Taille : la pénalité aux Tests de la Compétence qu’il sert', () => {
    const lorgnon = { ...ne('lorgnon-de-fixture', 'moyenne'), equipped: true };
    expect(global(horsDeSaTailleMods(ogre([lorgnon]), C4))).toEqual([{ op: 'testMod', amount: -20, skills: [{ id: 'langue' }] }]);
  });

  it('l’arme hors de sa Taille donne au Test d’attaque une seule ligne, portée ou non une pièce hors de sa Taille', () => {
    const epee = ne('epee-de-fixture', 'moyenne') as unknown as Weapon;
    const lignes = (items: ItemInstance[]) => lignesDe(attackModifiers(ogre(items), null, epee, { kind: 'melee' }, C4).mods, PAS_A_SA_TAILLE);
    expect(lignes([]).map((l) => l.value)).toEqual([-20]);
    expect(lignes([{ ...ne('veste-de-fixture', 'moyenne'), equipped: true }]).map((l) => l.value)).toEqual([-20]);
  });

  it('certaines choses sont impossibles hors de sa Taille : le pistolet humain, pas celui fait pour l’ogre', () => {
    expect(impossibleHorsDeSaTaille(ne('pistolet-a-repetition', 'moyenne'), 'grande', C4)).toBe(true);
    expect(impossibleHorsDeSaTaille(ne('pistolet-a-repetition', 'grande'), 'grande', C4)).toBe(false);
    expect(impossibleHorsDeSaTaille(ne('pistolet-a-repetition', 'moyenne'), 'moyenne', C4)).toBe(false);
    expect(impossibleHorsDeSaTaille(ne('epee-de-fixture', 'moyenne'), 'grande', C4)).toBe(false);
  });
});
