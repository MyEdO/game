/**
 * Attributs de Domaine (LDB 48, intros des 8 Couleurs — L14). Citations dans domainAttributes.ts.
 */
import { elanFixe } from './elan.testkit';
import { BLESSURES_DU_BANC } from './tailles.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { sommeDesModificateursDR, type Combatant, type ItemInstance } from './types';
import type { RNG } from './dice';
import {
  hasArcaneTalent,
  metalAPAt,
  domainMissileMods,
  flowDuDomaine,
  domainSeaFocalisationDR,
  domainSeaFocalisationDoubled,
  domainSeaFocusCritMiscastMajeure,
  domainSeaIncantationDR,
  domainSeaWidensCritFumble,
  domainWindDR,
  effetsDesAttributs,
  type CirconstanceDuVent,
} from './domainAttributes';
import {
  resolveCasting,
  castLandProbability,
  castTestDRModsInconditionnels,
} from './magic';
import { resolveFocus } from './focalisation.testkit';
import { garanti } from '../lib/garanti';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, REGLES_DES_FLUX, type LivreDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { evaluateMissile } from './magic';
import { hasCondition, stacks } from './conditions';
import { runPureFlowLines } from '../noyau/combat/flowEval';
import { applyTriggeredEffects } from '../noyau/triggeredEffects';
import type { Get } from '../noyau/flowTypes';
import { aucunDe, desEnSuite } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { charDRBonusOf } from './ops/passifs';
import { opsAuxDes } from './opsAuxDes.testkit';
import { lierLesTirages } from './tiragesDeFlow';
import { valeurAuxDes } from './formule';
import type { Applique } from './faits';
import { d100 } from './dice';

type DomaineDeTest = NonNullable<LivreDeTest['domains.json']>[number];
type Rider = NonNullable<DomaineDeTest['effects']>[number];
type ConditionDeDomaine = Extract<Rider['flow'], { kind: 'si' }>['condition'];
type EffetDirect = Extract<Rider['flow'], { kind: 'effet' }>['effet'];
type OpsDuDomaine = Extract<EffetDirect, { type: 'ops' }>['ops'];

const adverse: ConditionDeDomaine = { kind: 'relation', who: 'target', is: 'adversaire' };
const mortVivant: ConditionDeDomaine = { kind: 'has', who: 'target', what: 'trait', ref: { id: 'mort-vivant' } };
const sansTalent = (spec: string): ConditionDeDomaine => ({
  kind: 'not', of: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'magie-des-arcanes', spec } },
});

function aLaTouche(condition: ConditionDeDomaine, ops: OpsDuDomaine, on: Rider['on'] = 'victime'): Rider {
  return { trigger: 'onHit', on, flow: { kind: 'si', condition, alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops } } } };
}

const sourceHysh = { book: 'vents-de-la-magie', page: 55 } as const;
const chant = {
  circumstance: 'assistance-chantee',
  requiresSkill: { id: 'focalisation', spec: 'lumiere' },
  test: { skill: { id: 'langue', spec: 'magick' }, difficulty: 'facile' },
  sustained: true,
  source: sourceHysh,
  desc: 'Annulation du malus par le chant témoin.',
} as const;

