import { tableTotale } from '../lib/tableTotale';
import { describe, it, expect } from 'vitest';
import type { RefASpecialisation } from '../data/schemas/grammaire/ref';
import { cleDeDe } from './faitsDOp';
import { sourceAuxFaces, sourceDeLaGraine } from '../noyau/rollSeam';
import { gainDeStatut, type Status } from './money';
import { findTableEntry } from './tables';
import { CHAR_KEYS, CharKey } from './types';
import {
  randomSpeciesTable,
  carriereAuJet,
  validatePointBuy,
  richesseAuxFaces,
  tirerLesDetails,
  traitsDuPhysique,
  rangeesAdmissibles,
  rangeeDuSigneAuJet,
  signeAuJet,
  signesAuChoix,
  appliquerLesOpsDeNaissance,
} from './creation';
import { valeursDeLaCreation } from './character';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { careersForSpecies, offreDuJet } from '../data/schemas/catalogue/carrieresAleatoires';
import { collectionDuCatalogue, entreeDe, ouvertParSaRegle } from '../data/schemas/catalogue/catalogue';
import { libelleDeCouleur } from '../data/schemas/catalogue/creation';
import { garanti } from '../lib/garanti';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDeCreation, LIVRE_DE_CREATION, REGLE_DE_L_OGRE, REGLE_DU_GNOME } from './creationDeTest.testkit';

const cat = catalogueDeCreation();
const CREATION = valeursDeLaCreation(catalogueDuProcessus())['4e'];
const species = collectionDuCatalogue('species', cat);
const findSpeciesById = (id: string) => entreeDe('species', id, cat);

describe('bonus de PX des choix aléatoires (LDB 04 l.91, LDB 05 l.208-316, LDB 06 l.3-25)', () => {
  it('valeurs verbatim', () => {
    expect(CREATION.especeTiree.px).toBe(20);
    expect(CREATION.premiereCarriere.px).toBe(50);
    expect(CREATION.troisCarrieres.px).toBe(25);
    expect(CREATION.jetsGardes.px).toBe(50);
    expect(CREATION.jetsReassignes.px).toBe(25);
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
      ...LIVRE_DE_CREATION['stars.json'],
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

  it('les variantes d’une même plage sont atteintes aux bornes de leur sous-tirage (ADE II 18 l.36)', () => {
    expect([1, 2, 3, 4].map((face) => signeAuJet(10, face, cat))).toEqual([
      'signe-variante-a', 'signe-variante-a', 'signe-variante-b', 'signe-variante-b',
    ]);
  });
});

/** Les ops du signe `id`. */
const opsDuSigne = (id: string) => garanti(entreeDe('stars', id, cat), id, 'signe').ops ?? [];

describe('appliquerLesOpsDeNaissance — effet d\'un signe aux ATTRIBUTS DE DÉPART (ADE II 18 l.11)', () => {
  const baseChars = () => tableTotale(CHAR_KEYS, () => 30);

  it('le signe astral gardé : 25 PX (ADE II 18 l.9)', () => {
    expect(CREATION.signeAstral?.px).toBe(25);
  });

  it('applique les charMod (±carac) du signe', () => {
    const chars = baseChars();
    const talents: RefASpecialisation[] = [];
    appliquerLesOpsDeNaissance(opsDuSigne('signe-a-caracteristiques'), chars, CHAR_KEYS, (t) => talents.push(t));
    expect(chars.sociabilite).toBe(32);
    expect(chars.intelligence).toBe(27);
    expect(talents).toEqual([]);
  });

  it('octroie le Talent + applique la pénalité', () => {
    const chars = baseChars();
    const talents: RefASpecialisation[] = [];
    appliquerLesOpsDeNaissance(opsDuSigne('signe-a-talent'), chars, CHAR_KEYS, (t) => talents.push(t));
    expect(chars['force-mentale']).toBe(27);
    expect(talents).toEqual([{ id: 'chanceux' }]);
  });

  it('un charMod hors des Caractéristiques de l’espèce est ignoré (LDB 77 l.107)', () => {
    const chars = baseChars();
    appliquerLesOpsDeNaissance(opsDuSigne('signe-a-caracteristiques'), chars, ['sociabilite'], () => undefined);
    expect(chars.sociabilite).toBe(32);
    expect(chars.intelligence).toBe(30);
  });

  it('un Talent octroyé « Au choix » est un emplacement `choix`, à l\'adresse de son op', () => {
    const recus: [RefASpecialisation, number][] = [];
    appliquerLesOpsDeNaissance(opsDuSigne('signe-variante-b'), baseChars(), CHAR_KEYS, (t, k) => recus.push([t, k]));
    expect(recus).toEqual([[{ id: 'maitre-artisan', choix: true }, 0]]);
  });
});

describe('Tableau des Races aléatoires (LDB 04 l.93-101 ; NADJ 50 l.11-20 ; ADE II 08 l.11-20)', () => {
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
      const ouvertes = new Set(species.filter((s) => ouvertParSaRegle(s, sous)).map((s) => s.refChar.id));
      const races = randomSpeciesTable(undefined, sous).entries.map((e) => entreeDe('species', e.ids[0], sous)!.refChar.id);
      expect(new Set(races), regles.filter((_, i) => masque & (2 ** i)).join('+') || 'aucune').toEqual(ouvertes);
      expect(races).toHaveLength(ouvertes.size);
    }
  });

  it('rangeesAdmissibles : les seules rangées des espèces admissibles, renumérotées d’un seul tenant ; aucune, une table vide (CRB 006 l.9-17)', () => {
    const ouvertes = species.filter((s) => ouvertParSaRegle(s, cat));
    expect(rangeesAdmissibles(ouvertes, new Set(['halflings', 'nains']), cat)).toEqual([{ min: 1, max: 2, ids: ['halflings'] }, { min: 3, max: 3, ids: ['nains'] }]);
    expect(rangeesAdmissibles(ouvertes, new Set(['inconnue']), cat)).toEqual([]);
  });

  it('le gate porte sur l’ESPÈCE (`gatedByRule`), pas sur son livre : une espèce sans le champ est ouverte dans sa race', () => {
    const fictive = { ...findSpeciesById('gnomes')!, id: idDeFixtureSousCatalogue('species', 'sonde-espece', undefined, cat), label: 'Sonde', refChar: { id: 'halfling' as const } };
    delete fictive.gatedByRule;
    const documents = { ...LIVRE_DE_CREATION, 'species.json': [...species, fictive] };
    expect(auJet(8, catalogueDeTest(documents))).toContain('sonde-espece');
    expect(auJet(10, catalogueDeTest({ ...documents, regles: { [REGLE_DU_GNOME]: true } }))).toEqual(['gnomes']);
  });
});

