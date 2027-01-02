/** CRB 036 l.72-74 ; CRB 037 l.45 ; CRB 038 l.45-53+72 ; #6164 c.7652331641 */
import { describe, expect, it } from 'vitest';
import { remplacerLesEntrees } from '../data/catalogueAvec.testkit';
import { bibliothequeDe, composer, regleActive } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { CHUTE_DE_TEST } from '../engine/chute.testkit';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { retirerLEtat } from '../engine/poseDesEtats';
import { critiqueTriviale, jeuDeCritique } from '../engine/critical';
import { faitsDe, type Applique } from '../engine/faits';
import { MANQUE_DE_TEST, TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { porteUnPionDuCritique } from '../engine/suiviDesCritiques';
import { tirDOrigine } from '../engine/tests.testkit';
import { applyFractureEnd, tickTraumaRecovery } from '../engine/evolutionDesTraumas';
import { poserLesSequelles, removeSurgicalTrauma, surgeryTraumas, type SequelleNeuve } from '../engine/trauma';
import type { Weapon } from '../engine/types';
import { MAIN_RENDUE } from './effets/marche';
import { runFlow } from './effets/effets';
import { flowFromEffects } from './monde/flow';
import { catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { avanceEtapeCascade, draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCriticalToTarget, faitsPrevusDuCritique, previewCritEntry } from './combat/critique';
import { critSeverityDecl } from './combat/deroulementDesCritiques';
import { openCombatEndCascade } from './combat/finDeCombat';
import { critiqueAuDe } from '../engine/critical.testkit';
import { rollTableStep } from './tableDEtape';
import { aucunDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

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
  const cible = blesseDeTest(3, { id: 'c', camp: 'groupe', pos: { x: 2, y: 1 }, weapons: [arme] });
  const attaquant = combattantDeTest({ id: 'a', camp: 'ennemis', important: true, porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 1 }, weapons: [arme] });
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
  const table = critSeverityDecl(cible, 'jambeD', 2, false, cat);
  expect(rollTableStep({ ...table, forcedRoll: 95 }, aucunDe, { get: banc.getState })).toMatchObject({ roll: 95, die: 115, id: 'jambe-haut' });
  expect(critiqueAuDe(cible, 'jambeD', 95, cat, { overkill: 2 })).toMatchObject({ naturel: 95, roll: 115, critique: { rangee: { id: 'jambe-haut' } } });
  expect(critiqueTriviale('crb', 'brasD', 1, cat)).toBe(false);
});

it('le dépassement du corps puis le double à la tête gardent chacun leur lieu et leur dé à la reprise', () => {
  const { banc, attaquant, cible } = duel();
  const res: AttackResult = naitreLaTouche({
    attackerRoll: 44, netSL: 1, location: 'corps', damage: 8, woundsLost: 5,
    critical: true, advantageTo: 'attaquant', defenderDefeated: true, issue: TOUCHE_DE_TEST,
  }, 'tete');
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, arme, res, { suite: { passe: PASSE } });
  const etapes = draineEtapes(banc.getState, 30, poseSurDeNonTombe(5));
  expect(etapes.filter((e) => e.critSeverity).map((e) => [e.table?.tableId, e.table?.mod])).toEqual([
    ['criticals-crb-corps', 20], ['criticals-crb-tete', 0],
  ]);
  const victime = banc.getState().battle!.combatants.find((c) => c.id === cible.id)!;
  expect(victime.critEntriesSuffered).toEqual(['corps-haut', 'tete-bas']);
  expect(victime.wounds.current).toBe(0);
});

/** Tests et tirages de critique d'une chute de `metres` de `n` héros de Bonus d'Endurance 3 à `blessures` Blessures, joués
 *  dans l'ordre où ils s'ouvrent, chaque Test d'Endurance au résultat `jet`, puis l'état de chacun. */
