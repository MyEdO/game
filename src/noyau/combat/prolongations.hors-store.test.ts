/** Le lanceur d'un Sort « + » le prolonge à sa fin : un Test pour tous ses porteurs et toutes ses zones. LDB 47 l.309 ; LRCC 23 l.107 */
import { COND } from '../../engine/etatsNommes';
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { avanceEtapeCascade, naitreDOffice } from '../cascade.testkit';
import { lesDesA } from '../battleRng.testkit';
import { combattantDeTest, blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { projeterLesEtats } from '../../engine/conditions';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { applyOps } from '../../engine/ops';
import type { ActiveEffect, Combatant } from '../../engine/types';
import { testScene } from '../../scenes/scene.testkit';
import { garderLesFichesDesPnj } from '../combatPlacement';
import { ficheDuPnjDeScene, fichesGardees } from '../monde/sceneNpc';
import { sansPriere } from '../pnjPriant.testkit';
import { poserLesSorts, sortDeTest } from '../sortDeTest.testkit';
import type { BattleZone } from '../monde/zones';
import { franchirLeTour } from './passageDuTour';

const SORT = sortDeTest('sort-prolongeable', { label: 'Sort prolongeable', duration: { kind: 'rounds', value: 1, plus: true } });
const BREF = sortDeTest('sort-bref', { label: 'Sort bref', duration: { kind: 'rounds', value: 1 } });
const AUTRE = sortDeTest('autre-sort-prolongeable', { label: 'Autre sort', duration: { kind: 'rounds', value: 1, plus: true } });
poserLesSorts(SORT, BREF, AUTRE);

const effetDe = (casterId: string, duration: ActiveEffect['duration'] = { scale: 'rounds', left: 1 }): ActiveEffect => ({
  label: SORT.label, characteristic: 'agilite', bonus: 5, duration, sourceSpellId: SORT.id, spell: { spellId: SORT.id, ni: 0, casterId, label: SORT.label },
});
const zoneDe = (casterId: string, spellId: string, duration: BattleZone['duration'] = { scale: 'rounds', left: 1 }): BattleZone => ({
  label: spellId, tiles: [{ x: 1, y: 1 }], duration, casterId, source: { kind: 'sort', id: spellId, lancer: { parId: casterId, dr: 0 } },
});

function heros(id: string): Combatant {
  return combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { 'force-mentale': 50 }, wounds: blessuresDeBase(10) });
}

const etapes = (banc: Banc, kind: string) => (banc.getState().pendingCascade?.participants ?? []).filter((e) => e.kind === kind);
const durees = (c: Combatant | undefined) => (c?.activeEffects ?? []).map((e) => [e.duration.scale === 'rounds' ? e.duration.left : 'horloge', e.awaitingExtension ?? false]);

