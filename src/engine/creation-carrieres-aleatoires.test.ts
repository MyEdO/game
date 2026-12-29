/**
 * La Carrière qu'un jet atteint sur le Tableau des Classes et Carrières aléatoires (`carriereAuJet`, LDB 05 l.214) : au dé
 * de la colonne de l'espèce (`tableDeCarrieres`), la rangée atteinte ; avec la portion, l'étendue qu'elle couvre remplacée
 * (MDG 09 l.9) ; le second lancer (`varianteAuJet`) au dé de sa variante (AA 02 l.109-113). Le dé tombe à la porte des jets.
 */
import { describe, expect, it } from 'vitest';
import { carriereAuJet, varianteAuJet } from './creation';
import { deDeLaTableTiree } from './tables';
import { offreDuJet, tableDeCarrieres, varianteDe } from '../data/schemas/catalogue/carrieresAleatoires';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeCreation, catalogueDeCreationAuDe, REGLE_DE_LA_SUBSTITUTION } from './creationDeTest.testkit';

const cat = catalogueDeCreation();
const humain = entreeDe('species', 'humains-reiklander', cat)!;
const halfling = entreeDe('species', 'halflings', cat)!;

describe('carriereAuJet — au jet, la rangée de la colonne atteinte (LDB 05 l.214)', () => {
  it('chaque face tombe sur la rangée de la colonne qui la couvre', () => {
    const attendu = ['agitateur', 'agitateur', 'artisan', 'artisan', 'artisan', 'artisan', 'soldat', 'soldat', 'soldat', 'soldat'];
    expect(attendu.map((_, i) => carriereAuJet(humain, false, i + 1, cat))).toEqual(attendu.map((id, i) => ({ roll: i + 1, id })));
  });

  it('la colonne est celle de l’espèce (`refCareer`)', () => {
    expect(carriereAuJet(halfling, false, 3, cat)).toEqual({ roll: 3, id: 'artisan' });
    expect(carriereAuJet(halfling, false, 6, cat)).toEqual({ roll: 6, id: 'soldat' });
  });

  it('la table se tire au `die` de la colonne, jamais à un d100 recopié', () => {
    const sous = catalogueDeCreationAuDe('humain', 4);
    expect(tableDeCarrieres(humain.refCareer?.id, false, sous).die).toMatchObject({ n: 1, sides: 4 });
    expect(new Set([1, 2, 3, 4].map((jet) => carriereAuJet(humain, false, jet, sous).id)), 'un 1d4 n’atteint que les rangées de 1 à 4').toEqual(new Set(['agitateur', 'artisan']));
  });
});

describe('carriereAuJet avec la portion : l’étendue qu’elle couvre est remplacée (MDG 09 l.9)', () => {
  it('dans l’étendue, la rangée de la portion ; hors d’elle, celle de la colonne', () => {
    expect([1, 3, 4, 5, 6, 7].map((r) => carriereAuJet(humain, true, r, cat).id))
      .toEqual(['agitateur', 'marin-cotier', 'marin-cotier', 'enqueteur', 'enqueteur', 'soldat']);
  });

  it('une colonne sans portion reste intacte avec le remplacement demandé', () => {
    for (let r = 1; r <= 10; r++) expect(carriereAuJet(halfling, true, r, cat)).toEqual(carriereAuJet(halfling, false, r, cat));
  });

  it('avec la portion, la table garde le dé de sa colonne', () => {
    expect(tableDeCarrieres(humain.refCareer?.id, true, catalogueDeCreationAuDe('humain', 6)).die).toMatchObject({ n: 1, sides: 6 });
  });
});

describe('le second lancer et ce que le jet offre (AA 02 l.109-128 ; ADE I 07 l.9-11)', () => {
  it('le second lancer se tire au `die` de sa variante, jamais à celui de la colonne', () => {
    const variante = varianteDe('soldat', humain, cat)!;
    expect(deDeLaTableTiree(variante)).toMatchObject({ n: 1, sides: 4 });
    expect(varianteAuJet(variante, 4)).toEqual({ roll: 4, id: 'joueur-d-epee' });
  });

  it('le second lancer offre sa carrière si elle est admise à la race ; sinon la carrière tirée reste', () => {
    const jet = carriereAuJet(halfling, false, 6, cat);
    expect(offreDuJet(halfling, { ...jet, second: varianteAuJet(varianteDe(jet.id, halfling, cat)!, 3) }, cat)).toEqual(['archer']);
    expect(offreDuJet(halfling, { ...jet, second: varianteAuJet(varianteDe(jet.id, halfling, cat)!, 4) }, cat)).toEqual(['soldat']);
  });

  it('la substitution de la carrière tirée ne s’offre que sous sa règle optionnelle', () => {
    const jet = carriereAuJet(halfling, false, 6, cat);
    expect(offreDuJet(halfling, jet, cat)).toEqual(['soldat']);
    expect(offreDuJet(halfling, jet, catalogueDeCreation({ regles: { [REGLE_DE_LA_SUBSTITUTION]: true } }))).toEqual(['soldat', 'chevaucheur-de-blaireau']);
  });
});
