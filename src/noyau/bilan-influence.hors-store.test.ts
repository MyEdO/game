import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { resolveStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { contractDisease, contagiousDiseases } from '../engine/disease';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { MINUTES_PER_DAY } from '../engine/clock';
import type { Combatant } from '../engine/types';
import type { CascadeStep, CascadeRoll } from './pendings/cascade';
import { fixtureText } from '../i18n/fixtureText';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { aDessouler, porteurDIvresse } from '../engine/drunkenness';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #253 — les jets du BILAN quotidien (Faim, Exposition, Contagion) passent par la surface
 * INFLUENÇABLE (cascade de nuit), au même titre que leur frère maladie-test-quotidien :
 * chaque jet est une ÉTAPE lancée puis influençable à la Chance (LDB 17 l.21-25) AVANT de se
 * verrouiller. Ce test prouve, pour la nuit UNIQUE (chemin du bouton Repos, `fenetreValider('repos')` days=1) :
 *  1. le jet apparaît en étape de cascade (jamais pré-résolu dans le journal) ;
 *  2. la Chance est proposable sur la RANGÉE ratée (`jetRelancer('cascadeEnBande')` dépense 1 Point de Chance) ;
 *  3. la conséquence n'est appliquée qu'UNE fois (à la validation, pas aussi en eager).
 */
const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h1', label: 'Hilda', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4, fortune: 2, ...p,
  }) as Combatant);

const ration = (uid: string) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });

/** Fige un ÉCHEC (dé 100, DR négatif) sur l'étape `stepId` : sur sa RANGÉE `rowId` si c'est une bande (#1117 L3, le
 *  jet d'un Test de nuit vit sur sa rangée), sur l'étape elle-même sinon — pour
 *  exercer l'influence sur un jet raté. */
function forceFail(stepId: string, rowId?: string): void {
  const p = banc.getState().pendingCascade!;
  const ko = (target: number) => ({ roll: 100, target, sl: -5, success: false }) as CascadeRoll;
  const parts = p.participants.map((s): CascadeStep => (s.id !== stepId ? s
    : s.participants ? { ...s, participants: s.participants.map((r) => (r.id === rowId ? { ...r, result: ko(r.target) } : r)) }
      : { ...s, result: ko(s.target!) }));
  banc.setState({ pendingCascade: { ...p, participants: parts } });
}

const stepOfKind = (kind: string): CascadeStep | undefined =>
  banc.getState().pendingCascade?.participants.find((s) => s.kind === kind);

beforeEach(() => {
  banc.setState({ battle: null, mode: 'exploration', journal: [], pendingCascade: null, pendingRest: null, scene: emptyScene('scene-test', 10, 10) });
});

describe('#253 — FAIM du bilan : étape de cascade influençable, pas un jet tissé', () => {
  it('affamé sans ration → jet de Faim DIFFÉRÉ (non pré-résolu), Chance proposable, résolu 1×', () => {
    // A affamé (1 jour sans manger) et sans ration → le Test de Faim tombe cette nuit (LDB 18 l.340 : tous les 2 jours).
    const a = hero({ id: 'A', label: 'Affamée', hunger: { days: 1, tests: 0, failures: 0 }, fortune: 2 });
    const b = hero({ id: 'B', label: 'Repue', items: [ration('r1')] }); // B mange sa ration → aucun jet
    banc.setState({ party: [a, b] });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'A');
    banc.getState().fenetreChoisir('repos', 'pitance', 'ration', 'B');
    banc.getState().fenetreValider('repos');

    // 1. Le jet est une ÉTAPE, PAS pré-résolu : hunger.tests/failures encore vierges tant que non validé.
    const faim = stepOfKind('faim');
    expect(faim).toBeTruthy();
    expect(faim!.participants!.map((r) => r.id)).toEqual(['A']); // UNE fenêtre Faim, une rangée par affamé
    expect(resolveStake(faim!.stake!, catalogueDuProcessus()).text).toContain('Test de Résistance'); // enjeu verbatim surfacé (`stakes.json`)
    const aNow = banc.getState().party.find((h) => h.id === 'A')!;
    expect(aNow.hunger!.tests).toBe(0); // DIFFÉRÉ, pas roulé en eager
    expect(aNow.hunger!.failures).toBe(0);

    // 2. Chance proposable sur l'échec : la relance dépense 1 Point de Chance.
    forceFail(faim!.id, 'A');
    const fortuneBefore = banc.getState().party.find((h) => h.id === 'A')!.fortune;
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(banc.getState().party.find((h) => h.id === 'A')!.fortune).toBe((fortuneBefore ?? 0) - 1);

    // 3. Conséquence appliquée 1× à la validation (`appliquerLeTestDePrivation`) — un seul Test compté, pas de double.
    forceFail(faim!.id, 'A'); // re-fige l'échec (la relance a pu réussir) pour vérifier la conséquence
    banc.getState().jetValider('cascade');
    const aEnd = banc.getState().party.find((h) => h.id === 'A')!;
    expect(aEnd.hunger!.tests).toBe(1); // exactement UN Test résolu
    expect(aEnd.hunger!.failures).toBe(1); // 1er échec → −10 F/E (LDB 18 l.340), pas de double-décompte
  });
});