const sourceArmure = { book: 'livre-de-base', page: 300 } as const;
const CATALOGUE = catalogueDeTest({
  ...LIVRE_D_INCANTATION,
  'etats.json': ['aveugle', 'en-flammes', 'extenue', 'hemorragique']
    .map((id) => ({ id, type: 'etats', label: `État ${id} de test`, marqueCouleur: '#6a6a90', source: sourceArmure })),
  'weaponGroups.json': [
    { id: 'mailles', type: 'weaponGroups', label: 'Mailles', kind: 'armour', matiere: 'metal', couche: 2, source: sourceArmure },
    { id: 'cuir-souple', type: 'weaponGroups', label: 'Cuir souple', kind: 'armour', matiere: 'leather', couche: 0, source: sourceArmure },
  ],
  'domains.json': [
    {
      id: 'feu', type: 'domains', label: 'Domaine du Feu',
      seaModifier: { focalisationDR: -1 },
      effects: [aLaTouche(
        { kind: 'all', of: [adverse, sansTalent('feu')] },
        [{ op: 'condition', id: { id: 'en-flammes' } }],
      )],
    },
    {
      id: 'lumiere', type: 'domains', label: 'Domaine de la Lumière',
      effects: [
        aLaTouche({ kind: 'all', of: [adverse, sansTalent('lumiere')] }, [{ op: 'condition', id: { id: 'aveugle' } }]),
        aLaTouche(mortVivant, [{ op: 'wounds', amount: { bonusOf: 'intelligence' }, ignoreTB: true, ignoreAP: true }]),
      ],
      windModifiers: [
        { tests: ['incantation', 'focalisation'], dr: -1, cancelledBy: chant, source: sourceHysh, desc: 'Malus témoin.' },
        { tests: ['seconde-vue'], dr: -2, cancelledBy: chant, source: sourceHysh, desc: 'Malus témoin de Seconde vue.' },
      ],
    },
    {
      id: 'mort', type: 'domains', label: 'Domaine de la Mort',
      effects: [aLaTouche(
        { kind: 'all', of: [adverse, { kind: 'not', of: mortVivant }, { kind: 'not', of: { kind: 'compare', subject: { who: 'target', etat: 'extenue' }, op: '>=', value: 1 } }] },
        [{ op: 'condition', id: { id: 'extenue' } }],
      )],
    },
    {
      id: 'vie', type: 'domains', label: 'Domaine de la Vie',
      seaModifier: { focalisationDrDoubled: true, focusCritMiscastMajeure: true },
      effects: [
        aLaTouche({ kind: 'not', of: mortVivant }, [
          { op: 'removeCondition', id: { id: 'hemorragique' }, value: 99 },
          { op: 'removeCondition', id: { id: 'extenue' }, value: 99 },
        ]),
        aLaTouche(mortVivant, [{ op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: true, ignoreAP: true }]),
      ],
    },
    {
      id: 'cieux', type: 'domains', label: 'Domaine des Cieux',
      missile: { bypass: 'metal' },
      seaModifier: { incantationStormDR: 1, incantationCalmDR: -1 },
      effects: [aLaTouche(sansTalent('cieux'), [
        { op: 'wounds', amount: { bonusOf: 'force-mentale' }, ignoreTB: false, ignoreAP: false, bypassArmour: 'metal' },
      ], { near: 'victime', radiusM: 2 })],
    },
    { id: 'metal', type: 'domains', label: 'Domaine du Métal', missile: { bypass: 'metal', bonusFromBypass: true } },
    { id: 'ombres', type: 'domains', label: 'Domaine des Ombres', missile: { bypass: 'nonMagic' } },
    {
      id: 'bete', type: 'domains', label: 'Domaine de la Bête',
      casterOps: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 }, durationRounds: { dice: { n: 1, sides: 10 } } }],
      seaModifier: { critFumbleOnTens: true },
    },
  ],
});

/** Applique les riders onHit AUTHORÉS d'un Domaine à `target` (gating par les Conditions Flow, contre
 *  les vues d'acteur du lanceur/cible). `caster` adverse = camp ≠ (hero vs enemy). `domainId` = id STABLE. */
const applyDomain = (caster: Combatant, target: Combatant, domainId: string): Applique => {
  const lines: Applique = [];
  for (const eff of effetsDesAttributs(caster, { domain: { id: domainId } }, CATALOGUE)) lines.push(...runPureFlowLines(target, caster, eff.flow, { auteurId: caster.id, idNeuf: idsDeTest, caster, catalogue: CATALOGUE }));
  return lines;
};

function seq(values: number[]): RNG {
  return desEnSuite(values, { ensuite: 5 });
}

function mk(over: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', name: 'Cobaye', camp: 'ennemis', size: 'moyenne', advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 40, sociabilite: 30 },
    conditions: [], skills: [], talents: [], traits: [], groups: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    movement: 4, wounds: blessuresDeBase(12),
    ...over,
  }) as unknown as Combatant;
}

const mail = (pa: number): ItemInstance => ({
  uid: 'm1', name: 'Chemise de mailles', subType: 'mailles', kind: 'armor', pa, locs: ['corps'], equipped: true, qualities: [],
} as unknown as ItemInstance);
const leather = (pa: number): ItemInstance => ({
  uid: 'l1', name: 'Armure de cuir souple', subType: 'cuir-souple', kind: 'armor', pa, locs: ['corps'], equipped: true, qualities: [],
} as unknown as ItemInstance);

describe('hasArcaneTalent', () => {
  it('talent Magie des Arcanes (X) détecté', () => {
    const c = mk({ talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] as Combatant['talents'] });
    const catalogue = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      'talents.json': [{
        id: 'magie-des-arcanes', label: 'Magie des Arcanes du banc', type: 'talents',
        source: { book: 'livre-de-base', page: 140 }, max: 1, combat: { castingKind: 'arcane' },
      }],
    });
    expect(hasArcaneTalent(c, 'feu', catalogue)).toBe(true);
    expect(hasArcaneTalent(c, 'cieux', catalogue)).toBe(false);
  });
});

