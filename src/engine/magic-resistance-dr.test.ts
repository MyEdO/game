/**
 * Résistance à la Magie (#1007) — la réduction vit au DR du Sort, jamais aux Blessures finales.
 *
 * RAW : trait `LDB 85 l.302` (« Le DR de tous les Sorts l'affectant est réduit du nombre indiqué »),
 * talent `LDB 10 l.1022` (« réduit de 2 par point (…) uniquement modifié par le plus haut score du
 * Talent (…) dans la zone de sa cible »), Dégâts d'un Projectile `LDB 46 l.104`, plancher de 1
 * Blessure `LDB 13 l.155-163`.
 *
 * Fixture du juge : BFM 4 / BE 3 / Projectile Dégâts +4 / DR 3 / Résistance 2.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import {
  evaluateMissile,
  applyFullPower,
  spellDRModFor,
  spellSLFor,
  spellLandsOn,
  sousLeNi,
  traitSpellDRMod,
  talentSpellDRMod,
  zoneTalentSpellDRMod,
} from './testDeMagie';
import { type CastResult } from './magic';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { drFixe } from './tests.testkit';
import { itemFromTrappingById } from './items/gabarit';
import { idsDeTest } from './idsDeTest.testkit';

const VDM = 'magie-vdm-incantation';

const TRAIT_DE_RESISTANCE = 'resistance-du-temoin';
const catalogueDIncantation = (regles: LivreDeTest['regles'] = {}) => catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  regles,
  'talents.json': [{
    id: 'resistance-a-la-magie',
    label: 'Résistance à la Magie',
    type: 'talents',
    max: { bonusOf: 'endurance' },
    test: null,
    source: { book: 'livre-de-base', page: 144 },
    passive: [{ op: 'incomingSpellDRMod', amount: -2 }],
  }],
  'traits.json': [{
    id: TRAIT_DE_RESISTANCE,
    label: 'Résistance de l’armure témoin',
    type: 'traits',
    source: { book: 'livre-de-base', page: 343 },
    passive: [{ op: 'incomingSpellDRMod', amount: -1 }],
  }],
});
const CATALOGUE = catalogueDIncantation();
const VDM_ACTIF = catalogueDIncantation({ [VDM]: true });

function mk(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'Sujet', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 42, sociabilite: 30 },
    wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], traits: [], spells: [], xp: 0,
    ...p,
  }) as Combatant;
}

const ap = (n: number) => ({ tete: n, brasG: n, brasD: n, corps: n, jambeG: n, jambeD: n });
/** Projectile SANS attribut de Domaine : Dégâts du Sort + DR + BFM seulement. NI 1. */
const projectile = { label: 'Trait d’essai', type: 'Magie des Arcanes', missile: true, damage: 4, cn: 1, range: null, target: 1, duration: null, desc: 'Projectile magique, Dégâts +4.' };
/** Jet réussi 44 (loc stable par dé inversé), DR 3, NI requis figé par `evaluateCasting`. */
const cast = (sl: number, niRequired = 1): CastResult => ({ cast: true, roll: 44, target: 60, sl: drFixe(sl), isCritical: false, isFumble: false, niRequired });

const caster = mk({ id: 'w', label: 'Mage' }); // BFM 4
const nu = () => mk({ id: 't', camp: 'ennemis' }); // BE 3, aucune PA, aucune résistance
const trait2 = (over: Partial<Combatant> = {}) => mk({ id: 't', camp: 'ennemis', traits: [{ id: TRAIT_DE_RESISTANCE, value: 2 }], ...over });
const talent = (times: number, over: Partial<Combatant> = {}) => mk({ id: 't', camp: 'ennemis', talents: [{ talentId: 'resistance-a-la-magie', times }], ...over });

