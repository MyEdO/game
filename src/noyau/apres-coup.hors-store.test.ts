/**
 * L'APRÈS-COUP D'UN COUP, EN UNE ÉCRITURE (#1508 T3b-4) — `applyAttackResult` = application + après-coup
 * (`APRES_COUP` : Maladresse de l'attaquant, Maladresse du défenseur, réaction, suite, seconde arme) ; une fenêtre
 * ouverte par l'application ou par un temps emporte le TEMPS où reprendre, et sa reprise rejoue le reste.
 *
 * Contrat : pour chaque CHARGE (ce que l'après-coup doit jouer) et chaque SUSPENSION (ce qui interrompt
 * le coup — sauvegarde `LDB 85 l.98`, Déviation `LDB 63 l.30`, casse d'arme `LDB 60 l.30`), la trace du
 * CAS, moins l'étape de suspension, est celle du TÉMOIN non suspendu : mêmes fenêtres, même ordre, même
 * état final. Les dés de suspension sont posés pour que le cas rejoigne l'état du témoin (sauvegarde et
 * sauvegarde Solide ratées, Critique subi).
 */
import { projeterLesEtats } from '../engine/conditions';
import { elanFixe } from '../engine/elan.testkit';
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { nomDe } from '../engine/nom';
import { describe, it, expect, beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etat';
import type { RepriseDeCasse } from './pendings/suiteDuCoup';
import { openAttackCascade } from './combat/attaque';
import { applyAttackResult, jouerLApresCoup } from './combat/enchainement';
import { aiCreatureFreeAttacks } from './combat/vueIA';
import { ouvrirLaDefense } from './defenseReactive.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { testScene } from '../scenes/test-fixture';
import { resolveMelee, freeAttackWeapon, type AttackResult } from '../engine/combat';
import { attaqueNaturelle } from '../engine/creatureAttacks';
import { makeRNG } from '../engine/dice';
import type { Combatant, Weapon } from '../engine/types';
import { avanceEtapeCascade, draineCascade, poseSurDeNonTombe, jouerLaMaladresse } from './cascade.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { desDe } from '../engine/dice.testkit';
import { PASSE } from './laissezPasser.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const g = () => banc.getState();
/** Les Maladresses au journal de combat, du porteur nommé `nom`. */
const maladressesDe = (nom: string): number =>
  g().battle!.log.filter(({ entree }) => entree.sorte === 'donnee' && entree.detail?.nature === 'maladresse' && entree.detail.nom === nom).length;
const CH = { 'capacite-de-combat': 45, 'capacite-de-tir': 40, force: 35, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const arme = (uid: string, label: string, qualities: { id: string; value?: number }[] = []): Weapon =>
  ({ uid, name: label, label, type: 'melee', damage: { plusBF: true, flat: 4 }, qualities }) as unknown as Weapon;
const mk = (id: string, kind: 'heros' | 'ennemi', pos: { x: number; y: number }, weapons: Weapon[]): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, kind, characteristics: { ...CH }, conditions: [], engagedWith: [], skills: [], talents: [], traits: [],
     weapons, items: [], advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(200), criticalWounds: 0, traumas: [],
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, fate: 0 }) as unknown as Combatant);

type Suspension = 'sauvegarde' | 'deviation' | 'casseAttaquant' | 'casseDefenseur';
type Charge = 'maladresseHeros' | 'maladresseEnnemiMJ' | 'balayage' | 'reaction' | 'repriseIA';

/** Le `cleave` du jet RÉEL de `resolveMelee` (LDB 85 l.362) — jamais posé à la main. */
function balaie(attaquant: Combatant, defenseur: Combatant): boolean {
  const reel = resolveMelee(attaquant, defenseur, attaquant.weapons[0], desDe(makeRNG(7)));
  expect(reel.hit && reel.cleave, 'le jet RÉEL de `resolveMelee` touche et balaie').toBe(true);
  return !!reel.cleave;
}