describe('Métal / Cieux / Ombres — mitigation des Projectiles (LDB 48 l.397/106/586)', () => {
  it('Métal : ignore les PA métalliques ET les ajoute en Dégâts', () => {
    const t = mk({ items: [mail(3), leather(1)], armour: { tete: 0, brasG: 0, brasD: 0, corps: 4, jambeG: 0, jambeD: 0 } as Combatant['armour'] });
    expect(metalAPAt(t, 'corps', CATALOGUE)).toBe(3);
    const mods = domainMissileMods(t, { domain: { id: 'metal' } }, 'corps', 4, CATALOGUE);
    expect(mods).toEqual({ apIgnored: 3, bonusDamage: 3 });
  });
  it('Cieux : ignore les PA métalliques, sans bonus', () => {
    const t = mk({ items: [mail(3)], armour: { tete: 0, brasG: 0, brasD: 0, corps: 3, jambeG: 0, jambeD: 0 } as Combatant['armour'] });
    expect(domainMissileMods(t, { domain: { id: 'cieux' } }, 'corps', 3, CATALOGUE)).toEqual({ apIgnored: 3, bonusDamage: 0 });
  });
  it('Cieux : lit la matière de la pièce portée dans le catalogue reçu (LDB 48 l.106)', () => {
    const groupe = {
      id: 'groupe-armure-prive', type: 'weaponGroups', label: 'Groupe privé', kind: 'armour', couche: 1, source: sourceArmure,
    } as const;
    const a = catalogueDeTest({ ...livreDe(CATALOGUE), 'weaponGroups.json': [{ ...groupe, matiere: 'metal' }] });
    const b = catalogueDeTest({ ...livreDe(CATALOGUE), 'weaponGroups.json': [{ ...groupe, matiere: 'leather' }] });
    const porteur = combattantDeTest({
      items: [{
        uid: 'piece-de-test', label: 'Pièce de test', kind: 'armor', subType: groupe.id, pa: 3, locs: ['corps'],
        enc: 0, equipped: true, qualities: [],
      }],
    });
    const sort = { domain: { id: 'cieux' } };
    expect(domainMissileMods(porteur, sort, 'corps', 3, a)).toEqual({ apIgnored: 3, bonusDamage: 0 });
    expect(domainMissileMods(porteur, sort, 'corps', 3, b)).toEqual({ apIgnored: 0, bonusDamage: 0 });
    expect(domainMissileMods(porteur, sort, 'corps', 3, a)).toEqual({ apIgnored: 3, bonusDamage: 0 });
  });
  it('Ombres : ignore tous les PA non magiques — seuls les PA d’un effet actif (apAll) tiennent', () => {
    const t = mk({
      items: [mail(2)],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 2, jambeG: 0, jambeD: 0 } as Combatant['armour'],
      activeEffects: [{ label: 'Armure Aethyrique', bonus: 0, duration: { scale: 'rounds', left: 5 }, apAll: 1 }],
    });
    expect(domainMissileMods(t, { domain: { id: 'ombres' } }, 'corps', 3, CATALOGUE)).toEqual({ apIgnored: 2, bonusDamage: 0 });
  });
  it('evaluateMissile intègre l’attribut (Métal : +PA métal en Dégâts, PA métal ignorées)', () => {
    const caster = mk({ id: 'w', label: 'Doré' }); // BFM 4
    const t = mk({ id: 't', items: [mail(3)], armour: { tete: 3, brasG: 3, brasD: 3, corps: 3, jambeG: 3, jambeD: 3 } as Combatant['armour'] });
    const spell = { label: 'Test Métal', ecole: 'Magie des Arcanes', subType: 'Métal', domain: { id: 'metal' }, missile: true, damage: 4, cn: 0, range: null, target: 1, duration: null, desc: 'Il s’agit d’un Projectile magique avec Dégâts +4.' };
    const cr = { cast: true, roll: 54, target: 60, sl: 2, isCritical: false, isFumble: false }; // jet inversé 45 → corps
    const r = evaluateMissile(caster, t, spell as never, cr as never, undefined, undefined, CATALOGUE);
    // Dégâts = 4 (sort) + 2 (DR) + 4 (BFM) + 3 (PA métal) = 13 ; mitigation = BE 3 + (PA 3 − 3 ignorées) = 3.
    expect(r.damage).toBe(13);
    expect(r.woundsLost).toBe(10);
  });
});

