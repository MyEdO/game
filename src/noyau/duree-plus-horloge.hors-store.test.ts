/**
 * DURÉE D'HORLOGE « + » ET PROLONGATION HORS COMBAT : « lorsque le Sort doit prendre fin, vous pouvez effectuer un Test de
 * Force Mentale pour prolonger la Durée pour +1 Round ». Un effet d'horloge « + » échu est gelé par la purge d'horloge et
 * offert dans la fin de Round où il échoit, en combat comme dans les Rounds écoulés hors combat ; le porteur hors
 * d'action renonce. LDB 47 l.309 ; LRCC 23 l.107 ; LDB 16 l.113
 */
import { describe, it, expect, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, type ChoisitCle, type PoseDe, naitreDOffice } from './cascade.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { sortDeTest } from './sortDeTest.testkit';
import { poserLaPrierePnj, SOEUR, sansPriere } from './pnjPriant.testkit';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { garderLesFichesDesPnj } from './combatPlacement';
import { runDailyUpkeep } from './upkeep';
import { FIN } from '../engine/journal.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Flow } from '../engine/flowCore';
import type { Scene } from './monde/scene';
import { lesDesA } from './battleRng.testkit';
import { franchirLeTour } from './combat/passageDuTour';
import { jouerLEntretienDesRoundsEcoules } from './outOfCombatUpkeep';
import { testScene } from '../scenes/scene.testkit';
import { modalOwnerOf } from './modalArbiter';
import { seatOwns } from './sieges';
import { initialNet } from './etat';
import { projeterLesEtats } from '../engine/conditions';
import type { ActiveEffect, Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { COND } from '../engine/etatsNommes';

afterEach(() => { vi.restoreAllMocks(); });

const SOUILLURE = sortDeTest('souillure-d-horloge', { duration: { kind: 'clock', value: { bonusOf: 'force-mentale' }, unite: 'minutes', plus: true } });
poserLaPrierePnj([SOUILLURE]);

/** L'effet d'horloge « + » de `SOUILLURE`, échu à la minute `until`. */
const souillure = (until: number): ActiveEffect => ({ label: 'Souillure', bonus: 0, duration: { scale: 'clock', until }, sourceSpellId: SOUILLURE.id });
/** Un effet témoin en Rounds, sans « + » : son décompte dit le Round joué. */
const temoin = (left: number): ActiveEffect => ({ label: 'Témoin', bonus: 5, characteristic: 'agilite', duration: { scale: 'rounds', left } });

function heros(id: string, fm: number, effets: ActiveEffect[]): Combatant {
  const c = combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { 'force-mentale': fm }, wounds: blessuresDeBase(10) });
  c.activeEffects = effets;
  return c;
}

const etapeCourante = (banc: Banc): CascadeStep | undefined => {
  const p = banc.getState().pendingCascade;
  return p?.participants[p.cursor];
};
const effetsDe = (banc: Banc, id: string) => (banc.getState().party.find((c) => c.id === id)?.activeEffects ?? [])
  .map((e) => [e.label, e.duration.scale === 'rounds' ? e.duration.left : 'horloge', e.awaitingExtension ?? false]);

