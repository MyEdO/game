/**
 * Une Caractéristique d'espèce tirée d'un profil à 5 (base −5) : sous la création 4e, un seul d10, aux deux sites de
 * tirage, le brouillon (`draftChars`, `buildHero`) et le moteur (`createHero`) ; sous `creation-5e`, base plus 2d10,
 * plancher 0. LDB 06 l.21-23 ; LDB 77 l.107, l.109 ; CRB 102 l.19 (MyEdO/game#5216)
 */
import { describe, it, expect } from 'vitest';
import { composerLeJeu } from '../../hote/catalogue';
import { CARACTERISTIQUES_DU_LIVRE, ESPECE_DU_LIVRE, livreDUneEspece } from '../../hote/catalogue.testkit';
import { CHAR_KEYS, type CharKey } from '../../engine/types';
import { createHero, fluxDeCreation } from '../../engine/character';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { buildHero } from './choixDuBrouillon';
import { carrieresOffertes, newDraft, withCareer, withSpecies } from './tiragesDuBrouillon';
import { charRollPairs, draftChars, withAssignment, withCharMode } from './brouillon';
import { avecLesFaces, brouillonAuxJets } from './remplir.testkit';
import { rubriquesDeLaPage } from './vueDeLaCreation';

const SOC: CharKey = 'sociabilite';
const I_SOC = CHAR_KEYS.indexOf(SOC);
const livre = livreDUneEspece({ ...CARACTERISTIQUES_DU_LIVRE, [SOC]: -5 });
const cat4e = composerLeJeu({ regles: { 'creation-signes-astraux': false }, livre });
const cat5e = composerLeJeu({ regles: { 'creation-5e': true }, livre });
const GRAINES = Array.from({ length: 200 }, (_, i) => i + 1);
const UN_D10 = Array.from({ length: 10 }, (_, i) => i + 1);
/** Les vingt faces dont chaque paire ouvre sur `a` et se ferme sur une face qui varie d'une Caractéristique à l'autre. */
const faces = (a: number) => CHAR_KEYS.flatMap((_k, i) => [a, ((i + a) % 10) + 1]);
/** Les vingt faces d'une paire par Caractéristique, toutes différentes. */
const VARIEES = CHAR_KEYS.flatMap((_k, i) => [i + 1, 10 - i]);

/** Le brouillon de l'espèce à Soc −5, dans sa première carrière offerte, ses dix jets tombés aux faces `f`. */
function tire(f: readonly number[], cat: Catalogue) {
  const d = withSpecies(newDraft(1, cat), ESPECE_DU_LIVRE);
  return avecLesFaces(withCareer(d, carrieresOffertes(d, cat)[0].id), f);
}
const valeurs = (xs: number[]) => [...new Set(xs)].sort((a, b) => a - b);

describe('sous la création 4e, la Caractéristique à base −5 ne lance qu’un d10 (LDB 77 l.107)', () => {
  it('tirée : la première face de sa paire, de 1 à 10 ; les autres gardent base plus 2d10', () => {
    const socs = UN_D10.map((a) => {
      const d = tire(faces(a), cat4e);
      const paires = charRollPairs(d);
      const chars = draftChars(d, cat4e);
      expect(CHAR_KEYS.map((k, i) => (k === SOC ? chars[k] - paires[i][0] : chars[k] - 20 - paires[i][0] - paires[i][1]))).toEqual(CHAR_KEYS.map(() => 0));
      return chars[SOC];
    });
    expect(valeurs(socs)).toEqual(UN_D10);
  });

  it('réassignée : la première face de la paire qu’elle tient (maison révisable #5216, LDB 77 l.109 ; LDB 06 l.23)', () => {
    const d = withCharMode(tire(VARIEES, cat4e), 'reassigne');
    const paires = charRollPairs(d);
    expect(CHAR_KEYS.map((_, j) => draftChars(withAssignment(d, SOC, j), cat4e)[SOC])).toEqual(paires.map(([a]) => a));
  });

  it('réassignée, chaque jet de la ligne affiche ce qu’il lui rapporte ; les lignes ordinaires, le total 2d10', () => {
    const d = withCharMode(tire(VARIEES, cat4e), 'reassigne');
    const ligne = (cle: CharKey) => {
      const r = rubriquesDeLaPage(d, 'chars', undefined, cat4e).find((x) => x.id === `carac/${cle}`);
      return r?.genre === 'choix' ? r.options.map((o) => (o.genre === 'jet' ? o.n : null)) : null;
    };
    expect(ligne(SOC)).toEqual(CHAR_KEYS.map((_, j) => draftChars(withAssignment(d, SOC, j), cat4e)[SOC]));
    expect(ligne('force')).toEqual(charRollPairs(d).map(([a, b]) => a + b));
  });

  it('le héros bâti la porte telle que le brouillon la tire', () => {
    const socs = UN_D10.map((a) => {
      const d = brouillonAuxJets(tire(faces(a), cat4e), 'presentation', cat4e);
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
    const socs = UN_D10.flatMap((a) => [1, 10].map((b) => {
      const d = tire(CHAR_KEYS.flatMap((k) => (k === SOC ? [a, b] : [5, 5])), cat5e);
      expect(draftChars(d, cat5e)[SOC]).toBe(Math.max(0, -5 + a + b));
      return draftChars(d, cat5e)[SOC];
    }));
    expect([Math.min(...socs), Math.max(...socs) > 10]).toEqual([0, true]);
  });
});
