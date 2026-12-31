/**
 * Les maladies d'une bête possédée qui suit le groupe progressent, se soignent et guérissent chaque jour comme celles
 * d'un héros (#6279). LDB 20 l.10-14 ; LDB 09 l.254, l.265, l.519, l.521 ; EDOC 055 l.13
 */
import { buildNightCascade } from './restFlow.testkit';
import { describe, it, expect } from 'vitest';
import { tableTotale } from '../lib/tableTotale';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lesDesA } from './battleRng.testkit';
import { sleepParty } from './restFlow';
import { runCascadeImmediate } from './piloteDeCascade';
import { contractDisease, type Disease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { MINUTES_PER_DAY, campaignStart } from '../engine/clock';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { emptyScene } from './monde/sceneNeuve';

type Bete = Possession & { nature: 'bete' };

const SOIN_AUX_ANIMAUX = { id: 'soin-aux-animaux', characteristic: 'intelligence', advances: 10 } as const;
const GUERISON = { id: 'guerison', characteristic: 'intelligence', advances: 10 } as const;

const vide = catalogueDeTest({});
const SYMPTOME = idDeFixtureSousCatalogue('symptome', 'symptome-de-test', undefined, vide);
const MALADIE = idDeFixtureSousCatalogue('maladie', 'maladie-de-test', undefined, vide);
const QUOTIDIENNE = idDeFixtureSousCatalogue('maladie', 'maladie-quotidienne-de-test', undefined, vide);
const RESISTANCE = idDeFixtureSousCatalogue('skill', 'resistance', undefined, vide);
const LDB = { book: 'livre-de-base', page: 186 };
const JOURS = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const maladieDeTest = (id: typeof MALADIE, extra: Partial<Maladie> = {}): Maladie => ({
  id, type: 'maladies', label: `Maladie ${id}`, source: LDB, contractDifficulty: 'intermediaire', incubation: JOURS, duration: JOURS, symptoms: [], ...extra,
});
/** Le livre du banc, plus une maladie sans symptôme et une maladie à Test quotidien dont l'Échec octroie un symptôme. */
const livre = (regles: LivreDeTest['regles'] = {}): LivreDeTest => {
  const base = livreDe(catalogueDuBanc());
  return {
    ...base,
    regles: { ...base.regles, ...regles },
    'symptoms.json': [...(base['symptoms.json'] ?? []), { type: 'symptoms', id: SYMPTOME, label: 'Symptôme de test', source: LDB }],
    'maladies.json': [...(base['maladies.json'] ?? []), maladieDeTest(MALADIE), maladieDeTest(QUOTIDIENNE, {
      dailyTest: {
        symptom: SYMPTOME,
        test: {
          kind: 'test', test: { skill: { id: RESISTANCE }, difficulty: 'intermediaire' },
          reussite: { kind: 'sequence', etapes: [] },
          echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'grantSymptom', disease: { id: QUOTIDIENNE }, symptom: { id: SYMPTOME } }] } },
        },
      },
    })],
  };
};
const CATALOGUE = catalogueDeTest(livre());

const heros = (id: string, skills: Combatant['skills'] = []): Combatant => combattantDeTest({ id, camp: 'groupe', label: id, skills: [...skills] });

/** Une bête de statbloc, animal par son Trait Dressé (Dompté) sauf `animal: false`, qui porte `diseases`. */
const bete = (uid: string, ownerId: string, diseases: Disease[], animal = true): Bete => ({
  uid, nature: 'bete', ownerId, label: uid, location: { kind: 'avec-son-proprietaire' }, items: [],
  ref: { custom: { type: 'statblock', label: `Bête ${uid}`, char: { M: 4, force: 30, endurance: 30, B: 12 }, traits: animal ? [{ id: 'dresse-dompte' }] : [] } },
  corps: { diseases },
});

const banc = (party: Combatant[], possessions: Bete[]): Banc => ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party, possessions } });

const possession = (b: Banc, uid: string): Bete => {
  const p = b.getState().possessions.find((x) => x.uid === uid);
  if (p?.nature !== 'bete') throw new Error(`bête ${uid} absente`);
  return p;
};
const maladies = (b: Banc, uid: string): Disease[] => possession(b, uid).corps?.diseases ?? [];

const pendingDe = (ids: string[]) => ({
  places: { auberge: true }, quality: 'normale', jours: 1, phase: 'setup',
  perHero: tableTotale(ids, () => ({ lodging: 'chambre-1', food: 'repas' })),
}) as never;

const ECHEC = 96;
const REUSSITE = 5;
const DUREE = 3;

const maladieActive = (id: string, duree: number) => contractDisease(id, { incubation: 'instant', duration: enJours(duree) }, CATALOGUE)!;

