import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { testScene } from '../scenes/scene.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { jetsEnVue } from './jetsEnVue';
import { extendedTestStep } from '../engine/paliersDeTest';
import { evaluateTest, cibleDuTest, estJete } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { focalisationAboutie } from '../engine/magic';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import { nomDe } from '../engine/nom';
import { buildAiInput } from './combat/vueIA';
import { isImportantEvent } from './combatLog';

/** Sort d'Arcane de la fixture, à NI 7. */
const SORT = 'sort-a-focaliser-de-la-fixture';
const NI = 7;
/** Projectile d'Arcane offensif de la fixture, à NI 12 : peu fiable d'un jet, l'IA le focalise. */
const SORT_DE_VOIE = 'sort-de-voie-de-la-fixture';
const CAT = (() => {
  const base = livreDe(catalogueDuBanc(SANS_DEROUTE));
  return catalogueDeTest({ ...base, 'spells.json': [...(base['spells.json'] ?? []), {
    id: SORT, type: 'spells', label: 'Sort à focaliser', ecole: 'Magie des Arcanes', subType: null, famille: 'arcane', cn: NI,
    range: { kind: 'self' }, target: { kind: 'self' }, duration: null, desc: 'Texte.', source: { book: 'livre-de-base', page: 1 },
  }, {
    id: SORT_DE_VOIE, type: 'spells', label: 'Sort de voie', ecole: 'Magie des Arcanes', subType: null, famille: 'arcane', cn: 12, missile: true, damage: 12,
    range: { kind: 'distance', value: 40, unite: 'm' }, target: { kind: 'single' }, duration: { kind: 'instant' }, desc: 'Texte.', source: { book: 'livre-de-base', page: 1 },
  }] as never });
})();
/** Valeur de Focalisation du lanceur de la fixture : FM 40 + 10 Augmentations, Test Intermédiaire. */
const VALEUR = 50;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: CAT }); });
afterEach(() => { vi.restoreAllMocks(); });

const lanceurDeFixture = (): Combatant => combattantDeTest({
  id: 'mage', label: 'Mage', camp: 'groupe', characteristics: { 'force-mentale': 40 },
  skills: [{ id: 'focalisation', characteristic: 'force-mentale', advances: 10 }],
  spells: [SORT],
});
/** L'étape de Focalisation de la cascade ouverte. */
const etape = () => banc.getState().pendingCascade?.participants.find((s) => s.kind === 'focalisation');
const focusDe = (id: string) => [...(banc.getState().battle?.combatants ?? []), ...banc.getState().party].find((c) => c.id === id)?.focus;

