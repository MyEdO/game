/** L'attaque de fin de rencontre : les ennemis tombés, le buveur se jette sur le vivant le plus proche. TOS 21 l.25 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { groupMatch } from '../engine/groups';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { imposerLesD100, lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { checkBattleOver } from './combat/finDeCombat';
import { combatReduit, reluDans } from './combatDeTest.testkit';
import { auContact } from './monde/footprint';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { jouerLaDefense } from './defenseReactive.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const cat = catalogueAvec({ 'trappings.json': [{
  type: 'trappings', accord: 'masculin', categorie: 'trapping', subType: { id: 'herbes-et-potions' }, enc: 0, availability: 'commune', reach: null, localisation: null, pa: null, damage: null, qualities: [], price: null, source: { book: 'temple-of-spite', page: 1 },
  id: idDeFixture('trapping', 'encens-de-fixture'), label: 'Encens', consumableDuration: { heures: 1 },
  consumable: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'effetsDeclenches', effects: [{ trigger: 'onCombatEnd', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate', versLePlusProche: { id: 'mort-vivant' } }] } } }] }] } },
}] }, { regles: SANS_DEROUTE, coeur: '5e' });

let banc: Banc;
const g = () => banc.getState();
const pv = (c: Combatant) => (g().party.find((h) => h.id === c.id && !g().battle) ?? reluDans(g, c)).wounds.current;
const refermee = () => !g().battle || !!g().battle!.over;

/** Trois héros, le premier à la potion `id` bue, le deuxième à deux cases, le troisième à six ; l'ennemi tombé. */
function boire(id: string): Combatant[] {
  banc = ouvrirLeBanc({ catalogue: cat });
  const heros = ['buveur', 'proche', 'loin'].map((nom) => {
    const c = combattantDeTest({ id: nom, label: nom, camp: 'groupe', wounds: blessuresDeBase(60), items: [itemFromTrappingById('epee', idsDeTest, undefined, undefined, cat)!, ...(nom === 'buveur' ? [{ ...itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!, uid: 'potion' }] : [])] });
    c.characteristics = { ...c.characteristics, 'capacite-de-combat': 60, force: 40, 'force-mentale': 30 };
    recomputeLoadout(c, cat);
    return c;
  });
  const { H, E } = combatReduit(banc, testScene(), heros, 1);
  H.forEach((h, i) => { h.pos = { x: 4 + [0, 3, 7][i], y: 10 }; h.fate = 0; });
  expect(g().utiliserLObjet('potion')).not.toBe(false);
  lesDesA(5, 5, () => draineCascade(banc.getState));
  poserLesBlessures(E[0], { ...E[0].wounds, current: 0 });
  E[0].dead = true;
  banc.setState({ battle: { ...g().battle!, combatants: [...H.map((h) => reluDans(g, h)), E[0]] } });
  return H;
}
/** Ferme la rencontre, le Test de Calme à `calme`. */
function fermer(calme: number): void {
  imposerLesD100(calme, 5);
  checkBattleOver(banc.getState, banc.setState);
  for (let i = 0; i < 4 && !defenseEnCours(g()) && g().pendingCascade?.participants[0].kind === 'testDeclenche'; i++) avanceEtapeCascade(banc.getState);
  vi.restoreAllMocks();
  for (let i = 0; i < 5 && defenseEnCours(g()); i++) lesDesA(5, 95, () => { jouerLaDefense(g); });
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

it('Calme raté : il rejoint le vivant le plus proche, un ami, et le frappe une fois avant que la rencontre se referme', () => {
  const [buveur, proche, loin] = boire('breuvage-de-sorciere');
  const avant = [proche, loin].map(pv);
  fermer(95);
  expect(g().battle?.attaquesDeFin).toEqual(['buveur']);
  expect(auContact(g().scene, reluDans(g, buveur), reluDans(g, proche), cat)).toBe(true);
  expect([pv(proche) < avant[0], pv(loin), refermee()]).toEqual([true, avant[1], false]);
  lesDesA(5, 5, () => draineCascade(banc.getState));
  expect(refermee()).toBe(true);
});

it('un ami inconscient reste le vivant le plus proche ; mort, il ne l’est plus', () => {
  const vises = [false, true].map((mort) => {
    const [, proche, loin] = boire('breuvage-de-sorciere');
    const lui = reluDans(g, proche);
    if (mort) lui.dead = true; else applyOps(lui, [{ op: 'condition', id: { id: 'inconscient' } }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat });
    const avant = [proche, loin].map(pv);
    fermer(95);
    return [pv(proche) < avant[0], pv(loin) < avant[1]];
  });
  expect(vises).toEqual([[true, false], [false, true]]);
});

it('le breuvage fait haïr toute créature, morts-vivants compris', () => {
  const [buveur] = boire('breuvage-de-sorciere');
  const haine = reluDans(g, buveur).psychTraits!.find((p) => p.type === 'haine')!;
  expect(groupMatch(haine.cible as string, ['mort-vivant'], cat)).toBe(true);
});

it('Calme réussi : il ne frappe pas, et la rencontre se referme', () => {
  const [, proche] = boire('breuvage-de-sorciere');
  const avant = pv(proche);
  fermer(5);
  lesDesA(5, 5, () => draineCascade(banc.getState));
  expect([pv(proche), refermee()]).toEqual([avant, true]);
});

it('la frappe ne vise que le Groupe que l’attaque nomme', () => {
  const [, proche, loin] = boire('encens-de-fixture');
  reluDans(g, loin).groups = ['mort-vivant'];
  const avant = [proche, loin].map(pv);
  fermer(5);
  lesDesA(5, 5, () => draineCascade(banc.getState));
  expect([pv(proche), pv(loin) < avant[1]]).toEqual([avant[0], true]);
});
