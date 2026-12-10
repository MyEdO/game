/**
 * LES JETS EN VUE (`jetsEnVue`) — la classe des fenêtres à jet : chaque modale qui déclare un flux de jet
 * (`ModalDef.flux`, `HorsModalDef.flux`), chaque étape-jet hôte de cascade (`HostJet`) et chaque interaction de
 * cascade qui lance un dé rend, une fois le dé tombé, une ligne avec d100, cible, DR et verdict (la ligne tirée
 * pour une table) ; un Test opposé rend sa ligne gagnante et son DR net. Le duel est celui de
 * `combatDeTest.testkit.ts` ; les deux témoins du dôme passent par la surface de la partie.
 */
import { nomDe } from '../engine/nom';
import { ligneDeTexte } from '../engine/journal';
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { creerPartie, etatInitialDuJeu, jetsEnVue, type EntreesDeLaPartie, type EtatDeJeu, type Jeu, type JetEnVue, type LigneDeJet } from './index';
import { auContact, heroDuDuel } from './combatDeTest.testkit';
import { testScene } from '../scenes/test-fixture';
import { MODAL_DEFS, HORS_MODAL, type ModalDef, type HorsModalDef, type ModalKey } from './modalArbiter';
import { FLOW_VERBS, type FlowKey } from './flowVerbs';
import type { HostJet } from './slotsDeJet';
import type { CascadeStep, PendingAttack, PendingCascade } from './pendings';
import { fenetreDuJeu } from './combatAuto';
import { CRIT_TABLE_IDS } from './combatFlow';
import { tableStepDef } from './cascade';
import { evaluateTest, type TestResult, cibleDuTest } from '../engine/tests';
import type { AttackResult, RollBreakdown } from '../engine/combat';
import type { TestNomme } from '../engine/reglesChiffrees';
import { fixtureText } from '../i18n/fixtureText';
import { TESTE_DE_TEST } from './cascade.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDu } from '../engine/catalogueDu';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';

const CATALOGUE = catalogueDeTest(livreDe(catalogueDuBanc()));
const ENTREES: EntreesDeLaPartie = { graine: 7, catalogue: CATALOGUE, cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };

