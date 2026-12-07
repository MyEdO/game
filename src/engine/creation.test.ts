import { tableTotale } from '../lib/tableTotale';
import { describe, it, expect } from 'vitest';
import type { RefASpecialisation } from '../data/schemas/grammaire/ref';
import { deMax, desEnSuite } from './dice.testkit';
import { makeRNG } from './dice';
import { findTableEntry } from './tables';
import { CHAR_KEYS, CharKey } from './types';
import {
  randomSpeciesTable,
  rollSpecies,
  rollCareer,
  validatePointBuy,
  POINT_BUY_TOTAL,
  rollInitialWealth,
  rollAge,
  rollHeight,
  rollEyes,
  rollHair,
  tirerLesDetails,
  rollStar,
  applyStarOps,
  XP_SPECIES_ACCEPTED,
  XP_CAREER_FIRST,
  XP_CAREER_TOP3,
  XP_CHARS_KEPT,
  XP_CHARS_REASSIGNED,
  XP_STAR_ROLLED,
} from './creation';
import { careersForSpecies, offreDuJet } from '../data/schemas/catalogue/carrieresAleatoires';
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle } from '../data/schemas/catalogue/catalogue';
import { libelleDeCouleur } from '../data/schemas/catalogue/creation';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDeCreation, LIVRE_DE_CREATION, REGLE_DE_L_OGRE, REGLE_DU_GNOME } from './creationDeTest.testkit';

const cat = catalogueDeCreation();
const species = collectionDuCatalogue('species', cat);
const findSpeciesById = (id: string) => entreeDe('species', id, cat);

describe('bonus de PX des choix aléatoires (LDB 04 l.91 / 05 l.208-341)', () => {
  it('valeurs verbatim', () => {
    expect(XP_SPECIES_ACCEPTED).toBe(20);
    expect(XP_CAREER_FIRST).toBe(50);
    expect(XP_CAREER_TOP3).toBe(25);
    expect(XP_CHARS_KEPT).toBe(50);
    expect(XP_CHARS_REASSIGNED).toBe(25);
  });
});

describe('rollStar — signe astral (ADE II, table d100)', () => {
  const signe = (id: string, min: number, max: number) => ({
    id, label: id, min, max, source: { book: 'archives-de-l-empire-2', page: 39 },
    desc: 'Un signe.', signe: 'Signe', classique: 'Classique', ascendant: 'Ascendant',
    dates: 'Dates', dieux: 'Dieux', apparence: 'Apparence',
  });

  // Les deux premiers sous-tirages n’ont ni le même rattachement ni la même partition.
  const groupes = (sides: number) => catalogueDeTest({
    'stars.json': {
      ...LIVRE_DE_CREATION['stars.json'],
      die: { n: 1, sides },
      sub: { die: { n: 1, sides: 4 } },
      entries: [
        { ...signe('variante-b2', 6, 8), sub: { min: 3, max: 4 } },
        { ...signe('variante-a2', 3, 5), sub: { min: 2, max: 4 } },
        signe('simple', 1, 2),
        { ...signe('variante-a1', 3, 5), sub: { min: 1, max: 1 } },
        { ...signe('variante-b1', 6, 8), sub: { min: 1, max: 2 } },
      ],
    },
  });

  it('chaque résultat est rattaché à sa propre plage principale, dans tout ordre', () => {
    const cat = groupes(8);
    expect(rollStar(desEnSuite([1]), cat)).toEqual({ roll: 1, id: 'simple' });
    expect(rollStar(desEnSuite([2]), cat)).toEqual({ roll: 2, id: 'simple' });
    for (let principal = 3; principal <= 8; principal++) {
      for (let secondaire = 1; secondaire <= 4; secondaire++) {
        const id = principal <= 5
          ? (secondaire === 1 ? 'variante-a1' : 'variante-a2')
          : (secondaire <= 2 ? 'variante-b1' : 'variante-b2');
        expect(rollStar(desEnSuite([principal, secondaire]), cat)).toEqual({ roll: principal, id });
      }
    }
  });

  it('un jet sans rangée nomme la table et le total, y compris pour le sous-tirage', () => {
    expect(() => rollStar(deMax, groupes(9))).toThrow(/signes astrologiques.*9/i);
    expect(() => rollStar(desEnSuite([8, 5]), groupes(8))).toThrow(/sous-tirage des signes astrologiques.*5/i);
  });

  it('les variantes d’une même plage sont atteintes aux bornes de leur sous-tirage, au dé du document (ADE II 03 l.63)', () => {
    expect([1, 2, 3, 4].map((face) => rollStar(desEnSuite([10, face]), cat).id)).toEqual([
      'signe-variante-a', 'signe-variante-a', 'signe-variante-b', 'signe-variante-b',
    ]);
  });
});

