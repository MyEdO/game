/**
 * #1273 — « Tout résoudre » (`jetLancer('cascade')` sans rangée) sur une bande PARTAGÉE (`groupOwner`), en coop : chaque
 * siège, l'hôte compris, ne résout que les rangées des personnages qu'il contrôle (arbitrage du 2026-11-29, #5287). « Continuer »
 * (`jetValider('cascade')`) ne fait rien avancer tant qu'une rangée attend son jet (`stepReady`) ; la fenêtre affichée au siège
 * dit la même chose (`fermeturesDeLaFenetre`). Chemin complet : `appliquerLIntentionDUnSiege`, comme l'hôte le joue.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { initialNet, type BattleState } from './etat';
import { initialFields } from './stateFields';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { startCascade } from './cascade';
import { approachFearTrigger } from './combat/tourPilote';
import { seedBattleRng } from './battleRng';
import { tickCombatAuto, TOUT_RESOUDRE } from './combatAuto';
import { setCadence } from '../engine/cadence';
import { cleDuGeste } from './modalArbiter';
import { fermeturesDeLaFenetre, fermeturesDuFlux } from './verbesOuverts';
import { testScene } from '../scenes/test-fixture';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import { fixtureText } from '../i18n/fixtureText';
import { cleDeFixture } from './noyau.testkit';
import { TESTE_DE_TEST } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { applyOps } from '../engine/ops';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (id: string, pos: { x: number; y: number }): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp: 'groupe', characteristics: { ...CHARS }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons: [], advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(12), resolve: 0, fortune: 0,
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);

/** Table coop : `h1` au siège 0 (l'hôte), `h2` au siège 1 (l'invité) ; `net` surcharge le réseau (solo). */
function installerLaTable(net: Record<string, unknown> = { mode: 'hote', mySeat: 0, ownership: { h1: 0, h2: 1 }, slots: [0, 1, 0, 0] }) {
  seedBattleRng(11);
  const h1 = mk('h1', { x: 0, y: 0 });
  const h2 = mk('h2', { x: 3, y: 3 });
  const battle = {
    combatants: [h1, h2], order: ['h1', 'h2'], baseOrder: ['h1', 'h2'], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, loadoutSwapped: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    ...initialFields(), battle, mode: 'battle', scene: testScene(), party: [h1, h2],
    net: { ...initialNet(), gmSeat: undefined, seatNames: { 0: 'Hôte', 1: 'Invité' }, ...net },
  });
  return battle;
}

function table(net?: Record<string, unknown>) {
  installerLaTable(net);
  const row = (id: string): BatchParticipant => ({ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id, interactive: true, base: 50, target: 50, result: null });
  const bande: CascadeStep = { id: 'bande', kind: cleDeFixture('bande-partagee'), label: fixtureText('Bande'), aggregate: 'none', participants: [row('h1'), row('h2')], result: null, groupOwner: true };
  // Un choix suit la bande : « Tout résoudre » ne s'offre que s'il reste plus d'une étape, et s'arrête sur ce choix.
  const suite: CascadeStep = { id: 'suite', kind: cleDeFixture('bande-partagee'), label: fixtureText('Suite'), actorId: 'h1', options: [{ key: 'a', label: fixtureText('A') }] };
  startCascade(banc.getState, banc.setState, { title: fixtureText('Bande'), purpose: 'test', steps: [bande, suite] });
}

const resultatDe = (id: string) => banc.getState().pendingCascade?.participants[0].participants!.find((r) => r.id === id)!.result;
const intention = (siege: number, action: string, args: unknown[]) => appliquerLIntentionDUnSiege(banc.getState, siege, action, args);
const toutResoudreAuSiege = (siege: number) => {
  banc.setState({ net: { ...banc.getState().net, mySeat: siege } });
  return fermeturesDeLaFenetre(banc.getState()).get(cleDuGeste(TOUT_RESOUDRE));
};

