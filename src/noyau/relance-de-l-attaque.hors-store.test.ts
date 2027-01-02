/**
 * L'attaque re-dérivée (relance, forçage, inversion) reste l'échange visé, dont se lit qui elle frappe ; la lire ne tire
 * aucun dé. LDB 17 l.23, l.68 ; LDB 12 l.40 ; LDB 14 l.104, l.114 ; LDB 23 l.207 ; #4883, #7853
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { bouclierDeFixture, QUALITE_SHIELD_FX } from '../engine/bouclierDuCrb.testkit';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { elanDe } from '../engine/elan';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Combatant, Weapon } from '../engine/types';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { JEU_DE_TEST_5E, ouvrirLeBanc } from './banc.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { fenetreDAttaque } from './fenetreDAttaque';
import { battleRng } from './battleRng';
import { imposerLesD100 } from './battleRng.testkit';
import { bus, EVT, type TestJete } from './bus';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { MELEE, poser } from './combatDeTest.testkit';
import { doAttack } from './combat/porterLeCoup';
import { openAttackCascade } from './combat/attaque';
import { victimeEnVue } from './combat/resolution';
import { fermerLeSiege } from './sieges';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { FLOWS } from './rollFlowSpecs';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';

const ARC: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, uid: 'arme', qualities: [] };
const EPEE: Weapon = { ...MELEE, uid: 'arme' };
const ECART = 'ecart-de-fixture';
const VOLEE = 'volee-de-fixture';
const CAT_5E = catalogueAvec({
  'qualities.json': [QUALITE_SHIELD_FX, { ...qualiteDeFixture(VOLEE, {}), subType: 'arme', capabilities: { volee: { count: { n: 1, sides: 10 }, radiusM: 20 } } }],
  'talents.json': [{ id: ECART, type: 'talents', label: ECART, max: { fixed: 1 }, specs: [], source: { book: 'core-rulebook-5e', page: 126 }, combat: { esquiveDegage: { metres: 2 } } }],
} as never, JEU_DE_TEST_5E.composition);
const ISSUES = 'issues-de-fixture';
const MARQUES = { 'echec:nul': 'sonne', 'echec:autre': 'aveugle', 'reussite:nul': 'assourdi', 'reussite:autre': 'empoisonne' } as const;
const marque = (issue: 'echec' | 'reussite') => {
  const poser = (id: string) => ({ kind: 'effet', effet: { type: 'ops', ops: [{ op: 'condition', id: { id } }] } });
  return { trigger: issue === 'echec' ? 'onOwnTestFailed' : 'onOwnTestPassed', on: 'soi', flow: { kind: 'si', condition: { kind: 'slThreshold', op: '==', value: 0 }, alors: poser(MARQUES[`${issue}:nul`]), sinon: poser(MARQUES[`${issue}:autre`]) } };
};
/** Un Talent qui marque son porteur d'un État par issue de son Test, à 0 DR ou non (`MARQUES`). */
const CAT_ISSUES = catalogueAvec({
  'talents.json': [{ id: ISSUES, type: 'talents', label: ISSUES, max: { fixed: 1 }, specs: [], source: { book: 'livre-de-base', page: 132 }, effects: [marque('echec'), marque('reussite')] }],
} as never);
const JET = 'jet-de-fixture';
const ZONE = 'zone-de-fixture';
const CAT_JET = catalogueAvec({ 'qualities.json': [{ ...qualiteDeFixture(JET, { jet: true }), subType: 'arme' }, { ...qualiteDeFixture(ZONE, { explosion: 'radius' }), subType: 'arme' }] } as never);
const ENDURANT = { ...combattantDeTest({}).characteristics, endurance: 60 };

/** L'attaque de `A`, armé de `arme`, contre `B` (`defenseur` en plus de sa fiche) à `cases` cases, qui se bat au contact
 *  de l'allié `C`, robuste, et, sous `aTrois`, de l'allié `D` ; sa fenêtre ouverte, sans jet. Sous `machine`, `A` et les
 *  siens sont les ennemis du héros `B`, aucune attaque ouverte. */
function attaqueOuverte(arme: Weapon, cases: number, defenseur: Partial<Combatant> = {}, { aTrois, dansLeTas, siege, machine, catalogue, tireur }: { tireur?: Partial<Combatant>; aTrois?: boolean; dansLeTas?: boolean; siege?: boolean; machine?: boolean; catalogue?: Catalogue } = {}) {
  const banc = ouvrirLeBanc(catalogue && { catalogue });
  const [siens, autre] = machine ? ['ennemis', 'groupe'] as const : ['groupe', 'ennemis'] as const;
  const mk = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant>) =>
    combattantDeTest({ id, camp, ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), pos: { x, y: 0 }, weapons: [{ ...MELEE, uid: `epee-${id}` }], ...over });
  const A = mk('A', siens, 0, { weapons: [arme], fortune: 3, resilience: 1, skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 25 }], ...tireur });
  const B = mk('B', autre, cases, { engagedWith: aTrois ? ['C', 'D'] : ['C'], ...defenseur });
  const C = mk('C', siens, cases + 1, { engagedWith: ['B'], characteristics: ENDURANT });
  const D = mk('D', siens, cases, { engagedWith: ['B'], pos: { x: cases, y: 1 } });
  poser(banc, aTrois ? [A, B, C, D] : [A, B, C], A.id);
  if (machine) return banc;
  openAttackCascade(banc.getState, banc.setState, { attackerId: A.id, targetId: B.id, location: null, result: null, weaponUid: arme.uid, tirImmobile: true, ...(dansLeTas ? { dansLeTas } : {}), ...(siege ? { siege } : {}) }, fixtureText('Attaque'), 'action/attaquer');
  return banc;
}

/** Joue la séquence de `banc` jusqu'à son terme et rend ses étapes, chacune à son porteur. */
function derouler(banc: ReturnType<typeof attaqueOuverte>): string[] {
  const etapes: string[] = [];
  for (let k = 0; k < 20 && banc.getState().pendingCascade; k++) {
    const { participants, cursor } = banc.getState().pendingCascade!;
    etapes.push(`${participants[cursor]?.kind}:${participants[cursor]?.actorId}`);
    avanceEtapeCascade(banc.getState, poseSurDeNonTombe(1), (e) => e.options?.find(({ key }) => key === 'subir')?.key);
  }
  return etapes;
}

/** Les entrées du journal de combat de `banc` qui portent le fragment `fait`. */
const auJournal = (banc: ReturnType<typeof attaqueOuverte>, fait: string): number =>
  banc.getState().battle!.log.filter((e) => JSON.stringify(e).includes(fait)).length;

