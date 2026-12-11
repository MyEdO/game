/**
 * Manœuvre de créature jouée par un héros, étape `manoeuvre` de la cascade : le Test de CT de l'attaquant, non opposé,
 * puis `resolveManeuver` (défenseurs, effets) ; le Souffle coûte 2 Avantages en Attaque gratuite (LDB 85 l.318), le
 * Regard prend l'Action et autant d'Avantages que l'attaquant le désire, au moins 1, +1 DR chacun (LDB 85 l.290).
 * Les manœuvres et leurs Traits sont des fixtures du catalogue.
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { elanDe } from '../engine/elan';
import { elanFixe } from '../engine/elan.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { emptyScene } from './monde/scene';
import type { Combatant } from '../engine/types';
import { runEnemyAI } from './combatFlow';
import { cliquerSurLeCombattant } from './combatOrParty';

type Manoeuvre = NonNullable<LivreDeTest['maneuvers.json']>[number];
const SOURCE = { book: 'livre-de-test', page: 1 };
const BLESSE = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 3 }] } } }] as Manoeuvre['effects'];
/** Un souffle de test : Attaque gratuite à 2 Avantages, zone, opposé à l'Esquive. */
const SOUFFLE: Manoeuvre = {
  id: 'souffle-de-test', type: 'maneuvers', label: 'Souffle de test', kind: 'souffle', activation: 'free', coutEnAvantage: 2, stat: 'capacite-de-tir',
  defense: 'esquive', ciblage: 'zone', range: { plus: 20 }, blast: { plus: 2 }, rendu: null, source: SOURCE, stake: 'Enjeu du souffle.', stakeForm: 'descripteur', effects: BLESSE,
};
/** Un regard de test : Action, Avantage variable, opposé à l'Initiative. */
const REGARD: Manoeuvre = {
  id: 'regard-de-test', type: 'maneuvers', label: 'Regard de test', kind: 'regard', activation: 'action', coutEnAvantage: 1, modeDAvantage: 'variable',
  stat: 'capacite-de-tir', defense: 'init', ciblage: 'distance', rendu: null, source: SOURCE, stake: 'Enjeu du regard.', stakeForm: 'descripteur', effects: BLESSE,
};
/** Un vomi de test : Attaque gratuite, zone, opposé à l'Esquive. */
const VOMI: Manoeuvre = { ...SOUFFLE, id: 'vomi-de-test', label: 'Vomi de test', kind: 'vomi', stake: 'Enjeu du vomi.' };
const trait = (m: Manoeuvre) => ({ id: `trait-${m.id}`, type: 'traits', label: m.label, desc: 'Texte.', source: SOURCE, grantsManeuvers: [{ id: m.id }] });
const LIVRE = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...LIVRE,
  'maneuvers.json': [...(LIVRE['maneuvers.json'] ?? []), SOUFFLE, REGARD, VOMI],
  'traits.json': [...(LIVRE['traits.json'] ?? []), trait(SOUFFLE), trait(REGARD), trait(VOMI)] as never,
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 1, agilite: 1, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
function combattant(p: Partial<Combatant> & { id: string }): Combatant {
  return blessuresSurLeProfil({
    label: p.id, kind: 'heros', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, skills: [], talents: [], fortune: 0, resilience: 0, ...p,
  }) as Combatant;
}
/** Le héros `h`, porteur de la manœuvre `m`, à son tour, avec `avantage` ; l'ennemi `e` à deux cases. */
function bataille(m: Manoeuvre, avantage: number): void {
  const h = combattant({ id: 'h', pos: { x: 2, y: 2 }, advantage: elanFixe(avantage), traits: [{ id: `trait-${m.id}` }] });
  const e = combattant({ id: 'e', kind: 'ennemi', pos: { x: 4, y: 2 } });
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('manoeuvre'), pendingCascade: null,
    battle: { combatants: [h, e], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
const activer = (m: Manoeuvre) => { banc.getState().armerLAttaque(m.id); cliquerSurLeCombattant(banc.getState, 'e'); };
const etape = (kind: string) => banc.getState().pendingCascade?.participants.find((s) => s.kind === kind);
const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
/** Le d100 `de` posé sur l'étape `kind`, validée. */
function jeter(kind: string, de: number): void {
  const id = etape(kind)!.id;
  banc.getState().jetLancer('cascade', id);
  banc.getState().jetImposerLeResultat('cascade', de, id);
  banc.getState().jetValider('cascade');
}

describe('manœuvre de créature d’un héros, étape de la cascade (LDB 85)', () => {
  it('l’activation ouvre le Test de CT de l’attaquant, non opposé, annulable avant le dé ; rien n’est payé', () => {
    bataille(SOUFFLE, 3);
    activer(SOUFFLE);
    expect(etape('manoeuvre')).toMatchObject({
      actorId: 'h', result: null, target: 40, difficulty: 'intermediaire',
      meta: { source: { kind: 'manoeuvre', id: SOUFFLE.id }, attaque: SOUFFLE.id, cible: 'e', avantage: 2 }, annulable: {},
    });
    expect(etape('manoeuvre')!.meta?.opposed, 'le Test de l’attaquant n’est pas opposé').toBeUndefined();
    expect([elanDe(vif('h')), banc.getState().battle!.acted]).toEqual([3, false]);
  });

  it('Vomi : le Test de l’attaquant est Facile (+40), CT 40 → cible 80 (LDB 85 l.445)', () => {
    bataille(VOMI, 3);
    activer(VOMI);
    expect(etape('manoeuvre')).toMatchObject({ difficulty: 'facile', target: 80 });
  });

  it('Souffle réussi contre une cible qui rate son Esquive : Dégâts posés, 2 Avantages payés, l’Action reste (LDB 85 l.318)', () => {
    bataille(SOUFFLE, 3);
    activer(SOUFFLE);
    deDeCombat(95);
    jeter('manoeuvre', 5);
    expect([vif('e').wounds.current, elanDe(vif('h')), banc.getState().battle!.acted, banc.getState().pendingCascade]).toEqual([9, 1, false, null]);
    expect(vif('h').freeAttacksThisTurn?.souffle).toBe(1);
  });

  it('défenseur tenu par un humain : sa défense s’ouvre après le Test, perdue, les Dégâts sont posés et le tour reste', () => {
    bataille(SOUFFLE, 3);
    banc.setState((s) => ({ net: { ...s.net, gmSeat: 0 } }));
    activer(SOUFFLE);
    jeter('manoeuvre', 5);
    expect(etape('defenseDeManoeuvre')).toMatchObject({ actorId: 'e', meta: { opposed: { attackerId: 'h' } } });
    expect(vif('e').wounds.current).toBe(12);
    jeter('defenseDeManoeuvre', 95);
    expect([vif('e').wounds.current, banc.getState().battle!.order[banc.getState().battle!.turn]]).toEqual([9, 'h']);
  });

  it('Regard : l’Avantage se règle avant le dé, de 1 à tout l’Avantage, tout par défaut ; l’Action est prise (LDB 85 l.290)', () => {
    bataille(REGARD, 5);
    activer(REGARD);
    const id = etape('manoeuvre')!.id;
    expect(etape('manoeuvre')!.meta?.avantage).toBe(5);
    banc.getState().jetRegler('cascade', 'avantage', 99, id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(5);
    banc.getState().jetRegler('cascade', 'avantage', 0, id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(1);
    banc.getState().jetRegler('cascade', 'avantage', 2, id);
    deDeCombat(95);
    jeter('manoeuvre', 5);
    expect([elanDe(vif('h')), banc.getState().battle!.acted, vif('e').wounds.current]).toEqual([3, true, 9]);
  });

  it('l’Avantage d’une manœuvre à prix fixe ne se règle pas', () => {
    bataille(SOUFFLE, 3);
    activer(SOUFFLE);
    banc.getState().jetRegler('cascade', 'avantage', 3, etape('manoeuvre')!.id);
    expect(etape('manoeuvre')!.meta?.avantage).toBe(2);
  });

  it('annulée avant le dé : rien n’est payé, l’Action reste', () => {
    bataille(SOUFFLE, 3);
    activer(SOUFFLE);
    banc.getState().jetAnnuler('cascade');
    expect([elanDe(vif('h')), banc.getState().battle!.acted, banc.getState().pendingCascade, vif('e').wounds.current]).toEqual([3, false, null, 12]);
  });

  it('Auto-combat : le héros conduit par l’IA lance son Regard sans fenêtre, par la même étape, tout son Avantage dépensé', () => {
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'auto' });
    bataille(REGARD, 4);
    vif('h').weapons = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [], uid: 'epee' }] as never;
    vif('e').pos = { x: 3, y: 2 };
    deDeCombat(5);
    runEnemyAI(banc.getState, banc.setState, 'h');
    banc.jusquA((st) => elanDe(st.battle!.combatants.find((c) => c.id === 'h')!) < 4 || st.battle!.turn !== 0);
    banc.abandonner();
    expect([banc.getState().pendingCascade, elanDe(vif('h')), vif('e').wounds.current]).toEqual([null, 0, 9]);
  });

});