/** LE COUP, monté selon la charge et la suspension, puis ouvert par la porte réelle (`maybeOpenDefense`).
 *  `temoin` : le MÊME coup, sans ce qui le suspend (ni Trait de sauvegarde, ni PA à dévier, ni Solide). */
function monte(charge: Charge, susp: Suspension | null, temoin = false): void {
  seedBattleRng(11);
  const bacle = (uid: string, label: string) => arme(uid, label, temoin ? [{ id: 'bacle' }] : [{ id: 'bacle' }, { id: 'solide', value: 1 }]);
  const ennemiDefend = charge === 'maladresseEnnemiMJ';
  const griffe = susp === 'casseAttaquant' ? bacle('gr', 'Griffe') : arme('gr', 'Griffe');
  const e = mk('e', 'ennemi', { x: 1, y: 0 }, [griffe, susp === 'casseDefenseur' ? bacle('dg', 'Dague') : arme('dg', 'Dague')]);
  const h = mk('h', 'heros', { x: 0, y: 0 }, [arme('sw', 'Épée')]);
  const combattants = [e, h];
  if (charge === 'balayage') {
    // Taille « grande » contre deux « moyenne » : la touche d'un plus grand balaie (LDB 85 l.362), et le
    // Piétinement s'y mêle (LDB 85 l.387) — le cas réel, jamais une Taille égale au `cleave` forcé.
    e.size = 'grande';
    e.characteristics['capacite-de-combat'] = 95;
    combattants.push(mk('h2', 'heros', { x: 1, y: 1 }, [arme('sw2', 'Épée')]));
  }
  const bouclier = { ...weaponFromItem(itemFromTrappingById('bouclier', idsDeTest)!), ...arme('sh', 'Bouclier', [{ id: 'protectrice', value: 2 }]) };
  if (charge === 'reaction') {
    h.weapons = [h.weapons[0], bouclier];
    h.talents = [{ talentId: 'porte-bouclier', times: 1 }] as never;
  }
  const [attaquant, defenseur] = ennemiDefend ? [h, e] : [e, h];
  if (susp === 'sauvegarde' && !temoin) defenseur.traits = [{ id: 'demoniaque', value: 9 }] as never;
  if (susp === 'deviation' && !temoin) defenseur.armour = { ...defenseur.armour, corps: 2 };
  const battle = {
    combatants: combattants, order: combattants.map((c) => c.id), baseOrder: combattants.map((c) => c.id),
    turn: combattants.indexOf(attaquant), round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    ...(charge === 'reaction' ? { advantagePools: { allies: 3, adversaires: 0 } } : {}),
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), party: combattants.filter((c) => c.kind === 'heros'),
    pendingDefense: null, pendingAttack: null, pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [],
    net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: ennemiDefend ? 0 : undefined, ownership: {} },
  } as never);
  const parade = charge === 'reaction' ? bouclier : ennemiDefend ? defenseur.weapons[1] : defenseur.weapons[0];
  const doubleRate = charge === 'maladresseHeros' || charge === 'maladresseEnnemiMJ' || susp === 'casseDefenseur';
  const res = {
    hit: true, attackerRoll: 30, netSL: 1, location: 'corps', damage: 5, woundsLost: 3,
    critical: susp === 'deviation', advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
    ...(susp === 'deviation' ? { critLocation: 'corps' } : {}), // LDB 18 l.53
    attackerDetail: susp === 'casseAttaquant' ? { roll: 33, success: false, sl: -2 } : { roll: 30, success: true, sl: 1 },
    defenderDetail: { roll: doubleRate ? 44 : 57, success: false, sl: -3, mode: 'parade' },
    parryWeapon: parade,
    ...(charge === 'balayage' ? { cleave: balaie(attaquant, defenseur) } : {}),
  } as unknown as AttackResult;
  const suite = { passe: PASSE, ...(ennemiDefend ? { enchainement: { mode: 'aucun' as const } } : {}) };
  expect(ouvrirLaDefense(g, banc.setState, attaquant, defenseur, attaquant.weapons[0], suite), 'la fenêtre du défenseur s’ouvre').toBe(true);
  g().jetLancer('defense');
  banc.setState({ pendingDefense: {
    ...g().pendingDefense!, result: res, mode: 'parade', parryWeaponUid: parade.uid,
    ...(charge === 'reaction' ? { shieldReaction: 'repousser' as const } : {}),
  } });
}

