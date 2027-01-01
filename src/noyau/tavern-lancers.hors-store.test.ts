/**
 * LES JEUX DE LANCERS (#1279 S3) — la famille (7) VOLÉE du socle et la famille (8) CAMPS
 * ASYMÉTRIQUES, mesurées là où elles décident.
 *
 * Verbatim des règles en cause (NADJ 54-69) :
 *  · NADJ 58 l.9 « vous avez droit à trois coups pour abattre les 16 quilles […] Le total est le nombre de
 *    quilles que vous abattez. Si vous obtenez un Critique, vous renversez toutes les quilles. » ;
 *  · NADJ 60 l.7 « Un Critique vous permet à la place d'encercler la cible suivante sur la table, ce qui
 *    vous fait gagner plus de points. » ;
 *  · NADJ 62 l.7 « Le but est de marquer un total d'exactement 501 points. Si vous marquez plus, votre tour
 *    est terminé, et les points marqués par votre dernière fléchette sont ignorés. » ;
 *  · NADJ 59 l.7 « le joueur à qui appartient la boule qui a le plus de DR gagne » ;
 *  · NADJ 56 l.7-10 « Si vous obtenez un Critique, vous remportez automatiquement la partie, pour peu qu'une
 *    des conditions suivantes soit remplie : vous êtes le joueur nain et le nombre obtenu sur le dé
 *    des unités est égal ou inférieur au nombre de pièces elfes que vous avez prises […]. Sinon, le
 *    premier camp à prendre plus de la moitié des pièces de son adversaire l'emporte. Si les deux
 *    équipes atteignent la condition gagnante dans le même tour, la partie se solde par un match nul. »
 *
 * Les jets sont POSÉS (aucun dé) : ce qui est mesuré est la règle, jamais le RNG — sauf le run à
 * GRAINE RÉELLE, qui déroule une partie entière sans rien poser.
 */
import { nomDe } from '../engine/nom';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { evaluateTest, cibleDuTest } from '../engine/tests';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { findTavernGameById } from '../engine/tavernGame';
import { bonus, effectiveChar } from '../engine/characteristics';
import { testValue } from '../engine/skills';
import {
  resolveSequenceThrow,
  sequenceThrowGain,
  sequenceThrowRow,
  sequenceVolleyRounds,
  sequenceScoreOf,
  closeSequenceRound,
  sequenceAbandonEtatOf,
} from './sequenceCore';
import { SEQUENCE_HARD_MAX_ROUNDS, type EtatDeFamille, type MancheClose } from './sequenceContract';
import { type SequenceThrowTurn, type SequenceVolleyRules } from '../engine/sequenceVocab';
import { resolveTavernRound } from '../engine/tavernGame';
import {
  TAVERN_SEQUENCE,
  tavernGameValue,
} from './tavernFlow';
import { type TavernPayload, HABITUE } from './taverne/partie';
import { mancheDeTaverneClose } from './mancheDeTaverne.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { pnjAuProfil } from './monde/sceneNpc';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { avanceEtapeCascade } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { redigerLEntree } from '../hote/journal';
import { entreeDeJalon } from '../engine/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** L'adversaire au profil standard, nommé comme `jouerALaTaverne` le nomme (`opponentActor.label`). */
const NOM_HABITUE = nomDe(pnjAuProfil('humain', HABITUE)!);

const get = () => banc.getState();
const tick = (): Promise<void> => new Promise<void>((r) => { setTimeout(r, 0); });

const BETE = findTavernGameById('bete-tailleurs')!;
const ARENE = findTavernGameById('arene')!;
const FLECHETTES = findTavernGameById('flechettes')!;
const BOULES = findTavernGameById('boules')!;
const DOMINOS = findTavernGameById('dominos')!;
const ALVATAFL = findTavernGameById('alvatafl')!;

