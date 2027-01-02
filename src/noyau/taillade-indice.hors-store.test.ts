/**
 * Taillade (XA), AA 49 l.11 : « Si vous infligez une Blessure Critique avec cette arme, la cible subit
 * un État Hémorragique en plus de tous les autres effets du Coup Critique. Vous pouvez dépenser X
 * Avantages pour que votre opposant subisse 1 État Hémorragique supplémentaire. » — X = l'Indice
 * imprimé à la colonne Atouts (AA 51 l.28 « Cimeterre … Taillade (1A) », AA 57 l.36 « Pertuisane/Fauchard …
 * Taillade (2A) »), porté par la donnée (`trappings.json` → `{id:'taillade', value}`).
 *
 * Chaîne mesurée ICI, de bout en bout : catalogue → `weaponFromItem` → `effectSourcesOf` (branche
 * QUALITÉ, `withArg` substitue `$indice`) → `emitCombatEvent('onCrit')` (le MÊME appel que
 * `combat/` fait sur un Critique) → `resolveFlowChoice` → étape de cascade `choixDeclenche` →
 * `jetRegler('cascade', 'choix')` → dépense d'Avantage + 2ᵉ État.
 */
import { poserLElan } from '../engine/elan';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { emitCombatEvent } from './combatEvents';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import type { Combatant, Weapon } from '../engine/types';
import { applyAttackResult } from './combat/toucheDuCoup';
import { firedWeapon } from './combat/arme';
import type { AttackResult } from '../engine/modeDeCombat';
import { avanceEtapeCascade } from './cascade.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** L'arme du catalogue, telle que le combat la porte (Atouts résolus depuis `trappings.json`). */
function armeDuCatalogue(id: string): Weapon {
  return weaponFromItem(itemFromTrappingById(id, idsDeTest)!);
}

/** Nombre d'États Hémorragique portés (l'op `condition` empile la valeur du même État). */
function hemorragies(c: Combatant | undefined): number {
  return c?.conditions?.find((x) => x.id === 'hemorragique')?.value ?? 0;
}

/** Le Critique, tel que `combat/critiquesDuCoup` l'émet (`apresLeCritiqueDe`, `combat/critiquesDuCoup.ts`) — porteur, victime, arme. */
function porterUnCritique(attaquant: Combatant, victime: Combatant, weapon: Weapon): void {
  const get = banc.getState, set = banc.setState;
  emitCombatEvent('onCrit', {
    get, set, battle: get().battle!, self: attaquant, sink: () => {},
    triggerCtx: { victim: victime, weapon, location: 'corps', woundsDealt: 3, attackType: weapon.type },
  });
}

/** Une touche NON critique, au même point de dispatch. */
function porterUneTouche(attaquant: Combatant, victime: Combatant, weapon: Weapon): void {
  const get = banc.getState, set = banc.setState;
  emitCombatEvent('onHit', {
    get, set, battle: get().battle!, self: attaquant, sink: () => {},
    triggerCtx: { victim: victime, weapon, location: 'corps', woundsDealt: 3, attackType: weapon.type },
  });
}

