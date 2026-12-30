/** Une maladie qui dure jusqu'à la mort, de son exposition du jour à sa victime : le Test de fin de jour à la source la plus
 *  dure, l'incubation, le Test de chaque Durée et ses suites par palier, le Point de Destin, la mort. LRCC 65 l.59-84 ; #3040 */
import { describe, expect, it } from 'vitest';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { contractDisease, contractionSansObjet, type Disease } from '../engine/disease';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { constaterLesMisesHorsDeCombat, openCombatEndCascade } from './combat/finDeCombat';
import { membreParId } from './compagnies';
import { crochetDeMaladie } from './maladiesALaPorte';
import { arena } from './mapSpec';
import type { CascadeStep } from './pendings/cascade';
import { jouerLesAppelsEnAttente } from './summonFlow';

const vide = catalogueDeTest({});
const MAL = idDeFixtureSousCatalogue('maladie', 'mal-jusqu-a-la-mort-de-test', undefined, vide);
const DOUX = idDeFixtureSousCatalogue('creature', 'serviteur-doux-de-test', undefined, vide);
const DUR = idDeFixtureSousCatalogue('creature', 'serviteur-dur-de-test', undefined, vide);
const NE = idDeFixtureSousCatalogue('creature', 'ne-de-la-victime-de-test', undefined, vide);
const NAISSANCE = 'Il en naît un autre.';
const SOURCE = { book: 'livre-de-base', page: 186 };
const SEMAINE = 8;
const J = MINUTES_PER_DAY;
const base = livreDe(catalogueDuBanc());
const modele = garanti(base['creatures.json']?.[0], 'creatures.json', 'créature modèle');
const creature = (id: string) => ({ ...modele, id, label: id });
const CATALOGUE: Catalogue = catalogueDeTest({
  ...base,
  regles: { ...base.regles, 'maladie-mode': 'full' },
  'creatures.json': [...(base['creatures.json'] ?? []), creature(DOUX), creature(DUR), creature(NE)],
  'maladies.json': [...(base['maladies.json'] ?? []), {
    id: MAL, type: 'maladies', label: 'Mal de test', source: SOURCE, contractDifficulty: 'intermediaire',
    incubation: { dice: { n: 1, sides: 10, plus: -5, minimum: 1 }, unite: 'days' },
    duration: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'weeks' },
    jusquALaMort: true, endTestDifficulty: 'intermediaire', destin: { moisDeRetard: 1 },
    expositionQuotidienne: [{ symptomes: 2, difficultyShift: 2 }, { creatures: [DOUX], difficultyShift: 1 }, { creatures: [DUR], difficultyShift: -1 }],
    symptoms: [],
    prolongations: [
      { fois: 1, ops: [{ op: 'rollTable', die: { n: 1, sides: 2 }, entries: [
        { min: 1, max: 1, ops: [{ op: 'grantSymptom', disease: { id: MAL }, symptom: { id: 'touxEternuements' } }] },
        { min: 2, max: 2, ops: [{ op: 'grantSymptom', disease: { id: MAL }, symptom: { id: 'fievre' } }] },
      ] }] },
      { fois: 2, ops: [{ op: 'grantSymptom', disease: { id: MAL }, symptom: { id: 'gangrene' } }] },
      { fois: 3, ops: [{ op: 'kill' }] },
    ],
    aLaMort: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: NAISSANCE }, { op: 'scheduleRespawn', creature: { id: NE }, delayDays: 0, camp: 'adverse' }] } },
  }] as LivreDeTest['maladies.json'],
} as LivreDeTest);

const heros = (id: string, extra: Partial<Combatant> = {}): Combatant => combattantDeTest({ id, camp: 'groupe', label: id, ...extra });
const declaree = (...symptomes: string[]): Disease => ({
  ...contractDisease(MAL, { incubation: 'instant' }, CATALOGUE)!, tempsDus: undefined, minutesLeft: SEMAINE * J, durationMinutes: SEMAINE * J,
  symptoms: symptomes.map((symptom) => ({ symptom })) as Disease['symptoms'],
});
const monter = (party: Combatant[], etat: object = {}): Banc =>
  ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'manuel', desFixes: true, etat: { party, battle: null, gameTime: 600, lastUpkeepDay: 0, lastNightDay: 0, ...etat } as never });