/** `attaqueOuverte`, jetée au dé `de`, la défense de `B` au dé `defense`. */
function attaqueJetee(arme: Weapon, cases: number, defense = 50, de = 97) {
  const banc = attaqueOuverte(arme, cases);
  imposerLesD100(de, defense);
  lancerLAttaque(banc.getState());
  const pose = attaqueEnCours(banc.getState())!.result!;
  return { banc, pose, relancer: (de: number) => {
    imposerLesD100(de, 1);
    banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState()));
    const pa = attaqueEnCours(banc.getState())!;
    expect(pa.rerolled, 'prémisse : relancée').toBe(true);
    return pa;
  } };
}

/** Ce que frappe l'attaque en attente de `banc` au jet posé (`victimeEnVue`) : ses `victimes`, une seule ou celles qu'un dé
 *  départagera, et sa `touche` sur `parmi`, la première par défaut, l'échange visé quand elle ne frappe que sa cible. */
function frappe(banc: ReturnType<typeof attaqueOuverte>, parmi = 0): { victimes: string[]; touche: AttackResult } {
  const s = banc.getState();
  const pa = attaqueEnCours(s)!;
  const [tireur, visee] = [pa.attackerId, pa.targetId].map((id) => s.battle!.combatants.find((c) => c.id === id)!);
  const vue = victimeEnVue(s, tireur, visee, pa.weapon!, pa, pa.result!);
  return vue.eligibles ? { victimes: vue.eligibles.map((c) => c.id), touche: vue.touche(vue.eligibles[parmi]) } : { victimes: [vue.victime.id], touche: vue.lance };
}

/** Le tir de `A` que `B` esquive, tombé dans la seule pénalité du tir dans la mêlée : il dévie sur `C`. `manque`, le
 *  même tir sans touche possible. */
function tirDevie() {
  const { pose: manque } = attaqueJetee(ARC, 2, 20);
  expect(manque.defenderDetail?.success, 'prémisse : la cible s’est défendue').toBe(true);
  const devie = manque.attackerDetail!.target + 5;
  const { banc } = attaqueJetee(ARC, 2, 20, devie);
  const pa = () => attaqueEnCours(banc.getState())!;
  const { victimes, touche } = frappe(banc);
  expect([victimes, touche.hit], 'prémisse : le tir dévie').toEqual([['C'], true]);
  expect(touche.defenderDetail, 'l’engagé touché ne s’est pas défendu').toBeUndefined();
  return { banc, manque, devie, pa };
}

describe('relancer son attaque', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([['en mêlée', EPEE, 1], ['d’un tir à bout portant', ARC, 2]] as const)('%s : le dé de l’attaquant, contre la défense posée', (_nom, arme, cases) => {
    const { pose, relancer } = attaqueJetee(arme, cases);
    expect(pose.defenderDetail?.roll, 'prémisse : la cible s’est défendue').toBe(50);
    const { result } = relancer(4);
    expect(result!.attackerRoll).toBe(4);
    expect(result!.attackerDetail!.target).toBe(pose.attackerDetail!.target);
    expect(result!.defenderDetail).toEqual(pose.defenderDetail);
  });

  it.each([['à Portée Longue', 5, 2], ['à bout portant', 2, 0]] as const)('un tir réussi %s garde les DR du Tireur embusqué quand on le relance (LDB 11, « Tireur embusqué »)', (_nom, cases, parTalent) => {
    const dr = (times: number): number => {
      const banc = attaqueOuverte({ ...ARC, range: 6 }, cases, {}, { tireur: { talents: [{ talentId: 'tireur-embusque', times }] } });
      imposerLesD100(97, 97);
      lancerLAttaque(banc.getState());
      imposerLesD100(1, 97);
      banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState()));
      const { result, rerolled } = attaqueEnCours(banc.getState())!;
      expect([rerolled, result!.attackerDetail!.success], 'prémisse : relancé et réussi').toEqual([true, true]);
      return result!.attackerDetail!.sl;
    };
    expect(dr(3) - dr(1)).toBe(parTalent);
  });

  it('un tir défendu que la seule ligne du tir dans la mêlée fait manquer dévie sur l’engagé de la cible', () => {
    const { banc, pose, relancer } = attaqueJetee(ARC, 2, 20);
    expect(pose.defenderDetail?.success, 'prémisse : la cible s’est défendue').toBe(true);
    relancer(pose.attackerDetail!.target + 5);
    const { victimes, touche } = frappe(banc);
    expect([victimes, touche.hit]).toEqual([['C'], true]);
  });

  it('un tir que la cible n’oppose pas se relance', () => {
    const { banc, pose, relancer } = attaqueJetee(ARC, 6);
    expect(pose.defenderDetail, 'prémisse : aucune défense').toBeUndefined();
    expect(relancer(4).result).toMatchObject({ hit: true, attackerRoll: 4 });
    expect(frappe(banc).victimes).toEqual(['B']);
  });

  it('un tir défendu puis dévié, relancé par le Pacte : le seul dé de l’attaquant, contre la défense posée de la cible visée', () => {
    const { banc, manque, devie, pa } = tirDevie();
    const jets: TestJete[] = [];
    imposerLesD100(97, 60);
    const taire = bus.on(EVT.TEST_JETE, (jet) => { jets.push(jet); });
    try { banc.getState().jetPactiser('cascade', idDeLAttaque(banc.getState())); } finally { taire(); }
    expect(jets.map(({ porteur, relance }) => ({ porteur, relance }))).toEqual([{ porteur: 'A', relance: true }]);
    expect(frappe(banc).victimes).toEqual(['B']);
    expect(pa().result).toMatchObject({ hit: false, attackerRoll: 97 });
    expect(pa().result!.attackerDetail!.target, 'la cible du tir visé').toBe(manque.attackerDetail!.target);
    expect(pa().result!.defenderDetail).toEqual(manque.defenderDetail);

    imposerLesD100(devie, 1);
    banc.getState().jetPactiser('cascade', idDeLAttaque(banc.getState()));
    expect(frappe(banc), 'la déviation se rejoue').toMatchObject({ victimes: ['C'], touche: { hit: true, attackerRoll: devie } });
  });

  it('un dé imposé sur un tir dévié rejoue l’échange contre la cible visée', () => {
    const { banc, manque, pa } = tirDevie();
    banc.getState().jetImposerLeResultat('cascade', 4, idDeLAttaque(banc.getState()));
    expect(frappe(banc).victimes).toEqual(['B']);
    expect(pa().result!.attackerDetail!.target).toBe(manque.attackerDetail!.target);
    expect(pa().result!.defenderDetail).toEqual(manque.defenderDetail);
  });

  it('+1 DR à un tir dévié s’ajoute au Test du tir visé, contre la défense posée', () => {
    const { banc, manque, devie, pa } = tirDevie();
    banc.getState().jetImposerLeResultat('cascade', devie, idDeLAttaque(banc.getState()));
    const { sl } = pa().result!.attackerDetail!;
    expect(frappe(banc).victimes, 'prémisse : toujours dévié').toEqual(['C']);
    banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    expect(frappe(banc).victimes).toEqual(['C']);
    expect(pa().result!.attackerDetail!.sl).toBe(sl + 1);
    expect(pa().result!.defenderDetail).toEqual(manque.defenderDetail);
  });

  it.each([['opposé', 2, true], ['non opposé', 6, false]] as const)('un tir %s que le dé caché dévierait, forcé avant le jet : l’issue du tir visé', (_nom, cases, defendu) => {
    const force = (cache: number) => {
      const banc = attaqueOuverte(ARC, cases);
      imposerLesD100(cache, 30);
      banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
      return { ...attaqueEnCours(banc.getState())!, victimes: frappe(banc).victimes };
    };
    const temoin = force(97);
    expect(!!temoin.result!.defenderDetail, 'prémisse : la défense').toBe(defendu);
    const { result, victimes } = force(attaqueJetee(ARC, cases).pose.attackerDetail!.target + 5);
    expect(victimes).toEqual(['B']);
    expect(result).toMatchObject({ hit: true, attackerDetail: temoin.result!.attackerDetail });
    expect(result).toEqual(temoin.result);
  });

  it('lire la fenêtre d’un tir que son inversion dévierait ne tire aucun dé ; l’inversion jouée dévie', () => {
    const banc = attaqueOuverte(ARC, 6);
    applyOps(banc.getState().battle!.combatants.find((c) => c.id === 'A')!, [{ op: 'grantReverseToken', skill: { id: 'projectiles' } }], { auteurId: null, idNeuf: idsDeTest, label: 'Entraînement' });
    imposerLesD100(76);
    lancerLAttaque(banc.getState());
    const { attackerDetail } = attaqueEnCours(banc.getState())!.result!;
    expect(attackerDetail!.target, 'prémisse : 67, l’inverse de 76, manque de la seule pénalité').toBe(55);
    vi.restoreAllMocks();
    const [graine, des] = [battleRng().graine(), vi.spyOn(battleRng(), 'int')];
    expect(FLOWS.cascade.fermetures(banc.getState, idDeLAttaque(banc.getState())).inverser, 'prémisse : l’inversion s’offre').toBeNull();
    expect(FLOWS.cascade.reversePreview(banc.getState, idDeLAttaque(banc.getState()))).toMatchObject({ roll: 67, success: false });
    expect(des).not.toHaveBeenCalled();
    expect(battleRng().graine()).toBe(graine);

    banc.getState().jetInverser('cascade', idDeLAttaque(banc.getState()));
    expect(frappe(banc)).toMatchObject({ victimes: ['C'], touche: { hit: true, attackerRoll: 67 } });
    expect(des).not.toHaveBeenCalled();
  });
});

