import { describe, expect, it } from 'vitest';
import { catalogueDeTest, documentDeRaceDeTest, type LivreDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { RACINE_D_APPARENCE } from '../../data/schemas/grammaire/sousListes';
import type { Id } from '../../data/schemas/grammaire/ref';
import { especeDApparence } from '../../engine/authoringAppearance';
import { combattantDeTest, profilDeTest } from '../../engine/combattantDeTest.testkit';
import { buildWeapon } from '../../engine/items/arme';
import { emptyArmour } from '../../engine/items/charge';
import type { MatiereDArmure } from '../../data/schemas/grammaire/valeurs/armure';
import { spawnEnemy } from '../monde/spawn';
import type { PorteurDeFiche } from '../../engine/statblock';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Combatant, FireArc, ItemInstance, ShipPoste } from '../../engine/types';
import { formeDuCombattant, porteeDuCombattant, vehiculeDuCombattant } from './combattant';
import { sourceDeLaGraine } from '../rollSeam';

const ESPECE_JOUABLE = 'combattant-espece-jouable';
const ESPECE_ANIMALE = 'combattant-espece-animale';
const ESPECE_BETE = 'combattant-espece-bete';
const ESPECE_DE_RENDU = 'combattant-espece-de-rendu' as Id<'planDeBestiaire'>;
const RACE = 'combattant-race-de-rendu' as Id<'raceAppearance'>;
const GABARIT = 'combattant-gabarit' as Id<'gabarit'>;
const CREATURE = 'combattant-creature';
const TENUE = 'combattant-tenue' as Id<'gardeRobe', 'tenue'>;
const CARRIERE = 'combattant-carriere' as Id<'career'>;
const CARRIERE_DU_CULTE = 'combattant-carriere-du-culte' as Id<'career'>;
const TENUE_DE_BASE = 'combattant-tenue-de-base' as Id<'gardeRobe', 'tenue'>;
const TENUE_DU_CULTE = 'combattant-tenue-du-culte' as Id<'gardeRobe', 'tenue'>;
const CULTE = 'combattant-dieu' as Id<'god'>;
const TALENT_DE_PRIERE = 'combattant-beni';
const COIFFURE_DU_CULTE = 'combattant-coiffure' as Id<'gardeRobe', 'coiffure'>;
const PIECE_CAPUCHE = 'combattant-capuche' as Id<'gardeRobe', 'piece'>;
const PIECE_CHAPEAU = 'combattant-chapeau' as Id<'gardeRobe', 'piece'>;
const PIECE_PLUMET = 'combattant-plumet' as Id<'gardeRobe', 'piece'>;
const PIECE_CASQUE = 'combattant-casque' as Id<'gardeRobe', 'piece'>;
const OBJET_CHAPEAU = 'combattant-objet-chapeau' as Id<'trapping'>;
const OBJET_CASQUE = 'combattant-objet-casque' as Id<'trapping'>;
const PIECE_VESTE = 'combattant-cuirasse' as Id<'gardeRobe', 'piece'>;
const PIECE_MANCHE = 'combattant-manche' as Id<'gardeRobe', 'piece'>;
const PIECE_GANTS = 'combattant-piece-gants' as Id<'gardeRobe', 'piece'>;
const PIECE_CHEMISE = 'combattant-chemise' as Id<'gardeRobe', 'piece'>;
const FORME = 'combattant-forme' as Id<'apparence', typeof RACINE_D_APPARENCE>;
const OBJET_GANTS = 'combattant-objet-gants' as Id<'trapping'>;
const OBJET_PLASTRON = 'combattant-objet-plastron' as Id<'trapping'>;
const ARME = 'combattant-arme' as Id<'trapping'>;
const ARME_RANGEE = 'combattant-arme-rangee' as Id<'trapping'>;
const RANGEMENT = 'combattant-rangement' as Id<'gardeRobe', 'emplacement'>;
const POINT_DU_COIFFANT = 'combattant-point-du-coiffant' as Id<'gardeRobe', 'emplacement'>;
const POINT_DE_L_ORNEMENT = 'combattant-point-de-l-ornement' as Id<'gardeRobe', 'emplacement'>;
const GROUPE_CUIR = 'combattant-groupe-cuir';
const GROUPE_METAL = 'combattant-groupe-metal';
const GROUPE_CAVALERIE = 'combattant-cavalerie' as Id<'weaponGroup'>;
const TEINTE_CUIR = 'combattant-teinte-cuir' as Id<'material', 'objet'>;
const TEINTE_METAL = 'combattant-teinte-metal' as Id<'material', 'objet'>;
const COQUE = 'combattant-coque';
const ENGIN = 'combattant-engin';
const ENGINS = 'combattant-groupe-engins' as Id<'weaponGroup'>;
const BILLET = 'combattant-passage';
const AMELIORATION = 'combattant-amelioration';
const AUTRE_AMELIORATION = 'combattant-autre-amelioration';
const AMELIORATION_INTRINSEQUE = 'combattant-amelioration-intrinseque' as Id<'navalTrait'>;
const EMBLEME = 'combattant-embleme' as Id<'gardeRobe', 'embleme'>;
const CORPS = 'combattant-corps-de-bete' as Id<'gardeRobe', 'corps'>;
const TRAIT = 'combattant-trait-naval';
const PEAU = 'combattant-peau' as Id<'material', 'couleur'>;
const CHEVEUX = 'combattant-cheveux' as Id<'material', 'couleur'>;
const AUTRE_TEINTE = 'combattant-autre-teinte' as Id<'material', 'couleur'>;
const SOURCE = { book: 'combattant-livre', page: 1 };

const gardeRobe = { type: 'garde-robe' } as const;
const trappings = { type: 'trappings', accord: 'masculin', categorie: 'melee', subType: null, availability: null, qualities: [], price: null, source: SOURCE } satisfies Omit<NonNullable<LivreDeTest['trappings.json']>[number], 'id' | 'label'>;
const groupes = { type: 'weaponGroups', kind: 'armour', source: SOURCE } as const;
const traitNaval = { type: 'naval-traits', desc: 'Trait de fixture.' } as const;
const groupeCuir = { ...groupes, id: GROUPE_CUIR, label: 'Cuir de test', matiere: 'leather', couche: 0, seuil: 0, teinte: { id: TEINTE_CUIR } } as const;
const groupeMetal = { ...groupes, id: GROUPE_METAL, label: 'Métal de test', matiere: 'metal', couche: 1, seuil: 3, teinte: { id: TEINTE_METAL } } as const;
const mutation = { id: 'combattant-mutation', type: 'mutations', label: 'Mutation de test', kind: 'physique', desc: 'Mutation de fixture.' } as const;

