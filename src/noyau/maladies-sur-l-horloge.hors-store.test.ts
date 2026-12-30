/** Une maladie portée vit chaque minute de l'horloge une fois, et son cycle chaque minuit une fois, quel que soit le découpage du
 *  pas, en bataille comme hors d'elle. LDB 20 l.10-14, l.194, l.206 ; MSRC 55 l.74 ; MDG 75 l.19 ; EDOC 055 l.13 ; #7270 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Coeur } from '../engine/modeleDeProgression';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { DiseaseTime } from '../data/schemas/defs/sante/maladies';
import { dawnMinute, dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease, contractDiseaseOnce, type Disease } from '../engine/disease';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { cureDiseases } from '../engine/rest';
import type { Combatant } from '../engine/types';
import { fixtureText } from '../i18n/fixtureText';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { lesDesA } from './battleRng.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { applyEffects } from './effets/effets';
import { constaterLesMisesHorsDeCombat, openCombatEndCascade } from './combat/finDeCombat';
import { avecLaPosition, ID_DE_LA_COMPAGNIE_DU_GROUPE } from './compagnies';
import { openRestNight } from './ouvertureDuRepos';
import { type PendingRest } from './chambresDuRepos';
import { emptyScene } from './monde/sceneNeuve';

const vide = catalogueDeTest({});
const HEURES = idDeFixtureSousCatalogue('maladie', 'heures-de-test', undefined, vide);
const TENACE = idDeFixtureSousCatalogue('maladie', 'tenace-de-test', undefined, vide);
const SOURDE = idDeFixtureSousCatalogue('maladie', 'sourde-de-test', undefined, vide);
const BLESSANTE = idDeFixtureSousCatalogue('maladie', 'blessante-de-test', undefined, vide);
const PRURIGINEUSE = idDeFixtureSousCatalogue('maladie', 'prurigineuse-de-test', undefined, vide);
const LOCALE = idDeFixtureSousCatalogue('maladie', 'locale-de-test', undefined, vide);
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const temps = (plus: number, unit: DiseaseTime['unite']): DiseaseTime => ({ dice: { n: 0, sides: 0, plus }, unite: unit });
const maladie = (id: string, extra: Partial<Maladie>): Maladie => ({
  id, type: 'maladies', label: id, source: { book: 'livre-de-base', page: 186 }, contractDifficulty: 'intermediaire',
  incubation: temps(60, 'minutes'), duration: temps(5, 'hours'), symptoms: [], ...extra,
});
const catalogueDe = (coeur: Coeur, regles: Record<string, unknown> = {}): Catalogue => {
  const base = livreDe(coeur === '5e' ? catalogueDuJeu5e() : catalogueDuBanc());
  return catalogueDeTest({
    ...base, coeur,
    regles: { ...base.regles, 'maladie-mode': 'full', ...regles } as never,
    'maladies.json': [...(base['maladies.json'] ?? []),
      maladie(HEURES, {}),
      maladie(TENACE, { duration: temps(30, 'days'), endTestDifficulty: 'intermediaire', symptoms: [{ symptom: 'toxine' }] }),
      maladie(SOURDE, { duration: temps(30, 'days') }),
      maladie(BLESSANTE, { duration: temps(30, 'days'), symptoms: [{ symptom: 'blesse' }] }),
      maladie(PRURIGINEUSE, { duration: temps(30, 'days'), symptoms: [{ symptom: 'demangeaisons' }] }),
      maladie(LOCALE, { duration: temps(30, 'days'), symptoms: [{ symptom: 'gangrene' }] }),
    ],
  });
};
const J = MINUTES_PER_DAY;
const heros = (id: string, extra: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, camp: 'groupe', label: id, ...extra });
const active = (cat: Catalogue, id: string, minutesLeft: number): Disease => ({ ...contractDisease(id, { incubation: 'instant' }, cat)!, minutesLeft });
const enBataille = (...combatants: Combatant[]) => ({ combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, log: [], over: null }) as never;
const monter = (cat: Catalogue, gameTime: number, h: Combatant | Combatant[]): Banc =>
  ouvrirLeBanc({ catalogue: cat, cadence: 'manuel', desFixes: true, etat: { party: Array.isArray(h) ? h : [h], battle: null, gameTime, lastUpkeepDay: 0, lastNightDay: 0 } as never });
const tests = (etapes: readonly { kind: string; participants?: readonly { id: string }[] }[], kind: string): string[] =>
  etapes.filter((e) => e.kind === kind).flatMap((e) => (e.participants ?? []).map((p) => p.id));

describe('hors bataille', () => {
  const cat = catalogueDe('4e');

  it.each([[[360]], [[59, 1, 300]], [Array.from({ length: 36 }, () => 10)]])(
    'l’incubation d’une heure puis la Durée de cinq finissent à leur heure, par pas %j (LDB 20 l.12-13)', (pas) => {
      const b = monter(cat, 600, heros('h', { diseases: [contractDisease(HEURES, undefined, cat)!] }));
      b.getState().avancerLeTemps(1);
      for (const minutes of pas.slice(0, -1)) b.getState().avancerLeTemps(minutes);
      const dernier = pas[pas.length - 1]!;
      b.getState().avancerLeTemps(dernier - 2);
      expect(b.getState().party[0].diseases).toMatchObject([{ phase: 'active', minutesLeft: 1 }]);
      b.getState().avancerLeTemps(1);
      expect(b.getState().party[0].diseases).toEqual([]);
    },
  );

  it('le pas de 22 h à 2 h suspendu, une bataille de cinq minutes : 245 minutes vécues, un seul cycle', () => {
    const b = monter(cat, 22 * 60, heros('h', { diseases: [active(cat, TENACE, 30 * J)] }));
    const { getState: get, setState: set } = b;
    const suite = { kind: 'effet', effet: { type: 'setFlag', flag: 'fait' } } as const;
    applyEffects(get, set, [{ type: 'delayedEffect', afterMinutes: 30, flow: { kind: 'test', test: { characteristic: 'endurance' }, reussite: suite, echec: suite } }]);
    get().avancerLeTemps(240);
    expect(get().lastUpkeepDay, 'prémisse : l’entretien attend').toBe(0);
    expect(get().party[0].diseases![0].vecueJusqua, 'nulle fiche ne vit au-delà du minuit dû').toBe(J);
    const sequence = get().pendingCascade;
    const copie = structuredClone(get().party[0]);
    set({ pendingCascade: null, battle: enBataille(copie) });
    get().avancerLeTemps(5);
    expect(copie.diseases).toMatchObject([{ infectedMinutes: 245, activeDaysElapsed: 1, minutesLeft: 30 * J - 245 }]);
    set({ battle: null, pendingCascade: sequence, party: [copie] });
    draineEtapes(get, 40, () => 1);
    expect(get().party[0].diseases).toMatchObject([{ infectedMinutes: 245, activeDaysElapsed: 1, minutesLeft: 30 * J - 245 }]);
  });

  it('contractée au troisième jour d’une traversée jour par jour, partie à 22 h : ni ses jours d’avant, ni leurs cycles', () => {
    const b = monter(cat, 22 * 60, ['h', 'marin'].map((id) => heros(id, { wounds: { current: 900, max: 900 } } as never)));
    const { getState: get, setState: set } = b;
    seedBattleRng(6);
    set({
      scene: { ...emptyScene('port-a', 2, 2), layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1500 }] }, ...avecLaPosition(get(), { lieu: lieuDeTest('A') }),
      vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), crew: [{ role: 'mousse', count: 15 }], daysToEvent: 40 },
    });
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const nees = new Map<string, number>();
    const contracter = (id: string) => {
      contractDiseaseOnce(get().party.find((h) => h.id === id)!, SOURDE, () => {}, { incubation: 'instant' }, cat);
      nees.set(id, get().gameTime);
    };
    let minuitDu = false;
    for (let i = 0; i < 2000 && get().gameTime < 7 * J; i++) {
      // Le minuit passé en route attend la halte : contractée après lui, avant elle.
      if (!nees.has('marin') && dayIndex(get().gameTime) > get().lastUpkeepDay) {
        minuitDu = true;
        contracter('marin');
      }
      if (!nees.has('h') && get().gameTime >= 2 * J) contracter('h');
      if (get().pendingCascade) avanceEtapeCascade(get, () => 5);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else if (get().pendingRest) get().fenetreValider('repos');
      else break;
      b.reprendreTout();
      if (get().pendingCascade || dayIndex(get().gameTime) > get().lastUpkeepDay) continue;
      for (const [id, nee] of nees) {
        const portee = get().party.find((h) => h.id === id)!.diseases!.find((d) => d.id === SOURDE)!;
        expect([portee.infectedMinutes ?? 0, portee.activeDaysElapsed ?? 0], `${id} à ${get().gameTime}`)
          .toEqual([get().gameTime - nee, dayIndex(get().gameTime) - dayIndex(nee)]);
      }
    }
    expect(minuitDu, 'prémisse : un minuit attend la halte').toBe(true);
    expect(get().gameTime, 'la traversée dure').toBeGreaterThanOrEqual(7 * J);
  });

  it.each([[1, true], [100, false]])('Test de fin dû à 22 h dans la nuit réglée, dé à %i : sa Toxine de minuit part avec elle (%s), sinon se joue', (de, guerie) => {
    const nuit: PendingRest = {
      places: { maison: true }, lieu: { nom: fixtureText('Maison') }, couchages: [], quality: 'normale', jours: 1, phase: 'setup',
      perHero: { h: { lodging: 'maison', food: 'maison' } },
    };
    const b = monter(cat, 20 * 60, heros('h', { fate: 0, diseases: [active(cat, TENACE, 120)] }));
    const { getState: get, setState: set } = b;
    openRestNight(get, set, nuit, 1);
    const jouees = draineEtapes(get, 40, (e) => (e.kind === 'maladie-fin-de-duree' ? de : 1));
    expect(get().gameTime).toBe(J + dawnMinute(cat));
    expect(tests(jouees, 'maladie-fin-de-duree')).toEqual(['h']);
    expect(tests(jouees, 'maladie-test-quotidien')).toEqual(guerie ? [] : ['h']);
    expect(get().party[0].diseases!.map((d) => [d.id, d.minutesLeft])).toEqual(guerie ? [] : [[TENACE, 30 * J - (get().gameTime - 22 * 60)]]);
  });

  it('sous `maladie-mode` éteinte, le temps ne se vit pas et n’est pas rattrapé', () => {
    const eteint = catalogueDe('4e', { 'maladie-mode': 'off' });
    const b = monter(eteint, 600, heros('h', { diseases: [active(eteint, TENACE, 30 * J)] }));
    b.getState().avancerLeTemps(2 * J);
    expect(b.getState().party[0].diseases).toMatchObject([{ minutesLeft: 30 * J, vecueJusqua: 600 + 2 * J }]);
    b.setState({ catalogue: cat });
    b.getState().avancerLeTemps(10);
    expect(b.getState().party[0].diseases).toMatchObject([{ minutesLeft: 30 * J - 10, infectedMinutes: 10 }]);
  });

  it('la route retient l’incubation du voyageur, pas celle du réserviste (EDOC 055 l.13)', () => {
    const route = catalogueDe('4e', { 'voyage-etapes': true });
    const b = ouvrirLeBanc({ catalogue: route, cadence: 'manuel' });
    const incubee = () => ({ diseases: [contractDisease(TENACE, undefined, route)!] });
    b.setState({
      party: [heros('h', incubee())], gameTime: 600, lastUpkeepDay: 0,
      compagnies: [{ ...b.getState().compagnies[0], reserve: [{ heros: heros('r', incubee()), lieu: null }] }],
      travelPlan: { diseasesAtStart: [] } as never,
    });
    b.getState().avancerLHorloge(120);
    expect(b.getState().party[0].diseases).toMatchObject([{ phase: 'incubation', minutesLeft: 0 }]);
    expect(b.getState().compagnies[0].reserve[0].heros.diseases).toMatchObject([{ phase: 'active', minutesLeft: 30 * J - 60 }]);
  });
});

describe.each(['4e', '5e'] as const)('hors de la compagnie du groupe, les Tests se jouent sur-le-champ, en %s', (coeur) => {
  const cat = catalogueDe(coeur, { 'voyage-privation-de-sommeil': false });
  /** Le banc de 23 h où `m`, réserviste ou détenu d'une autre compagnie, porte `diseases` ; `lire` le relit. */
  function ailleurs(ou: 'réserviste' | 'détenu', diseases: Disease[]) {
    const b = monter(cat, 23 * 60, heros('h'));
    const m = heros('m', { fate: 5, diseases });
    const [groupe] = b.getState().compagnies;
    const lieu = { lieu: 'bourg-du-banc' as never };
    b.setState({
      compagnies: [groupe, { ...groupe, id: 'autre' as never, reserve: ou === 'réserviste' ? [{ heros: m, lieu: null }] : [], position: lieu }],
      detenus: ou === 'détenu' ? [{ heros: m, compagnie: 'autre' as never, lieu, geole: 'poste', gravite: 1 as never, depuis: 0 }] : [],
    });
    return { b, lire: () => (ou === 'détenu' ? b.getState().detenus[0] : b.getState().compagnies[1].reserve[0]).heros };
  }

  it.each((['réserviste', 'détenu'] as const).flatMap((ou) => [30, 360].flatMap((reste) => [1, 100].map((de) => ({ ou, reste, de })))))(
    '$ou, Durée finie dans $reste min, dé à $de : l’issue du Test de fin reste écrite (LDB 20 l.194)', ({ ou, reste, de }) => {
      const { b, lire } = ailleurs(ou, [active(cat, TENACE, reste)]);
      for (const vecues of [480, 490]) {
        lesDesA(200, de, () => b.getState().avancerLeTemps(vecues - (b.getState().gameTime - 23 * 60)));
        expect(lire().diseases, `à ${vecues} min`).toMatchObject(de === 1 ? [] : [{ id: TENACE, minutesLeft: 30 * J - (vecues - reste), infectedMinutes: vecues, activeDaysElapsed: 1 }]);
        expect(lire().diseases?.[0]?.endTestPending).toBeUndefined();
        // La mort de la Toxine attend son choix (LDB 17 l.29-32), que la fin du verbe offre (`partie.ts`).
        constaterLesMisesHorsDeCombat(b.getState, b.setState);
        if (b.getState().pendingFateSave) b.getState().fenetreChoisir('destin', 'issue', 'survivre');
      }
    },
  );

  it.each(['réserviste', 'détenu'] as const)('%s, Blessé raté à minuit : la Blessure Purulente contractée reste portée (LDB 20 l.106)', (ou) => {
    const { b, lire } = ailleurs(ou, [active(cat, BLESSANTE, 30 * J)]);
    lesDesA(5, 100, () => b.getState().avancerLeTemps(120));
    expect(lire().diseases!.map((d) => d.id)).toEqual([BLESSANTE, 'blessure-purulente']);
  });
});

