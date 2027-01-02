import { describe, it, expect } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { structureDeTest } from '../noyau/monde/sceneCatalogue.testkit';
import { LIVRE_DES_EMPREINTES } from '../noyau/monde/sceneRulesCatalogue.testkit';
import { footprintN } from '../noyau/monde/footprint';
import { isPsychImmune, peurTerreurFromSize } from './psychology';
import { effectiveSize, partDeTaille, forceOpposedOutcome } from './size';
import { sousLesTaillesDuCoup } from './tailles.testkit';
import { woundsFromHit } from './woundsCalc';
import {
  isStructure,
  isEngin,
  structureImmune,
  siegeMultiplier,
  structureCombatant,
  ramVsNonDoor,
  structureEnduranceMult,
  structureTaille,
} from './structures';
import { improvisedProfile } from './weaponDamage';
import { bonus } from './characteristics';
import { combattantDeTest } from './combattantDeTest.testkit';
import {
  ARME_IMPROVISEE, CORPS_A_CORPS, ETATS_DU_COMBAT, LOCALISATION_DU_COMBAT, QUALITES_D_ARME, REGLES_DU_COMBAT,
} from './armesDeTest.testkit';
import type { Weapon, Combatant } from './types';
import { drFixe, verdictFixe } from './tests.testkit';
import { resolveMeleePassive } from './attaqueSansOpposition';

const catalogueVide = catalogueDeTest({});
const RESISTANT = idDeFixtureSousCatalogue('trait', 'resistant-de-la-suite-structures', undefined, catalogueVide);
const IMPENETRABLE = idDeFixtureSousCatalogue('trait', 'impenetrable-de-la-suite-structures', undefined, catalogueVide);
const SOURCE = { book: 'archives-de-l-empire-2', page: 89 };

const CAT = catalogueDeTest({
  'structures.json': [
    { ...structureDeTest('porte', 'porte'), label: 'Porte', traits: [{ id: RESISTANT }] },
    { ...structureDeTest('porte-de-ville', 'porte'), size: 'enorme', char: { BE: 10, B: 30 }, traits: [{ id: IMPENETRABLE }] },
    { ...structureDeTest('mur-en-bois', 'mur'), char: { BE: 6, B: 15 }, traits: [{ id: RESISTANT }] },
    { ...structureDeTest('mur-en-pierre', 'mur'), size: 'enorme', char: { BE: 12, B: 40 }, traits: [{ id: IMPENETRABLE }] },
    { ...structureDeTest('mur-de-chateau', 'mur'), size: 'enorme', char: { BE: 6, B: 100 } },
  ],
  'traits.json': [
    { id: RESISTANT, type: 'traits', label: 'Résistant du banc', capabilities: { structResistant: true }, source: SOURCE },
    { id: IMPENETRABLE, type: 'traits', label: 'Impénétrable du banc', capabilities: { structImpenetrable: true }, source: SOURCE },
  ],
  'qualities.json': [
    ...QUALITES_D_ARME.filter((q) => q.id === 'inoffensive'),
    { id: 'siege', type: 'qualities', label: 'Siège du banc', polarite: 'atout', subType: 'arme', capabilities: { siege: true }, source: SOURCE },
    { id: 'belier', type: 'qualities', label: 'Bélier du banc', polarite: 'atout', subType: 'arme', capabilities: { ram: true }, source: SOURCE },
  ],
  'trappings.json': [ARME_IMPROVISEE],
  'skills.json': [CORPS_A_CORPS],
  'etats.json': ETATS_DU_COMBAT,
  'localisation.json': LOCALISATION_DU_COMBAT,
  'reglesOptionnelles.json': REGLES_DU_COMBAT,
  'sizes.json': LIVRE_DES_EMPREINTES['sizes.json'],
});
const structures = collectionDuCatalogue('structures', CAT);

/**
 * Structures destructibles de siège — modèle de Dégâts (ADE II 29). Tests DÉTERMINISTES via
 * `woundsFromHit` (point d'injection unique) : `totalDamage` est l'entrant déjà calculé par l'appelant,
 * donc on contrôle exactement la valeur et on vérifie le Bonus d'Endurance (BE×10 ⇒ bonus = BE), Siège ×2,
 * et les immunités Résistant/Impénétrable/Bélier. RAW : structures sans PA ⇒ `effectiveArmour` = 0.
 * NB : aucun « easeDifficulty » modélisé — ADE II 29 ne facilite PAS le Test de toucher d'une structure.
 */
