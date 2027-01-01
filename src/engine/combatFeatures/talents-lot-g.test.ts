import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { elanFixe } from '../elan.testkit';
import { findTrappingById } from '../../data';
import { idsDeTest } from '../idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { itemFromTrappingById } from '../items/gabarit';
import { weaponFromItem } from '../items/lots';
import {
  talentDamageBonus,
  isSlayer,
  talentDamageReduction,
  talentCritExtraWounds,
  talentRangedAPIgnore,
  sniperRangeAdjust,
  talentInitiativeBonus,
  armesDuTirRapide,
  reloadDRBonus,
  runMovementBonus,
  fleeMovementBonus,
  shieldAdvantageLevel,
  contreSurDefenseGagnee,
  outnumberCountBonus,
  pionsIgnores,
  talentFearIndice,
  talentReverseFailed,
  offHandPenalty,
  sourceDeLaCapacite,
  featureLevel,
} from './dispatch';
import { talentSpellDRMod } from '../testDeMagie';
import { attackModifiers } from '../modificateursDAttaque';
import { woundsFromHit } from '../combat';
import { slugId } from '../../data/schemas/slug';
import type { Combatant, Weapon } from '../types';
import { ligneDeValeur, refDeRegle } from '../reglesChiffrees';
import { ligneDe } from '../modLine.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../combattantDeTest.testkit';
import { talentTestSLBonus } from '../drDuPorteur.testkit';

/** Lot G — Talents à effet de jeu (LDB 10) : helpers du registre + câblages moteur purs. */
const w = (over: Partial<Weapon> = {}): Weapon => ({ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [], ...over });

function mk(talents: { name: string; times: number }[] = [], over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'h', label: 'H', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: talents.map((t) => ({ talentId: slugId(t.name), times: t.times })), movement: 4,
    ...over,
  }) as Combatant;
}

describe('dégâts (LDB 10) — Coup puissant / Tir précis / Combat déloyal / Charge berserk / Tueur / Robuste', () => {
  it('talentDamageBonus par contexte d’arme', () => {
    const c = mk([{ name: 'Coup puissant', times: 2 }, { name: 'Tir précis', times: 1 }, { name: 'Combat déloyal', times: 1 }, { name: 'Charge berserk', times: 3 }]);
    const du = { charge: false, visee: false, avantage: false };
    expect(talentDamageBonus(c, w(), du)).toBe(2); // mêlée
    expect(talentDamageBonus(c, w({ type: 'distance' }), du)).toBe(1); // distance
    expect(talentDamageBonus(c, w({ subType: 'bagarre' }), du)).toBe(3); // mêlée + Bagarre (id de Groupe)
    expect(talentDamageBonus(c, w(), { ...du, charge: true })).toBe(5); // mêlée + Charge berserk 3
  });
  it('Tueur / Robuste / Frappe blessante / Tir sûr', () => {
    expect(isSlayer(mk([{ name: 'Tueur', times: 1 }]))).toBe(true);
    expect(talentDamageReduction(mk([{ name: 'Robuste', times: 2 }]))).toBe(2);
    expect(talentCritExtraWounds(mk([{ name: 'Frappe blessante', times: 2 }]))).toBe(2);
    expect(talentRangedAPIgnore(mk([{ name: 'Tir sûr', times: 1 }]))).toBe(1);
  });
  it('woundsFromHit : Robuste réduit les Dégâts subis (plancher 1 conservé)', () => {
    const cible = mk([{ name: 'Robuste', times: 2 }]);
    const naive = mk([]);
    expect(woundsFromHit(w(), naive, 'corps', 10, 0, 1, undefined) - woundsFromHit(w(), cible, 'corps', 10, 0, 1, undefined)).toBe(2);
    expect(woundsFromHit(w(), cible, 'corps', 2, 0, 1, undefined)).toBe(1); // min 1 Blessure
  });
});