/** Rejoue chaque fenêtre COMME UN JOUEUR et rend la trace STRUCTURELLE : les fenêtres de défense et de
 *  Maladresse, dans l'ordre, puis l'état final. Les étapes de suspension ne sont pas tracées. */
function jouer(): string[] {
  const trace: string[] = [];
  for (let k = 0; k < 40; k++) {
    const pd = g().pendingDefense;
    if (pd) {
      trace.push(`defense(${pd.weapon.label}→${pd.defenderId})`);
      if (!pd.result) { g().jetLancer('defense'); g().jetImposerLeResultat('defense', 97); }
      g().jetValider('defense');
      continue;
    }
    const pc = g().pendingCascade;
    const st = pc?.participants[pc.cursor];
    if (!pc || !st) break;
    if (st.kind === 'jetDeMaladresse') {
      trace.push(`jetDeMaladresse:${st.actorId}(${(st.casse!.reprise as Extract<RepriseDeCasse, { mode: 'oups' }>).weapon.label})`);
      avanceEtapeCascade(g);
      continue;
    }
    avanceEtapeCascade(g, poseSurDeNonTombe(1), () => 'subir');
  }
  banc.reprendreTout();
  const b = g().battle!;
  const e = b.combatants.find((c) => c.id === 'e');
  trace.push(`turn=${b.turn}`, `cascade=${g().pendingCascade === null}`, `acted=${b.acted}`, `engagé(e)=${!!e?.engagedWith?.includes('h')}`);
  return trace;
}

/** Les PLAGES des tirages du RNG de combat pendant `f` (`1..100`, `1..10`…), dans l'ordre. */
function tiragesPendant(f: () => unknown): string[] {
  const rng = battleRng();
  const int0 = rng.int.bind(rng);
  const plages: string[] = [];
  rng.int = (min, max) => { plages.push(`${min}..${max}`); return int0(min, max); };
  try { f(); } finally { rng.int = int0; }
  return plages;
}

const CAS: [Charge, Suspension][] = [
  ...(['maladresseHeros', 'reaction', 'repriseIA'] as const).flatMap((c) =>
    (['sauvegarde', 'deviation', 'casseAttaquant'] as const).map((s): [Charge, Suspension] => [c, s])),
  ['balayage', 'sauvegarde'], ['balayage', 'casseAttaquant'],
  ['maladresseEnnemiMJ', 'sauvegarde'], ['maladresseEnnemiMJ', 'casseDefenseur'],
];