it('le Test de fin d’un symptôme s’ouvre au pas qui suit la fin de sa maladie, même la dernière (LDB 20 l.157)', () => {
  const cat = catalogueDe('4e');
  const { getState: get } = monter(cat, 600, heros('h', { diseases: [active(cat, PRURIGINEUSE, 30 * J)] }));
  cureDiseases(get().party[0], 1, undefined, undefined, cat);
  expect(get().party[0]).toMatchObject({ diseases: [], finsDeSymptome: [{ symptome: 'demangeaisons' }] });
  get().avancerLeTemps(10);
  expect(tests(get().pendingCascade?.participants ?? [], 'maladie-fin-de-symptome')).toEqual(['h']);
});

describe.each(['4e', '5e'] as const)('minuit franchi en bataille, en %s', (coeur) => {
  const cat = catalogueDe(coeur, { 'voyage-privation-de-sommeil': false });

  it('la copie vivante joue son cycle une fois, ses Tests en file, celle de l’adversaire ne vit pas', () => {
    const h = heros('h', { diseases: [active(cat, TENACE, 30 * J)] });
    const { getState: get, setState: set } = monter(cat, J - 5, h);
    const copie = structuredClone(h);
    const adversaire = combattantDeTest({ id: 'e', camp: 'ennemis', label: 'e', diseases: [active(cat, TENACE, 30 * J)] });
    set({ battle: enBataille(copie, adversaire) });
    get().avancerLeTemps(10);
    expect(copie.diseases).toMatchObject([{ activeDaysElapsed: 1, minutesLeft: 30 * J - 10 }]);
    expect(adversaire.diseases![0].minutesLeft).toBe(30 * J);
    expect(tests(get().deferredUpkeepQueue, 'maladie-test-quotidien')).toEqual(['h']);
  });

  it('la bête en réserve de la bataille vit et joue son cycle', () => {
    const { getState: get, setState: set } = monter(cat, J - 5, heros('h'));
    set({
      possessions: [{ uid: 'pos-bete', nature: 'bete', ownerId: 'h', label: 'Marguerite', location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: 'mule' }, corps: { diseases: [active(cat, TENACE, 30 * J)] } }],
      battle: enBataille(structuredClone(get().party[0])),
    });
    get().avancerLeTemps(10);
    const [bete] = get().possessions;
    expect(bete.nature === 'bete' && bete.corps?.diseases).toMatchObject([{ activeDaysElapsed: 1, minutesLeft: 30 * J - 10 }]);
    expect(tests(get().deferredUpkeepQueue, 'maladie-test-quotidien')).toEqual(['pos-bete']);
  });

  it('le détenu et le PNJ gardé en fin de Durée gardent leur Test de fin et leur tirage, en file jusqu’à la fin de la rencontre', () => {
    const { getState: get, setState: set } = monter(cat, J - 60, heros('h'));
    const detenu = heros('d', { diseases: [active(cat, TENACE, 30)] });
    const fiche = combattantDeTest({ id: 'p', camp: 'neutre', label: 'p', diseases: [active(cat, TENACE, 30), active(cat, LOCALE, 30 * J)] });
    set({
      detenus: [{ heros: detenu, compagnie: ID_DE_LA_COMPAGNIE_DU_GROUPE, lieu: { lieu: 'bourg-du-banc' as never }, geole: 'poste', gravite: 1 as never, depuis: 0 }],
      fichesDesPnj: [{ sceneId: 'ailleurs', fiche }],
      battle: enBataille(structuredClone(get().party[0])),
    });
    get().avancerLeTemps(70);
    expect(tests(get().deferredUpkeepQueue, 'maladie-fin-de-duree').sort()).toEqual(['d', 'p']);
    expect(get().deferredUpkeepQueue.some((e) => e.kind === 'localisation-de-maladie')).toBe(true);
    lesDesA(5, 1, () => {
      openCombatEndCascade(get, set, { groupe: 'victoire', ennemis: 'defaite' });
      set({ battle: null });
      draineEtapes(get, 60, () => 1);
    });
    expect(get().detenus[0].heros.diseases, 'guéri, il ne doit pas la Toxine de minuit').toEqual([]);
    const gardee = get().fichesDesPnj.find((p) => p.fiche.id === 'p')!.fiche;
    expect(gardee.diseases!.map((d) => [d.id, d.minutesLeft, !!d.localisation])).toEqual([[LOCALE, 30 * J - 70, true]]);
  });
});
