/**
 * Contrat des transactions d'une entrée du Codex (`enregistrerEntree`, #3059 ; `supprimerEntree`, #4020 ; #5081) :
 * l'entrée valide est jugée sur une bibliothèque candidate et la source rendue sérialisée, rien n'est posé avant la
 * confirmation (`poserALaBaseVivante`) ; une entrée refusée laisse la bibliothèque reçue et la base vivante telles
 * qu'avant. Ce qui désigne une entrée (`designations`) se mesure au parse, dans `src/data` et dans les paquets passés.
 * Le dataset se pose et se restaure par son seam (`setDataset`, `resetData`).
 */
import { deDeLaTable } from './deDeLaTable.testkit';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { enregistrerEntree, supprimerEntree, type Enregistrement } from './atelierDuCodex';
import { ancetreDeSonDe, designations, entreesDeLaCategorie, validateEntry, type EcritureDEnTete, type PaquetLu } from './schemas/catalogue/atelier';
import { bibliothequeDe, entreeDe } from './schemas/catalogue/catalogue';
import { reperesDuParse } from './schemas/grammaire/ref';
import { rangee } from './schemas/defs/sante/mutationTables';
import { validateDataset } from './schemas/validate';
import { projetSchema } from './schemas/defs-scenes/projet';
import { versDisque } from './schemas/grammaire/prose';
import { suivreLeChemin } from './schemas/grammaire/cle-d-espace';
import { DATASET_DE_LA_CATEGORIE } from './schemas/_cles-de-dataset.generated';
import { RACINES_VIVANTES } from './_racines-vivantes.generated';
import paquetDeTest from '../scenes/fixtures/paquet-de-test.json';
import { champDEnTete, resetData, setDataset } from './overrides';
import { CATEGORY_DATASET_DERIVE } from './schemas/exposition-derivee';
import { effectTableDie, findEffectTableById } from './schemas/catalogue/effectTables';
import { levelsForCareer } from './schemas/catalogue/porteurs';
import { tableDesRacesAleatoires } from './schemas/catalogue/creation';
import { rollSeasonalCargo, type CargoEntry } from '../engine/cargo';
import { randomSpeciesTable } from '../engine/creation';
import { findTableEntry } from '../engine/tables';
import { miscastDie, miscastRowAt, miscastTableId } from '../engine/miscast';
import type { DiceSpec } from '../engine/dice';
import { auxDes, deSelonLaPlage } from '../engine/dice.testkit';
import { deDeDispersion, scatter } from '../engine/scatter';
import { sizeShipboardEnc } from '../engine/size';
import { deDeReactionAuStatut, deDuCapricieux } from './schemas/catalogue/social';
import { auChemin } from '../lib/objet.mjs';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { jugerSousCatalogue } from './schemas/catalogue/references';

type Entree = Record<string, unknown>;

/** L'enregistrement de `entree` sous le catalogue du processus. */
const enregistrer = (categorie: string, entree: Entree, index: number, enTete: readonly EcritureDEnTete[] = []): Enregistrement =>
  enregistrerEntree(categorie, entree, index, enTete, catalogueDuProcessus());
/** La suppression de l'entrée au rang `index` sous le catalogue du processus. */
const supprimer = (categorie: string, index: number, paquets: readonly PaquetLu[]): Enregistrement =>
  supprimerEntree(categorie, index, paquets, catalogueDuProcessus());
/** L'issue `issue`, posée à la base vivante si elle réussit, comme l'hôte la confirme. */
const confirmee = (issue: Enregistrement): Enregistrement => {
  if (issue.ok) issue.poserALaBaseVivante();
  return issue;
};
const traits = () => collectionDuCatalogue('traits', catalogueDuProcessus());
let avant = traits().slice();
beforeEach(() => { avant = traits().slice(); });
afterEach(() => { setDataset('traits', avant); });

