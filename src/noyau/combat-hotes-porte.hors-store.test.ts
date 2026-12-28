import { elanFixe } from '../engine/elan.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etat';
import { avanceEtapeCascade } from './cascade.testkit';
import { openAttackCascade } from './combat/attaque';
import { startDisengage } from './rompreLeContact';
import { etapeTenue } from './rompreLeContact.testkit';
import { openCastCascade, openCastOpposition, shareCastStep } from './combat/incantation';
import { applyMiscast, resolveDeviation } from './combat/enchainement';
import { previewCritEntry } from './combat/critique';
import { subirLeCritiqueDeStructure } from './critiqueDeStructure.testkit';
import { ouvrirLaDefense, idDeLaDefense } from './defenseReactive.testkit';
import { stakeAtTableRow } from './cascade';
import { combatStakeRef } from '../data';
import { ownsLocal } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import { seatOwns } from './sieges';
import { seedBattleRng } from './battleRng';
import { resolveCritique } from '../engine/critical';
import { testScene } from '../scenes/test-fixture';
import type { Combatant, Weapon } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreeDeNarration } from '../engine/journal';
import { fixtureText } from '../i18n/fixtureText';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours, etapeDeLaDefense } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * LES HÔTES DE JET DE COMBAT PAR LA PORTE (#1262 V1 lot 5a) — Désengagement, Défense (×3),
 * Attaque, Maladresse, Incantation. Ce que ces tests verrouillent, site par site :
 *  - l'étape hôte NAÎT du mint (`hostStep`), qui exige le `pending*` porteur de sa donnée : le site
 *    pose donc son pending AVANT d'ouvrir, et une fenêtre fantôme (étape sans donnée, validée à vide
 *    par la cadence auto) n'est pas atteignable depuis ces chemins ;
 *  - la POSSESSION de la fenêtre est celle du porteur, mesurée EN COOP (#1262 B7 : en solo tous les
 *    prédicats de siège coïncident — un test local ne prouve rien) ;
 *  - `groupOwner` du CAST (moment PARTAGÉ d'incantation) ne se pose que par le mint, à l'ouverture
 *    comme à la bascule `shareCastStep` ;
 *  - les AFFICHAGES adossés à ces situations (Imparfaite/Colère, Critique de Structure) passent par
 *    leur mint sans rien perdre de leur en-tête ni de leur enjeu.
 */

const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const mk = (id: string, kind: 'heros' | 'ennemi', pos: { x: number; y: number }, weapons: Weapon[]): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, kind, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(18),
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);

const sword: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'sw', qualities: [] } as unknown as Weapon;
const bow: Weapon = { name: 'Arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, qualities: [], uid: 'bw' } as unknown as Weapon;

/** Deux sièges : l'HÔTE (0) joue, le héros appartient à l'INVITÉ (1) — la seule configuration où la
 *  possession d'une fenêtre est OBSERVABLE (en local, tout siège possède tout). */
const COOP = { mode: 'hote' as const, mySeat: 0, gmSeat: undefined, ownership: { h: 1 } };

function setup(enemyPos: { x: number; y: number }, enemyWeapons: Weapon[], net: Partial<ReturnType<typeof banc.getState>['net']> = COOP) {
  seedBattleRng(7);
  const enemy = mk('e', 'ennemi', enemyPos, enemyWeapons);
  const hero = mk('h', 'heros', { x: 0, y: 0 }, [sword]);
  const battle: BattleState = {
    combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), party: [hero],
    pendingCast: null,
    pendingCascade: null, suspendedCascades: [],
    net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {}, ...net },
  } as never);
  return { enemy, hero };
}

const etapeDAttaque = (): CascadeStep | undefined =>
  banc.getState().pendingCascade?.participants.find((s) => s.kind === 'jetDAttaque');
const etape = (jet: CascadeStep['jet']): CascadeStep | undefined =>
  banc.getState().pendingCascade?.participants.find((s) => s.jet === jet);

