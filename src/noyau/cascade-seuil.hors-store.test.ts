/**
 * LA LECTURE EN SEUIL d'un dé d'étape (#1508) : le total contre un INDICE déclaré SUR l'étape. LDB 85 l.98, l.278 ;
 * LDB 47 l.408
 *  - l'égalité SAUVE ;
 *  - le seuil DÉCLARÉ à la porte voyage jusqu'à l'étape (`dieStep`), qui naît NON RÉSOLUE, puis jusqu'à la trace du dé
 *    qu'aucune fenêtre n'a montré.
 */
import { D10_AU_MOINS } from '../engine/traits/dispatch';
import { elanFixe } from '../engine/elan.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { runCascadeImmediate } from './piloteDeCascade';
import { stepReady } from './jetDeLEtape';
import { startCascade } from './cascade';
import { stepInteraction } from './interactionDEtape';
import { lectureDuTotal } from './jetsEnVue';
import { dieStep } from './etapesSansTest';
import { fixtureText } from '../i18n/fixtureText';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { seuilAtteint, type SeuilDeSauvegarde } from '../engine/traits/dispatch';
import type { Combatant } from '../engine/types';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreeDeConsequencePerdue } from '../engine/journal';
import { texteRedige } from '../hote/journal.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const PROTECTION: SeuilDeSauvegarde = { ...D10_AU_MOINS, indice: 6, source: { kind: 'trait', id: 'protection' }, dome: false };
const DOME: SeuilDeSauvegarde = { ...D10_AU_MOINS, indice: 6, source: { kind: 'trait', id: 'protection' }, dome: true };
const DEMONIAQUE: SeuilDeSauvegarde = { ...D10_AU_MOINS, indice: 8, source: { kind: 'trait', id: 'demoniaque' }, dome: false };

describe('le seuil d’un dé d’étape', () => {
  it('TIENT au-dessus de l’Indice, et À l’Indice (LDB 85 l.278 : « supérieur ou égal »)', () => {
    expect([8, 6, 5].map((total) => seuilAtteint(PROTECTION, total))).toEqual([true, true, false]);
    expect([8, 7].map((total) => seuilAtteint(DEMONIAQUE, total))).toEqual([true, false]);
  });

  it('se lit au total, à la graphie unique du seuil, la provenance dite quand une zone octroie le Trait (LDB 47 l.408)', () => {
    expect(lectureDuTotal({ seuil: PROTECTION }, 8)).toBe('8 ≥ Protection (6+)');
    expect(lectureDuTotal({ seuil: PROTECTION }, 5)).toBe('5 < Protection (6+)');
    expect(lectureDuTotal({ seuil: DOME }, 9)).toBe('9 ≥ Protection (6+) du Dôme');
  });
});

describe('le seuil DÉCLARÉ à la porte voyage jusqu’à l’étape', () => {
  it('dieStep porte le seuil sur la déclaration du dé, et l’étape naît NON RÉSOLUE', () => {
    const st = dieStep({
      id: 'sauvegarde-kurt', kind: 'sauvegarde', label: fixtureText('Sauvegarde'),
      spec: { n: 1, sides: 10 }, actorId: 'kurt', seuil: PROTECTION,
    })!;
    expect(st.de?.seuil).toEqual(PROTECTION);
    expect(stepInteraction(st)).toBe('de');
    expect(stepReady(st, banc.getState())).toBe(false);
  });
});

/**
 * F — UNE CONSÉQUENCE JOUÉE EN COMBAT S'ÉCRIT LÀ OÙ LE JOUEUR REGARDE (`battle.log`).
 *
 * Invariant : « Faut partir du fait que personne ne lit le journal » (`docs/campagne-authoring.md`,
 * « Personne ne lit le journal »). Pendant un combat, `state.journal` n'est pas ouvrable : une
 * ligne de dénouement de cascade qui n'atterrit que là « finit en rien ». Le routage est porté par
 * `combatLog.journaliser`, consommé par `cascade.commitStep` (traces, conséquences, tests ratés).
 *
 * Ces contrats mordent sur le GESTE (la vraie séquence, le vrai `commitStep`).
 */
