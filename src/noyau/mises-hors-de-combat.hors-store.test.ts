/**
 * #5347 — la mise hors de combat a un auteur. Le balayage unique (`constaterLesMisesHorsDeCombat`) émet `onSlain` une
 * fois par bascule, `onKill` sur l'auteur debout et adversaire (`misHorsDeCombatPar`), qui note sa victime
 * (`misHorsDeCombat`), et `onDeath` au passage à la mort ; `onZeroWounds` avant eux, à chaque chute à 0 Blessure (#5578).
 * LDB 85 l.17, l.98.
 */
import { issueDeMarge } from '../engine/issueDeTest';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { ValeurDeRegle } from '../data/schemas/_ids.generated';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { applyHealWounds } from '../engine/healing';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { checkBattleOver } from './combat/finDeCombat';
import { evaluateMissile } from '../engine/testDeMagie';
import { battleRng, seedBattleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { heroDuDuel, ouvrirLeDuel } from './combatDeTest.testkit';
import { testScene } from '../scenes/scene.testkit';
import { resolveMelee } from '../engine/toucheResolue';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { stacks } from '../engine/pionsDEtat';
import { hasCondition, sortirDeLaRencontre, projeterLesEtats } from '../engine/conditions';
import { sourceDeLEtat, poserLEtat, retirerLEtat } from '../engine/poseDesEtats';
import type { RegleOptionnelleId } from '../engine/policy';
import { resolveWeaponArea } from './combatArea';
import { appliquerLaManoeuvreSurCible } from './effetsDeManoeuvre';
import { runCombatHooks } from './combatHooks';
import { auteurDeLaCause, constaterDeces } from '../engine/fortune';
import { createHero } from '../engine/character';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { flowFromEffects } from './monde/flow';
import { porteurParId } from './monde/combatants';
import { resolveRecoverTest } from './combat/recover';
import type { Combatant } from '../engine/types';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { drFixe } from '../engine/tests.testkit';
import { passerUnRoundDansLesZones, surLOccupant } from './monde/zones.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { bus, EVT } from './bus';
import { t } from '../i18n';
import { PASSE } from './laissezPasser.testkit';
import { desDe } from '../engine/dice.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { COND } from '../engine/etatsNommes';

/** Un Trait témoin : chaque déclencheur pose son État marqueur sur son porteur. */
type TraitDeTest = NonNullable<LivreDeTest['traits.json']>[number];
type EffetDuTrait = NonNullable<TraitDeTest['effects']>[number];
const marque = (trigger: EffetDuTrait['trigger'], etat: string): EffetDuTrait => ({
  trigger, on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: etat } }] } },
});
const TEMOIN: TraitDeTest = {
  id: 'temoin-5347', type: 'traits', label: 'Témoin', desc: 'Trait de test.', source: { book: 'livre-de-base', page: 338 },
  effects: [marque('onSlain', 'sonne'), marque('onKill', 'extenue'), marque('onDeath', 'assourdi')],
};
const livre = livreDe(catalogueDuBanc(SANS_DEROUTE));
const catalogue = catalogueDeTest({ ...livre, 'traits.json': [...(livre['traits.json'] ?? []), TEMOIN] });
let banc: Banc;
const g = () => banc.getState();
const cat = () => g().catalogue;
const aMisHorsDeCombat = (c: Combatant) => hasCondition(c, 'sonne', cat());
const aTue = (c: Combatant) => hasCondition(c, 'extenue', cat());
const estMort = (c: Combatant) => hasCondition(c, 'assourdi', cat());

beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue });
  seedBattleRng(5347);
});

function regler<I extends RegleOptionnelleId>(id: I, valeur: ValeurDeRegle[I]): void {
  const enCours = livreDe(cat());
  banc.recomposer(catalogueDeTest({ ...enCours, regles: { ...enCours.regles, [id]: valeur } }));
}

