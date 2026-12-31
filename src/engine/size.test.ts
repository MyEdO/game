import { describe, it, expect } from 'vitest';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import {
  SIZE_ORDER,
  sizeShipboardEnc,
  effectiveSize,
  sizeGap,
  parseSizeLabel,
  partDeTaille,
  frappeMortelleDeTaille,
  forceOpposedOutcome,
  woundsForSize,
  stepSize,
  resizeBySteps,
  sizeFromProfile,
  type SizeCategory,
} from './size';
import { BLESSURES_DU_BANC, sousLesTaillesDuCoup } from './tailles.testkit';
import type { CharKey, Characteristics } from './types';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

const CAT = catalogueDuProcessus();

describe('sizeFromProfile — Taille d’un profil : Trait Taille, sinon Talent (LDB 85 l.342-344 ; LDB 10 l.939)', () => {
  const tailles: Record<string, SizeCategory> = { petit: 'petite', massif: 'grande' };
  const sizeOf = (id: string): SizeCategory | undefined => tailles[id];
  it('Talent seul : sa Taille', () => {
    expect(sizeFromProfile(undefined, [{ id: 'petit' }], sizeOf)).toBe('petite');
    expect(sizeFromProfile([{ id: 'arme', arg: '7' }], [{ id: 'massif' }], sizeOf)).toBe('grande');
  });
  it('le Trait Taille prime sur le Talent', () => {
    expect(sizeFromProfile([{ id: 'taille', arg: 'enorme' }], [{ id: 'petit' }], sizeOf)).toBe('enorme');
  });
  it('ni Trait Taille ni Talent de Taille : null', () => {
    expect(sizeFromProfile(undefined, undefined, sizeOf)).toBeNull();
    expect(sizeFromProfile([{ id: 'bestial' }], [{ id: 'sixieme-sens' }], sizeOf)).toBeNull();
  });
});

describe('size — modèle de Taille (LDB 85 l.342-344 ; LDB 14 l.116-129)', () => {
  it('ordonne les 7 catégories 0..6', () => {
    expect(SIZE_ORDER.minuscule).toBe(0);
    expect(SIZE_ORDER.moyenne).toBe(3);
    expect(SIZE_ORDER.monstrueuse).toBe(6);
  });
  it('l’Enc à bord se lit dans le catalogue reçu (MDG 54 l.27-35)', () => {
    const barre = (base: number): Record<SizeCategory, number> =>
      Object.fromEntries(Object.entries(SIZE_ORDER).map(([taille, rang]) => [taille, base + rang])) as Record<SizeCategory, number>;
    const catalogueDesTailles = (aBord: number) => catalogueDeTest({
      'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Barèmes du témoin', source: { book: 'livre-de-base' },
        blessures: BLESSURES_DU_BANC, cranCRB: barre(0), compteAuSurnombre: barre(0), shipboardEnc: barre(aBord), vehicleEnc: barre(aBord), footprintSide: barre(1) },
    });
    for (const aBord of [2, 40]) expect(sizeShipboardEnc(catalogueDesTailles(aBord)).petite).toBe(aBord + SIZE_ORDER.petite);
    expect(() => sizeShipboardEnc(composer({}, { regles: {} }))).toThrow('sizes.json');
  });
  it('Taille effective par défaut = Moyenne (standard implicite, LDB 14 l.126)', () => {
    expect(effectiveSize(undefined)).toBe('moyenne');
    expect(effectiveSize('grande')).toBe('grande');
  });
  it("sizeGap > 0 si l'attaquant est plus grand", () => {
    expect(sizeGap('grande', 'moyenne', CAT)).toBe(1);
    expect(sizeGap('moyenne', 'enorme', CAT)).toBe(-2);
    expect(sizeGap(undefined, undefined, CAT)).toBe(0);
  });
  it('parseSizeLabel — catégories simples (accents/casse insensibles)', () => {
    expect(parseSizeLabel('Énorme')).toBe('enorme');
    expect(parseSizeLabel('tres petite')).toBe('tresPetite');
    expect(parseSizeLabel('Très Petite')).toBe('tresPetite');
    expect(parseSizeLabel('inconnu')).toBeNull();
  });
  it('parseSizeLabel — plages narratives → borne HAUTE (design documenté)', () => {
    expect(parseSizeLabel('de Petite à Énorme')).toBe('enorme');
    expect(parseSizeLabel('Minuscule-Énorme')).toBe('enorme');
    expect(parseSizeLabel('de Petite à Moyenne')).toBe('moyenne');
    expect(parseSizeLabel('Énorme-Monstrueuse')).toBe('monstrueuse');
  });
});

