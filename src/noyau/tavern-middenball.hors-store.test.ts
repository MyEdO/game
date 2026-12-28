/**
 * MIDDENBALL (NADJ 16 l.117-119) — le jeu d'ÉQUIPE par le socle de séquence (#1279 S1bis). Règle
 * verbatim : « chaque tour, tous les joueurs effectuent un Test de **Corps à corps (Bagarre)
 * Accessible (+20)** ou d'**Athlétisme Intermédiaire (+0)**. On additionne le nombre de DR obtenus
 * pour chaque équipe. L'équipe qui obtient le total le plus élevé gagne +1 Avantage pour le tour
 * suivant (en utilisant les règles habituelles relatives à l'Avantage), et marquera un but si son
 * total est de +25 ou plus. Une partie dure deux mi-temps de trois tours chacune […]. »
 *
 * COMPOSITION DES CAMPS : chaque camp est complété à 11 par des figurants PNJ à valeur simple ; les
 * héros portent leurs jets, les figurants roulent en témoins auto. La décision et sa citation vivent
 * au code qu'elle règle (`noyau/tavernFlow.ts`, section « JEUX D'ÉQUIPE »). L'effectif (11) est RAW et
 * vit en donnée ; seule la VALEUR des figurants est maison, et elle est éditable.
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { findTavernGameById, type CampDeTaverne } from '../engine/tavernGame';
import { tavernGameValue } from './tavernFlow';
import { pnjAuProfil } from './monde/sceneNpc';
import type { BatchParticipant, CascadeStep } from './pendings/cascade';
import type { Combatant } from '../engine/types';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { libelleDeRangee } from './jetsEnVue';
import { testSkillLabel } from '../data';
import { verdictFixe, drFixe } from '../engine/tests.testkit';
import { redigerLEntree } from '../hote/journal';
import { entreeDeJalon } from '../engine/journal';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const get = () => banc.getState();
const MIDDENBALL = findTavernGameById('middenball')!;

function equipe(n: number): Combatant[] {
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, n) as Combatant[];
  party.forEach((h) => { poserLElan(h, 0); });
  banc.setState({ battle: null, party, journal: [], tavernGames: null, pendingCascade: null, sequence: null });
  return party;
}

const etape = (): CascadeStep => get().pendingCascade!.participants[get().pendingCascade!.cursor];
const bande = (): CascadeStep | undefined => get().pendingCascade?.participants.find((s) => s.kind === 'taverneRound');

/** Tranche tous les CHOIX d'option ouverts (la bande du tour est appendée par le dernier). */
function choisir(option: number): void {
  for (let i = 0; i < 8; i++) {
    const cur = get().pendingCascade?.participants[get().pendingCascade!.cursor];
    if (!cur || cur.kind !== 'taverneOption') return;
    get().jetRegler('cascade', 'choix', String(option), cur.id);
    get().jetValider('cascade');
  }
}

/** Pose le DR de CHAQUE rangée de la bande du tour, puis la clôt. */
function poseTour(drHeros: number, drFigurantMien: number, drFigurantSien: number): void {
  const pc = get().pendingCascade!;
  const idx = pc.participants.findIndex((s) => s.kind === 'taverneRound');
  const band = pc.participants[idx];
  const rows = band.participants!.map((r: BatchParticipant) => {
    const sien = r.id.startsWith('figurant-o-');
    const figurant = r.id.startsWith('figurant-');
    const sl = sien ? drFigurantSien : figurant ? drFigurantMien : drHeros;
    return { ...r, result: { roll: 11, target: r.target!, sl: drFixe(sl), success: verdictFixe(true) } };
  });
  const participants = [...pc.participants];
  participants[idx] = { ...band, participants: rows };
  banc.setState({ pendingCascade: { ...pc, participants, cursor: idx } });
  get().jetValider('cascade');
}

beforeEach(() => {
  seedBattleRng(7);
  banc.setState({ battle: null, pendingCascade: null, sequence: null } as never);
});

