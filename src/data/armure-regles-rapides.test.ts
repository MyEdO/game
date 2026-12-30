/**
 * #4208 ; #6986 — option « Armure, règles rapides » sur un catalogue de fixture : l'offre au joueur (`trappingsEnVente`,
 * `bandesDe`), les couches de port lues dans la donnée, la fonte des possessions (`armuresSousLesRegles`), l'Encombrement porté
 * et les dotations de carrière couvertes. Au cœur 4e chaque armure d'une pièce remplace son type et se superpose
 * (LDB 63 l.72, l.93-101) ; au cœur 5e chacune remplace les types des plus légères (CRB 087 l.89-95).
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { bandesDe, findTrappingEnVente, trappingsEnVente } from './schemas/catalogue/objets';
import { trappingsInstanciables } from './schemas/catalogue/trappingsInstanciables';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { armuresSousLesRegles, equipConflicts } from '../engine/items/armesDuPorteur';
import { cocherLesDotationsRecues } from '../engine/items/reception';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { itemsEncumbrance } from '../engine/items/charge';
import { paParMatiereA } from '../engine/items/usure';
import { wornArmourPoints } from '../engine/items/armure';
import { metalAPAt, nonMetalTypedAPAt } from '../engine/armourBypass';
import { couvre } from '../engine/casesDeCarriere';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { fabriqueLocale } from '../engine/fabriqueDId';
import { LOCALISATIONS_DE_COUP } from '../engine/localisations';
import { tableTotale } from '../lib/tableTotale';
import type { ItemInstance } from '../engine/types';

const vide = catalogueDeTest({});
const idObjet = (id: string) => idDeFixtureSousCatalogue('trapping', id, undefined, vide);
const LDB = { book: 'livre-de-base', page: 300 } as const;
const CRB = { book: 'core-rulebook-5e', page: 307 } as const;
const REGLE = 'armure-regles-rapides';

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Armure = Extract<Objet, { categorie: 'armor' }>;
type TypeDArmure = NonNullable<LivreDeTest['weaponGroups.json']>[number];
type Type = 'cuir-souple' | 'cuir-bouilli' | 'mailles' | 'plate';

const CALOTTE = idObjet('calotte-de-fixture');
const JAQUE = idObjet('jaque-de-fixture');
const COIFFE = idObjet('coiffe-de-fixture');
const COTTE = idObjet('cotte-de-fixture');
const COTTE_MAUDITE = idObjet('cotte-maudite-de-fixture');
const HEAUME = idObjet('heaume-de-fixture');
const PLASTRON = idObjet('plastron-de-fixture');
const PANSIERE = idObjet('pansiere-de-fixture');
const BARDE = idObjet('barde-de-fixture');
const LEGERE = idObjet('legere-de-fixture');
const MOYENNE = idObjet('moyenne-de-fixture');
const LOURDE = idObjet('lourde-de-fixture');

const typeDArmure = (id: Type, couche: number, champs: Partial<TypeDArmure> = {}): TypeDArmure =>
  ({ id, type: 'weaponGroups', label: id, kind: 'armour', matiere: id === 'mailles' || id === 'plate' ? 'metal' : 'leather', couche, source: LDB, ...champs }) as TypeDArmure;

const piece = (id: string, type: Type, loc: string, pa: number, qualites: Armure['qualities'] = [], champs: Partial<Armure> = {}): Armure => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'armor', subType: { id: type }, enc: 1, localisation: loc, pa,
  availability: 'commune', qualities: qualites, price: { gold: 1, silver: 0, brass: 0 }, source: LDB, ...champs,
});

/** Une armure d'une pièce : ses types remplacés et sa PA au cœur 4e, puis au cœur 5e, où son Encombrement est `enc5e`. */
const bande = (id: string, type: Type, pa: number, remplace: Type[], qualites: Armure['qualities'], pa5e: number, remplace5e: Type[], enc5e: number): Armure => ({
  ...piece(id, type, 'Tous', pa, qualites), gatedByRule: { id: REGLE }, remplace,
  variants: [{ when: { coeur: '5e' }, source: CRB, qualities: [], pa: pa5e, remplace: remplace5e, enc: enc5e }],
});