describe('hors combat : l’offre tombe au Round de l’échéance (LDB 47 l.309 ; LRCC 23 l.107)', () => {
  function avance(fm = 50): { banc: Banc; t0: number } {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    const t0 = banc.getState().gameTime;
    banc.setState({ party: [heros('h', fm, [souillure(t0 + 3), temoin(10)])] });
    banc.getState().avancerLeTemps(10);
    return { banc, t0 };
  }
  const joue = (banc: Banc, choisir?: ChoisitCle, poser?: PoseDe) => avanceEtapeCascade(banc.getState, poser, choisir);

  it('au Round 3, une seule étape de choix attend, à son siège, et le témoin reste figé tant qu’elle attend', () => {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true, etat: { net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { h: 1 }, slots: [0, 1, 0, 0] } } });
    const t0 = banc.getState().gameTime;
    banc.setState({ party: [heros('h', 50, [souillure(t0 + 3), temoin(10)])] });
    banc.getState().avancerLeTemps(10);
    const p = banc.getState().pendingCascade!;
    expect(p.participants.filter((x) => x.kind === 'sortProlongeChoix' && !x.chosen).map((x) => x.actorId)).toEqual(['h']);
    expect(etapeCourante(banc)).toMatchObject({ kind: 'sortProlongeChoix', actorId: 'h' });
    expect(effetsDe(banc, 'h')).toEqual([['Souillure', 'horloge', true], ['Témoin', 7, false]]);
    expect(modalOwnerOf(banc.getState())).toBe('h');
    expect([seatOwns(banc.getState(), 0, 'h'), seatOwns(banc.getState(), 1, 'h')]).toEqual([false, true]);
    expect(JSON.parse(JSON.stringify(p)), 'la séquence en attente traverse une sauvegarde').toEqual(p);
  });

  it('Renoncer : l’effet part, les Rounds vont au bout', () => {
    const { banc } = avance();
    joue(banc, () => 'non');
    expect(effetsDe(banc, 'h')).toEqual([]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('Oui et réussite : +1 Round, puis une nouvelle offre au Round 4', () => {
    const { banc } = avance(80);
    joue(banc, () => 'oui');
    expect(etapeCourante(banc)).toMatchObject({ kind: 'sortProlongeTest', actorId: 'h' });
    joue(banc, undefined, () => 5);
    expect(etapeCourante(banc)).toMatchObject({ kind: 'sortProlongeChoix', actorId: 'h' });
    expect(effetsDe(banc, 'h')).toEqual([['Souillure', 0, true], ['Témoin', 6, false]]);
  });

  it('Oui et échec : l’effet part, les Rounds vont au bout', () => {
    const { banc } = avance(10);
    joue(banc, () => 'oui');
    joue(banc, undefined, () => 96);
    expect(effetsDe(banc, 'h')).toEqual([]);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('un héros inconscient renonce : l’effet échu part sans offre (LDB 16 l.113)', () => {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    const t0 = banc.getState().gameTime;
    const h = heros('h', 50, [souillure(t0 + 3), temoin(10)]);
    projeterLesEtats(h, [{ id: COND.inconscient, value: 1 }]);
    banc.setState({ party: [h] });
    banc.getState().avancerLeTemps(10);
    expect(banc.getState().pendingCascade?.participants.some((x) => x.kind === 'sortProlongeChoix') ?? false).toBe(false);
    expect(effetsDe(banc, 'h')).toEqual([]);
  });

  it('au repos, les Rounds se jouent avant l’horloge : l’offre tombe au Round de l’échéance', () => {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    const t0 = banc.getState().gameTime;
    banc.setState({ party: [heros('h', 50, [souillure(t0 + 30), temoin(60)])] });
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, t0 + 60);
    expect(etapeCourante(banc)).toMatchObject({ kind: 'sortProlongeChoix', actorId: 'h' });
    expect(effetsDe(banc, 'h')).toEqual([['Souillure', 'horloge', true], ['Témoin', 30, false]]);
  });
});

describe('au repos, une fin d’effet d’horloge à Test rend la main avant la fin du Round', () => {
  const TEST_DE_FIN: Flow = { kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'intermediaire', stake: { authored: 'Ce que la fin de la veille met en jeu.' } }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } };

  it('la boucle s’arrête sur le Test de fin avant `endOfRound`, et la dissipation attend le bilan', () => {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    const t0 = banc.getState().gameTime;
    banc.setState({ party: [heros('h', 50, [{ label: 'Veille', bonus: 0, duration: { scale: 'clock', until: t0 + 5 }, flowAtExpiry: TEST_DE_FIN }, temoin(60)])] });
    jouerLEntretienDesRoundsEcoules(banc.getState, banc.setState, 60, t0 + 60);
    expect(etapeCourante(banc)).toMatchObject({ kind: 'testDeclenche', actorId: 'h' });
    expect(effetsDe(banc, 'h'), 'le Round 5 n’a pas encore décompté le témoin').toEqual([['Témoin', 56, false]]);
    banc.setState({ gameTime: t0 + MINUTES_PER_DAY });
    const bilan = runDailyUpkeep(banc.getState, banc.setState, { onDeferTest: () => {}, onContagion: () => {}, onCamp: () => {} }).map(({ entree }) => entree);
    expect(bilan).toContainEqual(FIN(banc.getState().party[0], 'Veille'));
  });
});

