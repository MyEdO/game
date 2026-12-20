/** CRB 036 l.72-74 ; CRB 038 l.45-53+72 ; #6164 c.7652331641 */
import { expect, it } from 'vitest';
import { bibliothequeDe, composer, regleActive } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { AttackResult } from '../engine/combat';
import { stacks, retirerLEtat } from '../engine/conditions';
import { critiqueTriviale, jeuDeCritique } from '../engine/critical';
import { faitsDe, type Applique } from '../engine/faits';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { porteUnPionDuCritique } from '../engine/suiviDesCritiques';
import { tirDOrigine } from '../engine/tests.testkit';
import { applyFractureEnd, poserLesSequelles, removeSurgicalTrauma, tickTraumaRecovery, type SequelleNeuve } from '../engine/trauma';
import type { Weapon } from '../engine/types';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult, applyCriticalToTarget, openCombatEndCascade, faitsPrevusDuCritique, previewCritEntry, resolveCritSeverity } from './combatFlow';
import { emptyScene } from './monde/scene';

const source = { book: 'core-rulebook-5e', page: 173 };
const tables = (['corps', 'tete', 'bras', 'jambe'] as const).map((localisation) => ({
  id: 'criticals-crb-' + localisation, type: 'criticals' as const, jeu: 'crb' as const, localisation,
  label: localisation, source, die: { n: 1, sides: 100 },
  entries: [
    { id: localisation + '-bas', min: null, max: 20, label: 'Bas', desc: 'Bas', source },
    { id: localisation + '-haut', min: 21, max: null, label: 'Haut', desc: 'Haut', source,
      ops: [{ op: 'wounds' as const, amount: 1 }] },
  ],
})) satisfies LivreDeTest['criticals.json'];
const arme: Weapon = { label: 'Lame', type: 'melee', damage: { plusBF: false, flat: 6 }, qualities: [] };

function duel() {
  const cat = composer({ ...bibliothequeDe(catalogueDuJeu5e()), 'criticals.json': tables }, { coeur: '5e', regles: {} });
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, cadence: 'manuel' });
  const cible = blesseDeTest(3, { id: 'c', kind: 'heros', pos: { x: 2, y: 1 }, weapons: [arme] });
  const attaquant = combattantDeTest({ id: 'a', kind: 'ennemi', important: true, porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 1 }, weapons: [arme] });
  const combatants = [attaquant, cible];
  banc.setState({ scene: emptyScene('duel'), party: [cible], mode: 'battle', battle: {
    combatants, order: ['a', 'c'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } });
  return { banc, cat, attaquant, cible };
}

it('le dé posé suit la bonne table une seule fois, même au-delà de 100', () => {
  const { banc, cible, cat } = duel();
  expect(regleActive('combat-deviation-critique', cat)).toBeUndefined();
  const r = resolveCritSeverity(cible, 'jambeD', 2, undefined, 95, { get: banc.getState });
  expect(r.table?.result).toMatchObject({ roll: 95, die: 115, id: 'jambe-haut' });
  expect(r.crit).toMatchObject({ naturel: 95, roll: 115, critique: { rangee: { id: 'jambe-haut' } } });
  expect(critiqueTriviale('crb', 'brasD', 1, cat)).toBe(false);
});

it('le dépassement du corps puis le double à la tête gardent chacun leur lieu et leur dé à la reprise', () => {
  const { banc, attaquant, cible } = duel();
  const res: AttackResult = {
    hit: true, attackerRoll: 44, netSL: 1, location: 'corps', critLocation: 'tete', damage: 8, woundsLost: 5,
    critical: true, advantageTo: 'attaquant', defenderDefeated: true, issue: TOUCHE_DE_TEST,
  };
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, arme, res);
  const etapes = draineEtapes(banc.getState, 30, poseSurDeNonTombe(5));
  expect(etapes.filter((e) => e.critSeverity).map((e) => [e.table?.tableId, e.table?.mod])).toEqual([
    ['criticals-crb-corps', 20], ['criticals-crb-tete', 0],
  ]);
  const victime = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
  expect(victime.critEntriesSuffered).toEqual(['corps-haut', 'tete-bas']);
  expect(victime.wounds.current).toBe(0);
});

