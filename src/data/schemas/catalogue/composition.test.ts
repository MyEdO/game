/**
 * La composition d'un jeu et son contrôle (#5232, #5218, `docs/plans/2026-11-25-composition-d-un-jeu.md` P3 et P4) :
 * une modification remplace des champs d'une entrée sur son id, en gardant sa provenance ; le livre d'un jeu ajoute ses
 * entrées, sous sa source ; une composition incohérente est refusée, la chaîne cassée nommée.
 */
import { describe, expect, it } from 'vitest';
import { composer, entreeDuCoeurDe, entreeDe, offertASonEdition, type Catalogue } from './catalogue';
import { composerLaComposition, texteDuRefus, type CompositionDeclaree, type Livre, type ModificationDe, type Modifications } from './composition';
import { bibliothequeDe } from './catalogue';
import { catalogueDeTest, documentDeRaceDeTest, livreDe, type LivreDeTest } from './catalogueDeTest.testkit';
import { remplacerLesChamps, sousLaVariante } from '../../../engine/variantes';
import { gabaritDObjet } from '../../../engine/items/gabarit';
import { idDeFixture } from '../../idDeFixture.testkit';
import type { SourceRef } from '../grammaire/valeurs/source';
import { TAILLES_DU_BANC } from '../../../engine/tailles.testkit';

const ID_DU_LIVRE = 'livre-de-la-composition';
const LIVRE = idDeFixture('book', ID_DU_LIVRE);
const REGLE = idDeFixture('regleOptionnelle', 'regle-de-la-composition');
const SOURCE = { book: LIVRE, page: 1 };
const GROUPE = 'groupe-de-la-composition';
const OBJET = 'objet-de-la-composition';
const COMPETENCE = 'competence-de-la-composition';
const SPECIALISATION = 'specialisation-de-la-composition';
const GARDEE = { id: 'specialisation-gardee-de-la-composition', label: 'Spécialisation gardée', source: SOURCE };
const TAILLES = { ...TAILLES_DU_BANC, source: SOURCE };

/** La bibliothèque des seuls documents de `livre`, sans les règles du banc. */
const bibliotheque = (livre: LivreDeTest) => ({ ...bibliothequeDe(catalogueDeTest(livre)), 'regles.json': [] });

/** La bibliothèque des documents du livre de test. */
const BIB = bibliotheque({
  'sizes.json': TAILLES,
  'books.json': [{ id: ID_DU_LIVRE, type: 'books', label: 'Livre de la composition', abbr: 'LDC', langue: null, folder: null }],
  'races.json': [documentDeRaceDeTest('humain', SOURCE)],
  'reglesOptionnelles.json': [
    { id: REGLE, type: 'reglesOptionnelles', label: 'Règle de la composition', citation: 'LDB 12 l.127', source: SOURCE, group: 'Test', kind: 'flag', default: false },
  ],
  'weaponGroups.json': [
    {
      id: GROUPE, type: 'weaponGroups', label: 'Groupe de la composition', kind: 'inventory', source: SOURCE,
      variants: [{ when: { rule: REGLE }, source: { book: LIVRE, page: 2 } }],
    },
    { id: 'armure-de-la-composition', type: 'weaponGroups', label: 'Armure de la composition', kind: 'armour', matiere: 'leather', couche: 1, seuil: 0, source: SOURCE },
  ],
  'trappings.json': [{
    id: OBJET, type: 'trappings', label: 'Objet de la composition', accord: 'masculin', categorie: 'trapping', subType: null, availability: null,
    qualities: [], price: null, source: SOURCE,
    variants: [{ when: { rule: REGLE }, availability: 'rare' }],
  }],
});

/** Le catalogue de `regles` et `modifications` sur la bibliothèque du livre de test, qui doit être accepté. */
function composee(modifications: Modifications, regles: Catalogue['composition']['regles'] = {}, bib = BIB): Catalogue {
  const r = composerLaComposition(bib, { regles, modifications });
  if (!r.ok) throw new Error(JSON.stringify(r.refus));
  return r.catalogue;
}

