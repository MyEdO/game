/**
 * La sévérité d'une Blessure critique tirée deux fois passe par la porte de garde (`gardeDeDeuxJets`) : au choix du
 * porteur (Frappe blessante variante AA) ou de l'invocateur (Bénédiction de Sauvagerie), imposée au plus bas (Inoffensive
 * 5e), un seul jet quand les deux se cumulent. LDB 41 l.170 ; CRB 066 l.175 ; AA 86 l.57 ; CRB 086 l.304 ; CRB 024 l.54 ;
 * #6968 ; #6091
 *
 * Talent et qualité DÉCLARÉS par la suite ; la fidélité des entrées du catalogue se sonde au rendu.
 */
import { describe, it, expect, afterEach } from 'vitest';
import { ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { draineEtapes, draineEtLit } from './cascade.testkit';
import { battleRng, poserBattleRng } from './battleRng';
import { deDeLaPartie, desEnSuite } from '../engine/dice.testkit';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { jeuDeCritique, resolveCritique } from '../engine/critical';
import { applyOps } from '../engine/ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { DEUX_JETS, type TableSpec } from './etapesATable';
import { stepDetail } from './libellesDeJet';
import { t } from '../i18n';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import type { BattleState } from './etatDeBataille';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Combatant, HitLocation, Weapon } from '../engine/types';
import { opsDuSort } from '../engine/spellspec';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { emptyScene } from './monde/sceneNeuve';
import { naitreLaTouche } from '../engine/modeDeCombat';

const AU_CHOIX = 'talent-critique-au-choix-de-fixture';
const AU_PLUS_BAS = 'qualite-critique-au-plus-bas-de-fixture';
const INVERSIBLE = 'de-blessure-grave';
const livre = {
  'talents.json': [{ id: AU_CHOIX, type: 'talents', label: AU_CHOIX, max: null, specs: [], desc: 'Talent de fixture.', source: sourceDuCoeur('5e'), combat: { deuxJets: ['critique'] } }],
  'qualities.json': [{
    id: AU_PLUS_BAS, type: 'qualities', label: AU_PLUS_BAS, polarite: 'defaut', subType: 'arme', desc: 'Qualité de fixture.', source: sourceDuCoeur('4e'),
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), capabilities: { critiqueAuPlusBas: true } }],
  }],
} as never; // ids de fixture hors de l'index des ids (`catalogueAvec`)
const CAT_5E = catalogueAvec(livre, { regles: SANS_DEROUTE, coeur: '5e' });
const CAT_4E = catalogueAvec(livre, { regles: SANS_DEROUTE, coeur: '4e' });
const CAT_AA = catalogueAvec(livre, { regles: { ...SANS_DEROUTE, 'combat-aa-blessures': 'aa' }, coeur: '5e' });

const rngAvant = battleRng();
afterEach(() => poserBattleRng(rngAvant));

const arme = (qualites: string[]): Weapon =>
  ({ uid: 'lame', label: 'Lame', type: 'melee', damage: { plusBF: true, flat: 0 }, qualities: qualites.map((id) => ({ id })), hands: 1 }) as Weapon;