describe('#253 — CONTAGION de promiscuité : étape de cascade influençable', () => {
  it('un compagnon contagieux → jet de Contraction DIFFÉRÉ pour le sain, Chance proposable, contracté 1×', () => {
    const sick = contractDisease('verole-de-test', { incubation: 'instant', duration: enJours(5) })!;
    const a = hero({ id: 'A', label: 'Malade', diseases: [sick] });
    expect(contagiousDiseases(a).length).toBe(1); // garde : la maladie est bien active + contagieuse (LDB 20 l.117)
    const b = hero({ id: 'B', label: 'Sain', fortune: 2 });
    banc.setState({ party: [a, b] });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'A');
    banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'B');
    banc.getState().fenetreValider('repos');

    const cont = stepOfKind('contagion');
    expect(cont).toBeTruthy();
    expect(cont!.participants!.map((r) => r.id)).toEqual(['B']); // c'est le SAIN qui résiste à la Contraction
    expect(cont!.meta?.diseaseName).toBe('verole-de-test');

    // Chance proposable sur l'échec.
    forceFail(cont!.id, 'B');
    const fortuneBefore = banc.getState().party.find((h) => h.id === 'B')!.fortune;
    banc.getState().jetRelancer('cascadeEnBande', 'B');
    expect(banc.getState().party.find((h) => h.id === 'B')!.fortune).toBe((fortuneBefore ?? 0) - 1);

    // Contraction appliquée 1× (pas de double entrée de maladie) sur un échec verrouillé.
    forceFail(cont!.id, 'B');
    banc.getState().jetValider('cascade');
    const bEnd = banc.getState().party.find((h) => h.id === 'B')!;
    expect(bEnd.diseases!.filter((d) => d.id === 'verole-de-test').length).toBe(1);
  });
});

