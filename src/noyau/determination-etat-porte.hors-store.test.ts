/**
 * Chemin JOUEUR de la Détermination contre un Inconscient PORTÉ par un effet à durée en Rounds (`LDB 16 l.117`,
 * LDB 17 l.61) : la pose par l'op `condition` portée, la dépense par `depenserLaDetermination`, la fin de Round par
 * ses hooks. La sortie de l'État est celle que ce fichier déclare (`declarerLesSorties`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { runCombatHooks, type CombatHookCtx } from './combatHooks';
import { applyOps } from '../engine/ops';
import { deFixe } from '../engine/dice.testkit';
import { declarerLesSorties } from '../engine/sortiesDeTest.testkit';
import { offresDeLActif } from './actionRegistry';

import { t } from '../i18n';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { createHero } from '../engine/character';
import { hasCondition, poserLEtat } from '../engine/conditions';
import { testScene } from '../scenes/test-fixture';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import type { Combatant } from '../engine/types';
import type { EntreeDuJournal } from '../engine/journal';

declarerLesSorties({ inconscient: [{ op: 'condition', id: { id: 'assourdi' } }] });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Les Rounds que dure l'effet porteur de la fixture. */
const DUREE = 3;

/** Le héros ACTIF d'un combat ouvert, 1 Point de Détermination, l'Inconscient porté par la source de fixture `effet-de-fixture`. */
function preparer(): Combatant {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'H', seed: 3 });
  banc.setState({ party: [hero], pendingCascade: null, pendingFateSave: null, battle: null });
  banc.getState().lancerLaScene(testScene());
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.kind === 'heros')!;
  H.wounds = blessuresDeBase(200, 200, H);
  H.resolve = 1;
  applyOps(H, [{ op: 'condition', id: { id: 'inconscient' }, value: 1, carried: true, durationRounds: DUREE }], { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), source: { kind: 'sort', id: 'effet-de-fixture' } });
  banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id) }, pendingCascade: null, pendingLogQueue: [] });
  return H;
}

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

/** Joue les hooks de fin de Round et rend les lignes de journal émises. */
function finDeRound(): EntreeDuJournal[] {
  const lignes: EntreeDuJournal[] = [];
  const battle = banc.getState().battle!;
  const ctx: CombatHookCtx = { get: banc.getState, set: banc.setState, battle, sink: (e) => lignes.push(e) };
  runCombatHooks('onRoundEnd', ctx);
  return lignes;
}

/** Les Rounds tirés pour l'effet porteur de l'Inconscient. */
function roundsDuPorteur(h: Combatant): number {
  const porteur = (h.activeEffects ?? []).find((e) => e.passive?.some((o) => o.op === 'condition' && o.id.id === 'inconscient'))!;
  return porteur.duration.scale === 'rounds' ? porteur.duration.left : 0;
}

describe('Détermination contre un Inconscient porté (LDB 16 l.117, LDB 17 l.61)', () => {
  it('Détermination dépensée : l’État est RETIRÉ, puis REGAGNÉ en fin de Round tant que le porteur dure', () => {
    const h = preparer();
    const n = roundsDuPorteur(h);
    const porte = { src: h.conditions.find((x) => x.id === 'inconscient')!.derivedFrom!.src! };
    const l0 = banc.getState().battle!.log.length;
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'inconscient');
    expect(hasCondition(vivant(h.id), 'inconscient'), 'le retrait A LIEU (LDB 17 l.61)').toBe(false);
    expect(vivant(h.id).resolve).toBe(0);
    expect(banc.getState().battle!.log.slice(l0).map((e) => e.entree), 'la dépense dit EXACTEMENT le point dépensé par son option, le pion porté retiré par sa source (I-2), puis sa sortie').toEqual([
      { sorte: 'fait', fait: { genre: 'reserve', cible: h.id, camp: 'groupe', champ: 'resolve', valeur: -1, total: 0 }, nom: 'H', source: { entite: { kind: 'action', id: 'determination-etat' } } },
      { sorte: 'fait', fait: { genre: 'etat', cible: h.id, camp: 'groupe', id: 'inconscient', porte, valeur: -1 }, nom: 'H' },
      expect.objectContaining({ sorte: 'fait', fait: { genre: 'etat', cible: h.id, camp: 'groupe', id: 'assourdi', valeur: 1 } }),
    ]);

    const lignes = finDeRound();
    const apres = vivant(h.id);
    expect(hasCondition(apres, 'inconscient'), '« vous gagnez un nouvel État Inconscient à la fin du Round »').toBe(true);
    expect(apres.conditions.find((x) => x.id === 'inconscient')!.value).toBe(1);
    const src = apres.conditions.find((x) => x.id === 'inconscient')!.derivedFrom!.src!;
    expect(lignes).toContainEqual(expect.objectContaining({ sorte: 'fait', fait: { genre: 'etat', cible: h.id, camp: 'groupe', id: 'inconscient', valeur: 1, porte: { src }, duree: { rounds: n - 1 } } }));
  });

  it('au bout des Rounds tirés, l’Inconscient tombe avec son porteur', () => {
    const h = preparer();
    const n = roundsDuPorteur(h);
    expect(n).toBe(DUREE);
    for (let i = 0; i < n - 1; i++) finDeRound();
    expect(hasCondition(vivant(h.id), 'inconscient'), 'l’État tient tant que son porteur dure').toBe(true);
    finDeRound();
    expect(hasCondition(vivant(h.id), 'inconscient')).toBe(false);
  });
});