describe('après-coup — le cas suspendu rejoint le témoin (#1508 T3b-4)', () => {
  beforeEach(() => { reglerLaPartie('combat-aa-avantage-groupe', true); });

  it.each(CAS)('%s — suspendu par %s : même trace que le témoin', (charge, susp) => {
    monte(charge, susp, true);
    const temoin = jouer();
    monte(charge, susp);
    expect(jouer()).toEqual(temoin);
  });

  it('casse de l’attaquant sous balayage : le cas ne tire, en plus du témoin, QUE le d10 de Sauvegarde Solide (LDB 60 l.30)', () => {
    // Le d10 décale le flux du RNG : les tirages qui le suivent (maillon sur h2) diffèrent en VALEUR, d'où
    // un état final distinct du témoin — la trace, elle, est la même (matrice ci-dessus).
    monte('balayage', 'casseAttaquant', true);
    const temoin = tiragesPendant(jouer);
    monte('balayage', 'casseAttaquant');
    const cas = tiragesPendant(jouer);
    const k = cas.indexOf('1..10');
    expect(k, cas.join(' ')).toBeGreaterThanOrEqual(0);
    expect([...cas.slice(0, k), ...cas.slice(k + 1)], `cas : ${cas.join(' ')} | témoin : ${temoin.join(' ')}`).toEqual(temoin);
  });

  it('ordre choisi : la Maladresse du défenseur PRÉCÈDE le maillon de balayage (`APRES_COUP`)', () => {
    monte('balayage', null);
    const pd = g().pendingDefense!;
    banc.setState({ pendingDefense: { ...pd, result: { ...pd.result!, defenderDetail: { roll: 44, success: false, sl: -3, mode: 'parade' } } as AttackResult } });
    expect(jouer().slice(0, 3)).toEqual(['defense(Griffe→h)', 'jetDeMaladresse:h(Épée)', 'defense(Griffe→h2)']);
  });

  it('défenseur ENNEMI tenu par un siège MJ, parade ratée sur un double : UNE Maladresse, sur l’arme de PARADE', () => {
    monte('maladresseEnnemiMJ', null);
    const trace = jouer();
    expect(trace.filter((t) => t.startsWith('jetDeMaladresse:')), trace.join(' | ')).toEqual(['jetDeMaladresse:e(Dague)']);
    expect(maladressesDe('e')).toBe(1);
  });

  it('réaction de Porte-Bouclier sur un coup suspendu : jouée APRÈS l’application, le repoussé reste désengagé', () => {
    monte('reaction', 'sauvegarde');
    g().jetValider('defense');
    expect(g().battle!.combatants.find((c) => c.id === 'e')!.pos, 'rien ne bouge devant le dé de sauvegarde').toEqual({ x: 1, y: 0 });
    const trace = jouer();
    expect(trace, trace.join(' | ')).toContain('engagé(e)=false');
  });

  it('balayage Taille sur deux héros, suspendu au 2ᵉ maillon : la reprise reste sur SA cible', () => {
    monte('balayage', null);
    const h2 = g().battle!.combatants.find((c) => c.id === 'h2')!;
    h2.traits = [{ id: 'demoniaque', value: 9 }] as never;
    const trace = jouer();
    // Puis la gratuite de créature du tour, une fois la chaîne close : le Piétinement (LDB 85 l.387), qui n'en
    // rouvre pas (arbitrage #5031).
    expect(trace.filter((t) => t.startsWith('defense(')), trace.join(' | ')).toEqual(['defense(Griffe→h)', 'defense(Griffe→h2)', 'defense(Piétinement→h)']);
    expect(g().battle!.combatants.find((c) => c.id === 'h2')!.wounds.current, 'le maillon suspendu a porté sur h2').toBeLessThan(200);
    expect(g().pendingCascade).toBeNull();
  });
});

/** Deux combattants au contact, `h` (héros manuel) à son tour ; `e` (ennemi de la machine). */
function duel(): { h: Combatant; e: Combatant } {
  seedBattleRng(5);
  const h = mk('h', 'heros', { x: 0, y: 0 }, [arme('sw', 'Épée')]);
  const e = mk('e', 'ennemi', { x: 1, y: 0 }, [arme('gr', 'Griffe')]);
  const battle = {
    combatants: [h, e], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: testScene(), party: [h], pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [],
    pendingAttack: null, pendingDefense: null, net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} } } as never);
  return { h, e };
}

