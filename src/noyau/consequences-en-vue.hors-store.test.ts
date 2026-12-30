/**
 * LES CONSÉQUENCES EN VUE (#4574 lot 3) : l'étape de cascade garde les faits que son jet a appliqués à côté de
 * leur lecture (`outcome`), et la rangée du jet les publie (`LigneDeJet.consequences`) — ton vu du groupe, rien
 * avant la révélation du jet figé d'une étape opposée.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { recueillirLesRumeurs } from './innFlow';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { buildScene } from './mapSpec';
import type { WorldMap } from './worldMap';
import { jetsEnVue } from './jetsEnVue';
import { projeter, rendreLaVue } from '../../hotes/texte/vue';
import type { CascadeStep } from './pendings/cascade';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { fixtureText } from '../i18n/fixtureText';
import { buildStageSteps } from './travelPostes';
import { startCascade } from './cascade';
import { applyEffects } from './effets/effets';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });
const get = () => banc.getState();

const CARTE: WorldMap = {
  id: 'm', label: 'Le Reik',
  places: [{ id: lieuDeTest('A'), label: 'Auberge du Cerf', pos: { x: 0, y: 0 }, scene: { id: 'auberge-a' }, services: [{ id: etablissementDeTest('cerf'), kind: { id: 'auberge' } }] }],
  routes: [],
};

/** Les rumeurs d'auberge ratées (EDOC 8 l.133), par « Tout résoudre » : l'étape validée, la cascade à son bilan. */
function rumeursRatees(): CascadeStep {
  seedBattleRng(42);
  get().fixerLeGroupe([createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 'h-artur' })]);
  get().chargerLeProjet({ scenes: [buildScene({ id: 'auberge-a', label: 'Auberge du Cerf', desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] })], entryId: 'auberge-a', worldMap: CARTE, projet: null });
  recueillirLesRumeurs(get, banc.setState, 'cerf');
  imposerLesD100(100);
  get().jetLancer('cascade');
  return get().pendingCascade!.participants[0];
}

describe('une étape de cascade garde ses faits appliqués', () => {
  it('l’Exténué des rumeurs ratées : son fait et sa ligne, posés ensemble à la validation', () => {
    const etape = rumeursRatees();
    expect(etape.faits).toEqual([{ genre: 'etat', cible: 'h-artur', camp: 'groupe', id: 'extenue', valeur: 1 }]);
    expect(etape.outcome?.map((l) => l.entree)).toContainEqual(expect.objectContaining({ sorte: 'fait', fait: { genre: 'etat', cible: 'h-artur', camp: 'groupe', id: 'extenue', valeur: 1 } }));
  });

  it('la rangée du jet publie la conséquence, ton vu des héros', () => {
    rumeursRatees();
    const [jet] = jetsEnVue(get());
    expect(jet.lignes[0].consequences).toEqual([{ genre: 'etat', valeur: 1, qui: 'h-artur', ton: 'echec', detail: { id: 'extenue' } }]);
  });

  it('l’hôte texte lit la conséquence sur la ligne du jet', () => {
    rumeursRatees();
    expect(rendreLaVue(projeter(get(), 0, 0)).find((l) => l.startsWith('jet cascade :'))).toMatch(/ ⇒ h-artur etat extenue \+1$/);
  });

  it('une étape opposée dont le jet figé n’est pas révélé ne publie aucune conséquence', () => {
    const etape = rumeursRatees();
    const p = get().pendingCascade!;
    const fige = { ...evaluateTest(40, cibleDuTest(50)), base: 50 };
    const opposee = (result: CascadeStep['result']): CascadeStep => ({ ...etape, result, meta: { ...etape.meta, opposed: { aT: fige, attackerId: 'adversaire', attackerName: fixtureText('Adversaire') } } });
    const enVue = (step: CascadeStep) => jetsEnVue({ ...get(), pendingCascade: { ...p, participants: [step] } }).flatMap((j) => j.lignes);
    expect(enVue(opposee(etape.result)).find((l) => l.consequences), 'révélé : la conséquence se publie').toBeDefined();
    expect(enVue(opposee(null)).some((l) => l.consequences), 'non révélé : aucune conséquence').toBe(false);
  });
});

