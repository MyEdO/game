import { describe, expect, it } from 'vitest';
import { catalogueDeTest, NAVIGATION_DE_TEST, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  estCoqueTerrestre,
  estNavire,
  hullShipSize,
  isVehicle,
  premiereVoie,
  procedureDeLaVoie,
  profilNavalDe,
  shipSizeOfLength,
  voieEnVigueur,
} from './coque';

const source = { book: 'livre-de-test', page: 1 };
const livre = {
  id: source.book, type: 'books', label: 'Livre témoin', abbr: 'TEST', language: 'VF', folder: null,
} satisfies NonNullable<LivreDeTest['books.json']>[number];
const vehicule = { id: 'navire-temoin', label: 'Navire témoin', type: 'vehicles', source } as const;
const routier = { ...vehicule, id: 'voiture-temoin', label: 'Voiture témoin' };
const coque = { creatureId: vehicule.id, bodyShape: 'vehicule' } as const;
const voiture = { ...coque, creatureId: routier.id };
const hull = { char: { endurance: 30, B: 10 }, bodyShape: 'vehicule' } as const;
const profilA = {
  crew: 2, manoeuvre: 0, lengthM: 8, capacity: 10, traits: [],
};
const profilB = { ...profilA, crew: 4 };
const propulsions = [{ propulsion: { id: 'avirons' as const }, m: 2, crew: 1 }];

type Construction = NonNullable<LivreDeTest['ship-construction.json']>;
const construction = (limite: number): Construction => {
  const ligne = { crew: 1, costGold: 10, e: 30, b: 10, capacity: 10, propulsions, source };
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
  ...NAVIGATION_DE_TEST,
  'books.json': [livre],
  'vehicles.json': [
    { ...vehicule, hull, voies: [{ voie: { id: 'fluvial' } }], ship: profilA, propulsions },
    { ...routier, hull, voies: [{ voie: { id: 'terrestre' } }] },
  ],
  'ship-construction.json': construction(4),
});
const catB = catalogueDeTest({
  ...NAVIGATION_DE_TEST,
  'books.json': [livre],
  'vehicles.json': [
    { ...vehicule, hull, voies: [{ voie: { id: 'maritime' } }], ship: profilB, propulsions },
    { ...routier, hull, voies: [{ voie: { id: 'fluvial' } }], ship: profilB, propulsions },
  ],
  'ship-construction.json': construction(9),
});
const vide = catalogueDeTest({});

describe('lectures de coque sous catalogue', () => {
  it('relit les mêmes ids et la même longueur sous A, B puis A', () => {
    for (const [cat, voie, terrestre, profil, taille] of [
      [catA, 'fluvial', true, profilA, 'grande'],
      [catB, 'maritime', false, profilB, 'petite'],
      [catA, 'fluvial', true, profilA, 'grande'],
    ] as const) {
      expect(voieEnVigueur(coque, undefined, cat)).toBe(voie);
      expect(estCoqueTerrestre(voiture.creatureId, cat)).toBe(terrestre);
      expect(profilNavalDe(coque, cat)).toEqual(profil);
      expect(estNavire(voiture, cat)).toBe(!terrestre);
      expect(shipSizeOfLength(8, cat)).toBe(taille);
      expect(hullShipSize(coque, cat)).toBe(taille);
    }
  });

  it('donne priorité à la voie du trajet, puis à celle de la coque, puis à la première de son véhicule', () => {
    const enMer = { ...coque, voie: 'maritime' };
    expect(voieEnVigueur(enMer, { vehicle: { voie: 'canal' } }, catA)).toBe('canal');
    expect(voieEnVigueur(enMer, { vehicle: {} }, catA)).toBe('maritime');
    expect(voieEnVigueur(enMer, null, catA)).toBe('maritime');
    expect(voieEnVigueur(coque, null, catA)).toBe('fluvial');
    expect([premiereVoie(vehicule.id, catB), premiereVoie(undefined, catB)]).toEqual(['maritime', undefined]);
  });

  it('une voie joue sa procédure ; sans voie, celle de la route', () => {
    expect([procedureDeLaVoie('fluvial', catA), procedureDeLaVoie('maritime', catA), procedureDeLaVoie(undefined, catA)]).toEqual(['fleuve', 'mer', 'route']);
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
    expect(voieEnVigueur(coque, undefined, vide)).toBeUndefined();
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
      `shipSizeOfLength : la longueur ${longueur} m ne tombe dans aucune bande de la colonne « Taille » (MDG 12 l.124-131) — le tableau couvre les longueurs ENTIÈRES à partir de 1 m, sans plafond.`,
    ));
  });
});
