/**
 * LE GESTE QU'UN SORT OFFRE à son lanceur pendant ses Rounds : son coût (Action, Mouvement, gratuit), la cible au choix du geste,
 * son terme, le siège qui le joue, et l'IA qui le prend. Sorts de fixture. LDB 13 l.106 ; LDB 21 l.33 ; LDB 48 l.100 ; VDM 63 l.149
 */
import { GESTE_D_UNE_REGLE } from './visee';
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { findSpellById, type SpellData } from '../data';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Flow } from '../engine/flowCore';
import type { CastResult } from '../engine/magic';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { garanti } from '../lib/garanti';
import { offresDeLActif } from './verbesDeLaBarre';
import { ditParLeGeste, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { donnerUnTourNeuf, poser } from './combatDeTest.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { buildAiInput } from './combat/vueIA';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import type { Jeu } from './etat';
import { chooseEnemyAction } from './monde/ai';
import { intentAllowedFor } from './netOwnership';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { franchirLeRound, jouerLeTourDeLIA, lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';

const modele = garanti(findSpellById('alerte'), 'alerte', 'sort modèle');
type Offre = Extract<GameOp, { op: 'gesteOffert' }>;
const blesser: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 4, ignoreTB: true, ignoreAP: true }] } };
const soigner: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'heal', amount: 2 }] } };
const sort = (id: string, geste: Omit<Offre, 'op'>): SpellData => ({
  ...modele, id, label: id, target: { kind: 'self' }, range: { kind: 'self' }, duration: { kind: 'rounds', value: 3 }, source: sourceDuCoeur('4e'),
  effects: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'gesteOffert', ...geste }] } },
}) as never;
const A_L_ACTION = sort('dard-du-banc', { flow: blesser, viseUnAdversaire: true });
const AU_MOUVEMENT = sort('ruade-du-banc', { flow: blesser, viseUnAdversaire: true, cout: 'mouvement' });
const GRATUIT = sort('souffle-du-banc', { flow: soigner, cout: 'gratuit' });
const SORTS = [A_L_ACTION, AU_MOUVEMENT, GRATUIT];
const CAT = catalogueAvec({ 'spells.json': SORTS } as never, { regles: SANS_DEROUTE, coeur: '4e' });
const geste = (s: SpellData) => `spells/${s.id}`;
const EPEE: Weapon = { type: 'melee', uid: 'epee', label: 'Épée', damage: { plusBF: true, flat: 1 }, qualities: [], reach: 'Moyenne' };

let banc: Banc;
const g = () => banc.getState();
const lu = (id: string): Combatant => garanti(g().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const pv = (id: string) => lu(id).wounds.current;
/** `qui` lance `s` sur lui, puis reçoit un tour neuf. */
const lancer = (qui: string, s: SpellData): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(g, banc.setState, PASSE, lu(qui), [lu(qui)], s, res, false, undefined, {});
  donnerUnTourNeuf(banc, qui);
};
const offres = (qui = 'mage') => offresDeLActif({ active: lu(qui), battle: g().battle!, scene: g().scene, gameTime: g().gameTime, state: g() }).filter((o) => o.args.gesteOffertId && !o.args.gesteOffertId.startsWith(GESTE_D_UNE_REGLE));

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
  poser(banc, [
    combattantDeTest({ id: 'mage', label: 'Mage', camp: 'groupe', pos: { x: 1, y: 1 }, movement: 4, wounds: blessuresDeBase(20) }),
    combattantDeTest({ id: 'pres', label: 'Près', camp: 'ennemis', pos: { x: 6, y: 1 }, movement: 4, wounds: blessuresDeBase(20) }),
    combattantDeTest({ id: 'loin', label: 'Loin', camp: 'ennemis', pos: { x: 9, y: 6 }, movement: 4, wounds: blessuresDeBase(20) }),
  ], 'mage');
  g().battle!.combatants.forEach((c) => { poserLesBlessures(c, { ...c.wounds, current: 10 }); });
});