describe('modificateurs de Test (LDB 10)', () => {
  it('Frappe assommante : pas de −20 à la Tête avec une arme Assommante', () => {
    const c = mk([{ name: 'Frappe assommante', times: 1 }]);
    const tgt = mk([], { id: 't' });
    const mods = attackModifiers(c, tgt, w({ qualities: [{ id: 'assommante' }] }), { kind: 'melee', location: 'tete' }).mods;
    expect(ligneDe(mods, refDeRegle('viser-une-localisation'))).toBeUndefined();
    const sans = attackModifiers(mk([]), tgt, w({ qualities: [{ id: 'assommante' }] }), { kind: 'melee', location: 'tete' }).mods;
    expect(ligneDe(sans, refDeRegle('viser-une-localisation'))?.value).toBe(-20); // LDB 14 l.73
  });
  it('Tir mortel : pas de −20 de Localisation à distance', () => {
    const c = mk([{ name: 'Tir mortel', times: 1 }]);
    const tgt = mk([], { id: 't' });
    const mods = attackModifiers(c, tgt, w({ type: 'distance', range: 30 }), { kind: 'distance', location: 'tete', distanceTiles: 5, metresPerTile: 2, resolveTrapping: findTrappingById }).mods;
    expect(ligneDe(mods, refDeRegle('viser-une-localisation'))).toBeUndefined();
  });
  it('Tireur d’élite : ignore la Taille de la cible ; Tireur embusqué : Longue 0 / Extrême ÷2', () => {
    const c = mk([{ name: "Tireur d'élite", times: 1 }]);
    const grand = mk([], { id: 't', size: 'enorme' });
    const mods = attackModifiers(c, grand, w({ type: 'distance', range: 30 }), { kind: 'distance', distanceTiles: 5, metresPerTile: 2, resolveTrapping: findTrappingById }).mods;
    expect(ligneDe(mods, refDeRegle('taille-cible-au-tir'))).toBeUndefined();
    const sniper = mk([{ name: 'Tireur embusqué', times: 1 }]);
    expect(sniperRangeAdjust(sniper, 'longue', ligneDeValeur('portee-d-une-arme', 'longue')!.value)).toBe(0);
    expect(sniperRangeAdjust(sniper, 'extreme', ligneDeValeur('portee-d-une-arme', 'extreme')!.value)).toBe(-15);
    expect(sniperRangeAdjust(mk([]), 'longue', ligneDeValeur('portee-d-une-arme', 'longue')!.value)).toBe(-10);
  });
});

describe('initiative / économie d’action (LDB 10)', () => {
  it('Combat instinctif +10×niveau ; Tir rapide pré-empte avec une arme chargée', () => {
    expect(talentInitiativeBonus(mk([{ name: 'Combat instinctif', times: 2 }]))).toBe(20);
    // L'état de charge vit sur l'ARME : c'est ELLE qui est chargée ou non (LDB 62 l.333).
    const tir = (loaded: boolean) => mk([{ name: 'Tir rapide', times: 1 }], { weapons: [w({ type: 'distance', reload: 1, loaded })] });
    expect(armesDuTirRapide(tir(true))).toHaveLength(1);
    expect(armesDuTirRapide(tir(false))).toEqual([]);
  });
  it('Rechargement rapide (toutes) / Artilleur (Poudre noire seulement)', () => {
    const c = mk([{ name: 'Rechargement rapide', times: 1 }, { name: 'Artilleur', times: 2 }]);
    expect(reloadDRBonus(c, w({ type: 'distance', subType: 'arbalete' }))).toBe(1);
    expect(reloadDRBonus(c, w({ type: 'distance', subType: 'poudre-noire' }))).toBe(3);
  });
  it('Sprinter / Fuite ! / Maîtrise du combat', () => {
    expect(runMovementBonus(mk([{ name: 'Sprinter', times: 1 }]))).toBe(1);
    expect(fleeMovementBonus(mk([{ name: 'Fuite !', times: 1 }]))).toBe(1);
    expect(outnumberCountBonus(mk([{ name: 'Maîtrise du combat', times: 2 }]), 'defense')).toBe(2);
    expect(outnumberCountBonus(mk([{ name: 'Maîtrise du combat', times: 2 }]), 'attaque'), 'au 4e, seulement dépassé (LDB 10 l.761)').toBe(0);
  });
});

