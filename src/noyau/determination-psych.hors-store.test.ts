import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { isPsychImmune, clearPsychOf, refreshAllDefendedPsych } from '../engine/psychology';
import { echelleDeMouvement, passiveTestMod, skillModSum, volatilsDeCarac, passiveMods } from '../engine/trauma';
import type { Combatant } from '../engine/types';
import { ciblePsy } from '../engine/psych/ciblage';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { sommeDesModificateursDR } from '../engine/types';
import { psychDRAdjust } from '../engine/psych/drDuCoup';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const C = (o: Partial<Combatant>): Combatant => combattantDeTest(o);

describe('isPsychImmune — prédicat central (trait / Frénésie / Détermination temp)', () => {
  it('trait Immunité ou Frénésie → immunisé', () => {
    expect(isPsychImmune(C({ psychImmune: true }))).toBe(true);
    expect(isPsychImmune(C({ psychState: [{ type: 'frenesie' }] }))).toBe(true);
    expect(isPsychImmune(C({}))).toBe(false);
  });
  it('Détermination temporaire : immunisé tant qu\'un ActiveEffect `psychImmune` est porté (LDB 17 l.59)', () => {
    const det = (left: number) => C({ activeEffects: [{ label: 'D', bonus: 0, duration: { scale: 'rounds', left }, psychImmune: true } as never] });
    expect(isPsychImmune(det(2))).toBe(true);
    expect(isPsychImmune(det(1))).toBe(true);
    expect(isPsychImmune(C({ activeEffects: [] }))).toBe(false);
  });
});

describe('clearPsychOf — la créature hors d\'action lève les afflictions qu\'elle cause, hors celles qui finissent par leur donnée', () => {
  it('Peur : retirée chez tous ; Haine qu\'elle a déclenchée : intacte, sa fin regarde le Groupe (LDB 21 l.39 ; #3045)', () => {
    const h1 = C({ psychState: [{ type: 'peur', sourceId: 'tombe', indice: 2, calmeDR: 0 } as never, { type: 'peur', sourceId: 'debout', indice: 1, calmeDR: 0 } as never] });
    const haine = { type: 'haine' as const, sourceId: 'tombe', cible: ciblePsy.groupe('elfe'), active: true };
    const h2 = C({ psychState: [haine] });
    clearPsychOf([h1, h2], 'tombe');
    expect(h1.psychState!.map((p) => p.sourceId)).toEqual(['debout']);
    // Un membre Inconscient n'est ni mort ni disparu : la Haine reste active tant que `cibleEnVue` le voit.
    expect(h2.psychState).toEqual([haine]);
  });

  it('Amour : la chute de l’aimé qui l’a déclenchée ne la lève pas tant qu’un autre aimé est défendable (LDB 21 l.75)', () => {
    const amour = { type: 'amour' as const, sourceId: 'tombe', cible: ciblePsy.groupe('humain'), active: true };
    const h = C({ id: 'h', psychState: [amour] });
    const tous = [h, C({ id: 'tombe', groups: ['humain'], dead: true }), C({ id: 'debout', groups: ['humain'] })];
    clearPsychOf(tous, 'tombe');
    refreshAllDefendedPsych(tous);
    expect(h.psychState).toEqual([amour]);
  });
});

describe('Immunité psy → AUCUN modificateur de combat psy (psychDRAdjust, LDB 17 l.59)', () => {
  it('une Peur active donne −1 DR (psychDRAdjust), mais sous immunité Détermination ce malus disparaît', () => {
    const target = C({ id: 't', groups: [], conditions: [], size: 'moyenne' });
    const afraid = C({ advantage: elanFixe(0), conditions: [], psychState: [{ type: 'peur', sourceId: 't', indice: 2, calmeDR: 0 } as never] });
    expect(sommeDesModificateursDR(psychDRAdjust(afraid, target))).toBe(-1); // RAW : −1 DR au jet, pas un −10 sur la cible
    afraid.activeEffects = [{ label: 'D', bonus: 0, duration: { scale: 'rounds', left: 2 }, psychImmune: true } as never]; // Détermination active
    expect(sommeDesModificateursDR(psychDRAdjust(afraid, target))).toBe(0); // immunisé (LDB 17 l.59) → plus de malus
  });
});

