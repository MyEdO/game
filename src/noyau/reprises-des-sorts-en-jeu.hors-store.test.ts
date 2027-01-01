/**
 * Ce qu'un Sort change à un Test, lu à chaque porte où le Test se jette : la partie adverse d'une défense et d'une opposition,
 * la relance gratuite de l'IA et d'une attaque manquée, les deux dés des chances annoncées, l'Empoignade, le réveil, la durée
 * surincantée et la Zone jouée hors combat. LDB 43 l.204 ; VDM 27 l.177 ; VDM 45 l.187 ; VDM 57 l.125 ; LDB 41 l.64 ;
 * LDB 47 l.15, l.28, l.275 ; LDB 48 l.157, l.250 ; VDM 63 l.303 ; ADE3 47 l.57
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { SpellData } from '../data';
import { defenseModifiers } from '../engine/modificateursDAttaque';
import { type AttackResult } from '../engine/modeDeCombat';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { minutesDeCalendrier } from '../engine/clock';
import { endOfRound } from '../engine/conditions';
import { EMPTY_FLOW, type Flow } from '../engine/flowCore';
import { MANQUE_DE_TEST } from '../engine/journal.testkit';
import { armeDeTest } from '../engine/objetsDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { cibleDuTest, jeterLeDe } from '../engine/tests';
import { drFixe } from '../engine/tests.testkit';
import { plaieDAmputation } from '../engine/trauma';
import type { Combatant, Trauma } from '../engine/types';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng } from './battleRng';
import { draineCascade, draineEtapes } from './cascade.testkit';
import { codexLookupById } from './codex/registry';
import { combatReduit, heroDuDuel, MELEE } from './combatDeTest.testkit';
import { jouerLEscaladeDesTraumas } from './combat/roundHooks';
import { runCombatFlow } from './combat/triggeredTest';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { collectRoundEndPsych } from './combat/psychologie';
import { crochetDeLaFrayeur } from './combat/crochets';
import { defenseEnv } from './combat/environnement';
import { jouerLeSortLance } from './combat/imparfaite';
import { poserLeRecul } from './combat/coup';
import { fenetreDAttaque } from './fenetreDAttaque';
import type { SceneEntity } from './monde/scene';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { prisesDuRound, type BattleZone } from './monde/zones';
import { lancerLeRoundDu } from './ouvertureDuTour.testkit';
import { snapshotSave, chargerLaSave } from './persistance/save';
import { chancesDuJet } from './soldeDuJet';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { fermeturesDuFlux } from './verbesOuverts';
import type { PendingBase } from './fluxDeJet/contrat';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { rangeeOpposee, validerLeSortOppose } from './oppositionAuSort.testkit';
import { incantationPosee } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const OPPOSE = sortDeTest('oppose-de-fixture', { opposed: { characteristic: 'force-mentale' } } as Partial<SpellData>);
const surLaCible = (op: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } });
const zone = (id: string, op: object, target: object = {}) => sortDeTest(id, {
  famille: 'arcane', range: { kind: 'self' }, target: { kind: 'area', span: 'radius', metres: 6, anchor: 'caster', ...target }, effects: surLaCible(op),
} as unknown as Partial<SpellData>) as SpellData;
const BLESSE = { op: 'wounds', amount: 3, ignoreTB: true, ignoreAP: true };
const [ZONE, ZONE_SANS_LUI, ZONE_MORTELLE] = [zone('zone-a', BLESSE), zone('zone-b', BLESSE, { excludesCaster: true }), zone('zone-d', { op: 'kill' }, { excludesCaster: true })];
const durable = (id: string, unite: string) => sortDeTest(id, { famille: 'arcane', duration: { kind: 'clock', value: 1, unite }, effects: surLaCible({ op: 'charMod', characteristic: 'force', mod: 10 }) } as unknown as Partial<SpellData>) as SpellData;
const [UN_MOIS, UNE_HEURE] = [durable('un-mois', 'months'), durable('une-heure', 'hours')];
poserLesSorts(OPPOSE, ZONE, ZONE_SANS_LUI, ZONE_MORTELLE, UN_MOIS, UNE_HEURE);

let banc: Banc;
let e1: string, e2: string;
const s = () => banc.getState();
const lu = (id: string): Combatant => (s().battle?.combatants ?? s().party).find((c) => c.id === id)!;
/** Pose `op` sur `id` comme un Sort de cinq Rounds. */
const poser = (id: string, op: object, ctx: Partial<OpsCtx> = {}): void => {
  applyOps(lu(id), [op as GameOp], { idNeuf: idsDeTest, auteurId: null, catalogue: s().catalogue, label: 'sort de fixture', source: { kind: 'sort', id: 'alerte' }, defaultDurationRounds: 5, ...ctx } as OpsCtx);
};
const des = (...faces: number[]): void => poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
const enCombat = (): void => {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  [e1, e2] = combatReduit(banc, testScene(), ['h1', 'h2'].map((id) => ({ ...heroDuDuel(), id, label: id, fortune: 0 })), 2).E.map((c) => c.id);
  for (const c of s().battle!.combatants) { poserLesBlessures(c, blessuresDeBase(200, 200, c)); c.weapons = [{ ...MELEE, uid: 'epee' }]; }
  banc.setState({ lightLevel: 1 });
};
const enScene = (...ids: string[]): void => {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  banc.setState({ battle: null, mode: 'exploration', scene: testScene(), partyPos: { x: 5, y: 5 }, party: ids.map((id) => ({ ...heroDuDuel(), id, label: id, fortune: 0, wounds: { ...blessuresDeBase(20), current: 20 } }) as Combatant) });
};
beforeEach(enCombat);