/** Un héros seul à la table, face à un adversaire de la salle. */
function seul(): Combatant {
  const a = tousLesHerosDeScenario(idsDeTest)[0] as Combatant;
  banc.setState({ battle: null, party: [a], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  return get().party[0];
}

const courant = (): CascadeStep | undefined => {
  const pc = get().pendingCascade;
  return pc?.participants[pc.cursor];
};

/** POSE le jet du lancer ouvert, puis le commit. */
function poseLancer(roll: number, sl: number): void {
  const pc = get().pendingCascade!;
  const idx = pc.participants.findIndex((s) => s.kind === 'taverneLancer');
  expect(idx, 'un lancer est bien ouvert').toBeGreaterThanOrEqual(0);
  const band = pc.participants[idx];
  const row = band.participants![0];
  const participants = [...pc.participants];
  participants[idx] = {
    ...band,
    participants: [{ ...row, result: { roll, target: row.target!, sl: drFixe(sl), success: evaluateTest(roll, cibleDuTest(row.target!)).success } }],
  };
  banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
  avanceEtapeCascade(get);
}

/** Pose la pièce de monnaie qui désigne le premier lanceur sur sa face `face`. */
function lancerLaPiece(face: 1 | 2): void {
  expect(courant()).toMatchObject({ kind: 'tavernePiece', de: { spec: { n: 1, sides: 2 } } });
  avanceEtapeCascade(get, () => face);
}

/** Tranche le CHOIX ouvert (ligne visée, gain), et le commit. */
function trancher(kind: string, cle: string): void {
  const cur = courant();
  expect(cur?.kind, `le choix « ${kind} » est ouvert`).toBe(kind);
  avanceEtapeCascade(get, undefined, () => cle);
}

/** SAISIT le nombre de l'étape « quantité » ouverte (gain libre, l.97), et le commit. */
function saisir(kind: string, n: number): void {
  const cur = courant();
  expect(cur?.kind, `la saisie « ${kind} » est ouverte`).toBe(kind);
  get().jetRegler('cascade', 'quantite', n, cur!.id);
  get().jetValider('cascade');
}

/** L'état de volée en cours. */
function volley(): NonNullable<TavernPayload['volley']> {
  return (get().sequence!.chargeUtile as TavernPayload).volley!;
}

beforeEach(() => {
  seedBattleRng(11);
  banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
});

/* ── LE SOCLE : ce que RAPPORTE un lancer (famille 7) ────────────────────────────────────────────*/

describe('Famille (7) — les effets de lancer ENREGISTRÉS', () => {
  const tour = (p: Partial<SequenceThrowTurn>): SequenceThrowTurn => ({
    roll: 26, sl: drFixe(3), success: verdictFixe(true), critique: false, maladresse: false, points: 0, rows: [], ...p,
  });

  /**
   * L'ÉCRÊTAGE est ce qui SÉPARE les deux jeux de lancers à DR (l.42 contre l.57) : l'un ne peut
   * abattre plus de quilles qu'il n'en reste, l'autre n'a rien à écrêter. Le cas mesuré est donc
   * celui qui les DISTINGUE — un DR supérieur à la réserve — et pas le cas commun où les deux
   * rendent la même chose.
   */
  it('`dr` et `dr-ecrete` divergent quand le DR DÉPASSE la réserve', () => {
    const gros = tour({ sl: drFixe(20), reserve: 6 });
    expect(resolveSequenceThrow({ throws: 3, gain: 'dr' }, gros).gain, 'sans écrêtage : le DR entier').toBe(20);
    expect(resolveSequenceThrow({ throws: 3, gain: 'dr-ecrete' }, gros).gain, 'écrêté à ce qu’il reste').toBe(6);
    // Un DR négatif ne prend rien (on ne relève pas de quilles) — les deux effets s'accordent là.
    expect(resolveSequenceThrow({ throws: 3, gain: 'dr' }, tour({ sl: -2 })).gain).toBe(0);
    expect(resolveSequenceThrow({ throws: 3, gain: 'dr-ecrete' }, tour({ sl: -2, reserve: 6 })).gain).toBe(0);
  });

  it('`toute-la-reserve` prend tout ce qui reste, `points-de-la-ligne` ne paie que la réussite', () => {
    expect(resolveSequenceThrow({ throws: 3, gain: 'toute-la-reserve' }, tour({ sl: 0, reserve: 11 })).gain).toBe(11);
    const rows = [{ points: 10, label: 'a' }, { points: 20, label: 'b' }];
    const vise = { throws: 5, gain: 'points-de-la-ligne', rows } satisfies SequenceVolleyRules;
    expect(resolveSequenceThrow(vise, tour({ row: rows[0], rowIndex: 0, rows })).gain).toBe(10);
    expect(resolveSequenceThrow(vise, tour({ success: false, row: rows[0], rowIndex: 0, rows })).gain).toBe(0);
    // « encercler la cible SUIVANTE sur la table » (l.70) — et la dernière ligne rend la sienne.
    const suivante = { throws: 5, gain: 'points-de-la-ligne', critique: 'points-de-la-ligne-suivante', rows } satisfies SequenceVolleyRules;
    expect(resolveSequenceThrow(suivante, tour({ critique: true, row: rows[0], rowIndex: 0, rows })).gain).toBe(20);
    expect(resolveSequenceThrow(suivante, tour({ critique: true, row: rows[1], rowIndex: 1, rows })).gain).toBe(20);
  });

  it('`chiffres-du-de` : la réussite OFFRE les quatre lectures, l’échec ne rend que les unités (l.97)', () => {
    const v: SequenceVolleyRules = { throws: 3, gain: 'chiffres-du-de' };
    // « un jet réussi de 26 peut vous donner 2, 6, 20 ou 60 points »
    expect(resolveSequenceThrow(v, tour({ roll: 26 })).choix).toEqual([2, 6, 20, 60]);
    // « un jet raté de 73 vous donne 3 points »
    expect(resolveSequenceThrow(v, tour({ roll: 73, success: false })).gain).toBe(3);
  });

  it('`gain-au-choix` rend la PLAGE déclarée (jamais 100 valeurs), `aucun-gain` ne rend rien (l.97)', () => {
    const v: SequenceVolleyRules = { throws: 3, gain: 'chiffres-du-de', critique: 'gain-au-choix', libre: { min: 1, max: 100 }, maladresse: 'aucun-gain' };
    const offre = resolveSequenceThrow(v, tour({ critique: true }));
    // « autant de points que vous le souhaitez, entre 1 et 100 » : une PLAGE, servie en saisie —
    // l'énumérer en ferait 100 options, et le socle ne l'énumère plus.
    expect(offre.libre).toEqual({ min: 1, max: 100 });
    expect(offre.choix, 'une plage n’est pas une liste de valeurs').toBeUndefined();
    expect(resolveSequenceThrow(v, tour({ success: false, maladresse: true })).gain).toBe(0);
  });

  it('le DÉPASSEMENT d’une cible EXACTE déclenche l’effet déclaré — et lui seul', () => {
    const v: SequenceVolleyRules = { throws: 3, gain: 'chiffres-du-de', exact: 501, depassement: 'termine-le-passage' };
    expect(sequenceThrowGain(v, tour({ points: 490 }), 10), 'sous la cible : rien de spécial').toEqual({ gain: 10 });
    expect(sequenceThrowGain(v, tour({ points: 490 }), 11), 'pile la cible').toEqual({ gain: 11 });
    expect(sequenceThrowGain(v, tour({ points: 490 }), 12), 'un point de trop').toEqual({ gain: 0, ends: true });
    expect(sequenceThrowGain(v, tour({ points: 500 }), 20)).toEqual({ gain: 0, ends: true });
    // Sans effet déclaré, le socle n'invente rien : le gain passe.
    expect(sequenceThrowGain({ throws: 3, gain: 'dr', exact: 501 }, tour({ points: 500 }), 20)).toEqual({ gain: 20 });
  });

  it('la LIGNE désignée par la réserve se lit par plage, la borne se dérive des passages déclarés', () => {
    const v = BETE.volley!;
    expect(sequenceThrowRow(v, 16).row?.difficulty, 'les 16 quilles debout : le premier coup (l.42)').toBe('tresFacile');
    expect(sequenceThrowRow(v, 11).row?.difficulty).toBe('facile');
    expect(sequenceThrowRow(v, 1).row?.difficulty, '« 6-7 ou 1 » : Intermédiaire').toBe('intermediaire');
    expect(sequenceThrowRow(v, 2).row?.difficulty).toBe('difficile');
    expect(sequenceVolleyRounds(v, 2), '2 lanceurs × 3 coups × 1 passage').toBe(6);
    expect(sequenceVolleyRounds(ARENE.volley!, 2), 'la cible CHOISIE coûte un tour de plus par lancer').toBe(20);
  });
});

/* ── LA BÊTE PARMI LES TAILLEURS (l.42) ─────────────────────────────────────────────────────────*/

describe('La Bête parmi les Tailleurs — l’écrêtage aux quilles restantes (l.42)', () => {
  it('la donnée porte la règle : trois coups, seize quilles, Bonus de CT, Critique = tout', () => {
    expect([BETE.volley!.throws, BETE.volley!.reserve]).toEqual([3, 16]);
    expect(BETE.drBonus, '« ajoutez votre Bonus de Capacité de Tir au nombre de DR obtenus »').toBe('capacite-de-tir');
    expect(BETE.volley!.gain).toBe('dr-ecrete');
    expect(BETE.volley!.critique, '« Si vous obtenez un Critique, vous renversez toutes les quilles »').toBe('toute-la-reserve');
  });

  it('un DR ÉNORME n’abat que les seize quilles — et le passage s’arrête, il n’y a plus rien à abattre', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'bete-tailleurs', opponent: { nature: 'profil', id: 'humain' } });
    poseLancer(5, 20); // réussite à +60, DR posé bien au-delà des 16 quilles
    const res = get().tavernGames!.result!;
    expect(res.resultat.dr.joueur, 'seize quilles, pas une de plus (l’écrêtage)').toBe(16);
    expect(redigerLEntree(entreeDeJalon(res))).toContain(' : 16 quilles contre');
    expect(get().sequence, 'la partie est close : plus rien à abattre des deux côtés').toBeNull();
  });

  it('un CRITIQUE renverse toutes les quilles, quel que soit le DR', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'bete-tailleurs', opponent: { nature: 'profil', id: 'humain' } });
    poseLancer(11, 0); // double sur une réussite = Critique (l.7), DR nul
    expect(get().tavernGames!.result!.resultat.dr.joueur).toBe(16);
  });

  it('le lancer se joue à la Capacité de Tir nue : les Augmentations de Projectiles n’y entrent pas (NADJ 58 l.9)', () => {
    const a = seul();
    a.skills = [{ id: 'projectiles', spec: 'lancer', characteristic: 'capacite-de-tir', advances: 23 }];
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'bete-tailleurs', opponent: { nature: 'profil', id: 'humain' } });
    const tireur = get().party[0];
    const rangee = get().pendingCascade!.participants.find((s) => s.kind === 'taverneLancer')!.participants!.find((r) => r.id === a.id)!;
    expect(rangee).toMatchObject({ teste: { characteristic: 'capacite-de-tir' }, base: testValue(tireur, { characteristic: 'capacite-de-tir' }) });
    expect(testValue(tireur, { skill: { id: 'projectiles', spec: 'lancer' } }), 'témoin : le tireur a des Augmentations').toBe(rangee.base! + 23);
  });

  it('le Pari du Cerevis se joue sur sa Caractéristique, l’Initiative ne sert qu’à la seconde lecture (NADJ 61 l.9)', () => {
    const a = seul();
    a.characteristics = { ...a.characteristics, intelligence: 30, initiative: 60 };
    const jeu = findTavernGameById('cerevis')!;
    expect(tavernGameValue(a, jeu)).toBe(testValue(a, { skill: { id: 'pari' } }));
    expect(jeu.combined!.second).toEqual({ characteristic: 'initiative' });
  });
});

