import { describe, it, expect } from 'vitest';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { avecLaQualite, genreDArtefactDe } from '../../data/schemas/catalogue/objets';
import type { QualityInstance } from '../types';
import { craftEncDelta, encDeLObjet } from './dispatch';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import {
  atoutsMinimaux,
  craftPriceFactor,
  shiftAvailability,
  craftAtoutCount,
  craftDefautCount,
  prixDeLaFiche,
} from './craftEconomy';

const qualiteDObjet = {
  type: 'qualities',
  subType: 'objet',
  desc: 'Qualité de la fixture.',
  source: { book: 'livre-de-base', page: 292 },
} as const;

const cat = catalogueDeTest({
  'qualities.json': [
    { ...qualiteDObjet, id: 'raffine', label: 'Raffiné', polarite: 'atout', capabilities: { repetable: true } },
    { ...qualiteDObjet, id: 'solide', label: 'Solide', polarite: 'atout', indice: { label: 'Indice' }, capabilities: { repetable: true } },
    {
      ...qualiteDObjet, id: 'empaleuse', label: 'Empaleuse', subType: 'arme',
      polarite: 'atout', capabilities: { withheldOnRestraint: true }, source: { book: 'livre-de-base', page: 298 },
    },
    { ...qualiteDObjet, id: 'volumineux', label: 'Volumineux', polarite: 'defaut', capabilities: { encDelta: 1 } },
    { ...qualiteDObjet, id: 'peu-fiable', label: 'Peu Fiable', polarite: 'defaut' },
    { ...qualiteDObjet, id: 'bacle', label: 'Bâclé', polarite: 'defaut' },
    { ...qualiteDObjet, id: 'laid', label: 'Laid', polarite: 'defaut' },
    { ...qualiteDObjet, id: 'leger', label: 'Léger', polarite: 'atout', capabilities: { encDelta: -1 } },
  ],
});

const genre = (id: string, champs: object = {}) => ({ id, type: 'artefacts', label: id, source: qualiteDObjet.source, ...champs });
const catDArtefacts = catalogueDeTest({
  'artefacts.json': [
    genre('arme', { categories: ['melee', 'distance'] }), genre('fleche', { categories: ['ammunition'] }),
    genre('armure', { categories: ['armor'] }), genre('bouclier', { shield: true }), genre('objet-insolite'),
  ] as never,
});

describe('genreDArtefactDe — le genre d’artefact d’un objet du catalogue (ADE II 21 l.25-36)', () => {
  it.each([
    ['melee', undefined, 'arme'], ['distance', undefined, 'arme'], ['ammunition', undefined, 'fleche'],
    ['armor', undefined, 'armure'], ['melee', true, 'bouclier'], ['trapping', undefined, undefined],
  ] as const)('%s, bouclier %s : %s', (categorie, shield, genre) => {
    expect(genreDArtefactDe({ categorie, shield }, catDArtefacts)?.id).toBe(genre);
  });
  it('l’objet déjà artefact garde son genre, quelle que soit sa catégorie', () => {
    expect(genreDArtefactDe({ categorie: 'melee', artefact: { id: 'objet-insolite' } }, catDArtefacts)?.id).toBe('objet-insolite');
  });
});

const objet = (...qualities: QualityInstance[]) => ({ qualities });

describe('avecLaQualite — une Qualité de plus sur un objet (LDB 60 l.30-32)', () => {
  it('monte l’Indice de celle qui se répète, au même argument, sans échéance ni majoration', () => {
    expect(avecLaQualite([{ id: 'raffine' }, { id: 'solide', value: 2 }], { id: 'solide' }, cat)).toEqual([{ id: 'raffine' }, { id: 'solide', value: 3 }]);
  });
  it.each<[string, QualityInstance, QualityInstance]>([
    ['sans Indice', { id: 'raffine' }, { id: 'raffine' }],
    ['d’un autre argument', { id: 'solide', arg: 'a', value: 1 }, { id: 'solide', arg: 'b', value: 1 }],
    ['à échéance', { id: 'solide', value: 1 }, { id: 'solide', value: 1, jusquA: 60 }],
    ['majorée', { id: 'solide', value: 1 }, { id: 'solide', majoration: 1 }],
    ['auprès d’une majorée', { id: 'solide', majoration: 1 }, { id: 'solide', value: 1 }],
  ])('%s, elle s’ajoute', (_cas, portee, neuve) => {
    expect(avecLaQualite([portee], neuve, cat)).toEqual([portee, neuve]);
  });
});

describe('craftEconomy — comptage & prix (LDB 60 l.11/42)', () => {
  it('compte les Atouts/Défauts d’OBJET seulement (ignore les qualités d’arme)', () => {
    expect(craftAtoutCount(objet({ id: 'raffine' }, { id: 'solide', value: 3 }, { id: 'empaleuse' }), cat)).toBe(4);
    expect(craftDefautCount(objet({ id: 'volumineux' }, { id: 'peu-fiable' }), cat)).toBe(2);
  });
  it('un Atout répété compte à chaque prise, un Atout indicé pour son Indice (LDB 60 l.26 ; LDB 60 l.30-32)', () => {
    expect(craftAtoutCount(objet({ id: 'raffine' }, { id: 'raffine' }), cat)).toBe(2);
    expect(craftAtoutCount(objet({ id: 'solide', value: 2 }), cat)).toBe(2);
    expect(craftPriceFactor(objet({ id: 'solide', value: 2 }), cat)).toBe(4);
  });
  it('prix : chaque Atout ×2, chaque Défaut ÷2', () => {
    expect(craftPriceFactor(objet(), cat)).toBe(1);
    expect(craftPriceFactor(objet({ id: 'raffine' }, { id: 'solide', value: 1 }), cat)).toBe(4);
    expect(craftPriceFactor(objet({ id: 'volumineux' }, { id: 'peu-fiable' }), cat)).toBe(0.25);
  });
});

