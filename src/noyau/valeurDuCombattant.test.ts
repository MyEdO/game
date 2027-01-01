/** La valeur d'un combattant (`valeurDuCombattant`), lue sur le combattant stocké, part par part, au-dessus du profil
 *  standard de l'espèce de référence. Tout le catalogue est de fixture : la référence à 30 partout et M 4, une
 *  Caractéristique à 25 PX et une Compétence à 10 PX le rang en 4e ; seules CC, CT, F et Ag et la Mêlée de test sont
 *  comptées. MyEdO/game#6609 */
import { describe, expect, it } from 'vitest';
import { BLESSURES_DU_BANC } from '../engine/tailles.testkit';
import { ESPECE_DE_REFERENCE, valeurDuCombattant } from './valeurDuCombattant';
import { spawnEnemy } from './monde/spawn';
import { LIVRE_DES_ASSISES, LIVRE_DU_CONVIVE } from './monde/seatingCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CAT_DE_SORTS, TALENT_MINEUR } from '../engine/grimoireCatalogue.testkit';
import { blessuresDeBase, combattantDeTest, profilDeTest, type SurchargeDeCombattant } from '../engine/combattantDeTest.testkit';
import { effectiveMaxWounds } from '../engine/characteristics';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { PorteurDeFiche } from '../engine/statblock';
import type { CreatureData } from '../data';
import { sourceDeLaGraine } from './rollSeam';

const source = { book: 'livre-de-base', page: 1 } as const;
const maison = { maison: 'fixture' } as const;
const VIDE = catalogueDeTest({});
type Trait = NonNullable<LivreDeTest['traits.json']>[number];
type Talent = NonNullable<LivreDeTest['talents.json']>[number];
type Caracteristique = NonNullable<LivreDeTest['characteristics.json']>[number];

const fixture = <T extends Parameters<typeof idDeFixtureSousCatalogue>[0]>(type: T, id: string) => idDeFixtureSousCatalogue(type, id, undefined, VIDE);
const MELEE = fixture('skill', 'melee-de-test');
const SAVOIR = fixture('skill', 'savoir-de-test');
const BATON = fixture('trapping', 'baton-de-test');
const PLASTRON = fixture('trapping', 'plastron-de-test');
const CLASSE = fixture('classe', 'classe-de-test');
const CARRIERES = ['carriere-a-de-test', 'carriere-b-de-test'].map((id) => fixture('career', id));
const COSTAUD = fixture('talent', 'costaud-de-test');
const ROBUSTE = fixture('talent', 'robuste-de-test');
const GRIFFES = fixture('trait', 'griffes-de-test');
const TERREUR = fixture('trait', 'terreur-de-test');
const DEMONIAQUE = fixture('trait', 'demoniaque-de-test');
const ENDURANT = fixture('trait', 'endurant-de-test');
const NUEE = fixture('trait', 'nuee-de-test');
const BESTIAL = fixture('trait', 'bestial-de-test');
const VELOCE = fixture('trait', 'veloce-de-test');
const REFERENCE = 'reference-de-test';

const trait = (id: Trait['id'], o: Partial<Trait> = {}): Trait => ({ id, type: 'traits', label: id, desc: 'Trait de test.', source, ...o });
const talent = (id: Talent['id'], o: Partial<Talent> = {}): Talent => ({ id, type: 'talents', label: id, max: 1, test: null, specs: [], source, ...o });

const caracteristique = (id: Caracteristique['id'], compteALaValeur: boolean): Caracteristique => ({
  id, type: 'characteristics', label: id, abr: id, nature: 'roll', desc: 'Caractéristique de test.', source,
  ...(compteALaValeur ? { compteALaValeur: true, provenanceDeLaValeur: maison } : {}),
});

const PROFIL = { M: 4, B: 12, ...profilDeTest() };
const creature = (id: string, o: Partial<Omit<CreatureData, 'id'>> = {}): CreatureData => ({
  id: id as CreatureData['id'], type: 'creatures', label: id, titre: null, folder: null, char: PROFIL, traits: [], optionals: [], skills: [], talents: [],
  trappings: [], spells: [], source, appearance: LIVRE_DU_PERSONNAGE['creatures.json'][0].appearance, ...o,
});

const PAR_TAILLE = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 1, enorme: 1, monstrueuse: 1 };

