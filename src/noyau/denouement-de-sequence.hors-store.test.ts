import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { initialNet } from './etat';
import {
  choiceStep,
} from './rollSeam';
import { displayStep, coutureStep } from './etapesSansTest';
import {
  pushStep,
  startCascade,
} from './cascade';
import { runCascadeImmediate, franchirLesEtapesSansSiege } from './piloteDeCascade';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { fixtureText } from '../i18n/fixtureText';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import * as travelFlow from './travelFlow';
import { confierLaSuite } from './effets/suites';
import * as passageDuTour from './combat/passageDuTour';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import type { PendingCascade } from './pendings/cascade';
import type { Cloture } from './pendings/cloture';
import type { GenreDeCascade } from './tablesPosees';
import type { BuiltCascadeStep } from './stepBrand';

/**
 * LE DÉNOUEMENT D'UNE SÉQUENCE ATTEND CE QUI TIENT LA MAIN, et ne se perd jamais :
 *  - #5640 : un geste hors cascade (document) ouvert par sa dernière étape le reçoit, toutes bornes comprises ;
 *  - #5167 : la halte d'une nuit close sous une autre séquence se dénoue à la clôture de celle-ci ;
 *  - #5647 : le pilote immédiat repris en combat rend sa séquence allée au bout à son dénouement.
 */
let banc: Banc;
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const KIND_INERTE = cleDeFixture('sonde-5640-inerte');
const KIND_DOCUMENT = cleDeFixture('sonde-5640-document');
const KIND_OUVRE_UN_TEST = cleDeFixture('sonde-5167-ouvre-un-test');
const KIND_FIN_DE_TOUR = cleDeFixture('sonde-5647-fin-de-tour');
const KIND_TRACE = cleDeFixture('sonde-6173-trace');
const KIND_POUSSE_PUIS_PILOTE = cleDeFixture('sonde-6173-pousse-puis-pilote');

/** Ce que la fixture `KIND_TRACE` a vu à son application : le document encore ouvert, ou non. */
let traces: { id: string; documentOuvert: boolean }[] = [];
/** Les accostages finis, et ce qu'ils ont vu de même. */
let accostages: { fin: Cloture; documentOuvert: boolean }[] = [];

/** Une étape d'affichage portée par le dernier héros du groupe. */
const etape = (id: string, kind: GenreDeCascade): BuiltCascadeStep =>
  displayStep({ id, kind, actorId: get().party[get().party.length - 1].id, label: fixtureText(id) })!;

beforeEach(() => {
  traces = [];
  accostages = [];
  banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) });
  avecLesTables({ clotures: {
    ...tablesDuJeu().clotures,
    finirLAccostage: (g, _s, fin) => { accostages.push({ fin, documentOuvert: !!g().document }); },
  }, appliers: {
    ...tablesDuJeu().appliers,
    [KIND_INERTE]: () => ({}),
    [KIND_DOCUMENT]: (g) => { g().remettreLeDocument({ genre: 'auteur', title: fixtureText('Lettre'), text: fixtureText('…') }); return {}; },
    [KIND_OUVRE_UN_TEST]: (g, s) => { startCascade(g, s, { title: fixtureText('Test'), purpose: 'test', steps: [etape('t', KIND_INERTE)] }); return {}; },
    [KIND_TRACE]: (g, _s, step) => { traces.push({ id: step.id, documentOuvert: !!g().document }); return {}; },
    [KIND_POUSSE_PUIS_PILOTE]: (g, s) => {
      pushStep(s, (i) => ({ ...etape('p', KIND_TRACE), id: `p-${i}` }), 'travelDay');
      runCascadeImmediate(g, s, [etape('in1', KIND_DOCUMENT), etape('in2', KIND_TRACE)]);
      return {};
    },
    [KIND_FIN_DE_TOUR]: (g, s) => { startCascade(g, s, { title: fixtureText('Fin de tour'), purpose: 'combat', turnBoundary: true, steps: [etape('f', KIND_INERTE)] }); return {}; },
  } });
  const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
  set({ party: [{ ...a, aiControlled: false }, { ...b, aiControlled: true }], battle: null, pendingCascade: null, suspendedCascades: [], journal: [] } as never);
  set({ net: { ...initialNet(), mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} } } as never);
});

