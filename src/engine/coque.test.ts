import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { estCoqueTerrestre, estNavire, hullShipSize, isVehicle, milieuDeLaCoque, milieuNavalDeclare, profilNavalDe, shipSizeOfLength } from './coque';

const source = { book: 'livre-de-test', page: 1 };
const livre = {
  id: source.book, type: 'books', label: 'Livre témoin', abbr: 'TEST', language: 'VF', folder: null,
} satisfies NonNullable<LivreDeTest['books.json']>[number];
const coque = { creatureId: 'navire-temoin', bodyShape: 'vehicule' } as const;
const voiture = { ...coque, creatureId: 'voiture-temoin' };
const vehicule = { id: coque.creatureId, label: 'Navire témoin', type: 'vehicles', source } as const;
const hull = { char: { endurance: 30, B: 10 }, bodyShape: 'vehicule' } as const;
const profilA = {
  crew: 2, manoeuvre: 0, lengthM: 8, fluvialLengthM: 3, fluvialMovement: 2, fluvialEnc: 20,
  capacity: 10, oars: { m: 2, crew: 1 }, traits: [],
};
const profilB = { ...profilA, crew: 4 };
const routier = { ...vehicule, id: voiture.creatureId, label: 'Voiture témoin' };

type Construction = NonNullable<LivreDeTest['ship-construction.json']>;
const construction = (limite: number): Construction => {
  const ligne = { crew: 1, costGold: 10, e: 30, b: 10, capacity: 10, source };
  return {
    id: 'ship-construction', type: 'ship-construction', label: 'Construction témoin',
    standard: [
      { ...ligne, id: 'petite', size: 'petite', lengthM: { min: 1, max: limite } },
      { ...ligne, id: 'grande', size: 'grande', lengthM: { min: limite + 1, max: null } },
    ],
    propulsion: { secondaryMalus: 1, secondaryMinM: 1, source },
    manoeuvrability: [], speedTraits: [], constructionTraits: [],
  };
};

const catA = catalogueDeTest({
  'books.json': [livre],
  'vehicles.json': [
    { ...vehicule, hull: { ...hull, propulsion: 'fluvial' }, ship: profilA },
    { ...routier, hull: { ...hull, propulsion: 'terrestre' } },
  ],
  'ship-construction.json': construction(4),
});
const catB = catalogueDeTest({
  'books.json': [livre],
  'vehicles.json': [
    { ...vehicule, hull: { ...hull, propulsion: 'maritime' }, ship: profilB },
    { ...routier, hull: { ...hull, propulsion: 'fluvial' }, ship: profilB },
  ],
  'ship-construction.json': construction(9),
});
const vide = catalogueDeTest({});

describe('lectures de coque sous catalogue', () => {
  it('relit les mêmes ids et la même longueur sous A, B puis A', () => {
    for (const [cat, milieu, terrestre, profil, taille] of [
      [catA, 'fluvial', true, profilA, 'grande'],
      [catB, 'maritime', false, profilB, 'petite'],
      [catA, 'fluvial', true, profilA, 'grande'],
    ] as const) {
      expect(milieuDeLaCoque(coque, undefined, cat)).toBe(milieu);
      expect(estCoqueTerrestre(voiture.creatureId, cat)).toBe(terrestre);
      expect(profilNavalDe(coque, cat)).toEqual(profil);
      expect(estNavire(voiture, cat)).toBe(!terrestre);
      expect(shipSizeOfLength(8, cat)).toBe(taille);
      expect(hullShipSize(coque, cat)).toBe(taille);
    }
  });

  it('donne priorité au fleuve, puis à la mer, puis au milieu déclaré par la coque', () => {
    const maritime = { ...coque, milieuNaval: 'maritime' } as const;
    const fluviale = { ...coque, milieuNaval: 'fluvial' } as const;
    expect(milieuDeLaCoque(maritime, { sea: {}, river: {} }, catA)).toBe('fluvial');
    expect(milieuDeLaCoque(fluviale, { sea: {} }, catA)).toBe('maritime');
    expect(milieuDeLaCoque(maritime, null, catA)).toBe('maritime');
    expect(milieuNavalDeclare(coque)).toBeUndefined();
  });

  it('exige la forme véhicule et une entrée avec un profil naval', () => {
    const humanoide = { ...coque, bodyShape: 'humanoide' } as const;
    expect(isVehicle(coque)).toBe(true);
    expect(isVehicle(humanoide)).toBe(false);
    for (const sansProfil of [humanoide, voiture, { ...coque, creatureId: undefined }]) {
      expect(profilNavalDe(sansProfil, catA)).toBeUndefined();
      expect(estNavire(sansProfil, catA)).toBe(false);
      expect(hullShipSize(sansProfil, catA)).toBeUndefined();
    }
  });

  it('lit les documents absents comme des collections vides', () => {
    expect(milieuDeLaCoque(coque, undefined, vide)).toBe('maritime');
    expect(estCoqueTerrestre(voiture.creatureId, vide)).toBe(false);
    expect(profilNavalDe(coque, vide)).toBeUndefined();
    expect(estNavire(coque, vide)).toBe(false);
    expect(hullShipSize(coque, vide)).toBeUndefined();
    expect(() => shipSizeOfLength(8, vide)).toThrow('aucune bande');
  });

  it('inclut les bornes écrites et ouvre la dernière bande', () => {
    expect(shipSizeOfLength(1, catA)).toBe('petite');
    expect(shipSizeOfLength(4, catA)).toBe('petite');
    expect(shipSizeOfLength(5, catA)).toBe('grande');
    expect(shipSizeOfLength(10000, catA)).toBe('grande');
  });

  it.each([0, 4.5])('refuse la longueur %s hors bande', (longueur) => {
    expect(() => shipSizeOfLength(longueur, catA)).toThrow(new Error(
      `shipSizeOfLength : la longueur ${longueur} m ne tombe dans aucune bande de la colonne « Taille » (MDG 12 l.122-129) — le tableau couvre les longueurs ENTIÈRES à partir de 1 m, sans plafond.`,
    ));
  });
});