describe('enregistrerEntree — transaction d’une entrée éditée', () => {
  it('une entrée valide est jugée à sa position sur la bibliothèque candidate et rendue en forme disque ; rien n’est posé avant la confirmation', () => {
    const cat = catalogueDuProcessus();
    const bib = bibliothequeDe(cat);
    const racineAvant = bib['traits.json'];
    const editee = { ...avant[0], label: 'Libellé édité' };
    const issue = enregistrerEntree('traits', editee, 0, [], cat);
    expect(issue.ok).toBe(true);
    if (!issue.ok) return;
    expect(issue.fichier).toBe('traits.json');
    expect(issue.texte).toContain('"label": "Libellé édité"');
    expect(entreesDeLaCategorie('traits', issue.bibliotheque)[0]).toBe(editee);
    expect(entreesDeLaCategorie('traits', issue.bibliotheque)).toHaveLength(avant.length);
    expect(bibliothequeDe(cat)).toBe(bib);
    expect(bib['traits.json']).toBe(racineAvant);
    expect(traits()[0]).toBe(avant[0]);
    issue.poserALaBaseVivante();
    expect(traits()[0].label).toBe('Libellé édité');
    expect(traits()).toHaveLength(avant.length);
  });

  it('la pose ne touche que les racines vivantes que la candidate a copiées : la candidate garde son contenu, les autres racines sont partagées', () => {
    const bib = bibliothequeDe(catalogueDuProcessus());
    const issue = enregistrer('traits', { ...avant[0], label: 'Libellé de la pose' }, 0);
    if (!issue.ok) throw new Error(issue.erreurs.join('\n'));
    const ecrite = issue.bibliotheque['traits.json'];
    const contenu = structuredClone(ecrite);
    expect(ecrite).not.toBe(RACINES_VIVANTES['traits.json']);
    expect(issue.bibliotheque['talents.json']).toBe(bib['talents.json']);
    issue.poserALaBaseVivante();
    expect(issue.bibliotheque['traits.json']).toBe(ecrite);
    expect(ecrite).toEqual(contenu);
    expect(traits()[0].label).toBe('Libellé de la pose');
  });

  it('une entrée NEUVE (index −1) est ajoutée en fin de dataset', () => {
    const neuve = { ...avant[0], id: 'trait-neuf-du-contrat', label: 'Trait neuf' };
    expect(confirmee(enregistrer('traits', neuve, -1)).ok).toBe(true);
    expect(traits()[traits().length - 1].id).toBe('trait-neuf-du-contrat');
    expect(traits()).toHaveLength(avant.length + 1);
  });

  it('une racine que son schéma refuse laisse la bibliothèque reçue et le dataset tels qu’avant', () => {
    const cat = catalogueDuProcessus();
    const bib = bibliothequeDe(cat);
    const racineAvant = bib['traits.json'];
    const issue = enregistrerEntree('traits', { ...avant[0], label: 42 }, 0, [], cat);
    expect(issue.ok).toBe(false);
    if (issue.ok) return;
    expect(issue.erreurs.length).toBeGreaterThan(0);
    expect(bibliothequeDe(cat)).toBe(bib);
    expect(bib['traits.json']).toBe(racineAvant);
    expect(traits()).toEqual(avant);
    expect(traits()[0]).toBe(avant[0]);
  });

  it('un dataset-objet refusé garde la table de Tailles lue par le moteur (#4047)', () => {
    const tailles = catalogueDuProcessus()['sizes.json'];
    const vueMoteur = sizeShipboardEnc(catalogueDuProcessus());
    const etatInitial = structuredClone(tailles);
    expect(tailles.shipboardEnc).toEqual(vueMoteur);

    const { shipboardEnc: _modificateurs, ...incomplet } = etatInitial;
    const refus = enregistrer('sizes', incomplet, 0);
    expect(refus.ok).toBe(false);
    expect(catalogueDuProcessus()['sizes.json']).toBe(tailles);
    expect(tailles).toEqual(etatInitial);
    expect(sizeShipboardEnc(catalogueDuProcessus())).toBe(vueMoteur);

    const minuscule = etatInitial.shipboardEnc.minuscule + 1;
    const valide = enregistrer('sizes', { ...etatInitial, shipboardEnc: { ...etatInitial.shipboardEnc, minuscule } }, 0);
    expect(valide.ok).toBe(true);
    if (!valide.ok) return;
    expect(vueMoteur.minuscule).toBe(etatInitial.shipboardEnc.minuscule);
    valide.poserALaBaseVivante();
    try {
      expect([sizeShipboardEnc(catalogueDuProcessus()).minuscule, vueMoteur.minuscule], 'le catalogue neuf la lit, celui d’avant garde la sienne').toEqual([minuscule, minuscule - 1]);
    } finally {
      resetData();
    }
    expect(sizeShipboardEnc(catalogueDuProcessus())).toEqual(vueMoteur);
    expect(tailles).toEqual(etatInitial);
  });

  it('une collision d’id est refusée sans rien poser', () => {
    const issue = enregistrer('traits', { ...avant[0], id: avant[1].id }, 0);
    expect(issue).toEqual({ ok: false, erreurs: [`id « ${String(avant[1].id)} » déjà pris par une autre entrée`] });
    expect(traits()[0]).toBe(avant[0]);
  });

  it.each([{}, { id: '' }])('une référence d’op requise non élue est refusée avant la transaction (%j)', (talent) => {
    const entree = { ...avant[0], passive: [{ op: 'grantTalent', talent }] };
    const erreurs = validateEntry('traits', entree, 0, catalogueDuProcessus());
    expect(erreurs).toEqual([expect.stringMatching(/Talent › identifiant : GameOp « grantTalent »/u)]);
    expect(enregistrer('traits', entree, 0)).toEqual({ ok: false, erreurs });
    expect(traits()[0]).toBe(avant[0]);
  });
  it('une référence vide dans une opération imbriquée reste visible avant la transaction', () => {
    const entree = {
      ...avant[0], passive: [{
        op: 'rollTable', die: { n: 1, sides: 10 },
        entries: [{ min: 1, max: 10, ops: [{ op: 'grantTalent', talent: { id: '' } }] }],
      }],
    };
    const erreurs = validateEntry('traits', entree, 0, catalogueDuProcessus());
    expect(erreurs).toEqual([expect.stringMatching(/Talent › identifiant : GameOp « grantTalent »/u)]);
    expect(enregistrer('traits', entree, 0)).toEqual({ ok: false, erreurs });
    expect(traits()[0]).toBe(avant[0]);
  });
});

