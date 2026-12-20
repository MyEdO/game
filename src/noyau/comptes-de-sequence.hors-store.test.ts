/**
 * #4574, classe K : le compteur d'une manche de taverne part au journal en DONNÉE (`compte`), rédigé par l'hôte seul. Une
 * partie de fixture par forme de manche, ouverte par `jouerALaTaverne` et jouée par ses verbes ; l'effacement d'une
 * chouette est un geste du joueur. NADJ 16 l.88, l.94-111
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { CompteDeFlux, EntreeDuJournal } from '../engine/journal';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { TestResult } from '../engine/tests';
import { nomDe } from '../engine/nom';
import { fixtureText } from '../i18n/fixtureText';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { pnjAuProfil } from './monde/sceneNpc';
import { HABITUE, TAVERN_ROUND_KIND, type TavernOpponent } from './tavernFlow';
import type { BatchParticipant, CascadeStep } from './pendings';

/** L'entrée du compte `compte`. */
const C = (compte: CompteDeFlux): EntreeDuJournal => ({ sorte: 'compte', compte });
const comptes = (entrees: readonly EntreeDuJournal[]): EntreeDuJournal[] => entrees.filter((e) => e.sorte === 'compte');

const source = { book: 'nuits-agitees-et-dures-journees', page: 94 } as const;
const catalogue = catalogueDeTest({
  ...livreDe(catalogueDuBanc({ 'jeux-de-taverne': true })),
  'tavernGames.json': [
    {
      id: 'torchon-fixture', type: 'tavernGames', label: 'Torchon (fixture)', source, roundShape: 'thrower',
      skill: { id: 'projectiles', spec: 'lancer' }, mode: 'oppose', team: { size: 12 }, dancers: 11, campScore: 'sum',
      table: [{ min: 0, max: 2, points: 1, label: 'Bas (fixture)' }, { min: 3, max: null, points: 2, label: 'Haut (fixture)' }],
    },
    {
      id: 'equipe-fixture', type: 'tavernGames', label: 'Équipe (fixture)', source, roundShape: 'team',
      skill: { id: 'corps-a-corps', spec: 'bagarre' }, mode: 'oppose', team: { size: 1 }, campScore: 'sum', scoreThreshold: 3,
      options: [
        { test: { skill: { id: 'corps-a-corps', spec: 'bagarre' }, difficulty: 'intermediaire' } },
        { test: { skill: { id: 'athletisme' }, difficulty: 'intermediaire' } },
      ],
      phases: { count: 1, rounds: 2 },
    },
    {
      id: 'volee-fixture', type: 'tavernGames', label: 'Volée (fixture)', source, roundShape: 'volley',
      skill: { id: 'projectiles', spec: 'lancer' }, mode: 'oppose', scoreUnit: 'points', scoreUnitSingular: 'point',
      volley: {
        throws: 3, gain: 'chiffres-du-de', critique: 'gain-au-choix', libre: { min: 1, max: 100 }, maladresse: 'aucun-gain',
        exact: 3, depassement: 'termine-le-passage', ordre: 'declare', manchesBorne: 60,
      },
    },
    {
      id: 'cotes-fixture', type: 'tavernGames', label: 'Côtés (fixture)', source, mode: 'oppose', skill: { id: 'savoir', spec: 'guerre' },
      scoreUnit: 'pièces prises', scoreUnitSingular: 'pièce prise',
      sides: [
        { id: 'defenseurs', label: 'Défenseurs (fixture)', pieces: 20, div: 1, mult: 1 },
        { id: 'assaillants', label: 'Assaillants (fixture)', pieces: 30, div: 2, mult: 1 },
      ],
    },
    {
      id: 'cerevis-fixture', type: 'tavernGames', label: 'Cerevis (fixture)', source, mode: 'oppose', skill: { id: 'pari' },
      characteristic: 'initiative', difficulty: 'accessible', scoreUnit: 'chouettes', scoreUnitSingular: 'chouette',
      combined: {
        second: { characteristic: 'initiative' }, echecsParEcheance: 3, effacementsParEcheance: 2, markLoser: true,
        stopCondition: 'inconscient', tours: 6, test: { skill: { id: 'resistance-a-l-alcool' }, difficulty: 'intermediaire' },
        ops: [{ op: 'intoxicate' }],
      },
    },
  ],
});

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue }); seedBattleRng(1); });
const get = () => banc.getState();
const S0 = { id: 's0', nom: 'Siège zéro' } as const;
const PROFIL: TavernOpponent = { kind: 'profil', id: 'humain' };

