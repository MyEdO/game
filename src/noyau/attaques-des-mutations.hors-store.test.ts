/**
 * Les attaques gratuites qu'une mutation donne et l'armure qu'elle interdit : une attaque d'Arme par tour (EDOC 084 l.59), une
 * attaque de Trait à la Charge (EDOC 084 l.70), celle des Cornes selon le livre (LDB 85 l.83 ; CRB 115 l.130). #4037
 * Fixtures : deux mutations, et deux Traits dont les manœuvres s'ouvrent à toute Charge et à celle qui donne l'Avantage.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { blessuresPosees, poserLesBlessures } from '../engine/characteristics';
import { attachMutation, type Mutation } from '../engine/corruption';
import { creatureAttacks } from '../engine/creatureAttacks';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { poserLInventaire } from '../engine/items/pose';
import { rangerLesObjets } from '../engine/items/reception';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, catalogueDuBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { fileDesGratuites } from './combat/gratuites';
import { drainerLesGratuites } from './combat/attaque';
import { entiteDeLaLigne } from './combatLog';
import { availableAttacks } from './effetsDeManoeuvre';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { heroFaceAUnEnnemi, MELEE, reluDans } from './combatDeTest.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';

const source = { book: 'LDB', page: 0 };
const manoeuvre = (id: string, activation: 'charge' | 'chargeAvecAvantage') => ({
  id, type: 'maneuvers', label: id, kind: 'cornes', activation, coutEnAvantage: 0, stat: 'capacite-de-combat', defense: 'auto', ciblage: 'melee', effects: [], rendu: null, source,
} as never);
const trait = (id: string) => ({ id, type: 'traits', label: id, attaque: true, bfInclus: true, grantsManeuvers: [{ id }], source } as never);
const TOUTE_CHARGE = 'pointes-de-test', CHARGE_AVANTAGEE = 'cornes-de-test';
poserLeDataset('maneuvers', (livre) => [...livre, manoeuvre(TOUTE_CHARGE, 'charge'), manoeuvre(CHARGE_AVANTAGEE, 'chargeAvecAvantage')]);
poserLeDataset('traits', (livre) => [...livre, trait(TOUTE_CHARGE), trait(CHARGE_AVANTAGEE)]);

const mutation = (id: string, passive: Mutation['passive']): Mutation => ({ id, label: id, kind: 'physique', passive }) as Mutation;
const BRAS = mutation('bras-de-test', [{ op: 'grantFreeAttack', weapon: 'held', when: 'available' }]);
const PEAU = mutation('peau-de-test', [{ op: 'restriction', gating: { armure: 'interdite' } }, { op: 'grantTrait', trait: { id: TOUTE_CHARGE, value: 4 } }]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
const g = () => banc.getState();

/** Le duel au contact, `mutations` attachées à celui qui tient le tour ; ses coups portent. */
function duel(qui: 'H' | 'E', ...mutations: Mutation[]): { acteur: () => Combatant; cible: () => Combatant } {
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const [a, c] = qui === 'H' ? [H, E] : [E, H];
  a.weapons = [MELEE];
  a.characteristics['capacite-de-combat'] = 95;
  c.characteristics.endurance = 90;
  poserLesBlessures(c, blessuresPosees(c, 200, 200, g().catalogue));
  for (const m of mutations) attachMutation(a, m, [], g().catalogue);
  poserLElan(a, 0);
  const b = g().battle!;
  banc.setState({ battle: { ...b, turn: b.order.indexOf(a.id), acted: false } });
  return { acteur: () => reluDans(g, a), cible: () => reluDans(g, c) };
}
const offres = (c: Combatant) => availableAttacks(g().scene, c, g().battle!, g().catalogue);
const arme = (c: Combatant) => offres(c).find((o) => o.id === 'arme');
const frapper = (cible: Combatant) => { cliquerSurLeCombattant(g, cible.id, { confirm: true }); draineCascade(g); };
const sourcesJouees = (id: string) => g().battle!.log.filter((l) => l.kind === 'attaque' && l.actorId === id).flatMap((l) => entiteDeLaLigne(l)?.id ?? []);

describe('Une attaque d’Arme gratuite par mutation (EDOC 084 l.59)', () => {
  it('le héros la joue d’abord et garde son Action, puis dépense l’Action', () => {
    const { acteur, cible } = duel('H', BRAS);
    expect(arme(acteur())?.cost.action, 'la première est gratuite').toBe(false);
    frapper(cible());
    expect([g().battle!.acted, acteur().freeAttacksThisTurn?.arme, sourcesJouees(acteur().id)]).toEqual([false, 1, [BRAS.id]]);
    expect(arme(acteur())?.cost.action, 'la seconde prend l’Action').toBe(true);
    frapper(cible());
    expect([g().battle!.acted, arme(acteur())]).toEqual([true, undefined]);
  });

  it('elle s’ajoute à celle d’un État psychologique : deux gratuites, chacune à sa source', () => {
    const { acteur, cible } = duel('H', BRAS);
    acteur().psychState = [{ type: 'frenesie' } as never];
    frapper(cible());
    frapper(cible());
    expect([g().battle!.acted, acteur().freeAttacksThisTurn?.arme, sourcesJouees(acteur().id).sort()]).toEqual([false, 2, [BRAS.id, 'frenesie']]);
    expect(arme(acteur())?.cost.action).toBe(true);
  });

  it('l’IA, son Action prise, joue chacune de celles qui lui restent', () => {
    const { acteur } = duel('E', BRAS, { ...BRAS, id: 'bras-de-test-2' });
    banc.setState({ battle: { ...g().battle!, acted: true } });
    for (let i = 0; i < 4 && drainerLesGratuites(g, acteur()); i++) draineCascade(g);
    expect(sourcesJouees(acteur().id)).toEqual([BRAS.id, 'bras-de-test-2']);
  });
});