describe('en combat', () => {
  function enCombat() {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    banc.setState({ party: [heros('mage'), heros('allie')] });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const ennemi = b.combatants.find((c) => c.camp === 'ennemis')!.id;
    const lire = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
    const finDuRound = (de = 5) => {
      const vivant = banc.getState().battle!;
      banc.setState({ battle: { ...vivant, turn: vivant.order.length - 1 }, pendingCascade: null });
      lesDesA(de, 50, () => franchirLeTour(banc.getState, banc.setState));
    };
    return { banc, ennemi, lire, finDuRound };
  }

  it('deux porteurs, un lanceur : une offre et un Test à son siège, qui valent pour les deux', () => {
    const { banc, ennemi, lire, finDuRound } = enCombat();
    lire('allie').activeEffects = [effetDe('mage')];
    lire(ennemi).activeEffects = [effetDe('mage')];
    finDuRound();
    expect(etapes(banc, 'sortProlongeChoix').map((e) => e.actorId)).toEqual(['mage']);
    avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    expect(etapes(banc, 'sortProlongeTest').map((e) => e.actorId)).toEqual(['mage']);
    avanceEtapeCascade(banc.getState, () => 5);
    expect([durees(lire('allie')), durees(lire(ennemi))]).toEqual([[[1, false]], [[1, false]]]);
  });

  it('le Sort d’un adversaire sur un héros : l’adversaire teste, le héros ne reçoit rien', () => {
    for (const [fm, attendu] of [[90, [[1, false]]], [5, []]] as const) {
      const { banc, ennemi, lire, finDuRound } = enCombat();
      lire('allie').activeEffects = [effetDe(ennemi)];
      lire(ennemi).characteristics['force-mentale'] = fm;
      finDuRound(50);
      expect(etapes(banc, 'sortProlongeChoix')).toEqual([]);
      expect(durees(lire('allie')), `Force Mentale ${fm}`).toEqual(attendu);
    }
  });

  it('deux effets du même Sort consomment le dé d’un seul Test de l’adversaire', () => {
    const { banc, ennemi, lire, finDuRound } = enCombat();
    lire(ennemi).characteristics['force-mentale'] = 90;
    lire('allie').activeEffects = [effetDe(ennemi), effetDe(ennemi)];
    const avant = banc.getState().battle!.log.length;
    finDuRound();
    expect(durees(lire('allie'))).toEqual([[1, false], [1, false]]);
    expect(banc.getState().battle!.log.slice(avant).filter((e) => e.entree.sorte === 'jet')).toHaveLength(1);
  });

  it('ce qu’une op pose pour une durée à elle finit à son heure, le Sort prolongé ou non (LRCC 23 l.497)', () => {
    const { lire, finDuRound } = enCombat();
    applyOps(lire('allie'), [{ op: 'effetDurable', effet: 'yeux-pleins-de-cendres', durationRounds: 1 }, { op: 'effetDurable', effet: 'distrait' }], {
      auteurId: 'mage', idNeuf: idsDeTest, caster: lire('mage'), sourceSpellId: SORT.id, sourceSpell: effetDe('mage').spell!, defaultDurationRounds: 1,
    });
    finDuRound();
    expect(lire('allie').activeEffects!.map((e) => [e.effectId, e.awaitingExtension ?? false])).toEqual([['distrait', true]]);
  });

  it('un lanceur hors d’action ou disparu ne prolonge rien', () => {
    const { banc, lire, finDuRound } = enCombat();
    projeterLesEtats(lire('mage'), [{ id: COND.inconscient, value: 1 }]);
    lire('allie').activeEffects = [effetDe('mage'), effetDe('parti-depuis')];
    finDuRound();
    expect(etapes(banc, 'sortProlongeChoix')).toEqual([]);
    expect(durees(lire('allie'))).toEqual([]);
  });

  it('la zone d’un Sort « + » attend son lanceur ; celle d’un autre Sort se dissipe', () => {
    for (const [choix, attendu] of [['oui', [{ scale: 'rounds', left: 1 }]], ['non', []]] as const) {
      const { banc, finDuRound } = enCombat();
      banc.setState((s) => ({ battle: { ...s.battle!, zones: [zoneDe('mage', SORT.id), zoneDe('mage', BREF.id)] } }));
      finDuRound();
      expect(etapes(banc, 'sortProlongeChoix').map((e) => e.actorId)).toEqual(['mage']);
      avanceEtapeCascade(banc.getState, undefined, () => choix);
      if (choix === 'oui') avanceEtapeCascade(banc.getState, () => 5);
      expect((banc.getState().battle!.zones ?? []).map((z) => z.duration), choix).toEqual(attendu);
    }
  });
});