describe('défense / récupération (LDB 10)', () => {
  it('Porte-Bouclier (au bouclier seulement) / Riposte / Renversement', () => {
    const c = mk([{ name: 'Porte-Bouclier', times: 2 }]);
    expect(shieldAdvantageLevel(c, w({ ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest)!), label: 'Bouclier', qualities: [{ id: 'protectrice', value: 2 }] }))).toBe(2); // LDB 62 l.33
    expect(shieldAdvantageLevel(c, w({ label: 'Épée' }))).toBe(0);
    expect(contreSurDefenseGagnee(mk([{ name: 'Riposte', times: 1 }]), w({ qualities: [{ id: 'rapide' }] }))).toEqual({ choisie: true, plafond: 1 }); // Riposte + arme Rapide
    expect(contreSurDefenseGagnee(mk([{ name: 'Riposte', times: 1 }]), w())).toBeNull(); // arme NON Rapide → pas de Riposte
    expect(sourceDeLaCapacite(mk([{ name: 'Renversement', times: 1 }]), 'stealAdvantage')).toEqual({ kind: 'talent', id: 'renversement' });
  });
  it('Endurci : niveau d’ignorance du saignement (la réduction des dégâts est data-driven)', () => {
    const c = mk([{ name: 'Endurci', times: 1 }], { conditions: [{ id: 'hemorragique', value: 2 }] });
    expect(pionsIgnores(c, 'hemorragique', 'finDeRound', catalogueDuProcessus())).toBe(1);
    expect(pionsIgnores(c, 'hemorragique', 'penalites', catalogueDuProcessus())).toBe(0);
  });
  // (Mâchoires d'acier est un effet `onGainCondition`
  //  data-driven — couvert par les tests de la brique `noyau/combat/triggeredTest`.)
  it('Cœur vaillant / Résistance à la Magie (talent) / Effrayant', () => {
    expect((featureLevel(mk([{ name: 'Cœur vaillant', times: 1 }]), 'braveheart', catalogueDuProcessus()) > 0)).toBe(true);
    expect(talentSpellDRMod(mk([{ name: 'Résistance à la Magie', times: 2 }]))).toBe(-4); // −2 par point (LDB 10 l.1022)
    expect(talentFearIndice(mk([{ name: 'Effrayant', times: 2 }]))).toBe(2);
  });
});

describe('tests hors combat (LDB 10)', () => {
  it('Menaçant : +niveau DR aux Tests d’Intimidation (règle universelle, matcher structuré)', () => {
    const c = mk([{ name: 'Menaçant', times: 2 }]);
    expect(talentTestSLBonus(c, { skill: { id: 'intimidation' } })).toBe(2);
    expect(talentTestSLBonus(c, { skill: { id: 'charme' } })).toBe(0);
  });
  it('talents d’inversion : Sociable (Ragot), Pansement de fortune (Guérison avec des Bandages, plafond +1 DR — LDB 10 l.895)', () => {
    const c = mk([{ name: 'Sociable', times: 1 }, { name: 'Pansement de fortune', times: 1 }]);
    expect(talentReverseFailed(c, { skill: { id: 'ragot' } })).toEqual({ capDR: undefined });
    expect(talentReverseFailed(c, { skill: { id: 'guerison' }, contexte: 'bandages' })).toEqual({ capDR: 1 });
    expect(talentReverseFailed(c, { skill: { id: 'guerison' } })).toBeNull();
    expect(talentReverseFailed(c, { skill: { id: 'charme' } })).toBeNull();
  });
  it('Ambidextre toujours fonctionnel après la refonte (régression)', () => {
    expect(offHandPenalty(mk([{ name: 'Ambidextre', times: 1 }]), ligneDeValeur('main-secondaire', 'main-secondaire')!.value)).toBe(-10);
    expect(offHandPenalty(mk([{ name: 'Ambidextre', times: 2 }]), ligneDeValeur('main-secondaire', 'main-secondaire')!.value)).toBe(0);
    expect(offHandPenalty(mk([]), ligneDeValeur('main-secondaire', 'main-secondaire')!.value)).toBe(-20);
  });
});