describe('la partie adverse, à chaque porte où l’on s’oppose', () => {
  const somme = (id: string, contre: string) => defenseModifiers(lu(id), 'esquive', defenseEnv(s(), lu(id), lu(contre), lu(id).weapons[0]), undefined, s().catalogue).mods.reduce((n, l) => n + l.value, 0);

  it('la défense connaît l’attaquant : la cible du Sort seule vaut le bonus (LDB 43 l.204)', () => {
    const nus = [somme('h1', e1), somme('h1', e2)];
    poser('h1', { op: 'testMod', amount: 10, when: { kind: 'interlocuteur', cibleDuSort: true } }, { victime: lu(e1) });
    expect([somme('h1', e1) - nus[0], somme('h1', e2) - nus[1]]).toEqual([10, 0]);
  });

  it('l’opposition à un Sort connaît son lanceur', () => {
    const cible = (lanceur: string) => {
      banc.setState({ pendingCascade: null });
      validerLeSortOppose(banc, lanceur, 'h1', { cast: true, roll: 30, target: 70, sl: drFixe(3), isCritical: false, isFumble: false }, OPPOSE.id);
      return rangeeOpposee(s(), 'h1').target;
    };
    const nus = [cible(e1), cible(e2)];
    poser('h1', { op: 'testMod', amount: 10, when: { kind: 'interlocuteur', cibleDuSort: true } }, { victime: lu(e1) });
    expect([cible(e1) - nus[0], cible(e2) - nus[1]]).toEqual([10, 0]);
  });

  it.each([['charme', 10], ['intimidation', 10], ['intuition', 0]])('résister à %s d’un autre : %i au bonus d’influence (VDM 27 l.177)', (skill, attendu) => {
    const cible = (op?: object) => {
      enCombat();
      if (op) poser('h1', op);
      runCombatFlow({ get: banc.getState, set: banc.setState, target: lu('h1'), caster: lu(e1), label: 'fixture' } as never, {
        kind: 'test', test: { skill: { id: 'calme' }, difficulty: 'intermediaire', stake: { authored: 'résister' }, opposed: { attacker: 'sociabilite', attackerSkill: { id: skill } } }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW,
      } as never);
      const c = s().pendingCascade!;
      return c.participants[c.cursor].target!;
    };
    expect(cible({ op: 'testMod', amount: 10, contexte: 'influence' }) - cible()).toBe(attendu);
  });
});