describe('hors combat', () => {
  function enScene() {
    const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
    banc.setState({ party: [heros('mage'), heros('allie')] });
    banc.getState().lancerLaScene(testScene());
    naitreDOffice(banc.getState);
    return { banc, t0: banc.getState().gameTime, lire: (id: string) => banc.getState().party.find((c) => c.id === id) };
  }

  it('le lanceur prolonge le Sort que porte un autre', () => {
    const { banc, t0, lire } = enScene();
    lire('allie')!.activeEffects = [effetDe('mage', { scale: 'clock', until: t0 + 3 })];
    banc.getState().avancerLeTemps(10);
    expect(etapes(banc, 'sortProlongeChoix').map((e) => e.actorId)).toEqual(['mage']);
    avanceEtapeCascade(banc.getState, undefined, () => 'non');
    expect(durees(lire('allie'))).toEqual([]);
    expect(banc.getState().gameTime).toBe(t0 + 10);
  });

  it('la zone posée en scène s’offre au Round de sa fin, puis au suivant', () => {
    const { banc, t0 } = enScene();
    banc.setState((s) => ({ scene: { ...s.scene!, zonesPosees: [zoneDe('mage', SORT.id, { scale: 'clock', until: t0 + 3 })] } }));
    banc.getState().avancerLeTemps(10);
    avanceEtapeCascade(banc.getState, undefined, () => 'oui');
    avanceEtapeCascade(banc.getState, () => 5);
    expect(banc.getState().scene!.zonesPosees?.map((z) => z.duration)).toEqual([{ scale: 'clock', until: t0 + 4 }]);
    avanceEtapeCascade(banc.getState, undefined, () => 'non');
    expect(banc.getState().scene!.zonesPosees ?? []).toEqual([]);
    expect(banc.getState().gameTime).toBe(t0 + 10);
  });

  describe('un PNJ gardé porte le Sort d’un héros et celui d’un PNJ', () => {
    /** La brute porte SORT du mage et AUTRE de la sœur, qui échouent ensemble : le Test de la sœur se joue avant le choix du mage. */
    function gardes() {
      const banc = ouvrirLeBanc({ graine: 1, desFixes: true });
      banc.setState({ party: [heros('mage')] });
      const depart = testScene().entities.find((e) => e.kind === 'heroStart')!;
      banc.getState().lancerLaScene({ ...testScene(), entities: [depart, sansPriere('soeur'), sansPriere('brute', { x: 14, y: 10 })], encounters: [] });
      naitreDOffice(banc.getState);
      const fin = { scale: 'clock', until: banc.getState().gameTime + 3 } as const;
      const [brute, soeur] = ['brute', 'soeur'].map((id) => ficheDuPnjDeScene(banc.getState(), id, null)!);
      brute.activeEffects = [{ ...effetDe('soeur', fin), sourceSpellId: AUTRE.id, spell: { spellId: AUTRE.id, ni: 0, casterId: 'soeur', label: AUTRE.label } }, effetDe('mage', fin)];
      garderLesFichesDesPnj(banc.getState, banc.setState, [brute, soeur]);
      return { banc, lire: () => fichesGardees(banc.getState()).find((g) => g.fiche.id === 'brute')?.fiche };
    }

    it.each(['non', 'oui'])('le héros qui choisit « %s » tranche le sien', (choix) => {
      const { banc, lire } = gardes();
      const t0 = banc.getState().gameTime;
      lesDesA(96, 96, () => banc.getState().avancerLeTemps(3));
      expect(etapes(banc, 'sortProlongeChoix').map((e) => e.actorId)).toEqual(['mage']);
      avanceEtapeCascade(banc.getState, undefined, () => choix);
      if (choix === 'oui') avanceEtapeCascade(banc.getState, () => 5);
      expect((lire()?.activeEffects ?? []).map((e) => [e.sourceSpellId, e.duration, e.awaitingExtension ?? false]))
        .toEqual(choix === 'oui' ? [[SORT.id, { scale: 'rounds', left: 1 }, false]] : []);
      expect([banc.getState().gameTime, banc.getState().pnjsHeberges]).toEqual([t0 + 3, []]);
    });
  });
});