describe("#253 — AVANCE D'HORLOGE (avancerLeTemps) : bilan en cascade influençable, plus de témoin pré-résolu", () => {
  it('avancerLeTemps 24h, héros affamé sans ration → étape de Faim DIFFÉRÉE (purpose upkeep), Chance proposable, résolue 1×', () => {
    const a = hero({ id: 'A', label: 'Affamée', hunger: { days: 1, tests: 0, failures: 0 }, fortune: 2 });
    banc.setState({ party: [a], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);

    // 1. Le franchissement de jour OUVRE une cascade d'entretien (jamais un reveal-témoin pré-résolu).
    const p = banc.getState().pendingCascade;
    expect(p).toBeTruthy();
    expect(p!.purpose).toBe('upkeep');
    banc.getState().jetValider('cascade'); // le bilan du jour, en tête (#5819)
    const faim = stepOfKind('faim');
    expect(faim).toBeTruthy();
    expect(faim!.participants!.map((r) => r.id)).toEqual(['A']);
    const aNow = banc.getState().party.find((h) => h.id === 'A')!;
    expect(aNow.hunger!.days).toBe(2); // jour ENREGISTRÉ (LDB 18 l.340) mais Test NON roulé (différé)
    expect(aNow.hunger!.tests).toBe(0);
    expect(aNow.hunger!.failures).toBe(0);

    // 2. Chance proposable sur l'échec.
    forceFail(faim!.id, 'A');
    const fortuneBefore = banc.getState().party.find((h) => h.id === 'A')!.fortune;
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(banc.getState().party.find((h) => h.id === 'A')!.fortune).toBe((fortuneBefore ?? 0) - 1);

    // 3. Conséquence appliquée 1× à la validation — un seul Test compté, pas de double-résolution.
    forceFail(faim!.id, 'A');
    banc.getState().jetValider('cascade');
    const aEnd = banc.getState().party.find((h) => h.id === 'A')!;
    expect(banc.getState().pendingCascade).toBeNull(); // cascade close (purpose upkeep : aucune suite)
    expect(aEnd.hunger!.tests).toBe(1);
    expect(aEnd.hunger!.failures).toBe(1);
  });

  it('avancerLeTemps 24h, héros IVRE → étape de Dessoûlage DIFFÉRÉE, Chance proposable, échéance fixée 1×', () => {
    const a = hero({ id: 'A', label: 'Éméché', activeEffects: [effetDIvresseDeTest(2)], fortune: 2 });
    banc.setState({ party: [a], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);

    const p = banc.getState().pendingCascade;
    expect(p!.purpose).toBe('upkeep');
    banc.getState().jetValider('cascade'); // le bilan du jour, en tête (#5819)
    const step = stepOfKind('dessoulage');
    expect(step).toBeTruthy();
    expect(step!.participants!.map((r) => r.id)).toEqual(['A']);
    const lu = () => banc.getState().party.find((h) => h.id === 'A')!;
    expect(aDessouler(lu())).toBe(true); // DIFFÉRÉ : sans échéance tant que non validé

    forceFail(step!.id, 'A');
    const fortuneBefore = lu().fortune;
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(lu().fortune).toBe((fortuneBefore ?? 0) - 1);

    // LDB 09 l.483 : le 1er Test fixe l'échéance, quelle que soit l'issue du DR.
    banc.getState().jetValider('cascade');
    expect([aDessouler(lu()), porteurDIvresse(lu())?.duration.scale]).toEqual([false, 'clock']);
  });

  it('avancerLeTemps 24h SANS jet (faim apaisée) → témoin groupé en ÉTAPE d’affichage de la MÊME séquence', () => {
    const a = hero({ id: 'A', label: 'Affamée', items: [ration('r1')], hunger: { days: 2, tests: 1, failures: 1 } });
    banc.setState({ party: [a], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);

    // #942 L8 : les deux issues du MÊME entretien ouvrent la MÊME séquence ('upkeep') — le témoin
    // groupé des lignes SANS jet y est l'étape d'AFFICHAGE, plus une file parallèle.
    const c = banc.getState().pendingCascade;
    expect(c?.purpose).toBe('upkeep');
    expect(c!.participants).toHaveLength(1);
    expect(c!.participants[0].reveal?.title).toBe('Entretien quotidien');
  });

  it('avancerLeTemps 24h, ration mangée seule → au journal, sans fenêtre (#7288)', () => {
    const a = hero({ id: 'A', label: 'Repue', items: [ration('r1')] });
    banc.setState({ party: [a], gameTime: 0, lastUpkeepDay: 0, lastNightDay: 1, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);

    expect({ sac: banc.getState().party[0].items, fenetre: banc.getState().pendingCascade }).toEqual({ sac: [], fenetre: null });
    expect(banc.getState().journal).toContainEqual(expect.objectContaining({ fait: expect.objectContaining({ genre: 'possession', cible: 'A', valeur: -1 }) }));
  });
});

describe('#253 — EXPOSITION de campement : étape de cascade influençable', () => {
  it('nuit de pluie dehors sans abri → jets d’Exposition DIFFÉRÉS, Chance proposable', () => {
    const sc = emptyScene('scene-test', 10, 10);
    sc.meteo = { temps: { id: 'pluie' } }; // difficile → Tests d'Exposition ; camp raté → pas d'abri
    const a = hero({ id: 'A', label: 'Transi', fortune: 2 });
    banc.setState({ party: [a], scene: sc });
    banc.getState().offrirLeRepos({ lieu: { nom: fixtureText('Ici') }, places: { camp: true } });
    banc.getState().fenetreChoisir('repos', 'couchage', 'dehors', 'A'); banc.getState().fenetreChoisir('repos', 'pitance', 'rien', 'A');
    banc.getState().fenetreValider('repos');

    // L'échec du Test du camp INSÈRE la Résistance du testeur puis les jets d'Exposition.
    for (const kind of ['campement', 'campement-resistance']) expect(avanceEtapeCascade(banc.getState, () => 99)).toBe(kind);

    const expo = stepOfKind('exposition-nocturne');
    expect(expo).toBeTruthy();
    expect(expo!.participants!.map((r) => r.id)).toEqual(['A']);

    forceFail(expo!.id, 'A');
    const fortuneBefore = banc.getState().party.find((h) => h.id === 'A')!.fortune;
    banc.getState().jetRelancer('cascadeEnBande', 'A');
    expect(banc.getState().party.find((h) => h.id === 'A')!.fortune).toBe((fortuneBefore ?? 0) - 1);
  });
});
