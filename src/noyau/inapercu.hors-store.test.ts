/** L'inaperçu en jeu : visé, vu, frappant, repéré (ops `inapercu`, `percer`, `revele`). LDB 46 l.124 ; LDB 48 l.623-635 ;
 *  VDM 27 l.185 ; VDM 75 l.447 */
import { MINUTES_PER_DAY } from '../engine/clock';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { combattantsTries, plateauEnVue } from '../hote/figurinesEnVue';
import { ordreEnVue } from '../hote/projection';
import { findSpellById } from '../data';
import { setCadence } from '../engine/cadence';
import { hasCondition } from '../engine/conditions';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { apercoit } from '../engine/perception';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { draineCascade } from './cascade.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { lancerLAttaque } from './combat/lancement';
import { doAttack } from './combat/porterLeCoup';
import { runPreemptShots } from './combat/tirsPreventifs';
import { attackEnv, defenseEnv } from './combat/environnement';
import { buildAiInput } from './combat/vueIA';
import { caseDeLaMontureEmportee, computeMoveReach } from './combat/deplacement';
import { castTargetBlock } from './combat/incantation';
import { counterspellCandidates } from './combat/contreSort';
import { jeterLeD100 } from './battleRng.testkit';
import { deDeCombat, franchirLeRound, lancerLeRoundDu, ouvrirLeTourSuivant } from './ouvertureDuTour.testkit';
import { faitsDuLieu } from './faitsDuLieu';
import { adversairesDe } from './monde/ai/frappe';
import { decisionNotee } from './monde/ai';
import { voileDuLieu } from './meteoDuLieu';
import { sourcesEnVue } from './monde/porteurs';
import { chargerLaSave, exporterLaSauvegarde, lireSave, snapshotSave } from './persistance/save';
import { mountUp } from './mount';
import { nomEnVue } from './visionDuGroupe';
import { computeStateVisible } from './visionState';
import { t } from '../i18n';
import { PASSE } from './laissezPasser.testkit';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { poserLesBlessures } from '../engine/characteristics';
import { fireTriggers } from './declenchement';
import { poserLInventaire } from '../engine/items/pose';

const INVISIBLE: GameOp = { op: 'inapercu', forme: 'invisible' };
const LEURRE: GameOp = { op: 'inapercu', forme: 'leurre' };
const PERCER: GameOp = { op: 'percer', quoi: ['invisible'] };
const FLECHE = findSpellById('carreau')!;

let banc: Banc;
let e1: string;
let e2: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => s().battle!.combatants.find((c) => c.id === id)!;
/** Pose `ops` sur `id` comme un sort de cinq Rounds, par l'exécuteur du jeu. */
const poserSur = (id: string, ...ops: GameOp[]): void => {
  applyOps(lu(id), ops, { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'effet de fixture', source: { kind: 'sort', id: 'alerte' }, defaultDurationRounds: 5 });
  banc.setState({ battle: { ...s().battle! } });
};
const surpris = (id: string): boolean => hasCondition(lu(id), 'surpris', s().catalogue);
const drInvisible = (lignes: readonly object[]): number[] => lignes.flatMap((l) => ('dr' in l && (l as { ref?: { id: string } }).ref?.id === 'cible-dissimulee' ? [l.dr as number] : []));

beforeEach(() => {
  banc = ouvrirLeBanc();
  setCadence('manuel');
  const party = ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id }));
  [e1, e2] = combatReduit(banc, testScene(), party, 2).E.map((c) => c.id);
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
  banc.setState({ lightLevel: 1 });
});
afterEach(() => setCadence('manuel'));

