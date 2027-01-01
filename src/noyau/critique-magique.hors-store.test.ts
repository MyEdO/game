/**
 * #7465 — les États réservés à la magie (`etatsDeSourceMagique`) que pose une Blessure critique ne touchent le familier créé
 * que d'un coup magique : son arme, son Sort ou son auteur, à l'application, à la prévision et aux réouvertures de plaies ;
 * les autres porteurs n'y voient aucune différence. VDM 83 l.155
 */
import { describe, expect, it } from 'vitest';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { stacks } from '../engine/pionsDEtat';
import { faitsDe, type Applique } from '../engine/faits';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { TraitInstance } from '../engine/statEntry';
import { drFixe } from '../engine/tests.testkit';
import { poserLesSequelles, type SequelleNeuve } from '../engine/trauma';
import type { Weapon } from '../engine/types';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { applyCriticalToTarget, faitsPrevusDuCritique, previewCritEntry } from './combat/critique';
import type { DeviationCtx } from './pendings/critique';
import { critiqueAuDe } from '../engine/critical.testkit';
import { PASSE } from './laissezPasser.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const CREE: TraitInstance[] = [{ id: 'familier-cree' }];
const MAGIQUE: TraitInstance[] = [{ id: 'magique' }];
const arme = (id: string): Weapon => itemFromTrappingById(id, idsDeTest)! as unknown as Weapon;

