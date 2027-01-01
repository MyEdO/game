import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { applyOps } from '../engine/ops';
import { charDRBonusOf } from '../engine/ops/passifs';
import { drDesEffets, testStatePenalty } from '../engine/porteeDUnTest';
import { poserLEtat } from '../engine/poseDesEtats';
import { testValue, testValueParts } from '../engine/skills';
import { contexteDeBord } from './monde/shipPostes';
import { crewRoleValue, crewTestModOf } from '../engine/crewMorale';
import { entreeDe, regle } from '../data/schemas/catalogue/catalogue';
import { fenetreDeLaChanson } from './combat/chansonDeMarin';
import { fermetureDuReglage } from './rollFlowSpecs';
import { endShanty } from './finDuChant';
import {
  applyShantyToCrew,
  quartIndex,
} from './shipCrew';
import { etapeDeLaChanson } from './conseilDeBord';
import { jouerLIssueDuTest } from './declenchement';
import { resolveFlowTest } from './combat/triggeredTest';
import { makeRNG } from '../engine/dice';
import { deFixe } from '../engine/dice.testkit';
import { rollBatchParticipant } from './jetDeLEtape';
import { ECHEC_SANS_JET, evaluateTest, cibleDuTest } from '../engine/tests';
import { issueDeTest } from '../engine/issueDeTest';
import { EMPTY_FLOW } from '../engine/flowCore';
import { propulsionsDuNavire } from '../engine/shipBuild';

import { sommeDesModificateursDR, type Combatant, type SkillInstance } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { FIN } from '../engine/journal.testkit';
import { skillDRBonus } from '../engine/drDuPorteur.testkit';
import { jeterLeRole } from './equipageEnCombat.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() }); });
const catalogue = () => banc.getState().catalogue;
const navigation = () => propulsionsDuNavire('cogue', undefined, 'maritime', catalogue())[0].competence;

/**
 * #34 — CHANSONS DE MARIN (MDG 39 l.32-40 Talent + MDG 41 l.67-97 liste) : vocabulaire GÉNÉRIQUE
 * (crewTestMod / skillDRBonus & charDRBonus temporisés / ignoreStatePenalties{count}), flux
 * d'activation (choix de chanson + Test de Divertissement (Chant), 1 chanson par quart), fin de
 * chant sur Dégâts (MDG 39 l.38), et « Commandant émérite » (l.50-54) sur les Tests d'équipage.
 */
const chars = { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({ id, name: id, camp: 'groupe', characteristics: { ...chars },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], items: [], skills: [], talents: [], weapons: [],
    fortune: 2, resilience: 2,
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos: { x: 5, y: 5 }, ...over })) as unknown as Combatant;

