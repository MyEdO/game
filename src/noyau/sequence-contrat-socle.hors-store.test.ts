import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { initialNet, type BattleState } from './etat';
import { openSequence, displayStep, monoStep, pushDisplay, choiceStep } from './rollSeam';
import { testDeRegle } from '../engine/reglesChiffrees';
import {
  startCascade,
  pushStep,
  advanceCascade,
  resolveRemainingCascade,
  runCascadeImmediate,
  resumeSuspendedCascade,
  sortirDeLHote,
  suspendActiveCascade,
  dropSceneEntrySteps,
  setClotureDeCascade,
} from './cascade';
import { runFlow } from './effets/effets';
import { pushReveal } from './effets/journal';
import { dispatchCascadeDone } from './combatSlice';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import type { Set as SetFn } from './flowTypes';
import { seedBattleRng } from './battleRng';
import { setCadence } from '../engine/cadence';
import { herosDeScenario, tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { voyageStakeRef } from '../data';
import { fixtureText } from '../i18n/fixtureText';
import type { BuiltCascadeStep } from './stepBrand';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import type { GenreDeCascade } from './tablesPosees';
import { applyCounterspellOutcome } from './combat/contreSort';
import { openCastCascade } from './combat/incantation';
import { activeCombatant } from './combat/arme';
import { commitPlacedZone, advanceTurn } from './combat/enchainement';
import { startDisengage } from './combat/deplacement';
import { openAttackCascade } from './combat/attaque';
import { emptyScene } from './monde/scene';
import { actorIn } from './monde/combatants';
import { bus, EVT } from './bus';
import { avanceEtapeCascade, draineCascade, TESTE_DE_TEST, draineEtapes } from './cascade.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/test-fixture';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { CritChoice, CastResult } from '../engine/magic';
import { objetDeTest } from '../engine/objetsDeTest.testkit';
import { entreeDeNarration } from '../engine/journal';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { hoteOrphelin } from './slotsDeJet';
import type { Jeu } from './etat';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import { PROJECTILE_DE_ZONE, poserLesSorts } from './sortDeTest.testkit';

/** Une entrée du journal telle que l'hôte la rédige. */

poserLesSorts(PROJECTILE_DE_ZONE);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/**
 * LE CONTRAT DU SOCLE DE SÉQUENCE (#1479), sur ses DEUX bords :
 *
 *  (1) `openSequence` rend les étapes RÉSOLUES — ou RIEN. Le pilote immédiat peut s'arrêter en vol
 *      (un applier ouvre un combat, un choix n'a pas de défaut authoré) : rendre ce préfixe comme
 *      « séquence résolue » fait ENCHAÎNER l'appelant sur un dénouement que la reprise rejouera
 *      ensuite — la continuation partait DEUX fois. La garde vit dans `openSequence`, une fois, jamais
 *      recopiée chez les appelants. Derrière un combat, la séquence ENTIÈRE est parquée, curseur posé
 *      derrière l'étape jouée : le combat clos, le pilote la reprend depuis ce curseur — aucune étape
 *      rejouée, un seul dénouement.
 *
 *  (2) PARITÉ DE TRACE — un dé posé D'OFFICE par le curseur (`poserLeCurseur`, aucun siège humain ne
 *      tient l'étape) laisse la MÊME trace que celui du pilote immédiat : sa ligne de journal.
 *      « A partir du moment ou je dois faire un jet, il doit apparaitre » (utilisateur, 2026-08-24) —
 *      ce que le socle roule à la place du joueur, il le MONTRE.
 *
 *  (3) Un combat DÉJÀ ouvert au lancement n'interrompt pas le pilote immédiat : seul un combat qu'une
 *      étape OUVRE parque la séquence (`combatALEntree`).
 */

const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);
const NET0 = initialNet();

const KIND_INERTE = cleDeFixture('sonde-1479-inerte');
const KIND_OUVRE_COMBAT = cleDeFixture('sonde-1479-ouvre-combat');
const KIND_JET = cleDeFixture('sonde-1479-jet');
const KIND_OUVRE_FLOW = cleDeFixture('sonde-4006-ouvre-flow');
const KIND_REVELE = cleDeFixture('sonde-4006-revele');
const KIND_REVELE_A_PART = cleDeFixture('sonde-4006-revele-a-part');
const KIND_REVELE_UN_AUTOMATE = cleDeFixture('sonde-6612-revele-un-automate');
const KIND_OUVRE_FLOW_PUIS_REVELE = cleDeFixture('sonde-4006-ouvre-flow-puis-revele');
const KIND_OUVRE_FLOW_PUIS_COMBAT = cleDeFixture('sonde-4006-ouvre-flow-puis-combat');
const KIND_OUVRE_FLOW_PUIS_QUITTE = cleDeFixture('sonde-4006-ouvre-flow-puis-quitte');
const KIND_QUITTE = cleDeFixture('sonde-4006-quitte');
const KIND_PILOTE_IMBRIQUE = cleDeFixture('sonde-4006-pilote-imbrique');
const KIND_VOIT_LES_FLAGS = cleDeFixture('sonde-3981-voit-les-flags');

/** Le Flow que joue l'applier `KIND_OUVRE_FLOW`, posé par chaque test. */
let flowOuvert: Flow = { kind: 'sequence', etapes: [] };
/** Les clôtures `issueDuTest` jouées, avec la séquence qu'elles voient au fond de la pile. */
let ratesVus: { actorId: string; sousLaPile: string | undefined }[] = [];
/** Les flags que voit l'applier `KIND_VOIT_LES_FLAGS` à son application. */
let flagsVus: Record<string, boolean>[] = [];

/** Le combat que voit la garde `combatALEntree` : elle lit `get().battle`, un combat complet est inutile. */
const COMBAT = { combatants: [], order: [], turn: 0, round: 1, log: [], over: null } as never;
/** Une révélation par l'émetteur unique (`pushReveal`) : elle rejoint la séquence en vol, ou ouvre la sienne (`own`). */
const reveler = (g: Parameters<typeof pushReveal>[0], s: SetFn, own: boolean): void => pushReveal(g, s, { kind: 'effet', title: fixtureText('Révélation'), lines: [] }, { own });
/** Les gestes de pile de `quitterLaScene` (`entreeEnScene.ts`) : le slot parqué, puis les cartes d'entrée purgées de la pile. */
const quitterLaPile = (g: Parameters<typeof suspendActiveCascade>[0], s: SetFn): void => { suspendActiveCascade(g, s); dropSceneEntrySteps(g, s); };

let apples = 0;
/** Les étapes jouées par les appliers `KIND_INERTE`, `KIND_OUVRE_FLOW` et `KIND_OUVRE_FLOW_PUIS_QUITTE`, dans l'ordre (ids). */
let joues: string[] = [];
/** Le `purpose` du slot vu par l'applier `KIND_REVELE` juste après son émission : la séquence d'accueil de la révélation. */
let slotsSousRevelation: (string | undefined)[] = [];
beforeEach(() => { avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND_INERTE]: (_g, _s, st) => { apples++; joues.push(st.id); return {}; }, [KIND_OUVRE_COMBAT]: (_get, setter) => {
  apples++;
  // Ce que fait `lancerLeCombat` du point de vue de la garde : le slot appartient à un AUTRE
  // contexte. La garde lit `get().battle` — inutile de monter un combat complet pour la mesurer.
  setter({ battle: COMBAT });
  return {};
}, [KIND_JET]: () => ({}), [KIND_OUVRE_FLOW]: (g, s, st) => {
  apples++;
  joues.push(st.id);
  runFlow(g, s, flowOuvert);
  return {};
}, [KIND_REVELE]: (g, s) => { apples++; reveler(g, s, false); slotsSousRevelation.push(g().pendingCascade?.purpose); return {}; },
[KIND_REVELE_A_PART]: (g, s) => { apples++; reveler(g, s, true); return {}; },
[KIND_REVELE_UN_AUTOMATE]: (g, s) => { apples++; pushReveal(g, s, { kind: 'effet', title: fixtureText('Révélation'), subjectId: g().party[1].id, lines: [] }, { own: true }); return {}; },
[KIND_OUVRE_FLOW_PUIS_REVELE]: (g, s) => { apples++; runFlow(g, s, flowOuvert); reveler(g, s, true); return {}; },
[KIND_OUVRE_FLOW_PUIS_COMBAT]: (g, s) => {
  apples++;
  runFlow(g, s, flowOuvert);
  // `lancerLeCombat` du point de vue du slot et de la garde : la séquence en vol est parquée, le combat est ouvert.
  suspendActiveCascade(g, s);
  s({ battle: COMBAT });
  return {};
}, [KIND_OUVRE_FLOW_PUIS_QUITTE]: (g, s, st) => { apples++; joues.push(st.id); runFlow(g, s, flowOuvert); quitterLaPile(g, s); return {}; },
[KIND_QUITTE]: (g, s) => { apples++; quitterLaPile(g, s); return {}; },
[KIND_VOIT_LES_FLAGS]: (g) => { flagsVus.push({ ...g().flags }); return {}; },
[KIND_PILOTE_IMBRIQUE]: (g, s) => {
  apples++;
  const automate = g().party[1];
  // Un `purpose` autre que `test` : de même `purpose`, le Test ouvert rejoint la séquence en vol au lieu de s'ouvrir.
  openSequence(g, s, { title: 'Imbriquée', purpose: 'seaExposure', steps: [
    displayStep({ id: 'i1', kind: KIND_OUVRE_FLOW, actorId: automate.id, label: fixtureText('Imbriquée 1') })!,
    displayStep({ id: 'i2', kind: KIND_INERTE, actorId: automate.id, label: fixtureText('Imbriquée 2') })!,
  ] });
  return {};
} }, clotures: { ...tablesDuJeu().clotures, issueDuTest: (g, s, c) => {
  ratesVus.push({ actorId: c.actorId, sousLaPile: g().suspendedCascades[0]?.title });
  tablesDuJeu().clotures.issueDuTest(g, s, c);
} } }); });

/** Les étapes d'AFFICHAGE de la sonde — porteur conduit par l'IA, donc AUCUN siège ne les tient. */
function sequenceDe(premierKind: GenreDeCascade): BuiltCascadeStep[] {
  const [h] = get().party;
  return [
    displayStep({ id: 's1', kind: premierKind, actorId: h.id, label: fixtureText('Étape 1') })!,
    displayStep({ id: 's2', kind: KIND_INERTE, actorId: h.id, label: fixtureText('Étape 2') })!,
  ];
}

beforeEach(() => {
  apples = 0;
  joues = [];
  slotsSousRevelation = [];
  ratesVus = [];
  flagsVus = [];
  seedBattleRng(7);
  const party = tousLesHerosDeScenario(idsDeTest).slice(0, 1).map((h) => ({ ...h, aiControlled: true }));
  set({ party, battle: null, pendingCascade: null, suspendedCascades: [], journal: [] } as never);
  set({ net: { ...NET0, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} } } as never);
});

