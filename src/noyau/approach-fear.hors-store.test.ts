/**
 * Peur à l'approche (LDB 21 — Psychologie — l.27), Test `source-se-rapproche` de la fiche
 * `calme-d-approche`. Test SIMPLE : la source ne jette RIEN. Depuis la VAGUE MULTI (#1117 L2), les craintifs appelés par le MÊME déplacement
 * et affrontant la MÊME entrée de règle (cette source, à cet Indice) forment UNE BANDE
 * (`testDeclencheEnBande`, une rangée par testeur) quand ils sont pilotés à la main ; héros AUTO / ennemi
 * → jet inline par le même Flow. La conséquence PURE de l'échec (1 État Brisé) est une op `condition`
 * sur la branche `fail`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entreeDeNarration } from '../engine/journal';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { approachFearTrigger } from './combat/tourPilote';
import { fearedSourcesTowards } from './combat/deplacement';
import { advanceTurn } from './combat/passageDuTour';
import { finishPlayerAction } from './combat/finDeCombat';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { seedBattleRng } from './battleRng';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { testDeRegle } from '../engine/reglesChiffrees';
import { refLabel } from '../data';

import type { Combatant } from '../engine/types';
import { setCadence } from '../engine/cadence';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { jetDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { faitsDe } from '../engine/faits';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { testAvec } from './testDeScene.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque } from './attaque.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const hero = (over: Partial<Combatant>): Combatant =>
  combattantDeTest({ id: 'h', camp: 'groupe', label: 'H', pos: { x: 5, y: 5 }, conditions: [], characteristics: { 'force-mentale': 50 }, skills: [], wounds: blessuresDeBase(10),
     psychState: [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 0 }], ...over });
const mover = (over: Partial<Combatant>): Combatant =>
  combattantDeTest({ id: 'e', camp: 'ennemis', label: 'Spectre', pos: { x: 6, y: 5 }, conditions: [], wounds: blessuresDeBase(10), ...over });

/** Pose un combat minimal (héros craintifs + source de Peur), puis appelle le déclencheur. `fromPos` =
 *  la position de la source AVANT son déplacement (l'« approche » se mesure contre elle). */
function run(heroes: Combatant[], m: Combatant, fromPos: { x: number; y: number }) {
  banc.setState({
    battle: { combatants: [...heroes, m], order: [...heroes.map((h) => h.id), m.id], turn: 0, round: 1, log: [], over: null } as never,
    party: [], pendingCascade: null, pendingLogQueue: [],
  });
  approachFearTrigger(banc.getState, banc.setState, m, fromPos);
}

/** La bande d'Approche de la cascade courante. */
const bande = () => banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclencheEnBande')!;

beforeEach(() => {
  banc.setState({ battle: null, pendingCascade: null, pendingLogQueue: [] });
});

