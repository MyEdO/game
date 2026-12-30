/**
 * Les raffinements croisés de la grammaire et des defs se jugent contre le catalogue passé (#5070, `catalogueLu`) : le
 * trait octroyé (`grantTrait`) et sa Cible tirée, la Cible d'un état psy posé (`beginPsych`), le Trait posé, la Cible
 * d'individu d'une péripétie de route (`refuserLesIndividus`), la prose
 * d'un livre extrait, l'apparence d'un objet, les jeux de races (`especes-aleatoires.json`), l'enjeu d'un dataset
 * (`catalogStakeSchema`), le billet d'une route (`mapRouteSchema`), les règles d'un preset de personnage
 * (`compositionSchema`) et la collision d'un id narratif (`collisionneAvecLeGlobal`).
 * Fixtures : des traits, des états psy, un Groupe, un livre, un objet et son apparence, une forme, sa variante et leurs objets, un Tableau des Obsessions, des
 * espèces, des enjeux, une manœuvre, une Activité, une météo, des véhicules, une garde-robe, une règle optionnelle et une créature DÉCLARÉS par la suite, seuls au catalogue (`catalogueDeTest`).
 */
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { catalogueDeTest, documentDeRaceDeTest, type LivreDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { idDeFixture } from './idDeFixture.testkit';
import { CHAR_KEYS } from '../engine/types';
import { parserSousCatalogue, renvoiSousCatalogue } from './schemas/catalogue/references';
import { catalogStakeSchema } from './schemas/grammaire/mecanique/tests';
import { gameOpSchema, mecaniqueDe } from './schemas/grammaire/mecanique/declarationsRecursives';
import { fichiersLisantLeCatalogue, validateDataset } from './schemas/validate';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { refMorte } from './schemas/grammaire/lectures-d-ids';
import { traitInstanceSchema } from './schemas/grammaire/reference';
import { mapRouteSchema, routePerilSchema } from './schemas/defs-scenes/worldmap';
import { compositionSchema } from './schemas/defs/personnages/presets-de-personnage';
import { narratifSchema } from './schemas/defs-scenes/narratif';
import { emptyNarratif } from '../noyau/monde/campaignNarratif';
import { proseAdressable, refineProse } from './schemas/grammaire/prose';
import { apparencesDObjetsSchema, OBJETS_DU_PROJET } from './schemas/grammaire/valeurs/objets';
import { ouvrirPortees } from './schemas/grammaire/collection-cle';
import { nommerChamps } from './schemas/grammaire/meta';
import { metaNarratif } from './schemas/defs-scenes/narratif';
import { tableTotale } from '../lib/tableTotale';

const ID_DU_LIVRE = 'livre-extrait-de-test';
const LIVRE = idDeFixture('book', ID_DU_LIVRE);
const SOURCE = { book: LIVRE, page: 1 };
const TRAIT = 'trait-lanceur-du-livre-de-test';
const TRAIT_A_CIBLE_TIREE = 'trait-a-cible-tiree-du-livre-de-test';
const PSY = 'psy-a-cible-du-livre-de-test';
const PSY_AMOUR = 'psy-amour-du-livre-de-test';
const PSY_D_AMOUR = 'psy-d-amour-du-livre-de-test';
const TRAIT_DE_L_AMOUR_DU_LIVRE = 'trait-de-l-amour-du-livre-de-test';
const GROUPE = 'groupe-du-livre-de-test';
const ESPECE = 'gnomes-du-livre-de-test';
const ESPECE_OUVERTE = 'humains-du-livre-de-test';
const TRAIT_D_AMOUR = 'amour-du-livre-de-test';
const TRAIT_A_DISTANCE = 'a-distance-du-livre-de-test';
const TRAIT_DE_MUTATION = 'mutation-du-livre-de-test';
const OBJET = 'objet-du-livre-de-test';
const APPARENCE = 'apparence-du-livre-de-test';
const GROUPE_TIRE = idDeFixture('groupe', 'groupe-tire-du-livre-de-test');
const REGLE = 'regle-du-livre-de-test';

/** Les champs d'une espèce que les jeux de races ne lisent pas. */
const PROFIL_D_ESPECE = { refCareer: { id: 'humain' as const }, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, baseChar: tableTotale(CHAR_KEYS, () => 0), skills: [], talents: [], grantGroups: [], source: SOURCE };
/** Les races des deux espèces. */
const RACES = ['humain', 'gnome'].map((race) => documentDeRaceDeTest(race, SOURCE));
/** Une espèce ouverte (humaine) et une espèce gnome gardée par la règle du livre de test. */
const ESPECES: LivreDeTest['species.json'] = [
  { ...PROFIL_D_ESPECE, id: ESPECE_OUVERTE, type: 'species', label: 'Humains du livre de test', refChar: { id: 'humain' } },
  { ...PROFIL_D_ESPECE, id: ESPECE, type: 'species', label: 'Gnomes du livre de test', refChar: { id: 'gnome' }, gatedByRule: { id: idDeFixture('regleOptionnelle', REGLE) } },
];
/** Les Tableaux des Races aléatoires des deux jeux de races atteignables : sans la règle, et avec. */
const TABLEAUX_DES_RACES = [
  { id: 'races-du-livre-de-test', type: 'especes-aleatoires', label: 'Races', die: { n: 1, sides: 100 }, source: SOURCE, entries: [{ id: ESPECE_OUVERTE, min: 1, max: 100 }] },
  { id: 'races-gnome-du-livre-de-test', type: 'especes-aleatoires', label: 'Races avec le Gnome', die: { n: 1, sides: 100 }, source: SOURCE, entries: [{ id: ESPECE_OUVERTE, min: 1, max: 99 }, { id: ESPECE, min: 100, max: 100 }] },
];

const LIVRES: LivreDeTest['books.json'] = [{ id: ID_DU_LIVRE, type: 'books', label: 'Livre extrait de test', abbr: 'LDT', dir: 'Source/livre-de-test', langue: null, folder: null }];

const CAT = catalogueDeTest({
  'traits.json': [
    { id: TRAIT, type: 'traits', label: 'Lanceur du livre', capabilities: { spellcaster: true }, source: SOURCE },
    { id: TRAIT_A_CIBLE_TIREE, type: 'traits', label: 'Trait à Cible tirée', specsSource: 'ciblesPsy', source: SOURCE },
    { id: TRAIT_D_AMOUR, type: 'traits', label: 'Amour du livre de test', specsSource: 'ciblesPsy', capabilities: { psychType: idDeFixture('psychology', PSY_AMOUR) }, source: SOURCE },
    { id: TRAIT_DE_L_AMOUR_DU_LIVRE, type: 'traits', label: 'Trait de l’Amour du livre', specsSource: 'ciblesPsy', capabilities: { psychType: idDeFixture('psychology', PSY_D_AMOUR) }, source: SOURCE },
    { id: TRAIT_A_DISTANCE, type: 'traits', label: 'À distance du livre de test', specsSource: 'weaponsRanged', source: SOURCE },
    { id: TRAIT_DE_MUTATION, type: 'traits', label: 'Mutation du livre de test', capabilities: { mutationAtSpawn: 'physique' }, source: SOURCE },
  ],
  'psychology.json': [
    { id: PSY, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Haine du livre', targets: ['groupe'], source: SOURCE },
    { id: PSY_AMOUR, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Amour', targets: ['individu'], source: SOURCE },
    { id: PSY_D_AMOUR, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Amour du livre', targets: ['individu'], source: SOURCE },
  ],
  'groups.json': [{ id: GROUPE, type: 'groups', label: 'Groupe du livre de test' }],
  'species.json': ESPECES,
  'races.json': RACES,
  'books.json': LIVRES,
  'trappings.json': [{ id: OBJET, type: 'trappings', label: 'Objet du livre de test', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE }],
  'apparences.json': [{ id: APPARENCE, type: 'apparences', label: 'Apparence du livre de test' }],
  'obsessions.json': { id: 'obsessions', type: 'obsessions', label: 'Obsessions', die: { n: 1, sides: 10 }, source: SOURCE, entries: [{ id: GROUPE_TIRE, min: 1, max: 10 }] },
  'reglesOptionnelles.json': [],
});
const CAT_AVEC_LA_REGLE = catalogueDeTest({
  'books.json': LIVRES,
  'species.json': ESPECES,
  'races.json': RACES,
  'reglesOptionnelles.json': [{ id: REGLE, type: 'reglesOptionnelles', label: 'Règle du livre de test', citation: 'LDT 1', group: 'Test', kind: 'flag', default: false, source: SOURCE }],
});

const messages = (schema: z.ZodType, op: unknown, cat = CAT) => parserSousCatalogue(schema, op, cat).error?.issues.map((i) => i.message) ?? [];
/** La famille où le choix d'un Trait octroyé est admis (`grantTrait.choix`, celle des rangées de `defs/regles/tables.ts`). */
const opAChoix = mecaniqueDe({ 'grantTrait.choix': 'admis' }).gameOp;

describe('le trait octroyé (`grantTrait`) se lit dans le catalogue passé', () => {
  it('le choix d’un trait de lanceur de sorts du seul catalogue est admis', () => {
    expect(messages(opAChoix, { op: 'grantTrait', trait: { id: TRAIT }, choix: true })).toEqual([]);
  });
});

describe('la Cible tirée d’un trait octroyé (`grantTrait.cible`) se lit dans les rangées du catalogue passé', () => {
  it('une rangée du seul catalogue qui tire un Groupe hors des spécialisations du Trait est refusée', () => {
    expect(messages(gameOpSchema, { op: 'grantTrait', trait: { id: TRAIT_A_CIBLE_TIREE }, target: { pick: 1, table: { id: 'obsessions' } } })).toContain(
      `GameOp « grantTrait » : Trait « ${TRAIT_A_CIBLE_TIREE} » : la table de Cibles « obsessions » tire un Groupe absent du catalogue de spécialisations de ce Trait (« ${GROUPE_TIRE} »…).`,
    );
  });

  it('les documents qui octroient un Trait à Cible tirée lisent le Tableau des Obsessions (`catalogueLu`)', () => {
    expect(fichiersLisantLeCatalogue('obsessions.json', (cle) => renvoiSousCatalogue(cle, catalogueDuProcessus()), catalogueDuProcessus())).toContain('mutations.json');
  });
});

describe('le Trait posé (`traitInstanceSchema`) se lit dans le catalogue passé', () => {
  it('un Trait psy refuse la variante de Cible d’un Groupe du seul catalogue que son type n’admet pas', () => {
    expect(messages(traitInstanceSchema, { id: TRAIT_D_AMOUR, arg: GROUPE })).toContain(`Trait « ${TRAIT_D_AMOUR} » : Amour ne vise pas un Groupe (« ${GROUPE} »).`);
  });

  it('le refus de variante de Cible nomme l’état psy du seul catalogue par son libellé', () => {
    expect(messages(traitInstanceSchema, { id: TRAIT_DE_L_AMOUR_DU_LIVRE, arg: GROUPE })).toContain(`Trait « ${TRAIT_DE_L_AMOUR_DU_LIVRE} » : Amour du livre ne vise pas un Groupe (« ${GROUPE} »).`);
  });

  it('un Trait psy du seul catalogue refuse, hors d’une scène, la Cible d’un individu', () => {
    expect(messages(traitInstanceSchema, { id: TRAIT_D_AMOUR, arg: '@pnj' })).toContain(`Trait « ${TRAIT_D_AMOUR} » : « @pnj » désigne une personne de la scène ; hors d'une scène, sa Cible est un Groupe.`);
  });

  it('un Trait à distance du seul catalogue refuse l’Allonge de son profil d’arme', () => {
    expect(messages(traitInstanceSchema, { id: TRAIT_A_DISTANCE, profilDArme: { reach: 'Longue' } })).toContain('L’Allonge se pose sur un profil de mêlée.');
  });

  it('l’alignement d’une pose ne s’admet que sur un Trait qui tire ses mutations (EDOC 084 l.7 ; TT 10 l.153)', () => {
    expect(messages(traitInstanceSchema, { id: TRAIT_DE_MUTATION, value: 2, align: 'khorne' })).toEqual([]);
    expect(messages(traitInstanceSchema, { id: TRAIT_A_DISTANCE, align: 'khorne' })).toContain(`Trait « ${TRAIT_A_DISTANCE} » : sa def ne déclare pas « mutationAtSpawn » — « align » ne s'y pose pas.`);
  });
});

describe('la forme d’un Trait d’arme (`traitInstanceSchema.shape`) se lit dans le catalogue passé (#5409)', () => {
  const TRAIT_D_ARME = 'arme-du-livre-de-test';
  const ARME = 'arme-du-catalogue-du-livre-de-test';
  const RACINE = 'forme-d-arme-du-livre-de-test';
  const VARIANTE = 'variante-d-arme-du-livre-de-test';
  const CAT_DES_ARMES = catalogueDeTest({
    'books.json': LIVRES,
    'traits.json': [
      { id: TRAIT_D_ARME, type: 'traits', label: 'Arme du livre de test', specsSource: 'weaponsMelee', specsOpen: true, source: SOURCE },
      { id: TRAIT, type: 'traits', label: 'Lanceur du livre', capabilities: { spellcaster: true }, source: SOURCE },
    ],
    'apparences.json': [
      { id: RACINE, type: 'apparences', label: 'Forme d’arme du livre de test' },
      { id: VARIANTE, type: 'apparences', label: 'Variante d’arme du livre de test', shape: { id: idDeFixture('apparence', RACINE) } },
    ],
    'trappings.json': [{ id: ARME, type: 'trappings', label: 'Arme du catalogue du livre de test', accord: 'feminin', categorie: 'melee', subType: null, availability: null, qualities: [], price: null, source: SOURCE }],
  });
  const shape = { id: RACINE };
  const refus = (trait: object) => messages(traitInstanceSchema, trait, CAT_DES_ARMES);

  it('l’arme générique d’un Trait d’arme du seul catalogue admet une forme racine, son arme libre aussi', () => {
    expect(refus({ id: TRAIT_D_ARME, value: 7, shape })).toEqual([]);
    expect(refus({ id: TRAIT_D_ARME, arg: 'Arme libre', value: 7, shape })).toEqual([]);
  });

  it('refuse la forme d’un Trait qui ne définit pas d’arme, d’une attaque naturelle, d’un objet du catalogue', () => {
    expect(refus({ id: TRAIT, shape })).toContain(`Trait « ${TRAIT} » : Ce Trait ne définit pas d’arme.`);
    expect(refus({ id: TRAIT_D_ARME, arg: 'Griffes', natural: true, shape })).toContain(`Trait « ${TRAIT_D_ARME} » : Une attaque naturelle ne porte pas de forme.`);
    expect(refus({ id: TRAIT_D_ARME, arg: ARME, value: 7, shape })).toContain(`Trait « ${TRAIT_D_ARME} » : « ${ARME} » est un objet du catalogue : sa forme est la sienne.`);
  });

  it('refuse une variante, qui n’est pas une forme racine', () => {
    expect(refus({ id: TRAIT_D_ARME, value: 7, shape: { id: VARIANTE } })).not.toEqual([]);
  });
});

describe('la Cible d’individu d’une péripétie de route (`refuserLesIndividus`) se lit dans le catalogue passé', () => {
  /** L'entrée minimale qui fait de l'`arg` d'un Trait une Cible psy, sa `specsSource`, et les champs qu'exige son type. */
  const TRAIT_A_CIBLE = 'trait-a-cible-du-livre-de-test';
  const CAT_AU_TRAIT_A_CIBLE = catalogueDeTest({ 'traits.json': [{ id: TRAIT_A_CIBLE, type: 'traits', label: 'Trait à Cible', specsSource: 'ciblesPsy', source: SOURCE }] });
  const peril = { label: 'Péril', chance: 10, effects: [{ type: 'givePossession', nature: 'bete', possession: { custom: { type: 'statblock', label: 'Chien', char: {}, traits: [{ id: TRAIT_A_CIBLE, arg: '@p' }] } } }] };

  it('un statbloc qui nomme un individu par un Trait à Cible du seul catalogue est refusé', () => {
    expect(messages(routePerilSchema, peril, CAT_AU_TRAIT_A_CIBLE)).toContain('Cible psy « p » : une péripétie de route n\'a pas de personnages de scène, sa Cible est un Groupe.');
  });
});

describe('la prose d’un livre extrait (`refineProse`) se lit dans le registre du catalogue passé', () => {
  it('un texte recopié d’un livre extrait du seul catalogue est refusé', () => {
    expect(messages(z.looseObject({}).check(refineProse({ type: 'projet', exigeProse: false })), { desc: 'Texte.', source: { book: LIVRE } })).toContain(
      'texte recopié d’un livre extrait : adresse le passage au lieu de le recopier.',
    );
  });

  it('un passage adressé à un livre extrait du seul catalogue est résoluble sous lui, introuvable hors de lui', () => {
    const schema = proseAdressable(z.strictObject({ id: z.string() }), { type: 'projet', exigeProse: false });
    const valeur = { id: 'a', descRef: { book: LIVRE, ch: '01', parts: [{ kind: 'blocs', sec: 's', secOcc: 1, b0: 1, b1: 1, sum: '0123456789abcdef' }] } };
    const introuvable = `passage introuvable : le livre « ${LIVRE} » n’est pas extrait.`;
    expect(messages(schema, valeur)).not.toContain(introuvable);
    expect(parserSousCatalogue(schema, valeur, catalogueDuProcessus()).error?.issues.map((i) => i.message)).toContain(introuvable);
  });
});

describe('l’apparence d’un objet se lit dans le catalogue passé', () => {
  const refus = `L’objet « ${OBJET} » n’admet pas l’apparence « ${APPARENCE} ».`;
  it('un objet donné du seul catalogue refuse une apparence qu’il n’admet pas', () => {
    expect(messages(gameOpSchema, { op: 'giveTrapping', objet: { id: OBJET }, appearance: { id: APPARENCE } })).toContain(`GameOp « giveTrapping » : ${refus}`);
  });

  it('une apparence par objet porté, sur un objet du seul catalogue, refuse une apparence qu’il n’admet pas', () => {
    expect(messages(apparencesDObjetsSchema, { [OBJET]: { id: APPARENCE } })).toContain(refus);
  });

  const RACINE = 'racine-du-livre-de-test';
  const VARIANTE = 'variante-du-livre-de-test';
  const OBJET_A_FORME = 'objet-a-forme-du-livre-de-test';
  const objetDeLaRacine = (id: string): NonNullable<LivreDeTest['trappings.json']>[number] => ({ id, type: 'trappings', label: 'Objet à forme du livre de test', accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, source: SOURCE, shape: { id: idDeFixture('apparence', RACINE) } });
  /** Une racine et sa variante du seul catalogue, et un objet dont la forme est la racine. */
  const CAT_DES_FORMES = catalogueDeTest({
    'books.json': LIVRES,
    'apparences.json': [
      { id: RACINE, type: 'apparences', label: 'Racine du livre de test' },
      { id: VARIANTE, type: 'apparences', label: 'Variante du livre de test', shape: { id: idDeFixture('apparence', RACINE) } },
    ],
    'trappings.json': [objetDeLaRacine(OBJET_A_FORME)],
  });

  it('un objet donné du seul catalogue admet la variante de sa forme, du seul catalogue', () => {
    expect(messages(gameOpSchema, { op: 'giveTrapping', objet: { id: OBJET_A_FORME }, appearance: { id: VARIANTE } }, CAT_DES_FORMES)).toEqual([]);
  });

  it('une apparence par objet porté admet la forme de l’objet, du seul catalogue', () => {
    expect(messages(apparencesDObjetsSchema, { [OBJET_A_FORME]: { id: RACINE } }, CAT_DES_FORMES)).toEqual([]);
  });

  describe('un objet de la campagne (`OBJETS_DU_PROJET`) admet la variante de sa forme, du seul catalogue', () => {
    const OBJET_DE_CAMPAGNE = 'objet-de-campagne-du-livre-de-test';
    /** `valeur` sous les objets de la campagne, que la racine du projet ouvre. */
    const sousLesObjets = (schema: z.ZodType, valeur: unknown) => {
      const narratif = nommerChamps(z.strictObject({ objets: narratifSchema.shape.objets }), { objets: metaNarratif.objets });
      const projet = ouvrirPortees(nommerChamps(z.strictObject({ narratif, valeur: schema }), { narratif: { label: 'Bloc narratif' }, valeur: { label: 'valeur' } }), [OBJETS_DU_PROJET]);
      return messages(projet, { narratif: { objets: [objetDeLaRacine(OBJET_DE_CAMPAGNE)] }, valeur }, CAT_DES_FORMES);
    };

    it('objet donné (`giveTrapping`)', () => {
      expect(sousLesObjets(gameOpSchema, { op: 'giveTrapping', objet: { id: OBJET_DE_CAMPAGNE }, appearance: { id: VARIANTE } })).toEqual([]);
    });

    it('apparence par objet porté', () => {
      expect(sousLesObjets(apparencesDObjetsSchema, { [OBJET_DE_CAMPAGNE]: { id: VARIANTE } })).toEqual([]);
    });
  });

  it('les documents qui portent une apparence par objet lisent le catalogue des apparences (`catalogueLu`)', () => {
    const lecteurs = fichiersLisantLeCatalogue('apparences.json', (cle) => renvoiSousCatalogue(cle, catalogueDuProcessus()), catalogueDuProcessus());
    expect(lecteurs).toContain('creatures.json');
    expect(lecteurs).toContain('presets-de-personnage.json');
  });
});

describe('la Cible d’un état psy posé (`beginPsych`) se lit dans le catalogue passé', () => {
  it('un état du seul catalogue qui vise un Groupe en admet un', () => {
    expect(messages(gameOpSchema, { op: 'beginPsych', psychType: { id: PSY }, target: { id: GROUPE } })).toEqual([]);
  });
});

describe('les jeux de races (`especes-aleatoires.json`) se lisent dans le catalogue passé', () => {
  it('une espèce du seul catalogue, gardée par une règle qu’il ne porte pas, est refusée', () => {
    expect(validateDataset('especes-aleatoires.json', TABLEAUX_DES_RACES, CAT)).toContain(refMorte('regleOptionnelle', REGLE));
  });

  it('la même espèce, gardée par une règle du seul catalogue, est admise', () => {
    expect(validateDataset('especes-aleatoires.json', TABLEAUX_DES_RACES, CAT_AVEC_LA_REGLE)).toBeNull();
  });
});

describe('l’enjeu d’un dataset (`catalogStakeSchema`) se lit dans le catalogue passé', () => {
  const ENJEU = 'enjeu-du-livre-de-test';
  const ENJEU_A_TROU = 'enjeu-a-trou-du-livre-de-test';
  const ENJEU_DE_PSY = 'enjeu-de-psy-du-livre-de-test';
  const PSY_A_TROU = 'psy-a-trou-du-livre-de-test';
  const PSY_SANS_TROU = 'psy-sans-trou-du-livre-de-test';
  const ENJEU_DE_MANOEUVRE = 'enjeu-de-manoeuvre-du-livre-de-test';
  const MANOEUVRE = 'manoeuvre-du-livre-de-test';
  const ACTIVITE = 'activite-du-livre-de-test';
  const CAT_DES_ENJEUX = catalogueDeTest({
    'stakes.json': [
      { id: ENJEU, type: 'stakes', label: 'Enjeu du livre', cascade: 'flux', template: 'Ce qui se joue.', form: 'descripteur', source: SOURCE },
      { id: ENJEU_A_TROU, type: 'stakes', label: 'Enjeu à trou du livre', cascade: 'flux', template: 'Perte de {pertes}.', form: 'descripteur', source: SOURCE },
      { id: ENJEU_DE_PSY, type: 'stakes', label: 'Enjeu de psy du livre', cascade: 'flux', template: 'Ce qui se joue : {gabarit}.', form: 'descripteur', entryCategory: 'psychologies', source: SOURCE },
      { id: ENJEU_DE_MANOEUVRE, type: 'stakes', label: 'Enjeu de manœuvre du livre', cascade: 'combat', template: 'Ce qui se joue : {gabarit}.', form: 'descripteur', entryCategory: 'maneuvers', source: SOURCE },
    ],
    'maneuvers.json': [
      { id: MANOEUVRE, type: 'maneuvers', rendu: null, label: 'Manœuvre du livre', kind: 'arme', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], stake: 'Ce que la manœuvre met en jeu.', source: SOURCE },
    ],
    'activities.json': [
      { id: ACTIVITE, type: 'activities', label: 'Activité du livre', icon: 'navigation/activite', contexts: ['voyage'], desc: 'Activité du livre de test.', stake: 'Ce que l’activité met en jeu.', source: SOURCE },
    ],
    'psychology.json': [
      { id: PSY_A_TROU, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Psy à trou', stake: 'Perte de {pertes}.', source: SOURCE },
      { id: PSY_SANS_TROU, type: 'psychology', marqueCouleur: '#c0301e', rendu: null, label: 'Psy sans trou', stake: 'Ce que la psy met en jeu.', source: SOURCE },
    ],
  });
  const enjeu = (key: Record<string, string>) => messages(catalogStakeSchema, { key }, CAT_DES_ENJEUX);
  /** La même condition de météo se déclare avec enjeu dans un catalogue et sans enjeu dans l'autre. */
  const METEO = 'sec';
  const catAvecLaMeteo = (enjeu?: string) => catalogueDeTest({
    'weather.json': {
      id: 'weather', type: 'weather', label: 'Météo du livre', saisons: [], physicalTestChars: [], precipitations: [], visibilites: [], vents: [],
      conditions: [{ id: METEO, label: 'Météo du livre', icon: 'meteo/beau', ...(enjeu ? { stake: enjeu } : {}) }],
      temperatures: [],
    },
  });

  it('une entrée de `stakes` du seul catalogue est admise', () => {
    expect(enjeu({ dataset: 'flux', kind: ENJEU })).toEqual([]);
  });

  it('une entrée de `stakes` absente du catalogue est refusée', () => {
    expect(messages(catalogStakeSchema, { key: { dataset: 'flux', kind: ENJEU } }, catalogueDeTest({}))).toContain(`aucune entrée d’enjeu « flux/${ENJEU} »`);
  });

  it('une entrée de `stakes` du seul catalogue dont le gabarit a un trou est refusée', () => {
    expect(enjeu({ dataset: 'flux', kind: ENJEU_A_TROU })).toContain(`l’entrée d’enjeu « flux/${ENJEU_A_TROU} » a des trous que seul le moteur remplit (pertes) : un document ne peut pas la viser`);
  });

  it('le texte d’une psychologie du seul catalogue prime sur le gabarit : son trou est refusé', () => {
    expect(enjeu({ dataset: 'flux', kind: ENJEU_DE_PSY, entryId: PSY_A_TROU })).toContain(`l’entrée d’enjeu « flux/${ENJEU_DE_PSY}/${PSY_A_TROU} » a des trous que seul le moteur remplit (pertes) : un document ne peut pas la viser`);
  });

  it('le texte sans trou d’une psychologie du seul catalogue est admis', () => {
    expect(enjeu({ dataset: 'flux', kind: ENJEU_DE_PSY, entryId: PSY_SANS_TROU })).toEqual([]);
  });

  it('le texte sans trou d’une manœuvre du seul catalogue prime sur le gabarit', () => {
    expect(enjeu({ dataset: 'combat', kind: ENJEU_DE_MANOEUVRE, entryId: MANOEUVRE })).toEqual([]);
  });

  it('l’enjeu d’une Activité du seul catalogue est admis', () => {
    expect(enjeu({ dataset: 'activite', kind: ACTIVITE })).toEqual([]);
  });

  it('l’enjeu d’une condition météo se lit dans le catalogue passé : admis s’il l’y porte, refusé sinon', () => {
    const cle = { key: { dataset: 'meteo', kind: METEO } };
    expect(messages(catalogStakeSchema, cle, catAvecLaMeteo('Ce que la météo met en jeu.'))).toEqual([]);
    expect(messages(catalogStakeSchema, cle, catAvecLaMeteo())).toContain(`aucune entrée d’enjeu « meteo/${METEO} »`);
  });

  it('une catégorie d’entrée sans pool est refusée', () => {
    expect(enjeu({ dataset: 'flux', kind: ENJEU, entryCategory: 'categorie-sans-pool' })).toContain(`la catégorie d’entrée « categorie-sans-pool » de l’enjeu « flux/${ENJEU} » n’a aucun pool`);
  });
});

describe('le billet d’une route (`mapRouteSchema`) se lit dans les véhicules du catalogue passé', () => {
  const VEHICULE = 'coche-du-livre-de-test';
  const VEHICULE_DU_LIVRE = { id: VEHICULE, type: 'vehicles', label: 'Coche du livre de test', source: SOURCE, voies: [{ voie: { id: 'terrestre' } }] } satisfies NonNullable<LivreDeTest['vehicles.json']>[number];
  const AVEC_PASSAGE = catalogueDeTest({
    'vehicles.json': [{ ...VEHICULE_DU_LIVRE, travel: { movement: 6, classes: [{ id: 'banquette', label: 'Banquette', brassPerKm: 1 }] } }],
  });
  const SANS_PASSAGE = catalogueDeTest({ 'vehicles.json': [VEHICULE_DU_LIVRE] });
  const route = (prix: Record<string, number>) => ({
    id: 'route', a: { id: 'A' }, b: { id: 'B' }, from: { id: 'A' }, km: 10, modes: [VEHICULE],
    billets: { [VEHICULE]: { price: prix, maison: 'Billet du livre de test' } },
  });
  /** Les fautes que le billet porte, à `billets.<véhicule>`. */
  const fautesDuBillet = (prix: Record<string, number>, cat: Catalogue) =>
    parserSousCatalogue(mapRouteSchema, route(prix), cat).error?.issues.filter((i) => i.path.join('.') === `billets.${VEHICULE}`).map((i) => i.message) ?? [];

  it('le billet d’un véhicule à passage du seul catalogue, sur une de ses classes, est admis', () => {
    expect(fautesDuBillet({ banquette: 3 }, AVEC_PASSAGE)).toEqual([]);
  });

  it('une classe inconnue du véhicule du seul catalogue est refusée', () => {
    expect(fautesDuBillet({ impériale: 3 }, AVEC_PASSAGE)).toEqual([`classe « impériale » inconnue du véhicule « ${VEHICULE} » (classes : banquette).`]);
  });

  it('le même véhicule, sans passage au catalogue, refuse le billet', () => {
    expect(fautesDuBillet({ banquette: 3 }, AVEC_PASSAGE)).toEqual([]);
    expect(fautesDuBillet({ banquette: 3 }, SANS_PASSAGE)).toEqual([`« ${VEHICULE} » n'est pas un véhicule à passage payant (\`vehicles.json\` sans \`travel\`).`]);
  });
});

describe('les règles d’un preset (`compositionSchema`) se lisent dans la garde-robe et les objets du catalogue passé', () => {
  const PIECE = 'piece-du-livre-de-test';
  const AUTRE_PIECE = 'autre-piece-du-livre-de-test';
  const PIECE_DE_TETE = 'piece-de-tete-du-livre-de-test';
  const VARIANTE = 'variante-du-livre-de-test';
  const OBJET_HABILLE = 'objet-habille-du-livre-de-test';
  const OBJET_DE_TETE = 'objet-de-tete-du-livre-de-test';
  const TENUE = 'tenue-du-livre-de-test';
  const objet = (id: string, loc?: string): NonNullable<LivreDeTest['trappings.json']>[number] => ({ id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: null, qualities: [], price: null, ...(loc ? { localisation: loc } : {}), source: SOURCE });
  const CAT_DE_LA_GARDE_ROBE = catalogueDeTest({
    'garde-robe.json': [
      { id: 'tete-du-livre-de-test', type: 'garde-robe', label: 'Tête', kind: 'tete', svg: '<svg viewBox="-20 -30 40 40"></svg>', sommet: -10 },
      { id: PIECE, type: 'garde-robe', label: 'Pièce', kind: 'piece', categorie: 'vetement', rang: 10 },
      { id: AUTRE_PIECE, type: 'garde-robe', label: 'Autre pièce', kind: 'piece', categorie: 'vetement', rang: 10 },
      { id: PIECE_DE_TETE, type: 'garde-robe', label: 'Pièce de tête', kind: 'piece', categorie: 'armure', rang: 10, localisations: ['tete'] },
      { id: VARIANTE, type: 'garde-robe', label: 'Variante', kind: 'variante', piece: { id: idDeFixture('gardeRobe', AUTRE_PIECE, 'piece') } },
      { id: TENUE, type: 'garde-robe', label: 'Tenue', kind: 'tenue' },
      { id: 'ensemble-de-la-tenue-du-livre-de-test', type: 'garde-robe', label: 'Ensemble de la tenue', kind: 'ensemble', habille: { id: TENUE, type: 'tenue' }, pieces: [idDeFixture('gardeRobe', PIECE, 'piece')] },
      { id: 'ensemble-du-livre-de-test', type: 'garde-robe', label: 'Ensemble', kind: 'ensemble', habille: { id: OBJET_HABILLE, type: 'trapping' }, pieces: [idDeFixture('gardeRobe', PIECE, 'piece')] },
    ],
    'trappings.json': [objet(OBJET_HABILLE), objet(OBJET_DE_TETE, 'Tête')],
    'raceAppearance.json': [{ id: 'race-du-livre-de-test', type: 'raceAppearance', label: 'Race', gabarit: { id: idDeFixture('gabarit', 'gabarit-du-livre-de-test') } }],
  });
  const preset = (champs: Record<string, unknown>) => ({ race: { id: 'race-du-livre-de-test' }, sex: 'M', tete: { id: 'tete-du-livre-de-test' }, ...champs });
  const fautes = (champs: Record<string, unknown>) =>
    parserSousCatalogue(compositionSchema, preset(champs), CAT_DE_LA_GARDE_ROBE).error?.issues.map((i) => `${i.path.join('.')} : ${i.message}`) ?? [];

  it('une pièce de l’ensemble du seul catalogue qui habille un objet porté est refusée portée deux fois', () => {
    expect(fautes({ pieces: [PIECE], objets: [OBJET_HABILLE] })).toEqual([`objets.0 : « ${PIECE} » est porté deux fois : déjà par pieces[0].`]);
  });

  it('une pièce de l’ensemble du seul catalogue qui habille la tenue est refusée portée deux fois', () => {
    expect(fautes({ tenue: { id: TENUE }, pieces: [PIECE] })).toEqual([`pieces.0 : « ${PIECE} » est porté deux fois : déjà par l’ensemble de la tenue « ${TENUE} ».`]);
  });

  it('une variante du seul catalogue d’une autre pièce est refusée', () => {
    expect(fautes({ pieces: [PIECE], variantesPieces: { [PIECE]: { id: VARIANTE } } })).toEqual([`variantesPieces.${PIECE} : « ${VARIANTE} » est une variante de « ${AUTRE_PIECE} », pas de « ${PIECE} ».`]);
  });

  it('un objet du seul catalogue sans ensemble revêt les pièces qui couvrent ses localisations (`piecesCouvrant`)', () => {
    expect(fautes({ pieces: [PIECE_DE_TETE], objets: [OBJET_DE_TETE] })).toEqual([`objets.0 : « ${PIECE_DE_TETE} » est porté deux fois : déjà par pieces[0].`]);
  });
});

describe('la collision d’un id narratif (`collisionneAvecLeGlobal`) se lit dans le catalogue passé', () => {
  const CREATURE = 'creature-du-livre-de-test';
  const SOUS_LA_CREATURE = catalogueDeTest({
    'creatures.json': [{
      id: CREATURE, type: 'creatures', label: 'Créature du livre de test', source: SOURCE, titre: null, folder: null,
      char: { B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' },
    }],
  });
  const narratif = { ...emptyNarratif(), affaires: [{ id: CREATURE, titre: 'Affaire du livre de test' }] };

  it('une affaire à l’id d’une créature du seul catalogue est refusée sous lui, admise sous un catalogue sans elle', () => {
    expect(messages(narratifSchema, narratif, SOUS_LA_CREATURE)).toEqual([`l'id d'affaire « ${CREATURE} » collisionne avec un id de la règle globale (créature, possession, véhicule ou structure).`]);
    expect(messages(narratifSchema, narratif)).toEqual([]);
  });
});