describe('#1007 — Collecteurs : la réduction vient de la DONNÉE (op passive `incomingSpellDRMod`)', () => {
  it('trait : −1 par point d’Indice (`LDB 85 l.302`)', () => {
    expect(traitSpellDRMod(trait2(), CATALOGUE)).toBe(-2);
    expect(traitSpellDRMod(mk({ traits: [{ id: TRAIT_DE_RESISTANCE, value: 5 }] }), CATALOGUE)).toBe(-5);
    expect(traitSpellDRMod(nu(), CATALOGUE)).toBe(0);
  });
  it('talent : −2 par niveau (`LDB 10 l.1022`)', () => {
    expect(talentSpellDRMod(talent(1), CATALOGUE)).toBe(-2);
    expect(talentSpellDRMod(talent(3), CATALOGUE)).toBe(-6);
    expect(talentSpellDRMod(nu(), CATALOGUE)).toBe(0);
  });
  it('#1007 DIVERGENCE 5 (clause de zone) : le plus haut score du TALENT parmi les cibles s’applique à tout le lancement', () => {
    const zone = [nu(), talent(1), talent(3)];
    const mod = zoneTalentSpellDRMod(zone, CATALOGUE);
    expect(mod).toBe(-6);
    expect(spellDRModFor(zone[0], mod, CATALOGUE)).toBe(-6); // la cible SANS talent subit le DR réduit de la zone
    expect(spellDRModFor(zone[1], mod, CATALOGUE)).toBe(-6); // jamais son propre −2
  });
  it('cumul Trait+Talent sur une MÊME cible : le plus FORT seul, jamais la somme (arbitrage 2026-08-03, #1040)', () => {
    // Trait 2 (−2, `LDB 85 l.302`) vs Talent 1 (−2) → −2 ; vs Talent 2 (−4) → −4. Jamais −4 / −6.
    expect(spellDRModFor(trait2({ talents: [{ talentId: 'resistance-a-la-magie', times: 1 }] }), undefined, CATALOGUE)).toBe(-2);
    expect(spellDRModFor(trait2({ talents: [{ talentId: 'resistance-a-la-magie', times: 2 }] }), undefined, CATALOGUE)).toBe(-4);
    expect(spellSLFor(5, trait2({ talents: [{ talentId: 'resistance-a-la-magie', times: 1 }] }), undefined, CATALOGUE)).toBe(3);
    // Le TRAIT seul et le TALENT seul restent leur propre réduction.
    expect(spellDRModFor(trait2(), undefined, CATALOGUE)).toBe(-2);
    expect(spellDRModFor(talent(1), undefined, CATALOGUE)).toBe(-2);
  });
  it('entre TALENTS, le plus haut score de la zone s’applique SEUL (`LDB 10 l.1022`, verbatim de talents.json)', () => {
    const zone = [talent(1), talent(3)];
    const mod = zoneTalentSpellDRMod(zone, CATALOGUE);
    expect(mod, 'jamais −2 + −6').toBe(-6);
    expect(spellDRModFor(zone[0], mod, CATALOGUE), 'aucun trait ici : le talent de zone seul').toBe(-6);
  });
  it('DR réduit plancher à 0 (jamais négatif)', () => {
    expect(spellSLFor(1, talent(3), undefined, CATALOGUE)).toBe(0);
  });
});

