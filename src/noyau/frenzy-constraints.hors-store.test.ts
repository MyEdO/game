import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { voileDuLieu } from './meteoDuLieu';
import { cibleImposee } from './refusDuTour';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Contraintes de Frénésie pour le HÉROS (LDB 21 l.33) : « vous devez vous déplacer à votre maximum
 * en direction de l'ennemi le plus proche dans votre Ligne de Vue pour l'attaquer. La seule Action
 * possible est un Test de Capacité de Combat ou un Test d'Athlétisme. »
 */
describe('Frénésie héros — cible imposée et déplacement contraint', () => {
  beforeEach(() => { banc.setState({ battle: null, pendingCascade: null }); });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const foes = b.combatants.filter((c) => c.camp === 'ennemis');
    const [E1, E2] = foes;
    for (const e of foes.slice(2)) e.dead = true;
    H.pos = { x: 6, y: 10 };
    (H.psychState ??= []).push({ type: 'frenesie' });
    E1.pos = { x: 8, y: 10 }; // le plus PROCHE (2 cases)
    E2.pos = { x: 12, y: 10 }; // plus loin (6 cases)
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, action: null, acted: false, movementUsed: 0, movedPreAction: false } });
    return { H, E1, E2 };
  }

  it('cibleImposee = l’ennemi le plus proche en Ligne de Vue', () => {
    const { H, E1 } = setup();
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), h), h, banc.getState().catalogue)?.id).toBe(E1.id);
  });

  it('le plus proche caché par une fumée opaque n’est pas la cible : l’ennemi vu le plus proche l’est (LDB 21 l.33)', () => {
    const { H, E2 } = setup();
    const b = banc.getState().battle!;
    b.combatants.find((c) => c.id === E2.id)!.pos = { x: 6, y: 13 };
    banc.setState({ battle: { ...b, zones: [{ label: 'Fumée', tiles: [{ x: 7, y: 10 }], duration: { scale: 'rounds', left: 2 }, blocksLoS: true } as never] } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), h), h, banc.getState().catalogue)?.id).toBe(E2.id);
  });

  it.each([[4, 'E2'], [12, 'E1']] as const)('le plus proche est protégé par son dieu et le plus blessé, l’autre en x = %i : la cible imposée est %s (LDB 21 l.33 ; LDB 40 l.25-31)', (x, attendue) => {
    const { H, E1, E2 } = setup();
    H.talents = [...H.talents, { talentId: 'beni', spec: 'sigmar', times: 1 }];
    E1.groups = ['nain'];
    poserLesBlessures(E1, { ...E1.wounds, current: 1 });
    E2.pos = { x, y: 10 };
    expect(cibleImposee(banc.getState(), () => voileDuLieu(banc.getState(), H), H, banc.getState().catalogue)?.id).toBe({ E1, E2 }[attendue].id);
  });

  it('attaquer un AUTRE ennemi que le plus proche est refusé ; le plus proche passe', () => {
    const { E1, E2 } = setup();
    banc.abandonner(); // largue le turn-handoff résiduel du setup (le tour a été forcé sur le héros)
    cliquerSurLeCombattant(banc.getState, E2.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).toBeNull(); // refusé : pas le plus proche
    cliquerSurLeCombattant(banc.getState, E1.id, { confirm: true });
    banc.reprendreLesEnAttente(); // joue le glissé d'approche (charge) → ouvre la frappe
    expect(attaqueEnCours(banc.getState())?.targetId).toBe(E1.id); // charge/attaque sur la cible imposée
  });

  it('entrée en Frénésie ce Tour (Action dépensée) : la CHARGE vers la cible imposée reste permise (LDB 21 l.33)', () => {
    const { H, E1 } = setup();
    // Le Test de FM pour ENTRER en Frénésie a consommé l'Action (acted), mais PAS le Mouvement : le
    // frénétique « doit se déplacer à son maximum vers l'ennemi le plus proche pour l'attaquer ».
    const b = banc.getState().battle!;
    const Hc = b.combatants.find((c) => c.id === H.id)!;
    Hc.talents = [...(Hc.talents ?? []), { talentId: 'frenesie', times: 1 }]; // talent Frénésie → attaque d'arme libre dispo (donnée)
    banc.setState({ battle: { ...b, acted: true }, pendingCascade: null });
    banc.abandonner();
    cliquerSurLeCombattant(banc.getState, E1.id, { confirm: true }); // E1 à 2 cases → CHARGE (déplacement + attaque)
    banc.reprendreLesEnAttente(); // joue le glissé d'approche → ouvre la frappe
    const pa = attaqueEnCours(banc.getState());
    expect(pa?.targetId).toBe(E1.id); // la charge s'ouvre malgré l'Action dépensée (≠ blocage « attaque directe seulement »)
    expect(pa?.fromCharge).toBe(true);
  });

  it('se déplacer en s’ÉLOIGNANT de la cible imposée est refusé ; s’en rapprocher passe', () => {
    const { H } = setup();
    const before = { ...banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos! };
    banc.getState().cliquerLaCase({ x: before.x - 2, y: before.y }, undefined, { confirm: true }); // s'éloigne
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual(before);
    banc.getState().cliquerLaCase({ x: before.x + 1, y: before.y }, undefined, { confirm: true }); // se rapproche
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.pos).toEqual({ x: before.x + 1, y: before.y });
  });

  // ── L'OBLIGATION NE S'ARME PAS (spec HUD § ARBITRAGE 2026-08-19 × LDB 21 l.33) ──────────────────
  // Le modèle de gestes révisé demande d'ARMER la Course (au-delà de la Marche) et la Charge (approche
  // vers l'ennemi cliqué). Mais le RAW IMPOSE les deux au frénétique — verbatim l.33 : « vous devez
  // vous déplacer à votre maximum en direction de l'ennemi le plus proche dans votre Ligne de Vue pour
  // l'attaquer. La seule Action possible est un Test de Capacité de Combat ou un Test d'Athlétisme
  // pour atteindre votre ennemi le plus rapidement possible. » Ce que la règle impose ne se demande
  // pas : les deux gates s'effacent devant la Frénésie.
  it('COURSE imposée : au-delà de la Marche, VERS la cible, SANS case Course armée → la Course part', () => {
    const { E1, E2 } = setup();
    const b = banc.getState().battle!;
    b.combatants.find((c) => c.id === E2.id)!.dead = true; // E1 reste la cible imposée
    b.combatants.find((c) => c.id === E1.id)!.pos = { x: 14, y: 10 };
    banc.setState({ battle: { ...b }, localIntent: null, refus: null, pendingCascade: null });
    const loin = { x: 11, y: 10 }; // 5 cases : au-delà de la Marche (M4), et ça RAPPROCHE de la cible
    banc.getState().cliquerLaCase(loin, undefined, { confirm: true });
    expect(banc.getState().refus, 'l’Athlétisme imposé par la Frénésie a été refusé').toBeNull();
    expect(banc.getState().pendingCascade?.participants.map((e) => e.kind), 'la Course imposée n’est pas partie').toContain('course');
  });

  it('APPROCHE imposée : attaque d’Arme qui COÛTE l’Action (gratuite déjà consommée), sans Charge armée', () => {
    const { H, E1 } = setup();
    const b = banc.getState().battle!;
    const Hc = b.combatants.find((c) => c.id === H.id)!;
    Hc.freeAttacksThisTurn = { arme: 1 } as never; // l'attaque libre du Round est passée → l'Arme coûte l'Action
    banc.setState({ battle: { ...b }, localIntent: null, refus: null, pendingCascade: null });
    banc.abandonner();
    cliquerSurLeCombattant(banc.getState, E1.id, { confirm: true }); // E1 à 2 cases : hors d'Allonge
    banc.reprendreLesEnAttente();
    expect(banc.getState().refus, 'le déplacement IMPOSÉ par la Frénésie a été refusé').toBeNull();
    expect(attaqueEnCours(banc.getState())?.targetId, 'le frénétique n’a pas pu rejoindre sa cible imposée').toBe(E1.id);
  });
});