describe('la victime d’un tir', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  /** Le tir de `A` au dé `de` sur la mêlée à trois autour de `B`, hors de sa défense. */
  const tirer = (dansLeTas: boolean, de: number) => {
    const banc = attaqueOuverte(ARC, 6, {}, { aTrois: true, dansLeTas });
    imposerLesD100(de);
    lancerLAttaque(banc.getState());
    return banc;
  };
  const chance = (banc: ReturnType<typeof attaqueOuverte>) => {
    vi.restoreAllMocks();
    const des = vi.spyOn(battleRng(), 'int');
    banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    expect(des, 'aucun dé').not.toHaveBeenCalled();
  };

  it('dans le tas, +1 DR frappe les mêmes, à ses Blessures', () => {
    const banc = tirer(true, 12);
    const avant = frappe(banc);
    expect([avant.victimes, avant.touche.hit], 'prémisse').toEqual([['B', 'C', 'D'], true]);
    chance(banc);
    const { victimes, touche } = frappe(banc);
    expect(victimes).toEqual(avant.victimes);
    expect(touche).toMatchObject({ damage: avant.touche.damage! + 1, woundsLost: avant.touche.woundsLost! + 1, incidents: [{ genre: 'tirDansLeTas', reussiteDueAuBonus: false }] });
  });

  it('dans le tas, réussi par le seul bonus : 0 DR, puis 1 DR par la Chance', () => {
    const banc = tirer(true, 80);
    expect(frappe(banc).touche).toMatchObject({ attackerDetail: { sl: 0 }, incidents: [{ genre: 'tirDansLeTas', reussiteDueAuBonus: true }] });
    chance(banc);
    expect(frappe(banc).touche).toMatchObject({ attackerDetail: { sl: 1 }, incidents: [{ genre: 'tirDansLeTas', reussiteDueAuBonus: true }] });
  });

  it('dans le tas, le Critique garde sa Localisation choisie', () => {
    const banc = tirer(true, 97);
    banc.getState().jetForcerLaReussite('cascade', idDeLAttaque(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 11, idDeLAttaque(banc.getState()));
    const surC = () => frappe(banc, 1).touche.critLocation;
    expect(surC(), 'prémisse : un Critique à localiser').toBe('aTirer');
    banc.getState().jetRegler('cascade', 'localisationDuCritique', 'tete', idDeLAttaque(banc.getState()));
    expect(surC()).toBe('tete');
    chance(banc);
    expect(surC()).toBe('tete');
  });

  it.each([['réussi', 40], ['manqué de la seule pénalité', 80]] as const)('un tir %s que la défense pare même sans la pénalité ne frappe personne', (_nom, de) => {
    const banc = attaqueOuverte(ARC, 2, { skills: [{ id: 'esquive', characteristic: 'agilite', advances: 60 }] });
    imposerLesD100(de, 1);
    lancerLAttaque(banc.getState());
    const { victimes, touche } = frappe(banc);
    expect([touche.hit, victimes]).toEqual([false, ['B']]);
    expect(touche.attackerDetail, 'l’échange visé').toMatchObject({ target: 75, success: de <= 75 });
    expect(touche.defenderDetail!.sl, 'l’échange visé').toBe(9);
  });

  it('un tir réussi que la seule pénalité fait parer dévie, et la Résilience reprend l’échange perdu', () => {
    const { banc, pose } = attaqueJetee(ARC, 2, 20, 70);
    expect(pose, 'prémisse : réussi et paré').toMatchObject({ hit: false, attackerDetail: { success: true, sl: 0 }, defenderDetail: { sl: 1 } });
    expect(frappe(banc).victimes).toEqual(['C']);
    expect(FLOWS.cascade.fermetures(banc.getState, idDeLAttaque(banc.getState())).forcerLaReussite).toBeNull();
  });

  it('dévié, +1 DR qui ne suffit pas garde les victimes', () => {
    const banc = tirer(false, 60);
    const avant = frappe(banc);
    expect(avant, 'prémisse').toMatchObject({ victimes: ['C', 'D'], touche: { hit: true, echangeVise: { hit: false } } });
    chance(banc);
    expect(frappe(banc)).toMatchObject({ victimes: ['C', 'D'], touche: { hit: true, attackerDetail: { sl: avant.touche.attackerDetail!.sl + 1 } } });
  });

  it('dévié, la Chance relance le Test manqué de la cible visée', () => {
    const banc = tirer(false, 60);
    expect(FLOWS.cascade.fermetures(banc.getState, idDeLAttaque(banc.getState())).relancer, 'l’offre').toBeNull();
    const jets: TestJete[] = [];
    imposerLesD100(65);
    const taire = bus.on(EVT.TEST_JETE, (jet) => { jets.push(jet); });
    try { banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState())); } finally { taire(); }
    expect(jets.map(({ porteur }) => porteur)).toEqual(['A']);
    expect(attaqueEnCours(banc.getState())!.rerolled).toBe(true);
    expect(frappe(banc)).toMatchObject({ victimes: ['C', 'D'], touche: { hit: true, attackerRoll: 65 } });
  });

  it('dévié et défendu, la Chance garde la défense posée', () => {
    const banc = attaqueOuverte(ARC, 2, {}, { aTrois: true });
    imposerLesD100(80, 20);
    lancerLAttaque(banc.getState());
    expect(frappe(banc), 'prémisse : dévié').toMatchObject({ victimes: ['C', 'D'], touche: { hit: true } });
    const { defenderDetail } = attaqueEnCours(banc.getState())!.result!;
    imposerLesD100(80);
    banc.getState().jetRelancer('cascade', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())).toMatchObject({ rerolled: true, result: { defenderDetail } });
    expect(frappe(banc).victimes).toEqual(['C', 'D']);
  });

  it.each([[1, 'C'], [2, 'D']] as const)('dévié entre deux engagés, le dé jeté à la validation choisit : au %i, %s', (de, victime) => {
    const banc = tirer(false, 60);
    const plein = Object.fromEntries(banc.getState().battle!.combatants.map((c) => [c.id, c.wounds.current]));
    banc.getState().jetValider('cascade');
    const { participants, cursor } = banc.getState().pendingCascade!;
    expect(participants[cursor]!.kind).toBe('victimeDuTir');
    for (let k = 0; k < 20 && banc.getState().pendingCascade; k++) avanceEtapeCascade(banc.getState, (e) => poseSurDeNonTombe(e.kind === 'victimeDuTir' ? de : 1)(e));
    expect(banc.getState().battle!.combatants.filter((c) => c.wounds.current < plein[c.id]!).map((c) => c.id)).toEqual([victime]);
  });
});

