/**
 * Jeux de taverne (NADJ 54) — câblage du noyau : une partie est une SÉQUENCE (socle `sequenceCore`,
 * #1279) dont chaque manche s'ouvre en fenêtre ; elle se joue de bout en bout via `drain()` (patron
 * `port-sell-cargo.hors-store.test.ts`). Une manche est une BANDE, une rangée par camp : chaque
 * siège joue son jet, celui de la SALLE tombe seul à l'ouverture (#579) ; la ré-opposition sous influence
 * (Chance « +1 DR ») est vérifiée contre `resolveOpposed`.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanDe, plafondDElan, poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import { pluriel } from '../i18n';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { bourseOf } from '../engine/bourse';
import { formatMoney, fromBrass, toBrass } from '../engine/money';
import { partyMoneyTotal } from './bourseFlow';
import { verserEnBourse } from './bourse.testkit';
import { seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { resolveOpposed } from '../engine/testOppose';
import { jete, drFixe, verdictFixe } from '../engine/tests.testkit';
import { activeSequence, sequenceAbandonOf } from './sequenceCore';
import { HABITUE } from './taverne/partie';
import { tavernPartieEnCours, tavernParams, type ReglageDePartie } from './tavernFlow';
import { TAVERN_FAST_RULE } from '../engine/tavernGame';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { setRule, resetRule } from '../engine/policy';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { findTavernGameById } from '../engine/tavernGame';
import { bonus } from '../engine/characteristics';
import { skillBaseValue } from '../engine/skills';
import { taverneEnVue, tavernGameValue } from './tavernFlow';
import { applyEffects } from './effets/effets';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { entreeDeJalon } from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { jetsEnVue } from './jetsEnVue';
import { avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { catalogueDeTaverne, TORCHON_DE_FIXTURE } from './torchonDeFixture.testkit';
import { garanti } from '../lib/garanti';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'jeux-de-taverne': true }) }); });

const get = () => banc.getState();
/** La rangée du camp `id` dans la manche ouverte. */
const rangeeDe = (id: string) => garanti(get().pendingCascade?.participants[0].participants?.find((r) => r.id === id), id, 'rangée de la manche');

const tick = () => new Promise<void>((r) => setTimeout(r, 0));
async function drain(): Promise<void> {
  for (let i = 0; i < 60; i++) {
    avanceEtapeCascade(get);
    await tick();
  }
}

function twoHeroes(): [Combatant, Combatant] {
  const all = tousLesHerosDeScenario(idsDeTest);
  return [all[0] as Combatant, all[1] as Combatant];
}

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [], tavernGames: null, pendingCascade: null });
  seedBattleRng(3);
});

describe('la salle à un seul jeu (Effet `openTavernGames`, `jeu`)', () => {
  it('le jeu nommé est seul offert, à sa mise, avant comme après la partie', async () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    for (const h of [a, b]) verserEnBourse(get, banc.setState, h.id, { gold: 5, silver: 0, brass: 0 });
    applyEffects(get, banc.setState, [{ type: 'openTavernGames', jeu: { id: 'al-zahr', stakeBrass: 24 } }]);
    const offerts = () => taverneEnVue(get(), get().catalogue)!.tables.map((table) => [table.id, table.joueurs[0].mise]);
    expect(offerts()).toEqual([['al-zahr', 24]]);
    const defier = (gameId: 'al-zahr' | 'dominos') => ({ gameId, opponent: { nature: 'heros', id: b.id }, stakeBrass: 24 } as const);
    get().jouerALaTaverne(a.id, defier('dominos'));
    expect([get().refus?.raison, get().sequence]).toEqual([expect.objectContaining({ motif: 'offreAbsente' }), null]);
    get().jouerALaTaverne(a.id, defier('al-zahr'));
    await drain();
    expect(get().tavernGames?.result?.jeu.id).toBe('al-zahr');
    expect(offerts().map(([id]) => id)).toEqual(['al-zahr']);
  });
});