describe('enregistrerEntree — une référence morte d’un champ typé est refusée au parse, son catalogue nommé', () => {
  afterEach(() => resetData());
  /** L'issue d'une entrée `modifiee` de `categorie` à la position 0 ; le dataset reste celui d'avant. */
  const refus = (categorie: string, modifiee: (e: Entree) => Entree): string => {
    const bib = bibliothequeDe(catalogueDuProcessus());
    const premiere = entreesDeLaCategorie(categorie, bib)[0];
    const issue = enregistrer(categorie, modifiee(premiere), 0);
    expect(issue.ok, categorie).toBe(false);
    expect(entreesDeLaCategorie(categorie, bib)[0], categorie).toBe(premiere);
    return issue.ok ? '' : issue.erreurs.join('\n');
  };

  it('une référence d’op inventée nomme son catalogue et restaure la rangée', () => {
    expect(refus('traits', (e) => ({
      ...e, passive: [{ op: 'grantTalent', talent: { id: 'talent-fantome-1468' } }],
    }))).toMatch(/GameOp « grantTalent » : « talent-fantome-1468 » est absent du catalogue des talents/u);
  });

  it('un Trait inconnu d’une créature', () => {
    expect(refus('creatures', (e) => ({ ...e, traits: [{ id: 'trait-fantome' }] }))).toMatch(/« trait-fantome » est absent du catalogue des traits/);
  });

  it('un LIBELLÉ écrit à la place de l’id d’une séquelle de Critique (#173)', () => {
    expect(refus('criticalsTete', (e) => ({ ...e, traumas: ['Fracture'] }))).toMatch(/« Fracture » est absent du catalogue des séquelles/);
  });

  it('une dotation de POSSESSION `{ id, type }` d’un véhicule inconnu', () => {
    const marchand = collectionDuCatalogue('careerLevels', catalogueDuProcessus()).findIndex((e) => e.id === 'marchand-1');
    const entree = collectionDuCatalogue('careerLevels', catalogueDuProcessus())[marchand];
    const trappings = entree.trappings.map((t) => ('type' in t && t.type === 'vehicle' ? { ...t, id: 'vehicule-fantome' } : t));
    const issue = enregistrer('careerLevels', { ...entree, trappings }, marchand);
    expect(issue.ok).toBe(false);
    expect(issue.ok ? '' : issue.erreurs.join('\n')).toMatch(/« vehicule-fantome » est absent du catalogue des véhicules/);
  });
});

