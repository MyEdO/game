/** La valeur d'un combattant (`valeurDuCombattant`) : la Puissance de son profil nu, chaque branche de son porteur, les
 *  PX investis au-delà de ce profil et son équipement en couronnes. Tout le catalogue est de fixture ; le prix d'un point
 *  de Puissance vaut 1. ADE II 08 l.34-46 ; MyEdO/game#6552 */
import { describe, expect, it } from 'vitest';
import { valeurDuCombattant } from './valeurDuCombattant';
import { spawnEnemy, statblockDeLaCreature } from './monde/spawn';
import { LIVRE_DES_ASSISES, LIVRE_DU_CONVIVE } from './monde/seatingCatalogue.testkit';
import { LIVRE_DU_PERSONNAGE } from './monde/sceneCatalogue.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { CAT_DE_SORTS, TALENT_MINEUR } from '../engine/grimoireCatalogue.testkit';
import { combattantDeTest, profilDeTest } from '../engine/combattantDeTest.testkit';
import { prixDeLAugmentation, prixDuTalent } from '../engine/advancement';
import type { PorteurDeFiche } from '../engine/statblock';
import type { FicheDeHerosEcrite } from '../data/schemas/grammaire/ficheDeHeros';
import type { CreatureData } from '../data';
import type { OptionalSwap } from '../engine/statEntry';

const source = { book: 'livre-de-base', page: 1 } as const;
const VIDE = catalogueDeTest({});
type Aspect = NonNullable<LivreDeTest['mass-battle.json']>['mightModifiers'][number];
type Trait = NonNullable<LivreDeTest['traits.json']>[number];

const MELEE = idDeFixtureSousCatalogue('skill', 'melee-de-test', undefined, VIDE);
const BESTIAL = idDeFixtureSousCatalogue('trait', 'bestial-de-test', undefined, VIDE);
const BATON = idDeFixtureSousCatalogue('trapping', 'baton-de-test', undefined, VIDE);
const PLASTRON = idDeFixtureSousCatalogue('trapping', 'plastron-de-test', undefined, VIDE);
const CLASSE = idDeFixtureSousCatalogue('classe', 'classe-de-test', undefined, VIDE);
const CARRIERES = ['carriere-a-de-test', 'carriere-b-de-test'].map((id) => idDeFixtureSousCatalogue('career', id, undefined, VIDE));
const ESPECE = LIVRE_DU_CONVIVE['species.json'][0].id;
const PETIT = idDeFixtureSousCatalogue('talent', 'petit-de-test', undefined, VIDE);
const ESPECE_PETITE = idDeFixtureSousCatalogue('species', 'espece-petite-de-test', undefined, VIDE);

const cible = { who: 'target' } as const;
const aspect = (id: string, mod: number, si: Aspect['si']): Aspect =>
  ({ id, label: id, mod, example: id, source, si, provenanceDuSi: { maison: 'fixture' } });
const ASPECTS: Aspect[] = [
  aspect('veteran', 10, { kind: 'any', of: [
    { kind: 'compare', subject: { ...cible, skill: { id: MELEE } }, op: '>=', value: 45 },
    { kind: 'all', of: [{ kind: 'has', who: 'target', what: 'trait', ref: { id: 'a-distance' } }, { kind: 'compare', subject: { ...cible, characteristic: 'capacite-de-tir' }, op: '>=', value: 45 }] },
  ] }),
  aspect('elite', 20, { kind: 'compare', subject: { ...cible, skill: { id: MELEE } }, op: '>=', value: 60 }),
  aspect('grande', 10, { kind: 'compare', subject: { ...cible, field: 'size' }, op: '==', value: 4 }),
  aspect('petite', -10, { kind: 'compare', subject: { ...cible, field: 'size' }, op: '<=', value: 2 }),
  aspect('pretre', 10, { kind: 'has', who: 'target', what: 'talent', ref: { id: 'beni' } }),
  aspect('bien-equipee', 10, { kind: 'any', of: [
    { kind: 'compare', subject: { ...cible, trait: { id: 'armure' } }, op: '>=', value: 3 },
    { kind: 'compare', subject: { ...cible, trait: { id: 'arme' } }, op: '>=', value: 10 },
  ] }),
];

const trait = (id: Trait['id'], o: Partial<Trait> = {}): Trait => ({ id, type: 'traits', label: id, source, ...o });