describe('jouerALaTaverne', () => {
  it('HÉROS contre HÉROS : la manche s’ouvre en BANDE, aucun jet lancé d’avance', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().ouvrirLesJeux();
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'heros', id: b.id }, stakeBrass: 20 });
    expect(get().tavernGames?.result).toBeNull();
    expect(get().pendingCascade).not.toBeNull();
    const step = get().pendingCascade!.participants[0];
    expect(step.kind).toBe('taverneRound');
    expect(step.participants!.map((r) => r.id)).toEqual([a.id, b.id]);
    expect(step.participants!.every((r) => r.result === null), 'aucun camp n’est roulé d’avance').toBe(true);
    expect(step.groupOwner, 'deux porteurs : la fenêtre est partagée').toBe(true);
    expect(get().pendingCascade!.purpose).toBe('sequence');
    // L'état de séquence PORTE la partie (persisté avec la sauvegarde), la mise comprise.
    expect(get().sequence?.definition).toBe('tavern');
  });

  it('partie entre compagnons : issue stockée après la cascade, gagnant cohérent, argent du groupe inchangé', async () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    verserEnBourse(get, banc.setState, a.id, { gold: 5, silver: 0, brass: 0 });
    const purseBefore = toBrass(partyMoneyTotal(get));
    get().ouvrirLesJeux();
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'heros', id: b.id }, stakeBrass: 20 });
    await drain();
    const res = get().tavernGames?.result;
    expect(res).toBeTruthy();
    expect(res!.jeu).toEqual({ category: 'tavernGames', id: 'dominos' });
    expect(['joueur', 'adversaire', 'egalite']).toContain(res!.resultat.winner);
    expect(toBrass(partyMoneyTotal(get))).toBe(purseBefore);
  });

  it('bras de fer (Test étendu) : plusieurs manches, premier à 10 DR cumulés', async () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    await drain();
    const res = get().tavernGames!.result!;
    expect(res.resultat.rounds).toBeGreaterThanOrEqual(1);
    expect(Math.max(res.resultat.dr.joueur, res.resultat.dr.adversaire)).toBeGreaterThanOrEqual(10); // cible atteinte
  });

  it('Test opposé RÉEL (#579) : contre la SALLE, le jet adverse est tombé AVANT que le joueur ne lance', () => {
    const [a] = twoHeroes();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    expect(rangeeDe(a.id).result, 'le joueur n’a pas encore lancé SON jet').toBeNull();
    expect(rangeeDe(HABITUE)).toMatchObject({ interactive: false, label: 'Elfe (haut et sylvain)', result: { roll: expect.any(Number) } });
  });

  it('habitué au profil standard : jet tombé porté par sa fiche, sous son nom', () => {
    const [a] = twoHeroes();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'cerevis', opponent: { nature: 'profil', id: 'humain' } });
    expect(rangeeDe(HABITUE)).toMatchObject({ interactive: false, label: 'Humain', result: { roll: expect.any(Number) } });
  });

  it('ORACLE RAW : l’habitué joue la valeur de SON profil standard — Pari non acquis = Int (LDB 77 l.23 Nain 30, l.45 Elfe 40)', () => {
    const [a] = twoHeroes();
    const valeurAuProfil = (profil: string) => {
      banc.setState({ party: [a], sequence: null, pendingCascade: null });
      get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'profil', id: profil } });
      return activeSequence<{ opponentValue: number }>(get)!.chargeUtile.opponentValue;
    };
    expect(valeurAuProfil('nain')).toBe(30);
    expect(valeurAuProfil('elfe-haut-et-sylvain')).toBe(40);
  });

  it('jeu d’ÉQUIPE : les coéquipiers jouent LEUR profil ; sans lui, la partie est REFUSÉE en le nommant (#1882)', () => {
    const [a] = twoHeroes();
    banc.recomposer(catalogueDeTaverne());
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: TORCHON_DE_FIXTURE.id, opponent: { nature: 'profil', id: 'humain' } });
    expect(get().sequence, 'aucune partie sans profil de coéquipier').toBeNull();
    expect(get().refus?.raison).toEqual({ motif: 'equipeSansCoequipier', jeu: { id: TORCHON_DE_FIXTURE.id } });
    get().jouerALaTaverne(a.id, { gameId: TORCHON_DE_FIXTURE.id, opponent: { nature: 'profil', id: 'humain' }, allyProfil: 'elfe-haut-et-sylvain' });
    const p = activeSequence<{ opponentValue: number; allyValue: number }>(get)!.chargeUtile;
    expect([p.opponentValue, p.allyValue], 'Projectiles non acquis = CT : Humain 30 en face, Elfe 40 à vos côtés (LDB 77 l.13, l.43)').toEqual([30, 40]);
  });

  it('Chance « +1 DR » RÉ-OPPOSE le jet du joueur contre le jet tombé de l’adversaire — jamais un second tirage', () => {
    const [a] = twoHeroes();
    a.fortune = 3;
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    get().jetLancer('cascadeEnBande', a.id);
    const before = rangeeDe(a.id);
    const aT = jete(rangeeDe(HABITUE).result);
    get().jetAjouterUnDR('cascadeEnBande', a.id);
    const after = jete(rangeeDe(a.id).result);
    expect(rangeeDe(HABITUE).result, 'le jet adverse ne bouge pas').toEqual(aT);
    // Le DR propre du défenseur monte de +1 (Chance, LDB 17 l.24) — jamais un nouveau jet de l'adversaire.
    expect(after.sl).toBe(before.result!.sl + 1);
    expect(after.roll).toBe(before.result!.roll); // même dé, la Chance n'en tire pas un autre
  });

  /**
   * #1153 L2 — DÉPARTAGE HOMOGÈNE. `LDB 12 l.160` (verbatim `12 - Tests.md`) : « Si les deux
   * participants obtiennent le même DR, c'est le groupe avec la Compétence ou la Caractéristique la
   * plus élevée qui l'emporte. » Les DEUX camps doivent donc opposer une COMPÉTENCE : depuis #1279 S1
   * les deux rangées de la BANDE la portent, chacune posée par le monteur canonique (`step.base` =
   * `skillBaseValue`). L'État (−10 d'Empoisonné, LDB 16) est un modificateur : il vit dans la CIBLE.
   * Au régime RAPIDE (NADJ 54 l.11) : les Dominos y jouent sans leur clause d'égalité (NADJ 63 l.7), qui
   * remplace sinon le départage général.
   */
  it('DR égal : les DEUX rangées opposent leur Compétence NUE — l’État ne vole pas la manche (LDB 12 l.160)', () => {
    reglerLaPartie(TAVERN_FAST_RULE, true);
    departageParLaNue();
  });
  function departageParLaNue(): void {
    const [a, b] = twoHeroes();
    poserLEtat(a, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(b, COND.empoisonne, 1, catalogueDuProcessus(), { auteur: null });
    banc.setState({ party: [a, b] });
    const cat = get().catalogue;
    const game = findTavernGameById('dominos', cat)!;
    // Le défiant est le PLUS FAIBLE des deux — mais sa Compétence NUE dépasse la valeur de Test
    // EMPOISONNÉE de son vis-à-vis. C'est le piège du mixte, et il ne tient que si les deux nues
    // diffèrent : l'assertion le VERROUILLE au lieu de le supposer.
    const nue = (h: Combatant): number => skillBaseValue(h, { skill: game.skill! }, cat);
    const [faible, fort] = nue(a) <= nue(b) ? [a, b] : [b, a];
    expect(nue(faible), 'les deux nues diffèrent, sinon rien ne trancherait').toBeLessThan(nue(fort));
    expect(tavernGameValue(faible, game, cat), 'l’État n’entre pas dans la NUE').toBe(nue(faible) - 10);
    expect(tavernGameValue(fort, game, cat)).toBe(nue(fort) - 10);
    get().jouerALaTaverne(faible.id, { gameId: 'dominos', opponent: { nature: 'heros', id: fort.id } });
    const pc = get().pendingCascade!;
    const band = pc.participants[0];
    const rb = band.participants!.find((r) => r.id === faible.id)!;
    const ra = band.participants!.find((r) => r.id === fort.id)!;
    expect(rb.base).toBe(nue(faible)); // Compétence NUE de chaque camp, posée par le monteur…
    expect(ra.base).toBe(nue(fort));
    expect(rb.target).toBe(nue(faible) - 10); // …et l'État dans la CIBLE, des deux côtés (invariante)
    expect(ra.target).toBe(nue(fort) - 10);
    // DR ÉGAL POSÉ sur les deux rangées : seule la Compétence NUE peut trancher.
    const pose = (r: typeof rb) => ({ ...r, result: { roll: 11, target: r.target, sl: drFixe(2), success: verdictFixe(true) } });
    banc.setState({ pendingCascade: { ...pc, participants: [{ ...band, participants: [pose(rb), pose(ra)] }] } });
    get().jetValider('cascade');
    expect(get().tavernGames!.result!.resultat.winner, 'la nue la plus haute l’emporte').toBe('adversaire');
  }

  /** Au régime RAPIDE (NADJ 54 l.11) : aucune clause d'égalité déclarée, `resolveOpposed` juge seul. */
  it('zéro divergence de maths avec `resolveTavernRound` : le verdict final recompose EXACTEMENT depuis le jet adverse', async () => {
    reglerLaPartie(TAVERN_FAST_RULE, true);
    await recomposeDepuisLeJetAdverse();
  });
  async function recomposeDepuisLeJetAdverse(): Promise<void> {
    const [a] = twoHeroes();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'elfe-haut-et-sylvain' } });
    const { roll, target, sl, success } = jete(rangeeDe(HABITUE).result);
    const aT = { roll, target, sl, success, isDouble: false };
    await drain();
    const res = get().tavernGames!.result!;
    // Recompose le verdict SEUL depuis le jet adverse + le DR final connu du joueur (`res.dr.joueur`) —
    // même comparaison que `resolveOpposed` côté moteur (`engine/tavernGame.resolveTavernRound`).
    const opp = resolveOpposed({ roll: 0, target: 0, sl: drFixe(res.resultat.dr.joueur), success: verdictFixe(res.resultat.dr.joueur > 0), isDouble: false }, aT);
    const expectedWinner = opp.winner === 'attaquant' ? 'joueur' : opp.winner === 'defenseur' ? 'adversaire' : 'egalite';
    expect(res.resultat.winner).toBe(expectedWinner);
    expect(res.resultat.dr.adversaire).toBe(aT.sl); // aucun plafond déclaré : le DR adverse passe entier
  }
});

