/**
 * Déclencheur de Frénésie (EERC 024 l.21) : l’offre au porteur, le toucher, le Test de la cible, l’IA. Trait, mutation et
 * manœuvre sont des fixtures de même forme que la donnée, posées au seam des datasets.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { heroFaceAUnEnnemi, reluDans } from './combatDeTest.testkit';
import { deDeCombat, jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { jouerPourLIA } from './piloteDeCascade';
import { draineCascade } from './cascade.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { tientLeTour } from './monde/combatants';
import { testScene } from '../scenes/scene.testkit';
import { attachMutation } from '../engine/corruption';
import { isFrenzied } from '../engine/psychology';
import type { Combatant, Weapon } from '../engine/types';
import { defenseEnCours } from './combat/oppositionDuCoup';

const source = { book: 'livre-de-test', page: 1 };
const rien = { kind: 'sequence', etapes: [] };
const ops = (o: object[]) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } });
const TOUCHER = 'toucher-de-test';
const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 7 }, range: 60, qualities: [] };
const MUTATION = {
  id: 'declencheur-de-test', type: 'mutations', label: 'Déclencheur de test', desc: 'Texte.', kind: 'physique', source,
  passive: [{ op: 'grantTrait', trait: { id: TOUCHER } }],
} as never;

poserLeDataset('maneuvers', (livre) => [...livre, {
  id: TOUCHER, type: 'maneuvers', label: 'Toucher de test', kind: 'etreinte', activation: 'action', coutEnAvantage: 0, stat: 'capacite-de-combat',
  defense: 'auto', ciblage: 'melee', source, rendu: null,
  effects: [{ trigger: 'onHit', on: 'victime', flow: {
    kind: 'test', test: { characteristic: 'force-mentale', difficulty: 'difficile' },
    reussite: rien, echec: ops([{ op: 'beginPsych', psychType: { id: 'frenesie' } }]),
  } }],
} as never]);
poserLeDataset('traits', (livre) => [...livre, { id: TOUCHER, type: 'traits', label: 'Toucher de test', desc: 'Texte.', source, grantsManeuvers: [{ id: TOUCHER }] } as never]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const g = () => banc.getState();

/** Les arguments des offres ouvertes à `active`, qui tient le tour. */
const offertes = (active: Combatant) =>
  offresDeLActif({ active, battle: g().battle!, scene: g().scene, netMode: g().net.mode, gameTime: g().gameTime, state: g() }).flatMap((o) => (o.gate.ok ? [o.args] : []));

describe('Déclencheur de Frénésie (EERC 024 l.21)', () => {
  /** Les Blessures perdues, contre le maximum : le Bonus de Force de la Frénésie relève les deux. LDB 21 l.33 */
  const perdues = (c: Combatant) => c.wounds.max - c.wounds.current;
  function duel(porteur: 'H' | 'E') {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const P = porteur === 'H' ? H : E;
    P.traits = [];
    attachMutation(P, MUTATION, [], g().catalogue);
    banc.setState({ battle: { ...g().battle! } });
    return { H, E };
  }
  /** Le héros porteur touche l'ennemi au contact au d100 `toucher` ; tous les dés de l'ennemi à `de`. */
  function toucher(toucherAu: number, de: number) {
    const { H, E } = duel('H');
    const avant = perdues(E);
    g().armerLAttaque(TOUCHER);
    cliquerSurLeCombattant(banc.getState, E.id);
    deDeCombat(de);
    expect(draineCascade(g, 200, (e) => (e.kind === 'manoeuvre' ? toucherAu : undefined))).toContain('manoeuvre');
    const cible = reluDans(g, E);
    return { frenetique: isFrenzied(cible), perdues: perdues(cible) - avant, acted: g().battle!.acted, porteurFrenetique: isFrenzied(reluDans(g, H)) };
  }

  it('la mutation offre la manœuvre à son porteur', () => {
    const { H } = duel('H');
    expect(offertes(H).some((a) => a.attackId === TOUCHER)).toBe(true);
  });

  it('touchée, la cible qui rate son Test entre en Frénésie sans perdre de Blessure, l’Action prise', () => {
    expect(toucher(1, 99)).toEqual({ frenetique: true, perdues: 0, acted: true, porteurFrenetique: false });
  });

  it('le toucher manqué : ni Test ni Frénésie', () => {
    expect(toucher(99, 1)).toEqual({ frenetique: false, perdues: 0, acted: true, porteurFrenetique: false });
  });

  /** L'adversaire porteur touche le héros, dont la défense est perdue et le Test de Force Mentale tombe à `test`. */
  it.each([[1, false], [99, true]])('l’adversaire porteur touche le héros : Test à %i, Frénésie = %s, aucune Blessure', (test, frenetique) => {
    const { H, E } = duel('E');
    const avant = perdues(H);
    const b = g().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(E.id), acted: false, action: null, movementUsed: 0 } });
    deDeCombat(1);
    jouerPourLIA(g, E.id, (a) => { a.armerLAttaque(TOUCHER); a.cliquerLaCase({ ...H.pos! }, H.id, { confirm: true }); });
    const joues = draineCascade(g, 200, (e) => (e.kind === 'defenseDeManoeuvre' ? 99 : e.kind === 'testDeclenche' ? test : undefined));
    expect(joues.slice(-2)).toEqual(['defenseDeManoeuvre', 'testDeclenche']);
    expect(isFrenzied(reluDans(g, H))).toBe(frenetique);
    expect(perdues(reluDans(g, H))).toBe(avant);
    expect(tientLeTour(g().battle, H.id)).toBe(false);
  });

  it.each([['calme, que la Frénésie rendrait plus fort', false], ['déjà en Frénésie', true]])('sa cible %s, l’IA porteuse la frappe de son arme (LDB 21 l.33)', (_cas, frenetique) => {
    const { H, E } = duel('E');
    if (frenetique) H.psychState = [{ type: 'frenesie' }] as never;
    expect(isFrenzied(H)).toBe(frenetique);
    jouerLeTourDeLIA(banc, H.id, E.id);
    expect(defenseEnCours(g())?.attackerId, 'sa frappe attend la défense du héros').toBe(E.id);
    expect(g().pendingCascade?.participants.some((p) => p.kind === 'defenseDeManoeuvre') ?? false).toBe(false);
  });

  it('hors de contact, l’IA porteuse tire de son arc sans jouer le toucher', () => {
    const { H, E } = duel('E');
    E.pos = { x: H.pos!.x + 4, y: H.pos!.y };
    E.weapons = [ARC];
    const cascades = new Set<string>();
    let acted = false;
    const fin = banc.subscribe((etat) => {
      for (const p of etat.pendingCascade?.participants ?? []) cascades.add(p.kind);
      if (tientLeTour(etat.battle, E.id) && etat.battle.acted) acted = true;
    });
    deDeCombat(1);
    try { jouerLeTourDeLIA(banc, H.id, E.id); } finally { fin(); }
    expect(cascades.has('defenseDeManoeuvre')).toBe(false);
    expect(acted || defenseEnCours(g())?.attackerId === E.id, 'l’arc a tiré').toBe(true);
    expect(g().battle!.log.some((e) => JSON.stringify(e).includes(TOUCHER)), 'aucun toucher au journal').toBe(false);
  });
});