describe('maladie d’une bête possédée, jour après jour (LDB 20 l.10-14)', () => {
  it.each([
    ['nuits de sleepParty', (b: Banc) => sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' })],
    ['jours d’horloge', (b: Banc) => b.getState().avancerLeTemps(MINUTES_PER_DAY)],
  ] as const)(`sur ${DUREE} %s, la Durée baisse du temps écoulé dans la possession, puis la maladie guérit à son heure`, (_cas, unJour) => {
    const b = banc([heros('h1')], [bete('mule', 'h1', [maladieActive(MALADIE, DUREE)])]);
    const t0 = b.getState().gameTime;
    const restant: (number | undefined)[] = [];
    const attendu: (number | undefined)[] = [];
    for (let jour = 1; jour <= DUREE + 1; jour++) {
      lesDesA(5, REUSSITE, () => unJour(b));
      restant.push(maladies(b, 'mule')[0]?.minutesLeft);
      const reste = DUREE * MINUTES_PER_DAY - (b.getState().gameTime - t0);
      attendu.push(reste > 0 ? reste : undefined);
    }
    expect(restant).toEqual(attendu);
    expect(restant[DUREE], 'guérie').toBeUndefined();
  });

  it.each([
    { cas: 'sans soigneur', competences: [], animal: true, soignee: false },
    { cas: 'Soin aux animaux sur un animal', competences: [SOIN_AUX_ANIMAUX], animal: true, soignee: true },
    { cas: 'Guérison sur un animal', competences: [GUERISON], animal: true, soignee: true },
    { cas: 'Guérison sur une bête qui n’est pas un animal', competences: [GUERISON], animal: false, soignee: true },
    { cas: 'Soin aux animaux sur une bête qui n’est pas un animal', competences: [SOIN_AUX_ANIMAUX], animal: false, soignee: false },
  ])('$cas : soignée $soignee, un jour de Durée retiré de plus que la nuit écoulée si elle l’est (LDB 09 l.265)', ({ competences, animal, soignee }) => {
    const b = banc([heros('h1', competences)], [bete('mule', 'h1', [maladieActive(MALADIE, 4)], animal)]);
    const t0 = b.getState().gameTime;
    lesDesA(5, REUSSITE, () => sleepParty(b.getState, b.setState as never, 1, { fedDaily: 'offert' }));
    expect(maladies(b, 'mule')[0]?.minutesLeft).toBe((soignee ? 3 : 4) * MINUTES_PER_DAY - (b.getState().gameTime - t0));
  });

  it('le Test quotidien de la maladie appelle la bête, et son Échec s’écrit dans la possession', () => {
    const b = banc([heros('h1')], [bete('mule', 'h1', [maladieActive(QUOTIDIENNE, 10)])]);
    const { steps } = buildNightCascade(b.getState, b.setState as never, pendingDe(['h1']), { fedDaily: 'offert' });
    const appeles = steps.filter((s) => s.kind === 'maladie-test-quotidien').flatMap((s) => s.participants?.map((r) => r.id) ?? [s.actorId]);
    expect(appeles).toEqual(['mule']);
    lesDesA(5, ECHEC, () => runCascadeImmediate(b.getState, b.setState, steps));
    expect(maladies(b, 'mule')[0].symptoms).toMatchObject([{ symptom: SYMPTOME }]);
  });
});

const depart = emptyScene('depart-betes', 10, 10);
const arrivee = emptyScene('arrivee-betes', 10, 10);
const carte: WorldMap = {
  id: 'betes', label: 'Route des bêtes',
  params: { perilDie: 0 },
  places: [
    { id: lieuDeTest('depart'), label: 'Départ', pos: { x: 0, y: 0 }, scene: { id: depart.id } },
    { id: lieuDeTest('arrivee'), label: 'Arrivée', pos: { x: 5, y: 5 }, scene: { id: arrivee.id } },
  ],
  routes: [{ id: 'route-des-betes', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km: 60, modes: ['pied'] }],
};

describe('maladie d’une bête contractée en route, sous les Étapes de voyage (EDOC 055 l.13)', () => {
  it('celle portée au départ se déclare en route, celle contractée en route attend l’arrivée', () => {
    const catalogue = catalogueDeTest(livre({ 'voyage-etapes': true }));
    const incubant = (id: string) => contractDisease(id, { incubation: enJours(1), duration: enJours(10) }, catalogue)!;
    const b = ouvrirLeBanc({ catalogue, etat: { gameTime: campaignStart(catalogue) } });
    const get = b.getState;
    get().fixerLeGroupe([heros('h1', [SOIN_AUX_ANIMAUX])]);
    const identite = { type: 'projet', id: 'route-des-betes', label: 'Route des bêtes', versionContenu: 1, maison: 'Banc de voyage.' } as const;
    const projet = parseProject(documentDeProjet(identite, [depart, arrivee], { worldMap: carte, narratif: emptyNarratif() }));
    get().chargerLeProjet({ scenes: projet.scenes, entryId: depart.id, worldMap: projet.worldMap, projet });
    b.setState({ possessions: [bete('mule', 'h1', [incubant(MALADIE)])] });
    get().partirEnVoyage('route-des-betes', 'pied', { cadence: 'jourParJour' });
    const mule = possession(b, 'mule');
    b.setState({ possessions: [{ ...mule, corps: { ...mule.corps, diseases: [...maladies(b, 'mule'), incubant(QUOTIDIENNE)] } }] });
    const phase = (id: string) => maladies(b, 'mule').find((d) => d.id === id)?.phase;
    const enRoute: string[] = [];
    for (let i = 0; i < 400 && get().travelPlan; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, () => 5);
      else if (get().pendingRest) get().fenetreValider('repos');
      else break;
      if (get().travelPlan) enRoute.push(`${phase(MALADIE)}/${phase(QUOTIDIENNE)}`);
    }
    expect([...new Set(enRoute)], 'en route : la maladie du départ se déclare, celle de la route incube').toEqual(['incubation/incubation', 'active/incubation']);
    expect([positionDuGroupe(get())?.lieu, phase(MALADIE), phase(QUOTIDIENNE)]).toEqual(['arrivee', 'active', 'active']);
  });
});