describe('la relance gratuite qui se joue d’elle-même', () => {
  const RELANCE = { op: 'freeReroll', cadence: 'round' };
  const jeter = (id: string, de: number) => jeterLeDe({ porteur: id, teste: { characteristic: 'force-mentale' } }, de, cibleDuTest(40), undefined, undefined, s().catalogue).roll;

  it('l’IA relance l’échec, jamais la réussite, une fois par Round ; le héros garde la sienne', () => {
    poser(e1, RELANCE);
    poser('h1', RELANCE);
    des(10, 11);
    expect(jeter(e1, 12)).toBe(12);
    expect([jeter(e1, 95), jeter(e1, 95)]).toEqual([10, 95]);
    expect(jeter('h1', 95)).toBe(95);
  });

  it('la prochaine s’éteint une fois jouée ; celle qui coûte ne se joue pas', () => {
    poser(e1, { op: 'freeReroll' });
    des(10);
    expect([jeter(e1, 95), lu(e1).activeEffects ?? []]).toEqual([10, []]);
    poser(e1, { ...RELANCE, cout: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: 2 }] } } });
    des(10);
    expect(jeter(e1, 95)).toBe(95);
  });
});

describe('ce que le Round rend et ce qu’il fait tester', () => {
  const finirLeRound = (): void => {
    const depart = s().battle!.round;
    for (let i = 0; i < 12 && s().battle!.round === depart; i++) { s().terminerLeTour(); draineEtapes(banc.getState); }
    lancerLeRoundDu(banc);
    draineEtapes(banc.getState);
    expect(s().battle!.round).toBe(depart + 1);
  };

  it('la relance par Round, jouée, revient au Round suivant et non avant', () => {
    poser(e1, { op: 'freeReroll', cadence: 'round' });
    const jeter = () => { des(10); return jeterLeDe({ porteur: e1, teste: { characteristic: 'force-mentale' } }, 95, cibleDuTest(40), undefined, undefined, s().catalogue).roll; };
    expect([jeter(), jeter()]).toEqual([10, 95]);
    finirLeRound();
    expect([jeter(), jeter()]).toEqual([10, 95]);
  });

  it('la Peur qu’un Sort cause de son lanceur se teste à la fin du Round, son DR gardé pour le suivant, et se tait sous la stase (VDM 63 l.303)', () => {
    const dues = () => collectRoundEndPsych(banc.getState, lu('h1'), s().battle!.round).map((d) => [d.kind, d.sourceId, d.indice, d.prevDR]);
    expect(dues()).toEqual([]);
    poser('h1', { op: 'beginPsych', psychType: { id: 'peur' }, indice: 9, source: 'caster' }, { ...crochetDeLaFrayeur(banc.getState, banc.setState), auteurId: e1 });
    expect(dues()).toEqual([['peur', e1, 9, 0]]);
    poserBattleRng(deDeLaPartie(desEnSuite([20], { boucle: true })));
    finirLeRound();
    expect(dues()[0][3]).toBeGreaterThan(0);
    poser('h1', { op: 'tempsSuspendu' });
    expect(dues()).toEqual([]);
  });
});

describe('sous le temps suspendu (ADE3 47 l.57)', () => {
  const stase = (id: string): void => poser(id, { op: 'tempsSuspendu' }, { source: { kind: 'sort', id: 'carreau' } } as Partial<OpsCtx>);

  it('la Zone n’a pas de prise au Round', () => {
    const z: BattleZone = { label: 'zone de fixture', tiles: ['h1', 'h2'].map((id) => lu(id).pos!), duration: { scale: 'permanent' }, casterId: e1, perRound: surLaCible(BLESSE) as unknown as Flow };
    const pris = () => prisesDuRound(z, s().battle!.combatants, s().scene, s().catalogue).map((p) => p.cible.id);
    expect(pris()).toEqual(['h1', 'h2']);
    stase('h1');
    expect(pris()).toEqual(['h2']);
  });

  it('la plaie ne s’aggrave pas', () => {
    const doigts = (id: string) => {
      lu(id).traumas = [{ ...plaieDAmputation('brasD', s().catalogue), uid: `plaie-${id}`, awaitingMedicalAid: true, perRound: { versTraumaId: 'doigt-ampute' } } as Trauma];
      if (id === 'h1') stase(id);
      jouerLEscaladeDesTraumas(banc.getState, banc.setState, lu(id));
      return lu(id).traumas!.length;
    };
    expect([doigts('h1'), doigts('h2')]).toEqual([1, 2]);
  });

  it('la réserve de Chance commune garde ses Rounds, et les perd hors de la stase', () => {
    const reste = (id: string) => {
      const d = lu(id).activeEffects!.find((e) => e.passive?.some((p) => p.op === 'reserveDeChance'))!.duration;
      return d.scale === 'rounds' ? d.left : null;
    };
    for (const id of ['h1', 'h2']) poser(id, { op: 'reserveDeChance', partage: 'commune' }, { sourceSpell: { spellId: 'alerte', casterId: 'h1' } as never });
    stase('h1');
    for (const id of ['h1', 'h2']) endOfRound(lu(id), idsDeTest, undefined, s().catalogue, s().gameTime);
    expect([reste('h1'), reste('h2')]).toEqual([5, 4]);
  });
});