describe('#1007 — sonde du juge : les 6 divergences mesurées (BFM 4 / BE 3 / Projectile +4 / DR 3 / MR 2)', () => {
  it('DIFFÉRENTIEL — cible SANS résistance : Dégâts et Blessures inchangés (4 + DR 3 + BFM 4)', () => {
    const r = evaluateMissile(caster, nu(), projectile as never, cast(3), undefined, undefined, CATALOGUE);
    expect(r.hit).toBe(true);
    expect(r.damage).toBe(11);
    expect(r.woundsLost).toBe(8); // 11 − BE 3
    expect(spellDRModFor(nu(), undefined, CATALOGUE)).toBe(0);
    expect(spellSLFor(3, nu(), undefined, CATALOGUE)).toBe(3);
    expect(spellLandsOn(cast(3), nu(), undefined, CATALOGUE)).toBe(true);
  });

  it('la réduction passe par le DR : Dégâts 4 + (3−2) + 4 = 9, Blessures 6', () => {
    const r = evaluateMissile(caster, trait2(), projectile as never, cast(3), undefined, undefined, CATALOGUE);
    expect(r.damage).toBe(9);
    expect(r.woundsLost).toBe(6);
  });

  it('#1007 DIVERGENCE 1 — PA 6 : le plancher de 1 Blessure TIENT (le code rendait 0, la cible blindée devenait immunisée)', () => {
    const r = evaluateMissile(caster, trait2({ armour: ap(6) }), projectile as never, cast(3), undefined, undefined, CATALOGUE);
    expect(r.damage).toBe(9); // 4 + (3−2) + 4
    expect(r.woundsLost).toBe(1); // max(1, 9 − (3 + 6)) — LDB 13 l.155-163
    const temoin = evaluateMissile(caster, mk({ id: 't', camp: 'ennemis', armour: ap(6) }), projectile as never, cast(3), undefined, undefined, CATALOGUE);
    expect(temoin.woundsLost).toBe(2); // 11 − 9 : la résistance retire bien 1 Blessure, pas 2
  });

  it('#1007 DIVERGENCE 2 — option VDM ON : le DR n’entre plus dans les Dégâts, la réduction ne retire RIEN', () => {
    const resistant = evaluateMissile(caster, trait2(), projectile as never, cast(3), undefined, undefined, VDM_ACTIF);
    const temoin = evaluateMissile(caster, nu(), projectile as never, cast(3), undefined, undefined, VDM_ACTIF);
    expect(temoin.damage).toBe(8); // 4 + BFM 4 (`VDM 10 l.68`)
    expect(resistant.damage).toBe(8);
    expect(resistant.woundsLost).toBe(5); // 8 − BE 3 (le code retirait 2 Blessures → 3)
    expect(resistant.woundsLost).toBe(temoin.woundsLost);
  });

  it('#1007 sous-point NI (DIVERGENCE 3 = périmètre) — DR réduit sous le NI : le Sort ne touche pas cette cible', () => {
    const fort = cast(3, 4); // NI 4, DR 3 : lancé sur le jet, mais 3−2 = 1 < 4 contre la cible résistante
    expect(spellLandsOn(fort, trait2(), undefined, CATALOGUE)).toBe(false);
    expect(evaluateMissile(caster, trait2(), projectile as never, fort, undefined, undefined, CATALOGUE).hit).toBe(false);
    expect(spellLandsOn(fort, nu(), undefined, CATALOGUE)).toBe(true); // témoin : aucune réduction → jamais regaté
    expect(evaluateMissile(caster, nu(), projectile as never, fort, undefined, undefined, CATALOGUE).hit).toBe(true);
    // BORNE : DR réduit ÉGAL au NI → le Sort touche encore (le seuil est `>=`, jamais `>`).
    expect(spellLandsOn(cast(3, 1), trait2(), undefined, CATALOGUE)).toBe(true); // 3 − 2 = 1 = NI 1
    expect(evaluateMissile(caster, trait2(), projectile as never, cast(3, 1), undefined, undefined, CATALOGUE).hit).toBe(true);
    // « Puissance totale » (LDB 46 l.31) : « le Sort est lancé, quels que soient son NI et votre DR
    // obtenu » — le NI ne se re-confronte plus, même contre une cible résistante.
    const pleine = applyFullPower({ ...fort, cast: false, isCritical: true });
    expect(pleine.niRequired).toBeUndefined();
    expect(spellLandsOn(pleine, trait2(), undefined, VDM_ACTIF)).toBe(true);
  });

  it('`sousLeNi` rend le DR réduit et le NI sous lequel il retombe, `null` sans NI ou sans réduction (LDB 46 l.24 ; LDB 85 l.302)', () => {
    expect([sousLeNi(cast(3, 2), trait2(), undefined, CATALOGUE), sousLeNi({ ...cast(3, 2), niRequired: undefined }, trait2(), undefined, CATALOGUE), sousLeNi(cast(3, 2), nu(), undefined, CATALOGUE)])
      .toEqual([{ dr: 1, ni: 2 }, null, null]);
  });

  it('#1007 DIVERGENCE 5 — le TALENT de la zone s’applique à une cible qui ne le porte pas', () => {
    const sansTalent = nu();
    const zoneMod = zoneTalentSpellDRMod([sansTalent, talent(1)], CATALOGUE);
    expect(zoneMod).toBe(-2);
    const r = evaluateMissile(caster, sansTalent, projectile as never, { ...cast(3), zoneSpellDRMod: zoneMod }, undefined, undefined, CATALOGUE);
    expect(r.damage).toBe(9); // 4 + (3−2) + 4
    expect(r.woundsLost).toBe(6);
    const horsZone = evaluateMissile(caster, sansTalent, projectile as never, cast(3), undefined, undefined, CATALOGUE); // témoin : la même cible seule
    expect(horsZone.damage).toBe(11);
  });
});

