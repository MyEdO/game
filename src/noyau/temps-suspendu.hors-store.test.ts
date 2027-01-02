/** Le temps suspendu en jeu (op `tempsSuspendu`) : nulle échéance, nul coup, puis tout reprend où il s'était arrêté.
 *  LDB 42 l.94 ; ADE3 47 l.57 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findSpellById } from '../data';
import { setCadence } from '../engine/cadence';
import { contractDisease } from '../engine/disease';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { endOfRound, peutPrendrePourCible, purgerLesEtats, suivreLaSuspension, tickDurations } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { applyRecoveryDay, needsRecoveryRoll } from '../engine/rest';
import { suffocationAuRound } from '../engine/suffocation';
import { tempsSuspendu } from '../engine/suspension';
import type { Combatant } from '../engine/types';
import { tableTotale } from '../lib/tableTotale';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { attackEnv } from './combat/environnement';
import { buildAiInput } from './combat/vueIA';
import { castTargetBlock } from './combat/incantation';
import { adversairesDe } from './monde/ai/frappe';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { sourcesDEtats } from './triggeredEffects';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

const STASE: GameOp = { op: 'tempsSuspendu' };
const FLECHE = findSpellById('carreau')!;
let banc: Banc;
let e1: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => s().battle!.combatants.find((c) => c.id === id)!;
const suspendre = (c: Combatant, duree: { defaultDurationRounds: number } | { defaultUntilTime: number }, ops: GameOp[] = [STASE]) =>
  applyOps(c, ops, { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'stase de fixture', source: { kind: 'sort', id: 'alerte' }, now: s().gameTime, ...duree });
const roundDe = (c: Combatant) => endOfRound(c, idsDeTest, undefined, s().catalogue, s().gameTime);

beforeEach(() => {
  banc = ouvrirLeBanc();
  setCadence('manuel');
  e1 = combatReduit(banc, testScene(), [{ ...heroDuDuel(), id: 'h1', label: 'h1' }], 1).E[0].id;
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
  banc.setState({ lightLevel: 1 });
});
afterEach(() => setCadence('manuel'));

describe('les échéances de Round', () => {
  it('l’Hémorragie se tait le temps de la stase, puis reprend au même pion', () => {
    const c = lu('h1');
    poserLEtat(c, 'hemorragique', 2, s().catalogue, { auteur: null });
    const parle = () => sourcesDEtats(c, s().catalogue).length > 0;
    expect(parle()).toBe(true);
    suspendre(c, { defaultDurationRounds: 2 });
    for (let i = 0; i < 2; i++) { expect([parle(), stacks(c, 'hemorragique'), tempsSuspendu(c)]).toEqual([false, 2, true]); roundDe(c); }
    expect([parle(), stacks(c, 'hemorragique'), tempsSuspendu(c)]).toEqual([true, 2, false]);
  });
  it('un autre effet garde ses Rounds, celui du Sort de stase s’écoule avec elle', () => {
    const c = lu('h1');
    applyOps(c, [{ op: 'immunitePsy', psychTypes: ['peur'] }], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'autre', source: { kind: 'sort', id: 'benediction-de-chance' }, defaultDurationRounds: 2 });
    suspendre(c, { defaultDurationRounds: 2 }, [STASE, { op: 'inapercu', forme: 'invisible' }]);
    const restants = () => c.activeEffects!.map((e) => (e.duration.scale === 'rounds' ? e.duration.left : null));
    expect(restants()).toEqual([2, 2, 2]);
    roundDe(c);
    expect(restants()).toEqual([2, 1, 1]);
    roundDe(c);
    expect(restants()).toEqual([2]);
  });
  it('matrice des sites : chacun agit hors de la stase et se tait sous elle', () => {
    const c = lu('h1'), cat = s().catalogue;
    const monter = () => {
      poserLesBlessures(c, blessuresDeBase(200, 100, c));
      c.suffocationCountdown = 3;
      c.activeEffects = [];
      purgerLesEtats(c, () => true, cat);
      poserLEtat(c, 'empoisonne', 1, cat, { auteur: null });
      applyOps(c, [{ op: 'immunitePsy', psychTypes: ['peur'] }], { idNeuf: idsDeTest, auteurId: null, catalogue: cat, label: 'autre', source: { kind: 'sort', id: 'benediction-de-chance' }, defaultDurationRounds: 5 });
      c.castPenalties = [{ label: 'x', skill: 'langue', roundsLeft: 5 } as never];
    };
    const sites: Record<string, () => unknown> = {
      suffocation: () => suffocationAuRound(c, cat),
      recuperation: () => needsRecoveryRoll(c, cat),
      etats: () => sourcesDEtats(c, cat).length > 0,
      cible: () => peutPrendrePourCible(lu(e1), c, cat),
      attaque: () => attackEnv(banc.getState, lu(e1), c, MELEE).blocked === null,
      ia: () => adversairesDe(buildAiInput(lu(e1), banc.getState)).some((x) => x.id === c.id),
      sort: () => castTargetBlock(banc.getState, lu(e1), FLECHE, c) === null,
      durees: () => { tickDurations(c, cat); const d = c.activeEffects!.find((e) => e.label === 'autre')!.duration; return d.scale === 'rounds' && d.left === 4; },
      contrecoup: () => c.castPenalties![0].roundsLeft === 4,
      nuit: () => { const avant = c.wounds.current; applyRecoveryDay(c, { sl: 2, success: true }, [], cat); return c.wounds.current > avant; },
    };
    const releve = () => Object.fromEntries(Object.entries(sites).map(([cle, lire]) => [cle, lire()]));
    monter();
    expect(releve()).toEqual(tableTotale(Object.keys(sites), () => true));
    monter();
    suspendre(c, { defaultDurationRounds: 5 });
    expect(releve()).toEqual(tableTotale(Object.keys(sites), () => false));
  });
  it('un mourant ne meurt pas de ses blessures pendant la stase', () => {
    const c = lu('h1');
    c.roundsAvantMortParCritiques = 1;
    suspendre(c, { defaultDurationRounds: 1 });
    roundDe(c);
    expect([c.dead ?? false, c.roundsAvantMortParCritiques]).toEqual([false, 1]);
  });
});

describe('l’horloge', () => {
  it('une échéance d’horloge recule de la durée de la stase', () => {
    const c = lu('h1'), depart = s().gameTime;
    applyOps(c, [{ op: 'immunitePsy', psychTypes: ['peur'] }], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'autre', source: { kind: 'sort', id: 'benediction-de-chance' }, now: depart, defaultUntilTime: depart + 30 });
    suspendre(c, { defaultUntilTime: depart + 60 });
    expect(suivreLaSuspension(c, depart + 40)).toBe(true);
    expect(suivreLaSuspension(c, depart + 40)).toBe(false);
    suivreLaSuspension(c, depart + 500);
    expect(c.activeEffects!.map((e) => e.duration)).toEqual([{ scale: 'clock', until: depart + 90 }, { scale: 'clock', until: depart + 60 }]);
  });
  it('par l’avance du temps, l’effet suspendu finit après la stase, au reste de sa durée', () => {
    banc.setState({ battle: null, mode: 'exploration' } as never);
    const h = () => s().party[0], depart = s().gameTime;
    applyOps(h(), [{ op: 'immunitePsy', psychTypes: ['peur'] }], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'autre', source: { kind: 'sort', id: 'benediction-de-chance' }, now: depart, defaultUntilTime: depart + 30 });
    suspendre(h(), { defaultUntilTime: depart + 60 });
    const portes = () => (h().activeEffects ?? []).map((e) => e.label);
    s().avancerLeTemps(45);
    expect(portes()).toEqual(['autre', 'stase de fixture']);
    s().avancerLeTemps(30);
    expect(portes()).toEqual(['autre']);
    s().avancerLeTemps(20);
    expect(portes()).toEqual([]);
  });
  it('la maladie ne perd aucun jour', () => {
    const apres = (suspendu: boolean) => {
      banc.setState({ battle: null, mode: 'exploration' } as never);
      const h = s().party[0];
      h.activeEffects = [];
      h.diseases = [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(9) }, s().catalogue)!];
      if (suspendu) suspendre(h, { defaultUntilTime: s().gameTime + 60 * 24 * 40 });
      s().avancerLeTemps(60 * 24 * 2);
      return s().party[0].diseases![0].minutesLeft;
    };
    expect([apres(true), apres(false)]).toEqual([9 * 1440, 7 * 1440]);
  });
});

it('la stase et ses échéances traversent la sauvegarde', () => {
  suspendre(lu('h1'), { defaultDurationRounds: 3 });
  banc.setState({ battle: { ...s().battle! } });
  const avant = structuredClone(lu('h1').activeEffects);
  const lue = lireSave(exporterLaSauvegarde(snapshotSave(s(), '2026-12-24T00:00:00Z')), null, s().catalogue);
  if (typeof lue === 'string') throw new Error(lue);
  const repris = chargerLaSave(lue, s().catalogue).etat.battle!.combatants.find((c) => c.id === 'h1')!;
  expect(repris.activeEffects).toEqual(avant);
  expect(tempsSuspendu(repris)).toBe(true);
});