describe('Vocabulaire des chansons (ops génériques → ActiveEffect)', () => {
  it('crewTestMod +10 (« Naviguons tous ensemble », MDG 41 l.77) → crewRoleValue du marin +10', () => {
    const c = mk('m1', { skills: [{ id: 'voile', spec: 'cogue', characteristic: 'agilite', advances: 20 } as SkillInstance] });
    const base = crewRoleValue(c, entreeDe('crewRoles', 'timonier', catalogue())!, navigation(), undefined, catalogue()).value!;
    applyOps(c, [{ op: 'crewTestMod', mod: 10 }], { auteurId: null, idNeuf: idsDeTest, label: 'Chanson', defaultUntilTime: 100 });
    expect(crewTestModOf(c)).toBe(10);
    expect(crewRoleValue(c, entreeDe('crewRoles', 'timonier', catalogue())!, navigation(), undefined, catalogue()).value).toBe(base + 10);
  });

  it('skillDRBonus appliqué (« Jacques Bret », MDG 41 l.81) → lu par le lecteur skillDRBonus (effets actifs)', () => {
    const c = mk('m2');
    expect(skillDRBonus(c, { id: 'corps-a-corps' })).toBe(0);
    applyOps(c, [{ op: 'skillDRBonus', skill: { id: 'corps-a-corps' }, bonus: 1 }], { auteurId: null, idNeuf: idsDeTest, label: 'Chanson', defaultUntilTime: 100 });
    expect(skillDRBonus(c, { id: 'corps-a-corps' })).toBe(1);
    expect(skillDRBonus(c, { id: 'calme' })).toBe(0); // pas de fuite vers une autre Compétence
  });

  it('charDRBonus Soc (« Camarades d’équipage », MDG 41 l.89) → charDRBonusOf', () => {
    const c = mk('m3');
    applyOps(c, [{ op: 'charDRBonus', characteristic: 'sociabilite', bonus: 1 }], { auteurId: null, idNeuf: idsDeTest, label: 'Chanson', defaultUntilTime: 100 });
    expect(sommeDesModificateursDR(charDRBonusOf(c, 'sociabilite', catalogueDuProcessus()))).toBe(1);
    expect(sommeDesModificateursDR(charDRBonusOf(c, 'force-mentale', catalogueDuProcessus()))).toBe(0);
  });

  it('ignoreStatePenalties{count:1} (« Les dames de L’Anguille », MDG 41 l.97) : ignore le PIRE État, pas les autres', () => {
    const c = mk('m4');
    poserLEtat(c, 'empoisonne', 1, catalogueDuProcessus(), { auteur: null }); // −10
    expect(testStatePenalty(c, { id: 'calme' })).toBe(-10);
    applyOps(c, [{ op: 'ignoreStatePenalties', count: 1 }], { auteurId: null, idNeuf: idsDeTest, label: 'Chanson', defaultUntilTime: 100 });
    expect(testStatePenalty(c, { id: 'calme' })).toBe(0); // l'unique État est ignoré
    poserLEtat(c, 'extenue', 1, catalogueDuProcessus()); poserLEtat(c, 'extenue', 1, catalogueDuProcessus()); // Exténué ×2 = −20 (pire) ; Empoisonné −10 reste
    expect(testStatePenalty(c, { id: 'calme' })).toBe(-10); // le pire (−20) ignoré → le suivant s'applique
  });
});

// ── Flux d'activation (Talent, MDG 39 l.32-40) ──
const CHANT = {
  id: 'chant-de-la-fixture-6926', type: 'sea-shanties', label: 'Chant (fixture)', desc: 'Chant de la fixture.', source: { book: 'livre-de-test', page: 1 },
  crewOps: [{ op: 'skillDRBonus', skill: { id: 'corps-a-corps' }, bonus: 1 }],
} satisfies NonNullable<LivreDeTest['sea-shanties.json']>[number];
const AUTRE_CHANT = { ...CHANT, id: 'autre-chant-de-la-fixture', label: 'Autre chant (fixture)', crewOps: [{ op: 'crewTestMod', mod: 10 }] } satisfies NonNullable<LivreDeTest['sea-shanties.json']>[number];
const singer = (): Combatant => mk('barde', {
  characteristics: { ...chars, sociabilite: 50 },
  skills: [{ id: 'divertissement', spec: 'chant', characteristic: 'sociabilite', advances: 20 } as SkillInstance],
  talents: [{ talentId: 'chanson-de-marin', spec: CHANT.id, times: 1 }],
});
const marin = (): Combatant => mk('marin', { skills: [{ id: 'voile', characteristic: 'agilite', advances: 10 } as SkillInstance] });
const ship = (over: Partial<Combatant> = {}): Combatant =>
  mk('ship', { camp: 'groupe', bodyShape: 'vehicule', creatureId: 'coracle', crewIds: ['barde', 'marin'], ...over });