describe('approachFearTrigger — source de Peur qui s’approche (LDB 21 l.27)', () => {
  it('héros MANUEL craint + s’est rapproché → BANDE de cascade INFLUENÇABLE (non lancée), le jet sur la rangée', () => {
    seedBattleRng(1);
    const h = hero({});
    run([h], mover({ pos: { x: 6, y: 5 } }), { x: 9, y: 5 }); // de (9,5) à (6,5) : s’est rapproché de (5,5)
    const c = banc.getState().pendingCascade!;
    expect(c).toBeTruthy();
    expect(c.purpose).toBe('combat');
    expect(c.participants).toHaveLength(1);
    const step = bande();
    expect(step.label).toBe(testDeRegle('calme-d-approche', 'source-se-rapproche').label);
    expect(step.aggregate).toBe('none'); // jets INDÉPENDANTS
    expect(step.target).toBeUndefined(); // aucun jet à l'étape…
    expect(step.participants!.map((p) => p.id)).toEqual([h.id]);
    expect(step.participants![0].label).toBe(refLabel('skills', testDeRegle('calme-d-approche', 'source-se-rapproche').skill)); // …le Test RÉEL est nommé sur la rangée
    expect(step.participants![0].result).toBeNull(); // pas encore lancé → Chance/Résilience possibles
    expect(stacks(h, COND.brise)).toBe(0); // conséquence différée
  });

  it('héros MANUEL : Test `source-se-rapproche` RATÉ (jetLancer@cascadeEnBande+Next) → 1 État Brisé', () => {
    seedBattleRng(1);
    const h = hero({ characteristics: { 'force-mentale': 1 } as never }); // FM 1 : le Test de la fiche du jeu ~imbattable à rater
    run([h], mover({ pos: { x: 6, y: 5 } }), { x: 9, y: 5 });
    banc.getState().jetLancer('cascadeEnBande', h.id);
    banc.getState().jetValider('cascade'); // valide l’échec → branche fail → op condition `brise`
    const got = banc.getState().battle!.combatants.find((x) => x.id === h.id)!;
    expect(stacks(got, COND.brise)).toBe(1);
  });

  it('héros MANUEL : Test `source-se-rapproche` RÉUSSI → pas de Brisé', () => {
    seedBattleRng(1);
    const h = hero({ characteristics: { 'force-mentale': 100 } as never });
    run([h], mover({ pos: { x: 6, y: 5 } }), { x: 9, y: 5 });
    banc.getState().jetLancer('cascadeEnBande', h.id);
    banc.getState().jetValider('cascade');
    const got = banc.getState().battle!.combatants.find((x) => x.id === h.id)!;
    expect(stacks(got, COND.brise)).toBe(0);
  });

  it('BANDE : 2 héros craintifs (MÊME source, MÊME Indice) → UNE étape à DEUX rangées, et la source ne tire pas', () => {
    seedBattleRng(1);
    const h1 = hero({ id: 'h1', pos: { x: 5, y: 5 } });
    const h2 = hero({ id: 'h2', pos: { x: 5, y: 7 } });
    run([h1, h2], mover({ pos: { x: 6, y: 6 } }), { x: 9, y: 6 }); // s’approche des deux
    const c = banc.getState().pendingCascade!;
    expect(c.purpose).toBe('combat');
    expect(c.participants.filter((s) => s.kind === 'testDeclencheEnBande')).toHaveLength(1);
    const step = bande();
    expect(step.participants!.map((p) => p.id)).toEqual(['h1', 'h2']);
    // Test SIMPLE (LDB 21 l.27) : aucune opposition FIGÉE — la source ne jette rien, ni une fois ni N fois.
    expect(step.meta?.opposed).toBeUndefined();
    // La bande n'est PRÊTE qu'une fois ses deux rangées jouées.
    banc.getState().jetLancer('cascadeEnBande', 'h1');
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade!.cursor).toBe(0);
    banc.getState().jetLancer('cascadeEnBande', 'h2');
    banc.getState().jetValider('cascade');
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('BANDES : deux Indices de Peur DIFFÉRENTS → deux fenêtres (l’Indice fait partie de l’entrée de règle)', () => {
    seedBattleRng(1);
    const h1 = hero({ id: 'h1', pos: { x: 5, y: 5 } });
    const h2 = hero({ id: 'h2', pos: { x: 5, y: 7 }, psychState: [{ type: 'peur', sourceId: 'e', indice: 4, calmeDR: 0 }] as never });
    run([h1, h2], mover({ pos: { x: 6, y: 6 } }), { x: 9, y: 6 });
    const bandes = banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'testDeclencheEnBande');
    expect(bandes).toHaveLength(2);
    expect(bandes.map((s) => s.participants!.map((p) => p.id))).toEqual([['h1'], ['h2']]);
  });

  it('héros AUTO craint + Test `source-se-rapproche` raté → résolu INLINE (1 Brisé, aucune cascade)', () => {
    setCadence('auto');
    seedBattleRng(1);
    const h = hero({ characteristics: { 'force-mentale': 1 } as Combatant['characteristics'] });
    run([h], mover({ pos: { x: 6, y: 5 } }), { x: 9, y: 5 });
    expect(banc.getState().pendingCascade).toBeNull(); // auto → pas d’étape influençable
    const got = banc.getState().battle!.combatants.find((x) => x.id === h.id)!;
    expect(stacks(got, COND.brise)).toBe(1);
  });

  it('ne s’est PAS rapproché (s’éloigne) → aucun Test', () => {
    seedBattleRng(1);
    const h = hero({});
    run([h], mover({ pos: { x: 9, y: 5 } }), { x: 6, y: 5 }); // de (6,5) à (9,5) : s’éloigne
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('Peur déjà surmontée → aucun Test', () => {
    seedBattleRng(1);
    const h = hero({ psychState: [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 2, surmontee: true } as never] });
    run([h], mover({ pos: { x: 6, y: 5 } }), { x: 9, y: 5 });
    expect(banc.getState().pendingCascade).toBeNull();
  });
});

describe('au cœur 5e, la Peur ne demande aucun Test d’approche (CRB 041 l.23-25)', () => {
  it('ni quand sa source s’approche, ni pour s’approcher d’elle', () => {
    banc = ouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    const h = hero({}), e = mover({ pos: { x: 8, y: 5 } });
    run([h], e, { x: 12, y: 5 });
    expect(banc.getState().pendingCascade).toBeNull();
    expect(fearedSourcesTowards(banc.getState, banc.getState().battle!, h, { x: 6, y: 5 })).toEqual([]);
  });

  it('au cœur 4e, le même pas en demande un', () => {
    const h = hero({}), e = mover({ pos: { x: 8, y: 5 } });
    run([h], e, { x: 12, y: 5 });
    expect(bande().participants).toHaveLength(1);
    expect(fearedSourcesTowards(banc.getState, banc.getState().battle!, h, { x: 6, y: 5 }).map((s) => s.id)).toEqual(['e']);
  });
});

/**
 * UNITÉ DE LA RÈGLE = LE DÉPLACEMENT (LDB 21 l.27, « si la source de votre *Peur* se rapproche de
 * vous ») : la phrase ne connaît ni pas, ni case, ni cadence. Le déclencheur s'évalue donc UNE fois
 * par déplacement COMPLET, sur départ→arrivée, et les cases traversées n'existent pas pour elle.
 * CALL-SITE MESURÉ (`runEnemyAI`, combat/tourDeLIA.ts : `const fromPos = { ...enemy.pos! }` capturé AVANT
 * `placeCombatant`, un seul `approachFearTrigger` après le mouvement) : le producteur passe bien le
 * déplacement entier. Aucune garde de cadence n'existe plus (`lastApproachKey` supprimé).
 */
describe('approachFearTrigger — l’unité est le DÉPLACEMENT COMPLET, pas le pas', () => {
  it('déplacement DÉCOMPOSÉ en 3 segments approchants → UN SEUL Test (une bande, une rangée)', () => {
    seedBattleRng(1);
    const h = hero({});
    // La source va de (9,5) à (6,5) en passant par (8,5) puis (7,5) : trois pas, UN déplacement.
    run([h], mover({ pos: { x: 6, y: 5 } }), { x: 9, y: 5 });
    const c = banc.getState().pendingCascade!;
    expect(c.participants.filter((s) => s.kind === 'testDeclencheEnBande')).toHaveLength(1);
    expect(bande().participants).toHaveLength(1);
  });

  it('approche PUIS recul net dans le MÊME déplacement → AUCUN Test (lecture plate : la position finale décide)', () => {
    seedBattleRng(1);
    const h = hero({}); // en (5,5)
    // Départ (6,5) — adjacent — la source contourne le héros et finit en (9,5) : elle a fini PLUS LOIN.
    run([h], mover({ pos: { x: 9, y: 5 } }), { x: 6, y: 5 });
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('DEUX déplacements distincts → DEUX Tests, même dans le même Tour (« se rapproche » = un événement par déplacement)', () => {
    seedBattleRng(1);
    const h = hero({});
    run([h], mover({ pos: { x: 8, y: 5 } }), { x: 12, y: 5 }); // 1ᵉʳ déplacement : de 12 à 8
    expect(banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'testDeclencheEnBande')).toHaveLength(1);
    // 2ᵉ déplacement (Round et Tour INCHANGÉS) : la source se rapproche encore → un second Test dû.
    const b = banc.getState().battle!;
    const m = b.combatants.find((x) => x.id === 'e')!;
    m.pos = { x: 6, y: 5 };
    approachFearTrigger(banc.getState, banc.setState, m, { x: 8, y: 5 });
    expect(banc.getState().pendingCascade!.participants.filter((s) => s.kind === 'testDeclencheEnBande')).toHaveLength(2);
  });
});

/**
 * SYMÉTRIE DES CAMPS (#1117 L2bis) : le déclencheur ne connaît que « la source de votre Peur se
 * rapproche de vous » (LDB 21 l.27) — un HÉROS source de Peur d'un ennemi doit donc l'appeler aussi.
 * Le déplacement d'un combattant PILOTÉ étant révocable (`annulerLeDeplacement`, charge annulée avant le jet),
 * l'événement est mis EN ATTENTE (`noteApproachMove`) et ne s'évalue qu'à son IRRÉVOCABILITÉ, à la
 * PREMIÈRE de ses portes : le premier dé de l'acteur (`eprouverAvantLeDe`), une réaction à sa Charge (`subirLaCharge`), une Action prise (`markActed`) ou la fin du tour (`advanceTurn`).
 * Un déplacement annulé n'effraie donc JAMAIS, et l'attaque qui suit le déplacement n'est pas un
 * second événement. La SURFACE du Test (rangée interactive vs inline) reste dérivée de la POSSESSION
 * par le déclencheur lui-même (`pilotedByHuman`), jamais du camp.
 */
describe('Approche du HÉROS vers un ennemi qui le craint (LDB 21 l.27)', () => {
  const NET_SOLO = { mode: 'local' as const, mySeat: 0, gmSeat: undefined, ownership: {} };

  /** Champ de bataille RÉEL (scène + combat + tour du héros) : un ennemi craint le héros, à l'est. */
  function field() {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 2 });
    banc.setState({ party: [h] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const foes = b.combatants.filter((c) => c.camp === 'ennemis');
    let i = 0;
    for (const e of foes) e.pos = { x: 20 + i++, y: 20 }; // libère le couloir y=10
    const E = foes[0];
    E.pos = { x: 12, y: 10 };
    E.psychState = [{ type: 'peur', sourceId: H.id, indice: 2, calmeDR: 0 }];
    E.characteristics['force-mentale'] = 1; // FM 1 : le Test de la fiche du jeu ~imbattable à rater
    H.pos = { x: 6, y: 10 };
    const turn = b.order.indexOf(H.id);
    expect(turn, 'prémisse : le héros ouvre le round (graine 2)').toBe(0);
    banc.setState({
      battle: { ...b, turn, action: null, acted: false, movementUsed: 0, movedPreAction: false },
      net: { ...banc.getState().net, ...NET_SOLO },
    });
    seedBattleRng(1);
    return { H, E };
  }
  const brise = (id: string) => stacks(banc.getState().battle!.combatants.find((c) => c.id === id)!, COND.brise);
  const bandes = () => (banc.getState().pendingCascade?.participants ?? []).filter((s) => s.kind === 'testDeclencheEnBande');

  it('se rapprocher PUIS agir → l’ennemi apeuré teste UNE fois, au scellement de l’Action', () => {
    const { H, E } = field();
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    expect(H.approachMoves).toHaveLength(1); // en attente : rien n'est encore dû
    expect(brise(E.id)).toBe(0);
    banc.getState().prendreLaDefensive(); // une Action : le déplacement devient irrévocable
    expect(H.approachMoves).toBeUndefined();
    expect(brise(E.id)).toBe(1);
  });

  it('se rapprocher puis ANNULER le déplacement (annulerLeDeplacement) → aucun Test, même en fin de tour', () => {
    const { H, E } = field();
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    banc.getState().annulerLeDeplacement();
    expect(H.pos).toEqual({ x: 6, y: 10 });
    expect(H.approachMoves).toBeUndefined();
    advanceTurn(banc.getState, banc.setState);
    expect(brise(E.id)).toBe(0);
  });

  it('se rapprocher SANS agir → le Test est dû à la FIN DU TOUR', () => {
    const { E } = field();
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    expect(brise(E.id)).toBe(0);
    advanceTurn(banc.getState, banc.setState);
    expect(brise(E.id)).toBe(1);
  });

  it('CHARGE annulée avant le jet → le déplacement est défait : aucun Test', () => {
    const { H, E } = field();
    // Charge ARMÉE (spec HUD § ARBITRAGE 2026-08-19) : hors Marche, l'approche se demande.
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente(); // joue le glissé d'approche → ouvre la frappe
    expect(attaqueEnCours(banc.getState())?.fromCharge).toBe(true);
    expect(H.approachMoves).toHaveLength(1);
    banc.getState().jetAnnuler('cascade');
    expect(H.approachMoves).toBeUndefined();
    advanceTurn(banc.getState, banc.setState);
    expect(brise(E.id)).toBe(0);
  });

  /** Charge `E`, jusqu'au premier dé de l'attaque ou, sans `frappe`, de ce qui la précède. */
  function charger(E: Combatant, frappe = true): void {
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true, intentionId: 'charge' });
    banc.reprendreLesEnAttente();
    if (frappe) expect(attaqueEnCours(banc.getState())?.fromCharge, 'chemin : la frappe de la Charge est ouverte').toBe(true);
  }
  const courante = () => { const { participants, cursor } = banc.getState().pendingCascade!; return participants[cursor].id; };
  /** Ce que le journal écrit après l'annonce de la Charge : l'objet de chaque Test, l'id de chaque État, `coup`. */
  const suites = (): string[] => {
    const entrees = banc.getState().battle!.log.map((l) => l.entree);
    return entrees.slice(entrees.findIndex((e) => e.sorte === 'geste') + 1).flatMap((e) => {
      if (e.sorte === 'coup') return ['coup'];
      if (e.sorte === 'fait' && e.fait.genre === 'etat') return [e.fait.id];
      if (e.sorte !== 'jet' || !('camp' in e) || !('teste' in e.camp.sujet)) return [];
      const { teste } = e.camp.sujet;
      return ['skill' in teste && teste.skill ? teste.skill.id : String('characteristic' in teste && teste.characteristic)];
    });
  };

  it('CHARGE → l’apeuré teste AVANT le jet d’attaque : il se défend Brisé (LDB 21 l.27)', () => {
    const { E } = field();
    charger(E);
    expect(brise(E.id), 'la Charge s’annule encore : rien n’est dû').toBe(0);
    banc.getState().jetLancer('cascade', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())?.result, 'le dé est tombé').toBeTruthy();
    expect(brise(E.id), 'l’attaque n’est pas encore résolue').toBe(1);
    banc.getState().jetValider('cascade');
    expect(brise(E.id), 'un déplacement, un Test').toBe(1);
    expect(suites().slice(0, 3)).toEqual(['calme', 'brise', 'coup']);
  });

  it('CHARGE d’une main ensanglantée → le Test précède son premier dé, et la Charge ne s’annule plus (AA 46 l.49)', () => {
    const { H, E } = field();
    H.handGates = [{ main: 'main', tantQue: 'hemorragique' }];
    poserLEtat(H, 'hemorragique', 2, banc.getState().catalogue, { auteur: null });
    H.characteristics.dexterite = 99;
    charger(E, false);
    banc.getState().jetLancer('cascade', courante());
    expect(brise(E.id)).toBe(1);
    banc.getState().jetValider('cascade');
    banc.reprendreLesEnAttente();
    expect(attaqueEnCours(banc.getState())?.fromCharge, 'chemin : la frappe de la Charge est ouverte').toBe(true);
    const arrivee = { ...H.pos! };
    banc.getState().jetAnnuler('cascade');
    expect([H.pos, attaqueEnCours(banc.getState())?.fromCharge]).toEqual([arrivee, true]);
  });

  it('CHARGE sur qui a Frappe réactive → son Test précède sa riposte (LDB 10 l.498)', () => {
    const { E } = field();
    E.talents = [{ talentId: 'frappe-reactive', times: 1 }];
    E.characteristics.initiative = 99;
    charger(E, false);
    expect(brise(E.id)).toBe(1);
    expect(suites().slice(0, 3)).toEqual(['calme', 'brise', 'initiative']);
  });

  it('CHARGE sur qui a épuisé sa Frappe réactive → rien n’a joué, la Charge s’annule encore', () => {
    const { H, E } = field();
    E.talents = [{ talentId: 'frappe-reactive', times: 1 }];
    E.freeAttacksThisRound = { 'frappe-reactive': 1 };
    charger(E);
    expect(brise(E.id)).toBe(0);
    banc.getState().jetAnnuler('cascade');
    expect(H.pos).toEqual({ x: 6, y: 10 });
  });

  it('un pas, puis son propre Calme raté sans que nul ne le craigne → le pas s’annule encore', () => {
    const { H, E } = field();
    E.psychState = [];
    H.psychState = [{ type: 'peur', sourceId: E.id, indice: 2, calmeDR: 0 }];
    H.characteristics['force-mentale'] = 1;
    banc.getState().cliquerLaCase({ x: 5, y: 10 }, undefined, { confirm: true });
    banc.getState().cliquerLaCase({ x: 6, y: 10 }, undefined, { confirm: true });
    banc.getState().jetLancer('cascade', courante());
    banc.getState().jetValider('cascade');
    expect(H.pos, 'chemin : un seul pas').toEqual({ x: 5, y: 10 });
    banc.getState().annulerLeDeplacement();
    expect(H.pos).toEqual({ x: 6, y: 10 });
  });

  it.each<[string, (id: string) => void]>([
    ['Résilience épuisée', (id) => banc.getState().jetForcerLaReussite('cascade', id)],
    ['autre étape', () => banc.getState().jetLancer('cascade', 'autre')],
  ])('CHARGE, geste refusé (%s) → aucun Test, la Charge s’annule encore', (_cas, geste) => {
    const { H, E } = field();
    H.resilience = 0;
    charger(E);
    geste(idDeLAttaque(banc.getState()));
    expect([attaqueEnCours(banc.getState())?.result, brise(E.id)]).toEqual([null, 0]);
    banc.getState().jetAnnuler('cascade');
    expect(H.pos).toEqual({ x: 6, y: 10 });
  });

  it('deux pas PUIS une frappe au contact → les deux Tests précèdent le jet d’attaque', () => {
    const { H, E } = field();
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } });
    E.pos = { x: 9, y: 10 };
    banc.getState().cliquerLaCase({ x: 7, y: 10 }, undefined, { confirm: true });
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    banc.reprendreLesEnAttente();
    expect(H.approachMoves?.map((m) => m.to.x), 'chemin : deux pas en attente').toEqual([7, 8]);
    banc.getState().jetLancer('cascade', idDeLAttaque(banc.getState()));
    expect(banc.getState().pendingCascade!.participants.map((s) => s.kind)).toEqual(['testDeclencheEnBande', 'testDeclencheEnBande', 'jetDAttaque']);
    expect(banc.getState().battle!.moveSnapshot, 'un Test dû ferme l’annulation du déplacement').toBeNull();
  });

  it('CHARGE, l’apeuré piloté à la main → sa rangée passe devant le dé, puis l’attaque se jette, la Charge engagée', () => {
    const { H, E } = field();
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } });
    charger(E);
    const attaque = idDeLAttaque(banc.getState());
    banc.getState().jetLancer('cascade', attaque);
    expect(banc.getState().pendingCascade!.participants.map((s) => s.kind)).toEqual(['testDeclencheEnBande', 'jetDAttaque']);
    expect(attaqueEnCours(banc.getState())?.result, 'le dé d’attaque attend').toBeNull();
    banc.getState().jetLancer('cascadeEnBande', E.id);
    banc.getState().jetValider('cascade');
    expect(brise(E.id)).toBe(1);
    const arrivee = { ...H.pos! };
    banc.getState().jetAnnuler('cascade');
    expect([H.pos, attaqueEnCours(banc.getState())?.fromCharge], 'le Test joué engage la Charge').toEqual([arrivee, true]);
    banc.getState().jetLancer('cascade', attaque);
    expect(attaqueEnCours(banc.getState())?.result).toBeTruthy();
    expect(bandes().filter((s) => !s.committed), 'un déplacement, un Test').toEqual([]);
  });

  it('DEUX déplacements puis une Action → DEUX événements, donc DEUX Tests', () => {
    const { H, E } = field();
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } }); // rangées tenues → les Tests se COMPTENT sans dépendre du dé
    banc.getState().cliquerLaCase({ x: 7, y: 10 }, undefined, { confirm: true });
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    expect(H.approachMoves).toHaveLength(2);
    banc.getState().prendreLaDefensive();
    expect(H.approachMoves).toBeUndefined();
    expect(bandes()).toHaveLength(2); // un événement = un Test, même source et même Indice
    expect(bandes().map((s) => s.participants!.map((p) => p.id))).toEqual([[E.id], [E.id]]);
  });

  it('RECUL net → événement en attente, mais aucun Test au scellement', () => {
    const { E } = field();
    banc.getState().cliquerLaCase({ x: 4, y: 10 }, undefined, { confirm: true });
    banc.getState().prendreLaDefensive();
    expect(brise(E.id)).toBe(0);
  });

  it('ennemi qui ne craint PAS le héros → aucun Test', () => {
    const { E } = field();
    E.psychState = [];
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    banc.getState().prendreLaDefensive();
    expect(brise(E.id)).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('siège MJ posé (ennemis pilotés à la main) → RANGÉE INTERACTIVE, pas de jet inline', () => {
    const { E } = field();
    banc.setState({ net: { ...banc.getState().net, gmSeat: 0 } }); // « contrôle des ennemis » en solo
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    banc.getState().prendreLaDefensive();
    expect(bandes()).toHaveLength(1);
    expect(bandes()[0].participants!.map((p) => p.id)).toEqual([E.id]);
    expect(bandes()[0].participants![0].result).toBeNull(); // non lancé → influençable
    expect(bandes()[0].participants![0].interactive).toBe(true); // rangée TENUE par le siège MJ, pas un témoin
    expect(brise(E.id)).toBe(0); // conséquence différée à la rangée
  });

  /** « Zéro jet silencieux » : le Test scellé par une Action DOIT laisser sa trace au journal, y compris
   *  sur un site qui COMPOSE son journal (`finishPlayerAction` : `[...battle.log, …]`) — le déclencheur y
   *  pousse ses lignes par mutation, donc le scellement doit précéder la copie. */
  it('scellement par une Action à journal COMPOSÉ → le Test et son issue sont JOURNALISÉS', () => {
    const { E } = field();
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    finishPlayerAction(banc.getState, banc.setState, { auteur: null }, [entreeDeNarration(fixtureText('LIGNE-ACTION'))]);
    expect(brise(E.id)).toBe(1);
    const entrees = banc.getState().battle!.log.map((l) => l.entree);
    expect(entrees.map((e) => texteRedige(e)).join('\n')).toMatch(/LIGNE-ACTION/);
    expect(entrees).toContainEqual(jetDe({ skill: testDeRegle('calme-d-approche', 'source-se-rapproche').skill.id }));
    expect(faitsDe(banc.getState().battle!.log.map((l) => l.entree))).toContainEqual(expect.objectContaining({ genre: 'etat', cible: E.id, id: COND.brise, valeur: 1 }));
  });

  it('« cumuler l’Avantage » (LDB 09 l.303-306) scelle comme toute Action', () => {
    const { H, E } = field();
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    banc.getState().gagnerLAvantage('intuition');
    banc.setState({ pendingCascade: testAvec(banc.getState(), { roll: 99, success: verdictFixe(false), sl: drFixe(-3) }) });
    banc.getState().jetValider('cascade');
    expect(H.approachMoves).toBeUndefined();
    expect(brise(E.id)).toBe(1);
  });

  it('déjà scellé par une Action → la fin du tour ne RE-tire pas le même déplacement', () => {
    const { E } = field();
    banc.getState().cliquerLaCase({ x: 8, y: 10 }, undefined, { confirm: true });
    banc.getState().prendreLaDefensive();
    expect(brise(E.id)).toBe(1);
    advanceTurn(banc.getState, banc.setState);
    expect(brise(E.id)).toBe(1);
  });
});
