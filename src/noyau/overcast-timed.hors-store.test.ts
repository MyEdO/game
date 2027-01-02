/**
 * Lot 5 — Surincantation (LDB 47 l.28-31), États à durée et États récurrents :
 * allocation du surplus de DR (Durée ×n, +Cibles), décrément des États posés par
 * sort, ré-application « un par Round » via effet actif porteur.
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { overcastTargetCandidates } from './combat/ciblesDeSurincantation';
import { herosDeScenario, groupeDeScenario } from '../scenes/test-scenarios/_heros';
import { findSpellById, type SpellData } from '../data';
import { applyOps } from '../engine/ops';
import { endOfRound, hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import type { CastResult } from '../engine/magic';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { sortDeTest } from './sortDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { campOf } from '../engine/relations';
import { PASSE } from './laissezPasser.testkit';
import { opsAuxDes } from '../engine/opsAuxDes.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { idDeLIncantation, incantationPosee } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { poserLInventaire } from '../engine/items/pose';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const okRes = (sl: number): CastResult => ({ cast: true, roll: 21, target: 70, sl: drFixe(sl), isCritical: false, isFumble: false });

function pair() {
  const [priest, ally] = groupeDeScenario(idsDeTest, ['pretre', 'soldat']);
  return { priest, ally };
}

beforeEach(() => {
  banc.getState().ensemencerLeTirage(31);
});

describe('États à durée en Rounds', () => {
  it('la pose en Rounds dit et porte sa durée ; endOfRound décrémente puis dissipe', () => {
    const c = pair().ally;
    const pose = poserLEtat(c, 'sonne', 1, catalogueDuProcessus(), { duree: { roundsLeft: 2 } });
    expect(faitsDe(pose)).toEqual([{ genre: 'etat', cible: c.id, camp: campOf(c), id: 'sonne', valeur: 1, duree: { rounds: 2 } }]);
    expect(c.conditions.find((x) => x.id === 'sonne')?.pionsLies).toEqual([{ rang: 1, roundsLeft: 2 }]);
    endOfRound(c, idsDeTest);
    expect(hasCondition(c, 'sonne')).toBe(true);
    const log = endOfRound(c, idsDeTest).journal;
    expect(hasCondition(c, 'sonne')).toBe(false);
    expect(faitsDe(log), 'l’État échu sort tout entier, dit par son fait').toContainEqual({ genre: 'etat', cible: c.id, camp: campOf(c), id: 'sonne', valeur: -1, tous: true });
  });

  it('un ajout sans durée laisse au pion daté son échéance, et n’en reçoit aucune (LDB 16 l.11)', () => {
    const c = pair().ally;
    poserLEtat(c, 'aveugle', 1, catalogueDuProcessus(), { duree: { roundsLeft: 3 } });
    poserLEtat(c, 'aveugle', 1, catalogueDuProcessus());
    expect(c.conditions.find((x) => x.id === 'aveugle')).toEqual({ id: 'aveugle', value: 2, pionsLies: [{ rang: 1, roundsLeft: 3 }] });
  });

  it('op condition.durationRounds → pose en Rounds (Régurgitation : Sonné 1d10 Rounds)', () => {
    const c = pair().ally;
    opsAuxDes(c, [{ op: 'condition', id: { id: 'sonne' }, durationRounds: { dice: { n: 1, sides: 10 } } }], { auteurId: null, idNeuf: idsDeTest }, desDuTest);
    const [pion] = c.conditions.find((x) => x.id === 'sonne')!.pionsLies!;
    expect(pion.roundsLeft).toBeGreaterThanOrEqual(1);
    expect(pion.roundsLeft).toBeLessThanOrEqual(10);
  });
});

describe('États récurrents (« un par Round »)', () => {
  it('op condition.perRound : ré-appliqué chaque fin de Round pendant la durée du sort', () => {
    const c = pair().ally;
    applyOps(c, [{ op: 'condition', id: { id: 'hemorragique' }, perRound: true }], { auteurId: null, idNeuf: idsDeTest, label: 'Malédiction', defaultDurationRounds: 2 });
    expect(hasCondition(c, 'hemorragique')).toBe(false); // récurrent : agit en fin de Round
    endOfRound(c, idsDeTest);
    // fin de Round 1 : +1 Hémorragique (le saignement immédiat tick aussi via endOfRound → PB)
    expect(c.conditions.find((x) => x.id === 'hemorragique')?.value).toBeGreaterThanOrEqual(1);
    const v1 = c.conditions.find((x) => x.id === 'hemorragique')!.value;
    endOfRound(c, idsDeTest);
    const v2 = c.conditions.find((x) => x.id === 'hemorragique')?.value ?? 0;
    expect(v2).toBeGreaterThanOrEqual(v1); // ré-appliqué au Round 2 (dernier de l'effet)
    expect(c.activeEffects?.length ?? 0).toBe(0); // l'effet porteur expiré
  });

  it('op perRound : Récolte de Rhya produit 1 Ration par Round actif (durée étendue par Surincantation)', () => {
    const c = pair().ally;
    poserLInventaire(c, []);
    // Durée 1 Round portée à 3 par Surincantation de Durée → 3 Rations (1 par Round actif).
    applyOps(c, [{ op: 'perRound', ops: [{ op: 'giveTrapping', objet: { id: 'ration' } }] }],
      { auteurId: null, idNeuf: idsDeTest, label: 'Récolte de Rhya', defaultDurationRounds: 3 });
    expect((c.items ?? []).filter((it) => it.trappingId === 'ration').length).toBe(0); // rien à l'incantation
    endOfRound(c, idsDeTest);
    endOfRound(c, idsDeTest);
    endOfRound(c, idsDeTest);
    expect((c.items ?? []).filter((it) => it.trappingId === 'ration').length).toBe(3);
    expect(c.activeEffects?.length ?? 0).toBe(0); // effet porteur dissipé après 3 Rounds
  });
});

/** Combattant minimal posé en (x,0) pour les listes de cibles. */
function stub(id: string, camp: 'groupe' | 'ennemis', x: number, wounds = 12): Combatant {
  return blessuresSurLeProfil({
    id, label: id, camp,
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12, wounds),
    advantage: elanFixe(0), conditions: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4, pos: { x, y: 0 },
  }) as Combatant;
}