describe('#1262 lot 5a — DÉFENSE : la fenêtre naît du pending, et va au siège du défenseur', () => {
  it('mêlée réactive : l’étape porte la défense due', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    expect(defenseEnCours(banc.getState()), 'la donnée que la fenêtre rend').not.toBeNull();
    const st = etapeDeLaDefense(banc.getState())!;
    // Id DÉRIVÉ du compteur de la séquence (#1852) : une seconde défense (attaque gratuite) rejoint la
    // même séquence, et deux étapes d'un id constant y seraient in-adressables.
    expect(st.id).toBe('defense-jet-0');
    expect(st.kind).toBe('jetDeDefense');
    expect(st.actorId, 'le DÉFENSEUR porte l’étape').toBe(hero.id);
    expect(banc.getState().pendingCascade!.title).toBe('Défense');
  });

  it('COOP : la fenêtre de Défense est au siège de l’INVITÉ, jamais à l’hôte qui attaque', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE });
    expect(modalOwnerOf(banc.getState())).toBe(hero.id);
    expect(seatOwns(banc.getState(), 1, hero.id), 'le siège 1 tient le défenseur').toBe(true);
    expect(ownsLocal(banc.getState(), hero.id), 'chez l’hôte, la fenêtre n’est pas à lui').toBe(false);
  });

  it('tir réactif (Bout Portant) : même mint, même possession', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [bow]);
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    expect(defenseEnCours(banc.getState())!.modes).toContain('esquive');
    expect(etapeDeLaDefense(banc.getState())!.actorId).toBe(hero.id);
    expect(modalOwnerOf(banc.getState())).toBe(hero.id);
  });

  it('interposition du chemin PILOTÉ (`openSurfacedDefense`) : l’attaque qu’aucun humain ne tient, jouée d’office (#3892), interpose la Défense du héros — étape au défenseur', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    openAttackCascade(banc.getState, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, 'Attaque', 'action/attaquer');
    expect(etapeDAttaque()!.committed, 'l’attaque a été lancée et validée par ses verbes').toBe(true);
    expect(defenseEnCours(banc.getState())).not.toBeNull();
    expect(etapeDeLaDefense(banc.getState())!.actorId).toBe(hero.id);
  });
});

describe('#1262 lot 5a — ATTAQUE : l’étape porte son coup', () => {
  it('l’étape `attack-jet` porte le coup et l’ATTAQUANT', () => {
    const { hero, enemy } = setup({ x: 1, y: 0 }, [sword]);
    openAttackCascade(banc.getState, banc.setState, { attackerId: hero.id, targetId: enemy.id, location: null, result: null, weaponUid: 'sw' }, 'Attaque', 'action/attaquer');
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
    const st = etapeDAttaque()!;
    expect(st.id).toBe('attack-jet-0'); // id DÉRIVÉ du compteur de la séquence d'accueil (#1852)
    expect(st.kind).toBe('jetDAttaque');
    expect(st.actorId).toBe(hero.id);
  });

  it('COOP : l’attaque d’un héros de l’INVITÉ s’ouvre à SON siège', () => {
    const { hero, enemy } = setup({ x: 1, y: 0 }, [sword]);
    openAttackCascade(banc.getState, banc.setState, { attackerId: hero.id, targetId: enemy.id, location: null, result: null, weaponUid: 'sw' }, 'Attaque', 'action/attaquer');
    expect(modalOwnerOf(banc.getState())).toBe(hero.id);
    expect(seatOwns(banc.getState(), 1, hero.id)).toBe(true);
  });
});

describe('Désengagement : la voie est un choix de la cascade', () => {
  it('l’étape `desengagement` porte le fuyard', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    hero.engagedWith = [enemy.id];
    enemy.engagedWith = [hero.id];
    startDisengage(banc.getState, banc.setState, hero);
    expect(etapeTenue(banc.getState(), 'desengagement')).toMatchObject({ actorId: hero.id, meta: { choiceTargetId: enemy.id } });
    expect(modalOwnerOf(banc.getState()), 'COOP : le fuyard de l’invité tranche SON désengagement').toBe(hero.id);
  });
});