it.each(['melee', 'distance'] as const)('le double réussi du perdant et celui de la parade restent dus en %s', (type) => {
  const { banc, attaquant, cible } = duel();
  const res: AttackResult = {
    hit: false, attackerRoll: 44, defenderRoll: 22, netSL: 2, critical: false, parryWeapon: arme,
    attackerDetail: tirDOrigine(44, 60), defenderDetail: { ...tirDOrigine(22, 60), mode: 'parade' },
    advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST,
  };
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, { ...arme, type }, res);
  draineEtapes(banc.getState, 30, poseSurDeNonTombe(5));
  for (const c of banc.getState().battle!.combatants) expect(c.critEntriesSuffered).toHaveLength(1);
});

it.each(['modale', 'cascade'] as const)('le dernier Test en %s précède les PB et garde son occurrence à la reprise', (voie) => {
  const { banc, cible, cat } = duel();
  const get = banc.getState;
  if (voie === 'modale') banc.setState({ battle: null, mode: 'exploration' });
  const { crit } = resolveCritSeverity(cible, 'corps', 0, undefined, 50, { get });
  crit.testFlow = {
    kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Éviter le saignement.' } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }] } },
  };
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: crit, suppressReveal: true });
  const id = cible.critiquesEnCours![0].id;
  expect(cible.critiquesEnCours).toEqual([{ id, enResolution: true }]);
  expect(cible.wounds.current).toBe(3);
  const { pendingTest, pendingCascade } = get();
  banc.setState(structuredClone({ pendingTest, pendingCascade }));
  if (voie === 'modale') {
    expect(get().pendingTest?.subi).toMatchObject({ critiqueId: id, origineDuCoup: 'critique', location: 'corps' });
    get().jetLancer('test');
    get().jetImposerLeResultat('test', 99);
    get().jetValider('test');
  } else {
    expect(get().pendingTest).toBeFalsy();
    draineEtapes(get, 10, poseSurDeNonTombe(99));
  }
  const victime = get().battle?.combatants.find((c) => c.id === cible.id) ?? get().party[0];
  expect(victime.wounds.current).toBe(2);
  expect(victime.critiquesEnCours).toEqual([{ id }]);
  expect(porteUnPionDuCritique(victime, id)).toBe(true);
  expect(victime.criticalWounds).toBe(1);
  retirerLEtat(victime, 'hemorragique', 1, cat);
  expect(victime.criticalWounds).toBe(0);
  expect(victime.critiquesEnCours).toBeUndefined();
});

/** CRB 038 l.53+72+136+163+166+169+190 */
const plaie = (location: SequelleNeuve['location'], bleedOnReinjury = 1, reouvertureSur: 'blessures' | 'degats' = 'blessures'): SequelleNeuve =>
  ({ location, label: 'Plaie de test', bleedOnReinjury, reouvertureSur, needsSurgery: true });

it('prévision et résolution rouvrent seulement les plaies antérieures du lieu blessé, avant tout nouveau coup', () => {
  const { banc, cible, cat } = duel();
  const get = banc.getState;
  poserLesSequelles(cible, [plaie('corps'), plaie('corps', 2), plaie('corps', 2, 'degats'), plaie('brasG')]);
  const { crit } = resolveCritSeverity(cible, 'corps', 0, undefined, 50, { get });
  crit.traumas = [plaie('corps')];
  crit.localisationEffets = 'brasG';
  const prevus = faitsPrevusDuCritique(get(), {
    mode: 'self', attackerId: 'a', targetId: cible.id, crit, location: 'corps', origine: 'coup-critique',
    overkill: 0, reveal: previewCritEntry(cible, crit, 'coup-critique'), resumeAfter: true, ctx: {},
  });
  expect(prevus.filter((f) => f.genre === 'etat')).toMatchObject([{ id: 'hemorragique', valeur: 3 }]);
  expect(stacks(cible, 'hemorragique', cat)).toBe(0);
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: crit, suppressReveal: true });
  expect(stacks(cible, 'hemorragique', cat)).toBe(3);
  expect(porteUnPionDuCritique(cible, cible.critiquesEnCours![0].id)).toBe(false);
  const suivant = resolveCritSeverity(cible, 'corps', 0, undefined, 50, { get }).crit;
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: suivant, suppressReveal: true });
  expect(stacks(cible, 'hemorragique', cat)).toBe(7);
});