describe('Maladresse de l’ATTAQUANT : une écriture, au temps `oupsAttaquant` (LDB 14 l.19)', () => {
  it('héros qui rate sur un double : UNE Maladresse, AVANT la suite (Action de la manœuvre rendue ensuite)', () => {
    const { h, e } = duel();
    openAttackCascade(g, banc.setState, { attackerId: h.id, targetId: e.id, location: null, result: null, weaponUid: 'sw', freeManeuverId: 'morsure' }, 'Attaque', 'action/attaquer');
    g().jetLancer('attaque');
    banc.setState({ pendingAttack: { passe: PASSE, ...g().pendingAttack!, defenseEnv: { parade: [], esquive: [] }, result: {
      hit: true, attackerRoll: 33, netSL: 1, location: 'corps', damage: 5, woundsLost: 3, critical: false, advantageTo: null,
      defenderDefeated: false, issue: TOUCHE_DE_TEST, attackerDetail: { roll: 33, success: false, sl: -2 },
      defenderRoll: 65, defenderDetail: { roll: 65, success: false, sl: -3, mode: 'parade' },
    } as unknown as AttackResult } });
    g().jetValider('attaque');
    const maladresses = () => (g().pendingCascade?.participants ?? []).filter((st) => st.kind === 'jetDeMaladresse' && st.actorId === h.id);
    expect(maladresses(), 'une seule étape de Maladresse pour l’attaquant').toHaveLength(1);
    expect(g().battle!.acted, 'la suite attend la Maladresse').toBe(true);
    const pc = g().pendingCascade!;
    expect(pc.participants[pc.cursor].kind, 'le curseur est sur la Maladresse').toBe('jetDeMaladresse');
    jouerLaMaladresse(g);
    expect(g().battle!.acted, 'la suite (Action de la manœuvre gratuite rendue) joue après la Maladresse').toBe(false);
    expect(maladressesDe('h')).toBe(1);
  });
});

describe('mise hors de combat automatique (`autoKill`, LDB 16 l.113) : l’après-coup joue', () => {
  it('la suite d’une frappe gratuite rend l’Action après la mort-auto', () => {
    const { h, e } = duel();
    (h as { fate?: number }).fate = 0;
    const res = { hit: true, autoKill: true, attackerRoll: 20, netSL: 2, location: 'corps', damage: 5, woundsLost: 3, critical: false,
      advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST } as unknown as AttackResult;
    applyAttackResult(g, banc.setState, e, h, e.weapons[0], res, { suite: { passe: PASSE, restitution: { prevActed: false }, manoeuvre: { id: 'morsure' }, enchainement: { mode: 'aucun' } } });
    expect(g().battle!.combatants.find((c) => c.id === 'h')!.wounds.current, 'la cible est mise hors de combat').toBe(0);
    expect(g().battle!.acted, 'frappe GRATUITE : la suite rend l’Action consommée par la mort-auto').toBe(false);
  });

  it.each([['sans Destin, il meurt', 0], ['au Destin, sa mort attend sa décision (LDB 17 l.29)', 1]] as const)('le journal dit le coup sans défense, puis les Blessures perdues : %s', (_, fate) => {
    const { h, e } = duel();
    (h as { fate?: number }).fate = fate;
    const pb = h.wounds.current;
    const noms = { attaquant: nomDe(e), cible: nomDe(h) };
    const res = { hit: true, autoKill: true, attackerRoll: 20, netSL: 2, location: 'corps', damage: 5, woundsLost: 3, critical: false,
      advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST } as unknown as AttackResult;
    applyAttackResult(g, banc.setState, e, h, e.weapons[0], res, { suite: { passe: PASSE } });
    const sur = { cible: 'h', camp: 'groupe' } as const;
    expect(g().battle!.log.slice(0, fate ? 2 : 3).map((l) => l.entree)).toEqual([
      { sorte: 'coup', issue: { id: 'sansDefense', ...noms } },
      { sorte: 'fait', fait: { genre: 'blessures', ...sur, valeur: -pb }, nom: noms.cible },
      ...(fate ? [] : [{ sorte: 'fait', fait: expect.objectContaining({ genre: 'mort', ...sur }), nom: noms.cible }]),
    ]);
    expect(g().pendingFateSave?.heroId).toBe(fate ? 'h' : undefined);
  });
});

/** Graine d'un Piétinement (Test opposé) qui touche et balaie. */
const SEED_PIETINEMENT = 7;