describe('composerLaComposition — une modification remplace des champs sur l’id, sa provenance gardée', () => {
  it('remplace le champ déclaré, hérite des autres et garde `source`', () => {
    const cat = composee({ weaponGroups: { [GROUPE]: { label: 'Groupe renommé' } } });
    expect(entreeDe('weaponGroups', GROUPE, cat)).toMatchObject({ id: GROUPE, label: 'Groupe renommé', kind: 'inventory', source: SOURCE });
  });

  it('l’entrée modifiée perd ses `variants`, sa variante active appliquée', () => {
    const cat = composee({ weaponGroups: { [GROUPE]: { label: 'Groupe renommé' } } }, { [REGLE]: true });
    const modifiee = entreeDe('weaponGroups', GROUPE, cat);
    expect(modifiee).toMatchObject({ label: 'Groupe renommé', source: { book: LIVRE, page: 2 } });
    expect(modifiee).not.toHaveProperty('variants');
  });

  it('sans modification, la composition est celle de `composer` sous ses règles', () => {
    const r = composerLaComposition(BIB, { regles: { [REGLE]: true }, modifications: {} });
    expect(r.ok && r.catalogue.composition).toEqual({ regles: { [REGLE]: true } });
  });
});

/** La bibliothèque du livre de test, une compétence à spécialisations et une espèce qui en lit une. */
const BIB_A_LECTEUR = { ...BIB, ...bibliotheque({
  'skills.json': [{
    id: COMPETENCE, type: 'skills', label: 'Compétence de la composition', characteristic: 'dexterite', acces: 'base', desc: 'Compétence de test',
    specs: [{ id: SPECIALISATION, label: 'Spécialisation de la composition', source: SOURCE }, GARDEE], source: SOURCE,
  }],
  'carrieres-aleatoires.json': [{
    id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la composition', source: SOURCE,
    tableauDuLdb: true, die: { n: 1, sides: 10 }, entries: [],
  }],
  'species.json': [{
    id: 'espece-de-la-composition', type: 'species', label: 'Espèce de la composition', source: SOURCE,
    refChar: { id: 'humain' }, refCareer: { id: 'humain' }, movement: 4, fate: { fate: 0, resilience: 0, extra: 0 },
    skills: [{ id: COMPETENCE, spec: SPECIALISATION }], talents: [], grantGroups: [],
    baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
      dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
  }],
}) };

describe('remplacerLesChamps — un texte demandé à la lecture ne se lit pas à la composition (#7810)', () => {
  it('l’accesseur passe à la copie, la variante et la modification comprises ; un champ nul de l’une ou de l’autre se retire', () => {
    const lus: string[] = [];
    const aLaDemande = (cle: string) => ({ enumerable: true, configurable: true, get: () => { lus.push(cle); return cle; } });
    const base = Object.defineProperties({ id: 'a', note: 'n', renvoi: 'r', variants: [] }, { desc: aLaDemande('base'), maison: aLaDemande('maison') });
    const variante = Object.defineProperties({ when: { coeur: '5e' as const }, note: null }, { desc: aLaDemande('variante') });
    const effective = remplacerLesChamps<{ id?: string; renvoi?: string }>(sousLaVariante(base, variante), { id: 'b', renvoi: null });
    expect(lus).toEqual([]);
    expect(effective).toEqual({ id: 'b', desc: 'variante', maison: 'maison', variants: [] });
  });
});

