/**
 * #7378 — le feu et la seule guérison, joués par la partie aux deux cœurs sur des Traits de fixture : les Blessures et la Blessure
 * critique du feu ne se régénèrent pas, un coup de feu qui blesse joue l'effet du porteur, et un porteur ne regagne ses
 * Blessures que par la voie que sa donnée nomme. LDB 85 l.59, l.298, l.421 ; CRB 115 l.23, l.202, l.366 ; CRB 108 l.395, l.403
 */
import { describe, expect, it } from 'vitest';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { blessuresDeFeu } from '../engine/characteristics';
import { loseWounds } from '../engine/conditions';
import { soinDeDetermination } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { applyHealWounds, cappedHealAmount, isHealable, raisonDeModeDeSoin, soinBloqueAZero } from '../engine/healing';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { applyRecoveryDay, needsRecoveryRoll, refusDeRecuperation } from '../engine/rest';
import { drFixe } from '../engine/tests.testkit';
import { cannotWieldTwoHanded, removeSurgicalTrauma } from '../engine/trauma';
import { effectiveMovement } from '../engine/encumbrance';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes, poseSurDeNonTombe } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { frapperLeMarin } from './combat/toucheSansJet';
import { applyCriticalToTarget } from './combat/critique';
import { refusDuPatient } from './acteDeSoin';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { PASSE } from './laissezPasser.testkit';
import { jeuDeCritique, resolveCritique } from '../engine/critical';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const trait = (id: string, champs: object) => ({ id, type: 'traits', label: id, source: sourceDuCoeur('4e'), ...champs });
const FAROUCHE_EFFET = { trigger: 'onWoundLoss', on: 'soi', flow: {
  kind: 'si', condition: { kind: 'any', of: [{ kind: 'typeDesDegats', is: { id: 'feu' } }, { kind: 'typeDesDegats', is: { id: 'magie-flamboyante' } }] },
  alors: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'brise' } }] } },
} };
const FAROUCHE = trait('farouche-de-test', { effects: [FAROUCHE_EFFET] });
const TOUCHE_PAR_LE_FEU = trait('touche-par-le-feu-de-test', { effects: [{ ...FAROUCHE_EFFET, trigger: 'onHitTaken' }] });
const ASSOIFFE = trait('assoiffe-de-test', { capabilities: { seuleGuerison: { manoeuvre: { id: 'morsure' }, saufDe: ['repousse-de-test'] } } });
const TRAITS = [FAROUCHE, TOUCHE_PAR_LE_FEU, ASSOIFFE, trait('repousse-de-test', {})];

const TRAIT_DE_FEU = { ...garanti((BIBLIOTHEQUE['spells.json'] as { id: string }[]).find((s) => s.id === 'carreau'), 'carreau', 'Sort'), id: 'trait-de-feu', label: 'Trait de feu', domain: { id: 'feu' } };

