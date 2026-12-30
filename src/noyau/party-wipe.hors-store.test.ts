/**
 * ANÉANTISSEMENT DU GROUPE HORS COMBAT (`checkPartyWiped`) — la mort existe aussi hors de l'arène.
 * En combat, `checkBattleOver` constate `!heroesAlive` (défaite). Hors combat, ce test verrouille le
 * pendant : groupe entier tombé (faim/agonie…) → écran de défaite (`partyWiped`) + purge des flux
 * suspendus (voyage, repos) ; un survivant → rien ; le chemin de combat reste intact.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { composerLeJeu } from '../hote/catalogue';
import { checkPartyWiped } from './partyWipe';
import { refusDEntree } from './compositionDuGroupe';
import { premierTour } from './tourDeCampagne/reglage';
import { type TourDeCampagne } from './tourDeCampagne/etat';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h1', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12, 8), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4, ...p,
  }) as Combatant);

beforeEach(() => {
  banc.setState({ scene: emptyScene('scene-test', 10, 10) });
});

describe('checkPartyWiped — invariant global hors combat', () => {
  it('groupe ENTIER tombé + voyage/repos suspendus → défaite présentée ET flux purgés', () => {
    banc.setState({
      party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', dead: true })],
      travelPlan: { routeId: 'r', fromPlaceId: 'a', toPlaceId: 'b', mode: 'mer', hoursPerDay: 24, km: 100, kmDone: 10, interrupted: false } as never,
      pendingRest: { places: { bord: true }, quality: 'normale', jours: 1, perHero: {}, phase: 'setup' } as never,
    });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(true);
    const s = banc.getState();
    expect(s.partyWiped).toBe(true);
    expect(s.travelPlan).toBeNull(); // jamais un écran de défaite SOUS le voyage/le campement
    expect(s.pendingRest).toBeNull();
  });

  it('un héros INCONSCIENT compte comme hors d’action (parité avec la victoire de combat)', () => {
    banc.setState({ party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', conditions: [{ id: 'inconscient', value: 1 }] })] });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(true);
    expect(banc.getState().partyWiped).toBe(true);
  });

  it('au tour de campagne, l’évanoui qui se réveillera tient le groupe ; privé à 0 Blessure, mort ou damné, il est perdu (LDB 17 l.31 ; LDB 18 l.336 ; MyEdO/game#7743)', () => {
    const inconscient = { conditions: [{ id: 'inconscient', value: 1 }] } as Partial<Combatant>;
    const zero = blessuresDeBase(12, 0);
    const affame = { hunger: { days: 1 } } as Partial<Combatant>;
    const juger = (p: Partial<Combatant>, tourDeCampagne: TourDeCampagne | null = premierTour(0, 7743)) => {
      banc.setState({ partyWiped: false, party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', ...p })], tourDeCampagne });
      return checkPartyWiped(banc.getState, banc.setState);
    };
    expect({
      sauveParLeDestin: juger({ ...inconscient, wounds: blessuresDeBase(12, 1), ...affame }),
      aZero: juger({ ...inconscient, wounds: zero }),
      aZeroAffameDebout: juger({ wounds: zero, ...affame }),
      aZeroAffame: juger({ ...inconscient, wounds: zero, ...affame }),
      mort: juger({ dead: true }),
      damne: juger({ damned: true }),
      sansTour: juger(inconscient, null),
      enVisite: juger(inconscient, { ...premierTour(0, 7743), rencontres: [{ visite: banc.getState().compagnieDuGroupe, lieu: { lieu: 'site' as never }, minute: 0, fait: 0 }] }),
    }).toEqual({ sauveParLeDestin: false, aZero: false, aZeroAffameDebout: false, aZeroAffame: true, mort: true, damne: true, sansTour: true, enVisite: true });
  });

  it('à l’interlude et sous la règle `groupe-evanoui-se-reveille`, l’évanoui tient le groupe ; privé à 0 Blessure, il est perdu (CRB 042 l.135 ; MyEdO/game#7160)', () => {
    const inconscient = { conditions: [{ id: 'inconscient', value: 1 }] } as Partial<Combatant>;
    const juger = (b: Banc, p: Partial<Combatant>, interlude: unknown = null) => {
      b.setState({ scene: emptyScene('scene-test', 10, 10), partyWiped: false, party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', ...inconscient, ...p })], interlude: interlude as never });
      return checkPartyWiped(b.getState, b.setState);
    };
    const interlude = { semaines: 1, phase: 'tirage', perHero: {} };
    const sousLaRegle = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { 'groupe-evanoui-se-reveille': true } }) });
    const prive = { wounds: blessuresDeBase(12, 0), hunger: { days: 1 } } as Partial<Combatant>;
    expect({
      interlude: juger(banc, {}, interlude), interludePrive: juger(banc, prive, interlude), sansRien: juger(banc, {}),
      regle: juger(sousLaRegle, {}), reglePrive: juger(sousLaRegle, prive), regleMort: juger(sousLaRegle, { dead: true }),
    }).toEqual({ interlude: false, interludePrive: true, sansRien: true, regle: false, reglePrive: true, regleMort: true });
  });

  it('UN survivant debout → aucune défaite', () => {
    banc.setState({ party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno' })] });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(false);
    expect(banc.getState().partyWiped).toBe(false);
  });

  it('un damné quitte le groupe, son bien au doyen ; il ne se réengage plus (LDB 19 l.89)', () => {
    const damne = hero({ id: 'h2', label: 'Bruno', damned: true, outOfRencontre: true });
    banc.setState({ party: [hero(), damne], possessions: [{ uid: 'pos-1', ownerId: 'h2', nature: 'vehicule', vehicleId: 'charrette', location: { kind: 'avec-son-proprietaire' }, items: [] }] as never });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(false);
    const s = banc.getState();
    expect(s.party.map((h) => h.id)).toEqual(['h1']);
    expect(s.possessions.map((p) => p.ownerId)).toEqual(['h1']);
    expect(s.succession.retires).toEqual({ h2: { sortie: 'damne' } });
    expect(refusDEntree(s, 'h2', undefined)).toEqual({ motif: 'herosDamne' });
  });

  it('une séquence ouverte retient le départ du damné jusqu’à sa clôture', () => {
    banc.setState({ party: [hero(), hero({ id: 'h2', label: 'Bruno', damned: true, outOfRencontre: true })], pendingCascade: { participants: [] } as never });
    checkPartyWiped(banc.getState, banc.setState);
    expect(banc.getState().party).toHaveLength(2);
  });

  it('le dernier héros debout damné : défaite, et le damné reste à l’écran de fin', () => {
    banc.setState({ party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', damned: true })] });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(true);
    expect(banc.getState()).toMatchObject({ partyWiped: true, party: [{ id: 'h1' }, { id: 'h2' }] });
  });

  it('le groupe aux gages d’une autre compagnie : il tient tant qu’un des siens y vit, mort avec le dernier (MyEdO/game#7024)', () => {
    const groupe = banc.getState().compagnieDuGroupe;
    const juger = (mort: boolean, party: Combatant[]) => {
      banc.setState({ partyWiped: false, party, compagnies: [{ id: 'employeur', reserve: [{ heros: hero({ id: 'h2', dead: mort, gages: { detacheDe: groupe } } as never) }] }] as never });
      return checkPartyWiped(banc.getState, banc.setState);
    };
    expect([juger(false, []), juger(false, [hero({ dead: true })]), juger(true, [])]).toEqual([false, false, true]);
    banc.setState({ partyWiped: false, party: [], compagnies: [] });
    expect(checkPartyWiped(banc.getState, banc.setState), 'une partie sans héros').toBe(false);
  });

  it('EN COMBAT : no-op (la défaite reste gérée par checkBattleOver via `battle`)', () => {
    banc.setState({
      party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', dead: true })],
      battle: { combatants: [], order: [], turn: 0, round: 1, log: [] } as never,
    });
    expect(checkPartyWiped(banc.getState, banc.setState)).toBe(false);
    expect(banc.getState().partyWiped).toBe(false);
    expect(banc.getState().battle).not.toBeNull();
  });

  it('au TICK d’entretien (avancerLeTemps) : groupe entier tombé → défaite + purge', () => {
    banc.setState({
      party: [hero({ dead: true }), hero({ id: 'h2', label: 'Bruno', dead: true })],
      pendingRest: { places: { bord: true }, quality: 'normale', jours: 1, perHero: {}, phase: 'setup' } as never,
    });
    banc.getState().avancerLeTemps(60);
    expect(banc.getState().partyWiped).toBe(true);
    expect(banc.getState().pendingRest).toBeNull();
  });
});