describe('#1262 lot 5a — INCANTATION : `groupOwner` ne se pose QUE par le mint', () => {
  function poseCast(casterId: string, targetId: string) {
    banc.setState({ pendingCast: { casterId, targetId, spellId: 'chute', missile: false, result: null } } as never);
  }

  it('lanceur HÉROS : l’étape porte le lanceur, pas de possession partagée', () => {
    const { hero, enemy } = setup({ x: 1, y: 0 }, [sword]);
    poseCast(hero.id, enemy.id);
    openCastCascade(banc.getState, banc.setState, hero);
    const st = etape('incantation')!;
    expect(st.id).toBe(`incantation-${hero.id}-0`); // id DÉRIVÉ du compteur de la séquence d'accueil (#1852)
    expect(st.kind).toBe('incantation');
    expect(st.groupOwner).toBeUndefined();
    expect(modalOwnerOf(banc.getState()), 'COOP : la fenêtre est au siège du lanceur').toBe(hero.id);
  });

  it('lanceur ENNEMI : le MINT pose `groupOwner` (moment partagé), l’arbitre ouvre à tous', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    poseCast(enemy.id, hero.id);
    openCastCascade(banc.getState, banc.setState, enemy);
    expect(etape('incantation')!.groupOwner, 'posé par le mint, jamais à la main au call-site').toBe(true);
    expect(modalOwnerOf(banc.getState())).toBe('*');
  });

  /** Deux HÉROS de sièges distincts : la cible du Sort est JOUÉE, donc sa rangée d'opposition est
   *  interactive — la seule configuration où `shareCastStep` bascule sur le chemin RÉEL. */
  function deuxHeros() {
    const wiz = mk('h', 'heros', { x: 0, y: 0 }, [sword]);
    const cible = mk('h2', 'heros', { x: 1, y: 0 }, [sword]);
    const battle = {
      combatants: [wiz, cible], order: [wiz.id, cible.id], baseOrder: [wiz.id, cible.id],
      turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
      movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({
      battle, mode: 'battle', scene: testScene(), party: [wiz, cible],
      pendingCast: null, pendingCastOpposition: null, pendingCascade: null, suspendedCascades: [],
      net: { ...banc.getState().net, mode: 'hote', mySeat: 0, gmSeat: undefined, ownership: { h2: 1 } },
    } as never);
    return { wiz, cible };
  }

  it('CHEMIN RÉEL (opposition de cible, jet posé) : le remint ne perd AUCUN champ de l’étape', () => {
    const { wiz, cible } = deuxHeros();
    banc.setState({ pendingCast: { casterId: wiz.id, targetId: cible.id, spellId: 'fauche-demon', missile: false, result: null } } as never);
    openCastCascade(banc.getState, banc.setState, wiz);
    // `jetLancer('incantation')` pose le résultat DANS `pendingCast` (jamais sur l'étape hôte) : l'état d'avant-bascule
    // est donc celui d'un jet DÉJÀ lancé, pas celui d'une cascade fraîche.
    const pc0 = banc.getState().pendingCast!;
    banc.setState({ pendingCast: { ...pc0, result: { cast: true, roll: 21, target: 60, sl: 2, isCritical: false, isFumble: false } } } as never);
    const avant = { ...etape('incantation')! };
    expect(openCastOpposition(banc.getState, banc.setState, banc.getState().pendingCast!, [cible])).toBe(true);
    const apres = etape('incantation')!;
    expect(Object.keys(avant).filter((k) => !(k in apres)), 'aucun champ de l’étape réelle n’est perdu au remint').toEqual([]);
    expect({ ...apres, groupOwner: undefined }, 'seule la possession change').toEqual({ ...avant, groupOwner: undefined });
    expect(apres.groupOwner).toBe(true);
    expect(modalOwnerOf(banc.getState()), 'la fenêtre porte les jets de DEUX sièges').toBe('*');
  });

  it('CONTRAT du remint : une étape hôte ne porte QUE sa déclaration — le reste ne survit pas', () => {
    const { wiz, cible } = deuxHeros();
    banc.setState({ pendingCast: { casterId: wiz.id, targetId: cible.id, spellId: 'fauche-demon', missile: false, result: null } } as never);
    openCastCascade(banc.getState, banc.setState, wiz);
    // Champs POSÉS À LA MAIN sur l'étape hôte — ce qu'aucune couture de cast ne fait (la situation vit
    // dans `pendingCast`). Le remint les DÉTRUIT : c'est le contrat, pas un accident.
    const p = banc.getState().pendingCascade!;
    banc.setState({ pendingCascade: { ...p, participants: p.participants.map((s, i) => (i === 0
      ? { ...s, result: { roll: 12, target: 60, sl: 4, success: true }, outcome: [{ entree: entreeDeNarration(fixtureText('déjà affiché')) }], fixed: true } : s)) } } as never);
    shareCastStep(banc.getState, banc.setState, [wiz.id, cible.id], wiz.id);
    const apres = etape('incantation')! as unknown as Record<string, unknown>;
    expect(apres.groupOwner).toBe(true);
    expect(apres.result, 'un jet n’est jamais scellé sur l’étape hôte (il vit dans le pending)').toBeUndefined();
    expect(apres.outcome).toBeUndefined();
    expect(apres.fixed).toBeUndefined();
    expect(Object.keys(apres).sort(), 'la déclaration, et rien d’autre').toEqual(['actorId', 'groupOwner', 'id', 'jet', 'kind']);
  });

  it('`shareCastStep` SANS `pendingCast` ne bascule rien (le mint refuse la fenêtre orpheline)', () => {
    const { hero, enemy } = setup({ x: 1, y: 0 }, [sword]);
    poseCast(hero.id, enemy.id);
    openCastCascade(banc.getState, banc.setState, hero);
    banc.setState({ pendingCast: null } as never); // la donnée a disparu : plus rien à partager
    expect(() => shareCastStep(banc.getState, banc.setState, [hero.id, enemy.id], hero.id)).toThrow(/pendingCast/);
    expect(etape('incantation')!.groupOwner, 'l’étape n’a PAS été mutée par un chemin de secours').toBeUndefined();
  });
});