/** Une touche critique au Corps, Localisation figée. */
const coupCritique: AttackResult = naitreLaTouche({
  attackerRoll: 44, netSL: 4, location: 'corps', damage: 6, woundsLost: 2,
  critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'corps');

/** La Bénédiction que porte l'attaquant : son op au cœur du catalogue, son `invocateur` en jeu ou non. */
interface Benit { invocateur?: string; absent?: true }

const SAUVAGERIE = 'benediction-de-sauvagerie';
const opsDeSauvagerie = (cat: Catalogue): GameOp[] => opsDuSort(entreeDe('spells', SAUVAGERIE, cat)!);

/** Le héros `a` (ses `talents`) frappe la cible sans armure `c` de l'arme `qualites`, sous les d100 `faces` puis 50. */
function frapper(cat: Catalogue, opts: { talents?: string[]; qualites?: string[]; benit?: Benit; lieu?: HitLocation; pb?: number }, faces: readonly number[]): Banc {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const a = combattantDeTest({ id: 'a', camp: 'groupe', pos: { x: 1, y: 1 }, talents: (opts.talents ?? []).map((talentId) => ({ id: talentId, times: 1 })) });
  const c = combattantDeTest({ id: 'c', camp: 'ennemis', pos: { x: 2, y: 1 } });
  if (opts.pb !== undefined) poserLesBlessures(c, { ...c.wounds, current: opts.pb });
  const { invocateur = a.id, absent } = opts.benit ?? {};
  const pretre = combattantDeTest({ id: invocateur, camp: 'groupe', pos: { x: 1, y: 3 } });
  const enJeu = invocateur === a.id || absent ? [a, c] : [a, c, pretre];
  if (opts.benit) applyOps(a, opsDeSauvagerie(cat), {
    auteurId: invocateur, idNeuf: idsDeTest, caster: pretre, label: 'Bénédiction', defaultDurationRounds: 6, catalogue: cat,
    source: { kind: 'priere', id: SAUVAGERIE, lancer: { parId: invocateur, dr: 1 } },
  });
  const battle = {
    combatants: enJeu, order: enJeu.map((x) => x.id), baseOrder: enJeu.map((x) => x.id), turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test', 20, 15, cat), party: enJeu.filter((x) => x.camp === 'groupe'), pendingCascade: null, suspendedCascades: [] });
  poserBattleRng(deDeLaPartie(desEnSuite(faces, { ensuite: 50 })));
  applyAttackResult(banc.getState, banc.setState, a as Combatant, c as Combatant, arme(opts.qualites ?? []), { ...coupCritique, ...(opts.lieu ? { location: opts.lieu, critLocation: opts.lieu } : {}) }, { suite: { passe: PASSE } });
  return banc;
}

const etapes = (banc: Banc) => banc.getState().pendingCascade?.participants ?? [];
const genres = (banc: Banc) => etapes(banc).map((e) => e.kind);

describe('Sévérité au choix du porteur : une étape de garde, le meilleur par défaut (LDB 41 l.170 ; AA 86 l.57)', () => {
  it('le talent `deuxJets: [critique]` : deux jets tirés par la porte, offerts à l’attaquant, le plus haut par défaut, rien de tranché', () => {
    const banc = frapper(CAT_5E, { talents: [AU_CHOIX] }, [30, 70]);
    const [garde] = etapes(banc);
    expect({ genre: garde.kind, porteur: garde.actorId, jets: garde.deuxJets?.jets.map((j) => j.roll), options: garde.options?.map((o) => o.key), defaut: garde.defaultChoice, tranche: garde.chosen })
      .toEqual({ genre: DEUX_JETS, porteur: 'a', jets: [30, 70], options: ['0', '1'], defaut: '1', tranche: undefined });
  });

  it('deux jets de même issue ne demandent rien : la garde naît tranchée', () => {
    const [garde] = etapes(frapper(CAT_5E, { talents: [AU_CHOIX] }, [70, 70]));
    expect([garde.kind, garde.deuxJets?.jets.map((j) => j.roll), garde.chosen]).toEqual([DEUX_JETS, [70, 70], '0']);
  });

  it('l’attaquant qui garde le plus bas : l’étape de Blessure critique arrive tirée à ce jet', () => {
    const banc = frapper(CAT_5E, { talents: [AU_CHOIX] }, [30, 70]);
    const jouees = draineEtapes(banc.getState, 50, undefined, (e) => (e.kind === DEUX_JETS ? '0' : undefined));
    expect(jouees.slice(0, 2).map((e) => [e.kind, e.table?.result?.roll])).toEqual([[DEUX_JETS, undefined], ['deviation', 30]]);
  });

  it.each([['4e', CAT_4E], ['5e', CAT_5E]] as const)('cœur %s : la Bénédiction de Sauvagerie double la sévérité au choix de l’invocateur, pas du béni', (_coeur, cat) => {
    const [garde] = etapes(frapper(cat, { benit: { invocateur: 'pretre' } }, [30, 70]));
    expect({ genre: garde.kind, porteur: garde.actorId, jets: garde.deuxJets?.jets.map((j) => j.roll), defaut: garde.defaultChoice, tranche: garde.chosen })
      .toEqual({ genre: DEUX_JETS, porteur: 'pretre', jets: [30, 70], defaut: '1', tranche: undefined });
  });

  it('l’invocateur sorti du jeu : le béni choisit ; le talent du béni passe avant l’invocateur (AA 86 l.57)', () => {
    expect(etapes(frapper(CAT_5E, { benit: { invocateur: 'pretre', absent: true } }, [30, 70]))[0]).toMatchObject({ kind: DEUX_JETS, actorId: 'a' });
    expect(etapes(frapper(CAT_5E, { talents: [AU_CHOIX], benit: { invocateur: 'pretre' } }, [30, 70]))[0]).toMatchObject({ kind: DEUX_JETS, actorId: 'a' });
  });
});

describe('Ce que dure la Sauvagerie : la seule prochaine Blessure critique en 5e, toutes en 4e (CRB 066 l.175 ; LDB 41 l.170)', () => {
  const encore = (banc: Banc): string[] => {
    draineEtapes(banc.getState, 50);
    const [a, c] = ['a', 'c'].map((id) => banc.getState().battle!.combatants.find((x) => x.id === id)!);
    applyAttackResult(banc.getState, banc.setState, a, c, arme([]), { ...coupCritique }, { suite: { passe: PASSE } });
    return genres(banc);
  };
  it.each([['5e', CAT_5E, ['deviation']], ['4e', CAT_4E, [DEUX_JETS]]] as const)('cœur %s : le coup critique suivant ouvre %o', (_coeur, cat, suivant) => {
    const banc = frapper(cat, { benit: {} }, [10, 20]);
    expect(genres(banc)).toEqual([DEUX_JETS]);
    expect(encore(banc)).toEqual(suivant);
  });

  it.each([['5e', CAT_5E, [DEUX_JETS, 'deviation']], ['4e', CAT_4E, [DEUX_JETS, DEUX_JETS]]] as const)('cœur %s : deux touches critiques du même tir, ouvertes ensemble, ouvrent %o', (_coeur, cat, ouvertes) => {
    const banc = frapper(cat, { benit: {} }, [10, 20, 10, 20]);
    const [a, c] = ['a', 'c'].map((id) => banc.getState().battle!.combatants.find((x) => x.id === id)!);
    applyAttackResult(banc.getState, banc.setState, a, c, arme([]), { ...coupCritique }, { suite: { passe: PASSE } });
    expect(genres(banc)).toEqual(ouvertes);
  });

  it.each([['5e', CAT_5E, 1], ['4e', CAT_4E, 2]] as const)('cœur %s : le coup qui inflige deux Blessures critiques en double %i (LDB 18 l.17)', (_coeur, cat, doublees) => {
    const banc = frapper(cat, { benit: {}, pb: 1 }, [10, 20, 10, 20]);
    const gardes = draineEtapes(banc.getState, 50).filter((e) => e.kind === DEUX_JETS).length;
    const subies = banc.getState().battle!.combatants.find((x) => x.id === 'c')!.critEntriesSuffered?.length;
    expect({ gardes, subies }).toEqual({ gardes: doublees, subies: 2 });
  });
});

describe('Sévérité imposée au plus bas : Inoffensive sous le cœur 5e (CRB 086 l.304)', () => {
  it('l’étape de garde naît tranchée au plus bas, ses deux dés au journal, l’étape de Blessure critique tirée au plus bas', () => {
    const banc = frapper(CAT_5E, { qualites: [AU_PLUS_BAS] }, [70, 30]);
    const [garde] = etapes(banc);
    expect({ genre: garde.kind, jets: garde.deuxJets?.jets.map((j) => j.roll), tranche: garde.chosen }).toEqual({ genre: DEUX_JETS, jets: [70, 30], tranche: '1' });
    const lus = draineEtLit(banc.getState, (e) => (e.sorte === 'de' ? `${e.libelle} = ${e.roll}` : ''));
    const libelle = (cle: 'step.jetGarde' | 'step.jetEcarte') => stepDetail(garde.deuxJets!.etape.label, t(cle));
    expect([...new Set(lus.filter((l) => l.includes(t('step.jetGarde')) || l.includes(t('step.jetEcarte'))))])
      .toEqual([`${libelle('step.jetEcarte')} = 70`, `${libelle('step.jetGarde')} = 30`]);
    const jouees = draineEtapes(frapper(CAT_5E, { qualites: [AU_PLUS_BAS] }, [70, 30]).getState, 50);
    expect(jouees.slice(0, 2).map((e) => [e.kind, e.table?.result?.roll])).toEqual([[DEUX_JETS, undefined], ['deviation', 30]]);
  });

  it('la même qualité sous le cœur 4e : un seul jet, sans garde', () => {
    expect(genres(frapper(CAT_4E, { qualites: [AU_PLUS_BAS] }, [70, 30]))).toEqual(['deviation']);
  });

  it('au choix et au plus bas se cumulent : ils s’annulent, un seul jet (CRB 024 l.54)', () => {
    expect(genres(frapper(CAT_5E, { talents: [AU_CHOIX], qualites: [AU_PLUS_BAS] }, [70, 30]))).toEqual(['deviation']);
  });
});

describe('Sous les Blessures d’Aux Armes, la sévérité doublée passe aussi par la porte (AA 41 l.5 ; LDB 41 l.170)', () => {
  it('le porteur au choix : l’étape de garde double la table du cœur ; sans lui, l’étape de Blessure critique sans étape de garde', () => {
    const [garde] = etapes(frapper(CAT_AA, { talents: [AU_CHOIX] }, [30, 70]));
    const [duCoeur] = etapes(frapper(CAT_5E, { talents: [AU_CHOIX] }, [30, 70]));
    expect({ genre: garde.kind, table: (garde.deuxJets?.etape as TableSpec | undefined)?.table.tableId, jets: garde.deuxJets?.jets.map((j) => j.roll) })
      .toEqual({ genre: DEUX_JETS, table: (duCoeur.deuxJets?.etape as TableSpec | undefined)?.table.tableId, jets: [30, 70] });
    expect(genres(frapper(CAT_AA, {}, [30, 70]))).toEqual(['deviation']);
  });
});

describe('Sévérité inversible : le jet ou ses chiffres inversés, au choix du porteur (ADE II 21 l.246)', () => {
  it.each([['4e', CAT_4E, [28, 82], '1'], ['5e', CAT_5E, [28, 82], '1'], ['4e', CAT_4E, [71, 17], '0']] as const)('cœur %s : un seul dé, le plus haut par défaut', (_coeur, cat, jets, defaut) => {
    const [garde] = etapes(frapper(cat, { qualites: [INVERSIBLE] }, [jets[0], 50]));
    expect({ genre: garde.kind, porteur: garde.actorId, jets: garde.deuxJets?.jets.map((j) => j.roll), defaut: garde.defaultChoice, tranche: garde.chosen })
      .toEqual({ genre: DEUX_JETS, porteur: 'a', jets: [...jets], defaut, tranche: undefined });
  });
  it('avec une arme au plus bas, les deux s’annulent : un seul jet (CRB 024 l.54)', () => {
    expect(genres(frapper(CAT_5E, { qualites: [INVERSIBLE, AU_PLUS_BAS] }, [28]))).not.toContain(DEUX_JETS);
  });
});

describe('Massue brise-tibias : +20 au Tableau des Critiques sur les jambes (ADE II 21 l.147)', () => {
  const total = (banc: Banc) => draineEtapes(banc.getState, 50).find((e) => e.kind === 'deviation')?.table?.result?.die;
  const subie = (cat: Catalogue, opts: Parameters<typeof frapper>[1]) => {
    const banc = frapper(cat, opts, [45]);
    draineEtapes(banc.getState, 50);
    return banc.getState().battle!.combatants.find((c) => c.id === 'c')!.critEntriesSuffered;
  };
  const rangeeDe = (cat: Catalogue, jet: number, lieu: HitLocation) => {
    const cible = combattantDeTest({ id: 'c', camp: 'ennemis' });
    return resolveCritique(jeuDeCritique(false, cat), cible, lieu, { forcedRoll: jet }, cat).critique.rangee.id;
  };
  it('le jet de la jambe prend 20 de plus, celui du corps rien', () => {
    expect(total(frapper(CAT_4E, { qualites: ['brise-tibias'], lieu: 'jambeG' }, [45]))).toBe(65);
    expect(total(frapper(CAT_4E, { qualites: ['brise-tibias'], lieu: 'corps' }, [45]))).toBe(45);
    expect(total(frapper(CAT_4E, { lieu: 'jambeG' }, [45]))).toBe(45);
  });
  it.each([['4e', CAT_4E], ['5e', CAT_5E]])('cœur %s : la Blessure subie est celle de la rangée 65', (_coeur, cat) => {
    expect(rangeeDe(cat, 65, 'jambeG')).not.toBe(rangeeDe(cat, 45, 'jambeG'));
    expect(subie(cat, { qualites: ['brise-tibias'], lieu: 'jambeG' })).toEqual([rangeeDe(cat, 65, 'jambeG')]);
  });
  it('la Blessure critique sans touche, à la jambe tirée, la prend aussi', () => {
    const banc = frapper(CAT_4E, {}, [50]);
    draineEtapes(banc.getState, 50);
    const [a, c] = ['a', 'c'].map((id) => banc.getState().battle!.combatants.find((x) => x.id === id)!);
    c.critEntriesSuffered = [];
    poserBattleRng(deDeLaPartie(desEnSuite([95, 45], { ensuite: 50 })));
    applyCoupCritiqueSec(banc.getState, banc.setState, c, 44, 'double', { attackerId: 'a', weapon: 'Lame', weaponObj: arme(['brise-tibias']) }, [], a, structuredClone(c));
    draineEtapes(banc.getState);
    expect(banc.getState().battle!.combatants.find((x) => x.id === 'c')!.critEntriesSuffered).toEqual([rangeeDe(CAT_4E, 65, 'jambeD')]);
  });
});
