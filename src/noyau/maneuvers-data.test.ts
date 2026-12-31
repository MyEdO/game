/**
 * Preuve que les MANŒUVRES sont pilotées par la DONNÉE (`maneuvers.json`, GameOp), pas par du code.
 * On référence la manœuvre PAR SON ID (`findManeuverById`, convention du projet) et on applique ses
 * `effects` (le chemin de la résolution réelle : `resolveManeuver` → `applyTriggeredEffects`). TOUTE
 * la mécanique (Dégâts `wounds {indiceOf}` + États) vient de la donnée. Combattants à la main, pas de
 * store/spawn. Couvre : Indice + mitigation par drapeaux, seuil de marge (slThreshold), et la preuve
 * « ÉDITER les effects CHANGE la résolution » (recréable depuis le Codex).
 */
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { applyTriggeredEffects } from './declenchement';
import { breathTypes, maneuvers, combatStakeRef } from '../data';
import { libelleDeDifficulte } from '../engine/types';
import { souffleDuType } from '../engine/creatureAttacks';
import { setDataset } from '../data/overrides';
import type { EntreeVivante } from '../data/schemas/datasets';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { issueDeMarge } from '../engine/issueDeTest';
import { spellOps } from '../engine/flowCore';
import { applyOps } from '../engine/ops';
import { cleDeDe } from '../engine/faitsDOp';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { buildWeapon } from '../engine/items/arme';
import { emptyArmour } from '../engine/items/charge';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { armourPhysiqueAt, sourcesDuTraitA } from '../engine/armourBypass';
import type { Combatant } from '../engine/types';
import type { ManeuverDef } from '../data';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';

const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', label: 'C', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 25, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 },
  wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  ...over,
}) as Combatant);

const get = (() => ({ battle: undefined })) as never;
const cond = (c: Combatant, name: string) => c.conditions.find((x) => x.id === name);
/** Applique les effects onHit de la manœuvre `id` (depuis la DONNÉE) à `victim`, avec Indice + marge —
 *  comme la résolution réelle (`resolveManeuver` → `applyTriggeredEffects(def.effects, …)`). */
const fire = (id: string, victim: Combatant, indice: number, margin?: number) =>
  applyTriggeredEffects(get, mk({ id: 'a' }), entreeDe('maneuvers', id, catalogueDuProcessus())!.effects ?? [], 'onHit', { victim, indice, issue: margin === undefined ? undefined : issueDeMarge(margin) });

describe('manœuvres = donnée éditable (GameOp)', () => {
  it('regard-petrifiant : marge ≥6 → changé en pierre, mort de cet effet ; marge ≥2 → Sonné (LDB 85 l.290)', () => {
    const petrified = mk();
    fire('regard-petrifiant', petrified, 0, 6);
    expect(cond(petrified, 'petrifie')).toBeTruthy();
    expect(petrified.dead).toBe(true);
    const stunned = mk();
    fire('regard-petrifiant', stunned, 0, 3);
    expect(cond(stunned, 'sonne')).toBeTruthy();
    expect(cond(stunned, 'petrifie')).toBeFalsy();
  });

  it('etreinte-glaciale : 1d10 + DR ignorant BE ET PA (depuis la donnée)', () => {
    const tank = mk({
      characteristics: { 'capacite-de-combat': 35, 'capacite-de-tir': 25, force: 35, endurance: 70, initiative: 30, agilite: 30, dexterite: 30, intelligence: 25, 'force-mentale': 25, sociabilite: 25 }, // BE 7
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 9, jambeG: 0, jambeD: 0 }, // PA 9
    });
    const { flow } = entreeDe('maneuvers', 'etreinte-glaciale', catalogueDuProcessus())!.effects![0];
    applyOps(tank, spellOps(flow, 'target'), { auteurId: 'a', idNeuf: idsDeTest, issue: issueDeMarge(4), des: new Map([[cleDeDe(0, 'amount'), 6]]) });
    expect(tank.wounds.current).toBe(30 - (6 + 4)); // BE 7, PA 9
  });

  it('vomissement (LDB 85 l.447) : UN Dégât d’Arme de BE +4, BE et PA de la cible déduits une seule fois', () => {
    const e = mk({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 1, jambeG: 0, jambeD: 0 } }); // BE 3, PA 1
    fire('vomissement', e, 0);
    expect(e.wounds.current).toBe(30 - (3 + 4 - 3 - 1));
    expect(cond(e, 'sonne')).toBeTruthy();
  });

  it('ÉDITER les effects d’une ManeuverDef CHANGE la résolution (recréable depuis le Codex)', () => {
    const avant = [...maneuvers];
    const edited: ManeuverDef['effects'] = [
      { trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empoisonne' } }] } } },
    ];
    try {
      setDataset('maneuvers', maneuvers.map((m) => (m.id === 'souffle' ? { ...m, effects: edited } : m))); // « édition » : Empoisonné, sans Dégâts
      const e = mk();
      fire('souffle', e, 15);
      expect(cond(e, 'empoisonne')).toBeTruthy(); // le NOUVEL effet s'applique
      expect(e.wounds.current).toBe(30);           // plus de wounds op → 0 Dégât
    } finally {
      setDataset('maneuvers', avant); // restaure la donnée partagée
    }
  });
});

