/**
 * LES VERBES DE JET DU NOYAU (#3311) : un geste de jet est `jet<Verbe>(flux, …)`, le flux en premier argument. À la
 * frontière (JSON d'un hôte, intention d'un siège), un flux qui n'accepte pas le verbe, ou une rangée absente ou en
 * trop, se refuse et se dit (`creerVerbesDeJet`) ; la Résilience avant le jet lance le dé de son flux, mono comme multi
 * (LDB 17 l.68) ; le pilote d'auto-cadence joue le drive d'une étape-jet par ses gestes, chacun sur son flux ; la
 * clôture `jetValider(flux)` (#3324) se juge sur la fermeture que la fenêtre montre, et dit celle qui attend une décision.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { openAttackCascade } from './combat/attaque';
import { tickCombatAuto } from './combatAuto';
import { intentAllowedFor } from './netOwnership';
import { fermeturesDuFlux } from './verbesOuverts';
import { testScene } from '../scenes/test-fixture';
import { emptyScene } from './monde/scene';
import type { Jeu } from './etat';
import { attaqueEnCours } from './combat/attaqueEnCours';

let banc: Banc;
const g = () => banc.getState();
/** L'étape courante de la séquence. */
const courante = () => { const p = g().pendingCascade!; return p.participants[p.cursor]; };

describe('frontière : un geste de jet que son flux refuse se dit, et ne change rien', () => {
  beforeEach(() => {
    banc = ouvrirLeBanc();
    heroFaceAUnEnnemi(banc, testScene());
  });

  it.each([
    ['un flux inconnu', () => (g().jetLancer as (flux: string) => void)('zz-inconnu'), { motif: 'gesteAbsent' }],
    ['un flux qui n’a pas ce verbe (Résistance sur l’incantation)', () => (g().jetDeciderLIssue as (flux: string) => void)('incantation'), { motif: 'gesteAbsent' }],
    ['une rangée absente sur un flux à plusieurs jets', () => (g().jetRelancer as (flux: string) => void)('cascadeEnBande'), { motif: 'gesteHorsDeSaRangee' }],
    ['une rangée posée sur un flux à un jet', () => g().jetLancer('incantation', 'x'), { motif: 'gesteHorsDeSaRangee' }],
  ] as const)('%s', (_cas, geste, raison) => {
    const avant = g();
    geste();
    expect(g().refus?.raison).toEqual(raison);
    expect(attaqueEnCours(g())).toBe(attaqueEnCours(avant));
    expect(g().battle!.combatants).toBe(avant.battle!.combatants);
  });

  it('la possession refuse à TOUT siège un geste que le flux n’accepte pas : l’annulation d’une opposition au Sort', () => {
    for (const seat of [0, 1, 2]) expect(intentAllowedFor(g(), seat, 'jetAnnuler', ['opposition', 'x']), `siège ${seat}`).toBe(false);
  });
});

describe('Résilience AVANT le jet (LDB 17 l.68) : le dé du flux tombe, puis la réussite est achetée', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); });

  it('flux à plusieurs jets : la rangée du tombant jette et réussit, un Point est dépensé', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    const resilience = H.resilience ?? 0;
    expect(resilience, 'témoin : le héros a de la Résilience').toBeGreaterThan(0);
    const falaise = emptyScene('scene-test', 4, 4);
    falaise.layers[0].height = Array.from({ length: 16 }, (_, i) => (i === 2 ? 4 : 0));
    banc.setState({ battle: null, mode: 'exploration', party: [H], partyPos: { x: 2, y: 0 }, scene: falaise, pendingCascade: null });
    g().franchirLArete({ x: 2, y: 1 }, 'chute');
    g().jetRegler('cascade', 'choix', 'tenter', courante().id);
    g().jetValider('cascade');
    expect(courante(), 'prémisse : la bande de la chute (LDB 15 l.82)').toMatchObject({ kind: 'chute-volontaire' });
    g().jetForcerLaReussite('cascadeEnBande', H.id);
    const rangee = courante().participants!.find((p) => p.id === H.id)!;
    expect(rangee.result, 'le jet de la rangée est tombé').toMatchObject({ success: true });
    expect(g().party.find((c) => c.id === H.id)!.resilience).toBe(resilience - 1);
  });
});

describe('le pilote d’auto-cadence joue le drive d’une étape-jet, chaque geste sur son flux', () => {
  it('attaque en cadence Rapide : le jet d’attaque tombe et se confirme sans geste du joueur', () => {
    banc = ouvrirLeBanc({ cadence: 'rapide' });
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    openAttackCascade(g, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null, weaponUid: H.weapons[0].uid }, 'Attaque', 'action/attaquer');
    expect(attaqueEnCours(g())?.result, 'témoin : le jet d’attaque attend').toBeNull();
    tickCombatAuto(g, banc.setState);
    banc.jusquA((s) => !attaqueEnCours(s), 20);
    expect(attaqueEnCours(g()), 'le jeu d’office a clos l’attaque').toBeNull();
  });
});

describe('la clôture `jetValider(flux)` (#3324) : jugée sur la fenêtre, comme les autres verbes de jet', () => {
  beforeEach(() => { banc = ouvrirLeBanc(); });

  it.each([
    ['un flux inconnu', 'zz-inconnu'],
    ['une bande, que valide sa cascade', 'cascadeEnBande'],
  ] as const)('refuse et dit %s', (_cas, flux) => {
    heroFaceAUnEnnemi(banc, testScene());
    (g().jetValider as (flux: string) => void)(flux);
    expect(g().refus?.raison).toEqual({ motif: 'gesteAbsent' });
  });

  it('avant le jet, la clôture est fermée sans un mot : l’attaque reste en attente', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    openAttackCascade(g, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null, weaponUid: H.weapons[0].uid }, 'Attaque', 'action/attaquer');
    const avant = attaqueEnCours(g());
    g().jetValider('cascade');
    expect(attaqueEnCours(g())).toEqual(avant);
    expect(g().refus).toBeFalsy();
  });

  it('une opposition au Sort qu’une cible n’a pas jetée : la clôture se dit refusée, comme la fenêtre la montre', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    banc.setState({ pendingCastOpposition: { test: { characteristic: 'force-mentale' }, participants: [{ id: H.id, interactive: true, base: 40, target: 40, result: null }] } } as unknown as Partial<Jeu>);
    const avant = g().pendingCastOpposition;
    expect(fermeturesDuFlux(g(), 'opposition').valider).toBe('oppositionsDues');
    g().jetValider('opposition');
    expect(g().refus?.raison).toEqual({ motif: 'jetFerme', fermeture: 'oppositionsDues' });
    expect(g().pendingCastOpposition).toBe(avant);
  });
});
