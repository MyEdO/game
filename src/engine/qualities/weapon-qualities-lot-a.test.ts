import { elanFixe } from '../elan.testkit';
import { describe, it, expect } from 'vitest';
import { JET_DE_TEST, drFixe, verdictFixe } from '../tests.testkit';
import {
  resolveQualities, attackDRAdjust, vsDefenseDRAdjust, rapideParryMod, strikesLast, canStrikeFirst,
  dangerousNine, magazineSize, protectriceQuiCompte, rangedOpposeWeapon, canPushback,
  hasBladeTrap, qualityDamageStep,
} from './dispatch';
import { woundsFromHit, finishMelee, rollMeleeDefender } from '../combat';
import { makeRNG, d100 } from '../dice';
import { rollTest } from '../tests';
import { sommeDesModificateursDR, type Combatant, type QualityInstance, type Weapon } from '../types';
import { getTestPolicy } from '../testPolicy';
import { blessuresSurLeProfil, blessuresDeBase } from '../combattantDeTest.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from '../competencesDeTest.testkit';
import { ETATS_DU_COMBAT, LOCALISATION_DU_COMBAT, QUALITES_D_ARME, REGLES_DU_COMBAT } from '../armesDeTest.testkit';

/**
 * Lot A — les 10 derniers Atouts/Défauts d'armes (LDB 62 l.227-300 / LDB 62 l.311-329) :
 * À Répétition, Immobilisante, Perturbante, Piège-lame, Protectrice, Rapide,
 * Dangereuse, Épuisante, Imprécise, Lente. Tests PURS (moteur).
 */
const cat = catalogueDeTest({
  'qualities.json': QUALITES_D_ARME, 'etats.json': ETATS_DU_COMBAT, 'localisation.json': LOCALISATION_DU_COMBAT,
  'reglesOptionnelles.json': REGLES_DU_COMBAT, 'skills.json': LIVRE_DES_COMPETENCES['skills.json'],
  'trappings.json': [MAINS_NUES_DE_TEST],
});

/** Une arme portant les qualités `qualities`, chacune par son id ou par son id et son Indice. */
const w = (qualities: (string | [string, number])[], over: Partial<Weapon> = {}): Weapon => ({
  label: 'Arme', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, ...over,
  qualities: qualities.map((q): QualityInstance => (typeof q === 'string' ? { id: q } : { id: q[0], value: q[1] })),
});

function fighter(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'x', label: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 30, initiative: 40, agilite: 30, dexterite: 40, intelligence: 40, 'force-mentale': 40, sociabilite: 40 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, items: [],
    ...over,
  }) as Combatant;
}

describe('préséance `beats` (LDB 62 l.300/321)', () => {
  it('Imprécise prend le dessus sur Précise (les deux présentes → Précise inerte)', () => {
    const keys = resolveQualities(w(['imprecise', 'precise']), cat).map((r) => r.def.key);
    expect(keys).toContain('Imprécise');
    expect(keys).not.toContain('Précise');
  });
  it('Lente prend le dessus sur Rapide', () => {
    const both = w(['rapide', 'lente']);
    expect(strikesLast({ weapons: [both] }, cat)).toBe(true);
    expect(canStrikeFirst([both], cat)).toBe(false);
  });
});

describe('Imprécise — −1 DR à l’attaque (LDB 62 l.321)', () => {
  it('attackDRAdjust = −1, Test réussi comme raté', () => {
    expect(sommeDesModificateursDR(attackDRAdjust(w(['imprecise']), true, cat))).toBe(-1);
    expect(sommeDesModificateursDR(attackDRAdjust(w(['imprecise']), false, cat))).toBe(-1);
    expect(sommeDesModificateursDR(attackDRAdjust(w([]), true, cat))).toBe(0);
  });
});

