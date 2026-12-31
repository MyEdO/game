/** Le contrecoup d'un Vent : quels Tests le courent, ce que le dé y entraîne, ce que vaut le composant. EDOC 100 l.3-7 ;
 *  LDB 46 l.92, l.114 ; LDB 49 l.5 ; VDM 10 l.157 ; CRB 070 l.127 ; CRB 072 l.81 ; TOS 27 l.11-13 */
import { describe, expect, it } from 'vitest';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { chiffresDesContrecoups, contrecoupsDuTest, pasSousLeContrecoup, regimeDeLImparfaite, suitesDuDe, type PorteurDeChiffres } from './contrecoup';
import { politiqueDIncantation } from './politiqueDIncantation';
import { CONTRECOUP_DE_DHAR, CONTRECOUP_DE_SORCELLERIE } from './ventsDeTest.testkit';

const DU_LIVRE = {
  ...LIVRE_D_INCANTATION,
  'reglesOptionnelles.json': [...LIVRE_D_INCANTATION['reglesOptionnelles.json'], { type: 'reglesOptionnelles', id: 'magie-sorcellerie', label: 'Sorcellerie', citation: 'LDB 49 l.5', group: 'Magie', kind: 'flag', default: false }],
  'domains.json': [
    { id: 'noir-temoin', label: 'Noir', type: 'domains', contrecoup: CONTRECOUP_DE_DHAR,
      variants: [{ when: { coeur: '5e' }, contrecoup: {
        toutesMajeuresSauf: ['diction-instinctive'], composantSansEffet: true,
        chiffres: [{ resultat: { unites: 8 }, ops: [{ op: 'corruption', amount: 1 }], imparfaite: 'majeure' }],
      } }] },
    { id: 'sorcier-temoin', label: 'Sorcier', type: 'domains', contrecoup: CONTRECOUP_DE_SORCELLERIE },
    { id: 'trois-temoin', label: 'Trois', type: 'domains', contrecoup: { toutSortCanalise: true, chiffres: [{ resultat: { contient: 3 }, imparfaite: 'mineure' }] } },
    { id: 'feu-temoin', label: 'Feu', type: 'domains' },
  ],
} as unknown as LivreDeTest;
const LDB = catalogueDeTest({ ...DU_LIVRE, regles: { 'magie-sorcellerie': true } });
const VDM = catalogueDeTest({ ...DU_LIVRE, regles: { 'magie-sorcellerie': true, 'magie-vdm-incantation': true } });
const CRB = catalogueDeTest({ ...DU_LIVRE, coeur: '5e' });

const contrecoups = (domaine: string, canaux: string[], test: 'incantation' | 'focalisation', cat = LDB) => contrecoupsDuTest(domaine, canaux, test, cat);
const DHAR = contrecoups('noir-temoin', [], 'incantation');
const RIEN = { propre: null, roll: 27, reussi: true, composant: false };
type Test = Parameters<typeof suitesDuDe>[0];
const influence = (cat: typeof LDB): PorteurDeChiffres[] => {
  const { chiffres } = politiqueDIncantation('influenceCorruptrice', cat);
  return chiffres ? [{ chiffres, source: { kind: 'regle', id: 'incantation' } }] : [];
};

describe('contrecoups d’un Test', () => {
  const ids = (...args: Parameters<typeof contrecoups>) => contrecoups(...args).map((x) => x.source.id);
  it('le Domaine du Sort, et le Vent qu’il canalise', () => {
    expect(ids('feu-temoin', ['feu-temoin'], 'incantation')).toEqual([]);
    expect(ids('feu-temoin', ['noir-temoin'], 'incantation')).toEqual(['noir-temoin']);
    expect(ids('sorcier-temoin', ['noir-temoin'], 'incantation')).toEqual(['sorcier-temoin', 'noir-temoin']);
    expect(ids('noir-temoin', ['noir-temoin'], 'incantation')).toEqual(['noir-temoin']);
  });
  it('en 5e, un Sort d’un autre Domaine ne le court qu’à la Focalisation', () => {
    expect(ids('feu-temoin', ['noir-temoin'], 'incantation', CRB)).toEqual([]);
    expect(ids('feu-temoin', ['noir-temoin'], 'focalisation', CRB)).toEqual(['noir-temoin']);
  });
  it('un contrecoup sous sa règle optionnelle se tait sans elle', () => {
    expect(contrecoups('sorcier-temoin', [], 'incantation', catalogueDeTest({ ...DU_LIVRE, regles: { 'magie-sorcellerie': false } }))).toEqual([]);
  });
  it('le pas de Surincantation : 1 DR sous Dhar, sinon celui de la source', () => {
    expect([pasSousLeContrecoup(DHAR, 2), pasSousLeContrecoup([], 2)]).toEqual([1, 2]);
  });
});