it('la Potion d’invisibilité, bue en combat, cache son buveur de tous une fois son temps de réaction passé, sauf le Round où il fait du bruit', () => {
  poserLInventaire(lu('h1'), [{ ...itemFromTrappingById('potion-d-invisibilite', idsDeTest)!, uid: 'potion' }]);
  ouvrirLeTourSuivant(banc, 'h2', 'h1');
  const voient = () => [e1, e2].map((e) => apercoit(lu(e), lu('h1'), s().catalogue));
  expect(voient()).toEqual([true, true]);
  expect(s().utiliserLObjet('potion')).not.toBe(false);
  draineCascade(banc.getState, 50, () => 2);
  franchirLeRound(banc, ['h1', 'h2', e1, e2]);
  expect(voient(), 'elle réagit encore').toEqual([true, true]);
  lancerLeRoundDu(banc);
  franchirLeRound(banc, ['h1', 'h2', e1, e2]);
  expect(voient()).toEqual([false, false]);
  lancerLeRoundDu(banc);
  fireTriggers(banc.getState, lu('h1'), 'onBruit', { set: banc.setState } as never);
  expect(voient()).toEqual([true, true]);
  franchirLeRound(banc, ['h1', 'h2', e1, e2]);
  expect(voient()).toEqual([false, false]);
});

describe('viser l’inaperçu', () => {
  it('l’IA au contact ne vise pas l’invisible, seul héros compris', () => {
    const vises = () => adversairesDe(buildAiInput(lu(e1), banc.getState)).map((c) => c.id);
    expect(vises()).toEqual(expect.arrayContaining(['h1', 'h2']));
    poserSur('h1', INVISIBLE);
    expect(vises()).toEqual(['h2']);
    poserSur('h2', INVISIBLE);
    expect(vises()).toEqual([]);
    const action = decisionNotee(buildAiInput(lu(e1), banc.getState)).action;
    expect(JSON.stringify(action)).not.toMatch(/"h1"|"h2"/);
  });
  it('un leurre reste vu, sans être visé', () => {
    poserSur('h1', LEURRE);
    expect(adversairesDe(buildAiInput(lu(e1), banc.getState)).map((c) => c.id)).toEqual(['h2']);
    expect([...sourcesEnVue(s().battle!, s().scene!, voileDuLieu(s(), lu(e1)), lu(e1))].map((c) => c.id)).toContain('h1');
    poserSur('h1', INVISIBLE);
    expect([...sourcesEnVue(s().battle!, s().scene!, voileDuLieu(s(), lu(e1)), lu(e1))].map((c) => c.id)).not.toContain('h1');
  });
  it('une attaque et un sort hostile sont refusés sans nommer la cible', () => {
    poserSur(e1, INVISIBLE);
    expect(attackEnv(banc.getState, lu('h1'), lu(e1), MELEE).blocked).toBe('ligneDeVue');
    expect(castTargetBlock(banc.getState, lu('h1'), FLECHE, lu(e1))).toEqual({ reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: FLECHE.id } } });
    expect(castTargetBlock(banc.getState, lu(e1), FLECHE, lu('h1'))).toBeNull();
  });
  it('un sort exige de voir sa cible : le noir le refuse, la pénombre et l’Infravision le laissent', () => {
    const refus = (lightLevel: number) => { banc.setState({ lightLevel }); return castTargetBlock(banc.getState, lu('h1'), FLECHE, lu(e1))?.reason ?? null; };
    expect([refus(1), refus(0.2), refus(0)]).toEqual([null, null, 'los']);
    lu('h1').traits = [{ id: 'infravision' }];
    expect(refus(0)).toBeNull();
  });
  it('un voisin qui porte `percer` vise sans malus', () => {
    poserSur('h1', INVISIBLE);
    poserSur(e2, PERCER);
    expect([e1, e2].map((e) => attackEnv(banc.getState, lu(e), lu('h1'), MELEE).blocked)).toEqual(['ligneDeVue', null]);
    expect(drInvisible(attackEnv(banc.getState, lu(e2), lu('h1'), MELEE).env)).toEqual([]);
  });
});