describe('applyStarOps — effet d\'un signe aux ATTRIBUTS DE DÉPART (ADE II 3 l.38)', () => {
  const baseChars = () => tableTotale(CHAR_KEYS, () => 30);

  it('XP_STAR_ROLLED = 25 (l.36)', () => {
    expect(XP_STAR_ROLLED).toBe(25);
  });

  it('applique les charMod (±carac) du signe', () => {
    const chars = baseChars();
    const talents: RefASpecialisation[] = [];
    applyStarOps('signe-a-caracteristiques', chars, CHAR_KEYS, (t) => talents.push(t), cat);
    expect(chars.sociabilite).toBe(32);
    expect(chars.intelligence).toBe(27);
    expect(talents).toEqual([]);
  });

  it('octroie le Talent + applique la pénalité', () => {
    const chars = baseChars();
    const talents: RefASpecialisation[] = [];
    applyStarOps('signe-a-talent', chars, CHAR_KEYS, (t) => talents.push(t), cat);
    expect(chars['force-mentale']).toBe(27);
    expect(talents).toEqual([{ id: 'chanceux' }]);
  });

  it('un charMod hors des Caractéristiques de l’espèce est ignoré (LDB 77 l.108)', () => {
    const chars = baseChars();
    applyStarOps('signe-a-caracteristiques', chars, ['sociabilite'], () => undefined, cat);
    expect(chars.sociabilite).toBe(32);
    expect(chars.intelligence).toBe(30);
  });

  it('un Talent octroyé « Au choix » est un emplacement `choix`, à l\'adresse de son op', () => {
    const recus: [RefASpecialisation, number][] = [];
    applyStarOps('signe-variante-b', baseChars(), CHAR_KEYS, (t, k) => recus.push([t, k]), cat);
    expect(recus).toEqual([[{ id: 'maitre-artisan', choix: true }, 0]]);
  });

  it('signe inconnu = aucun effet (pas d\'appel à addTalent)', () => {
    const chars = baseChars();
    applyStarOps('Inexistant', chars, CHAR_KEYS, () => { throw new Error('addTalent ne doit pas être appelé'); }, cat);
    expect(CHAR_KEYS.every((k) => chars[k] === 30)).toBe(true);
  });
});

