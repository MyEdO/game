/**
 * Règles d'incantation révisées des Vents de Magie (`VDM 10 l.5-7`), option `magie-vdm-incantation` :
 * deux deltas câblés au moteur — Dégâts d'un Projectile magique (`VDM 10 l.68`, folio 20) et
 * « Puissance totale » d'une Incantation Critique (`VDM 10 l.55`, folio 20). Option OFF = LDB.
 */
import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { evaluateMissile, applyFullPower, castOvercastBudget, castAfterCrit, defaultCritChoice, resolveCasting } from './testDeMagie';
import { type CastResult } from './magic';
import { sourceDeLaCapacite } from './combatFeatures/dispatch';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { LIVRE_D_INCANTATION } from './catalogueIncantation.testkit';
import { catalogueDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { desEnSuite } from './dice.testkit';
import { drFixe } from './tests.testkit';
import { d100 } from './dice';

const RULE = 'magie-vdm-incantation';

const CATALOGUE = catalogueDeTest(LIVRE_D_INCANTATION);
const VDM_ACTIF = catalogueDeTest({ ...LIVRE_D_INCANTATION, regles: { [RULE]: true } });

function mk(p: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'Sujet', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 42, sociabilite: 30 },
    wounds: blessuresDeBase(14), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], spells: [], xp: 0,
    ...p,
  }) as Combatant;
}

/** Projectile SANS attribut de Domaine : seuls Dégâts du Sort, DR et BFM entrent dans le calcul. */
const projectile = { label: 'Trait d’essai', type: 'Magie des Arcanes', missile: true, damage: 4, cn: 2, range: null, target: 1, duration: null, desc: 'Il s’agit d’un Projectile magique avec Dégâts +4.' };

/** Jet critique (double 44 réussi), DR 3. Jet inversé 44 → localisation stable. */
const crit = (cast: boolean, sl: number): CastResult => ({ cast, roll: 44, target: 60, sl: drFixe(sl), isCritical: true, isFumble: false });

describe('Projectile magique — Dégâts (`VDM 10 l.68`, folio 20)', () => {
  const caster = mk({ id: 'w', label: 'Mage' }); // BFM 4
  const target = mk({ id: 't', camp: 'ennemis' }); // BE 3, aucune PA

  it('option OFF (LDB 46 l.104) : Dégâts du Sort + DR + BFM', () => {
    const r = evaluateMissile(caster, target, projectile as never, crit(true, 3), undefined, undefined, CATALOGUE);
    expect(r.damage).toBe(4 + 3 + 4);
    expect(r.woundsLost).toBe(11 - 3);
  });

  it('option ON : Dégâts du Sort + BFM, le DR n’est PLUS ajouté', () => {
    const r = evaluateMissile(caster, target, projectile as never, crit(true, 3), undefined, undefined, VDM_ACTIF);
    expect(r.damage).toBe(4 + 4);
    expect(r.woundsLost).toBe(8 - 3);
  });

  it('CÂBLAGE : le même jet ne donne pas les mêmes Dégâts selon l’option', () => {
    const ldb = evaluateMissile(caster, target, projectile as never, crit(true, 3), undefined, undefined, CATALOGUE).damage;
    const vdm = evaluateMissile(caster, target, projectile as never, crit(true, 3), undefined, undefined, VDM_ACTIF).damage;
    expect(vdm).not.toBe(ldb);
    expect(ldb! - vdm!).toBe(3); // exactement le DR retiré
  });
});