const cat = catalogueDeTest({
  'species.json': [{
    id: ESPECE_JOUABLE, type: 'species', label: 'Espèce de test',
    refChar: { id: 'humain' }, refCareer: { id: 'humain' },
    movement: 4, fate: { fate: 1, resilience: 1, extra: 1 },
    baseChar: profilDeTest(), skills: [], talents: [], grantGroups: [], source: SOURCE,
  }],
  'planDeBestiaire.json': [
    { id: 'humain', type: 'planDeBestiaire', label: 'Plan jouable de test', race: { id: RACE }, echelle: 1.1, localisations: 'humanoide', maison: 'fixture' },
    { id: ESPECE_DE_RENDU, type: 'planDeBestiaire', label: 'Plan de créature de test', race: { id: RACE }, echelle: 1, localisations: 'humanoide', maison: 'fixture' },
    { id: ESPECE_ANIMALE, type: 'planDeBestiaire', label: 'Plan animal de test', omis: 'Fixture sans base humanoïde.', localisations: 'quadrupede', maison: 'fixture' },
    { id: ESPECE_BETE, type: 'planDeBestiaire', label: 'Plan de bête de test', corps: { id: CORPS }, echelle: 0.8, localisations: 'quadrupede', maison: 'fixture' },
  ],
  'raceAppearance.json': [{ id: RACE, type: 'raceAppearance', label: 'Race de rendu de test', gabarit: { id: GABARIT } }],
  'gabarits.json': [{ id: GABARIT, type: 'gabarits', label: 'Gabarit de test', sl: 1.21, st: 1.17, legs: 0.93 }],
  'creatures.json': [{
    id: CREATURE, type: 'creatures', label: 'Créature de test', titre: null, folder: null,
    char: profilDeTest(), traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
    appearance: { species: ESPECE_DE_RENDU, armurePortee: true }, source: SOURCE,
  }],
  'garde-robe.json': [
    { ...gardeRobe, id: EMBLEME, kind: 'embleme', label: 'Emblème de test', svg: '<svg viewBox="0 0 1 1"></svg>' },
    { ...gardeRobe, id: RACE, kind: 'tete', label: 'Tête de test', svg: '<svg viewBox="-20 -30 40 40"></svg>', sommet: -10 },
    { ...gardeRobe, id: CORPS, kind: 'corps', label: 'Corps de test', svg: '<svg viewBox="-50 -130 100 150"></svg>', pointDeTete: { x: 10, y: -20 }, sommet: -70 },
    { ...gardeRobe, id: TENUE, kind: 'tenue', label: 'Tenue de test', carrieres: [CARRIERE] },
    { ...gardeRobe, id: TENUE_DE_BASE, kind: 'tenue', label: 'Tenue de base', carrieres: [CARRIERE_DU_CULTE] },
    { ...gardeRobe, id: TENUE_DU_CULTE, kind: 'tenue', label: 'Tenue de culte', carrieres: [CARRIERE_DU_CULTE],
      dieux: [CULTE], couleurs: { vet1: { id: AUTRE_TEINTE } }, coiffure: { id: COIFFURE_DU_CULTE } },
    { ...gardeRobe, id: COIFFURE_DU_CULTE, kind: 'coiffure', label: 'Coiffure de culte' },
    { ...gardeRobe, id: PIECE_CAPUCHE, kind: 'piece', label: 'Capuche de test', categorie: 'vetement', rang: 10, emplacement: { id: POINT_DU_COIFFANT } },
    { ...gardeRobe, id: PIECE_CHAPEAU, kind: 'piece', label: 'Chapeau de test', categorie: 'accessoire', rang: 10, emplacement: { id: POINT_DU_COIFFANT } },
    { ...gardeRobe, id: PIECE_PLUMET, kind: 'piece', label: 'Plumet de test', categorie: 'accessoire', rang: 10, emplacement: { id: POINT_DE_L_ORNEMENT } },
    { ...gardeRobe, id: PIECE_CASQUE, kind: 'piece', label: 'Casque de test', categorie: 'armure', rang: 10, localisations: ['tete'] },
    { ...gardeRobe, id: PIECE_VESTE, kind: 'piece', label: 'Plastron de test', categorie: 'armure', rang: 10, localisations: ['corps'] },
    { ...gardeRobe, id: PIECE_MANCHE, kind: 'piece', label: 'Manche de test', categorie: 'armure', rang: 10, localisations: ['brasG'] },
    { ...gardeRobe, id: PIECE_GANTS, kind: 'piece', label: 'Gants de test', categorie: 'vetement', rang: 10 },
    { ...gardeRobe, id: PIECE_CHEMISE, kind: 'piece', label: 'Chemise de test', categorie: 'vetement', rang: 10 },
    { ...gardeRobe, id: 'combattant-ensemble-tenue', kind: 'ensemble', label: 'Uniforme de test', habille: { type: 'tenue', id: TENUE }, pieces: [PIECE_CHEMISE, PIECE_GANTS] },
    { ...gardeRobe, id: 'combattant-ensemble-tenue-de-base', kind: 'ensemble', label: 'Ensemble de base',
      habille: { type: 'tenue', id: TENUE_DE_BASE }, pieces: [PIECE_CHEMISE, PIECE_CAPUCHE, PIECE_PLUMET] },
    { ...gardeRobe, id: 'combattant-ensemble-tenue-du-culte', kind: 'ensemble', label: 'Ensemble de culte',
      habille: { type: 'tenue', id: TENUE_DU_CULTE }, pieces: [PIECE_CHEMISE] },
    { ...gardeRobe, id: 'combattant-ensemble-chapeau', kind: 'ensemble', label: 'Ensemble du chapeau',
      habille: { type: 'trapping', id: OBJET_CHAPEAU }, pieces: [PIECE_CHAPEAU] },
    { ...gardeRobe, id: 'combattant-ensemble-gants', kind: 'ensemble', label: 'Ensemble de gants de test', habille: { type: 'trapping', id: OBJET_GANTS }, pieces: [PIECE_GANTS] },
    { ...gardeRobe, id: RANGEMENT, kind: 'emplacement', label: 'Rangement de test' },
    { ...gardeRobe, id: POINT_DU_COIFFANT, kind: 'emplacement', label: 'Accroche principale de test', couvreChef: 'principal' },
    { ...gardeRobe, id: POINT_DE_L_ORNEMENT, kind: 'emplacement', label: 'Accroche d’ornement de test', couvreChef: 'ornement' },
  ],
  'trappings.json': [
    { ...trappings, accord: 'feminin', id: ARME, label: 'Arme tenue de test', shape: { id: FORME } },
    { ...trappings, accord: 'feminin', id: ARME_RANGEE, label: 'Arme rangée de test', shape: { id: FORME }, rangement: { id: RANGEMENT } },
    { ...trappings, id: OBJET_CASQUE, label: 'Casque de test', categorie: 'armor', localisation: 'Tête' },
    { ...trappings, id: OBJET_PLASTRON, label: 'Plastron de test', categorie: 'armor', subType: { id: GROUPE_METAL as Id<'weaponGroup'> }, localisation: 'Corps' },
  ],
  'talents.json': [
    { id: TALENT_DE_PRIERE, type: 'talents', label: 'Béni de test', combat: { castingKind: 'beni' }, source: SOURCE, max: 1 },
  ],
  'gods.json': [
    { id: CULTE, type: 'gods', label: 'Dieu de test', desc: '', blessings: [], miracles: [], associatedSkills: ['priere'], source: SOURCE },
  ],
  'apparences.json': [{ id: FORME, type: 'apparences', label: 'Forme de test' }],
  'weaponGroups.json': [
    groupeCuir,
    groupeMetal,
    { type: 'weaponGroups', id: GROUPE_CAVALERIE, label: 'Cavalerie de test', kind: 'weapon', combat: 'melee', source: SOURCE, uneMainMonte: true },
  ],
  'mutations.json': [{ ...mutation, formesDeTete: { visage_inverse: 0.8 } }],
  'materials.json': [
    { id: PEAU, type: 'materials', domain: 'couleur', label: 'Peau de test', couleur: '#c8a07a' },
    { id: CHEVEUX, type: 'materials', domain: 'couleur', label: 'Cheveux de test', couleur: '#5a3a24' },
    { id: AUTRE_TEINTE, type: 'materials', domain: 'couleur', label: 'Autre teinte de test', couleur: '#20304a' },
  ],
  'vehicles.json': [
    {
      id: COQUE, type: 'vehicles', label: 'Coque de test', source: SOURCE,
      hull: { char: { endurance: 40, B: 40 }, bodyShape: 'vehicule', footprint: 4 }, voies: [{ voie: { id: 'maritime' } }],
      manoeuvre: 1, ship: { crew: 1, longueurM: 4, capacity: 1, traits: [] },
    },
    { id: BILLET, type: 'vehicles', label: 'Passage de test', travel: { movement: 3, classes: [] }, voies: [{ voie: { id: 'terrestre' } }], source: SOURCE },
  ],
  'siege-engines.json': [{
    id: ENGIN, type: 'siege-engines', carcasse: { id: 'charrette' }, label: 'Engin de test', categorie: 'distance', subType: { id: ENGINS },
    qualities: [], siegeFootprint: 2, availability: 'rare', price: { gold: 1, silver: 0, brass: 0 }, source: SOURCE,
  }],
  'naval-traits.json': [
    { ...traitNaval, id: AMELIORATION, label: 'Première amélioration de test', kind: 'amelioration' },
    { ...traitNaval, id: TRAIT, label: 'Trait de test', kind: 'trait' },
    { ...traitNaval, id: AUTRE_AMELIORATION, label: 'Autre amélioration de test', kind: 'amelioration' },
  ],
});