describe('composer — la prose d’un livre en VO se dit à sa lecture (#7977)', () => {
  it('la composition ne lit ni la prose ni son adresse au livre ; la lecture dit la VO une fois et rend le français tel quel', () => {
    const lus: string[] = [];
    const aLaDemande = (cle: string, valeur: unknown) => ({ enumerable: true, configurable: true, get: () => { lus.push(cle); return valeur; } });
    const entree = (id: string, book: string) =>
      Object.defineProperties({ id }, { desc: aLaDemande(`${id}.desc`, `prose de ${id}`), descRef: aLaDemande(`${id}.descRef`, { book }) });
    const cat = composer({
      'books.json': [{ id: 'livre-vo', langue: 'VO' }, { id: 'livre-vf', langue: 'VF' }],
      'regles.json': [entree('vo', 'livre-vo'), entree('vf', 'livre-vf'), { id: 'muette', etapes: Object.defineProperty([], 0, aLaDemande('liste', 'un long texte')) }],
    }, { regles: {}, proseVO: 'enClair' }, () => 'effet en clair');
    expect(lus).toEqual([]);
    const lire = () => ['vo', 'vf', 'muette'].map((id) => (cat['regles.json'] as unknown as { id: string; desc?: string }[]).find((e) => e.id === id)?.desc);
    expect(lire()).toEqual(['effet en clair', 'prose de vf', undefined]);
    const unFois = lus.length;
    expect([lire(), lus.length]).toEqual([['effet en clair', 'prose de vf', undefined], unFois]);
  });

  it('la prose qu’un jeu écrit à la place de celle d’un livre VO se lit telle quelle, sans l’adresse au livre', () => {
    const adresse = { book: 'livre-vo', ch: '01', parts: [] };
    const cat = composer({
      'books.json': [{ id: 'livre-vo', langue: 'VO' }],
      'talents.json': [{ id: 'ecrit', desc: 'prose du livre', descRef: adresse }, { id: 'renomme', desc: 'prose du livre', descRef: adresse }],
    }, { regles: {}, proseVO: 'enClair', modifications: { talents: { ecrit: { desc: 'prose du jeu' }, renomme: { label: 'Autre nom' } } } } as never, () => 'effet en clair'); // ids de fixture
    const lus = (cat['talents.json'] as unknown as { id: string; desc?: string; descRef?: unknown }[]).map((e) => [e.id, e.desc, e.descRef]);
    expect(lus).toEqual([['ecrit', 'prose du jeu', undefined], ['renomme', 'effet en clair', adresse]]);
  });
});

describe('composerLaComposition — une composition incohérente est refusée, la chaîne cassée nommée', () => {
  it('une modification sans entrée est `modification-orpheline`', () => {
    expect(composerLaComposition(BIB, { regles: {}, modifications: { weaponGroups: { 'groupe-absent': { label: 'Absent' } } } }))
      .toEqual({ ok: false, refus: [{ kind: 'modification-orpheline', cle: 'weaponGroups', id: 'groupe-absent' }] });
  });

  it('retirer une spécialisation qu’un lecteur emploie est `modification-invalide`, avec la chaîne', () => {
    expect(composee({ skills: { [COMPETENCE]: { label: 'Compétence renommée' } } }, {}, BIB_A_LECTEUR)).toBeDefined();
    const r = composerLaComposition(BIB_A_LECTEUR, { regles: {}, modifications: { skills: { [COMPETENCE]: { specs: [GARDEE] } } } });
    expect(r).toMatchObject({ ok: false, refus: [{ kind: 'modification-invalide', fichier: 'species.json', chaine: ['skills.json', 'species.json'] }] });
    expect(!r.ok && r.refus[0]?.kind === 'modification-invalide' && r.refus[0].message).toContain(SPECIALISATION);
  });

  it('une faute dans un document modifié est UN refus, qui nomme ce document et non un autre document modifié qu’il lit', () => {
    const r = composerLaComposition(BIB_A_LECTEUR, { regles: {}, modifications: {
      skills: { [COMPETENCE]: { label: 'Compétence renommée' } },
      species: { 'espece-de-la-composition': { skills: [{ id: COMPETENCE, spec: 'specialisation-absente' }] } },
    } });
    expect(r).toEqual({ ok: false, refus: [{ kind: 'modification-invalide', fichier: 'species.json', message: expect.stringContaining('specialisation-absente') }] });
  });
});

describe('livreDe — le livre d’un catalogue le recompose', () => {
  it('sous ses règles et son cœur', () => {
    const compositions: LivreDeTest[] = [{ regles: { 'priere-conviction': true } }, { regles: {}, coeur: '5e' }];
    for (const composition of compositions) {
      expect(catalogueDeTest(livreDe(catalogueDeTest(composition))).composition).toEqual(composition);
    }
  });
});