describe('Middenball — les camps, le tour, la somme (NADJ 16 l.117-119)', () => {
  it('l’entrée de données porte la règle : 11 par camp, deux options de Test, somme, but à 25, 2×3 tours', () => {
    expect(MIDDENBALL.team?.size, '« deux équipes de 11 joueurs » (l.119)').toBe(11);
    expect(MIDDENBALL.options?.map((o) => [o.test.skill, o.test.difficulty])).toEqual([
      [{ id: 'corps-a-corps', spec: 'bagarre' }, 'accessible'], // « Corps à corps (Bagarre) Accessible (+20) »
      [{ id: 'athletisme' }, 'intermediaire'], // « ou d'Athlétisme Intermédiaire (+0) »
    ]);
    expect(MIDDENBALL.campScore, '« On additionne le nombre de DR obtenus pour chaque équipe »').toBe('sum');
    expect(MIDDENBALL.scoreThreshold, '« marquera un but si son total est de +25 ou plus »').toBe(25);
    expect(MIDDENBALL.phases, '« deux mi-temps de trois tours chacune »').toEqual({ count: 2, rounds: 3 });
  });

  it('le tour s’ouvre sur le CHOIX de chaque héros, PUIS la bande — jamais un Test tranché à sa place', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });

    const pc = get().pendingCascade!;
    expect(pc.participants.map((s) => s.kind)).toEqual(['taverneOption', 'taverneOption']);
    expect(pc.participants.map((s) => s.actorId)).toEqual(party.map((h) => h.id));
    expect(pc.participants[0].options!.map((o) => o.label)).toEqual(['Corps à corps (Bagarre)', 'Athlétisme']);
    expect(bande(), 'aucune rangée montée avant que les options ne soient dites').toBeUndefined();
  });

  it('la bande du tour porte 11 rangées par camp : les héros à jouer, les figurants en TÉMOINS déjà roulés', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);

    const band = bande()!;
    const rows = band.participants!;
    expect(rows).toHaveLength(22); // 11 + 11 (l.119)
    const mien = rows.filter((r) => !r.id.startsWith('figurant-o-'));
    expect(mien, 'le camp du groupe est complété à 11').toHaveLength(11);
    for (const h of party) {
      const row = rows.find((r) => r.id === h.id)!;
      expect(row.interactive, 'les héros portent leurs jets').toBe(true);
      expect(row.result).toBeNull();
    }
    const figurants = rows.filter((r) => r.id.startsWith('figurant-'));
    expect(figurants).toHaveLength(20);
    for (const f of figurants) {
      expect(f.interactive, 'les figurants roulent en témoins auto').toBe(false);
      expect(f.result, 'et leur jet est DÉJÀ tombé').toBeTruthy();
      expect(f.base, 'leur valeur est celle de la fiche de l’habitué').toBe(tavernGameValue(pnjAuProfil('humain', 'h')!, findTavernGameById('middenball')!));
    }
    expect(get().sequence?.chargeUtile).toMatchObject({ teams: { joueur: expect.any(Array), adversaire: expect.any(Array) } });
  });

  it('l’OPTION choisie décide la Compétence ET la Difficulté de la rangée (Bagarre +20 vs Athlétisme +0)', () => {
    const party = equipe(1);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(1); // Athlétisme Intermédiaire (+0)
    const athle = bande()!.participants!.find((r) => r.id === party[0].id)!;
    expect(athle.teste.skill).toEqual({ id: 'athletisme' });
    expect(athle.difficulty).toBe('intermediaire');
    expect(athle.target).toBe(athle.base);

    banc.setState({ pendingCascade: null, sequence: null } as never);
    const party2 = equipe(1);
    get().jouerALaTaverne(party2[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0); // Corps à corps (Bagarre) Accessible (+20)
    const bagarre = bande()!.participants!.find((r) => r.id === party2[0].id)!;
    // La Spécialisation de la DONNÉE voyage sur la rangée : sa ligne et sa requête d'inversion
    // (`requeteDEtape`, LDB 12 l.42) lisent Corps à corps (Bagarre), jamais le Corps à corps nu.
    expect(bagarre.teste.skill).toEqual({ id: 'corps-a-corps', spec: 'bagarre' });
    expect(libelleDeRangee(bagarre.teste)).toBe(testSkillLabel({ skill: { id: 'corps-a-corps', spec: 'bagarre' } }));
    expect(bagarre.difficulty).toBe('accessible');
    expect(bagarre.target, 'la Difficulté (+20) entre dans la cible').toBe(bagarre.base! + 20);
  });

  it('SOMME par équipe, BUT au-delà de 25, +1 Avantage au camp qui l’emporte (l.119)', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    // 11 rangées à 3 DR = 33 (≥ 25) contre 11 rangées à 1 DR = 11.
    poseTour(3, 3, 1);

    const p = get().sequence!.chargeUtile as { last: { dr: Record<CampDeTaverne, number> } };
    expect(p.last).toEqual({ dr: { joueur: 33, adversaire: 11 } });
    expect(get().sequence!.cumuls, 'total ≥ 25 pour le camp le plus haut : un but').toEqual({ joueur: 1, adversaire: 0 });
    for (const h of party) expect(get().party.find((x) => x.id === h.id)!.advantage, '+1 Avantage pour le tour suivant').toBe(1);
    expect(get().journal).toContainEqual({ sorte: 'compte', compte: {
      flux: 'jeuDeTaverne', quoi: 'tour', jeu: { category: 'tavernGames', id: 'middenball' }, tour: 1, dr: { joueur: 33, adversaire: 11 }, but: 'joueur',
    } });
  });

  /**
   * L'AVANTAGE AGIT (l.119 : « en utilisant les règles habituelles relatives à l'Avantage » ;
   * LDB 14 l.215 : « +10 à un Test de Combat ou de Psychologie appropriés »). Il ne suffit pas de le COMPTER
   * sur la fiche : il doit entrer dans la CIBLE du tour suivant — et seulement pour un Test de Combat.
   */
  it('deux tours gagnés d’affilée : Avantage 2, pour le héros comme pour les figurants de son camp (LDB 14 l.204-209)', () => {
    const party = equipe(1);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    poseTour(3, 3, 1);
    choisir(0);
    poseTour(3, 3, 1);
    expect(get().party[0].advantage).toBe(2);
    const camps = () => (get().sequence!.chargeUtile as { advantage?: { player: number; opponent: number } }).advantage;
    expect(camps(), 'les figurants suivent la même suite').toEqual({ joueur: 2, adversaire: 0 });
    choisir(0);
    poseTour(1, 1, 1); // 11 contre 11 : égalité, chaque camp perd 1 (LDB 14 l.219)
    expect(get().party[0].advantage).toBe(1);
    expect(camps()).toEqual({ joueur: 1, adversaire: 0 });
    choisir(0);
    poseTour(1, 1, 3); // tour perdu : tout part
    expect(get().party[0].advantage).toBe(0);
    expect(camps()).toEqual({ joueur: 0, adversaire: 1 });
  });

  it('le camp qui PERD le tour : ses héros perdent leur Avantage (LDB 14 l.219, l.119 « règles habituelles »)', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    poseTour(3, 3, 1);
    for (const h of party) expect(get().party.find((x) => x.id === h.id)!.advantage).toBe(1);
    choisir(0);
    poseTour(1, 1, 3); // le camp d'en face l'emporte
    for (const h of party) expect(get().party.find((x) => x.id === h.id)!.advantage, 'tour perdu').toBe(0);
  });

  it('l’Avantage gagné entre dans la CIBLE du tour suivant — en Bagarre (Test de Combat) seulement', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0); // Bagarre
    const cibleT1 = bande()!.participants!.find((r) => r.id === party[0].id)!.target!;
    poseTour(3, 3, 1); // votre camp l'emporte : +1 Avantage

    expect(get().party.find((x) => x.id === party[0].id)!.advantage).toBe(1);
    choisir(0); // Bagarre au tour 2 : l'Avantage s'applique
    const rowT2 = bande()!.participants!.find((r) => r.id === party[0].id)!;
    expect(rowT2.target, 'cible du tour 2 = cible du tour 1 + 10').toBe(cibleT1 + 10);
    expect(ligneDe(rowT2.mods, refDeRegle('avantage'))?.value, 'la ligne est NOMMÉE').toBe(10);
  });

  it('l’Avantage n’entre PAS dans la cible d’un Athlétisme (ce n’est pas un Test de Combat)', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(1); // Athlétisme
    const cibleT1 = bande()!.participants!.find((r) => r.id === party[0].id)!.target!;
    poseTour(3, 3, 1);

    expect(get().party.find((x) => x.id === party[0].id)!.advantage).toBe(1);
    choisir(1); // Athlétisme au tour 2
    const rowT2 = bande()!.participants!.find((r) => r.id === party[0].id)!;
    expect(rowT2.target, 'Test « non approprié » : la cible ne bouge pas').toBe(cibleT1);
    expect(ligneDe(rowT2.mods, refDeRegle('avantage'))).toBeUndefined();
  });

  /** SYMÉTRIE (l.119) : l'Avantage est gagné par une ÉQUIPE. Les figurants n'ont pas de fiche — leur
   *  camp le porte, sans quoi une équipe sans héros ne pourrait jamais rien gagner. */
  it('l’Avantage d’un camp s’applique AUSSI à ses figurants — les deux camps, symétriquement', () => {
    const party = equipe(1);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    const figMien = () => bande()!.participants!.find((r) => r.id.startsWith('figurant-p-'))!;
    const figSien = () => bande()!.participants!.find((r) => r.id.startsWith('figurant-o-'))!;
    const cibleMienT1 = figMien().target!;
    const cibleSienT1 = figSien().target!;
    poseTour(1, 1, 3); // le camp d'EN FACE l'emporte (11×3 contre 11×1)

    choisir(0);
    expect(figSien().target, 'le camp adverse a gagné : ses figurants prennent +10').toBe(cibleSienT1 + 10);
    expect(figMien().target, 'le vôtre non').toBe(cibleMienT1);
    poseTour(3, 3, 1); // votre camp l'emporte à son tour

    choisir(0);
    expect(figMien().target, 'vos figurants prennent +10 à leur tour').toBe(cibleMienT1 + 10);
    expect(figSien().target, 'et le camp adverse retombe (l’Avantage vaut pour LE tour suivant)').toBe(cibleSienT1);
  });

  it('vos coéquipiers figurants jouent LEUR fiche (profil standard, LDB 77), jamais celle de l’adversaire', () => {
    const party = equipe(1);
    get().jouerALaTaverne(party[0].id, {
      gameId: 'middenball',
      opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'nain',
    });
    choisir(0);
    const rows = bande()!.participants!;
    const jeu = findTavernGameById('middenball')!;
    expect(rows.find((r) => r.id.startsWith('figurant-p-'))!.base, 'vos coéquipiers').toBe(tavernGameValue(pnjAuProfil('nain', 'n')!, jeu));
    expect(rows.find((r) => r.id.startsWith('figurant-o-'))!.base, 'le camp d’en face').toBe(tavernGameValue(pnjAuProfil('humain', 'h')!, jeu));
    expect(tavernGameValue(pnjAuProfil('nain', 'n')!, jeu)).not.toBe(tavernGameValue(pnjAuProfil('humain', 'h')!, jeu));
  });

  /** LA CONJONCTION du but (l.119) : « L'équipe qui obtient le total le plus élevé […] marquera un but
   *  si son total est de +25 ou plus » — les DEUX conditions, sur le MÊME camp. Deux équipes au-dessus
   *  de 25 : seule celle qui l'emporte marque. */
  it('les DEUX camps au-dessus de 25 : SEUL le vainqueur marque', () => {
    const party = equipe(1);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    poseTour(4, 4, 3); // 11×4 = 44 contre 11×3 = 33 : les deux ≥ 25

    const p = get().sequence!.chargeUtile as { last: { dr: Record<CampDeTaverne, number> } };
    expect(p.last).toEqual({ dr: { joueur: 44, adversaire: 33 } });
    expect(get().sequence!.cumuls, 'un seul but, pour le camp le plus haut').toEqual({ joueur: 1, adversaire: 0 });
  });

  it('total sous le seuil : l’équipe la plus haute gagne l’Avantage, mais AUCUN but', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    poseTour(2, 2, 1); // 22 contre 11 : le plus haut, mais < 25

    expect(get().sequence!.cumuls).toEqual({ joueur: 0, adversaire: 0 });
    expect(get().party.find((x) => x.id === party[0].id)!.advantage).toBe(1);
  });

  it('la partie dure SIX tours (deux mi-temps de trois) et se dénoue sur le compte des buts', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    const tours: number[] = [];
    for (let i = 0; i < 8 && get().sequence; i++) {
      tours.push(get().sequence!.manche);
      choisir(0);
      poseTour(3, 3, 1);
    }
    expect(tours).toEqual([1, 2, 3, 4, 5, 6]);
    expect(get().sequence, 'les deux mi-temps consommées, la séquence est retirée').toBeNull();
    const res = get().tavernGames!.result!;
    expect(res.resultat.winner).toBe('joueur');
    expect(res.resultat.dr.joueur, 'le score final EST le compte de buts').toBe(6);
    expect(res.resultat.dr.adversaire).toBe(0);
    expect(res.resultat.rounds).toBe(6);
    expect(res.partie).toEqual({ forme: 'equipe' });
    expect(redigerLEntree(entreeDeJalon(res)), 'des buts et des tours, accordés').toMatch(/ : 6 buts contre 0 en 6 tours\.$/);
  });

  it('le dénouement accorde ses unités au compte : 1 but', () => {
    const party = equipe(2);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    choisir(0);
    poseTour(3, 3, 1);
    // Cinq tours nuls (11 contre 11) : la partie se dénoue au sixième.
    choisir(0); poseTour(1, 1, 1);
    choisir(0); poseTour(1, 1, 1);
    choisir(0); poseTour(1, 1, 1);
    choisir(0); poseTour(1, 1, 1);
    choisir(0); poseTour(1, 1, 1);
    expect(get().sequence).toBeNull();
    expect(redigerLEntree(entreeDeJalon(get().tavernGames!.result!))).toMatch(/ : 1 but contre 0 en 6 tours\.$/);
  });

  it('GRAINE RÉELLE (aucun DR posé) : une partie entière se déroule, six tours, un vainqueur nommé', () => {
    seedBattleRng(11);
    const party = equipe(3);
    get().jouerALaTaverne(party[0].id, { gameId: 'middenball', opponent: { kind: 'profil', id: 'humain' }, allyProfil: 'humain' });
    for (let i = 0; i < 40 && get().pendingCascade; i++) {
      const cur = etape();
      if (cur.kind === 'taverneOption') get().jetRegler('cascade', 'choix', '0', cur.id);
      else if (cur.participants) {
        for (const row of cur.participants) if (row.interactive !== false && !row.result) get().jetLancer('cascadeEnBande', row.id);
      }
      get().jetValider('cascade');
    }
    expect(get().sequence).toBeNull();
    const res = get().tavernGames!.result!;
    expect(res.resultat.rounds).toBe(6);
    expect(['joueur', 'adversaire', 'egalite']).toContain(res.resultat.winner);
    expect(res.resultat.dr.joueur + res.resultat.dr.adversaire, 'des buts ont pu tomber, jamais des DR bruts').toBeLessThanOrEqual(6);
  });
});