describe('#1273 — « Tout résoudre » d’une bande partagée : chacun les siens, l’hôte compris', () => {
  it('l’invité ne résout que SA rangée, puis « Continuer » ne fait rien avancer tant que celle de l’hôte attend', () => {
    table();
    expect(intention(1, 'jetLancer', ['cascade'])).toBe('appliquee');
    expect(resultatDe('h2'), 'la rangée de l’invité').toBeTruthy();
    expect(resultatDe('h1'), 'l’invité résolvait la rangée de l’hôte').toBeNull();
    expect(banc.getState().pendingCascade!.cursor, 'la bande reste ouverte').toBe(0);
    expect(toutResoudreAuSiege(1), 'l’invité n’a plus rien à résoudre').toBe('jetLance');
    expect(toutResoudreAuSiege(0), 'l’hôte garde « Tout résoudre »').toBeNull();
    banc.setState({ net: { ...banc.getState().net, mySeat: 0 } });
    expect(fermeturesDuFlux(banc.getState(), 'cascade').valider, '« Continuer » affiché fermé').toBe('jetNonLance');
    intention(1, 'jetValider', ['cascade']);
    expect(banc.getState().pendingCascade!.cursor, '« Continuer » avançait par-dessus la rangée de l’hôte').toBe(0);
    expect(resultatDe('h1')).toBeNull();
    const deDeLInvite = resultatDe('h2');
    expect(intention(0, 'jetLancer', ['cascade'])).toBe('appliquee');
    expect([!!resultatDe('h1'), banc.getState().pendingCascade!.cursor], 'l’hôte résout la rangée restante, l’invité peut encore pactiser').toEqual([true, 0]);
    intention(1, 'jetValider', ['cascade']);
    expect(banc.getState().pendingCascade!.cursor, 'l’invité y renonce').toBe(1);
    expect(resultatDe('h2'), 'le dé de l’invité est gardé').toEqual(deDeLInvite);
  });

  it('sur la bande de Peur à l’approche, le siège invité joue sa rangée puis la bande complète s’applique quand chacun a renoncé', () => {
    const battle = installerLaTable();
    const source: Combatant = { ...mk('spectre', { x: 4, y: 4 }), camp: 'ennemis' };
    const craintifs = battle.combatants.map((c): Combatant => ({
      ...c,
      psychState: [{ type: 'peur', sourceId: source.id, indice: 2, calmeDR: 0 }],
    }));
    banc.setState({ battle: { ...battle, combatants: [...craintifs, source] }, party: craintifs });
    approachFearTrigger(banc.getState, banc.setState, source, { x: 9, y: 9 });

    expect(toutResoudreAuSiege(1), 'la bande seule ne s’offre pas à « Tout résoudre »').toBe('nonOffert');
    expect(intention(1, 'jetLancer', ['cascade'])).toBe('appliquee');
    expect(resultatDe('h1')).toBeNull();
    expect(resultatDe('h2')).toBeTruthy();
    intention(0, 'jetLancer', ['cascadeEnBande', 'h1']);

    const dejaLances = [resultatDe('h1'), resultatDe('h2')];
    expect(dejaLances.every(Boolean)).toBe(true);
    expect(intention(1, 'jetLancer', ['cascade'])).toBe('appliquee');
    expect([resultatDe('h1'), resultatDe('h2')]).toEqual(dejaLances);
    expect(banc.getState().pendingCascade?.cursor).toBe(0);
    intention(0, 'jetValider', ['cascade']);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('l’hôte ne résout que SA rangée : la bande attend celle de l’invité', () => {
    table();
    expect(intention(0, 'jetLancer', ['cascade'])).toBe('appliquee');
    expect(resultatDe('h1'), 'la rangée de l’hôte').toBeTruthy();
    expect(resultatDe('h2'), 'l’hôte résolvait la rangée de l’invité').toBeNull();
    expect(banc.getState().pendingCascade!.cursor, 'la bande reste ouverte').toBe(0);
  });

  it('l’hôte en Rapide joue SA rangée, puis se tait tant que l’invité doit la sienne', () => {
    setCadence('rapide');
    table();
    tickCombatAuto(banc.getState, banc.setState);
    expect([!!resultatDe('h1'), !!resultatDe('h2')]).toEqual([true, false]);
    const enAttente = banc.getState();
    tickCombatAuto(banc.getState, banc.setState);
    expect(banc.getState(), 'rien ne s’écrit : aucun tick ne se replanifie').toBe(enAttente);
  });

  describe('#1055 — les influences dues retiennent la clôture', () => {
    const echec = { roll: 90, target: 50, sl: drFixe(-4), success: verdictFixe(false) };
    const reussite = { roll: 20, target: 50, sl: drFixe(3), success: verdictFixe(true) };
    /** La bande jetée, `h2` (l'invité) et `h1` (l'hôte) avec `chance` Points de Chance chacun. */
    const bandeJetee = (chance: { h1: number; h2: number }, jet = echec) => {
      table();
      const s = banc.getState();
      const pc = s.pendingCascade!;
      banc.setState({
        party: s.party.map((h) => ({ ...h, fortune: chance[h.id as 'h1' | 'h2'] })),
        battle: { ...s.battle!, combatants: s.battle!.combatants.map((h) => ({ ...h, fortune: chance[h.id as 'h1' | 'h2'] })) },
        pendingCascade: { ...pc, participants: pc.participants.map((st, i) => (i ? st : { ...st, participants: st.participants!.map((r) => ({ ...r, result: jet })) })) },
      });
    };
    /** La bande sans la rangée de `id`. */
    const sansLaRangee = (id: string) => {
      const pc = banc.getState().pendingCascade!;
      return { ...pc, participants: pc.participants.map((st, i) => (i ? st : { ...st, participants: st.participants!.filter((r) => r.id !== id) })) };
    };
    const curseur = () => banc.getState().pendingCascade!.cursor;
    const renoncements = () => banc.getState().pendingCascade!.participants[0].participants!.map((r) => r.renoncements ?? []);
    const VALIDER: [string, unknown[]][] = [['jetValider', ['cascade']], ['jetLancer', ['cascade']]];

    it.each(VALIDER)('%s : l’hôte renonce pour lui, l’invité garde sa relance, puis son geste ferme', (verbe, args) => {
      bandeJetee({ h1: 1, h2: 1 });
      intention(0, verbe, args);
      expect([curseur(), renoncements()]).toEqual([0, [['h1'], []]]);
      intention(0, verbe, args);
      expect([curseur(), banc.getState().refus?.raison]).toEqual([0, { motif: 'jetFerme', fermeture: 'influencesDues' }]);
      expect(intention(1, 'jetRelancer', ['cascadeEnBande', 'h2'])).toBe('appliquee');
      expect(banc.getState().pendingCascade!.participants[0].participants![1].rerolled).toBe(true);
      intention(1, verbe, args);
      expect(curseur()).toBe(1);
    });

    it('plus rien à dépenser chez l’invité : l’hôte ferme d’un geste', () => {
      bandeJetee({ h1: 1, h2: 0 }, reussite);
      intention(0, 'jetValider', ['cascade']);
      expect(curseur()).toBe(1);
    });

    it('le lanceur dont le Sort peut faire relancer l’autre la retient, puis y renonce', () => {
      bandeJetee({ h1: 1, h2: 0 }, reussite);
      const lu = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
      banc.setState({ pendingCascade: sansLaRangee('h1') });
      applyOps(lu('h2'), [{ op: 'relanceImposee' } as GameOp], { idNeuf: idsDeTest, auteurId: 'h1', caster: lu('h1'), catalogue: banc.getState().catalogue, label: 'sort de fixture', source: { kind: 'sort', id: 'alerte' }, sourceSpell: { spellId: 'alerte', casterId: 'h1' }, defaultDurationRounds: 5 } as never);
      intention(1, 'jetValider', ['cascade']);
      expect([curseur(), renoncements()]).toEqual([0, [[]]]);
      intention(0, 'jetValider', ['cascade']);
      expect(curseur()).toBe(1);
    });

    it('la cadence de l’hôte se tait tant que l’invité n’a pas renoncé, et ferme après lui', () => {
      bandeJetee({ h1: 0, h2: 1 });
      setCadence('rapide');
      tickCombatAuto(banc.getState, banc.setState);
      const enAttente = banc.getState();
      tickCombatAuto(banc.getState, banc.setState);
      expect([banc.getState() === enAttente, curseur()], 'aucun tick ne se replanifie').toEqual([true, 0]);
      setCadence('manuel');
      intention(1, 'jetValider', ['cascade']);
      expect(curseur()).toBe(1);
    });
  });

  it('hors coop, le joueur seul résout toute la bande', () => {
    table({ mode: 'local', mySeat: 0, ownership: {}, slots: [0, 0, 0, 0] });
    banc.getState().jetLancer('cascade');
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
  });
});