/** La chanson ouverte par `chanterLaChanson`, le chanteur connaissant `connues`. */
function openShanty(connues: readonly string[] = [CHANT.id]) {
  const barde = { ...singer(), talents: connues.map((spec) => ({ talentId: 'chanson-de-marin', spec, times: 1 })) };
  seedBattleRng(3);
  banc.setState({
    battle: { combatants: [ship(), barde, marin(), mk('ennemi', { camp: 'ennemis' })], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
    party: [barde, marin()], facing: { ship: 'N' }, scene: null as never, gameTime: 0,
  });
  banc.getState().chanterLaChanson('ship');
}
const etape = () => etapeDeLaChanson(banc.getState());
/** Le Test réussi d'office (Résilience), puis validé. */
function reussir() {
  banc.getState().jetForcerLaReussite('cascade', etape()!.id);
  banc.getState().jetValider('cascade');
}
const surLePont = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

describe('Flux « Chanson de marin » (Talent, MDG 39 l.32-40)', () => {
  beforeEach(() => { banc = ouvrirLeBanc({ desFixes: true, catalogue: catalogueDeTest({ ...livreDe(catalogueDuBanc()), 'sea-shanties.json': [CHANT, AUTRE_CHANT] }) }); });

  it('chanterLaChanson ouvre l’étape du chanteur (le marin au Talent) ; UNE chanson connue : rien à régler', () => {
    openShanty();
    expect(etape()).toMatchObject({ actorId: 'barde', label: CHANT.label, meta: { chanson: CHANT.id, navire: 'ship' } });
    expect(fermetureDuReglage(banc.getState, 'cascade', 'chanson', etape()!.id)).toBe('nonOffert');
  });

  it('DEUX chansons connues : la fenêtre les offre, et l’étape entonne la retenue', () => {
    openShanty([CHANT.id, AUTRE_CHANT.id]);
    const { id } = etape()!;
    const offre = () => fenetreDeLaChanson(banc.getState())?.chanson;
    expect(offre()).toMatchObject({ choisie: CHANT.id, options: [{ valeur: CHANT.id }, { valeur: AUTRE_CHANT.id }] });
    banc.getState().jetRegler('cascade', 'chanson', AUTRE_CHANT.id, id);
    expect(etape()).toMatchObject({ id, label: AUTRE_CHANT.label, meta: { chanson: AUTRE_CHANT.id } });
    expect(offre()?.choisie).toBe(AUTRE_CHANT.id);
    reussir();
    expect(surLePont('barde').singingShanty?.shantyId).toBe(AUTRE_CHANT.id);
    expect(crewTestModOf(surLePont('marin'))).toBe(10);
    expect(skillDRBonus(surLePont('marin'), { id: 'corps-a-corps' })).toBe(0);
  });

  it('réussite → l’effet couvre TOUT l’équipage (3 min + DR) ; le quart est consommé (MDG 39 l.40)', () => {
    openShanty();
    reussir();
    for (const id of ['barde', 'marin']) expect(skillDRBonus(surLePont(id), { id: 'corps-a-corps' })).toBe(1);
    expect(surLePont('ship').lastShantyQuart).toBe(quartIndex(0, catalogueDuProcessus()));
    expect(surLePont('barde').singingShanty?.shantyId).toBe(CHANT.id);
    delete surLePont('barde').singingShanty;
    banc.getState().chanterLaChanson('ship');
    expect(etape()).toBeUndefined();
  });

  it('échec → aucun effet, et le quart est consommé (MDG 39 l.40)', () => {
    openShanty();
    const { id } = etape()!;
    banc.getState().jetLancer('cascade', id);
    banc.getState().jetImposerLeResultat('cascade', 99, id);
    banc.getState().jetValider('cascade');
    expect(surLePont('barde').singingShanty).toBeUndefined();
    expect(skillDRBonus(surLePont('marin'), { id: 'corps-a-corps' })).toBe(0);
    expect(surLePont('ship').lastShantyQuart).toBe(quartIndex(0, catalogueDuProcessus()));
  });

  it('fin de chant sur Dégâts (MDG 39 l.38) : endShanty retire l’effet de TOUT l’équipage, et dit sa fin sur chaque porteur', () => {
    openShanty();
    reussir();
    const st = banc.getState();
    const bard = st.battle!.combatants.find((c) => c.id === 'barde')!;
    const marinC = st.battle!.combatants.find((c) => c.id === 'marin')!;
    const chant = { kind: 'chansonDeMarin', id: CHANT.id } as const;
    expect(endShanty(banc.getState, bard)).toEqual([FIN(bard, CHANT.label, chant), FIN(marinC, CHANT.label, chant)]);
    for (const c of st.battle!.combatants) expect(skillDRBonus(c, { id: 'corps-a-corps' })).toBe(0);
    expect(bard.singingShanty).toBeUndefined();
  });

  /** L'entonne, puis fait jouer `test` au barde ; chante-t-il encore, et son équipage en profite-t-il ? */
  const apres = (test: (barde: Combatant) => void): boolean[] => {
    openShanty();
    reussir();
    test(surLePont('barde'));
    return [!!surLePont('barde').singingShanty, skillDRBonus(surLePont('marin'), { id: 'corps-a-corps' }) > 0];
  };
  const FINI = [false, false], TIENT = [true, true];

  it.each([['perdu', FINI], ['gagne', TIENT], [undefined, TIENT]] as const)('Test opposé %s, son dé raté dans les trois cas : le chant %j (l.38)', (oppose, attendu) => {
    expect(apres((barde) => jouerLIssueDuTest(banc.getState, barde, {
      issue: issueDeTest(ECHEC_SANS_JET, { requis: 0 }, banc.getState().catalogue), de: 80, jet: { porteur: barde.id, teste: { characteristic: 'force' } }, set: banc.setState, ...(oppose ? { oppose } : {}),
    }))).toEqual(attendu);
  });

  it.each([[99, FINI], [1, TIENT]] as const)('Test opposé joué à sa fenêtre, son dé à %i (l.38)', (de, attendu) => {
    expect(apres((barde) => {
      resolveFlowTest(
        { get: banc.getState, set: banc.setState, target: barde, caster: surLePont('ennemi'), label: 'Bras de fer' },
        { kind: 'test', test: { characteristic: 'force', difficulty: 'intermediaire', opposed: { attacker: 'force' } }, reussite: EMPTY_FLOW, echec: EMPTY_FLOW },
        EMPTY_FLOW,
      );
      const { id } = banc.getState().pendingCascade!.participants[0];
      banc.getState().jetLancer('cascade', id);
      banc.getState().jetImposerLeResultat('cascade', de, id);
      banc.getState().jetValider('cascade');
    })).toEqual(attendu);
  });

  it('les effets de chant portent effectId === shantyId ; endShanty retire PAR effectId (pas par libellé)', () => {
    openShanty();
    reussir();
    const st = banc.getState();
    const bard = st.battle!.combatants.find((c) => c.id === 'barde')!;
    const marinC = st.battle!.combatants.find((c) => c.id === 'marin')!;
    const shantyId = bard.singingShanty!.shantyId;
    const { label } = CHANT;
    for (const c of [bard, marinC]) {
      expect((c.activeEffects ?? []).length).toBeGreaterThan(0);
      expect((c.activeEffects ?? []).every((e) => e.effectId === shantyId)).toBe(true);
    }
    // DÉCOY : effet ÉTRANGER dont le LIBELLÉ collisionne avec celui de la chanson mais SANS le bon effectId.
    marinC.activeEffects = [...(marinC.activeEffects ?? []), { label, bonus: 3, characteristic: 'force-mentale', duration: { scale: 'permanent' } } as never];
    endShanty(banc.getState, bard);
    expect((marinC.activeEffects ?? []).some((e) => e.label === label && e.bonus === 3)).toBe(true); // le décoy survit
    expect((marinC.activeEffects ?? []).some((e) => e.effectId === shantyId)).toBe(false); // le vrai effet de chant est parti
  });

  it('QUART = 4 h : au quart suivant, on peut de nouveau chanter', () => {
    openShanty();
    reussir();
    banc.setState({ gameTime: regle('mer-quart-minutes', banc.getState().catalogue) }); // quart suivant
    const bard = banc.getState().battle!.combatants.find((c) => c.id === 'barde')!;
    delete bard.singingShanty; // le chant précédent est fini
    banc.getState().chanterLaChanson('ship');
    expect(etape()).toBeDefined();
  });
});

describe('« Suivez le capitaine » : captainOps sur le SEUL titulaire du rôle Capitaine (MDG 41 l.99-101)', () => {
  it('applyShantyToCrew pose le +20 Soc sur le capitaine, pas sur les autres', () => {
    seedBattleRng(3);
    const capitaine = mk('cap', { skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 } as SkillInstance] });
    const mousse = marin();
    const hull = mk('ship', { camp: 'neutre', bodyShape: 'vehicule', creatureId: 'coracle', crewIds: ['cap', 'marin'] });
    banc.setState({
      battle: { combatants: [hull, capitaine, mousse], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [capitaine, mousse], facing: {}, scene: null as never, gameTime: 0,
    });
    applyShantyToCrew(banc.getState, hull, capitaine, 'suivez-le-capitaine', 2);
    expect((capitaine.activeEffects ?? []).some((e) => e.testMod === 20 && e.testModChar === 'sociabilite')).toBe(true);
    expect((capitaine.activeEffects ?? []).map((e) => e.testModContexte)).toEqual(['equipage']);
    expect((mousse.activeEffects ?? []).length).toBe(0);
    expect(entreeDe('seaShanties', 'suivez-le-capitaine', catalogue())!.captainOps).toBeTruthy();
  });

  /** MUTATION : rétablir la ligne de texte `crew.noCaptain` (`applyShantyToCrew`, `shipCrew.ts`) — l'entrée typée manque. */
  it('sans marin au rôle Capitaine, la chanson reste sans objet pour ce rôle (#4574)', () => {
    seedBattleRng(3);
    const chanteur = mk('chanteur');
    const hull = mk('ship', { camp: 'neutre', bodyShape: 'vehicule', creatureId: 'coracle', crewIds: [] });
    banc.setState({
      battle: { combatants: [hull, chanteur], order: ['ship'], turn: 0, round: 1, acted: false, log: [] } as never,
      party: [chanteur], facing: {}, scene: null as never, gameTime: 0,
    });
    const lignes = applyShantyToCrew(banc.getState, hull, chanteur, 'suivez-le-capitaine', 2);
    expect(lignes.filter((e) => e.sorte === 'sansObjet')).toEqual([
      { sorte: 'sansObjet', nom: entreeDe('seaShanties', 'suivez-le-capitaine', catalogue())!.label, raison: { motif: 'roleSansTitulaire', role: 'capitaine' } },
    ]);
  });
});