const heros = (surcharge: Partial<Combatant> = {}) => combattantDeTest({ camp: 'groupe', species: ESPECE_JOUABLE, ...surcharge });
const objet = (id: string, etat: Partial<ItemInstance> = {}): ItemInstance => ({
  uid: id, label: id, trappingId: id, kind: 'misc', enc: 0, qualities: [], equipped: true, ...etat,
});
const armureDeCuir = objet('combattant-armure-cuir', { kind: 'armor', subType: GROUPE_CUIR, locs: ['corps', 'brasG'] });
const armureDeMetal = objet('combattant-armure-metal', { kind: 'armor', subType: GROUPE_METAL, locs: ['corps'] });
const gants = objet(OBJET_GANTS);

const traitArmure = {
  id: 'combattant-trait-armure', type: 'traits', label: 'Armure de test', desc: 'Trait de fixture.',
  source: SOURCE, parLocalisation: true, indice: { label: 'Indice' },
} as const;

const pieces = (c: Combatant, catalogue: Catalogue) =>
  porteeDuCombattant(c, catalogue)!.portees.flatMap((p) => p.cle.champ === 'piece'
    ? [{ piece: p.cle.id, par: p.par?.id, teinte: p.teinte }]
    : []);

describe('porteeDuCombattant', () => {
  it('prend la tête et le gabarit de la race que le plan du catalogue associe à l’espèce jouable ou de rendu', () => {
    const tete = { cle: { champ: 'tete', id: RACE }, label: 'Tête de test' };
    const facteurs = { sl: 1.21, st: 1.17, legs: 0.93, arms: 1, head: 1 };
    const c = combattantDeTest({ creatureId: CREATURE, species: ESPECE_DE_RENDU });
    expect(porteeDuCombattant(heros(), cat)).toMatchObject({ portees: [tete], facteurs });
    expect(porteeDuCombattant(c, cat)).toMatchObject({ portees: [tete], facteurs });
    expect(porteeDuCombattant(heros(), catalogueDeTest({}))).toBeNull();
    expect(porteeDuCombattant(combattantDeTest({ species: ESPECE_ANIMALE }), cat)).toBeNull();
  });

  it('relit les formes des mutations par leur id, même si la sauvegarde ne portait aucun poids (#4413)', () => {
    const c = heros({ mutations: [{ ...mutation, roll: 53 }] });
    const autre = catalogueDeTest({ ...livreDe(cat), 'mutations.json': [{ ...mutation, formesDeTete: { visage_inverse: 0.2 } }] });
    expect(porteeDuCombattant(heros(), cat)!.formesDeTete).toBeUndefined();
    expect(porteeDuCombattant(c, cat)!.formesDeTete).toEqual({ visage_inverse: 0.8 });
    expect(porteeDuCombattant(c, autre)!.formesDeTete).toEqual({ visage_inverse: 0.2 });
    expect(porteeDuCombattant(c, cat)!.formesDeTete).toEqual({ visage_inverse: 0.8 });
  });

  it('porte la forme de l’arme tenue à sa main et celle de l’arme rangée au point du trapping', () => {
    const tenue = buildWeapon({ label: 'Arme tenue', uid: ARME, trappingId: ARME, type: 'melee', subType: GROUPE_CAVALERIE, hands: 2, hand: 'main', damage: { aucun: true }, shape: { id: FORME } });
    const rangee = objet(ARME_RANGEE, { kind: 'melee', equipped: false, shape: { id: FORME } });
    const c = heros({ weapons: [tenue], items: [rangee], loadouts: [{ id: 'tenue', main: ARME }, { id: 'rangee', main: ARME_RANGEE }] });
    const armes = (de: Combatant) => porteeDuCombattant(de, cat)!.portees.filter((p) => p.cle.champ === 'apparence').map((p) => [p.cle.id, p.label, p.point, p.mains]);
    expect(armes({ ...c, mountId: 'monture-de-test' })).toEqual([[FORME, 'Forme de test', 'main', 1], [FORME, 'Forme de test', RANGEMENT, 1]]);
    expect(armes(c), 'tenue des deux mains, une arme ne se range pas en double').toEqual([[FORME, 'Forme de test', 'main', 2]]);
  });

  it('l’objet que l’habit de son auteur lui met en main gauche passe devant la seconde arme de son jeu d’armes', () => {
    const HABIT = 'combattant-habit' as Id<'gardeRobe', 'tenue'>, CROCHET = 'combattant-crochet' as Id<'gardeRobe', 'piece'>, MAIN_LIBRE = 'main_libre' as Id<'gardeRobe', 'emplacement'>;
    const avec = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': [...cat['garde-robe.json'],
      { ...gardeRobe, id: MAIN_LIBRE, kind: 'emplacement', label: 'Main libre de test' },
      { ...gardeRobe, id: CROCHET, kind: 'piece', label: 'Crochet de test', categorie: 'accessoire', rang: 10, emplacement: { id: MAIN_LIBRE } },
      { ...gardeRobe, id: HABIT, kind: 'tenue', label: 'Habit de test' },
      { ...gardeRobe, id: 'combattant-ensemble-habit', kind: 'ensemble', label: 'Ensemble de l’habit', habille: { type: 'tenue', id: HABIT }, pieces: [CROCHET] }] });
    const arme = (uid: string, hand: 'main' | 'secondaire') => buildWeapon({ label: uid, uid, trappingId: ARME, type: 'melee', hand, damage: { aucun: true }, shape: { id: FORME } });
    const c = heros({ weapons: [arme('droite', 'main'), arme('gauche', 'secondaire')] });
    const mains = (de: Combatant) => porteeDuCombattant(de, avec)!.portees.flatMap((p) => (p.point === 'main' || p.point === 'secondaire' || p.point === MAIN_LIBRE ? [p.point] : []));
    expect([mains(c), mains({ ...c, appearanceOverride: { habit: { id: HABIT } } })]).toEqual([['main', 'secondaire'], ['main', MAIN_LIBRE]]);
  });

  it('dessine les variantes du catalogue privé des armes tenues et rangées', () => {
    const variante = { id: 'combattant-arme-damas', type: 'apparences', label: 'Arme damassée', shape: { id: FORME } } as const;
    const prive = catalogueDeTest({ ...livreDe(cat), 'apparences.json': [...cat['apparences.json'], variante] });
    const aspect = { shape: { id: FORME }, apparence: variante.id };
    const tenue = buildWeapon({ label: 'Arme tenue', uid: ARME, trappingId: ARME, type: 'melee', hand: 'main', damage: { aucun: true }, ...aspect });
    const rangee = objet(ARME_RANGEE, { kind: 'melee', equipped: false, ...aspect });
    const c = heros({ weapons: [tenue], items: [rangee], loadouts: [{ id: 'tenue', main: ARME }, { id: 'rangee', main: ARME_RANGEE }] });
    const apparences = (catalogue: Catalogue) => porteeDuCombattant(c, catalogue)!.portees.filter((p) => p.cle.champ === 'apparence');
    const cle = { champ: 'apparence', id: variante.id, racine: FORME };
    expect(apparences(prive)).toMatchObject([
      { cle, label: variante.label, point: 'main' }, { cle, label: variante.label, point: RANGEMENT },
    ]);
    expect(apparences(cat).map((p) => p.cle.id)).toEqual([FORME, FORME]);
  });

  it('l’arme rangée se dessine à l’emplacement que son porteur a choisi, à défaut à celui de son trapping (#3441)', () => {
    const points = (rangement?: string) => {
      const rangee = objet(ARME_RANGEE, { kind: 'melee', equipped: false, shape: { id: FORME }, ...(rangement ? { rangement } : {}) });
      const tenue = buildWeapon({ label: 'Arme tenue', uid: ARME, trappingId: ARME, type: 'melee', hand: 'main', damage: { aucun: true }, shape: { id: FORME } });
      const c = heros({ weapons: [tenue], items: [rangee], loadouts: [{ id: 'tenue', main: ARME }, { id: 'rangee', main: ARME_RANGEE }] });
      return porteeDuCombattant(c, cat)!.portees.filter((p) => p.cle.champ === 'apparence').map((p) => p.point);
    };
    expect([points(), points(POINT_DU_COIFFANT)]).toEqual([['main', RANGEMENT], ['main', POINT_DU_COIFFANT]]);
  });

  it('son métier donne sa forme à l’arme simple qu’il tient, sauf une forme qui tire : elle reste une arme de corps à corps (#7981)', () => {
    const lame = { type: 'apparences', id: 'combattant-lame', label: 'Lame de test' } as const, masse = { ...lame, id: 'combattant-masse', label: 'Masse de test' }, tir = { ...lame, id: 'combattant-tir', label: 'Arc de test', maniement: 'arc' } as const;
    const simple = { ...trappings, id: 'arme-simple', label: 'Arme simple de test', shape: { id: lame.id }, formChoices: [lame.id] } as const;
    const apparences = (arme: string) => {
      const metier = catalogueDeTest({ ...livreDe(cat), 'trappings.json': [...cat['trappings.json'], simple as never], 'apparences.json': [...cat['apparences.json'], lame, masse, tir], 'garde-robe.json': cat['garde-robe.json'].map((l) => (l.id === TENUE ? { ...l, arme: { id: arme } } : l)) as never });
      const c = heros({ career: CARRIERE, weapons: [buildWeapon({ label: 'Arme simple', uid: 'simple', trappingId: simple.id, type: 'melee', hand: 'main', damage: { aucun: true }, shape: { id: lame.id } })] });
      return porteeDuCombattant(c, metier)!.portees.filter((p) => p.cle.champ === 'apparence').map((p) => [p.cle.id, p.point]);
    };
    expect([apparences(masse.id), apparences(tir.id)]).toEqual([[[masse.id, 'main']], [[lame.id, 'main']]]);
  });

  describe('l’arme générique d’un statbloc et les mains nues (#5409)', () => {
    const mainsNues = buildWeapon({ label: 'Mains nues', uid: 'mains-nues', unarmed: true, hand: 'main', damage: { aucun: true } });
    const generique = (uid: string, hand?: 'main' | 'secondaire') => buildWeapon({ label: 'Arme', uid, sizeless: true, ...(hand ? { hand } : {}), damage: { aucun: true }, shape: { id: FORME } });
    const apparences = (c: Combatant) => {
      const { portees, rapport } = porteeDuCombattant(c, cat)!;
      return { apparences: portees.filter((p) => p.cle.champ === 'apparence').map((p) => [p.cle.id, p.point]), rapport };
    };

    it('les mains nues ne réservent aucune main : l’arme générique tient la main par sa forme', () => {
      expect(apparences(heros({ weapons: [mainsNues, generique('generique')] }))).toEqual({ apparences: [[FORME, 'main']], rapport: [] });
    });

    it('les mains nues seules ne portent rien et ne disent rien', () => {
      expect(apparences(heros({ weapons: [mainsNues] }))).toEqual({ apparences: [], rapport: [] });
    });

    it('l’arme générique en surplus se range au rangement de sa forme', () => {
      const c = heros({ weapons: [generique('tenue', 'main'), generique('secondaire', 'secondaire'), generique('surplus')] });
      expect(apparences(c)).toEqual({ apparences: [[FORME, 'main'], [FORME, 'secondaire'], [FORME, RANGEMENT]], rapport: [] });
    });
  });

  it('porte les pièces de l’objet équipé puis de la tenue de sa carrière, une seule fois par pièce', () => {
    expect(pieces(heros({ items: [gants] }), cat)).toEqual([{ piece: PIECE_GANTS, par: OBJET_GANTS, teinte: undefined }]);
    expect(pieces(heros({ career: CARRIERE, items: [gants] }), cat)).toEqual([
      { piece: PIECE_GANTS, par: OBJET_GANTS, teinte: undefined },
      { piece: PIECE_CHEMISE, par: TENUE, teinte: undefined },
    ]);
  });

  it('projette la tenue, la coiffure et les couleurs du culte, puis la tenue de base faute de culte déclaré', () => {
    const c = heros({ career: CARRIERE_DU_CULTE });
    const vetu = (spec: string) => heros({ career: CARRIERE_DU_CULTE, talents: [{ talentId: TALENT_DE_PRIERE, spec, times: 1 }] });
    for (const ordinaire of [c, vetu('un-autre-dieu')]) {
      expect(porteeDuCombattant(ordinaire, cat)!.portees.find((p) => p.par?.type === 'tenue')?.par?.id).toBe(TENUE_DE_BASE);
    }
    const candidat = vetu(CULTE);
    const tenue = porteeDuCombattant(candidat, cat)!;
    expect(tenue.portees.find((p) => p.par?.type === 'tenue')?.par?.id).toBe(TENUE_DU_CULTE);
    expect(tenue.portees.find((p) => p.cle.champ === 'coiffure')?.cle.id).toBe(COIFFURE_DU_CULTE);
    expect(tenue.palette).toEqual({ vet1: '#20304a' });
    const creature = { ...cat['creatures.json'][0], appearance: {
      ...cat['creatures.json'][0].appearance, couleurs: { vet1: { id: PEAU } }, species: ESPECE_DE_RENDU,
    } };
    const avecCreature = catalogueDeTest({ ...livreDe(cat), 'creatures.json': [creature] });
    expect(porteeDuCombattant({ ...candidat, creatureId: CREATURE }, avecCreature)!.palette).toEqual({ vet1: '#c8a07a' });
    expect(porteeDuCombattant({ ...candidat, creatureId: CREATURE, appearanceOverride: { couleurs: { vet1: { id: CHEVEUX } } } }, avecCreature)!.palette)
      .toEqual({ vet1: '#5a3a24' });
  });

  it('la tenue de métier que son auteur lui donne retire l’habit de sa créature', () => {
    const creature = { ...cat['creatures.json'][0], appearance: { ...cat['creatures.json'][0].appearance, species: ESPECE_DE_RENDU, habit: { id: TENUE_DE_BASE } } };
    const avec = catalogueDeTest({ ...livreDe(cat), 'creatures.json': [creature] });
    const tenueDe = (appearanceOverride?: Combatant['appearanceOverride']) =>
      porteeDuCombattant(combattantDeTest({ species: ESPECE_DE_RENDU, creatureId: CREATURE, appearanceOverride }), avec)!.portees.find((p) => p.par?.type === 'tenue')?.par?.id;
    expect([tenueDe(), tenueDe({ tenue: CARRIERE }), tenueDe({ tenue: CARRIERE, habit: { id: TENUE_DU_CULTE } })]).toEqual([TENUE_DE_BASE, TENUE, TENUE_DU_CULTE]);
  });

  it('ne met la barbe de sa tenue ni à une femme ni au membre d’une race imberbe, et leur garde sa coiffure', () => {
    const BARBE = 'combattant-barbe' as Id<'gardeRobe', 'coiffure'>, COUPE = 'combattant-coupe' as Id<'gardeRobe', 'coiffure'>;
    const barbu = (imberbe: boolean) => catalogueDeTest({ ...livreDe(cat),
      'raceAppearance.json': cat['raceAppearance.json'].map((r) => ({ ...r, imberbe })),
      'garde-robe.json': [
        ...cat['garde-robe.json'].filter((x) => x.id !== TENUE),
        { ...gardeRobe, id: TENUE, kind: 'tenue', label: 'Tenue de barbu', carrieres: [CARRIERE], coiffure: { id: COUPE }, barbe: { id: BARBE } },
        { ...gardeRobe, id: COUPE, kind: 'coiffure', label: 'Coupe de test' }, { ...gardeRobe, id: BARBE, kind: 'coiffure', label: 'Barbe de test', auVisage: true },
      ],
    });
    const coiffures = (sex: 'M' | 'F', imberbe: boolean) => porteeDuCombattant(heros({ career: CARRIERE, appearance: { species: especeDApparence(ESPECE_DE_RENDU), sex } }), barbu(imberbe))!.portees.filter((p) => p.cle.champ === 'coiffure').map((p) => p.cle.id);
    expect(coiffures('M', false)).toEqual([COUPE, BARBE]);
    expect(coiffures('F', false)).toEqual([COUPE]);
    expect(coiffures('M', true)).toEqual([COUPE]);
  });

  it('fait céder le couvre-chef de tenue et son ornement devant un objet de tête ou une armure de tête', () => {
    const c = heros({ career: CARRIERE_DU_CULTE });
    const sansObjet = porteeDuCombattant(c, cat)!;
    expect(sansObjet.portees.find((p) => p.cle.id === PIECE_CAPUCHE)).toMatchObject({ cle: { id: PIECE_CAPUCHE } });
    expect(sansObjet.portees.find((p) => p.cle.id === PIECE_CAPUCHE)?.point).toBeUndefined();
    expect(pieces(c, cat).map((p) => p.piece)).toEqual([PIECE_CHEMISE, PIECE_CAPUCHE, PIECE_PLUMET]);
    expect(pieces({ ...c, items: [objet(OBJET_CHAPEAU)] }, cat).map((p) => [p.piece, p.par]))
      .toEqual([[PIECE_CHAPEAU, OBJET_CHAPEAU], [PIECE_CHEMISE, TENUE_DE_BASE]]);
    expect(pieces({ ...c, items: [objet(OBJET_CASQUE, { kind: 'armor' })] }, cat).map((p) => [p.piece, p.par]))
      .toEqual([[PIECE_CASQUE, OBJET_CASQUE], [PIECE_CHEMISE, TENUE_DE_BASE]]);
  });

  it('porte le casque de son armure sous la variante qu’en porte la tenue de sa carrière, et rien de cette variante sans casque (#6434)', () => {
    const MORION = 'combattant-morion' as Id<'gardeRobe', 'variante'>;
    const varie = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': [
      ...cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, variantesPieces: { [PIECE_CASQUE]: { id: MORION } } } : e)),
      { ...gardeRobe, id: MORION, kind: 'variante', label: 'Morion de test', piece: { id: PIECE_CASQUE } },
    ] });
    const casque = objet(OBJET_CASQUE, { kind: 'armor' });
    expect(pieces(heros({ career: CARRIERE, items: [casque] }), varie).map((p) => [p.piece, p.par]))
      .toEqual([[MORION, OBJET_CASQUE], [PIECE_CHEMISE, TENUE], [PIECE_GANTS, TENUE]]);
    expect(pieces(heros({ career: CARRIERE }), varie).map((p) => [p.piece, p.par])).toEqual([[PIECE_CHEMISE, TENUE], [PIECE_GANTS, TENUE]]);
    const masquee = catalogueDeTest({ ...livreDe(varie), 'garde-robe.json': varie['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, masque: [PIECE_CASQUE] } : e)) });
    expect(pieces(heros({ career: CARRIERE, items: [casque] }), masquee).map((p) => [p.piece, p.par])).toEqual([[PIECE_CHEMISE, TENUE], [PIECE_GANTS, TENUE]]);
  });

  it('porte la pièce d’un objet et celle de la tenue de sa carrière sous la variante qu’en porte la tenue de sa carrière, jamais sous celle de la tenue de sa race (#6485)', () => {
    const MORION = 'combattant-morion' as Id<'gardeRobe', 'variante'>;
    const BOURGUIGNOTE = 'combattant-bourguignote' as Id<'gardeRobe', 'variante'>;
    const TENUE_DE_RACE = 'combattant-tenue-de-race' as Id<'gardeRobe', 'tenue'>;
    const CHEMISE_DE_RACE = 'combattant-chemise-de-race' as Id<'gardeRobe', 'variante'>;
    const varie = catalogueDeTest({ ...livreDe(cat),
      'raceAppearance.json': cat['raceAppearance.json'].map((e) => (e.id === RACE ? { ...e, tenue: { id: TENUE_DE_RACE } } : e)),
      'garde-robe.json': [
        ...cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, variantesPieces: { [PIECE_CASQUE]: { id: BOURGUIGNOTE } } } : e)),
        { ...gardeRobe, id: TENUE_DE_RACE, kind: 'tenue', label: 'Tenue de race de test', variantesPieces: { [PIECE_CASQUE]: { id: MORION }, [PIECE_CHEMISE]: { id: CHEMISE_DE_RACE } } },
        { ...gardeRobe, id: CHEMISE_DE_RACE, kind: 'variante', label: 'Chemise de race de test', piece: { id: PIECE_CHEMISE } },
        { ...gardeRobe, id: MORION, kind: 'variante', label: 'Morion de test', piece: { id: PIECE_CASQUE } },
        { ...gardeRobe, id: BOURGUIGNOTE, kind: 'variante', label: 'Bourguignote de test', piece: { id: PIECE_CASQUE } },
      ] });
    const casque = objet(OBJET_CASQUE, { kind: 'armor' });
    expect(pieces(heros({ items: [casque] }), varie).map((p) => [p.piece, p.par])).toEqual([[PIECE_CASQUE, OBJET_CASQUE]]);
    expect(pieces(heros({ career: CARRIERE, items: [casque] }), varie).map((p) => [p.piece, p.par]))
      .toEqual([[BOURGUIGNOTE, OBJET_CASQUE], [PIECE_CHEMISE, TENUE], [PIECE_GANTS, TENUE]]);
  });

  it('ne porte pas la pièce d’un objet que masque la tenue de sa carrière, et porte les autres (#6455)', () => {
    const masquee = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, masque: [PIECE_CASQUE] } : e)) });
    const casque = objet(OBJET_CASQUE, { kind: 'armor' });
    expect(pieces(heros({ career: CARRIERE, items: [casque, gants] }), masquee).map((p) => [p.piece, p.par]))
      .toEqual([[PIECE_GANTS, OBJET_GANTS], [PIECE_CHEMISE, TENUE]]);
  });

  it('garde le couvre-chef de la tenue devant un objet de tête dont elle masque la pièce (#6455)', () => {
    const masquee = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE_DE_BASE ? { ...e, masque: [PIECE_CHAPEAU] } : e)) });
    expect(pieces(heros({ career: CARRIERE_DU_CULTE, items: [objet(OBJET_CHAPEAU)] }), masquee).map((p) => [p.piece, p.par]))
      .toEqual([[PIECE_CHEMISE, TENUE_DE_BASE], [PIECE_CAPUCHE, TENUE_DE_BASE], [PIECE_PLUMET, TENUE_DE_BASE]]);
  });

  it('garde le couvre-chef de la tenue devant une armure de tête dont elle masque le casque (#6455)', () => {
    const masquee = catalogueDeTest({ ...livreDe(cat), 'garde-robe.json': cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE_DE_BASE ? { ...e, masque: [PIECE_CASQUE] } : e)) });
    expect(pieces(heros({ career: CARRIERE_DU_CULTE, items: [objet(OBJET_CASQUE, { kind: 'armor' })] }), masquee).map((p) => [p.piece, p.par]))
      .toEqual([[PIECE_CHEMISE, TENUE_DE_BASE], [PIECE_CAPUCHE, TENUE_DE_BASE], [PIECE_PLUMET, TENUE_DE_BASE]]);
  });

  it('dessine les pièces couvrant les localisations de l’armure équipée, avec sa teinte ou celle de son groupe', () => {
    const attendues = [PIECE_VESTE, PIECE_MANCHE].map((piece) => ({ piece, par: armureDeCuir.trappingId, teinte: TEINTE_CUIR }));
    const equipe = heros({ items: [armureDeCuir] });
    expect(pieces(equipe, cat)).toEqual(attendues);
    expect(pieces(heros({ items: [{ ...armureDeCuir, teinte: 'teinte-personnelle' }] }), cat))
      .toEqual(attendues.map((p) => ({ ...p, teinte: 'teinte-personnelle' })));
  });

  it('place la couche supérieure en premier et garde cette couche lorsqu’elles dessinent la même pièce', () => {
    expect(pieces(heros({ items: [armureDeCuir, armureDeMetal] }), cat)).toEqual([
      { piece: PIECE_VESTE, par: armureDeMetal.trappingId, teinte: TEINTE_METAL },
      { piece: PIECE_MANCHE, par: armureDeCuir.trappingId, teinte: TEINTE_CUIR },
    ]);
  });

  describe('les variantes de pièces du Groupe d’armure (#6485)', () => {
    const VESTE_DE_METAL = 'combattant-veste-de-metal' as Id<'gardeRobe', 'variante'>;
    const VESTE_DE_TENUE = 'combattant-veste-de-tenue' as Id<'gardeRobe', 'variante'>;
    const varie = catalogueDeTest({ ...livreDe(cat),
      'weaponGroups.json': [groupeCuir, { ...groupeMetal, variantesPieces: { [PIECE_VESTE]: { id: VESTE_DE_METAL } } }],
      'garde-robe.json': [
        ...cat['garde-robe.json'].map((e) => (e.kind === 'tenue' && e.id === TENUE ? { ...e, variantesPieces: { [PIECE_VESTE]: { id: VESTE_DE_TENUE } } } : e)),
        { ...gardeRobe, id: VESTE_DE_METAL, kind: 'variante', label: 'Veste de métal de test', piece: { id: PIECE_VESTE } },
        { ...gardeRobe, id: VESTE_DE_TENUE, kind: 'variante', label: 'Veste de tenue de test', piece: { id: PIECE_VESTE } },
      ] });
    const nu = combattantDeTest({ creatureId: CREATURE, species: ESPECE_DE_RENDU });

    it('une armure porte chaque pièce sous la variante qu’en nomme son Groupe, armure de statbloc comprise, et la pièce elle-même sans elle', () => {
      expect(pieces(heros({ items: [armureDeMetal] }), varie).map((p) => p.piece)).toEqual([VESTE_DE_METAL]);
      expect(pieces({ ...nu, armour: { ...nu.armour, corps: 3 } }, varie).map((p) => p.piece)).toEqual([VESTE_DE_METAL]);
      expect(pieces(heros({ items: [armureDeCuir] }), varie).map((p) => p.piece)).toEqual([PIECE_VESTE, PIECE_MANCHE]);
    });

    it('la variante qu’en porte la tenue de sa carrière l’emporte sur celle du Groupe', () => {
      expect(pieces(heros({ career: CARRIERE, items: [armureDeMetal] }), varie).filter((p) => p.par === armureDeMetal.trappingId).map((p) => p.piece)).toEqual([VESTE_DE_TENUE]);
    });
  });

  it('montre l’armure de statbloc déclarée portée au palier atteint, à défaut d’armure équipée', () => {
    const nu = combattantDeTest({ creatureId: CREATURE, species: ESPECE_DE_RENDU });
    const c = { ...nu, armour: { ...nu.armour, corps: 3 } };
    expect(pieces(c, cat)).toEqual([{ piece: PIECE_VESTE, par: undefined, teinte: TEINTE_METAL }]);
    expect(pieces({ ...c, appearanceOverride: { armurePortee: false } }, cat)).toEqual([]);
    expect(pieces({ ...c, items: [armureDeCuir] }, cat).map((p) => p.teinte)).toEqual([TEINTE_CUIR, TEINTE_CUIR]);
  });

  it('projette l’armure de trait et l’emblème de la créature sous le catalogue qui les définit', () => {
    const trait = traitArmure;
    const creature = cat['creatures.json'][0];
    const prive = catalogueDeTest({
      ...livreDe(cat),
      'traits.json': [trait],
      'creatures.json': [{ ...creature, appearance: { ...creature.appearance, species: ESPECE_DE_RENDU, embleme: { id: EMBLEME } } }],
    });
    const c = combattantDeTest({
      creatureId: CREATURE, species: ESPECE_DE_RENDU, traits: [{ id: trait.id, parLocalisation: { ...emptyArmour(), corps: 3 }, matiere: 'metal' }],
    });
    expect(pieces(c, prive)).toEqual([{ piece: PIECE_VESTE, par: undefined, teinte: TEINTE_METAL }]);
    expect(porteeDuCombattant(c, prive)!.embleme).toEqual({ id: EMBLEME });
    expect(pieces(c, cat)).toEqual([]);
    expect(porteeDuCombattant(c, cat)!.embleme).toBeUndefined();
  });

  describe('l’armure que décrit le Trait Armure (#6487)', () => {
    const SANS_DECLARATION = 'combattant-creature-sans-declaration';
    const creature = cat['creatures.json'][0];
    const decrit = catalogueDeTest({
      ...livreDe(cat),
      'traits.json': [traitArmure],
      'creatures.json': [creature, { ...creature, id: SANS_DECLARATION, appearance: { species: ESPECE_DE_RENDU } }],
    });
    const cuirasse = (matiere?: MatiereDArmure) => combattantDeTest({
      creatureId: SANS_DECLARATION, species: ESPECE_DE_RENDU,
      traits: [{ id: traitArmure.id, parLocalisation: { ...emptyArmour(), corps: 3 }, ...(matiere ? { matiere } : {}) }],
    });
    const statbloc = [{ piece: PIECE_VESTE, par: undefined, teinte: TEINTE_METAL }];
    const VESTE_DE_METAL = 'combattant-veste-de-metal-decrite' as Id<'gardeRobe', 'variante'>;
    const decritVarie = catalogueDeTest({
      ...livreDe(decrit),
      'weaponGroups.json': [groupeCuir, { ...groupeMetal, variantesPieces: { [PIECE_VESTE]: { id: VESTE_DE_METAL } } }],
      'garde-robe.json': [...decrit['garde-robe.json'], { ...gardeRobe, id: VESTE_DE_METAL, kind: 'variante', label: 'Veste de métal décrite de test', piece: { id: PIECE_VESTE } }],
    });

    it('sans déclaration, porte l’armure de statbloc d’un Trait Armure dont la matière lue n’est pas la peau', () => {
      expect(pieces(cuirasse('metal'), decrit)).toEqual(statbloc);
      expect(pieces(cuirasse('peau'), decrit)).toEqual([]);
      expect(pieces(cuirasse(), decrit)).toEqual([]);
    });

    it('un refus déclaré (`armurePortee: false`) l’emporte sur la matière lue', () => {
      expect(pieces({ ...cuirasse('metal'), appearanceOverride: { armurePortee: false } }, decrit)).toEqual([]);
    });

    it('porte les pièces que le profil de son porteur décrit par le Trait, au Groupe de leur trapping, sauf devant une armure équipée', () => {
      const porteurDeFiche: PorteurDeFiche = { statblock: { type: 'statblock', label: 'Statbloc de test', char: {}, trappings: [{ id: OBJET_PLASTRON, decritLeTraitArmure: true }] } };
      const c = { ...cuirasse('metal'), porteurDeFiche };
      expect(pieces(c, decrit)).toEqual([{ piece: PIECE_VESTE, par: OBJET_PLASTRON, teinte: TEINTE_METAL }]);
      expect(pieces(c, decritVarie).map((p) => p.piece), 'la pièce prend la variante que nomme le Groupe de son trapping').toEqual([VESTE_DE_METAL]);
      expect(pieces({ ...c, items: [armureDeCuir] }, decrit).map((p) => p.par)).toEqual([armureDeCuir.trappingId, armureDeCuir.trappingId]);
    });
  });

  describe('les créatures du Bestiaire cuirassées par leur Trait Armure (#6487)', () => {
    const piecesDe = (ref: string) => porteeDuCombattant(spawnEnemy({ ref }, ref, { x: 0, y: 0 }, sourceDeLaGraine))!.portees.filter((p) => p.cle.champ === 'piece');
    /** Ce que porte sa tenue (`gardeRobe`) n'est pas ce que décrit son Trait. */
    const horsDeSaTenue = (ref: string) => piecesDe(ref).filter((p) => !p.par || entreeDe('trappings', p.par.id, catalogueDuProcessus()));

    it('le chef de guerre du Chaos porte les pièces de chacun des trappings que décrit son Trait, au Groupe de chacun', () => {
      const decrits = entreeDe('creatures', 'guerrier-du-chaos-chef-de-guerre', catalogueDuProcessus())!.trappings.flatMap((r) => ('decritLeTraitArmure' in r ? [r.id] : []));
      const portees = horsDeSaTenue('guerrier-du-chaos-chef-de-guerre');
      expect(decrits).toHaveLength(3);
      expect(portees.map((p) => p.par?.id)).toEqual(decrits);
      const variantesDuGroupe = (id: string): Readonly<Record<string, { id: string } | undefined>> => entreeDe('weaponGroups', entreeDe('trappings', id, catalogueDuProcessus())!.subType?.id, catalogueDuProcessus())?.variantesPieces ?? {};
      expect(portees.map((p) => p.cle.id), 'chaque pièce sous la variante qu’en nomme le Groupe de son trapping')
        .toEqual(portees.map((p) => variantesDuGroupe(p.par!.id)[('racine' in p.cle && p.cle.racine) || p.cle.id]?.id ?? p.cle.id));
    });

    it('les seigneurs de guerre portent l’armure de statbloc de leur Trait Armure de métal', () => {
      const portees = horsDeSaTenue('seigneurs-de-guerre');
      expect(portees.length).toBeGreaterThan(0);
      expect(portees.every((p) => p.par === undefined)).toBe(true);
      expect(portees.some((p) => 'racine' in p.cle && p.cle.racine !== undefined), 'au moins une pièce sous la variante du Groupe de son palier').toBe(true);
    });
  });

  it('résout en palette les couleurs de la race, de la créature puis de l’auteur, et suit la priorité des sexes (#5411)', () => {
    const couleursDeRace = { peau: { id: PEAU }, cheveux: { id: CHEVEUX } };
    const autre = catalogueDeTest({
      ...livreDe(cat),
      'raceAppearance.json': [{ ...entreeDe('raceAppearance', RACE, cat)!, couleurs: couleursDeRace }],
      'creatures.json': [{ ...entreeDe('creatures', CREATURE, cat)!, appearance: { species: ESPECE_DE_RENDU, couleurs: { cheveux: { id: AUTRE_TEINTE } }, sex: 'F' } }],
    });
    const c = combattantDeTest({ creatureId: CREATURE, species: ESPECE_DE_RENDU });
    expect(porteeDuCombattant(c, cat)).toMatchObject({ sex: 'M' });
    expect(porteeDuCombattant(c, cat)).not.toHaveProperty('palette');
    expect(porteeDuCombattant(heros(), autre)!.palette).toEqual({ peau: '#c8a07a', cheveux: '#5a3a24' });
    expect(porteeDuCombattant(c, autre)).toMatchObject({ palette: { peau: '#c8a07a', cheveux: '#20304a' }, sex: 'F' });
    const personnalise = { ...c, appearanceOverride: { couleurs: { peau: { id: AUTRE_TEINTE } }, sex: 'M' as const } };
    expect(porteeDuCombattant(personnalise, autre)).toMatchObject({ palette: { peau: '#20304a', cheveux: '#20304a' }, sex: 'M' });
    expect(porteeDuCombattant({ ...personnalise, appearance: { species: especeDApparence(ESPECE_DE_RENDU), sex: 'F' } }, autre)).toMatchObject({ sex: 'F' });
  });
});