/** Le duel H contre E, un tiers T du camp `tiers` debout, chacun porteur du Témoin. */
function duel(tiers: 'groupe' | 'ennemis'): { H: Combatant; E: Combatant; T: Combatant } {
  const party = [heroDuDuel(), createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H2', seed: 2 }, cat())];
  const { H, E, T } = ouvrirLeDuel(banc, { scene: testScene(), party }, 'enc-mutants', tiers);
  for (const c of [H, E, T!]) {
    c.traits = [...(c.traits ?? []).filter((t) => t.id !== 'corruption'), { id: TEMOIN.id }];
    c.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 };
  }
  return { H, E, T: T! };
}

/** Le combattant `c` relu dans la bataille. */
const vivant = (c: Combatant) => g().battle!.combatants.find((x) => x.id === c.id)!;
/** H frappe E en mêlée par le vrai chemin du coup, sur les dés imposés. */
const frappe = (H: Combatant, E: Combatant) => {
  const arme = H.weapons[0];
  applyAttackResult(g, banc.setState, H, E, arme, resolveMelee(H, E, arme, desDe(battleRng()), {}, cat()), { suite: { passe: PASSE } });
};
/** Après le balayage : `victime` hors de combat par `auteur`, qui la compte et réagit (`onKill`). */
function expectHorsDeCombatPar(victime: Combatant, auteur: Combatant): void {
  draineCascade(g, 20);
  checkBattleOver(g, banc.setState);
  const v = vivant(victime), a = vivant(auteur);
  expect({ misPar: v.misHorsDeCombatPar, onSlain: aMisHorsDeCombat(v), onKill: aTue(a), fait: a.misHorsDeCombat })
    .toEqual({ misPar: a.id, onSlain: true, onKill: true, fait: [v.id] });
}
/** Projectile arcane de test (LDB 46 l.104) : Dégâts 8 + DR + BFM. */
const PROJECTILE = ({ id: 'dard-test', label: 'Dard', ecole: 'sort', subType: null, famille: 'arcane', cn: 0, range: null, target: 1, duration: null, desc: '', source: { book: 'LDB', page: 0 }, missile: true, damage: 8 }) as never;

const sortDe = (lanceur: Combatant, cible: Combatant, ops: GameOp[]) =>
  applyOps(cible, ops, { idNeuf: g().forgerUnId, caster: lanceur, auteurId: lanceur.id, catalogue: cat() });

describe('#5347 — un chemin à auteur connu : `onSlain`, `onKill` et le fait', () => {
  it('le coup de mêlée qui met E hors de combat', () => {
    const { H, E } = duel('ennemis');
    poserLesBlessures(E, { ...E.wounds, current: 1 });
    imposerLesD100(23, 95);
    frappe(H, E);
    expectHorsDeCombatPar(E, H);
    const deOnKill = g().battle!.log.filter((l) => l.entree.sorte === 'fait' && l.entree.fait.genre === 'etat' && l.entree.fait.id === 'extenue');
    expect(deOnKill.map((l) => l.actorId), 'les lignes d’`onKill` vont à l’auteur').toEqual([H.id]);
  });

  it('la Blessure critique qui pose l’Inconscient (Clavicule cassée) : LDB 18 l.151', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, blessuresDeBase(40, 40, E));
    imposerLesD100(11, 99, 54, 95, 99, 99, 99);
    frappe(H, E);
    expectHorsDeCombatPar(E, H);
  });

  it('la Blessure critique dont le Test raté pose l’Inconscient (Entaille douloureuse) : LDB 18 l.144', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, blessuresDeBase(40, 40, E));
    imposerLesD100(11, 99, 54, 63, 99, 99, 99);
    frappe(H, E);
    expectHorsDeCombatPar(E, H);
    expect(sourceDeLEtat(vivant(E), COND.hemorragique), 'l’Hémorragique de la Blessure critique a pour source l’attaquant').toBe(H.id);
  });

  it('la Blessure critique défensive (Parade sur un double) : l’auteur est le défenseur : LDB 13 l.183', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, blessuresDeBase(40, 40, E));
    imposerLesD100(95, 11, 54, 95, 99, 99, 99);
    const arme = E.weapons[0];
    applyAttackResult(g, banc.setState, E, H, arme, resolveMelee(E, H, arme, desDe(battleRng()), { defense: 'parade' }, cat()), { suite: { passe: PASSE } });
    expectHorsDeCombatPar(E, H);
  });

  it('le Projectile magique (`applyCast`) qui met E hors de combat', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, { ...E.wounds, current: 1 });
    imposerLesD100(50, 99, 99, 99, 99);
    const mres = evaluateMissile(H, E, PROJECTILE, { cast: true, roll: 44, target: 60, sl: drFixe(4), isCritical: false, isFumble: false }, undefined, 0, cat());
    applyCast(g, banc.setState, PASSE, H, [E], PROJECTILE, mres, true, undefined, undefined);
    expectHorsDeCombatPar(E, H);
  });
});