describe('ce que le dé entraîne', () => {
  const tirer = (test: Partial<Test>, c = DHAR) => {
    const { tirages, ops } = suitesDuDe({ ...RIEN, ...test }, c, chiffresDesContrecoups(c));
    return { tirages: tirages.map((x) => [x.severite, !!x.zone]), ops: ops.map((x) => [x.ops[0], !!x.zone]) };
  };
  const expo = (niveau: string) => ({ op: 'corruptionExposure', niveau, nature: 'physique' });
  it.each([8, 18, 81, 82, 80])('un 8 dans %s : une Mineure et une Influence mineure pour la zone', (roll) => {
    expect(tirer({ roll })).toEqual({ tirages: [['mineure', true]], ops: [[expo('mineure'), true]] });
  });
  it('le 88 joue seul, à la place du 8 et du double', () => {
    expect(tirer({ roll: 88 })).toEqual({ tirages: [['majeure', true]], ops: [[expo('majeure'), true]] });
  });
  it.each([33, 11, 100])('le double %s : une Influence mineure sur le lanceur, sans Imparfaite', (roll) => {
    expect(tirer({ roll })).toEqual({ tirages: [], ops: [[expo('mineure'), false]] });
  });
  it('un autre dé : rien', () => expect(tirer({ roll: 27 })).toEqual({ tirages: [], ops: [] }));
  it('un Vent au chiffre 3 joue sans code', () => {
    const trois = contrecoups('trois-temoin', [], 'incantation');
    expect([3, 30, 38, 8].map((roll) => tirer({ roll }, trois).tirages.length)).toEqual([1, 1, 1, 0]);
  });
  it('l’Imparfaite propre au Test s’ajoute à celle du dé', () => {
    expect(tirer({ propre: 'majeure', roll: 88 }).tirages).toEqual([['majeure', false], ['majeure', true]]);
  });
  it('au 5e, le 8 des unités seul : une Majeure et 1 Point de Corruption', () => {
    const noir = contrecoups('noir-temoin', [], 'incantation', CRB);
    expect(tirer({ roll: 28 }, noir)).toEqual({ tirages: [['majeure', false]], ops: [[{ op: 'corruption', amount: 1 }, false]] });
    expect(tirer({ roll: 81 }, noir)).toEqual({ tirages: [], ops: [] });
  });
  it('près d’une Influence corruptrice, le 8 relève la Mineure de Dhar', () => {
    const { tirages } = suitesDuDe({ ...RIEN, roll: 28 }, DHAR, [...chiffresDesContrecoups(DHAR), ...influence(LDB)]);
    expect(tirages.map((x) => [x.severite, !!x.zone])).toEqual([['majeure', true]]);
  });
});

describe('tirages près d’une Influence corruptrice, en Sorcellerie ou non (LDB 46 l.92 ; LDB 49 l.5 ; VDM 10 l.157)', () => {
  type Severites = ('mineure' | 'majeure')[];
  const [m, M] = ['mineure', 'majeure'] as const;
  const TABLE: { propre: Test['propre']; sorcellerie: boolean; composant: boolean; calme: Severites; emballee: Severites }[] = [
    { propre: null, sorcellerie: false, composant: false, calme: [], emballee: [m] },
    { propre: null, sorcellerie: false, composant: true, calme: [], emballee: [m] },
    { propre: null, sorcellerie: true, composant: false, calme: [m], emballee: [M] },
    { propre: null, sorcellerie: true, composant: true, calme: [], emballee: [m] },
    { propre: m, sorcellerie: false, composant: false, calme: [m], emballee: [M] },
    { propre: m, sorcellerie: true, composant: false, calme: [m], emballee: [M] },
    { propre: m, sorcellerie: true, composant: true, calme: [m], emballee: [M] },
    { propre: M, sorcellerie: false, composant: false, calme: [M], emballee: [M, m] },
    { propre: M, sorcellerie: true, composant: false, calme: [M], emballee: [M, m] },
  ];
  it.each(TABLE)('propre $propre, Sorcellerie $sorcellerie, ingrédient $composant', ({ calme, emballee, sorcellerie, ...cas }) => {
    const tirer = (test: Partial<Test>, pres: boolean, cat = LDB) =>
      suitesDuDe({ ...RIEN, ...cas, ...test }, sorcellerie ? contrecoups('sorcier-temoin', [], 'incantation') : [], pres ? influence(cat) : []).tirages.map((x) => x.severite);
    for (const reussi of [true, false]) {
      expect(tirer({ roll: 27, reussi }, true)).toEqual(calme);
      expect(tirer({ roll: 80, reussi }, true)).toEqual(calme);
      expect(tirer({ roll: 28, reussi }, false)).toEqual(calme);
      expect(tirer({ roll: 28, reussi }, true)).toEqual(emballee);
      expect(tirer({ roll: 28, reussi }, true, CRB)).toEqual(calme);
    }
    expect(tirer({ roll: 27, reussi: false }, true, VDM)).toEqual(emballee);
    expect(tirer({ roll: 28 }, true, VDM)).toEqual(calme);
  });
});

describe('le composant et la gravité d’une Imparfaite', () => {
  const regime = (domaine: string, composant: boolean, cat = LDB, talents: { talentId: string }[] = [], jetMax?: number) =>
    regimeDeLImparfaite({ talents: talents as never }, contrecoups(domaine, [], 'incantation', cat), composant, jetMax);
  it('au Livre de base, allège sous Dhar et non en Sorcellerie', () => {
    expect(regime('noir-temoin', true)).toEqual({ componentDowngrade: true });
    expect(regime('noir-temoin', false)).toEqual({ componentDowngrade: false });
    expect(regime('sorcier-temoin', true)).toEqual({ componentDowngrade: false, corruptionParTirage: 1 });
  });
  it('en 5e, sans effet sous Dhar, dont toute Imparfaite est Majeure hors Diction instinctive', () => {
    expect(regime('noir-temoin', true, CRB)).toEqual({ componentDowngrade: false, toutesMajeures: true });
    expect(regime('noir-temoin', true, CRB, [{ talentId: 'diction-instinctive' }])).toEqual({ componentDowngrade: false });
  });
  it('le jet le plus haut que réduit le composant d’un Domaine le borne, sauf sans composant ou sans effet', () => {
    expect(regime('sorcier-temoin', true, CRB, [], 40)).toEqual({ componentDowngrade: false, composantJusqua: 40 });
    expect(regime('sorcier-temoin', false, CRB, [], 40)).toEqual({ componentDowngrade: false });
    expect(regime('noir-temoin', true, CRB, [{ talentId: 'diction-instinctive' }], 40)).toEqual({ componentDowngrade: false });
  });
});