/** LDB 14 l.9 ; LDB 85 l.362 ; LDB 85 l.387 ; LDB 13 l.123. */
describe('Piétinement d’un plus grand : le balayage suit, l’Action rendue à sa fermeture', () => {
  for (const suspendu of [false, true]) {
    it(`héros humain, plus grand, qui piétine (${suspendu ? 'sauvegarde à la porte' : 'direct'})`, () => {
      seedBattleRng(3);
      const h = mk('h', 'heros', { x: 1, y: 0 }, [arme('sw', 'Épée')]);
      h.size = 'enorme'; poserLElan(h, 2);
      const e1 = mk('e1', 'ennemi', { x: 0, y: 0 }, [arme('gr', 'Griffe')]);
      const e2 = mk('e2', 'ennemi', { x: 1, y: 1 }, [arme('gr2', 'Griffe')]);
      if (suspendu) e1.traits = [{ id: 'demoniaque', value: 9 }] as never;
      const pietinement = resolveMelee(h, e1, freeAttackWeapon(attaqueNaturelle([], 'pietinement')!), desDe(makeRNG(SEED_PIETINEMENT)), { defense: 'parade' });
      expect(pietinement.hit && pietinement.cleave, 'le Test opposé RÉEL du Piétinement touche et balaie').toBe(true);
      const battle = {
        combatants: [h, e1, e2], order: ['h', 'e1', 'e2'], baseOrder: ['h', 'e1', 'e2'], turn: 0, round: 1, action: null,
        selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as unknown as BattleState;
      banc.setState({ battle, mode: 'battle', scene: testScene(), party: [h], pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [],
        pendingCleave: null,
        net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} },
        pendingAttack: { attackerId: 'h', targetId: 'e1', location: null, result: pietinement, freeManeuverId: 'pietinement', weapon: freeAttackWeapon(attaqueNaturelle([], 'pietinement')!) } } as never);
      let restitutions = 0;
      const unsub = banc.subscribe((s, p) => { if (p.battle?.acted === true && s.battle?.acted === false) restitutions++; });
      try {
        g().jetValider('attaque');
        jouer();
        expect(g().battle!.combatants.find((c) => c.id === 'e1')!.wounds.current, 'le Piétinement a porté').toBeLessThan(200);
        const pc = g().pendingCleave;
        expect(pc?.attackerId, 'le balayage est offert').toBe('h');
        expect(pc?.hitIds).toEqual(['e1']);
        expect(pc?.count, 'aucun enchaînement consommé').toBe(0);
        expect(restitutions, 'la chaîne porte l’Action jusqu’à sa fermeture').toBe(0);
        g().fenetreFermer('frappeMortelle');
        expect(g().pendingCleave).toBeNull();
        expect(g().battle!.acted, 'action GRATUITE : l’Action retrouve sa valeur').toBe(false);
        expect(restitutions, 'l’Action est rendue UNE fois').toBe(1);
      } finally {
        unsub();
      }
    });
  }
});

/** #977 — le Piétinement suspendu par une sauvegarde de touche (LDB 85 l.98) : sa suite ne joue qu'à la
 *  reprise, une fois. */