describe('Tableau des Classes et Carrières aléatoires (LDB 05 l.214+)', () => {
  it('carriereAuJet : chaque face renvoie des carrières TOUTES accessibles à l\'espèce', () => {
    const halfling = findSpeciesById('halflings')!;
    const accessibles = new Set(careersForSpecies(halfling, false, cat).map((c) => c.id));
    for (let jet = 1; jet <= 10; jet++) {
      const r = carriereAuJet(halfling, false, jet, cat);
      for (const id of offreDuJet(halfling, r, cat)) expect(accessibles, id).toContain(id);
    }
  });
});

describe('répartition de 100 Points (LDB 06 l.25 : min 4, max 18)', () => {
  const alloc = (v: number): Record<CharKey, number> => tableTotale(CHAR_KEYS, () => v);
  const repartir = (a: Record<CharKey, number>) => validatePointBuy(a, CREATION.points, { cles: CHAR_KEYS, total: CREATION.points.total });
  it('valide : 10 × 10 = 100', () => {
    expect(repartir(alloc(10)).ok).toBe(true);
    expect(CREATION.points.total).toBe(100);
  });
  it('refus : valeur manquante, min < 4, max > 18, total ≠ 100', () => {
    expect(repartir({ ...alloc(10), force: 9.5 })).toEqual({ ok: false, reason: { motif: 'pointsManquants', car: 'force' } });
    expect(repartir({ ...alloc(10), 'capacite-de-combat': 3, 'capacite-de-tir': 17 }))
      .toEqual({ ok: false, reason: { motif: 'pointsSousLeMinimum', car: 'capacite-de-combat', min: 4 } });
    expect(repartir({ ...alloc(10), 'capacite-de-combat': 19, 'capacite-de-tir': 1 }))
      .toEqual({ ok: false, reason: { motif: 'pointsAuDelaDuMaximum', car: 'capacite-de-combat', max: 18 } });
    expect(repartir({ ...alloc(10), 'capacite-de-combat': 11 })).toEqual({ ok: false, reason: { motif: 'totalDesPoints', pose: 101, total: 100 } });
  });
});

describe('Richesse initiale (LDB 06 l.262-267)', () => {
  it('Bronze N : 2N d10 sous ; Argent N : N d10 pistoles ; Or N : N CO ; Standing 0 : rien', () => {
    const richesse = (tier: Status['tier'], standing: number, faces: number[]) => [gainDeStatut(tier, standing).de.n, richesseAuxFaces({ tier, standing }, faces).montant];
    expect(richesse('bronze', 3, [1, 2, 3, 4, 5, 10])).toEqual([6, { gold: 0, silver: 0, brass: 25 }]);
    expect(richesse('argent', 3, [4, 10, 7])).toEqual([3, { gold: 0, silver: 21, brass: 0 }]);
    expect(richesse('or', 3, [])).toEqual([0, { gold: 3, silver: 0, brass: 0 }]);
    expect(richesse('bronze', 0, [])).toEqual([0, { gold: 0, silver: 0, brass: 0 }]);
  });
});