function tomber(lieu: 'combat' | 'exploration', metres: number, jet: number, { blessures = 20, n = 1, tirage = 5 } = {}) {
  const biblio = bibliothequeDe(catalogueDuJeu5e());
  const cat = composer({ ...biblio, ...remplacerLesEntrees(biblio, 'regles', [CHUTE_DE_TEST]), 'criticals.json': tables.map((t) => ({ ...t, entries: [{ ...t.entries[0], max: null }] })) }, { coeur: '5e', regles: {} });
  const banc = ouvrirLeBanc({ catalogue: cat, desFixes: true, cadence: 'manuel' });
  const get = banc.getState;
  const groupe = Array.from({ length: n }, (_, i) => blesseDeTest(blessures, { id: `c${i}`, camp: 'groupe', characteristics: { endurance: 30 }, pos: { x: 2 + i, y: 1 } }));
  banc.setState({ scene: emptyScene('chute'), party: groupe, ...(lieu === 'combat' ? { mode: 'battle', battle: {
    combatants: groupe, order: groupe.map((c) => c.id), turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } } : { mode: 'exploration', battle: null }) });
  expect(runFlow(get, banc.setState, { kind: 'sequence', etapes: [
    flowFromEffects([{ type: 'fall', metres, target: 'groupe' }]),
    { kind: 'effet', effet: { type: 'setFlag', flag: 'apres' } },
  ] })).toBe(get().pendingCascade ? MAIN_RENDUE : undefined);
  let tests = 0;
  for (let i = 0; i < 30 && get().pendingCascade; i++) {
    const etape = get().pendingCascade?.participants[get().pendingCascade!.cursor];
    const localisation = etape?.kind === 'localisationDeCritique';
    if (etape?.kind !== 'critique' && etape?.kind !== 'deviation' && !localisation) {
      tests++;
      expect(get().flags.apres, 'la suite du Flow attend le Test').toBeUndefined();
    }
    avanceEtapeCascade(get, () => (localisation ? tirage : jet));
  }
  expect(get().flags.apres).toBe(true);
  return { tests, tombants: (get().battle?.combatants ?? get().party).map((c) => ({
    blessures: c.wounds.current, aTerre: hasCondition(c, 'a-terre', cat), critiques: (c.critEntriesSuffered ?? []).map((id) => id.split('-')[0]),
  })) };
}

describe.each(['combat', 'exploration'] as const)('chute en %s', (lieu) => {
  it('perte sans excès sur le Bonus d’Endurance : ni Test ni suite', () => {
    expect(tomber(lieu, 2, 99)).toEqual({ tests: 0, tombants: [{ blessures: 17, aTerre: false, critiques: [] }] });
  });
  it('Test réussi : la perte seule', () => {
    expect(tomber(lieu, 3, 10)).toEqual({ tests: 1, tombants: [{ blessures: 14, aTerre: false, critiques: [] }] });
  });
  it('Test raté : À Terre et une Blessure critique à la jambe, pour chaque tombant', () => {
    const tombant = { blessures: 14, aTerre: true, critiques: ['jambe'] };
    expect(tomber(lieu, 3, 40)).toEqual({ tests: 1, tombants: [tombant] });
    expect(tomber(lieu, 3, 40, { n: 2 })).toEqual({ tests: 2, tombants: [tombant, tombant] });
  });
  it('échec stupéfiant (−5 DR, CRB 024 l.108) : une seconde Blessure critique, à la Localisation que le dé désigne', () => {
    const chute = (critiques: string[]) => ({ tests: 1, tombants: [{ blessures: 14, aTerre: true, critiques }] });
    expect(tomber(lieu, 3, 79)).toEqual(chute(['jambe']));
    expect(tomber(lieu, 3, 80)).toEqual(chute(['jambe', 'tete']));
    expect(tomber(lieu, 3, 80, { tirage: 60 })).toEqual(chute(['jambe', 'corps']));
  });
  it('la perte au-delà de 0 Blessure ouvre aussi la sienne, au corps', () => {
    expect(tomber(lieu, 3, 10, { blessures: 2 })).toMatchObject({ tests: 1, tombants: [{ blessures: 0, critiques: ['corps'] }] });
  });
});

it.each(['melee', 'distance'] as const)('le double réussi du perdant et celui de la parade restent dus en %s', (type) => {
  const { banc, attaquant, cible } = duel();
  const res: AttackResult = {
    hit: false, attackerRoll: 44, defenderRoll: 22, netSL: 2, critical: false, parryWeapon: arme,
    attackerDetail: tirDOrigine(44, 60), defenderDetail: { ...tirDOrigine(22, 60), mode: 'parade' },
    advantageTo: 'defenseur', defenderDefeated: false, issue: MANQUE_DE_TEST,
  };
  applyAttackResult(banc.getState, banc.setState, attaquant, cible, { ...arme, type }, res, { suite: { passe: PASSE } });
  draineEtapes(banc.getState, 30, poseSurDeNonTombe(5));
  for (const c of banc.getState().battle!.combatants) expect(c.critEntriesSuffered).toHaveLength(1);
});