it.each(['corps', 'jambeG'] as const)('le dépassement au corps puis le double à %s ne rouvrent chaque plaie qu’une fois, même à zéro PB', (lieu) => {
  const { banc, cat, cible, attaquant } = duel();
  poserLesSequelles(cible, [plaie('corps'), plaie('corps', 2, 'degats'), plaie('jambeG'), plaie('jambeD')]);
  const res: AttackResult = {
    hit: true, attackerRoll: 44, netSL: 1, location: 'corps', critLocation: lieu, damage: 8, woundsLost: 5,
    critical: true, advantageTo: 'attaquant', defenderDefeated: true, issue: TOUCHE_DE_TEST,
  };
  const get = banc.getState;
  const { crit } = resolveCritSeverity(cible, lieu, 0, undefined, 50, { get });
  const premier = resolveCritSeverity(cible, 'corps', 2, undefined, 50, { get }).crit;
  const prevus = faitsPrevusDuCritique(get(), {
    mode: 'melee', weapon: arme, res, attackerId: attaquant.id, targetId: cible.id, crit,
    decides: [{ crit: premier }], reveal: previewCritEntry(cible, crit, 'coup-critique'), resumeAfter: true,
  });
  expect(prevus.filter((f) => f.genre === 'etat')).toMatchObject(lieu === 'corps' ? [] : [{ id: 'hemorragique', valeur: 1 }]);
  applyAttackResult(get, banc.setState, attaquant, cible, arme, res);
  draineEtapes(get, 30, poseSurDeNonTombe(50));
  const victime = get().battle!.combatants.find((c) => c.id === cible.id)!;
  expect(victime.wounds.current).toBe(0);
  expect(victime.critEntriesSuffered).toHaveLength(2);
  expect(stacks(victime, 'hemorragique', cat)).toBe(lieu === 'corps' ? 3 : 4);
});

it('le Test d’une Blessure précède la réouverture et transporte le nombre de pions à la reprise', () => {
  const { banc, cible, cat } = duel();
  const get = banc.getState;
  poserLesSequelles(cible, [plaie('corps')]);
  const { crit } = resolveCritSeverity(cible, 'corps', 0, undefined, 50, { get });
  crit.testFlow = {
    kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Résister.' } },
    reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] },
  };
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: crit, suppressReveal: true });
  expect(stacks(cible, 'hemorragique', cat)).toBe(0);
  banc.setState(structuredClone({ pendingCascade: get().pendingCascade }));
  draineEtapes(get, 10, poseSurDeNonTombe(99));
  const victime = get().battle!.combatants.find((c) => c.id === cible.id)!;
  expect(victime.wounds.current).toBe(2);
  expect(stacks(victime, 'hemorragique', cat)).toBe(1);
  expect(victime.criticalWounds).toBe(0);
});

it.each([undefined, 'auChoix'] as const)('une Blessure sans Test pose ses effets avant les PB, Sauvagerie sous AA %s (CRB 038 l.72)', (critTwice) => {
  const { banc, cible, cat } = duel();
  if (critTwice) banc.recomposer(composer(bibliothequeDe(cat), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }));
  const get = banc.getState;
  cible.wounds.current = 1;
  const { crit } = resolveCritSeverity(cible, 'corps', 0, critTwice, 50, { get });
  crit.ops.push({ op: 'condition', id: { id: 'hemorragique' }, value: 1 });
  const prevus = faitsPrevusDuCritique(get(), {
    mode: 'self', attackerId: 'a', targetId: cible.id, crit, location: 'corps', origine: 'coup-critique',
    overkill: 0, reveal: previewCritEntry(cible, crit, 'coup-critique'), resumeAfter: true, ctx: { critTwice },
  });
  const log: Applique = [];
  applyCriticalToTarget(cible, 'corps', 0, log, banc.setState, { get, ctx: { critTwice }, prerolled: crit, suppressReveal: true });
  for (const faits of [prevus, faitsDe(log)]) {
    expect(faits.filter((f) => f.genre === 'etat' || f.genre === 'blessures')).toMatchObject([
      { genre: 'etat', id: 'hemorragique', valeur: 1 }, { genre: 'blessures', valeur: -1 },
    ]);
  }
});