describe('craftEconomy — Disponibilité (LDB 60 l.11/42/44, échelle Commune<Limitée<Rare<Exotique)', () => {
  it('Atouts rendent plus RARE, Défauts plus COURANT', () => {
    expect(shiftAvailability('commune', objet({ id: 'raffine' }, { id: 'solide', value: 1 }), {}, cat)).toBe('rare');
    expect(shiftAvailability('rare', objet({ id: 'volumineux' }, { id: 'peu-fiable' }), {}, cat)).toBe('commune');
  });
  it('Exotique non rendu plus courant par un Défaut (l.44)', () => {
    expect(shiftAvailability('exotique', objet({ id: 'bacle' }), {}, cat)).toBe('exotique');
  });
  it('plafonné aux bornes', () => {
    expect(shiftAvailability('commune', objet({ id: 'bacle' }, { id: 'laid' }), {}, cat)).toBe('commune');
    expect(shiftAvailability('rare', objet({ id: 'raffine' }, { id: 'solide', value: 1 }, { id: 'leger' }), {}, cat)).toBe('exotique');
  });
  it('option Guilde : Défauts réduisent la dispo, 1er Atout ne la réduit pas (l.36-38)', () => {
    expect(shiftAvailability('rare', objet({ id: 'volumineux' }), { guild: true }, cat)).toBe('limitee');
    expect(shiftAvailability('limitee', objet({ id: 'raffine' }), { guild: true }, cat)).toBe('limitee');
    expect(shiftAvailability('limitee', objet({ id: 'raffine' }, { id: 'solide', value: 1 }), { guild: true }, cat)).toBe('rare');
  });
});

describe('craftEncDelta (Léger -1 / Volumineux +1, LDB 60 l.18/62)', () => {
  it('somme les deltas d’Enc des qualités d’artisanat', () => {
    expect(craftEncDelta(objet({ id: 'leger' }), cat)).toBe(-1);
    expect(craftEncDelta(objet({ id: 'volumineux' }), cat)).toBe(1);
    expect(craftEncDelta(objet({ id: 'leger' }, { id: 'volumineux' }), cat)).toBe(0);
    expect(craftEncDelta(objet({ id: 'empaleuse' }), cat)).toBe(0);
  });
});

describe('atoutsMinimaux (LDB 60 l.7 ; LDB 60 l.11)', () => {
  it('une Possession de Qualité : un Atout', () => {
    expect(atoutsMinimaux('qualite')).toBe(1);
    expect(atoutsMinimaux('qualite', 1)).toBe(1);
  });
  it('une Possession de Haute Qualité d’Encombrement 1 : deux Atouts', () => {
    expect(atoutsMinimaux('haute', 1)).toBe(2);
  });
});

it('lit le prix, l’Encombrement et la Disponibilité sous le catalogue reçu', () => {
  const id = 'qualite-privee-artisanat';
  const fiche = { ...qualiteDObjet, id, label: 'Qualité privée' };
  const catA = catalogueDeTest({
    'qualities.json': [{ ...fiche, polarite: 'atout', capabilities: { encDelta: -1 } }],
  });
  const catB = catalogueDeTest({
    'qualities.json': [{ ...fiche, polarite: 'defaut', capabilities: { encDelta: 1 } }],
  });
  const porteur = objet({ id });
  const lire = (catalogue: Catalogue) => ({
    prix: craftPriceFactor(porteur, catalogue),
    encombrement: craftEncDelta(porteur, catalogue),
    disponibilite: shiftAvailability('limitee', porteur, {}, catalogue),
  });

  expect(lire(catA)).toEqual({ prix: 2, encombrement: -1, disponibilite: 'rare' });
  expect(lire(catB)).toEqual({ prix: 0.5, encombrement: 1, disponibilite: 'commune' });
  expect(lire(catA)).toEqual({ prix: 2, encombrement: -1, disponibilite: 'rare' });
});

describe('Pièces elfiques ouvragées au prix imprimé (HEPG 09 l.48-64, l.171 ; TOS 19 l.13-16, l.44-45)', () => {
  it.each([
    ['plastron-en-ithilmar', 1280, 1], ['heaume-ouvert-en-ithilmar', 256, 0], ['brassards-en-ithilmar', 1024, 1], ['jambieres-en-ithilmar', 1280, 1],
    ['heaume-en-ithilmar', 384, 0], ['heaume-ithiltaen', 1536, 0],
    ['plastron-draconique', 10240, 3], ['heaume-ouvert-draconique', 2048, 1], ['brassards-draconiques', 8192, 3], ['jambieres-draconiques', 10240, 3], ['heaume-draconique', 3072, 2],
    ['cape-de-lion-blanc', 20, 2], ['baton-du-bosquet-eternel', 350, 1],
  ])('%s : %i CO, Enc %i', (id, co, enc) => {
    const t = entreeDe('trappings', id, catalogueDuProcessus())!;
    expect(prixDeLaFiche(t)).toEqual({ gold: co, silver: 0, brass: 0 });
    expect(Math.max(0, encDeLObjet({ ...t, subType: t.subType?.id, enc: t.enc as number }))).toBe(enc);
  });

  it.each([
    ['lame-epineuse', 42], ['faucheuse-d-ames', 126], ['lames-de-brassard', 212], ['filet-a-une-main', 12], ['arbalete-a-repetition', 12], ['arbalete-de-poing-a-repetition', 14],
  ])('%s : %i CO', (id, co) => {
    expect(prixDeLaFiche(entreeDe('trappings', id, catalogueDuProcessus())!)).toEqual({ gold: co, silver: 0, brass: 0 });
  });
});