describe('enregistrerEntree — invariants de collection entre datasets (#4047)', () => {
  afterEach(() => resetData());

  it('refuse une Espèce qui rend ambigu le tableau de ses Races', () => {
    const especes = collectionDuCatalogue('species', catalogueDuProcessus());
    const index = especes.findIndex((e) => e.id === 'gnomes');
    const gnomes = especes[index];
    const racesDuLdb = new Set(especes.filter((e) => e.gatedByRule === undefined && !e.horsDeLaCreation).map((e) => e.refChar.id));
    const table = tableDesRacesAleatoires(racesDuLdb, catalogueDuProcessus());
    expect(table.id).toBe('races-ldb');

    const issue = enregistrer('especes', { ...gnomes, refChar: { id: 'nain' } }, index);

    expect(issue).toMatchObject({
      ok: false,
      erreurs: expect.arrayContaining([
        expect.stringContaining('especes-aleatoires.json'),
        expect.stringContaining('un seul document par jeu de races'),
      ]),
    });
    expect(especes[index]).toBe(gnomes);
    expect(tableDesRacesAleatoires(racesDuLdb, catalogueDuProcessus())).toBe(table);
  });

  it.each([
    {
      cas: 'refuse un tableau de Races manquant quand une Espèce change de Race',
      id: 'humains-reiklander',
      modification: { refChar: { id: 'nain' } },
      diagnostic: 'aucun document pour le jeu de races',
    },
    {
      cas: 'refuse un tableau de Races manquant quand une Espèce devient optionnelle',
      id: 'elfes-sylvains',
      modification: { gatedByRule: { id: 'creation-gnome-jouable' } },
      diagnostic: 'aucun document pour le jeu de races',
    },
    {
      cas: 'refuse deux rangées pour la même Race quand une Espèce change de Race',
      id: 'hauts-elfes',
      modification: { refChar: { id: 'nain' } },
      diagnostic: 'plusieurs rangées pour la race « nain »',
    },
  ])('$cas', ({ id, modification, diagnostic }) => {
    const especes = collectionDuCatalogue('species', catalogueDuProcessus());
    const index = especes.findIndex((e) => e.id === id);
    const espece = especes[index];
    const table = randomSpeciesTable();

    const issue = enregistrer('especes', { ...espece, ...modification }, index);

    expect(issue).toMatchObject({
      ok: false,
      erreurs: expect.arrayContaining([
        expect.stringContaining('especes-aleatoires.json'),
        expect.stringContaining(diagnostic),
      ]),
    });
    expect(especes[index]).toBe(espece);
    expect(randomSpeciesTable()).toEqual(table);
  });

  it('refuse une Carrière créée sans aucun Niveau (LDB 07 l.26)', () => {
    const carrieres = collectionDuCatalogue('careers', catalogueDuProcessus());
    const existantes = carrieres.slice();
    const id = 'carriere-sans-niveau';
    expect(entreeDe('careers', id, catalogueDuProcessus())).toBeUndefined();

    const issue = enregistrer('careers', { ...carrieres[0], id, label: 'Carrière sans Niveau' }, -1);

    expect(issue).toMatchObject({
      ok: false,
      erreurs: expect.arrayContaining([
        expect.stringContaining('careerLevels.json'),
        expect.stringContaining(`la carrière « ${id} » n’a aucun niveau`),
      ]),
    });
    expect(carrieres).toEqual(existantes);
    expect(carrieres[0]).toBe(existantes[0]);
    expect(entreeDe('careers', id, catalogueDuProcessus())).toBeUndefined();
    expect(levelsForCareer(id, catalogueDuProcessus())).toEqual([]);
  });

  const mutationsDeCargaison = [
    {
      cas: 'qui quitte la voie de sa table',
      modifier: (cargaison: CargoEntry) => ({ ...cargaison, voie: 'terre' }),
      message: 'hors de la sous-liste « mer »',
    },
    {
      cas: 'qui devient un marqueur sans prix',
      modifier: ({ price: _prix, aliment: _aliment, ...cargaison }: CargoEntry) => ({ ...cargaison, echangeable: false }),
      message: 'ne porte aucun prix',
    },
  ];

  it.each(mutationsDeCargaison)('refuse une cargaison $cas', ({ modifier, message }) => {
    const cargaisons = collectionDuCatalogue('cargoes', catalogueDuProcessus());
    const index = cargaisons.findIndex((c) => c.id === 'cereales');
    const cereales = cargaisons[index];
    const de = deSelonLaPlage((min) => min);
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(de))).toBe(cereales);

    const issue = enregistrer('cargoes', modifier(cereales), index);

    expect(issue).toMatchObject({
      ok: false,
      erreurs: expect.arrayContaining([
        expect.stringContaining('cargaisons-aleatoires.json'),
        expect.stringContaining(message),
      ]),
    });
    expect(cargaisons[index]).toBe(cereales);
    expect(rollSeasonalCargo('mer', 'printemps', auxDes(de))).toBe(cereales);
  });

  it('accepte la Carrière valide avec ses Niveaux, que la pose publie', () => {
    const carriere = collectionDuCatalogue('careers', catalogueDuProcessus())[0];
    const label = 'Libellé de Carrière édité';
    const issue = enregistrer('careers', { ...carriere, label }, 0);

    expect(issue.ok).toBe(true);
    if (!issue.ok) return;
    expect(issue.fichier).toBe('careers.json');
    expect(JSON.parse(issue.texte)[0]).toMatchObject({ id: carriere.id, label });
    expect(entreeDe('careers', carriere.id, catalogueDuProcessus())).toBe(carriere);

    issue.poserALaBaseVivante();

    expect(entreeDe('careers', carriere.id, catalogueDuProcessus())?.label).toBe(label);
    expect(levelsForCareer(carriere.id, catalogueDuProcessus()).map((niveau) => niveau.niveau)).toEqual([1, 2, 3, 4]);
  });
});