/**
 * LE BRAS DE FER, mécanique par mécanique (NADJ 57 l.7, verbatim) : « faites un Test opposé
 * étendu de Force Intermédiaire (+0) ; à chaque tour, ajoutez votre Bonus de Force au nombre de DR que
 * vous avez obtenus. Le gagnant de chaque tour gagne +1 Avantage […]. Le premier Personnage qui
 * atteint au moins 10 DR est le vainqueur. Pour chaque Bonus d'Endurance tours qui passent sans que
 * personne n'ait gagné, vous gagnez + 1 État *Exténué* […]. »
 *
 * Les manches sont POSÉES (aucun dé) : ce qui est mesuré est l'arithmétique de la partie, pas le RNG.
 */
describe('Bras de fer (NADJ 57 l.7)', () => {
  /** Pose le DR de chaque rangée de la manche ouverte, puis la clôt. */
  function poseManche(sl: Record<string, number>): void {
    const pc = get().pendingCascade!;
    const band = pc.participants[0];
    const rows = band.participants!.map((r) => ({
      ...r,
      result: { roll: sl[r.id] >= 0 ? 11 : 99, target: r.target!, sl: drFixe(sl[r.id]), success: verdictFixe(sl[r.id] >= 0) },
    }));
    banc.setState({ pendingCascade: { ...pc, participants: [{ ...band, participants: rows }] } });
    avanceEtapeCascade(get);
  }

  const cum = () => (get().sequence?.cumuls ?? {}) as Record<string, number>;

  it('le DR d’une manche PERDUE se RETIRE du cumul (LDB 12 l.174) — le plancher PAR MANCHE est mort', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    const bfA = bonus(a.characteristics.force);
    const bfB = bonus(b.characteristics.force);

    poseManche({ [a.id]: 3, [b.id]: 1 });
    const apres1 = cum().joueur;
    expect(apres1, 'DR de la manche + Bonus de Force (NADJ 57 l.7)').toBe(3 + bfA);
    expect(cum().adversaire).toBe(1 + bfB);

    // Manche PERDUE, DR NÉGATIF : « les DR obtenus à chaque Round sont additionnés » (LDB 12 l.174) —
    // le total BAISSE. Sous l'ancien plancher par manche (`Math.max(0, DR)`), il n'aurait pas bougé.
    poseManche({ [a.id]: -6, [b.id]: 2 });
    expect(cum().joueur, 'le cumul BAISSE').toBe(Math.max(0, apres1 + (-6 + bfA)));
    expect(cum().joueur).toBeLessThan(apres1);
  });

  it('la manche contre un héros, une bande, se projette en Test étendu (LDB 12 l.174)', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    expect(jetsEnVue(get())).toMatchObject([{ flux: 'cascadeEnBande', sorte: 'etendu' }]);
    avanceEtapeCascade(get, () => 50);
    expect(jetsEnVue(get())).toMatchObject([{ flux: 'cascadeEnBande', sorte: 'etendu' }]);
  });

  it('la manche contre un habitué se projette en Test étendu (LDB 12 l.174)', () => {
    const [a] = twoHeroes();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'profil', id: 'humain' } });
    expect(jetsEnVue(get())).toMatchObject([{ flux: 'cascadeEnBande', sorte: 'etendu' }]);
  });

  it('une manche sans valeur cible reste un Test opposé (NADJ 54-69)', () => {
    const [a] = twoHeroes();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'profil', id: 'humain' } });
    expect(jetsEnVue(get())).toMatchObject([{ flux: 'cascadeEnBande', sorte: 'oppose' }]);
  });

  it('le cumul est planché à 0 sur le TOTAL, jamais en dessous (LDB 12 l.174)', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    poseManche({ [a.id]: -20, [b.id]: 1 });
    expect(cum().joueur).toBe(0);
  });

  it('+1 Avantage au GAGNANT de chaque tour (NADJ 57 l.7), et à lui seul', () => {
    const [a, b] = twoHeroes();
    poserLElan(a, 0); poserLElan(b, 0);
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    poseManche({ [a.id]: 4, [b.id]: 1 });
    expect(get().party.find((h) => h.id === a.id)!.advantage).toBe(1);
    expect(get().party.find((h) => h.id === b.id)!.advantage ?? 0).toBe(0);
  });

  it('+1 État Exténué tous les (Bonus d’Endurance) tours sans vainqueur (NADJ 57 l.7)', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    const beA = bonus(a.characteristics.endurance);
    expect(beA, 'le harnais n’a de sens qu’avec un intervalle réel').toBeGreaterThan(1);
    // Manches SANS personne à 10 DR : l'État tombe à la manche dont le rang est un multiple du BE.
    for (let manche = 1; manche < beA; manche++) {
      poseManche({ [a.id]: 0, [b.id]: 0 });
      expect(hasCondition(get().party.find((h) => h.id === a.id)!, COND.extenue), `manche ${manche}`).toBe(false);
    }
    poseManche({ [a.id]: 0, [b.id]: 0 });
    expect(hasCondition(get().party.find((h) => h.id === a.id)!, COND.extenue), `manche ${beA}`).toBe(true);
  });

  /**
   * L'AUTRE moitié de la même phrase, mesurée sur le jeu réel : « Pour chaque Bonus d'Endurance tours
   * qui PASSENT **sans que personne n'ait gagné** » (NADJ 57 l.7). Le tour où quelqu'un GAGNE la partie n'est
   * pas un tour qui passe — même si son rang tombe pile sur l'intervalle d'Endurance.
   */
  it('la manche qui EMPORTE la partie n’inflige pas l’Exténué, même au rang du Bonus d’Endurance (NADJ 57 l.7)', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    const beA = bonus(a.characteristics.endurance);
    expect(beA).toBeGreaterThan(1);
    // Manches muettes jusqu'à l'avant-dernière, puis la manche du RANG D'INTERVALLE emporte les 10 DR.
    for (let manche = 1; manche < beA; manche++) poseManche({ [a.id]: 0, [b.id]: 0 });
    poseManche({ [a.id]: 10, [b.id]: 0 });
    expect(get().sequence, 'la partie est finie sur cette manche').toBeNull();
    expect(get().tavernGames!.result!.resultat.winner).toBe('joueur');
    expect(get().tavernGames!.result!.resultat.rounds).toBe(beA);
    expect(hasCondition(get().party.find((h) => h.id === a.id)!, COND.extenue), 'le vainqueur ne s’exténue pas du tour qu’il gagne').toBe(false);
    expect(hasCondition(get().party.find((h) => h.id === b.id)!, COND.extenue), 'ni le perdant : ce tour ne « passe » pas').toBe(false);
  });

  describe('qui porte plus d’Exténué que son Bonus d’Endurance s’effondre (MyEdO/game#2876)', () => {
    /** Deux manches nulles au bras de fer, de Bonus d’Endurance `be` : un Exténué toutes les `be` manches. */
    function deuxManches(be: readonly [number, number], opponent?: { nature: 'profil'; id: 'humain' }) {
      const [a, b] = twoHeroes();
      [a, b].forEach((h, i) => { h.characteristics.endurance = be[i] * 10; h.talents = []; });
      banc.setState({ party: opponent ? [a] : [a, b] });
      get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: opponent ?? { nature: 'heros', id: b.id } });
      const adverse = garanti(get().pendingCascade?.participants[0].participants?.find((r) => r.id !== a.id), 'bras-de-fer', 'rangée adverse').id;
      poseManche({ [a.id]: -4, [adverse]: -4 });
      expect(get().sequence, 'à égalité avec son Bonus, il tient').not.toBeNull();
      poseManche({ [a.id]: -4, [adverse]: -4 });
      return { a, b };
    }
    const issue = () => get().tavernGames?.result?.resultat.winner;

    it.each([[[1, 5], 'adversaire'], [[5, 1], 'joueur'], [[1, 1], 'egalite']] as const)('Bonus %j : %s', (be, attendu) => {
      const { a, b } = deuxManches(be);
      expect([get().sequence, issue()]).toEqual([null, attendu]);
      const tombes = [a, b].filter((_, i) => be[i] === 1).map((h) => h.id);
      expect(get().journal.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'jeuDeTaverne' && e.jalon.moment === 'arret' && e.jalon.cause === 'effondrement' ? [e.jalon.joueur.id] : []))).toEqual(tombes);
    });

    it('règle maison éteinte, la partie continue', () => {
      banc.recomposer(catalogueDuBanc({ 'jeux-de-taverne': true, 'effondrement-au-bras-de-fer': false }));
      deuxManches([1, 1]);
      expect([get().sequence === null, issue()]).toEqual([false, undefined]);
    });

    it('l’habitué au profil standard s’exténue comme le héros', () => {
      deuxManches([5, 5], { nature: 'profil', id: 'humain' });
      expect(get().sequence, 'Bonus d’Endurance 3 : il tient encore').not.toBeNull();
      for (let i = 0; i < 10 && get().sequence; i++) {
        const [mien, sien] = garanti(get().pendingCascade?.participants[0].participants, 'bras-de-fer', 'rangées');
        poseManche({ [mien.id]: -5, [sien.id]: -5 });
      }
      expect(issue()).toBe('joueur');
    });
  });

  it('premier à 10 DR cumulés : la partie s’achève sur SON nom (NADJ 57 l.7)', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    poseManche({ [a.id]: 5, [b.id]: 0 });
    expect(get().sequence, 'la partie continue sous la cible').not.toBeNull();
    poseManche({ [a.id]: 6, [b.id]: 0 });
    expect(get().sequence, 'cible atteinte : la séquence est retirée').toBeNull();
    const res = get().tavernGames!.result!;
    expect(res.resultat.winner).toBe('joueur');
    expect(res.resultat.dr.joueur).toBeGreaterThanOrEqual(10);
    expect(res.resultat.rounds).toBe(2);
    expect(res.partie).toEqual({ forme: 'etendu' });
    expect(redigerLEntree(entreeDeJalon(res))).toBe(`Le bras de fer — ${a.label} contre ${b.label}, gagné : ${res.resultat.dr.joueur} DR cumulés contre ${res.resultat.dr.adversaire} en 2 manches`);
  });

  it('une partie emportée en UNE manche le dit au singulier', () => {
    const [a, b] = twoHeroes();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    poseManche({ [a.id]: 10, [b.id]: 0 });
    const res = get().tavernGames!.result!;
    expect(redigerLEntree(entreeDeJalon(res))).toBe(`Le bras de fer — ${a.label} contre ${b.label}, gagné : ${res.resultat.dr.joueur} DR cumulés contre ${res.resultat.dr.adversaire} en 1 manche`);
  });

  /**
   * L'AVANTAGE DU BRAS DE FER (NADJ 57 l.7 : « Le gagnant de chaque tour gagne +1 Avantage, pouvant
   * être utilisé dans le cadre de cette partie de bras de fer, en suivant les règles normales ») : un
   * stock qui S'ADDITIONNE (LDB 14 l.202-207), plafonné (l.193-196), +10 par pion sur la cible du Test
   * (l.213), perdu en entier au tour perdu (l.217) et à la fin de la partie (l.217).
   */
  const adv = (id: string): number => elanDe(get().party.find((h) => h.id === id)!);
  const rangee = (id: string) => get().pendingCascade!.participants[0].participants!.find((r) => r.id === id)!;
  /** Deux héros dont l'Exténué d'intervalle (l.34) ne tombe pas avant le 5ᵉ tour : un État fait perdre
   *  tout l'Avantage (LDB 16 l.7), il masquerait la règle mesurée. */
  function endurants(): [Combatant, Combatant] {
    const [a, b] = twoHeroes();
    for (const h of [a, b]) { h.characteristics.endurance = 50; poserLElan(h, 0); }
    return [a, b];
  }
  /** `x` emporte le tour sans faire avancer le cumul : score de manche 0 contre −2 (DR + Bonus de Force). */
  function gagne(x: Combatant, y: Combatant): void {
    poseManche({ [x.id]: -bonus(x.characteristics.force), [y.id]: -bonus(y.characteristics.force) - 2 });
  }

  it('+1 Avantage par tour gagné, CUMULÉ : trois tours gagnés d’affilée = 3 (LDB 14 l.202-207)', () => {
    const [a, b] = endurants();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    for (let i = 0; i < 3; i++) gagne(a, b);
    expect(get().sequence, 'la partie court encore').not.toBeNull();
    expect(adv(a.id)).toBe(3);
    expect(adv(b.id)).toBe(0);
  });

  it('le gain s’arrête au plafond d’Avantage (LDB 14 l.193-196)', () => {
    const [a, b] = endurants();
    const plafond = plafondDElan(a);
    poserLElan(a, plafond - 1); poserLElan(b, 0);
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    gagne(a, b);
    gagne(a, b);
    expect(adv(a.id)).toBe(plafond);
  });

  it('l’Avantage entre dans la CIBLE du Test de Force, +10 par pion, ligne nommée (LDB 14 l.213)', () => {
    const [a, b] = endurants();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    const cibleA = rangee(a.id).target!;
    const cibleB = rangee(b.id).target!;
    gagne(a, b);
    gagne(a, b);
    expect(rangee(a.id).target, 'deux pions : +20').toBe(cibleA + 20);
    expect(ligneDe(rangee(a.id).mods, refDeRegle('avantage'))?.value).toBe(20);
    expect(rangee(b.id).target, 'le perdant n’a aucun pion').toBe(cibleB);
  });

  it('le tour PERDU fait perdre TOUS ses Avantages ; le tour sans gain en fait perdre 1 (LDB 14 l.217)', () => {
    // NADJ 57 l.7 « en suivant les règles normales » : la perte est la règle du socle, que le Test de
    // Force admet en déclarant l'Avantage.
    expect(tavernParams(findTavernGameById('bras-de-fer')!).avantage).toBe(true);
    const [a, b] = endurants();
    b.characteristics.force = a.characteristics.force; // départage par la valeur nue (LDB 12 l.160) : égal
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    gagne(a, b);
    gagne(a, b);
    expect(adv(a.id)).toBe(2);
    expect(rangee(a.id).base, 'mêmes valeurs nues').toBe(rangee(b.id).base);
    // Égalité parfaite : mêmes DR, mêmes Bonus de Force, mêmes valeurs nues. Personne ne gagne
    // d'Avantage ce tour : chacun en perd 1, plancher 0.
    poseManche({ [a.id]: -1, [b.id]: -1 });
    expect(adv(a.id), 'égalité : aucun Avantage gagné, 1 perdu').toBe(1);
    expect(adv(b.id), 'plancher 0').toBe(0);
    gagne(b, a);
    expect(adv(a.id), 'tour perdu : tout l’Avantage part').toBe(0);
    expect(adv(b.id)).toBe(1);
  });

  it('l’Avantage de la partie revient à 0 à son dénouement (LDB 14 l.217, NADJ 57 l.7)', () => {
    const [a, b] = endurants();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    gagne(a, b);
    expect(adv(a.id)).toBe(1);
    poseManche({ [a.id]: 10, [b.id]: -3 });
    expect(get().sequence, 'partie dénouée').toBeNull();
    expect(get().tavernGames!.result!.resultat.winner).toBe('joueur');
    expect(adv(a.id)).toBe(0);
  });

  it('ABANDON : la partie est perdue par celui qui renonce, et son Avantage revient à 0', () => {
    const [a, b] = endurants();
    banc.setState({ party: [a, b] });
    get().ouvrirLesJeux();
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    gagne(a, b);
    expect(adv(a.id)).toBe(1);
    expect(sequenceAbandonOf(get)?.title, 'sans mise : la partie, rien d’autre').toBe('Renoncer à la partie : elle est perdue.');
    get().jetRegler('cascade', 'abandon', true);
    expect(get().sequence).toBeNull();
    expect(get().pendingCascade).toBeNull();
    const res = get().tavernGames!.result!;
    expect(res.resultat.winner, 'abandonner, c’est perdre').toBe('adversaire');
    expect(res.abandon).toBe(true);
    expect(adv(a.id)).toBe(0);
  });

  it('ABANDON : le résultat dit le cumul de la séquence, plancher 0, et les manches JOUÉES (LDB 12 l.174)', () => {
    const [a, b] = endurants();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    poseManche({ [a.id]: 1, [b.id]: 0 });
    poseManche({ [a.id]: -10, [b.id]: -9 });
    const cum = get().sequence!.cumuls as Record<string, number>;
    expect(cum.joueur, 'le total ne descend jamais sous 0').toBeGreaterThanOrEqual(0);
    get().jetRegler('cascade', 'abandon', true);
    const res = get().tavernGames!.result!;
    expect([res.resultat.dr.joueur, res.resultat.dr.adversaire]).toEqual([cum.joueur, cum.adversaire]);
    expect(redigerLEntree(entreeDeJalon(res))).toBe(`Le bras de fer — ${a.label} contre ${b.label}, perdu : ${a.label} abandonne. ${cum.joueur} DR cumulé${pluriel(cum.joueur)} contre ${cum.adversaire} en 2 manches`);
  });

  it('ABANDON avant toute manche jouée : le détail se réduit à l’abandon, et le journal dit le MÊME texte et l’issue', () => {
    const [a, b] = endurants();
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    get().jetRegler('cascade', 'abandon', true);
    const res = get().tavernGames!.result!;
    expect(get().journal[get().journal.length - 1]).toEqual(entreeDeJalon(res));
    expect(redigerLEntree(entreeDeJalon(res))).toBe(`Le bras de fer — ${a.label} contre ${b.label}, perdu : ${a.label} abandonne.`);
  });

  it('un État reçu en cours de partie fait perdre tout l’Avantage, et le journal le dit (LDB 16 l.7)', () => {
    const [a, b] = twoHeroes();
    for (const h of [a, b]) { h.characteristics.endurance = 15; poserLElan(h, 0); }
    banc.setState({ party: [a, b] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });
    gagne(a, b);
    const heros = get().party.find((h) => h.id === a.id)!;
    expect(hasCondition(heros, COND.extenue), 'Bonus d’Endurance 1 : Exténué à chaque tour sans vainqueur (NADJ 57 l.7)').toBe(true);
    expect(adv(a.id)).toBe(0);
    expect(get().journal.some((l) => l.sorte === 'fait' && l.fait.genre === 'avantage' && l.fait.cible === a.id && l.fait.total === 0 && l.fait.valeur < 0)).toBe(true);
  });

  it('contre un HABITUÉ (sans fiche suivie) : son Avantage de camp entre dans SON jet, tenu par la même règle', () => {
    const [a] = endurants();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'profil', id: 'humain' } });
    const valeur = (get().sequence!.chargeUtile as { opponentValue: number }).opponentValue;
    const adverse = () => jete(rangeeDe(HABITUE).result);
    expect(adverse().target, 'aucun Avantage au premier tour').toBe(valeur);
    poserContreLaSalle(-30); // l'habitué emporte le tour
    expect((get().sequence!.chargeUtile as { advantage?: { adversaire: number } }).advantage?.adversaire).toBe(1);
    expect(adverse().target, '+10 pour son pion').toBe(valeur + 10);
    const cibleA = rangeeDe(a.id).target!;
    // Le héros emporte le tour d'un point de score : l'habitué perd tout, le héros gagne +1.
    poserContreLaSalle(adverse().sl + bonus(valeur) - bonus(a.characteristics.force) + 1);
    expect((get().sequence!.chargeUtile as { advantage?: { adversaire: number } }).advantage?.adversaire).toBe(0);
    expect(adv(a.id)).toBe(1);
    expect(adverse().target).toBe(valeur);
    expect(rangeeDe(a.id).target, 'le pion du héros entre dans SA cible').toBe(cibleA + 10);
  });

  it('contre un HABITUÉ : son gain est le montant DÉCLARÉ par les ops `winner`, comme celui du héros (NADJ 57 l.7)', () => {
    const [a] = endurants();
    banc.setState({ party: [a] });
    get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'profil', id: 'humain' } });
    const seq = get().sequence!;
    const declare = { ...seq.parametres.rounds, winner: [{ op: 'gainAdvantage' as const, amount: 2 }] };
    banc.setState({ sequence: { ...seq, parametres: { ...seq.parametres, rounds: declare } } });
    const valeur = (get().sequence!.chargeUtile as { opponentValue: number }).opponentValue;
    const adverse = () => jete(rangeeDe(HABITUE).result);
    poserContreLaSalle(-30);
    expect((get().sequence!.chargeUtile as { advantage?: { adversaire: number } }).advantage?.adversaire).toBe(2);
    poserContreLaSalle(adverse().sl + bonus(valeur) - bonus(a.characteristics.force) + 1);
    expect(adv(a.id), 'le héros suit la même donnée').toBe(2);
  });

  it('contre un HABITUÉ, en Avantage de GROUPE : son gain de manche tombe, sa perte non (AA 84 l.12, l.41-43)', () => {
    setRule('combat-aa-avantage-groupe', true);
    try {
      const [a] = endurants();
      banc.setState({ party: [a] });
      get().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'profil', id: 'humain' } });
      const valeur = (get().sequence!.chargeUtile as { opponentValue: number }).opponentValue;
      const adverse = () => jete(rangeeDe(HABITUE).result);
      const camp = () => (get().sequence!.chargeUtile as { advantage?: { adversaire: number } }).advantage?.adversaire;
      poserContreLaSalle(-30);
      expect(camp(), 'l’habitué gagne la manche : sa réserve gagne').toBe(1);
      poserContreLaSalle(adverse().sl + bonus(valeur) - bonus(a.characteristics.force) + 1);
      expect(adv(a.id)).toBe(1);
      expect(camp(), 'aucune perte de manche en Avantage de groupe').toBe(1);
    } finally { resetRule('combat-aa-avantage-groupe'); }
  });

  /** Pose le DR du jet du challenger contre l'habitué, dont le jet est tombé, puis clôt la manche. */
  function poserContreLaSalle(sl: number): void {
    const pc = get().pendingCascade!;
    const step = pc.participants[0];
    const participants = step.participants!.map((r) => (r.id === HABITUE ? r
      : { ...r, result: { roll: sl >= 0 ? 11 : 99, target: r.target!, sl: drFixe(sl), success: verdictFixe(sl >= 0) } }));
    banc.setState({ pendingCascade: { ...pc, participants: [{ ...step, participants }] } });
    get().jetValider('cascade');
  }
});

