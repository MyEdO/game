/**
 * La bête possédée du groupe contracte les maladies comme un héros, sans la Corruption (#6306) : en fin de rencontre,
 * entre porteurs en voyage, et elle garde l'immunité d'une maladie guérie. LDB 20 l.25, l.86, l.123, l.200 ;
 * LDB 18 l.296
 */
import { describe, it, expect } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { lesDesA } from './battleRng.testkit';
import { openCombatEndCascade } from './combat/finDeCombat';
import { finishCombatEnd } from './combat/victoire';
import { contagionsDues, ouvrirLesContagions } from './combat/contagionsDeFin';
import { sleepParty } from './restFlow';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { applyOps } from '../engine/ops';
import { contractDisease, type Disease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { campaignStart } from '../engine/clock';
import type { Possession } from '../engine/possession';
import type { Combatant } from '../engine/types';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { livreAugmente } from '../data/schemas/catalogue/catalogue';
import { projeterLaBete } from './monde/spawn';
import { betesHorsRencontre } from './monde/combatants';
import { emptyNarratif } from './monde/campaignNarratif';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type WorldMap } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

type Bete = Possession & { nature: 'bete' };

const vide = catalogueDeTest({});
const CONTAGION = idDeFixtureSousCatalogue('symptome', 'contagion-de-test', undefined, vide);
const MALADIE = idDeFixtureSousCatalogue('maladie', 'maladie-de-test', undefined, vide);
const IMMUNISANTE = idDeFixtureSousCatalogue('maladie', 'maladie-immunisante-de-test', undefined, vide);
const TIREE = idDeFixtureSousCatalogue('maladie', 'maladie-a-epreuve-tiree-de-test', undefined, vide);
const CONTAGIEUSE = idDeFixtureSousCatalogue('maladie', 'maladie-contagieuse-de-test', undefined, vide);
/** L'id que la fin de rencontre nomme pour l'Infection post-critique (LDB 20 l.86), redéclaré ici en fixture. */
const INFECTION_MINEURE = 'infection-mineure';
const LDB = { book: 'livre-de-base', page: 186 };
const JOURS = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];
const maladieDeTest = (id: string, extra: Partial<Maladie> = {}): Maladie => ({
  id, type: 'maladies', label: `Maladie ${id}`, source: LDB, contractDifficulty: 'intermediaire', incubation: JOURS, duration: JOURS, symptoms: [], ...extra,
});

/** Le livre du banc, la bête de fixture, et les maladies de fixture : simple, Infection post-critique, à immunité
 *  après guérison, contagieuse (LDB 20 l.200). */
const livre = (regles: LivreDeTest['regles'] = {}): LivreDeTest => {
  const base = livreDe(catalogueDuBanc());
  return {
    ...base,
    ...livreAugmente(base, LIVRE_DE_LA_BETE),
    regles: { ...base.regles, 'maladie-mode': 'full', ...regles },
    'symptoms.json': [...(base['symptoms.json'] ?? []), { type: 'symptoms', id: CONTAGION, label: 'Contagion de test', source: LDB, capabilities: { contagious: true } }],
    'maladies.json': [
      ...(base['maladies.json'] ?? []).filter((m) => m.id !== INFECTION_MINEURE),
      maladieDeTest(MALADIE),
      maladieDeTest(INFECTION_MINEURE, { contractDifficulty: 'tresFacile' }),
      maladieDeTest(IMMUNISANTE, { apresGuerison: 'immunite' }),
      maladieDeTest(TIREE, { contractDifficulty: undefined, epreuveTiree: { die: { n: 1, sides: 10 }, entries: [
        { min: 1, max: 5, test: { skill: { id: 'resistance' }, difficulty: 'intermediaire' } },
        { min: 6, max: 10, test: { skill: { id: 'calme' }, difficulty: 'complexe' } },
      ] } }),
      maladieDeTest(CONTAGIEUSE, { contractDifficulty: 'accessible', symptoms: [{ symptom: CONTAGION }] }),
    ],
  };
};
const CATALOGUE = catalogueDeTest(livre());