const cat = catalogueDeTest({
  ...livreDe(CAT_DE_SORTS),
  ...LIVRE_DU_CONVIVE,
  'species.json': [{ ...LIVRE_DU_CONVIVE['species.json'][0], id: ESPECE_DE_REFERENCE as never, profilStandard: { id: REFERENCE as never } }],
  'talents.json': [
    ...livreDe(CAT_DE_SORTS)['talents.json'] ?? [],
    talent(COSTAUD, { max: 3 }),
    talent(ROBUSTE, { passive: [{ op: 'attrMod', attr: 'wounds', mod: { bonusOf: 'endurance' } }] }),
  ],
  'planDeBestiaire.json': LIVRE_DU_PERSONNAGE['planDeBestiaire.json'],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'sizes.json': {
    id: 'sizes', type: 'sizes', label: 'Tailles de test', source, blessures: BLESSURES_DU_BANC, cranCRB: PAR_TAILLE, compteAuSurnombre: PAR_TAILLE, shipboardEnc: PAR_TAILLE, vehicleEnc: PAR_TAILLE, footprintSide: PAR_TAILLE,
    value: { grande: 100, enorme: 200 }, provenanceDeLaValeur: maison,
  },
  'advancementCosts.json': [
    { id: 'adv-de-test', type: 'advancementCosts', label: 'Tout rang', min: 0, max: 100, coutCarac: 25, coutCompetence: 10, source },
    { id: 'adv-5e-a-de-test', type: 'advancementCosts', label: 'Premier rang', min: 0, max: 0, coutCarac: 125, coutCompetence: 50, source, progression: '5e' },
    { id: 'adv-5e-b-de-test', type: 'advancementCosts', label: 'Second rang', min: 1, max: 1, coutCarac: 175, coutCompetence: 70, source, progression: '5e' },
  ],
  'characteristics.json': [
    ...(['capacite-de-combat', 'capacite-de-tir', 'force', 'agilite'] as const).map((id) => caracteristique(id, true)),
    caracteristique('intelligence', false),
  ],
  'skills.json': [
    { id: MELEE, type: 'skills', label: 'Mêlée de test', characteristic: 'capacite-de-combat', acces: 'avancee', specs: [], source, compteALaValeur: true, provenanceDeLaValeur: maison },
    { id: SAVOIR, type: 'skills', label: 'Savoir de test', characteristic: 'intelligence', acces: 'avancee', specs: [], source },
  ],
  'maneuvers.json': [{ id: 'arme', type: 'maneuvers', rendu: null, label: 'Arme de test', kind: 'arme', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], source }],
  'traits.json': [
    trait('arme', { indice: { label: 'Indice' }, specsSource: 'weaponsMelee', specsOpen: true, attaque: true, bfInclus: true, value: { base: 0, parPoint: 20 }, provenanceDeLaValeur: maison }),
    trait('armure', { indice: { label: 'Indice' }, specsOpen: true, parLocalisation: true, value: { base: 0, parPoint: 30 }, provenanceDeLaValeur: maison }),
    trait('taille', { specsSource: 'sizes' }),
    trait(GRIFFES, { indice: { label: 'Indice' }, value: { base: 50, parPoint: 10 }, provenanceDeLaValeur: maison }),
    trait(TERREUR, { value: { base: 150 }, provenanceDeLaValeur: maison }),
    trait(DEMONIAQUE, { indice: { label: 'Indice' }, value: { base: 400, parPoint: -50 }, provenanceDeLaValeur: maison }),
    trait(ENDURANT, { capabilities: { bonusWoundsBE: true } }),
    trait(NUEE, { capabilities: { swarm: true, constructionDeNuee: { blessures: 5, capaciteDeCombat: 10 } } }),
    trait(BESTIAL),
    trait(VELOCE, {
      passive: [{ op: 'charMod', characteristic: 'agilite', mod: 10 }, { op: 'moveMod', mod: 1 }],
    }),
  ],
  'trappings.json': [
    ...LIVRE_DES_ASSISES['trappings.json'].filter((o) => o.id === 'mains-nues'),
    { id: BATON, type: 'trappings', label: 'Bâton de test', accord: 'masculin', categorie: 'melee', subType: null, availability: null, qualities: [], price: { gold: 2, silver: 0, brass: 0 }, source, damage: { plusBF: true, flat: 4 } },
    { id: PLASTRON, type: 'trappings', label: 'Plastron de test', accord: 'masculin', categorie: 'armor', subType: null, availability: null, qualities: [], price: { gold: 5, silver: 0, brass: 0 }, source, localisation: 'Corps', pa: 2 },
  ],
  'creatures.json': [
    creature(REFERENCE),
    creature('arme-nue-de-test', { traits: [{ id: 'arme', value: 10 }] }),
    creature('arme-tenue-de-test', { traits: [{ id: 'arme', value: 10, arg: BATON }], trappings: [{ id: BATON }] }),
  ],
  'classes.json': [{ id: CLASSE, type: 'classes', label: 'Classe de test', desc: 'Classe de test.', source, trappings: [] }],
  'careers.json': CARRIERES.map((id) => ({ id, type: 'careers' as const, label: id, desc: 'Carrière de test.', class: { id: CLASSE }, source })),
  'careerLevels.json': ([[CARRIERES[0], 1], [CARRIERES[0], 2], [CARRIERES[1], 1]] as const).map(([career, level]) => ({
    id: `${career}-${level}`, type: 'careerLevels' as const, label: `${career} ${level}`, carriere: { id: career }, niveau: level,
    skills: [], talents: [], trappings: [], characteristics: [], statut: { tier: 'bronze' as const, standing: 1 }, source,
  })),
});

