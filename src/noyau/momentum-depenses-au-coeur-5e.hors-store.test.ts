/**
 * Les dépenses du Momentum sous le cœur `5e` (#6163), joué sous le jeu des tests 5e (`JEU_DE_TEST_5E`), depuis le CRB :
 * une seule attaque achetée par Turn (CRB 037 l.21), le Désengagement (CRB 035 l.47-51), la Fuite (CRB 035 l.57) et
 * le Momentum transmis par Commandement (CRB 037 l.29).
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { elanDe, poserLElan } from '../engine/elan';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { heroDuDuel, ouvrirLeCombat } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { stacks, COND } from '../engine/conditions';
import { availableAttacks } from './combatManeuvers';
import { advanceTurn, resolveFreeAttacks } from './combatFlow';
import { testValue } from '../engine/skills';
import { offresDeLActif } from './actionRegistry';
import type { Combatant } from '../engine/types';

const CAT_5E = catalogueDuJeu5e();

describe('Dépenses du Momentum au cœur 5e', () => {
  let banc: Banc;
  const vif = (c: Combatant): Combatant => banc.getState().battle!.combatants.find((x) => x.id === c.id)!;
  /** Le combat de la scène de fixture sous le cœur 5e : le groupe `party` et les `n` premiers ennemis, les autres retirés
   *  de la rencontre et de leur bande, le tour au premier héros, chacun à sa case. */
  function combat(party: Combatant[], n: number): { H: Combatant[]; E: Combatant[] } {
    banc = ouvrirLeBanc({ catalogue: CAT_5E });
    banc.getState().ensemencerLeTirage(3);
    ouvrirLeCombat(banc, testScene(), party, 'enc-mutants');
    const b = banc.getState().battle!;
    const H = b.combatants.filter((c) => c.kind === 'heros');
    const E = b.combatants.filter((c) => c.kind === 'ennemi').slice(0, n);
    const restent = new Set([...H, ...E].map((c) => c.id));
    H.forEach((h, i) => { h.pos = { x: 10, y: 10 + 2 * i }; h.engagedWith = []; });
    E.forEach((e, i) => { e.pos = { x: 11, y: 9 + 2 * i }; e.engagedWith = []; });
    const bandes = Object.fromEntries(Object.entries(b.bandes ?? {}).map(([camp, bande]) => [camp, { ...bande, effectif: bande!.effectif.filter((id) => restent.has(id)) }]));
    const order = b.order.filter((id) => restent.has(id));
    banc.setState({ battle: { ...b, combatants: [...H, ...E], order, bandes, turn: order.indexOf(H[0].id), action: null, acted: false, movementUsed: 0, movedPreAction: false } });
    return { H, E };
  }
  /** Le fuyard se défend de la frappe d'un créneau : sa fenêtre de Défense, jetée puis validée. */
  function seDefendre(): void {
    const p = banc.getState().pendingCascade!;
    expect(p.participants[p.cursor]?.jet, 'la fenêtre de Défense du fuyard').toBe('defense');
    banc.getState().jetLancer('defense');
    banc.getState().jetValider('defense');
  }
  /** La cascade menée à son terme par son pilote canonique (`draineCascade`). */
  function jouerLaCascade(): void {
    draineCascade(banc.getState, 30);
    expect(banc.getState().pendingCascade, 'la cascade est close').toBeNull();
  }
  /** `h` Engagé avec chacun de `E`, puis le menu de Désengagement ouvert (`rompreLEngagement`). */
  function desengager(h: Combatant, E: Combatant[]): void {
    h.engagedWith = E.map((e) => e.id);
    for (const e of E) e.engagedWith = [h.id];
    banc.getState().rompreLEngagement();
  }

  it('la Fuite : chaque adversaire Engagé gagne le Momentum et frappe par lui, puis un État Brisé par adversaire (CRB 035 l.57)', () => {
    const { H: [H], E } = combat([heroDuDuel()], 2);
    expect(E.map((e) => elanDe(vif(e))), 'prémisse : sans Momentum avant la Fuite').toEqual([0, 0]);
    desengager(H, E);
    banc.getState().jetRegler('desengagement', 'fuir', true);
    seDefendre();
    seDefendre();
    jouerLaCascade();
    expect(E.map((e) => vif(e).freeAttacksThisTurn?.momentum), 'chaque frappe est l’attaque achetée du Turn').toEqual([1, 1]);
    expect(stacks(vif(H), COND.brise, CAT_5E), 'un Brisé par adversaire Engagé').toBe(2);
    expect(vif(H).engagedWith ?? [], 'le fuyard part').toEqual([]);
  });

  it('une seule attaque achetée par Turn : après le fuyard, ni Morsure ni Assaut féroce ; rachetable au Turn suivant (CRB 037 l.21)', () => {
    const { H: [H], E: [E] } = combat([heroDuDuel()], 1);
    vif(E).traits = [...(vif(E).traits ?? []), { id: 'morsure', value: 3 }];
    vif(E).talents = [...(vif(E).talents ?? []), { talentId: 'assaut-feroce', times: 1 }];
    desengager(H, [E]);
    banc.getState().jetRegler('desengagement', 'fuir', true);
    seDefendre();
    jouerLaCascade();
    expect(vif(E).freeAttacksThisTurn?.momentum, 'prémisse : l’attaque contre le fuyard est achetée').toBe(1);
    poserLElan(vif(E), 1);
    const morsure = () => availableAttacks(banc.getState().scene, vif(E), banc.getState().battle!, CAT_5E).some((a) => a.kind === 'morsure');
    expect(morsure(), 'Morsure').toBe(false);
    resolveFreeAttacks(banc.getState, banc.setState, vif(E), 'onHit', vif(H));
    expect(vif(E).freeAttacksThisTurn?.['assaut-feroce'], 'Assaut féroce').toBeUndefined();
    expect(elanDe(vif(E)), 'rien n’est dépensé').toBe(1);
    advanceTurn(banc.getState, banc.setState);
    expect(vif(E).freeAttacksThisTurn?.momentum, 'le Turn suivant').toBeUndefined();
    expect(morsure(), 'la Morsure est de nouveau offerte').toBe(true);
  });

  it('le Momentum suffit à se Désengager, sans le comparer à celui de l’adversaire (CRB 035 l.47)', () => {
    const { H: [H], E: [E] } = combat([heroDuDuel()], 1);
    poserLElan(H, 1);
    poserLElan(E, 1);
    desengager(H, [E]);
    expect(banc.getState().pendingDisengage?.canSacrifice, 'l’option est ouverte').toBe(true);
    banc.getState().jetRegler('desengagement', 'sacrifier', true);
    expect([elanDe(vif(H)), vif(H).engagedWith ?? []]).toEqual([0, []]);
  });

  it('Représentation (Acrobaties) est offerte au lieu de l’Esquive à qui en a des Avancements, à personne d’autre (CRB 035 l.49)', () => {
    const sans = combat([heroDuDuel()], 1);
    desengager(sans.H[0], sans.E);
    expect(banc.getState().pendingDisengage?.acrobaties, 'sans Avancement').toBeUndefined();
    const { H: [H], E: [E] } = combat([heroDuDuel()], 1);
    vif(H).skills = [...vif(H).skills, { id: 'representation', spec: 'acrobaties', characteristic: 'agilite', advances: 30 }];
    desengager(H, [E]);
    expect(banc.getState().pendingDisengage?.acrobaties, 'avec des Avancements').toBe(true);
    banc.getState().jetRegler('desengagement', 'acrobaties', true);
    banc.getState().jetLancer('desengagement');
    const sujet = { skill: { id: 'representation', spec: 'acrobaties' } };
    expect(banc.getState().pendingDisengage?.def?.target, 'le Test se fait en Acrobaties').toBe(testValue(vif(H), sujet, undefined, CAT_5E));
  });

  it.each([[true, 1], [false, 0]] as const)('Commandement réussi %s : l’allié gagne le Momentum (%s), le meneur le perd (CRB 037 l.29)', (reussi, attendu) => {
    const { H: [M, A] } = combat([heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 2 })], 1);
    poserLElan(M, 1);
    banc.getState().transmettreLeMomentum(A.id);
    expect(banc.getState().pendingTest?.sujet.skill?.id, 'prémisse : le Test de Commandement').toBe('commandement');
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', reussi ? 1 : 100);
    banc.getState().jetValider('test');
    expect([elanDe(vif(M)), elanDe(vif(A))]).toEqual([0, attendu]);
  });

  it('« one ally of your choice » : une offre par allié à portée de voix, et seul l’allié choisi gagne le Momentum (CRB 037 l.29)', () => {
    const allie = (label: string, seed: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed });
    const { H: [M, A, B] } = combat([heroDuDuel(), allie('A', 2), allie('B', 4)], 1);
    poserLElan(vif(M), 1);
    const s = banc.getState();
    const offres = offresDeLActif({ scene: s.scene, active: vif(M), battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s })
      .filter((o) => o.actionId === 'transmettre-le-momentum');
    expect(offres.map((o) => o.porteurId).sort(), 'un candidat par allié').toEqual([A.id, B.id].sort());
    const { verbe, args } = offres.find((o) => o.porteurId === B.id)!.geste!;
    (s[verbe] as (...a: unknown[]) => void)(...args);
    banc.getState().jetLancer('test');
    banc.getState().jetImposerLeResultat('test', 1);
    banc.getState().jetValider('test');
    expect([elanDe(vif(M)), elanDe(vif(A)), elanDe(vif(B))]).toEqual([0, 0, 1]);
  });
});
