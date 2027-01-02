/** Le guet, l’embuscade et la monture en fuite d’un trajet à terre. */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { MALADIE_DE_TEST, TEMPERATURES_DE_TEST, TEMPS_DE_TEST } from './meteoDuLieu.testkit';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { describe, it, expect, beforeEach, afterEach, vi, onTestFinished } from 'vitest';
import { saisonsDuCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import {
  LIVRE_DES_PROFILS,
  PERIPETIE_ATTAQUE,
  avecLesTablesDEtape,
  avecLesTablesDuJour,
  rangeeDeFixture,
  type RangeeDEtape,
} from '../engine/profilsDeVoyageDeTest.testkit';
import { Scene } from './monde/scene';
import { documentDeProjet, parseProject } from './documentDeProjet';
import { type MapRouteTrace, type WorldMap } from './worldMap';
import { emptyNarratif } from './monde/campaignNarratif';
import { dayIndex } from '../engine/clock';
import { allumerLesEtapes, reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { applierQuiOuvre, avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { stacks } from '../engine/pionsDEtat';
import { refusDOpDuMonde } from './opsDuMonde';
import { setCadence } from '../engine/cadence';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { type Weather } from '../engine/travelStages';
import { type Combatant, type ItemInstance } from '../engine/types';
import type { Possession } from '../engine/possession';
import { draineCascade, draineEtapes, avanceEtapeCascade, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { donneeDe } from '../engine/journal.testkit';
import { entreeDeDonnee, entreeDeRefus } from '../engine/journal';
import { entreeDeFait, faitDePossession } from '../engine/faits';
import { fixtureText } from '../i18n/fixtureText';
import { regionDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeDe, entreeDe, livreAugmente, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { dangersDeLaRoute } from './bandeDeRencontre';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import {
  banc,
  draineEtJoueLeTest,
  get,
  hero,
  map,
  poserLesTablesDuVoyage,
  ration,
  rouvrirLeBanc,
  runToEnd,
  sceneA,
  sceneB,
  setup,
} from './trajetATerre.testkit';
import { emptyScene } from './monde/sceneNeuve';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, MALADIE_DE_TEST]);

beforeEach(() => rouvrirLeBanc());
/** La scène B portant la Rencontre de A, ses personnages renommés : un id de personnage ne se répète pas entre les scènes
 *  d'une campagne. #5350 */
function sceneBAvecLaRencontre(surprise?: 'groupe' | 'ennemis'): Scene {
  const a = sceneA(surprise);
  const deB = (id: string): string => `${id}-b`;
  return {
    ...a, id: 'lieu-b-scene', label: 'B',
    entities: a.entities.map((e) => (e.kind === 'personnage' ? { ...e, id: deB(e.id) } : e)),
    encounters: a.encounters.map((enc) => ({ ...enc, members: enc.members?.map((m) => ({ ...m, entityId: { id: deB(m.entityId.id) } })) })),
  };
}

describe('Rester aux aguets, de l’Étape au combat (#4154)', () => {
  const combat = { type: 'startCombat', encounter: { id: 'enc-test' } } as const;
  const transition = { type: 'transition', scene: { id: 'lieu-b-scene' } } as const;
  const embuscade = { perilDie: 8, ambush: { scene: transition.scene, encounter: combat.encounter.id } };
  const miseEnPlace = (route: Partial<MapRouteTrace>, surpris: 'groupe' | 'ennemis' = 'groupe') => {
    seedBattleRng(1);
    const scenes = [sceneA(surpris), sceneBAvecLaRencontre(surpris)];
    const worldMap = map({ provenances: { perilDie: { maison: 'Seuil du banc de voyage.' } }, ...route });
    const identite = { type: 'projet', id: 'voyage-aux-aguets', label: 'Voyage aux aguets', versionContenu: 1, maison: 'Banc de voyage.' } as const;
    const projet = parseProject(documentDeProjet(identite, scenes, { worldMap, narratif: emptyNarratif() }));
    setup(projet.worldMap!, [hero({
      travelRole: { activityId: 'rester-aux-aguets' },
      items: [ration('r1'), ration('r2')],
      skills: [{ id: 'perception', characteristic: 'initiative', advances: 20 }, { id: 'discretion', characteristic: 'agilite', advances: 60 }],
    })], projet.scenes);
    poserLesTablesDuVoyage(PERIPETIE_ATTAQUE);
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  };
  const poser = (aguets: number, seuil = 8): PoseDe => (etape) => {
    switch (etape.kind) {
      case 'etape-meteo': return 31;
      case 'etapePosteEnBande': return aguets;
      case 'rencontreDeVoyageDuJour': return seuil;
      case 'rencontreDeVoyage': return 1;
      case 'perilDeScene': return 1;
      default: return undefined;
    }
  };
  const enjeuSurprise = () => combatStakeRef('embuscade-reperer', undefined, get().catalogue);
  const surpriseEnCours = () => get().pendingCascade?.participants.map((s) => s.stake) ?? [];

  beforeEach(() => {
    allumerLesEtapes();
    setCadence('manuel');
    setDesFixes(true);
  });
  afterEach(() => {
    retablirLaPartie('voyage-etapes');
    resetDesFixes();
  });

  it.each([
    { aguets: 21, peripetie: 92, surprise: false },
    { aguets: 92, peripetie: 92, surprise: true },
    { aguets: 92, peripetie: 21, surprise: false },
  ])('péripétie d’attaque : aguets $aguets, Perception $peripetie, Surprise $surprise', ({ aguets, peripetie, surprise }) => {
    miseEnPlace(embuscade);
    const { etapes, test } = draineEtJoueLeTest(poser(aguets), peripetie);
    expect(etapes).toContain('etapePosteEnBande');
    expect(test?.roll, 'le Test de Perception de la péripétie (LDB 51 l.221)').toBe(peripetie);
    expect(get().travelRecap?.then?.kind).toBe('ambush');
    expect(get().battle).toBeNull();
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle).not.toBeNull();
    if (surprise) expect(surpriseEnCours()).toContainEqual(enjeuSurprise());
    else expect(surpriseEnCours()).not.toContainEqual(enjeuSurprise());
  });

  it('l’embuscade configurée après minuit reste couverte si l’Étape n’a pas changé', () => {
    miseEnPlace({ ...embuscade, perils: [{ label: 'Retard jusqu’à l’aube', chance: 100, effects: [{ type: 'setTime', heure: 6 }] }] });
    const jour = dayIndex(get().gameTime);
    const { etapes, test } = draineEtJoueLeTest(poser(21), 92);
    expect(test).toMatchObject({ roll: 92, success: false });
    expect(etapes.filter((kind) => kind === 'etapePosteEnBande')).toHaveLength(1);
    expect(dayIndex(get().gameTime)).toBe(jour + 1);
    expect(get().travelRecap?.then?.kind).toBe('ambush');
    expect(get().battle).toBeNull();
    get().fenetreFermer('recitDeVoyage');
    expect(get().scene?.id).toBe('lieu-b-scene');
    expect(get().battle).not.toBeNull();
    expect(surpriseEnCours()).not.toContainEqual(enjeuSurprise());
  });

  it('la garde du groupe laisse jouer l’embuscade tendue aux ennemis', () => {
    miseEnPlace(embuscade, 'ennemis');
    draineEtJoueLeTest(poser(21), 92);
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle).not.toBeNull();
    expect(draineCascade(get, 40)).toContain('discretionDeLEmbuscade');
    expect(get().battle!.log.map((e) => e.entree)).toContainEqual(expect.objectContaining({
      sorte: 'opposition',
      attaquant: expect.objectContaining({ nom: 'Hilda', sujet: { libelle: 'Discrétion' } }),
      defenseur: expect.objectContaining({ nom: 'Brigand', sujet: expect.objectContaining({ teste: { skill: expect.objectContaining({ id: 'perception' }) }, precision: { libelle: 'Surprise' } }) }),
    }));
  });

  it('après la halte, la réussite de l’Étape précédente ne couvre plus la suivante', () => {
    // 60 km, deux Étapes : la seconde s'ouvre le jour qui passe ses 30 km, le lendemain de la halte. EDOC 048 l.9
    miseEnPlace({ ...embuscade, km: 60 });
    expect(draineCascade(get, 40, poser(21, 1))).toContain('etapePosteEnBande');
    expect(get().battle).toBeNull();
    expect(get().pendingRest?.travelHalt).toBe(true);
    get().fenetreValider('repos');
    const { etapes } = draineEtJoueLeTest(poser(92), 92);
    expect(etapes.filter((kind) => kind === 'etapePosteEnBande')).toHaveLength(1);
    expect(get().travelRecap?.then?.kind).toBe('ambush');
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle).not.toBeNull();
    expect(surpriseEnCours()).toContainEqual(enjeuSurprise());
  });

  it('une transition sans combat ne transmet pas la protection au combat libre dans la scène atteinte', () => {
    miseEnPlace({ perils: [{ label: 'Arrivée au pont', chance: 100, effects: [transition] }] });
    draineEtJoueLeTest(poser(21), 92);
    get().fenetreFermer('recitDeVoyage');
    expect(get().travelPlan?.interrupted).toBe(true);
    expect(get().scene?.id).toBe('lieu-b-scene');
    expect(get().battle).toBeNull();
    get().lancerLeCombat('enc-test');
    expect(get().battle).not.toBeNull();
    expect(surpriseEnCours()).toContainEqual(enjeuSurprise());
  });

  it('l’entrée de combat d’une Rencontre jouée dans l’Étape lit aussi la porte', () => {
    const rencontre = applierQuiOuvre('rencontreDeVoyage', { kind: 'effet', effet: combat });
    miseEnPlace({});
    const etapes = draineEtapes(get, 40, poser(1, 1));
    expect(rencontre.n).toBe(1);
    expect(get().battle).not.toBeNull();
    expect(etapes.map((e) => e.stake)).not.toContainEqual(enjeuSurprise());
    expect(surpriseEnCours()).not.toContainEqual(enjeuSurprise());
  });
});