/** Valide l'étape courante du slot, `n` fois. */
const valider = (n: number): void => { for (let i = 0; i < n; i++) get().jetValider('cascade'); };

describe('#5640 — le dénouement d’une séquence dont la dernière étape ouvre un document suit la fermeture du document', () => {
  it('accostage (`finirLAccostage`) : joué une fois, après la fermeture du document', () => {
    startCascade(get, set, { title: fixtureText('Escale'), purpose: 'test', steps: [etape('a', KIND_INERTE), etape('b', KIND_DOCUMENT)] });
    const fin: Extract<Cloture, { verbe: 'finirLAccostage' }> = { verbe: 'finirLAccostage', toPlaceId: lieuDeTest('port'), allow: true };
    confierLaSuite(set, [fin]);
    valider(2);
    expect(get().pendingCascade, 'prémisse : la séquence est allée au bout').toBeNull();
    expect(get().document, 'prémisse : la dernière étape a ouvert le document').toBeTruthy();
    expect(accostages, 'rien ne se dénoue sous le document').toEqual([]);
    get().fenetreFermer('document');
    expect(accostages).toEqual([{ fin, documentOuvert: false }]);
  });

  it('couture : franchie après la fermeture du document que l’étape d’avant a ouvert (#4987)', () => {
    const couture = coutureStep({ id: 'c', kind: KIND_TRACE, label: fixtureText('Couture'), icon: 'voyage/ancre' });
    startCascade(get, set, { title: fixtureText('Suite'), purpose: 'test', steps: [etape('a', KIND_DOCUMENT), couture] });
    valider(1);
    franchirLesEtapesSansSiege(get, set);
    expect([!!get().document, traces]).toEqual([true, []]);
    get().fenetreFermer('document');
    franchirLesEtapesSansSiege(get, set);
    expect([get().pendingCascade, traces]).toEqual([null, [{ id: 'c', documentOuvert: false }]]);
  });

  it('halte de voyage (`travelHalt`) : la route reprend une fois, après la fermeture du document', () => {
    const reprise = vi.spyOn(travelFlow, 'continueTravelAfterNight').mockImplementation(() => {});
    startCascade(get, set, { title: fixtureText('Nuit'), purpose: 'night', travelHalt: true, steps: [etape('a', KIND_DOCUMENT)] });
    valider(1);
    expect(get().document, 'prémisse : l’étape a ouvert le document').toBeTruthy();
    expect(reprise, 'la route ne reprend pas sous le document').not.toHaveBeenCalled();
    get().fenetreFermer('document');
    expect(reprise).toHaveBeenCalledTimes(1);
  });
});

describe('#5167 — la halte d’une nuit close sous une autre séquence se dénoue à la clôture de celle-ci', () => {
  it('la dernière étape de la nuit ouvre un Test : la route reprend une fois, slot libre, après sa validation', () => {
    const slots: (PendingCascade | null)[] = [];
    vi.spyOn(travelFlow, 'continueTravelAfterNight').mockImplementation((g) => { slots.push(g().pendingCascade); });
    startCascade(get, set, { title: fixtureText('Nuit'), purpose: 'night', travelHalt: true, steps: [etape('n', KIND_OUVRE_UN_TEST)] });
    valider(1);
    expect(get().pendingCascade?.purpose, 'prémisse : le Test tient le slot, la nuit est finie').toBe('test');
    expect(get().suspendedCascades, 'prémisse : la nuit n’est plus en pile').toEqual([]);
    expect(slots, 'la route ne reprend pas sous le Test').toEqual([]);
    valider(1);
    expect(slots, 'la route reprend une fois, slot libre').toEqual([null]);
  });
});