describe('Tableau des Races aléatoires (LDB 04 l.93-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121)', () => {
  /** Les espèces que le jet `n` offre au joueur, sur la table qui s'applique. */
  const auJet = (n: number, sous = cat) => findTableEntry(randomSpeciesTable(undefined, sous).entries, n).ids;
  const sousRegles = (regles: LivreDeTest['regles']) => catalogueDeCreation({ regles });

  it('règles par défaut : la table des espèces ouvertes, une rangée offre toute sa race, l’espèce nominale en tête', () => {
    expect(auJet(1)).toEqual(['humains-reiklander', 'humains-middenheim']);
    expect(auJet(8)).toEqual(['halflings']);
    expect(auJet(10)).toEqual(['nains']);
  });

  it('une espèce gatée ouverte par sa règle : la table dont les races égalent les races ouvertes', () => {
    expect(auJet(10, sousRegles({ [REGLE_DU_GNOME]: true }))).toEqual(['gnomes']);
    expect(auJet(9, sousRegles({ [REGLE_DU_GNOME]: true }))).toEqual(['nains']);
    expect(auJet(10, sousRegles({ [REGLE_DE_L_OGRE]: true }))).toEqual(['ogres']);
    expect(auJet(9, sousRegles({ [REGLE_DU_GNOME]: true, [REGLE_DE_L_OGRE]: true }))).toEqual(['gnomes']);
    expect(auJet(10, sousRegles({ [REGLE_DU_GNOME]: true, [REGLE_DE_L_OGRE]: true }))).toEqual(['ogres']);
  });

  it('pour chaque combinaison des règles qui gatent une espèce, exactement une table s’applique, à rangées égales aux races ouvertes', () => {
    const regles = [...new Set(species.flatMap((s) => (s.gatedByRule ? [s.gatedByRule.id] : [])))];
    expect(regles).toHaveLength(2);
    for (let masque = 0; masque < 2 ** regles.length; masque++) {
      const choix = tableTotale(regles, (_regle, i) => (masque & (2 ** i)) !== 0);
      const sous = sousRegles(choix);
      const ouvertes = new Set(species.filter((s) => ouvertParSaRegle(s, sous)).map((s) => s.refChar));
      const races = randomSpeciesTable(undefined, sous).entries.map((e) => entreeDe('species', e.ids[0], sous)!.refChar);
      expect(new Set(races), regles.filter((_, i) => masque & (2 ** i)).join('+') || 'aucune').toEqual(ouvertes);
      expect(races).toHaveLength(ouvertes.size);
    }
  });

  it('rollSpecies : au dé de la table, la rangée atteinte', () => {
    const a = rollSpecies(makeRNG(7), undefined, undefined, cat);
    expect(a).toEqual(rollSpecies(makeRNG(7), undefined, undefined, cat));
    expect(a.ids).toEqual(auJet(a.roll));
  });

  it('rollSpecies sous des espèces admissibles : les seules rangées admises, renumérotées d’un seul tenant ; aucune, `null`', () => {
    const admises = new Set(['halflings', 'nains']);
    for (let seed = 1; seed <= 30; seed++) {
      const tirage = rollSpecies(makeRNG(seed), undefined, admises, cat)!;
      expect(tirage.roll).toBeGreaterThanOrEqual(1);
      expect(tirage.roll).toBeLessThanOrEqual(3);
      expect(tirage.ids).toEqual(tirage.roll <= 2 ? ['halflings'] : ['nains']);
    }
    expect(rollSpecies(makeRNG(1), undefined, new Set(['inconnue']), cat)).toBeNull();
  });

  it('le gate porte sur l’ESPÈCE (`gatedByRule`), pas sur son livre : une espèce sans le champ est ouverte dans sa race', () => {
    const fictive = { ...findSpeciesById('gnomes')!, id: idDeFixtureSousCatalogue('species', 'sonde-espece', undefined, cat), label: 'Sonde', refChar: 'halfling' as const };
    delete fictive.gatedByRule;
    const documents = { ...LIVRE_DE_CREATION, 'species.json': [...species, fictive] };
    expect(auJet(8, catalogueDeTest(documents))).toContain('sonde-espece');
    expect(auJet(10, catalogueDeTest({ ...documents, regles: { [REGLE_DU_GNOME]: true } }))).toEqual(['gnomes']);
  });
});

describe('Tableau des Classes et Carrières aléatoires (LDB 05 l.214+)', () => {
  it('rollCareer : la borne renvoie des carrières TOUTES accessibles à l\'espèce', () => {
    const halfling = findSpeciesById('halflings')!;
    const accessibles = new Set(careersForSpecies(halfling, false, cat).map((c) => c.id));
    for (let seed = 1; seed <= 20; seed++) {
      const r = rollCareer(halfling, false, makeRNG(seed), cat);
      for (const id of offreDuJet(halfling, r, cat)) expect(accessibles, id).toContain(id);
    }
  });
});

describe('répartition de 100 Points (LDB 05 l.341 : min 4, max 18)', () => {
  const alloc = (v: number): Record<CharKey, number> => tableTotale(CHAR_KEYS, () => v);
  it('valide : 10 × 10 = 100', () => {
    expect(validatePointBuy(alloc(10)).ok).toBe(true);
    expect(POINT_BUY_TOTAL).toBe(100);
  });
  it('refus : total ≠ 100, min < 4, max > 18', () => {
    expect(validatePointBuy({ ...alloc(10), 'capacite-de-combat': 11 }).ok).toBe(false); // 101
    expect(validatePointBuy({ ...alloc(10), 'capacite-de-combat': 3, 'capacite-de-tir': 17 }).ok).toBe(false); // min
    expect(validatePointBuy({ ...alloc(10), 'capacite-de-combat': 19, 'capacite-de-tir': 1 }).ok).toBe(false); // max
  });
});