it.each(['modale', 'cascade'] as const)('le dernier Test en %s précède les PB et garde son occurrence à la reprise', (voie) => {
  const { banc, cible, cat } = duel();
  const get = banc.getState;
  if (voie === 'modale') banc.setState({ battle: null, mode: 'exploration' });
  const crit = critiqueAuDe(cible, 'corps', 50, get().catalogue);
  crit.testFlow = {
    kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Éviter le saignement.' } },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }] } },
  };
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: crit, suppressReveal: true });
  const id = cible.critiquesEnCours![0].id;
  expect(cible.critiquesEnCours).toEqual([{ id, enResolution: true }]);
  expect(cible.wounds.current).toBe(3);
  const { pendingCascade } = get();
  banc.setState(structuredClone({ pendingCascade }));
  if (voie === 'modale') {
    expect(testOuvert(get())?.subi).toMatchObject({ critiqueId: id, origineDuCoup: 'critique', location: 'corps' });
    get().jetLancer('cascade', idDuTest(get()));
    get().jetImposerLeResultat('cascade', 99, idDuTest(get()));
    get().jetValider('cascade');
  } else {
    expect(testOuvert(get())).toBeFalsy();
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
  poserLesSequelles(cible, [plaie('corps'), plaie('corps', 2), plaie('corps', 2, 'degats'), plaie('brasG')], cat);
  const crit = critiqueAuDe(cible, 'corps', 50, get().catalogue);
  crit.traumas = [plaie('corps')];
  const prevus = faitsPrevusDuCritique(get(), {
    mode: 'self', attackerId: 'a', targetId: cible.id, crit, location: 'corps', origine: 'coup-critique',
    overkill: 0, reveal: previewCritEntry(cible, crit, 'coup-critique'), resumeAfter: true, ctx: {},
  });
  expect(prevus.filter((f) => f.genre === 'etat')).toMatchObject([{ id: 'hemorragique', valeur: 3 }]);
  expect(stacks(cible, 'hemorragique', cat)).toBe(0);
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: crit, suppressReveal: true });
  expect(stacks(cible, 'hemorragique', cat)).toBe(3);
  expect(porteUnPionDuCritique(cible, cible.critiquesEnCours![0].id)).toBe(false);
  const suivant = critiqueAuDe(cible, 'corps', 50, get().catalogue);
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, prerolled: suivant, suppressReveal: true });
  expect(stacks(cible, 'hemorragique', cat)).toBe(7);
});

it.each(['corps', 'jambeG'] as const)('le dépassement au corps puis le double à %s ne rouvrent chaque plaie qu’une fois, même à zéro PB', (lieu) => {
  const { banc, cat, cible, attaquant } = duel();
  poserLesSequelles(cible, [plaie('corps'), plaie('corps', 2, 'degats'), plaie('jambeG'), plaie('jambeD')], cat);
  const res: AttackResult = naitreLaTouche({
    attackerRoll: 44, netSL: 1, location: 'corps', damage: 8, woundsLost: 5,
    critical: true, advantageTo: 'attaquant', defenderDefeated: true, issue: TOUCHE_DE_TEST,
  }, lieu);
  const get = banc.getState;
  const crit = critiqueAuDe(cible, lieu, 50, get().catalogue);
  const premier = critiqueAuDe(cible, 'corps', 50, get().catalogue, { overkill: 2 });
  const prevus = faitsPrevusDuCritique(get(), {
    mode: 'melee', suite: { passe: PASSE }, weapon: arme, res, attackerId: attaquant.id, targetId: cible.id, crit,
    decides: [{ crit: premier }], reveal: previewCritEntry(cible, crit, 'coup-critique'), resumeAfter: true,
  });
  expect(prevus.filter((f) => f.genre === 'etat')).toMatchObject(lieu === 'corps' ? [] : [{ id: 'hemorragique', valeur: 1 }]);
  applyAttackResult(get, banc.setState, attaquant, cible, arme, res, { suite: { passe: PASSE } });
  draineEtapes(get, 30, poseSurDeNonTombe(50));
  const victime = get().battle!.combatants.find((c) => c.id === cible.id)!;
  expect(victime.wounds.current).toBe(0);
  expect(victime.critEntriesSuffered).toHaveLength(2);
  expect(stacks(victime, 'hemorragique', cat)).toBe(lieu === 'corps' ? 3 : 4);
});