const PROFIL = { M: 4, B: 12, ...profilDeTest() };
const creature = (id: string, o: Partial<Omit<CreatureData, 'id'>> = {}): CreatureData => ({
  id: id as CreatureData['id'], type: 'creatures', label: id, title: null, folder: null, char: PROFIL, traits: [], optionals: [], skills: [], talents: [],
  trappings: [], spells: [], source, appearance: LIVRE_DU_PERSONNAGE['creatures.json'][0].appearance, ...o,
});
const SWAP: OptionalSwap = { note: 'swap', label: 'Swap de test', remove: [BESTIAL], grant: [{ characteristic: 'sociabilite', value: 15 }, { id: MELEE, value: 50 }], size: 'grande' };

const cat = catalogueDeTest({
  ...livreDe(CAT_DE_SORTS),
  ...LIVRE_DU_CONVIVE,
  'species.json': [...LIVRE_DU_CONVIVE['species.json'], { ...LIVRE_DU_CONVIVE['species.json'][0], id: ESPECE_PETITE, talents: [{ id: PETIT }] }],
  'talents.json': [...livreDe(CAT_DE_SORTS)['talents.json'] ?? [], { id: PETIT, type: 'talents', label: 'Petit de test', max: 1, test: null, specs: [], source, size: 'petite' }],
  'planDeBestiaire.json': LIVRE_DU_PERSONNAGE['planDeBestiaire.json'],
  'encumbranceTiers.json': LIVRE_DU_PERSONNAGE['encumbranceTiers.json'],
  'reglesOptionnelles.json': [
    ...livreDe(CAT_DE_SORTS)['reglesOptionnelles.json'] ?? [],
    { type: 'reglesOptionnelles', id: 'valeur-px-par-point-de-puissance', label: 'PX par point de Puissance', ref: 'ADE II 08 l.34', group: 'Combat', kind: 'param', default: 1, min: 1, max: 100, maison: 'fixture' },
  ],
  'mass-battle.json': { id: 'mass-battle', type: 'mass-battle', label: 'Bataille de test', powerEstimate: [], mightModifiers: ASPECTS, warMachines: [], structures: [], hazards: { die: { n: 1, sides: 10 }, entries: [] } },
  'advancementCosts.json': [{ id: 'adv-de-test', type: 'advancementCosts', label: 'Tout rang', min: 0, max: 100, coutCarac: 25, coutCompetence: 10, source }],
  'skills.json': [{ id: MELEE, type: 'skills', label: 'Mêlée de test', characteristic: 'capacite-de-combat', acces: 'avancee', specs: [], source }],
  'traits.json': [
    trait('arme', { indice: { label: 'Indice' }, specsSource: 'weaponsMelee', specsOpen: true, attaque: true, bfInclus: true }),
    trait('armure', { indice: { label: 'Indice' }, specsOpen: true, parLocalisation: true }),
    trait('taille', { specsSource: 'sizes' }),
    trait('a-distance', { indice: { label: 'Indice' }, range: true, specsSource: 'weaponsRanged', specsOpen: true, capabilities: { naturalWeapon: { ranged: true } }, attaque: true }),
    trait(BESTIAL),
  ],
  'trappings.json': [
    ...LIVRE_DES_ASSISES['trappings.json'].filter((o) => o.id === 'mains-nues'),
    { id: 'bourse', type: 'trappings', label: 'Bourse de test', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source, container: { capacity: 1 } },
    { id: BATON, type: 'trappings', label: 'Bâton de test', categorie: 'melee', subType: null, availability: null, qualities: [], price: { gold: 2, silver: 0, brass: 0 }, source, damage: { plusBF: true, flat: 4 } },
    { id: PLASTRON, type: 'trappings', label: 'Plastron de test', categorie: 'armor', subType: null, availability: null, qualities: [], price: { gold: 5, silver: 0, brass: 0 }, source, loc: 'Corps', pa: 2 },
  ],
  'creatures.json': [
    creature('profil-de-test', { optionals: [{ id: 'taille', arg: 'grande' }] }),
    creature('elite-de-test', { skills: [{ id: MELEE, value: 60 }] }),
    creature('pretre-de-test', { talents: [{ id: 'beni', spec: 'sigmar' }] }),
    creature('tireur-de-test', { char: { ...PROFIL, 'capacite-de-tir': 45 }, traits: [{ id: 'a-distance', value: 8 }] }),
    creature('vise-de-test', { char: { ...PROFIL, 'capacite-de-combat': 45, 'capacite-de-tir': 45 } }),
    creature('arme-nue-de-test', { traits: [{ id: 'arme', value: 10 }] }),
    creature('arme-tenue-de-test', { traits: [{ id: 'arme', value: 10, arg: BATON }], trappings: [{ id: BATON }] }),
    creature('cuirasse-de-test', { traits: [{ id: 'armure', value: 3 }] }),
    creature('peau-de-test', { traits: [{ id: 'armure', value: 3, matiere: 'peau' }] }),
    creature('loup-de-test', { traits: [{ id: BESTIAL }], optionals: [SWAP] }),
  ],
  'classes.json': [{ id: CLASSE, type: 'classes', label: 'Classe de test', desc: 'Classe de test.', source, trappings: [] }],
  'careers.json': [
    ...LIVRE_DU_CONVIVE['careers.json'],
    ...CARRIERES.map((id) => ({ id, type: 'careers' as const, label: id, desc: 'Carrière de test.', class: { id: CLASSE }, source })),
  ],
  'careerLevels.json': [
    ...LIVRE_DU_CONVIVE['careerLevels.json'],
    ...([[CARRIERES[0], 1], [CARRIERES[0], 2], [CARRIERES[1], 1]] as const).map(([career, level]) => ({
      id: `${career}-${level}`, type: 'careerLevels' as const, label: `${career} ${level}`, career: { id: career }, level,
      skills: [], talents: [], trappings: [], characteristics: level === 1 ? ['capacite-de-combat' as const] : [], status: { tier: 'bronze' as const, standing: 1 }, source,
    })),
  ],
});