describe('Riders « à la touche » data-driven (Feu / Lumière / Mort / Vie) — gating par Conditions Flow', () => {
  it('Feu : +1 En flammes à la cible adverse, sauf Talent (Feu) ; pas sur un allié', () => {
    const w = mk({ id: 'w', camp: 'groupe' });
    const t = mk({ id: 't', camp: 'ennemis' });
    applyDomain(w, t, 'feu');
    expect(hasCondition(t, 'en-flammes', CATALOGUE)).toBe(true);
    const immune = mk({ id: 'i', camp: 'ennemis', talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] as Combatant['talents'] });
    applyDomain(w, immune, 'feu');
    expect(hasCondition(immune, 'en-flammes', CATALOGUE)).toBe(false);
    const ally = mk({ id: 'a', camp: 'groupe' }); // même camp que le lanceur → pas adversaire
    applyDomain(w, ally, 'feu');
    expect(hasCondition(ally, 'en-flammes', CATALOGUE)).toBe(false);
  });
  it('Lumière : Aveuglé + frappe BInt ignorant BE/PA sur un Mort-vivant', () => {
    const w = mk({ id: 'w', camp: 'groupe' }); // BInt 4
    const z = mk({ id: 'z', camp: 'ennemis', traits: [{ id: 'mort-vivant' }], wounds: blessuresDeBase(10) });
    applyDomain(w, z, 'lumiere');
    expect(hasCondition(z, 'aveugle', CATALOGUE)).toBe(true);
    expect(z.wounds.current).toBe(6); // 4 = BInt, ignore BE+PA
  });
  it('Mort : +1 Exténué aux vivants adverses, UNE seule fois (pas déjà Exténué)', () => {
    const w = mk({ id: 'w', camp: 'groupe' });
    const t = mk({ id: 't', camp: 'ennemis' });
    applyDomain(w, t, 'mort');
    applyDomain(w, t, 'mort');
    expect(stacks(t, 'extenue', CATALOGUE)).toBe(1);
    const z = mk({ id: 'z', camp: 'ennemis', traits: [{ id: 'mort-vivant' }] });
    applyDomain(w, z, 'mort');
    expect(stacks(z, 'extenue', CATALOGUE)).toBe(0); // « cible vivante » seulement
  });
  it('Vie : purge Exténué/Hémorragique des vivants ; +BFM ignore BE/PA aux Morts-vivants', () => {
    const w = mk({ id: 'w', camp: 'groupe' }); // BFM 4
    const ally = mk({
      id: 'a', camp: 'groupe',
      conditions: [{ id: 'extenue', value: 2 }, { id: 'hemorragique', value: 3 }],
    });
    applyDomain(w, ally, 'vie');
    expect(stacks(ally, 'extenue', CATALOGUE)).toBe(0);
    expect(stacks(ally, 'hemorragique', CATALOGUE)).toBe(0);
    const z = mk({ id: 'z', camp: 'ennemis', traits: [{ id: 'mort-vivant' }], wounds: blessuresDeBase(10) });
    applyDomain(w, z, 'vie');
    expect(z.wounds.current).toBe(6);
  });
});