describe('Lente — +1 DR à TOUTE défense adverse + frappe en dernier (LDB 62 l.327-329)', () => {
  it('vsDefenseDRAdjust = +1 (Parade ET Esquive : appliqué hors du bloc parade de finishMelee)', () => {
    expect(sommeDesModificateursDR(vsDefenseDRAdjust(w(['lente']), cat))).toBe(1);
  });
  it('strikesLast sur l’arme active', () => {
    expect(strikesLast({ weapons: [w(['lente'])] }, cat)).toBe(true);
    expect(strikesLast({ weapons: [w([])] }, cat)).toBe(false);
  });
  it('finishMelee : le +1 DR fait basculer une ESQUIVE perdante en défense gagnante', () => {
    const a = fighter({ id: 'a' });
    const d = fighter({ id: 'd' });
    // Jets figés : attaque DR 3 (cible 40), esquive DR 2 (cible 50).
    const atk = { roll: 10, target: 40, success: verdictFixe(true), sl: drFixe(3), isDouble: false };
    const def = { roll: 30, target: 50, success: verdictFixe(true), sl: drFixe(2), isDouble: false };
    const sans = finishMelee(a, d, w([]), atk, def, 'esquive', { catalogue: cat }, undefined, [], undefined, undefined, undefined, false, undefined, undefined, undefined, cat);
    expect(sans.hit).toBe(true); // DR 3 vs 2 → l'attaquant gagne
    const avec = finishMelee(a, d, w(['lente']), atk, def, 'esquive', { catalogue: cat }, undefined, [], undefined, undefined, undefined, false, undefined, undefined, undefined, cat);
    expect(avec.hit).toBe(false); // +1 DR au défenseur → 3 vs 3, départage par valeur cible : 50 > 40 → défenseur
  });
});

describe('Rapide — −10 à la parade adverse non-Rapide + pré-emption (LDB 62 l.296-300)', () => {
  it('rapideParryMod : −10 contre parade non-Rapide, 0 si l’arme de parade est Rapide', () => {
    expect(rapideParryMod(w(['rapide']), w([]), cat)).toBe(-10);
    expect(rapideParryMod(w(['rapide']), w(['rapide']), cat)).toBe(0);
    expect(rapideParryMod(w([]), w([]), cat)).toBe(0);
  });
  it('rollMeleeDefender : la pénalité s’applique en parade, pas en esquive', () => {
    const d = fighter();
    const rng = makeRNG(7);
    const parade = rollMeleeDefender(d, 'parade', d100(rng), undefined, w([]), w(['rapide']), undefined, cat);
    expect(parade.target).toBe(30); // CC 40 − 10 (Rapide)
    const esq = rollMeleeDefender(d, 'esquive', d100(makeRNG(7)), undefined, w([]), w(['rapide']), undefined, cat);
    expect(esq.target).toBe(30); // Agilité 30, aucune pénalité Rapide
  });
  it('canStrikeFirst avec une arme Rapide', () => {
    expect(canStrikeFirst([w(['rapide'])], cat)).toBe(true);
    expect(canStrikeFirst([w([])], cat)).toBe(false);
  });
});

describe('Dangereuse — Maladresse sur tout Test raté incluant un 9 (LDB 62 l.313)', () => {
  const arme = w(['dangereuse']);
  it('9 aux unités ou aux dizaines, Test RATÉ → Maladresse', () => {
    expect(dangerousNine(arme, 49, false, cat)).toBe(true); // unités
    expect(dangerousNine(arme, 95, false, cat)).toBe(true); // dizaines
    expect(dangerousNine(arme, 99, false, cat)).toBe(true);
  });
  it('Test réussi ou pas de 9 ou arme sans le Défaut → rien', () => {
    expect(dangerousNine(arme, 49, true, cat)).toBe(false);
    expect(dangerousNine(arme, 45, false, cat)).toBe(false);
    expect(dangerousNine(w([]), 49, false, cat)).toBe(false);
  });
});

