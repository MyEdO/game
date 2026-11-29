/**
 * LES EMPLACEMENTS DE SAUVEGARDE sur le `Stockage` d'un hôte (#3041) : écrire, lire, lister, retirer ; une save
 * d'un autre format ou illisible est retirée à la lecture et son retrait CUMULÉ dans le témoin du même stockage
 * (#2404), pris une fois. Un stockage absent ou qui lève ne casse aucun geste. Deux jeux sur un même stockage ne lisent
 * ni ne retirent que leurs sauvegardes (MyEdO/game#5306).
 */
import { describe, it, expect } from 'vitest';
import {
  AUTO_SLOT, cleDEmplacement, ecrireLaSauvegarde, lireLaSauvegarde, listerLesSauvegardes, prendreLesRetraitsDeSauvegardes,
  retirerLaSauvegarde, type JeuQuiSauvegarde,
} from './sauvegardes';
import { etatInitialDuJeu, snapshotSave, type SaveGame } from '../noyau/index';
import type { Stockage } from '../lib/stockage';
import { stockageEnMemoire, stockageQuiLeve } from '../lib/stockage.testkit';

/** Un `Stockage` plein : l'écriture ne prend pas, sans lever. */
const plein: Stockage = { getItem: () => null, setItem: () => undefined, removeItem: () => undefined };

/** Le jeu des tests, sans contenu de projet. */
const JEU: JeuQuiSauvegarde = { id: 'jeu-de-test', formatDuContenu: null };

const save = (): SaveGame => snapshotSave(etatInitialDuJeu(), '2026-10-27T00:00:00.000Z');
const autreFormat = (): string => JSON.stringify({ ...save(), version: 'autre-format' });

describe('les emplacements de sauvegarde sur un stockage', () => {
  it('écrire puis lire rend la save ; lister la voit ; retirer vide l’emplacement', () => {
    const s = stockageEnMemoire();
    expect(ecrireLaSauvegarde(s, JEU, 2, save())).toBe(true);
    expect(lireLaSauvegarde(s, JEU, 2)).toEqual(save());
    expect(listerLesSauvegardes(s, JEU).map((m) => m?.slot ?? null)).toEqual([null, 2, null]);
    retirerLaSauvegarde(s, JEU, 2);
    expect(lireLaSauvegarde(s, JEU, 2)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([]);
  });

  it('quota plein, stockage qui lève ou absent : l’écriture rend `false`, la lecture `null`, sans lever', () => {
    expect(ecrireLaSauvegarde(plein, JEU, 1, save())).toBe(false);
    expect(ecrireLaSauvegarde(stockageQuiLeve, JEU, 1, save())).toBe(false);
    expect(ecrireLaSauvegarde(null, JEU, 1, save())).toBe(false);
    expect(lireLaSauvegarde(stockageQuiLeve, JEU, 1)).toBeNull();
    expect(listerLesSauvegardes(null, JEU)).toEqual([null, null, null]);
    expect(() => retirerLaSauvegarde(stockageQuiLeve, JEU, 1)).not.toThrow();
    expect(prendreLesRetraitsDeSauvegardes(stockageQuiLeve, JEU)).toEqual([]);
  });

  it('une save d’un autre format est jetée à la lecture, et son retrait témoigné une fois', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 1), autreFormat());
    expect(lireLaSauvegarde(s, JEU, 1)).toBeNull();
    expect(s.contenu.has(cleDEmplacement(JEU, 1))).toBe(false);
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([{ slot: 1, cause: 'autreFormat' }]);
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([]);
  });

  it('deux lectures qui jettent deux emplacements avant la prise : les deux retraits, dans l’ordre', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 3), autreFormat());
    s.setItem(cleDEmplacement(JEU, AUTO_SLOT), 'pas du json');
    expect(lireLaSauvegarde(s, JEU, 3)).toBeNull();
    expect(lireLaSauvegarde(s, JEU, AUTO_SLOT)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([{ slot: 3, cause: 'autreFormat' }, { slot: AUTO_SLOT, cause: 'illisible' }]);
  });

  it('écrire sur une save d’un autre format l’écrase', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 1), autreFormat());
    expect(ecrireLaSauvegarde(s, JEU, 1, save())).toBe(true);
    expect(lireLaSauvegarde(s, JEU, 1)).toEqual(save());
  });

  it('un emplacement jeté, réécrit puis jeté de nouveau avant la prise : une seule entrée', () => {
    const s = stockageEnMemoire();
    s.setItem(cleDEmplacement(JEU, 1), autreFormat());
    expect(lireLaSauvegarde(s, JEU, 1)).toBeNull();
    s.setItem(cleDEmplacement(JEU, 1), 'pas du json');
    expect(lireLaSauvegarde(s, JEU, 1)).toBeNull();
    expect(prendreLesRetraitsDeSauvegardes(s, JEU)).toEqual([{ slot: 1, cause: 'autreFormat' }]);
  });
});

describe('deux jeux sur un même stockage (MyEdO/game#5306)', () => {
  const ROLE: JeuQuiSauvegarde = { id: 'jeu-de-role', formatDuContenu: null };
  const FORMAT_DE_LA_BANDE = 'format-de-la-bande';
  const BANDE: JeuQuiSauvegarde = { id: 'roguelite', formatDuContenu: FORMAT_DE_LA_BANDE };
  const saveDeLaBande = (): SaveGame => snapshotSave(
    { ...etatInitialDuJeu(), contenuDuProjet: { format: FORMAT_DE_LA_BANDE, donnees: { jour: 3 } } }, '2026-11-29T00:00:00.000Z');

  it('chaque jeu écrit sous ses clés et recharge sa save', () => {
    const s = stockageEnMemoire();
    expect(ecrireLaSauvegarde(s, ROLE, 1, save())).toBe(true);
    expect(ecrireLaSauvegarde(s, BANDE, 1, saveDeLaBande())).toBe(true);
    expect(cleDEmplacement(ROLE, 1)).not.toBe(cleDEmplacement(BANDE, 1));
    expect(lireLaSauvegarde(s, ROLE, 1)).toEqual(save());
    expect(lireLaSauvegarde(s, BANDE, 1)).toEqual(saveDeLaBande());
  });

  it('un contenu refusé ne retire que la save du jeu qui lit, et ne se dit qu’à lui', () => {
    const s = stockageEnMemoire();
    ecrireLaSauvegarde(s, ROLE, AUTO_SLOT, save());
    ecrireLaSauvegarde(s, BANDE, AUTO_SLOT, saveDeLaBande());
    const bandeSuivante: JeuQuiSauvegarde = { ...BANDE, formatDuContenu: 'format-suivant' };
    expect(lireLaSauvegarde(s, bandeSuivante, AUTO_SLOT)).toBeNull();
    expect(s.contenu.has(cleDEmplacement(BANDE, AUTO_SLOT))).toBe(false);
    expect(prendreLesRetraitsDeSauvegardes(s, ROLE)).toEqual([]);
    expect(prendreLesRetraitsDeSauvegardes(s, BANDE)).toEqual([{ slot: AUTO_SLOT, cause: 'autreContenu' }]);
    expect(lireLaSauvegarde(s, ROLE, AUTO_SLOT)).toEqual(save());
  });
});