// AA 06 l.556 ; LDB 41 l.170 ; CRB 038 l.76
it.each([true, false])('Sauvagerie sous AA suit la rangée du cœur jusqu’au dernier soin, maintien de la variante %s', (maintien) => {
  const { banc, cible, cat } = duel();
  const aa = composer(bibliothequeDe(cat), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
  banc.recomposer(aa);
  const get = banc.getState;
  expect(jeuDeCritique(false, get().catalogue)).toBe('aa');
  const { crit, table } = resolveCritSeverity(cible, 'corps', 0, 'auChoix', 16, { get });
  expect(table?.tableId).toBe('criticals-crb-corps');
  crit.ops = [{ op: 'condition', id: { id: 'hemorragique' }, value: 2 }];
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, ctx: { critTwice: 'auChoix' }, prerolled: crit, suppressReveal: true });
  retirerLEtat(cible, 'hemorragique', 1, get().catalogue);
  expect(cible.criticalWounds).toBe(1);
  expect(cible.critiquesEnCours).toHaveLength(1);
  if (!maintien) banc.recomposer(cat);
  retirerLEtat(cible, 'hemorragique', 1, get().catalogue);
  expect(cible.criticalWounds).toBe(0);
  expect(cible.critiquesEnCours).toBeUndefined();
});

// CRB 038 l.76+188+252. Le Test différé reste dû après l’arrêt du saignement.
it.each([1, 99])('l’orteil garde son critique jusque dans le Test de plaie après le jet de %i', (de) => {
  const { banc, cible, cat } = duel();
  const get = banc.getState;
  const porteur = () => get().battle?.combatants.find((c) => c.id === cible.id) ?? get().party[0];
  const { crit } = resolveCritSeverity(cible, 'jambeG', 0, undefined, 5, { get });
  crit.ops = [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }];
  crit.traumas = [{
    label: 'Orteil', location: 'jambeG', pendingAmputation: {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Garder son orteil.' } },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'sequence', etapes: [
        { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'amputer', loc: 'jambeG', sequels: ['orteil-ampute'] }] } },
        {
          kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible', stake: { authored: 'Résister à la plaie.' } },
          reussite: { kind: 'sequence', etapes: [] },
          echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] } },
        },
      ] },
    },
  }];
  applyCriticalToTarget(cible, 'jambeG', 0, [], banc.setState, { get, prerolled: crit, suppressReveal: true });
  const id = cible.critiquesEnCours![0].id;
  retirerLEtat(cible, 'hemorragique', 1, cat);
  expect(cible.criticalWounds).toBe(1);
  openCombatEndCascade(get, banc.setState);
  expect(get().pendingCascade?.participants[0]?.meta?.opsDeCtx?.gele).toMatchObject({
    critiqueId: id, location: 'jambeG', origineDuCoup: 'critique',
  });
  banc.setState({ pendingCascade: structuredClone(get().pendingCascade) });
  avanceEtapeCascade(get, () => de);
  if (de === 99) {
    expect(porteur().critiquesEnCours).toEqual([{ id, enResolution: true }]);
    avanceEtapeCascade(get, () => 1);
    expect(porteur().critiquesEnCours).toEqual([{ id }]);
    expect(porteur().criticalWounds).toBe(1);
    removeSurgicalTrauma(porteur(), undefined, cat);
  }
  expect(porteur().criticalWounds).toBe(0);
});

// CRB 038 l.218-230. Le jet de convalescence peut tomber des semaines après le coup.
it('Sauvagerie sous AA conserve la fracture CRB jusqu’au Test de convalescence', () => {
  const { banc, cible, cat } = duel();
  const aa = composer({
    ...bibliothequeDe(cat),
    'criticals.json': tables.map((table) => ({
      ...table, entries: table.entries.map((e) => ({ ...e, traumas: ['fracture-temoin'] })),
    })),
    'traumas.json': [{ id: 'fracture-temoin', type: 'traumas', label: 'Coude', desc: 'Fracture du témoin',
      kind: 'fracture', severity: 'majeur', source }],
  }, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
  banc.recomposer(aa);
  const get = banc.getState;
  const { crit } = resolveCritSeverity(cible, 'brasG', 0, 'auChoix', 16, { get });
  applyCriticalToTarget(cible, 'brasG', 0, [], banc.setState, { get, ctx: { critTwice: 'auChoix' }, prerolled: crit, suppressReveal: true });
  const fracture = cible.traumas![0];
  expect(fracture).toMatchObject({ crb: true, ops: [{ op: 'maxWeaponHands', hands: 1 }] });
  expect(fracture.needsSurgery).toBeFalsy();
  const suites: boolean[] = [];
  tickTraumaRecovery(cible, fracture.recoveryDays!, (spec) => suites.push(spec.meta?.crb === true), aa);
  expect(suites).toEqual([true]);
  applyFractureEnd(cible, false, 'majeur', 'brasG', fracture.label, aa, [], suites[0]);
  expect(cible.traumas).toContainEqual(expect.objectContaining({ crb: true, fractureMalRessoudee: 'majeur' }));
});