describe('l’écran', () => {
  const ligne = (id: string) => combattantsTries(s()).find((c) => c.id === id);
  it('ne montre pas l’ennemi invisible, ni son nom ni son rang, tant que nul du groupe ne le perce', () => {
    expect(ligne(e1)?.inapercu).toBeNull();
    poserSur(e1, INVISIBLE);
    expect([ligne(e1), plateauEnVue(s()).find((c) => c.id === e1), ordreEnVue(s()).includes(e1)]).toEqual([undefined, undefined, false]);
    expect(nomEnVue(s(), e1)).toBe(t('vision.horsDeVue'));
    poserSur('h2', PERCER);
    expect(ligne(e1)?.inapercu).toBe('invisible');
  });
  it('montre le héros invisible, marqué, à tous les sièges de son camp', () => {
    poserSur('h1', INVISIBLE);
    for (const mySeat of ['hote', 'invite']) {
      banc.setState({ net: { ...s().net, mySeat } as never });
      expect(ligne('h1')?.inapercu, mySeat).toBe('invisible');
    }
  });
  it('montre un leurre sans le trahir', () => {
    poserSur(e1, LEURRE);
    expect(ligne(e1)).toMatchObject({ id: e1, inapercu: null });
    lu(e1).activeEffects!.slice(-1)[0].repereePar = ['h2'];
    banc.setState({ battle: { ...s().battle! } });
    expect(ligne(e1)?.inapercu).toBe('leurre');
  });
});