describe('#1479 — `openSequence` ne rend JAMAIS un préfixe pour une séquence résolue', () => {
  it('séquence INTERROMPUE en vol (combat ouvert par l’applier) : rien n’est rendu, la séquence ENTIÈRE est parquée, et reprend UNE fois depuis son curseur', () => {
    let continuations = 0;
    const resolues = openSequence(get, set, {
      title: 'Sonde', purpose: 'test', steps: sequenceDe(KIND_OUVRE_COMBAT),
    });
    if (resolues) continuations++; // le patron d'appel réel : « j'ai mes lignes, je joue mon dénouement »
    expect(resolues, 'un PRÉFIXE n’est pas une séquence résolue').toBeUndefined();
    expect(continuations, 'l’appelant n’a pas enchaîné sa continuation').toBe(0);
    expect(apples, 'seule la 1ʳᵉ étape a été appliquée').toBe(1);
    expect(get().suspendedCascades, 'la séquence est parquée derrière le combat, une fois').toHaveLength(1);
    const [parque] = get().suspendedCascades;
    expect(parque.participants.map((s) => s.id), 'la séquence ENTIÈRE est parquée').toEqual(['s1', 's2']);
    expect(parque.cursor, 'le curseur est posé derrière l’étape jouée').toBe(1);
    expect(parque.participants[0].committed, 's1 est jouée avant le parcage').toBe(true);
    expect(parque.piloteImmediat, 'le contexte de lancement voyage avec la séquence').toEqual({ arret: 'tenues' });

    set({ battle: null } as never);
    expect(resumeSuspendedCascade(get, set)).toBe(true);
    expect(apples, 's1 n’est pas rejouée, s2 est jouée une fois').toBe(2);
    expect(get().pendingCascade, 'la reprise du pilote n’ouvre aucune fenêtre').toBeNull();
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  it('CONTRÔLE POSITIF — la MÊME séquence, sans interruption, rend bien ses étapes RÉSOLUES', () => {
    const resolues = openSequence(get, set, {
      title: 'Sonde', purpose: 'test', steps: sequenceDe(KIND_INERTE),
    });
    expect(resolues?.map((s) => s.id), 'aucune interruption : l’appelant reçoit ses lignes').toEqual(['s1', 's2']);
    expect(apples).toBe(2);
    expect(get().suspendedCascades).toHaveLength(0);
  });
});

describe('#1595 — un combat DÉJÀ ouvert n’interrompt pas le pilote immédiat', () => {
  it('séquence de plusieurs étapes jouée en combat : toutes appliquées, rien n’est parqué', () => {
    set({ battle: COMBAT });
    openSequence(get, set, { title: 'Sonde', purpose: 'test', steps: sequenceDe(KIND_INERTE) });
    expect(apples, 'chaque étape est appliquée une fois').toBe(2);
    expect(get().suspendedCascades, 'aucune étape n’est parquée derrière le combat en cours').toEqual([]);
  });
});

describe('#1479 — PARITÉ DE TRACE : le dé posé d’office par le curseur a SA ligne de journal', () => {
  it('cadence DÉFÉRÉE, cascade OUVERTE : le mono-jet est roulé À LA POSE, tracé, et visible au bilan', () => {
    const [h] = get().party;
    const jet = monoStep({
      id: 'sonde-jet', kind: KIND_JET, actor: h, label: fixtureText('Jet de sonde'),
      difficulty: 'intermediaire', stake: voyageStakeRef('equipage-progression'),
      ligne: { valeur: 50 }, teste: TESTE_DE_TEST,
    })!;
    setCadence('rapide'); // cadence déférée à un automate → aucun siège ne tient l'étape
    startCascade(get, set, { title: 'Sonde', purpose: 'test', steps: [jet] });
    const pose = get().pendingCascade!.participants[0];
    expect(pose.result, 'le socle a roulé l’étape À LA POSE du curseur').toBeTruthy();
    const de = pose.result!.roll;
    const finalisee = advanceCascade(get, set);
    expect(finalisee, 'la séquence se dénoue — le curseur ne reste pas bloqué').toBeTruthy();
    expect(finalisee!.participants[0].result?.roll, 'le BILAN montre le dé qui a été joué').toBe(de);
    // L'entrée posée par le socle porte le couple dé/cible.
    const trace = get().journal.filter((e) => e.sorte === 'jet' && e.camp.roll === de && e.camp.cible === pose.result!.target);
    expect(trace.length, `aucune entrée de journal pour le dé ${de} — un jet roulé par le socle serait muet`).toBe(1);
  });
});

const posee = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
/** Les ids des étapes au curseur que voit, à chaque état publié pendant `geste`, un abonné qui relève l'hôte orphelin
 *  (`slotsDeJet.hoteOrphelin`, #1852 cond. 3). */
function orphelinsPublies(abonner: Banc['subscribe'], geste: () => void): string[] {
  const fautes: string[] = [];
  const desabonner = abonner((s: Jeu) => {
    const pc = s.pendingCascade;
    const st = pc?.participants[pc.cursor];
    if (hoteOrphelin(s, st)) fautes.push(st!.id);
  });
  geste();
  desabonner();
  return fautes;
}
/** Le groupe : `Meneur` tenu par le siège local (le Test de Force est le sien), `Automate` conduit par l'IA
 *  (le Test d'Agilité est le sien, joué d'office). */
function groupe(): void {
  const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
  const meneur = { ...a, aiControlled: false, characteristics: { ...a.characteristics, force: 8, agilite: 5 } };
  const automate = { ...b, aiControlled: true, characteristics: { ...b.characteristics, force: 4, agilite: 60 } };
  set({ party: [meneur, automate], flags: {}, pendingTest: null, pendingExtendedTest: null, pendingForceDoor: null } as never);
}
/** Le Sorcier, Langue (Magick) à 10 avances au moins, tenu par le siège local ou conduit par l'IA. */
function sorcier(aiControlled: boolean): ReturnType<typeof herosDeScenario> {
  const w = herosDeScenario(idsDeTest, 'sorcier');
  const langue = w.skills.find((s) => s.id === 'langue');
  if (langue) langue.advances = Math.max(langue.advances, 10);
  else w.skills.push({ id: 'langue', spec: 'magick', advances: 10 } as never);
  w.aiControlled = aiControlled;
  return w;
}
/** Le Flow qui fait incanter `w` : l'applier qui le joue ouvre l'hôte d'incantation (lanceur tenu) ou le joue d'office (IA). */
const incanter = (w: { id: string }): Flow => ({ kind: 'effet', effet: { type: 'castSpell', casterId: w.id, spell: { id: 'armure-aethyrique' }, mode: 'jet' } });

describe('#4006 — la sortie d’hôte d’un Test de scène reprend la séquence qu’il a parquée', () => {
  /** Une séquence TENUE AU SLOT dont la 1ʳᵉ étape ouvre `flow` : validée, son applier la parque derrière l'hôte. */
  function parquerSous(flow: Flow): void {
    flowOuvert = flow;
    const meneur = get().party[0];
    startCascade(get, set, { title: 'Parquée', purpose: 'affichage', steps: [
      displayStep({ id: 'p1', kind: KIND_OUVRE_FLOW, actorId: meneur.id, label: fixtureText('Ouvre') })!,
      displayStep({ id: 'p2', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Reste') })!,
    ] });
    get().jetValider('cascade');
    expect(get().suspendedCascades.map((c) => c.title), 'la séquence est parquée derrière l’hôte').toEqual(['Parquée']);
  }
  /** La séquence parquée est revenue au slot, à son curseur, une fois. */
  function reprise(): void {
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
    expect(get().pendingCascade?.title, 'la séquence parquée tient le slot').toBe('Parquée');
    expect(get().pendingCascade?.cursor, 'à son curseur, derrière l’étape jouée').toBe(1);
    expect(apples, 'l’étape jouée n’est pas rejouée').toBe(1);
  }
  beforeEach(groupe);

  it('Test de scène validé : sa branche se joue, puis la séquence parquée est reprise', () => {
    parquerSous({ kind: 'test', test: { characteristic: 'force' }, reussite: posee('branche'), echec: posee('branche') });
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().flags.branche, 'la suite du Test est jouée').toBe(true);
    reprise();
  });

  const etendu: Flow = { kind: 'effet', effet: { type: 'extendedTest', characteristic: 'force', difficulty: 'tresFacile', label: 'Étendu', drCible: 1, flag: 'cede' } };
  const porte: Flow = { kind: 'effet', effet: { type: 'forceDoor', label: 'Porte', doorBE: 0, doorB: 1, flag: 'porte-ouverte' } };

  it('Test étendu mené à son terme : la séquence parquée est reprise', () => {
    parquerSous(etendu);
    let garde = 0;
    while (get().pendingExtendedTest && garde++ < 60) {
      const p = get().pendingExtendedTest!;
      get().jetLancer('testEtendu', p.rounds[p.rounds.length - 1].id);
      get().jetValider('testEtendu');
    }
    expect(get().pendingExtendedTest).toBeNull();
    reprise();
  });

  it('Test étendu renoncé : la séquence parquée est reprise', () => {
    parquerSous(etendu);
    get().jetAnnuler('testEtendu');
    expect(get().pendingExtendedTest).toBeNull();
    reprise();
  });

  it('porte enfoncée : la séquence parquée est reprise', () => {
    parquerSous(porte);
    let garde = 0;
    while (get().pendingForceDoor && garde++ < 60) {
      for (const part of get().pendingForceDoor!.participants) get().jetLancer('enfoncerLaPorte', part.id);
      get().jetValider('enfoncerLaPorte');
    }
    expect(get().flags['porte-ouverte']).toBe(true);
    reprise();
  });

  it('porte renoncée : la séquence parquée est reprise', () => {
    parquerSous(porte);
    get().jetAnnuler('enfoncerLaPorte');
    expect(get().pendingForceDoor).toBeNull();
    reprise();
  });

  /** Une graine où le Test d'Incantation du Sorcier réussit sans Critique ni Maladresse. */
  const SEMIS_INCANTATION_SANS_SUITE = 7;
  /** Le Sorcier, tenu par le siège local, incante sous la séquence parquée : l'hôte d'incantation tient le slot. */
  function parquerSousLIncantation(): void {
    const w = sorcier(false);
    set({ party: [get().party[0], w] });
    parquerSous(incanter(w));
    expect(get().pendingCast, 'prémisse : la fenêtre d’incantation vit').not.toBeNull();
    const hote = get().pendingCascade!;
    expect(hote.participants[hote.cursor].jet, 'prémisse : l’hôte d’incantation tient le slot').toBe('incantation');
  }

  it('incantation validée : la séquence parquée est reprise', () => {
    parquerSousLIncantation();
    seedBattleRng(SEMIS_INCANTATION_SANS_SUITE);
    get().jetLancer('incantation');
    const r = get().pendingCast!.result!;
    expect(r.cast && !r.isCritical && !r.isFumble, 'prémisse : le sort est lancé, sans conséquence appendue').toBe(true);
    get().jetValider('incantation');
    expect(get().pendingCast).toBeNull();
    reprise();
  });

  it('incantation renoncée : la séquence parquée est reprise', () => {
    parquerSousLIncantation();
    get().jetAnnuler('incantation');
    expect(get().pendingCast).toBeNull();
    reprise();
  });

  it('S4 — la branche ouvre un Test joué d’office : la reprise vient après les clôtures du Test externe, une fois', () => {
    const interne: Flow = { kind: 'test', test: { characteristic: 'agilite' }, reussite: posee('interne'), echec: posee('interne') };
    parquerSous({ kind: 'test', test: { characteristic: 'force' }, reussite: interne, echec: interne });
    const meneur = get().party[0];
    seedBattleRng(3);
    get().jetLancer('test');
    expect(get().pendingTest?.actorId, 'le Test externe est celui du Meneur').toBe(meneur.id);
    expect(get().pendingTest?.success, 'précondition : le Test externe est raté (sa clôture `issueDuTest` se joue)').toBe(false);
    get().jetValider('test');
    expect(get().flags.interne, 'le Test interne s’est joué d’office').toBe(true);
    expect(ratesVus.filter((r) => r.actorId === meneur.id), 'la clôture du Test externe voit encore la séquence parquée').toEqual([{ actorId: meneur.id, sousLaPile: 'Parquée' }]);
    reprise();
  });

  it('garde — une sortie d’hôte EN COMBAT ne reprend rien', () => {
    parquerSous({ kind: 'test', test: { characteristic: 'force' }, reussite: posee('branche'), echec: posee('branche') });
    set({ battle: COMBAT });
    let suite = 0;
    sortirDeLHote(get, set, { pendingTest: null }, () => { suite++; });
    expect(suite, 'la suite est jouée').toBe(1);
    expect(get().pendingCascade, 'le slot est libéré').toBeNull();
    expect(get().suspendedCascades.map((c) => c.title), 'la séquence parquée reste au teardown du combat').toEqual(['Parquée']);
  });
});

describe('#4006 — le pilote immédiat à contexte parque au rang ce que son applier ouvre', () => {
  /** Les dénouements de séquence (`clotureDeCascade`), dans l'ordre : la clôture que le jeu branche, observée. */
  let denouements: string[] = [];
  beforeEach(() => {
    groupe();
    denouements = [];
    // Le `Get` du banc lui-même, comme `brancherLeJeu` : la garde de réentrance de la sortie d'hôte est keyée par son identité.
    setClotureDeCascade((done) => { if (done) denouements.push(done.title); dispatchCascadeDone(banc.getState, set, done); });
  });
  const testDeForce: Flow = { kind: 'test', test: { characteristic: 'force' }, reussite: posee('force'), echec: posee('force') };
  /** La séquence du pilote, portée par l'Automate (aucun siège ne la tient : `openSequence` la pilote d'office). */
  function piloter(premierKind: GenreDeCascade): ReturnType<typeof openSequence> {
    const automate = get().party[1];
    return openSequence(get, set, { title: 'Journée', purpose: 'travelDay', steps: [
      displayStep({ id: 'j1', kind: premierKind, actorId: automate.id, label: fixtureText('Étape 1') })!,
      displayStep({ id: 'j2', kind: KIND_INERTE, actorId: automate.id, label: fixtureText('Étape 2') })!,
    ] });
  }
  const pile = () => get().suspendedCascades.map((c) => c.title);
  /** Le Test de Force du Meneur, ouvert par l'applier, joué puis validé par son siège. */
  function jouerLeTestDeForce(): void {
    expect(get().pendingTest?.actorId, 'le Test ouvert est celui du Meneur').toBe(get().party[0].id);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().flags.force, 'la branche du Test est jouée').toBe(true);
  }
  /** La journée reprise une fois depuis son curseur ; la séquence du Test, puis la journée, dénouées une fois chacune. */
  function journeeDenouee(): void {
    expect(apples, 'l’étape jouée n’est pas rejouée, la suivante est jouée une fois').toBe(2);
    expect(denouements, 'le Test, puis la journée, dénoués une fois chacun').toEqual(['Force', 'Journée']);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  }

  it('slot nul, l’applier ouvre une séquence : la journée est parquée entière, reprise une fois à sa clôture, dénouée une fois', () => {
    flowOuvert = testDeForce;
    expect(piloter(KIND_OUVRE_FLOW), 'rien n’est rendu').toBeUndefined();
    expect(apples, 'la suite n’est pas jouée par-dessus le Test').toBe(1);
    expect(pile(), 'la journée est parquée sous le Test').toEqual(['Journée']);
    const [parquee] = get().suspendedCascades;
    expect(parquee.participants.map((s) => s.id), 'la séquence ENTIÈRE est parquée').toEqual(['j1', 'j2']);
    expect(parquee.cursor, 'le curseur est posé derrière l’étape jouée').toBe(1);
    expect(parquee.piloteImmediat, 'le pilote la reprendra').toBeTruthy();
    expect(denouements, 'aucun dénouement avant la clôture du Test').toEqual([]);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('slot vivant, l’applier ouvre une séquence d’un autre purpose : pile [slot d’entrée, journée], l’ouverte au slot', () => {
    flowOuvert = testDeForce;
    const meneur = get().party[0];
    startCascade(get, set, { title: 'Vivante', purpose: 'affichage', steps: [displayStep({ id: 'v1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Vivante') })!] });
    expect(piloter(KIND_OUVRE_FLOW), 'rien n’est rendu').toBeUndefined();
    expect(pile(), 'la journée est parquée au-dessus du slot d’entrée').toEqual(['Vivante', 'Journée']);
    expect(get().pendingCascade?.purpose, 'le Test ouvert tient le slot').toBe('test');
    expect(apples).toBe(1);
  });

  it('garde — séquence ouverte et close dans l’applier (Test joué d’office) : rien n’est parqué, la journée va au bout', () => {
    flowOuvert = { kind: 'test', test: { characteristic: 'agilite' }, reussite: posee('agilite'), echec: posee('agilite') };
    const resolues = piloter(KIND_OUVRE_FLOW);
    expect(get().flags.agilite, 'le Test d’office est joué dans l’applier').toBe(true);
    expect(resolues?.map((s) => s.id), 'la journée est rendue résolue').toEqual(['j1', 'j2']);
    expect(get().suspendedCascades).toEqual([]);
    expect(get().pendingCascade).toBeNull();
  });

  it('l’applier ouvre une révélation qu’aucun siège ne tient : elle se joue d’office, puis la journée, une fois, rien n’attend (#6612)', () => {
    piloter(KIND_REVELE_UN_AUTOMATE);
    expect([apples, denouements, get().pendingCascade, pile()]).toEqual([2, ['Révélation', 'Journée'], null, []]);
  });

  it('hors de tout pilote, une révélation qu’aucun siège ne tient se joue d’office ; tenue, elle garde le slot (#6612)', () => {
    const reveleDe = (rang: number): void => pushReveal(get, set, { kind: 'effet', title: fixtureText('Révélation'), subjectId: get().party[rang].id, lines: [] });
    reveleDe(1);
    expect([denouements, get().pendingCascade, pile()]).toEqual([['Révélation'], null, []]);
    reveleDe(0);
    expect([denouements, get().pendingCascade?.title]).toEqual([['Révélation'], 'Révélation']);
  });

  it('slot vivant et append : la séquence étendue garde le slot, puis la journée reprend une fois', () => {
    const meneur = get().party[0];
    startCascade(get, set, { title: 'Vivante', purpose: 'affichage', steps: [displayStep({ id: 'v1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Vivante') })!] });
    expect(piloter(KIND_REVELE), 'le pilote attend').toBeUndefined();
    expect(apples, 'la suite n’est pas jouée par-dessus la révélation').toBe(1);
    expect(pile()).toEqual(['Journée']);
    expect(get().pendingCascade?.participants.map((s) => s.label), 'la révélation rejoint le slot vivant').toEqual(['Vivante', 'Révélation']);

    avanceEtapeCascade(get);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.label).toBe('Révélation');
    expect(denouements).toEqual([]);
    avanceEtapeCascade(get);
    expect(joues).toEqual(['v1', 'j2']);
    expect(denouements, 'le dénouement de la journée est joué une fois').toEqual(['Journée']);
    expect(get().pendingCascade).toBeNull();
    expect(pile()).toEqual([]);
  });

  it('deux ouvertures dans un applier : la seconde, puis la première, puis la journée, une fois', () => {
    flowOuvert = testDeForce;
    expect(piloter(KIND_OUVRE_FLOW_PUIS_REVELE)).toBeUndefined();
    expect(pile(), 'la journée sous le Test, sous la révélation qui tient le slot').toEqual(['Journée', expect.any(String)]);
    expect(get().pendingCascade?.purpose).toBe('affichage');
    get().jetValider('cascade');
    expect(get().pendingCascade?.purpose, 'la révélation close, le Test revient au slot').toBe('test');
    expect(pile()).toEqual(['Journée']);
    expect(apples).toBe(1);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('une ouverture puis un combat : la journée sous le Test derrière le combat ; le Test d’abord, puis la journée, une fois', () => {
    flowOuvert = testDeForce;
    expect(piloter(KIND_OUVRE_FLOW_PUIS_COMBAT)).toBeUndefined();
    expect(get().suspendedCascades.map((c) => c.purpose), 'pile [journée, Test] derrière le combat').toEqual(['travelDay', 'test']);
    set({ battle: null } as never);
    expect(resumeSuspendedCascade(get, set), 'le teardown du combat reprend la tête de pile').toBe(true);
    expect(get().pendingCascade?.purpose, 'le Test revient au slot avant la journée').toBe('test');
    expect(apples).toBe(1);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('garde — lancée en combat, une séquence ouverte par l’applier n’arrête pas la journée', () => {
    set({ battle: COMBAT });
    expect(piloter(KIND_REVELE_A_PART)).toBeUndefined();
    expect(apples, 'la journée est jouée en entier').toBe(2);
    expect(get().suspendedCascades, 'rien n’est parqué').toEqual([]);
    expect(get().pendingCascade?.purpose, 'la révélation tient le slot').toBe('affichage');
  });

  /** Une carte d'entrée en scène (`lancerLaScene`, `entreeEnScene.ts`), suivie d'une révélation si `mixte`, parquée avant la journée. */
  function entreeParquee(mixte: boolean): string {
    pushReveal(get, set, { kind: 'entreeEnScene', title: fixtureText('Entrée'), lines: [], sceneId: 'sonde-4006' }, { own: true });
    if (mixte) reveler(get, set, false);
    const titre = get().pendingCascade!.title;
    suspendActiveCascade(get, set);
    return titre;
  }
  const cartesDEntree = () => get().suspendedCascades.flatMap((c) => c.participants).filter((s) => s.reveal?.kind === 'entreeEnScene');

  it('cas B — l’entrée antérieure sort de la pile pendant l’applier (ouverture puis `quitterLaScene`) : l’ouverte passe avant la journée, reprise une fois', () => {
    flowOuvert = testDeForce;
    const entree = entreeParquee(false);
    expect(pile(), 'prémisse : une entrée antérieure est en pile').toEqual([entree]);
    expect(piloter(KIND_OUVRE_FLOW_PUIS_QUITTE), 'rien n’est rendu').toBeUndefined();
    expect(cartesDEntree(), 'prémisse : l’entrée antérieure a quitté la pile pendant l’applier').toEqual([]);
    expect(pile(), 'la journée seule en pile').toEqual(['Journée']);
    expect(get().pendingCascade?.purpose, 'le Test ouvert tient le slot, avant la journée').toBe('test');
    expect(apples, 'la suite n’est pas jouée par-dessus le Test').toBe(1);
    expect(denouements).toEqual([]);
    jouerLeTestDeForce();
    journeeDenouee();
  });

  it('garde (cas C11) — une séquence mixte antérieure réécrite par une transition sans ouverture : le fait n’est pas levé, la journée va au bout', () => {
    const entree = entreeParquee(true);
    expect(cartesDEntree(), 'prémisse : la séquence antérieure porte une carte d’entrée').toHaveLength(1);
    const resolues = piloter(KIND_QUITTE);
    expect(cartesDEntree(), 'prémisse : la transition a réécrit la séquence antérieure').toEqual([]);
    const anterieure = [...get().suspendedCascades, get().pendingCascade].find((c) => c?.title === entree);
    expect(anterieure?.participants.map((s) => s.label), 'prémisse : la séquence antérieure survit, réduite à sa révélation').toEqual(['Révélation']);
    expect(resolues?.map((s) => s.id), 'la journée est rendue résolue').toEqual(['j1', 'j2']);
    expect(apples, 'la journée est jouée en entier').toBe(2);
    expect(pile(), 'rien n’est parqué par-dessus l’antérieure').toEqual([entree]);
    expect(get().pendingCascade, 'le slot reste libre').toBeNull();
    expect(denouements, 'le dénouement revient à l’appelant').toEqual([]);
  });

  it('pilote imbriqué — `openSequence` en surface I dans un applier, dont l’applier ouvre le Test : pile [externe, imbriquée], ordre Test, imbriquée, externe, une fois chacun', () => {
    flowOuvert = testDeForce;
    setClotureDeCascade((done) => { if (done) denouements.push(`${done.title}@${apples}`); dispatchCascadeDone(banc.getState, set, done); });
    expect(piloter(KIND_PILOTE_IMBRIQUE), 'rien n’est rendu').toBeUndefined();
    expect(get().pendingTest?.actorId, 'prémisse : l’applier imbriqué a ouvert le Test du Meneur').toBe(get().party[0].id);
    expect(apples, 'ni l’imbriquée ni l’externe ne jouent leur suite par-dessus le Test').toBe(2);
    expect(pile(), 'pile [externe, imbriquée]').toEqual(['Journée', 'Imbriquée']);
    expect(get().pendingCascade?.purpose, 'le Test ouvert tient le slot').toBe('test');
    expect(denouements, 'aucun dénouement avant la clôture du Test').toEqual([]);
    jouerLeTestDeForce();
    expect(denouements, 'le Test, puis l’imbriquée (3 étapes jouées), puis l’externe (4), une fois chacun').toEqual(['Force@2', 'Imbriquée@3', 'Journée@4']);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  it('pilote imbriqué sous l’étape en validation d’une séquence qu’aucun siège ne tient, dont l’applier étend cette séquence : chaque étape se joue une fois, l’imbriquée reprend après elle', () => {
    const automate = get().party[1];
    flowOuvert = { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: automate.id, ops: [{ op: 'condition', id: { id: 'extenue' }, durationRounds: { dice: { n: 1, sides: 10 } } }] } };
    pushStep(set, displayStep({ id: 'p1', kind: KIND_PILOTE_IMBRIQUE, actorId: automate.id, label: fixtureText('Au slot') })!, 'sequence');
    expect(get().pendingCascade?.participants.map((s) => s.id), 'prémisse : l’étape de l’Automate tient le slot').toEqual(['p1']);
    get().jetValider('cascade');
    while (get().pendingCascade) avanceEtapeCascade(get);
    expect(apples, 'l’étape qui lance l’imbriquée, puis ses deux étapes, une fois chacune').toBe(3);
    expect(joues, 'l’imbriquée dans son ordre').toEqual(['i1', 'i2']);
    expect(actorIn(get(), automate.id)?.conditions.map((c) => c.id), 'l’État du dé, posé une fois').toEqual(['extenue']);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  it('pilote non-jour qui lit son retour (`seaScorbut`) : son dénouement est routé une fois, après la clôture de ce que l’applier a ouvert', () => {
    const automate = get().party[1];
    let continuations = 0;
    const resolues = openSequence(get, set, { title: 'Scorbut', purpose: 'seaScorbut', steps: [
      displayStep({ id: 'm1', kind: KIND_REVELE_A_PART, actorId: automate.id, label: fixtureText('Maladie 1') })!,
      displayStep({ id: 'm2', kind: KIND_INERTE, actorId: automate.id, label: fixtureText('Maladie 2') })!,
    ] });
    if (resolues) continuations++; // le patron d'appel réel (`continueSeaDayAfterCascade`, `voyageEnMer/journee.ts`)
    expect(get().pendingCascade?.purpose, 'prémisse : la révélation ouverte par l’applier tient le slot').toBe('affichage');
    expect(resolues, 'rien n’est rendu').toBeUndefined();
    expect(pile(), 'la séquence est parquée sous la révélation').toEqual(['Scorbut']);
    expect(apples, 'la suite n’est pas jouée par-dessus la révélation').toBe(1);
    expect(denouements, 'aucun dénouement avant la clôture de la révélation').toEqual([]);
    get().jetValider('cascade');
    expect(get().pendingCascade, 'prémisse : la révélation est close').toBeNull();
    expect(denouements, 'le dénouement est routé une fois').toEqual(['Scorbut']);
    expect(continuations, 'l’appelant n’a pas enchaîné sa continuation').toBe(0);
    expect(apples, 'la 2ᵉ étape est jouée une fois').toBe(2);
    expect(get().suspendedCascades, 'la pile est vide').toEqual([]);
  });

  describe('lancé dans la suite d’une sortie d’hôte : ce que l’applier ouvre passe avant la journée, puis la séquence parquée d’avant reprend à son curseur', () => {
    /** Le slot et la pile : `[titre, curseur]`, ou `null` pour un slot libre. */
    const slotEtPile = () => {
      const s = get();
      return { slot: s.pendingCascade ? [s.pendingCascade.title, s.pendingCascade.cursor] : null, pile: s.suspendedCascades.map((c) => [c.title, c.cursor]) };
    };
    /** `Parquée` jouée jusqu'à son curseur 1, parquée, slot libre ; puis la sortie d'un hôte hors séquence, dont la suite
     *  lance la journée. Rend le retour du pilote et le slot et la pile vus en fin de suite. */
    function sortieDontLaSuitePilote(premierKind: GenreDeCascade) {
      const meneur = get().party[0];
      startCascade(get, set, { title: 'Parquée', purpose: 'affichage', steps: [
        displayStep({ id: 'p1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Jouée') })!,
        displayStep({ id: 'p2', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Reste') })!,
      ] });
      get().jetValider('cascade');
      suspendActiveCascade(get, set);
      expect(slotEtPile(), 'prémisse : slot libre, la séquence parquée attend à son curseur').toEqual({ slot: null, pile: [['Parquée', 1]] });
      let retour: ReturnType<typeof openSequence>;
      let finDeSuite: ReturnType<typeof slotEtPile> | undefined;
      // Le `Get` du banc lui-même : la garde de réentrance de la sortie est keyée par son identité (`cascade.ts › enSortieDHote`).
      sortirDeLHote(banc.getState, set, {}, () => {
        retour = piloter(premierKind);
        finDeSuite = slotEtPile();
        joues.push('suite-fin');
      });
      return { retour: retour!, finDeSuite: finDeSuite! };
    }
    /** Les gestes qui closent ce que l'applier a ouvert, puis la fin : la séquence parquée d'avant au slot, à son curseur ;
     *  validée, slot et pile vides. */
    function laParqueeReprend(dejaJoues: string[]): void {
      expect(slotEtPile(), 'la séquence parquée d’avant revient au slot, à son curseur').toEqual({ slot: ['Parquée', 1], pile: [] });
      expect(joues, 'ordre des étapes jouées').toEqual(dejaJoues);
      get().jetValider('cascade');
      expect(joues, 'la séquence parquée d’avant joue sa suite, une fois').toEqual([...dejaJoues, 'p2']);
      expect(slotEtPile(), 'slot et pile vides').toEqual({ slot: null, pile: [] });
    }
    const SEMIS_INCANTATION_SANS_SUITE = 7;
    /** Le Sorcier rejoint le groupe, derrière le Meneur et l'Automate. */
    const rejoint = (w: ReturnType<typeof sorcier>) => { set({ party: [...get().party, w] }); return w; };
    const CAS: { cas: string; kind: GenreDeCascade; flow: () => Flow; ouverte: string; denouee: string; slotOuvert: () => unknown; clore: () => void }[] = [
      { cas: 'l’applier ouvre un Test', kind: KIND_OUVRE_FLOW, flow: () => testDeForce, ouverte: 'test', denouee: 'Force', slotOuvert: () => get().pendingCascade?.purpose, clore: jouerLeTestDeForce },
      { cas: 'l’applier ouvre un Test puis le parque, slot libre', kind: KIND_OUVRE_FLOW_PUIS_QUITTE, flow: () => testDeForce, ouverte: 'test', denouee: 'Force', slotOuvert: () => get().pendingCascade?.purpose, clore: jouerLeTestDeForce },
      { cas: 'l’applier ouvre l’incantation d’un lanceur tenu, validée', kind: KIND_OUVRE_FLOW, flow: () => incanter(rejoint(sorcier(false))), ouverte: 'incantation', denouee: 'Incantation', slotOuvert: () => get().pendingCascade?.participants[get().pendingCascade!.cursor].jet, clore: () => {
        seedBattleRng(SEMIS_INCANTATION_SANS_SUITE);
        get().jetLancer('incantation');
        const r = get().pendingCast!.result!;
        expect(r.cast && !r.isCritical && !r.isFumble, 'prémisse : le sort est lancé, sans conséquence appendue').toBe(true);
        get().jetValider('incantation');
        expect(get().pendingCast).toBeNull();
      } },
      { cas: 'l’applier ouvre l’incantation d’un lanceur tenu, renoncée', kind: KIND_OUVRE_FLOW, flow: () => incanter(rejoint(sorcier(false))), ouverte: 'incantation', denouee: 'Incantation', slotOuvert: () => get().pendingCascade?.participants[get().pendingCascade!.cursor].jet, clore: () => {
        get().jetAnnuler('incantation');
        expect(get().pendingCast).toBeNull();
      } },
    ];
    for (const { cas, kind, flow, ouverte, denouee, slotOuvert, clore } of CAS) it(`${cas} : l’ouverte, puis la journée, dénouées une fois chacune, puis la séquence parquée d’avant`, () => {
      flowOuvert = flow();
      const { retour, finDeSuite } = sortieDontLaSuitePilote(kind);
      expect(retour, 'rien n’est rendu').toBeUndefined();
      expect(finDeSuite.pile, 'en fin de suite, la journée parquée au-dessus de la séquence d’avant').toEqual([['Parquée', 1], ['Journée', 1]]);
      expect(slotOuvert(), 'ce que l’applier a ouvert tient le slot').toBe(ouverte);
      expect(slotEtPile(), 'la sortie ne reprend rien par-dessus l’ouverte').toEqual(finDeSuite);
      expect(denouements, 'aucun dénouement avant la clôture de l’ouverte').toEqual([]);
      clore();
      expect(denouements, 'l’ouverte, puis la journée, dénouées une fois chacune').toEqual([denouee, 'Journée']);
      laParqueeReprend(['p1', 'j1', 'suite-fin', 'j2']);
    });

    it('l’applier joue d’office l’incantation d’un lanceur IA : la journée est rendue finie à l’appelant, la sortie externe reprend la séquence parquée d’avant', () => {
      flowOuvert = incanter(rejoint(sorcier(true)));
      const { retour, finDeSuite } = sortieDontLaSuitePilote(KIND_OUVRE_FLOW);
      expect(retour?.map((s) => s.id), 'la journée est rendue résolue à l’appelant').toEqual(['j1', 'j2']);
      expect(finDeSuite, 'en fin de suite, la sortie imbriquée de l’incantation n’a rien repris').toEqual({ slot: null, pile: [['Parquée', 1]] });
      expect(denouements, 'la séquence de l’incantation se dénoue ; celui de la journée revient à l’appelant').toEqual(['Incantation']);
      laParqueeReprend(['p1', 'j1', 'j2', 'suite-fin']);
    });

    it('l’hôte AU CURSEUR de sa séquence : le Test que l’applier ouvre la rejoint derrière l’hôte, elle puis la journée dénouées une fois chacune, puis la séquence parquée d’avant', () => {
      flowOuvert = testDeForce;
      const meneur = get().party[0];
      startCascade(get, set, { title: 'Parquée', purpose: 'affichage', steps: [
        displayStep({ id: 'p1', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Jouée') })!,
        displayStep({ id: 'p2', kind: KIND_INERTE, actorId: meneur.id, label: fixtureText('Reste') })!,
      ] });
      get().jetValider('cascade');
      runFlow(get, set, { kind: 'test', test: { characteristic: 'force' }, reussite: posee('hote'), echec: posee('hote') });
      expect(slotEtPile(), 'prémisse : l’hôte au curseur de sa séquence, la séquence d’avant parquée à son curseur').toEqual({ slot: ['Force', 0], pile: [['Parquée', 1]] });
      get().jetLancer('test');
      let retour: ReturnType<typeof openSequence>;
      let finDeSuite: ReturnType<typeof slotEtPile> | undefined;
      sortirDeLHote(banc.getState, set, { pendingTest: null }, () => {
        retour = piloter(KIND_OUVRE_FLOW);
        finDeSuite = slotEtPile();
        joues.push('suite-fin');
      });
      expect(retour!, 'rien n’est rendu').toBeUndefined();
      expect(finDeSuite, 'en fin de suite, l’hôte encore au curseur, la journée parquée au-dessus de la séquence d’avant').toEqual({ slot: ['Force', 0], pile: [['Parquée', 1], ['Journée', 1]] });
      expect(slotEtPile(), 'le Test ouvert rejoint la séquence de l’hôte, au curseur derrière lui').toEqual({ slot: ['Force', 1], pile: [['Parquée', 1], ['Journée', 1]] });
      expect(denouements, 'aucun dénouement avant la clôture du Test ouvert').toEqual([]);
      expect(joues, 'ordre des étapes jouées').toEqual(['p1', 'j1', 'suite-fin']);
      jouerLeTestDeForce();
      expect(denouements, 'la séquence de l’hôte, puis la journée, dénouées une fois chacune').toEqual(['Force', 'Journée']);
      laParqueeReprend(['p1', 'j1', 'suite-fin', 'j2']);
    });
  });
});

describe('#4075 — borne : au slot, une séquence hors du prédicat `sequenceDuPiloteAContexteHorsCombat` dont la dernière étape suspend se dénoue au même geste', () => {
  beforeEach(groupe);
  /** La dernière étape : un choix sans défaut (le pilote s'y arrête, `cascade.ts › piloteImmediat`) dont l'applier quitte la scène. */
  const choixQuiQuitte = () => choiceStep({ id: 'q', kind: KIND_QUITTE, actorId: get().party[1].id, label: fixtureText('Quitte'), options: [{ key: 'a', label: fixtureText('A') }] })!;
  const MONTAGES: { cas: string; poser: () => void; reprise: unknown }[] = [
    { cas: 'séquence sans pilote', reprise: undefined, poser: () => startCascade(get, set, { title: 'Tenue', purpose: 'travelDay', steps: [choixQuiQuitte()] }) },
    { cas: 'pilote sans contexte', reprise: { sansContexte: true }, poser: () => { runCascadeImmediate(get, set, [choixQuiQuitte()]); } },
    { cas: 'pilote à contexte, en combat', reprise: { arret: 'tenues' }, poser: () => { set({ battle: COMBAT }); openSequence(get, set, { title: 'Tenue', purpose: 'travelDay', steps: [choixQuiQuitte()] }); } },
  ];
  for (const [geste, jouer] of [['Suivant', advanceCascade], ['Tout résoudre', resolveRemainingCascade]] as const) for (const { cas, poser, reprise } of MONTAGES) {
    it(`${cas}, par « ${geste} » : la séquence finie est rendue à l’appelant, la pile est vide`, () => {
      poser();
      const tenue = get().pendingCascade!;
      expect([tenue.cursor, tenue.participants.length, tenue.piloteImmediat], `prémisse (${cas}) : le choix tient le slot`).toEqual([0, 1, reprise]);
      get().jetRegler('cascade', 'choix', 'a', 'q');
      const done = jouer(get, set);
      expect(apples, `prémisse (${cas}) : l’étape est jouée une fois`).toBe(1);
      expect(done?.participants.map((s) => s.id), `la séquence finie est rendue pour son dénouement (${cas})`).toEqual(['q']);
      expect(get().suspendedCascades, `la pile est vide (${cas})`).toEqual([]);
    });
  }
});

describe('#4075 — borne : une révélation émise sous une séquence au slot hors du prédicat `sequenceDuPiloteAContexteHorsCombat` la rejoint', () => {
  beforeEach(groupe);
  /** La dernière étape : un choix sans défaut (le pilote s'y arrête, `cascade.ts › piloteImmediat`) dont l'applier émet une révélation. */
  const choixQuiRevele = () => choiceStep({ id: 'q', kind: KIND_REVELE, actorId: get().party[1].id, label: fixtureText('Révèle'), options: [{ key: 'a', label: fixtureText('A') }] })!;
  const MONTAGES: { cas: string; poser: () => void; reprise: unknown }[] = [
    { cas: 'séquence sans pilote', reprise: undefined, poser: () => startCascade(get, set, { title: 'Tenue', purpose: 'travelDay', steps: [choixQuiRevele()] }) },
    { cas: 'pilote sans contexte', reprise: { sansContexte: true }, poser: () => { runCascadeImmediate(get, set, [choixQuiRevele()]); } },
    { cas: 'pilote à contexte, en combat', reprise: { arret: 'tenues' }, poser: () => { set({ battle: COMBAT }); openSequence(get, set, { title: 'Tenue', purpose: 'travelDay', steps: [choixQuiRevele()] }); } },
  ];
  for (const { cas, poser, reprise } of MONTAGES) {
    it(`${cas}, par « Suivant » : la révélation rejoint la séquence, elle n’ouvre pas la sienne`, () => {
      poser();
      const tenue = get().pendingCascade!;
      expect([tenue.cursor, tenue.participants.length, tenue.piloteImmediat], `prémisse (${cas}) : le choix tient le slot`).toEqual([0, 1, reprise]);
      get().jetRegler('cascade', 'choix', 'a', 'q');
      advanceCascade(get, set);
      expect(apples, `prémisse (${cas}) : l’étape est jouée une fois`).toBe(1);
      expect(slotsSousRevelation, `la séquence tient toujours le slot après l’émission (${cas})`).toEqual([tenue.purpose]);
      expect(get().pendingCascade?.purpose, `aucune séquence d’affichage au slot (${cas})`).not.toBe('affichage');
      expect(get().suspendedCascades, `aucune séquence parquée (${cas})`).toEqual([]);
    });
  }
  it('pilote à contexte, hors combat, par « Suivant » : la révélation ouvre la sienne, la séquence attend en pile, finie', () => {
    openSequence(get, set, { title: 'Tenue', purpose: 'travelDay', steps: [choixQuiRevele()] });
    expect(get().pendingCascade?.piloteImmediat, 'prémisse : le choix tient le slot, sous son pilote à contexte').toEqual({ arret: 'tenues' });
    get().jetRegler('cascade', 'choix', 'a', 'q');
    advanceCascade(get, set);
    expect(slotsSousRevelation, 'la révélation tient le slot dès son émission').toEqual(['affichage']);
    const slot = get().pendingCascade;
    expect([slot?.purpose, slot?.participants.map((x) => x.label)], 'la révélation tient le slot, seule').toEqual(['affichage', ['Révélation']]);
    expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), 'la séquence attend en pile, finie').toEqual([['travelDay', 1]]);
  });
});

describe('#3981 — la clôture d’un jet hôte hors combat rend le slot à son état d’avant', () => {
  beforeEach(groupe);
  const testDeForce: Flow = { kind: 'test', test: { characteristic: 'force' }, reussite: posee('force'), echec: posee('force') };
  const note = () => displayStep({ id: 'note', kind: KIND_INERTE, actorId: get().party[0].id, label: fixtureText('Note') })!;

  it('une séquence [hôte test, note] arrive à `note` après `jetValider(\'test\')`', () => {
    runFlow(get, set, testDeForce);
    startCascade(get, set, { title: 'Suite', purpose: 'test', steps: [note()] });
    expect(get().pendingCascade?.participants.map((s) => s.jet ?? s.id), 'prémisse : la séquence porte l’hôte puis la note').toEqual(['test', 'note']);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().flags.force, 'la branche du Test est jouée').toBe(true);
    const slot = get().pendingCascade;
    expect(slot?.participants[slot.cursor]?.id, 'le curseur est posé sur la note').toBe('note');
    expect(get().pendingTest).toBeNull();
  });

  it('une cascade « Autre » suspendue par `openSkillTest` revient au slot après la clôture du Test', () => {
    startCascade(get, set, { title: 'Autre', purpose: 'affichage', steps: [note()] });
    runFlow(get, set, testDeForce);
    expect(get().suspendedCascades.map((c) => c.title), 'prémisse : « Autre » est suspendue sous le Test').toEqual(['Autre']);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().pendingCascade?.title, '« Autre » tient le slot').toBe('Autre');
    expect(get().suspendedCascades).toEqual([]);
  });

  it('un Test seul se ferme : slot vide, pile vide', () => {
    runFlow(get, set, testDeForce);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().pendingCascade).toBeNull();
    expect(get().suspendedCascades).toEqual([]);
  });
  it('la branche du Test se joue AVANT l’étape suivante, même jouée d’office', () => {
    runFlow(get, set, { ...testDeForce, reussite: posee('x'), echec: posee('x') });
    const jet = monoStep({ id: 'jet-auto', kind: KIND_VOIT_LES_FLAGS, actor: get().party[1], label: fixtureText('Jet auto'), difficulty: 'intermediaire', stake: voyageStakeRef('equipage-progression'), ligne: { valeur: 50 }, teste: TESTE_DE_TEST })!;
    startCascade(get, set, { title: 'Suite', purpose: 'test', steps: [jet] });
    get().jetLancer('test');
    get().jetValider('test');
    expect(flagsVus, 'le jet d’office s’applique une fois, sur l’état que la branche a produit').toEqual([{ x: true }]);
    expect(get().pendingCascade, 'la séquence allée au bout est dénouée').toBeNull();
  });

  it('un Test ouvert par la branche est la suite IMMÉDIATE de l’hôte, et se valide à son tour', () => {
    const testB: Flow = { ...testDeForce, reussite: posee('B'), echec: posee('B') };
    runFlow(get, set, { ...testDeForce, reussite: testB, echec: testB });
    startCascade(get, set, { title: 'Suite', purpose: 'test', steps: [note()] });
    get().jetLancer('test');
    get().jetValider('test');
    const slot = get().pendingCascade!;
    expect(slot.participants.map((s) => s.jet ?? s.id), 'B s’insère juste derrière A').toEqual(['test', 'test', 'note']);
    expect(slot.cursor, 'le curseur est posé sur B').toBe(1);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().flags.B, 'la branche de B est jouée').toBe(true);
    const apres = get().pendingCascade!;
    expect(apres.participants[apres.cursor]?.id, 'le curseur est posé sur la note').toBe('note');
    expect(get().pendingTest).toBeNull();
  });

  it('#4429 — un hôte DERNIER dont la branche ouvre un Test : B suit l’hôte dans la MÊME séquence, qui se dénoue une fois à la fin', () => {
    const denouees: { titre: string; etapes: string[] }[] = [];
    setClotureDeCascade((done) => {
      if (done) denouees.push({ titre: done.title, etapes: done.participants.map((s) => `${s.jet ?? s.id}${s.committed ? '[C]' : ''}`) });
      dispatchCascadeDone(banc.getState, set, done);
    });
    const testB: Flow = { ...testDeForce, reussite: posee('B'), echec: posee('B') };
    runFlow(get, set, { ...testDeForce, reussite: testB, echec: testB });
    const hote = get().pendingCascade!;
    expect(hote.participants.map((s) => s.jet ?? s.id), 'prémisse : l’hôte est la dernière étape de sa séquence').toEqual(['test']);
    get().jetLancer('test');
    get().jetValider('test');
    const slot = get().pendingCascade!;
    expect(slot.title, 'la séquence de l’hôte tient le slot').toBe(hote.title);
    expect(slot.participants.map((s) => `${s.jet ?? s.id}${s.committed ? '[C]' : ''}`), 'l’hôte validé, B derrière lui').toEqual(['test[C]', 'test']);
    expect(slot.participants[0].id, 'l’hôte est la même étape').toBe(hote.participants[0].id);
    expect(slot.cursor, 'le curseur est posé sur B').toBe(1);
    expect(denouees, 'aucun dénouement tant que B attend').toEqual([]);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().flags.B, 'la branche de B est jouée').toBe(true);
    expect(get().pendingCascade, 'la séquence allée au bout quitte le slot').toBeNull();
    expect(denouees, 'la séquence se dénoue une fois, l’hôte et B validés').toEqual([{ titre: hote.title, etapes: ['test[C]', 'test[C]'] }]);
  });

  it('#4429 — aucun état publié ne pose le curseur sur un hôte orphelin : sortie d’hôte suivie d’étapes (#1852 cond. 3)', () => {
    runFlow(get, set, testDeForce);
    startCascade(get, set, { title: 'Suite', purpose: 'test', steps: [note()] });
    get().jetLancer('test');
    expect(orphelinsPublies(banc.subscribe, () => get().jetValider('test')), 'le slot se vide et l’hôte se valide dans le MÊME état').toEqual([]);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.id, 'prémisse : la sortie a mené à la note').toBe('note');
  });

  /** L'hôte appendu hors du curseur n'a pas la main (#6586) : ses verbes sont refusés et l'étape au curseur n'est pas
   *  appliquée à sa place ; elle jouée, l'hôte prend le curseur et sa branche se joue. */
  const hoteHorsDuCurseur = (auCurseur: BuiltCascadeStep) => {
    startCascade(get, set, { title: 'Avant', purpose: 'test', steps: [auCurseur] });
    runFlow(get, set, { ...testDeForce, reussite: posee('x'), echec: posee('x') });
    expect(get().pendingCascade?.participants.map((s) => s.jet ?? s.id), 'prémisse : l’hôte est appendu derrière le curseur').toEqual([auCurseur.id, 'test']);
    const sequence = get().pendingCascade!.participants.map((s) => s.id);
    get().jetLancer('test');
    get().jetValider('test');
    expect(get().pendingTest?.roll ?? null, 'le Test hors du curseur ne se lance pas').toBeNull();
    expect(get().flags.x, 'sa branche attend').toBeUndefined();
    expect(apples, 'l’étape au curseur n’est pas appliquée à la place de l’hôte').toBe(0);
    const slot = get().pendingCascade;
    expect(slot?.title, 'le slot « Avant » est conservé').toBe('Avant');
    expect([slot?.participants.map((s) => s.id), slot?.cursor], 'la séquence est intacte, le curseur sur son étape').toEqual([sequence, 0]);
    avanceEtapeCascade(get);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.jet, 'l’hôte prend le curseur').toBe('test');
    avanceEtapeCascade(get);
    expect(get().flags.x, 'la branche du Test est jouée').toBe(true);
    expect(get().pendingTest).toBeNull();
  };
  it('un hôte derrière une note au curseur attend la note', () => hoteHorsDuCurseur(note()));
  it('un hôte derrière un jet du meneur non lancé attend ce jet, et sa branche n’est pas perdue', () => hoteHorsDuCurseur(
    monoStep({ id: 'jet-meneur', kind: KIND_INERTE, actor: get().party[0], label: fixtureText('Jet meneur'), difficulty: 'intermediaire', stake: voyageStakeRef('equipage-progression'), ligne: { valeur: 50 }, teste: TESTE_DE_TEST })!,
  ));

  it('une sortie imbriquée qui dénoue sa séquence ne reprend pas la pile : la sortie externe la reprend après sa suite', () => {
    startCascade(get, set, { title: 'Autre', purpose: 'affichage', steps: [note()] });
    suspendActiveCascade(get, set);
    const pendantLaSuite: string[][] = [];
    // Le `get` du propriétaire, celui que les verbes du store passent à la sortie imbriquée.
    sortirDeLHote(banc.getState, set, {}, () => {
      runFlow(get, set, testDeForce);
      const jet = monoStep({ id: 'jet-auto', kind: KIND_VOIT_LES_FLAGS, actor: get().party[1], label: fixtureText('Jet auto'), difficulty: 'intermediaire', stake: voyageStakeRef('equipage-progression'), ligne: { valeur: 50 }, teste: TESTE_DE_TEST })!;
      startCascade(get, set, { title: 'Interne', purpose: 'test', steps: [jet] });
      get().jetLancer('test');
      get().jetValider('test');
      expect(flagsVus, 'prémisse : la séquence interne est allée au bout').toHaveLength(1);
      pendantLaSuite.push(get().suspendedCascades.map((c) => c.title));
    });
    expect(pendantLaSuite, 'pendant la suite externe, « Autre » reste parquée').toEqual([['Autre']]);
    expect(get().pendingCascade?.title, 'la sortie externe la reprend').toBe('Autre');
    expect(get().suspendedCascades).toEqual([]);
  });
});

describe('#4248 — l’hôte d’incantation se clôt par la sortie d’hôte', () => {
  /** Sorcier contre un ennemi lanceur de `sort`, combat ouvert ; `ia` donne la main à l'ennemi. */
  function duel(ia: boolean, sort = 'flechette'): { lanceur: Combatant; cible: Combatant } {
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
    w.spells = [sort];
    banc.getState().ensemencerLeTirage(21);
    banc.setState({ party: [w] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().ensemencerLeTirage(21);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const [E, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
    autres.forEach((e) => (e.dead = true));
    E.spells = [sort];
    H.pos = { x: 10, y: 10 }; E.pos = { x: 14, y: 10 };
    H.wounds = blessuresDeBase(99, 99, H); E.wounds = blessuresDeBase(99, 99, E);
    if (ia) b.turn = b.order.indexOf(E.id);
    // Le Sort de l'IA sans Contre-sort : le sorcier a déjà tenté sa Dissipation ce Round. LDB 46 l.156
    if (ia) H.dispelledThisRound = true;
    banc.setState({ battle: { ...b }, pendingCast: null, pendingCascade: null });
    return ia ? { lanceur: E, cible: H } : { lanceur: H, cible: E };
  }

  /** Incante la Fléchette au jet figé, l'hôte ouvert comme `castSpell`, puis « Appliquer ». */
  function incante(lanceur: Combatant, cible: Combatant, maladresse: boolean): void {
    banc.setState({
      pendingCast: {
        casterId: lanceur.id, targetId: cible.id, spellId: 'flechette', missile: true,
        result: maladresse
          ? { cast: false, roll: 99, target: 40, sl: drFixe(-3), isCritical: false, isFumble: true }
          : { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false },
      },
    });
    openCastCascade(banc.getState, banc.setState, lanceur);
    banc.getState().jetValider('incantation');
  }

  /** Incante le Projectile de zone (ZdE) au jet critique, l'hôte ouvert comme `castSpell`, puis « Appliquer ». */
  function incanteZone(lanceur: Combatant, cible: Combatant, ia: boolean, critChoice: CritChoice): void {
    banc.setState({
      pendingCast: {
        casterId: lanceur.id, targetId: cible.id, spellId: PROJECTILE_DE_ZONE.id, missile: true, counterspellRouted: true, critChoice,
        result: { cast: true, roll: 22, target: 60, sl: drFixe(2), isCritical: true, isFumble: false },
        zone: { center: null, ...(ia ? { autoCenter: { x: 10, y: 10 } } : {}) },
      },
    });
    openCastCascade(banc.getState, banc.setState, lanceur);
    banc.getState().jetValider('incantation');
  }

  const journal = () => banc.getState().battle!.log.map((l) => texteRedige(l.entree));
  const etapes = () => banc.getState().pendingCascade!.participants.map((p) => `${p.kind}${p.committed ? '[C]' : ''}${p.table?.result ? '[R]' : ''}`);

  it('lanceur héros : l’étape d’incantation est validée et son Imparfaite reste montrée au joueur', () => {
    const { lanceur, cible } = duel(false);
    incante(lanceur, cible, true);
    const c = banc.getState().pendingCascade!;
    expect(c.participants[0], 'l’hôte d’incantation est une étape validée de sa séquence').toMatchObject({ jet: 'incantation', committed: true });
    expect(c.participants[c.cursor], 'le dé du Tableau attend la main du joueur').toMatchObject({ kind: 'tableDIncantationImparfaite' });
    expect(c.participants[c.cursor].table?.result, 'rien n’est tiré dans le dos du joueur').toBeUndefined();
    avanceEtapeCascade(banc.getState);
    const revele = banc.getState().pendingCascade!;
    expect(revele.participants[revele.cursor], 'l’Imparfaite tirée s’affiche dans la même séquence').toMatchObject({ kind: 'incantationImparfaite' });
  });

  it('lanceur IA : son Imparfaite se joue d’office, PUIS son tour reprend', () => {
    const { lanceur, cible } = duel(true);
    incante(lanceur, cible, true);
    expect(banc.getState().pendingCascade, 'aucun siège ne tient la conséquence : la séquence va au bout').toBeNull();
    banc.avancer(5000);
    const j = journal();
    const imparfaite = j.findIndex((l) => /Incantation Imparfaite/.test(l));
    expect(imparfaite, 'l’Imparfaite du lanceur IA est appliquée').toBeGreaterThanOrEqual(0);
    expect(activeCombatant(banc.getState().battle!)?.id, 'le tour de l’IA a repris et fini').not.toBe(lanceur.id);
    expect(j.findIndex((l) => /Round 2/.test(l)), 'la reprise de l’IA vient après la conséquence').toBeGreaterThan(imparfaite);
  });

  it('lanceur IA sans conséquence : la situation se ferme et son tour reprend', () => {
    const { lanceur, cible } = duel(true);
    incante(lanceur, cible, false);
    expect(banc.getState().pendingCascade).toBeNull();
    expect(banc.getState().pendingCast).toBeNull();
    banc.avancer(5000);
    expect(activeCombatant(banc.getState().battle!)?.id).not.toBe(lanceur.id);
  });

  it('#4429 — lanceur héros : aucun état publié ne pose le curseur sur un hôte orphelin (#1852 cond. 3)', () => {
    const { lanceur, cible } = duel(false);
    expect(orphelinsPublies(banc.subscribe, () => incante(lanceur, cible, true)), 'le slot se vide et l’hôte se valide dans le MÊME état').toEqual([]);
    expect(banc.getState().pendingCascade!.participants[0], 'prémisse : l’hôte est validé').toMatchObject({ jet: 'incantation', committed: true });
  });

  it('#4429 — lanceur IA : le Tableau d’Imparfaite que pousse `applyCast` suit l’hôte dans SA séquence, dénouée une fois', () => {
    const denouees: string[][] = [];
    setClotureDeCascade((done) => {
      if (done) denouees.push(done.participants.map((p) => `${p.kind}${p.committed ? '[C]' : ''}`));
      dispatchCascadeDone(banc.getState, banc.setState, done);
    });
    const { lanceur, cible } = duel(true);
    incante(lanceur, cible, true);
    expect(banc.getState().pendingCascade, 'aucun siège ne tient la conséquence : la séquence va au bout').toBeNull();
    expect(denouees.map((etapes) => etapes.slice(0, 2)), 'une séquence : l’hôte validé, puis le Tableau').toEqual([['incantation[C]', 'tableDIncantationImparfaite[C]']]);
  });

  it('ZdE, lanceur héros : la pose au clic clôt l’hôte et laisse le Tableau à la main du joueur', () => {
    const { lanceur, cible } = duel(false, PROJECTILE_DE_ZONE.id);
    incanteZone(lanceur, cible, false, 'critique');
    commitPlacedZone(banc.getState, banc.setState, { x: 14, y: 10 });
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
    expect(etapes(), 'l’hôte validé, le dé du Tableau pas tiré').toEqual(['incantation[C]', 'tableDIncantationImparfaite']);
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('ZdE, lanceur IA, Puissance totale : la séquence va au bout et son tour reprend une seule fois', () => {
    const { lanceur, cible } = duel(true, PROJECTILE_DE_ZONE.id);
    incanteZone(lanceur, cible, true, 'puissance');
    expect(banc.getState().pendingCascade).toBeNull();
    const j = journal();
    expect(j.some((l) => l.includes(`lance ${PROJECTILE_DE_ZONE.label}`)), 'la zone est posée d’office').toBe(true);
    expect(j.some((l) => /Incantation Imparfaite Mineure/.test(l)), 'l’Imparfaite est appliquée').toBe(true);
    banc.avancer(5000);
    expect(journal().filter((l) => /— Round 2 —/.test(l)), 'une seule reprise du tour').toHaveLength(1);
  });

  it('ZdE, lanceur IA, effet critique : la sortie d’hôte enchaîne la Localisation du Critique, la Déviation du joueur, puis le Tableau tiré', () => {
    const { lanceur, cible } = duel(true, PROJECTILE_DE_ZONE.id);
    incanteZone(lanceur, cible, true, 'critique');
    const imparfaites = () => journal().filter((l) => /Incantation Imparfaite Mineure/.test(l)).length;
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
    expect(etapes(), 'la Localisation attend le joueur touché').toEqual(['incantation[C]', 'localisationDuCoup', 'tableDIncantationImparfaite']);
    expect(imparfaites(), 'le Tableau n’est pas tiré').toBe(0);
    expect(draineCascade(banc.getState).filter((k) => k !== 'operationsDe'), 'le joueur tire sa Localisation, valide sa Déviation et son Coup Critique (hors les dés de sa rangée), l’IA tire son Tableau').toEqual(['localisationDuCoup', 'deviation', 'critique']);
    expect(imparfaites(), 'le Tableau est tiré').toBeGreaterThan(0);
    expect(banc.getState().pendingCascade, 'la séquence se clôt').toBeNull();
  });

  it.each([
    { spellId: 'flechette', zone: false, focalise: false, diction: false },
    { spellId: PROJECTILE_DE_ZONE.id, zone: true, focalise: false, diction: false },
    { spellId: PROJECTILE_DE_ZONE.id, zone: true, focalise: true, diction: false },
    { spellId: 'flechette', zone: false, focalise: true, diction: true },
  ])('#4431 — $spellId critique dissipé (focalisé : $focalise, Diction : $diction)', ({ spellId, zone, focalise, diction }) => {
    const { lanceur, cible } = duel(false, spellId);
    if (diction) lanceur.talents.push({ talentId: 'diction-instinctive', times: 1 });
    if (focalise) lanceur.focus = { spell: spellId, dr: 4 };
    const blessures = cible.wounds.current;
    banc.setState({
      pendingCast: {
        casterId: lanceur.id, targetId: zone ? lanceur.id : cible.id, spellId, missile: true,
        counterspellRouted: true, critChoice: 'puissance',
        result: { cast: true, roll: 22, target: 60, sl: drFixe(4), isCritical: true, isFumble: false },
        ...(zone ? { zone: { center: null } } : {}),
      },
    });
    openCastCascade(banc.getState, banc.setState, lanceur);
    applyCounterspellOutcome(banc.getState, banc.setState, cible,
      { dispelled: true, counter: { roll: 5, target: 60, sl: drFixe(6), success: verdictFixe(true), isDouble: false }, drDuSort: -2, log: entreeDeNarration(fixtureText('Dissipé')) });
    expect(banc.getState().pendingCast?.result).toMatchObject({ dispelled: true, cast: false, isCritical: true });
    banc.getState().jetValider('incantation');

    expect(banc.getState().pendingCast).toBeNull();
    expect(banc.getState().battle!.combatants.find((c) => c.id === cible.id)?.wounds.current).toBe(blessures);
    expect(journal().join('\n')).not.toMatch(/Puissance totale/);
    const cascade = banc.getState().pendingCascade;
    const jets = cascade?.participants.filter((p) => p.kind === 'tableDIncantationImparfaite') ?? [];
    expect(jets).toEqual(diction ? [] : [expect.objectContaining({
      incantationImparfaite: expect.objectContaining({ severity: 'mineure' }),
    })]);
  });
});

describe('#4255 — une clôture d’hôte hors sortie d’hôte n’efface pas la suite de sa séquence', () => {
  /** Sorcier contre un ennemi, combat ouvert, la main au héros. */
  function duel(): { heros: Combatant; ennemi: Combatant } {
    const w = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'W', careerTalent: { id: 'magie-mineure' }, seed: 707 });
    w.spells = [PROJECTILE_DE_ZONE.id];
    banc.getState().ensemencerLeTirage(21);
    banc.setState({ party: [w] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    draineEtapes(banc.getState);
    banc.getState().ensemencerLeTirage(21);
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const [E, ...autres] = b.combatants.filter((c) => c.kind === 'ennemi');
    autres.forEach((e) => (e.dead = true));
    H.pos = { x: 10, y: 10 }; E.pos = { x: 11, y: 10 };
    H.wounds = blessuresDeBase(40, 40, H); E.wounds = blessuresDeBase(40, 40, E);
    b.turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b }, pendingCast: null, pendingCascade: null });
    return { heros: H, ennemi: E };
  }

  /** Une étape déjà appendue DERRIÈRE l'hôte de la séquence, avant sa clôture. */
  function suiteDejaAppendue(heros: Combatant): void {
    pushDisplay(banc.setState, { id: 'suite-appendue', kind: 'issueDuPiegeALame', actorId: heros.id, icon: 'objet/arme', label: fixtureText('suite'), outcome: [{ entree: entreeDeNarration(fixtureText('suite')) }] });
  }

  /** Le Projectile de zone (ZdE) au jet figé, l'hôte ouvert comme `castZoneSpell`. */
  function incanteZone(heros: Combatant, result: CastResult): void {
    banc.setState({
      pendingCast: {
        casterId: heros.id, targetId: heros.id, spellId: PROJECTILE_DE_ZONE.id, missile: true, counterspellRouted: true,
        result, zone: { center: null },
      },
    });
    openCastCascade(banc.getState, banc.setState, heros);
  }

  const etapes = () => banc.getState().pendingCascade?.participants.map((p) => `${p.id}${p.committed ? '[C]' : ''}`);

  it('ZdE qui n’aboutit pas : l’hôte d’incantation est validé, l’étape qui le suit reste au curseur', () => {
    const { heros } = duel();
    incanteZone(heros, { cast: false, roll: 77, target: 40, sl: drFixe(-3), isCritical: false, isFumble: false });
    suiteDejaAppendue(heros);
    banc.getState().jetValider('incantation');
    expect(banc.getState().pendingCast).toBeNull();
    expect(etapes()![0]).toMatch(/\[C\]$/);
    expect(etapes()![1]).toBe('suite-appendue');
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
  });

  it('ZdE posée dans le vide : l’hôte d’incantation est validé, l’étape qui le suit reste au curseur', () => {
    const { heros } = duel();
    incanteZone(heros, { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false });
    banc.getState().jetValider('incantation');
    suiteDejaAppendue(heros);
    commitPlacedZone(banc.getState, banc.setState, { x: 10, y: 14 });
    expect(banc.getState().pendingCast).toBeNull();
    expect(banc.getState().battle!.acted, 'le Sort lancé à vide consomme l’Action').toBe(true);
    expect(etapes()![0]).toMatch(/\[C\]$/);
    expect(etapes()![1]).toBe('suite-appendue');
    expect(banc.getState().pendingCascade!.cursor).toBe(1);
  });

  const genres = () => banc.getState().pendingCascade?.participants.map((p) => `${p.kind}${p.committed ? '[C]' : ''}`);

  for (const [critique, attendu] of [
    [false, ['desengagement[C]', 'issueDuPiegeALame']],
    [true, ['desengagement[C]', 'deviation', 'mouvementDeFuite', 'issueDuPiegeALame']],
  ] as const) {
    it(`Fuite (coup dans le dos ${critique ? 'critique' : 'simple'}) : l’hôte de Désengagement est validé, ses conséquences s’insèrent devant l’étape qui le suit`, () => {
      const { heros, ennemi } = duel();
      heros.engagedWith = [ennemi.id]; ennemi.engagedWith = [heros.id];
      startDisengage(banc.getState, banc.setState, heros);
      suiteDejaAppendue(heros);
      banc.setState({
        pendingDisengage: {
          moverId: heros.id, foeId: ennemi.id, canSacrifice: false, phase: 'fuir', coup: PASSE, atk: null, def: null, result: null,
          fuir: { participants: [
            { id: ennemi.id, kind: 'backstab', interactive: false, result: { hit: true, attackerRoll: critique ? 11 : 30, netSL: 1, location: 'corps', damage: critique ? 50 : 4, woundsLost: critique ? 50 : 4, critical: critique, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST } },
            { id: heros.id, kind: 'touche', interactive: true, test: testDeRegle('fuite', 'touche-en-fuyant'), jet: { success: verdictFixe(false), roll: 70, target: 50, sl: drFixe(-2) } },
          ] },
        },
      });
      banc.getState().jetValider('fuite');
      expect(banc.getState().pendingDisengage).toBeNull();
      expect(genres()).toEqual(attendu);
      expect(banc.getState().pendingCascade!.cursor).toBe(1);
    });
  }

  describe('#4255 lot 2 — toute tentative de ZdE se résout par `applyCast`', () => {
    const rate: CastResult = { cast: false, roll: 77, target: 40, sl: drFixe(-3), isCritical: false, isFumble: false };

    it('ZdE non posée ratée, focalisée : l’Action et le focus sont consommés, l’Imparfaite Mineure suit l’hôte (LDB 46 l.132)', () => {
      const { heros } = duel();
      heros.focus = { spell: PROJECTILE_DE_ZONE.id, dr: 4 };
      incanteZone(heros, rate);
      banc.getState().jetValider('incantation');
      expect(banc.getState().pendingCast).toBeNull();
      expect(banc.getState().battle!.acted, 'la tentative consomme l’Action').toBe(true);
      expect(heros.focus, 'l’énergie focalisée est perdue').toBeUndefined();
      expect(genres()).toEqual(['incantation[C]', 'tableDIncantationImparfaite']);
    });

    it('ZdE non posée en Maladresse : l’hôte validé, le Tableau d’Imparfaite suit dans la cascade (LDB 46 l.85)', () => {
      const { heros } = duel();
      incanteZone(heros, { ...rate, roll: 99, isFumble: true });
      banc.getState().jetValider('incantation');
      expect(genres()).toEqual(['incantation[C]', 'tableDIncantationImparfaite']);
      expect(banc.getState().pendingCascade!.cursor).toBe(1);
      expect(banc.getState().battle!.acted).toBe(true);
    });

    it('ZdE DISSIPÉE : aucun effet, l’Action est consommée', () => {
      const { heros, ennemi } = duel();
      const avant = { h: heros.wounds.current, e: ennemi.wounds.current };
      incanteZone(heros, { cast: false, dispelled: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false });
      banc.getState().jetValider('incantation');
      expect(banc.getState().pendingCast).toBeNull();
      expect(banc.getState().battle!.acted).toBe(true);
      expect({ h: heros.wounds.current, e: ennemi.wounds.current }, 'personne n’est touché').toEqual(avant);
    });

    it('ZdE posée dans une zone vide : le composant est consumé (LDB 46 l.111), l’Action consommée, personne n’est touché', () => {
      const { heros, ennemi } = duel();
      heros.items = [...(heros.items ?? []), objetDeTest('composant-d-incantation', { uid: 'comp-projectile', sortLie: PROJECTILE_DE_ZONE.id })];
      const avant = { h: heros.wounds.current, e: ennemi.wounds.current };
      incanteZone(heros, { cast: true, roll: 21, target: 60, sl: drFixe(2), isCritical: false, isFumble: false });
      banc.getState().jetValider('incantation');
      commitPlacedZone(banc.getState, banc.setState, { x: 10, y: 14 });
      expect(banc.getState().battle!.acted).toBe(true);
      expect((heros.items ?? []).some((it) => it.uid === 'comp-projectile'), 'le composant est consumé').toBe(false);
      expect({ h: heros.wounds.current, e: ennemi.wounds.current }).toEqual(avant);
    });

    for (const [nom, res] of [
      ['ratée', rate],
      ['en Maladresse', { ...rate, roll: 99, isFumble: true }],
      ['dissipée', { ...rate, dispelled: true }],
    ] as const) {
      it(`ZdE non posée ${nom} d’un lanceur IA : la fenêtre se ferme, aucun coup n’est porté`, () => {
        const { ennemi } = duel();
        ennemi.spells = [PROJECTILE_DE_ZONE.id];
        ennemi.pos = { x: 14, y: 10 };
        const b = banc.getState().battle!;
        banc.setState({ battle: { ...b, turn: b.order.indexOf(ennemi.id) } });
        const coups: string[] = [];
        const off = bus.on(EVT.ANIM_ATTACK, (p: { to: string }) => coups.push(p.to));
        incanteZone(ennemi, res);
        banc.getState().jetValider('incantation');
        banc.avancer(8000);
        off?.();
        expect(banc.getState().pendingCast).toBeNull();
        expect(coups).toEqual([]);
      });
    }
  });

  describe('#4255 lot 3 — la clôture d’un hôte de combat garde les étapes qui le suivent', () => {
    /** Le héros Engagé avec l'ennemi, le menu de Désengagement ouvert, une étape déjà appendue derrière lui. */
    function desengagementSuivi(avantage: number): { heros: Combatant; ennemi: Combatant } {
      const { heros, ennemi } = duel();
      heros.engagedWith = [ennemi.id]; ennemi.engagedWith = [heros.id];
      poserLElan(heros, avantage); poserLElan(ennemi, 0);
      startDisengage(banc.getState, banc.setState, heros);
      suiteDejaAppendue(heros);
      return { heros, ennemi };
    }
    const suiteAuCurseur = (hote: string) => {
      expect(genres()).toEqual([`${hote}[C]`, 'issueDuPiegeALame']);
      expect(banc.getState().pendingCascade!.cursor).toBe(1);
    };

    it('Sacrifier l’Avantage : l’hôte de Désengagement est validé, l’étape qui le suit reste au curseur (LDB 15 l.47)', () => {
      const { heros } = desengagementSuivi(3);
      expect(banc.getState().pendingDisengage!.canSacrifice, 'prémisse : l’option est offerte').toBe(true);
      banc.getState().jetRegler('desengagement', 'sacrifier', true);
      expect(banc.getState().pendingDisengage).toBeNull();
      expect(heros.advantage).toBe(0);
      expect(heros.engagedWith).toEqual([]);
      expect(banc.getState().battle!.acted, 'l’Action est préservée').toBe(false);
      suiteAuCurseur('desengagement');
    });

    it('Esquive appliquée : l’hôte de Désengagement est validé, l’étape qui le suit reste au curseur (LDB 15 l.49)', () => {
      const { heros, ennemi } = desengagementSuivi(0);
      banc.setState({ pendingDisengage: { ...banc.getState().pendingDisengage!, phase: 'esquive',
        atk: { roll: 70, target: 40, success: verdictFixe(false), sl: drFixe(-3), isDouble: false }, def: { roll: 10, target: 40, success: verdictFixe(true), sl: drFixe(3), isDouble: false }, result: 'reussite' } });
      banc.getState().jetValider('desengagement');
      expect(banc.getState().pendingDisengage).toBeNull();
      expect(heros.engagedWith).not.toContain(ennemi.id);
      expect(banc.getState().battle!.acted, 'l’Esquive est l’Action').toBe(true);
      suiteAuCurseur('desengagement');
    });

    it('menu de Désengagement renoncé : l’hôte est validé, l’étape qui le suit reste au curseur', () => {
      desengagementSuivi(0);
      banc.getState().jetAnnuler('desengagement');
      expect(banc.getState().pendingDisengage).toBeNull();
      suiteAuCurseur('desengagement');
    });

    it('attaque annulée avant le jet : l’hôte est validé, l’étape qui le suit reste au curseur', () => {
      const { heros, ennemi } = duel();
      openAttackCascade(banc.getState, banc.setState, { attackerId: heros.id, targetId: ennemi.id, location: null, result: null }, 'Attaque', 'action/attaquer');
      suiteDejaAppendue(heros);
      banc.getState().jetAnnuler('attaque');
      expect(banc.getState().pendingAttack).toBeNull();
      suiteAuCurseur('jetDAttaque');
    });

    it('charge défaite avant le jet : positions rendues, l’hôte est validé, l’étape qui le suit reste au curseur (LDB 15 l.35)', () => {
      const { heros, ennemi } = duel();
      const chargeUndo = { pos: { [heros.id]: { x: 6, y: 10 } }, facing: {}, movedPreAction: false, movementUsed: 0, advGained: 1, gainedAdvBefore: false, chargedBefore: false, avecAvantageBefore: false, visee: undefined };
      poserLElan(heros, 1);
      openAttackCascade(banc.getState, banc.setState, { attackerId: heros.id, targetId: ennemi.id, location: null, result: null, fromCharge: true, chargeUndo }, 'Charge', 'action/attaquer');
      suiteDejaAppendue(heros);
      banc.getState().jetAnnuler('attaque');
      expect(banc.getState().pendingAttack).toBeNull();
      expect(heros.pos).toEqual({ x: 6, y: 10 });
      expect(heros.advantage, 'l’Avantage de la charge est rendu').toBe(0);
      suiteAuCurseur('jetDAttaque');
    });

    /** Tir rapide en interruption (LDB 11 l.97-103) à la pause de début de Round : le héros tire sur un ennemi
     *  qui se défend (siège MJ, Bout Portant LDB 14 l.40) ou non, et dont la sauvegarde (LDB 85 l.98) suspend
     *  ou non le coup. */
    function tirRapide(defendu: boolean, suspendu: boolean): void {
      const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
      H.fortune = 0; H.pos = { x: 0, y: 0 };
      const E: Combatant = JSON.parse(JSON.stringify(H));
      E.id = 'ennemi-tir'; E.label = 'Gobelin'; E.kind = 'ennemi';
      E.pos = defendu ? { x: 1, y: 0 } : { x: 3, y: 0 };
      E.wounds = blessuresDeBase(99, 99, E);
      if (suspendu) E.traits = [{ id: 'demoniaque', value: 8 }] as never;
      H.talents = [{ talentId: 'tir-rapide', times: 1 }];
      H.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 30, qualities: [], loaded: true }] as never;
      H.characteristics['capacite-de-tir'] = 80;
      const battle: BattleState = {
        combatants: [H, E], order: [E.id, H.id], turn: 1, round: 1, action: null, selectedSpellId: null,
        reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
      };
      banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8), pendingCascade: null });
      if (defendu) banc.setState({ net: { ...NET0, mode: 'local', mySeat: 0, gmSeat: 0, ownership: {} } } as never);
      advanceTurn(banc.getState, banc.setState);
      banc.getState().declencherLeTirPreventif(H.id, E.id);
      banc.getState().jetLancer('attaque');
      banc.getState().jetImposerLeResultat('attaque', 21);
      banc.getState().jetValider('attaque');
      if (defendu) {
        banc.getState().jetLancer('defense');
        banc.getState().jetImposerLeResultat('defense', 96);
        banc.getState().jetValider('defense');
      }
      const c = banc.getState().pendingCascade;
      const st = c?.participants[c.cursor];
      if (suspendu && defendu) {
        expect(st?.kind, 'prémisse : la sauvegarde tient la main').toBe('sauvegarde');
        banc.getState().jetImposerLeResultat('cascadeTirage', 3, st!.id);
        banc.getState().jetValider('cascade');
      }
    }

    for (const defendu of [false, true]) for (const suspendu of [false, true]) {
      it(`Tir rapide ${defendu ? 'défendu' : 'non défendu'}, coup ${suspendu ? 'suspendu' : 'direct'} : la séquence se ferme, le tour n’avance pas`, () => {
        tirRapide(defendu, suspendu);
        const s = banc.getState();
        expect(s.pendingAttack).toBeNull();
        expect(s.pendingCascade).toBeNull();
        expect(s.pendingRoundStart, 'toujours à la pause de début de Round').not.toBeNull();
        expect(s.battle!.turn).toBe(-1);
        expect(s.battle!.combatants.find((c) => c.id === 'ennemi-tir')!.wounds.current, 'le tir a porté').toBeLessThan(99);
      });
    }
  });
});