describe('le geste offert pendant les Rounds du Sort', () => {
  it('s’offre à chaque tour, sur chaque adversaire en vue ; prend l’Action, blesse la cible choisie de 4 ; tombe au terme du Sort', () => {
    lancer('mage', A_L_ACTION);
    for (const [round, cible] of [[1, 'loin'], [2, 'pres'], [3, 'loin']] as const) {
      expect(g().battle!.round).toBe(round);
      donnerUnTourNeuf(banc, 'mage');
      expect(offres().map((o) => [o.gate.ok, o.args.targetId])).toEqual([[true, 'pres'], [true, 'loin']]);
      const avant = pv(cible);
      banc.actions.jouerLeGesteOffert('mage', geste(A_L_ACTION), cible);
      expect([avant - pv(cible), g().battle!.acted]).toEqual([4, true]);
      expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('mage', geste(A_L_ACTION), cible)).refus, 'une Action par tour').toBeTruthy();
      expect(avant - pv(cible)).toBe(4);
      franchirLeRound(banc, ['mage', 'pres', 'loin']);
      lancerLeRoundDu(banc);
    }
    donnerUnTourNeuf(banc, 'mage');
    expect(offres()).toEqual([]);
    expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('mage', geste(A_L_ACTION), 'pres')).refus).toEqual({ motif: 'effetSansGesteOffert' });
  });

  it('une cible hors de vue, tombée ou du camp du porteur se refuse', () => {
    lancer('mage', A_L_ACTION);
    lu('loin').dead = true;
    for (const cible of ['loin', 'mage', undefined]) expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('mage', geste(A_L_ACTION), cible)).refus).toEqual({ motif: 'sansCandidatDuContexte' });
    expect(g().battle!.acted).toBe(false);
  });

  it('au Mouvement, il prend le Mouvement entier et laisse l’Action', () => {
    lancer('mage', AU_MOUVEMENT);
    banc.actions.jouerLeGesteOffert('mage', geste(AU_MOUVEMENT), 'pres');
    expect([pv('pres'), g().battle!.acted]).toEqual([6, false]);
    expect(offres().map((o) => o.gate.ok)).toEqual([false, false]);
  });

  it('gratuit, il laisse l’Action et le Mouvement, une fois par Round', () => {
    lancer('mage', GRATUIT);
    const avant = g().battle!.movementUsed;
    banc.actions.jouerLeGesteOffert('mage', geste(GRATUIT));
    expect([pv('mage'), g().battle!.acted, g().battle!.movementUsed]).toEqual([12, false, avant]);
    expect(ditParLeGeste(banc, () => banc.actions.jouerLeGesteOffert('mage', geste(GRATUIT))).refus).toEqual({ motif: 'gesteOffertJoue' });
    franchirLeRound(banc, ['mage', 'pres', 'loin']);
    lancerLeRoundDu(banc);
    donnerUnTourNeuf(banc, 'mage');
    banc.actions.jouerLeGesteOffert('mage', geste(GRATUIT));
    expect(pv('mage')).toBe(14);
  });

  it('en Frénésie, le geste à l’Action se refuse (LDB 21 l.33)', () => {
    lancer('mage', A_L_ACTION);
    lu('mage').psychState = [{ type: 'frenesie' }] as never;
    expect(offres().map((o) => o.gate.reason?.motif)).toEqual(['frenzyOnly', 'frenzyOnly']);
  });

  it('hors combat, le geste sur soi se joue sans Test ; celui qui vise un adversaire ne s’offre pas', () => {
    for (const s of [GRATUIT, A_L_ACTION]) lancer('mage', s);
    const mage = lu('mage');
    banc.setState({ battle: null, mode: 'exploration', party: [mage] } as never);
    expect(offresDesGestesOfferts(g(), 'mage').map((o) => [o.id, o.refus])).toEqual([[geste(GRATUIT), null]]);
    banc.actions.jouerLeGesteOffert('mage', geste(GRATUIT));
    expect(g().party[0].wounds.current).toBe(12);
  });

  it('hors combat, une sauvegarde le garde avec l’effet qui l’offre, et son lanceur le joue encore', () => {
    lancer('mage', GRATUIT);
    const mage = lu('mage');
    banc.setState({ battle: null, mode: 'exploration', party: [mage], scene: emptyScene('scene-du-geste', 12, 12) } as never);
    const texte = sauverLeBanc(banc);
    banc = ouvrirLeBanc({ catalogue: CAT, cadence: 'manuel', desFixes: true });
    chargerSurLeBanc(banc, texte);
    expect(offresDesGestesOfferts(g(), 'mage').map((o) => [o.id, o.refus])).toEqual([[geste(GRATUIT), null]]);
    banc.actions.jouerLeGesteOffert('mage', geste(GRATUIT));
    expect(g().party[0].wounds.current).toBe(12);
  });

  it('hors combat, se joue au siège du porteur', () => {
    const s = { ...g(), battle: null, mode: 'exploration', party: [lu('mage')], net: { ...g().net, mode: 'hote', seats: [0, 1], ownership: { mage: 1 } } } as Jeu;
    expect([0, 1].map((siege) => intentAllowedFor(s, siege, 'jouerLeGesteOffert', ['mage', geste(GRATUIT)]))).toEqual([false, true]);
  });
});