describe('Piétinement suspendu par une sauvegarde : la suite joue à la reprise, une fois', () => {
  const etape = () => { const c = g().pendingCascade; return c?.participants[c.cursor]; };

  for (const gmSeat of [0, undefined]) {
    it(`héros énorme qui piétine un démon (siège MJ : ${gmSeat ?? 'aucun'})`, () => {
      seedBattleRng(3);
      const h = mk('h', 'heros', { x: 1, y: 0 }, [arme('sw', 'Épée')]);
      h.size = 'enorme'; poserLElan(h, 2);
      const e1 = mk('e1', 'ennemi', { x: 0, y: 0 }, [arme('gr', 'Griffe')]);
      e1.traits = [{ id: 'demoniaque', value: 9 }] as never;
      const e2 = mk('e2', 'ennemi', { x: 1, y: 1 }, [arme('gr2', 'Griffe')]);
      const pietinement = resolveMelee(h, e1, freeAttackWeapon(attaqueNaturelle([], 'pietinement')!), desDe(makeRNG(SEED_PIETINEMENT)), { defense: 'parade' });
      expect(pietinement.hit && pietinement.cleave, 'le Test opposé RÉEL du Piétinement touche et balaie').toBe(true);
      const battle = {
        combatants: [h, e1, e2], order: ['h', 'e1', 'e2'], baseOrder: ['h', 'e1', 'e2'], turn: 0, round: 1, action: null,
        selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      } as unknown as BattleState;
      banc.setState({ battle, mode: 'battle', scene: testScene(), party: [h], pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [],
        pendingDefense: null, pendingCleave: null,
        net: { ...g().net, mode: 'local', mySeat: 0, gmSeat, ownership: {} },
        pendingAttack: { attackerId: 'h', targetId: 'e1', location: null, result: pietinement, freeManeuverId: 'pietinement', weapon: freeAttackWeapon(attaqueNaturelle([], 'pietinement')!) } } as never);
      let restitutions = 0;
      const unsub = banc.subscribe((s, p) => { if (p.battle?.acted === true && s.battle?.acted === false) restitutions++; });
      try {
        g().jetValider('attaque');
        expect(etape()?.de, 'une étape à dé (sauvegarde) tient la main').toBeTruthy();
        expect(g().pendingCleave, 'le balayage n’est pas offert avant le dé').toBeNull();
        expect(g().battle!.combatants.find((c) => c.id === 'e1')!.wounds.current, 'aucune Blessure avant le dé').toBe(200);
        expect(restitutions, 'rien ne suit avant le dé de sauvegarde').toBe(0);
        let des = 0;
        draineCascade(g, 20, (st) => (st.de ? (des++, 3) : undefined));
        expect(des, 'le dé de sauvegarde a été posé').toBe(1);
        expect(g().battle!.combatants.find((c) => c.id === 'e1')!.wounds.current, 'la sauvegarde ratée : le Piétinement a porté').toBeLessThan(200);
        expect(g().pendingCleave?.hitIds, 'à la reprise, le balayage est offert').toEqual(['e1']);
        expect(restitutions, 'la chaîne porte l’Action jusqu’à sa fermeture').toBe(0);
        g().fenetreFermer('frappeMortelle');
        expect(g().battle!.acted, 'action GRATUITE : l’Action retrouve sa valeur').toBe(false);
        expect(restitutions, 'la suite joue UNE fois, à la reprise').toBe(1);
      } finally {
        unsub();
      }
    });
  }

  it('créature IA énorme qui piétine un héros démoniaque Surpris : l’attaque gratuite suspendue reprend au dé, une fois', () => {
    seedBattleRng(2);
    const h = mk('h', 'heros', { x: 0, y: 0 }, [arme('sw', 'Épée')]);
    h.traits = [{ id: 'demoniaque', value: 9 }] as never;
    projeterLesEtats(h, [{ id: 'surpris', value: 1 }] as never);
    const e = mk('e', 'ennemi', { x: 1, y: 0 }, [arme('gr', 'Griffe')]);
    e.size = 'enorme'; poserLElan(e, 2); e.characteristics['capacite-de-combat'] = 85;
    // `acted: false` : le coup marque l'Action (`true`), la restitution `prevActed` la rend — la transition s'observe.
    const battle = {
      combatants: [e, h], order: ['e', 'h'], baseOrder: ['e', 'h'], turn: 0, round: 1, action: null,
      selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: testScene(), party: [h], pendingCascade: null, suspendedCascades: [], pendingLogQueue: [], journal: [],
      pendingDefense: null, pendingCleave: null, net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} } } as never);
    let marquages = 0;
    let restitutions = 0;
    const unsub = banc.subscribe((s, p) => {
      if (p.battle?.acted === false && s.battle?.acted === true) marquages++;
      if (p.battle?.acted === true && s.battle?.acted === false) restitutions++;
    });
    try {
      const suspendu = aiCreatureFreeAttacks(g, g().battle!.combatants.find((c) => c.id === 'e')!);
      expect(suspendu, 'le retour suspendu de l’attaque gratuite est rendu à l’IA').toBe(true);
      expect(etape()?.kind, 'une étape de sauvegarde tient la main').toBe('sauvegarde');
      expect(etape()?.de, 'son dé n’est pas tombé').toBeTruthy();
      expect(g().battle!.combatants.find((c) => c.id === 'h')!.wounds.current, 'aucune Blessure avant le dé').toBe(200);
      expect(marquages + restitutions, 'ni le coup ni sa queue avant le dé').toBe(0);
      let des = 0;
      draineCascade(g, 20, (st) => (st.de ? (des++, 3) : undefined));
      expect(des, 'le dé de sauvegarde a été posé').toBe(1);
      expect(g().battle!.combatants.find((c) => c.id === 'h')!.wounds.current, 'la sauvegarde ratée : le Piétinement a porté').toBeLessThan(200);
      expect(marquages, 'le coup marque l’Action à la reprise').toBe(1);
      expect(restitutions, 'la queue rend l’Action UNE fois, à la reprise').toBe(1);
      expect(g().battle!.acted, 'action GRATUITE : l’Action retrouve sa valeur').toBe(false);
    } finally {
      unsub();
    }
  });
});

