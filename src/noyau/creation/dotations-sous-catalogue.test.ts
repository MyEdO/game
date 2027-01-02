import { expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { parserSousCatalogue } from '../../data/schemas/catalogue/references';
import { sceneEntitySchema } from '../../data/schemas/defs-scenes/scene';
import { casesDuNiveau } from '../../engine/casesDeCarriere';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { porterAuParcours } from '../../engine/pnjDeCarriere';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { ouvrirLeBanc } from '../banc.testkit';
import { refusDeLInterlude } from '../interlude/ouverture';
import { enjeuDuTirage } from '../rangeesDeTable';
import { evenementDuJet } from '../verdictsDInterlude/tirage';
import { voiesDeGain } from '../verdictsDInterlude/voiesDuTest';
import { buildAdvancementView } from '../monde/advancement';
import { equiperDuPlan, HORS_COMBAT, simulerUnPas } from '../monde/planDuNiveau';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from '../betesDeFixture.testkit';
import { battle } from '../pionsEtages.testkit';
import { remettreEtPorter } from '../remiseDObjets';
import { avecLeJetDEspece, dotationsDuBrouillon, newDraft } from './tiragesDuBrouillon';
import { herosDeLEngagement, verdictDEngagement } from './engagement';
import { apresLeGeste } from './pagesDeLaCreation';
import { brouillonDeLaPartie, pagesDeCreation, rubriquesDeLaPage } from './vueDeLaCreation';
import { sourceDeLaGraine } from '../rollSeam';

const vide = catalogueDeTest({});
const CARRIERE = idDeFixtureSousCatalogue('career', 'carriere-privee-dotation', undefined, vide);
const CLASSE = idDeFixtureSousCatalogue('classe', 'classe-privee-dotation', undefined, vide);
const SOURCE = { book: 'livre-de-base', page: 294 };
const MANTEAU = idDeFixtureSousCatalogue('trapping', 'manteau-prive-dotation', undefined, vide);
const CUIRASSE = idDeFixtureSousCatalogue('trapping', 'cuirasse-privee-dotation', undefined, vide);

type Objet = NonNullable<LivreDeTest['trappings.json']>[number];
type Armure = Extract<Objet, { categorie: 'armor' }>;
type Niveau = NonNullable<LivreDeTest['careerLevels.json']>[number];

const armure = (id: string, pa: number): Armure => ({
  id, type: 'trappings', label: id, accord: 'masculin', categorie: 'armor', subType: null,
  availability: null, qualities: [], price: null, source: SOURCE, pa, localisation: 'Corps',
});

const niveau = (level: number, trappings: Niveau['trappings']): Niveau => ({
  id: `${CARRIERE}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE,
  carriere: { id: CARRIERE }, niveau: level, skills: [], talents: [], characteristics: [],
  statut: { tier: 'argent', standing: 1 }, trappings,
});

const mainsNues: Objet = {
  id: 'mains-nues', type: 'trappings', label: 'Mains nues', accord: 'femininPluriel', categorie: 'melee', subType: null,
  availability: null, qualities: [], price: null, source: SOURCE, unarmed: true, damage: { plusBF: true, flat: 0 },
};

const livre: LivreDeTest = {
  'reglesOptionnelles.json': [
    { type: 'reglesOptionnelles', id: 'creation-5e', label: 'Création 5e', citation: 'CRB 006 l.7', group: 'Création', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'creation-signes-astraux', label: 'Signes astraux', citation: 'ADE II 18 l.9', group: 'Création', kind: 'flag', default: false },
    { id: 'creation-plancher-des-caracteristiques', type: 'reglesOptionnelles', label: 'Plancher', citation: 'CRB 102 l.19', group: 'Création', kind: 'flag', default: true },
  ],
  'classes.json': [{
    id: CLASSE, type: 'classes', label: 'Classe de test', desc: 'Classe de test.',
    source: SOURCE, trappings: [{ id: MANTEAU }],
  }],
  'careers.json': [{
    id: CARRIERE, type: 'careers', label: 'Carrière de test', desc: 'Carrière de test.',
    source: SOURCE, class: { id: CLASSE },
  }],
  'trappings.json': [mainsNues, armure(MANTEAU, 1), armure(CUIRASSE, 2)],
};

const a = catalogueDeTest({
  ...livre,
  'careerLevels.json': [niveau(1, []), niveau(2, [{ id: CUIRASSE }])],
});
const b = catalogueDeTest({ ...livre, 'careerLevels.json': [niveau(1, [])] });

it('compose la dotation de classe et celle du niveau suivant choisi dans le catalogue du brouillon', () => {
  const d = { ...newDraft(3, a), careerId: CARRIERE, dotationsDuNiveauSuivant: [0] };
  expect(dotationsDuBrouillon(d, a)).toEqual([{ id: MANTEAU }, { id: CUIRASSE }]);
  expect(dotationsDuBrouillon(d, b)).toEqual([{ id: MANTEAU }]);
  expect(dotationsDuBrouillon(d, a)).toEqual([{ id: MANTEAU }, { id: CUIRASSE }]);
});

it('coche seulement le niveau suivant du catalogue reçu quand le même héros reçoit le même objet', () => {
  const heros = combattantDeTest({ camp: 'groupe', career: CARRIERE, careerLevel: 1, progression: '5e' });
  for (const [cat, cases] of [[a, 1], [b, 0], [a, 1]] as const) {
    const dote = remettreEtPorter(heros, [{ ref: { id: CUIRASSE } }], fabriqueLocale('dotation'), cat);
    expect(dote.items).toEqual([expect.objectContaining({ trappingId: CUIRASSE, equipped: true })]);
    expect(casesDuNiveau(dote, CARRIERE, 1)).toBe(cases);
    expect(casesDuNiveau(heros, CARRIERE, 1)).toBe(0);
  }
});

it('résout le conflit de port avec les qualités du catalogue qui remet les dotations', () => {
  const qualite = idDeFixtureSousCatalogue('quality', 'renfort-prive-dotation', undefined, vide);
  const cuirasse: Armure = { ...armure(CUIRASSE, 2), qualities: [{ id: 'flexible' }, { id: qualite }] };
  const flexible = { id: 'flexible', type: 'qualities', label: 'Flexible', polarite: 'atout', subType: 'armure', desc: 'Qualité de test.', source: SOURCE, capabilities: { layerable: true } } as const;
  const avecRenfort = catalogueDeTest({
    ...livre,
    'trappings.json': [mainsNues, armure(MANTEAU, 1), cuirasse],
    'qualities.json': [flexible, {
      id: qualite, type: 'qualities', label: 'Renfort', polarite: 'atout', subType: 'objet',
      desc: 'Qualité de test.', source: SOURCE, capabilities: { beats: ['flexible'] },
    }],
  });
  const sansRenfort = catalogueDeTest({ ...livre, 'trappings.json': [mainsNues, armure(MANTEAU, 1), cuirasse], 'qualities.json': [flexible] });
  const id = fabriqueLocale('dotation');
  const manteau = itemFromTrappingById(MANTEAU, id, undefined, undefined, avecRenfort)!;
  const heros = combattantDeTest({ camp: 'groupe', items: [{ ...manteau, equipped: true }] });
  for (const [cat, gardeLeManteau] of [[avecRenfort, false], [sansRenfort, true], [avecRenfort, false]] as const) {
    const dote = remettreEtPorter(heros, [{ ref: { id: CUIRASSE } }], id, cat);
    expect(dote.items?.map((objet) => [objet.trappingId, objet.equipped]))
      .toEqual([[MANTEAU, gardeLeManteau], [CUIRASSE, true]]);
  }
});

it('remet et porte l’équipement d’un plan que seul le catalogue de la partie contient', () => {
  const id = idDeFixtureSousCatalogue('planDeCarriere', 'plan-prive-dotation', undefined, vide);
  const avecPlan = catalogueDeTest({
    ...livre,
    'plans-de-carriere.json': [{
      id, type: 'plans-de-carriere', label: 'Plan privé', maison: 'Plan de test.',
      carriere: { id: CARRIERE }, talents: {}, skills: {}, characteristics: {},
      equipement: { 2: [{ id: CUIRASSE }] },
    }],
  });
  const heros = combattantDeTest({ camp: 'groupe', career: CARRIERE, careerLevel: 2, planDeCarriere: id });
  for (const [cat, dote] of [[avecPlan, true], [b, false], [avecPlan, true]] as const) {
    const resultat = equiperDuPlan(heros, fabriqueLocale('plan'), cat);
    expect(resultat.remise).toEqual(dote ? [{ ref: { id: CUIRASSE } }] : []);
    if (dote) expect(resultat.heros.items).toEqual([expect.objectContaining({ trappingId: CUIRASSE, equipped: true })]);
  }
});

it('coche une possession acquise si elle figure au niveau suivant dans le catalogue actif', () => {
  const id = BETE_DE_FIXTURE;
  const source: LivreDeTest = { ...livre, ...LIVRE_DE_LA_BETE };
  const avecBete = catalogueDeTest({ ...source, 'careerLevels.json': [niveau(1, []), niveau(2, [{ id, type: 'creature' }])] });
  const sansCase = catalogueDeTest({ ...source, 'careerLevels.json': [niveau(1, [])] });
  const heros = combattantDeTest({ id: 'membre', camp: 'groupe', career: CARRIERE, careerLevel: 1, progression: '5e' });
  const banc = ouvrirLeBanc({ catalogue: avecBete, etat: { party: [heros] } });
  for (const [cat, cases] of [[avecBete, 1], [sansCase, 0], [avecBete, 1]] as const) {
    banc.recomposer(cat);
    banc.setState({ party: [heros], possessions: [] });
    const uid = banc.actions.ajouterLaPossession({
      nature: 'bete', ownerId: heros.id, location: { kind: 'avec-son-proprietaire' }, ref: { id }, items: [],
    });
    expect(banc.getState().possessions).toEqual([expect.objectContaining({ uid, ref: { id } })]);
    expect(casesDuNiveau(banc.getState().party[0], CARRIERE, 1)).toBe(cases);
    expect(casesDuNiveau(heros, CARRIERE, 1)).toBe(0);
  }
});

it('la case d’une possession gagnée en combat se coche au groupe sans y reporter la rencontre', () => {
  const id = BETE_DE_FIXTURE;
  const catalogue = catalogueDeTest({ ...livre, ...LIVRE_DE_LA_BETE, 'careerLevels.json': [niveau(1, []), niveau(2, [{ id, type: 'creature' }])] });
  const heros = combattantDeTest({ id: 'membre', camp: 'groupe', career: CARRIERE, careerLevel: 1, progression: '5e' });
  const enCombat = { ...structuredClone(heros), pos: { x: 3, y: 3 }, effortRounds: 2 };
  const banc = ouvrirLeBanc({ catalogue, etat: { party: [heros], battle: battle([enCombat]) } });
  banc.actions.ajouterLaPossession({ nature: 'bete', ownerId: heros.id, location: { kind: 'avec-son-proprietaire' }, ref: { id }, items: [] });
  const { party: [auGroupe], battle: rencontre } = banc.getState();
  const casesDeCarriere = { [CARRIERE]: { 1: { achats: 0, dotations: [expect.anything()] } } };
  expect(auGroupe).toEqual({ ...heros, casesDeCarriere });
  expect(rencontre?.combatants[0]).toEqual({ ...enCombat, casesDeCarriere });
});

it('juge et porte le parcours d’un PNJ à un niveau du seul catalogue transmis', () => {
  const creature = idDeFixtureSousCatalogue('creature', 'pnj-prive-de-carriere', undefined, vide);
  const source: LivreDeTest = {
    ...livre,
    'creatures.json': [{
      id: creature, type: 'creatures', label: 'PNJ de test', source: SOURCE, titre: null, folder: null,
      char: { force: 30, B: 10 }, traits: [], optionals: [], skills: [], talents: [], trappings: [],
      spells: [], grantGroups: [], appearance: { species: 'humain' },
    }],
  };
  const avecNiveau = catalogueDeTest({
    ...source, 'careerLevels.json': [niveau(1, []), { ...niveau(2, [{ id: CUIRASSE }]), characteristics: ['force'] }],
  });
  const sansNiveau = catalogueDeTest({ ...source, 'careerLevels.json': [niveau(1, [])] });
  const parcours = { carrieres: { [CARRIERE]: 2 } };
  const entite = { id: 'pnj', kind: 'personnage', pos: { x: 1, y: 1 }, creature: { id: creature }, ...parcours };
  for (const [cat, admis] of [[avecNiveau, true], [sansNiveau, false], [avecNiveau, true]] as const) {
    const resultat = parserSousCatalogue(sceneEntitySchema, entite, cat);
    expect(resultat.success).toBe(admis);
    if (!resultat.success) {
      expect(resultat.error.issues).toEqual([
        expect.objectContaining({ code: 'custom', path: ['carrieres'], message: `La carrière « ${CARRIERE} » n’a pas de Niveau 2.` }),
      ]);
      continue;
    }
    const pnj = combattantDeTest({ id: entite.id });
    const force = pnj.characteristics.force;
    porterAuParcours(pnj, parcours, sourceDeLaGraine, cat);
    expect(pnj.characteristics.force).toBe(force + 5);
    expect(pnj.items).toContainEqual(expect.objectContaining({ trappingId: CUIRASSE }));
  }
});

it('admet et bâtit un prétiré du seul catalogue transmis à l’engagement', () => {
  const pretire = 'pretire-prive-dotation';
  const espece = idDeFixtureSousCatalogue('species', 'espece-privee-dotation', undefined, vide);
  const colonne = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-privee-dotation', 'colonne', vide);
  const caracteristiques = combattantDeTest().characteristics;
  const source: LivreDeTest = {
    ...livre,
    'careerLevels.json': [niveau(1, [])],
    'species.json': [{
      id: espece, type: 'species', label: 'Espèce de test', refChar: { id: 'humain' },
      refCareer: { id: colonne }, movement: 4, fate: { fate: 2, resilience: 1, extra: 0 }, baseChar: caracteristiques,
      skills: [], talents: [], grantGroups: [], source: SOURCE,
    }],
  };
  const avecPretire = catalogueDeTest({
    ...source,
    'pregens.json': [{
      id: pretire, type: 'pregens', label: 'Prétiré privé', source: SOURCE, desc: 'Fiche de test.',
      species: { id: espece }, carrieres: { [CARRIERE]: 1 }, initiales: caracteristiques,
      charAdvances: {}, skills: [], talents: [], trappings: [{ id: CUIRASSE }], spells: [],
      fate: 2, resilience: 1, xp: 0, motivation: { id: 'curieux' }, age: 30, sex: 'M',
      richesse: { monnaie: 'brass', count: { fixed: 1 } },
    }],
  });
  const sansPretire = catalogueDeTest(source);
  const engagement = { pretire };
  const banc = ouvrirLeBanc({ catalogue: avecPretire });
  for (const [cat, admis] of [[avecPretire, true], [sansPretire, false], [avecPretire, true]] as const) {
    banc.recomposer(cat);
    const verdict = verdictDEngagement(banc.getState(), engagement);
    expect('id' in verdict).toBe(admis);
    if (!admis) continue;
    const heros = herosDeLEngagement(engagement, fabriqueLocale('pretire'), cat);
    expect(heros).toMatchObject({ species: espece, career: CARRIERE });
    expect(heros.items).toContainEqual(expect.objectContaining({ trappingId: CUIRASSE }));
  }
});

it('affiche, simule et débite la même augmentation sous le catalogue d’avancement transmis', () => {
  const regles: LivreDeTest['reglesOptionnelles.json'] = [
    { type: 'reglesOptionnelles', id: 'depense-px-entre-aventures', label: 'PX entre les aventures', citation: 'LDB 06 l.589', group: 'Avancement', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'progression-mentor', label: 'Mentor', citation: 'LDB 07 l.89', group: 'Progression', kind: 'flag', default: false },
    { type: 'reglesOptionnelles', id: 'progression-saut-de-niveau', label: 'Saut de niveau', citation: 'LDB 07 l.140', group: 'Progression', kind: 'flag', default: false },
  ];
  const catalogueDAchat = (enCarriere: boolean, coutCarac: number) => catalogueDeTest({
    ...livre,
    'reglesOptionnelles.json': regles,
    'careerLevels.json': [{ ...niveau(1, []), characteristics: enCarriere ? ['force'] : [] }],
    'advancementCosts.json': [{
      id: 'bande-privee-dotation', type: 'advancementCosts', label: '0+',
      min: 0, max: null, coutCarac, coutCompetence: 11,
    }],
  });
  const a = catalogueDAchat(true, 17);
  const b = catalogueDAchat(false, 23);
  const heros = combattantDeTest({ id: 'membre', camp: 'groupe', career: CARRIERE, careerLevel: 1, xp: 100 });
  const force = heros.characteristics.force;
  const banc = ouvrirLeBanc({ catalogue: a, etat: { party: [heros] } });
  for (const [cat, inCareer, cout] of [[a, true, 17], [b, false, 46], [a, true, 17]] as const) {
    banc.recomposer(cat);
    banc.setState({ party: [heros] });
    const vue = buildAdvancementView({ ...HORS_COMBAT, catalogue: cat }, heros);
    const achat = vue.chars.find(({ key }) => key === 'force')!;
    expect(achat).toMatchObject({ inCareer, nextCost: cout, refus: null });
    const simule = simulerUnPas(heros, achat.geste, 0, 1, cat);
    expect(simule).toMatchObject({ cout, fois: 1, refus: null, heros: { xp: 100 - cout } });
    banc.actions.acheterLaCaracteristique(...achat.geste.args);
    expect(banc.getState().party[0]).toMatchObject({ xp: 100 - cout, characteristics: { force: force + 1 } });
    expect(heros).toMatchObject({ xp: 100, characteristics: { force } });
  }
});

it('juge l’ouverture de l’interlude et lit sa rangée et sa compétence de gain dans le catalogue actif', () => {
  const skill = idDeFixtureSousCatalogue('skill', 'competence-privee-interlude', undefined, vide);
  const table = 'table-privee-interlude';
  const catalogueDInterlude = (ouvert: boolean, rang: string) => catalogueDeTest({
    ...livre,
    'reglesOptionnelles.json': [
      { type: 'reglesOptionnelles', id: 'interlude-actif', label: 'Interlude', citation: 'LDB 21 l.108', group: 'Activités', kind: 'flag', default: ouvert },
    ],
    'careerLevels.json': [
      ouvert ? { ...niveau(1, []), skills: [{ id: skill }], gain: { id: skill } } : niveau(1, []),
    ],
    'skills.json': [{ id: skill, type: 'skills', label: 'Compétence de gain', characteristic: 'sociabilite', acces: 'base', source: SOURCE }],
    'tables.json': [{
      id: table, type: 'tables', kind: 'tiree', label: 'Table privée', die: { n: 1, sides: 10 },
      stake: { key: { dataset: 'combat', kind: 'interlude-evenement' } },
      entries: [{ id: rang, label: rang, min: 1, max: 10, ops: [] }],
    }],
  });
  const a = catalogueDInterlude(true, 'rang-a');
  const b = catalogueDInterlude(false, 'rang-b');
  const heros = combattantDeTest({ id: 'membre', camp: 'groupe', career: CARRIERE, careerLevel: 1 });
  const banc = ouvrirLeBanc({ catalogue: a, etat: { party: [heros] } });
  for (const [cat, ouvert, rang] of [[a, true, 'rang-a'], [b, false, 'rang-b'], [a, true, 'rang-a']] as const) {
    banc.recomposer(cat);
    expect(refusDeLInterlude(banc.getState()) === null).toBe(ouvert);
    expect(voiesDeGain(heros, cat)).toEqual(ouvert ? [{ skill: { id: skill } }] : []);
    expect(enjeuDuTirage(table, cat).key.kind).toBe('interlude-evenement');
    expect(evenementDuJet(table, 4, cat).id).toBe(rang);
  }
});

it('rend et joue les tirages de création sous le catalogue de la même partie', () => {
  const espece = idDeFixtureSousCatalogue('species', 'espece-privee-dotation', undefined, vide);
  const autre = idDeFixtureSousCatalogue('species', 'autre-espece-privee-dotation', undefined, vide);
  const colonne = idDeFixtureSousCatalogue('carrieresAleatoires', 'colonne-privee-dotation', 'colonne', vide);
  const composer = (prenom: string, faces: number, signes: boolean) => catalogueDeTest({
    ...livre,
    regles: { 'creation-signes-astraux': signes },
    'species.json': [espece, autre].map((id) => ({
      id, type: 'species', label: 'Espèce de test', refChar: { id: 'humain' },
      refCareer: { id: colonne }, movement: 4, fate: { fate: 2, resilience: 1, extra: 0 },
      baseChar: combattantDeTest().characteristics, skills: [], talents: [], grantGroups: [], source: SOURCE,
    })),
    'carrieres-aleatoires.json': [{
      id: colonne, type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de test', die: { n: 1, sides: 100 }, source: SOURCE,
      entries: [{ id: CARRIERE, min: 1, max: 100 }],
    }],
    'especes-aleatoires.json': [{
      id: 'races-ldb', type: 'especes-aleatoires', label: 'Table des races de test', source: SOURCE,
      die: { n: 1, sides: faces }, entries: [{ min: 1, max: faces - 1, id: espece }, { min: faces, max: faces, id: autre }],
    }],
    'races.json': [{
      id: 'humain', type: 'races', label: 'Humain', individu: 'Humain', groupe: 'Humains', source: SOURCE, maleFirstNames: [prenom], femaleFirstNames: [], lastNames: ['Test'],
      age: { dice: { n: 1, sides: 10, plus: 15 }, source: SOURCE }, taille: { dice: { n: 5, sides: 10, plus: 145 }, source: SOURCE },
      yeux: { source: SOURCE, tirages: 1, entries: [{ id: 'couleur', label: 'Couleur', min: 2, max: 20 }] },
      cheveux: { source: SOURCE, entries: [{ id: 'couleur', label: 'Couleur', min: 2, max: 20 }] },
    }],
    'eyes.json': { id: 'couleur-des-yeux', type: 'eyes', label: 'Yeux', source: SOURCE, tirage: { die: { n: 2, sides: 10 } } },
  });
  const armand = composer('Armand', 12, true);
  const benoit = composer('Benoît', 20, false);
  for (const [cat, prenom, faces, signes] of [[armand, 'Armand', 12, true], [benoit, 'Benoît', 20, false], [armand, 'Armand', 12, true]] as const) {
    const d = brouillonDeLaPartie(13, 0, cat);
    expect(pagesDeCreation(d, cat).includes('star')).toBe(signes);
    const tirage = rubriquesDeLaPage(d, 'species', undefined, cat).find((r) => r.genre === 'geste' && r.geste.geste === 'tirerLEspece');
    expect(tirage).toMatchObject({ donnees: { de: { n: 1, sides: faces } } });
    if (tirage?.genre !== 'geste') throw new Error('Tirage d’espèce absent');
    const tire = avecLeJetDEspece(d, 1, cat);
    expect(tire.speciesRoll?.ids).toEqual([espece, autre]);
    const nom = rubriquesDeLaPage(tire, 'details', undefined, cat).find((r) => r.genre === 'geste' && r.geste.geste === 'tirerUnNom');
    if (nom?.genre !== 'geste') throw new Error('Tirage de nom absent');
    expect(apresLeGeste(tire, nom.geste, cat).label, 'une banque à un seul nom se lit sans dé').toBe(`${prenom} Test`);
  }
});