describe('Épuisante — Percutante/Dévastatrice seulement en Charge (LDB 62 l.317)', () => {
  it('hors Charge : les Atouts de Dégâts de l’arme sont inertes', () => {
    const arme = w(['epuisante', 'percutante', 'devastatrice']);
    const step = qualityDamageStep(arme, { effDR: 1, units: 6, charged: false }, [], cat);
    expect(step).toEqual({ dmgDR: 1, bonus: 0 });
  });
  it('en Charge : ils s’appliquent (Dévastatrice max + Percutante +unités)', () => {
    const arme = w(['epuisante', 'percutante', 'devastatrice']);
    const step = qualityDamageStep(arme, { effDR: 1, units: 6, charged: true }, [], cat);
    expect(step).toEqual({ dmgDR: 6, bonus: 6 });
  });
});

describe('À répétition — chargeur (LDB 62 l.227/229)', () => {
  it('magazineSize lit l’Indice', () => {
    expect(magazineSize(w([['a-repetition', 4], ['recharge', 5]], { type: 'distance' }), cat)).toBe(4);
    expect(magazineSize(w([['recharge', 2]], { type: 'distance' }), cat)).toBeUndefined();
  });
});

describe('Protectrice — Indice PA partout en opposant (LDB 62 l.292-294)', () => {
  it('protectriceQuiCompte lit l’Indice du bouclier de parade', () => {
    expect(protectriceQuiCompte(w([['protectrice', 2], 'defensive']), undefined, 'melee', cat)?.pa).toBe(2);
    expect(protectriceQuiCompte(w(['defensive']), undefined, 'melee', cat)?.pa).toBeUndefined();
    expect(protectriceQuiCompte(w([]), undefined, 'melee', cat)?.pa).toBeUndefined();
  });
  it('woundsFromHit : les PA conférés réduisent les Blessures', () => {
    const cible = fighter();
    const sans = woundsFromHit(w([]), cible, 'corps', 10, 0, 1, undefined, cat);
    const avec = woundsFromHit(w([]), cible, 'corps', 10, 2, 1, undefined, cat);
    expect(sans - avec).toBe(2);
  });
  it('Indice ≥ 2 → peut opposer les projectiles (rangedOpposeWeapon)', () => {
    expect(rangedOpposeWeapon([w([['protectrice', 2]])], cat)?.qualities.some((q) => q.id === 'protectrice' && q.value === 2)).toBe(true);
    expect(rangedOpposeWeapon([w([['protectrice', 1]])], cat)).toBeUndefined();
  });
});

describe('Perturbante / Piège-lame — prédicats', () => {
  it('canPushback / hasBladeTrap', () => {
    expect(canPushback(w(['perturbante']), cat)).toBe(true);
    expect(hasBladeTrap(w(['piege-lame']), cat)).toBe('opposeDeForce');
    expect(canPushback(w([]), cat)).toBe(false);
    expect(hasBladeTrap(w([]), cat)).toBeUndefined();
  });
});

describe('finishMelee — parryWeapon exposé pour les Critiques opposés (LDB 14 l.3)', () => {
  it('le résultat porte l’arme de parade en mode parade', () => {
    const a = fighter({ id: 'a' });
    const d = fighter({ id: 'd' });
    const parry = w(['piege-lame']);
    const atk = rollTest(JET_DE_TEST, 40, 'intermediaire', makeRNG(1), 0, getTestPolicy(cat));
    const def = rollTest(JET_DE_TEST, 40, 'intermediaire', makeRNG(2), 0, getTestPolicy(cat));
    const res = finishMelee(a, d, w([]), atk, def, 'parade', { catalogue: cat }, undefined, [], undefined, undefined, parry, false, undefined, undefined, undefined, cat);
    expect(res.parryWeapon).toBe(parry);
    const resEsq = finishMelee(a, d, w([]), atk, def, 'esquive', { catalogue: cat }, undefined, [], undefined, undefined, parry, false, undefined, undefined, undefined, cat);
    expect(resEsq.parryWeapon).toBeUndefined();
  });
});