describe('enregistrerEntree — écritures d’en-tête de la table (#1667)', () => {
  afterEach(() => resetData());
  const rangees = () => collectionDuCatalogue('drunkenness', catalogueDuProcessus());
  const de = (valeur: DiceSpec) => [{ ancetre: '', champ: 'die', valeur }];

  it('le dé posé s’écrit avec l’entrée, et la forme disque le porte', () => {
    const issue = enregistrer('drunkenness', rangees()[0], 0, de({ n: 2, sides: 10 }));
    expect(issue.ok).toBe(true);
    if (!issue.ok) return;
    expect(deDeLaTable('drunkenness')).toEqual({ n: 1, sides: 10 });
    issue.poserALaBaseVivante();
    expect(deDeLaTable('drunkenness')).toEqual({ n: 2, sides: 10 });
    expect(issue.texte).toMatch(/"die": \{\s*"n": 2,\s*"sides": 10\s*\}/);
  });

  it('un dé hors NdM (zéro dé) : la racine refusée laisse l’en-tête', () => {
    const issue = enregistrer('drunkenness', rangees()[0], 0, de({ n: 0, sides: 10 }));
    expect(issue.ok).toBe(false);
    expect(deDeLaTable('drunkenness')).toEqual({ n: 1, sides: 10 });
  });

  it('une racine refusée par son schéma laisse l’entrée ET l’en-tête, champ ajouté compris', () => {
    const entree = rangees()[0];
    const issue = enregistrer('drunkenness', { ...entree, label: 42 }, 0, [...de({ n: 2, sides: 10 }), { ancetre: '', champ: 'ajout', valeur: 'x' }]);
    expect(issue.ok).toBe(false);
    expect(rangees()[0]).toBe(entree);
    expect(deDeLaTable('drunkenness')).toEqual({ n: 1, sides: 10 });
    expect(champDEnTete('drunkenness', '', 'ajout')).toBeUndefined();
  });

  it('toute catégorie dont un ancêtre porte le dé refuse un dé hors NdM et garde le sien', () => {
    const bib = bibliothequeDe(catalogueDuProcessus());
    const portees = Object.entries(CATEGORY_DATASET_DERIVE).flatMap(([categorie, ds]) => {
      const ancetre = ancetreDeSonDe(categorie, bib);
      return ancetre === undefined ? [] : [{ categorie, ds: ds as Parameters<typeof deDeLaTable>[0], ancetre }];
    });
    expect(portees.length).toBeGreaterThan(0);
    for (const { categorie, ds, ancetre } of portees) {
      const avantDe = deDeLaTable(ds);
      const issue = enregistrer(categorie, entreesDeLaCategorie(categorie, bib)[0], 0, [{ ancetre, champ: 'die', valeur: { n: 0, sides: 10 } }]);
      expect(issue.ok, categorie).toBe(false);
      expect(deDeLaTable(ds), categorie).toEqual(avantDe);
    }
  });
});

