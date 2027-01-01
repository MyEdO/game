/**
 * La Maladresse au cœur 5e : l'arme lâchée, qu'une Action ramasse, ou le Tableau, ligne à ligne, selon le réglage
 * `combat-maladresse` ; le cœur 4e tire toujours le Tableau. CRB 036 l.76-92 ; LDB 14 l.19-30
 */
import { PASSE } from './laissezPasser.testkit';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { seedBattleRng } from './battleRng';
import { bibliothequeDe, composer, type Composition } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { OUPS_DE_TEST } from '../engine/oups.testkit';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { isUnarmed } from '../engine/items/arme';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { blessuresDeBase, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { setCadence } from '../engine/cadence';
import type { Combatant, Weapon } from '../engine/types';
import { emptyScene } from './monde/sceneNeuve';
import { attackModifiers } from '../engine/modificateursDAttaque';
import type { AttackResult } from '../engine/modeDeCombat';
import { drDesEffets, drPassifs } from '../engine/porteeDUnTest';

const source = { book: 'core-rulebook-5e', page: 165 } as const;
const ligne = (face: number, kind: string, plus: object = {}) => ({ id: `ligne-${face}-de-test`, min: face, max: face, kind, label: `Ligne ${face}`, source, ...plus });
/** Une ligne par genre, chacune sur sa face. CRB 036 l.86-92 */
const TABLE = [
  ligne(1, 'selfWound'), ligne(2, 'weaponDamageActLast'), ligne(3, 'actionPenalty', { ops: [{ op: 'testMod', amount: -1, unite: 'dr', saufContexte: 'psych', jusquALaFinDuProchainTour: true }] }), ligne(4, 'loseMovement'), ligne(5, 'loseAction'),
  ligne(6, 'trauma', { ops: [{ op: 'testMod', amount: -1, unite: 'dr', movementOnly: true, durationRounds: { dice: { n: 1, sides: 10 } } }] }),
  ligne(7, 'hitAlly'),
];
const OUPS = { ...OUPS_DE_TEST, variants: [{ ...OUPS_DE_TEST.variants[0], die: { n: 1, sides: 7 }, entries: TABLE }] } as unknown as LivreDeTest['oups.json'];
const catalogueAu = (coeur: '4e' | '5e', regles: Composition['regles'] = {}) =>
  composer({ ...bibliothequeDe(catalogueDuJeu5e()), 'oups.json': OUPS }, { coeur, regles: { ...SANS_DEROUTE, ...regles } });

let banc: Banc;
const get = () => banc.getState();
const relu = (id: string): Combatant => get().battle!.combatants.find((c) => c.id === id)!;
const auSol = () => Object.entries(get().objetsAuSol);
const etapes = () => (get().pendingCascade?.participants ?? []).filter((s) => s.kind === 'jetDeMaladresse');

/** `id`, une épée d'inventaire en main principale. */
function epeiste(id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant> = {}): Combatant {
  const c = combattantDeTest({
    id, camp, label: id, pos: { x, y: 2 }, wounds: blessuresDeBase(40), ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }),
    characteristics: { 'capacite-de-combat': 40, force: 40, endurance: 40, agilite: 30, initiative: 30 },
    items: [objetDeTest('epee', { uid: `lame-${id}`, equipped: true })], loadouts: [{ id: 'main', main: `lame-${id}` }], activeLoadoutId: 'main', ...over,
  });
  recomputeLoadout(c);
  return c;
}
/** `maladroit` rate son attaque sur un 33 contre `autre`, l'arme `arme` en main, au cœur et aux règles de `cat`. */
function rater(cat: ReturnType<typeof catalogueAu>, maladroit = epeiste('m', 'groupe', 2), arme: (c: Combatant) => Weapon = (c) => c.weapons[0]): void {
  banc = ouvrirLeBanc({ catalogue: cat });
  const tous = [maladroit, epeiste('v', maladroit.camp === 'groupe' ? 'ennemis' : 'groupe', 7)];
  const order = tous.map((c) => c.id);
  banc.setState({
    mode: 'battle', scene: emptyScene('maladresse', 12, 5), party: tous.filter((c) => c.camp === 'groupe'),
    battle: { combatants: tous, order, baseOrder: order, turn: 0, round: 1, log: [], over: null, movementUsed: 0, movedPreAction: false, acted: false, reachable: new Map(), action: null, selectedSpellId: null } as never,
  });
  const res = {
    hit: false, attackerRoll: 33, netSL: -3, location: null, damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false,
    issue: MANQUE_DE_TEST, attackerDetail: { roll: 33, success: false, sl: -3 },
  } as unknown as AttackResult;
  applyAttackResult(get, banc.setState, relu('m'), relu('v'), arme(relu('m')), res, { suite: { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'frappe-reactive' }, enchainement: { mode: 'aucun' } } });
}

beforeEach(() => setCadence('manuel'));
afterEach(() => seedBattleRng(1));