describe('la fiche du cœur d’une entrée modifiée porte la modification, sans figer de variante', () => {
  it('l’objet né sous la variante active porte la modification ; la règle coupée, il garde la modification', () => {
    const modifications = { trappings: { [OBJET]: { label: 'Objet renommé' } } };
    const sousLaVariante = composee(modifications, { [REGLE]: true });
    expect(entreeDe('trappings', OBJET, sousLaVariante)).toMatchObject({ label: 'Objet renommé', availability: 'rare' });
    expect(gabaritDObjet(OBJET, undefined, undefined, sousLaVariante)).toMatchObject({ trappingId: OBJET, label: 'Objet renommé' });
    expect(entreeDuCoeurDe('trappings', OBJET, sousLaVariante)).toMatchObject({ label: 'Objet renommé', availability: null });

    const regleCoupee = composee(modifications);
    expect(entreeDe('trappings', OBJET, regleCoupee)).toMatchObject({ label: 'Objet renommé', availability: null });
  });
});

describe('les types de la composition ferment ce que le contrôle ne juge pas', () => {
  it('refuse une règle inconnue, une modification d’identité, une collection à chemin et des modifications non jugées', () => {
    // @ts-expect-error — une clé hors du registre des règles optionnelles.
    const regleInconnue: CompositionDeclaree = { regles: { 'regle-inconnue-de-la-composition': true } };
    // @ts-expect-error — l'identité d'une entrée ne se modifie pas.
    const identite: Modifications = { weaponGroups: { [GROUPE]: { id: 'autre-groupe' } } };
    // @ts-expect-error — une collection à chemin (`artilleryMisfire`, au bout de `entries`) ne se modifie pas.
    type AChemin = ModificationDe<'artilleryMisfire'>;
    const nonJugees: Modifications = { weaponGroups: { [GROUPE]: { label: 'Groupe renommé' } } };
    // @ts-expect-error — `composer` n'applique que des modifications jugées par `composerLaComposition`.
    const catalogue = composer(BIB, { regles: {}, modifications: nonJugees });
    expect([regleInconnue, identite, catalogue, null as AChemin | null]).toHaveLength(4);
  });
});

const LIVRE_DU_PROJET = 'livre-du-projet-de-la-composition';
const SOURCE_DU_PROJET = { book: idDeFixture('book', LIVRE_DU_PROJET) };
const ESPECE_DU_LIVRE = 'espece-du-livre-de-la-composition';
const ESPECE_DE_BASE = idDeFixture('species', 'espece-de-base-de-la-composition');
const CREATURE = 'creature-de-la-composition';
const CLASSE = idDeFixture('classe', 'classe-de-la-composition');
const CARRIERE = 'carriere-de-la-composition';
const CARACTERISTIQUES = { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
  dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 };

/** Une espèce sans compétence ni talent, sous la source `source`. */
const espece = (id: string, source: SourceRef) => ({
  id, type: 'species' as const, label: `Espèce ${id}`, source, refChar: { id: 'humain' as const }, refCareer: { id: 'humain' as const },
  movement: 4, fate: { fate: 0, resilience: 0, extra: 0 }, skills: [], talents: [], grantGroups: [], baseChar: CARACTERISTIQUES,
});

/** La bibliothèque d'un jeu à livre : celle du livre de test, une colonne de carrières, une espèce, une créature de cette
 *  espèce et une carrière. */
const BASE_DU_PROJET = { ...BIB, ...bibliotheque({
  'sizes.json': TAILLES,
  'carrieres-aleatoires.json': [{
    id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la composition', source: SOURCE,
    tableauDuLdb: true, die: { n: 1, sides: 10 }, entries: [{ id: CARRIERE, min: 1, max: 10 }],
  }],
  'creatures.json': [{
    id: CREATURE, type: 'creatures', label: 'Créature de la composition', source: SOURCE, titre: null, folder: null,
    char: {}, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: ESPECE_DE_BASE }, sansRecolte: 'Créature de banc.',
  }],
  'species.json': [espece(ESPECE_DE_BASE, SOURCE)],
  'classes.json': [{ id: CLASSE, type: 'classes', label: 'Classe de la composition', desc: 'Classe de test.', source: SOURCE, trappings: [] }],
  'careers.json': [{ id: CARRIERE, type: 'careers', label: 'Carrière de la composition', desc: 'Carrière de test.', source: SOURCE, class: { id: CLASSE } }],
}) };