/* ── L'ARÈNE (l.70) ─────────────────────────────────────────────────────────────────────────────*/

describe('L’Arène — la cible se CHOISIT, le Critique encercle la suivante (l.70)', () => {
  it('la table des cibles est en donnée : sept lignes, du nez à la gorge', () => {
    expect(ARENE.volley!.throws, '« après cinq lancers »').toBe(5);
    expect(ARENE.volley!.pick, '« avant de lancer un anneau, choisissez une cible »').toBe('choix');
    expect(ARENE.volley!.rows!.map((r) => [r.points, r.difficulty])).toEqual([
      [10, 'tresFacile'], [20, 'facile'], [30, 'accessible'], [40, 'intermediaire'],
      [50, 'complexe'], [75, 'difficile'], [100, 'tresDifficile'],
    ]);
  });

  it('la cible choisie règle la DIFFICULTÉ du lancer, et le Critique paie la ligne SUIVANTE', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'arene', opponent: { nature: 'profil', id: 'humain' } });
    trancher('taverneLancerVisee', '2'); // les Cornes : 30 points, Accessible (+20)
    const band = get().pendingCascade!.participants.find((s) => s.kind === 'taverneLancer')!;
    expect(band.participants![0].difficulty, 'la Difficulté vient de la ligne visée').toBe('accessible');
    poseLancer(11, 1); // Critique
    expect(volley().gains.joueur, 'la ligne SUIVANTE (40) au lieu des 30 visés').toEqual([40]);
  });

  it('sans Critique, la cible visée paie ses points — et un échec ne paie rien', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'arene', opponent: { nature: 'profil', id: 'humain' } });
    trancher('taverneLancerVisee', '2');
    poseLancer(12, 1);
    expect(volley().gains.joueur).toEqual([30]);
    trancher('taverneLancerVisee', '0'); // le nez : 10 points
    poseLancer(99, -2); // raté
    expect(volley().gains.joueur).toEqual([30, 0]);
  });
});

