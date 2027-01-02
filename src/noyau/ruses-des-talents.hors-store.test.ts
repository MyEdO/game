/**
 * Les ruses d'un Talent qui coûtent l'Action : tromper l'arme de qui se bat au contact, tenir un adversaire par la parole.
 * LDB 10 l.95, l.451 ; talents et actions sont des fixtures.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { elanFixe } from '../engine/elan.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { attaqueDeLEtape } from './etapeDAttaque';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { canTakeAction, conditionGating } from '../engine/porteeDUnTest';
import { stacks } from '../engine/pionsDEtat';
import { adversairesDeLaRuse } from './battement';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { emptyScene } from './monde/sceneNeuve';

const TROMPEUR = 'trompeur-de-fixture';
const PARLEUR = 'parleur-de-fixture';
const source = { book: 'livre-de-base', page: 1 };
const surLaVictime = (ops: unknown[], on: 'caster' | 'target') =>
  [{ trigger: 'onRuse', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on, ops } } }];
const action = (id: string, talent: string) => ({
  id, type: 'actions', label: id, surface: 'situation', gate: ['ruse-connue', 'action-libre-hors-frenesie', 'ruse-cible-eligible'],
  run: 'tenterUneRuse', coutAction: 'action', rule: { id: talent, type: 'talent' }, rendu: null,
});
const base = livreDe(catalogueDuBanc());
const CAT = catalogueDeTest({
  ...base,
  'talents.json': [...(base['talents.json'] ?? []), {
    id: TROMPEUR, type: 'talents', label: 'Trompeur', source, max: 1, rendu: null,
    combat: { ruse: { action: { id: 'feinte' }, tests: [{ id: 'athletisme' }], contre: { id: 'esquive' }, contreArme: true } },
    effects: surLaVictime([{ op: 'testMod', amount: { dr: true }, unite: 'dr', attaque: 'melee', usage: 'prochain', when: { kind: 'interlocuteur', cibleDuSort: true }, durationRounds: 2 }], 'caster'),
  }, {
    id: PARLEUR, type: 'talents', label: 'Parleur', source, max: 4, rendu: null,
    combat: { ruse: { action: { id: 'baratiner' }, tests: [{ id: 'athletisme' }], contre: { characteristic: 'intelligence' }, parLaParole: true } },
    effects: surLaVictime([{ op: 'condition', id: { id: 'sonne' }, value: { sum: [1, { niveauDuTalent: { id: PARLEUR } }] }, parLaParole: true }], 'target'),
  }] as never,
  'actions.json': [...(base['actions.json'] ?? []).filter((a) => a.id !== 'feinte' && a.id !== 'baratiner'), action('feinte', TROMPEUR), action('baratiner', PARLEUR)] as never,
});

const CARS = { 'capacite-de-combat': 40, 'capacite-de-tir': 40, force: 40, endurance: 40, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 40, sociabilite: 30 };
const EPEE = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: [] }] as never;
const combattant = (p: Partial<Combatant> & { id: string }): Combatant => blessuresSurLeProfil({
  label: p.id, camp: 'ennemis', characteristics: CARS, wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], movement: 4,
  weapons: EPEE, armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
  skills: [{ id: 'athletisme', characteristic: 'agilite', advances: 0 }, { id: 'esquive', characteristic: 'agilite', advances: 0 }],
  talents: [], fortune: 0, resilience: 0, ...p,
}) as Combatant;

let banc: Banc;
const vif = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;
const proies = (ruse: string): string[] => adversairesDeLaRuse(banc.getState().scene, vif('h'), ruse, banc.getState().battle!, CAT).map((c) => c.id);
function duel(talent: string, times: number, ...ennemis: Combatant[]): void {
  const h = combattant({ id: 'h', camp: 'groupe', pos: { x: 2, y: 2 }, talents: [{ talentId: talent, times }] });
  const combatants = [h, ...ennemis];
  const order = combatants.map((c) => c.id);
  banc.setState({
    mode: 'battle', party: [h], scene: emptyScene('ruses'), pendingCascade: null,
    battle: { combatants, order, baseOrder: order, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, acted: false, log: [], over: null } as never,
  });
}
/** La ruse de `h` contre `cible` : le d100 `adverse` figé à l'ouverture, puis `meneur` posé et validé. */
function ruser(ruse: 'feinte' | 'baratiner', adverse: number, meneur: number, cible = 'e'): void {
  deDeCombat(adverse);
  banc.getState().tenterUneRuse(ruse, cible);
  const id = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'ruse')!.id;
  banc.getState().jetLancer('cascade', id);
  banc.getState().jetImposerLeResultat('cascade', meneur, id);
  banc.getState().jetValider('cascade');
}

beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });

describe('la feinte (LDB 10 l.451)', () => {
  it('ne trompe que l’arme d’un adversaire au contact', () => {
    duel(TROMPEUR, 1, combattant({ id: 'e', pos: { x: 3, y: 2 } }), combattant({ id: 'loin', pos: { x: 6, y: 2 } }), combattant({ id: 'nu', pos: { x: 1, y: 2 }, weapons: [] }));
    expect([proies('feinte'), proies('baratiner')]).toEqual([['e'], []]);
  });

  it('gagnée : ses DR attendent la prochaine attaque au corps à corps contre le même adversaire ; l’Action est payée', () => {
    duel(TROMPEUR, 1, combattant({ id: 'e', pos: { x: 3, y: 2 } }));
    ruser('feinte', 60, 11);
    expect(vif('h').activeEffects).toMatchObject([{ duration: { scale: 'rounds', left: 2 }, passive: [{ op: 'testMod', amount: 5, when: { cibleDuSort: 'e' } }] }]);
    expect([vif('e').activeEffects ?? [], banc.getState().battle!.acted]).toEqual([[], true]);
  });

  it.each([['e', 5], ['f', 0]])('l’attaque qui suit contre %s y gagne %i DR', (cible, gain) => {
    const jouer = (adverse: number, meneur: number) => {
      duel(TROMPEUR, 1, combattant({ id: 'e', pos: { x: 3, y: 2 } }), combattant({ id: 'f', pos: { x: 1, y: 2 } }));
      ruser('feinte', adverse, meneur);
      const { battle } = banc.getState();
      banc.setState({ battle: { ...battle!, acted: false, combatants: battle!.combatants.map((c) => ({ ...c, advantage: elanFixe(0) })) } });
      cliquerSurLeCombattant(banc.getState, cible, { confirm: true });
      lancerLAttaque(banc.getState());
      const id = idDeLAttaque(banc.getState());
      banc.getState().jetImposerLeResultat('cascade', 35, id);
      const l = banc.getState().pendingCascade!.participants.find((s) => s.id === id)!;
      return attaqueDeLEtape(l)!.result!.attackerDetail!.sl;
    };
    expect(jouer(60, 11) - jouer(11, 60)).toBe(gain);
  });

  it('perdue : rien, et l’Action est payée', () => {
    duel(TROMPEUR, 1, combattant({ id: 'e', pos: { x: 3, y: 2 } }));
    ruser('feinte', 11, 60);
    expect([vif('h').activeEffects ?? [], banc.getState().battle!.acted]).toEqual([[], true]);
  });
});

describe('le boniment (LDB 10 l.95)', () => {
  const loin = (p: Partial<Combatant> = {}) => combattant({ id: 'e', pos: { x: 6, y: 2 }, weapons: [], ...p });

  it.each([[1, 2], [3, 4]])('%i Niveau(x) : gagné, %i États Sonné sur qui l’entend, même loin et sans arme ; il reste à l’écouter', (niveaux, etats) => {
    duel(PARLEUR, niveaux, loin());
    ruser('baratiner', 60, 11);
    expect(stacks(vif('e'), 'sonne', CAT)).toBe(etats);
    expect([conditionGating(vif('e'), CAT).movement, canTakeAction(vif('e'), CAT)]).toEqual(['none', false]);
  });

  it('gagné ou perdu, il ne se retente pas sur la même cible de la rencontre', () => {
    duel(PARLEUR, 1, loin(), combattant({ id: 'f', pos: { x: 5, y: 5 } }));
    expect(proies('baratiner')).toEqual(['e', 'f']);
    ruser('baratiner', 11, 60);
    expect([stacks(vif('e'), 'sonne', CAT), proies('baratiner')]).toEqual([0, ['f']]);
  });

  it('de deux ruses connues, seule celle que l’on tente fait son effet', () => {
    duel(PARLEUR, 1, loin({ pos: { x: 3, y: 2 }, weapons: EPEE }));
    vif('h').talents.push({ talentId: TROMPEUR, times: 1 });
    ruser('feinte', 60, 11);
    expect([stacks(vif('e'), 'sonne', CAT), vif('h').activeEffects?.length]).toEqual([0, 1]);
  });

  it('un parleur sans voix n’a personne à tromper', () => {
    duel(PARLEUR, 1, loin());
    vif('h').activeEffects = [{ effectId: 'muet', label: 'Muet', sansVoix: true, duration: { scale: 'rounds', left: 2 } }] as never;
    expect(proies('baratiner')).toEqual([]);
  });
});