const CUIRS: Type[] = ['cuir-souple', 'cuir-bouilli'];
const FLEXIBLE: Armure['qualities'] = [{ id: 'flexible' }];
const livre: LivreDeTest = {
  'reglesOptionnelles.json': [{ type: 'reglesOptionnelles', id: REGLE, label: 'Armure, règles rapides', citation: 'LDB 63 l.93-101', group: 'Possessions', kind: 'flag', default: false }],
  'weaponGroups.json': [typeDArmure('cuir-souple', 0, { rangDePort: 'souple' }), typeDArmure('cuir-bouilli', 1), typeDArmure('mailles', 2), typeDArmure('plate', 3)],
  'qualities.json': [
    { id: 'flexible', type: 'qualities', label: 'Flexible', polarite: 'atout', subType: 'armure', source: LDB, capabilities: { layerable: true } },
    { id: 'partielle', type: 'qualities', label: 'Partielle', polarite: 'defaut', subType: 'armure', source: LDB },
    { id: 'impenetrable', type: 'qualities', label: 'Impénétrable', polarite: 'atout', subType: 'armure', source: LDB, capabilities: { critiquesIgnores: 'jetImpair' } },
    { id: 'maudit', type: 'qualities', label: 'Maudit', polarite: 'atout', subType: 'objet', source: LDB },
  ],
  'trappings.json': [
    piece(CALOTTE, 'cuir-souple', 'Tête', 1, [{ id: 'partielle' }]),
    piece(JAQUE, 'cuir-bouilli', 'Bras, Corps', 2),
    piece(COIFFE, 'mailles', 'Tête', 2, FLEXIBLE),
    piece(COTTE, 'mailles', 'Bras, Corps', 2, FLEXIBLE),
    piece(COTTE_MAUDITE, 'mailles', 'Bras, Corps', 2, [...FLEXIBLE, { id: 'maudit' }], { source: { book: 'archives-de-l-empire-2', page: 1 } }),
    piece(HEAUME, 'plate', 'Tête', 2),
    piece(PLASTRON, 'plate', 'Corps', 2),
    piece(PANSIERE, 'plate', 'Corps', 3, [{ id: 'impenetrable' }], { sizeFor: 'grande' }),
    piece(BARDE, 'mailles', 'Tête, Corps', 2, [], { capabilities: { armureDeMonture: true } }),
    bande(LEGERE, 'cuir-bouilli', 1, CUIRS, FLEXIBLE, 1, CUIRS, 1),
    bande(MOYENNE, 'mailles', 2, ['mailles'], FLEXIBLE, 3, [...CUIRS, 'mailles'], 5),
    bande(LOURDE, 'plate', 3, ['plate'], [{ id: 'impenetrable' }], 5, [...CUIRS, 'mailles', 'plate'], 11),
  ],
};
const sous = (coeur: '4e' | '5e', regle = true): Catalogue => catalogueDeTest({ ...livre, coeur, regles: { [REGLE]: regle } });
const C4 = sous('4e');
const C5 = sous('5e');

const porte = (cat: Catalogue, ...ids: string[]): ItemInstance[] => {
  const uid = fabriqueLocale('armure');
  return ids.map((id) => ({ ...itemFromTrappingById(id, uid, undefined, undefined, cat)!, equipped: true }));
};
const partout = (pa: number) => tableTotale(LOCALISATIONS_DE_COUP, () => pa);
const armures = (items: readonly ItemInstance[]) => items.map((i) => [i.trappingId, i.equipped]);
const idsDe = (l: readonly { id: string }[]) => l.map((b) => b.id);
const enConflit = (cat: Catalogue, portee: string, essayee: string): boolean => {
  const [a, b] = porte(cat, portee, essayee);
  return equipConflicts({ items: [a] }, b, cat).length > 0;
};

