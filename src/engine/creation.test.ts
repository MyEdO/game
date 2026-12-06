import { tableTotale } from '../lib/tableTotale';
import { describe, it, expect } from 'vitest';
import type { RefASpecialisation } from '../data/schemas/grammaire/ref';
import { deMax, desEnSuite } from './dice.testkit';
import { makeRNG } from './dice';
import { findTableEntry } from './tables';
import { CHAR_KEYS, CharKey } from './types';
import {
  randomSpeciesTable,
  carriereAuJet,
  validatePointBuy,
  POINT_BUY_TOTAL,
  rollInitialWealth,
  rollAge,
  rollHeight,
  rollEyes,
  rollHair,
  tirerLesDetails,
  rangeeDuSigneAuJet,
  signeAuJet,
  signesAuChoix,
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
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(livre);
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

describe('signeAuJet — signe astral au jet donné (ADE II, table d100)', () => {
  const signe = (id: string, min: number, max: number) => ({
    id, label: id, min, max, source: { book: 'archives-de-l-empire-2', page: 39 },
    desc: 'Un signe.', signe: 'Signe', classique: 'Classique', ascendant: 'Ascendant',
    dates: 'Dates', dieux: 'Dieux', apparence: 'Apparence',
  });

  const variante = (id: string, min: number, max: number, sub: { min: number; max: number }) => ({
    id, label: id, min, max, sub, source: { book: 'archives-de-l-empire-2', page: 39 },
  });

  // Les deux premiers sous-tirages n’ont ni le même rattachement ni la même partition.
  const groupes = (sides: number) => catalogueDeTest({
    'stars.json': {
      ...cat['stars.json'],
      die: { n: 1, sides },
      sub: { die: { n: 1, sides: 4 } },
      entries: [
        variante('variante-b2', 6, 8, { min: 3, max: 4 }),
        signe('rangee-b', 6, 8),
        variante('variante-a2', 3, 5, { min: 2, max: 4 }),
        signe('simple', 1, 2),
        variante('variante-a1', 3, 5, { min: 1, max: 1 }),
        signe('rangee-a', 3, 5),
        variante('variante-b1', 6, 8, { min: 1, max: 2 }),
      ],
    },
  });

  it('chaque résultat est rattaché à sa propre plage principale, dans tout ordre', () => {
    const cat = groupes(8);
    expect([signeAuJet(1, undefined, cat), signeAuJet(2, undefined, cat)]).toEqual(['simple', 'simple']);
    for (let principal = 3; principal <= 8; principal++) {
      for (let secondaire = 1; secondaire <= 4; secondaire++) {
        const id = principal <= 5
          ? (secondaire === 1 ? 'variante-a1' : 'variante-a2')
          : (secondaire <= 2 ? 'variante-b1' : 'variante-b2');
        expect(signeAuJet(principal, secondaire, cat)).toBe(id);
      }
    }
  });

  it('la rangée imprimée d’un jet est la rangée sans sous-tirage de sa plage ; les signes au choix sont les rangées simples et les variantes', () => {
    const cat = groupes(8);
    expect([1, 2, 3, 5, 6, 8].map((jet) => rangeeDuSigneAuJet(jet, cat))).toEqual(['simple', 'simple', 'rangee-a', 'rangee-a', 'rangee-b', 'rangee-b']);
    expect(signesAuChoix(cat).map((s) => s.id).sort()).toEqual(['simple', 'variante-a1', 'variante-a2', 'variante-b1', 'variante-b2']);
  });

  it('un jet sans rangée nomme la table et le total, y compris pour le sous-tirage ; une rangée à variantes exige son sous-jet', () => {
    expect(() => signeAuJet(9, undefined, groupes(9))).toThrow(/signes astrologiques.*9/i);
    expect(() => signeAuJet(8, 5, groupes(8))).toThrow(/sous-tirage des signes astrologiques.*5/i);
    expect(() => signeAuJet(8, undefined, groupes(8))).toThrow(/sous-jet des signes astrologiques/i);
  });

  it('les quatre variantes de l’Étoile du Sorcier sont atteintes aux bornes imprimées (ADE II 03 l.63)', () => {
    expect([1, 4, 7, 10].map((face) => signeAuJet(100, face, cat))).toEqual([
      'l-etoile-du-sorcier-sixieme-sens', 'l-etoile-du-sorcier-seconde-vue',
      'l-etoile-du-sorcier-magie-mineure', 'l-etoile-du-sorcier-sorcier',
    ]);
  });
});

describe('applyStarOps — effet d\'un signe aux ATTRIBUTS DE DÉPART (ADE II 3 l.38)', () => {
  const baseChars = () => tableTotale(CHAR_KEYS, () => 30);

  it('XP_STAR_ROLLED = 25 (l.36)', () => {
    expect(XP_STAR_ROLLED).toBe(25);
  });

  it('applique les charMod (±carac) — Wymund : +2 Soc, +2 I, -3 Int', () => {
    const chars = baseChars();
    const talents: RefASpecialisation[] = [];
    applyStarOps('wymund-l-anachorete', chars, CHAR_KEYS, (t) => talents.push(t), cat); // id STABLE
    expect(chars.sociabilite).toBe(32);
    expect(chars.initiative).toBe(32);
    expect(chars.intelligence).toBe(27);
    expect(talents).toEqual([]);
  });

  it('octroie le Talent + applique la pénalité — Mummit le Fou : Chanceux, -3 FM', () => {
    const chars = baseChars();
    const talents: RefASpecialisation[] = [];
    applyStarOps('mummit-le-fou', chars, CHAR_KEYS, (t) => talents.push(t), cat); // id STABLE
    expect(chars['force-mentale']).toBe(27);
    expect(talents).toEqual([{ id: 'chanceux' }]);
  });

  it('un Talent octroyé « Au choix » est un emplacement `choix`, à l\'adresse de son op — Les Deux Bœufs', () => {
    const recus: [RefASpecialisation, number][] = [];
    applyStarOps('les-deux-boeufs', baseChars(), CHAR_KEYS, (t, k) => recus.push([t, k]), cat);
    expect(recus).toEqual([[{ id: 'maitre-artisan', choix: true }, 1]]);
  });

  it('signe inconnu = aucun effet (pas d\'appel à addTalent)', () => {
    const chars = baseChars();
    applyStarOps('Inexistant', chars, CHAR_KEYS, () => { throw new Error('addTalent ne doit pas être appelé'); }, cat);
    expect(CHAR_KEYS.every((k) => chars[k] === 30)).toBe(true);
  });
});

describe('Tableau des Races aléatoires (LDB 04 l.93-101 ; NADJ 14 l.66-75 ; ADE II 02 l.112-121)', () => {
  const GNOME = 'creation-gnome-jouable';
  const OGRE = 'creation-ogre-jouable';
  /** Les espèces que le jet `n` offre au joueur, sur la table qui s'applique. */
  const auJet = (n: number, sous = cat) => findTableEntry(randomSpeciesTable(undefined, sous).entries, n).ids;
  /** Les espèces ouvertes de la race `race`, l'espèce nominale `nominale` en tête (LDB 04 l.91 ; ADE I 02 l.257). */
  const deLaRace = (nominale: string, race: string) => [nominale, ...species.filter((s) => s.refChar === race && s.id !== nominale).map((s) => s.id)];

  it('règles par défaut : la table du LDB, une rangée offre toute sa race, l’espèce nominale en tête', () => {
    expect(auJet(93)).toEqual(deLaRace('halflings', 'halfling'));
    expect(auJet(90)).toEqual(deLaRace('humains-reiklander', 'humain'));
    expect(auJet(98)).toEqual(deLaRace('nains', 'nain'));
    expect(auJet(99)).toEqual(['hauts-elfes']);
    expect(auJet(100)).toEqual(['elfes-sylvains']);
  });

  it('Gnome seul : la table de NADJ', () => {
    const sous = catalogueDeTest({ ...livre, regles: { [GNOME]: true } });
    expect(auJet(98, sous)).toEqual(['gnomes']);
    expect(auJet(94, sous)).toEqual(deLaRace('nains', 'nain'));
    expect(auJet(89, sous)).toEqual(deLaRace('humains-reiklander', 'humain'));
  });

  it('Ogre seul : la table d’ADE II', () => {
    const sous = catalogueDeTest({ ...livre, regles: { [OGRE]: true } });
    expect(auJet(98, sous)).toEqual(['ogres']);
    expect(auJet(90, sous)).toEqual(deLaRace('halflings', 'halfling'));
  });

  it('Gnome et Ogre : la table maison', () => {
    const sous = catalogueDeTest({ ...livre, regles: { [GNOME]: true, [OGRE]: true } });
    expect(auJet(97, sous)).toEqual(['gnomes']);
    expect(auJet(98, sous)).toEqual(['ogres']);
    expect(auJet(89, sous)).toEqual(deLaRace('halflings', 'halfling'));
    expect(auJet(88, sous)).toEqual(deLaRace('humains-reiklander', 'humain'));
  });

  it('pour chaque combinaison des règles qui gatent une espèce, exactement une table s’applique, à rangées égales aux races ouvertes', () => {
    const regles = [...new Set(species.flatMap((s) => (s.gatedByRule ? [s.gatedByRule.id] : [])))];
    for (let masque = 0; masque < 2 ** regles.length; masque++) {
      const choix = tableTotale(regles, (_regle, i) => (masque & (2 ** i)) !== 0);
      const cat = catalogueDeTest({ ...livre, regles: choix });
      const ouvertes = new Set(species.filter((s) => ouvertParSaRegle(s, cat)).map((s) => s.refChar));
      const races = randomSpeciesTable(undefined, cat).entries.map((e) => entreeDe('species', e.ids[0], cat)!.refChar);
      expect(new Set(races), regles.filter((_, i) => masque & (2 ** i)).join('+') || 'aucune').toEqual(ouvertes);
      expect(races).toHaveLength(ouvertes.size);
    }
  });

  it('le gate porte sur l’ESPÈCE (`gatedByRule`), pas sur son livre : une espèce NADJ sans le champ est ouverte dans sa race', () => {
    const gnome = findSpeciesById('gnomes')!;
    const fictive: NonNullable<LivreDeTest['species.json']>[number] = { ...gnome, id: 'sonde-espece-nadj', label: 'Sonde NADJ', refChar: 'halfling' };
    delete fictive.gatedByRule;
    const documents = { ...livre, 'species.json': [...species, fictive] };
    expect(auJet(93, catalogueDeTest(documents))).toContain('sonde-espece-nadj');
    expect(auJet(98, catalogueDeTest({ ...documents, regles: { [GNOME]: true } }))).toEqual(['gnomes']);
  });
});

describe('Tableau des Classes et Carrières aléatoires (LDB 05 l.214+)', () => {
  it('carriereAuJet : chaque borne renvoie des carrières TOUTES accessibles à l\'espèce', () => {
    const sylvain = findSpeciesById('elfes-sylvains')!;
    const accessibles = new Set(careersForSpecies(sylvain, false, cat).map((c) => c.id));
    for (let jet = 1; jet <= 100; jet++) {
      const r = carriereAuJet(sylvain, false, jet, cat);
      for (const id of offreDuJet(sylvain, r, cat)) expect(accessibles, id).toContain(id);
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
  it('âge/taille dans les bornes par espèce', () => {
    const human = findSpeciesById('humains-reiklander')!;
    const dwarf = findSpeciesById('nains')!;
    for (let seed = 1; seed <= 10; seed++) {
      const a = rollAge(human.refChar, makeRNG(seed), cat);
      expect(a).toBeGreaterThanOrEqual(16); // 15 + 1d10
      expect(a).toBeLessThanOrEqual(25);
      const t = rollHeight(dwarf.refChar, makeRNG(seed), cat); // 130 + 3d10
      expect(t).toBeGreaterThanOrEqual(133);
      expect(t).toBeLessThanOrEqual(160);
    }
  });
  it('Taille gnome : 1d10 × 2,5 cm + 100 cm, bornée 102,5 à 125 (NADJ 15 l.112)', () => {
    const gnome = findSpeciesById('gnomes')!;
    const tailles = new Set<number>();
    for (let seed = 1; seed <= 200; seed++) tailles.add(rollHeight(gnome.refChar, makeRNG(seed), cat));
    expect(Math.min(...tailles)).toBe(102.5);
    expect(Math.max(...tailles)).toBe(125);
    expect([...tailles].every((t) => (t - 100) % 2.5 === 0)).toBe(true);
  });
  it('deux bandes de même couleur gardent chacune leur identité', () => {
    const a = rollEyes('elfe-sylvain', desEnSuite([4, 4]), cat);
    const b = rollEyes('elfe-sylvain', desEnSuite([6, 6]), cat);
    expect(a).toEqual({ id: 'gris-pale', colonne: 'elfe-sylvain' });
    expect(b).toEqual({ id: 'gris', colonne: 'elfe-sylvain' });
    expect([libelleDeCouleur('eyes', a, cat), libelleDeCouleur('eyes', b, cat)]).toEqual(['Châtaigne', 'Châtaigne']);
  });

  it('Haut Elfe : âge, taille, 2d10 deux fois sur les yeux, puis cheveux (LDB 05 l.716, l.742-768)', () => {
    const rng = desEnSuite([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 1, 2, 2, 3, 10, 10, 1, 2, 9]);
    expect(tirerLesDetails('haut-elfe', rng, cat)).toEqual({
      age: 85, height: 183,
      eyes: [{ id: 'bleu', colonne: 'haut-elfe' }, { id: 'noir', colonne: 'haut-elfe' }],
      hair: { id: 'blond-dore', colonne: 'haut-elfe' },
    });
    expect(rng.int(1, 10)).toBe(9);
  });

  it('Elfe Sylvain : les deux lancers peuvent atteindre la même rangée (LDB 05 l.716, l.749)', () => {
    const rng = desEnSuite([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 1, 2, 4, 4, 5, 6, 1, 2]);
    expect(tirerLesDetails('elfe-sylvain', rng, cat)).toEqual({
      age: 85, height: 183,
      eyes: [{ id: 'gris-pale', colonne: 'elfe-sylvain' }, { id: 'gris-pale', colonne: 'elfe-sylvain' }],
      hair: { id: 'blond-dore', colonne: 'elfe-sylvain' },
    });
  });

  it('Reiklander : un seul lancer sur les yeux entre la taille et les cheveux (LDB 05 l.716, l.742-768)', () => {
    const rng = desEnSuite([7, 1, 2, 3, 4, 5, 6, 7, 2, 2, 9]);
    expect(tirerLesDetails('humain', rng, cat)).toEqual({
      age: 22, height: 160,
      eyes: [{ id: 'gris', colonne: 'humain' }],
      hair: { id: 'blond-roux', colonne: 'humain' },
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
      ...livre,
      'races.json': livre['races.json']!.map((race) => ({ ...race, [tableau]: { source, entries: rangees(race.id) } })),
      [fichier]: { ...livre[fichier]!, tirage: { die: { n: 2, sides } } },
    });
    const court = sous(3);
    for (const { id: race } of court['races.json']!) {
      for (let total = 2; total <= 6; total++) {
        const face = Math.min(3, total - 1);
        const seuil = race === 'gnome' ? 4 : 3;
        const id = total <= seuil ? 'premiere' : 'seconde';
        expect(tirer(race, desEnSuite([face, total - face]), court)).toEqual({ id, colonne: race });
      }
    }
    expect(() => tirer('gnome', deMax, sous(4))).toThrow(new RegExp(`${tableau}, race gnome.*8`, 'i'));
  });
});

describe('Couleur des cheveux — bornes 2d10 PAR RACE (rollHair, #420)', () => {
  // NADJ « 15 - Le Peuple des Landes.md » l.99-104 (gnome, p.89) : bornes 4-6/7-10/11 ≠ LDB.
  const gnomeHair = (d2: number): string =>
    d2 <= 2 ? 'Noir' : d2 === 3 ? 'Brun foncé' : d2 <= 6 ? 'Brun' : d2 <= 10 ? 'Brun pâle'
    : d2 === 11 ? 'Auburn' : d2 <= 14 ? 'Roux' : d2 <= 17 ? 'Blond roux' : d2 === 18 ? 'Bond doré'
    : d2 === 19 ? 'Blond platine' : 'Blanc';
  // LDB 05 l.758-768 (humain reiklander) : bornes 4/5-7/8-11.
  const humainHair = (d2: number): string =>
    d2 <= 2 ? 'Blond blanc' : d2 === 3 ? 'Blond doré' : d2 === 4 ? 'Blond roux' : d2 <= 7 ? 'Brun doré'
    : d2 <= 11 ? 'Brun clair' : d2 <= 14 ? 'Brun foncé' : d2 <= 17 ? 'Noir' : d2 === 18 ? 'Auburn'
    : d2 === 19 ? 'Roux' : 'Gris';
  // ADE II « 02 - Les ogres.md » l.305-311 (p.21) : bornes 2/3/4/5-7/8-11 — motif IDENTIQUE au LDB (#423).
  const ogreHair = (d2: number): string =>
    d2 <= 2 ? 'Marron' : d2 === 3 ? 'Acajou' : d2 === 4 ? 'Blond cendré' : d2 <= 7 ? 'Marron clair'
    : d2 <= 11 ? 'Lie de vin' : d2 <= 14 ? 'Marron foncé' : d2 <= 17 ? 'Noir' : d2 === 18 ? 'Charbon'
    : d2 === 19 ? 'Noir de jais' : 'Bleu nuit';
  const gnome = findSpeciesById('gnomes')!;
  const humain = findSpeciesById('humains-reiklander')!;
  const ogre = findSpeciesById('ogres')!;
  it('Gnome : chaque 2d10 rend la couleur NADJ — décalée du LDB pour 5,6,8,9,10 (rouge avant #420)', () => {
    for (let d2 = 2; d2 <= 20; d2++) {
      const face = Math.min(10, d2 - 1);
      expect(libelleDeCouleur('hairs', rollHair(gnome.refChar, desEnSuite([face, d2 - face]), cat), cat), `2d10=${d2}`).toBe(gnomeHair(d2));
    }
  });
  it('Les races LDB gardent les bornes LDB (override race-scopé) — humain reiklander', () => {
    for (let d2 = 2; d2 <= 20; d2++) {
      const face = Math.min(10, d2 - 1);
      expect(libelleDeCouleur('hairs', rollHair(humain.refChar, desEnSuite([face, d2 - face]), cat), cat), `2d10=${d2}`).toBe(humainHair(d2));
    }
  });
  it('Ogre : chaque 2d10 rend la couleur ADE II — motif LDB confirmé au livre (#423)', () => {
    for (let d2 = 2; d2 <= 20; d2++) {
      const face = Math.min(10, d2 - 1);
      expect(libelleDeCouleur('hairs', rollHair(ogre.refChar, desEnSuite([face, d2 - face]), cat), cat), `2d10=${d2}`).toBe(ogreHair(d2));
    }
  });
});