describe('l’attaque du joueur', () => {
  const RELANCE_D_ATTAQUE = { op: 'freeReroll', cadence: 'round', attaque: true, surEchecSeulement: true };
  const attaquer = (...faces: number[]) => {
    banc.setState({ ...attaquePosee({ attackerId: 'h1', targetId: e1, location: null, result: null }) });
    des(...faces);
    lancerLAttaque(s());
  };
  const relance = () => fermeturesDuFlux(s(), 'cascade', idDeLAttaque(s())).relancer;

  it('la relance d’attaque s’offre sur le coup manqué, et sur lui seul', () => {
    attaquer(99, 1);
    expect(relance()).toBe('sansChance');
    enCombat();
    poser('h1', RELANCE_D_ATTAQUE);
    attaquer(99, 1);
    expect(relance()).toBeNull();
    s().jetRelancer('cascade', idDeLAttaque(s()));
    expect(relance()).not.toBeNull();
    enCombat();
    poser('h1', RELANCE_D_ATTAQUE);
    attaquer(1, 99);
    expect([attaqueEnCours(s())!.result!.hit, relance()]).toEqual([true, 'jetReussi']);
  });

  const montres = () => { const j = fenetreDAttaque(s())!.jet!; return 'd' in j ? [j.d.roll, j.d.deEcarte] : null; };

  it.each([[20, 90], [90, 20]])('jetée %i puis %i sous `deuxJets`, elle garde le plus haut dé et porte l’autre (VDM 45 l.187)', (premier, second) => {
    poser('h1', { op: 'deuxJets', skills: [{ id: 'corps-a-corps' }] });
    attaquer(premier, second);
    expect(montres()).toEqual([90, 20]);
  });

  it('jetée sans `deuxJets`, elle n’en porte aucun', () => {
    attaquer(20, 90);
    expect(montres()).toEqual([20, undefined]);
  });

  it('un bonus au choix joué sur une attaque annulée reste à son porteur (PDTC 27 l.363)', () => {
    poser('h1', { op: 'testMod', amount: 20, characteristic: 'capacite-de-combat', usage: 'auChoix' });
    banc.setState({ ...attaquePosee({ attackerId: 'h1', targetId: e1, location: null, result: null }) });
    s().jetJouerLeModificateur('cascade', idDeLAttaque(s()));
    expect((attaqueEnCours(s()) as PendingBase).modificateurJoue).toBeDefined();
    s().jetAnnuler('cascade');
    expect([attaqueEnCours(s()), lu('h1').activeEffects?.length]).toEqual([null, 1]);
  });

  it('l’Empoignade ne rate plus, la fenêtre l’annonce, une autre attaque ne le dit pas (VDM 57 l.125)', () => {
    poser('h1', { op: 'issueDuTest', attaque: 'empoignade', plancher: 0 });
    const issues = () => { const j = fenetreDAttaque(s())!.jet!; return ('pending' in j ? j.pending.sources ?? [] : []).filter((x) => x.sens === 'issue').length; };
    const ouvrir = (grapple: boolean) => banc.setState({ ...attaquePosee({ attackerId: 'h1', targetId: e1, location: null, result: null, ...(grapple ? { grapple } : {}) }) });
    ouvrir(false);
    expect(issues()).toBe(0);
    ouvrir(true);
    expect(issues()).toBe(1);
    const dr = (grapple: boolean) => { ouvrir(grapple); des(99, 99); lancerLAttaque(s()); return attaqueEnCours(s())!.result!.attackerDetail!.sl; };
    expect(dr(false)).toBeLessThan(0);
    expect(dr(true)).toBe(0);
  });
});