/** Le tir de `A` contre `B`, dont le siège joue la défense. LDB 14 l.40, l.114 ; CRB 036 l.187, l.203 ; #7853 */
describe.each([['du siège', false], ['de la machine', true]] as const)('un tir %s contre une défense jouée à sa fenêtre', (_nom, machine) => {
  afterEach(() => { vi.restoreAllMocks(); });
  /** Le tir au dé `de` jusqu'à la fenêtre de défense de `B` ; `clore`, sa clôture et les Blessures perdues de chacun. */
  const defendre = (de: number, defenseur: Partial<Combatant> = {}, catalogue?: Catalogue, cases = 2, tireur: Partial<Combatant> = {}) => {
    const banc = attaqueOuverte(ARC, cases, defenseur, { machine, catalogue, tireur });
    const g = banc.getState;
    const lu = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
    if (!machine) banc.setState({ net: { ...g().net, gmSeat: g().net.mySeat } });
    imposerLesD100(de);
    if (machine) doAttack(g, banc.setState, PASSE, lu('A'), lu('B'));
    else {
      lancerLAttaque(g());
      expect(frappe(banc).victimes, 'aucun dévié avant la défense').toEqual(['B']);
      expect(fenetreDAttaque(g())).toMatchObject({ defenseAttendue: true, issue: null });
      g().jetValider('cascade');
    }
    expect(defenseEnCours(g()), 'la fenêtre de défense s’ouvre').toMatchObject({ defenderId: 'B', result: null });
    const avant = { B: lu('B').wounds.current, C: lu('C').wounds.current };
    const etapes: string[] = [];
    return { banc, lu, etapes, clore: () => {
      g().jetValider('cascade');
      expect(defenseEnCours(g())).toBeNull();
      etapes.push(...derouler(banc));
      return { B: avant.B - lu('B').wounds.current, C: avant.C - lu('C').wounds.current };
    } };
  };
  const jetee = (banc: ReturnType<typeof attaqueOuverte>, de: number) => {
    imposerLesD100(de);
    banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
    return defenseEnCours(banc.getState())!.result!;
  };
  const AGILE: Partial<Combatant> = { skills: [{ id: 'esquive', characteristic: 'agilite', advances: 60 }] };

  it('manqué de la seule pénalité, la défense perdue sans elle : l’engagé est touché', () => {
    const { banc, clore } = defendre(80);
    expect(jetee(banc, 20), 'prémisse').toMatchObject({ hit: false, attackerDetail: { success: false } });
    const { B, C } = clore();
    expect([B, C > 0]).toEqual([0, true]);
  });

  it('la défense le pare même sans la pénalité : personne n’est touché', () => {
    const { banc, clore } = defendre(80, AGILE);
    expect(jetee(banc, 1).hit, 'prémisse').toBe(false);
    expect(clore()).toEqual({ B: 0, C: 0 });
  });

  it('la défense perdue : la cible visée est touchée, l’engagé non', () => {
    const { banc, clore } = defendre(4, { characteristics: ENDURANT });
    expect(jetee(banc, 97).hit, 'prémisse').toBe(true);
    const { B, C } = clore();
    expect([B > 0, C]).toEqual([true, 0]);
  });

  it('au cœur 5e, la défense décide de la déviation', () => {
    const pare = defendre(19, AGILE, CAT_5E);
    expect(jetee(pare.banc, 1), 'prémisse : le Désavantage fait manquer').toMatchObject({ hit: false, attackerDetail: { success: false } });
    expect(pare.clore()).toEqual({ B: 0, C: 0 });
    const perdu = defendre(19, {}, CAT_5E);
    expect(jetee(perdu.banc, 25), 'prémisse').toMatchObject({ hit: false, attackerDetail: { success: false } });
    const { B, C } = perdu.clore();
    expect([B, C > 0]).toEqual([0, true]);
  });

  it.each([['hors du bout portant, l’engagé est touché', 6, false], ['à bout portant, la cible sans défense l’est d’office', 2, true]] as const)('le défenseur renonce à s’opposer : %s', (_n, cases, surB) => {
    const { banc, clore } = defendre(19, { characteristics: ENDURANT, weapons: [bouclierDeFixture(2)] }, CAT_5E, cases);
    banc.getState().jetRegler('cascade', 'reaction', 'renoncement', idDeLaDefense(banc.getState()));
    const { B, C } = clore();
    expect([B > 0, C > 0]).toEqual([surB, !surB]);
  });

  it('la Maladresse de sa défense se joue, une fois (LDB 14 l.19)', () => {
    const { banc, etapes, clore } = defendre(80);
    expect(jetee(banc, 33), 'prémisse').toMatchObject({ hit: false, defenderDetail: { success: false } });
    expect(clore().C).toBeGreaterThan(0);
    expect(etapes.filter((e) => e.startsWith('jetDeMaladresse'))).toEqual(['jetDeMaladresse:B']);
  });

  it('l’écart de son Esquive s’offre au héros, l’ennemi le prend (CRB 021 l.616)', () => {
    const { banc, lu, etapes, clore } = defendre(19, { talents: [{ talentId: ECART, times: 1 }] }, CAT_5E);
    const avant = { ...lu('B').pos! };
    expect(jetee(banc, 25), 'prémisse').toMatchObject({ hit: false, defenderDetail: { mode: 'esquive' } });
    expect(clore().C).toBeGreaterThan(0);
    expect(etapes.includes('ecartDeLEsquive:B') || lu('B').pos!.x !== avant.x || lu('B').pos!.y !== avant.y).toBe(true);
    expect(etapes.filter((e) => e.startsWith('ecartDeLEsquive')).length).toBeLessThan(2);
  });

  it('le Critique de sa Parade frappe le tireur au cœur 5e (CRB 036 l.72)', () => {
    const critiques = (de: number, defense: number) => {
      const { banc, clore } = defendre(de, { weapons: [{ ...bouclierDeFixture(2) }], engagedWith: ['A', 'C'] }, CAT_5E, 1, { engagedWith: ['B'], characteristics: ENDURANT });
      banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
      expect(jetee(banc, defense), 'prémisse').toMatchObject({ hit: false, defenderDetail: { mode: 'parade', success: true } });
      const { C } = clore();
      return { devie: C > 0, critiques: auJournal(banc, '"circonstance":"enDefense"') };
    };
    expect(critiques(98, 11), 'prémisse : sans déviation').toEqual({ devie: false, critiques: 1 });
    expect(critiques(19, 11)).toEqual({ devie: true, critiques: 1 });
    expect(critiques(19, 10)).toEqual({ devie: true, critiques: 0 });
  });

  it('la cible visée gagne à sa Parade le Momentum du cœur 5e, aucun Avantage au 4e (LDB 13 l.125 ; CRB 037 l.11)', () => {
    const elan = (de: number, defense: number, catalogue?: Catalogue, defenseur: Partial<Combatant> = { weapons: [bouclierDeFixture(2)], characteristics: { ...ENDURANT, 'capacite-de-combat': 60 }, engagedWith: ['A', 'C'] }, cases = 1) => {
      const { banc, lu, clore } = defendre(de, defenseur, catalogue, cases, cases === 1 ? { engagedWith: ['B'] } : {});
      banc.getState().jetRegler('cascade', 'reaction', 'parade', idDeLaDefense(banc.getState()));
      expect(jetee(banc, defense), 'prémisse').toMatchObject({ hit: false, defenderDetail: { mode: 'parade', success: true } });
      const { C } = clore();
      return [C > 0, elanDe(lu('B')), auJournal(banc, '"fait":{"genre":"avantage","cible":"B"')];
    };
    expect(elan(98, 21, CAT_5E), 'cœur 5e, paré : dit par la ligne du coup').toEqual([false, 1, 0]);
    expect(elan(19, 21, CAT_5E), 'cœur 5e, dévié : dit par sa ligne').toEqual([true, 1, 1]);
    expect(elan(98, 21), 'cœur 4e, paré').toEqual([false, 0, 0]);
    expect(elan(60, 29, undefined, { weapons: [{ ...MELEE, uid: 'bouclier', trappingId: 'bouclier', shield: true, qualities: [{ id: 'protectrice', value: 2 }] }] }, 6), 'cœur 4e, dévié').toEqual([true, 0, 0]);
  });

  it('la poussée déclarée au bouclier de la parade part après le tir dévié, payée par la cible visée (AA 86 l.79)', () => {
    const bouclier: Weapon = { ...MELEE, uid: 'bouclier', trappingId: 'bouclier', shield: true, qualities: [{ id: 'protectrice', value: 2 }] };
    const { banc, lu, clore } = defendre(60, { weapons: [bouclier], talents: [{ talentId: 'porte-bouclier', times: 1 }] }, undefined, 6);
    reglerLaPartie('combat-aa-avantage-groupe', true);
    const camp = machine ? 'groupe' : 'ennemis';
    banc.setState((s) => ({ battle: { ...s.battle!, advantagePools: { groupe: 0, ennemis: 0, [camp]: 3 } } }));
    banc.getState().jetRegler('cascade', 'porteBouclier', 'repousser', idDeLaDefense(banc.getState()));
    expect(jetee(banc, 39), 'prémisse').toMatchObject({ hit: false, parryWeapon: { uid: 'bouclier' } });
    lu('A').pos = { x: 2, y: 0 };
    const { B, C } = clore();
    expect([B, C > 0]).toEqual([0, true]);
    expect(lu('A').pos).toEqual({ x: 1, y: 0 });
    expect(lu('B').usedShieldReactionRound).toBe(true);
    expect(banc.getState().battle!.advantagePools![camp]).toBe(1);
  });
});