/** `s0` seul héros (ou avec `s1`), à la table du jeu `gameId`, et la capture de ce que le journal reçoit ensuite. */
function partie(gameId: string, opts: { opponent?: TavernOpponent; allyProfil?: 'humain'; avecS1?: boolean } = {}): EntreeDuJournal[] {
  const s0 = combattantDeTest({ id: S0.id, label: S0.nom, kind: 'heros' });
  const s1 = combattantDeTest({ id: 's1', label: 'Siège un', kind: 'heros' });
  banc.setState({ battle: null, party: opts.avecS1 ? [s0, s1] : [s0], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  get().jouerALaTaverne(S0.id, { gameId, opponent: opts.opponent ?? PROFIL, ...(opts.allyProfil ? { allyProfil: opts.allyProfil } : {}) });
  return capterLesEntrees(banc);
}

type Jet = Pick<TestResult, 'roll' | 'target' | 'sl' | 'success'>;
/** Un jet RÉUSSI de `roll` sous `target`, de DR `sl`. */
const reussi = (roll: number, target: number, sl: number): Jet => ({ roll, target, sl: drFixe(sl), success: verdictFixe(true) });

/** Pose sur chaque rangée de la bande de manche le jet que `jet` lui donne, puis valide la fenêtre. */
function validerLaBande(jet: (rangee: BatchParticipant) => Jet): void {
  const pc = get().pendingCascade!;
  const idx = pc.participants.findIndex((s) => s.kind === TAVERN_ROUND_KIND);
  const band = pc.participants[idx];
  const participants: CascadeStep[] = [...pc.participants];
  participants[idx] = { ...band, participants: band.participants!.map((r) => ({ ...r, result: jet(r) })) };
  banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
  get().jetValider('cascade');
}

const echoue = (roll: number, target: number, sl: number): Jet => ({ roll, target, sl: drFixe(sl), success: verdictFixe(false) });

/** Tranche le choix ouvert par la clé `cle`, et le valide. */
function choisir(cle: string): void {
  const pc = get().pendingCascade!;
  get().jetRegler('cascade', 'choix', cle, pc.participants[pc.cursor].id);
  get().jetValider('cascade');
}

/** Le compte d'un lancer de volée de `lanceur`. */
const estUnLancerDe = (lanceur: string) => (e: EntreeDuJournal): boolean =>
  e.sorte === 'compte' && e.compte.flux === 'jeuDeTaverne' && e.compte.quoi === 'lancer' && e.compte.lanceur.id === lanceur;

/** Pose le jet du lancer de volée ouvert, et le valide. */
function lancer(jet: Jet): void {
  const pc = get().pendingCascade!;
  const idx = pc.participants.findIndex((s) => s.kind === 'taverneLancer');
  const band = pc.participants[idx];
  const participants: CascadeStep[] = [...pc.participants];
  participants[idx] = { ...band, participants: band.participants!.map((r) => ({ ...r, result: jet })) };
  banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
  get().jetValider('cascade');
}

/** Impose le dé de chaque siège de la bande du tour, puis la valide. */
function jouerLeTour(des: Readonly<Record<string, number>>): void {
  for (const [id, de] of Object.entries(des)) {
    get().jetLancer('cascadeEnBande', id);
    get().jetImposerLeResultat('cascadeEnBande', de, id);
  }
  get().jetValider('cascade');
}

describe('le compteur d’une manche de taverne part en donnée (C11-C15b ; NADJ 16 l.88-111)', () => {
  it('C11 — le lancer qui touche dit la rangée du barème, ses points et le DR net', () => {
    const entrees = partie('torchon-fixture', { allyProfil: 'humain' });
    validerLaBande((r) => (r.id === S0.id ? reussi(21, 50, 3) : reussi(30, 30, 0)));
    expect(entrees[0]).toEqual(C({ flux: 'jeuDeTaverne', quoi: 'touche', lanceur: S0, rangee: fixtureText('Haut (fixture)'), points: 2, dr: 3 }));
  });

  it('C12 — le tour d’équipe dit la somme des DR par camp et le but du camp adverse', () => {
    const entrees = partie('equipe-fixture', { allyProfil: 'humain' });
    choisir('0');
    validerLaBande((r) => (r.id === S0.id ? reussi(31, 40, 1) : reussi(1, 40, 4)));
    expect(comptes(entrees)).toEqual([C({
      flux: 'jeuDeTaverne', quoi: 'tour', jeu: { category: 'tavernGames', id: 'equipe-fixture' }, tour: 1,
      dr: { joueur: 1, adversaire: 4 }, but: 'adversaire', adversaire: { id: HABITUE, nom: nomDe(pnjAuProfil('humain', HABITUE, catalogue)!) },
    })]);
  });

  it('C13 — le lancer qui dépasse le total exact le dit seul, sans gain', () => {
    const entrees = partie('volee-fixture');
    lancer(echoue(75, 30, -4));
    expect(entrees.filter(estUnLancerDe(S0.id))).toEqual([C({ flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: S0, depasse: 3 })]);
  });

  it('C13b — le lancer sous le total exact dit son gain', () => {
    const entrees = partie('volee-fixture');
    lancer(echoue(72, 30, -4));
    expect(entrees).toEqual([C({ flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: S0, gain: 2 })]);
  });

  it('C14 — la manche d’un jeu à côtés dit les prises de chaque côté', () => {
    const entrees = partie('cotes-fixture');
    choisir('defenseurs');
    const pc = get().pendingCascade!;
    const etape = pc.participants[pc.cursor];
    const opposed = etape.meta!.opposed!;
    const aT = { ...opposed.aT, roll: 21, target: 40, sl: drFixe(2), success: verdictFixe(true), isDouble: false };
    banc.setState({ pendingCascade: { ...pc, participants: [{ ...etape, result: reussi(21, 50, 3), meta: { ...etape.meta!, opposed: { ...opposed, aT } } }] } });
    get().jetValider('cascade');
    expect(entrees).toEqual([
      { sorte: 'geste', acteur: S0, geste: { verbe: 'menerLeCamp', camp: { id: 'defenseurs', nom: 'Défenseurs (fixture)' } } },
      C({
        flux: 'jeuDeTaverne', quoi: 'prises', jeu: { category: 'tavernGames', id: 'cotes-fixture' },
        prises: {
          joueur: { cote: { id: 'defenseurs', nom: 'Défenseurs (fixture)' }, prises: 3 },
          adversaire: { cote: { id: 'assaillants', nom: 'Assaillants (fixture)' }, prises: 1 },
        },
      }),
    ]);
  });

  it('C15b — le tour combiné raté dit la gorgée de qui a échoué', () => {
    const entrees = partie('cerevis-fixture', { opponent: { kind: 'heros', id: 's1' }, avecS1: true });
    jouerLeTour({ s0: 99, s1: 1 });
    expect(comptes(entrees)).toEqual([C({ flux: 'jeuDeTaverne', quoi: 'gorgee', joueur: S0 })]);
  });

  it('C15a — effacer une chouette est le geste du seul joueur qui l’a choisi', () => {
    partie('cerevis-fixture', { opponent: { kind: 'heros', id: 's1' }, avecS1: true });
    banc.setState({ sequence: { ...get().sequence!, cumuls: { joueur: 0, adversaire: 1 } } });
    jouerLeTour({ s0: 99, s1: 1 });
    expect(get().pendingCascade!.participants.map((s) => [s.kind, s.actorId])).toEqual([['taverneEffacement', 's0'], ['taverneEffacement', 's1']]);
    const entrees = capterLesEntrees(banc);
    choisir('efface');
    choisir('garde');
    expect(entrees).toEqual([{ sorte: 'geste', acteur: S0, geste: { verbe: 'effacerUneChouette' } }]);
  });
});