describe('Cieux — arc d’Azyr (LDB 48 l.106) : géométrie on:{near} + bypass métal', () => {
  // « se dirigent vers toutes les autres cibles dans les 2 mètres, à l’exception de ceux possédant le
  //   Talent Magie des Arcanes (Cieux), infligeant un nombre de Dégâts égal à votre BFM ». L’effet est
  //   une GÉOMÉTRIE (`on:{near:'victime',radiusM:2}`) résolue par `applyTriggeredEffects` (≠ runPureFlowLines
  //   direct des autres riders) : il faut un `battle` (positions) pour exercer le ciblage de zone + le bypass.
  const at = (over: Partial<Combatant>, x: number, y: number): Combatant =>
    mk({ ...over, pos: { x, y } } as Partial<Combatant>);

  it('arc vers les voisins (≤2 m) en perçant le métal ; épargne le Talent (Cieux), la victime, les lointains', () => {
    const caster = mk({ id: 'w', camp: 'groupe', pos: { x: 0, y: 0 } } as Partial<Combatant>); // BFM 4
    const victim = at({ id: 'v', camp: 'ennemis' }, 5, 5);
    // voisin en mailles (métal) : l’arc perce les PA métalliques → BFM(4) − BE(2) − 0 = 2 Blessures.
    const nearMail = at({ id: 'n', camp: 'ennemis', items: [mail(4)],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 4, jambeG: 0, jambeD: 0 } as Combatant['armour'],
      characteristics: { ...mk().characteristics, endurance: 20 } as Combatant['characteristics'] }, 6, 5);
    // voisin en cuir (non-métal) : rien n’est percé → BFM(4) − BE(2) − PA(4) = 0, l’armure tient.
    const nearLeather = at({ id: 'l', camp: 'ennemis', items: [leather(4)],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 4, jambeG: 0, jambeD: 0 } as Combatant['armour'],
      characteristics: { ...mk().characteristics, endurance: 20 } as Combatant['characteristics'] }, 5, 6);
    // voisin avec le Talent (Cieux) : exempté par la Condition Flow `has talent`.
    const nearTalent = at({ id: 't', camp: 'ennemis',
      talents: [{ talentId: 'magie-des-arcanes', spec: 'cieux', times: 1 }] as Combatant['talents'] }, 4, 5);
    const farFoe = at({ id: 'f', camp: 'ennemis' }, 9, 5); // >2 m → hors arc

    const all = [caster, victim, nearMail, nearLeather, nearTalent, farFoe];
    const parTaille = { minuscule: 1, tresPetite: 1, petite: 1, moyenne: 1, grande: 2, enorme: 3, monstrueuse: 4 };
    const cat = catalogueDeTest({
      ...livreDe(CATALOGUE),
      'sizes.json': { id: 'sizes', type: 'sizes', value: {}, provenanceDeLaValeur: { maison: 'fixture' }, label: 'Tailles de test', blessures: BLESSURES_DU_BANC, cranCRB: parTaille, compteAuSurnombre: parTaille, shipboardEnc: parTaille, vehicleEnc: parTaille, footprintSide: parTaille },
    });
    const get = (() => ({ battle: { combatants: all }, catalogue: cat })) as unknown as Get;
    applyTriggeredEffects(get, caster, effetsDesAttributs(caster, { domain: { id: 'cieux' } }, cat), 'onHit', { victim });

    expect(nearMail.wounds.current).toBe(10);   // 12 − 2 : métal percé
    expect(nearLeather.wounds.current).toBe(12); // armure non-métal intacte
    expect(nearTalent.wounds.current).toBe(12);  // Talent (Cieux) → exempté
    expect(victim.wounds.current).toBe(12);      // l’arc vise « les AUTRES cibles », pas la victime
    expect(farFoe.wounds.current).toBe(12);      // hors des 2 m
  });
});

