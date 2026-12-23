/**
 * LES DOMINOS par le SOCLE DE SÉQUENCE — NADJ 16 l.105 : « pour jouer, chaque joueur effectue un Test
 * opposé de Pari Accessible (+20). En cas d'égalité, les joueurs comparent le résultat de leur dé
 * d'unités pour ce Test. Celui qui a le nombre le plus bas gagne. »
 *
 * La clause du jeu remplace le départage général (NADJ 16 l.105 ; #1921 c.6233078802) : à DR égal, la valeur ne départage pas.
 */
import { nomDe } from '../engine/nom';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { findTavernGameById, TAVERN_FAST_RULE } from '../engine/tavernGame';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { resolveSequenceTie, closeSequenceRound, sequenceVolleyRounds } from './sequenceCore';
import { type EtatDeFamille, type MancheClose } from './sequenceContract';
import { TAVERN_SEQUENCE, TAVERN_ROUND_KIND, HABITUE, taverneEnVue } from './tavernFlow';
import { creditBourse } from './bourseFlow';
import { bourseOf } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { dataLabel } from '../data/schemas/dataLabel';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings';
import { pnjAuProfil } from './monde/sceneNpc';
import type { DepartageDeSequence } from '../engine/sequenceVocab';
import { TESTE_DE_TEST } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { redigerLEntree } from '../hote/journal';
import { entreeDeJalon } from '../engine/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** L'adversaire au profil standard, nommé comme `jouerALaTaverne` le nomme (`opponentActor.label`). */
const NOM_HABITUE = nomDe(pnjAuProfil('humain', HABITUE)!);

const get = () => banc.getState();

function heros(): Combatant {
  return tousLesHerosDeScenario(idsDeTest)[0] as Combatant;
}

/** Séquence de partie en cours, telle que `jouerALaTaverne` la pose. */
function partie(tieBreak: DepartageDeSequence | undefined, challengerId: string): EtatDeFamille<typeof TAVERN_SEQUENCE> {
  return {
    definition: TAVERN_SEQUENCE, manche: 1, cumuls: {},
    parametres: { ...(tieBreak ? { tieBreak } : {}) },
    chargeUtile: { gameId: 'dominos', challengerId, opponentValue: 40, opponentName: NOM_HABITUE, stakeBrass: 0 },
  };
}

/** Un camp de la manche close : son d100, sa valeur NUE (grandeur de LDB 12 l.160) et son DR. */
interface Camp { roll: number; nue: number; sl: number }

/** Manche CLOSE : le jet du challenger et le jet adverse FIGÉ, à la Difficulté des Dominos. */
function doneRound(actorId: string, mien: Camp, sien: Camp): MancheClose {
  const step: CascadeStep = {
    id: `${TAVERN_ROUND_KIND}-1`, kind: TAVERN_ROUND_KIND, actorId, teste: TESTE_DE_TEST,
    label: fixtureText('Les dominos'), rollLabel: 'Pari', difficulty: 'accessible',
    base: mien.nue, target: mien.nue + 20,
    result: { roll: mien.roll, target: mien.nue + 20, sl: drFixe(mien.sl), success: verdictFixe(true) },
    meta: {
      gameId: 'dominos', opponentValue: sien.nue, opponentName: NOM_HABITUE, stakeBrass: 0, round: 1,
      opposed: { aT: { roll: sien.roll, target: sien.nue + 20, sl: drFixe(sien.sl), success: verdictFixe(true), isDouble: false, base: sien.nue }, attackerName: NOM_HABITUE },
    },
  };
  return { participants: [step] };
}

/** L'issue de la manche close, sous la clause `tieBreak` (absente : aucune clause déclarée). */
function issue(tieBreak: DepartageDeSequence | undefined, mien: Camp, sien: Camp): string | undefined {
  const a = heros();
  banc.setState({ party: [a], tavernGames: null, sequence: partie(tieBreak, a.id) });
  closeSequenceRound(get, banc.setState, doneRound(a.id, mien, sien));
  return get().tavernGames?.result?.resultat.winner;
}