describe('#5347 — les autres chemins à auteur connu', () => {
  it('le Tir de zone (`resolveWeaponArea`) : l’Inconscient du saignement a pour auteur le tireur : AA 42 l.5', () => {
    const { H, E, T } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, { ...E.wounds, current: 1 });
    poserLEtat(E, COND.hemorragique, 1, cat(), { auteur: null });
    const arme = { label: 'Tromblon', type: 'distance', range: 20, damage: { flat: 8, plusBF: false }, qualities: [{ id: 'tir-de-zone', value: 3 }] } as never;
    resolveWeaponArea(g, banc.setState, { passe: PASSE, attacker: H, primaryTarget: T, weapon: arme, damage: 8, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 5 }, () => () => [E]);
    expectHorsDeCombatPar(E, H);
  });

  it('la plaie critique rouverte (LDB 18 l.118) : son Hémorragique a pour source l’attaquant', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, blessuresDeBase(40, 40, E));
    E.traumas = [{ uid: 'plaie', label: 'Blessure béante', location: 'brasD', bleedOnReinjury: 1, needsSurgery: true }] as never;
    imposerLesD100(23, 95, 99, 99, 99);
    frappe(H, E);
    expect(sourceDeLEtat(vivant(E), COND.hemorragique)).toBe(H.id);
  });

  it('la zone d’un sort (`prisesDuRound`) : l’auteur est son lanceur (`casterId`)', () => {
    const { H, E } = duel('ennemis');
    const zone = { label: 'Zone', tiles: [E.pos!], duration: { scale: 'rounds', left: 3 }, casterId: H.id, perRound: surLOccupant({ op: 'condition', id: { id: 'inconscient' } }) } as never;
    passerUnRoundDansLesZones([zone], g().battle!.combatants, battleRng(), cat());
    expectHorsDeCombatPar(E, H);
  });

  it('le dé de la zone d’un sort tombe à sa porte à la fin du Round, l’auteur reste son lanceur. LDB 48 l.250', () => {
    const { H, E } = duel('ennemis');
    poserLesBlessures(E, blessuresDeBase(8, 8, E));
    g().battle!.zones = [{ label: 'Zone', tiles: [E.pos!], duration: { scale: 'rounds', left: 3 }, casterId: H.id, perRound: surLOccupant(
      { op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 6 } }, ignoreTB: true, ignoreAP: true }, { op: 'condition', id: { id: 'en-flammes' } },
    ) }] as never;
    runCombatHooks('onRoundEnd', { get: g, set: banc.setState, battle: g().battle!, sink: () => {} } as never);
    expect([vivant(E).wounds.current, hasCondition(vivant(E), COND.enFlammes, cat())]).toEqual([8, false]);
    draineCascade(g, 20, (e) => (e.kind === 'operationsDe' ? 9 : undefined));
    expect(vivant(E).wounds.current).toBe(0);
    expect(sourceDeLEtat(vivant(E), COND.enFlammes)).toBe(H.id);
  });

  it('le Martyr : le prêtre qui encaisse le coup a pour auteur l’attaquant : LDB 43 l.107', () => {
    const { H, E, T } = duel('groupe');
    T.important = true;
    poserLesBlessures(T, { ...T.wounds, current: 1 });
    poserLEtat(T, COND.hemorragique, 1, cat(), { auteur: null });
    H.activeEffects = [{ label: 'Martyr', bonus: 0, duration: { scale: 'rounds', left: 4 }, martyrGuard: { pretre: T.id, ajoutAuBE: { bonusOf: 'endurance' } } }] as never;
    imposerLesD100(23, 95, 99, 99, 99);
    frappe(E, H);
    expectHorsDeCombatPar(T, E);
  });

  it('la manœuvre (`appliquerLaManoeuvreSurCible`) : l’auteur est l’attaquant', () => {
    const { H, E } = duel('ennemis');
    const manoeuvre = { id: 'manoeuvre-de-test', effects: [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'inconscient' } }] } } }] } as never;
    appliquerLaManoeuvreSurCible(g, banc.setState, { attackerId: H.id, targetId: E.id, def: manoeuvre, indice: 0 });
    expectHorsDeCombatPar(E, H);
  });

  it('une manœuvre au dé de Blessures : la perte s’affiche et la chute à 0 se juge une fois le dé tombé', () => {
    const { H, E } = duel('ennemis');
    poserLesBlessures(E, blessuresDeBase(E.wounds.current, 5, E));
    const pertes: string[] = [];
    const off = bus.on(EVT.ANIM_FLOAT, (d) => { if (d.kind === 'blessures') pertes.push(d.text); });
    const etreinte = garanti(entreeDe('maneuvers', 'etreinte-glaciale', catalogueDuProcessus()), 'etreinte-glaciale', 'manœuvre');
    appliquerLaManoeuvreSurCible(g, banc.setState, { attackerId: H.id, targetId: E.id, def: etreinte, indice: 0, issues: { attaquant: issueDeMarge(2), cible: issueDeMarge(-2) } });
    expect([vivant(E).wounds.current, hasCondition(vivant(E), COND.aTerre, cat()), pertes]).toEqual([5, false, []]);
    expect(draineCascade(g, 20, () => 4)[0]).toBe('operationsDe');
    off();
    expect([vivant(E).wounds.current, hasCondition(vivant(E), COND.aTerre, cat()), pertes]).toEqual([0, true, [t('fx.blessures', { n: 5 })]]);
  });

  it('la mort-auto d’un Inconscient (LDB 16 l.113) : la mise hors de combat reste à celui qui l’a mis Inconscient', () => {
    regler('combat-cible-inconsciente', 'mort-auto');
    const { H, E, T } = duel('ennemis');
    sortDe(H, E, [{ op: 'condition', id: { id: 'inconscient' } } as GameOp]);
    checkBattleOver(g, banc.setState);
    T.engagedWith = [];
    imposerLesD100(23, 95, 99, 99, 99);
    frappe(H, E);
    expectHorsDeCombatPar(E, H);
    expect(estMort(vivant(E))).toBe(true);
  });

  it('l’achèvement par T d’un Inconscient mis hors de combat par H (mort-auto) : chacun son `onKill` et son fait : LDB 85 l.17', () => {
    regler('combat-cible-inconsciente', 'mort-auto');
    const { H, E, T } = duel('groupe');
    sortDe(H, E, [{ op: 'condition', id: { id: 'inconscient' } } as GameOp]);
    checkBattleOver(g, banc.setState);
    imposerLesD100(23, 95, 99, 99, 99);
    frappe(T, E);
    draineCascade(g, 20);
    checkBattleOver(g, banc.setState);
    const v = vivant(E), a = vivant(H), b = vivant(T);
    expect({ misPar: v.misHorsDeCombatPar, tuePar: auteurDeLaCause(v.deces!), mort: estMort(v), onKillH: aTue(a), onKillT: aTue(b), faitH: a.misHorsDeCombat, faitT: b.misHorsDeCombat })
      .toEqual({ misPar: H.id, tuePar: T.id, mort: true, onKillH: true, onKillT: true, faitH: [E.id], faitT: [E.id] });
  });

  it('l’Hémorragique posé par H fait tomber E en fin de Round : l’auteur est la source de l’État : LDB 16 l.105', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, { ...E.wounds, current: 1 });
    sortDe(H, E, [{ op: 'condition', id: { id: 'hemorragique' } } as GameOp]);
    const battle = g().battle!;
    runCombatHooks('onRoundEnd', { get: g, set: banc.setState, battle, sink: () => {} });
    expect(hasCondition(vivant(E), 'inconscient', cat()), 'le saignement à 0 PB pose l’Inconscient').toBe(true);
    expectHorsDeCombatPar(E, H);
  });

  it('le premier sang (NADJ 21 l.125) : la cible touchée sort de la rencontre, l’auteur est l’attaquant', () => {
    const { H, E } = duel('ennemis');
    E.important = true;
    poserLesBlessures(E, blessuresDeBase(40, 40, E));
    banc.setState({ battle: { ...g().battle!, victoryCondition: { type: 'firstBlood' } } });
    imposerLesD100(23, 95, 99, 99, 99);
    frappe(H, E);
    expect(vivant(E).exitReason).toBe('firstBlood');
    expectHorsDeCombatPar(E, H);
  });

  for (const issue of ['survivre', 'accepter'] as const) {
    it(`le Destin (« ${issue} ») du héros frappé à mort : l’auteur est l’assaillant du coup : LDB 17 l.31`, () => {
      regler('combat-deviation-critique', false);
      const { H, E } = duel('ennemis');
      H.fate = 2;
      H.important = true;
      imposerLesD100(11, 99, 54, 100, 99, 99, 99);
      const arme = E.weapons[0];
      applyAttackResult(g, banc.setState, E, H, arme, resolveMelee(E, H, arme, desDe(battleRng()), {}, cat()), { suite: { passe: PASSE } });
      draineCascade(g, 20);
      expect(g().pendingFateSave?.heroId).toBe(H.id);
      g().fenetreChoisir('destin', 'issue', issue);
      expectHorsDeCombatPar(H, E);
    });
  }
});