/**
 * RÉ-ENTRÉE (#1279 S4, audit « architecture à rebours ») — le slot de séquence est UNIQUE
 * (`state.sequence`) et `startSequence` l'ÉCRASE. Ouvrir une seconde partie pendant qu'une première
 * courait la faisait donc DISPARAÎTRE sans verdict : mise engagée perdue, étape orpheline restée
 * dans la fenêtre à côté de celle de la nouvelle (sonde : une partie de fléchettes évaporée par un
 * bras-de-fer). Ce n'est pas une friction d'écran — c'est une partie détruite en silence.
 */
describe('#1279 S4 — une partie de taverne ne peut pas en écraser une autre', () => {
  beforeEach(() => {
    banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[], battle: null, sequence: null, pendingCascade: null });
  });

  it('une seconde partie ouverte en pleine partie est REFUSÉE — la première survit intacte', () => {
    const g = banc.getState;
    const [a, b] = g().party;
    g().jouerALaTaverne(a.id, { gameId: 'flechettes', opponent: { nature: 'heros', id: b.id } });
    expect(activeSequence<{ gameId: string }>(g)?.chargeUtile.gameId, 'la première partie doit être ouverte').toBe('flechettes');

    g().jouerALaTaverne(a.id, { gameId: 'bras-de-fer', opponent: { nature: 'heros', id: b.id } });

    expect(activeSequence<{ gameId: string }>(g)?.chargeUtile.gameId, 'la partie en cours ne doit PAS être écrasée').toBe('flechettes');
  });

  it('une partie DÉNOUÉE rouvre la porte — le refus tient à la partie en cours, pas à un verrou', () => {
    const g = banc.getState;
    const [a, b] = g().party;
    g().jouerALaTaverne(a.id, { gameId: 'flechettes', opponent: { nature: 'heros', id: b.id } });
    banc.setState({ sequence: null, pendingCascade: null }); // dénouement : le socle vide le slot

    g().jouerALaTaverne(a.id, { gameId: 'dominos', opponent: { nature: 'heros', id: b.id } });
    expect(activeSequence<{ gameId: string }>(g)?.chargeUtile.gameId).toBe('dominos');
  });
});