describe('Magie des mers (MDG 11 l.7-15) — 4 Domaines, seaModifier (DomainData)', () => {
  const feuSpell = { label: 'Test Feu', ecole: 'Magie des Arcanes', subType: 'Feu', domain: { id: 'feu' }, cn: 0, range: null, target: 1, duration: null, desc: '' };
  const vieSpell = { label: 'Test Vie', ecole: 'Magie des Arcanes', subType: 'Vie', domain: { id: 'vie' }, cn: 0, range: null, target: 1, duration: null, desc: '' };
  const cieuxSpell = { label: 'Test Cieux', ecole: 'Magie des Arcanes', subType: 'Cieux', domain: { id: 'cieux' }, cn: 0, range: null, target: 1, duration: null, desc: '' };
  const beteSpell = { label: 'Test Bête', ecole: 'Magie des Arcanes', subType: 'Bête', domain: { id: 'bete' }, cn: 0, range: null, target: 1, duration: null, desc: '' };
  const otherSpell = { label: 'Autre', ecole: 'Magie des Arcanes', subType: 'Métal', domain: { id: 'metal' }, cn: 0, range: null, target: 1, duration: null, desc: '' };

  const caster = (domainSpec: string): Combatant => mk({
    id: 'w', camp: 'groupe',
    skills: [
      { id: 'focalisation', spec: domainSpec, advances: 10 },
      { id: 'langue', spec: 'magick', advances: 10 },
    ] as Combatant['skills'],
  });

  it('domainSea* : atSea=false → aucun modificateur, quel que soit le Domaine', () => {
    expect(domainSeaFocalisationDR(feuSpell, false, CATALOGUE)).toBe(0);
    expect(domainSeaFocalisationDoubled(vieSpell, false, CATALOGUE)).toBe(false);
    expect(domainSeaFocusCritMiscastMajeure(vieSpell, false, CATALOGUE)).toBe(false);
    expect(domainSeaIncantationDR(cieuxSpell, false, 'violente-tempete', CATALOGUE)).toBe(0);
    expect(domainSeaWidensCritFumble(beteSpell, false, CATALOGUE)).toBe(false);
  });

  it('domainSea* : Domaine sans seaModifier → 0/false même en mer', () => {
    expect(domainSeaFocalisationDR(otherSpell, true, CATALOGUE)).toBe(0);
    expect(domainSeaWidensCritFumble(otherSpell, true, CATALOGUE)).toBe(false);
  });

  it('Feu (Aqshy, MDG 11 l.11) : « Les Tests de Focalisation pour ce Domaine subissent -1 DR »', () => {
    expect(domainSeaFocalisationDR(feuSpell, true, CATALOGUE)).toBe(-1);
    const w = caster('feu');
    const off = resolveFocus(w, feuSpell, seq([21]), 'intermediaire', false, undefined, {}, CATALOGUE); // 21 : succès non-double, DR 2
    const sea = resolveFocus(w, feuSpell, seq([21]), 'intermediaire', true, undefined, {}, CATALOGUE);
    expect(sea.dr).toBe(Math.max(0, off.dr - 1));
  });

  it("Vie (Ghyran, MDG 11 l.15) : « Les DR des Tests de Focalisation sont doublés sur les mers »", () => {
    expect(domainSeaFocalisationDoubled(vieSpell, true, CATALOGUE)).toBe(true);
    const w = caster('vie');
    const off = resolveFocus(w, vieSpell, seq([21]), 'intermediaire', false, undefined, {}, CATALOGUE);
    const sea = resolveFocus(w, vieSpell, seq([21]), 'intermediaire', true, undefined, {}, CATALOGUE);
    expect(sea.dr).toBe(off.dr * 2);
  });

  it("Vie (Ghyran, MDG 11 l.15) : « une Focalisation Critique donne une Incantation Imparfaite Majeure au lieu de Mineure »", () => {
    expect(domainSeaFocusCritMiscastMajeure(vieSpell, true, CATALOGUE)).toBe(true);
    expect(domainSeaFocusCritMiscastMajeure(feuSpell, true, CATALOGUE)).toBe(false); // seul Vie porte ce marqueur
  });

  it("Cieux (Azyr, MDG 11 l.13) : « +1 DR » en Violente tempête, « -1 DR » en Calme plat sur l'Incantation", () => {
    expect(domainSeaIncantationDR(cieuxSpell, true, 'violente-tempete', CATALOGUE)).toBe(1);
    expect(domainSeaIncantationDR(cieuxSpell, true, 'calme-plat', CATALOGUE)).toBe(-1);
    expect(domainSeaIncantationDR(cieuxSpell, true, 'legere-brise', CATALOGUE)).toBe(0); // vent neutre : silence RAW
    const w = caster('cieux');
    const off = resolveCasting(w, cieuxSpell, d100(seq([21])), 'intermediaire', 0, {}, {}, undefined, CATALOGUE);
    const storm = resolveCasting(w, cieuxSpell, d100(seq([21])), 'intermediaire', 0, { atSea: true, wind: 'violente-tempete' }, {}, undefined, CATALOGUE);
    expect(storm.sl).toBe(off.sl + 1);
    const calm = resolveCasting(w, cieuxSpell, d100(seq([21])), 'intermediaire', 0, { atSea: true, wind: 'calme-plat' }, {}, undefined, CATALOGUE);
    expect(calm.sl).toBe(off.sl - 1);
  });

  it("Bête (Ghur, MDG 11 l.9) : Critique/Maladresse d'Incantation déclenchés aussi sur un résultat finissant par 0, en mer", () => {
    expect(domainSeaWidensCritFumble(beteSpell, true, CATALOGUE)).toBe(true);
    const w = caster('bete');
    // 40 (succès, pas un double) : Critique seulement si widen (Bête + mer).
    const off = resolveCasting(w, beteSpell, d100(seq([40])), 'intermediaire', 0, {}, {}, undefined, CATALOGUE);
    expect(off.isCritical).toBe(false);
    const sea = resolveCasting(w, beteSpell, d100(seq([40])), 'intermediaire', 0, { atSea: true }, {}, undefined, CATALOGUE);
    expect(sea.isCritical).toBe(true);
  });
});

describe('Bete — Peur 1 pour 1d10 Rounds apres un Sort de la Bete reussi (LDB 48 l.9)', () => {
  it('le Flow du Domaine pose le Trait Peur 1 au nom du Domaine, sa durée à un dé de la porte', () => {
    const { flow, source } = flowDuDomaine({ domain: { id: 'bete' } }, CATALOGUE)!;
    expect(source).toEqual({ kind: 'domaine', id: 'bete' });
    expect(flow).toMatchObject({ kind: 'effet', effet: { on: 'target', ops: [{ op: 'grantTrait', trait: { id: 'peur', value: 1 }, durationRounds: { dice: { n: 1, sides: 10 } } }] } });
  });
  it('aucun Flow pour un Domaine sans casterOps', () => {
    expect(flowDuDomaine({ domain: { id: 'feu' } }, CATALOGUE)).toBeNull();
  });
});

