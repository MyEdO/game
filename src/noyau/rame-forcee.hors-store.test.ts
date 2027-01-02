/** Forcer la rame, sur une règle de fixture que le seul cœur 5e offre. CRB 032 l.69 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { hasCondition } from '../engine/conditions';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { garanti } from '../lib/garanti';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { applierDe } from './cascade';
import { trajetsDepuis } from './carteEnVue';
import { buildScene } from './mapSpec';
import { buildRiverDayCascade, continueRiverDayAfterCascade } from './riverVoyageFlow';
import type { WorldMap } from './worldMap';
import { buildRiverPlan } from './etatDeLaDescente';
import { baseHoursPerDay } from './devisDeTrajet';

let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const quai = (id: string) => buildScene({ id, label: id, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });
const carteDe = (mode: string): WorldMap => ({
  id: 'm', label: 'Le Reik',
  places: [{ id: lieuDeTest('A'), label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: lieuDeTest('B'), label: 'Aval', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }],
  routes: [{ id: 'r-reik', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 45, modes: [mode], voie: { id: 'fluvial' }, inns: true, perilDie: 0 }],
});

/** Un batelier et un garde au quai d'amont, la rivière navigable en `mode`. */
function embarquer(mode: string): void {
  seedBattleRng(7);
  const heros = (id: string, careerId: string, seed: number) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label: id, seed, id });
  const batelier = heros('r-gunnar', 'batelier', 11);
  garanti(batelier.skills.find((x) => x.id === 'ramer'), 'ramer', 'Compétence du batelier').advances = 50;
  get().fixerLeGroupe([batelier, heros('r-otto', 'garde', 12)]);
  get().chargerLeProjet({ scenes: [quai('quai-a'), quai('quai-b')], entryId: 'quai-a', worldMap: carteDe(mode), projet: null });
  set({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
}

describe('la rame forcée au départ (CRB 032 l.69)', () => {
  const RAME = {
    id: 'forcer-la-rame', type: 'regles', label: 'Rame de fixture', desc: '', source: sourceDuCoeur('5e'),
    tests: [{ id: 'forcer', label: 'Rame', source: sourceDuCoeur('5e'), test: { skill: { id: 'ramer' }, difficulty: 'intermediaire' } }],
    mouvementForce: { reussite: 2, stupefiante: 5, etat: { id: 'extenue' } },
  };
  const LIVRE = { ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [RAME]) };
  /** La journée de descente en `mode`, l'ordre donné ou non : ses étapes. */
  function journee(coeur: '4e' | '5e', mode: 'barque-fluviale' | 'barge-fluviale', rameForcee: boolean, windForce = 'leger') {
    banc = ouvrirLeBanc({ catalogue: composer(LIVRE, coeur === '5e' ? JEU_DE_TEST_5E.composition : { regles: {} }) });
    embarquer(mode);
    const r = get().worldMap!.routes[0];
    const plan = garanti(buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), r, mode, { rythme: rameForcee ? 1 : undefined }), 'r-reik', 'plan');
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce, windDir: 'arriere' } } });
    return buildRiverDayCascade(get, set, r).steps;
  }
  /** Joue la rame forcée au DR `sl` : les km du jour, ce que le rameur a gagné, ce qui est dit. */
  function jouer(reussi: boolean, sl: number) {
    const etape = garanti(journee('5e', 'barque-fluviale', true).find((s) => s.kind === 'fleuve-forcer-la-rame'), 'r-reik', 'rame forcée');
    const rameur = garanti(get().party.find((h) => h.id === etape.actorId), 'r-reik', 'rameur');
    const jouee = { ...etape, result: { roll: 32, target: 50, success: verdictFixe(reussi), sl: drFixe(sl) } };
    const rendu = applierDe('fleuve-forcer-la-rame')!(get, set, jouee, rameur, { steps: [jouee], index: 0 });
    return { km: get().travelPlan!.river!.day!.kmForces, etat: hasCondition(rameur, 'extenue', get().catalogue), dit: JSON.stringify(rendu) };
  }

  it('aux avirons, l’ordre ouvre avant la Navigation le Test du rameur, sous le seul cœur 5e', () => {
    const genres = journee('5e', 'barque-fluviale', true).map((s) => s.kind);
    expect(genres.indexOf('fleuve-forcer-la-rame')).toBe(genres.indexOf('fleuveNavigation') - 1);
    expect(journee('5e', 'barque-fluviale', true).find((s) => s.kind === 'fleuve-forcer-la-rame')).toMatchObject({ actorId: 'r-gunnar', difficulty: 'intermediaire' });
    for (const steps of [journee('5e', 'barque-fluviale', false), journee('5e', 'barge-fluviale', true), journee('4e', 'barque-fluviale', true)])
      expect(steps.some((s) => s.kind === 'fleuve-forcer-la-rame')).toBe(false);
  });
  it('réussi, le Mouvement gagné court toute la journée ; stupéfiant, davantage ; le rameur est Exténué dans tous les cas', () => {
    const heures = baseHoursPerDay(carteDe('barque-fluviale'));
    expect(jouer(true, 1)).toMatchObject({ km: 2 * heures, etat: true });
    expect(jouer(true, 5)).toMatchObject({ km: 5 * heures, etat: true });
    const rate = jouer(false, -2);
    expect(rate).toMatchObject({ km: undefined, etat: true });
    expect(rate.dit).not.toContain('rythmeForce');
  });
  it('la carte offre la rame forcée aux avirons du seul cœur 5e, et le départ qui la prend la commande', () => {
    const rythmes = (coeur: '4e' | '5e', mode: 'barque-fluviale' | 'barge-fluviale') => {
      journee(coeur, mode, false);
      set({ travelPlan: null });
      const { worldMap } = get();
      return trajetsDepuis(get(), worldMap!, worldMap!.places[0])[0].modes.filter((m) => m.mode.id === mode).map((m) => [m.rythme, m.geste.args.slice(-1)[0]]);
    };
    const forcee = rythmes('5e', 'barque-fluviale');
    expect(forcee.map(([rythme]) => rythme)).toEqual([null, 2]);
    expect(JSON.stringify(forcee[1][1])).toContain('"rythme":2');
    const barge = rythmes('5e', 'barge-fluviale');
    expect(barge.map(([rythme]) => rythme)).toEqual([null, null, 2]);
    expect(barge.map(([, conduite]) => JSON.stringify(conduite).includes('"propulsion":"avirons"'))).toEqual([false, true, true]);
    expect(rythmes('4e', 'barque-fluviale').map(([rythme]) => rythme)).toEqual([null]);
  });
  it('les km gagnés entrent dans ceux du jour, pas dans ceux d’une dérive', () => {
    const km = (kmForces: number | undefined, forceDrift: boolean) => {
      journee('5e', 'barque-fluviale', false);
      const { travelPlan } = get();
      set({ travelPlan: { ...travelPlan!, km: 999, river: { ...travelPlan!.river!, day: { baseKm: 20, kmEnEauMorte: 20, sens: 'aval', pourcentageDuVent: 0, forceDrift, kmForces } } } });
      continueRiverDayAfterCascade(get, set);
      return get().travelPlan!.log!.slice(-1)[0].kmTo;
    };
    expect(km(12, false)).toBeGreaterThan(km(undefined, false));
    expect(km(12, true)).toBe(km(undefined, true));
  });
});