function duel(traits: TraitInstance[], deLAttaquant: TraitInstance[] = [], catalogue?: ReturnType<typeof catalogueDuJeu5e>) {
  const banc = ouvrirLeBanc({ desFixes: true, cadence: 'manuel', ...(catalogue ? { catalogue } : {}) });
  const cible = blesseDeTest(12, { id: 'c', camp: 'groupe', traits, pos: { x: 2, y: 1 } });
  const attaquant = combattantDeTest({ id: 'a', camp: 'ennemis', important: true, porteurDeFiche: FICHE_DE_TEST, traits: deLAttaquant, pos: { x: 1, y: 1 } });
  const combatants = [attaquant, cible];
  banc.setState({ scene: emptyScene('duel'), party: [cible], mode: 'battle', battle: {
    combatants, order: ['a', 'c'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } });
  return { banc, cible, attaquant, cat: banc.getState().catalogue };
}

const SORT = collectionDuCatalogue('spells', catalogueDuBanc()).find((s) => s.famille === 'arcane')!.id;
const MIRACLE = collectionDuCatalogue('spells', catalogueDuBanc()).find((s) => s.famille === 'invocation')!.id;

/** Chaque coup : son contexte, les Traits de son auteur, et s'il touche le familier créé. */
const COUPS: [string, DeviationCtx, TraitInstance[], boolean][] = [
  ['une arme magique', { attackerId: 'a', weaponObj: arme('epee-de-peste') }, [], true],
  ['une créature magique, à l’arme ordinaire', { attackerId: 'a', weaponObj: arme('dague') }, MAGIQUE, true],
  ['un Sort', { attackerId: 'a', sourceSpellId: SORT }, [], true],
  ['un Miracle', { attackerId: 'a', sourceSpellId: MIRACLE }, [], false],
  ['une arme ordinaire', { attackerId: 'a', weaponObj: arme('dague') }, [], false],
  ['une chute, sans auteur', {}, [], false],
];

const plaie = (reouvertureSur: SequelleNeuve['reouvertureSur']): SequelleNeuve =>
  ({ location: 'corps', label: 'Plaie de test', bleedOnReinjury: 2, reouvertureSur, needsSurgery: true });

/** La Blessure critique du contexte `ctx`, prévue puis appliquée : les États de chacune. */
function critiquer(traits: TraitInstance[], ctx: DeviationCtx, deLAttaquant: TraitInstance[]) {
  const { banc, cible, cat } = duel(traits, deLAttaquant);
  const get = banc.getState;
  const crit = critiqueAuDe(cible, 'corps', 1, get().catalogue);
  crit.ops = [{ op: 'condition', id: { id: 'hemorragique' } }, { op: 'condition', id: { id: 'extenue' } }, { op: 'condition', id: { id: 'sonne' } }];
  crit.testFlow = undefined;
  const prevus = faitsPrevusDuCritique(get(), {
    mode: 'self', attackerId: ctx.attackerId ?? '', targetId: cible.id, crit, location: 'corps', origine: 'coup-critique',
    overkill: 0, reveal: previewCritEntry(cible, crit, 'coup-critique'), resumeAfter: true, ctx,
  });
  const log: Applique = [];
  applyCriticalToTarget(cible, 'corps', 0, log, banc.setState, { get, ctx, prerolled: crit, suppressReveal: true });
  const poses = (faits: ReturnType<typeof faitsDe>) => faits.flatMap((f) => (f.genre === 'etat' && f.valeur > 0 ? [f.id] : []));
  return { poses: poses(faitsDe(log)), prevus: poses(prevus), refuses: log.filter((e) => e.sorte === 'sansObjet').map((e) => e.sorte === 'sansObjet' && 'etat' in e.raison && e.raison.etat), cible, cat };
}

describe.each(COUPS)('%s', (_nom, ctx, deLAttaquant, touche) => {
  it('le familier créé : la prévision dit ce que l’application fait, et l’État refusé se dit', () => {
    const { poses, prevus, refuses } = critiquer(CREE, ctx, deLAttaquant);
    expect(poses).toEqual(touche ? ['hemorragique', 'extenue', 'sonne'] : ['sonne']);
    expect(prevus).toEqual(poses);
    expect(refuses).toEqual(touche ? [] : ['hemorragique', 'extenue']);
  });

  it('un autre porteur subit tout', () => {
    const { poses, prevus, refuses } = critiquer([], ctx, deLAttaquant);
    expect(poses).toEqual(['hemorragique', 'extenue', 'sonne']);
    expect([prevus, refuses]).toEqual([poses, []]);
  });
});

describe('les réouvertures de plaies suivent le coup', () => {
  it.each([['epee-de-peste', 2], ['dague', 0]] as const)('au coup (%s) : %i pions (`preEncaisser`)', (id, pions) => {
    const { banc, cible, attaquant, cat } = duel(CREE);
    poserLesSequelles(cible, [plaie(undefined)], cat);
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 21, netSL: 1, location: 'corps', damage: 8, woundsLost: 3,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, attaquant, cible, arme(id), res, { suite: { passe: PASSE } });
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === 'c')!, 'hemorragique', cat)).toBe(pions);
  });

  it('au Projectile magique : 2 pions', () => {
    const { banc, cible, attaquant, cat } = duel(CREE);
    poserLesSequelles(cible, [plaie(undefined)], cat);
    const carreau = entreeDe('spells', 'carreau', cat)!;
    const incantation: CastResult = { cast: true, roll: 56, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
    applyCast(banc.getState, banc.setState, PASSE, attaquant, [cible], carreau, evaluateMissile(attaquant, cible, carreau, incantation), true);
    draineEtapes(banc.getState, 10, poseSurDeNonTombe(99));
    expect(stacks(banc.getState().battle!.combatants.find((c) => c.id === 'c')!, 'hemorragique', cat)).toBe(2);
  });

  it.each([['epee-de-peste', 2], ['dague', 0]] as const)('à la Blessure critique, son Test et sa reprise sauvés (%s) : %i pions (CRB 038 l.72)', (id, pions) => {
    const { banc, cible, cat } = duel(CREE, [], catalogueDuJeu5e());
    const get = banc.getState;
    poserLesSequelles(cible, [plaie('blessures')], cat);
    const crit = critiqueAuDe(cible, 'corps', 50, get().catalogue);
    crit.ops = [{ op: 'wounds', amount: 1 }];
    crit.traumas = [];
    crit.testFlow = {
      kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Résister.' } },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' } }] } },
    };
    applyCriticalToTarget(cible, 'corps', 0, [], banc.setState, { get, ctx: { attackerId: 'a', weaponObj: arme(id) }, prerolled: crit, suppressReveal: true });
    banc.setState(structuredClone({ pendingCascade: get().pendingCascade }));
    draineEtapes(get, 10, poseSurDeNonTombe(99));
    const victime = get().battle!.combatants.find((c) => c.id === 'c')!;
    expect([stacks(victime, 'hemorragique', cat), stacks(victime, 'extenue', cat) > 0]).toEqual([pions, pions > 0]);
  });
});