describe('F — le dénouement d’un dé joué EN COMBAT se montre dans le journal de COMBAT', () => {
  const PORTEUR: Combatant = blessuresSurLeProfil({
    id: 'ilyanwe', label: 'Ilyanwe la Voilée', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne',
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  }) as unknown as Combatant;

  /** Étape de sauvegarde telle que la porte la fabrique (`pousserSauvegarde`) : 1d10, seuil
   *  déclaré, porteur nommé — NON résolue, c'est la fenêtre (ici le test) qui jette ou POSE le dé. */
  const sauvegardeStep = () => dieStep({
    id: 'sauvegarde-ilyanwe', kind: cleDeFixture('seuilSpy'), label: fixtureText('Sauvegarde'), icon: 'journal/critique',
    spec: { n: 1, sides: 10 }, actorId: PORTEUR.id, seuil: DOME,
  })!;

  const ADVERSAIRE: Combatant = { ...PORTEUR, id: 'adversaire', label: 'Adversaire', camp: 'ennemis', pos: { x: 5, y: 0 } };

  /** Le combat ouvert contre `ADVERSAIRE`, journal de combat vide. */
  const ouvrirCombat = () => banc.setState({
    battle: {
      combatants: [PORTEUR, ADVERSAIRE], order: [PORTEUR.id, ADVERSAIRE.id], baseOrder: [PORTEUR.id, ADVERSAIRE.id], turn: 0, round: 1,
      action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0,
      movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState,
  });

  /** Ouvre la séquence, POSE (`dePose`) ou LANCE le dé, valide l'étape — le geste de la fenêtre. */
  function jouerSauvegarde(dePose?: number): void {
    startCascade(banc.getState, banc.setState, { title: fixtureText('Sauvegarde'), purpose: 'test', steps: [sauvegardeStep()] });
    if (dePose != null) banc.getState().jetImposerLeResultat('cascadeTirage', dePose, 'sauvegarde-ilyanwe');
    else banc.getState().jetLancer('cascadeTirage', 'sauvegarde-ilyanwe');
    banc.getState().jetValider('cascade');
  }

  const logDeCombat = () => banc.getState().battle?.log ?? [];
  const CONSEQUENCE = entreeDeConsequencePerdue({ libelle: fixtureText('Sauvegarde') }, 'cible');

  beforeEach(() => {
    // L'applier de sauvegarde du combat vit dans `combat/` et RÉ-ENTRE dans le coup suspendu ; ce
    // qu'on mesure ici est le ROUTAGE d'une conséquence de cascade.
    avecLesTables({ appliers: { seuilSpy: () => ({ applique: [CONSEQUENCE] }) } });
    banc.setState({
      battle: null, party: [PORTEUR], journal: [], pendingCascade: null, suspendedCascades: [],
      net: { mode: 'local', mySeat: 0, roomCode: null, seatNames: {}, presence: {}, ownership: {} } as never,
    });
  });

  it('F1 — combat OUVERT : la conséquence est dans `battle.log`, avec son ACTEUR, et PAS dans `state.journal`', () => {
    ouvrirCombat();
    jouerSauvegarde(6);
    expect(logDeCombat()).toContainEqual({ kind: 'information', actorId: PORTEUR.id, entree: { ...CONSEQUENCE, deFixe: true } });
    expect(banc.getState().journal, 'rien ne part au journal d’exploration pendant un combat').toEqual([]);
  });

  it('F1 — HORS combat : la MÊME étape écrit au `journal` (il n’y a pas d’autre surface)', () => {
    jouerSauvegarde(6);
    expect(banc.getState().journal).toContainEqual({ ...CONSEQUENCE, deFixe: true });
    expect(banc.getState().battle).toBeNull();
  });

  it('F1’ — dé NATUREL : aucune mention (marquer à tort serait un mensonge)', () => {
    ouvrirCombat();
    jouerSauvegarde();
    expect(logDeCombat()[0].entree).toEqual(CONSEQUENCE);
  });

  it('dé qu’aucune fenêtre n’a montré : sa trace porte son seuil, que l’hôte lit, avant la conséquence', () => {
    ouvrirCombat();
    runCascadeImmediate(banc.getState, banc.setState, [sauvegardeStep()]);
    const [trace, suite] = logDeCombat().map((l) => l.entree);
    if (trace.sorte !== 'de') throw new Error(`trace du dé attendue, reçu ${trace.sorte}`);
    expect(trace).toEqual({ sorte: 'de', nom: nomDe(PORTEUR), libelle: 'Sauvegarde', roll: trace.roll, total: trace.roll, seuil: DOME });
    expect(texteRedige(trace)).toBe(`Ilyanwe la Voilée — Sauvegarde : dé ${trace.roll}, soit ${trace.roll} ${trace.roll >= 6 ? '≥' : '<'} Protection (6+) du Dôme.`);
    expect(suite).toEqual(CONSEQUENCE);
  });
});