/**
 * LE MASQUE DU FORMULAIRE, sur TOUT le catalogue — pas sur le seul jeu dont on avait écrit le
 * prédicat. `tavernPartieEnCours` lit la SÉQUENCE, jamais le `kind` de l'étape surfacée : c'est ce
 * qui le rend vrai pour les familles de manche qui ne surfacent PAS `taverneRound` (choix d'option,
 * annonce de camp, effacement de marques, lancer de volée, tour de pot, Résistance à l'alcool). Le
 * prédicat par `kind` n'en couvrait qu'une sur onze — bouton « Jouer » vivant en pleine partie.
 */
describe('#1279 S4 — le formulaire est masqué pendant TOUTE partie, quel que soit le jeu', () => {
  beforeEach(() => {
    banc.setState({ party: tousLesHerosDeScenario(idsDeTest).slice(0, 2) as Combatant[], battle: null, sequence: null, pendingCascade: null });
  });

  it('hors partie, le formulaire est offert', () => {
    expect(tavernPartieEnCours(banc.getState())).toBe(false);
  });

  // Une partie dont TOUTES les rangées naissent témoins se dénoue dans le même tick (il ne reste
  // rien à masquer) : on n'affirme donc le masque que sur les parties qui SURVIVENT à leur
  // ouverture, et on mesure à part que le lot n'est pas vide — sans quoi la boucle passerait par
  // vacuité, ce qui est précisément la façon dont ce défaut avait survécu.
  const survivantes: string[] = [];
  for (const { id: jeu } of collectionDuCatalogue('tavernGames', catalogueDuBanc())) {
    it(`${jeu} : tant que la partie court, le formulaire est masqué`, () => {
      const g = banc.getState;
      const [a, b] = g().party;
      verserEnBourse(g, banc.setState, a.id, { gold: 0, silver: 5, brass: 0 });
      g().jouerALaTaverne(a.id, { gameId: jeu, opponent: { nature: 'heros', id: b.id }, stakeBrass: 24, tablePlayers: 2 });
      if (!activeSequence(g)) return; // partie dénouée dans le tick : plus rien à masquer
      survivantes.push(jeu);
      expect(tavernPartieEnCours(g()), `${jeu} : le bouton « Jouer » doit disparaître`).toBe(true);
    });
  }

  it('la boucle ci-dessus n’est PAS vide : plusieurs jeux laissent une partie en cours', () => {
    expect(survivantes.length).toBeGreaterThanOrEqual(6);
  });
});