describe('#5347 — sans auteur, ou sur un allié : `onSlain` seul', () => {
  it('la fuite (`sortirDeLaRencontre`, sans auteur) n’émet que `onSlain`', () => {
    const { H, E } = duel('ennemis');
    sortirDeLaRencontre(E, 'fuite', null, [], cat());
    checkBattleOver(g, banc.setState);
    expect(aMisHorsDeCombat(E)).toBe(true);
    expect(estMort(E)).toBe(false);
    expect(aTue(H)).toBe(false);
    expect(H.misHorsDeCombat ?? []).toEqual([]);
  });

  it('H met hors de combat son allié T : aucun `onKill`, aucun fait', () => {
    const { H, T } = duel('groupe');
    sortDe(H, T, [{ op: 'condition', id: { id: 'inconscient' } } as GameOp]);
    checkBattleOver(g, banc.setState);
    expect(T.misHorsDeCombatPar).toBe(H.id);
    expect(aMisHorsDeCombat(T)).toBe(true);
    expect(aTue(H)).toBe(false);
    expect(H.misHorsDeCombat ?? []).toEqual([]);
  });
});

describe('#5347 — une bascule, une émission', () => {
  it('E relevé puis remis hors de combat : deux bascules, deux faits', () => {
    const { H, E } = duel('ennemis');
    const inconscient: GameOp[] = [{ op: 'condition', id: { id: 'inconscient' } } as GameOp];
    sortDe(H, E, inconscient);
    checkBattleOver(g, banc.setState);
    retirerLEtat(vivant(E), COND.inconscient, 1, cat());
    checkBattleOver(g, banc.setState);
    sortDe(H, vivant(E), inconscient);
    checkBattleOver(g, banc.setState);
    expect(vivant(H).misHorsDeCombat).toEqual([E.id, E.id]);
  });

  it('le héros dont le Destin est en suspens n’est pas constaté ; « Comment ça a pu rater ? » efface le coup : LDB 17 l.32', () => {
    regler('combat-deviation-critique', false);
    const { H, E } = duel('ennemis');
    H.fate = 2;
    H.important = true;
    poserLesBlessures(H, { ...H.wounds, current: 1 });
    poserLEtat(H, COND.hemorragique, 1, cat(), { auteur: null });
    imposerLesD100(11, 99, 54, 100, 99, 99, 99);
    const arme = E.weapons[0];
    applyAttackResult(g, banc.setState, E, H, arme, resolveMelee(E, H, arme, desDe(battleRng()), {}, cat()), { suite: { passe: PASSE } });
    draineCascade(g, 20);
    expect(g().pendingFateSave?.heroId).toBe(H.id);
    expect(hasCondition(vivant(H), COND.inconscient, cat()), 'le coup l’a mis hors de combat').toBe(true);
    checkBattleOver(g, banc.setState);
    g().fenetreChoisir('destin', 'issue', 'eviter');
    draineCascade(g, 20);
    checkBattleOver(g, banc.setState);
    expect({ onSlain: aMisHorsDeCombat(vivant(H)), onKill: aTue(vivant(E)), fait: vivant(E).misHorsDeCombat ?? [] }).toEqual({ onSlain: false, onKill: false, fait: [] });
  });
});