describe('enregistrerEntree — les tables tirées s’éditent et le lecteur suit (#1667)', () => {
  afterEach(() => resetData());

  it('table d’effets : le dé et une rangée édités changent ce que tire le lecteur', () => {
    const tables = collectionDuCatalogue('effectTables', catalogueDuProcessus());
    const index = tables.findIndex((t) => t.id === 'allure-demoniaque-nurgle');
    const table = tables[index];
    expect(findTableEntry(findEffectTableById('allure-demoniaque-nurgle', catalogueDuProcessus()).entries, 10).label).toBe(table.entries[9].label);
    const entries = table.entries.map((r, i) => (i === table.entries.length - 1 ? { ...r, max: 20, label: 'Rangée éditée' } : r));
    expect(confirmee(enregistrer('effectTables', { ...table, die: { n: 1, sides: 20 }, entries }, index)).ok).toBe(true);
    expect(effectTableDie('allure-demoniaque-nurgle', catalogueDuProcessus()).sides).toBe(20);
    expect(findTableEntry(findEffectTableById('allure-demoniaque-nurgle', catalogueDuProcessus()).entries, 15).label).toBe('Rangée éditée');
  });

  it('Imparfaites : une rangée, puis le dé d’une table, édités changent ce que tire le lecteur', () => {
    const index = collectionDuCatalogue('imparfaites', catalogueDuProcessus()).findIndex((t) => t.id === 'miscast-mineure-vdm');
    const table = collectionDuCatalogue('imparfaites', catalogueDuProcessus())[index];
    // Lecture AVANT l'édition : le lecteur mémoïsé est construit, l'édition doit l'invalider.
    expect(miscastRowAt(table.id, 1, catalogueDuProcessus()).label).toBe(table.entries[0].label);
    const editee = { ...table, entries: table.entries.map((r, i) => (i === 0 ? { ...r, label: 'Contrecoup édité' } : r)) };
    expect(confirmee(enregistrer('imparfaites', editee, index)).ok).toBe(true);
    expect(miscastRowAt(table.id, 1, catalogueDuProcessus()).label).toBe('Contrecoup édité');
    expect(confirmee(enregistrer('imparfaites', { ...editee, die: { n: 2, sides: 50 } }, index)).ok).toBe(true);
    expect(miscastDie(table.id, catalogueDuProcessus())).toMatchObject({ n: 2, sides: 50 });
  });

  it('Imparfaites : gravité et remplacement s’éditent ; ce que le schéma refuse, l’Atelier le refuse', () => {
    const index = collectionDuCatalogue('imparfaites', catalogueDuProcessus()).findIndex((t) => t.id === 'miscast-mineure-vdm');
    const table = collectionDuCatalogue('imparfaites', catalogueDuProcessus())[index];
    expect(miscastTableId('mineure', catalogueDuProcessus())).toBe('miscast-mineure');
    const avec = (tables: string[]) => ({ ...table, gravite: 'mineure', remplace: { tables, when: { ...table.remplace!.when, value: false } } });
    for (const [tables, motif] of [[['table-inconnue'], 'table-inconnue'], [['miscast-colere'], 'ne se remplace pas']] as const) {
      const refus = enregistrer('imparfaites', avec([...tables]), index);
      expect(refus.ok, motif).toBe(false);
      expect(JSON.stringify(refus)).toContain(motif);
    }
    expect(collectionDuCatalogue('imparfaites', catalogueDuProcessus())[index]).toBe(table);
    expect(confirmee(enregistrer('imparfaites', avec(['miscast-mineure']), index)).ok).toBe(true);
    expect(collectionDuCatalogue('imparfaites', catalogueDuProcessus())[index].gravite).toBe('mineure');
    expect(miscastTableId('mineure', catalogueDuProcessus())).toBe('miscast-mineure-vdm');
  });

  it('Dispersion : le dé édité est celui que tire le lecteur', () => {
    const rangees = collectionDuCatalogue('dispersion', catalogueDuProcessus());
    setDataset('dispersion', rangees.filter((r) => r.max <= 8));
    expect(confirmee(enregistrer('dispersion', rangees[0], 0, [{ ancetre: ancetreDeSonDe('dispersion', bibliothequeDe(catalogueDuProcessus()))!, champ: 'die', valeur: { n: 1, sides: 8 } }])).ok).toBe(true);
    expect(deDeDispersion()).toMatchObject({ n: 1, sides: 8 });
    // Face 8 du d8 = (+1, +1) ; 20 m → 10 tuiles.
    expect(scatter({ x: 0, y: 0 }, { x: 20, y: 20 }, 8, 20, 2, undefined)).toEqual({ x: 30, y: 30 });
  });

  it('Capricieux et Réaction au Statut : le dé édité est celui que tire le lecteur', () => {
    const capricieux = collectionDuCatalogue('tableauCapricieux', catalogueDuProcessus());
    setDataset('tableauCapricieux', capricieux.filter((r) => r.max <= 3));
    expect(confirmee(enregistrer('tableauCapricieux', capricieux[0], 0, [{ ancetre: ancetreDeSonDe('tableauCapricieux', bibliothequeDe(catalogueDuProcessus()))!, champ: 'die', valeur: { n: 1, sides: 3 } }])).ok).toBe(true);
    expect(deDuCapricieux(catalogueDuProcessus())).toMatchObject({ n: 1, sides: 3 });
    const reaction = collectionDuCatalogue('reactionAuStatut', catalogueDuProcessus());
    setDataset('reactionAuStatut', reaction.filter((r) => r.max <= 2));
    expect(confirmee(enregistrer('reactionAuStatut', reaction[0], 0, [{ ancetre: ancetreDeSonDe('reactionAuStatut', bibliothequeDe(catalogueDuProcessus()))!, champ: 'die', valeur: { n: 1, sides: 2 } }])).ok).toBe(true);
    expect(deDeReactionAuStatut(catalogueDuProcessus())).toMatchObject({ n: 1, sides: 2 });
  });
});