/** La source aux `faces` naturelles du flux `details:<id>`, dans l'ordre de ses jets. */
const auxFaces = (id: string, faces: readonly number[]) => sourceAuxFaces(new Map(faces.map((face, rang) => [cleDeDe(rang, `details:${id}`), face])));

describe('Détails (LDB 06 l.385-452)', () => {
  it('âge et taille au dé du document de la race', () => {
    for (let seed = 1; seed <= 10; seed++) {
      const { age } = tirerLesDetails('nain', String(seed), sourceDeLaGraine, cat).details; // 15 + 3d10
      expect(age).toBeGreaterThanOrEqual(18);
      expect(age).toBeLessThanOrEqual(45);
      const { height } = tirerLesDetails('humain', String(seed), sourceDeLaGraine, cat).details; // 150 + 1d10
      expect(height).toBeGreaterThanOrEqual(151);
      expect(height).toBeLessThanOrEqual(160);
    }
    expect(traitsDuPhysique.age.lire('humain', 10, cat)).toBe(30);
    expect(traitsDuPhysique.height.lire('nain', 10, cat)).toBe(160);
  });

  it('deux tirages sur le tableau des yeux : âge, taille, 2d10 deux fois sur les yeux, puis cheveux (LDB 06 l.400, l.426-452)', () => {
    const { des, jets } = auxFaces('g', [4, 5, 3, 18, 7]);
    expect(tirerLesDetails('gnome', 'g', des, cat)).toEqual({
      details: {
        age: 24, height: 155,
        yeux: [{ id: 'yeux-clairs', colonne: 'gnome' }, { id: 'yeux-sombres', colonne: 'gnome' }],
        cheveux: { id: 'cheveux-de-test', colonne: 'gnome' },
      },
      jets: { age: 4, height: 5, yeux: [3, 18], cheveux: 7 },
    });
    expect(jets()).toHaveLength(5);
  });

  it('un seul tirage sur les yeux entre la taille et les cheveux (LDB 06 l.400, l.426-452)', () => {
    const { des, jets } = auxFaces('h', [7, 1, 4, 4]);
    expect(tirerLesDetails('humain', 'h', des, cat)).toEqual({
      details: {
        age: 27, height: 151,
        yeux: [{ id: 'yeux-de-test', colonne: 'humain' }],
        cheveux: { id: 'cheveux-de-test', colonne: 'humain' },
      },
      jets: { age: 7, height: 1, yeux: [4], cheveux: 4 },
    });
    expect(jets()).toHaveLength(4);
  });
});

describe('Couleurs des yeux et des cheveux au dé de leur table', () => {
  const source = { book: 'livre-de-base', page: 40 };
  const rangees = (race: string) => [
    { id: 'seconde', label: 'Seconde', min: race === 'gnome' ? 5 : 4, max: 6 },
    { id: 'premiere', label: 'Première', min: 2, max: race === 'gnome' ? 4 : 3 },
  ];
  it.each([
    { tableau: 'yeux', fichier: 'eyes.json', trait: traitsDuPhysique.yeux },
    { tableau: 'cheveux', fichier: 'hairs.json', trait: traitsDuPhysique.cheveux },
  ] as const)('$tableau suit les plages du document de chaque race et nomme les jets hors bande', ({ tableau, fichier, trait }) => {
    const sous = (sides: number) => catalogueDeTest({
      ...LIVRE_DE_CREATION,
      'races.json': LIVRE_DE_CREATION['races.json'].map((race) => ({ ...race, [tableau]: { source, entries: rangees(race.id) } })),
      [fichier]: { ...LIVRE_DE_CREATION[fichier], tirage: { die: { n: 2, sides } } },
    });
    const court = sous(3);
    for (const { id: race } of court['races.json']!) {
      for (let total = 2; total <= 6; total++) {
        const seuil = race === 'gnome' ? 4 : 3;
        const id = total <= seuil ? 'premiere' : 'seconde';
        const lue = trait.lire(race, total, court);
        expect(lue).toEqual({ id, colonne: race });
        expect(libelleDeCouleur(tableau, lue, court)).toBe(id === 'premiere' ? 'Première' : 'Seconde');
      }
    }
    expect(trait.de('gnome', sous(4))).toEqual({ n: 2, sides: 4 });
    expect(() => trait.lire('gnome', 8, sous(4))).toThrow(new RegExp(`${tableau}, race gnome.*8`, 'i'));
  });
});