describe('Bâton de nightelm (HEPG 09 l.184)', () => {
  const porteur = (over: Partial<Combatant> = {}) => mk({ id: 't', items: [itemFromTrappingById('baton-de-nightelm', idsDeTest)!], ...over });
  const contre = (c: Combatant, sort: Parameters<typeof spellDRModFor>[3]) => spellDRModFor(c, undefined, undefined, sort);

  it('vaut Résistance à la Magie 3 contre la Sorcellerie, la Démonologie, la Nécromancie, Dhar et le Chaos, jamais contre un autre Domaine', () => {
    for (const id of ['sorcellerie', 'demonologie', 'necromancie', 'dhar']) expect(contre(porteur(), { domain: { id }, famille: 'arcane' }), id).toBe(-3);
    expect(contre(porteur(), { famille: 'chaos' })).toBe(-3);
    expect(contre(porteur(), { domain: { id: 'feu' }, famille: 'arcane' })).toBe(0);
  });

  it('un Talent porte le même filtre : hors des sorts qu’il nomme, il ne réduit rien', () => {
    const cat = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      'talents.json': [{
        id: 'resistance-au-chaos-de-test', label: 'Résistance au Chaos', type: 'talents', max: 1, test: null,
        source: { book: 'livre-de-base', page: 144 },
        passive: [{ op: 'incomingSpellDRMod', amount: -2, familles: ['chaos'] }],
      }],
    });
    const c = mk({ id: 't', talents: [{ talentId: 'resistance-au-chaos-de-test', times: 1 }] });
    expect(spellDRModFor(c, undefined, cat, { famille: 'chaos' })).toBe(-2);
    expect(spellDRModFor(c, undefined, cat, { famille: 'arcane' })).toBe(0);
    expect(zoneTalentSpellDRMod([c], cat, { famille: 'arcane' })).toBe(0);
  });

  it('une magie endormie ne résiste à rien (ADE II 21 l.291)', () => {
    const baton = { ...itemFromTrappingById('baton-de-nightelm', idsDeTest)!, artefact: { id: 'baton' as const }, magieEndormie: { category: 'qualities' as const, id: 'elfique' } };
    expect(contre(mk({ id: 't', items: [baton] }), { famille: 'chaos' })).toBe(0);
  });

  it('se compare au Trait du porteur sans s’y ajouter (LDB 10 l.1022)', () => {
    expect(contre(porteur({ traits: [{ id: 'resistance-a-la-magie', value: 2 }] }), { famille: 'chaos' })).toBe(-3);
  });
});
