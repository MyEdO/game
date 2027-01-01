/**
 * #1050 — chemin COMPLET des gestes remis en surface : allowlist (`verbesDInvite`) → possession
 * (`intentAllowedFor`) → action jouée AU NOM du siège (`withActingSeat`) → EFFET dans l'état. Le
 * défaut gardé n'est PAS un refus : hors allowlist, `transmettreLesIntentions` n'enrobe pas l'action, l'invité la
 * joue sur SON état local, et le snapshot suivant de l'hôte l'efface — sans message ni journal.
 *
 * Quatre familles, une par cause :
 *  - opposition de cible (`jetDeciderLIssue('cascadeEnBande', 'reussite')`/`jetValider('cascade')`) ;
 *  - hotbar (`armerLAttaque`, offre `attaque`) : rendue dès `controlsCombatant`, clic invité = no-op silencieux ;
 *  - Tir rapide (`debutDuRound.viser`/`declencherLeTirPreventif`, Talent « Tir rapide ») : pendant la pause de début
 *    de Round il n'y a AUCUN combattant actif, donc le repli universel rendait l'hôte ;
 *  - Résistance (Menace) d'une étape de cascade (`jetDeciderLIssue('cascade', 'reussite')`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet } from './etat';
import { type BattleState } from './etatDeBataille';
import { initialFields } from './stateFields';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { seedBattleRng } from './battleRng';
import { bonus } from '../engine/characteristics';
import type { Combatant, Weapon } from '../engine/types';
import { cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import { applyOups } from './combat/oups';
import { fixtureText } from '../i18n/fixtureText';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { drFixe } from '../engine/tests.testkit';
import { oppositionEnCours, rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const NET0 = initialNet();
const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 55, force: 35, endurance: 43, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 };
const ARM = () => ({ tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 });
const BOW = (uid: string): Weapon =>
  ({ uid, name: 'Arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [] } as unknown as Weapon);

const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, characteristics: { ...CHARS }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons: [BOW(`w-${id}`)], loaded: true, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(14),
     resolve: 2, fortune: 2, resilience: 1, armour: ARM(), movement: 4, ...over }) as unknown as Combatant);

/** Scène plate 10×8 (sol) : Ligne de Vue dégagée pour le Tir rapide. */
const SCENE = () =>
  ({ ambiance: 'exterieur', dimensions: { w: 10, h: 8 }, layers: [{ z: 0, tiles: Array(80).fill('sol') }], entities: [] }) as never;

/**
 * Arène coop : `h2` (siège 1) est le TIREUR / la cible du Sort ; `h3` (siège 2) est un tiers ; `e1` est
 * l'ennemi (aucun siège MJ : le camp ennemi est à l'IA). `turn = -1` = pause de début de Round.
 */