const mkWeapon = (over: Partial<Weapon> = {}): Weapon => ({
  label: 'arme',
  type: 'melee',
  damage: { plusBF: false, flat: 0 },
  qualities: [],
  ...over,
});

const epee = mkWeapon({ label: 'Épée', type: 'melee' });
const hache = mkWeapon({ label: 'Hache', type: 'melee' });
const fleche = mkWeapon({ label: 'Flèche', type: 'distance' });
const canon = mkWeapon({ label: 'Canon', type: 'distance', qualities: [{ id: 'siege' }] }); // Atout Siège (ADE II 29 l.183)
const belier = mkWeapon({ label: 'Bélier', type: 'melee', qualities: [{ id: 'siege' }, { id: 'belier' }] }); // Siège + portes uniquement (ADE II 29 l.140)

const struct = (id: string): Combatant => structureCombatant(entreeDe('structures', id, CAT)!, undefined, CAT);
const creature = combattantDeTest({ bodyShape: 'humanoide' }); // cible NON-structure (référence)

describe('structureCombatant (Combatant à PV calqué sur la coque)', () => {
  it('bâtit une Porte ADE II : BE 2 → E 20, Bl 8, inerte', () => {
    const c = struct('porte');
    expect(c.id).toBe('structure-porte');
    expect(c.label).toBe('Porte');
    expect(c.bodyShape).toBe('structure');
    expect(c.characteristics.endurance).toBe(20); // BE 2 × 10 ⇒ bonus(E) = 2
    expect(c.wounds).toMatchObject({ current: 8, max: 8 });
    expect(isPsychImmune(c)).toBe(true);
    expect(c.movement).toBe(0);
    expect(c.creatureId).toBe('porte');
  });

  it('Mur en pierre : BE 12 → E 120, Bl 40, Atout Impénétrable', () => {
    const c = struct('mur-en-pierre');
    expect(c.characteristics.endurance).toBe(120);
    expect(c.wounds.max).toBe(40);
    expect(c.traits).toEqual([{ id: IMPENETRABLE }]);
  });
});

describe('woundsFromHit — structures (ADE II 29)', () => {
  it('Épée (mêlée) vs Porte (Résistant) : SUBIT — total − Bonus d\'Endurance, plancher 0', () => {
    // Porte BE 2, Taille Grande ; attaquant Moyen ⇒ BE compté 2 fois (`AA 77 l.7`) : 10 − 4 = 6.
    expect(woundsFromHit(epee, struct('porte'), 'corps', 10, 0, 1, combattantDeTest({ size: 'moyenne' }), CAT)).toBe(6);
  });

  it('Mur en pierre vs Flèche → 0 (Impénétrable : imparable par toute arme sans Siège)', () => {
    expect(woundsFromHit(fleche, struct('mur-en-pierre'), 'corps', 30, 0, 1, undefined, CAT)).toBe(0);
  });

  it('Mur en bois vs Flèche → 0 (Résistant : imparable à distance sans Siège)…', () => {
    expect(woundsFromHit(fleche, struct('mur-en-bois'), 'corps', 30, 0, 1, undefined, CAT)).toBe(0);
  });

  it('…MAIS Mur en bois vs Hache (corps à corps) → SUBIT (Résistant ne bloque que la distance)', () => {
    // Mur en bois BE 6, Taille Grande ; attaquant Moyen ⇒ BE compté 2 fois : 30 − 12 = 18.
    expect(woundsFromHit(hache, struct('mur-en-bois'), 'corps', 30, 0, 1, combattantDeTest({ size: 'moyenne' }), CAT)).toBe(18);
  });

  it('Canon (Siège) vs Mur en pierre → ×2 (double les Dégâts AVANT le Bonus d\'Endurance)', () => {
    // 2 × 20 = 40 ; Mur en pierre BE 12 ⇒ 40 − 12 = 28.
    expect(woundsFromHit(canon, struct('mur-en-pierre'), 'corps', 20, 0, 1, undefined, CAT)).toBe(28);
  });

  it('Bélier vs Porte → ×2 (la porte est sa cible légitime + Atout Siège)', () => {
    // 2 × 10 = 20 ; Porte BE 2 ⇒ 20 − 2 = 18.
    expect(woundsFromHit(belier, struct('porte'), 'corps', 10, 0, 1, undefined, CAT)).toBe(18);
  });

  it('Bélier hors-porte = Arme improvisée : endommage un Mur, plus de Siège (ADE II 29 l.140)', () => {
    // Hors-porte, le funnel transforme le Bélier en improvisée (cf. effectiveWeapon/weaponContextOf) ; c'est
    // CE profil qui atteint woundsFromHit — ni immune (≠ 0) ni doublé par Siège.
    // 20 − BE 6 compté 2 fois (Grande contre Moyenne, `AA 77 l.7` — l'improvisée a PERDU l'Atout Siège qui l'en exemptait), sans ×2.
    expect(woundsFromHit(improvisedProfile(belier, undefined, CAT), struct('mur-en-bois'), 'corps', 20, 0, 1, combattantDeTest({ size: 'moyenne' }), CAT)).toBe(8);
    expect(structureImmune(improvisedProfile(belier, undefined, CAT), struct('mur-en-bois'), CAT)).toBe(false); // mêlée passe le Résistant
    expect(structureImmune(improvisedProfile(belier, undefined, CAT), struct('mur-en-pierre'), CAT)).toBe(true); // improvisée sans Siège vs Impénétrable
  });

  it('Bl → 0 : un coup trop faible ne raye PAS la structure (plancher 0, pas 1 comme un personnage)', () => {
    // Hache (mêlée, non immune) vs Mur en bois BE 6 ; 4 − 6 = −2 → plancher 0 (un personnage aurait 1).
    expect(woundsFromHit(hache, struct('mur-en-bois'), 'corps', 4, 0, 1, undefined, CAT)).toBe(0);
  });
});

