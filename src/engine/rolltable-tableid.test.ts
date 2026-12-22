import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { applyOps } from './ops';
import { removeActiveEffects } from './conditions';
import { attachMutation } from './corruption';
import { rollMutation } from '../data/schemas/catalogue/mutations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from './types';
import { deFixe, desDuTest } from './dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { campOf } from './relations';
import { issueDeMarge } from './issueDeTest';

/**
 * Op `rollTable` variante `table` (dé-stub Allure démoniaque, EDOC 13) + multiplicité `extraRollsPerStep`
 * (couplée au PAS de Surincantation alloué à la Durée, `ctx.overcastDurationSteps` — EDOC 13 l.270-276,
 * « pour chaque +2 DR, vous pouvez à la fois prolonger la durée et refaire un jet ») + op `rollMutation`
 * (mutation PERMANENTE). Résolution de table via `tables.json` (`findEffectTableById`, fail-fast), lookup
 * `[min,max]` (source unique `findTableEntry`). RNG figé (dé = valeur `int`).
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', kind: 'ennemi', species: 'humains',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [], traits: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

/** RNG figé au dé `n` (int() renvoie `n`, tous appels). */
const fixed = deFixe;
const catalogue = catalogueDuProcessus();

describe('op rollTable — variante table (tables.json)', () => {
  it('résout la table référencée et applique les ops de la rangée (Nurgle 3 = Démoniaque (7))', () => {
    const c = dummy();
    applyOps(c, [{ op: 'rollTable', table: { id: 'allure-demoniaque-nurgle' } }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(3), defaultDurationRounds: 5 });
    const eff = (c.activeEffects ?? []).filter((e) => e.grantedTrait);
    expect(eff).toHaveLength(1);
    expect(eff[0].grantedTrait!.id).toBe('demoniaque');
    expect(eff[0].grantedTrait!.value).toBe(7); // Indice porté par la rangée
    expect(eff[0].duration).toEqual({ scale: 'rounds', left: 5 }); // durée du Sort (ctx.defaultDurationRounds)
    expect((c.traits ?? []).some((t) => t.id === 'demoniaque')).toBe(true);
  });

  it('nomme la table absente du catalogue reçu', () => {
    const id = 'allure-demoniaque-nurgle';
    const prive = catalogueDeTest({});
    expect(entreeDe('effectTables', id, catalogue)).toBeDefined();
    expect(() => applyOps(dummy(), [{ op: 'rollTable', table: { id } }], {
      catalogue: prive, auteurId: null, idNeuf: idsDeTest, rng: fixed(1),
    })).toThrow(/table d'effets « allure-demoniaque-nurgle » introuvable/);
  });

  it('extraRollsPerStep : 1 jet + N par pas de Surincantation Durée (EDOC 13 l.270-276)', () => {
    const roll = (overcastDurationSteps: number, perStep: number) => {
      const c = dummy();
      applyOps(c, [{ op: 'rollTable', table: { id: 'allure-demoniaque-nurgle' }, extraRollsPerStep: perStep }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(3), overcastDurationSteps, defaultDurationRounds: 3 });
      return (c.activeEffects ?? []).filter((e) => e.grantedTrait).length;
    };
    expect(roll(0, 1)).toBe(1); // 0 pas de Durée → 1 seul jet
    expect(roll(1, 1)).toBe(2); // 1 pas → +1 jet
    expect(roll(2, 1)).toBe(3); // 2 pas → +2 jets (RAW « à la fois prolonger la durée et refaire un jet »)
    const c = dummy();
    applyOps(c, [{ op: 'rollTable', table: { id: 'allure-demoniaque-nurgle' }, extraRollsPerStep: 1 }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(3), defaultDurationRounds: 3 }); // ctx sans overcastDurationSteps ≡ 0
    expect((c.activeEffects ?? []).filter((e) => e.grantedTrait)).toHaveLength(1);
  });

  it('chosenTableRolls DÉCLINE le jet (EDOC 13 l.276 « vous pouvez ») sans jamais dépasser les pas alloués', () => {
    const roll = (overcastDurationSteps: number, chosenTableRolls: number | undefined) => {
      const c = dummy();
      applyOps(c, [{ op: 'rollTable', table: { id: 'allure-demoniaque-nurgle' }, extraRollsPerStep: 1 }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(3), overcastDurationSteps, chosenTableRolls, defaultDurationRounds: 3 });
      return (c.activeEffects ?? []).filter((e) => e.grantedTrait).length;
    };
    expect(roll(2, undefined)).toBe(3); // chosen absent = tous les pas (comportement actuel/IA)
    expect(roll(2, 0)).toBe(1); // décliné entièrement → 1 seul jet (le jet de base reste dû)
    expect(roll(2, 1)).toBe(2); // 1 pas choisi sur 2 alloués
    expect(roll(2, 2)).toBe(3); // tous choisis = comme absent
    expect(roll(2, 5)).toBe(3); // clamp : jamais au-delà des pas RÉELLEMENT alloués
  });

  it('addNegativeSL décale le jet vers le bas de |DR| (parité avec la forme inline)', () => {
    // die=3, |DR|=3 → lookup à 6 (Nurgle 6 = Peur (3))
    const c = dummy();
    applyOps(c, [{ op: 'rollTable', table: { id: 'allure-demoniaque-nurgle' }, addNegativeSL: true }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(3), issue: issueDeMarge(-3) });
    const eff = (c.activeEffects ?? []).filter((e) => e.grantedTrait);
    expect(eff[0].grantedTrait!.id).toBe('peur');
    expect(eff[0].grantedTrait!.value).toBe(3);
  });

  it('la forme inline `entries` tire sur ses rangées', () => {
    const c = dummy();
    applyOps(c, [{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'wounds', amount: 4 }] }] }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(3) });
    expect(c.wounds.current).toBe(16);
  });
});