describe('les chances annoncées comptent les deux dés (VDM 45 l.187)', () => {
  it('une chance sur deux devient une sur quatre, sous la portée du Sort', () => {
    enScene('h1');
    const chances = (skill: string) => chancesDuJet(s(), { porteur: 'h1', teste: { skill: { id: skill } } }, cibleDuTest(50));
    expect(chances('escalade')).toBeCloseTo(0.5);
    poser('h1', { op: 'deuxJets', skills: [{ id: 'escalade' }] });
    expect([chances('escalade'), chances('ragot')]).toEqual([expect.closeTo(0.25), expect.closeTo(0.5)]);
  });
});

describe('la réserve de Chance commune (LDB 48 l.157)', () => {
  const lier = (): void => {
    lu('h1').fortune = 1; lu('h2').fortune = 2;
    for (const id of ['h1', 'h2']) poser(id, { op: 'reserveDeChance', partage: 'commune' }, { sourceSpell: { spellId: 'alerte', casterId: 'h1' } as never });
    banc.setState({ battle: { ...s().battle!, turn: s().battle!.order.indexOf('h1') } });
  };
  const chance = () => (zonesDeLEtat(s())['combat.actif'][0] as unknown as { reserves: { id: string; valeur: string; detail?: string }[] }).reserves.find((r) => r.id === 'reserve/fortune')!;

  it('l’actif la montre à côté de la sienne', () => {
    expect(chance().detail ?? null).toBeNull();
    lier();
    expect([chance().valeur, chance().detail]).toEqual(['1', '3 avec la réserve commune']);
  });

  it('en combat, elle survit à la sauvegarde', () => {
    lier();
    const relus = chargerLaSave(JSON.parse(JSON.stringify(snapshotSave(s(), 'x'))), s().catalogue).etat.battle!.combatants;
    expect(relus.filter((c) => c.activeEffects?.some((e) => e.passive?.some((p) => (p as { op: string }).op === 'reserveDeChance') || JSON.stringify(e).includes('commune'))).map((c) => c.id)).toEqual(['h1', 'h2']);
  });
});

describe('ce qui réveille en jeu (LDB 47 l.275)', () => {
  const EN_SURSAUT = { trigger: 'onStartled', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'removeCondition', id: { id: 'inconscient' }, value: 1 }] } } };
  const pousser = () => { poserLeRecul(banc.getState, banc.setState, lu('h1'), { dest: { x: 9, y: 10 }, chemin: [{ x: 9, y: 10 }] }); };
  const tirer = (arme: string) => () => applyAttackResult(banc.getState, banc.setState, lu(e1), lu('h2'), armeDeTest(arme),
    { hit: false, attackerRoll: 80, netSL: 0, damage: 0, woundsLost: 0, critical: false, advantageTo: null, defenderDefeated: false, issue: MANQUE_DE_TEST } as AttackResult, { suite: { passe: PASSE } });

  it.each([['être poussé', pousser, false], ['un tir de poudre voisin', tirer('pistolet'), false], ['un tir d’arc voisin', tirer('arc'), true]])('%s', (_, deranger, dortEncore) => {
    applyOps(lu('h1'), [{ op: 'condition', id: { id: 'inconscient' }, carried: true }, { op: 'effetsDeclenches', effects: [EN_SURSAUT] }] as GameOp[],
      { auteurId: null, idNeuf: idsDeTest, defaultDurationRounds: 3, source: { kind: 'sort', id: 'sommeil-de-fixture' }, label: 'Sommeil', catalogue: s().catalogue });
    expect(lu('h1').conditions.some((c) => c.id === 'inconscient')).toBe(true);
    deranger();
    expect(lu('h1').conditions.some((c) => c.id === 'inconscient')).toBe(dortEncore);
  });
});

const REUSSI = { cast: true, roll: 42, target: 80, sl: drFixe(0), isCritical: false, isFumble: false, niRequired: 0 } as CastResult;

