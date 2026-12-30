import { describe, it, expect } from 'vitest';
import { collectionDuCatalogue } from './schemas/catalogue/catalogue';
import { findTableEntry } from '../engine/tables';
import { tableDesCritiquesDeStructure } from './schemas/catalogue/structureCriticals';
import { rangee } from './schemas/defs/combat/structure-criticals';
import { validateDataset } from './schemas/validate';
import structureCriticalsJson from './structure-criticals.json';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDuBanc();

describe('Blessures critiques sur une Structure (AA 10 l.116-127) — 3ᵉ famille du modèle de coque', () => {
  it('le schéma accepte la table, et REFUSE une rangée du milieu sans plafond (AA 10 l.116-127)', () => {
    expect(validateDataset('structure-criticals.json', structureCriticalsJson, cat)).toBeNull();
    const trouee = structuredClone(structureCriticalsJson);
    trouee.entries[1].max = null;
    expect(validateDataset('structure-criticals.json', trouee, cat)).toMatch(/la rangée « secouee » n'a pas de borne haute/);
  });

  it('dernière bande « 96 ou plus » sans plafond (AA 10 l.127), chaque entrée nommée + id + note', () => {
    for (const x of collectionDuCatalogue('structureCriticals', cat)) expect(x.id && x.label && x.note).toBeTruthy();
    expect(findTableEntry(tableDesCritiquesDeStructure(cat), 140).id, 'un dé effectif au-delà de 100 lit l’Effondrement').toBe('effondrement');
  });

  it('« T » = Blessure Triviale (0 PB, ne compte pas) ; « Effondrement » détruit', () => {
    const trivial = findTableEntry(tableDesCritiquesDeStructure(cat), 1); // Ébréchée
    expect(trivial.id).toBe('ebrechee');
    expect(trivial.blessures).toBe('triviale');
    const destroyed = findTableEntry(tableDesCritiquesDeStructure(cat), 100); // Effondrement
    expect(destroyed.id).toBe('effondrement');
    expect(destroyed.blessures).toBe('detruite');
  });

  it('Blessures par sévérité (Secouée 1 → Effondrement partiel 3)', () => {
    expect(findTableEntry(tableDesCritiquesDeStructure(cat), 40).blessures).toBe(1); // Secouée
    expect(findTableEntry(tableDesCritiquesDeStructure(cat), 65).blessures).toBe(2); // Ébranlée
    expect(findTableEntry(tableDesCritiquesDeStructure(cat), 85).id).toBe('effondrement-partiel');
    expect(findTableEntry(tableDesCritiquesDeStructure(cat), 85).blessures).toBe(3);
  });

  it.each(['triviale', 'detruite', 1])('la case Blessures dit « %s »', (blessures) => expect(rangee.shape.blessures.safeParse(blessures).success).toBe(true));
  it.each([0, -1, null, 'autre'])('la case Blessures refuse « %s »', (blessures) => expect(rangee.shape.blessures.safeParse(blessures).success).toBe(false));
});