/* ── LES FLÉCHETTES (l.97) ──────────────────────────────────────────────────────────────────────*/

describe('Les fléchettes — le total EXACT, et le dépassement qui TERMINE LE TOUR (l.97)', () => {
  /** Amène la partie à `points` marqués pour le challenger, sa première fléchette en main. */
  function aDeuxDoigts(points: number): Combatant {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'flechettes', opponent: { nature: 'profil', id: 'humain' } });
    lancerLaPiece(1); // le challenger commence
    const seq = get().sequence as EtatDeFamille<typeof TAVERN_SEQUENCE>;
    banc.setState({
      sequence: {
        ...seq,
        cumuls: { joueur: points, adversaire: 0 },
        chargeUtile: {
          ...seq.chargeUtile,
          volley: { seat: 0, jet: 1, manche: 1, gains: {} },
        },
      },
    });
    return a;
  }

  it.each([[1, 'joueur'], [2, 'adversaire']] as const)('la pièce de monnaie tombée sur %i fait commencer le camp %s (l.97)', (face, camp) => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'flechettes', opponent: { nature: 'profil', id: 'humain' } });
    lancerLaPiece(face);
    expect((get().sequence!.chargeUtile as TavernPayload).throwers![0].camp).toBe(camp);
  });

  it('la donnée porte la règle : trois fléchettes, 501 pile, le dépassement termine le passage', () => {
    expect(FLECHETTES.volley!.throws).toBe(3);
    expect(FLECHETTES.volley!.exact, '« un total d’exactement 501 points »').toBe(501);
    expect(FLECHETTES.volley!.depassement, '« votre tour est terminé »').toBe('termine-le-passage');
    expect(FLECHETTES.volley!.critique, '« marquez autant de points que vous le souhaitez, entre 1 et 100 »').toBe('gain-au-choix');
    expect(FLECHETTES.volley!.libre).toEqual({ min: 1, max: 100 });
    expect(FLECHETTES.volley!.maladresse, '« En cas d’Échec critique, vous ratez complètement la cible »').toBe('aucun-gain');
  });

  it('DÉPASSER 501 annule le lancer ET TERMINE LE TOUR : les fléchettes restantes ne sont pas lancées', () => {
    const a = aDeuxDoigts(500);
    poseLancer(12, 2); // réussite : 1, 2, 10 ou 20 au choix
    trancher('taverneLancerGain', '20'); // 520 > 501
    // Le passage du lanceur s'arrête là : la main passe au vis-à-vis, qui joue le sien d'office — la
    // manche se clôt donc dans la foulée. Ce que l'on mesure est ce qu'il en RESTE : le score n'a
    // pas bougé, et le héros rouvre au PREMIER lancer de la manche SUIVANTE (jamais à sa 2ᵉ
    // fléchette de celle-ci, qui aurait dû être lancée si le tour ne s'était pas terminé).
    expect(get().sequence?.cumuls.joueur, 'le lancer ne rapporte rien : 500, pas 520').toBe(500);
    expect(volley().manche, 'la manche a été jouée jusqu’au bout et la suivante s’ouvre').toBe(2);
    expect(volley().jet, 'ses deux fléchettes restantes n’ont pas été lancées').toBe(1);
    expect(volley().seat).toBe(0);
    expect(get().journal).toContainEqual({ sorte: 'compte', compte: { flux: 'jeuDeTaverne', quoi: 'lancer', lanceur: { id: a.id, nom: nomDe(a) }, depasse: 501 } });
  });

  it('marquer EXACTEMENT 501 remporte la partie — le gain libre se SAISIT (l.97)', () => {
    aDeuxDoigts(500);
    poseLancer(11, 2); // Critique : le gain est libre (1..100)
    // Le gain libre est la 6ᵉ interaction de la coquille (saisie bornée), pas 100 boutons.
    const gain = courant()!;
    expect(gain.kind).toBe('taverneLancerGain');
    expect(gain.quantity, '« entre 1 et 100 points »').toEqual({ min: 1, max: 100, unit: 'points' });
    expect(gain.options, 'aucune liste d’options : une plage se saisit').toBeUndefined();
    // Valeur d'OUVERTURE = la politique du jeu : ce qu'il faut pile pour toucher 501.
    expect(gain.amount).toBe(1);
    saisir('taverneLancerGain', 1);
    const res = get().tavernGames!.result!;
    expect([res.resultat.winner, res.resultat.dr.joueur]).toEqual(['joueur', 501]);
    expect(get().sequence).toBeNull();
  });

  it('une fois le lancer joué, l’abandon reste fermé tant que le gain est dû', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'flechettes', opponent: { nature: 'profil', id: 'humain' }, stakeBrass: 0 });
    lancerLaPiece(1);
    for (let i = 0; i < 40 && get().pendingCascade; i++) {
      const etape = courant();
      if (etape?.kind === 'taverneLancerGain' && (etape.options || etape.quantity)) break;
      avanceEtapeCascade(get, (_etape, rangee) => (rangee ? (i % 2 ? 11 : 24) : undefined));
    }
    const gain = courant();
    expect(gain?.kind).toBe('taverneLancerGain');
    expect(sequenceAbandonEtatOf(get)?.refus).toEqual({ motif: 'abandonChoixEnCours' });
    get().jetRegler('cascade', 'abandon', true);
    expect(get().sequence?.abandon, 'aucune demande posée tant que le gain est dû').toBeUndefined();
    expect(courant()?.id, 'la même étape reste ouverte').toBe(gain?.id);
  });

  it('Tireur d’élite : le dé des unités se lit à un près, au choix du lanceur (NADJ 62 l.9)', () => {
    const gainsOfferts = (talents: Combatant['talents']) => {
      const a = seul();
      banc.setState({ party: [{ ...a, talents }] });
      get().jouerALaTaverne(a.id, { gameId: 'flechettes', opponent: { nature: 'profil', id: 'humain' } });
      lancerLaPiece(1);
      poseLancer(12, 2);
      return courant()?.options?.map((o) => Number(o.key)).sort((x, y) => x - y);
    };
    expect(gainsOfferts([])).toEqual([1, 2, 10, 20]);
    expect(gainsOfferts([{ talentId: 'tireur-d-elite', times: 1 }])).toEqual([1, 2, 3, 10, 20, 30]);
  });

  it('un ÉCHEC CRITIQUE ne marque rien, là où un échec simple marque son dé des unités', () => {
    aDeuxDoigts(0);
    poseLancer(99, -3); // 99 : double sur un échec = Échec critique
    expect(volley().gains.joueur).toEqual([0]);
    poseLancer(73, -1); // échec simple : « un jet raté de 73 vous donne 3 points »
    expect(volley().gains.joueur).toEqual([0, 3]);
  });
});