/** Le livre d'un projet : son entrée `books`, et une espèce jouable sous les deux procédures, tirée du bestiaire. */
const LIVRE_DU_JEU: Livre = {
  'books.json': [{ id: LIVRE_DU_PROJET, type: 'books', label: 'Livre du projet de la composition', abbr: 'LPC', langue: null, folder: null, sansFolio: true }],
  'species.json': [{ ...espece(ESPECE_DU_LIVRE, SOURCE_DU_PROJET), profilStandard: { id: CREATURE } }],
  'especesCrb.json': [{
    id: ESPECE_DU_LIVRE, type: 'especesCrb', label: 'Espèce du livre', source: SOURCE_DU_PROJET,
    movement: 4, fate: 0, fortune: 0, baseChar: CARACTERISTIQUES, langues: [], skills: [], talents: [],
  }],
};

/** Le catalogue du livre `livre` sur la bibliothèque du jeu à livre, qui doit être accepté. */
function avecLivre(livre: Livre, regles: Catalogue['composition']['regles'] = {}): Catalogue {
  const r = composerLaComposition(BASE_DU_PROJET, { regles, livre });
  if (!r.ok) throw new Error(r.refus.map(texteDuRefus).join('\n'));
  return r.catalogue;
}

describe('composerLaComposition — le livre d’un jeu ajoute ses entrées à la bibliothèque, sous sa source', () => {
  it('une espèce du livre se lit au catalogue composé, avec son entrée du CRB, offerte aux deux éditions', () => {
    const cat = avecLivre(LIVRE_DU_JEU);
    const espece = entreeDe('species', ESPECE_DU_LIVRE, cat);
    expect(espece).toMatchObject({ source: SOURCE_DU_PROJET, profilStandard: { id: CREATURE } });
    expect(entreeDe('especesCrb', ESPECE_DU_LIVRE, cat)).toMatchObject({ source: SOURCE_DU_PROJET });
    expect(entreeDe('books', LIVRE_DU_PROJET, cat)).toMatchObject({ abbr: 'LPC' });
    expect(entreeDe('books', ID_DU_LIVRE, cat)).toBeDefined();
    expect([offertASonEdition(espece!, '4e', cat), offertASonEdition(espece!, '5e', cat)]).toEqual([true, true]);
  });

  it('deux catalogues, avec et sans livre : l’entrée du livre est invisible au second', () => {
    const avec = avecLivre(LIVRE_DU_JEU);
    const sans = composer(BASE_DU_PROJET, { regles: {} });
    expect(entreeDe('species', ESPECE_DU_LIVRE, avec)).toBeDefined();
    expect(entreeDe('species', ESPECE_DU_LIVRE, sans)).toBeUndefined();
  });

  it('une modification d’une entrée du livre est acceptée et appliquée', () => {
    const r = composerLaComposition(BASE_DU_PROJET, { regles: {}, livre: LIVRE_DU_JEU, modifications: { species: { [ESPECE_DU_LIVRE]: { label: 'Espèce du livre renommée' } } } });
    expect(r.ok && entreeDe('species', ESPECE_DU_LIVRE, r.catalogue)).toMatchObject({ label: 'Espèce du livre renommée', source: SOURCE_DU_PROJET });
  });

  it('une entrée du livre à `variants` est effective sous les règles de la composition', () => {
    const objet = {
      id: 'objet-du-livre-de-la-composition', type: 'trappings', label: 'Objet du livre', accord: 'masculin', categorie: 'trapping', subType: null,
      availability: null, qualities: [], price: null, source: SOURCE, variants: [{ when: { rule: REGLE }, availability: 'rare' }],
    };
    expect(entreeDe('trappings', objet.id, avecLivre({ 'trappings.json': [objet] }, { [REGLE]: true }))).toMatchObject({ availability: 'rare' });
    expect(entreeDe('trappings', objet.id, avecLivre({ 'trappings.json': [objet] }))).toMatchObject({ availability: null });
  });

  it('une recomposition sur `Catalogue.composition` garde le livre', () => {
    const cat = avecLivre(LIVRE_DU_JEU);
    const r = composerLaComposition(BASE_DU_PROJET, { ...cat.composition, regles: { [REGLE]: true } });
    expect(r.ok && entreeDe('species', ESPECE_DU_LIVRE, r.catalogue)).toMatchObject({ id: ESPECE_DU_LIVRE });
    expect(entreeDe('species', ESPECE_DU_LIVRE, composer(BASE_DU_PROJET, cat.composition))).toMatchObject({ id: ESPECE_DU_LIVRE });
  });
});

