/** Ce qu'un effet ôte à son porteur (op `restriction`, `suppressTalents: 'tous'`) et le Test qui garde son tour
 *  (op `testDAgir`), lus par `conditionGating` et l'ouverture du tour. LDB 48 l.35 ; LDB 51 l.33, l.49 ; LDB 71 l.35 ; VDM 27 l.242 ; VDM 51 l.90, l.106 ; LRCC 23 l.279 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { cannotDefend, canTakeAction, conditionGating, refusDeDetermination } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { setCadence } from '../engine/cadence';
import { combatBaseValue } from '../engine/modeDeCombat';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { dissipateSpell } from '../engine/dispel';
import { elanFixe } from '../engine/elan.testkit';
import { effectiveMovement, mouvementDeVol } from '../engine/encumbrance';
import type { Flow } from '../engine/flowCore';
import type { CastResult } from '../engine/magic';
import { nomDe } from '../engine/nom';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { peutTenter, refusNePeutTenter, skillBaseValue } from '../engine/skills';
import { effectiveTalents } from '../engine/talentsPossedes';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { humanizeRefus } from './codex/refus';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { humanizeOp } from './codex/humanize';
import { accorderLAttaqueGratuite } from './combat/suiteDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { maybeRunEnemyTurn } from './combat/passageDuTour';
import { applySurprise } from './combat/protection';
import { computeChargeReach } from './combat/deplacement';
import { firedAttackBlock } from './combat/environnement';
import { combatReduit, donnerUnTourNeuf, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { availableAttacks } from './effetsDeManoeuvre';
import { deDeCombat, franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { refusDeCharge } from './refusDuTour';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { poserLesBlessures } from '../engine/characteristics';

type Gating = Extract<GameOp, { op: 'restriction' }>['gating'];
const ops = (...o: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: o } }) as Flow;
const sort = (id: string, rounds: number, ...o: GameOp[]): SpellData =>
  ({ ...findSpellById('alerte')!, id, label: id, duration: { kind: 'rounds', value: rounds }, effects: ops(...o) }) as never;
const interdire = (gating: Gating): GameOp => ({ op: 'restriction', gating });
const CALME = { skill: { id: 'calme' }, difficulty: 'intermediaire' } as const;
const FM = { characteristic: 'force-mentale', difficulty: 'intermediaire' } as const;
const SANS_ACTION: GameOp[] = [{ op: 'loseTurn', what: 'action' }];
const SORTS = [
  sort('paix', 5, interdire({ interdit: ['all'] })),
  sort('paix-breve', 1, interdire({ interdit: ['all'] })),
  sort('main-close', 5, interdire({ interdit: ['melee'] })),
  sort('immobile', 5, interdire({ action: 'none', movement: 'none' })),
  sort('sans-garde', 5, interdire({ cannotDefend: true })),
  sort('bruyant', 5, interdire({ skills: [{ id: 'discretion' }] })),
  sort('inculte', 5, interdire({ augmentations: 'ignorees' })),
  sort('irresolu', 5, interdire({ determination: 'interdite' })),
  sort('au-sol', 5, interdire({ vol: 'interdit' })),
  sort('sans-talent', 5, { op: 'suppressTalents', talents: 'tous' }),
  sort('trouble', 5, { op: 'testDAgir', test: CALME, echec: SANS_ACTION }),
  sort('hebetude', 5, { op: 'testDAgir', test: CALME, echec: [{ op: 'loseTurn' }] }),
  sort('racine', 5, { op: 'testDAgir', test: CALME }),
  sort('deux-voies', 5, { op: 'testDAgir', test: { ...CALME, ou: [FM] }, echec: SANS_ACTION }),
];
const CAT = catalogueAvec({ 'spells.json': SORTS });

let banc: Banc;
let e1: string;
let e2: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => garanti(s().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const lancer = (id: string, sur: string): void => {
  const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, lu('h2'), [lu(sur)], garanti(SORTS.find((x) => x.id === id), id, 'Sort du banc'), res, false, undefined, {});
};
const dissiper = (id: string) => dissipateSpell(s().battle!.combatants, id, 'h2', [], CAT);
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  seedBattleRng(2);
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  [e1, e2] = combatReduit(banc, testScene(), party, 2).E.map((c) => c.id);
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
});
afterEach(() => setCadence('manuel'));

describe('un sort qui interdit d’attaquer', () => {
  const frapper = (): unknown => { banc.setState({ refus: null }); s().cliquerLeCombattant(e1, { confirm: true }); return s().refus?.raison; };
  const REFUS = (source: string) => ({ motif: 'attaqueInterdite', qui: nomDe(lu('h1')), portee: 'melee', source });

  it('le verbe d’attaque du héros est refusé, le sort nommé, et revient quand le sort finit', () => {
    lancer('paix', 'h1');
    donnerUnTourNeuf(banc, 'h1');
    expect([frapper(), attaqueEnCours(s())]).toEqual([REFUS('paix'), null]);
    expect(humanizeRefus(REFUS('paix') as never, CAT)).toBe('h1 ne peut pas attaquer au corps à corps (paix).');
    dissiper('paix');
    expect([frapper(), attaqueEnCours(s())?.targetId]).toEqual([undefined, e1]);
  });

  it('l’échéance le rend', () => {
    lancer('paix-breve', 'h1');
    expect(firedAttackBlock(banc.getState, lu('h1'), lu(e1), 'epee')).toEqual(REFUS('paix-breve'));
    for (let i = 0; i < 3 && conditionGating(lu('h1'), CAT).interdit.size; i++) {
      franchirLeRound(banc, [e1, 'h1']);
      lancerLeRoundDu(banc);
      banc.abandonner();
    }
    expect(firedAttackBlock(banc.getState, lu('h1'), lu(e1), 'epee')).toBeNull();
  });

  const jouerE1 = (): { frappe: boolean; refuse: unknown } => {
    donnerUnTourNeuf(banc, e1);
    lu(e2).dead = true;
    maybeRunEnemyTurn(banc.getState, banc.setState);
    let frappe = false;
    const passe = (): boolean => { frappe ||= !!attaqueEnCours(s()) || !!defenseEnCours(s()); return frappe || s().battle!.order[s().battle!.turn] !== e1; };
    banc.jusquA(() => passe() || !!s().pendingCascade, 60);
    for (let i = 0; i < 9 && !passe() && s().pendingCascade; i++) { draineCascade(banc.getState); banc.jusquA(() => passe() || !!s().pendingCascade, 60); }
    return { frappe, refuse: s().refus };
  };
  it('l’ennemi libre frappe', () => { expect(jouerE1().frappe).toBe(true); });
  it('l’IA de l’ennemi n’y songe pas, joue un autre geste et passe la main', () => {
    lancer('paix', e1);
    const avant = s().battle!.log.length;
    expect(jouerE1()).toEqual({ frappe: false, refuse: null });
    expect(s().battle!.order[s().battle!.turn]).not.toBe(e1);
    expect(s().battle!.log.slice(avant).filter((l) => l.kind === 'attaque')).toEqual([]);
  });

  it('la Charge et l’approche tombent avec la mêlée', () => {
    lu(e1).pos = { x: 15, y: 10 };
    const etat = () => [refusDeCharge(s().scene, s().battle!, lu('h1'), CAT), computeChargeReach(banc.getState).size > 0];
    const [libre, atteint] = etat();
    expect([libre, atteint]).toEqual([null, true]);
    lancer('main-close', 'h1');
    donnerUnTourNeuf(banc, 'h1');
    expect(etat()).toEqual([REFUS('main-close'), false]);
    expect(frapper()).toEqual(REFUS('main-close'));
  });

  it('l’attaque gratuite d’un Talent n’est ni offerte ni comptée', () => {
    const prises = () => { accorderLAttaqueGratuite(banc.getState, banc.setState, lu('h1'), { op: 'grantFreeAttack', when: 'immediate' } as never, { key: 'assaut', cap: 9, targetId: e1 } as never, {}); return lu('h1').freeAttacksThisRound?.assaut ?? 0; };
    expect(prises()).toBe(1);
    lancer('main-close', 'h1');
    expect(prises()).toBe(1);
  });

  it('les manœuvres suivent leur portée : la mêlée tombe, le Souffle reste jusqu’à l’interdit de toute attaque', () => {
    lu(e1).traits = [{ id: 'morsure', value: 5 }, { id: 'souffle', value: 5, arg: 'feu' }] as never;
    Object.assign(lu(e1), { advantage: elanFixe(4) });
    donnerUnTourNeuf(banc, e1);
    const offertes = () => availableAttacks(s().scene, lu(e1), s().battle!, CAT).filter((o) => !o.refus).map((o) => o.kind).filter((k) => k !== 'arme');
    const libres = offertes();
    expect(libres).toEqual(expect.arrayContaining(['morsure', 'souffle']));
    lancer('main-close', e1);
    expect(offertes()).toEqual(libres.filter((k) => k !== 'morsure'));
    lancer('paix', e1);
    expect(offertes()).not.toContain('souffle');
  });

  it('un passif projeté (aura, zone) interdit comme un effet porté', () => {
    lu('h1').passifsProjetes = [{ op: interdire({ interdit: ['melee'] }) as never, label: 'sanctuaire' }] as never;
    expect(firedAttackBlock(banc.getState, lu('h1'), lu(e1), 'epee')).toMatchObject({ motif: 'attaqueInterdite', portee: 'melee' });
  });
});

describe('chaque champ de `gating`', () => {
  it('`action` et `movement` ferment l’Action et le Mouvement', () => {
    const lire = () => [canTakeAction(lu('h1'), CAT), effectiveMovement(lu('h1'), CAT) > 0];
    expect(lire()).toEqual([true, true]);
    lancer('immobile', 'h1');
    expect(lire()).toEqual([false, false]);
  });

  it('`cannotDefend` : sans défense', () => {
    lancer('sans-garde', 'h1');
    expect(cannotDefend(lu('h1'), CAT)).toBe(true);
  });

  it('`competences` : la Compétence ne se tente plus, le refus nomme le sort, les autres restent', () => {
    const peut = (id: string) => peutTenter(lu('h1'), { skill: { id: id as never } }, CAT);
    expect([peut('discretion'), peut('perception')]).toEqual([true, true]);
    lancer('bruyant', 'h1');
    expect([peut('discretion'), peut('perception')]).toEqual([false, true]);
    expect(refusNePeutTenter(lu('h1'), { skill: { id: 'discretion' } }, CAT)).toEqual({ motif: 'nonTentable', qui: nomDe(lu('h1')), quoi: { skill: { id: 'discretion' } }, source: 'bruyant' });
  });

  it('`competences` : un camp dont un membre ne peut être discret ne surprend personne', () => {
    const surprise = () => { banc.setState({ pendingCascade: null }); applySurprise(banc.getState, banc.setState, 'groupe'); return !!s().pendingCascade; };
    expect(surprise()).toBe(true);
    lancer('bruyant', e1);
    expect(surprise()).toBe(false);
  });

  it('`augmentations` : la Compétence vaut sa Caractéristique, au Test comme au combat', () => {
    const h = lu('h1');
    h.skills = [{ id: 'calme', characteristic: 'force-mentale', advances: 12 }, { id: 'corps-a-corps', spec: 'base', characteristic: 'capacite-de-combat', advances: 9 }] as never;
    const lire = () => [skillBaseValue(lu('h1'), { skill: { id: 'calme' } }, CAT), combatBaseValue(lu('h1'), 'melee', lu('h1').weapons[0], { cat: CAT } as never)];
    const [calme, melee] = lire();
    lancer('inculte', 'h1');
    expect(lire()).toEqual([calme - 12, melee - 9]);
  });

  it('`determination` : la dépense est refusée et nomme le sort', () => {
    lu('h1').resolve = 2;
    poserLEtat(lu('h1'), 'sonne', 1, CAT);
    expect(refusDeDetermination(lu('h1'), 'sonne', CAT)).toBeUndefined();
    lancer('irresolu', 'h1');
    expect(refusDeDetermination(lu('h1'), 'sonne', CAT)).toEqual({ motif: 'determinationInterdite', qui: nomDe(lu('h1')), source: 'irresolu' });
  });

  it('`vol` : le vol tombe, la marche reste', () => {
    lu('h1').traits = [{ id: 'vol', value: 80 }] as never;
    const vol = () => mouvementDeVol(lu('h1'), CAT) ?? 0;
    const marche = effectiveMovement(lu('h1'), CAT);
    expect(vol()).toBeGreaterThan(0);
    lancer('au-sol', 'h1');
    expect([vol(), effectiveMovement(lu('h1'), CAT)]).toEqual([0, marche]);
  });
});

it('`suppressTalents` « tous » : aucun Talent n’agit, puis tous reviennent (LDB 51 l.49)', () => {
  lu('h1').talents = [{ talentId: 'chanceux', times: 1 }, { talentId: 'sixieme-sens', times: 1 }] as never;
  const lire = () => effectiveTalents(lu('h1'), CAT).map((x) => x.talentId);
  expect(lire()).toEqual(['chanceux', 'sixieme-sens']);
  lancer('sans-talent', 'h1');
  expect(lire()).toEqual([]);
  dissiper('sans-talent');
  expect(lire()).toEqual(['chanceux', 'sixieme-sens']);
});

describe('le Test qui garde le tour', () => {
  /** L'ouverture du tour de `id`, ses dés à `de` (1 : réussite, 100 : échec). */
  const ouvrir = (id: string, de: number) => {
    deDeCombat(de);
    ouvrirLeTourSuivant(banc, id === 'h1' ? e2 : 'h2', id);
    const genres = (s().pendingCascade?.participants ?? []).filter((x) => !x.committed).map((x) => x.kind);
    draineCascade(banc.getState, 200, () => de);
    banc.abandonner();
    const b = s().battle!;
    return { tour: b.order[b.turn], acted: b.acted, bouge: b.movementUsed > 0, genres };
  };

  it.each([
    ['trouble', 1, false, false], ['trouble', 100, true, false],
    ['hebetude', 1, false, false], ['hebetude', 100, true, true],
    ['racine', 1, false, true], ['racine', 100, true, true],
  ] as const)('%s, dé %i : Action perdue %s, Mouvement perdu %s', (id, de, acted, bouge) => {
    lancer(id, 'h1');
    expect(ouvrir('h1', de)).toEqual({ tour: 'h1', acted, bouge, genres: ['testDAgir'] });
  });

  it.each([['trouble', 100, true, false, []], ['hebetude', 100, true, true, []], ['racine', 100, true, true, []], ['racine', 1, false, true, ['choixDAgir']]] as const)('cadence rapide, %s, dé %i : Action perdue %s, Mouvement perdu %s, seul le choix attend le joueur', (id, de, acted, bouge, genres) => {
    lancer(id, 'h1');
    setCadence('rapide');
    expect(ouvrir('h1', de)).toEqual({ tour: 'h1', acted, bouge, genres });
  });

  it('deux voies : la meilleure se propose, l’autre reste offerte', () => {
    lancer('deux-voies', 'h1');
    ouvrirLeTourSuivant(banc, e2, 'h1');
    const [etape] = s().pendingCascade!.participants;
    expect([etape.kind, etape.meta]).toEqual(['testDAgir', expect.objectContaining({ echec: { ops: SANS_ACTION, source: expect.anything() } })]);
    expect(JSON.stringify(etape)).toContain('calme');
    expect(JSON.stringify(etape)).toContain('force-mentale');
  });

  it.each([['trouble', 1, false], ['trouble', 100, true]] as const)('l’ennemi, %s, dé %i : sans fenêtre, Action perdue %s', (id, de, acted) => {
    lancer(id, e1);
    expect(ouvrir(e1, de)).toMatchObject({ tour: e1, acted, genres: [] });
  });
});

it('le Codex dit chaque champ', () => {
  expect(humanizeOp(interdire({ interdit: ['all'], skills: [{ id: 'discretion' }], vol: 'interdit', augmentations: 'ignorees', determination: 'interdite' }), CAT))
    .toMatch(/^ne peut plus attaquer .+, utiliser Discrétion.*, ajouter ses Augmentations à ses Tests de Compétence, dépenser de Détermination, voler$/);
  expect(humanizeOp({ op: 'suppressTalents', talents: 'tous' }, CAT)).toBe('voit tous ses Talents suspendus');
});

it('un combattant sans effet ne perd rien', () => {
  expect(conditionGating(combattantDeTest(), CAT)).toMatchObject({ noAction: undefined, augmentationsIgnorees: false, determination: undefined, volInterdit: false });
});