describe('la Durée surincantée se répète dans son unité (LDB 47 l.15)', () => {
  const duree = (sort: SpellData, pas: number): number => {
    enScene('h1');
    const depart = s().gameTime;
    applyCast(banc.getState, banc.setState, PASSE, lu('h1'), [lu('h1')], sort, REUSSI, false, undefined, { durationMult: 1 + pas, overcastDurationSteps: pas });
    const d = lu('h1').activeEffects![0].duration;
    if (d.scale !== 'clock') throw new Error('une échéance d’horloge est attendue');
    return d.until - depart;
  };

  it('deux mois finissent au même jour du deuxième mois, pas à deux fois les minutes du premier', () => {
    enScene('h1');
    const depart = s().gameTime, cat = catalogueDuProcessus();
    const mois = [1, 2, 3].map((n) => minutesDeCalendrier(depart, 'months', n, cat));
    expect(mois[2], 'prémisse : les mois n’ont pas tous la même longueur').not.toBe(3 * mois[0]);
    expect([0, 1, 2].map((pas) => duree(UN_MOIS, pas))).toEqual(mois);
    expect(duree(UNE_HEURE, 2)).toBe(180);
  });
});

describe('un Sort de Zone joué hors combat atteint ceux que la Zone couvre (LDB 47 l.28)', () => {
  const perdues = () => s().party.map((c) => c.wounds.max - c.wounds.current);

  it('incanté, il touche chaque membre du groupe ; `excludesCaster` épargne le lanceur', () => {
    for (const [f, attendu] of [[ZONE, [3, 3, 3]], [ZONE_SANS_LUI, [0, 3, 3]]] as const) {
      enScene('h1', 'h2', 'h3');
      banc.setState({ ...incantationPosee({ casterId: 'h1', targetId: 'h1', spellId: f.id, missile: false, result: REUSSI }) });
      s().jetValider('cascade');
      draineCascade(banc.getState, 10);
      expect(perdues(), f.id).toEqual(attendu);
    }
  });

  it('incanté, il touche la personne de la scène que la Zone couvre, dont la fiche se garde, et épargne celle qui est loin', () => {
    enScene('h1', 'h2');
    const pnj = (id: string, x: number) => ({ id, kind: 'personnage', creature: { id: 'humain' }, pos: { x, y: 5 } }) as unknown as SceneEntity;
    banc.setState({ scene: { ...s().scene!, metresPerTile: 2, entities: [pnj('pres', 7), pnj('loin', 11)] } });
    banc.setState({ ...incantationPosee({ casterId: 'h1', targetId: 'h1', spellId: ZONE.id, missile: false, result: REUSSI }) });
    s().jetValider('cascade');
    draineCascade(banc.getState, 10);
    const perduesDe = (id: string) => { const { wounds } = ficheDuPnjDeScene(s(), id, null)!; return wounds.max - wounds.current; };
    expect([perdues(), perduesDe('pres'), perduesDe('loin'), s().pnjsHeberges]).toEqual([[3, 3], 3, 0, []]);
  });

  it('garanti par la scène, il touche les mêmes, et tue', () => {
    enScene('h1', 'h2', 'h3');
    jouerLeSortLance(banc.getState, banc.setState, lu('h1'), lu('h1'), ZONE, 0);
    expect(perdues()).toEqual([3, 3, 3]);
    for (const c of s().party) c.fate = 0;
    jouerLeSortLance(banc.getState, banc.setState, lu('h1'), lu('h1'), ZONE_MORTELLE, 0);
    draineCascade(banc.getState, 10);
    expect(s().party.map((c) => !!c.dead)).toEqual([false, true, true]);
  });
});

describe('la fiche du Compendium', () => {
  it('dit ce que subissent les autres cibles de la Zone, et le tait des autres Sorts (LDB 48 l.250)', () => {
    const TITRE = 'Autres cibles de la Zone';
    const dit = (id: string) => { const f = codexLookupById('spells', id)!; return [f.meta?.find((m) => m.label === TITRE)?.value ?? null, !!f.sections?.some((x) => x.title === TITRE)]; };
    expect(dit('grands-feux-d-u-zhul')).toEqual([expect.stringMatching(/^Dégâts 5 \+ DR \+ BFM/), true]);
    expect(dit('carreau')).toEqual([null, false]);
  });
});