describe('un tir du siège qui n’ouvre aucune défense, contre un défenseur joué à sa fenêtre', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const jeter = (de: number, options: { dansLeTas?: boolean; siege?: boolean }) => {
    const banc = attaqueOuverte(ARC, 2, {}, options);
    const g = banc.getState;
    banc.setState({ net: { ...g().net, gmSeat: g().net.mySeat } });
    imposerLesD100(de);
    lancerLAttaque(g());
    return banc;
  };

  it('dans le tas, manqué : l’issue est dite, aucune fenêtre ne s’ouvre (LDB 14 l.104)', () => {
    const g = jeter(100, { dansLeTas: true }).getState;
    expect(attaqueEnCours(g())!.result!.hit, 'prémisse').toBe(false);
    expect(fenetreDAttaque(g())!.defenseAttendue).toBe(false);
    g().jetValider('cascade');
    expect(defenseEnCours(g())).toBeNull();
  });

  it('en pilonnage, manqué de la seule pénalité : l’engagé est touché sans attendre (AA 78 l.33)', () => {
    expect(frappe(jeter(80, { siege: true }))).toMatchObject({ victimes: ['C'], touche: { hit: true } });
  });
});

describe('le siège du défenseur change entre le jet et la validation', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const jeter = (avant: boolean) => {
    const banc = attaqueOuverte(ARC, 2);
    const g = banc.getState;
    const tenir = (siege: boolean) => banc.setState({ net: siege ? { ...g().net, gmSeat: 1 } : fermerLeSiege({ ...g().net, gmSeat: 1 }, 1) });
    tenir(avant);
    imposerLesD100(80, 20);
    lancerLAttaque(g());
    tenir(!avant);
    const C = () => g().battle!.combatants.find((c) => c.id === 'C')!.wounds.current;
    const plein = C();
    g().jetValider('cascade');
    return { g, perdues: () => { derouler(banc); return plein - C(); } };
  };

  it('repris après la déviation : aucune fenêtre ne s’ouvre, l’engagé est touché', () => {
    const { g, perdues } = jeter(false);
    expect(defenseEnCours(g())).toBeNull();
    expect(perdues()).toBeGreaterThan(0);
  });

  it('parti avant la défense due : elle se joue d’office, puis le tir dévie', () => {
    const { g, perdues } = jeter(true);
    expect(defenseEnCours(g())).toBeNull();
    expect(perdues()).toBeGreaterThan(0);
  });

  const ECHANGES = [['un coup de mêlée', EPEE, 1, []], ['un tir', ARC, 2, []], ['un tir dans la mêlée', ARC, 2, ['C']]] as const;
  const CAS = ([['4e', undefined], ['5e', CAT_5E]] as const).flatMap(([coeur, catalogue]) => ECHANGES.map(([nom, arme, cases, engages]) => ({ coeur, catalogue, nom, arme, cases, engages })));
  /** L'échange de `cas`, jeté puis validé, le défenseur tenu ou non par un siège à chaque temps. */
  const echanger = ({ catalogue, arme, cases, engages }: Omit<typeof CAS[number], 'cases'> & { cases: number }, auJet: boolean, aLaValidation: boolean) => {
    const banc = attaqueOuverte(arme, cases, { engagedWith: [...engages], skills: [{ id: 'esquive', characteristic: 'agilite', advances: 60 }] as never }, { catalogue });
    const g = banc.getState;
    const tenir = (siege: boolean) => banc.setState({ net: siege ? { ...g().net, gmSeat: 1 } : fermerLeSiege({ ...g().net, gmSeat: 1 }, 1) });
    const pv = () => g().battle!.combatants.map((c) => c.wounds.current);
    const avant = pv();
    const jets: string[] = [];
    const fenetres: unknown[] = [];
    const taire = bus.on(EVT.TEST_JETE, ({ porteur }) => { jets.push(porteur!); });
    try {
      tenir(auJet);
      imposerLesD100(25, 1);
      lancerLAttaque(g());
      tenir(aLaValidation);
      const annoncee = fenetreDAttaque(g())!.defenseAttendue;
      imposerLesD100(1);
      g().jetValider('cascade');
      fenetres.push(annoncee, !!defenseEnCours(g()));
      derouler(banc);
    } finally { taire(); }
    return { jets, fenetres, perdues: avant.map((n, i) => n - pv()[i]) };
  };

  it.each(CAS)('au $coeur, $nom, siège parti avant la défense due : elle se joue d’office, comme sans siège', (cas) => {
    const temoin = echanger(cas, false, false);
    expect(temoin, 'témoin : une défense, aucune fenêtre').toEqual({ jets: ['A', 'B'], fenetres: [false, false], perdues: [0, 0, 0] });
    const parti = echanger(cas, true, false);
    expect(parti).toEqual({ ...temoin, fenetres: [true, false] });
  });

  it('un tir que nul mode ne pare n’attend aucune défense, siège parti ou jamais venu', () => {
    const cas = { ...CAS[1], cases: 6 };
    for (const siege of [true, false]) expect(echanger(cas, siege, false)).toMatchObject({ jets: ['A'], fenetres: [false, false] });
  });
});