describe('Focalisation : une étape de la cascade (LDB 46 l.131-135)', () => {
  it('focaliserLeSort ouvre l’étape étendue vers le NI du Sort, que la fenêtre sert en Test étendu', () => {
    const mage = lanceurDeFixture();
    banc.setState({ party: [mage] });
    banc.getState().focaliserLeSort(mage.id, SORT);
    expect(etape()).toMatchObject({ actorId: mage.id, result: null, extendedDrTarget: NI, target: VALEUR, teste: { skill: { id: 'focalisation' }, characteristic: 'force-mentale' } });
    expect(jetsEnVue(banc.getState()).find((j) => j.flux === 'cascade')?.sorte).toBe('etendu');
  });

  it('un échec puis une réussite cumulent vers le NI comme un Test étendu (LDB 46 l.133 ; LDB 12 l.174)', () => {
    const mage = lanceurDeFixture();
    banc.setState({ party: [mage] });
    const cible = cibleDuTest(VALEUR, 'intermediaire');
    const echec = evaluateTest(72, cible);
    const reussite = evaluateTest(23, cible);
    banc.getState().focaliserLeSort(mage.id, SORT);
    imposerLesD100(72);
    avanceEtapeCascade(banc.getState);
    const apresEchec = extendedTestStep(0, { success: false, sl: echec.sl, isDouble: echec.isDouble }, NI, getTestPolicy(CAT)).total;
    expect(focusDe(mage.id)).toMatchObject({ spell: SORT, dr: apresEchec });
    banc.getState().focaliserLeSort(mage.id, SORT);
    imposerLesD100(23);
    avanceEtapeCascade(banc.getState);
    expect(focusDe(mage.id)?.dr).toBe(extendedTestStep(apresEchec, { success: true, sl: reussite.sl, isDouble: reussite.isDouble }, NI, getTestPolicy(CAT)).total);
  });

  it.each([
    ['le double choisi est un Critique : le Sort est lançable, une Mineure est due (LDB 46 l.139)', 11, true],
    ['un dé choisi hors double n’en est pas un', 12, false],
  ] as const)('« Je ne faillirai pas ! » sur une Maladresse au dé (LDB 17 l.68) : %s', (_cas, choisi, critique) => {
    const mage = lanceurDeFixture();
    mage.resilience = 1;
    banc.setState({ party: [mage] });
    banc.getState().focaliserLeSort(mage.id, SORT);
    imposerLesD100(99); // Maladresse au dé naturel (LDB 46 l.143)
    banc.getState().jetLancer('cascade', etape()!.id);
    banc.getState().jetForcerLaReussite('cascade', etape()!.id);
    banc.getState().jetImposerLeResultat('cascade', choisi, etape()!.id);
    const r = etape()?.result;
    expect(estJete(r) && r.success && r.roll).toBe(choisi);
    banc.getState().jetValider('cascade');
    const imparfaites = (banc.getState().pendingCascade?.participants ?? []).flatMap((s) => (s.incantationImparfaite ? [s.incantationImparfaite.severity] : []));
    expect(imparfaites).toEqual(critique ? ['mineure'] : []);
    const lanceur = banc.getState().party.find((c) => c.id === mage.id)!;
    expect(focalisationAboutie(lanceur, entreeDe('spells', SORT, CAT)!, {}, CAT)).toBe(critique);
  });

  it('en combat, l’étape jetée cumule le DR et consomme l’Action', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    H.characteristics['force-mentale'] = 40;
    H.spells = [SORT];
    H.skills = [...H.skills.filter((s) => s.id !== 'focalisation'), { id: 'focalisation', characteristic: 'force-mentale', advances: 10 }];
    banc.getState().focaliserLeSort(H.id, SORT);
    expect(etape()).toMatchObject({ actorId: H.id, result: null });
    imposerLesD100(23);
    avanceEtapeCascade(banc.getState);
    expect(focusDe(H.id)?.spell).toBe(SORT);
    expect(banc.getState().battle!.acted).toBe(true);
    const fort = banc.getState().battle!.log.filter((e) => e.kind === 'focalisation');
    expect(fort.length, 'la conséquence est un temps fort (MyEdO/game#6824)').toBeGreaterThan(0);
    expect(fort.every((e) => isImportantEvent(e, CAT))).toBe(true);
  });

  it('l’ennemi dont l’IA focalise ouvre l’étape, la joue sans siège, et son tour se poursuit (LDB 46 l.131-135)', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.engagedWith = [];
    Object.assign(E, { pos: { x: H.pos!.x, y: H.pos!.y + 6 }, engagedWith: [], weapons: [], spells: [SORT_DE_VOIE] });
    E.characteristics['force-mentale'] = 40;
    E.skills = [...E.skills.filter((s) => s.id !== 'focalisation' && s.id !== 'langue'), { id: 'focalisation', characteristic: 'force-mentale', advances: 10 }, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 1 }];
    imposerLesD100(23);
    jouerLeTourDeLIA(banc, H.id, E.id);
    expect(banc.getState().battle!.log.map((l) => l.entree), 'l’étape de Focalisation s’est jouée au tour de l’IA')
      .toContainEqual(expect.objectContaining({ sorte: 'jet', reussi: true, camp: expect.objectContaining({ roll: 23, sujet: expect.objectContaining({ teste: { skill: { id: 'focalisation' }, characteristic: 'force-mentale' } }) }) }));
    expect(focusDe(E.id)).toEqual({ spell: SORT_DE_VOIE, dr: evaluateTest(23, cibleDuTest(VALEUR, 'intermediaire')).sl });
    expect(banc.getState().pendingCascade ?? null).toBeNull();
    expect(banc.getState().battle!.order[banc.getState().battle!.turn], 'le tour de l’IA s’est poursuivi jusqu’à passer la main').not.toBe(E.id);
  });

  it('l’ennemi sous un contrecoup qui bloque la Focalisation ne focalise pas, et son tour passe (LDB 46 l.131)', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    H.engagedWith = [];
    Object.assign(E, { pos: { x: H.pos!.x, y: H.pos!.y + 6 }, engagedWith: [], weapons: [], spells: [SORT_DE_VOIE] });
    E.characteristics['force-mentale'] = 40;
    E.skills = [...E.skills.filter((s) => s.id !== 'focalisation' && s.id !== 'langue'), { id: 'focalisation', characteristic: 'force-mentale', advances: 10 }];
    E.influencesDeRencontre = { charmer: 'sansIncidence' };
    E.castPenalties = [{ label: 'Contrecoup de la fixture', skill: 'focalisation', blocked: true }];
    expect(buildAiInput(E, banc.getState).spells.find((s) => s.id === SORT_DE_VOIE)?.focusState, 'l’offre de l’IA ne propose pas la Focalisation').toBe('none');
    imposerLesD100(23);
    jouerLeTourDeLIA(banc, H.id, E.id);
    expect(focusDe(E.id), 'aucune réserve de Focalisation').toBeUndefined();
    expect(banc.getState().pendingCascade ?? null).toBeNull();
    expect(banc.getState().battle!.order[banc.getState().battle!.turn], 'le tour de l’IA a passé la main').not.toBe(E.id);
  });

  it('hors combat, le lanceur sans la Compétence Focalisation est refusé, sans étape (LDB 09 l.30)', () => {
    const profane = combattantDeTest({ id: 'profane', label: 'Profane', camp: 'groupe', characteristics: { 'force-mentale': 40 } });
    banc.setState({ party: [profane], journal: [] });
    banc.getState().focaliserLeSort(profane.id, SORT);
    expect([banc.getState().journal, banc.getState().refus?.raison]).toEqual([[], { motif: 'noFocusSkill', qui: nomDe(profane), sort: { id: SORT } }]);
    expect(banc.getState().pendingCascade ?? null).toBeNull();
  });

  it('un sort non focalisable (hors Arcane) n’ouvre aucune étape', () => {
    const mage = lanceurDeFixture();
    banc.setState({ party: [mage] });
    const autre = livreDe(CAT)['spells.json']!.find((s) => s.famille !== 'arcane' && s.famille !== 'chaos')!;
    banc.getState().focaliserLeSort(mage.id, autre.id);
    expect(banc.getState().pendingCascade).toBeNull();
  });
});