function setup(net: Record<string, unknown> = {}, turn = 0) {
  seedBattleRng(7);
  const h2 = mk('h2', 'groupe', { x: 0, y: 0 }, { talents: [{ talentId: 'tir-rapide', times: 1 }, { talentId: 'resistance', spec: 'magie', times: 1 }] as never });
  const h3 = mk('h3', 'groupe', { x: 0, y: 4 });
  const e1 = mk('e1', 'ennemis', { x: 3, y: 0 });
  const battle: BattleState = {
    combatants: [h2, h3, e1], order: ['h2', 'h3', 'e1'], baseOrder: ['h2', 'h3', 'e1'],
    turn, round: 2, action: null, selectedSpellId: null, selectedAttack: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, loadoutSwapped: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    ...initialFields(), battle, mode: 'battle', screen: 'campaign', scene: SCENE(), party: [h2, h3], gameTime: 0,
    net: { ...NET0, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { h2: 1, h3: 2 },
           slots: [1, 2, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité A', 2: 'Invité B' }, ...net },
  });
  return { h2, h3, e1 };
}

/** L'intention d'un siège, appliquée chez l'hôte par la fonction du noyau qu'appelle le salon (`hote/coop/salon.ts`). */
const applyIntent = (seat: number, action: string, args: unknown[] = []) => appliquerLIntentionDUnSiege(banc.getState, seat, action, args);

describe('#1050 — opposition à un Sort ennemi : la cible invitée résiste et applique', () => {
  it('seul le siège de la cible décide son issue (DR = Bonus d’Endurance) et ferme son Test', () => {
    setup();
    validerLeSortOppose(banc, 'e1', 'h2', { cast: true, roll: 30, target: 70, sl: drFixe(6), isCritical: false, isFumble: false });
    const decider = ['cascadeEnBande', 'reussite', 'h2'];
    expect([applyIntent(2, 'jetDeciderLIssue', decider), applyIntent(0, 'jetDeciderLIssue', decider)]).toEqual(['refusee', 'refusee']);
    expect(rangeeOpposee(banc.getState(), 'h2').result).toBeNull();
    expect(applyIntent(1, 'jetDeciderLIssue', decider)).toBe('appliquee');
    expect(rangeeOpposee(banc.getState(), 'h2').result).toMatchObject({ success: true, sl: bonus(43) });
    expect(applyIntent(1, 'jetValider', ['cascade'])).toBe('appliquee');
    expect(oppositionEnCours(banc.getState())).toBeUndefined();
  });
});

describe('#1050 — hotbar : le geste de l’invité sur SON héros actif atteint l’hôte', () => {
  it('l’offre `attaque` : le siège du combattant ACTIF arme son attaque ; un tiers est refusé', () => {
    setup(); // tour de `h2` (siège 1)
    expect(applyIntent(2, 'armerLAttaque', ['arme']), 'un tiers pilotait le tour d’autrui').toBe('refusee');
    expect(applyIntent(0, 'armerLAttaque', ['arme']), 'l’hôte ne possède pas le combattant actif').toBe('refusee');
    expect(banc.getState().battle!.selectedAttack).toBeNull();
    expect(applyIntent(1, 'armerLAttaque', ['arme'])).toBe('appliquee');
    expect(banc.getState().battle!.selectedAttack, 'le geste s’exécutait chez l’invité puis mourait au snapshot').toBe('arme');
  });

  it('NON-RÉGRESSION SOLO : le joueur arme son attaque hors coop', () => {
    setup({ mode: 'local', mySeat: 0, ownership: {}, slots: [0, 0, 0, 0] });
    banc.getState().armerLAttaque('arme');
    expect(banc.getState().battle!.selectedAttack).toBe('arme');
  });
});

describe('#1050 — Tir rapide (Talent) : l’invité se déclare à la pause de Round et vise à son rang', () => {
  const pause = () => {
    setup({}, -1);
    banc.setState({ pendingRoundStart: { round: 2 } as never });
  };

  const viser = (siege: number, valeur: string | null) => applyIntent(siege, 'fenetreChoisir', ['debutDuRound', 'viser', valeur]);
  const lancer = () => { for (const siege of [0, 1, 2]) applyIntent(siege, 'fenetreValider', ['debutDuRound']); };
  const participants = () => banc.getState().battle!.tirsRapides?.map((x) => x.id) ?? [];

  it('roundStart.viser : le siège du TIREUR le déclare et le rétracte ; l’hôte (que le repli désignait) est refusé', () => {
    pause();
    expect(viser(2, 'h2'), 'un tiers déclarait le tireur d’autrui').toBe('refusee');
    expect(viser(0, 'h2'), 'sans route, le repli rendait l’hôte (aucun actif en pause)').toBe('refusee');
    expect(participants()).toEqual([]);
    expect(viser(1, 'h2')).toBe('appliquee');
    expect([participants(), banc.getState().preemptAiming, attaqueEnCours(banc.getState())]).toEqual([['h2'], null, null]);
    expect(viser(1, 'h2')).toBe('appliquee');
    expect(participants()).toEqual([]);
  });

  it('le rang venu, le TIREUR seul prend sa cible au clic-token', () => {
    pause();
    viser(1, 'h2');
    lancer();
    expect(banc.getState().preemptAiming).toBe('h2');
    expect(applyIntent(2, 'cliquerLaCase', [{ x: 3, y: 0 }, 'e1']), 'un tiers déclenchait le Tir rapide d’autrui').toBe('refusee');
    applyIntent(1, 'fenetreValider', ['debutDuRound']);
    expect([banc.getState().preemptAiming, participants()], 'le Round attend la cible').toEqual(['h2', ['h2']]);
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(applyIntent(1, 'cliquerLaCase', [{ x: 3, y: 0 }, 'e1'])).toBe('appliquee');
    expect(attaqueEnCours(banc.getState()), 'le tir hors de l’ordre d’Initiative').toMatchObject({ attackerId: 'h2', targetId: 'e1', interrupt: true });
  });

  it('le rang venu, le TIREUR seul renonce', () => {
    pause();
    viser(1, 'h2');
    lancer();
    expect([viser(0, null), viser(2, null)]).toEqual(['refusee', 'refusee']);
    expect(viser(1, null)).toBe('appliquee');
    const s = banc.getState();
    expect([s.preemptAiming, s.pendingRoundStart, s.battle!.tirsRapides, s.battle!.order[s.battle!.turn], s.battle!.acted]).toEqual([null, null, undefined, 'h2', false]);
  });

  it('declencherLeTirPreventif est la machinerie du clic (#3370) : hors allowlist, même pour le tireur', () => {
    pause();
    for (const seat of [0, 1, 2]) expect(applyIntent(seat, 'declencherLeTirPreventif', ['h2', 'e1']), `siège ${seat}`).toBe('hors-allowlist');
    expect(attaqueEnCours(banc.getState())).toBeNull();
  });

  it('hors pause de Round, le geste n’appartient à personne (la fenêtre n’existe pas)', () => {
    setup(); // aucun `pendingRoundStart`
    for (const seat of [0, 1, 2]) expect(applyIntent(seat, 'fenetreChoisir', ['debutDuRound', 'viser', 'h2']), `siège ${seat}`).toBe('refusee');
  });

  it('NON-RÉGRESSION SOLO : le joueur arme et tire son Tir rapide hors coop', () => {
    setup({ mode: 'local', mySeat: 0, ownership: {}, slots: [0, 0, 0, 0] }, -1);
    banc.setState({ pendingRoundStart: { round: 2 } as never });
    banc.getState().fenetreChoisir('debutDuRound', 'viser', 'h2');
    banc.getState().fenetreValider('debutDuRound');
    expect(banc.getState().preemptAiming).toBe('h2');
    cliquerSurLeCombattant(banc.getState, 'e1');
    expect(attaqueEnCours(banc.getState())?.interrupt).toBe(true);
  });
});

describe('#1050 — Résistance (Menace) d’une étape de cascade : routée sur l’acteur de l’étape', () => {
  /** Étape de GROUPE (`groupOwner` → owner de modale '*') portant l'acteur `h2` et un tag `menace`. */
  const cascadeMenace = () => {
    setup();
    banc.setState({
      pendingCascade: cascadeDeTest([
        { difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: 'st0', kind: 'maladieDeFinDeCombat', actorId: 'h2', groupOwner: true, menace: 'magie', label: fixtureText('Menace'), target: 40, rollLabel: 'Résistance' },
      ]),
    });
  };

  it('jetDeciderLIssue@cascade : le siège de l’acteur de l’étape agit ; la fenêtre partagée n’ouvre PAS le geste à tous', () => {
    cascadeMenace();
    expect(applyIntent(2, 'jetDeciderLIssue', ['cascade', 'reussite', 'st0']), 'étape partagée : un tiers brûlait la Résistance d’autrui').toBe('refusee');
    expect(applyIntent(0, 'jetDeciderLIssue', ['cascade', 'reussite', 'st0'])).toBe('refusee');
    expect(banc.getState().pendingCascade!.participants[0].result).toBeUndefined();
    expect(applyIntent(1, 'jetDeciderLIssue', ['cascade', 'reussite', 'st0'])).toBe('appliquee');
    const step = banc.getState().pendingCascade!.participants[0];
    expect(step.result!.success).toBe(true);
    expect(step.result!.sl, 'DR imposé = Bonus d’Endurance').toBe(bonus(43));
  });

  it('étape INCONNUE (fermée) : personne ne joue le verbe', () => {
    cascadeMenace();
    for (const seat of [0, 1, 2]) expect(applyIntent(seat, 'jetDeciderLIssue', ['cascade', 'reussite', 'inexistante']), `siège ${seat}`).toBe('refusee');
  });
});

describe('#3327 — Maladresse et dé d’étape : leurs verbes de jet se jouent au siège de la fenêtre de l’étape', () => {
  it('la Maladresse d’un ennemi que le siège du MJ tient se tire et s’applique à ce siège, jamais chez un invité', () => {
    const { e1 } = setup({ gmSeat: 0 });
    applyOups(banc.getState, banc.setState, e1, e1.weapons[0], { tableau: 'oups', jetDuTest: 33 });
    const st = () => banc.getState().pendingCascade!.participants[0];
    expect(st().table, 'le siège du MJ tient ce dé').toEqual({ tableId: 'oups' });
    expect(applyIntent(1, 'jetLancer', ['cascadeTirage']), 'un invité tirait la Maladresse de l’ennemi').toBe('refusee');
    expect(st().table!.result).toBeUndefined();
    expect(applyIntent(0, 'jetLancer', ['cascadeTirage'])).toBe('appliquee');
    expect(st().table!.result).toBeTruthy();
    expect(applyIntent(1, 'jetValider', ['cascade'])).toBe('refusee');
    expect(applyIntent(0, 'jetValider', ['cascade'])).toBe('appliquee');
    expect(banc.getState().pendingCascade, 'la Maladresse appliquée clôt l’étape').toBeNull();
    expect(banc.getState().battle!.log[0].entree, 'les Oups ! tirés sont écrits au journal de combat').toMatchObject({ sorte: 'donnee', cible: { category: 'oups' }, detail: { nature: 'maladresse' } });
  });

  it('jetLancer@cascadeTirage et jetImposerLeResultat@cascadeTirage : le dé de l’étape d’un héros se joue à SON siège', () => {
    setup();
    banc.setState({ pendingCascade: cascadeDeTest([{ id: 'd0', kind: 'testDeclenche', actorId: 'h2', de: { spec: { n: 1, sides: 10 } } }]) });
    expect(applyIntent(2, 'jetLancer', ['cascadeTirage', 'd0']), 'un tiers tirait le dé du héros d’autrui').toBe('refusee');
    expect(applyIntent(0, 'jetImposerLeResultat', ['cascadeTirage', 3, 'd0'])).toBe('refusee');
    expect(banc.getState().pendingCascade!.participants[0].de!.result).toBeUndefined();
    expect(applyIntent(1, 'jetLancer', ['cascadeTirage', 'd0'])).toBe('appliquee');
    expect(banc.getState().pendingCascade!.participants[0].de!.result).toBeTruthy();
  });
});