describe('le tir dévié d’un échange défendu d’office', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const tirer = (de: number, defense: number, defenseur: Partial<Combatant> = {}, catalogue?: Catalogue, tireur: Partial<Combatant> = {}) => {
    const banc = attaqueOuverte(ARC, 2, defenseur, { catalogue, tireur });
    imposerLesD100(de, defense);
    lancerLAttaque(banc.getState());
    return { banc, pa: attaqueEnCours(banc.getState())! };
  };

  it('la Maladresse de la défense se joue, une fois (LDB 14 l.19)', () => {
    const { banc } = tirer(80, 33);
    expect(frappe(banc), 'prémisse').toMatchObject({ victimes: ['C'], touche: { echangeVise: { defenderDetail: { success: false } } } });
    banc.getState().jetValider('cascade');
    derouler(banc);
    expect(auJournal(banc, '"nature":"maladresse"')).toBe(1);
  });

  it('la volée du tir jette son nombre une seule fois (ADE II 21 l.285)', () => {
    const { banc } = tirer(19, 25, {}, CAT_5E, { weapons: [{ ...ARC, qualities: [{ id: VOLEE }] }] });
    expect(frappe(banc).victimes, 'prémisse').toEqual(['C']);
    banc.getState().jetValider('cascade');
    expect(derouler(banc).filter((e) => e.startsWith('nombreDeLaVolee'))).toEqual(['nombreDeLaVolee:A']);
  });

  it('l’ennemi prend l’écart de son Esquive (CRB 021 l.616)', () => {
    const { banc } = tirer(19, 25, { talents: [{ talentId: ECART, times: 1 }] }, CAT_5E);
    expect(frappe(banc).victimes, 'prémisse').toEqual(['C']);
    banc.getState().jetValider('cascade');
    derouler(banc);
    expect(banc.getState().battle!.combatants.find((c) => c.id === 'B')!.pos).not.toEqual({ x: 2, y: 0 });
  });

  it.each([['4e', undefined], ['5e', CAT_5E]] as const)('au %s, le Test raté qui aurait gagné l’opposition sans la pénalité dévie, à 0 DR (LDB 14 l.13 ; CRB 024 l.81)', (_c, catalogue) => {
    const FAIBLE: Partial<Combatant> = { skills: [], characteristics: { ...ENDURANT, 'capacite-de-tir': 20 } };
    let rates = 0;
    for (let de = 45; de <= 95; de += 4) for (const defense of [45, 65, 85]) {
      const { victimes: [victime], touche } = frappe(tirer(de, defense, {}, catalogue, FAIBLE).banc);
      const seul = tirer(de, defense, { engagedWith: [] }, catalogue, FAIBLE).pa.result!;
      expect(touche.hit, `dé ${de}, défense ${defense}`).toBe(seul.hit);
      if (victime === 'C' && !touche.attackerDetail!.success) {
        rates++;
        expect(touche).toMatchObject({ netSL: 0, critical: false });
      }
    }
    expect(rates, 'prémisse : des Tests ratés qui touchent').toBeGreaterThan(0);
  });
});

