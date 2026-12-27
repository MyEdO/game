/**
 * LES JETS EN VUE (`jetsEnVue`) — la classe des fenêtres à jet : chaque modale qui déclare un flux de jet
 * (`ModalDef.flux`), chaque étape-jet hôte de cascade (`HostJet`) et chaque interaction de
 * cascade qui lance un dé rend, une fois le dé tombé, une ligne avec d100, cible, DR et verdict (la ligne tirée
 * pour une table) ; un Test opposé rend sa ligne gagnante et son DR net. Le duel est celui de
 * `combatDeTest.testkit.ts` ; les deux témoins du dôme passent par la surface de la partie.
 */
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { creerPartie, etatInitialDuJeu, jetsEnVue, type EntreesDeLaPartie, type EtatDeJeu, type Jeu, type JetEnVue, type LigneDeJet } from './index';
import { auContact, heroDuDuel } from './combatDeTest.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { testScene } from '../scenes/test-fixture';
import { MODAL_DEFS, type ModalDef, type ModalKey } from './modalArbiter';
import { FLOW_VERBS, type FlowKey } from './flowVerbs';
import type { HostJet } from './slotsDeJet';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { PendingAttack } from './pendings/attaque';
import { fenetreDuJeu } from './combatAuto';
import { rollCrewRole } from '../engine/crewMorale';
import { makeRNG } from '../engine/dice';
import { CRIT_TABLE_IDS } from './combat/critique';
import { tableStepDef } from './cascade';
import { evaluateTest, type TestResult, cibleDuTest } from '../engine/tests';
import type { AttackResult, RollBreakdown } from '../engine/combat';
import type { TestNomme } from '../engine/reglesChiffrees';
import { fixtureText } from '../i18n/fixtureText';
import { TESTE_DE_TEST } from './cascade.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { castInfoIsPrayer } from '../engine/magic';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc()));
const ENTREES: EntreesDeLaPartie = { graine: 7, catalogue: CATALOGUE, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

/** Le duel ouvert, au tour du héros. */
function leDuel() {
  const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
  ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
  for (const type of ['jetLancer', 'fenetreFermer'] as const) ouverture.envoyer({ type, args: ['cascade'] }); // les dés de naissance des Mutants, à leur graine
  ouverture.envoyer({ type: 'fenetreValider', args: ['debutDuRound'] });
  const garde = ouverture.etat();
  ouverture.fermer();
  const contact = auContact(garde);
  return { ...contact, etat: { ...garde, ...contact.patch } as Jeu };
}

const { H, E, etat: BASE } = leDuel();

const tr = (roll: number, target: number): TestResult => ({ ...evaluateTest(roll, cibleDuTest(target)), base: target });
const bd = (label: string, roll: number, target: number): RollBreakdown => {
  const t = evaluateTest(roll, cibleDuTest(target));
  return { label, base: target, modifier: 0, target, roll, sl: t.sl, success: t.success, difficulty: 'intermediaire' };
};
const jet = (roll: number, target: number) => { const t = evaluateTest(roll, cibleDuTest(target)); return { roll, target, sl: t.sl, success: t.success }; };
const RESISTANCE = { skill: { id: 'resistance' } };
const TEST: TestNomme = { skill: { id: 'athletisme' }, difficulty: 'intermediaire', label: 'Course' };
const COUP: AttackResult = {
  hit: true, attackerRoll: 21, netSL: 2, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
  attackerDetail: bd('Corps à corps', 21, 45), defenderDetail: { ...bd('Esquive', 60, 40), mode: 'esquive' },
};
const ATTAQUE: PendingAttack = { passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: COUP, defenseEnv: { parade: [], esquive: [] } };

/** Une cascade d'une étape. */
const cascade = (step: CascadeStep, cursor = 0): PendingCascade => ({ title: 'Témoin', cursor, seq: 1, purpose: 'combat', participants: [step] });
const etapeHote = (jetHote: HostJet, extra: Pick<CascadeStep, 'groupOwner'> = {}): CascadeStep => ({ id: `hote-${jetHote}`, kind: 'testDeclenche', actorId: H.id, jet: jetHote, label: fixtureText(`hote-${jetHote}`), ...extra });

/** `patch` en thunk quand il lit une table du jeu, posée à l'ouverture de la partie. */
interface Fixture { patch: Partial<Jeu> | (() => Partial<Jeu>); flux: readonly JetEnVue['flux'][]; oppose?: true }

/** Les modales du registre qui déclarent un flux de jet (`ModalDef.flux`) : leur état, le dé tombé. */
const FENETRES_A_JET: Partial<Record<ModalKey, Fixture>> = {
  manoeuvreDuNavire: { patch: { pendingShipManeuver: { shipId: 'nef', turnSteps: 0, participants: [{ id: H.id, roleId: 'timonier', essential: true, navigation: { id: 'navigation' }, contexte: 'equipage', result: jet(40, 45) }] } }, flux: ['manoeuvreDuNavire'] },
  tirDeBatterie: { patch: { pendingShipBattery: { passe: PASSE, shipId: 'nef', targetId: 'autre', side: 'babord', participants: [{ id: H.id, roleId: 'capitaine', essential: false, navigation: { id: 'navigation' }, contexte: 'equipage', result: jet(40, 45) }] } }, flux: ['tirDeBatterie'] },
  chansonDeMarin: { patch: { pendingShanty: { shipId: 'nef', singerId: H.id, shantyId: 'x', result: jet(40, 45) } }, flux: ['chansonDeMarin'] },
  infirmerie: {
    patch: {
      medic: {} as NonNullable<Jeu['medic']>,
      pendingSurgery: { healerId: H.id, targetId: H.id, ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, intBonus: 3, target: 40, roll: 33, success: verdictFixe(true), sl: drFixe(0), drCible: 3, cumDR: 0 },
    },
    flux: ['chirurgie'],
  },
  soins: { patch: { pendingHeal: { healerId: H.id, healerName: fixtureText(H.label), targetId: H.id, mode: 'blessures', intBonus: 3, test: 'guerison', fourniture: null, skillValue: 40, difficulty: 'intermediaire', ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, target: 40, roll: 33, success: verdictFixe(true), sl: drFixe(0) } }, flux: ['soins'] },
  activite: {
    patch: {
      pendingActivity: {
        heroId: H.id, kind: 'catalog', label: 'Revenus', skillLabel: 'Commandement', teste: { skill: { id: 'commandement' } }, skillValue: 40, difficulty: 'intermediaire', ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, roll: 30, target: 40, sl: drFixe(1), success: verdictFixe(true),
      },
    },
    flux: ['activite'],
  },
  etalLot: { patch: { pendingEtalLot: { label: 'Étal', lot: { cible: 'land' }, participants: [{ id: 'q', label: 'Quantité', spec: { n: 1, sides: 6 }, value: 4, interactive: true, result: null }] } } as Partial<Jeu>, flux: ['etalLot'] },
};

/** Chaque étape-JET hôte de cascade (`HostJet`) et les flux que sa fenêtre héberge. Table TOTALE. */
const ETAPES_HOTES: Record<HostJet, Fixture> = {
  attaque: { patch: { pendingCascade: cascade(etapeHote('attaque')), pendingAttack: ATTAQUE }, flux: ['attaque'], oppose: true },
  defense: {
    patch: {
      pendingCascade: cascade(etapeHote('defense')),
      pendingDefense: { attackerId: E.id, defenderId: H.id, weapon: E.weapons[0], location: null, defenseEnv: { parade: [], esquive: [] }, atk: tr(21, 45), mode: 'esquive', def: tr(60, 40), result: { ...COUP, attackerDetail: bd('Attaque', 21, 45) }, suite: { mode: 'pilotee', pa: { ...ATTAQUE, attackerId: E.id, targetId: H.id } } },
    },
    flux: ['defense'],
    oppose: true,
  },
  incantation: {
    patch: {
      pendingCascade: cascade(etapeHote('incantation')),
      pendingCast: { casterId: E.id, targetId: H.id, spellId: 'alerte', missile: false, result: { cast: true, roll: 21, target: 45, sl: drFixe(2), isCritical: false, isFumble: false } },
      pendingCastOpposition: { test: { characteristic: 'force-mentale' }, participants: [{ id: H.id, ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, result: { oppose: tr(30, 40), resisted: true, margin: 1 } }] },
    },
    flux: ['incantation', 'opposition'],
  },
  test: { patch: { pendingCascade: cascade(etapeHote('test')), pendingTest: { sujet: TESTE_DE_TEST, actorId: H.id, label: 'Escalade', skillValue: 40, difficulty: 'intermediaire', requireSL: 0, target: 40, roll: 25, success: verdictFixe(true), sl: drFixe(1) } }, flux: ['test'] },
  testEtendu: {
    patch: {
      pendingCascade: cascade(etapeHote('testEtendu')),
      pendingExtendedTest: { actorId: H.id, label: 'Porte', skillLabel: 'Force', characteristic: 'force', target: 45, drCible: 4, total: 0, rounds: [{ id: 'r1', result: { target: 45, roll: 21, sl: drFixe(2), success: verdictFixe(true) } }] },
    },
    flux: ['testEtendu'],
  },
  desengagement: {
    patch: { pendingCascade: cascade(etapeHote('desengagement')), pendingDisengage: { moverId: H.id, foeId: E.id, canSacrifice: false, phase: 'esquive', atk: tr(30, 45), def: tr(20, 40), result: 'reussite' } },
    flux: ['desengagement'],
    oppose: true,
  },
  enfoncerLaPorte: {
    patch: {
      pendingCascade: cascade(etapeHote('enfoncerLaPorte', { groupOwner: true })),
      pendingForceDoor: { label: 'Porte', doorBE: 3, doorB: 10, participants: [{ id: H.id, result: { roll: 21, target: 45, sl: drFixe(2), damage: 4 } }] },
    },
    flux: ['enfoncerLaPorte'],
  },
};

/** Le coup dans le dos et le Test `fuite` d'une fuite (`disengage`, phase `fuir`). */
const FUITE: Fixture = {
  patch: {
    pendingCascade: cascade(etapeHote('desengagement')),
    pendingDisengage: {
      moverId: H.id, foeId: E.id, canSacrifice: false, phase: 'fuir', atk: null, def: null, result: null,
      fuir: { participants: [{ id: E.id, kind: 'backstab', result: { ...COUP, defenderDetail: undefined } }, { id: H.id, kind: 'touche', test: TEST, jet: jet(66, 40) }] },
    },
  },
  flux: ['fuite'],
};

const PART = { id: H.id, difficulty: 'intermediaire' as const, teste: { skill: { id: 'calme' } }, base: 40, target: 40, result: jet(25, 40) };

/** Les interactions de cascade qui lancent un dé, hors étape hôte. */
const INTERACTIONS: Record<'jet' | 'jetOppose' | 'batch' | 'batchOppose' | 'table' | 'de' | 'bilan', Fixture> = {
  jet: { patch: { pendingCascade: cascade({ id: 'j', kind: 'testDeclenche', actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire', teste: RESISTANCE, target: 45, base: 45, result: jet(30, 45) }) }, flux: ['cascade'] },
  jetOppose: {
    patch: { pendingCascade: cascade({ id: 'j', kind: 'testDeclenche', actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire', teste: RESISTANCE, target: 45, base: 45, result: { ...jet(30, 45), success: verdictFixe(true) }, meta: { opposed: { aT: tr(40, 50), attackerId: E.id, attackerName: fixtureText(E.label) } } }) },
    flux: ['cascade'],
    oppose: true,
  },
  batch: { patch: { pendingCascade: cascade({ id: 'b', kind: 'testDeclencheEnBande', groupOwner: true, aggregate: 'none', participants: [{ ...PART, label: 'Calme' }] }) }, flux: ['cascadeEnBande'] },
  batchOppose: {
    patch: { pendingCascade: cascade({ id: 'b', kind: 'testDeclencheEnBande', groupOwner: true, aggregate: 'none', participants: [{ ...PART, label: 'Calme' }], meta: { opposed: { aT: tr(40, 50), attackerId: E.id, attackerName: fixtureText(E.label) } } }) },
    flux: ['cascadeEnBande'],
    oppose: true,
  },
  table: { patch: () => ({ pendingCascade: cascade(tableJetee()) }), flux: ['cascadeTirage'] },
  de: { patch: { pendingCascade: cascade({ id: 'd', kind: 'testDeclenche', actorId: H.id, de: { spec: { n: 2, sides: 10 }, unite: 'm', result: { roll: 7, total: 7 } } }) }, flux: ['cascadeTirage'] },
  bilan: { patch: { pendingCascade: cascade({ id: 'j', kind: 'testDeclenche', actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire', teste: RESISTANCE, target: 45, base: 45, result: jet(30, 45), committed: true }, 1) }, flux: ['cascade'] },
};

function tableJetee(): CascadeStep {
  const tableId = Object.values(CRIT_TABLE_IDS)[0];
  const rangee = tableStepDef(tableId, CATALOGUE)!.rows[0];
  return { id: 't', kind: 'testDeclenche', actorId: H.id, table: { tableId, result: { roll: 5, die: 5, id: rangee.id, lines: [rangee.label ?? rangee.id] } } };
}

/** Le dé d'une ligne est tombé et se lit en entier : d100, cible, DR et verdict ; la ligne tirée d'une table ; le
 *  total d'un dé nu. */
function ligneLue(l: LigneDeJet): boolean {
  if (l.genre === 'test') return !!l.test && l.etat === 'revele' && !!l.jet && Number.isFinite(l.jet.d100) && Number.isFinite(l.jet.dr) && l.jet.verdict === (l.jet.reussi ? 'reussite' : 'echec');
  if (l.genre === 'table') return !!l.table && !!l.jet && Number.isFinite(l.jet.d100) && !!l.jet.ligne;
  return !!l.de && !!l.jet && Number.isFinite(l.jet.total) && !!l.jet.lecture;
}

function verifier(nom: string, f: Fixture): Set<JetEnVue['flux']> {
  const s = { ...BASE, ...(typeof f.patch === 'function' ? f.patch() : f.patch) } as Jeu;
  expect(fenetreDuJeu(s), `${nom} : aucune fenêtre ne tient la main`).not.toBeNull();
  const vues = jetsEnVue(s);
  expect(vues.map((v) => v.flux), `${nom} : les flux rendus`).toEqual(expect.arrayContaining([...f.flux]));
  for (const v of vues) {
    expect(v.lignes.length, `${nom}/${v.flux} : aucune ligne`).toBeGreaterThan(0);
    for (const l of v.lignes) expect(ligneLue(l), `${nom}/${v.flux} : ligne incomplète ${JSON.stringify(l)}`).toBe(true);
  }
  if (f.oppose) {
    const o = vues.find((v) => v.oppose)?.oppose;
    expect(o, `${nom} : le Test opposé ne dit ni la gagnante ni le DR net`).toBeTruthy();
    expect(Number.isFinite(o!.drNet)).toBe(true);
  }
  return new Set(vues.map((v) => v.flux));
}

describe('jetsEnVue — la classe des fenêtres à jet', () => {
  const vus = new Set<JetEnVue['flux']>();
  let partie: ReturnType<typeof creerPartie>;
  beforeAll(() => { partie = creerPartie(BASE as EtatDeJeu, ENTREES); });
  afterAll(() => partie.fermer());

  it('chaque modale du registre qui déclare un flux de jet a sa fixture, et rien d’autre', () => {
    const aJet = (MODAL_DEFS as readonly ModalDef[]).filter((d) => d.flux?.length).map((d) => d.key).sort();
    expect(Object.keys(FENETRES_A_JET).sort()).toEqual(aJet);
  });

  for (const [nom, f] of Object.entries(FENETRES_A_JET)) {
    it(`modale « ${nom} » : chaque ligne lancée dit son dé`, () => { for (const x of verifier(nom, f!)) vus.add(x); });
  }
  for (const [nom, f] of Object.entries(ETAPES_HOTES)) {
    it(`étape-jet « ${nom} » : chaque ligne lancée dit son dé`, () => { for (const x of verifier(nom, f)) vus.add(x); });
  }
  it('fuite : le coup dans le dos et le Test `fuite`', () => { for (const x of verifier('fuite', FUITE)) vus.add(x); });
  for (const [nom, f] of Object.entries(INTERACTIONS)) {
    it(`cascade « ${nom} » : chaque ligne lancée dit son dé`, () => { for (const x of verifier(nom, f)) vus.add(x); });
  }

  it('chaque flux de jet (`FLOW_VERBS`) est rendu par au moins une fixture', () => {
    const manquants = (Object.keys(FLOW_VERBS) as FlowKey[]).filter((k) => !vus.has(k));
    expect(manquants).toEqual([]);
  });

  it('un rôle du Test d’équipage annonce avant son dé la cible sur laquelle il se jette (MDG 14 l.13)', () => {
    const rang = { id: H.id, roleId: 'capitaine', essential: true, navigation: { id: 'navigation' }, contexte: 'equipage', cumul: true } as const;
    const lue = (result: unknown) => jetsEnVue({ ...BASE, pendingShipManeuver: { shipId: 'nef', turnSteps: 0, participants: [{ ...rang, result }] } } as unknown as Jeu)[0].lignes[0];
    const jete = rollCrewRole(H, rang.roleId, rang.navigation, makeRNG(1), true)!.result;
    const [avant, apres] = [lue(null), lue(jete)].map((l) => (l.genre === 'test' ? l : null)!);
    expect(avant.cible).toBeGreaterThan(0);
    expect([avant.jet, avant.cible]).toEqual([null, apres.cible]);
  });

  it('lot d’étal : chaque dé du lot se lit avec sa valeur', () => {
    const s = { ...BASE, ...(FENETRES_A_JET.etalLot!.patch as Partial<Jeu>) } as Jeu;
    expect(jetsEnVue(s)).toMatchObject([{ flux: 'etalLot', sorte: 'de', oppose: null, lignes: [{ genre: 'de', etat: 'revele', qui: null, de: 'Quantité', jet: { naturel: 4, total: 4, lecture: '4' } }] }]);
  });

  it('le dé écarté d’un Test jeté deux fois se dit à côté du dé gardé (VDM 07 l.422)', () => {
    const avec = (deEcarte?: number) => {
      const { result } = ATTAQUE;
      return jetsEnVue({ ...BASE, ...ETAPES_HOTES.attaque.patch, pendingAttack: { ...ATTAQUE, result: { ...result!, attackerDetail: { ...result!.attackerDetail!, deEcarte } } } } as Jeu)[0].lignes.map((l) => (l.genre === 'test' ? l.jet?.ecarte : null));
    };
    expect([avec(12), avec()]).toEqual([[12, undefined], [undefined, undefined]]);
  });

  it('un Test opposé dit la ligne gagnante et le DR net — égalité : aucune gagnante', () => {
    const egalite = { ...BASE, pendingCascade: cascade(etapeHote('desengagement')), pendingDisengage: { moverId: H.id, foeId: E.id, canSacrifice: false, phase: 'esquive', atk: tr(25, 40), def: tr(25, 40), result: 'egalite' } } as Jeu;
    expect(jetsEnVue(egalite)[0].oppose).toEqual({ gagnante: null, drNet: 0 });
    const attaque = jetsEnVue({ ...BASE, ...ETAPES_HOTES.attaque.patch } as Jeu)[0];
    expect(attaque.oppose).toEqual({ gagnante: 0, drNet: 2 });
    expect(attaque.lignes.map((l) => l.qui)).toEqual([H.id, E.id]);
    const preAttaque = jetsEnVue({ ...BASE, ...ETAPES_HOTES.attaque.patch, pendingAttack: { ...ATTAQUE, result: null, defenseEnv: undefined, passe: undefined } } as Jeu)[0];
    expect(preAttaque.lignes[0].reference).not.toBeNull();
    expect(attaque.lignes[0].reference).toEqual(preAttaque.lignes[0].reference);
    expect(attaque.lignes[1].reference).toEqual({ genre: 'competence', id: 'esquive' });

    const defense = { ...BASE, ...ETAPES_HOTES.defense.patch } as Jeu;
    const preDefense = jetsEnVue({ ...defense, pendingDefense: { ...defense.pendingDefense!, def: null, result: null } })[0];
    expect(preDefense.lignes.map((l) => l.reference)).toEqual(jetsEnVue(defense)[0].lignes.map((l) => l.reference));
    expect(preDefense.lignes[1].reference).toEqual({ genre: 'competence', id: 'esquive' });
  });

  it('une réussite forcée de cascade porte son verdict propre sans inventer un gagnant par comparaison', () => {
    const etape: CascadeStep = {
      id: 'force', kind: 'testDeclenche', actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire', teste: RESISTANCE,
      target: 45, base: 45, forcee: true, result: jet(1, 45),
      meta: { opposed: { aT: tr(1, 90), attackerId: E.id, attackerName: fixtureText(E.label) } },
    };
    const [vue] = jetsEnVue({ ...BASE, pendingCascade: cascade(etape) });
    expect(vue).toMatchObject({ sorte: 'oppose', oppose: null });
    expect(vue.lignes[1]).toMatchObject({ etat: 'revele', jet: { verdict: 'reussite', forcee: true } });
  });

  it('le jet critique : la seule Incantation Critique d’un Sort et la Focalisation critique, dé choisi compris (LDB 17 l.68), jamais un autre flux', () => {
    const critiqueDe = (l: LigneDeJet) => (l.genre === 'test' ? l.jet?.critique : undefined);
    const sorts = collectionDuCatalogue('spells', CATALOGUE);
    const sort = sorts.find((x) => !castInfoIsPrayer(x))!;
    const priere = sorts.find((x) => castInfoIsPrayer(x))!;
    const incantation = (spellId: string, isCritical: boolean) => {
      const s = { ...BASE, ...ETAPES_HOTES.incantation.patch } as Jeu;
      const pc = { ...s.pendingCast!, spellId, result: { ...s.pendingCast!.result!, roll: 22, isCritical } };
      return critiqueDe(jetsEnVue({ ...s, pendingCast: pc }).find((v) => v.flux === 'incantation')!.lignes[0]);
    };
    const etape = (kind: CascadeStep['kind'], forcee?: true): CascadeStep => ({
      id: 'f', kind, actorId: H.id, rollLabel: 'Focalisation', difficulty: 'intermediaire', teste: { skill: { id: 'focalisation' } },
      target: 45, base: 45, result: jet(22, 45), meta: { sort: sort.id }, ...(forcee ? { forcee } : {}),
    });
    const cascadeJetee = (step: CascadeStep) => critiqueDe(jetsEnVue({ ...BASE, pendingCascade: cascade(step) })[0].lignes[0]);
    expect({
      sortCritique: incantation(sort.id, true), sortNonCritique: incantation(sort.id, false), priereAuDouble: incantation(priere.id, true),
      focalisation: cascadeJetee(etape('focalisation')), focalisationForcee: cascadeJetee(etape('focalisation', true)), autreEtape: cascadeJetee(etape('testDeclenche')),
    }).toEqual({ sortCritique: true, sortNonCritique: undefined, priereAuDouble: undefined, focalisation: true, focalisationForcee: true, autreEtape: undefined });
  });

  it('le jet figé d’un Test opposé reste à lancer, sans gagnante ni DR net, tant que la réponse n’est pas jetée', () => {
    const s = { ...BASE, pendingCascade: cascade(etapeHote('desengagement')), pendingDisengage: { moverId: H.id, foeId: E.id, canSacrifice: false, phase: 'esquive', atk: tr(20, 50), def: null, result: null } } as Jeu;
    expect(jetsEnVue(s)).toMatchObject([{ flux: 'desengagement', sorte: 'oppose', oppose: null, lignes: [
      { genre: 'test', qui: E.id, test: 'Corps à corps', cible: null, jet: null, etat: 'masque' },
      { genre: 'test', qui: H.id, test: 'Esquive', cible: null, jet: null, etat: 'aJouer' },
    ] }]);
  });

  it('au bilan, une ligne dit ce que son étape résolvait quand son Test ne le dit pas (MyEdO/game#7160)', () => {
    const etape = (id: string, label: string): CascadeStep => ({ id, kind: 'testDeclenche', actorId: H.id, label: fixtureText(label), rollLabel: 'Résistance', difficulty: 'intermediaire', teste: RESISTANCE, target: 45, base: 45, result: jet(30, 45), committed: true });
    const lignes = (cursor: number) => jetsEnVue({ ...BASE, pendingCascade: { ...cascade(etape('a', 'Plaie ouverte'), cursor), participants: [etape('a', 'Plaie ouverte'), etape('b', 'Infection')] } }).flatMap((v) => v.lignes).map((l) => l.objet);
    expect([lignes(2), lignes(0)]).toEqual([['Plaie ouverte', 'Infection'], [undefined]]);
  });
});

describe('jetsEnVue — les deux témoins du dôme, par la surface de la partie', () => {
  const partieSur = (pendingCascade: PendingCascade) => creerPartie({ ...(BASE as EtatDeJeu), pendingCascade }, ENTREES);

  it('« Résistance au Sonné » : après `jetLancer@cascade` puis `jetImposerLeResultat@cascade` à 30, la ligne dit Test, cible, dé, DR et verdict', () => {
    const partie = partieSur(cascade({ id: 'sonne', kind: 'testDeclenche', actorId: H.id, rollLabel: 'Résistance', difficulty: 'intermediaire', teste: RESISTANCE, target: 45, base: 45, result: null }));
    try {
      partie.envoyer({ type: 'jetLancer', args: ['cascade', 'sonne'] });
      partie.envoyer({ type: 'jetImposerLeResultat', args: ['cascade', 30, 'sonne'] });
      const { sl } = evaluateTest(30, cibleDuTest(45));
      expect(jetsEnVue(partie.etat())).toMatchObject([{ flux: 'cascade', sorte: 'simple', oppose: null, lignes: [{ genre: 'test', qui: H.id, test: 'Résistance', cible: 45, etat: 'revele', jet: { d100: 30, dr: sl, verdict: 'reussite' } }] }]);
    } finally {
      partie.fermer();
    }
  });

  it('table : après `jetLancer(\'cascadeTirage\')`, la ligne dit la table, le dé et la ligne tirée', () => {
    const tableId = Object.values(CRIT_TABLE_IDS)[0];
    const partie = partieSur(cascade({ id: 't', kind: 'testDeclenche', actorId: H.id, table: { tableId } }));
    try {
      expect(jetsEnVue(partie.etat())[0].lignes[0], 'avant le tirage : la table, à lancer').toMatchObject({ genre: 'table', jet: null });
      partie.envoyer({ type: 'jetLancer', args: ['cascadeTirage', 't'] });
      const r = partie.etat().pendingCascade!.participants[0].table!.result!;
      expect(jetsEnVue(partie.etat())[0].lignes).toMatchObject([{ genre: 'table', qui: H.id, table: tableStepDef(tableId, CATALOGUE)!.label, etat: 'revele', reference: { genre: 'table', id: tableId }, jet: { d100: r.roll, effectif: r.die, ligne: r.lines[0] } }]);
    } finally {
      partie.fermer();
    }
  });
});

it('lit le même Test de corruption sous deux catalogues privés successifs', () => {
  const id = 'foulee-du-temoin-prive';
  const livre = livreDe(CATALOGUE);
  const a = catalogueDeTest({
    ...livre,
    'skills.json': [
      ...collectionDuCatalogue('skills', CATALOGUE),
      { id, type: 'skills', label: 'Foulée du témoin', characteristic: 'dexterite', acces: 'base', source: { book: 'Témoin' } },
    ],
  });
  const b = catalogueDeTest(livre);
  expect(entreeDe('skills', id, catalogueDu({}))).toBeUndefined();
  const lire = (catalogue: typeof a) => {
    const etat = {
      ...BASE, catalogue,
      pendingCascade: cascadeDeTest([{ id: 'e', kind: 'expositionALaCorruption', label: 'Exposition', actorId: H.id, participants: [{ id: H.id, label: 'Exposition', interactive: true, teste: { skill: { id } }, base: 40, target: 40, result: null }] } as never]),
    };
    return jetsEnVue(etat).find((jet) => jet.flux === 'cascadeEnBande')?.lignes[0];
  };
  expect(lire(a)).toMatchObject({ genre: 'test', test: 'Foulée du témoin', reference: { genre: 'competence', id } });
  expect(lire(b)).toMatchObject({ genre: 'test', test: id, reference: { genre: 'competence', id } });
  expect(lire(a)).toMatchObject({ genre: 'test', test: 'Foulée du témoin' });
  expect(entreeDe('skills', id, catalogueDu({}))).toBeUndefined();
});

it('un jet individuel expose les quatre paliers de navigation avant le lancer, y compris en JSON (#4574)', () => {
  const etape: CascadeStep = { id: 'navigation', kind: 'testDeclenche', actorId: H.id,
    rollLabel: 'Navigation', teste: RESISTANCE, difficulty: 'intermediaire', target: 45, base: 45,
    stake: { key: { dataset: 'activite', kind: 'naviguer' } } };
  const [vue] = jetsEnVue({ ...BASE, pendingCascade: cascade(etape) });
  expect(JSON.parse(JSON.stringify(vue.lignes[0]))).toMatchObject({
    etat: 'aJouer', jet: null, poste: { enjeux: [
      { genre: 'palier', titre: '+3 DR ou plus', effet: 'une étape de moins.' },
      { genre: 'palier', titre: '+0 à +2' },
      { genre: 'palier', titre: '−0 à −2' },
      { genre: 'palier', titre: '−3 ou moins' },
    ] },
  });
});

it.each(['peur', 'terreur'])('les effets de %s portent l’indice de la rencontre (#4574)', (entryId) => {
  const etape: CascadeStep = { id: 'psychologie', kind: 'testDeclenche', actorId: H.id,
    rollLabel: 'Sang-froid', teste: RESISTANCE, difficulty: 'intermediaire', target: 45, base: 45,
    stake: { key: { dataset: 'combat', kind: 'combat-psychologie', entryId }, values: { indice: 3 } } };
  const [vue] = jetsEnVue({ ...BASE, pendingCascade: cascade(etape) });
  const ligne = vue.lignes[0];
  const effet = ligne.genre === 'test' && ligne.poste?.enjeux?.[0].effet;
  expect(effet).toContain('3');
  expect(effet).not.toContain('{indice}');
});
