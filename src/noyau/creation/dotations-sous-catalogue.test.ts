import { expect, it } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { casesDuNiveau } from '../../engine/casesDeCarriere';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { itemFromTrappingById } from '../../engine/items';
import { remettreEtPorter } from '../remiseDObjets';
import { dotationsDuBrouillon, newDraft } from './brouillon';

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
  id, type: 'trappings', label: id, categorie: 'armor', subType: null,
  availability: null, qualities: [], price: null, source: SOURCE, pa, loc: 'Corps',
});

const niveau = (level: number, trappings: Niveau['trappings']): Niveau => ({
  id: `${CARRIERE}-${level}`, type: 'careerLevels', label: `Niveau ${level}`, source: SOURCE,
  career: { id: CARRIERE }, level, skills: [], talents: [], characteristics: [],
  status: { tier: 'argent', standing: 1 }, trappings,
});

const mainsNues: Objet = {
  id: 'mains-nues', type: 'trappings', label: 'Mains nues', categorie: 'melee', subType: null,
  availability: null, qualities: [], price: null, source: SOURCE, unarmed: true, damage: { plusBF: true, flat: 0 },
};

const livre: LivreDeTest = {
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
  const d = { ...newDraft(3), careerId: CARRIERE, dotationsDuNiveauSuivant: [0] };
  expect(dotationsDuBrouillon(d, a)).toEqual([{ id: MANTEAU }, { id: CUIRASSE }]);
  expect(dotationsDuBrouillon(d, b)).toEqual([{ id: MANTEAU }]);
  expect(dotationsDuBrouillon(d, a)).toEqual([{ id: MANTEAU }, { id: CUIRASSE }]);
});

it('coche seulement le niveau suivant du catalogue reçu quand le même héros reçoit le même objet', () => {
  const heros = combattantDeTest({ kind: 'heros', career: CARRIERE, careerLevel: 1, progression: '5e' });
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
  const avecRenfort = catalogueDeTest({
    ...livre,
    'trappings.json': [mainsNues, armure(MANTEAU, 1), cuirasse],
    'qualities.json': [{
      id: qualite, type: 'qualities', label: 'Renfort', polarite: 'atout', subType: 'objet',
      desc: 'Qualité de test.', source: SOURCE, capabilities: { beats: ['flexible'] },
    }],
  });
  const sansRenfort = catalogueDeTest({ ...livre, 'trappings.json': [mainsNues, armure(MANTEAU, 1), cuirasse] });
  const id = fabriqueLocale('dotation');
  const manteau = itemFromTrappingById(MANTEAU, id, undefined, undefined, avecRenfort)!;
  const heros = combattantDeTest({ kind: 'heros', items: [{ ...manteau, equipped: true }] });
  for (const [cat, gardeLeManteau] of [[avecRenfort, false], [sansRenfort, true], [avecRenfort, false]] as const) {
    const dote = remettreEtPorter(heros, [{ ref: { id: CUIRASSE } }], id, cat);
    expect(dote.items?.map((objet) => [objet.trappingId, objet.equipped]))
      .toEqual([[MANTEAU, gardeLeManteau], [CUIRASSE, true]]);
  }
});