/**
 * L'ID D'UNE MALADRESSE (#1852) : il dérive du rang de la séquence, jamais du seul porteur — deux
 * Maladresses du MÊME porteur dans UNE séquence (deux coups parés sur un double) sont deux étapes.
 */
describe('deux Maladresses du même porteur dans une séquence', () => {
  it('défenseur ennemi tenu par un siège MJ : deux étapes distinctes, chacune résolue sur SA fenêtre', () => {
    seedBattleRng(11);
    const e = mk('e', 'ennemi', { x: 1, y: 0 }, [arme('dg', 'Dague')]);
    const h = mk('h', 'heros', { x: 0, y: 0 }, [arme('sw', 'Épée')]);
    const battle = {
      combatants: [h, e], order: ['h', 'e'], baseOrder: ['h', 'e'], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ battle, mode: 'battle', scene: testScene(), party: [h], pendingDefense: null, pendingAttack: null, pendingCascade: null,
      suspendedCascades: [], pendingLogQueue: [], journal: [], net: { ...g().net, mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} } } as never);
    const res = {
      hit: true, attackerRoll: 30, netSL: 1, location: 'corps', damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: TOUCHE_DE_TEST,
      attackerDetail: { roll: 30, success: true, sl: 1 }, defenderDetail: { roll: 44, success: false, sl: -3, mode: 'parade' }, parryWeapon: e.weapons[0],
    } as unknown as AttackResult;
    const coup = { attackerId: 'h', targetId: 'e', weapon: h.weapons[0], res, depuis: 'oupsDefenseur' as const, suite: { passe: PASSE, enchainement: { mode: 'aucun' as const } } };
    jouerLApresCoup(g, banc.setState, coup);
    jouerLApresCoup(g, banc.setState, coup);
    const maladresses = () => g().pendingCascade!.participants.filter((s) => s.kind === 'jetDeMaladresse');
    expect(maladresses().map((s) => s.actorId)).toEqual(['e', 'e']);
    expect(new Set(maladresses().map((s) => s.id)).size, maladresses().map((s) => s.id).join(',')).toBe(2);
    for (const attendu of maladresses().map((s) => s.id)) {
      const pc = g().pendingCascade!;
      expect(pc.participants[pc.cursor].id, 'la fenêtre courante est CETTE Maladresse').toBe(attendu);
      avanceEtapeCascade(g);
      expect(g().pendingCascade?.participants.find((s) => s.id === attendu)?.committed ?? true, `${attendu} résolue`).toBe(true);
    }
    expect(maladressesDe('e')).toBe(2);
  });
});