describe('composerLaComposition — un livre incohérent est refusé, la chaîne cassée nommée', () => {
  it('la `page` d’une source suit le folio de son livre : absente sous un livre `sansFolio`, présente sous un livre imprimé', () => {
    const [livreDuProjet] = LIVRE_DU_JEU['books.json']!;
    const fautes = {
      'page sous un livre sans folio': espece(ESPECE_DU_LIVRE, { ...SOURCE_DU_PROJET, page: 1 }),
      'page absente sous un livre imprimé': espece(ESPECE_DU_LIVRE, { book: LIVRE }),
    };
    for (const [faute, especeFautive] of Object.entries(fautes)) {
      const r = composerLaComposition(BASE_DU_PROJET, { regles: {}, livre: { 'books.json': [livreDuProjet], 'species.json': [especeFautive] } });
      expect(r, faute).toEqual({ ok: false, refus: [{ kind: 'ajout-invalide', fichier: 'species.json', message: expect.stringMatching(/folio/) }] });
    }
    expect(entreeDe('species', ESPECE_DU_LIVRE, avecLivre(LIVRE_DU_JEU))).toMatchObject({ source: { book: SOURCE_DU_PROJET.book } });
  });

  it('une carrière du livre qui exige une espèce absente est `ajout-invalide`', () => {
    const r = composerLaComposition(BASE_DU_PROJET, { regles: {}, livre: { 'careers.json': [{
      id: 'carriere-du-livre', type: 'careers', label: 'Carrière du livre', desc: 'Carrière du livre.', source: SOURCE, class: { id: CLASSE },
      aLaPlaceDe: { id: CARRIERE }, especesALaPlaceDe: ['espece-absente'],
    }] } });
    expect(r).toMatchObject({ ok: false, refus: [{ kind: 'ajout-invalide', fichier: 'careers.json' }] });
    expect(!r.ok && texteDuRefus(r.refus[0]!)).toMatch(/^ajout invalide : .*carriere-du-livre.*espece-absente/s);
  });

  it('une faute dans un document du livre est UN refus, qui nomme ce document et non un autre document du livre qui le lit', () => {
    const [livreDuProjet] = LIVRE_DU_JEU['books.json']!;
    const especeDuLivre = espece(ESPECE_DU_LIVRE, SOURCE_DU_PROJET);
    const fautes = {
      'mouvement invalide': [{ ...especeDuLivre, movement: 'quatre' }],
      'id doublé dans le livre': [especeDuLivre, especeDuLivre],
    };
    for (const [faute, especes] of Object.entries(fautes)) {
      const r = composerLaComposition(BASE_DU_PROJET, { regles: {}, livre: { 'books.json': [livreDuProjet], 'species.json': especes } });
      expect(r, faute).toEqual({ ok: false, refus: [{ kind: 'ajout-invalide', fichier: 'species.json', message: expect.stringContaining('species.json') }] });
    }
  });

  it('une entrée du livre qui reprend un id de la bibliothèque est `id-pris`', () => {
    const r = composerLaComposition(BASE_DU_PROJET, { regles: {}, livre: { 'books.json': [{ id: ID_DU_LIVRE, type: 'books', label: 'Doublon', abbr: 'DBL', langue: null, folder: null }] } });
    expect(r).toEqual({ ok: false, refus: [{ kind: 'id-pris', fichier: 'books.json', id: ID_DU_LIVRE }] });
    expect(!r.ok && texteDuRefus(r.refus[0]!)).toBe(`id pris : « ${ID_DU_LIVRE} » est déjà une entrée de books.json`);
  });

  it('un document du livre hors d’une liste de racine est `ajout-invalide`', () => {
    expect(composerLaComposition(BASE_DU_PROJET, { regles: {}, livre: { 'weather.json': [] } })).toEqual({ ok: false, refus: [{
      kind: 'ajout-invalide', fichier: 'weather.json',
      message: 'weather.json n\'est pas une liste d\'entrées à la racine de son document : un livre n\'y ajoute rien',
    }] });
  });
});