/** Le duel ouvert, au tour du héros. */
function leDuel() {
  const ouverture = creerPartie(etatInitialDuJeu(), ENTREES);
  ouverture.lancer({ party: [heroDuDuel()], scene: testScene(), projet: null, combatDirect: 'enc-mutants' });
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
const ATTAQUE: PendingAttack = { attackerId: H.id, targetId: E.id, location: null, result: COUP, defenseEnv: { parade: [], esquive: [] } };

/** Une cascade d'une étape. */
const cascade = (step: CascadeStep, cursor = 0): PendingCascade => ({ title: 'Témoin', cursor, seq: 1, purpose: 'combat', participants: [step] });
const etapeHote = (jetHote: HostJet, extra: Pick<CascadeStep, 'maladresse' | 'groupOwner'> = {}): CascadeStep => ({ id: `hote-${jetHote}`, kind: 'testDeclenche', actorId: H.id, jet: jetHote, label: fixtureText(`hote-${jetHote}`), ...extra });

/** `patch` en thunk quand il lit une table du jeu, posée à l'ouverture de la partie. */
interface Fixture { patch: Partial<Jeu> | (() => Partial<Jeu>); flux: readonly JetEnVue['flux'][]; oppose?: true }

/** Les modales du registre qui déclarent un flux de jet (`ModalDef.flux`) : leur état, le dé tombé. */
const FENETRES_A_JET: Partial<Record<ModalKey, Fixture>> = {
  battement: { patch: { pendingBattement: { attackerId: H.id, foeId: E.id, result: tr(34, 45) } }, flux: ['battement'] },
  distraire: { patch: { pendingDistraire: { moverId: H.id, foeId: E.id, test: { id: 'athletisme' }, contre: { id: 'calme' }, atk: tr(20, 50), defRoll: tr(70, 40), result: 'reussite' } }, flux: ['distraire'], oppose: true },
  manoeuvre: { patch: { pendingManeuver: { attackerId: H.id, kind: 'vomi', attaque: 'vomi', avantageSpent: 0, result: tr(30, 40) } }, flux: ['manoeuvre'] },
  auContact: { patch: { pendingAuContact: { moverId: H.id, foeId: E.id, phase: 'choix', atk: tr(20, 50), def: tr(70, 40), result: 'echec' } }, flux: ['auContact'], oppose: true },
  empoignade: { patch: { pendingGrapple: { actorId: H.id, foeId: E.id, phase: 'options', canBreak: false, atk: tr(25, 40), def: tr(35, 50), result: 'reussite' } }, flux: ['empoignade'], oppose: true },
  frenesie: { patch: { pendingFrenzy: { combatantId: H.id, result: jet(12, 30) } }, flux: ['frenesie'] },
  approche: { patch: { pendingApproach: { combatantId: H.id, test: TEST, sourceId: E.id, intent: { kind: 'entity', id: E.id }, result: jet(55, 30) } }, flux: ['approche'] },
  protection: { patch: { pendingWard: { attackerId: H.id, targetId: E.id, result: jet(10, 50) } }, flux: ['protection'] },
  course: { patch: { pendingRun: { combatantId: H.id, test: TEST, result: { success: true, roll: 22, dr: 2, target: 44 } } }, flux: ['course'] },
  chute: { patch: { pendingFall: { test: TEST, to: { x: 9, y: 10 }, metres: 3, initiateurId: H.id, participants: [{ id: H.id, attempt: true, result: { success: false, roll: 80, dr: -3, effectiveMetres: 3, target: 44 } }] } }, flux: ['chute'] },
  manoeuvreDuNavire: { patch: { pendingShipManeuver: { shipId: 'nef', turnSteps: 0, moraleScore: 0, participants: [{ id: H.id, roleId: 'timonier', essential: true, navigation: { id: 'navigation' }, result: jet(40, 45) }] } }, flux: ['manoeuvreDuNavire'] },
  tirDeBatterie: { patch: { pendingShipBattery: { shipId: 'nef', targetId: 'autre', side: 'babord', moraleScore: 0, participants: [{ id: H.id, roleId: 'capitaine', essential: false, navigation: { id: 'navigation' }, result: jet(40, 45) }] } }, flux: ['tirDeBatterie'] },
  chansonDeMarin: { patch: { pendingShanty: { shipId: 'nef', singerId: H.id, shantyId: 'x', result: jet(40, 45) } }, flux: ['chansonDeMarin'] },
  focalisation: { patch: { pendingFocus: { casterId: H.id, spellId: 'x', result: { dr: 2, success: true, isCritical: false, isFumble: false, roll: 21, target: 45, sl: 2 } } }, flux: ['focalisation'] },
  dissipation: { patch: { pendingDispel: { casterId: H.id, spellId: 'x', spellCasterId: E.id, label: 'Sort', ni: 4, value: 45, ligne: { base: 45, mods: [], target: 45, difficulty: 'intermediaire' }, result: jet(21, 45) } }, flux: ['dissipation'] },
  infirmerie: {
    patch: {
      medic: {} as NonNullable<Jeu['medic']>,
      pendingSurgery: { healerId: H.id, targetId: H.id, ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, intBonus: 3, target: 40, roll: 33, success: verdictFixe(true), sl: drFixe(0), drCible: 3, cumDR: 0 },
    },
    flux: ['chirurgie'],
  },
  soins: { patch: { pendingHeal: { healerId: H.id, healerName: fixtureText(H.label), targetId: H.id, mode: 'blessures', intBonus: 3, test: 'guerison', bandagesDe: null, skillValue: 40, difficulty: 'intermediaire', ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, target: 40, roll: 33, success: verdictFixe(true), sl: drFixe(0) } }, flux: ['soins'] },
  rechargement: { patch: { pendingReload: { teste: { skill: { id: 'distance', spec: 'arbaletes' } }, actorId: H.id, weaponUid: 'w', reload: 2, progressBefore: 0, skillValue: 40, difficulty: 'intermediaire', ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, roll: 12, target: 40, sl: drFixe(2), success: verdictFixe(true) } }, flux: ['rechargement'] },
  mainEnsanglantee: { patch: { pendingHandGate: { attackerId: H.id, hand: 'main', ligne: { base: 40, mods: [], target: 60, difficulty: 'accessible' }, roll: 70, target: 60, sl: drFixe(-1), success: verdictFixe(false), pa: ATTAQUE, title: 'Main', icon: 'melee/au-contact' } }, flux: ['mainEnsanglantee'] },
  recuperation: {
    patch: {
      pendingStateRecovery: {
        actorId: H.id, state: 'empetre', skillLabel: 'Force', teste: { characteristic: 'force' }, skillValue: 40, skillBase: 40, difficulty: 'intermediaire',
        opposition: { jet: { porteur: E.id, teste: { characteristic: 'force' } }, value: 35, base: 35, label: nomDe(E), difficulty: 'intermediaire' }, roll: tr(20, 40), opponentRoll: tr(50, 35), netSL: 3, success: true,
      },
    },
    flux: ['recuperation'],
    oppose: true,
  },
  fuiteDeVapeur: { patch: { pendingSteamSave: { actorId: H.id, skillValue: 40, target: 40, difficulty: 'intermediaire', scaldOps: [], roll: 41, success: verdictFixe(false), sl: drFixe(0) } }, flux: ['fuiteDeVapeur'] },
  activite: {
    patch: {
      pendingActivity: {
        heroId: H.id, kind: 'catalog', label: 'Tenez', skillLabel: 'Commandement', teste: { skill: { id: 'commandement' } }, skillValue: 40, difficulty: 'intermediaire', ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, roll: 30, target: 40, sl: drFixe(1), success: verdictFixe(true),
        enemyValue: 45, enemyRoll: 60, enemySL: -2,
      },
      massBattle: { ennemi: { label: 'Orques', combatant: { id: 'army-Orques' } } } as NonNullable<Jeu['massBattle']>,
    },
    flux: ['activite'],
    oppose: true,
  },
  etalLot: { patch: { pendingEtalLot: { label: 'Étal', cible: 'land', participants: [{ id: 'q', label: 'Quantité', min: 1, max: 6, value: 4, interactive: true, result: null }] } } as Partial<Jeu>, flux: ['etalLot'] },
  corruption: { patch: { pendingCorruption: { heroId: H.id, test: { ...TEST, skill: { id: 'calme' } }, roll: 30, target: 40, sl: drFixe(1), success: verdictFixe(true) } }, flux: ['corruption'] },
};

/** Les fenêtres hors registre qui tiennent la main et déclarent un flux de jet (`HorsModalDef.flux`). */
const HORS_REGISTRE_A_JET: Record<string, Fixture> = {
  marchandage: {
    patch: {
      pendingBargain: {
        playerId: H.id, playerName: nomDe(H), contrepartie: { titre: fixtureText(H.label), kind: 'marchand', mode: 'achat' }, opposant: { label: 'Marchand', valeur: 40 },
        playerSkill: 45, playerBase: 45, negotiator: false, roll: tr(20, 45), merchantRoll: tr(50, 40),
        result: { attacker: tr(20, 45), defender: tr(50, 40), winner: 'attaquant', attackerWins: true, netSL: 4, decidedBy: 'dr' },
      },
    },
    flux: ['marchandage'],
    oppose: true,
  },
  evaluation: { patch: { pendingAppraise: { actorId: H.id, itemName: 'Dague', truePriceBrass: 20, availability: null, ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, target: 40, roll: 35, success: verdictFixe(true), sl: drFixe(0) } }, flux: ['evaluation'] },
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
  maladresse: { patch: { pendingCascade: cascade(etapeHote('maladresse', { maladresse: { weapon: H.weapons[0], result: { roll: 42, kind: 'selfWound', label: 'Coup à soi' } } })) }, flux: ['maladresse'] },
  incantation: {
    patch: {
      pendingCascade: cascade(etapeHote('incantation')),
      pendingCast: { casterId: E.id, targetId: H.id, spellId: 'alerte', missile: false, result: { cast: true, roll: 21, target: 45, sl: drFixe(2), isCritical: false, isFumble: false } },
      pendingCounterspell: { participants: [{ id: H.id, result: { dispelled: true, counter: tr(10, 50), casterNetSL: 0, log: ligneDeTexte('') } }] },
      pendingCastOpposition: { test: { characteristic: 'force-mentale' }, participants: [{ id: H.id, ligne: { base: 40, mods: [], target: 40, difficulty: 'intermediaire' }, result: { oppose: tr(30, 40), resisted: true, margin: 1 } }] },
    },
    flux: ['incantation', 'contreSort', 'opposition'],
    oppose: true,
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
      pendingForceDoor: { label: 'Porte', doorBE: 3, doorB: 10, doorBmax: 10, participants: [{ id: H.id, result: { roll: 21, target: 45, sl: drFixe(2), damage: 4 } }] },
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
    const horsAJet = (HORS_MODAL as readonly HorsModalDef[]).filter((d) => d.flux?.length).map((d) => d.key).sort();
    expect(Object.keys(HORS_REGISTRE_A_JET).sort()).toEqual(horsAJet);
  });

  for (const [nom, f] of Object.entries(FENETRES_A_JET)) {
    it(`modale « ${nom} » : chaque ligne lancée dit son dé`, () => { for (const x of verifier(nom, f!)) vus.add(x); });
  }
  for (const [nom, f] of Object.entries(HORS_REGISTRE_A_JET)) {
    it(`fenêtre « ${nom} » : chaque ligne lancée dit son dé`, () => { for (const x of verifier(nom, f)) vus.add(x); });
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

  it('lot d’étal : chaque dé du lot se lit avec sa valeur', () => {
    const s = { ...BASE, ...(FENETRES_A_JET.etalLot!.patch as Partial<Jeu>) } as Jeu;
    expect(jetsEnVue(s)).toMatchObject([{ flux: 'etalLot', sorte: 'de', oppose: null, lignes: [{ genre: 'de', etat: 'revele', qui: null, de: 'Quantité', jet: { naturel: 4, total: 4, lecture: '4' } }] }]);
  });

  it('un Test opposé dit la ligne gagnante et le DR net — égalité : aucune gagnante', () => {
    const egalite = { ...BASE, pendingGrapple: { actorId: H.id, foeId: E.id, phase: 'options', canBreak: false, atk: tr(25, 40), def: tr(25, 40), result: 'egalite' } } as Jeu;
    expect(jetsEnVue(egalite)[0].oppose).toEqual({ gagnante: null, drNet: 0 });
    const attaque = jetsEnVue({ ...BASE, ...ETAPES_HOTES.attaque.patch } as Jeu)[0];
    expect(attaque.oppose).toEqual({ gagnante: 0, drNet: 2 });
    expect(attaque.lignes.map((l) => l.qui)).toEqual([H.id, E.id]);
    const preAttaque = jetsEnVue({ ...BASE, ...ETAPES_HOTES.attaque.patch, pendingAttack: { ...ATTAQUE, result: null, defenseEnv: undefined } } as Jeu)[0];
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

  it('le jet figé d’un Test opposé reste à lancer, sans gagnante ni DR net, tant que la réponse n’est pas jetée', () => {
    const s = { ...BASE, pendingAuContact: { moverId: H.id, foeId: E.id, phase: 'jet', atk: tr(20, 50), def: null, result: null } } as Jeu;
    expect(jetsEnVue(s)).toMatchObject([{ flux: 'auContact', sorte: 'oppose', oppose: null, lignes: [
      { genre: 'test', qui: E.id, test: 'Corps à corps', cible: null, jet: null, etat: 'masque' },
      { genre: 'test', qui: H.id, test: 'Corps à corps', cible: null, jet: null, etat: 'aJouer' },
    ] }]);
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

it('lit le même Test de course sous deux catalogues privés successifs', () => {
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
      pendingRun: { combatantId: H.id, test: { ...TEST, skill: { id } }, result: null },
    };
    return jetsEnVue(etat).find((jet) => jet.flux === 'course')?.lignes[0];
  };
  expect(lire(a)).toMatchObject({ genre: 'test', test: 'Foulée du témoin', reference: { genre: 'competence', id } });
  expect(lire(b)).toMatchObject({ genre: 'test', test: id, reference: { genre: 'competence', id } });
  expect(lire(a)).toMatchObject({ genre: 'test', test: 'Foulée du témoin' });
  expect(entreeDe('skills', id, catalogueDu({}))).toBeUndefined();
});