describe('#1262 lot 5a — MALADRESSE : sa charge vit sur l’étape', () => {
  it('reprise après suspension : l’étape `jetDeMaladresse` est mintée avec sa charge (aucun pending)', () => {
    // Graine DÉTERMINISTE d'une défense RATÉE sur un double (LDB 14 l.13), jouée sur le chemin réel.
    let seed = 0;
    for (let sd = 1; sd <= 800 && !seed; sd++) {
      const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
      seedBattleRng(sd);
      if (!ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })) continue;
      banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
      const pd = defenseEnCours(banc.getState())!;
      const d = pd.result?.defenderDetail;
      if (d && !d.success && d.roll % 11 === 0) seed = sd;
    }
    expect(seed, 'une graine de Maladresse de défense existe').toBeGreaterThan(0);

    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    seedBattleRng(seed);
    ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE });
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const res = defenseEnCours(banc.getState())!.result!;
    const crit = resolveCritique('ldb', hero, 'corps', { forcedRoll: 30 });
    // Reprise d'une attaque SUSPENDUE par la fenêtre de Critique de la victime (`resolveDeviation` est
    // le corps de l'applier `deviation`) : c'est là que la Maladresse du défenseur s'appende.
    banc.setState({ pendingCascade: null } as never);
    resolveDeviation(banc.getState, banc.setState, 'cons-deviation-reprise', {
      mode: 'melee', suite: { passe: PASSE }, attackerId: enemy.id, targetId: hero.id, weapon: sword, res,
      crit, decides: [], reveal: previewCritEntry(hero, crit, 'coup-critique', { attackerId: enemy.id, weapon: sword.label }), resumeAfter: false,
    }, true);
    const st = banc.getState().pendingCascade?.participants.find((s) => s.kind === 'jetDeMaladresse');
    expect(st, 'la Maladresse du défenseur est une étape de la séquence').toBeTruthy();
    expect(st!.actorId).toBe(hero.id);
    expect(st!.table, 'les Oups ! restent à tirer').toEqual({ tableId: 'oups' });
    expect(st!.casse, 'sa charge vit SUR l’étape').toMatchObject({ des: [], reprise: { mode: 'oups', actorId: hero.id, weapon: { uid: 'sw' }, maladresse: { tableau: 'oups' } } });
  });
});

describe('#1262 lot 5a — AFFICHAGES adossés aux situations de combat', () => {
  it('Imparfaite : le mint de révélation garde l’en-tête de la RANGÉE (label court + icône de sévérité)', () => {
    const { hero } = setup({ x: 1, y: 0 }, [sword]);
    seedBattleRng(3);
    applyMiscast(banc.getState, banc.setState, hero, 'mineure');
    // Le dé du Tableau, puis ceux de la rangée tirée, tombent à leur étape ; la révélation suit.
    avanceEtapeCascade(banc.getState);
    avanceEtapeCascade(banc.getState);
    const st = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'incantationImparfaite')!;
    expect(st.label).toBe('Imparfaite');
    expect(st.icon).toBe('feu/explosif');
    expect(st.actorId).toBe(hero.id);
    expect(st.reveal!.title, 'la CHARGE garde son titre long').toBe('Incantation Imparfaite');
    expect(st.outcome!.length).toBeGreaterThan(0);
  });

  it('Colère des dieux : label et icône de la gravité supérieure', () => {
    const { hero } = setup({ x: 1, y: 0 }, [sword]);
    seedBattleRng(3);
    applyMiscast(banc.getState, banc.setState, hero, 'colere');
    avanceEtapeCascade(banc.getState);
    const st = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'incantationImparfaite')!;
    expect(st.label).toBe('Colère des dieux');
    expect(st.icon).toBe('magie/puissance');
  });

  it('Critique de Structure : le tirage à la Structure, enjeu DESCENDU à la ligne tirée', () => {
    const { hero } = setup({ x: 1, y: 0 }, [sword]);
    seedBattleRng(11);
    const structure = mk('s', 'ennemi', { x: 2, y: 0 }, []);
    const { battle } = banc.getState();
    banc.setState({ battle: { ...battle!, combatants: [...battle!.combatants, structure] } });
    const { etape: st } = subirLeCritiqueDeStructure(banc, structure, 42, { auteurId: hero.id });
    expect(st.actorId).toBe(structure.id);
    expect(st.table!.result!.roll).toBe(42);
    // L'enjeu du mint est la référence de règle descendue à la ligne tirée (`stakeAtTableRow`), au champ près.
    const decl = st.table!;
    expect(st.stake).toEqual(stakeAtTableRow(combatStakeRef('structure-critique'), { passe: PASSE, ...decl, result: undefined } as never, decl.result!));
    expect(st.stake, 'l’enjeu descend à la LIGNE jouée, pas au `kind`').toMatchObject({ key: { entryId: expect.stringMatching(/./) } });
  });
});