describe('les couleurs tirées (#5415)', () => {
  it('la couleur de la rangée tirée recouvre celle de la race ; la rangée au choix et l’ancienne fiche n’en donnent aucune', () => {
    const RACE_DU_LIVRE = 'combattant-race-du-livre';
    const race = documentDeRaceDeTest(RACE_DU_LIVRE, SOURCE);
    const avecCouleurs = catalogueDeTest({
      ...livreDe(cat),
      'raceAppearance.json': [{ ...entreeDe('raceAppearance', RACE, cat)!, couleurs: { peau: { id: PEAU }, cheveux: { id: CHEVEUX }, yeux: { id: CHEVEUX } } }],
      'races.json': [{
        ...race,
        cheveux: { ...race.cheveux, entries: [{ id: 'noir', label: 'Noir', couleur: { id: AUTRE_TEINTE }, min: 2, max: 20 }] },
        yeux: { ...race.yeux, entries: [{ id: 'au-choix', label: 'Au choix', choixLibre: true, min: 2, max: 10 }, { id: 'vert', label: 'Vert', couleur: { id: PEAU }, min: 11, max: 20 }] },
      }],
    });
    const tire = (hair: string, oeil: string) => heros({ details: { cheveux: { id: hair, colonne: RACE_DU_LIVRE }, yeux: [{ id: oeil, colonne: RACE_DU_LIVRE }] } });
    expect(porteeDuCombattant(tire('noir', 'vert'), avecCouleurs)!.palette).toEqual({ peau: '#c8a07a', cheveux: '#20304a', yeux: '#c8a07a' });
    expect(porteeDuCombattant(tire('noir', 'au-choix'), avecCouleurs)!.palette).toEqual({ peau: '#c8a07a', cheveux: '#20304a', yeux: '#5a3a24' });
    expect(porteeDuCombattant(heros({ details: { cheveux: { label: 'Noir' } } }), avecCouleurs)!.palette).toEqual({ peau: '#c8a07a', cheveux: '#5a3a24', yeux: '#5a3a24' });
  });
});