describe('L’attaque de Trait qu’ouvre une Charge', () => {
  const charge = (c: Combatant, avecAvantage: boolean) => { c.chargedThisTurn = true; c.chargeAvecAvantage = avecAvantage; };
  const file = (c: Combatant) => fileDesGratuites({ scene: g().scene, battle: g().battle! }, c, g().catalogue).melee;

  it('toute Charge ouvre celle de la mutation, sans Avantage, et une seule fois ; hors Charge, rien (EDOC 084 l.70)', () => {
    const { acteur, cible } = duel('H', PEAU);
    expect(offres(acteur()).some((o) => o.id === TOUTE_CHARGE)).toBe(false);
    charge(acteur(), false);
    expect(offres(acteur()).find((o) => o.id === TOUTE_CHARGE)?.cost).toMatchObject({ action: false, advantage: 0 });
    g().armerLAttaque(TOUTE_CHARGE);
    frapper(cible());
    expect([g().battle!.acted, acteur().freeAttacksThisTurn?.[TOUTE_CHARGE], offres(acteur()).some((o) => o.id === TOUTE_CHARGE)]).toEqual([false, 1, false]);
  });

  it('ses Dégâts sont ceux du Trait que nomme la mutation', () => {
    const { acteur } = duel('H', PEAU);
    expect(creatureAttacks(acteur().traits ?? [], g().catalogue).filter((a) => String(a.def.id) === TOUTE_CHARGE).map((a) => [a.indice, a.bfInclus])).toEqual([[4, true]]);
  });

  it.each([[false, [TOUTE_CHARGE]], [true, [TOUTE_CHARGE, CHARGE_AVANTAGEE]]] as const)('l’IA : Charge avec Avantage %s, sa file (LDB 85 l.83)', (avecAvantage, attendue) => {
    const { acteur } = duel('E', PEAU);
    acteur().traits = [...(acteur().traits ?? []), { id: CHARGE_AVANTAGEE, value: 6 }];
    expect(file(acteur()).filter((id) => id === TOUTE_CHARGE || id === CHARGE_AVANTAGEE)).toEqual([]);
    charge(acteur(), avecAvantage);
    expect(file(acteur()).filter((id) => id === TOUTE_CHARGE || id === CHARGE_AVANTAGEE)).toEqual(attendue);
  });

  it('l’IA, sa Charge portée, joue celles qu’elle ouvre', () => {
    const { acteur } = duel('E', PEAU);
    acteur().traits = [...(acteur().traits ?? []), { id: CHARGE_AVANTAGEE, value: 6 }];
    charge(acteur(), true);
    banc.setState({ battle: { ...g().battle!, acted: true } });
    for (let i = 0; i < 6 && drainerLesGratuites(g, acteur()); i++) draineCascade(g);
    expect([TOUTE_CHARGE, CHARGE_AVANTAGEE].map((id) => acteur().freeAttacksThisTurn?.[id])).toEqual([1, 1]);
  });
});

describe('L’armure qu’une mutation interdit (EDOC 084 l.70)', () => {
  it('le porteur se voit refuser son plastron, qu’il quitte à la mutation, et garde son bouclier', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    const cat = g().catalogue;
    const h = structuredClone(H);
    poserLInventaire(h, []);
    const [plastron, bouclier] = rangerLesObjets(h, ['plastron', 'bouclier'].map((id) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!), cat);
    banc.setState({ party: [h], battle: null });
    banc.actions.equiperLObjet(plastron.uid, true);
    expect(g().party[0].armour.corps, 'témoin : porté').toBeGreaterThan(0);
    const mute = structuredClone(g().party[0]);
    attachMutation(mute, PEAU, [], cat);
    recomputeLoadout(mute, cat);
    banc.setState({ party: [mute] });
    expect(mute.items!.find((i) => i.uid === plastron.uid)!.equipped).toBeFalsy();
    expect(gestesDeLObjet(g(), mute.id, plastron.uid)!.porter?.refus).toMatchObject({ motif: 'armureInterdite', source: PEAU.label });
    expect(gestesDeLObjet(g(), mute.id, bouclier.uid)!.mains?.secondaire.refus ?? null).toBeNull();
  });
});
