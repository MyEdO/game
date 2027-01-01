/** CRB 037 l.55-59, #6164 c.7652158286 */
import { expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDeLieuSchema } from '../data/schemas/grammaire/lieu';
import { blesseDeTest } from '../engine/combattantDeTest.testkit';
import { LIVRE_D_EXPOSITION } from '../engine/expositionDeTest.testkit';
import { exposureFailureRank } from '../engine/exposure';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { TEMPERATURES_DE_TEST, TEMPS_DE_TEST } from './meteoDuLieu.testkit';
import { emptyScene } from './monde/sceneNeuve';

const { regles: _regles, ...base } = livreDe(catalogueDuBanc());
const documents = {
  ...base,
  'regles.json': [...(base['regles.json'] ?? []), ...LIVRE_D_EXPOSITION['regles.json']],
  'skills.json': LIVRE_D_EXPOSITION['skills.json'],
  'weather.json': {
    ...base['weather.json']!,
    conditions: [...TEMPS_DE_TEST, { id: 'sec', label: 'Temps clément', icon: 'meteo/beau' }],
    temperatures: TEMPERATURES_DE_TEST.map(({ id, label, testEveryHours, difficulty, exposure, source }) =>
      ({ id, label, testEveryHours, difficulty, exposure, source })),
  },
  'stakes.json': ['exposition-nocturne', 'soif'].map((id) => ({
    id, type: 'stakes' as const, label: id, cascade: 'nuit' as const, template: 'Résister.', form: 'descripteur' as const,
    source: { book: 'core-rulebook-5e', page: 170 },
  })),
} satisfies LivreDeTest;
const debut = 9 * 60;

function installer(temps: 'neige' | 'blizzard', coeur: '4e' | '5e' = '5e', penurie = false) {
  const catalogue = composer(documents, { coeur, regles: penurie ? { 'penurie-d-eau': true } : {} });
  const { getState: get, setState: set } = ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true });
  const scene = emptyScene('attente', 10, 10, catalogue);
  scene.meteo = { temps: { id: temps } };
  const party = ['a', 'b'].map((id) => blesseDeTest(10, { id, camp: 'groupe', progression: coeur === '5e' ? '5e' : undefined, fate: 0, characteristics: { endurance: 40 } }));
  set({ scene, party, battle: null, gameTime: debut });
  function attendre(minutes: number, de = 1) {
    get().laisserPasserLeTemps(minutes);
    return draineEtapes(get, 30, () => de).filter((e) => e.kind === 'exposition-nocturne');
  }
  return { get, set, scene, attendre };
}

it.each([['neige', 240], ['blizzard', 120]] as const)('huit heures de %s, une bande à chaque échéance', (temps, periode) => {
  const { get, set } = installer(temps);
  get().laisserPasserLeTemps(480);
  expect(get().gameTime).toBe(debut + periode);
  set({ pendingCascade: structuredClone(get().pendingCascade) });
  const bandes = draineEtapes(get, 30, () => 1).filter((e) => e.kind === 'exposition-nocturne');
  expect(bandes).toHaveLength(480 / periode);
  expect(new Set(bandes.map((b) => b.id)).size).toBe(bandes.length);
  for (const bande of bandes) expect(bande.participants?.map((h) => h.id)).toEqual(['a', 'b']);
  expect(get().gameTime).toBe(debut + 480);
});

it('les petites attentes exposent les deux héros et laissent le reliquat suivant', () => {
  const { get, attendre } = installer('neige');
  expect(attendre(239)).toHaveLength(0);
  expect(attendre(2, 100)).toHaveLength(1);
  expect(attendre(238)).toHaveLength(0);
  expect(attendre(1, 100)).toHaveLength(1);
  expect(get().party.map((h) => exposureFailureRank(h, 'froid', get().catalogue))).toEqual([3, 3]);
});

it('une protection individuelle expire en cours de lot', () => {
  const { get, attendre } = installer('blizzard');
  get().party[0].activeEffects = [{ label: 'Abri', bonus: 0, weatherImmune: true, duration: { scale: 'clock', until: debut + 30 } }];
  expect(attendre(150).map((b) => b.participants?.map((p) => p.id))).toEqual([['b'], ['a']]);
  expect(get().gameTime).toBe(debut + 150);
});

it.each(['intérieur', 'temps clément', 'autre avance'] as const)('interruption par %s', (cause) => {
  const { get, set, scene, attendre } = installer('neige');
  expect(attendre(239)).toHaveLength(0);
  if (cause === 'autre avance') get().avancerLeTemps(480);
  else {
    set({ scene: cause === 'intérieur' ? { ...scene, ambiance: 'interieur' } : { ...scene, meteo: { temps: { id: 'sec' } } } });
    expect(attendre(480)).toHaveLength(0);
    set({ scene });
  }
  expect(attendre(1)).toHaveLength(0);
  expect(get().gameTime).toBe(debut + 720);
});

it('le voyage garde son calendrier ; au cœur 4e, l’attente expose à la cadence de la température (LDB 18 l.326)', () => {
  const { set, attendre } = installer('neige');
  set({ travelPlan: {
    routeId: 'r', fromPlaceId: idDeLieuSchema.parse('a'), toPlaceId: idDeLieuSchema.parse('b'),
    mode: 'pied', hoursPerDay: 8, km: 24, kmDone: 1, diseasesAtStart: [], interrupted: true,
  } });
  expect(attendre(480)).toHaveLength(0);
  expect(installer('blizzard', '4e').attendre(480)).toHaveLength(480 / 120);
});

it.each([
  ['neige', 21, [24, 25, 29]],
  ['blizzard', 21, [23, 24, 25, 27, 29]],
  ['neige', 20, [24, 24, 28]],
] as const)('le Test de soif à minuit précède l’exposition suivante (%s, départ à %i h)', (temps, depart, heures) => {
  const { get, set } = installer(temps, '5e', true);
  set({ gameTime: depart * 60, lastUpkeepDay: 0, derniereAubeDeLaReserve: 0 });
  get().laisserPasserLeTemps(480);
  const horaires: number[] = [];
  const bandes = draineEtapes(get, 30, (_etape, ligne) => {
    if (ligne?.id === 'a') {
      expect(get().pendingCascade?.purpose).toBe('upkeep');
      expect(get().suspendedCascades).toHaveLength(0);
      horaires.push(get().gameTime / 60);
    }
    return 1;
  }).filter((e) => e.kind === 'soif' || e.kind === 'exposition-nocturne');
  expect(horaires).toEqual(heures);
  expect(bandes.map((b) => b.kind)).toEqual(heures.map((_, i) => i === heures.findIndex((h) => h === 24) ? 'soif' : 'exposition-nocturne'));
  expect(new Set(bandes.map((b) => b.id)).size).toBe(bandes.length);
  expect(get().gameTime).toBe((depart + 8) * 60);
});