const exposerA = (b: Banc, id: string, creatureId?: string, difficultyShift?: number) => {
  const c = garanti(membreParId(b.getState(), id), id, 'exposé');
  applyOps(c, [{ op: 'exposeDisease', disease: { id: MAL }, ...(difficultyShift === undefined ? {} : { difficultyShift }) }], {
    auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE, ...(creatureId ? { caster: combattantDeTest({ id: 'source', camp: 'ennemis', label: 'source', creatureId }) } : {}),
    ...crochetDeMaladie(b.getState, b.setState),
  });
};
const portee = (b: Banc, id = 'h1'): Disease | undefined => membreParId(b.getState(), id)?.diseases?.find((d) => d.id === MAL);
const symptomes = (b: Banc, id = 'h1'): string[] => (portee(b, id)?.symptoms ?? []).map((s) => s.symptom);
const contractions = (etapes: readonly CascadeStep[]): (string | undefined)[][] =>
  etapes.filter((e) => e.kind === 'contagion').flatMap((e) => (e.participants ?? []).map((r) => [r.id, r.difficulty]));
/** Chaque Test rate (100) ou réussit (1), chaque autre dé tombe sur `de`. */
const poser = (test: number, de = 1): PoseDe => (e, rangee) => (rangee || (!e.table && !e.de) ? test : de);
const DESTIN: ChoisitCle = (e) => (e.kind === 'destin-de-maladie' ? 'oui' : undefined);