describe('Incantation Critique — « Puissance totale » (`VDM 10 l.55`, folio 20)', () => {
  const lanceur = mk(); // BI 4, BFM 4
  const ARCANE = { label: 'Sort', ecole: 'Magie des Arcanes', famille: 'arcane', cn: 4 } as const;

  it('le Sort est lancé, le DR est INCHANGÉ, le NI tombe (`LDB 46 l.31` ; `VDM 10 l.55`)', () => {
    expect(applyFullPower({ ...crit(false, 1), niRequired: 4 })).toEqual({ ...crit(false, 1), cast: true, puissanceTotale: true, niRequired: undefined });
  });

  it('Sort déjà lancé : le même DR, et son NI tombe aussi (`LDB 46 l.31`)', () => {
    expect(applyFullPower({ ...crit(true, 5), niRequired: 4 })).toEqual({ ...crit(true, 5), puissanceTotale: true, niRequired: undefined });
  });

  it('CÂBLAGE : les dizaines du dé grossissent le budget de Surincantation sous l’option, pas sous le LDB', () => {
    const res = { ...crit(true, 5), niRequired: 4 }; // jet 44 → 4
    expect(castOvercastBudget(ARCANE, res, 'puissance', lanceur, CATALOGUE)).toBe(0); // 1 DR au-dessus du NI, 2 par pas
    expect(castOvercastBudget(ARCANE, res, 'puissance', lanceur, VDM_ACTIF)).toBe(5 + 4 - 4);
  });

  it('sous le NI, les dizaines paient d’abord l’écart (`VDM 10 l.55`)', () => {
    expect(castOvercastBudget(ARCANE, { ...crit(false, 1), niRequired: 4 }, 'puissance', lanceur, VDM_ACTIF)).toBe(1);
    expect(castOvercastBudget(ARCANE, { ...crit(false, 0), roll: 11, niRequired: 4 }, 'puissance', lanceur, VDM_ACTIF)).toBe(0);
  });

  it('seule « Puissance totale » ajoute les dizaines, et un Test non critique jamais', () => {
    const res = crit(true, 3);
    for (const choix of ['critique', 'ineluctable', undefined] as const) expect(castOvercastBudget(ARCANE, res, choix, lanceur, VDM_ACTIF), String(choix)).toBe(3);
    expect(castOvercastBudget(ARCANE, { ...res, isCritical: false }, 'puissance', lanceur, VDM_ACTIF)).toBe(3);
  });

  it('la politique du lanceur conduit par le moteur : repêchage, sinon Blessure Critique d’un Sort à Dégâts, sinon Force inéluctable', () => {
    expect(defaultCritChoice({ cast: false }, false)).toBe('puissance');
    expect(defaultCritChoice({ cast: true }, true)).toBe('critique');
    expect(defaultCritChoice({ cast: true }, false)).toBe('ineluctable');
  });

  it('« Puissance totale » lance le Sort dans les deux régimes (prédicat unique)', () => {
    expect(castAfterCrit(crit(false, 0), 'puissance')).toBe(true);
    expect(castAfterCrit(crit(false, 0), 'ineluctable')).toBe(false);
    expect(castAfterCrit(crit(false, 0), 'puissance')).toBe(true);
  });

  it('le contrecoup d’Incantation Critique reste lu sur le Talent Diction instinctive (`VDM 10 l.52`)', () => {
    const diction = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      'talents.json': [{
        id: 'diction-instinctive', type: 'talents', label: 'Diction de test', source: { book: 'livre-de-base', page: 1 },
        max: null, test: null, combat: { castNoMiscastOnDouble: true },
      }],
    });
    expect(sourceDeLaCapacite(mk({ talents: [{ talentId: 'diction-instinctive', times: 1 }] as Combatant['talents'] }), 'castNoMiscastOnDouble', diction)).toEqual({ kind: 'talent', id: 'diction-instinctive' });
    expect(sourceDeLaCapacite(mk(), 'castNoMiscastOnDouble', diction)).toBeUndefined();
  });
});

describe('Magie environnementale au catalogue du lanceur', () => {
  it('l’Incantation lit le phénomène de la composition pour le DR, le NI et le Critique', () => {
    const id = 'jonction-du-catalogue-temoin';
    const source = { book: 'vents-de-la-magie', page: 198 } as const;
    const catalogueDeLaJonction = (regles: LivreDeTest['regles'] = {}) => catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      regles,
      'arcane-phenomena.json': {
        id: 'arcane-phenomena', type: 'arcane-phenomena', label: 'Lieu témoin',
        saturationLevels: [], windSaturationEffects: [], tables: [],
        phenomena: [{
          id, label: 'Jonction témoin', kind: 'nexus', gatedByRule: { id: 'magie-vdm-environnementale' }, source, desc: '',
          testMods: [{ tests: ['incantation'], dr: 2, source }],
          niMods: [{ delta: 1, source }],
          critOnTens: true,
        }],
      },
    });
    const catInactif = catalogueDeLaJonction();
    const catActif = catalogueDeLaJonction({ 'magie-vdm-environnementale': true });
    const catSansLieu = catalogueDeTest({ ...LIVRE_D_INCANTATION, regles: { 'magie-vdm-environnementale': true } });
    const mage = mk({ skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 20 }] });
    const sort = { label: 'Incantation témoin', ecole: 'Magie des Arcanes', famille: 'arcane', cn: 1 } as const;
    const env = { phenomena: [{ id }] };
    const incante = (cat: typeof catActif) =>
      resolveCasting(mage, sort, d100(desEnSuite([20])), undefined, undefined, undefined, undefined, env, undefined, cat);
    const inactif = incante(catInactif);
    expect(inactif.isCritical).toBe(false);
    expect(incante(catSansLieu)).toEqual(inactif);
    expect(incante(catActif)).toMatchObject({ sl: inactif.sl + 2, niRequired: 2, isCritical: true });
  });
});