describe('offre au joueur', () => {
  it('règle inactive : les pièces sont en vente, pas les armures d’une pièce, qui restent instanciables', () => {
    for (const coeur of ['4e', '5e'] as const) {
      const cat = sous(coeur, false);
      const enVente = idsDe(trappingsEnVente(cat));
      expect(enVente).toEqual(expect.arrayContaining([CALOTTE, COTTE, PLASTRON]));
      expect(enVente.filter((id) => ([LEGERE, MOYENNE, LOURDE] as string[]).includes(id))).toEqual([]);
      expect(idsDe(trappingsInstanciables(cat))).toEqual(expect.arrayContaining([LEGERE, MOYENNE, LOURDE]));
      expect(bandesDe(PLASTRON, cat)).toEqual([]);
    }
  });

  it('règle active : seules les armures d’une pièce et les armures de monture sont en vente', () => {
    for (const cat of [C4, C5]) {
      expect(idsDe(trappingsEnVente(cat).filter((t) => t.categorie === 'armor')).sort()).toEqual([BARDE, LEGERE, LOURDE, MOYENNE].sort());
      expect(findTrappingEnVente(PLASTRON, cat)).toBeUndefined();
      expect(findTrappingEnVente(LOURDE, cat)?.id).toBe(LOURDE);
      expect(bandesDe(BARDE, cat)).toEqual([]);
    }
  });

  it('au cœur 4e, chaque pièce n’a que l’armure d’une pièce de son type (LDB 63 l.95)', () => {
    expect([CALOTTE, JAQUE, COTTE, PLASTRON, LEGERE].map((id) => idsDe(bandesDe(id, C4)))).toEqual([[LEGERE], [LEGERE], [MOYENNE], [LOURDE], [LEGERE]]);
  });

  it('au cœur 5e, chaque pièce a toutes les armures d’une pièce qui remplacent son type, de la plus légère à la plus lourde (CRB 087 l.89)', () => {
    expect([CALOTTE, COTTE, PLASTRON, LEGERE, MOYENNE].map((id) => idsDe(bandesDe(id, C5))))
      .toEqual([[LEGERE, MOYENNE, LOURDE], [MOYENNE, LOURDE], [LOURDE], [LEGERE, MOYENNE, LOURDE], [MOYENNE, LOURDE]]);
  });
});

describe('couches de port lues dans la donnée (LDB 63 l.58, l.72 ; CRB 087 l.26, l.83)', () => {
  const sansRegle = sous('4e', false);

  it('le cuir souple se porte sous toute armure, une pièce Flexible sous une rigide, deux rigides s’excluent', () => {
    expect(enConflit(sansRegle, HEAUME, CALOTTE)).toBe(false);
    expect(enConflit(sansRegle, HEAUME, COIFFE)).toBe(false);
    expect(enConflit(sansRegle, COIFFE, COIFFE)).toBe(true);
    expect(enConflit(sansRegle, HEAUME, HEAUME)).toBe(true);
  });

  it('un type sans `rangDePort` ne se glisse plus sous l’armure rigide', () => {
    const types = livre['weaponGroups.json']!.map((t) => (t.id === 'cuir-souple' ? { ...t, rangDePort: undefined } : t));
    expect(enConflit(catalogueDeTest({ ...livreDe(sansRegle), 'weaponGroups.json': types }), HEAUME, CALOTTE)).toBe(true);
  });
});

describe('armures d’une pièce portées ensemble', () => {
  it('au cœur 4e, la légère et la moyenne se superposent sous la lourde, pas entre elles (LDB 63 l.72, l.99-101)', () => {
    expect(wornArmourPoints(porte(C4, LEGERE, LOURDE), undefined, C4)).toEqual(partout(4));
    expect(wornArmourPoints(porte(C4, MOYENNE, LOURDE), undefined, C4)).toEqual(partout(5));
    expect(enConflit(C4, LEGERE, MOYENNE)).toBe(true);
  });

  it('au cœur 5e, deux armures d’une pièce s’excluent, et la plus lourde exclut la pièce d’un type qu’elle remplace (CRB 087 l.89)', () => {
    expect([[LEGERE, MOYENNE], [MOYENNE, LOURDE], [LEGERE, LOURDE], [LOURDE, CALOTTE], [MOYENNE, CALOTTE]].map(([a, b]) => enConflit(C5, a, b))).toEqual([true, true, true, true, true]);
    expect(enConflit(C4, LOURDE, CALOTTE)).toBe(false);
  });

  it('au cœur 5e, l’armure d’une pièce portée seule pèse 0, 4 et 10 (CRB 085 l.30 ; CRB 087 l.93-95)', () => {
    expect([LEGERE, MOYENNE, LOURDE].map((id) => itemsEncumbrance(porte(C5, id), C5))).toEqual([0, 4, 10]);
  });
});