describe('le coup de l’invisible, et son repérage', () => {
  /** `h1`, invisible, frappe `e1` par le geste du joueur. */
  const frapper = (): void => {
    s().cliquerLeCombattant(e1, { confirm: true });
    lancerLAttaque(banc.getState, banc.setState, jeterLeD100);
  };
  it('surprend sa cible, une seule fois mémorisée', () => {
    poserSur('h1', INVISIBLE);
    expect(surpris(e1)).toBe(false);
    frapper();
    expect(surpris(e1)).toBe(true);
    expect(lu(e1).activeEffects?.filter((e) => e.source?.id === 'adversaire-invisible')).toHaveLength(1);
  });
  it('un coup vu ne surprend pas', () => {
    frapper();
    expect(surpris(e1)).toBe(false);
  });
  it('surprend aussi le héros que frappe un ennemi invisible', () => {
    poserSur(e1, INVISIBLE);
    const lignes = s().battle!.log.length;
    doAttack(banc.getState, banc.setState, PASSE, lu(e1), lu('h1'));
    expect(lu('h1').activeEffects?.filter((e) => e.source?.id === 'adversaire-invisible')).toHaveLength(1);
    expect(JSON.stringify(s().battle!.log.slice(lignes))).toContain('surpris');
    expect(defenseEnCours(s()), 'une cible Surprise ne s’oppose pas').toBeNull();
  });

  /** `victime` se souvient du coup de `invisible`, puis son tour s'ouvre `rounds` Rounds plus tard, tous ses dés à `de`. */
  const auTourDe = (victime: string, invisible: string, rounds: number, de: number): void => {
    if (invisible === 'h1') frapper();
    else doAttack(banc.getState, banc.setState, PASSE, lu(invisible), lu(victime));
    poserSur(victime, { op: 'removeCondition', id: { id: 'surpris' }, value: 1 });
    banc.setState({ pendingCascade: null, battle: { ...s().battle!, round: s().battle!.round + rounds } });
    deDeCombat(de);
    ouvrirLeTourSuivant(banc, invisible, victime);
  };
  it('le Test à −10 s’ouvre au Round suivant : réussi, l’IA vise à −3 DR et pare à −3 DR', () => {
    poserSur('h1', INVISIBLE);
    auTourDe(e1, 'h1', 1, 1);
    expect(apercoit(lu(e1), lu('h1'), s().catalogue)).toBe(true);
    expect(apercoit(lu(e2), lu('h1'), s().catalogue)).toBe(false);
    const { blocked, env } = attackEnv(banc.getState, lu(e1), lu('h1'), MELEE);
    expect([blocked, drInvisible(env), drInvisible(defenseEnv(s(), lu(e1), lu('h1'), MELEE).parade)]).toEqual([null, [-3], [-3]]);
    expect(surpris(e1)).toBe(false);
  });
  it('raté, l’IA est de nouveau Surprise et ne le voit toujours pas', () => {
    poserSur('h1', INVISIBLE);
    auTourDe(e1, 'h1', 1, 100);
    expect([surpris(e1), apercoit(lu(e1), lu('h1'), s().catalogue)]).toEqual([true, false]);
  });
  it('aucun Test au Round du coup, ni sans coup reçu', () => {
    poserSur('h1', INVISIBLE);
    auTourDe(e1, 'h1', 0, 1);
    expect(apercoit(lu(e1), lu('h1'), s().catalogue)).toBe(false);
    deDeCombat(1);
    ouvrirLeTourSuivant(banc, 'h1', e2);
    expect(apercoit(lu(e2), lu('h1'), s().catalogue)).toBe(false);
  });
  it('le joueur influence le sien : une étape de cascade, sans le nom de l’invisible', () => {
    poserSur(e1, INVISIBLE);
    auTourDe('h1', e1, 1, 1);
    const etape = s().pendingCascade?.participants.find((p) => p.kind === 'reperage');
    expect(etape).toMatchObject({ actorId: 'h1', difficulty: 'complexe', teste: { characteristic: 'intelligence' }, result: null });
    expect(JSON.stringify(etape?.label)).not.toContain(lu(e1).label);
  });
  it.each([[1, true], [100, false]])('dans un jeu qui le joue d’office, le sien se jette sans fenêtre et se lit au journal (%i, MyEdO/game#7875)', (de, vu) => {
    banc.setState({ reglageDuTour: { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'jouees', reperageDOffice: true } });
    poserSur(e1, INVISIBLE);
    auTourDe('h1', e1, 1, de);
    expect(s().pendingCascade).toBeNull();
    expect(apercoit(lu('h1'), lu(e1), s().catalogue)).toBe(vu);
    expect(s().battle!.log.flatMap(({ entree: e, actorId }) => (e.sorte === 'jet' && actorId === 'h1' ? [e.reussi] : []))).toEqual([vu]);
  });
  it('l’op `inapercu` offre son propre Test, contre le DR d’Incantation', () => {
    const cache = (dr: number) => {
      lu('h1').activeEffects = [];
      applyOps(lu('h1'), [{ ...INVISIBLE, reperage: { characteristic: 'intelligence', difficulty: 'tresFacile', contre: 'incantation' } }], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'sort', defaultDurationRounds: 5, drDIncantation: dr });
      deDeCombat(1);
      ouvrirLeTourSuivant(banc, 'h1', e1);
      return apercoit(lu(e1), lu('h1'), s().catalogue);
    };
    expect([cache(0), cache(60)]).toEqual([true, false]);
  });
  it('contre le même Test du lanceur, l’opposition tranche', () => {
    poserSur('h1', INVISIBLE);
    poserSur(e1, { ...PERCER, test: { characteristic: 'force-mentale', difficulty: 'intermediaire', contre: 'lanceur' } } as GameOp);
    lu(e1).characteristics = { ...lu(e1).characteristics, 'force-mentale': 90 };
    lu('h1').characteristics = { ...lu('h1').characteristics, 'force-mentale': 10 };
    deDeCombat(40);
    ouvrirLeTourSuivant(banc, 'h1', e1);
    const sienne = s().pendingCascade!.participants[s().pendingCascade!.cursor];
    expect([sienne.kind, sienne.actorId, sienne.stake, apercoit(lu(e1), lu('h1'), s().catalogue)])
      .toEqual(['adverseDuTestOppose', 'h1', combatStakeRef('embuscade-rester-inapercu', undefined, s().catalogue), false]);
    draineCascade(banc.getState, 20);
    expect(apercoit(lu(e1), lu('h1'), s().catalogue)).toBe(true);
  });
  /** `h2` porte une aura qui prête `ops` à ses alliés, `h1` compris. */
  const aura = (...passive: GameOp[]): void => poserSur('h2', { op: 'aura', rangeM: 40, affects: 'allies', passive } as GameOp);
  it('l’invisibilité tenue d’une aura se repère par le même Test, de son seul observateur, et se perd avec la rencontre', () => {
    aura({ ...INVISIBLE, reperage: { characteristic: 'intelligence', difficulty: 'tresFacile' } } as GameOp);
    expect([e1, e2].map((e) => apercoit(lu(e), lu('h1'), s().catalogue))).toEqual([false, false]);
    deDeCombat(1);
    ouvrirLeTourSuivant(banc, 'h1', e1);
    expect([e1, e2].map((e) => apercoit(lu(e), lu('h1'), s().catalogue))).toEqual([true, false]);
    expect(apercoit(lu(e1), lu('h1'), s().catalogue, 'net')).toBe(false);
    expect(lu(e1).activeEffects?.filter((e) => e.effectId?.startsWith('inapercu-repere:h1')).map((e) => e.finDeRencontre)).toEqual([true]);
  });
  it('un sort hostile lancé par l’invisible surprend sa cible, un sort de soutien non', () => {
    poserSur('h1', INVISIBLE);
    const lancer = (sort: string, cible: string) => applyCast(banc.getState, banc.setState, PASSE, lu('h1'), [lu(cible)], findSpellById(sort)!, { cast: true, roll: 30, target: 70, sl: drFixe(0), base: 40, isCritical: false, isFumble: false } as never, false);
    lancer('alerte', e2);
    expect(surpris(e2)).toBe(false);
    lancer('carreau', e1);
    expect(surpris(e1)).toBe(true);
  });
  it('le repérage survit à la sauvegarde', () => {
    poserSur('h1', INVISIBLE);
    auTourDe(e1, 'h1', 1, 1);
    const lue = lireSave(exporterLaSauvegarde(snapshotSave(s(), '2026-12-24T00:00:00Z')), null, s().catalogue);
    if (typeof lue === 'string') throw new Error(lue);
    const { battle } = chargerLaSave(lue, s().catalogue).etat;
    const relu = (id: string) => battle!.combatants.find((c) => c.id === id)!;
    expect([e1, e2].map((e) => apercoit(relu(e), relu('h1'), s().catalogue))).toEqual([true, false]);
  });
});