describe('overcastTargetCandidates — cibles supplémentaires proposables (modale, LDB 47 l.28-31)', () => {
  it('Projectile : exclut la cible principale, le figurant tombé à 0 PB (hors de combat) et le mort', () => {
    const caster = stub('w', 'groupe', 0);
    const downed = { ...stub('e3', 'ennemis', 3, 0), conditions: [{ id: 'inconscient', value: 1 }] }; // Mort Subite au dépassement : LDB 18 l.46
    const dead = { ...stub('e4', 'ennemis', 4), dead: true };
    const pool = [caster, stub('e1', 'ennemis', 1), stub('e2', 'ennemis', 2), downed, dead];
    const ids = overcastTargetCandidates(null, pool, caster, 'e1', findSpellById('carreau')!, 0).map((c) => c.id);
    expect(ids).toEqual(['e2']);
  });

  it('Projectile : les cibles supplémentaires doivent être À PORTÉE du Sort', () => {
    const caster = stub('w', 'groupe', 0); // Carreau : Portée FM mètres → FM 30 = 15 cases
    const far = stub('e3', 'ennemis', 90);
    const ids = overcastTargetCandidates(null, [caster, stub('e1', 'ennemis', 1), stub('e2', 'ennemis', 2), far], caster, 'e1', findSpellById('carreau')!, 0).map((c) => c.id);
    expect(ids).toEqual(['e2']);
  });

  it('bénéfique : le lanceur et un allié Inconscient restent proposables (un soin le réveille), un mort non', () => {
    const caster = stub('w', 'groupe', 0);
    const ko = stub('h2', 'groupe', 1, 0);
    poserLEtat(ko, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
    const dead = { ...stub('h3', 'groupe', 2), dead: true };
    const ids = overcastTargetCandidates(null, [caster, stub('h1', 'groupe', 3), ko, dead], caster, 'h1', findSpellById('benediction-de-guerison')!, 0).map((c) => c.id);
    expect(ids).toEqual(['w', 'h2']);
  });
});

describe('Surincantation (LDB 47 l.28-31)', () => {
  it('un réglage d’après le jet (`apresLeJet`) joué avant le dé se refuse au journal, avec ce qui le ferme', () => {
    const wiz = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [wiz] as Combatant[], ...incantationPosee({ casterId: wiz.id, targetId: wiz.id, spellId: 'armure-aethyrique', missile: false, result: null }) });
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast).toBeUndefined();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'jetFerme', fermeture: 'jetNonLance' });
  });

  it('les pas de Surincantation respectent le budget (+2 DR par allocation, au-delà du NI)', () => {
    const { priest, ally } = pair();
    const wiz = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [wiz, priest, ally] as Combatant[] });
    // Armure Aethyrique : NI 2 ; DR 6 → surplus 4 → budget 2 allocations.
    banc.setState({ ...incantationPosee({ casterId: wiz.id, targetId: wiz.id, spellId: 'armure-aethyrique', missile: false, result: { ...okRes(6), niRequired: 2 } }) }); // NI figé au jet (`evaluateCasting`)
    banc.getState().jetRegler('cascade', 'surincantationDuree', 3, idDeLIncantation(banc.getState()));
    expect(banc.getState().refus?.raison).toEqual({ motif: 'surincantationEpuisee' });
    expect(incantationEnCours(banc.getState())!.overcast).toBeUndefined();
    banc.getState().jetRegler('cascade', 'surincantationDuree', 2, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast).toEqual({ range: 0, zone: 0, duration: 2, targets: 0, damage: 0, option: 0 });
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState())); // rend un pas
    expect(incantationEnCours(banc.getState())!.overcast).toEqual({ range: 0, zone: 0, duration: 1, targets: 0, damage: 0, option: 0 });
  });

  it('les Bénédictions surincantent sur le DR ENTIER (LDB 41 « Degrés de Réussite ») : +4 DR → 2 allocations', () => {
    const { priest, ally } = pair();
    banc.setState({ party: [priest, ally] as Combatant[] });
    banc.setState({ ...incantationPosee({ casterId: priest.id, targetId: ally.id, spellId: 'benediction-de-bataille', missile: false, result: okRes(4) }) });
    banc.getState().jetRegler('cascade', 'surincantationDuree', 1, idDeLIncantation(banc.getState()));
    banc.getState().jetRegler('cascade', 'surincantationCibles', 2, idDeLIncantation(banc.getState()));
    expect(banc.getState().refus?.raison).toEqual({ motif: 'surincantationEpuisee' });
    banc.getState().jetRegler('cascade', 'surincantationCibles', 1, idDeLIncantation(banc.getState()));
    expect(incantationEnCours(banc.getState())!.overcast).toEqual({ range: 0, zone: 0, duration: 1, targets: 1, damage: 0, option: 0 });
    banc.getState().jetRegler('cascade', 'surincantationZone', 1, idDeLIncantation(banc.getState()));
    expect(banc.getState().refus?.raison).toEqual({ motif: 'axeFerme' });
    expect(incantationEnCours(banc.getState())!.overcast!.zone).toBe(0);
  });

  it('durée ×(1+n) et cible supplémentaire appliquées par applyCast', () => {
    const { priest, ally } = pair();
    const wiz = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [wiz, priest, ally] as Combatant[] });
    const sort = { ...findSpellById('benediction-de-bataille')!, famille: 'arcane' as const, cn: 0 }; // gabarit +10 CC 6 rounds en SORT
    applyCast(banc.getState, banc.setState, PASSE, wiz, [priest, ally], sort, okRes(4), false, undefined, { durationMult: 2 });
    const p = banc.getState().party.find((h) => h.id === priest.id)!;
    const a = banc.getState().party.find((h) => h.id === ally.id)!;
    expect(p.activeEffects?.[0]).toMatchObject({ characteristic: 'capacite-de-combat', bonus: 10, duration: { scale: 'rounds', left: 12 } }); // 6 ×2
    expect(a.activeEffects?.[0]).toMatchObject({ characteristic: 'capacite-de-combat', bonus: 10, duration: { scale: 'rounds', left: 12 } }); // cible étendue
    expect(banc.getState().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'effet' && 'duree' in e.fait ? [[e.fait.cible, e.fait.duree]] : [])))
      .toEqual([[priest.id, { rounds: 12 }], [ally.id, { rounds: 12 }]]); // la durée surincantée se dit au fait de chaque cible
  });

  it.each([
    ['Rounds imprimés', { kind: 'rounds', value: 2 }, 10 + 2 * 2],
    ['minutes imprimées', { kind: 'clock', value: 3, unite: 'minutes' }, 10 + 2 * 3],
  ] as const)('durée changée par une option : chaque pas ajoute la durée imprimée (LDB 47 l.15), %s', (_nom, duration, rounds) => {
    const { priest } = pair();
    const wiz = herosDeScenario(idsDeTest, 'sorcier');
    banc.setState({ party: [wiz, priest] as Combatant[] });
    const effects = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'charMod', characteristic: 'force', mod: 10 }] } } as SpellData['effects'];
    const sort = { ...sortDeTest('duree-changee', { effects }), duration: { kind: 'rounds', value: 10 }, initiales: { range: null, target: null, duration } } as Parameters<typeof applyCast>[5];
    applyCast(banc.getState, banc.setState, PASSE, wiz, [priest], sort, okRes(4), false, undefined, { durationMult: 3 });
    expect(banc.getState().party.find((h) => h.id === priest.id)!.activeEffects?.[0]).toMatchObject({ duration: { scale: 'rounds', left: rounds } });
  });
});