type Options = Parameters<typeof spawnEnemy>[3];
const pnj = (porteur: PorteurDeFiche, extras?: Options) => spawnEnemy(porteur, 'pnj', undefined, extras, cat);
const valeurDe = (porteur: PorteurDeFiche, extras?: Options): number | undefined => valeurDuCombattant(pnj(porteur, extras), cat);
/** Les PX d'Augmentations de Caractéristique de `n` points, de 0 à `n`. */
const pxDeCaracteristique = (n: number) => Array.from({ length: n }, (_, rang) => prixDeLAugmentation({}, 'caracteristique', rang, cat)!).reduce((a, b) => a + b, 0);

const fiche = (o: Partial<FicheDeHerosEcrite> = {}): FicheDeHerosEcrite => ({
  species: { id: ESPECE }, carrieres: { [CARRIERES[0]]: 1 }, initiales: profilDeTest(),
  charAdvances: {}, skills: [], talents: [], trappings: [], spells: [], fate: 0, resilience: 0, ...o,
});

describe('valeurDuCombattant — le profil nu de chaque porteur', () => {
  it('bestiaire : le Facultatif que l’auteur a posé reste au profil nu', () => {
    expect(valeurDe({ ref: 'profil-de-test' })).toBe(30);
    expect(valeurDe({ ref: 'profil-de-test' }, { optionals: [{ id: 'taille', arg: 'grande' }] })).toBe(40);
  });

  it('preset : son profil, et l’ajustement qu’il porte', () => {
    const preset = { ...creature('elite-de-test', { skills: [{ id: MELEE, value: 60 }] }), ajustement: 5, provenanceDeLAjustement: { maison: 'fixture' } };
    expect(valeurDe({ presetCreature: preset, presetId: 'preset-de-test' })).toBe(65);
  });

  it('statbloc : son propre profil nu, sans PX investis', () => {
    expect(valeurDe({ statblock: statblockDeLaCreature(creature('elite-de-test', { skills: [{ id: MELEE, value: 60 }] }), 'pnj', cat) })).toBe(60);
  });

  it('héros : sa Taille est celle de son espèce, pas celle de ses Talents', () => {
    expect(valeurDe({ heros: fiche({ species: { id: ESPECE_PETITE } }) })).toBe(20);
    const petit = pnj({ heros: fiche({ talents: [{ id: PETIT }] }) });
    expect(petit.size).toBe('petite');
    expect(valeurDuCombattant(petit, cat)! - 30).toBe(prixDuTalent(petit, 0));
  });

  it('véhicule et engin : pas de valeur', () => {
    expect(valeurDuCombattant(combattantDeTest({ porteurDeFiche: { vehicule: 'vehicule-de-test' } }), cat)).toBeUndefined();
    expect(valeurDuCombattant(combattantDeTest({ porteurDeFiche: { engin: 'engin-de-test' } }), cat)).toBeUndefined();
  });
});