describe('Rubrique de VENT du Domaine (VDM 23 l.25-33, folio 55) — windModifiers (DomainData)', () => {
  const hyshSpell = { label: 'Test Lumière', ecole: 'Magie des Arcanes', subType: 'Lumière', domain: { id: 'lumiere' }, cn: 0, range: null, target: 1, duration: null, desc: '' };
  const metalSpell = { label: 'Test Métal', ecole: 'Magie des Arcanes', subType: 'Métal', domain: { id: 'metal' }, cn: 0, range: null, target: 1, duration: null, desc: '' };

  const wizard = (domainSpec: string): Combatant => mk({
    id: 'w', camp: 'groupe',
    skills: [
      { id: 'focalisation', spec: domainSpec, advances: 10 },
      { id: 'langue', spec: 'magick', advances: 10 },
    ] as Combatant['skills'],
  });

  it("« Les Tests d'Incantation et de Focalisation qui se servent du Domaine de la Lumière subissent un malus de −1 DR »", () => {
    expect(domainWindDR(hyshSpell, 'incantation', undefined, CATALOGUE)).toBe(-1);
    expect(domainWindDR(hyshSpell, 'focalisation', undefined, CATALOGUE)).toBe(-1);
  });

  it('« Les Tests effectués pour percevoir Hysh avec le Talent Seconde vue […] subissent un malus de −2 DR »', () => {
    expect(domainWindDR(hyshSpell, 'seconde-vue', undefined, CATALOGUE)).toBe(-2);
  });

  it('un Domaine sans rubrique de Vent ne subit rien (Métal)', () => {
    expect(domainWindDR(metalSpell, 'incantation', undefined, CATALOGUE)).toBe(0);
    expect(domainWindDR(metalSpell, 'focalisation', undefined, CATALOGUE)).toBe(0);
  });

  it("l'assistant qui chante annule les DEUX pénalités (VDM 23 l.29) — circonstance signalée par l'appelant", () => {
    const chante = ['assistance-chantee'] as const;
    expect(domainWindDR(hyshSpell, 'incantation', chante, CATALOGUE)).toBe(0);
    expect(domainWindDR(hyshSpell, 'focalisation', chante, CATALOGUE)).toBe(0);
    expect(domainWindDR(hyshSpell, 'seconde-vue', chante, CATALOGUE)).toBe(0);
  });

  it("une circonstance ÉTRANGÈRE n'annule rien", () => {
    expect(domainWindDR(hyshSpell, 'incantation', ['temps-brumeux'], CATALOGUE)).toBe(-1);
  });

  it('une circonstance plus forte prend la place de la moindre (VDM 41 l.31 ; VDM 59 l.27 ; VDM 65 l.23-25)', () => {
    const beteSpell = { ...metalSpell, domain: { id: 'bete' } };
    const vent = (dr: number, when: CirconstanceDuVent, unless?: CirconstanceDuVent[]) => ({ tests: ['focalisation' as const], dr, when: [when], ...(unless ? { unless } : {}), source: sourceArmure });
    const domaine = { ...garanti(entreeDe('domains', 'bete', CATALOGUE), 'bete', 'Domaine du banc'), windModifiers: [vent(-1, 'ville', ['cite', 'middenheim']), vent(-2, 'cite', ['middenheim']), vent(2, 'middenheim')] };
    const gradue = catalogueDeTest({ ...livreDe(CATALOGUE), 'domains.json': [domaine] });
    const dr = (...c: NonNullable<Parameters<typeof domainWindDR>[2]>) => domainWindDR(beteSpell, 'focalisation', c, gradue);
    expect([dr('ville'), dr('cite'), dr('ville', 'cite'), dr('cite', 'middenheim'), dr('pleine-nature')]).toEqual([-1, -2, -2, 2, 0]);
  });

  it("CÂBLAGE — resolveCasting : le lanceur de Hysh perd 1 DR par rapport au MÊME jet d'un autre Domaine, et le récupère quand l'assistant chante", () => {
    const w = wizard('lumiere');
    const temoin = resolveCasting(w, metalSpell, d100(seq([21])), 'intermediaire', 0, {}, {}, undefined, CATALOGUE);
    const hysh = resolveCasting(w, hyshSpell, d100(seq([21])), 'intermediaire', 0, {}, {}, undefined, CATALOGUE);
    expect(hysh.sl).toBe(temoin.sl - 1);
    const assiste = resolveCasting(w, hyshSpell, d100(seq([21])), 'intermediaire', 0, {}, { circonstances: ['assistance-chantee'] }, undefined, CATALOGUE);
    expect(assiste.sl).toBe(temoin.sl);
  });

  it('CÂBLAGE — le Test de Focalisation : même morsure du Vent, levée par la circonstance', () => {
    const dr = (domaine: string, spell: typeof hyshSpell, env = {}) => castTestDRModsInconditionnels(wizard(domaine), 'focalisation', { spell, env }, CATALOGUE);
    expect(dr('metal', metalSpell)).toBe(0);
    expect(dr('lumiere', hyshSpell)).toBe(-1);
    expect(dr('lumiere', hyshSpell, { circonstances: ['assistance-chantee'] })).toBe(0);
  });

  it("CÂBLAGE — resolveFocus : même morsure sur le DR de Focalisation", () => {
    const hyshW = wizard('lumiere');
    const metalW = wizard('metal');
    const temoin = resolveFocus(metalW, metalSpell, seq([21]), 'intermediaire', false, undefined, {}, CATALOGUE);
    const hysh = resolveFocus(hyshW, hyshSpell, seq([21]), 'intermediaire', false, undefined, {}, CATALOGUE);
    expect(temoin.dr).toBeGreaterThan(0);
    expect(hysh.dr).toBe(temoin.dr - 1);
    const assiste = resolveFocus(hyshW, hyshSpell, seq([21]), 'intermediaire', false, 0, { circonstances: ['assistance-chantee'] }, CATALOGUE);
    expect(assiste.dr).toBe(temoin.dr);
  });

  it("CÂBLAGE — castLandProbability suit le même DR (un Sort de NI 2 ne passe plus au jet qui le passait)", () => {
    const w = wizard('lumiere');
    const ni2 = { ...hyshSpell, cn: 2 };
    const temoin = castLandProbability(w, { ...metalSpell, cn: 2 }, { env: {} }, CATALOGUE);
    const hysh = castLandProbability(w, ni2, { env: {} }, CATALOGUE);
    expect(hysh).toBeLessThan(temoin);
    expect(castLandProbability(w, ni2, { env: { circonstances: ['assistance-chantee'] } }, CATALOGUE)).toBe(temoin);
  });

  it("l'annulation est de la DONNÉE : la rubrique déclare la Compétence exigée et le Test de l'assistant", () => {
    const mods = entreeDe('domains', 'lumiere', CATALOGUE)?.windModifiers ?? [];
    expect(mods).toHaveLength(2);
    for (const m of mods) {
      expect(m.cancelledBy).toMatchObject({
        circumstance: 'assistance-chantee',
        requiresSkill: { id: 'focalisation', spec: 'lumiere' },
        test: { skill: { id: 'langue', spec: 'magick' }, difficulty: 'facile' },
        sustained: true,
      });
      expect(m.source).toEqual({ book: 'vents-de-la-magie', page: 55 });
    }
  });
});