describe('matières d’une armure d’une pièce (CRB 070 l.143 ; CRB 087 l.89)', () => {
  it('au cœur 5e, ses PA se répartissent par strate : le cuir, puis la maille, puis la plate', () => {
    const [legere, moyenne, lourde] = porte(C5, LEGERE, MOYENNE, LOURDE);
    expect([legere, moyenne, lourde].map((b) => paParMatiereA(b, 'corps', C5))).toEqual([
      [{ matiere: 'leather', pa: 1 }],
      [{ matiere: 'leather', pa: 1 }, { matiere: 'metal', pa: 2 }],
      [{ matiere: 'leather', pa: 1 }, { matiere: 'metal', pa: 2 }, { matiere: 'metal', pa: 2 }],
    ]);
  });
  it('au cœur 4e, chacune est de la matière de son type', () => {
    expect(porte(C4, MOYENNE, LOURDE).map((b) => paParMatiereA(b, 'corps', C4))).toEqual([[{ matiere: 'metal', pa: 2 }], [{ matiere: 'metal', pa: 3 }]]);
  });
  it('les Dégâts se prennent d’abord à la strate extérieure', () => {
    const [lourde] = porte(C5, LOURDE);
    expect(paParMatiereA({ ...lourde, usure: { corps: 3 } }, 'corps', C5).map((p) => p.pa)).toEqual([1, 1, 0]);
  });
  it('l’armure lourde portée au cœur 5e donne 4 PA de métal et 1 de cuir', () => {
    const c = combattantDeTest({ id: 'h', label: 'h', items: porte(C5, LOURDE) });
    expect([metalAPAt(c, 'tete', C5), nonMetalTypedAPAt(c, 'tete', C5)]).toEqual([4, 1]);
  });
});

describe('fonte des possessions (`armuresSousLesRegles`)', () => {
  const PLATE = [HEAUME, PLASTRON];
  const MAILLES = [COIFFE, COTTE];
  const CUIR = [CALOTTE, JAQUE];

  it('règle inactive : la même référence', () => {
    const items = porte(sous('5e', false), ...PLATE);
    expect(armuresSousLesRegles(items, sous('5e', false))).toBe(items);
  });

  it('au cœur 4e, plate, mailles et cuir font trois armures d’une pièce, la légère ôtée : 5 PA partout (LDB 63 l.95)', () => {
    const items = armuresSousLesRegles(porte(C4, ...PLATE, ...MAILLES, ...CUIR), C4);
    expect(armures(items)).toEqual([[LOURDE, true], [MOYENNE, true], [LEGERE, false]]);
    expect(wornArmourPoints(items, undefined, C4)).toEqual(partout(5));
  });

  it('au cœur 5e, les mêmes pièces font une seule armure lourde, sous l’uid de la première : 5 PA partout (CRB 087 l.89)', () => {
    const pieces = porte(C5, ...PLATE, ...MAILLES, ...CUIR);
    const items = armuresSousLesRegles(pieces, C5);
    expect(armures(items)).toEqual([[LOURDE, true]]);
    expect(items[0].uid).toBe(pieces[0].uid);
    expect(wornArmourPoints(items, undefined, C5)).toEqual(partout(5));
  });

  it('au cœur 5e, mailles et cuir font une armure moyenne : 3 PA partout', () => {
    const items = armuresSousLesRegles(porte(C5, COIFFE, CALOTTE), C5);
    expect(armures(items)).toEqual([[MOYENNE, true]]);
    expect(wornArmourPoints(items, undefined, C5)).toEqual(partout(3));
  });

  it('au cœur 5e, l’armure moyenne possédée fond avec un plastron dans une armure lourde', () => {
    const [moyenne, plastron] = porte(C5, MOYENNE, PLASTRON);
    expect(armures(armuresSousLesRegles([moyenne, plastron], C5))).toEqual([[LOURDE, true]]);
  });

  it('au cœur 5e, une armure d’une pièce en double reste à part, non portée', () => {
    const [legere, rechange, calotte] = porte(C5, LEGERE, LEGERE, CALOTTE);
    const items = armuresSousLesRegles([legere, { ...rechange, equipped: false }, calotte], C5);
    expect(items.map((i) => [i.uid, i.trappingId, i.equipped])).toEqual([[legere.uid, LEGERE, true], [rechange.uid, LEGERE, false]]);
  });

  it('une armure d’une pièce déjà possédée absorbe la pièce et garde son uid', () => {
    const [lourde, heaume] = porte(C4, LOURDE, HEAUME);
    expect(armuresSousLesRegles([{ ...lourde, equipped: false }, heaume], C4).map((i) => [i.uid, i.trappingId, i.equipped])).toEqual([[lourde.uid, LOURDE, true]]);
  });

  it('la qualité propre d’une pièce passe une fois à l’armure d’une pièce, pas celles que les pièces de son livre portent à leur type', () => {
    const [moyenne] = armuresSousLesRegles(porte(C4, COTTE_MAUDITE, COTTE_MAUDITE, COIFFE), C4);
    expect(moyenne.qualities.map((q) => q.id)).toEqual(['flexible', 'maudit']);
    const [legere] = armuresSousLesRegles(porte(C4, CALOTTE), C4);
    expect(legere.qualities.map((q) => q.id)).toEqual(['flexible']);
  });

  it('une pièce à la taille d’un autre porteur garde sa taille, sans doubler une qualité commune', () => {
    const [lourde] = armuresSousLesRegles(porte(C4, PANSIERE), C4);
    expect(lourde.sizeFor).toBe('grande');
    expect(lourde.qualities.filter((q) => q.id === 'impenetrable')).toHaveLength(1);
  });

  it('une pièce brisée laisse l’armure brisée à ses Localisations, les PA perdus de la plus abîmée ailleurs', () => {
    const [heaume, plastron] = porte(C4, HEAUME, PLASTRON);
    const [lourde] = armuresSousLesRegles([{ ...heaume, usure: { tete: 3 } }, { ...plastron, usure: { corps: 1 } }], C4);
    expect(lourde.usure).toEqual({ tete: 4, corps: 1 });
    expect(wornArmourPoints([lourde], undefined, C4)).toEqual({ ...partout(3), tete: 0, corps: 2 });
  });
});

