/**
 * Le seam `overrides` doit muter les datasets EN PLACE : un consommateur qui a importé le tableau de
 * la façade voit les changements sans réimport (identité de référence préservée). `resetData`
 * restaure le seed d'origine.
 */
import { critiqueDie } from './schemas/catalogue/criticals';
import { deDeLaTable } from './deDeLaTable.testkit';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { describe, it, expect, afterEach } from 'vitest';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { etats } from './index';
import { OBJECT_DATASET_KEYS, setDataset, resetData, ancetreDuDe, champDEnTete, setEnTete, type DatasetKey } from './overrides';
import { bibliothequeAuSeed, versionDuDataset } from './versionDataset';


const fakeEtat = { label: 'TEST', desc: 'x', source: { book: 'X', page: 1 } } as never;

describe('overrides — mutation en place de la façade', () => {
  afterEach(() => resetData());

  it('setDataset mute le MÊME tableau (les consommateurs voient le changement)', () => {
    const original = etats.length;
    expect(original).toBeGreaterThan(1);
    setDataset('etats', [fakeEtat]);
    expect(collectionDuCatalogue('etats', catalogueDuProcessus())).toBe(etats); // identité préservée (binding jamais réassigné)
    expect(etats.length).toBe(1);
    expect(etats[0].label).toBe('TEST');
  });

  it('resetData restaure le seed d’origine', () => {
    const n0 = etats.length;
    setDataset('etats', []);
    expect(etats.length).toBe(0);
    resetData();
    expect(etats.length).toBe(n0);
    expect(collectionDuCatalogue('etats', catalogueDuProcessus())).toBe(etats);
  });

  it('resetData ne repose que les datasets écrits depuis le seed : un dataset intact garde ses entrées et sa version (#5416)', () => {
    resetData();
    const intact = collectionDuCatalogue('symptoms', catalogueDuProcessus());
    const [entreeIntacte] = intact;
    const vIntact = versionDuDataset('symptoms');
    const vObjets = OBJECT_DATASET_KEYS.map(versionDuDataset);
    const n0 = etats.length;
    setDataset('etats', [fakeEtat]);
    resetData();
    expect(etats.length, 'le dataset écrit retrouve son seed').toBe(n0);
    expect(etats.some((e) => e.label === 'TEST')).toBe(false);
    expect(versionDuDataset('symptoms'), 'aucun index du dataset intact ne se reconstruit').toBe(vIntact);
    expect(intact[0], 'le dataset intact garde ses entrées').toBe(entreeIntacte);
    expect(OBJECT_DATASET_KEYS.map(versionDuDataset), 'un dataset-objet intact non plus').toEqual(vObjets);
  });

  it('un dataset dont une suite remet les entrées livrées revient au seed ; sous un en-tête écrit, seul `resetData` l’y ramène (#5041)', () => {
    resetData();
    const livrees = etats.slice(), corps = collectionDuCatalogue('criticalsCorps', catalogueDuProcessus()).slice();
    setDataset('etats', [fakeEtat]);
    expect(bibliothequeAuSeed()).toBe(false);
    setDataset('etats', livrees);
    expect(bibliothequeAuSeed()).toBe(true);
    setEnTete('criticalsCorps', [{ ancetre: '[criticals-ldb-corps]', champ: 'die', valeur: { n: 1, sides: 6 } }]);
    setDataset('criticalsCorps', corps);
    expect(bibliothequeAuSeed()).toBe(false);
    resetData();
    expect(bibliothequeAuSeed()).toBe(true);
  });
});