describe('dans le tas, réussi par le seul bonus, à 0 DR (LDB 14 l.104)', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it.each([['par la différence des dizaines', false], ['au DR rapide', true]] as const)('%s ; la Chance ajoute le sien', (_n, rapide) => {
    const banc = attaqueOuverte(ARC, 6, {}, { aTrois: true, dansLeTas: true });
    reglerLaPartie('test-dr-rapide', rapide);
    imposerLesD100(80, 50);
    lancerLAttaque(banc.getState());
    const sl = () => frappe(banc).touche.attackerDetail!.sl;
    expect(frappe(banc).touche.incidents).toEqual([{ genre: 'tirDansLeTas', reussiteDueAuBonus: true }]);
    expect(sl()).toBe(0);
    banc.getState().jetAjouterUnDR('cascade', idDeLAttaque(banc.getState()));
    expect(sl()).toBe(1);
    const { damage } = frappe(banc).touche;
    banc.getState().jetValider('cascade');
    derouler(banc);
    expect(auJournal(banc, `"degats":${damage},`), 'validé tel que posé').toBe(1);
  });
});

describe('la défense d’un coup se joue une fois, jamais au coup suivant qui dévie (LDB 14 l.114 ; CRB 036 l.72)', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  const mk = (id: string, camp: Combatant['camp'], x: number, over: Partial<Combatant>) =>
    combattantDeTest({ id, camp, ...(camp === 'ennemis' ? { porteurDeFiche: FICHE_DE_TEST } : {}), pos: { x, y: 0 }, characteristics: ENDURANT, weapons: [{ ...MELEE, uid: `epee-${id}` }], ...over });
  const comptes = (banc: ReturnType<typeof attaqueOuverte>) => [auJournal(banc, '"circonstance":"enDefense"'), auJournal(banc, 'tirDevieDansLaMelee')];

  it('au 4e, la seconde frappe de la machine', () => {
    const banc = ouvrirLeBanc();
    const pistolet: Weapon = { label: 'Pistolet', type: 'distance', damage: { plusBF: false, flat: 6 }, range: 20, uid: 'pistolet', hand: 'secondaire', hands: 1, qualities: [{ id: 'pistolet' }] };
    poser(banc, [
      mk('A', 'groupe', 0, { aiControlled: true, engagedWith: ['B'], characteristics: { ...ENDURANT, 'capacite-de-combat': 95, 'capacite-de-tir': 95 }, weapons: [{ ...MELEE, uid: 'arme', hand: 'main', hands: 1 }, pistolet] }),
      mk('B', 'ennemis', 1, { engagedWith: ['A'], characteristics: { ...ENDURANT, endurance: 95 } }),
      mk('E', 'ennemis', 6, { engagedWith: ['D'], characteristics: { ...ENDURANT, endurance: 5 } }), mk('D', 'groupe', 7, { engagedWith: ['E'] }),
    ], 'A');
    imposerLesD100(16, 11);
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'A', targetId: 'B', location: null, result: null, weaponUid: 'arme', dualMode: true }, fixtureText('Attaque'), 'action/attaquer');
    derouler(banc);
    expect(comptes(banc)).toEqual([1, 1]);
  });

  it('au 5e, le second projectile de la volée', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT_5E });
    poser(banc, [
      mk('A', 'groupe', 0, { engagedWith: ['B'], weapons: [{ ...ARC, qualities: [{ id: VOLEE }] }], skills: [{ id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 25 }] }),
      mk('B', 'ennemis', 1, { engagedWith: ['A'], weapons: [bouclierDeFixture(2)], characteristics: { ...ENDURANT, 'capacite-de-combat': 70, agilite: 10 } }),
      mk('E', 'ennemis', 6, { engagedWith: ['D'] }), mk('D', 'groupe', 7, { engagedWith: ['E'] }),
    ], 'A');
    openAttackCascade(banc.getState, banc.setState, { attackerId: 'A', targetId: 'B', location: null, result: null, weaponUid: 'arme', tirImmobile: true }, fixtureText('Attaque'), 'action/attaquer');
    imposerLesD100(98, 11);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    for (let k = 0; k < 30 && banc.getState().pendingCascade; k++) {
      avanceEtapeCascade(banc.getState, (e) => poseSurDeNonTombe(e.kind === 'nombreDeLaVolee' ? 2 : 1)(e), (e) => {
        if (e.kind !== 'cibleDeLaVolee') return e.options?.find(({ key }) => key === 'subir')?.key;
        imposerLesD100(19);
        return 'E';
      });
    }
    expect(comptes(banc)).toEqual([1, 1]);
  });
});

describe('le siège du défenseur, repris entre le jet et la validation, ne change rien à un échange défendu', () => {
  afterEach(() => { vi.restoreAllMocks(); });
  it.each([['4e', undefined, 80, 20], ['5e', CAT_5E, 19, 25]] as const)('au %s, la relance puis +1 DR dévient comme au siège stable', (_c, catalogue, de, defense) => {
    const jouer = (repris: boolean) => {
      const banc = attaqueOuverte(ARC, 2, {}, { catalogue });
      const g = banc.getState;
      const tenir = (siege: boolean) => banc.setState({ net: siege ? { ...g().net, gmSeat: 1 } : fermerLeSiege({ ...g().net, gmSeat: 1 }, 1) });
      const C = () => g().battle!.combatants.find((c) => c.id === 'C')!.wounds.current;
      tenir(false);
      imposerLesD100(de, defense);
      lancerLAttaque(g());
      tenir(repris);
      imposerLesD100(de);
      g().jetRelancer('cascade', idDeLAttaque(g()));
      const relance = frappe(banc);
      g().jetAjouterUnDR('cascade', idDeLAttaque(g()));
      const plusUn = frappe(banc);
      const plein = C();
      g().jetValider('cascade');
      expect(defenseEnCours(g())).toBeNull();
      derouler(banc);
      return { victimes: [relance.victimes, plusUn.victimes], touches: [relance.touche, plusUn.touche], perdues: plein - C() };
    };
    const stable = jouer(false);
    expect(stable.victimes, 'témoin').toEqual([['C'], ['C']]);
    expect(stable.perdues, 'témoin').toBeGreaterThan(0);
    expect(jouer(true)).toEqual(stable);
  });
});