const heros = (id: string): Combatant => combattantDeTest({ id, camp: 'groupe', label: id });
const bete = (uid: string, ownerId: string, diseases: Disease[] = []): Bete => ({
  uid, nature: 'bete', ownerId, label: uid, location: { kind: 'avec-son-proprietaire' }, items: [],
  ref: { id: BETE_DE_FIXTURE }, ...(diseases.length ? { corps: { diseases } } : {}),
});
const possession = (b: Banc, uid: string): Bete => {
  const p = b.getState().possessions.find((x) => x.uid === uid);
  if (p?.nature !== 'bete') throw new Error(`bête ${uid} absente`);
  return p;
};
const maladies = (b: Banc, uid: string): string[] => (possession(b, uid).corps?.diseases ?? []).map((d) => d.id);

const ECHEC = 96;
const REUSSITE = 5;
const ops = { auteurId: null, idNeuf: idsDeTest, catalogue: CATALOGUE };

/** Le héros `h1` et sa bête `chien` en rencontre contre `adverse`, chacun posé par `poser` (op, marqueur de critique). */
function enRencontre(adverse: Combatant, poser: (c: Combatant) => void = () => {}): { b: Banc; h: Combatant; chien: Combatant } {
  const b = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party: [heros('h1')], possessions: [bete('chien', 'h1')] } });
  const h = heros('h1');
  h.pos = { x: 1, y: 1 };
  const chien = projeterLaBete(possession(b, 'chien'), { x: 2, y: 1 }, CATALOGUE);
  adverse.pos = { x: 5, y: 5 };
  for (const c of [h, chien]) poser(c);
  const combattants = [h, chien, adverse];
  b.setState({ battle: { combatants: combattants, order: combattants.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as never });
  return { b, h, chien };
}

/** Les rangées des étapes de fin de rencontre, dans l'ordre : `kind` de l'étape et porteur. */
const etapesDeFin = (b: Banc): string[] =>
  (b.getState().pendingCascade?.participants ?? []).flatMap((s) => (s.participants ?? []).map((r) => `${s.kind}:${r.id}`));

const resoudre = (b: Banc, de: number): void => {
  for (let i = 0; i < 20 && b.getState().pendingCascade; i++) avanceEtapeCascade(b.getState, () => de);
};

describe('la bête du groupe en fin de rencontre (LDB 20 l.25, l.86 ; #6306)', () => {
  it('exposée par l’op `exposeDisease` contre un adversaire corrompu : contraction du héros et de la bête, Corruption du héros seul ; l’échec reste au corps de la bête', () => {
    const adverse = combattantDeTest({ id: 'adverse', camp: 'ennemis', label: 'Adverse', porteurDeFiche: FICHE_DE_TEST, traits: [{ id: 'corruption', arg: 'mineure' }] });
    const { b } = enRencontre(adverse, (c) => applyOps(c, [{ op: 'exposeDisease', disease: { id: MALADIE } }], ops));
    openCombatEndCascade(b.getState, b.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(etapesDeFin(b)).toEqual(['maladieDeFinDeCombat:h1', 'maladieDeFinDeCombat:chien', 'expositionALaCorruption:h1']);
    resoudre(b, ECHEC);
    finishCombatEnd(b.getState, b.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(maladies(b, 'chien')).toEqual([MALADIE]);
  });

  it.each([
    { cas: 'blessure non pansée', panser: false, attendu: [`maladieDeFinDeCombat:chien`] },
    { cas: 'blessure pansée (LDB 18 l.296)', panser: true, attendu: [] },
  ])('critique sur la bête, $cas : Infection mineure due $attendu', ({ panser, attendu }) => {
    const adverse = combattantDeTest({ id: 'adverse', camp: 'ennemis', label: 'Adverse', porteurDeFiche: FICHE_DE_TEST });
    const { b } = enRencontre(adverse, (c) => {
      if (c.id !== 'chien') return;
      c.tookCriticalThisFight = true;
      if (panser) applyOps(c, [{ op: 'preventInfection' }], ops);
    });
    openCombatEndCascade(b.getState, b.setState, { groupe: 'victoire', ennemis: 'defaite' });
    expect(etapesDeFin(b)).toEqual(attendu);
  });
});

describe('la bête guérie garde son immunité (LDB 20 l.123 ; #6306)', () => {
  it('guérie d’une maladie à immunité par l’entretien quotidien, sa projection n’en doit plus la contraction', () => {
    const active = contractDisease(IMMUNISANTE, { incubation: 'instant', duration: enJours(1) }, CATALOGUE)!;
    const b = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { party: [heros('h1')], possessions: [bete('chien', 'h1', [active])] } });
    lesDesA(5, REUSSITE, () => sleepParty(b.getState, b.setState as never, 2, { fedDaily: 'offert' }));
    expect(maladies(b, 'chien')).toEqual([]);
    const [chien] = betesHorsRencontre(b.getState());
    expect(contagionsDues(chien, [{ disease: IMMUNISANTE }], 0, CATALOGUE)).toEqual({ tests: [], aTirer: [] });
  });

  it('épreuve tirée : chaque exposé tire la sienne, les crans de l’exposition s’y ajoutent (Lustria 79 l.111-126)', () => {
    const du = (des: Record<string, number>, difficultyShift?: number) => {
      const expose = (id: string): Combatant => ({ ...heros(id), diseaseExposure: [{ disease: TIREE, ...(difficultyShift ? { difficultyShift } : {}) }] });
      const b = ouvrirLeBanc({ catalogue: CATALOGUE, cadence: 'manuel', desFixes: true, etat: { party: Object.keys(des).map(expose) } });
      ouvrirLesContagions(b.getState, b.setState, Object.keys(des));
      const bandes: unknown[] = [];
      draineEtapes(b.getState, 20, (e) => {
        if (e.kind === 'epreuve-de-maladie') return des[e.actorId!];
        if (e.kind === 'maladieDeFinDeCombat') bandes.push([e.participants!.map((r) => r.id), e.participants![0].teste, e.participants![0].difficulty]);
        return 1;
      });
      return bandes;
    };
    expect(du({ h1: 1 })).toEqual([[['h1'], expect.objectContaining({ skill: { id: 'resistance' } }), 'intermediaire']]);
    expect(du({ h1: 9 })).toEqual([[['h1'], expect.objectContaining({ skill: { id: 'calme' } }), 'complexe']]);
    expect(du({ h1: 9 }, -1)).toEqual([[['h1'], expect.objectContaining({ skill: { id: 'calme' } }), 'difficile']]);
    expect(du({ h1: 1, h2: 9 })).toEqual([
      [['h1'], expect.objectContaining({ skill: { id: 'resistance' } }), 'intermediaire'],
      [['h2'], expect.objectContaining({ skill: { id: 'calme' } }), 'complexe'],
    ]);
  });
});