describe('Bonus d’Endurance compté par catégorie de Taille (AA 77 l.7)', () => {
  it('L’EXEMPLE du RAW : mur de château (Énorme, BE 6) à l’épée par un humain Moyen ⇒ BE 18', () => {
    const mur = struct('mur-de-chateau');
    expect(entreeDe('structures', 'mur-de-chateau', CAT)!.size).toBe('enorme'); // la Taille vient de la DONNÉE, pas du code
    expect(bonus(mur.characteristics.endurance)).toBe(6);
    expect(structureEnduranceMult(epee, mur, 'moyenne', CAT)).toBe(3); // 6 × 3 = 18, verbatim RAW
    // 30 Dégâts − 18 = 12 (au lieu de 30 − 6 = 24 sans la règle).
    expect(woundsFromHit(epee, mur, 'corps', 30, 0, 1, combattantDeTest({ size: 'moyenne' }), CAT)).toBe(12);
  });

  it('Une arme de SIÈGE ignore la restriction : le BE reste compté UNE fois', () => {
    const mur = struct('mur-de-chateau');
    expect(structureEnduranceMult(canon, mur, 'moyenne', CAT)).toBe(1);
    // Siège double aussi les Dégâts (ADE II 29 l.183) : 2 × 30 = 60 − 6 = 54.
    expect(woundsFromHit(canon, mur, 'corps', 30, 0, 1, combattantDeTest({ size: 'moyenne' }), CAT)).toBe(54);
  });

  it('Attaquant de Taille ÉGALE ou SUPÉRIEURE : aucun compte supplémentaire', () => {
    const mur = struct('mur-de-chateau');
    expect(structureEnduranceMult(epee, mur, 'enorme', CAT)).toBe(1);
    expect(structureEnduranceMult(epee, mur, 'monstrueuse', CAT)).toBe(1);
    expect(woundsFromHit(epee, mur, 'corps', 30, 0, 1, combattantDeTest({ size: 'enorme' }), CAT)).toBe(24); // 30 − 6
  });

  it('Structure GRANDE contre attaquant Moyen : ×2 (une catégorie d’écart)', () => {
    const porte = struct('porte');
    expect(entreeDe('structures', 'porte', CAT)!.size).toBe('grande');
    expect(structureEnduranceMult(epee, porte, 'moyenne', CAT)).toBe(2);
    expect(structureEnduranceMult(epee, porte, 'petite', CAT)).toBe(3); // deux catégories d'écart
  });

  it('Hors Structure, le terme est INERTE (une créature ne voit jamais son BE multiplié)', () => {
    expect(structureEnduranceMult(epee, creature, 'minuscule', CAT)).toBe(1);
  });

  it('La touche porte le terme du BE multiplié, que le journal dit', () => {
    const mur = struct('mur-de-chateau');
    const humain = combattantDeTest({ id: 'humain', label: 'Humain', camp: 'groupe', bodyShape: 'humanoide' });
    const atk = { roll: 5, target: 100, success: verdictFixe(true), sl: drFixe(5), isDouble: false };
    expect(resolveMeleePassive(humain, mur, epee, atk, { catalogue: CAT }).issue)
      .toMatchObject({ structure: { be: 6, mult: 3, taille: 'enorme', tailleAttaquant: 'moyenne' } });
    // Arme de siège de mêlée (sans Bélier, qui hors-porte redeviendrait improvisée) : le BE se compte une fois.
    // `damage` non nul : un profil à +0 est IMPROVISÉ (LDB 62 l.133) et perdrait justement l'Atout Siège.
    const marteauDeSiege = mkWeapon({ label: 'Marteau de siège', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'siege' }] });
    expect(resolveMeleePassive(humain, mur, marteauDeSiege, atk, { catalogue: CAT }).issue).not.toHaveProperty('structure');
  });
});