describe('Taillade (XA) — l’Indice de l’arme est le COÛT en Avantages du 2ᵉ Hémorragique (AA 49 l.11)', () => {
  beforeEach(() => {
    banc.getState().ensemencerLeTirage(7);
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 };
    E.important = true; // LDB 18 l.44 : hors Mort subite
    return { H, E };
  }

  const cible = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id);
  function repondre(key: string) {
    const pc = banc.getState().pendingCascade!;
    const cur = pc.participants[pc.cursor];
    banc.getState().jetRegler('cascade', 'choix', key, cur.id);
    banc.getState().jetValider('cascade');
  }

  it('cimeterre (1A) : Hémorragique automatique + OFFRE de dépenser 1 Avantage, au « Oui (1 Av.) »', () => {
    const { H, E } = setup();
    poserLElan(H, 2);
    porterUnCritique(H, E, armeDuCatalogue('cimeterre'));

    expect(hemorragies(cible(E.id)), 'l’État automatique du Critique manque').toBe(1);
    const pc = banc.getState().pendingCascade!;
    const etape = pc.participants[pc.cursor];
    expect(etape.kind).toBe('choixDeclenche');
    expect(etape.actorId, 'le DÉCIDEUR est le porteur de l’arme, pas la victime').toBe(H.id);
    expect(etape.options?.map((o) => o.label)).toEqual(['Oui (1 Av.)', 'Non']);
  });

  it('cimeterre (1A), OUI : −1 Avantage et un 2ᵉ État Hémorragique', () => {
    const { H, E } = setup();
    poserLElan(H, 2);
    porterUnCritique(H, E, armeDuCatalogue('cimeterre'));
    repondre('oui');

    expect(hemorragies(cible(E.id))).toBe(2);
    expect(cible(H.id)!.advantage).toBe(1);
  });

  it('cimeterre (1A), NON : l’Avantage reste, l’État automatique seul', () => {
    const { H, E } = setup();
    poserLElan(H, 2);
    porterUnCritique(H, E, armeDuCatalogue('cimeterre'));
    repondre('non');

    expect(hemorragies(cible(E.id))).toBe(1);
    expect(cible(H.id)!.advantage).toBe(2);
  });

  it('pertuisane/fauchard (2A) : le coût suit l’Indice — « (2 Av.) » et −2 Avantages', () => {
    const { H, E } = setup();
    poserLElan(H, 3);
    porterUnCritique(H, E, armeDuCatalogue('pertuisane-fauchard'));

    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor].options?.[0].label).toBe('Oui (2 Av.)');
    repondre('oui');
    expect(hemorragies(cible(E.id))).toBe(2);
    expect(cible(H.id)!.advantage).toBe(1);
  });

  /** AA 53 l.11 : le sabre que le héros tient, à pied, avec la seule Spé de Corps à corps `spec`. */
  function sabreAPied(H: Combatant, spec: string): Weapon {
    poserLInventaire(H, [{ ...itemFromTrappingById('sabre', idsDeTest)!, equipped: true }]);
    H.loadouts = [];
    H.skills = [...H.skills.filter((s) => s.id !== 'corps-a-corps'), { id: 'corps-a-corps', characteristic: 'capacite-de-combat', spec, advances: 10 }];
    recomputeLoadout(H);
    return H.weapons[0];
  }

  it.each([
    ['Base', 'base', 'Oui (2 Av.)'],
    ['Escrime', 'escrime', 'Oui (1 Av.)'],
  ])('sabre à pied avec Corps à Corps (%s) : l’arme tirée porte l’Indice du maniement', (_nom, spec, offre) => {
    const { H, E } = setup();
    poserLElan(H, 3);
    const sabre = sabreAPied(H, spec);
    porterUnCritique(H, E, firedWeapon(findTrappingById, banc.getState().scene, H, E, sabre.uid));

    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor].options?.[0].label).toBe(offre);
  });

  it('Avantages INSUFFISANTS : l’option est refusée AVEC sa raison, et rien n’est dépensé', () => {
    const { H, E } = setup();
    poserLElan(H, 0);
    porterUnCritique(H, E, armeDuCatalogue('cimeterre'));

    const pc = banc.getState().pendingCascade!;
    const oui = pc.participants[pc.cursor].options!.find((o) => o.key === 'oui')!;
    expect(oui.refus, 'le refus ne porte AUCUNE cause (elle s’affiche au survol/focus/tap, jamais inline)')
      .toEqual({ motif: 'elanInsuffisant', qui: H.label, cout: 1, avantage: 0 });
    repondre('oui');
    expect(hemorragies(cible(E.id)), 'le 2ᵉ État a été posé sans Avantage payé').toBe(1);
    expect(cible(H.id)!.advantage).toBe(0);
  });

  it('un coup NON critique avec une arme de Taillade n’offre RIEN (le RAW gate sur la Blessure Critique)', () => {
    const { H, E } = setup();
    poserLElan(H, 2);
    porterUneTouche(H, E, armeDuCatalogue('cimeterre'));

    expect(hemorragies(cible(E.id))).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('ENNEMI (cadence auto) : il dépense inline s’il peut — 2 Hémorragiques ; sans Avantage, un seul', () => {
    const { H, E } = setup();
    poserLElan(E, 2);
    porterUnCritique(E, H, armeDuCatalogue('cimeterre'));
    expect(hemorragies(cible(H.id))).toBe(2);
    expect(cible(E.id)!.advantage).toBe(1);
    expect(banc.getState().pendingCascade, 'l’IA a ouvert une modale au lieu de trancher inline').toBeNull();

    const { H: H2, E: E2 } = setup();
    poserLElan(E2, 0);
    porterUnCritique(E2, H2, armeDuCatalogue('cimeterre'));
    expect(hemorragies(cible(H2.id))).toBe(1);
  });

  it('Indice ABSENT (`{id:"taillade"}` sans value) : AUCUNE offre — jamais un 2ᵉ État gratuit', () => {
    const { H, E } = setup();
    poserLElan(H, 5);
    const sansIndice: Weapon = { ...armeDuCatalogue('cimeterre'), qualities: [{ id: 'taillade' }] };
    porterUnCritique(H, E, sansIndice);

    expect(hemorragies(cible(E.id)), 'l’État automatique du Critique manque').toBe(1);
    expect(banc.getState().pendingCascade, 'un choix au coût resté TEMPLATE a été offert').toBeNull();
    expect(cible(H.id)!.advantage).toBe(5);
  });

  /** Coup CRITIQUE gagné au Test opposé, tel qu'`applyAttackResult` le reçoit du flux d'attaque. */
  const coupCritique = (): AttackResult => (naitreLaTouche({
    attackerRoll: 44, netSL: 4, location: 'corps', 
    damage: 6, woundsLost: 2, critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
  }, 'corps'));

  /** Draine la cascade du coup jusqu'à l'étape de CHOIX de Taillade et la rend telle qu'elle s'offre. */
  function offreDeTaillade() {
    for (let i = 0; i < 20 && banc.getState().pendingCascade; i++) {
      const pc = banc.getState().pendingCascade!;
      const cur = pc.participants[pc.cursor];
      if (cur?.kind === 'choixDeclenche') return cur;
      avanceEtapeCascade(banc.getState);
    }
    return undefined;
  }

  it('Avantage 0 + Critique au cimeterre : le coup crédite 1 Avantage, l’offre est PAYABLE, oui → Avantage 0, 2 Hémorragiques', () => {
    const { H, E } = setup();
    poserLElan(H, 0);
    applyAttackResult(banc.getState, banc.setState, H, E, armeDuCatalogue('cimeterre'), coupCritique(), { suite: { passe: PASSE } });
    const etape = offreDeTaillade()!;
    // Les Hémorragiques DÉJÀ posés par la Blessure critique (table LDB 18) + l'État automatique de
    // Taillade : le 2ᵉ État acheté se mesure en DELTA de ce socle, jamais en absolu.
    const hemoAvant = hemorragies(cible(E.id));
    // LDB 13 l.123 (étape 1) : « Si vous remportez le Test, vous touchez votre adversaire et gagnez +1
    // Avantage. » — les effets du Critique (l.177) viennent après. L'offre voit donc l'Avantage crédité.
    expect(cible(H.id)!.advantage, 'l’Avantage du coup porté n’est pas crédité quand l’offre s’ouvre').toBe(1);
    expect(etape.options?.find((o) => o.key === 'oui')?.refus,
      'l’écran refuse ce que le store accepterait (abordabilité mesurée avant le crédit)').toBeUndefined();
    repondre('oui');
    expect(hemorragies(cible(E.id)) - hemoAvant, 'le 2ᵉ État Hémorragique manque').toBe(1);
    expect(cible(H.id)!.advantage).toBe(0);
  });

  it('Avantage 0 + Critique à la pertuisane (2A) : le coup n’en crédite qu’1 — refus « 2 requis, 1 disponible(s) »', () => {
    const { H, E } = setup();
    poserLElan(H, 0);
    applyAttackResult(banc.getState, banc.setState, H, E, armeDuCatalogue('pertuisane-fauchard'), coupCritique(), { suite: { passe: PASSE } });
    const etape = offreDeTaillade()!;
    const hemoAvant = hemorragies(cible(E.id));
    expect(cible(H.id)!.advantage).toBe(1);
    expect(etape.options?.find((o) => o.key === 'oui')?.refus)
      .toEqual({ motif: 'elanInsuffisant', qui: H.label, cout: 2, avantage: 1 });
    repondre('oui');
    expect(hemorragies(cible(E.id)) - hemoAvant, 'le 2ᵉ État a été posé sans Avantage payé').toBe(0);
    expect(cible(H.id)!.advantage).toBe(1);
  });
});

/**
 * Déstabilisante (AA 49 l.7) — coût LITTÉRAL de 2 Avantages sur le même nœud `choice` générique :
 * le passage de Taillade au template `$indice` ne doit rien changer au porteur à coût fixe.
 */
describe('Déstabilisante — le choix à coût LITTÉRAL reste offert et libellé « (2 Av.) »', () => {
  beforeEach(() => {
    banc.getState().ensemencerLeTirage(7);
  });

  it('une touche avec un fléau d’armes ouvre le choix « Renverser », à « Oui (2 Av.) »', () => {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    poserLElan(H, 3);
    const arme = weaponFromItem(itemFromTrappingById('serpe-de-guerre', idsDeTest)!); // Défensive, Taille, Déstabilisante
    emitCombatEvent('onHit', {
      get: banc.getState, set: banc.setState, battle: banc.getState().battle!, self: H, sink: () => {},
      triggerCtx: { victim: E, weapon: arme, location: 'corps', woundsDealt: 3, attackType: arme.type },
    });
    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor].kind).toBe('choixDeclenche');
    expect(pc.participants[pc.cursor].options?.[0].label).toBe('Oui (2 Av.)');
  });
});