describe('Détermination « ignorer modifs de critique » (LDB 17 l.60) annule les pénalités de trauma', () => {
  const trauma = () => C({ traumas: [{ ops: [{ op: 'charMod', characteristic: 'force', mod: -30 }, { op: 'skillMod', skill: { id: 'esquive' }, mod: -20 }, { op: 'moveScale', num: 1, den: 2 }] } as never] });
  it('actif : pénalités normales', () => {
    const c = trauma();
    expect(volatilsDeCarac(passiveMods(c, catalogueDuProcessus()), 'force', catalogueDuProcessus()).map((p) => p.mod)).toEqual([-30]);
    expect(skillModSum(c, { id: 'esquive' })).toBe(-20);
    expect(echelleDeMouvement(c).reduit).toBe(0.5);
  });
  it('ignoreCritMods : toutes les pénalités de trauma sont annulées', () => {
    const c = trauma();
    c.activeEffects = [{ label: 'D', bonus: 0, duration: { scale: 'rounds', left: 1 }, ignoreCritMods: true } as never];
    expect(volatilsDeCarac(passiveMods(c, catalogueDuProcessus()), 'force', catalogueDuProcessus()).map((p) => p.mod)).toEqual([]);
    expect(skillModSum(c, { id: 'esquive' })).toBe(0);
    expect(echelleDeMouvement(c).reduit).toBe(1);
  });
});

/**
 * LDB 17 l.59-61, verbatim — les TROIS emplois d'un Point de Détermination :
 * « - Demeurer immunisé à *Psychologie* jusqu'à la fin du prochain Round. […]
 *   - Ignorer tous les modificateurs dus à une Blessure critique jusqu'au début du prochain Round.
 *   - Retirez un État : si vous retirez l'État à Terre, regagnez 1 Point de Blessure lorsque vous vous
 *     mettez debout. »
 * Aucun ne touche une MALADIE : le canal `maladie` n'est dans AUCUN annulateur. Ce qu'une dépense peut
 * faire pour un malade, c'est suspendre le SYMPTÔME qui porte un État (LDB 20 l.164), jamais lever ses
 * pénalités continues.
 */
describe('la Détermination ne lève AUCUNE pénalité de MALADIE (LDB 17 l.59-61)', () => {
  // Fièvre (LDB 20 l.164) = −10 aux Tests Physiques/Sociaux ; `characteristics` requis (le collecteur itère ses clés).
  const sick = () => C({ characteristics: { force: 30, sociabilite: 30 } as never, diseases: [{ phase: 'active', symptoms: [{ symptom: 'fievre' }] } as never] });
  it('actif : fièvre = −10 aux Tests de Force, la Force elle-même intacte', () => {
    expect(passiveTestMod(sick(), 'force')).toBe(-10);
    expect(volatilsDeCarac(passiveMods(sick(), catalogueDuProcessus()), 'force', catalogueDuProcessus()).map((p) => p.mod)).toEqual([]);
  });
  it('ignoreCritMods (l.60) : la fièvre garde ses −10 — seul le CRITIQUE est ignoré', () => {
    const c = sick();
    c.activeEffects = [{ label: 'D', bonus: 0, duration: { scale: 'rounds', left: 1 }, ignoreCritMods: true } as never];
    expect(passiveTestMod(c, 'force')).toBe(-10);
  });
});

describe('Actions Détermination — immunité psy & ignore-crit (store)', () => {
  function withHero() {
    const hero = C({ id: 'h', camp: 'groupe', label: 'H', resolve: 2, conditions: [], wounds: blessuresDeBase(10) });
    banc.setState({ battle: { combatants: [hero], order: ['h'], turn: 0, round: 2, over: false, log: [], acted: false } as never });
    return hero;
  }

  it('immuniserALaPsychologie : immunisé jusqu\'au Round courant+1, −1 Détermination, ne consomme pas l\'Action', () => {
    banc.getState().depenserLaDetermination(withHero().id, 'immuniserALaPsychologie');
    const h = banc.getState().battle!.combatants[0];
    const psy = h.activeEffects?.find((e) => e.psychImmune); // ce Round + le prochain
    expect(psy?.duration).toEqual({ scale: 'rounds', left: 2 });
    expect(h.resolve).toBe(1);
    expect(banc.getState().battle!.acted).toBe(false); // gratuit
  });

  it('ignorerLesCritiques : pose ignoreCritMods, −1 Détermination', () => {
    banc.getState().depenserLaDetermination(withHero().id, 'ignorerLesCritiques');
    const h = banc.getState().battle!.combatants[0];
    expect(h.activeEffects?.some((e) => e.ignoreCritMods)).toBe(true);
    expect(h.resolve).toBe(1);
  });

  it('sans Détermination (0) : no-op', () => {
    const hero = C({ id: 'h', camp: 'groupe', label: 'H', resolve: 0, conditions: [], wounds: blessuresDeBase(10) });
    banc.setState({ battle: { combatants: [hero], order: ['h'], turn: 0, round: 1, over: false, log: [], acted: false } as never });
    banc.getState().depenserLaDetermination(hero.id, 'immuniserALaPsychologie');
    expect(banc.getState().battle!.combatants[0].activeEffects?.some((e) => e.psychImmune)).toBeFalsy();
  });
});