it('le Test d’une Blessure précède la réouverture et transporte le nombre de pions à la reprise', () => {
  const { banc, cible, cat } = duel();
  const get = banc.getState;
  poserLesSequelles(cible, [plaie('corps')], cat);
  const crit = critiqueAuDe(cible, 'corps', 50, get().catalogue);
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

it.each([undefined, { mode: 'auChoix' }] as const)('une Blessure sans Test pose ses effets avant les PB, Sauvagerie sous AA %o (CRB 038 l.72)', (critTwice) => {
  const { banc, cible, cat } = duel();
  if (critTwice) banc.recomposer(composer(bibliothequeDe(cat), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } }));
  const get = banc.getState;
  poserLesBlessures(cible, { ...cible.wounds, current: 1 });
  const crit = critiqueAuDe(cible, 'corps', 50, get().catalogue, { garde: !!critTwice });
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

// AA 41 l.5 ; LDB 41 l.170 ; CRB 038 l.76
it.each([true, false])('Sauvagerie sous AA suit la rangée du cœur jusqu’au dernier soin, maintien de la variante %s', (maintien) => {
  const { banc, cible, cat } = duel();
  const aa = composer(bibliothequeDe(cat), { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
  banc.recomposer(aa);
  const get = banc.getState;
  expect(jeuDeCritique(false, get().catalogue)).toBe('aa');
  const crit = critiqueAuDe(cible, 'corps', 16, get().catalogue, { garde: true });
  expect(critSeverityDecl(cible, 'corps', 0, true, get().catalogue).tableId).toBe('criticals-crb-corps');
  crit.ops = [{ op: 'condition', id: { id: 'hemorragique' }, value: 2 }];
  applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, ctx: { critTwice: { mode: 'auChoix' } }, prerolled: crit, suppressReveal: true });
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
  const crit = critiqueAuDe(cible, 'jambeG', 5, get().catalogue);
  crit.ops = [{ op: 'condition', id: { id: 'hemorragique' }, value: 1 }];
  crit.amputationsDues = [{
    label: 'Orteil', location: 'jambeG', flow: {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Garder son orteil.' } },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'sequence', etapes: [
        { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'amputer', localisation: 'jambeG', sequels: ['orteil-ampute'] }] } },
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
  expect(cible.traumas ?? []).toEqual([]);
  retirerLEtat(cible, 'hemorragique', 1, cat);
  expect(cible.criticalWounds).toBe(1);
  openCombatEndCascade(get, banc.setState, { groupe: 'victoire', ennemis: 'defaite' });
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
    removeSurgicalTrauma(porteur(), surgeryTraumas(porteur())[0].uid, cat);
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
      kind: 'fracture', gravite: 'majeur', difficulteDeGuerison: 'intermediaire', source },
    { id: 'fracture-mal-ressoudee-membre', type: 'traumas', label: 'Coude tordu', desc: 'Fracture mal ressoudée du témoin', source }],
  }, { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
  banc.recomposer(aa);
  const get = banc.getState;
  const crit = critiqueAuDe(cible, 'brasG', 16, get().catalogue, { garde: true });
  applyCriticalToTarget(cible, 'brasG', 0, [], banc.setState, { get, ctx: { critTwice: { mode: 'auChoix' } }, prerolled: crit, suppressReveal: true });
  draineEtapes(get, 10, poseSurDeNonTombe(4));
  const victime = get().battle!.combatants.find((c) => c.id === cible.id)!;
  const fracture = victime.traumas![0];
  expect(fracture).toMatchObject({ crb: true, ops: [{ op: 'maxWeaponHands', hands: 1 }] });
  expect(fracture.needsSurgery).toBeFalsy();
  const suites: boolean[] = [];
  tickTraumaRecovery(victime, fracture.recoveryDays!, (spec) => suites.push(spec.meta?.crb === true), aa);
  expect(suites).toEqual([true]);
  applyFractureEnd(victime, false, 'majeur', 'brasG', aa, suites[0]);
  expect(victime.traumas).toContainEqual(expect.objectContaining({ crb: true, fractureMalRessoudee: 'majeur' }));
});