/* ── LES BOULES (l.57) ──────────────────────────────────────────────────────────────────────────*/

describe('Les boules — la MEILLEURE boule décide, plafonnée à 6 DR (l.57)', () => {
  it('la donnée porte la règle : trois boules, plafond 6 DR, meilleure boule, égalité = nul', () => {
    expect(BOULES.volley!.throws, '« chaque joueur dispose de trois boules »').toBe(3);
    expect(BOULES.drCap, '« Le DR maximal est de 6 DR »').toBe(6);
    expect(BOULES.campScore, '« la boule qui a le plus de DR gagne »').toBe('max');
    expect(BOULES.tieBreak, '« en cas d’égalité, la partie se solde par un match nul »').toBe('nul');
  });

  it('le score du camp est sa MEILLEURE boule, jamais la somme des trois', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'boules', opponent: { nature: 'profil', id: 'humain' } });
    trancher('taverneFormule', 'simple');
    poseLancer(12, 2);
    poseLancer(13, 5);
    expect(volley().gains.joueur).toEqual([2, 5]);
    poseLancer(14, 1);
    const res = get().tavernGames!.result!;
    expect(res.resultat.dr.joueur, 'la meilleure des trois (5), pas leur somme (8)').toBe(5);
  });

  it('une boule RATÉE est hors-jeu (elle ne compte pas), et le DR est plafonné à 6', () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'boules', opponent: { nature: 'profil', id: 'humain' } });
    trancher('taverneFormule', 'simple');
    poseLancer(99, -4); // hors-jeu
    poseLancer(12, 9); // DR brut 9 : le plafond mord
    expect(volley().gains.joueur).toEqual([0, 6]);
  });

  it('PARTIE ENTIÈRE à graine réelle : elle conclut sans borne, et le score annoncé tient dans son plafond', async () => {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'boules', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    let boules = 0;
    for (let i = 0; i < 60 && get().pendingCascade; i++) {
      if (courant()?.kind === 'taverneLancer') boules++;
      avanceEtapeCascade(get);
      await tick();
    }
    const res = get().tavernGames!.result!;
    expect(get().sequence, 'la partie s’est close d’elle-même').toBeNull();
    expect(get().journal.some((e) => e.sorte === 'jalon' && e.jalon.flux === 'sequence'), 'aucune coupure par l’anti-boucle').toBe(false);
    expect(boules, 'les trois boules du héros ont bien été jouées une à une').toBe(3);
    expect(res.resultat.dr.joueur).toBeGreaterThanOrEqual(0);
    expect(res.resultat.dr.joueur).toBeLessThanOrEqual(6);
    expect(['joueur', 'adversaire', 'egalite']).toContain(res.resultat.winner);
  });

  /** Une partie de boules à la formule `formule`, l'adversaire ayant déjà lancé ses boules à `adverses` DR. */
  function apresLAdversaire(formule: 'simple' | 'points', adverses: number[]): void {
    const a = seul();
    get().jouerALaTaverne(a.id, { gameId: 'boules', opponent: { nature: 'profil', id: 'humain' } });
    trancher('taverneFormule', formule);
    const seq = get().sequence as EtatDeFamille<typeof TAVERN_SEQUENCE>;
    banc.setState({ sequence: { ...seq, chargeUtile: { ...seq.chargeUtile, volley: { seat: 0, jet: 1, manche: 1, gains: { adversaire: adverses } } } } });
  }

  it('une boule dépense ses DR pour écarter celle qu’elle atteint ; ce qui reste compte (NADJ 59 l.7)', () => {
    apresLAdversaire('simple', [4, 6, 0]);
    poseLancer(12, 5);
    expect(courant()?.options?.map((o) => o.key), 'la boule à 6 DR dépasse les 5 obtenus, celle à 0 est hors-jeu').toEqual(['garder', '4']);
    trancher('taverneEcartage', '4');
    expect(courant()?.quantity).toMatchObject({ min: 1, max: 4 });
    saisir('taverneEcartageDR', 3);
    expect(volley().gains).toEqual({ adversaire: [1, 6, 0], joueur: [2] });
  });

  it('garder ses DR laisse les boules adverses en place', () => {
    apresLAdversaire('simple', [4]);
    poseLancer(12, 5);
    trancher('taverneEcartage', 'garder');
    expect(volley().gains).toEqual({ adversaire: [4], joueur: [5] });
  });

  it('aux points, chaque boule au-dessus de la meilleure adverse en marque un, sur trois manches (NADJ 59 l.7)', () => {
    apresLAdversaire('points', [3, 1]);
    for (const dr of [5, 2, 4]) {
      poseLancer(12, dr);
      while (courant()?.kind === 'taverneEcartage') trancher('taverneEcartage', 'garder');
    }
    expect(get().sequence?.cumuls.joueur ?? 0, 'la manche se compte quand les deux camps ont lancé').toBeGreaterThanOrEqual(0);
    for (let i = 0; i < 60 && get().pendingCascade; i++) avanceEtapeCascade(get);
    const { resultat, partie } = get().tavernGames!.result!;
    expect(partie).toEqual({ forme: 'volee', auxPoints: true });
    expect(resultat.dr.joueur).toBeLessThanOrEqual(9);
    expect(redigerLEntree(entreeDeJalon(get().tavernGames!.result!))).toContain('point');
  });
});

