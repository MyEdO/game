/**
 * Le tirage d'une Carrière sur le Tableau des Classes et Carrières aléatoires (`rollCareer`, LDB 05 l.214) : au dé de
 * la colonne de l'espèce, la rangée atteinte ; avec la portion, l'étendue qu'elle couvre remplacée (MDG 09 l.9) ;
 * le second lancer (`rollVariante`) au dé de sa variante (AA 02 l.109-113).
 */
import { describe, expect, it } from 'vitest';
import { rollCareer, rollVariante } from './creation';
import { deFixe, deMax, deMin } from './dice.testkit';
import { makeRNG } from './dice';
import { offreDuJet, varianteDe } from '../data/schemas/catalogue/carrieresAleatoires';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeCreation, catalogueDeCreationAuDe, REGLE_DE_LA_SUBSTITUTION } from './creationDeTest.testkit';

const cat = catalogueDeCreation();
const humain = entreeDe('species', 'humains-reiklander', cat)!;
const halfling = entreeDe('species', 'halflings', cat)!;

describe('rollCareer — au dé de la colonne, la rangée atteinte (LDB 05 l.214)', () => {
  it('chaque face tombe sur la rangée de la colonne qui la couvre', () => {
    const attendu = ['agitateur', 'agitateur', 'artisan', 'artisan', 'artisan', 'artisan', 'soldat', 'soldat', 'soldat', 'soldat'];
    expect(attendu.map((_, i) => rollCareer(humain, false, deFixe(i + 1), cat))).toEqual(attendu.map((id, i) => ({ roll: i + 1, id })));
  });

  it('la colonne est celle de l’espèce (`refCareer`)', () => {
    expect(rollCareer(halfling, false, deFixe(3), cat)).toEqual({ roll: 3, id: 'artisan' });
    expect(rollCareer(halfling, false, deFixe(6), cat)).toEqual({ roll: 6, id: 'soldat' });
  });

  it('le tirage suit le `die` de la colonne, jamais un d100 recopié', () => {
    const sous = catalogueDeCreationAuDe('humain', 4);
    const tires = new Set(Array.from({ length: 200 }, (_, i) => rollCareer(humain, false, makeRNG(i + 1), sous).id));
    expect(tires, 'un 1d4 n’atteint que les rangées de 1 à 4').toEqual(new Set(['agitateur', 'artisan']));
    expect(rollCareer(humain, false, deMin, sous).roll).toBe(1);
    expect(rollCareer(humain, false, deMax, sous).roll).toBe(4);
  });
});

describe('rollCareer avec la portion : l’étendue qu’elle couvre est remplacée (MDG 09 l.9)', () => {
  it('dans l’étendue, la rangée de la portion ; hors d’elle, celle de la colonne', () => {
    expect([1, 3, 4, 5, 6, 7].map((r) => rollCareer(humain, true, deFixe(r), cat).id))
      .toEqual(['agitateur', 'marin-cotier', 'marin-cotier', 'enqueteur', 'enqueteur', 'soldat']);
  });

  it('une colonne sans portion reste intacte avec le remplacement demandé', () => {
    for (let r = 1; r <= 10; r++) expect(rollCareer(halfling, true, deFixe(r), cat)).toEqual(rollCareer(halfling, false, deFixe(r), cat));
  });

  it('avec la portion, le tirage garde le dé de sa colonne', () => {
    expect(rollCareer(humain, true, deMax, catalogueDeCreationAuDe('humain', 6)).roll).toBe(6);
  });
});

describe('le second lancer et ce que le jet offre (AA 02 l.109-128 ; ADE I 07 l.9-11)', () => {
  it('le second lancer suit le `die` de sa variante, jamais celui de la colonne', () => {
    const variante = varianteDe('soldat', humain, cat)!;
    expect(rollVariante(variante, deMax)).toEqual({ roll: 4, id: 'joueur-d-epee' });
    const jets = Array.from({ length: 200 }, (_, i) => rollVariante(variante, makeRNG(i + 1)).roll);
    expect(Math.max(...jets), 'un 1d4 ne dépasse pas 4').toBe(4);
  });

  it('le second lancer offre sa carrière si elle est admise à la race ; sinon la carrière tirée reste', () => {
    const jet = rollCareer(halfling, false, deFixe(6), cat);
    expect(offreDuJet(halfling, { ...jet, second: rollVariante(varianteDe(jet.id, halfling, cat)!, deFixe(3)) }, cat)).toEqual(['archer']);
    expect(offreDuJet(halfling, { ...jet, second: rollVariante(varianteDe(jet.id, halfling, cat)!, deFixe(4)) }, cat)).toEqual(['soldat']);
  });

  it('la substitution de la carrière tirée ne s’offre que sous sa règle optionnelle', () => {
    const jet = rollCareer(halfling, false, deFixe(6), cat);
    expect(offreDuJet(halfling, jet, cat)).toEqual(['soldat']);
    expect(offreDuJet(halfling, jet, catalogueDeCreation({ regles: { [REGLE_DE_LA_SUBSTITUTION]: true } }))).toEqual(['soldat', 'chevaucheur-de-blaireau']);
  });
});