describe('#5347 — un combattant qui entre déjà hors de combat', () => {
  it('le héros Inconscient à l’entrée ne déclenche aucun `onSlain`', () => {
    const H2 = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H2', seed: 2 }, cat());
    H2.traits = [...(H2.traits ?? []), { id: TEMOIN.id }];
    projeterLesEtats(H2, [{ id: 'inconscient', value: 1 }]);
    const { E } = ouvrirLeDuel(banc, { scene: testScene(), party: [heroDuDuel(), H2] }, 'enc-mutants');
    E.dead = false;
    checkBattleOver(g, banc.setState);
    const entre = g().battle!.combatants.find((c) => c.id === H2.id)!;
    expect(hasCondition(entre, 'inconscient', cat())).toBe(true);
    expect(aMisHorsDeCombat(entre)).toBe(false);
  });
});

describe('#5347 — la source d’un État', () => {
  it('la dernière pose qui porte un lanceur porte la source ; une pose sans lanceur la garde', () => {
    const { H, E, T } = duel('ennemis');
    const empetrer: GameOp[] = [{ op: 'condition', id: { id: 'empetre' } } as GameOp];
    sortDe(E, H, empetrer);
    expect(sourceDeLEtat(H, COND.empetre)).toBe(E.id);
    sortDe(T, H, empetrer);
    expect(H.conditions.find((c) => c.id === 'empetre')).toMatchObject({ value: 2, pionsLies: [{ entrave: { sourceId: E.id } }, { entrave: { sourceId: T.id } }] });
    applyOps(H, empetrer, { auteurId: null, idNeuf: g().forgerUnId, catalogue: cat() });
    expect(sourceDeLEtat(H, COND.empetre)).toBe(T.id);
    // LDB 16 l.66 : sans Force d'évasion figée, se libérer s'oppose à la Force de la source vivante.
    expect(resolveRecoverTest(H, 'empetre', g().battle!, cat())?.opposition?.jet).toMatchObject({ porteur: T.id });
  });
});