/** LDB 85 l.320-329 ; EDOC 100 l.12 ; MDG 88 l.56 ; LDB 16 l.70 */
describe('Souffle = la manœuvre `souffle` composée avec la règle de son Type', () => {
  const TYPES: EntreeVivante<EntreeDuDataset<'breathTypes'>>[] = [
    { id: 'perce-fixture', type: 'breath-types', label: 'Perce', bypass: 'all', etat: idDeFixture('etat', 'empoisonne'), rendu: { id: idDeFixture('rendu', 'souffle') } },
    { id: 'etourdit-fixture', type: 'breath-types', label: 'Étourdit', etat: idDeFixture('etat', 'sonne'), rendu: { id: idDeFixture('rendu', 'souffle') } },
    { id: 'compose-fixture', type: 'breath-types', label: 'Perce et Étourdit', types: [{ id: idDeFixture('breathType', 'perce-fixture') }, { id: idDeFixture('breathType', 'etourdit-fixture') }], rendu: { id: idDeFixture('rendu', 'souffle') } },
    { id: 'glace-fixture', type: 'breath-types', label: 'Glace', etat: idDeFixture('etat', 'sonne'), trancheDeBlessures: 5, rendu: { id: idDeFixture('rendu', 'souffle') } },
    { id: 'ronge-fixture', type: 'breath-types', label: 'Ronge', endommageLEquipement: true, rendu: { id: idDeFixture('rendu', 'souffle') } },
  ];
  const souffle = (type?: string, difficulte?: 'difficile') => souffleDuType(entreeDe('maneuvers', 'souffle', catalogueDuProcessus())!, type, difficulte);
  const frappe = (type?: string, difficulte?: 'difficile', indice = 15, over: Partial<Combatant> = {}) => {
    const e = mk({ armour: { tete: 0, brasG: 0, brasD: 0, corps: 5, jambeG: 0, jambeD: 0 }, ...over }); // BE 3, PA 5
    applyTriggeredEffects(get, mk({ id: 'a' }), souffle(type, difficulte).effects ?? [], 'onHit', { victim: e, indice });
    return e;
  };
  const avant = [...breathTypes];
  beforeEach(() => setDataset('breathTypes', [...avant, ...TYPES]));
  afterEach(() => setDataset('breathTypes', avant));

  it('sans Type : Dégâts d’Arme égaux à l’Indice, BE et PA déduits, aucune règle de Type', () => {
    const e = frappe();
    expect(e.wounds.current).toBe(30 - (15 - 3 - 5));
    expect(e.conditions).toEqual([]);
    expect(souffle().label).toBe(entreeDe('maneuvers', 'souffle', catalogueDuProcessus())!.label);
  });
  it('un Type applique sa règle : PA ignorées et son État', () => {
    const e = frappe('perce-fixture');
    expect(e.wounds.current).toBe(30 - (15 - 3));
    expect(cond(e, 'empoisonne')).toBeTruthy();
  });
  it('un Type qui en nomme deux applique les règles de chacun', () => {
    const e = frappe('compose-fixture');
    expect(e.wounds.current).toBe(30 - (15 - 3));
    expect(cond(e, 'empoisonne')).toBeTruthy();
    expect(cond(e, 'sonne')).toBeTruthy();
  });
  it('l’enjeu de la défense dit la règle du Type : PA ignorées, États et leur Difficulté (LDB 85 l.322-329)', () => {
    const enjeu = (type?: string, difficulte?: 'difficile') => {
      const def = souffle(type, difficulte);
      return resolveStake(combatStakeRef('combat-manoeuvre-defense', { entryId: def.id, ...(def.enjeu ? { values: def.enjeu } : {}) }), catalogueDuProcessus()).text!;
    };
    const etat = (id: string) => entreeDe('etats', id, catalogueDuProcessus())!.label;
    expect(enjeu('texte-libre-fixture')).not.toMatch(/PA ignorées|État/);
    expect(enjeu('perce-fixture')).toContain(`PA ignorées, puis État ${etat('empoisonne')}`);
    expect(enjeu('perce-fixture', 'difficile')).toContain(`État ${etat('empoisonne')} (${libelleDeDifficulte('difficile', '4e')})`);
    expect(enjeu('etourdit-fixture')).not.toContain('PA ignorées');
    expect(enjeu('compose-fixture')).toMatch(new RegExp(`PA ignorées, puis État ${etat('empoisonne')}.*État ${etat('sonne')}`));
  });
  it('Froid (LDB 85 l.324) : un État par tranche de 5 Blessures subies, minimum 1', () => {
    expect(cond(frappe('glace-fixture', undefined, 23), 'sonne')?.value).toBe(3); // 23 − BE 3 − PA 5 = 15
    expect(cond(frappe('glace-fixture', undefined, 15), 'sonne')?.value).toBe(1); // 7 Blessures
    expect(cond(frappe('glace-fixture', undefined, 0), 'sonne')?.value).toBe(1);  // LDB 85 l.324
  });
  it('Corrosif (LDB 85 l.325) : chaque Armure et Arme portée subit 1 Dégât', () => {
    const lame = buildWeapon({ label: 'Lame', damage: { plusBF: true, flat: 4 }, uid: 'lame' });
    const e = frappe('ronge-fixture', undefined, 15, { weapons: [lame] });
    expect(e.armour.corps).toBe(4);
    expect(lame.damageTaken).toBe(1);
  });
  it('Corrosif use à la même localisation le cuir du Trait et la chemise de mailles portée', () => {
    const cotte = { ...itemFromTrappingById('chemise-de-mailles', idsDeTest)!, equipped: true };
    const e = mk({
      traits: [{ id: 'armure', matiere: 'leather', parLocalisation: { ...emptyArmour(), corps: 2 } }],
      items: [cotte],
    });
    recomputeLoadout(e);
    expect(armourPhysiqueAt(e, 'corps')).toBe(4);

    applyTriggeredEffects(get, mk({ id: 'a' }), souffle('ronge-fixture').effects ?? [], 'onHit',
      { victim: e, indice: 15 });
    expect(cotte.usure).toEqual({ corps: 1 });
    expect(sourcesDuTraitA(e, 'corps').map((s) => s.pa)).toEqual([1]);
    recomputeLoadout(e);
    expect(armourPhysiqueAt(e, 'corps')).toBe(2);
  });
  it('l’enjeu dit la tranche du Froid et l’équipement rongé du Corrosif', () => {
    const enjeu = (type: string) => {
      const def = souffle(type);
      return resolveStake(combatStakeRef('combat-manoeuvre-defense', { entryId: def.id, ...(def.enjeu ? { values: def.enjeu } : {}) }), catalogueDuProcessus()).text!;
    };
    expect(enjeu('glace-fixture')).toContain(`État ${entreeDe('etats', 'sonne', catalogueDuProcessus())!.label} par tranche de 5 Blessures subies (minimum 1)`);
    expect(enjeu('ronge-fixture')).toContain('toutes les Armures et Armes portées subissent 1 Dégât');
  });
  it('la Difficulté du Trait est celle de l’État que le Souffle pose', () => {
    expect(cond(frappe('perce-fixture', 'difficile'), 'empoisonne')?.pionsLies?.[0].difficulty).toBe('difficile');
    expect(cond(frappe('perce-fixture'), 'empoisonne')?.pionsLies?.[0].difficulty).toBeUndefined();
  });
});