describe('un bonus de chanson ne joue que dans sa circonstance (MDG 41 l.89-101)', () => {
  const COMMANDEMENT = { skill: { id: 'commandement' } } as const;
  const chanter = (c: Combatant, ops: object[]): Combatant => { applyOps(c, ops as never, { auteurId: null, idNeuf: idsDeTest, label: 'Chanson', defaultUntilTime: 100 }); return c; };
  const officier = () => mk('cap', { skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 } as SkillInstance] });

  it('+20 de Sociabilité envers l’équipage, apaisement compris ; rien envers un autre', () => {
    const c = chanter(officier(), [{ op: 'testMod', amount: 20, characteristic: 'sociabilite', contexte: 'equipage' }]);
    const valeur = (contexte?: 'equipage' | 'apaiserLEquipage') => testValue(c, { ...COMMANDEMENT, contexte }, undefined, catalogue());
    expect([valeur(), valeur('equipage'), valeur('apaiserLEquipage')]).toEqual([50, 70, 70]);
    for (const contexte of [undefined, 'equipage'] as const) {
      const parts = testValueParts(c, { ...COMMANDEMENT, contexte }, undefined, catalogue()).reduce((n, l) => n + l.value, 0);
      expect(50 + parts).toBe(valeur(contexte));
    }
    expect(crewRoleValue(c, entreeDe('crewRoles', 'capitaine', catalogue())!, navigation(), undefined, catalogue()).value).toBe(70);
  });

  it('+1 DR à l’apaisement seul, +20 contre l’endormissement seul', () => {
    const c = chanter(officier(), [{ op: 'testMod', amount: 1, unite: 'dr', contexte: 'apaiserLEquipage' }, { op: 'testMod', amount: 20, contexte: 'endormissement' }]);
    expect((['apaiserLEquipage', 'equipage', undefined] as const).map((contexte) => drDesEffets(c, { contexte }, catalogue()).map((l) => l.dr))).toEqual([[1], [], []]);
    expect((['endormissement', undefined] as const).map((contexte) => testValue(c, { characteristic: 'endurance', contexte }, undefined, catalogue()))).toEqual([50, 30]);
  });

  it('le Test se dit envers l’équipage quand la même coque porte les deux', () => {
    const bord = [mk('ship', { crewIds: ['cap', 'marin'] }), officier(), marin(), mk('passant')];
    expect(contexteDeBord(bord, 'cap', 'marin', 'equipage')).toEqual({ contexte: 'equipage' });
    expect([contexteDeBord(bord, 'cap', 'passant', 'equipage'), contexteDeBord(bord, 'passant', 'cap', 'equipage')]).toEqual([{}, {}]);
  });
});