describe('formeDuCombattant', () => {
  it('porte l’échelle du plan de l’espèce, et le corps de la garde-robe d’une espèce sans base humanoïde (#5410, #6433)', () => {
    const bete = combattantDeTest({ species: ESPECE_BETE });
    expect(formeDuCombattant(bete, cat)).toEqual({ echelle: 0.8, corps: { id: CORPS } });
    expect(porteeDuCombattant(bete, cat)).toBeNull();
    const creature = cat['creatures.json'][0];
    const prive = catalogueDeTest({
      ...livreDe(cat),
      'creatures.json': [{ ...creature, appearance: { species: ESPECE_DE_RENDU, couleurs: { yeux: { id: AUTRE_TEINTE } } } }],
    });
    expect(formeDuCombattant({ ...bete, creatureId: CREATURE }, prive)?.corps).toEqual({
      id: CORPS, palette: { yeux: '#20304a' },
    });
    expect(formeDuCombattant(heros(), cat)).toEqual({ echelle: 1.1 });
    expect(porteeDuCombattant(heros(), cat)).not.toBeNull();
    const omise = combattantDeTest({ species: ESPECE_ANIMALE });
    expect(formeDuCombattant(omise, cat)).toBeNull();
    expect(porteeDuCombattant(omise, cat)).toBeNull();
    expect(formeDuCombattant(combattantDeTest({ species: 'combattant-espece-sans-plan' }), cat)).toBeNull();
  });
});