describe('#5347 — le fait se lit par une `Formula` après la victoire', () => {
  it('`onVictory` : Dégâts égaux au nombre de combattants que H a mis hors de combat', () => {
    const { H, E, T } = duel('ennemis');
    for (const c of [E, T]) constaterDeces(c, { genre: 'coup', assaillantId: H.id }, H.id, []);
    banc.setState({ battle: { ...g().battle!, onVictory: flowFromEffects([
      { type: 'ops', on: 'heros', heroId: H.id, ops: [{ op: 'wounds', amount: { misHorsDeCombat: true }, ignoreTB: true, ignoreAP: true }] },
    ] as Effect[]) } });
    const avant = H.wounds.current;
    checkBattleOver(g, banc.setState);
    draineCascade(g, 20);
    expect(g().battle!.over?.groupe).toBe('victoire');
    const duGroupe = porteurParId(g(), H.id)!;
    expect(duGroupe.misHorsDeCombat).toEqual([E.id, T.id]);
    expect(duGroupe.wounds.current).toBe(avant - 2);
  });
});

/** Un Trait témoin de la chute à 0 Blessure : un pion d'Aveuglé par émission. */
const ZERO: TraitDeTest = { ...TEMOIN, id: 'temoin-5578', effects: [marque('onZeroWounds', 'aveugle')] };