describe('le Point de Détermination dépensé ou regagné est un fait `reserve` (LDB 17 l.59-61, l.81)', () => {
  it('chaque option de la dépense écrit EXACTEMENT un fait du point dépensé, nommé par son action, sans ligne', () => {
    for (const [option, action] of [['immuniserALaPsychologie', 'determination-psychologie'], ['ignorerLesCritiques', 'determination-critique']] as const) {
      const h = preparer();
      const l0 = banc.getState().battle!.log.length;
      banc.getState().depenserLaDetermination(h.id, option);
      const entrees = banc.getState().battle!.log.slice(l0).map((e) => e.entree);
      expect(entrees.filter((e) => e.sorte === 'fait' && e.fait.genre === 'reserve'), option).toEqual([
        { sorte: 'fait', fait: { genre: 'reserve', cible: h.id, camp: 'groupe', champ: 'resolve', valeur: -1, total: 0 }, nom: 'H', source: { entite: { kind: 'action', id: action } } },
      ]);
      expect(entrees.filter((e) => e.sorte === 'ligne'), option).toEqual([]);
    }
  });

  // LDB 17 l.61
  it('retirer un État natif dit EXACTEMENT un pion retiré de cet État, sans ligne', () => {
    const h = preparer();
    poserLEtat(vivant(h.id), 'assourdi', 2, catalogueDuProcessus());
    const l0 = banc.getState().battle!.log.length;
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'assourdi');
    const entrees = banc.getState().battle!.log.slice(l0).map((e) => e.entree);
    expect(faitsDe(entrees).filter((f) => f.genre === 'etat' && f.id === 'assourdi')).toEqual([{ genre: 'etat', cible: h.id, camp: 'groupe', id: 'assourdi', valeur: -1 }]);
    expect(entrees.filter((e) => e.sorte === 'ligne')).toEqual([]);
    expect(vivant(h.id).conditions.find((x) => x.id === 'assourdi')!.value).toBe(1);
  });

  // LDB 17 l.61 ; LDB 85
  it('un marqueur narratif porté (Pétrifié) n’est pas un État : ni candidat au retrait, ni retiré par la dépense', () => {
    const h = preparer();
    poserLEtat(vivant(h.id), 'petrifie', 1, catalogueDuProcessus());
    const s = banc.getState();
    const offres = offresDeLActif({ active: vivant(h.id), battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s });
    expect(offres.filter((o) => o.actionId === 'determination-etat').map((o) => o.porteurId), 'les seuls États portés').toEqual(['inconscient']);
    const offre = zonesDeLEtat(s)['combat.offres'].find((c) => c.id === 'offre/determination-etat');
    expect([offre?.place, offre?.valeurs.map((b) => b.sur)], 'l’écran ancre l’offre à l’État de l’actif qu’elle retire').toEqual(['etat', ['inconscient']]);
    banc.getState().depenserLaDetermination(h.id, 'retirerUnEtat', 'petrifie');
    expect(hasCondition(vivant(h.id), 'petrifie'), 'le marqueur reste').toBe(true);
    expect(vivant(h.id).resolve, 'le point n’est pas dépensé').toBe(1);
  });

  it('agir selon sa Motivation regagne un point jusqu’au maximum, en fait à sa source ; au maximum, aucun fait', () => {
    for (const [resolve, attendus] of [[1, [{ genre: 'reserve', cible: 'm', camp: 'groupe', champ: 'resolve', valeur: 1, total: 2 }]], [2, []]] as const) {
      const m = combattantDeTest({ id: 'm', label: 'M', kind: 'heros', resilience: 2, resolve });
      banc.setState((s) => ({ battle: null, party: [m], net: { ...s.net, gmSeat: 0 }, finDeSeance: { heros: { m: { motivation: true } }, groupe: {} } }));
      const entrees = capterLesEntrees(banc);
      banc.getState().fenetreValider('finDeSeance');
      const regains = entrees.filter((e) => e.sorte === 'fait' && e.fait.genre === 'reserve');
      expect(regains, `Détermination ${resolve}`).toEqual(attendus.map((fait) => ({ sorte: 'fait', fait, nom: 'M', source: { libelle: t('verbe.finDeSeance.motivation') } })));
    }
  });
});