/**
 * LA MISE DE TOUTE PARTIE (TAV 24 l.7) et L'ÉGALITÉ QUI SE REMISE (NADJ 68 l.7) : la mise va du perdant au gagnant, la
 * salle n'ayant pas de bourse ; à l'Impératrice écarlate, l'égalité appelle une autre mise ou l'abandon.
 */
describe('la mise d’une partie', () => {
  const MISE = 20;
  const CONTRE_LA_SALLE = { nature: 'profil', id: 'humain' } as const;
  const bourse = (id: string) => toBrass(bourseOf(get().party.find((h) => h.id === id)!));
  const courante = () => { const pc = get().pendingCascade; return pc?.participants[pc.cursor]; };
  const miseDite = (etape: CascadeStep | undefined) => (etape?.stake && 'values' in etape.stake ? etape.stake.values?.mise : undefined);
  const enjeu = () => miseDite(courante());
  const argent = (brass: number) => formatMoney(fromBrass(brass));

  beforeEach(() => { imposerLesD100(...Array<number>(400).fill(35)); });
  afterEach(() => { vi.restoreAllMocks(); });

  /** Le groupe de deux, la bourse de chacun à `bourses` sous. */
  function attables(bourses: [number, number]): [Combatant, Combatant] {
    const vides = twoHeroes().map((h) => ({ ...h, items: (h.items ?? []).map((it) => (it.money ? { ...it, money: { gold: 0, silver: 0, brass: 0 } } : it)) }));
    banc.setState({ party: vides });
    bourses.forEach((brass, i) => { if (brass) verserEnBourse(get, banc.setState, vides[i].id, { gold: 0, silver: 0, brass }); });
    return [get().party[0], get().party[1]];
  }

  const defier = (a: Combatant, gameId: 'dominos' | 'imperatrice-ecarlate', opponent: ReglageDePartie['opponent'], stakeBrass = MISE) =>
    get().jouerALaTaverne(a.id, { gameId, opponent, stakeBrass });

  /** Joue la manche ouverte : le challenger y fait `ecart` DR de plus que son vis-à-vis. */
  function manche(ecart: number): void {
    expect(courante()?.kind).toBe('taverneRound');
    const challenger = activeSequence<{ challengerId: string }>(get)!.chargeUtile.challengerId;
    avanceEtapeCascade(get, (etape, rangee) => {
      const autre = etape.participants?.find((r) => r.id === HABITUE)?.result?.sl ?? 2;
      const dr = rangee && rangee.id !== challenger ? autre : autre + ecart;
      return (Math.floor((rangee ?? etape).target! / 10) - dr) * 10 + 5;
    });
  }
  /** Tranche le pli ouvert de `qui`. */
  function pli(qui: Combatant, choix: 'remise' | 'abandon'): void {
    expect([courante()?.kind, courante()?.actorId]).toEqual(['tavernePotCoucher', qui.id]);
    avanceEtapeCascade(get, undefined, () => choix);
  }
  const vainqueur = () => { expect(get().sequence, 'la partie est dénouée').toBeNull(); return get().tavernGames?.result?.resultat.winner; };

  /** MUTATION : rendre `{}` de `tavernNetBrass`, ou remettre la mise à 0 hors pot (`preparerLaPartie`). */
  it.each([[1, 'joueur', 100 + MISE], [-1, 'adversaire', 100 - MISE]] as const)('contre la salle, écart de %i DR : %s, la seule bourse du challenger bouge', (ecart, issue, reste) => {
    const [a, b] = attables([100, 100]);
    defier(a, 'dominos', CONTRE_LA_SALLE);
    expect(enjeu()).toBe(argent(MISE));
    manche(ecart);
    expect([vainqueur(), bourse(a.id), bourse(b.id)]).toEqual([issue, reste, 100]);
  });

  /** MUTATION : ne verser que le mouvement du challenger (`tavernNetBrass`). */
  it.each([[1, 'joueur', 100 + MISE, 100 - MISE], [-1, 'adversaire', 100 - MISE, 100 + MISE]] as const)('contre un compagnon, écart de %i DR : %s, le perdant paie le gagnant', (ecart, issue, sienne, autre) => {
    const [a, b] = attables([100, 100]);
    defier(a, 'dominos', { nature: 'heros', id: b.id });
    manche(ecart);
    expect([vainqueur(), bourse(a.id), bourse(b.id)]).toEqual([issue, sienne, autre]);
  });

  it('l’abandon perd la mise engagée, au profit du compagnon', () => {
    const [a, b] = attables([100, 100]);
    defier(a, 'dominos', { nature: 'heros', id: b.id });
    get().jetRegler('cascade', 'abandon', true);
    expect([vainqueur(), bourse(a.id), bourse(b.id)]).toEqual(['adversaire', 100 - MISE, 100 + MISE]);
  });

  /** MUTATION : exiger une mise de tout jeu (`miseMinimale`). */
  it('à mise nulle, la partie se joue pour le plaisir', () => {
    const [a, b] = attables([100, 100]);
    defier(a, 'dominos', { nature: 'heros', id: b.id }, 0);
    expect(enjeu()).toBe('aucune');
    manche(1);
    expect([vainqueur(), bourse(a.id), bourse(b.id)]).toEqual(['joueur', 100, 100]);
  });

  /** MUTATION : plafonner à la seule bourse du challenger (`preparerLaPartie`). */
  it('la mise est plafonnée à la bourse du challenger, et à celle du compagnon', () => {
    const [a, b] = attables([100, 7]);
    defier(a, 'dominos', { nature: 'heros', id: b.id }, 50);
    expect(enjeu()).toBe(argent(7));
    banc.setState({ sequence: null, pendingCascade: null });
    defier(b, 'dominos', CONTRE_LA_SALLE, 50);
    expect(enjeu()).toBe(argent(7));
  });

  /** MUTATION : `verse: {}` ou l'enjeu « aucune » d'une seule forme de jeu (`tavernSettle`, `enjeuDeLaPartie`). */
  it.each(collectionDuCatalogue('tavernGames', catalogueDuBanc()).filter((g) => !g.pot).map((g) => [g.id, !!g.team] as const))('%s : la fenêtre dit la mise, et la bourse suit l’issue', (gameId, equipe) => {
    const [a] = attables([100, 100]);
    get().jouerALaTaverne(a.id, { gameId, opponent: CONTRE_LA_SALLE, stakeBrass: MISE, ...(equipe ? { allyProfil: 'humain' as const } : {}) });
    const enjeux = new Set(draineEtapes(get, 2000).flatMap((e) => miseDite(e) ?? []));
    const issue = vainqueur();
    expect([...enjeux][0]).toBe(argent(MISE));
    expect(enjeux).not.toContain('aucune');
    if (gameId !== 'imperatrice-ecarlate') expect(bourse(a.id)).toBe(100 + (issue === 'joueur' ? MISE : issue === 'adversaire' ? -MISE : 0));
  });

  /** MUTATION : rendre `'egalite'` du départage `remise` (`sequenceCore.ts`), ou ne pas compter la mise remise (`egaliteRemisee`). */
  it('Impératrice écarlate : l’égalité se remise, puis le gagnant empoche tout ce qui est engagé', () => {
    const [a, b] = attables([100, 100]);
    defier(a, 'imperatrice-ecarlate', { nature: 'heros', id: b.id });
    manche(0);
    expect(courante()!.options!.map((o) => o.label)).toEqual([`Remettre ${argent(MISE)}`, 'Abandonner la manche']);
    pli(a, 'remise');
    pli(b, 'remise');
    expect(enjeu(), 'la manche se rejoue, sur deux mises').toBe(argent(2 * MISE));
    expect([bourse(a.id), bourse(b.id)], 'les bourses ne bougent qu’au dénouement').toEqual([100, 100]);
    manche(1);
    expect([vainqueur(), bourse(a.id), bourse(b.id)]).toEqual(['joueur', 100 + 2 * MISE, 100 - 2 * MISE]);
  });

  /** MUTATION : lire le pli sans son joueur (`egaliteRemisee`, `actorId`). */
  it.each([['abandon', 'remise', 'adversaire', -MISE], ['remise', 'abandon', 'joueur', MISE], ['abandon', 'abandon', 'egalite', 0]] as const)('Impératrice écarlate, à l’égalité : le challenger choisit %s, son compagnon %s — %s', (mien, sien, issue, gain) => {
    const [a, b] = attables([100, 100]);
    defier(a, 'imperatrice-ecarlate', { nature: 'heros', id: b.id });
    manche(0);
    pli(a, mien);
    pli(b, sien);
    expect([vainqueur(), bourse(a.id), bourse(b.id)]).toEqual([issue, 100 + gain, 100 - gain]);
  });

  /** MUTATION : oublier ce qui est déjà engagé dans la solvabilité (`egaliteRemisee`, `offrirLaRemise`). */
  it('Impératrice écarlate : une bourse trop courte pour remiser abandonne, sans qu’on lui offre le choix', () => {
    const [a] = attables([MISE + 5, 100]);
    defier(a, 'imperatrice-ecarlate', CONTRE_LA_SALLE);
    manche(0);
    expect([vainqueur(), bourse(a.id)]).toEqual(['adversaire', 5]);
  });

  /** MUTATION : ne pas exiger de mise de l'égalité qui se remise (`miseMinimale`). */
  it('Impératrice écarlate : sans mise, ou contre un compagnon sans le sou, la partie est refusée et le dit', () => {
    const [a, b] = attables([100, 0]);
    defier(a, 'imperatrice-ecarlate', CONTRE_LA_SALLE, 0);
    expect([get().refus?.raison, get().sequence]).toEqual([{ motif: 'potSansMise', qui: nomDe(a) }, null]);
    defier(a, 'imperatrice-ecarlate', { nature: 'heros', id: b.id });
    expect([get().refus?.raison, get().sequence]).toEqual([{ motif: 'potSansMise', qui: nomDe(b) }, null]);
  });

  /** MUTATION : verser le perdant présumé à la borne du socle (`tavernSettle`). */
  it('Impératrice écarlate : la borne du socle interrompt la partie, et chacun garde ses mises', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuBanc({ 'jeux-de-taverne': true, 'taverne-bourse-habitues': 0 }) });
    const [a] = attables([100000, 0]);
    defier(a, 'imperatrice-ecarlate', CONTRE_LA_SALLE);
    for (let i = 0; i < 1000 && get().sequence; i++) {
      if (courante()?.kind === 'taverneRound') manche(0);
      else pli(a, 'remise');
    }
    expect([vainqueur(), bourse(a.id)]).toEqual(['egalite', 100000]);
  });

  /** MUTATION : ôter `specials` de l'entrée (`tavernGames.json`). */
  it('Impératrice écarlate : le Talent Tour des souvenirs rend le Test Facile pour son seul porteur (NADJ 68 l.9)', () => {
    const [a, b] = attables([100, 100]);
    banc.setState({ party: [{ ...a, talents: [...(a.talents ?? []), { talentId: 'tour-des-souvenirs', times: 1 }] }, b] });
    defier(a, 'imperatrice-ecarlate', { nature: 'heros', id: b.id });
    expect(courante()!.participants!.map((r) => r.difficulty)).toEqual(['facile', 'accessible']);
  });

  /** MUTATION : la mise de départ à 0 hors pot (`taverneEnVue`). */
  it('la mise de départ : celle de la salle, sinon rien, sinon le sou qu’exige le jeu', () => {
    const [a, b] = attables([100, 10]);
    const mises = () => taverneEnVue(get(), get().catalogue)!.tables.filter((x) => ['dominos', 'imperatrice-ecarlate'].includes(x.id))
      .map((x) => [x.id, x.miseMin, ...[a, b].map((h) => x.joueurs.find((j) => j.id === h.id)!.mise)]);
    get().ouvrirLesJeux();
    expect(mises()).toEqual([['dominos', 0, 0, 0], ['imperatrice-ecarlate', 1, 1, 1]]);
    applyEffects(get, banc.setState, [{ type: 'openTavernGames', jeu: { id: 'dominos', stakeBrass: 24 } }]);
    expect(mises()).toEqual([['dominos', 0, 24, 10]]);
  });
});