describe('une rangée de bande garde ses faits appliqués', () => {
  it('l’Activité d’Étape ratée (EDOC 8 l.133) : le fait sur sa rangée, publié par la ligne de la rangée', () => {
    seedBattleRng(42);
    get().fixerLeGroupe([createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 'h-artur' })]);
    banc.setState({ travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { 'h-artur': { activityId: 'plein-air' } } } } as never);
    startCascade(get, banc.setState, { title: fixtureText('Étape'), purpose: 'travelDay', steps: buildStageSteps(get, banc.setState, 'groupe', 'beau', 'ete', 0).filter((s) => s.kind === 'etapePosteEnBande') });
    imposerLesD100(100);
    get().jetLancer('cascade');
    const [rangee] = get().pendingCascade!.participants.find((s) => s.kind === 'etapePosteEnBande')!.participants!;
    expect(rangee.faits).toEqual([{ genre: 'etat', cible: 'h-artur', camp: 'groupe', id: 'extenue', valeur: 1 }]);
    const [jet] = jetsEnVue(get());
    expect(jet.lignes[0].consequences).toEqual([{ genre: 'etat', valeur: 1, qui: 'h-artur', ton: 'echec', detail: { id: 'extenue' } }]);
  });
});

describe('une rangée de bande que sa garde fait manquer (VDM 12 l.318)', () => {
  it('garde ses faits sur sa rangée', () => {
    seedBattleRng(42);
    get().fixerLeGroupe([createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 'h-artur' })]);
    applyEffects(get, banc.setState, [{ type: 'ops', on: 'heros', heroId: 'h-artur', ops: [{ op: 'testDAgir', tests: [{ skill: { id: 'calme' }, difficulty: 'accessible' }], avantUnTest: { sauf: ['calme'] } } as never] }], undefined, undefined, { heroId: 'h-artur' });
    banc.setState({ travelPlan: { routeId: 'r', km: 24, etapes: 1, postes: { 'h-artur': { activityId: 'plein-air' } } } } as never);
    startCascade(get, banc.setState, { title: fixtureText('Étape'), purpose: 'travelDay', steps: buildStageSteps(get, banc.setState, 'groupe', 'beau', 'ete', 0).filter((s) => s.kind === 'etapePosteEnBande') });
    imposerLesD100(1, 100);
    get().jetLancer('cascade');
    const [postes, garde] = get().pendingCascade!.participants;
    expect([garde.teste, garde.result?.success]).toEqual([{ skill: { id: 'calme' } }, false]);
    expect(postes.participants![0].faits).toEqual([{ genre: 'etat', cible: 'h-artur', camp: 'groupe', id: 'extenue', valeur: 1 }]);
  });
});

describe('une étape de nuit publie la perte de Blessures que son dé décide', () => {
  it('la Faim aggravée (LDB 18 l.342) : la privation, puis la perte réelle et sa mitigation, sur l’étape du dé', () => {
    const artur = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'marchand', label: 'Artur', seed: 11, id: 'h-artur' });
    artur.hunger = { days: 1, tests: 0, failures: 1 };
    get().fixerLeGroupe([artur]);
    banc.setState({ pendingCascade: null, journal: [], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0 } as never);
    get().avancerLeTemps(MINUTES_PER_DAY);
    imposerLesD100(100);
    get().jetLancer('cascade');
    const { participants } = get().pendingCascade!;
    expect(participants.find((s) => s.kind === 'faim')!.participants![0].faits, 'le Test raté attend son dé').toBeUndefined();
    const id = participants.find((s) => s.kind === 'privationDe')!.id;
    get().jetLancer('cascadeTirage', id);
    get().jetValider('cascade');
    const etape = get().pendingCascade!.participants.find((s) => s.id === id)!;
    const mitigation = { pa: 'ignores', be: 'deduit' } as const;
    const baisseDuMaximum = expect.not.objectContaining({ mitigation: expect.anything() });
    expect(etape.faits?.filter((f) => f.genre === 'blessures')).toEqual([
      expect.objectContaining({ genre: 'blessures', cible: 'h-artur' }), expect.objectContaining({ genre: 'blessures', cible: 'h-artur', mitigation }),
    ]);
    expect(etape.faits?.filter((f) => f.genre === 'blessures')[0]).toEqual(baisseDuMaximum);
    const consequences = jetsEnVue(get()).flatMap((j) => j.lignes).flatMap((l) => l.consequences ?? []);
    expect(consequences.map((c) => c.genre)).toEqual(['privation', 'blessures', 'blessures']);
    expect(consequences[2]).toEqual(expect.objectContaining({ qui: 'h-artur', detail: { mitigation } }));
  });
});