describe('Richesse initiale (LDB 05 l.578-583)', () => {
  it('Bronze N : 2N d10 sous ; Argent N : N d10 pistoles ; Or N : N CO ; Standing 0 : rien', () => {
    const bronze = rollInitialWealth({ tier: 'bronze', standing: 3 }, makeRNG(1)).montant;
    expect(bronze.gold).toBe(0);
    expect(bronze.silver).toBe(0);
    expect(bronze.brass).toBeGreaterThanOrEqual(6); // 6d10
    expect(bronze.brass).toBeLessThanOrEqual(60);
    const silver = rollInitialWealth({ tier: 'argent', standing: 3 }, makeRNG(1)).montant;
    expect(silver.silver).toBeGreaterThanOrEqual(3);
    expect(silver.silver).toBeLessThanOrEqual(30);
    expect(rollInitialWealth({ tier: 'or', standing: 3 }, makeRNG(1)).montant).toEqual({ gold: 3, silver: 0, brass: 0 });
    expect(rollInitialWealth({ tier: 'bronze', standing: 0 }, makeRNG(1)).montant).toEqual({ gold: 0, silver: 0, brass: 0 });
  });
});

describe('Détails (LDB 05 l.701-768)', () => {
  it('âge et taille au dé du document de la race', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const a = rollAge('nain', makeRNG(seed), cat); // 15 + 3d10
      expect(a).toBeGreaterThanOrEqual(18);
      expect(a).toBeLessThanOrEqual(45);
      const t = rollHeight('humain', makeRNG(seed), cat); // 150 + 1d10
      expect(t).toBeGreaterThanOrEqual(151);
      expect(t).toBeLessThanOrEqual(160);
    }
    expect(rollAge('humain', deMax, cat)).toBe(30);
    expect(rollHeight('nain', deMax, cat)).toBe(160);
  });

  it('deux tirages sur le tableau des yeux : âge, taille, 2d10 deux fois sur les yeux, puis cheveux (LDB 05 l.716, l.742-768)', () => {
    const rng = desEnSuite([4, 5, 1, 2, 9, 9, 3, 4, 9]);
    expect(tirerLesDetails('gnome', rng, cat)).toEqual({
      age: 24, height: 155,
      eyes: [{ id: 'yeux-clairs', colonne: 'gnome' }, { id: 'yeux-sombres', colonne: 'gnome' }],
      hair: { id: 'cheveux-de-test', colonne: 'gnome' },
    });
    expect(rng.int(1, 10)).toBe(9);
  });

  it('un seul tirage sur les yeux entre la taille et les cheveux (LDB 05 l.716, l.742-768)', () => {
    const rng = desEnSuite([7, 1, 2, 2, 2, 2, 9]);
    expect(tirerLesDetails('humain', rng, cat)).toEqual({
      age: 27, height: 151,
      eyes: [{ id: 'yeux-de-test', colonne: 'humain' }],
      hair: { id: 'cheveux-de-test', colonne: 'humain' },
    });
    expect(rng.int(1, 10)).toBe(9);
  });
});

describe('Couleurs des yeux et des cheveux au dé de leur table', () => {
  const source = { book: 'livre-de-base', page: 40 };
  const rangees = (race: string) => [
    { id: 'seconde', label: 'Seconde', min: race === 'gnome' ? 5 : 4, max: 6 },
    { id: 'premiere', label: 'Première', min: 2, max: race === 'gnome' ? 4 : 3 },
  ];
  it.each([
    { tableau: 'eyes', tirer: rollEyes },
    { tableau: 'hairs', tirer: rollHair },
  ] as const)('$tableau suit les plages du document de chaque race et nomme les jets hors bande', ({ tableau, tirer }) => {
    const fichier = `${tableau}.json` as const;
    const sous = (sides: number) => catalogueDeTest({
      ...LIVRE_DE_CREATION,
      'races.json': LIVRE_DE_CREATION['races.json'].map((race) => ({ ...race, [tableau]: { source, entries: rangees(race.id) } })),
      [fichier]: { ...LIVRE_DE_CREATION[fichier], tirage: { die: { n: 2, sides } } },
    });
    const court = sous(3);
    for (const { id: race } of court['races.json']!) {
      for (let total = 2; total <= 6; total++) {
        const face = Math.min(3, total - 1);
        const seuil = race === 'gnome' ? 4 : 3;
        const id = total <= seuil ? 'premiere' : 'seconde';
        expect(tirer(race, desEnSuite([face, total - face]), court)).toEqual({ id, colonne: race });
        expect(libelleDeCouleur(tableau, tirer(race, desEnSuite([face, total - face]), court), court)).toBe(id === 'premiere' ? 'Première' : 'Seconde');
      }
    }
    expect(() => tirer('gnome', deMax, sous(4))).toThrow(new RegExp(`${tableau}, race gnome.*8`, 'i'));
  });
});