describe('dotations de carrière couvertes (CRB 018 l.25 ; #4208)', () => {
  it('au cœur 5e, l’armure d’une pièce couvre les pièces de tous les types qu’elle remplace ; au cœur 4e, de son type', () => {
    const couvertes = (cat: Catalogue, id: string) => [CALOTTE, COIFFE, PLASTRON].filter((p) => couvre({ id: p }, { id }, cat));
    expect(couvertes(C5, MOYENNE)).toEqual([CALOTTE, COIFFE]);
    expect(couvertes(C4, MOYENNE)).toEqual([COIFFE]);
    expect(couvertes(sous('5e', false), MOYENNE)).toEqual([]);
  });

  it('une pièce reçue coche les dotations de la plus lourde armure d’une pièce possédée qui l’absorbe', () => {
    const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-de-fixture', undefined, vide);
    const CLASSE = idDeFixtureSousCatalogue('classe', 'classe-de-fixture', undefined, vide);
    const niveau = (level: number, trappings: { id: string }[]) => ({
      id: `${CARRIERE}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: LDB,
      carriere: { id: CARRIERE }, niveau: level, skills: [], talents: [], characteristics: [],
      statut: { tier: 'argent', standing: 1 }, trappings,
    });
    const cat = catalogueDeTest({
      ...livreDe(C5),
      'classes.json': [{ id: CLASSE, type: 'classes', label: 'Classe', desc: 'Classe de test.', source: LDB, trappings: [] }],
      'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière', desc: 'Carrière de test.', source: LDB, class: { id: CLASSE } }],
      'careerLevels.json': [niveau(1, []), niveau(2, [{ id: CALOTTE }, { id: COIFFE }, { id: PLASTRON }])],
    } as LivreDeTest);
    const [legere, moyenne, calotte] = porte(cat, LEGERE, MOYENNE, CALOTTE);
    const heros = combattantDeTest({ camp: 'groupe', career: CARRIERE, careerLevel: 1, progression: '5e', items: [legere, moyenne] });
    cocherLesDotationsRecues(heros, [calotte], cat);
    expect(heros.casesDeCarriere?.[CARRIERE]?.[1]?.dotations).toEqual([CALOTTE, COIFFE]);
  });
});