describe('l’exposition du jour (LRCC 65 l.59-66)', () => {
  it.each([
    ['un malade ou une flaque au décalage de la scène', undefined, 1, 'accessible'],
    ['une source nommée plus douce', DOUX, undefined, 'accessible'],
    ['une source que la maladie ne nomme pas', undefined, undefined, 'intermediaire'],
    ['une source nommée plus dure', DUR, undefined, 'complexe'],
  ])('%s : un Test à la fin du jour, à sa Difficulté', (_cas, source, decalage, attendue) => {
    const b = monter([heros('h1')]);
    exposerA(b, 'h1', source, decalage);
    b.getState().avancerLeTemps(120);
    expect(b.getState().pendingCascade, 'rien avant la fin du jour').toBeNull();
    b.getState().avancerLeTemps(J - 720);
    expect(contractions(draineEtapes(b.getState, 20, poser(1)))).toEqual([['h1', attendue]]);
    b.getState().avancerLeTemps(J);
    expect(contractions(draineEtapes(b.getState, 20, poser(1))), 'le jour suivant, sans exposition').toEqual([]);
  });

  it('plusieurs sources le même jour : un seul Test, à la plus dure', () => {
    const b = monter([heros('h1')]);
    for (const source of [DOUX, DUR, DOUX]) exposerA(b, 'h1', source);
    b.getState().avancerLeTemps(J);
    expect(contractions(draineEtapes(b.getState, 20, poser(1)))).toEqual([['h1', 'complexe']]);
  });

  it.each([[1, []], [2, [['h2', 'facile']]]] as const)('un compagnon malade à %i symptôme(s) expose les siens, chaque jour', (n, attendu) => {
    const b = monter([heros('h1', { diseases: [declaree(...['touxEternuements', 'malaise'].slice(0, n))] }), heros('h2')]);
    for (let jour = 0; jour < 2; jour++) {
      b.getState().avancerLeTemps(J);
      expect(contractions(draineEtapes(b.getState, 40, poser(1)))).toEqual(attendu);
    }
  });

  it('l’exposition reçue au combat attend la fin du jour, et non celle du combat', () => {
    const b = monter([heros('h1')]);
    const copie = structuredClone(b.getState().party[0]);
    b.setState({ battle: { combatants: [copie], order: ['h1'], turn: 0, round: 1, log: [], over: null } as never });
    applyOps(copie, [{ op: 'exposeDisease', disease: { id: MAL } }], { auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE, caster: combattantDeTest({ id: 'e', camp: 'ennemis', label: 'e', creatureId: DUR }) });
    openCombatEndCascade(b.getState, b.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(contractions(draineEtapes(b.getState, 20, poser(1))), 'à la fin du combat').toEqual([]);
    b.setState({ battle: null, party: [structuredClone(b.getState().battle?.combatants[0] ?? copie)] });
    b.getState().avancerLeTemps(J);
    expect(contractions(draineEtapes(b.getState, 40, poser(1)))).toEqual([['h1', 'complexe']]);
  });

  it('celui qui porte déjà la maladie ne refait aucun Test', () => {
    const b = monter([heros('h1', { diseases: [declaree('malaise', 'fievre')] }), heros('h2', { diseases: [declaree('malaise', 'fievre')] })]);
    b.getState().avancerLeTemps(J);
    expect(contractions(draineEtapes(b.getState, 40, poser(1)))).toEqual([]);
  });
});

describe('qui la contracte', () => {
  it('l’exposition magique d’un porteur que seule la magie atteint se teste à la fin du jour (VDM 13 l.518)', () => {
    const b = monter([heros('h1', { traits: [{ id: 'familier-cree' }] as never })]);
    const exposer = (magique: boolean) => applyOps(membreParId(b.getState(), 'h1')!, [{ op: 'exposeDisease', disease: { id: MAL } }], { auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE, ...(magique ? { magique } : {}) });
    exposer(false);
    b.getState().avancerLeTemps(J);
    expect(contractions(draineEtapes(b.getState, 20, poser(100, 10))), 'source ordinaire').toEqual([]);
    exposer(true);
    b.getState().avancerLeTemps(J);
    expect(contractions(draineEtapes(b.getState, 20, poser(100, 10))), 'source magique').toEqual([['h1', 'intermediaire']]);
    expect(portee(b)).toBeDefined();
  });

  it('l’équipage sans fiche ne la contracte pas (#3040)', () => {
    expect(contractionSansObjet({ id: 'equipage', label: 'Équipage', camp: 'groupe' } as never, MAL, CATALOGUE)).toMatchObject({ cause: 'horsDeSaCible' });
  });
});

describe('de l’incubation à la mort (LRCC 65 l.70-82)', () => {
  it.each([[1, 1], [6, 1], [10, 5]])('le dé d’incubation tombé à %i : %i jour(s), puis aucun symptôme', (de, jours) => {
    const b = monter([heros('h1')]);
    exposerA(b, 'h1');
    b.getState().avancerLeTemps(J - 600);
    draineEtapes(b.getState, 20, poser(100, de));
    expect(portee(b)).toMatchObject({ phase: 'incubation', minutesLeft: jours * J });
    b.getState().avancerLeTemps(jours * J);
    draineEtapes(b.getState, 20, poser(1));
    expect([portee(b)?.phase, symptomes(b)]).toEqual(['active', []]);
  });

  it('chaque semaine ratée ajoute le symptôme de son palier, une réussite n’ajoute rien, et rien n’en guérit', () => {
    const b = monter([heros('h1', { wounds: { current: 200, max: 200 } as never, diseases: [declaree()] })]);
    const semaine = (test: number, de: number) => {
      b.getState().avancerLeTemps(SEMAINE * J);
      return draineEtapes(b.getState, 80, poser(test, de)).filter((e) => e.kind === 'maladie-fin-de-duree').length;
    };
    expect([semaine(1, 1), symptomes(b)]).toEqual([1, []]);
    expect([semaine(100, 2), symptomes(b)]).toEqual([1, ['fievre']]);
    expect([semaine(1, 1), symptomes(b)]).toEqual([1, ['fievre']]);
    expect([semaine(100, 1), symptomes(b)]).toEqual([1, ['fievre', 'gangrene']]);
    b.getState().avancerLeTemps(J);
    draineEtapes(b.getState, 80, poser(1));
    expect(portee(b)?.localisation, 'le palier de la gangrène désigne sa Localisation').toBeDefined();
    semaine(100, 1);
    expect(membreParId(b.getState(), 'h1')).toMatchObject({ dead: true, deces: { genre: 'maladie', maladieId: MAL } });
  });
});

describe('l’infecté (LRCC 65 l.84)', () => {
  it('garde le symptôme de son palier quand la Localisation qui le lui prêtait est perdue', () => {
    const maladie = declaree('gangrene');
    maladie.symptoms.push({ symptom: 'toxine', deLaLocalisation: true } as never);
    const c = heros('h1', { diseases: [maladie] });
    applyOps(c, [{ op: 'grantSymptom', disease: { id: MAL }, symptom: { id: 'toxine' } }] as never, { auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE });
    expect(c.diseases![0].symptoms.filter((s) => s.symptom === 'toxine').map((s) => s.deLaLocalisation)).toEqual([undefined]);
  });

  it('ne se guérit par aucun soin qui vise la maladie', () => {
    const c = heros('h1', { diseases: [declaree('fievre')] });
    applyOps(c, [{ op: 'cureDisease', disease: { id: MAL } }, { op: 'cureDisease' }], { auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE });
    expect(c.diseases?.map((d) => d.id)).toEqual([MAL]);
  });
});

describe('le Point de Destin (LRCC 65 l.84)', () => {
  const contracter = (choisir?: ChoisitCle) => {
    const b = monter([heros('h1', { fate: 2 })]);
    exposerA(b, 'h1');
    b.getState().avancerLeTemps(J - 600);
    const etapes = draineEtapes(b.getState, 20, poser(100), choisir).map((e) => e.kind);
    return { b, etapes };
  };

  it('dépensé au Test raté, il évite la maladie', () => {
    const { b, etapes } = contracter(DESTIN);
    expect(etapes).toContain('destin-de-maladie');
    expect([portee(b), membreParId(b.getState(), 'h1')!.fate]).toEqual([undefined, 1]);
  });

  it('gardé, la maladie est contractée et le Point reste', () => {
    const { b } = contracter();
    expect([portee(b)?.phase, membreParId(b.getState(), 'h1')!.fate]).toEqual(['incubation', 2]);
  });

  it('dépensé à la fin d’une semaine, il repousse le Test d’un mois', () => {
    const b = monter([heros('h1', { fate: 1, diseases: [declaree()] })]);
    b.getState().avancerLeTemps(SEMAINE * J);
    const etapes = draineEtapes(b.getState, 20, poser(100), DESTIN).map((e) => e.kind);
    expect(etapes).toContain('destin-de-maladie');
    expect(etapes).not.toContain('maladie-fin-de-duree');
    expect([symptomes(b), membreParId(b.getState(), 'h1')!.fate]).toEqual([[], 0]);
    expect(portee(b)!.minutesLeft).toBeGreaterThan(20 * J);
    portee(b)!.minutesLeft = J;
    b.getState().avancerLeTemps(J);
    expect(draineEtapes(b.getState, 20, poser(100)).map((e) => e.kind), 'le Test revient, sans Point à offrir').toContain('maladie-fin-de-duree');
    expect(symptomes(b)).toHaveLength(1);
  });
});

describe('la victime (LRCC 65 l.82-84)', () => {
  it.each([['en scène', 600], ['en route, à la halte suivante', null]] as const)('meurt %s : sa maladie le dit, et ce qu’elle fait naître attaque les siens', (_cas, enSceneDepuis) => {
    const scene = arena({ id: 'scene-de-la-victime', label: 'Scène' });
    const malade = { ...declaree('fievre'), prolongee: 2 };
    const b = monter([heros('h1', { diseases: [malade] }), heros('h2')], { scene, enSceneDepuis, partyPos: { x: 3, y: 3 } });
    b.getState().avancerLeTemps(SEMAINE * J);
    draineEtapes(b.getState, 80, poser(100));
    constaterLesMisesHorsDeCombat(b.getState, b.setState);
    jouerLesAppelsEnAttente(b.getState, b.setState);
    if (enSceneDepuis === null) {
      expect(b.getState().battle, 'rien sur la route').toBeNull();
      b.setState({ enSceneDepuis: b.getState().gameTime });
      jouerLesAppelsEnAttente(b.getState, b.setState);
    }
    expect(membreParId(b.getState(), 'h1')!.dead).toBe(true);
    expect(b.getState().battle?.combatants.filter((c) => c.camp === 'ennemis').map((c) => c.creatureId)).toEqual([NE]);
    const dit = JSON.stringify([b.getState().journal, b.getState().battle?.log]);
    expect([dit.includes(NAISSANCE), dit.includes('"reconstitution"'), b.getState().pendingLogQueue]).toEqual([true, false, []]);
  });
});