describe('l’IA prend le geste offert quand il vaut mieux que ses autres gestes', () => {
  const mageEnnemi = (champs: NonNullable<Parameters<typeof combattantDeTest>[0]> = {}, ...sorts: SpellData[]): Combatant => {
    poser(banc, [
      combattantDeTest({ id: 'heros', label: 'Héros', camp: 'groupe', pos: { x: 1, y: 1 }, movement: 4, wounds: blessuresDeBase(20) }),
      combattantDeTest({ id: 'mage', label: 'Mage', camp: 'ennemis', pos: { x: 7, y: 1 }, movement: 4, wounds: blessuresDeBase(20), weapons: [EPEE], ...champs }),
    ], 'mage');
    for (const s of sorts) lancer('mage', s);
    return lu('mage');
  };
  const decision = () => chooseEnemyAction(buildAiInput(lu('mage'), g));

  it('le mage à distance le décide, le verbe du joueur le joue et prend l’Action', () => {
    mageEnnemi({}, A_L_ACTION);
    expect(decision()).toEqual({ kind: 'gesteOffert', gesteId: geste(A_L_ACTION), cibleId: 'heros' });
    const avant = pv('heros');
    jouerLeTourDeLIA(banc, 'heros', 'mage');
    expect(avant - pv('heros')).toBe(4);
  });

  it('le geste qui abat le dernier héros finit le combat', () => {
    mageEnnemi({}, A_L_ACTION);
    Object.assign(lu('heros'), { dead: false, wounds: { ...lu('heros').wounds, current: 1 } });
    jouerLeTourDeLIA(banc, 'heros', 'mage');
    expect(pv('heros')).toBe(0);
  });

  it('sans le Sort, il approche', () => { mageEnnemi(); expect(decision().kind).toBe('deplacement'); });

  it('un coup qui vaut mieux l’emporte ; un geste gratuit utile part avant lui', () => {
    const forte = { ...EPEE, damage: { plusBF: true, flat: 12 } };
    const auContact = { pos: { x: 2, y: 1 }, weapons: [forte], characteristics: { 'capacite-de-combat': 90, force: 60 } };
    mageEnnemi(auContact, A_L_ACTION);
    expect(decision().kind).toBe('melee');
    poserLesBlessures(lu('mage'), { ...lu('mage').wounds, current: lu('mage').wounds.current - 5 });
    lancer('mage', GRATUIT);
    expect(decision()).toEqual({ kind: 'gesteOffert', gesteId: geste(GRATUIT) });
    const avant = pv('mage');
    jouerLeTourDeLIA(banc, 'heros', 'mage');
    expect([pv('mage') - avant, defenseEnCours(g())?.attackerId]).toEqual([2, 'mage']);
  });

  it('l’Action prise, il ne décide plus le geste qui la coûte', () => {
    mageEnnemi({}, A_L_ACTION);
    donnerUnTourNeuf(banc, 'mage', { acted: true });
    expect(decision().kind).not.toBe('gesteOffert');
  });
});