describe('Les dominos — NADJ 16 l.105', () => {
  beforeEach(() => {
    banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    seedBattleRng(3);
  });

  it('le Test est un Pari ACCESSIBLE (+20), des deux côtés de la table', () => {
    expect(findTavernGameById('dominos')?.difficulty, 'portée à la racine du jeu').toBe('accessible');
    const a = heros();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { kind: 'profil', id: 'humain' } });
    const etape = get().pendingCascade!.participants[0];
    expect(etape.difficulty, 'le challenger').toBe('accessible');
    const aT = etape.meta!.opposed!.aT!;
    expect(aT.target - aT.base!, 'l’habitué : +20 sur sa valeur nue').toBe(20);
    expect(etape.meta!.opposed!.difficulty, 'la Difficulté de l’habitué, figée avec son jet').toBe('accessible');
  });

  it('LA DONNÉE déclare la clause : `tieBreak` voyage de l’entrée au socle', () => {
    expect(findTavernGameById('dominos')?.tieBreak).toBe('units-lowest');
    const a = heros();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' } });
    expect(get().sequence?.parametres.tieBreak).toBe('units-lowest');
  });

  it('à DR ÉGAL, le dé d’unités le plus BAS gagne — même contre la valeur la plus HAUTE', () => {
    expect(issue('units-lowest', { roll: 22, nue: 30, sl: 2 }, { roll: 27, nue: 60, sl: 2 }), '2 contre 7, valeur 30 contre 60').toBe('joueur');
    expect(issue('units-lowest', { roll: 27, nue: 60, sl: 2 }, { roll: 22, nue: 30, sl: 2 }), '7 contre 2, valeur 60 contre 30').toBe('adversaire');
  });

  it('sans départage, le résultat dit les DR des deux camps', () => {
    expect(issue('units-lowest', { roll: 22, nue: 30, sl: 3 }, { roll: 27, nue: 60, sl: 1 })).toBe('joueur');
    expect(get().tavernGames!.result!.partie).toEqual({ forme: 'oppose' });
    expect(redigerLEntree(entreeDeJalon(get().tavernGames!.result!))).toMatch(/ : DR 3 contre 1$/);
  });

  /** C14a (#7079) — MUTATION : omettre `departage` de la partie opposée (`tavernFlow.ts`, `finalizeTavernGame` de la manche opposée). */
  it('une partie misée gagnée au départage : le jalon de clôture le dit, puis le gain tombe à la bourse ; la salle en fait son bilan', () => {
    const a = heros();
    const enJeu = partie('units-lowest', a.id);
    banc.setState({ party: [a], tavernGames: null, sequence: { ...enJeu, chargeUtile: { ...enJeu.chargeUtile, stakeBrass: 10 } } });
    creditBourse(get, banc.setState, a.id, { gold: 0, silver: 0, brass: 100 });
    const avant = toBrass(bourseOf(get().party[0]));
    const n = get().journal.length;
    const manche = doneRound(a.id, { roll: 22, nue: 30, sl: 2 }, { roll: 27, nue: 60, sl: 2 });
    manche.participants[0].meta = { ...manche.participants[0].meta!, stakeBrass: 10 };
    closeSequenceRound(get, banc.setState, manche);
    const gain = toBrass(bourseOf(get().party[0])) - avant;
    expect(gain, 'la mise gagnée entre à la bourse').toBeGreaterThan(0);
    const res = get().tavernGames!.result!;
    const cloture = entreeDeJalon({
      flux: 'jeuDeTaverne', moment: 'cloture', jeu: { category: 'tavernGames', id: 'dominos' }, joueur: { id: a.id, nom: nomDe(a) }, adversaire: res.adversaire,
      resultat: { winner: 'joueur', dr: { joueur: 2, adversaire: 2 }, rounds: 1 }, partie: { forme: 'oppose', departage: { mien: 2, sien: 7 } },
    });
    const dite = get().journal.slice(n).filter((e) => e.sorte === 'jalon' || e.sorte === 'fait');
    expect(dite).toEqual([cloture, entreeDeFait(get().party[0], faitDArgent(get().party[0], gain), { libelle: dataLabel(findTavernGameById('dominos')!.label) })]);
    expect(taverneEnVue(get())?.bilan, 'le bilan de la salle est l’entrée de clôture').toEqual(cloture);
  });

  it('le départage se DIT : le résultat et le journal nomment le dé d’unités de chacun', () => {
    expect(issue('units-lowest', { roll: 22, nue: 30, sl: 2 }, { roll: 27, nue: 60, sl: 2 })).toBe('joueur');
    const res = get().tavernGames!.result!;
    expect(res.partie).toEqual({ forme: 'oppose', departage: { mien: 2, sien: 7 } });
    expect(get().journal).toContainEqual(entreeDeJalon(res));
    expect(redigerLEntree(entreeDeJalon(res))).toMatch(/ : DR 2 contre 2 — À DR égal, dé d’unités 2 contre 7 : le plus bas l’emporte$/);
  });

  it('à DR ÉGAL et unités égales, la valeur ne départage pas : la manche reste nulle', () => {
    expect(issue('units-lowest', { roll: 23, nue: 60, sl: 2 }, { roll: 33, nue: 30, sl: 2 })).toBe('egalite');
  });

  it('le DR décide AVANT la clause : le plus haut DR gagne, quelles que soient les unités', () => {
    expect(issue('units-lowest', { roll: 19, nue: 40, sl: 3 }, { roll: 30, nue: 40, sl: 2 })).toBe('joueur');
  });

  it('SANS clause (régime rapide, NADJ 16 l.11), le départage général s’applique : la valeur la plus haute (LDB 12 l.160)', () => {
    banc.recomposer(catalogueDuBanc({ [TAVERN_FAST_RULE]: true }));
    expect(findTavernGameById('dominos', get().catalogue)?.tieBreak, 'le régime rapide ne joue pas la clause').toBeUndefined();
    expect(issue(undefined, { roll: 22, nue: 30, sl: 2 }, { roll: 27, nue: 60, sl: 2 })).toBe('adversaire');
  });

  it('LE RÉDUCTEUR : à dé d’unités 3 contre 7, c’est le PLUS BAS qui gagne', () => {
    expect(resolveSequenceTie('units-lowest', { roll: 23, sl: 2 }, { roll: 47, sl: 2 })).toBe('a');
    expect(resolveSequenceTie('units-lowest', { roll: 47, sl: 2 }, { roll: 23, sl: 2 })).toBe('b');
    expect(resolveSequenceTie('units-lowest', { roll: 33, sl: 2 }, { roll: 63, sl: 2 }), 'mêmes unités : rien ne départage').toBe('egalite');
    expect(resolveSequenceTie('units-lowest', { roll: 100, sl: 0 }, { roll: 41, sl: 0 }), 'un d100 de 100 a 0 pour dé d’unités').toBe('a');
  });

  /** Toute entrée `opposed` ouvre la MÊME séquence, paramétrée par sa SEULE donnée. */
  it('ZÉRO CÉRÉMONIE : toute entrée `opposed` du catalogue ouvre la séquence, paramétrée par sa SEULE donnée', () => {
    const a = heros();
    const camps = 2;
    const phasesParTourCombine = 2;
    for (const jeu of collectionDuCatalogue('tavernGames', get().catalogue).filter((g) => g.mode === 'oppose')) {
      const borneCombinee = (jeu.combined?.tours ?? 0) * phasesParTourCombine * (1 + camps);
      banc.setState({ party: [a], sequence: null, pendingCascade: null, tavernGames: null });
      creditBourse(get, banc.setState, a.id, { gold: 0, silver: 0, brass: 1 });
      get().jouerALaTaverne(a.id, { gameId: jeu.id, opponent: { kind: 'profil', id: 'elfe-haut-et-sylvain' }, stakeBrass: 1, ...(jeu.team ? { allyProfil: 'elfe-haut-et-sylvain' } : {}) });
      const seq = get().sequence;
      expect(seq?.definition, `${jeu.id} : même orchestrateur pour tous`).toBe(TAVERN_SEQUENCE);
      expect(seq?.parametres, jeu.id).toEqual({
        ...(jeu.tieBreak ? { tieBreak: jeu.tieBreak } : {}),
        ...(jeu.drCap != null ? { drCap: jeu.drCap } : {}),
        ...(jeu.roundOps ? { rounds: jeu.roundOps, source: { kind: 'jeuDeTaverne', id: jeu.id } } : {}),
        ...(jeu.phases ? { phases: jeu.phases } : {}),
        ...(jeu.scoreThreshold != null ? { scoreThreshold: jeu.scoreThreshold } : {}),
        ...(jeu.campScore ? { score: { joueur: jeu.campScore, adversaire: jeu.campScore } } : {}),
        ...(jeu.table ? { table: jeu.table } : {}),
        ...(jeu.drBonus ? { drBonus: jeu.drBonus } : {}),
        ...(jeu.avantage ? { avantage: true } : {}),
        ...(jeu.volley ? { volley: jeu.volley, maxRounds: sequenceVolleyRounds(jeu.volley, camps) } : {}),
        ...(jeu.sides ? { sides: jeu.sides } : {}),
        ...(jeu.combined ? { combined: jeu.combined } : {}),
        ...(!jeu.volley && borneCombinee > 0 ? { maxRounds: borneCombinee } : {}),
        ...(jeu.throwerPenalty ? { throwerPenalty: jeu.throwerPenalty } : {}),
      });
    }
  });
});