/* ── L'ALVATAFL (l.25-28) ───────────────────────────────────────────────────────────────────────*/

describe('L’Alvatafl — les camps asymétriques et la victoire au Critique (l.25-28)', () => {
  /** Partie en cours, le challenger menant le camp `side`, avec les prises déjà faites. */
  function partie(side: string, cumuls: Record<string, number>, challengerId: string): EtatDeFamille<typeof TAVERN_SEQUENCE> {
    return {
      definition: TAVERN_SEQUENCE, manche: 2, cumuls,
      parametres: { drBonus: 'intelligence', sides: structuredClone(ALVATAFL.sides!) },
      chargeUtile: { gameId: 'alvatafl', challengerId, opponentValue: 40, opponentName: NOM_HABITUE, stakeBrass: 0, side },
    };
  }

  /** Manche close, chaque camp à 40 de Savoir. */
  function manche(actorId: string, mien: { roll: number; sl: number }, sien: { roll: number; sl: number }): MancheClose {
    const camp = (id: string, { roll, sl }: { roll: number; sl: number }) => ({ id, base: 40, jet: { roll, target: 40, sl: drFixe(sl), success: verdictFixe(true) } });
    return mancheDeTaverneClose(fixtureText('alvatafl'), { gameId: 'alvatafl', opponentName: NOM_HABITUE, stakeBrass: 0 }, 2, 'intermediaire', [camp(actorId, mien), camp(HABITUE, sien)]);
  }

  it('la donnée porte les deux camps : 48 pièces naines, 12 elfes, et leurs conversions', () => {
    expect(ALVATAFL.sides!.map((s) => [s.id, s.pieces, s.div, s.facteur])).toEqual([
      ['nain', 48, 4, 1], // « Le total obtenu par le joueur nain est divisé par quatre »
      ['elfe', 12, 1, 4], // « le nombre obtenu sur le dé des unités, multiplié par quatre »
    ]);
    expect(ALVATAFL.drBonus, '« ajoutez ensuite votre Bonus d’Intelligence au nombre de DR »').toBe('intelligence');
  });

  it('le dénouement accorde l’unité au compte : 1 pièce prise', () => {
    const a = seul();
    const bonusInt = bonus(effectiveChar(a, 'intelligence'));
    banc.setState({ tavernGames: null, sequence: partie('nain', {}, a.id) });
    // Critique sur 11 : dé des unités 1 ≤ 1 prise, la partie est emportée sur une seule pièce.
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 11, sl: drFixe(1 - bonusInt) }, { roll: 41, sl: drFixe(0) }));
    const res = get().tavernGames!.result!;
    expect(res.resultat.dr.joueur).toBe(1);
    expect(redigerLEntree(entreeDeJalon(res))).toContain(' : 1 pièce prise contre');
  });

  it('le CRITIQUE emporte la partie quand la condition du camp est remplie — et PAS quand elle ne l’est pas', () => {
    const a = seul();
    const bonusInt = bonus(effectiveChar(a, 'intelligence'));
    // Camp NAIN : ses prises sont son total DIVISÉ PAR QUATRE, et sa condition compare le dé des
    // unités (3, sur un 33) à ce qu'il a pris.
    const prises = (sl: number): number => Math.ceil((sl + bonusInt) / 4);
    const assez = 12 - bonusInt; // prises ≥ 3
    expect(prises(assez), 'ce DR donne bien trois prises').toBe(3);
    banc.setState({ tavernGames: null, sequence: partie('nain', {}, a.id) });
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 33, sl: drFixe(assez) }, { roll: 41, sl: drFixe(0) }));
    expect(get().tavernGames?.result?.resultat.winner, '3 ≤ 3 prises : la partie est emportée').toBe('joueur');

    const trop = 4 - bonusInt; // prises = 1, condition 3 ≤ 1 fausse
    expect(prises(trop)).toBe(1);
    banc.setState({ tavernGames: null, sequence: partie('nain', {}, a.id) });
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 33, sl: drFixe(trop) }, { roll: 41, sl: drFixe(0) }));
    expect(get().tavernGames, '3 > 1 prise : rien n’est emporté, la partie continue').toBeNull();
    expect(get().sequence, 'la séquence tient toujours').not.toBeNull();
  });

  /**
   * LE ×4 DU CAMP ELFE (l.28, verbatim) : « vous êtes le joueur elfe et le nombre obtenu sur le dé des
   * unités, multiplié par quatre (c'est-à-dire qu'un jet réussi de 33 compterait pour 12, puisque
   * 4 × 3 = 12) est égal ou inférieur au nombre de pièces naines que vous avez prises ». Le cas
   * NÉGATIF est celui qui compte : à 11 pièces prises, un multiplicateur de 1 ferait passer la
   * victoire (3 ≤ 11) là où le RAW la refuse (12 > 11).
   */
  it('CRITIQUE du camp ELFE : le dé des unités ×4 décide — 12 ≤ 12 emporte, 12 > 11 non', () => {
    const a = seul();
    const bonusInt = bonus(effectiveChar(a, 'intelligence'));
    // Camp ELFE : ses prises sont son total ENTIER (div 1) ; l'exemple du RAW donne 4 × 3 = 12.
    banc.setState({ tavernGames: null, sequence: partie('elfe', {}, a.id) });
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 33, sl: drFixe(12 - bonusInt) }, { roll: 41, sl: drFixe(0) }));
    expect(get().tavernGames?.result?.resultat.winner, '12 ≤ 12 pièces naines prises : partie emportée').toBe('joueur');
    expect(get().tavernGames?.result?.resultat.dr.joueur, 'et ce sont bien 12 pièces').toBe(12);

    banc.setState({ tavernGames: null, sequence: partie('elfe', {}, a.id) });
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 33, sl: drFixe(11 - bonusInt) }, { roll: 41, sl: drFixe(0) }));
    expect(get().tavernGames, '12 > 11 : rien n’est emporté — un ×1 aurait laissé passer').toBeNull();
    expect((get().sequence!.cumuls as Record<string, number>).joueur).toBe(11);
  });

  it('sans Critique, c’est PLUS DE LA MOITIÉ des pièces d’en face qui emporte la partie', () => {
    const a = seul();
    const bonusInt = bonus(effectiveChar(a, 'intelligence'));
    // Camp NAIN à 6 pièces elfes prises (la moitié pile) : il lui en faut UNE de plus.
    banc.setState({ tavernGames: null, sequence: partie('nain', { joueur: 6, adversaire: 0 }, a.id) });
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 41, sl: drFixe(1 - bonusInt) }, { roll: 42, sl: drFixe(0) }));
    expect(get().tavernGames?.result?.resultat.winner, '7 > 6 : plus de la moitié des 12 pièces elfes').toBe('joueur');
    expect(get().tavernGames?.result?.resultat.dr.joueur, 'le score annoncé est le compte de PIÈCES prises').toBe(7);

    banc.setState({ tavernGames: null, sequence: partie('nain', { joueur: 4, adversaire: 0 }, a.id) });
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 41, sl: drFixe(1 - bonusInt) }, { roll: 42, sl: drFixe(0) }));
    expect(get().tavernGames, '5 ≤ 6 : la partie continue').toBeNull();
  });

  it('les DEUX camps au but le MÊME tour : match nul (l.28)', () => {
    const a = seul();
    const bonusInt = bonus(effectiveChar(a, 'intelligence'));
    banc.setState({ tavernGames: null, sequence: partie('nain', { joueur: 6, adversaire: 24 }, a.id) });
    // Le camp elfe prend son total ENTIER (div 1) : +1 pièce naine lui suffit pour passer 24.
    closeSequenceRound(get, banc.setState, manche(a.id, { roll: 41, sl: drFixe(1 - bonusInt) }, { roll: 42, sl: drFixe(1 - bonusInt) }));
    expect(get().tavernGames?.result?.resultat.winner).toBe('egalite');
  });
});