describe('valeurDuCombattant — les options de l’auteur sont du profil nu', () => {
  it('le tirage des Caractéristiques ne change pas les PX investis', () => {
    const augmente = { charAdvances: { 'capacite-de-combat': 10 } };
    const tire = pnj({ ref: 'profil-de-test' }, { ...augmente, randomChars: true, graineDuTirage: 7 });
    expect(tire.characteristics).not.toEqual(pnj({ ref: 'profil-de-test' }, augmente).characteristics);
    expect(valeurDuCombattant(tire, cat)).toBe(30 + pxDeCaracteristique(10));
  });

  it('la note « swap » porte sa Taille, ses bonus et sa Compétence au profil nu, sans PX', () => {
    expect(valeurDe({ ref: 'loup-de-test' })).toBe(30);
    expect(valeurDe({ ref: 'loup-de-test' }, { optionals: [SWAP] })).toBe(30 + 10 + 10);
  });
});

describe('valeurDuCombattant — aspects du profil nu', () => {
  it('une Augmentation payée ne déclenche aucun aspect : elle se compte en PX', () => {
    expect(valeurDe({ ref: 'profil-de-test' }, { charAdvances: { 'capacite-de-combat': 20 } })).toBe(30 + pxDeCaracteristique(20));
  });

  it('les Augmentations du parcours de carrière se comptent en PX (EDO 11 l.19)', () => {
    expect(valeurDe({ ref: 'profil-de-test', parcours: { carrieres: { [CARRIERES[1]]: 1 } } })).toBe(30 + pxDeCaracteristique(5));
  });

  it('vétéran et élite se cumulent', () => {
    expect(valeurDe({ ref: 'elite-de-test' })).toBe(60);
  });

  it('le tireur à Trait À distance est vétéran par sa CT ; sans Trait ni Compétence possédée, non', () => {
    expect(valeurDe({ ref: 'tireur-de-test' })).toBe(40);
    expect(valeurDe({ ref: 'vise-de-test' })).toBe(30);
  });

  it('un prêtre se lit par son Talent Béni', () => {
    expect(valeurDe({ ref: 'pretre-de-test' })).toBe(40);
  });

  it('l’arme du Trait compte à l’aspect, l’arme tenue en couronnes, jamais les deux', () => {
    expect(valeurDe({ ref: 'arme-nue-de-test' })).toBe(40);
    expect(valeurDe({ ref: 'arme-tenue-de-test' })).toBe(30 + 2);
  });

  it('l’armure portée hors dotation du profil rogne le Trait Armure du profil nu', () => {
    expect(valeurDe({ ref: 'cuirasse-de-test' })).toBe(40);
    expect(valeurDe({ ref: 'cuirasse-de-test' }, { inventaire: { [PLASTRON]: true } })).toBe(30 + 5);
  });

  it('la peau épaisse reste devant une armure portée (LDB 85 l.39)', () => {
    expect(valeurDe({ ref: 'peau-de-test' }, { inventaire: { [PLASTRON]: true } })).toBe(40 + 5);
  });

  it('la Bourse ne compte pas à l’équipement', () => {
    const c = pnj({ heros: fiche() });
    expect(c.items!.some((i) => i.money !== undefined)).toBe(true);
    expect(valeurDuCombattant(c, cat)).toBe(30);
  });
});

describe('valeurDuCombattant — PX investis', () => {
  it('Talents, sorts dans leur ordre d’achat, passages de Niveau et changement de carrière', () => {
    const lanceur = fiche({
      carrieres: { [CARRIERES[0]]: 2, [CARRIERES[1]]: 1 },
      talents: [{ id: TALENT_MINEUR, times: 1 }],
      spells: ['alerte', 'bruits', 'choc', 'conservation'],
    });
    // Magie mineure 100 ; trois sorts inclus au BFM 3, le quatrième 50 ; un passage 100 ; un changement 100.
    expect(valeurDe({ heros: lanceur })).toBe(30 + 100 + 50 + 100 + 100);
  });
});