describe('Taille en combat (T2/T3/T4) — LDB 85 l.293-352', () => {
  const part = (coeur: '5e' | undefined, taille: SizeCategory, cible: SizeCategory, normal = true) => partDeTaille(taille, cible, { bf: 4, normal }, sousLesTaillesDuCoup(CAT, coeur));
  it('4e : ×N et Atouts selon l’écart, coup normal ou non (LDB 85 l.360-361)', () => {
    const rien = { multiplicateur: 1, ajout: 0, atouts: [] };
    for (const normal of [true, false]) {
      expect([part(undefined, 'petite', 'moyenne', normal), part(undefined, 'moyenne', 'moyenne', normal), part(undefined, 'grande', 'moyenne', normal), part(undefined, 'enorme', 'moyenne', normal), part(undefined, 'monstrueuse', 'moyenne', normal)]).toEqual([
        rien, rien, { ...rien, atouts: ['devastatrice'] },
        { multiplicateur: 2, ajout: 0, atouts: ['devastatrice', 'percutante'] }, { multiplicateur: 3, ajout: 0, atouts: ['devastatrice', 'percutante'] },
      ]);
    }
  });
  it('5e : le Bonus de Force selon la seule Taille du frappeur, au seul coup normal (CRB 115 l.220-226)', () => {
    const ajouts = (cible: SizeCategory, normal = true) => (['petite', 'moyenne', 'grande', 'enorme', 'monstrueuse'] as const).map((t) => part('5e', t, cible, normal));
    const dit = (...n: number[]) => n.map((ajout) => ({ multiplicateur: 1, ajout, atouts: [] }));
    expect([ajouts('moyenne'), ajouts('monstrueuse'), ajouts('moyenne', false)]).toEqual([dit(0, 0, 4, 4, 8), dit(0, 0, 4, 4, 8), dit(0, 0, 0, 0, 0)]);
  });
  it('la Frappe mortelle : un écart ou une Nuée au 4e (LDB 85 l.253, l.362), jamais au 5e (CRB 115 l.218-226, l.308)', () => {
    const active = (coeur: '5e' | undefined) => [{ size: 'grande' as const }, { size: 'moyenne' as const }, { swarm: true }].map((a) => frappeMortelleDeTaille(a, 'moyenne', sousLesTaillesDuCoup(CAT, coeur)));
    expect([active(undefined), active('5e')]).toEqual([[true, false, true], [false, false, false]]);
  });
  it('forceOpposedOutcome : autoWin / needCrit / normal', () => {
    expect(forceOpposedOutcome('enorme', 'moyenne', CAT)).toBe('autoWin'); // a ≥ +2 cat
    expect(forceOpposedOutcome('grande', 'moyenne', CAT)).toBe('normal'); // a +1 cat → normal (b plus petit, pas a)
    expect(forceOpposedOutcome('moyenne', 'moyenne', CAT)).toBe('normal');
    expect(forceOpposedOutcome('petite', 'grande', CAT)).toBe('needCrit'); // a plus petit → doit un Critique
  });
  it('woundsForSize : table par catégorie (BF=3, BE=4, BFM=3 → Moyenne 14)', () => {
    const BONUS = (k: CharKey) => (k === 'endurance' ? 4 : 3);
    expect(woundsForSize(BONUS, 'moyenne', CAT)).toBe(14);
    expect(woundsForSize(BONUS, 'petite', CAT)).toBe(11); // 2·BE+BFM
    expect(woundsForSize(BONUS, 'tresPetite', CAT)).toBe(4); // BE
    expect(woundsForSize(BONUS, 'minuscule', CAT)).toBe(1);
    expect(woundsForSize(BONUS, 'grande', CAT)).toBe(28); // ×2
    expect(woundsForSize(BONUS, 'enorme', CAT)).toBe(56); // ×4
    expect(woundsForSize(BONUS, 'monstrueuse', CAT)).toBe(112); // ×8
  });
});

describe('Agrandir/Réduire — « Utiliser les Tailles » (LDB 85 l.340)', () => {
  it('stepSize : décale la catégorie, bornée Minuscule..Monstrueuse', () => {
    expect(stepSize('grande', 1)).toBe('enorme');
    expect(stepSize('enorme', 1)).toBe('monstrueuse');
    expect(stepSize('moyenne', -2)).toBe('tresPetite');
    expect(stepSize('monstrueuse', 3)).toBe('monstrueuse'); // plafonné
    expect(stepSize('minuscule', -3)).toBe('minuscule'); // plancher
    expect(stepSize(undefined, 1)).toBe('grande'); // défaut Moyenne +1
  });
  it('resizeBySteps : +10 F, +10 E, −5 Ag PAR catégorie (inverse en réduction)', () => {
    const base = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 } as Characteristics;
    const up2 = resizeBySteps(base, 2);
    expect(up2.force).toBe(50); // +10 ×2
    expect(up2.endurance).toBe(50);
    expect(up2.agilite).toBe(20); // −5 ×2
    expect(up2['capacite-de-combat']).toBe(30); // inchangé
    const down1 = resizeBySteps(base, -1);
    expect(down1.force).toBe(20);
    expect(down1.agilite).toBe(35); // +5
    expect(resizeBySteps(base, 0)).toEqual(base); // no-op
  });
  it('woundsForSize au cœur 5e : sous Moyenne, 2 × BE seul, au moins 1 (CRB 115 l.268-272)', () => {
    const cat5 = composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' });
    const tailles = Object.keys(SIZE_ORDER) as SizeCategory[];
    const de = (be: number) => (k: CharKey) => (k === 'endurance' ? be : 3);
    const table = (be: number) => tailles.map((taille) => woundsForSize(de(be), taille, cat5));
    expect(table(4)).toEqual([8, 8, 8, 14, 28, 56, 112]);
    expect(table(0)).toEqual([1, 1, 1, 6, 12, 24, 48]);
    expect(tailles.map((taille) => woundsForSize(de(0), taille, CAT))).toEqual([1, 0, 3, 6, 12, 24, 48]);
  });
});