/** La valeur du combattant de test `o`, un héros sans fiche. */
const valeur = (o: SurchargeDeCombattant = {}) => valeurDuCombattant(combattantDeTest(o), cat);
const valeurDe = (porteur: PorteurDeFiche, extras?: Parameters<typeof spawnEnemy>[4]) => valeurDuCombattant(spawnEnemy(porteur, 'pnj', undefined, sourceDeLaGraine, extras, cat), cat);
/** Le prix d'un Point de Blessure : le premier Talent (100 PX) par le Bonus d'Endurance de la référence (3). */
const PAR_BLESSURE = 100 / 3;

describe('valeurDuCombattant — la référence vaut 0', () => {
  it('le profil standard de la référence ne vaut rien', () => {
    expect(valeur()).toBe(0);
  });

  it('véhicule et engin : pas de valeur', () => {
    expect(valeur({ porteurDeFiche: { vehicule: 'vehicule-de-test' } })).toBeUndefined();
    expect(valeur({ porteurDeFiche: { engin: 'engin-de-test' } })).toBeUndefined();
  });
});

describe('valeurDuCombattant — part par part', () => {
  it('Caractéristiques : l’écart au-dessus de la référence, rang par rang ; au-dessous, rien', () => {
    expect(valeur({ characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 20 } })).toBe(10 * 25);
  });

  it('Caractéristiques : seules celles que leur entrée compte', () => {
    expect(valeur({ characteristics: { intelligence: 50 } })).toBe(0);
  });

  it('Caractéristiques en 5e : par pas de 5, au-delà de la table au prix du dernier rang', () => {
    expect(valeur({ progression: '5e', characteristics: { 'capacite-de-combat': 45 } })).toBe(125 + 175 + 175);
  });

  it('Mouvement : chaque point au-dessus de la référence au prix d’un premier Talent', () => {
    expect(valeur({ movement: 6 })).toBe(2 * 100);
    expect(valeur({ movement: 3 })).toBe(0);
  });

  it('Compétences : toutes les Avances, depuis 0, de celles que leur entrée compte', () => {
    expect(valeur({ skills: [{ id: MELEE, characteristic: 'capacite-de-combat', advances: 12 }] })).toBe(12 * 10);
    expect(valeur({ skills: [{ id: SAVOIR, characteristic: 'intelligence', advances: 12 }] })).toBe(0);
  });

  it('Talents : chaque prise à son prix', () => {
    expect(valeur({ talents: [{ talentId: COSTAUD, times: 2 }] })).toBe(100 + 200);
  });

  it('sorts : dans leur ordre, au prix de la Magie mineure', () => {
    // Magie mineure 100 ; trois sorts inclus au BFM 3, le quatrième 50.
    expect(valeur({ talents: [{ talentId: TALENT_MINEUR, times: 1 }], spells: ['alerte', 'bruits', 'choc', 'conservation'] })).toBe(100 + 50);
  });

  it('sorts qu’aucun Talent n’ouvre, d’un lanceur par Trait ou d’un Démon : au barème de leur famille, sans sort offert', () => {
    // Magie mineure 50 par tranche de BFM 3 : trois à 50, le quatrième encore à 50, le cinquième à 100. Arcane 100. Bénédiction sans barème.
    expect(valeur({ spells: ['alerte', 'bruits', 'choc', 'conservation'] })).toBe(4 * 50);
    expect(valeur({ spells: ['alerte', 'bruits', 'choc', 'conservation', 'flechette'] })).toBe(4 * 50 + 100);
    expect(valeur({ spells: ['cauteriser', 'benediction-de-bataille'] })).toBe(100);
    // Un Talent ouvre les siens à son prix, et le reste suit sa famille.
    expect(valeur({ talents: [{ talentId: TALENT_MINEUR, times: 1 }], spells: ['alerte', 'cauteriser'] })).toBe(100 + 100);
  });

  it('carrières : passages de Niveau et changement de carrière', () => {
    expect(valeur({ careerHistory: { [CARRIERES[0]]: 2, [CARRIERES[1]]: 1 }, career: CARRIERES[1], careerLevel: 1 })).toBe(100 + 100);
  });

  it('Blessures hors Caractéristiques : écart du livre, Endurant et Nuée', () => {
    expect(valeur({ wounds: blessuresDeBase(12 + 3) })).toBeCloseTo(3 * PAR_BLESSURE);
    expect(valeur({ traits: [{ id: ENDURANT }] })).toBeCloseTo(3 * PAR_BLESSURE);
    expect(valeur({ traits: [{ id: NUEE }] })).toBeCloseTo(4 * 12 * PAR_BLESSURE);
  });

  it('Moins de Blessures que la référence : la valeur au prorata, l’ajustement à part', () => {
    expect(valeur({ characteristics: { 'capacite-de-combat': 40 }, wounds: blessuresDeBase(3) })).toBeCloseTo(10 * 25 * 3 / 12);
    expect(valeur({ characteristics: { 'capacite-de-combat': 40 }, size: 'petite' })).toBeLessThan(10 * 25);
    const preset = { ...creature('frele-de-test', { char: { ...PROFIL, B: 6 }, traits: [{ id: TERREUR }] }), ajustement: 5, provenanceDeLAjustement: maison };
    expect(valeurDe({ presetCreature: preset, presetId: 'preset-de-test' })).toBeCloseTo(150 / 2 + 5);
  });

  it('Blessures : les plats d’un Talent ne se paient qu’au Talent', () => {
    const robuste = combattantDeTest({ talents: [{ talentId: ROBUSTE, times: 1 }] });
    expect(effectiveMaxWounds(robuste, cat)).toBe(12 + 3);
    expect(valeurDuCombattant(robuste, cat)).toBe(100);
  });

  it('Taille : ses Blessures et la valeur de sa catégorie', () => {
    expect(valeur({ size: 'grande' })).toBeCloseTo((24 - 12) * PAR_BLESSURE + 100);
    expect(valeur({ size: 'petite' })).toBe(0);
  });

  it('Taille d’une Nuée : ses Blessures, sans la valeur de sa catégorie', () => {
    expect(valeur({ size: 'grande', traits: [{ id: NUEE }] })).toBeCloseTo((5 * 24 - 12) * PAR_BLESSURE);
  });

  it('Trait à Indice : sa base et ses points', () => {
    expect(valeur({ traits: [{ id: GRIFFES, value: 5 }] })).toBe(50 + 5 * 10);
  });

  it('Trait sans Indice : sa base', () => {
    expect(valeur({ traits: [{ id: TERREUR }] })).toBe(150);
  });

  it('Trait à Indice décroissant : un Indice plus bas vaut plus, jamais sous 0', () => {
    expect(valeur({ traits: [{ id: DEMONIAQUE, value: 6 }] })).toBe(400 - 6 * 50);
    expect(valeur({ traits: [{ id: DEMONIAQUE, value: 10 }] })).toBe(0);
  });

  it('Trait à Indice BF inclus : les points au-delà du Bonus de Force', () => {
    expect(valeur({ characteristics: { force: 40 }, traits: [{ id: 'arme', value: 7 }] })).toBe(10 * 25 + (7 - 4) * 20);
  });

  it('Trait à modificateurs de profil : payé aux Caractéristiques et au Mouvement qu’il change, cuit ou en direct', () => {
    const veloce = [{ id: VELOCE }];
    expect(valeur({ traits: veloce, characteristics: { agilite: 50 }, movement: 6 })).toBe(20 * 25 + 2 * 100);
    expect(valeur({ traits: veloce, liveTraits: veloce, characteristics: { agilite: 40 }, movement: 5 })).toBe(20 * 25 + 2 * 100);
  });

  it('Trait sans valeur : il ne pèse pas', () => {
    expect(valeur({ traits: [{ id: BESTIAL }] })).toBe(0);
  });

  it('Trait remplacé par un objet porté : l’objet se compte en couronnes, le Trait non ; l’Armure garde ce que ses pièces lui laissent (#7798)', () => {
    expect(valeurDe({ ref: 'arme-nue-de-test' })).toBe((10 - 3) * 20);
    expect(valeurDe({ ref: 'arme-tenue-de-test' })).toBe(2);
    const plastron = { ...itemFromTrappingById(PLASTRON, idsDeTest, undefined, undefined, cat)!, equipped: true };
    expect(valeur({ traits: [{ id: 'armure', value: 3 }] })).toBe(3 * 30);
    expect(valeur({ traits: [{ id: 'armure', value: 3 }], items: [plastron] })).toBe(5 + 3 * 30);
  });

  it('équipement : en couronnes', () => {
    expect(valeurDe({ ref: REFERENCE }, { inventaire: { [PLASTRON]: true } })).toBe(5);
  });

  it('ajustement : celui du profil du bestiaire', () => {
    const preset = { ...creature('ajuste-de-test'), ajustement: 5, provenanceDeLAjustement: maison };
    expect(valeurDe({ presetCreature: preset, presetId: 'preset-de-test' })).toBe(5);
  });
});