describe('#4804 — la route passe à pied en tête de la journée où un héros n’est plus en selle', () => {
  /** Le geste du groupe qui continue à pied. */
  const A_PIED = { sorte: 'geste', acteur: null, geste: { verbe: 'continuerAPied' } };
  /** Trajet de `km` en selle (63 km le premier jour) ; le héros descend à la halte du premier soir, puis dort. */
  function descendreALaHalte(km: number): void {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    setup(map({ km, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')] })]);
    banc.setState({ possessions: [{ uid: 'm1', ownerId: 'h', nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession] });
    get().partirEnVoyage('r1', 'monture', { cadence: 'commande' });
    expect(get().pendingRest, 'prémisse : la halte du premier soir').toBeTruthy();
    expect(get().travelPlan?.mode).toBe('monture');
    get().quitterLaSelle('m1');
    get().fixerLaCadence('jourParJour');
    get().fenetreValider('repos');
  }

  it('descendre à la halte du soir : le lendemain part à pied, sans calage', () => {
    descendreALaHalte(200);
    for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get);
    expect(get().travelPlan?.mode).toBe('pied');
    expect(get().travelPlan?.interrupted ?? false).toBe(false);
    expect(get().journal).toContainEqual(A_PIED);
    expect(get().journal).not.toContainEqual(entreeDeRefus({ motif: 'surcharge' }));
    const log = get().travelPlan?.log ?? [];
    const jourDuLendemain = log[log.length - 1];
    expect(jourDuLendemain?.lines.map((l) => l.entree)).toContainEqual(A_PIED);
  });

  it('arrivée le jour du passage à pied : le récit de voyage dit « à pied »', () => {
    descendreALaHalte(80);
    runToEnd();
    expect(get().travelPlan, 'arrivé').toBeNull();
    expect(get().travelRecap?.status).toBe('arrived');
    expect(get().travelRecap?.mode).toBe('pied');
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Territoire hostile » : le groupe choisit de traverser (un Test que chaque héros fait, un seul échec le jette
// dans l'embuscade de la route, `embuscadeDeRoute`) ou de contourner (un Exténué pour chacun). EDOC 054 l.48
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Territoire hostile » : traverser ou contourner (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const territoire: Consequence = { kind: 'choix', invite: 'Traverser la lande', options: [{ id: 'oui', label: 'Oui', flow: {
      kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire', chacun: 'tous' },
      reussite: { kind: 'sequence', etapes: [] },
      echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: true }] } },
    } }, { id: 'non', label: 'Non', flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } }] };
  /** Les trois tables de Rencontre, au d6, ne portent qu'une rangée : la lande. */
  function livreDeLaLande(): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-de-la-lande', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'La lande', consequence: territoire });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Rencontres de la lande', abbr: 'TEST', langue: 'VF', folder: null }],
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('lande-positive')] : c === 'fortuites' ? [rangee('lande-fortuite')] : [rangee('lande-dangereuse')])),
    });
  }
  /** Anna se fond dans la lande (Discrétion 95), Bert pas (30). */
  const groupe = (): Combatant[] => [
    hero({ id: 'a', label: 'Anna', items: [ration('ra')], skills: [{ id: 'discretion', advances: 65 } as any] }),
    hero({ id: 'b', label: 'Bert', items: [ration('rb')] }),
  ];
  const AVEC_EMBUSCADE = { ambush: { scene: { id: 'lieu-a-scene' }, encounter: 'enc-test' } };
  const extenue = { avant: {} as Record<string, number>, passages: 0 };
  /** Les verdicts du Test de chacun, relevés au seam des tables : les rangées jouées et l'issue agrégée. */
  const verdicts: { rangees: { id: string; success: boolean }[]; success: boolean }[] = [];
  const partir = (route: Partial<MapRouteTrace>, orders?: { cadence: 'commande' }) => {
    banc.recomposer(livreDeLaLande());
    extenue.passages = 0;
    verdicts.length = 0;
    const appliers = tablesDuJeu().appliers;
    const rencontre = garanti(appliers.rencontreDeVoyage, 'rencontreDeVoyage', 'applier');
    const testDeChacun = garanti(appliers.testDeChacun, 'testDeChacun', 'applier');
    avecLesTables({ appliers: { ...appliers,
      rencontreDeVoyage: (g, s, step, h, sctx) => {
        extenue.passages++;
        extenue.avant = Object.fromEntries(g().party.map((m) => [m.id, stacks(m, 'extenue')]));
        return rencontre(g, s, step, h, sctx);
      },
      testDeChacun: (g, s, step, h, sctx) => {
        if (step.result) verdicts.push({ rangees: (step.participants ?? []).map((r) => ({ id: r.id, success: !!r.result?.success })), success: step.result.success });
        return testDeChacun(g, s, step, h, sctx);
      },
    } });
    seedBattleRng(7);
    setup(map({ km: 30, perilDie: 0, ...route }), groupe());
    get().partirEnVoyage('r1', 'pied', orders);
    for (let i = 0; i < 40 && extenue.passages === 0; i++) avanceEtapeCascade(get);
    expect(extenue.passages, 'prémisse : la Rencontre est tirée').toBe(1);
  };
  const enCours = () => { const p = get().pendingCascade; return p?.participants[p.cursor]; };
  /** Joue la décision du groupe et, s'il traverse, le Test de chacun au d100 `d100`. */
  const decider = (choix: 'oui' | 'non', d100 = 50): void => {
    const des = vi.spyOn(battleRng(), 'int').mockImplementation(() => d100);
    try {
      for (let i = 0; i < 20 && (enCours()?.kind === 'choixDeFlux' || enCours()?.kind === 'testDeChacun'); i++) avanceEtapeCascade(get, undefined, () => choix);
    } finally { des.mockRestore(); }
    for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get);
    banc.reprendreTout();
  };
  const extenues = () => Object.fromEntries(get().party.map((m) => [m.id, stacks(m, 'extenue')]));
  const plus = (n: number) => Object.fromEntries(Object.entries(extenue.avant).map(([id, v]) => [id, v + n]));
  const embuscadePosee = () => {
    expect(get().travelPlan?.interrupted, 'l’embuscade interrompt le jour').toBe(true);
    expect(get().travelRecap?.then, 'la rencontre de la route, sa scène, sans surprise').toEqual({ kind: 'ambush', scene: 'lieu-a-scene', encounter: 'enc-test', noSurprise: false });
    expect(get().battle, 'le combat attend l’acquittement du récit').toBeNull();
    get().fenetreFermer('recitDeVoyage');
    expect(get().battle, 'le combat se lance à l’acquittement').not.toBeNull();
  };
  const laHalteSOuvre = () => {
    expect(get().travelPlan?.interrupted ?? false, 'aucune interruption').toBe(false);
    expect(get().pendingRest, 'la halte s’ouvre').toBeTruthy();
  };

  for (const [cadence, orders] of [['rapide', undefined], ['manuel', undefined], ['commande', { cadence: 'commande' } as const]] as const) {
    describe(`cadence ${cadence}`, () => {
      beforeEach(() => { if (cadence !== 'commande') setCadence(cadence); allumerLesEtapes(); });
      afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); });

      it('traverser, chacun réussit : pas d’embuscade, la halte', () => {
        partir(AVEC_EMBUSCADE, orders);
        decider('oui', 3);
        expect(verdicts).toEqual([{ rangees: [{ id: 'a', success: true }, { id: 'b', success: true }], success: true }]);
        laHalteSOuvre();
      });

      it('traverser, un seul échoue : l’embuscade de la route, le combat à l’acquittement', () => {
        partir(AVEC_EMBUSCADE, orders);
        decider('oui', 50);
        expect(verdicts).toEqual([{ rangees: [{ id: 'a', success: true }, { id: 'b', success: false }], success: false }]);
        embuscadePosee();
      });

      it('contourner : un Exténué pour chacun, aucun Test', () => {
        partir(AVEC_EMBUSCADE, orders);
        decider('non');
        expect(verdicts, 'aucun Test').toEqual([]);
        expect(extenues()).toEqual(plus(1));
        laHalteSOuvre();
      });
    });
  }

  it('route sans embuscade : l’embuscade tirée reste sans objet, rien d’autre', () => {
    allumerLesEtapes();
    try {
      partir({});
      decider('oui', 50);
      expect(verdicts.map((v) => v.success), 'le Test échoue').toEqual([false]);
      expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([expect.objectContaining({ raison: { op: 'embuscadeDeRoute' } })]);
      expect(extenues()).toEqual(plus(0));
      laHalteSOuvre();
    } finally { retablirLaPartie('voyage-etapes'); }
  });

  it('hors d’une journée de voyage terrestre, l’embuscade de la route est refusée', () => {
    expect(refusDOpDuMonde(get(), { op: 'embuscadeDeRoute', surpris: true })).toEqual({ motif: 'horsDeLaJournee' });
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
// #7502 — une embuscade dont la rencontre attend un adversaire oppose une bande tirée au hasard, selon la route et sa région
// ─────────────────────────────────────────────────────────────────────────────────────────────────────────────────────
describe('Embuscade à adversaire : une bande tirée des dangers de la route (#7502)', () => {
  const VALEUR = 3000;
  const plateau: Scene = { ...emptyScene('scene-test', 24, 16), id: 'plateau', label: 'Le plateau', entryPoints: { adverse: { x: 16, y: 8 } }, encounters: [{ id: 'rencontre', members: [], adversaire: { id: 'adverse' } }] };
  const carteDuFief = (region: Partial<NonNullable<WorldMap['regions']>[number]>, route: Partial<MapRouteTrace>): WorldMap => ({
    ...map({ km: 30, perilDie: 0, region: { id: regionDeTest('fief') }, ambush: { scene: { id: 'plateau' }, encounter: 'rencontre' }, ...route }),
    regions: [{ id: regionDeTest('fief'), label: 'Fief', milieux: ['foret-temperee'], ...region }],
  });
  const deLaRegion = { valeurDesRencontres: VALEUR, provenanceDeLaValeurDesRencontres: { maison: 'fixture' } };
  const HOSTILE: RangeeDEtape = {
    ...rangeeDeFixture('territoire-hostile'),
    consequence: {
      kind: 'choix', invite: 'Traverser',
      options: [
        { id: 'oui', label: 'Oui', flow: { kind: 'test', test: { skill: { id: 'discretion' }, difficulty: 'intermediaire', chacun: 'tous' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'embuscadeDeRoute', surpris: true }] } } } },
        { id: 'non', label: 'Non' },
      ],
    },
  };
  const RANGEES = {
    'Territoire hostile': { route: {}, graine: 5, poser: () => { allumerLesEtapes(); poserLesTablesDuVoyage(undefined, () => HOSTILE); } },
    'Attaqués !': { route: { perilDie: 8 }, graine: 326, poser: () => { retablirLaPartie('voyage-etapes'); poserLesTablesDuVoyage(PERIPETIE_ATTAQUE); } },
  } as const;
  afterEach(() => { retablirLaPartie('voyage-etapes'); });
  const maladroits = (n: number, p: Partial<Combatant> = {}) => Array.from({ length: n }, (_, i) => hero({ id: `h${i}`, label: `H${i}`, ...p, characteristics: { ...hero().characteristics, agilite: 1, initiative: 1, ...p.characteristics } }));
  /** Part sur la route du fief à la graine de la rangée, jusqu'à la fin du jour : traverser, et manquer le Test. */
  const voyager = (rangee: keyof typeof RANGEES, party: Combatant[], region: Parameters<typeof carteDuFief>[0] = deLaRegion): void => {
    const { route, graine, poser } = RANGEES[rangee];
    setup(carteDuFief(region, route), party, [sceneA(), sceneB(), plateau]);
    poser();
    seedBattleRng(graine);
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    for (let i = 0; i < 60 && get().pendingCascade; i++) avanceEtapeCascade(get, undefined, () => 'oui');
  };
  /** Les profils que le combat de l'embuscade oppose au groupe, un par ennemi. */
  const ennemis = () => garanti(get().battle, 'r1', 'combat de l’embuscade').combatants.filter((c) => c.camp !== 'groupe').map((c) => garanti(c.creatureId, c.id, 'profil de l’ennemi')).sort();
  const candidats = () => garanti(dangersDeLaRoute(get().worldMap!, { id: 'r1' }, get().catalogue), 'r1', 'dangers').candidats;
  const candidat = (profil: string) => garanti(candidats().find((c) => c.profil === profil), profil, 'agresseur de la route');

  for (const rangee of ['Territoire hostile', 'Attaqués !'] as const) {
    it(`« ${rangee} » : la bande tient sous la valeur de la région, et le combat l’oppose au groupe`, () => {
      voyager(rangee, maladroits(4));
      get().fenetreFermer('recitDeVoyage');
      expect(ennemis().length).toBeGreaterThan(0);
      expect(ennemis().reduce((s, profil) => s + candidat(profil).valeur, 0)).toBeLessThanOrEqual(VALEUR);
      expect(get().scene?.id, 'une copie : la scène d’auteur reste vierge').not.toBe('plateau');
      expect(get().cargoRaid, 'la cargaison du convoi est en jeu').toBe(true);
    });
  }

  it('la force du groupe ne change pas la bande', () => {
    const tirage = (party: Combatant[]) => { voyager('Attaqués !', party); get().fenetreFermer('recitDeVoyage'); return ennemis(); };
    const faible = tirage(maladroits(1));
    expect(tirage(maladroits(1, { characteristics: { ...hero().characteristics, 'capacite-de-combat': 90, force: 90, endurance: 90 }, xp: 20000 }))).toEqual(faible);
  });

  it('dés fixés : chaque membre de la bande attend son dé, et la face posée choisit son profil (#7589)', () => {
    voyager('Attaqués !', maladroits(1));
    setDesFixes(true);
    try {
      get().fenetreFermer('recitDeVoyage');
      const enAttente = () => { const c = get().pendingCascade; return c?.participants[c.cursor]; };
      expect(get().battle, 'le combat attend les dés').toBeNull();
      const premier = garanti(enAttente(), 'r1', 'dé de la bande');
      expect(premier.de?.spec).toEqual({ n: 1, sides: candidats().length });
      const seulSuffit = candidats().map((c, i) => ({ valeur: c.valeur, face: i + 1 })).filter((c) => c.valeur >= VALEUR * 0.8 && c.face !== premier.de!.forcedRoll);
      const { face } = garanti(seulSuffit[0], 'r1', 'agresseur qui tient la bande à lui seul');
      const choisi = candidats()[face - 1];
      avanceEtapeCascade(get, () => face);
      for (let i = 0; i < 200 && enAttente()?.kind === 'naissance'; i++) avanceEtapeCascade(get);
      expect(ennemis()).toContain(choisi.profil);
      expect(new Set(ennemis().map((profil) => candidat(profil).peuple))).toEqual(new Set([choisi.peuple]));
    } finally { resetDesFixes(); }
  });

  it('région sans valeur : l’embuscade reste sans objet, le jour continue', () => {
    voyager('Attaqués !', maladroits(2), {});
    expect(get().travelPlan?.interrupted ?? false).toBe(false);
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([expect.objectContaining({ raison: { op: 'embuscadeDeRoute' } })]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Monture en fuite » : une bête en selle tirée au dé du monde s'enfuit ; chaque volontaire prend un Exténué, fait
// le Test d'Exposition que la nuit lui impose et la retrouve ; sans volontaire, elle est perdue. EDOC 054 l.54
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Monture en fuite » : chaque volontaire part chercher la bête (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const QUESTION = 'Chercher la bête';
  const fuite: Consequence = { kind: 'sequence', etapes: [
    { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'montureEnFuite' }] } },
    { kind: 'effet', effet: { type: 'ops', on: { volontaires: QUESTION }, ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }, { op: 'testDExposition' }, { op: 'finDeLaFuite', issue: 'retrouvee' }] } },
    { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'finDeLaFuite', issue: 'perdue' }] } },
  ] };
  /** Chaque saison tire la Météo `meteo` ; chaque table de Rencontre au d6 ne porte qu'une rangée, la fuite ; la bête de
   *  fixture est au bestiaire. */
  function livreDeLaFuite(meteo: Weather): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-de-la-fuite', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'La fuite', consequence: fuite });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Le livre de la fuite', abbr: 'TEST', langue: 'VF', folder: null }],
      ...livreAugmente(fond, LIVRE_DE_LA_BETE),
      'weather.json': {
        ...fond['weather.json'],
        saisons: saisonsDuCalendrierDeFixture([{ min: 1, max: null, temps: { id: meteo } }], { n: 1, sides: 100 }),
        conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau', ...(id === 'pluie' ? { temperature: TEMPS_DE_TEST[0].temperature } : {}) })),
        temperatures: [...fond['weather.json'].temperatures, ...TEMPERATURES_DE_TEST],
        physicalTestChars: [],
      },
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('fuite-positive')] : c === 'fortuites' ? [rangee('fuite-fortuite')] : [rangee('fuite-dangereuse')])),
    });
  }
  /** La bête de fixture dressée à la monte : elle porte son propriétaire. */
  const bete = (uid: string, ownerId: string): Possession => ({ uid, ownerId, nature: 'bete', ref: { id: BETE_DE_FIXTURE }, learnedTraits: ['dresse-monture'], location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession);
  const cape = (uid: string): ItemInstance => ({ ...itemFromTrappingById('cape', idsDeTest)!, uid, equipped: true });
  const tente = (uid: string): ItemInstance => ({ ...itemFromTrappingById('tente', idsDeTest)!, uid });
  type Applier = NonNullable<ReturnType<typeof tablesDuJeu>['appliers'][string]>;
  /** Les étapes appliquées, dans l'ordre : genre, porteur, Difficulté de chaque rangée, et à l'instant de l'application la
   *  bête marquée en fuite et les bêtes détruites. */
  const jouees: { kind: string; actorId?: string; rangees?: [string, string | undefined][]; faces?: number; enFuite?: string; detruites: string[] }[] = [];
  const GENRES = ['rencontreDeVoyage', 'volontaireDeFlux', 'operationsDuMondeDe', 'etapeExposition', 'etapeFinDEtape'];
  const detruites = () => get().possessions.filter((p) => p.destroyed).map((p) => p.uid);
  const relever = () => {
    jouees.length = 0;
    const jeu = tablesDuJeu().appliers;
    const espion = (kind: string): Applier => (g, s, step, h, sctx) => {
      jouees.push({
        kind: step.kind, ...(step.actorId ? { actorId: step.actorId } : {}),
        ...(step.participants ? { rangees: step.participants.map((r): [string, string | undefined] => [r.id, r.difficulty]) } : {}),
        ...(step.de ? { faces: step.de.spec.sides } : {}),
        ...(g().travelPlan?.montureEnFuite ? { enFuite: g().travelPlan!.montureEnFuite!.possessionUid } : {}), detruites: detruites(),
      });
      return garanti(jeu[kind], kind, 'applier')(g, s, step, h, sctx);
    };
    avecLesTables({ appliers: { ...jeu, ...tableTotale(GENRES, (kind) => espion(kind)) } });
  };
  const CADENCES = [
    ['rapide', () => setCadence('rapide'), undefined],
    ['manuelle', () => setCadence('manuel'), { cadence: 'jourParJour' }],
    ['sous ordres', () => setCadence('manuel'), { cadence: 'commande' }],
  ] as const;
  /** Chaque dé du jet tombe à 5 (au plus à la face haute du dé) : chaque Test réussit, le dé de deux bêtes tire la seconde. */
  const desA5 = () => { const des = vi.spyOn(battleRng(), 'int').mockImplementation((min, max) => Math.max(min, Math.min(max, 5))); onTestFinished(() => des.mockRestore()); };
  const finDuJour = () => !!get().pendingRest || !get().travelPlan;
  /** Part sous la Météo `meteo` avec le groupe et ses bêtes, puis joue le jour : les `volontaires` disent oui. */
  const jouerLeJour = (meteo: Weather, groupe: Combatant[], betes: Possession[], volontaires: readonly string[], orders?: { cadence: 'jourParJour' | 'commande' }, pose?: PoseDe) => {
    banc.recomposer(livreDeLaFuite(meteo));
    relever();
    seedBattleRng(7);
    setup(map({ km: 30, perilDie: 0 }), groupe);
    banc.setState({ possessions: betes });
    desA5();
    get().partirEnVoyage('r1', 'pied', orders);
    const choisir: ChoisitCle = (etape) => (etape.kind === 'volontaireDeFlux' ? (volontaires.includes(etape.actorId ?? '') ? 'oui' : 'non') : undefined);
    for (let i = 0; i < 300 && !finDuJour(); i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, pose, choisir);
      else banc.reprendreTout();
    }
    expect(jouees.filter((j) => j.kind === 'rencontreDeVoyage'), 'prémisse : la Rencontre est tirée').toHaveLength(1);
    expect(finDuJour(), 'prémisse : le jour se clôt').toBe(true);
  };
  /** Chaque héros s'approvisionne (Survie 70) : au dé de 5, un Succès impressionnant tire la Rencontre. EDOC 054 l.3 */
  const poste = (activityId: string): Partial<Combatant> => ({ travelRole: { activityId }, skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
  const anna = (p: Partial<Combatant> = {}) => hero({ id: 'a', label: 'Anna', items: [ration('ra')], ...poste('approvisionnement'), ...p });
  const bert = (p: Partial<Combatant> = {}) => hero({ id: 'b', label: 'Bert', items: [ration('rb')], ...poste('approvisionnement'), ...p });
  const extenues = () => get().party.map((h) => [h.id, stacks(h, 'extenue')]);
  const expositions = () => jouees.filter((j) => j.kind === 'etapeExposition').flatMap((j) => j.rangees ?? []);

  beforeEach(() => { reglerLaPartie('voyage-attraper-froid', false); allumerLesEtapes(); });
  afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); retablirLaPartie('voyage-attraper-froid'); });

  for (const [nom, poserLaCadence, orders] of CADENCES) describe(`cadence ${nom}`, () => {
    beforeEach(() => poserLaCadence());

    it('aucun volontaire : la bête est perdue', () => {
      jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a')], [], orders);
      expect(jouees.filter((j) => j.kind === 'volontaireDeFlux').map((j) => [j.actorId, j.enFuite]), 'la question suit la marque').toEqual([['a', 'm1'], ['b', 'm1']]);
      expect(detruites()).toEqual(['m1']);
      expect(get().journal.flatMap((e) => (e.sorte === 'donnee' && e.detail ? [e.detail] : [])), 'la rencontre tirée, puis la fuite nomme la bête et son propriétaire, puis la perte').toEqual([
        { nature: 'rangeeCommune', jet: 5, libelle: 'La fuite' },
        { nature: 'beteEnFuite', animal: 'Bête de fixture', proprietaire: 'Anna' },
      ]);
      const proprietaire = get().party.find((h) => h.id === 'a')!;
      expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession' && 'possession' in e.fait.objet), 'puis la perte, chez le propriétaire, sous la rangée qui la cause').toEqual([
        entreeDeFait(proprietaire, faitDePossession(proprietaire, { possession: { id: 'm1', nom: 'Bête de fixture' } }, -1), { libelle: refLabel('effectTableRows', { id: 'fuite-positive' }, undefined, get().catalogue) }),
      ]);
      expect(get().travelPlan?.montureEnFuite, 'la marque est effacée').toBeUndefined();
      expect(extenues()).toEqual([['a', 0], ['b', 0]]);
    });

    it('deux volontaires : chacun prend un Exténué, la bête est gardée', () => {
      jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a')], ['a', 'b'], orders);
      expect(extenues()).toEqual([['a', 1], ['b', 1]]);
      expect(detruites()).toEqual([]);
      expect(get().travelPlan?.montureEnFuite).toBeUndefined();
      expect(expositions(), 'Beau temps : aucun Test d’Exposition').toEqual([]);
    });

    it('cape et tente sous la Pluie : un seul Test, celui du chercheur, hors de l’abri, à la Difficulté nue de la Pluie ; EDOC 052 l.41', () => {
      reglerLaPartie('voyage-attraper-froid', true);
      jouerLeJour('pluie', [anna({ items: [ration('ra'), cape('ca'), tente('ta')] }), bert({ items: [ration('rb'), cape('cb')] })], [bete('m1', 'a')], ['a'], orders);
      expect(expositions()).toEqual([['a', 'intermediaire']]);
    });

    it('option « Attraper froid » éteinte, l’Exposition encore ouverte : la bête retrouvée n’est pas perdue', () => {
      jouerLeJour('pluie', [anna(), bert()], [bete('m1', 'a')], ['a'], orders);
      expect(jouees.filter((j) => j.kind === 'etapeExposition').map((j) => [j.actorId, j.enFuite ?? null, j.detruites]), 'à l’Exposition, la marque est effacée').toEqual([['a', null, []]]);
      expect(detruites()).toEqual([]);
    });

    it('deux bêtes : le dé du monde tire la seconde', () => {
      jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a'), bete('m2', 'b')], [], orders);
      expect(jouees.filter((j) => j.kind === 'operationsDuMondeDe').map((j) => j.faces), 'un dé à deux faces').toEqual([2]);
      expect(detruites()).toEqual(['m2']);
    });
  });

  it('Plein air réussi à l’Étape : le chercheur ne fait aucun Test d’Exposition', () => {
    jouerLeJour('pluie', [anna(poste('plein-air')), bert()], [bete('m1', 'a')], ['a', 'b']);
    expect(extenues(), 'prémisse : les deux cherchent').toEqual([['a', 1], ['b', 1]]);
    expect(expositions()).toEqual([]);
  });

  it('Météo clémente : aucun Test d’Exposition', () => {
    jouerLeJour('beau', [anna(), bert()], [bete('m1', 'a')], ['a']);
    expect(extenues()).toEqual([['a', 1], ['b', 0]]);
    expect(expositions()).toEqual([]);
  });

  describe('le chercheur rate son Test d’Exposition sous la Pluie, en saison froide : le rhume suit l’option « Attraper froid » ; EDOC 052 l.43', () => {
    beforeEach(() => { setCadence('manuel'); setDesFixes(true); });
    afterEach(() => resetDesFixes());
    /** Le dé du Test d'Exposition tombe à 100 ; tout autre dé suit le jet. */
    const rateLExposition: PoseDe = (etape) => (etape.kind === 'etapeExposition' ? 100 : undefined);
    for (const [option, maladie] of [[true, [MALADIE_DE_TEST.id]], [false, []]] as const) it(`option ${option ? 'allumée' : 'éteinte'} : ${maladie.length ? 'la maladie' : 'aucune maladie'}, l’issue d’Exposition s’applique`, () => {
      reglerLaPartie('voyage-attraper-froid', option);
      jouerLeJour('pluie', [anna({ items: [ration('ra'), cape('ca'), tente('ta')] }), bert({ items: [ration('rb'), cape('cb')] })], [bete('m1', 'a')], ['a'], { cadence: 'jourParJour' }, rateLExposition);
      const a = garanti(get().party.find((h) => h.id === 'a'), 'a', 'chercheuse');
      expect(expositions(), 'prémisse : le seul Test est celui de la chercheuse').toEqual([['a', 'intermediaire']]);
      expect(entreeDe('weather', garanti(get().travelPlan?.stage, 'a', 'Étape en cours').season, get().catalogue)?.froide, 'prémisse : Étape en saison froide').toBe(true);
      expect((a.activeEffects ?? []).some((e) => e.effectId === 'exposition-froid'), 'l’issue d’Exposition').toBe(true);
      expect((a.diseases ?? []).map((d) => d.id)).toEqual(maladie);
    });
  });

  it('sans monture : ni question ni Exténué, le refus se dit au journal', () => {
    jouerLeJour('pluie', [anna(), bert()], [], ['a', 'b']);
    expect(jouees.filter((j) => j.kind === 'volontaireDeFlux')).toEqual([]);
    expect(extenues()).toEqual([['a', 0], ['b', 0]]);
    const journal = get().journal;
    const rangee = journal.findIndex((e) => e.sorte === 'donnee' && e.detail?.nature === 'rangeeCommune');
    expect(journal.slice(rangee), 'la rangée tirée, puis le refus de sa conséquence').toEqual([
      entreeDeDonnee({ category: 'effectTableRows', id: 'fuite-positive' }, { nature: 'rangeeCommune', jet: 5, libelle: fixtureText('La fuite') }),
      entreeDeRefus({ motif: 'sansBeteEnSelle' }),
    ]);
  });
});