describe('op rollMutation — durée du Sort par défaut, permanent en option (EDOC 13 l.276)', () => {
  it('attache et journalise la mutation tirée dans la table du catalogue privé', () => {
    const table = 'table-corruption-du-temoin';
    expect(entreeDe('mutationTables', table, catalogue)).toBeUndefined();
    const mainsNues = entreeDe('trappings', 'mains-nues', catalogue)!;
    const vide = catalogueDeTest({});
    const jouer = (id: string, label: string) => {
      const prive = catalogueDeTest({
        'trappings.json': [mainsNues],
        'mutationTables.json': [{
          id: table, type: 'mutationTables', label: 'Table du témoin', die: { n: 1, sides: 10 },
          entries: [{ id: idDeFixtureSousCatalogue('mutation', id, undefined, vide), min: 1, max: 10 }],
        }],
        'mutations.json': [{ id, type: 'mutations', label, desc: '', kind: 'physique' }],
      });
      const c = dummy();
      const lignes = applyOps(c, [{
        op: 'rollMutation', table: { id: idDeFixtureSousCatalogue('mutationTable', table, undefined, prive) },
      }], { catalogue: prive, auteurId: null, idNeuf: idsDeTest, rng: fixed(3), defaultDurationRounds: 5 });
      expect(c.mutations).toMatchObject([{ id, label, roll: 3 }]);
      expect(c.activeEffects).toMatchObject([{ grantedMutation: { id }, duration: { scale: 'rounds', left: 5 } }]);
      expect(faitsDe(lignes)).toContainEqual(expect.objectContaining({ genre: 'mutation', id }));
    };
    jouer('crete-du-temoin', 'Crête du témoin');
    jouer('nageoire-du-temoin', 'Nageoire du témoin');
    jouer('crete-du-temoin', 'Crête du témoin');
  });

  it('ctx à durée → mutation attachée + ActiveEffect porteur qui la détache à l’expiration', () => {
    const c = dummy();
    const lines = applyOps(c, [{ op: 'rollMutation', table: { id: 'edoc-phys-nurgle' } }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(1), defaultDurationRounds: 5 });
    expect((c.mutations ?? []).length).toBe(1);
    const eff = (c.activeEffects ?? []).filter((e) => e.grantedMutation);
    expect(eff).toHaveLength(1);
    expect(eff[0].duration).toEqual({ scale: 'rounds', left: 5 });
    expect(eff[0].grantedMutation!.id).toBe((c.mutations ?? [])[0].id);
    expect(faitsDe(lines)[0]).toEqual({ genre: 'mutation', cible: 'x', camp: campOf(c), id: (c.mutations ?? [])[0].id, valeur: 1, duree: { rounds: 5 } });
    expect(lines.filter((l) => l.sorte === 'ligne')).toEqual([]);
  });

  it('ctx SANS durée → mutation PERMANENTE (aucun ActiveEffect porteur) — parité chemin Corruption', () => {
    const c = dummy();
    const lines = applyOps(c, [{ op: 'rollMutation', table: { id: 'edoc-phys-nurgle' } }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(1) });
    expect((c.mutations ?? []).length).toBe(1);
    expect((c.activeEffects ?? []).some((e) => e.grantedMutation)).toBe(false);
    expect(faitsDe(lines)[0]).toEqual({ genre: 'mutation', cible: 'x', camp: campOf(c), id: (c.mutations ?? [])[0].id, valeur: 1 });
    expect(lines.filter((l) => l.sorte === 'ligne')).toEqual([]);
  });

  it('`duration:"permanent"` force le permanent MÊME avec un ctx à durée', () => {
    const c = dummy();
    applyOps(c, [{ op: 'rollMutation', table: { id: 'edoc-phys-nurgle' }, duration: 'permanent' }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(1), defaultDurationRounds: 5 });
    expect((c.mutations ?? []).length).toBe(1);
    expect((c.activeEffects ?? []).some((e) => e.grantedMutation)).toBe(false);
  });

  it('nomme la table absente du catalogue reçu', () => {
    const id = 'edoc-phys-nurgle';
    const prive = catalogueDeTest({});
    expect(entreeDe('mutationTables', id, catalogue)).toBeDefined();
    expect(() => applyOps(dummy(), [{ op: 'rollMutation', table: { id } }], {
      catalogue: prive, auteurId: null, idNeuf: idsDeTest, rng: fixed(1),
    })).toThrow(/table « edoc-phys-nurgle » introuvable/);
  });

  it('mutation TEMPORISÉE détachée à l’expiration : instance ET Trait passif retirés', () => {
    const c = dummy();
    // d100=4 → sang-acide (edoc-phys-nurgle), passif grantTrait « sang-corrosif ».
    applyOps(c, [{ op: 'rollMutation', table: { id: 'edoc-phys-nurgle' } }], { catalogue, auteurId: null, idNeuf: idsDeTest, rng: fixed(4), defaultDurationRounds: 2 });
    expect((c.mutations ?? []).some((m) => m.id === 'sang-acide')).toBe(true);
    expect((c.traits ?? []).some((t) => t.id === 'sang-corrosif')).toBe(true);
    // Expiration = MÊME couture que fin de Round / horloge / dissipation (removeActiveEffects).
    removeActiveEffects(c, (e) => !!e.grantedMutation, [], catalogue);
    expect((c.mutations ?? []).some((m) => m.id === 'sang-acide')).toBe(false);
    expect((c.traits ?? []).some((t) => t.id === 'sang-corrosif')).toBe(false);
  });

  it('chemin CORRUPTION (attachMutation direct) reste PERMANENT : aucun effet porteur, jamais détaché', () => {
    const c = dummy();
    attachMutation(c, rollMutation('edoc-phys-nurgle', fixed(4), undefined, catalogue), desDuTest, catalogue);
    expect((c.mutations ?? []).some((m) => m.id === 'sang-acide')).toBe(true);
    expect((c.activeEffects ?? []).some((e) => e.grantedMutation)).toBe(false); // permanent : pas de porteur
    removeActiveEffects(c, () => true, [], catalogue); // aucune expiration ne l'atteint
    expect((c.mutations ?? []).some((m) => m.id === 'sang-acide')).toBe(true);
  });
});