describe('mutationTables — références et couverture dans la transaction de l’atelier', () => {
  const fichier = 'mutationTables.json';
  const premierId = 'premiere-mutation-3915';
  const secondId = 'seconde-mutation-3915';
  const table = {
    id: 'table-de-corruption-3915',
    type: 'mutationTables' as const,
    label: 'Table de test',
    maison: 'Table de test', source: { book: 'livre-de-base', page: 1 },
    die: { n: 1, sides: 20 },
  };
  const rangs = [
    { id: premierId, min: 1, max: 10 },
    { id: secondId, min: 11, max: 20 },
  ];

  beforeEach(() => {
    const mutations = [premierId, secondId].map((id) => ({
      id, type: 'mutations' as const, label: id, maison: 'Mutation de test', source: { book: 'livre-de-base', page: 1 }, desc: 'Mutation de test.', kind: 'physique' as const,
    }));
    setDataset('mutations', [...collectionDuCatalogue('mutations', catalogueDuProcessus()), ...mutations]);
    setDataset('mutationTables', [...collectionDuCatalogue('mutationTables', catalogueDuProcessus()), { ...table, entries: rangs.map((r) => jugerSousCatalogue(catalogueDuProcessus(), () => rangee.parse(r))) }]);
  });
  afterEach(() => resetData());

  it.each([
    ['un identifiant absent du catalogue', [{ ...rangs[0], id: 'mutation-3915-inexistante' }, rangs[1]], /mutation-3915-inexistante.*absent du catalogue des mutations/],
    ['une borne basse hors du dé', [{ ...rangs[0], min: 0 }, rangs[1]], /commence à 0 au lieu de 1/],
    ['un trou entre deux rangées', [rangs[0], { ...rangs[1], min: 12 }], /commence à 12 au lieu de 11/],
    ['un chevauchement entre deux rangées', [rangs[0], { ...rangs[1], min: 10 }], /commence à 10 au lieu de 11/],
    ['deux bornes fractionnaires consécutives', [{ ...rangs[0], max: 9.5 }, { ...rangs[1], min: 10.5 }], /entier attendu/],
  ] as const)('refuse %s au schéma et restaure l’entrée', (_cas, entries, erreur) => {
    const index = collectionDuCatalogue('mutationTables', catalogueDuProcessus()).length - 1;
    const avant = collectionDuCatalogue('mutationTables', catalogueDuProcessus())[index];
    const editee = { ...table, entries };
    expect(validateDataset(fichier, [avant], catalogueDuProcessus())).toBeNull();
    expect(validateDataset(fichier, [editee], catalogueDuProcessus())).toMatch(erreur);
    const resultat = enregistrer('mutationTables', editee, index);
    expect(resultat).toEqual({ ok: false, erreurs: expect.arrayContaining([expect.stringMatching(erreur)]) });
    expect(collectionDuCatalogue('mutationTables', catalogueDuProcessus())[index]).toBe(avant);
  });

  it('désigne la mutation par son catalogue et protège son retrait', () => {
    const designe = designations('mutations', premierId, [], catalogueDuProcessus());
    expect(designe).toEqual([expect.stringContaining(`${fichier} › élément « ${table.id} »`)]);
    const mutations = collectionDuCatalogue('mutations', catalogueDuProcessus()).slice();
    const index = mutations.findIndex((m: { id: string }) => m.id === premierId);
    expect(supprimer('mutations', index, []).ok).toBe(false);
    expect(collectionDuCatalogue('mutations', catalogueDuProcessus())).toEqual(mutations);
  });
});