describe('#5647 — le pilote immédiat repris en combat rend sa séquence allée au bout à son dénouement', () => {
  it('en combat, arrêté sur un choix tenu : sa reprise va au bout et la borne de fin de tour collectée se dénoue, une fois', () => {
    const { H } = heroFaceAUnEnnemi(banc, testScene());
    const tours = vi.spyOn(passageDuTour, 'franchirLeTour').mockImplementation(() => {});
    const choix = choiceStep({ id: 'c', kind: KIND_INERTE, actorId: H.id, label: fixtureText('Choix'), options: [{ key: 'a', label: fixtureText('A') }] })!;
    const rendu = runCascadeImmediate(get, set, [etape('a', KIND_INERTE), choix, etape('b', KIND_FIN_DE_TOUR)], { title: fixtureText('Manœuvre'), purpose: 'combat' });
    expect(rendu, 'prémisse : le pilote s’arrête sur le choix').toBeUndefined();
    expect(get().pendingCascade?.piloteImmediat, 'prémisse : la séquence parquée garde son pilote').toBeTruthy();
    get().jetRegler('cascade', 'choix', 'a', 'c');
    valider(1);
    expect(get().battle, 'prémisse : le combat tourne toujours').toBeTruthy();
    expect(get().pendingCascade, 'la séquence est allée au bout').toBeNull();
    expect(tours, 'la fin de tour collectée par la reprise se dénoue une fois').toHaveBeenCalledTimes(1);
  });
});

describe('#6173 — le pilote immédiat qu’une étape arrête sur un geste hors cascade reprend à sa fermeture', () => {
  it('avec contexte : la suite attend la fermeture du document, puis la séquence se dénoue une fois', () => {
    const denouements: string[][] = [];
    vi.spyOn(travelFlow, 'continueTravelDayAfterCascade').mockImplementation((_g, _s, done) => { denouements.push(done!.participants.map((x) => x.id)); return true; });
    const rendu = runCascadeImmediate(get, set, [etape('a', KIND_DOCUMENT), etape('b', KIND_TRACE)], { title: fixtureText('Jour'), purpose: 'travelDay' });
    expect(rendu, 'l’appelant n’enchaîne rien sous le document').toBeUndefined();
    expect(get().document, 'prémisse : l’étape a ouvert le document').toBeTruthy();
    expect(traces, 'la suite ne se joue pas sous le document').toEqual([]);
    expect(denouements).toEqual([]);
    get().fenetreFermer('document');
    expect(traces).toEqual([{ id: 'b', documentOuvert: false }]);
    expect(denouements, 'le dénouement est joué une fois, sur les deux étapes').toEqual([['a', 'b']]);
  });

  it('sans contexte, l’étape de reprise de l’appelant comprise (`finSurArret`) : elle se joue après la fermeture', () => {
    const rendu = runCascadeImmediate(get, set, [etape('a', KIND_DOCUMENT)], undefined, etape('fin', KIND_TRACE));
    expect(rendu).toBeUndefined();
    expect(traces).toEqual([]);
    get().fenetreFermer('document');
    expect(traces).toEqual([{ id: 'fin', documentOuvert: false }]);
    expect(get().pendingCascade).toBeNull();
  });

  it('sans contexte, une étape ouvre une séquence : l’étape de reprise de l’appelant (`finSurArret`) se joue après elle', () => {
    set((s) => ({ party: s.party.map((h) => ({ ...h, aiControlled: false })) }));
    expect(runCascadeImmediate(get, set, [etape('a', KIND_FIN_DE_TOUR)], undefined, etape('fin', KIND_TRACE))).toBeUndefined();
    expect(traces, 'la séquence ouverte tient la main').toEqual([]);
    while (get().pendingCascade) valider(1);
    expect([traces.map((t) => t.id), get().suspendedCascades]).toEqual([['fin'], []]);
  });

  it('lancé pendant l’application d’une étape qui en a poussé une autre : sa reprise va au document, pas à l’étape poussée', () => {
    vi.spyOn(travelFlow, 'continueTravelDayAfterCascade').mockReturnValue(true);
    runCascadeImmediate(get, set, [etape('x', KIND_POUSSE_PUIS_PILOTE), etape('out', KIND_TRACE)], { title: fixtureText('Jour'), purpose: 'travelDay' });
    expect(traces, 'rien ne se joue sous le document').toEqual([]);
    get().fenetreFermer('document');
    expect(traces.map((t) => t.id.replace(/-\d+$/, '')), 'la séquence interne finit avant l’étape poussée, comme sans document')
      .toEqual(['in2', 'p', 'out']);
  });
});