describe('le double d’un tir se lit sur le Test joué (LDB 13 l.183 ; LDB 14 l.19, l.114 ; CRB 036 l.72, l.78)', () => {
  afterEach(() => { vi.restoreAllMocks(); });

  it.each([['sans défense', 66, 6, []], ['contre une défense', 88, 2, [20]]] as const)('manqué par la seule pénalité, %s : l’engagé est touché sans Critique, le tireur fait sa Maladresse', (_n, de, cases, defense) => {
    const banc = attaqueOuverte(ARC, cases);
    imposerLesD100(de, ...defense);
    lancerLAttaque(banc.getState());
    const { victimes, touche } = frappe(banc);
    expect(attaqueEnCours(banc.getState())!.result!.attackerDetail!.success, 'prémisse').toBe(false);
    expect([victimes, touche.hit, touche.critical, touche.netSL > 0]).toEqual([['C'], true, false, true]);
    banc.getState().jetValider('cascade');
    expect(derouler(banc).filter((e) => e.startsWith('jetDeMaladresse'))).toEqual(['jetDeMaladresse:A']);
  });

  it('réussi, paré par la seule pénalité : l’engagé subit un Critique, le tireur ne fait aucune Maladresse', () => {
    const { banc, pose } = attaqueJetee(ARC, 2, 10, 66);
    expect(pose, 'prémisse : réussi et paré').toMatchObject({ hit: false, attackerDetail: { success: true, roll: 66 } });
    const { victimes, touche } = frappe(banc);
    expect([victimes, touche.hit, touche.critical]).toEqual([['C'], true, true]);
    banc.getState().jetValider('cascade');
    expect(derouler(banc).filter((e) => e.startsWith('jetDeMaladresse'))).toEqual([]);
  });

  it.each([
    ['manqué par la seule pénalité : un Test raté', 60, 6, undefined, 'echec:autre'],
    ['réussi, paré par la seule pénalité : un Test réussi, au DR du Test joué', 70, 2, undefined, 'reussite:nul'],
    ['dans le tas, réussi par le seul bonus : un Test réussi, à 0 DR', 88, 6, { aTrois: true, dansLeTas: true }, 'reussite:nul'],
  ] as const)('l’issue du Test du tireur, %s (LDB 17 l.81 ; LDB 14 l.104, l.114 ; MSRC 56 l.9)', (_n, de, cases, geste, attendue) => {
    const banc = attaqueOuverte(ARC, cases, {}, { ...geste, catalogue: CAT_ISSUES, tireur: { talents: [{ talentId: ISSUES, times: 1 }] } as Partial<Combatant> });
    imposerLesD100(de, 20);
    lancerLAttaque(banc.getState());
    expect(frappe(banc).touche.echangeVise, 'prémisse : au hasard').toBeDefined();
    banc.getState().jetValider('cascade');
    derouler(banc);
    const etats = banc.getState().battle!.combatants.find((c) => c.id === 'A')!.conditions.map(({ id }) => id);
    expect(Object.entries(MARQUES).filter(([, etat]) => etats.includes(etat as never)).map(([issue]) => issue)).toEqual([attendue]);
  });

  it('le jet qui a dévié oppose à qui il traverse le Test joué, raté : qui ne peut esquiver n’est pas pris (EW 19 l.66)', () => {
    const traverse = (de: number) => {
      const banc = attaqueOuverte({ ...ARC, qualities: [{ id: ZONE, value: 1 }, { id: JET }] }, 6, { engagedWith: ['C'] }, { aTrois: true, catalogue: CAT_JET });
      const D = banc.getState().battle!.combatants.find((c) => c.id === 'D')!;
      Object.assign(D, { pos: { x: 3, y: 0 }, engagedWith: [], conditions: [{ id: 'surpris', value: 1 }] });
      const plein = D.wounds.current;
      imposerLesD100(de, 45);
      lancerLAttaque(banc.getState());
      const { victimes } = frappe(banc);
      banc.getState().jetValider('cascade');
      derouler(banc);
      return { victimes, pris: banc.getState().battle!.combatants.find((c) => c.id === 'D')!.wounds.current < plein };
    };
    expect(traverse(1), 'témoin : le Test réussi').toEqual({ victimes: ['B'], pris: true });
    expect(traverse(60)).toEqual({ victimes: ['C'], pris: false });
  });

  it.each([
    ['sur le trajet', 7, 1, false], ['sur le trajet, un siège la tenant', 7, 1, true], ['dans l’aire, au-delà de l’engagé', 5, 4, false],
  ] as const)('le jet dévié ne se compare pas deux fois à la cible visée, %s (EW 19 l.66)', (_n, xDeC, aire, siege) => {
    const banc = attaqueOuverte({ ...ARC, qualities: [{ id: ZONE, value: aire }, { id: JET }] }, 6, { engagedWith: ['C'] }, { aTrois: true, catalogue: CAT_JET });
    const g = banc.getState;
    const de = (id: string) => g().battle!.combatants.find((c) => c.id === id)!;
    de('C').pos = { x: xDeC, y: 0 };
    Object.assign(de('D'), { pos: { x: 3, y: 0 }, engagedWith: [] });
    if (siege) banc.setState({ net: { ...g().net, gmSeat: 0 } });
    const jets: string[] = [];
    const taire = bus.on(EVT.TEST_JETE, ({ porteur }) => { jets.push(porteur!); });
    let etapes: string[];
    try {
      imposerLesD100(60, 45);
      lancerLAttaque(g());
      if (siege) { g().jetValider('cascade'); imposerLesD100(45); jouerLaDefense(g); }
      else { expect(frappe(banc).victimes, 'prémisse : dévié').toEqual(['C']); g().jetValider('cascade'); }
      etapes = derouler(banc);
    } finally { taire(); }
    expect(auJournal(banc, 'tirDevieDansLaMelee'), 'prémisse : dévié').toBe(1);
    expect(jets.filter((p) => p === 'B'), 'la cible visée').toEqual(['B']);
    expect([...jets, ...etapes.filter((e) => e.startsWith('esquiveDuJet')).map((e) => e.split(':')[1])], 'le traversé').toContain('D');
    expect(etapes.filter((e) => e.startsWith('esquiveDuJet:B'))).toEqual([]);
  });

  it.each([['réussi sans le bonus', 66, false], ['au seul bonus', 88, true]] as const)('dans le tas, %s : le double reste un Critique, sans Maladresse', (_n, de, reussiteDueAuBonus) => {
    const banc = attaqueOuverte(ARC, 6, {}, { aTrois: true, dansLeTas: true });
    imposerLesD100(de, 50);
    lancerLAttaque(banc.getState());
    expect(frappe(banc).touche).toMatchObject({ hit: true, critical: true, incidents: [{ genre: 'tirDansLeTas', reussiteDueAuBonus }] });
    banc.getState().jetValider('cascade');
    expect(derouler(banc).filter((e) => e.startsWith('jetDeMaladresse'))).toEqual([]);
  });

  it('au 5e, aucun double ne dévie ; le 9 du Test joué fait la Maladresse d’une arme Dangereuse (LDB 62 l.313)', () => {
    const tirer = (de: number, cases: number, qualities: Weapon['qualities'] = []) => {
      const banc = attaqueOuverte({ ...ARC, qualities }, cases, {}, { catalogue: CAT_5E });
      imposerLesD100(de, 50);
      lancerLAttaque(banc.getState());
      return banc;
    };
    for (let de = 11; de < 100; de += 11) for (const cases of [2, 6]) expect(frappe(tirer(de, cases)).victimes, `dé ${de}`).toEqual(['B']);
    const banc = tirer(19, 6, [{ id: 'dangereuse' }]);
    expect(frappe(banc), 'prémisse').toMatchObject({ victimes: ['C'], touche: { attackerRoll: 19, critical: false, echangeVise: { attackerRoll: 91 } } });
    banc.getState().jetValider('cascade');
    expect(derouler(banc).filter((e) => e.startsWith('jetDeMaladresse'))).toEqual(['jetDeMaladresse:A']);
  });
});