describe('le PNJ gardé tranche en ligne sur sa copie hébergée, réécrite sous sa scène', () => {
  const SCENE = 'scene-de-la-soeur';
  const depart = () => testScene().entities.find((e) => e.kind === 'heroStart')!;
  const scene = (): Scene => ({ ...testScene(), id: SCENE, entities: [depart(), SOEUR, sansPriere('brute')], encounters: [] });

  it.each([[90, 5, [[1, false]]], [5, 96, []]] as const)('Force Mentale %s, d100 %s', (fm, d100, attendu) => {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    banc.setState({ party: [heros('h', 50, [])], battle: null, pendingCascade: null, net: initialNet() });
    banc.getState().lancerLaScene(scene());
    naitreDOffice(banc.getState);
    const t0 = banc.getState().gameTime;
    const fiche = ficheDuPnjDeScene(banc.getState(), SOEUR.id, null)!;
    fiche.characteristics['force-mentale'] = fm;
    fiche.activeEffects = [souillure(t0 + 10)];
    garderLesFichesDesPnj(banc.getState, banc.setState, [fiche]);
    lesDesA(5, d100, () => banc.getState().avancerLeTemps(10));
    const gardee = banc.getState().fichesDesPnj.find((g) => g.sceneId === SCENE && g.fiche.id === SOEUR.id)!.fiche;
    expect((gardee.activeEffects ?? []).map((e) => [e.duration.scale === 'rounds' ? e.duration.left : 'horloge', e.awaitingExtension ?? false])).toEqual(attendu);
    expect(banc.getState().pnjsHeberges).toEqual([]);
  });
});

describe('en combat : l’offre tombe dans la fin de Round où l’horloge échoit', () => {
  function enCombat(): { banc: Banc; h: Combatant; fort: Combatant; faible: Combatant } {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    banc.setState({ party: [heros('h', 50, [])] });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const until = banc.getState().gameTime + 1;
    const h = b.combatants.find((c) => c.camp === 'groupe')!;
    const [fort, faible, inconscient] = b.combatants.filter((c) => c.camp === 'ennemis');
    h.activeEffects = [souillure(until)];
    fort.characteristics['force-mentale'] = 90;
    faible.characteristics['force-mentale'] = 5;
    for (const e of [fort, faible, inconscient]) e.activeEffects = [souillure(until)];
    inconscient.characteristics['force-mentale'] = 90;
    projeterLesEtats(inconscient, [{ id: COND.inconscient, value: 1 }]);
    banc.setState({ battle: { ...b, turn: b.order.length - 1 }, pendingCascade: null });
    return { banc, h, fort, faible };
  }

  it('le héros reçoit son choix dans CETTE fin de Round ; les ennemis sont tranchés au même franchissement', () => {
    const { banc, h, fort, faible } = enCombat();
    lesDesA(5, 50, () => franchirLeTour(banc.getState, banc.setState));
    const choix = banc.getState().pendingCascade!.participants.filter((x) => x.kind === 'sortProlongeChoix');
    expect(choix.map((x) => x.actorId)).toEqual([h.id]);
    const ennemis = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis');
    expect(ennemis.map((e) => (e.activeEffects ?? []).map((x) => [x.duration.scale === 'rounds' ? x.duration.left : 'horloge', x.awaitingExtension ?? false])))
      .toEqual([[[1, false]], [], []]);
    expect([fort.id, faible.id]).toEqual(ennemis.slice(0, 2).map((e) => e.id));
  });
});