describe('designations et supprimerEntree — ce qui désigne une entrée, et son retrait (#4020)', () => {
  afterEach(() => resetData());
  const niveau = () => collectionDuCatalogue('careerLevels', catalogueDuProcessus())[0];

  it('un talent qu’un niveau de carrière accorde est désigné par lui, dit « fichier › chemin » ; une entrée neuve, par personne', () => {
    const cite = niveau().talents.flatMap((r) => ('id' in r ? [r.id] : []))[0];
    expect(designations('talents', cite, [], catalogueDuProcessus())).toContain(`careerLevels.json › élément « ${niveau().id} » › Talents du Niveau 1 › identifiant`);
    expect(confirmee(enregistrer('talents', { ...collectionDuCatalogue('talents', catalogueDuProcessus())[0], id: 'talent-sans-renvoi', label: 'Talent sans renvoi' }, -1)).ok).toBe(true);
    expect(designations('talents', 'talent-sans-renvoi', [], catalogueDuProcessus())).toEqual([]);
  });

  it('une entrée qui se désigne elle-même ne compte pas', () => {
    const entree = { ...collectionDuCatalogue('talents', catalogueDuProcessus())[0], id: 'talent-reflexif', label: 'Talent réflexif', passive: [{ op: 'grantTalent', talent: { id: 'talent-reflexif' } }] };
    expect(confirmee(enregistrer('talents', entree, -1)).ok).toBe(true);
    expect(designations('talents', 'talent-reflexif', [], catalogueDuProcessus())).toEqual([]);
  });

  it('une op posée dans une autre entrée désigne sa cible', () => {
    const base = collectionDuCatalogue('talents', catalogueDuProcessus())[0];
    expect(confirmee(enregistrer('talents', { ...base, id: 'talent-accorde', label: 'Talent accordé' }, -1)).ok).toBe(true);
    expect(confirmee(enregistrer('talents', { ...base, id: 'talent-qui-accorde', label: 'Talent qui accorde', passive: [{ op: 'grantTalent', talent: { id: 'talent-accorde' } }] }, -1)).ok).toBe(true);
    expect(designations('talents', 'talent-accorde', [], catalogueDuProcessus()).filter((d) => d.startsWith('talents.json › élément « talent-qui-accorde » › '))).toHaveLength(1);
  });

  it('une référence typée vers un autre espace qui porte le même id ne désigne pas', () => {
    const competence = niveau().skills.flatMap((c) => ('id' in c ? [c.id] : []))[0];
    const parLaCompetence = designations('skills', competence, [], catalogueDuProcessus()).filter((d) => d.startsWith(`careerLevels.json › élément « ${niveau().id} » › `));
    expect(parLaCompetence.length).toBeGreaterThan(0);
    expect(confirmee(enregistrer('talents', { ...collectionDuCatalogue('talents', catalogueDuProcessus())[0], id: competence, label: 'Talent homonyme' }, -1)).ok).toBe(true);
    const datasetsDeLId = new Map<string, Set<string>>();
    for (const d of Object.values(DATASET_DE_LA_CATEGORIE)) {
      const collection = suivreLeChemin(RACINES_VIVANTES[d.fichier], d.chemin);
      for (const e of Array.isArray(collection) ? (collection as { id?: unknown }[]) : []) {
        if (typeof e.id === 'string') datasetsDeLId.set(e.id, (datasetsDeLId.get(e.id) ?? new Set()).add(d.cle));
      }
    }
    const collisions = [...datasetsDeLId].filter(([, cles]) => cles.size > 1);
    const diagnostic = `${collisions.length} id(s) portés par plusieurs datasets, qu'une chaîne non typée désigne tous : ${collisions.slice(0, 20).map(([id, cles]) => `${id} (${[...cles].join(', ')})`).join(' ; ')}`;
    expect(designations('talents', competence, [], catalogueDuProcessus()).filter((d) => parLaCompetence.includes(d)), diagnostic).toEqual([]);
    expect(designations('talents', competence, [], catalogueDuProcessus()).filter((d) => d.startsWith(`skills.json › élément « ${competence} »`)), 'la clé d’identité de la compétence homonyme ne désigne pas').toEqual([]);
  });

  it('un paquet passé compte : sa référence le désigne, dite sous son fichier', () => {
    const repere = jugerSousCatalogue(catalogueDuProcessus(), () => reperesDuParse(projetSchema, versDisque(paquetDeTest))).find((r) => r.type === 'creature' && !r.parCle)!;
    const id = auChemin(paquetDeTest, repere.path) as string;
    const paquet = { fichier: 'paquet-de-test.json', projet: paquetDeTest };
    expect(designations('creatures', id, [paquet], catalogueDuProcessus()).filter((d) => d.startsWith('paquet-de-test.json › ')).length).toBeGreaterThan(0);
    expect(designations('creatures', id, [], catalogueDuProcessus()).filter((d) => d.startsWith('paquet-de-test.json › '))).toEqual([]);
  });

  it('supprimer une entrée désignée est refusé sans rien retirer', () => {
    const talents = collectionDuCatalogue('talents', catalogueDuProcessus()).slice();
    const cite = talents.findIndex((t) => t.id === niveau().talents.flatMap((r) => ('id' in r ? [r.id] : []))[0]);
    const issue = supprimer('talents', cite, []);
    expect(issue.ok).toBe(false);
    expect(issue.ok ? [] : issue.erreurs).toContain(`désignée par careerLevels.json › élément « ${niveau().id} » › Talents du Niveau 1 › identifiant`);
    expect(collectionDuCatalogue('talents', catalogueDuProcessus())).toEqual(talents);
  });

  it('supprimer une entrée que personne ne désigne la retire, et rend la source sans elle', () => {
    expect(confirmee(enregistrer('talents', { ...collectionDuCatalogue('talents', catalogueDuProcessus())[0], id: 'talent-a-retirer', label: 'Talent à retirer' }, -1)).ok).toBe(true);
    const issue = confirmee(supprimer('talents', collectionDuCatalogue('talents', catalogueDuProcessus()).findIndex((t) => (t.id as string) === 'talent-a-retirer'), []));
    expect(issue.ok).toBe(true);
    expect(issue.ok && issue.texte.includes('talent-a-retirer')).toBe(false);
    expect(collectionDuCatalogue('talents', catalogueDuProcessus()).some((t) => (t.id as string) === 'talent-a-retirer')).toBe(false);
  });

  it('une racine que son schéma refuse sans l’entrée laisse le dataset tel qu’avant', () => {
    const bandes = collectionDuCatalogue('advancementCosts', catalogueDuProcessus()).slice();
    const issue = supprimer('advancementCosts', 1, []);
    expect(issue.ok).toBe(false);
    expect(issue.ok ? '' : issue.erreurs.join('\n')).toMatch(/ne couvrent pas les Augmentations déjà achetées d'un seul tenant/);
    expect(collectionDuCatalogue('advancementCosts', catalogueDuProcessus())).toEqual(bandes);
    expect(collectionDuCatalogue('advancementCosts', catalogueDuProcessus())[1]).toBe(bandes[1]);
  });

  it('une configuration unique ne se supprime pas', () => {
    expect(supprimer('details', 0, [])).toEqual({ ok: false, erreurs: ['« details » n’est pas une liste d’entrées : rien ne s’y supprime'] });
  });
});