describe('l’arme lâchée (CRB 036 l.80)', () => {
  it('l’arme tombe à la case du maladroit, qui la reprend en main de son Action', () => {
    rater(catalogueAu('5e'));
    expect(etapes(), 'aucun tirage').toEqual([]);
    const [[decor, lot]] = auSol();
    expect(lot.map((i) => i.uid)).toEqual(['lame-m']);
    expect(get().scene!.entities.find((e) => e.id === decor)?.pos).toEqual({ x: 2, y: 2 });
    expect(relu('m').weapons.every(isUnarmed)).toBe(true);
    get().ramasserLObjet(decor, 'lame-m');
    expect([relu('m').weapons[0].uid, get().battle!.acted, auSol()]).toEqual(['lame-m', true, []]);
  });

  it('l’ennemi de l’IA reprend la sienne de son Action', () => {
    rater(catalogueAu('5e'), epeiste('m', 'ennemis', 2));
    expect(auSol()).toHaveLength(1);
    jouerLeTourDeLIA(banc, 'v', 'm');
    expect([relu('m').weapons[0].uid, auSol()]).toEqual(['lame-m', []]);
  });

  it.each([
    ['les mains nues', epeiste('m', 'groupe', 2, { items: [], loadouts: [] })],
    ['une attaque naturelle', epeiste('m', 'groupe', 2, { items: [], loadouts: [], weapons: [{ uid: 'griffes', label: 'Griffes', type: 'melee', natural: true, damage: { plusBF: true, flat: 4 }, qualities: [] }] })],
  ])('%s : rien à lâcher, le Tableau se tire', (_nom, porteur) => {
    rater(catalogueAu('5e'), porteur);
    expect(auSol()).toEqual([]);
    expect(etapes().map((s) => s.table?.tableId)).toEqual(['oups']);
  });

  it.each([
    ['le réglage `tableau`', () => catalogueAu('5e', { 'combat-maladresse': 'tableau' })],
    ['le cœur 4e', () => catalogueAu('4e')],
  ])('%s tire le Tableau, l’arme en main', (_nom, cat) => {
    rater(cat());
    expect([auSol(), relu('m').weapons[0].uid]).toEqual([[], 'lame-m']);
    expect(etapes()).toHaveLength(1);
  });
});

describe('chaque ligne du Tableau (CRB 036 l.86-92)', () => {
  /** La Maladresse du héros `m` sous le réglage `tableau`, son Tableau tiré sur `face`, tout autre dé sur `de`. */
  function tirer(face: number, de = 1): Combatant {
    rater(catalogueAu('5e', { 'combat-maladresse': 'tableau' }));
    draineCascade(get, 20, (st) => (st.table?.tableId === 'oups' ? face : st.table || st.de ? de : undefined));
    return relu('m');
  }
  const drALAttaque = () => attackModifiers(relu('m'), relu('v'), relu('m').weapons[0], { kind: 'melee' }, get().catalogue).modsDR.filter((l) => l.label.startsWith('Maladresse')).map((l) => l.dr);

  it('une Blessure, hors BE et PA', () => {
    const m = tirer(1);
    expect(m.wounds.max - m.wounds.current).toBe(1);
  });
  it('l’arme subit un Dégât, le porteur agit dernier au Round suivant', () => {
    const m = tirer(2);
    expect([m.weapons[0].damageTaken, m.actLastNextRound]).toEqual([1, true]);
  });
  it('−1 DR à l’Action du Round suivant, attaque ou non, éteint à la fin de son Tour', () => {
    tirer(3);
    expect(drALAttaque(), 'ce Round-ci').toEqual([]);
    franchirLeRound(banc, ['m', 'v']);
    lancerLeRoundDu(banc);
    expect(get().battle!.round).toBe(2);
    expect(drALAttaque()).toEqual([-1]);
    const drAuTest = (sujet: Parameters<typeof drDesEffets>[1]) => drDesEffets(relu('m'), sujet, get().catalogue).map((l) => l.dr);
    expect([drAuTest({ skill: { id: 'guerison' } }), drAuTest({ characteristic: 'force' }), drAuTest({ skill: { id: 'calme' }, contexte: 'psych' })]).toEqual([[-1], [-1], []]);
    ouvrirLeTourSuivant(banc, 'm', 'v');
    expect(drALAttaque()).toEqual([]);
  });
  it('un Round passé sans Tour emporte ce malus', () => {
    tirer(3);
    banc.setState({ battle: { ...get().battle!, round: 2 } });
    franchirLeRound(banc, ['m', 'v']);
    lancerLeRoundDu(banc);
    expect([get().battle!.round, drALAttaque(), relu('m').malusDeLAction]).toEqual([3, [], undefined]);
  });
  it.each([[4, 'loseNextMovement', 'loseNextAction'], [5, 'loseNextAction', 'loseNextMovement']] as const)('ligne %i : %s, jamais %s', (face, perdu, garde) => {
    const m = tirer(face);
    expect([!!m[perdu], !!m[garde]]).toEqual([true, false]);
  });
  it('la cheville : −1 DR aux seuls Tests de déplacement pendant 1d10 Rounds, et une Blessure critique', () => {
    const m = tirer(6, 2);
    expect(m.criticalWounds).toBe(1);
    expect(m.activeEffects).toEqual([expect.objectContaining({ passive: [expect.objectContaining({ op: 'testMod', amount: -1, unite: 'dr' })], duration: expect.objectContaining({ scale: 'rounds', left: 2 }) })]);
    const drA = (skill: string) => drPassifs(m, { skill: { id: skill } }, get().catalogue).map((l) => l.dr);
    expect([drA('athletisme'), drA('corps-a-corps')]).toEqual([[-1], []]);
  });
  it('sans allié à portée : Sonné', () => {
    expect(tirer(7).conditions.map((c) => c.id)).toEqual(['sonne']);
  });
});