describe('La touche chiffrée porte ses termes (ADE II 29 l.183 ; AA 77 l.7)', () => {
  const humain = combattantDeTest({ id: 'humain', label: 'Humain', camp: 'groupe', bodyShape: 'humanoide' });
  const atk = { roll: 5, target: 100, success: verdictFixe(true), sl: drFixe(5), isDouble: false };
  const marteauDeSiege = mkWeapon({ label: 'Marteau de siège', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [{ id: 'siege' }] });
  const coup = (cible: Combatant, arme: Weapon) => resolveMeleePassive(humain, cible, arme, atk, { catalogue: CAT });

  it('Atout Siège sur une Structure : les Dégâts doublés, rien de négatif encaissé', () => {
    const porte = struct('porte-de-ville');
    const res = coup(porte, marteauDeSiege);
    expect(res.issue).toMatchObject({ genre: 'touche', siege: 2 });
    expect(res.woundsLost).toBe(2 * res.damage! - bonus(porte.characteristics.endurance));
  });

  it('Sans Siège sur une Structure : le BE multiplié, sans doublement', () => {
    const res = coup(struct('mur-de-chateau'), epee);
    expect(res.issue).toMatchObject({ genre: 'touche', structure: { be: 6, mult: 3 } });
    expect(res.issue).not.toHaveProperty('siege');
  });

  it('Sur un personnage : BE et PA déduits', () => {
    const cible = combattantDeTest({
      id: 'cible', label: 'Cible', camp: 'groupe', bodyShape: 'humanoide', size: 'moyenne',
      characteristics: { endurance: 42 },
    });
    const arme = { ...epee, damage: { plusBF: true, flat: 4 } };
    const nue = coup(cible, arme);
    const protegee = coup({ ...cible, armour: { ...cible.armour, corps: 2 } }, arme);
    expect(protegee.issue).toMatchObject({ genre: 'touche', mitigation: { pa: 'touches', be: 'deduit' } });
    expect(protegee.issue).not.toHaveProperty('structure');
    expect(protegee.location).toBe('corps');
    const be = bonus(cible.characteristics.endurance);
    expect(nue.damage).toBe(protegee.damage);
    expect(nue.woundsLost).toBe(protegee.damage! - be);
    expect(protegee.woundsLost).toBe(protegee.damage! - be - 2);
  });
});

describe('La Taille d’une Structure ne compte QUE son Bonus d’Endurance (AA 77 l.7)', () => {
  it('aucun `Combatant` bâti par `structureCombatant` ne porte `size` sous le catalogue privé', () => {
    expect(structures.length).toBeGreaterThan(0);
    const porteurs = structures.filter((s) => structureCombatant(s, undefined, CAT).size !== undefined).map((s) => s.id);
    expect(porteurs).toEqual([]);
    // Toutes portent pourtant leur Taille en DONNÉE : c'est bien la lecture par le catalogue qui la sert.
    expect(structures.filter((s) => !s.size).map((s) => s.id)).toEqual([]);
  });

  it('le terme du BE se lit au CATALOGUE : mur de château Énorme ⇒ ×3 contre un attaquant Moyen', () => {
    expect(structureEnduranceMult(epee, struct('mur-de-chateau'), 'moyenne', CAT)).toBe(3);
    expect(structureTaille(struct('mur-de-chateau'), CAT)).toBe('enorme');
    expect(structureTaille(creature, CAT)).toBeUndefined();
  });

  it('les CINQ lecteurs du Trait Taille (LDB 85 l.344) restent aveugles à une Structure', () => {
    const mur = struct('mur-de-chateau'); // Énorme en donnée — le pire cas mesuré
    const porte = struct('porte');
    expect(mur.size).toBeUndefined();
    expect(effectiveSize(mur.size)).toBe('moyenne'); // rangée de Taille lue au Tir (`taille-cible-au-tir`)
    expect(footprintN(mur, CAT)).toBe(1); // empreinte de grille (`noyau/monde/footprint.ts` : l'empreinte est DÉCOUPLÉE)
    expect(footprintN(porte, CAT)).toBe(1);
    expect(partDeTaille('monstrueuse', mur.size, { bf: 0, normal: true }, sousLesTaillesDuCoup(CAT)).multiplicateur).toBe(3); // écart contre Moyenne, pas contre Énorme (×1)
    expect(forceOpposedOutcome('moyenne', mur.size, CAT)).toBe('normal'); // jamais `needCrit`
    expect(peurTerreurFromSize(mur.size, 'moyenne', CAT)).toBeNull(); // ni Peur ni Terreur émanant d'un mur
  });
});