const depart = emptyScene('depart-contagion', 10, 10);
const arrivee = emptyScene('arrivee-contagion', 10, 10);
const carte: WorldMap = {
  id: 'contagion', label: 'Route de la contagion',
  params: { perilDie: 0 },
  places: [
    { id: lieuDeTest('depart'), label: 'Départ', pos: { x: 0, y: 0 }, scene: { id: depart.id } },
    { id: lieuDeTest('arrivee'), label: 'Arrivée', pos: { x: 5, y: 5 }, scene: { id: arrivee.id } },
  ],
  routes: [{ id: 'route-de-la-contagion', a: { id: lieuDeTest('depart') }, b: { id: lieuDeTest('arrivee') }, km: 30, modes: ['pied'] }],
};

describe('la bête en voyage terrestre avec un porteur contagieux (LDB 20 l.200 ; #6306)', () => {
  it('la bête a sa rangée de contagion, et la maladie contractée s’écrit dans sa possession', () => {
    const b = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { gameTime: campaignStart(CATALOGUE) } });
    const get = b.getState;
    const porteur = heros('h1');
    porteur.diseases = [contractDisease(CONTAGIEUSE, { incubation: 'instant', duration: enJours(10) }, CATALOGUE)!];
    get().fixerLeGroupe([porteur]);
    const identite = { type: 'projet', id: 'route-de-la-contagion', label: 'Route de la contagion', versionContenu: 1, maison: 'Banc de voyage.' } as const;
    const projet = parseProject(documentDeProjet(identite, [depart, arrivee], { worldMap: carte, narratif: emptyNarratif() }));
    get().chargerLeProjet({ scenes: projet.scenes, entryId: depart.id, worldMap: projet.worldMap, projet });
    b.setState({ possessions: [bete('chien', 'h1')] });
    get().partirEnVoyage('route-de-la-contagion', 'pied', { cadence: 'jourParJour' });
    const rangees = new Set<string>();
    for (let i = 0; i < 400 && get().pendingCascade && !get().pendingRest; i++) {
      for (const s of get().pendingCascade!.participants) if (s.kind === 'contagion') for (const r of s.participants ?? []) rangees.add(r.id);
      avanceEtapeCascade(get, () => ECHEC);
    }
    expect([[...rangees], maladies(b, 'chien')], 'la journée de route, avant la nuit').toEqual([['chien'], [CONTAGIEUSE]]);
  });
});