const sous = (coeur: '4e' | '5e'): Catalogue => composer(
  { ...BIBLIOTHEQUE, 'traits.json': [...BIBLIOTHEQUE['traits.json'] as object[], ...TRAITS], 'spells.json': [...BIBLIOTHEQUE['spells.json'] as object[], TRAIT_DE_FEU] },
  { regles: {}, ...(coeur === '5e' ? { coeur } : {}) },
);
const enFlammes = { trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' } }] } } };
const lame = (deFeu: boolean): Weapon => ({ uid: 'lame', id: 'lame', label: 'Lame', type: 'melee', damage: 0, qualities: [], ...(deFeu ? { onHitEffects: [enFlammes] } : {}) }) as unknown as Weapon;
const coup = (woundsLost: number): AttackResult => (naitreLaTouche({
  attackerRoll: 21, netSL: 1, location: 'corps', damage: woundsLost + 5, woundsLost,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee'));
const SOIN: GameOp = { op: 'heal', amount: 50, saufLeFeu: true };
const GUERIR: GameOp = { op: 'cureCriticalWound', count: 5, regeneration: true };

describe.each(['4e', '5e'] as const)('au cœur %s', (coeur) => {
  function duel(...traits: string[]) {
    const catalogue = sous(coeur);
    const banc = ouvrirLeBanc({ desFixes: true, cadence: 'manuel', catalogue });
    const cible = blesseDeTest(12, { id: 'c', camp: 'groupe', traits: traits.map((id) => ({ id })), pos: { x: 2, y: 1 } });
    const attaquant = combattantDeTest({ id: 'a', camp: 'ennemis', important: true, porteurDeFiche: FICHE_DE_TEST, pos: { x: 1, y: 1 } });
    banc.setState({ scene: emptyScene('duel'), party: [cible], mode: 'battle', battle: {
      combatants: [attaquant, cible], order: ['a', 'c'], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } });
    const lu = (): Combatant => garanti(banc.getState().battle?.combatants.find((c) => c.id === 'c'), 'c', 'cible');
    return { banc, cible, attaquant, cat: catalogue, lu };
  }
  const jouer = (c: Combatant, ops: GameOp[], cat: Catalogue, ctx: Partial<OpsCtx> = {}) => applyOps(c, ops, { idNeuf: idsDeTest, ...ctx, catalogue: cat } as OpsCtx);

  it.each([[true, 3, 1], [false, 0, 0]] as const)('un coup d’arme (de feu : %s) relève %i Blessures et brise %i fois', (deFeu, relevees, brise) => {
    const { banc, cible, attaquant, cat, lu } = duel('farouche-de-test');
    applyAttackResult(banc.getState, banc.setState, attaquant, cible, lame(deFeu), coup(3), { suite: { passe: PASSE } });
    expect([blessuresDeFeu(lu()), stacks(lu(), 'brise', cat)]).toEqual([relevees, brise]);
  });

  it('un coup de feu qui ne blesse pas ne brise pas', () => {
    const { banc, cible, attaquant, cat, lu } = duel('farouche-de-test');
    applyAttackResult(banc.getState, banc.setState, attaquant, cible, lame(true), { ...coup(0), damage: 1 }, { suite: { passe: PASSE } });
    expect([blessuresDeFeu(lu()), stacks(lu(), 'brise', cat)]).toEqual([0, 0]);
  });

  it.each([[true, 1], [false, 0]] as const)('un coup (de feu : %s) sans Blessure brise %i fois qui craint d’être touché', (deFeu, brise) => {
    const { banc, cible, attaquant, cat, lu } = duel('touche-par-le-feu-de-test');
    applyAttackResult(banc.getState, banc.setState, attaquant, cible, lame(deFeu), { ...coup(0), damage: 1 }, { suite: { passe: PASSE } });
    expect([blessuresDeFeu(lu()), stacks(lu(), 'brise', cat)]).toEqual([0, brise]);
  });

  it.each([['trait-de-feu', true], ['carreau', false]] as const)('le Projectile magique %s (de feu : %s)', (id, deFeu) => {
    const { banc, cible, attaquant, cat, lu } = duel('farouche-de-test');
    const sort = entreeDe('spells', id, cat)!;
    const incantation: CastResult = { cast: true, roll: 56, target: 90, sl: drFixe(4), isCritical: false, isFumble: false };
    const avant = lu().wounds.current;
    applyCast(banc.getState, banc.setState, PASSE, attaquant, [cible], sort, evaluateMissile(attaquant, cible, sort, incantation, undefined, undefined, cat), true);
    draineEtapes(banc.getState, 10, poseSurDeNonTombe(99));
    expect(lu().wounds.current).toBeLessThan(avant);
    expect([blessuresDeFeu(lu()) > 0, stacks(lu(), 'brise', cat) > 0]).toEqual([deFeu, deFeu]);
  });

  it('la perte de l’État En flammes est de feu, celle d’une op sans Type ne l’est pas', () => {
    const { banc, cible, cat, lu } = duel('farouche-de-test');
    const crochets = crochetsDeBlessure(banc.getState, banc.setState);
    jouer(cible, [{ op: 'wounds', amount: 2 }], cat, crochets);
    expect([blessuresDeFeu(lu()), stacks(lu(), 'brise', cat)]).toEqual([0, 0]);
    jouer(lu(), [{ op: 'wounds', amount: 2 }], cat, { ...crochets, source: { kind: 'etat', id: 'en-flammes' } });
    expect([blessuresDeFeu(lu()), stacks(lu(), 'brise', cat)]).toEqual([2, 1]);
  });

  it('un soin `saufLeFeu` laisse les Blessures du feu, un soin ordinaire les rend en dernier', () => {
    const cat = sous(coeur);
    const c = combattantDeTest();
    const plein = c.wounds.max;
    loseWounds(c, 2, null, [], 'sans', cat);
    loseWounds(c, 3, null, [], 'sans', cat, undefined, undefined, ['magie-flamboyante']);
    jouer(c, [SOIN], cat);
    expect(c.wounds).toMatchObject({ current: plein - 3, deFeu: 3 });
    expect(opSansObjet(c, SOIN, { catalogue: cat })).toEqual({ op: 'heal' });
    loseWounds(c, 1, null, [], 'sans', cat);
    applyHealWounds(c, 2, [], {}, cat);
    expect([c.wounds.current, blessuresDeFeu(c)]).toEqual([plein - 2, 2]);
    applyHealWounds(c, 9, [], {}, cat);
    expect([c.wounds.current, 'deFeu' in c.wounds]).toEqual([plein, false]);
  });

  it.each([[true, 1], [false, 0]] as const)('une Blessure critique (de feu : %s) laisse %i lésion à la régénération', (deFeu, restantes) => {
    const { banc, cible, cat, lu } = duel();
    const crit = resolveCritique(jeuDeCritique(false, cat), cible, 'brasD', { forcedRoll: 1 }, cat);
    crit.ops = [];
    crit.testFlow = undefined;
    crit.traumas = [{ label: 'Fracture', location: 'brasD', kind: 'fracture', severity: 'mineur', recoveryDays: 30 }];
    applyCriticalToTarget(cible, 'brasD', 0, [], banc.setState, { get: banc.getState, ctx: { attackerId: 'a', weaponObj: lame(deFeu) }, prerolled: crit, suppressReveal: true });
    expect(opSansObjet(lu(), GUERIR, { catalogue: cat }) === null).toBe(!deFeu);
    jouer(lu(), [GUERIR], cat);
    expect(lu().traumas ?? []).toHaveLength(restantes);
    jouer(lu(), [{ op: 'cureCriticalWound', count: 5 }], cat);
    expect(lu().traumas ?? []).toHaveLength(0);
  });

  it.each([[3, true], [0, false]] as const)('un marin blessé, %i DR de Focalisation accumulés, les éprouve : %s', (dr, eprouve) => {
    const { banc, cible, attaquant, cat, lu } = duel();
    cible.focus = { spell: 'carreau', dr };
    const spell = entreeDe('spells', 'carreau', cat)!;
    const mres = evaluateMissile(attaquant, cible, spell, { cast: true, roll: 56, target: 90, sl: drFixe(4), isCritical: false, isFumble: false }, undefined, undefined, cat);
    const avant = lu().wounds.current;
    frapperLeMarin(banc.getState, banc.setState, { attackerId: 'a', coup: { mode: 'projectile', touche: { spell, mres, casterId: 'a', targetId: 'c' } } } as unknown as Parameters<typeof frapperLeMarin>[2], cible);
    expect(lu().wounds.current).toBeLessThan(avant);
    expect(!!banc.getState().pendingCascade?.participants.some((p) => p.kind === 'testDeclenche' && p.actorId === 'c')).toBe(eprouve);
  });

  /** `ops` jouées par une Blessure critique au `lieu`, d'une lame de feu ou non. */
  function blesserAuCritique(d: ReturnType<typeof duel>, lieu: HitLocation, ops: GameOp[], deFeu = false) {
    const crit = resolveCritique(jeuDeCritique(false, d.cat), d.lu(), lieu, { forcedRoll: 1 }, d.cat);
    Object.assign(crit, { ops, testFlow: undefined, traumas: [] });
    applyCriticalToTarget(d.lu(), lieu, 0, [], d.banc.setState, { get: d.banc.getState, ctx: { attackerId: 'a', weaponObj: lame(deFeu) }, prerolled: crit, suppressReveal: true });
  }
  const perdre = (fiche: string, unites?: number): GameOp => ({ op: 'amputer', sequels: [fiche], ...(unites ? { unites } : {}) }) as GameOp;
  const UNE_FOIS: GameOp = { op: 'cureCriticalWound', count: 1, regeneration: true };
  const fiches = (c: Combatant) => (c.traumas ?? []).map((t) => [t.traumaId, t.count ?? 1]);

  it.each([false, true])('la Régénération rend le membre et ôte les États de sa Blessure critique, sauf du feu (de feu : %s)', (deFeu) => {
    const d = duel();
    const { cat, lu } = d;
    jouer(lu(), [{ op: 'condition', id: { id: 'sonne' }, value: 1 }], cat);
    blesserAuCritique(d, 'brasD', [perdre('main-bras-ampute'), { op: 'condition', id: { id: 'sonne' }, value: 2 }, { op: 'condition', id: { id: 'a-terre' } }], deFeu);
    blesserAuCritique(d, 'jambeG', [perdre('membre-inferieur-ampute')], deFeu);
    expect([lu().criticalWounds, stacks(lu(), 'sonne', cat), cannotWieldTwoHanded(lu(), cat)]).toEqual([2, 3, true]);
    jouer(lu(), [{ op: 'cureCriticalWound', count: 5 }], cat);
    expect([lu().criticalWounds, stacks(lu(), 'sonne', cat)]).toEqual([2, 3]);
    expect(opSansObjet(lu(), UNE_FOIS, { catalogue: cat }) === null).toBe(!deFeu);
    jouer(lu(), [UNE_FOIS], cat);
    expect([lu().criticalWounds ?? 0, stacks(lu(), 'sonne', cat), stacks(lu(), 'a-terre', cat), cannotWieldTwoHanded(lu(), cat)]).toEqual(deFeu ? [2, 3, 1, true] : [1, 1, 0, false]);
    jouer(lu(), [UNE_FOIS], cat);
    expect([lu().criticalWounds ?? 0, fiches(lu()).length]).toEqual(deFeu ? [2, 4] : [0, 0]);
  });

  it('le pied qui repousse rend le Mouvement et les Caractéristiques', () => {
    const d = duel();
    const { cat, lu } = d;
    const marche = () => [effectiveMovement(lu(), cat), { ...lu().characteristics }] as const;
    const avant = marche();
    blesserAuCritique(d, 'jambeG', [perdre('membre-inferieur-ampute')]);
    expect(marche()[0]).toBeLessThan(avant[0]);
    expect(marche()[1].agilite < avant[1].agilite!).toBe(coeur === '5e');
    jouer(lu(), [UNE_FOIS], cat);
    expect(marche()).toEqual(avant);
  });

  it('un membre dont la plaie est déjà opérée repousse sans être compté deux fois', () => {
    const d = duel();
    const { cat, lu } = d;
    blesserAuCritique(d, 'brasG', [perdre('main-bras-ampute')]);
    blesserAuCritique(d, 'corps', [{ op: 'condition', id: { id: 'sonne' } }]);
    removeSurgicalTrauma(lu(), garanti(lu().traumas?.find((t) => t.needsSurgery), 'c', 'plaie').uid, cat);
    expect(lu().criticalWounds).toBe(1);
    jouer(lu(), [UNE_FOIS], cat);
    expect([lu().criticalWounds, fiches(lu())]).toEqual([1, []]);
  });

  it('les doigts de deux Blessures critiques : la main perdue au cumul revient, sans ceux que le feu a pris', () => {
    const d = duel();
    const { cat, lu } = d;
    blesserAuCritique(d, 'brasD', [perdre('doigt-ampute', 3)]);
    blesserAuCritique(d, 'brasD', [perdre('doigt-ampute', 2)], true);
    expect(fiches(lu())).toContainEqual(['main-bras-ampute', 1]);
    jouer(lu(), [GUERIR], cat);
    expect(fiches(lu()).filter(([f]) => f !== 'amputation-plaie')).toEqual([['doigt-ampute', 2]]);
  });

  it('un œil rendu sur deux lève la cécité', () => {
    const d = duel();
    const { cat, lu } = d;
    blesserAuCritique(d, 'tete', [perdre('oeil-perdu')]);
    blesserAuCritique(d, 'tete', [perdre('oeil-perdu')]);
    expect(fiches(lu())).toContainEqual(['cecite', 1]);
    jouer(lu(), [UNE_FOIS], cat);
    expect(fiches(lu()).filter(([f]) => f !== 'amputation-plaie')).toEqual([['oeil-perdu', 1]]);
  });

  it('la seule guérison : ni soin, ni Sort, ni repos, ni Détermination ; l’attaque nommée et le Trait excepté rendent', () => {
    const cat = sous(coeur);
    const c = blesseDeTest(4, { id: 'c', camp: 'groupe', traits: [{ id: 'assoiffe-de-test' }] });
    const temoin = blesseDeTest(4, { id: 't', camp: 'groupe' });
    const reposer = (x: Combatant) => { applyRecoveryDay(x, { sl: 3, success: true }, [], cat, { journeesDeRepos: 1, ...(coeur === '5e' ? { blessuresARecuperer: 9 } : {}) }); return x.wounds.current; };
    expect(raisonDeModeDeSoin(c, 'blessures', cat)).toEqual({ motif: 'guerisonReservee' });
    expect(raisonDeModeDeSoin(temoin, 'blessures', cat)).toBeNull();
    expect([isHealable(c, cat), isHealable(temoin, cat)]).toEqual([false, true]);
    expect(refusDuPatient({ party: [c], battle: null, catalogue: cat } as unknown as Parameters<typeof refusDuPatient>[0], 'c')).toEqual({ motif: 'guerisonReservee' });
    expect([refusDeRecuperation(c, cat), refusDeRecuperation(temoin, cat), needsRecoveryRoll(c, cat)]).toEqual(['guerisonReservee', null, false]);
    expect([reposer(c), reposer(temoin) > 4]).toEqual([4, true]);
    expect([cappedHealAmount(c, 1, cat), soinBloqueAZero(c, cat), soinDeDetermination(c, 'sonne', cat)]).toEqual([0, false, 0]);
    const soin: GameOp = { op: 'heal', amount: 2 };
    expect(opSansObjet(c, soin, { catalogue: cat, sourceSpellId: 'carreau' })).toEqual({ motif: 'guerisonReservee' });
    jouer(c, [soin, { op: 'guerisonComplete' }], cat, { sourceSpellId: 'carreau', attackKind: 'cornes' });
    expect(c.wounds.current).toBe(4);
    jouer(c, [{ op: 'lifeSteal', num: 1, den: 1 }], cat, { caster: c, woundsDealt: 1, attackKind: 'morsure' });
    expect(c.wounds.current).toBe(5);
    jouer(c, [soin], cat, { source: { kind: 'trait', id: 'repousse-de-test' } });
    expect(c.wounds.current).toBe(7);
  });
});
