/**
 * Armures d'Archives III sur un catalogue de fixture : la table et la superposition d'ADE3 (ADE3 25 l.26, l.52-66 ;
 * ADE3 26 l.5-33) sous la règle `armures-ade3`, celles du livre de base sans elle (LDB 63 l.37-58, l.72), et la bascule des
 * pièces possédées (`armuresSousLesRegles`). MyEdO/game#7468
 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, MAINS_NUES_DE_TEST, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { qualitesDesPiecesDuLivre, trappingsEnVente } from '../data/schemas/catalogue/objets';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { fabriqueLocale } from './fabriqueDId';
import { armuresSousLesRegles, equipConflicts, inventaireDesDotations, porteurALEquipementEffectif } from './items/armesDuPorteur';
import { ignoredArmourAP, wornArmourPoints } from './items/armure';
import { itemFromTrappingById } from './items/gabarit';
import { armureUtilisableA } from './pieceDArmure';
import type { ItemInstance } from './types';

const vide = catalogueDeTest({});
const idObjet = (id: string) => idDeFixtureSousCatalogue('trapping', id, undefined, vide);
const LDB = { book: 'livre-de-base', page: 300 } as const;
const ADE3 = { book: 'archives-de-l-empire-3', page: 37 } as const;
const REGLE = 'armures-ade3';
const RAPIDES = 'armure-regles-rapides';
const when = { coeur: '4e', rule: REGLE } as const;

type Armure = Extract<NonNullable<LivreDeTest['trappings.json']>[number], { categorie: 'armor' }>;
type Type = NonNullable<Armure['subType']>['id'];
type Groupe = NonNullable<LivreDeTest['weaponGroups.json']>[number];
type Qualites = Armure['qualities'];

const VESTE = idObjet('veste-ade3');
const CHEMISE = idObjet('chemise-ade3');
const CALOTTE = idObjet('calotte-ade3');
const PLASTRON = idObjet('plastron-ade3');
const BRASSARDS = idObjet('brassards-ade3');
const JAMBIERES = idObjet('jambieres-ade3');
const HEAUME = idObjet('heaume-ade3');
const DOUBLURE = idObjet('doublure-ade3');
const DOUBLURE_NUE = idObjet('doublure-nue-ade3');
const CAMAIL = idObjet('camail-ade3');
const BASSINET = idObjet('bassinet-ade3');
const BRIGANDINE = idObjet('brigandine-ade3');
const LEGERE = idObjet('legere-ade3');
const MOYENNE = idObjet('moyenne-ade3');
const LOURDE = idObjet('lourde-ade3');
const NEUVES: string[] = [DOUBLURE, DOUBLURE_NUE, CAMAIL, BASSINET, BRIGANDINE];

const q = (...ids: Qualites[number]['id'][]): Qualites => ids.map((id) => ({ id })) as Qualites;
const type = (id: Type, couche: number, champs: object = {}): Groupe =>
  ({ id, type: 'weaponGroups', label: id, kind: 'armour', matiere: 'metal', couche, source: LDB, ...champs }) as Groupe;
const piece = (id: string, groupe: Type, loc: string, pa: number | undefined, qualities: Qualites = [], champs: Partial<Armure> = {}): Armure => ({
  id, type: 'trappings', label: id, accord: 'feminin', categorie: 'armor', subType: { id: groupe }, enc: 1, localisation: loc, ...(pa === undefined ? {} : { pa }),
  availability: 'commune', qualities, price: { gold: 1, silver: 0, brass: 0 }, source: LDB, ...champs,
});
const variante = (champs: object) => ({ variants: [{ when, source: ADE3, ...champs }] }) as Partial<Armure>;
const neuve = { source: ADE3, gatedByRule: { id: REGLE } } as Partial<Armure>;
const bande = (id: string, groupe: Type, pa: number, remplace: Type[], qualities: Qualites): Armure =>
  piece(id, groupe, 'Tous', pa, qualities, { gatedByRule: { id: RAPIDES }, remplace } as Partial<Armure>);

const PERCEPTION = [{ skill: { id: 'perception' }, value: -20 }] as Armure['penalitesDePort'];
const PLATE_LDB = q('impenetrable', 'points-faibles');
const livre: LivreDeTest = {
  'reglesOptionnelles.json': [
    { type: 'reglesOptionnelles', id: REGLE, label: 'Armures', citation: 'ADE3 26', group: 'Possessions', kind: 'flag', default: false, coeur: '4e' },
    { type: 'reglesOptionnelles', id: RAPIDES, label: 'Rapides', citation: 'LDB 63 l.93-101', group: 'Possessions', kind: 'flag', default: false },
  ],
  'weaponGroups.json': [
    type('doublure', 0, { matiere: undefined, rangDePort: 'souple' }),
    type('cuir-souple', 1, { rangDePort: 'souple', variants: [{ when, source: ADE3, rangDePort: 'flexible' }] }),
    type('mailles', 2, { variants: [{ when, source: ADE3, rangDePort: 'flexible' }] }),
    type('brigandine', 3, { rangDePort: 'rigide' }),
    type('plate', 4, { variants: [{ when, source: ADE3, dessousAdmis: ['souple'] }] }),
  ],
  'qualities.json': [
    { id: 'flexible', type: 'qualities', label: 'Flexible', polarite: 'atout', subType: 'armure', source: LDB, capabilities: { layerable: true } },
    { id: 'pardessus', type: 'qualities', label: 'Pardessus', polarite: 'atout', subType: 'armure', source: ADE3, capabilities: { pardessus: true } },
    {
      id: 'partielle', type: 'qualities', label: 'Partielle', polarite: 'defaut', subType: 'armure', source: LDB, capabilities: { apIgnoredOnEven: true, apIgnoredOnCrit: true },
      variants: [{ when, source: ADE3, capabilities: { apIgnoredOnEvenLocation: true, apIgnoredOnCrit: true } }],
    },
    { id: 'impenetrable', type: 'qualities', label: 'Impénétrable', polarite: 'atout', subType: 'armure', source: LDB },
    { id: 'points-faibles', type: 'qualities', label: 'Points faibles', polarite: 'defaut', subType: 'armure', source: LDB },
    { id: 'doublure-requise', type: 'qualities', label: 'Doublure requise', polarite: 'defaut', subType: 'armure', source: ADE3 },
    { id: 'raffine', type: 'qualities', label: 'Raffiné', polarite: 'atout', subType: 'objet', source: LDB },
  ],
  'trappings.json': [
    MAINS_NUES_DE_TEST,
    piece(VESTE, 'cuir-souple', 'Bras, Corps', 1),
    piece(CALOTTE, 'cuir-souple', 'Tête', 1, q('partielle'), variante({ qualities: [] })),
    piece(CHEMISE, 'mailles', 'Corps', 2, q('flexible'), { enc: 2, ...variante({ enc: 3, qualities: [] }) }),
    piece(PLASTRON, 'plate', 'Corps', 2, PLATE_LDB, variante({ pa: 3, qualities: q('impenetrable', 'pardessus', 'points-faibles') })),
    piece(BRASSARDS, 'plate', 'Bras', 2, PLATE_LDB, variante({ pa: 3, qualities: q('impenetrable', 'doublure-requise', 'points-faibles') })),
    piece(JAMBIERES, 'plate', 'Jambes', 2, PLATE_LDB, { penalitesDePort: PERCEPTION, ...variante({ pa: 3, penalitesDePort: [] }) }),
    piece(HEAUME, 'plate', 'Tête', 2, PLATE_LDB, variante({ pa: 3 })),
    piece(DOUBLURE, 'doublure', 'Bras, Corps, Jambes', 1, q('partielle'), neuve),
    piece(DOUBLURE_NUE, 'doublure', 'Bras, Corps, Jambes', undefined, [], neuve),
    piece(CAMAIL, 'doublure', 'Tête', 1, q('partielle'), neuve),
    piece(BASSINET, 'plate', 'Tête', 3, PLATE_LDB, neuve),
    piece(BRIGANDINE, 'brigandine', 'Corps', 2, q('pardessus'), neuve),
    bande(LEGERE, 'cuir-souple', 1, ['doublure', 'cuir-souple', 'cuir-bouilli'], q('flexible')),
    bande(MOYENNE, 'mailles', 2, ['mailles', 'brigandine'], q('flexible')),
    bande(LOURDE, 'plate', 3, ['plate'], PLATE_LDB),
  ],
};
const sous = (ade3: boolean, rapides = false, coeur: '4e' | '5e' = '4e'): Catalogue =>
  catalogueDeTest({ ...livre, coeur, regles: { ...(coeur === '4e' ? { [REGLE]: ade3 } : {}), [RAPIDES]: rapides } });
const LIVRE_DE_BASE = sous(false);
const ARCHIVES = sous(true);

const porter = (cat: Catalogue, ...ids: string[]): ItemInstance[] => {
  const uid = fabriqueLocale('armure');
  return ids.map((id) => ({ ...itemFromTrappingById(id, uid, undefined, undefined, cat)!, equipped: true }));
};
const enConflit = (cat: Catalogue, a: string, b: string): boolean => {
  const [portee, essayee] = porter(cat, a, b);
  return equipConflicts({ items: [portee] }, essayee, cat).length > 0;
};
const paires = (cat: Catalogue, ...p: [string, string][]) => p.map(([a, b]) => enConflit(cat, a, b));

describe('superposition d’ADE3 (ADE3 25 l.26, l.52-66)', () => {
  it('l’exemple d’Alphonse : 4 PA à la tête, aux bras et aux jambes, 6 au corps', () => {
    const items = porter(ARCHIVES, DOUBLURE, CAMAIL, CHEMISE, BRASSARDS, JAMBIERES, PLASTRON, HEAUME);
    expect(armuresSousLesRegles(items, ARCHIVES)).toBe(items);
    expect(wornArmourPoints(items, undefined, ARCHIVES)).toEqual({ tete: 4, brasG: 4, brasD: 4, corps: 6, jambeG: 4, jambeD: 4 });
  });

  it('le cuir et les mailles passent sous le plastron et la brigandine, jamais l’un sous l’autre ni sous les brassards ou le heaume', () => {
    expect(paires(ARCHIVES, [VESTE, PLASTRON], [CHEMISE, PLASTRON], [VESTE, BRIGANDINE], [CHEMISE, BRIGANDINE])).toEqual([false, false, false, false]);
    expect(paires(ARCHIVES, [VESTE, CHEMISE], [VESTE, BRASSARDS], [CALOTTE, HEAUME])).toEqual([true, true, true]);
  });

  it('la brigandine ne passe sous aucune armure', () => {
    expect(paires(ARCHIVES, [BRIGANDINE, PLASTRON], [PLASTRON, BRIGANDINE])).toEqual([true, true]);
  });

  it('une doublure passe sous toute armure, deux doublures se remplacent', () => {
    expect(paires(ARCHIVES, [CAMAIL, BASSINET], [DOUBLURE, BRASSARDS], [DOUBLURE, VESTE], [DOUBLURE, CHEMISE], [DOUBLURE, BRIGANDINE])).toEqual([false, false, false, false, false]);
    expect(enConflit(ARCHIVES, DOUBLURE, DOUBLURE_NUE)).toBe(true);
  });

  it('*Partial* lit la Localisation : sur 23 (32) ses PA sont ignorés, sur 32 (23) non, l’inverse sans la règle (ADE3 25 l.42 ; LDB 63 l.84)', () => {
    const ignores = (cat: Catalogue, roll: number, critical = false) =>
      ignoredArmourAP(combattantDeTest({ items: porter(cat, CAMAIL) }), 'tete', { roll, critical, empaleuse: false }, cat);
    expect([ignores(ARCHIVES, 23), ignores(ARCHIVES, 32), ignores(ARCHIVES, 32, true)]).toEqual([1, 0, 1]);
    expect([ignores(LIVRE_DE_BASE, 23), ignores(LIVRE_DE_BASE, 32)]).toEqual([0, 1]);
  });
});

describe('sans la règle, le livre de base (LDB 63 l.37-58, l.72)', () => {
  it('le cuir souple et les mailles passent sous toute plate, le cuir sous les mailles', () => {
    expect(paires(LIVRE_DE_BASE, [VESTE, CHEMISE], [VESTE, BRASSARDS], [CALOTTE, HEAUME], [CHEMISE, PLASTRON], [VESTE, PLASTRON])).toEqual([false, false, false, false, false]);
  });

  it('les pièces gardent PA, Encombrement et Qualités, et la passe rend la même référence', () => {
    const items = porter(LIVRE_DE_BASE, VESTE, CHEMISE, PLASTRON);
    expect(items.map((i) => [i.pa, i.enc, i.qualities.map((x) => x.id)])).toEqual([[1, 1, []], [2, 2, ['flexible']], [2, 1, ['impenetrable', 'points-faibles']]]);
    expect(armuresSousLesRegles(items, LIVRE_DE_BASE)).toBe(items);
  });
});

describe('bascule de la règle sur les pièces possédées', () => {
  it('allumée, rejouée, éteinte, deux fois : l’état initial revient, usure et Qualité d’artisanat comprises', () => {
    const [plastron, brassards, chemise, jambieres] = porter(LIVRE_DE_BASE, PLASTRON, BRASSARDS, CHEMISE, JAMBIERES);
    const depart: ItemInstance[] = [
      { ...plastron, usure: { corps: 1 }, qualities: [...plastron.qualities, { id: 'raffine' }] },
      { ...brassards, usure: { brasG: 3 } }, chemise, jambieres,
    ];
    let items: readonly ItemInstance[] = depart;
    for (let tour = 0; tour < 2; tour++) {
      const allumees = armuresSousLesRegles(items, ARCHIVES);
      expect(allumees.map((i) => [i.uid, i.pa, i.enc, i.usure, i.penalitesDePort ?? []])).toEqual([
        [plastron.uid, 3, 1, { corps: 1 }, []], [brassards.uid, 3, 1, { brasG: 4 }, []], [chemise.uid, 2, 3, undefined, []], [jambieres.uid, 3, 1, undefined, []],
      ]);
      expect(allumees[0].qualities.map((x) => x.id)).toEqual(['impenetrable', 'pardessus', 'points-faibles', 'raffine']);
      expect(armureUtilisableA(allumees[1], 'brasG')).toBe(false);
      expect(armuresSousLesRegles(allumees, ARCHIVES)).toBe(allumees);
      items = armuresSousLesRegles(allumees, LIVRE_DE_BASE);
      expect(items).toEqual(depart);
    }
  });

  it('une superposition que la règle interdit s’ôte, la meilleure PA gardée, et PA et Encombrement se re-dérivent', () => {
    const c = combattantDeTest({ items: porter(LIVRE_DE_BASE, VESTE, CHEMISE) });
    const avant = porteurALEquipementEffectif(c, LIVRE_DE_BASE);
    const apres = porteurALEquipementEffectif(avant, ARCHIVES);
    expect(apres.items!.map((i) => [i.trappingId, i.equipped])).toEqual([[VESTE, false], [CHEMISE, true]]);
    expect([apres.armour.corps, apres.armour.brasG]).toEqual([2, 0]);
    expect(apres.encumbrance).toBe(3); // ADE3 26 l.21 ; LDB 61 l.21
  });
});

describe('dotation, vente et règles rapides', () => {
  it('une dotation se porte sur les PA de la table en vigueur : les brassards l’emportent sur la veste', () => {
    const portees = (cat: Catalogue) => inventaireDesDotations([{ ref: { id: VESTE } }, { ref: { id: BRASSARDS } }], fabriqueLocale('dotation'), undefined, undefined, cat).map((i) => [i.pa, i.equipped]);
    expect(portees(ARCHIVES)).toEqual([[1, false], [3, true]]);
    expect(portees(LIVRE_DE_BASE)).toEqual([[1, true], [2, true]]);
  });

  it('les pièces d’Archives III ne sont en vente que sous la règle, jamais au cœur 5e', () => {
    const enVente = (cat: Catalogue) => trappingsEnVente(cat).map((t) => t.id as string).filter((id) => NEUVES.includes(id));
    expect([enVente(LIVRE_DE_BASE), enVente(sous(false, false, '5e'))]).toEqual([[], []]);
    expect(enVente(ARCHIVES).sort()).toEqual([...NEUVES].sort());
  });

  it('sous les règles rapides, la doublure fond dans la légère et la brigandine dans la moyenne, sans leurs Qualités imprimées', () => {
    const cat = sous(true, true);
    const items = armuresSousLesRegles(porter(cat, DOUBLURE, BRIGANDINE, PLASTRON), cat);
    expect(items.map((i) => [i.trappingId, i.pa, i.qualities.map((x) => x.id)])).toEqual([
      [LEGERE, 1, ['flexible']], [MOYENNE, 2, ['flexible']], [LOURDE, 3, ['impenetrable', 'points-faibles']],
    ]);
    expect(qualitesDesPiecesDuLivre('livre-de-base', 'plate', cat).has('pardessus')).toBe(true);
  });

  it('une armure d’une pièce garde la superposition du livre de base : la moyenne passe sous la lourde (LDB 63 l.72, l.93-101)', () => {
    expect(paires(sous(true, true), [MOYENNE, LOURDE], [LEGERE, LOURDE])).toEqual([false, false]);
  });
});