// #6551 — le dé du jour tire la table que le modèle de l'édition du groupe nomme (`ModeleDeProgression.voyage`), parmi
// celles qui valent au lieu de la route ; la rangée tirée se joue une fois pour le groupe. Les tables du jour des
// modèles sont posées en fixture sous leurs ids.
describe('Rencontre du jour : la table de l’édition, au lieu de la route, jouée une fois pour le groupe (#6551)', () => {
  const rangee = (id: string, consequence?: RangeeDEtape['consequence']): RangeeDEtape => ({ id, label: id, min: 1, max: 10, ops: [], ...(consequence ? { consequence } : {}) });
  /** Un Test de Perception du groupe, dont l'échec retarde le trajet d'un jour. LDB 51 l.215 */
  const PERCEPTION: RangeeDEtape['consequence'] = {
    kind: 'test', test: { skill: { id: 'perception' }, difficulty: 'accessible' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'jourDeRetard' }] } },
  };
  function partir(party: Combatant[], peripeties: RangeeDEtape) {
    setup(map({ km: 12, perilDie: 3 }), party);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: peripeties },
      { id: 'rencontres-de-route', lieu: 'route', rangee: rangee('rangee-de-la-route') },
    ], party[0].progression ?? '4e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  }
  beforeEach(() => setDesFixes(true));
  afterEach(() => resetDesFixes());
  /** Le dé du jour à la face de la route, la rangée unique de la table tirée. */
  const pose: PoseDe = (etape) => (etape.kind === 'rencontreDeVoyageDuJour' ? 3 : etape.kind === 'rencontreDeVoyage' ? 1 : undefined);
  const tirees = () => get().journal.map(donneeDe).flatMap((d) => (typeof d === 'object' && d !== null && 'category' in d && d.category === 'effectTableRows' ? [d.id] : []));
  const voyageur = (p: Partial<Combatant> = {}) => hero({ items: [ration('r1'), ration('r2')], skills: [{ id: 'perception', advances: 20 } as never], ...p });

  it.each([
    { edition: '4e', progression: undefined, tiree: 'rangee-des-peripeties' },
    { edition: '5e', progression: '5e' as const, tiree: 'rangee-de-la-route' },
  ])('édition $edition : la rencontre du jour se tire sur la table de son modèle (LDB 51 l.208 ; CRB 076 l.183)', ({ progression, tiree }) => {
    partir([voyageur(progression ? { progression } : {})], rangee('rangee-des-peripeties'));
    draineEtJoueLeTest(pose);
    expect(tirees()).toEqual([tiree]);
  });

  it.each([
    { cas: '5e, d’une ville : la vie urbaine le premier jour seul', progression: '5e' as const, taille: 3, attendues: ['rangee-de-la-ville', 'rangee-de-la-route', 'rangee-de-la-route'] },
    { cas: '5e, d’un village : la route seule', progression: '5e' as const, taille: 2, attendues: ['rangee-de-la-route', 'rangee-de-la-route'] },
    { cas: '4e, d’une ville : les péripéties seules', progression: undefined, taille: 3, attendues: ['rangee-des-peripeties', 'rangee-des-peripeties'] },
  ])('deux jours de trajet au départ — $cas (CRB 076 l.183)', ({ progression, taille, attendues }) => {
    const carte = map({ km: 40, perilDie: 3 });
    setup({ ...carte, places: carte.places.map((p) => (p.id === 'pa' ? { ...p, taille } : p)) }, [voyageur(progression ? { progression } : {})]);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: rangee('rangee-des-peripeties') },
      { id: 'rencontres-de-route', lieu: 'route', rangee: rangee('rangee-de-la-route') },
      { id: 'vie-urbaine', lieu: 'ville', rangee: rangee('rangee-de-la-ville') },
    ], progression ?? '4e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineEtJoueLeTest(pose);
    const premier = tirees();
    for (let i = 0; i < 10 && get().travelPlan; i++) {
      if (get().pendingRest) get().fenetreValider('repos');
      draineEtJoueLeTest(pose);
    }
    expect(tirees()).toEqual(attendues);
    expect(premier).toEqual(attendues.slice(0, -1));
  });

  it('la rangée de renvoi du CRB tire la table des compagnons une fois pour le groupe, rangée journalisée (CRB 076 l.166)', () => {
    setup(map({ km: 12, perilDie: 3 }), [voyageur({ progression: '5e' }), voyageur({ id: 'h2', label: 'Gunda', progression: '5e' })]);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'rencontres-de-route', lieu: 'route', rangee: { ...rangee('rangee-de-renvoi'), ops: [{ op: 'tirageCommun', table: { id: 'compagnons-de-route' } }] } },
      { id: 'compagnons-de-route', rangee: rangee('rangee-des-compagnons') },
    ], '5e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineEtJoueLeTest(pose);
    expect(tirees()).toEqual(['rangee-de-renvoi', 'rangee-des-compagnons']);
  });

  it.each([[15, ['rangee-de-renvoi', 'rangee-des-compagnons']], [16, ['rangee-de-renvoi']]])('un tirage à 15 % de chance a lieu au d100 %i : %j (LRC 093 l.55)', (d100, attendues) => {
    setup(map({ km: 12, perilDie: 3 }), [voyageur()]);
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: { ...rangee('rangee-de-renvoi'), ops: [{ op: 'tirageCommun', chance: 15, table: { id: 'compagnons-de-route' } }] } },
      { id: 'compagnons-de-route', rangee: rangee('rangee-des-compagnons') },
    ], '4e'));
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    draineEtJoueLeTest((etape) => (etape.de ? d100 : pose(etape)));
    expect(tirees()).toEqual(attendues);
  });

  it('le trajet prend quatre heures de retard, sans jour entier (MSRC 25 l.39)', () => {
    const arrivee = (ops: RangeeDEtape['ops']) => {
      partir([voyageur()], { ...rangee('rangee-des-peripeties'), ops });
      draineEtJoueLeTest(pose);
      return get().gameTime;
    };
    expect(arrivee([{ op: 'jourDeRetard', heures: 4 }]) - arrivee([])).toBe(4 * 60);
  });

  it('la conséquence de la rangée se joue une fois pour le groupe : un seul Test pour deux héros', () => {
    partir([voyageur(), voyageur({ id: 'h2', label: 'Gunda' })], rangee('rangee-testee', PERCEPTION));
    const { etapes, test } = draineEtJoueLeTest(pose, 1);
    expect(etapes.filter((kind) => kind === 'testDeScene')).toHaveLength(1);
    expect(test?.skill).toBe('perception');
  });

  it('l’échec du Test retarde le trajet d’un jour, la réussite non (LDB 51 l.215)', () => {
    const jours = (de: number) => {
      partir([voyageur()], rangee('rangee-testee', PERCEPTION));
      const depart = dayIndex(get().gameTime);
      expect(draineEtJoueLeTest(pose, de).test?.success).toBe(de === 1);
      runToEnd();
      expect(positionDuGroupe(get())?.lieu).toBe('pb');
      return { jours: dayIndex(get().gameTime) - depart, detour: get().journal.filter((e) => e.sorte === 'jalon' && e.jalon.moment === 'retard').length };
    };
    const reussi = jours(1);
    expect(jours(99)).toEqual({ jours: reussi.jours + 1, detour: 1 });
    expect(reussi.detour).toBe(0);
  });
});
