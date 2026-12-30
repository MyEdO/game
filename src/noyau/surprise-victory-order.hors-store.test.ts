import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applySurprise } from './combat/protection';
import { checkBattleOver } from './combat/finDeCombat';
import { seedBattleRng } from './battleRng';
import { pickActiveModalKey } from './modalArbiter';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import { combattantDeTest, blessuresDeBase, blessuresSurLeProfil, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * F3 (recette 2026-07-11, #345) — VERROU de l'ordonnancement, éprouvé PAR LE VRAI CHEMIN : `checkBattleOver`
 * DIFFÈRE la Victoire tant qu'UNE cascade est ouverte, pas seulement une cascade `combatEndBoundary`. Une
 * cascade de SETUP (Surprise, purpose 'combat', ouverte au DÉBUT du combat) encore pendante quand la mort du
 * dernier ennemi remplit la condition de victoire ne doit PAS voir l'écran de Victoire (HORS_MODAL) s'empiler
 * par-dessus sa modale (clic intercepté) — doctrine suspension/reprise (cascade.ts). La cascade de Surprise
 * est construite ICI par `applySurprise` (VRAI `testDeclencheEnBande` influençable, héros manuel) et RÉSOLUE par les
 * actions du noyau (`jetLancer('cascade')`/`fenetreFermer('cascade')`) : la continuation vers la victoire différée n'est
 * PROVOQUÉE par aucun `set()` manuel d'état interne ni `checkBattleOver` rappelé à la main — elle vient de
 * `dispatchCascadeDone` (combat/clotureDeLaCascade), qui re-vérifie `checkBattleOver` à la clôture d'une cascade 'combat'.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

/** Ennemi GÉNÉRIQUE (ne suit PAS les règles de Personnage) : sa mort n'ouvre AUCUNE cascade de fin de
 *  combat — on isole ainsi la SEULE cascade de Surprise. Vivant (embusqueur) au moment d'`applySurprise`. */
const ambusher = (over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id: 'e', camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, label: 'Bandit',
    characteristics: { agilite: 40, perception: 30, endurance: 30, initiative: 30 } as never,
    wounds: blessuresDeBase(10), dead: false, conditions: [], skills: [], items: [], weapons: [],
    movement: 4, advantage: elanFixe(0), traits: [], ...over });

/** Marque tous les ennemis debout comme MORTS (état d'ENTITÉ, dégâts encaissés — PAS l'état interne d'une
 *  cascade) : simule le dernier coup létal APRÈS l'établissement de la Surprise. */
const slayEnemies = () =>
  set({ battle: { ...get().battle!, combatants: get().battle!.combatants.map((c) => (c.camp === 'ennemis' && !c.dead ? blessuresSurLeProfil({ ...c, dead: true, wounds: { ...c.wounds, current: 0 } }) : c)) } });

describe('F3 — Surprise (cascade de setup) vs Victoire : ordonnancement de checkBattleOver', () => {
  it('mort du dernier ennemi avec une Surprise PENDANTE → Victoire DIFFÉRÉE (cascade seule à l\'écran)', () => {
    seedBattleRng(7);
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    const heroClone = { ...hero, camp: 'groupe' as const };
    banc.setState({
      party: [hero],
      battle: { combatants: [heroClone, ambusher()], order: [hero.id, 'e'], turn: -1, round: 1, log: [], over: null } as never,
      pendingVictory: null, pendingCascade: null,
    });

    // Surprise de setup RÉELLE : le camp héros est pris en embuscade (Test de Perception influençable, cascade).
    applySurprise(get, set, 'groupe');
    expect(get().pendingCascade?.purpose).toBe('combat');
    expect(get().pendingCascade!.participants[0].kind).toBe('testDeclencheEnBande'); // VRAI kind (la BANDE de guetteurs, pas un 'surpriseTest' inventé)

    // Le dernier ennemi meurt pendant que la Surprise est pendante ; le jeu appelle `checkBattleOver`.
    slayEnemies();
    const ended = checkBattleOver(get, set);

    // FIX #345 : la Victoire est DIFFÉRÉE tant que la Surprise (purpose 'combat', non combatEndBoundary) est
    // pendante — pas de `battle.over`, pas de `pendingVictory`. La cascade reste la SEULE surface.
    expect(ended).toBe(true);       // `checkBattleOver` a bien statué (victoire différée), la boucle s'arrête
    expect(get().battle!.over).toBeNull();
    expect(get().pendingVictory).toBeNull();
    expect(get().pendingCascade).toBeTruthy();
    expect(get().pendingCascade!.purpose).toBe('combat');
    expect(get().pendingCascade!.participants[0].kind).toBe('testDeclencheEnBande'); // TOUJOURS la Surprise, PAS écrasée

    // L'arbitre n'offre QUE la cascade Surprise (aucun écran de Victoire empilé par-dessus).
    expect(pickActiveModalKey(get())).toBe('cascade');
  });

  it('FIX #345 — Surprise résolue PAR LES ACTIONS → la cascade de FIN de combat s\'ouvre D\'ELLE-MÊME, la victoire suit (dispatchCascadeDone, aucun set manuel)', () => {
    seedBattleRng(11);
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 2 });
    const heroClone = { ...hero, camp: 'groupe' as const };
    // Ennemi CORROMPU (Trait `corruption`) → `worstCorruptionExposure` != null → le héros (manuel, piloté-humain)
    // DOIT un Test d'Exposition de fin de combat. Vivant = embusqueur légitime au moment d'`applySurprise`.
    const enemy = ambusher({ traits: [{ id: 'corruption', arg: 'mineure' }] as never });
    banc.setState({
      party: [hero],
      battle: { combatants: [heroClone, enemy], order: [hero.id, 'e'], turn: -1, round: 1, log: [], over: null } as never,
      pendingVictory: null, pendingCascade: null,
    });

    // 1) Surprise de setup RÉELLE (applySurprise → testDeclencheEnBande influençable), PUIS mort du dernier ennemi.
    applySurprise(get, set, 'groupe');
    expect(get().pendingCascade!.participants[0].kind).toBe('testDeclencheEnBande');
    slayEnemies();

    // Mort du dernier ennemi AVEC Surprise pendante → Victoire différée, Surprise INTACTE (pas d'écrasement).
    expect(checkBattleOver(get, set)).toBe(true);
    expect(get().pendingCascade!.participants[0].kind).toBe('testDeclencheEnBande'); // TOUJOURS la Surprise, PAS une étape de fin
    expect(get().battle!.over).toBeNull();
    expect(get().pendingVictory).toBeNull();

    // 2) On RÉSOUT la Surprise par les ACTIONS réelles (le VRAI chemin joueur : tout lancer + terminer). AUCUN
    //    `set()` d'état interne, AUCUN `checkBattleOver` rappelé à la main : la continuation vient de
    //    `dispatchCascadeDone`, qui re-vérifie `checkBattleOver` (slot libre) → OUVRE la cascade de fin (#345).
    get().jetLancer('cascade');
    get().fenetreFermer('cascade');
    const fin = get().pendingCascade;
    expect(fin).toBeTruthy();
    expect(fin!.combatEndBoundary?.groupe).toBe('victoire');
    expect(fin!.participants.some((s) => s.kind === 'expositionALaCorruption')).toBe(true);
    expect(get().battle!.over).toBeNull(); // victoire ENCORE différée (derrière la cascade de fin)
    expect(get().pendingVictory).toBeNull();

    // 3) On résout la cascade de FIN par les ACTIONS → la Victoire s'enchaîne (finishCombatEnd → finishVictory).
    get().jetLancer('cascade');
    get().fenetreFermer('cascade');
    expect(get().battle!.over?.groupe).toBe('victoire');
    expect(get().pendingVictory).toBeTruthy();
  });
});
