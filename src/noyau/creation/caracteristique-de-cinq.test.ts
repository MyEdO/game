/**
 * Une Caractéristique d'espèce tirée d'un profil à 5 (base −5) : sous la création 4e, un seul d10, aux deux sites de
 * tirage, le brouillon (`draftChars`, `buildHero`) et le moteur (`createHero`) ; sous `creation-5e`, base plus 2d10,
 * plancher 0. LDB 05 l.337-339 ; LDB 77 l.108, l.110 ; CRB 102 l.19 (MyEdO/game#5216)
 */
import { describe, it, expect } from 'vitest';
import { composerLeJeu } from '../../hote/catalogue';
import { CARACTERISTIQUES_DU_LIVRE, ESPECE_DU_LIVRE, livreDUneEspece } from '../../hote/catalogue.testkit';
import { CHAR_KEYS, type CharKey } from '../../engine/types';
import { createHero, fluxDeCreation } from '../../engine/character';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import {
  buildHero,
  carrieresOffertes,
  charRollPairs,
  draftChars,
  newDraft,
  rollDraftChars,
  withAssignment,
  withCareer,
  withCharMode,
  withSpecies,
} from './brouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { rubriquesDeLaPage } from './vueDeLaCreation';

const SOC: CharKey = 'sociabilite';
const I_SOC = CHAR_KEYS.indexOf(SOC);
const livre = livreDUneEspece({ ...CARACTERISTIQUES_DU_LIVRE, [SOC]: -5 });
const cat4e = composerLeJeu({ regles: { 'creation-signes-astraux': false }, livre });
const cat5e = composerLeJeu({ regles: { 'creation-5e': true }, livre });
const GRAINES = Array.from({ length: 200 }, (_, i) => i + 1);

/** Le brouillon de graine `seed` de l'espèce à Soc −5, dans sa première carrière offerte, ses dix jets tirés. */
function tire(seed: number, cat: Catalogue) {
  const d = withSpecies(newDraft(seed, cat), ESPECE_DU_LIVRE);
  return rollDraftChars(withCareer(d, carrieresOffertes(d, cat)[0].id));
}
const valeurs = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);
const UN_D10 = Array.from({ length: 10 }, (_, i) => i + 1);

describe('sous la création 4e, la Caractéristique à base −5 ne lance qu’un d10 (LDB 77 l.108)', () => {
  it('tirée : la première face de sa paire, de 1 à 10 sur les graines ; les autres gardent base plus 2d10', () => {
    const socs = GRAINES.map((g) => {
      const d = tire(g, cat4e);
      const paires = charRollPairs(d);
      const chars = draftChars(d, cat4e);
      expect(CHAR_KEYS.map((k, i) => (k === SOC ? chars[k] - paires[i][0] : chars[k] - 20 - paires[i][0] - paires[i][1]))).toEqual(CHAR_KEYS.map(() => 0));
      return chars[SOC];
    });
    expect(valeurs(socs)).toEqual(UN_D10);
  });

  it('réassignée : la première face de la paire qu’elle tient (maison révisable #5216, LDB 77 l.110 ; LDB 05 l.339)', () => {
    const d = rollDraftChars(withCharMode(tire(7, cat4e), 'reassigne'));
    const paires = charRollPairs(d);
    expect(CHAR_KEYS.map((_, j) => draftChars(withAssignment(d, SOC, j), cat4e)[SOC])).toEqual(paires.map(([a]) => a));
  });

  it('réassignée, chaque jet de la ligne affiche ce qu’il lui rapporte ; les lignes ordinaires, le total 2d10', () => {
    const d = rollDraftChars(withCharMode(tire(7, cat4e), 'reassigne'));
    const ligne = (cle: CharKey) => {
      const r = rubriquesDeLaPage(d, 'chars', undefined, cat4e).find((x) => x.id === `carac/${cle}`);
      return r?.genre === 'choix' ? r.options.map((o) => (o.genre === 'nombre' ? o.n : null)) : null;
    };
    expect(ligne(SOC)).toEqual(CHAR_KEYS.map((_, j) => draftChars(withAssignment(d, SOC, j), cat4e)[SOC]));
    expect(ligne('force')).toEqual(charRollPairs(d).map(([a, b]) => a + b));
  });

  it('le héros bâti la porte telle que le brouillon la tire', () => {
    const socs = GRAINES.map((g) => {
      const d = brouillonAuxJets(tire(g, cat4e), 'presentation', cat4e);
      const h = buildHero(d, idsDeTest, undefined, cat4e);
      expect(h.characteristics[SOC] - (h.charAdvances?.[SOC] ?? 0)).toBe(draftChars(d, cat4e)[SOC]);
      return draftChars(d, cat4e)[SOC];
    });
    expect(valeurs(socs)).toEqual(UN_D10);
  });

  it('le moteur (`createHero`) tire sous l’édition du héros : un d10 en 4e, base plus 2d10 en 5e', () => {
    const careerId = carrieresOffertes(withSpecies(newDraft(1, cat4e), ESPECE_DU_LIVRE), cat4e)[0].id;
    const socDuHeros = (seed: number, progression?: '5e') => {
      const h = createHero({ idNeuf: idsDeTest, speciesId: ESPECE_DU_LIVRE, careerId, label: 'H', seed, progression }, cat4e);
      return h.characteristics[SOC] - (h.charAdvances?.[SOC] ?? 0);
    };
    const des = (seed: number) => {
      const rng = fluxDeCreation(seed, 'caracteristiques', 0);
      return Array.from({ length: 2 * CHAR_KEYS.length }, () => rng.int(1, 10));
    };
    const socs = GRAINES.map((g) => {
      const d = des(g);
      expect([socDuHeros(g), socDuHeros(g, '5e')]).toEqual([d[2 * I_SOC], -5 + d[2 * I_SOC] + d[2 * I_SOC + 1]]);
      return socDuHeros(g);
    });
    expect(valeurs(socs)).toEqual(UN_D10);
  });
});

describe('sous `creation-5e`, la même espèce garde base plus 2d10, plancher 0 (CRB 102 l.19)', () => {
  it('tirée : −5 plus sa paire, ramené à 0 s’il est négatif', () => {
    const socs = GRAINES.map((g) => {
      const d = tire(g, cat5e);
      const [a, b] = charRollPairs(d)[I_SOC];
      expect(draftChars(d, cat5e)[SOC]).toBe(Math.max(0, -5 + a + b));
      return draftChars(d, cat5e)[SOC];
    });
    expect([Math.min(...socs), Math.max(...socs) > 10]).toEqual([0, true]);
  });
});