describe('la fumée percée', () => {
  it('n’arrête ni la Ligne de Vue ni l’écran de qui porte `percer`', () => {
    const { scene } = s();
    const cases = Array.from({ length: 7 }, (_, i) => ({ x: 13, y: 7 + i }));
    const zone = { id: 'z', label: 'Fumée', area: { kind: 'rect', x: 13, y: 7, w: 1, h: 7 }, tiles: cases, blocksLoS: true, vapeur: true, duration: { scale: 'rounds', left: 5 } };
    lu(e1).pos = { x: 15, y: 10 };
    banc.setState({ battle: { ...s().battle!, zones: [zone] as never } });
    const enVue = () => [...sourcesEnVue(s().battle!, scene!, voileDuLieu(s(), lu('h1')), lu('h1'))].some((c) => c.id === e1);
    const vueDuGroupe = () => computeStateVisible(s()).has('15,10,0');
    expect([enVue(), vueDuGroupe(), voileDuLieu(s(), lu('h1')).fumee.length]).toEqual([false, false, 7]);
    poserSur('h1', { op: 'percer', quoi: ['fumee'] });
    expect([enVue(), vueDuGroupe(), voileDuLieu(s(), lu('h1')).fumee.length]).toEqual([true, true, 0]);
  });
  it('se perce aussi par une aura, pour la Ligne de Vue, l’écran et le Contre-sort', () => {
    const { scene } = s();
    lu(e1).pos = { x: 15, y: 10 };
    lu('h2').pos = { x: 15, y: 12 };
    lu('h1').skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 15 }];
    const contre = () => counterspellCandidates(s().battle!, scene!, (c) => voileDuLieu(s(), c), lu(e1), lu('h2'), s().catalogue).some((c) => c.id === 'h1');
    expect(contre()).toBe(true);
    const zone = { label: 'Fumée', tiles: Array.from({ length: 7 }, (_, i) => ({ x: 13, y: 7 + i })), blocksLoS: true, vapeur: true, duration: { scale: 'rounds', left: 5 } };
    banc.setState({ battle: { ...s().battle!, zones: [zone] as never } });
    const percee = () => [contre(), voileDuLieu(s(), lu('h1')).fumee.length];
    expect(percee()).toEqual([false, 7]);
    poserSur('h2', { op: 'aura', rangeM: 40, affects: 'allies', passive: [{ op: 'percer', quoi: ['fumee'] }] } as GameOp);
    expect(percee()).toEqual([true, 0]);
    poserSur('h2', INVISIBLE);
    expect(contre()).toBe(true);
  });
});