describe('overrides — en-tête d’une catégorie de niche, porte `setEnTete` (#1667)', () => {
  afterEach(() => resetData());

  it('écrit le dé du document de la table, versionne son fichier, et le lecteur le suit', () => {
    expect(ancetreDuDe('criticalsCorps')).toBe('[criticals-ldb-corps]');
    expect(deDeLaTable('criticalsCorps')).toEqual({ n: 1, sides: 100 });
    const v0 = versionDuDataset('criticalsTete');
    setEnTete('criticalsCorps', [{ ancetre: '[criticals-ldb-corps]', champ: 'die', valeur: { n: 2, sides: 10 } }]);
    expect(critiqueDie('ldb', 'corps', catalogueDuProcessus())).toEqual({ n: 2, sides: 10 });
    expect(critiqueDie('ldb', 'tete', catalogueDuProcessus()), 'les autres documents gardent leur dé').toEqual({ n: 1, sides: 100 });
    expect(versionDuDataset('criticalsTete'), 'toutes les clés du fichier sont versionnées').toBeGreaterThan(v0);
  });

  it('une racine partagée par N tables est UN nœud : écrite par l’une, lue par toutes, toutes versionnées', () => {
    const cles = ['weather', 'weatherConditions', 'weatherTemperatures'] as const;
    const v0 = cles.map(versionDuDataset);
    setEnTete('weatherConditions', [{ ancetre: '', champ: 'label', valeur: 'Racine écrite' }]);
    expect(cles.map((cle) => champDEnTete(cle, '', 'label'))).toEqual(cles.map(() => 'Racine écrite'));
    cles.forEach((c, i) => expect(versionDuDataset(c), c).toBeGreaterThan(v0[i]));
    const tableaux = cles.map((cle) => collectionDuCatalogue(cle, catalogueDuProcessus()));
    const avantRangees = cles.map(versionDuDataset);
    cles.forEach((cle, i) => setDataset(cle, [{ ...tableaux[i][0], id: `rangee-de-test-${i}` } as never]));
    cles.forEach((cle, i) => {
      expect(versionDuDataset(cle)).toBeGreaterThan(avantRangees[i]);
      expect(collectionDuCatalogue(cle, catalogueDuProcessus()), 'le tableau de la façade est muté en place').toBe(tableaux[i]);
    });
  });

  it('G1 : le pas `champ` d’un chemin de collection, sœur comprise, est hors de l’en-tête', () => {
    expect(() => setEnTete('massBattleHazards', [{ ancetre: '', champ: 'structures', valeur: {} }])).toThrow(/hors de l.en-tête/);
    expect(() => setEnTete('massBattleHazards', [{ ancetre: 'hazards', champ: 'entries', valeur: [] }])).toThrow(/hors de l.en-tête/);
  });

  it('G2 : la clé `par` d’un pas `[clé]` est hors de l’en-tête', () => {
    expect(() => setEnTete('criticalsCorps', [{ ancetre: '[criticals-ldb-corps]', champ: 'id', valeur: 'autre' }])).toThrow(/hors de l.en-tête/);
  });

  it('un nœud tableau n’a pas d’en-tête ; un ancêtre qui n’est pas un préfixe de la collection est refusé', () => {
    expect(() => setEnTete('criticalsCorps', [{ ancetre: '', champ: 'die', valeur: { n: 1, sides: 6 } }])).toThrow('nœud tableau');
    expect(() => setEnTete('criticalsCorps', [{ ancetre: '[criticals-ldb-tete]', champ: 'die', valeur: { n: 1, sides: 6 } }])).toThrow(/n.est pas un ancêtre/);
    expect(() => setEnTete('mutationTables', [{ ancetre: '', champ: 'die', valeur: { n: 1, sides: 10 } }])).toThrow('setDataset');
    expect(deDeLaTable('mutationTables'), 'le dé d’une Table de Corruption est un champ de son entrée').toBeUndefined();
  });

  it('une écriture refusée n’écrit rien, même celles qui la précèdent dans le lot', () => {
    expect(() => setEnTete('massBattleHazards', [
      { ancetre: 'hazards', champ: 'die', valeur: { n: 1, sides: 20 } },
      { ancetre: '', champ: 'structures', valeur: {} },
    ])).toThrow(/hors de l.en-tête/);
    expect(deDeLaTable('massBattleHazards')).toEqual({ n: 1, sides: 10 });
  });

  it('resetData restaure l’en-tête : un champ modifié reprend sa graine, un champ ajouté est retiré', () => {
    setEnTete('massBattleHazards', [
      { ancetre: 'hazards', champ: 'die', valeur: { n: 1, sides: 20 } },
      { ancetre: '', champ: 'ajout', valeur: 'x' },
    ]);
    expect(champDEnTete('massBattleHazards', '', 'ajout')).toBe('x');
    resetData();
    expect(deDeLaTable('massBattleHazards')).toEqual({ n: 1, sides: 10 });
    expect(champDEnTete('massBattleHazards', '', 'ajout')).toBeUndefined();
  });
});

describe('overrides — tout lecteur d’un champ d’en-tête le lit à l’appel (#1667)', () => {
  afterEach(() => resetData());

  const lecteurs: { fichier: string; cle: DatasetKey; ancetre: string; champ: string; valeur: unknown; lire: () => unknown; attendu: unknown }[] = [
    { fichier: 'weather', cle: 'weather', ancetre: '', champ: 'physicalTestChars', valeur: ['sociabilite'], lire: () => catalogueDuProcessus()['weather.json'].physicalTestChars, attendu: ['sociabilite'] },
    { fichier: 'structure-criticals', cle: 'structureCriticals', ancetre: '', champ: 'label', valeur: 'Libellé écrit', lire: () => catalogueDuProcessus()['structure-criticals.json'].label, attendu: 'Libellé écrit' },
  ];

  it.each(lecteurs)('$fichier › $ancetre $champ : la valeur écrite par `setEnTete` est lue, `resetData` rend la graine', ({ cle, ancetre, champ, valeur, lire, attendu }) => {
    const graine = structuredClone(lire());
    expect(graine, 'la graine diffère de la valeur écrite').not.toEqual(attendu);
    setEnTete(cle, [{ ancetre, champ, valeur }]);
    expect(lire()).toEqual(attendu);
    resetData();
    expect(lire()).toEqual(graine);
  });
});

describe('overrides — `setEnTete` ne garde aucune référence de l’appelant (#1667)', () => {
  afterEach(() => resetData());

  it('un même objet écrit sur deux documents : `resetData` rend à chacun SA graine', () => {
    const cles = ['criticalsCorps', 'criticalsTete'] as const;
    const graines = cles.map(deDeLaTable);
    const valeur = { n: 2, sides: 6 };
    for (const cle of cles) setEnTete(cle, [{ ancetre: ancetreDuDe(cle)!, champ: 'die', valeur }]);
    expect(cles.map(deDeLaTable)).toEqual([valeur, valeur]);
    resetData();
    expect(cles.map(deDeLaTable)).toEqual(graines);
    expect(valeur, 'la valeur de l’appelant reste la sienne').toEqual({ n: 2, sides: 6 });
  });
});