describe('Ruine — +1 DR aux Tests d’Initiative et d’Agilité pendant 1d10 Rounds, un seul jet (LRCC 23 l.183) — MyEdO/game#5888', () => {
  const RUINE = catalogueDeTest({
    'reglesOptionnelles.json': REGLES_DES_FLUX,
    'domains.json': [{
      id: 'ruine', type: 'domains', label: 'Domaine de la Ruine de test',
      casterOps: [
        { op: 'charDRBonus', characteristic: 'initiative', bonus: 1, durationRounds: { tire: 'duree', de: { dice: { n: 1, sides: 10 } } } },
        { op: 'charDRBonus', characteristic: 'agilite', bonus: 1, durationRounds: { tire: 'duree' } },
      ],
    }],
  });
  it('les deux bonus tiennent la même durée, tirée une fois', () => {
    const w = mk({ id: 'w' });
    const { flow } = flowDuDomaine({ domain: { id: 'ruine' } }, RUINE)!;
    const lie = lierLesTirages(flow, (de) => valeurAuxDes(de, w, () => 4, RUINE));
    if (lie.kind !== 'effet') throw new Error('feuille attendue');
    opsAuxDes(w, lie.effet.ops, { idNeuf: idsDeTest, auteurId: null, catalogue: RUINE }, aucunDe);
    expect(sommeDesModificateursDR(charDRBonusOf(w, 'initiative', RUINE))).toBe(1);
    expect(sommeDesModificateursDR(charDRBonusOf(w, 'agilite', RUINE))).toBe(1);
    expect(w.activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 4 }, { scale: 'rounds', left: 4 }]);
  });
});