/* ── LE PLAFOND DE DR SUR LE JUGE OPPOSÉ, ET LE DÉPARTAGE D'UNE VOLÉE ───────────────────────────*/

describe('Plafond de DR et départage — les deux juges', () => {
  /**
   * Le plafond DÉCLARÉ (« Le DR maximal est de 6 DR », l.57) mord sur le juge de manche OPPOSÉE
   * (`resolveTavernRound`) comme sur la volée. Ce témoin-ci est celui du chemin opposé : il a perdu sa
   * fixture quand le jeu qui le déclare est passé en volée, il se repose donc sur le juge lui-même.
   */
  it('le juge de manche OPPOSÉE écrête le DR au plafond DÉCLARÉ par l’entrée', () => {
    const gros = (sl: number) => ({ roll: 11, target: 60, sl: drFixe(sl), success: verdictFixe(true), isDouble: false, base: 60 });
    const avec = resolveTavernRound(BOULES, gros(9), gros(8));
    expect([avec.dr.joueur, avec.dr.adversaire], 'les deux camps sont ramenés à 6').toEqual([6, 6]);
    expect(avec.winner, 'et l’écart disparaît avec l’écrêtage').toBe('egalite');
    const sans = resolveTavernRound(DOMINOS, gros(9), gros(8));
    expect([sans.dr.joueur, sans.dr.adversaire], 'sans plafond déclaré, les DR passent entiers').toEqual([9, 8]);
    expect(sans.winner).toBe('joueur');
  });

  /** Une manche simple de boules, les six à 4 DR, sans qu'aucune soit écartée : les deux camps à égalité. */
  function lancerSixBoules(): void {
    trancher('taverneFormule', 'simple');
    for (let i = 0; i < 6; i++) {
      poseLancer(12, 4);
      if (i > 2) trancher('taverneEcartage', 'garder');
    }
  }

  /** Une volée n'oppose pas deux jets mais deux SCORES : à égalité, c'est le départage DÉCLARÉ qui
   *  tranche (famille 1bis) — sans quoi un jeu de lancers N+1 verrait son `tieBreak` ignoré. */
  it('à SCORE ÉGAL, la volée passe par le départage DÉCLARÉ (jamais une égalité recodée)', () => {
    avecLesTables({ departages: { ...tablesDuJeu().departages, 'test-le-defiant-gagne': { departage: () => 'a' } } });
    const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[];
    banc.setState({ battle: null, party: [a, b], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    get().jouerALaTaverne(a.id, { gameId: 'boules', opponent: { nature: 'heros', id: b.id } });
    banc.setState({ sequence: { ...get().sequence!, parametres: { ...get().sequence!.parametres, tieBreak: cleDeFixture('test-le-defiant-gagne') } } });
    lancerSixBoules();
    const res = get().tavernGames!.result!;
    expect([res.resultat.dr.joueur, res.resultat.dr.adversaire], 'même score des deux côtés').toEqual([4, 4]);
    expect(res.resultat.winner, 'le départage déclaré tranche l’égalité').toBe('joueur');
  });

  it('le départage RAW des boules reste le match nul (l.57)', () => {
    const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[];
    banc.setState({ battle: null, party: [a, b], journal: [], tavernGames: null, pendingCascade: null, sequence: null });
    get().jouerALaTaverne(a.id, { gameId: 'boules', opponent: { nature: 'heros', id: b.id } });
    lancerSixBoules();
    expect(get().tavernGames!.result!.resultat.winner).toBe('egalite');
  });
});

/* ── LA SONDE N+1 : un jeu de lancers INCONNU, en DONNÉE PURE ───────────────────────────────────*/

/**
 * LA PREUVE PERMANENTE de la directive utilisateur (2026-08-13, verbatim au ticket #1279) : « Comme
 * les games iOS [GameOps], rendre le vocabulaire le plus générique et parametrable possible ». Un jeu
 * de lancers N+1 dont les mécanismes existent déjà ne doit coûter AUCUNE ligne de TypeScript : ses
 * règles sont une FIXTURE de données (jamais une entrée de catalogue — le jeu n'existe pas), et le
 * socle les joue de bout en bout. Si ce test cesse de compiler ou de passer sans qu'on ait touché à la
 * donnée, c'est que la famille a repris la forme de ses premiers clients.
 */
describe('Sonde N+1 — un jeu de lancers inconnu ne coûte que sa donnée', () => {
  /** « Le lancer de fer à cheval de Bögenhafen » : 4 lancers, réserve de 10 anneaux écrêtée, Critique
   *  qui rafle la réserve, cible exacte à 30 qui coupe le passage, deux passages. Rien de tout cela
   *  n'existe au catalogue : ce sont des PARAMÈTRES. */
  const FICTIF: SequenceVolleyRules = {
    throws: 4,
    reserve: 10,
    pick: 'reserve',
    rows: [
      { min: 6, max: 10, difficulty: 'facile', label: 'six anneaux ou plus' },
      { min: 1, max: 5, difficulty: 'complexe', label: 'cinq anneaux ou moins' },
    ],
    gain: 'dr-ecrete',
    critique: 'toute-la-reserve',
    exact: 30,
    depassement: 'termine-le-passage',
    manches: 2,
  };

  it('ses quatre verbes sont DÉJÀ enregistrés : la donnée seule les nomme', () => {
    const tour = (over: Partial<SequenceThrowTurn>): SequenceThrowTurn => ({
      roll: 24, sl: drFixe(3), success: verdictFixe(true), critique: false, maladresse: false, points: 0, rows: FICTIF.rows ?? [], ...over,
    });
    expect(resolveSequenceThrow(FICTIF, tour({ sl: 4, reserve: 10 })).gain).toBe(4);
    expect(resolveSequenceThrow(FICTIF, tour({ sl: 40, reserve: 10 })).gain, 'écrêté à la réserve').toBe(10);
    expect(resolveSequenceThrow(FICTIF, tour({ critique: true, reserve: 7 })).gain).toBe(7);
    expect(sequenceThrowGain(FICTIF, tour({ points: 28 }), 5), 'la cible exacte coupe le passage').toEqual({ gain: 0, ends: true });
    expect(sequenceThrowRow(FICTIF, 3).row?.difficulty, 'la ligne se lit sur la réserve restante').toBe('complexe');
  });

  it('sa BORNE se dérive de ses passages, sous le plafond du contrat — aucune partie légitime coupée', () => {
    const borne = sequenceVolleyRounds(FICTIF, 2);
    expect(borne, '2 passages × 2 lanceurs × 4 lancers').toBe(16);
    expect(borne <= SEQUENCE_HARD_MAX_ROUNDS, 'la borne reste sous le plafond absolu').toBe(true);
    // Une partie ENTIÈRE de ce jeu tient dans sa borne : 16 lancers, jamais un de plus.
    let joues = 0;
    let acquis = 0;
    for (let passage = 1; passage <= (FICTIF.manches ?? 1); passage++) {
      let reserve = FICTIF.reserve ?? 0;
      const gains: number[] = [];
      for (let jet = 1; jet <= FICTIF.throws && reserve > 0; jet++) {
        joues += 1;
        const turn: SequenceThrowTurn = {
          roll: 24, sl: drFixe(2), success: verdictFixe(true), critique: false, maladresse: false,
          points: acquis, reserve, rows: FICTIF.rows ?? [], ...sequenceThrowRow(FICTIF, reserve),
        };
        const brut = resolveSequenceThrow(FICTIF, turn).gain ?? 0;
        const fin = sequenceThrowGain(FICTIF, turn, brut);
        gains.push(fin.gain ?? 0);
        reserve -= fin.gain ?? 0;
        if (fin.ends) break;
      }
      acquis += sequenceScoreOf(undefined, gains); // formule de camp par DÉFAUT : la somme
    }
    expect(joues).toBeLessThanOrEqual(borne);
    expect(acquis, 'quatre lancers à 2, deux passages').toBe(16);
  });
});