describe('structureImmune (unitaire)', () => {
  it('Résistant : flèche (distance) imparable, hache (mêlée) passe', () => {
    expect(structureImmune(fleche, struct('mur-en-bois'), CAT)).toBe(true);
    expect(structureImmune(hache, struct('mur-en-bois'), CAT)).toBe(false);
    expect(structureImmune(epee, struct('porte'), CAT)).toBe(false);
  });

  it('Impénétrable : toute arme sans Siège est imparable (même la mêlée)', () => {
    expect(structureImmune(hache, struct('mur-en-pierre'), CAT)).toBe(true);
    expect(structureImmune(fleche, struct('mur-en-pierre'), CAT)).toBe(true);
    expect(structureImmune(canon, struct('mur-en-pierre'), CAT)).toBe(false); // Siège outrepasse
  });

  it('Bélier hors-porte n\'est PAS une immunité — c\'est une Arme improvisée (ADE II 29 l.140)', () => {
    expect(ramVsNonDoor(belier, struct('mur-en-bois'), CAT)).toBe(true);
    expect(ramVsNonDoor(belier, struct('mur-en-pierre'), CAT)).toBe(true);
    expect(ramVsNonDoor(belier, struct('porte'), CAT)).toBe(false); // porte = cible légitime
    expect(ramVsNonDoor(belier, struct('porte-de-ville'), CAT)).toBe(false);
    expect(ramVsNonDoor(hache, struct('mur-en-bois'), CAT)).toBe(false); // pas un Bélier
    // structureImmune ne traite plus le Bélier : une fois transformé en improvisée, seules Impénétrable/Résistant jouent.
    expect(structureImmune(improvisedProfile(belier, undefined, CAT), struct('mur-en-pierre'), CAT)).toBe(true); // improvisée sans Siège vs Impénétrable
    expect(structureImmune(improvisedProfile(belier, undefined, CAT), struct('mur-en-bois'), CAT)).toBe(false); // mêlée passe le Résistant
  });
});

describe('siegeMultiplier (unitaire)', () => {
  it('×2 pour une arme à Atout Siège ; le Bélier hors-porte (devenu improvisé) ne double plus', () => {
    expect(siegeMultiplier(canon, struct('mur-en-pierre'), CAT)).toBe(2);
    expect(siegeMultiplier(belier, struct('porte'), CAT)).toBe(2); // porte = cible légitime (Bélier + Siège)
    expect(siegeMultiplier(improvisedProfile(belier, undefined, CAT), struct('mur-en-pierre'), CAT)).toBe(1); // hors-porte : improvisé, plus de Siège
    expect(siegeMultiplier(epee, struct('porte'), CAT)).toBe(1); // pas de Siège
    expect(siegeMultiplier(canon, creature, CAT)).toBe(1); // cible non-structure
  });
});

describe('isStructure', () => {
  it('vrai pour une structure, faux pour une créature', () => {
    expect(isStructure(struct('porte'))).toBe(true);
    expect(isStructure(creature)).toBe(false);
  });
});

describe('isEngin', () => {
  it('vrai pour un emplacement de siège (engin), faux pour mur/porte et créature', () => {
    expect(isEngin({ bodyShape: 'engin' })).toBe(true);
    expect(isEngin(struct('porte'))).toBe(false); // structure = mur/porte, PAS un affût
    expect(isEngin(creature)).toBe(false);
  });
});