describe.each(['4e', '5e'] as const)('#5578 — la chute à 0 Blessure du Démoniaque, au cœur %s : LDB 85 l.98 ; CRB 115 l.86-88', (coeur) => {
  const REDUIT: GameOp[] = [{ op: 'reduceToZero' }];
  const balayer = () => { checkBattleOver(g, banc.setState); draineCascade(g, 20); };
  /** Le duel dont E, `important` ou non, est un Démoniaque à 20 Blessures, porteur des deux témoins. */
  const duelDuDemon = (important: boolean) => {
    banc.recomposer(composer({ ...BIBLIOTHEQUE, 'traits.json': [...(BIBLIOTHEQUE['traits.json'] as unknown[]), TEMOIN, ZERO] } as never, { regles: SANS_DEROUTE, coeur }));
    const { H, E } = duel('ennemis');
    E.traits = [{ id: 'demoniaque', indice: 8 }, { id: TEMOIN.id }, { id: ZERO.id }] as never;
    poserLesBlessures(E, blessuresDeBase(20, 20, E));
    E.important = important;
    return { H, E };
  };
  const banni = (c: Combatant) => ({ mort: !!c.dead, cause: c.deces?.genre });

  it.each([['`important`, debout à 0 Blessure', true], ['figurant', false]])('%s : banni, et porté au crédit de celui qui l’a fait tomber', (_cas, important) => {
    const { H, E } = duelDuDemon(important);
    sortDe(H, E, REDUIT);
    balayer();
    expect(banni(vivant(E))).toEqual({ mort: true, cause: 'bannissement' });
    expect({ onKill: aTue(vivant(H)), fait: vivant(H).misHorsDeCombat }).toEqual({ onKill: true, fait: [E.id] });
  });

  it('Inconscient avec des Blessures : il reste ; porté ensuite à 0 : banni, sans second crédit', () => {
    const { H, E } = duelDuDemon(true);
    sortDe(H, E, [{ op: 'condition', id: { id: 'inconscient' } } as GameOp]);
    balayer();
    expect(banni(vivant(E))).toEqual({ mort: false, cause: undefined });
    sortDe(H, vivant(E), REDUIT);
    balayer();
    expect(banni(vivant(E))).toEqual({ mort: true, cause: 'bannissement' });
    expect(vivant(H).misHorsDeCombat).toEqual([E.id]);
  });

  it('tué avec des Blessures : mort de sa cause, sans bannissement', () => {
    const { H, E } = duelDuDemon(true);
    constaterDeces(E, { genre: 'coup', assaillantId: H.id }, H.id, [], cat());
    balayer();
    expect(banni(vivant(E))).toEqual({ mort: true, cause: 'coup' });
    expect(hasCondition(vivant(E), 'aveugle', cat())).toBe(false);
  });

  it('une émission par chute : à 0, rien au balayage suivant ; soigné puis remis à 0, elle repart', () => {
    const { H, E } = duelDuDemon(true);
    E.traits = [{ id: ZERO.id }];
    const emissions = () => stacks(vivant(E), 'aveugle', cat());
    sortDe(H, E, REDUIT);
    balayer();
    balayer();
    expect(emissions()).toBe(1);
    applyHealWounds(vivant(E), 5, [], {}, cat());
    balayer();
    sortDe(H, vivant(E), REDUIT);
    balayer();
    expect(emissions()).toBe(2);
  });
});
