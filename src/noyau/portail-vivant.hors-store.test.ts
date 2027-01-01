/**
 * Portail vivant (EER 103 l.143) : l’offre au porteur, le Test de Force Mentale, les démons invoqués, l’IA. Trait, manœuvre et
 * démon sont des fixtures de même forme que la donnée, posées au seam des datasets.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { deDeCombat, jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { draineCascade } from './cascade.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { buildAiInput } from './combat/vueIA';
import { chooseEnemyAction } from './monde/ai';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant } from '../engine/types';

const source = { book: 'livre-de-test', page: 1 };
const rien = { kind: 'sequence', etapes: [] };
const ops = (o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const PORTAIL = 'portail-de-test';
const DEMON = 'demon-de-test';

poserLeDataset('creatures', (livre) => [...livre, {
  id: DEMON, type: 'creatures', label: 'Démon de test', titre: null, folder: null, source,
  char: { M: 4, 'capacite-de-combat': 45, 'capacite-de-tir': 35, force: 40, endurance: 40, initiative: 40, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 10, B: 14 },
  traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [],
} as never]);
poserLeDataset('maneuvers', (livre) => [...livre, {
  id: PORTAIL, type: 'maneuvers', label: 'Portail de test', kind: 'hurlement', activation: 'action', coutEnAvantage: 0, ciblage: 'soi', source, rendu: null,
  effects: [{ trigger: 'onHit', on: 'soi', flow: {
    kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'intermediaire' },
    reussite: ops([{ op: 'summon', creature: { id: DEMON }, count: { dice: { n: 1, sides: 10 } }, camp: 'lanceur' }]), echec: rien,
  } }],
} as never]);
poserLeDataset('traits', (livre) => [...livre, { id: PORTAIL, type: 'traits', label: 'Portail de test', desc: 'Texte.', source, grantsManeuvers: [{ id: PORTAIL }] } as never]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const g = () => banc.getState();

/** Les arguments des offres ouvertes à `active`, qui tient le tour. */
const offertes = (active: Combatant) =>
  offresDeLActif({ active, battle: g().battle!, scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, state: g() }).flatMap((o) => (o.gate.ok ? [o.args] : []));
const demons = (de: Combatant) => g().battle!.combatants.filter((c) => c.summon?.byId === de.id);

describe('Portail vivant (EER 103 l.143)', () => {
  function duel(porteur: 'H' | 'E') {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    (porteur === 'H' ? H : E).traits = [{ id: PORTAIL }];
    banc.setState({ battle: { ...g().battle! } });
    return { H, E };
  }
  /** Le héros porteur ouvre le portail : son Test de Force Mentale au d100 `test`, les autres dés à `de`. */
  function ouvrir(test: number, de: number): Combatant {
    const { H } = duel('H');
    g().manoeuvrerSurSoi(PORTAIL);
    deDeCombat(de);
    expect(draineCascade(g, 200, (e) => (e.kind === 'testDeclenche' ? test : undefined))).toContain('testDeclenche');
    return H;
  }

  it('la manœuvre est offerte au porteur seul', () => {
    const { H, E } = duel('H');
    expect(offertes(H).some((a) => a.maneuverId === PORTAIL)).toBe(true);
    H.traits = [];
    expect(offertes(H).some((a) => a.maneuverId === PORTAIL)).toBe(false);
    expect(E.traits?.some((t) => t.id === PORTAIL)).toBeFalsy();
  });

  it.each([1, 10])('Test réussi, 1d10 = %i : autant de démons dans son camp et dans l’ordre du Round, l’Action prise', (n) => {
    const H = ouvrir(1, n);
    expect(demons(H)).toHaveLength(n);
    expect(demons(H).every((d) => d.camp === 'groupe' && g().battle!.order.includes(d.id))).toBe(true);
    expect(g().battle!.acted).toBe(true);
  });

  it('Test raté : aucun démon, l’Action prise', () => {
    const H = ouvrir(99, 5);
    expect(demons(H)).toEqual([]);
    expect(g().battle!.acted).toBe(true);
  });

  it('l’IA qui tient le porteur choisit la manœuvre et la joue', () => {
    const { H, E } = duel('E');
    expect(chooseEnemyAction(buildAiInput(E, g))).toEqual({ kind: 'manoeuvreSurSoi', maneuverId: PORTAIL });
    deDeCombat(1);
    jouerLeTourDeLIA(banc, H.id, E.id);
    draineCascade(g, 10);
    expect(demons(E).map((d) => d.camp)).toEqual(['ennemis']);
  });
});