describe('se cacher', () => {
  it('l’invisible Brisé n’a pas à fuir hors de vue : ses cases restent toutes ouvertes', () => {
    for (const e of [e1, e2]) lu(e).pos = { x: 13, y: 10 };
    poserSur('h1', { op: 'condition', id: { id: 'brise' }, value: 1 });
    const libre = computeMoveReach(banc.getState).size;
    poserSur('h1', INVISIBLE);
    expect(computeMoveReach(banc.getState).size).toBeGreaterThan(libre);
  });

  it('la Condition `foeInLoS` ne compte que l’adversaire aperçu', () => {
    const enVue = () => faitsDuLieu(banc.getState).duCorps(lu('h1')).foeInLoS;
    poserSur(e1, INVISIBLE);
    expect(enVue()).toBe(true);
    poserSur(e2, INVISIBLE);
    expect(enVue()).toBe(false);
    poserSur('h1', PERCER);
    expect(enVue()).toBe(true);
  });

  it('la monture Brisée n’emporte pas hors de vue le cavalier que nul n’aperçoit', () => {
    const cheval = combattantDeTest({ ...lu('h2'), id: 'cheval', label: 'cheval', size: 'grande', movement: 8, pos: { ...lu('h1').pos! }, activeEffects: [] });
    mountUp(lu('h1'), cheval, []);
    applyOps(cheval, [{ op: 'condition', id: { id: 'brise' }, value: 1 }], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue });
    banc.setState({ battle: { ...s().battle!, combatants: [...s().battle!.combatants, cheval], order: [...s().battle!.order, 'cheval'] } });
    expect(caseDeLaMontureEmportee(banc.getState, lu('h1'))).toBeDefined();
    poserSur('h1', INVISIBLE);
    expect(caseDeLaMontureEmportee(banc.getState, lu('h1'))).toBeUndefined();
  });

  it.each([[['h1'], 'h2'], [['h1', 'h2'], undefined]] as const)('le Tir rapide de l’IA passe les invisibles %j et vise %s', (invisibles, vise) => {
    const arc = { uid: 'arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, qualities: [], range: 50 } as unknown as Weapon;
    Object.assign(lu(e1), { weapons: [arc], pos: { x: 15, y: 11 }, talents: [{ talentId: 'tir-rapide', times: 1 }] });
    banc.setState({ battle: { ...s().battle!, order: [e1, ...s().battle!.order.filter((id) => id !== e1)], turn: 0 } });
    for (const id of invisibles) poserSur(id, INVISIBLE);
    runPreemptShots(banc.getState, banc.setState);
    expect(defenseEnCours(s())?.defenderId ?? s().battle!.log.find((l) => l.actorId === e1 && l.targetId)?.targetId).toBe(vise);
    // Premier de l'ordre, il ouvre aussitôt le Round : son Action, due au tir, y est déjà prise.
    expect([s().battle!.order[s().battle!.turn], s().battle!.acted]).toEqual([e1, !!vise]);
  });

  it('la Condition `hiddenFromFoes` tient l’invisible pour caché, jusqu’à ce qu’un ennemi le perce', () => {
    const cache = () => faitsDuLieu(banc.getState).duCorps(lu('h1')).hiddenFromFoes;
    expect(cache()).toBe(false);
    poserSur('h1', INVISIBLE);
    expect(cache()).toBe(true);
    poserSur(e1, PERCER);
    expect(cache()).toBe(false);
  });
});
