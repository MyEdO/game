/** Le banc des séquences au slot. */
import { idsDeTest } from './engine/idsDeTest.testkit';
import { beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './noyau/banc.testkit';
import { initialNet } from './noyau/etat';
import { openSequence } from './noyau/rollSeam';
import { displayStep } from './noyau/etapesSansTest';
import { suspendActiveCascade, dropSceneEntrySteps } from './noyau/cascade';
import { runFlow } from './noyau/effets/effets';
import { pushReveal } from './noyau/effets/journal';
import type { Flow } from './data/schemas/defs-scenes/effets';
import type { Set as SetFn } from './noyau/flowTypes';
import { seedBattleRng } from './noyau/battleRng';
import { tousLesHerosDeScenario } from './scenes/test-scenarios/_heros';
import { fixtureText } from './i18n/fixtureText';
import { avecLesTables, cleDeFixture } from './noyau/noyau.testkit';
import { tablesDuJeu } from './noyau/tablesDuJeu';

export let banc: Banc;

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

export const get = () => banc.getState();
export const set: Banc['setState'] = (e) => banc.setState(e);
export const NET0 = initialNet();

export const KIND_INERTE = cleDeFixture('sonde-1479-inerte');
export const note = () => displayStep({ id: 'note', kind: KIND_INERTE, actorId: get().party[0].id, label: fixtureText('Note') })!;
export const KIND_OUVRE_COMBAT = cleDeFixture('sonde-1479-ouvre-combat');
export const KIND_JET = cleDeFixture('sonde-1479-jet');
export const KIND_OUVRE_FLOW = cleDeFixture('sonde-4006-ouvre-flow');
export const KIND_REVELE = cleDeFixture('sonde-4006-revele');
export const KIND_REVELE_A_PART = cleDeFixture('sonde-4006-revele-a-part');
export const KIND_REVELE_UN_AUTOMATE = cleDeFixture('sonde-6612-revele-un-automate');
export const KIND_OUVRE_FLOW_PUIS_REVELE = cleDeFixture('sonde-4006-ouvre-flow-puis-revele');
export const KIND_OUVRE_FLOW_PUIS_COMBAT = cleDeFixture('sonde-4006-ouvre-flow-puis-combat');
export const KIND_OUVRE_FLOW_PUIS_QUITTE = cleDeFixture('sonde-4006-ouvre-flow-puis-quitte');
export const KIND_QUITTE = cleDeFixture('sonde-4006-quitte');
export const KIND_PILOTE_IMBRIQUE = cleDeFixture('sonde-4006-pilote-imbrique');
export const KIND_VOIT_LES_FLAGS = cleDeFixture('sonde-3981-voit-les-flags');

/** Le Flow que joue l'applier `KIND_OUVRE_FLOW`, posé par chaque test. */
let flowOuvert: Flow = { kind: 'sequence', etapes: [] };
export const ouvrirSur = (flow: Flow): void => { flowOuvert = flow; };
/** Les clôtures `issueDuTest` jouées, avec la séquence qu'elles voient au fond de la pile. */
export let ratesVus: { actorId: string; sousLaPile: string | undefined }[] = [];
/** Les flags que voit l'applier `KIND_VOIT_LES_FLAGS` à son application. */
export let flagsVus: Record<string, boolean>[] = [];

/** Le combat que voit la garde `combatALEntree` : elle lit `get().battle`, un combat complet est inutile. */
export const COMBAT = { combatants: [], order: [], turn: 0, round: 1, log: [], over: null } as never;
/** Une révélation par l'émetteur unique (`pushReveal`) : elle rejoint la séquence en vol, ou ouvre la sienne (`own`). */
export const reveler = (g: Parameters<typeof pushReveal>[0], s: SetFn, own: boolean): void => pushReveal(g, s, { kind: 'effet', title: fixtureText('Révélation'), lines: [] }, { own });
/** Les gestes de pile de `quitterLaScene` (`entreeEnScene.ts`) : le slot parqué, puis les cartes d'entrée purgées de la pile. */
const quitterLaPile = (g: Parameters<typeof suspendActiveCascade>[0], s: SetFn): void => { suspendActiveCascade(g, s); dropSceneEntrySteps(g, s); };

export let apples = 0;
/** Les étapes jouées par les appliers `KIND_INERTE`, `KIND_OUVRE_FLOW` et `KIND_OUVRE_FLOW_PUIS_QUITTE`, dans l'ordre (ids). */
export let joues: string[] = [];
/** Le `purpose` du slot vu par l'applier `KIND_REVELE` juste après son émission : la séquence d'accueil de la révélation. */
export let slotsSousRevelation: (string | undefined)[] = [];

export const posee = (flag: string): Flow => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
/** Le groupe : `Meneur` tenu par le siège local (le Test de Force est le sien), `Automate` conduit par l'IA
 *  (le Test d'Agilité est le sien, joué d'office). */
export function groupe(): void {
  const [a, b] = tousLesHerosDeScenario(idsDeTest).slice(0, 2);
  const meneur = { ...a, aiControlled: false, characteristics: { ...a.characteristics, force: 8, agilite: 5 } };
  const automate = { ...b, aiControlled: true, characteristics: { ...b.characteristics, force: 4, agilite: 60 } };
  set({ party: [meneur, automate], flags: {}, pendingCascade: null } as never);
}

/** Le banc des essais, remonté avant chacun. */
export function poserLeBanc(): void {
  beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });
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
    openSequence(g, s, { title: fixtureText('Imbriquée'), purpose: 'seaExposure', steps: [
      displayStep({ id: 'i1', kind: KIND_OUVRE_FLOW, actorId: automate.id, label: fixtureText('Imbriquée 1') })!,
      displayStep({ id: 'i2', kind: KIND_INERTE, actorId: automate.id, label: fixtureText('Imbriquée 2') })!,
    ] });
    return {};
  } }, clotures: { ...tablesDuJeu().clotures, issueDuTest: (g, s, c) => {
    ratesVus.push({ actorId: c.actorId, sousLaPile: g().suspendedCascades[0]?.title });
    tablesDuJeu().clotures.issueDuTest(g, s, c);
  } } }); });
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
}
