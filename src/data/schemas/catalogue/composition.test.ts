/**
 * La composition d'un jeu et son contrôle (#5232, `docs/plans/2026-11-25-composition-d-un-jeu.md` P3 et P4) : une
 * modification remplace des champs d'une entrée sur son id, en gardant sa provenance ; une composition incohérente est
 * refusée, la chaîne cassée nommée.
 */
import { describe, expect, it } from 'vitest';
import { composer, entreeBruteDe, entreeDe, type Catalogue } from './catalogue';
import { composerLaComposition, type CompositionDeclaree, type ModificationDe, type Modifications } from './composition';
import { bibliothequeDe } from './catalogue';
import { catalogueDeTest } from './catalogueDeTest.testkit';
import { gabaritDObjet } from '../../../engine/items';
import { idDeFixture } from '../../idDeFixture.testkit';

const ID_DU_LIVRE = 'livre-de-la-composition';
const LIVRE = idDeFixture('book', ID_DU_LIVRE);
const REGLE = idDeFixture('regleOptionnelle', 'regle-de-la-composition');
const SOURCE = { book: LIVRE, page: 1 };
const GROUPE = 'groupe-de-la-composition';
const OBJET = 'objet-de-la-composition';
const COMPETENCE = 'competence-de-la-composition';
const SPECIALISATION = 'specialisation-de-la-composition';
const GARDEE = { id: 'specialisation-gardee-de-la-composition', label: 'Spécialisation gardée' };

/** La bibliothèque des documents du livre de test. */
const BIB = bibliothequeDe(catalogueDeTest({
  'books.json': [{ id: ID_DU_LIVRE, type: 'books', label: 'Livre de la composition', abbr: 'LDC', language: null, folder: null }],
  'reglesOptionnelles.json': [
    { id: REGLE, type: 'reglesOptionnelles', label: 'Règle de la composition', ref: 'LDB 12 l.127', source: SOURCE, group: 'Test', kind: 'flag', default: false },
  ],
  'weaponGroups.json': [
    {
      id: GROUPE, type: 'weaponGroups', label: 'Groupe de la composition', kind: 'inventory', source: SOURCE,
      variants: [{ when: { rule: REGLE }, source: { book: LIVRE, page: 2 } }],
    },
    { id: 'armure-de-la-composition', type: 'weaponGroups', label: 'Armure de la composition', kind: 'armour', material: 'leather', couche: 1, seuil: 0, source: SOURCE },
  ],
  'trappings.json': [{
    id: OBJET, type: 'trappings', label: 'Objet de la composition', categorie: 'trapping', subType: null, availability: null,
    qualities: [], price: null, source: SOURCE,
    variants: [{ when: { rule: REGLE }, availability: 'rare' }],
  }],
}));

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

describe('composerLaComposition — une composition incohérente est refusée, la chaîne cassée nommée', () => {
  it('une modification sans entrée est `modification-orpheline`', () => {
    expect(composerLaComposition(BIB, { regles: {}, modifications: { weaponGroups: { 'groupe-absent': { label: 'Absent' } } } }))
      .toEqual({ ok: false, refus: [{ kind: 'modification-orpheline', cle: 'weaponGroups', id: 'groupe-absent' }] });
  });

  it('retirer une spécialisation qu’un lecteur emploie est `modification-invalide`, avec la chaîne', () => {
    const bib = { ...BIB, ...bibliothequeDe(catalogueDeTest({
      'skills.json': [{
        id: COMPETENCE, type: 'skills', label: 'Compétence de la composition', characteristic: 'dexterite', acces: 'base', desc: 'Compétence de test',
        specs: [{ id: SPECIALISATION, label: 'Spécialisation de la composition' }, GARDEE], source: SOURCE,
      }],
      'carrieres-aleatoires.json': [{
        id: 'humain', type: 'carrieres-aleatoires', kind: 'colonne', label: 'Colonne de la composition', source: SOURCE,
        tableauDuLdb: true, die: { n: 1, sides: 10 }, entries: [],
      }],
      'species.json': [{
        id: 'espece-de-la-composition', type: 'species', label: 'Espèce de la composition', source: SOURCE, family: 'Test',
        refChar: 'humain', refCareer: 'humain', movement: 4, fate: { fate: 0, resilience: 0, extra: 0 },
        skills: [{ id: COMPETENCE, spec: SPECIALISATION }], talents: [], grantGroups: [],
        baseChar: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0,
          dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
      }],
    })) };
    expect(composee({ skills: { [COMPETENCE]: { label: 'Compétence renommée' } } }, {}, bib)).toBeDefined();
    const r = composerLaComposition(bib, { regles: {}, modifications: { skills: { [COMPETENCE]: { specs: [GARDEE] } } } });
    expect(r).toMatchObject({ ok: false, refus: [{ kind: 'modification-invalide', fichier: 'species.json', chaine: ['skills.json', 'species.json'] }] });
    expect(!r.ok && r.refus[0]?.kind === 'modification-invalide' && r.refus[0].message).toContain(SPECIALISATION);
  });
});

describe('la fiche brute d’une entrée modifiée porte la modification, sans figer de variante', () => {
  it('l’objet né sous la variante active porte la modification ; la règle coupée, il garde la modification', () => {
    const modifications = { trappings: { [OBJET]: { label: 'Objet renommé' } } };
    const sousLaVariante = composee(modifications, { [REGLE]: true });
    expect(entreeDe('trappings', OBJET, sousLaVariante)).toMatchObject({ label: 'Objet renommé', availability: 'rare' });
    expect(gabaritDObjet(OBJET, undefined, undefined, sousLaVariante)).toMatchObject({ trappingId: OBJET, label: 'Objet renommé' });
    expect(entreeBruteDe('trappings', OBJET, sousLaVariante)).toMatchObject({ label: 'Objet renommé', availability: null });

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