describe('vehiculeDuCombattant', () => {
  it('ne rend que les coques ou engins définis dans le catalogue et respecte leur taille', () => {
    const c = combattantDeTest({ creatureId: COQUE, footprint: 4 });
    const engin = combattantDeTest({ creatureId: ENGIN, footprint: 2 });
    expect(vehiculeDuCombattant(c, undefined, cat)).toEqual({
      definition: COQUE, empreinte: 4, taille: 'empreinte', cap: 'N', postes: [], ameliorations: [],
    });
    expect(vehiculeDuCombattant(engin, 'SE', cat)).toEqual({
      definition: ENGIN, empreinte: 2, taille: 'reelle', cap: 'SE', postes: [], ameliorations: [],
    });
    expect(vehiculeDuCombattant(combattantDeTest({ creatureId: BILLET }), 'N', cat)).toBeNull();
    expect(vehiculeDuCombattant(combattantDeTest({ creatureId: CREATURE }), 'N', cat)).toBeNull();
    expect(vehiculeDuCombattant(c, 'N', catalogueDeTest({}))).toBeNull();
    expect(porteeDuCombattant(c, cat)).toBeNull();
  });

  it('dessine les postes qui ont un bord et une définition, dans leur ordre, avec leur teinte et la palette d’auteur résolue', () => {
    const poste = (id: string, side?: FireArc): ShipPoste => ({ item: objet(id, { kind: 'distance' }), ...(side && { side }) });
    const teint = poste(ENGIN, 'tribord');
    teint.item.teinte = 'teinte-de-poste';
    const anonyme = { ...poste(ENGIN, 'proue'), item: objet(ENGIN, { trappingId: undefined }) };
    const c = combattantDeTest({
      creatureId: COQUE,
      postes: [teint, poste(ENGIN), anonyme, poste(ENGIN, 'proue'), poste(ENGIN, 'tribord')],
      appearanceOverride: { couleurs: { bois: { id: AUTRE_TEINTE } }, embleme: { id: EMBLEME } },
    });
    expect(vehiculeDuCombattant(c, 'SE', cat)).toMatchObject({
      cap: 'SE', palette: { bois: '#20304a' }, embleme: { id: EMBLEME },
      postes: [
        { definition: ENGIN, bord: 'tribord', teinte: 'teinte-de-poste' },
        { definition: ENGIN, bord: 'proue' },
        { definition: ENGIN, bord: 'tribord' },
      ],
    });
  });

  it('projette les améliorations déclarées de la coque avant celles de l’instance', () => {
    const coque = cat['vehicles.json'][0];
    const prive = catalogueDeTest({
      ...livreDe(cat),
      'vehicles.json': [{ ...coque, ship: { ...coque.ship!, traits: [{ id: TRAIT as Id<'navalTrait'> }, { id: AMELIORATION_INTRINSEQUE }] } }],
      'naval-traits.json': [
        ...cat['naval-traits.json'],
        { ...traitNaval, id: AMELIORATION_INTRINSEQUE, label: 'Amélioration intrinsèque', kind: 'amelioration' },
      ],
    });
    const c = combattantDeTest({
      creatureId: COQUE,
      upgrades: [{ id: AMELIORATION }, { id: TRAIT }, { id: 'combattant-trait-absent' }, { id: AUTRE_AMELIORATION }],
    });
    expect(vehiculeDuCombattant(c, 'N', prive)!.ameliorations).toEqual([AMELIORATION_INTRINSEQUE, AMELIORATION, AUTRE_AMELIORATION]);
    expect(vehiculeDuCombattant(c, 'N', cat)!.ameliorations).toEqual([AMELIORATION, AUTRE_AMELIORATION]);
    const autre = catalogueDeTest({ ...livreDe(cat), 'naval-traits.json': [] });
    expect(vehiculeDuCombattant(c, 'N', autre)!.ameliorations).toEqual([]);
  });
});