describe('Commandant émérite (MDG 39 l.50-54) — +niveau DR aux Tests d’équipage', () => {
  const cap = (times: number): Combatant => mk('cap', {
    characteristics: { ...chars, sociabilite: 60 },
    skills: [{ id: 'commandement', characteristic: 'sociabilite', advances: 20 } as SkillInstance],
    talents: [{ talentId: 'commandant-emerite', times }],
  });

  it('le contexte `equipage` ouvre le Talent au Test, les DR d’effet de sa Compétence et de sa Caractéristique avec lui (MDG 39 l.54, MDG 41 l.81, l.85)', () => {
    const porteur = Object.assign(cap(2), { activeEffects: [{ label: 'Chansons', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'commandement' }, bonus: 1 }, { characteristic: 'sociabilite', bonus: 3 }] }] });
    banc.setState({ party: [porteur as never] });
    const jet = (contexte?: 'equipage') => rollBatchParticipant({ id: 'cap', teste: { skill: { id: 'commandement' } }, difficulty: 'intermediaire', base: 80, target: 80, result: null, ...(contexte ? { contexte } : {}) }, deFixe(30)).sl;
    expect([jet('equipage'), jet()]).toEqual([5 + 2 + 1 + 3, 5 + 1 + 3]);
  });

  /** Le jet au dé 1 du rôle `role` tenu par `c`, lu par la porte des jets de la partie. */
  const auRole = (c: Combatant, role: string): number => {
    banc.setState({ party: [c as never] });
    return jeterLeRole(banc.getState, c, role, deFixe(1)).sl;
  };

  it('+niveau pour le rôle Capitaine (Commandement) ; 0 pour un rôle sans Talent', () => {
    expect(auRole(cap(2), 'capitaine') - auRole(cap(0), 'capitaine')).toBe(2);
    expect(auRole(cap(2), 'mousse') - auRole(cap(0), 'mousse')).toBe(0); // le Talent vise Commandement
  });

  it('le +DR ne s’applique QUE sur un jet RÉUSSI (règle LDB 10 l.19)', () => {
    // valeur 80 : succès quasi garanti avec ce seed ; on vérifie sl = DR de base + niveau.
    const c = cap(3);
    c.characteristics.sociabilite = 80;
    banc.setState({ party: [c as never] });
    const withTalent = jeterLeRole(banc.getState, c, 'capitaine', makeRNG(11));
    const sans = { ...c, talents: [] } as Combatant;
    banc.setState({ party: [sans as never] });
    const without = jeterLeRole(banc.getState, sans, 'capitaine', makeRNG(11));
    expect(withTalent.roll).toBe(without.roll); // même dé (même seed)
    if (evaluateTest(withTalent.roll, cibleDuTest(withTalent.target)).success) expect(withTalent.sl).toBe(without.sl + 3);
    else expect(withTalent.sl).toBe(without.sl); // raté → pas de bonus
  });
});
