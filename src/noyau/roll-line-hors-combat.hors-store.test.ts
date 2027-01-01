import { resolution } from '../engine/resolution.testkit';
import { buildNightCascade } from './restFlow.testkit';
import { lancerLeSoin, soinTenu } from './soin.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { testeurPrevu } from './jetDeGroupe';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { beginShipwreck } from './shipwreck';
import { deferredUpkeepSteps } from './restFlow';
import { type PendingRest } from './chambresDuRepos';
import { runDailyUpkeep } from './upkeep';
import type { DeferredUpkeepTest } from './entretien/tests';
import { dayIndex } from '../engine/clock';
import { travelActivitySpec, type ActivityDef } from '../engine/equipageDEtape';
import { draineEtapes, inexplique, soutienDe, jetDe } from './cascade.testkit';
import { applierDe, startCascade } from './cascade';
import { skillBaseValue, testValue } from '../engine/skills';
import { clampTarget, cibleDuTest } from '../engine/tests';
import { modificateurDeDifficulte, type Combatant, type Difficulty } from '../engine/types';
import { rule } from '../engine/policy';
import { lignesDe, renvoieA } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * MONTEUR CANONIQUE — les flux HORS COMBAT (#1153 L3). Chaque site migré est jugé sur DEUX grandeurs
 * indissociables :
 *  1. la CIBLE reste celle que `rollTest` jettera — recalculée ICI à la main depuis la valeur du RAW
 *     (`testValue` + Difficulté, écrêtée par `clampTarget`), jamais relue du site ;
 *  2. l'écart base→cible est INTÉGRALEMENT nommé (`inexplique === 0`) : plus une chip « autres ».
 * L'acteur porte un ÉTAT (`empoisonne`, −10 par valeur, LDB 16) : sans lui, une base FONDUE se
 * confondrait avec le Niveau de Compétence nu et le test passerait sur un monteur faux.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

function hero(p: Partial<Combatant>): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Héros', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 35, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 40, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12, 10), advantage: elanFixe(0), conditions: [], movement: 4,
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], fortune: 0, resilience: 0,
    pos: { x: 1, y: 1 }, ...p,
  }) as Combatant;
}

const scene = { id: 'sc', label: 'Rade', dimensions: { w: 2, h: 2 }, layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }], entities: [], dialogues: [], triggers: [] };

function fresh(party: Combatant[]) {
  seedBattleRng(1);
  banc.setState({
    party, battle: null, mode: 'exploration', pendingCascade: null, journal: [],
    scene: scene as never, worldMap: null, vessel: null, medic: null,
  } as never);
}

describe('Naufrage — Natation montée par `rollStep` (#1153 L3)', () => {
  it('héros EMPOISONNÉ : base = Niveau NU, l’État est une chip NOMMÉE, cible = valeur jetée + Difficulté', () => {
    const nageur = hero({
      id: 'nag', label: 'Nageur',
      skills: [{ id: 'natation', advances: 25, characteristic: 'force' }] as never,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    });
    fresh([nageur]);

    const nue = skillBaseValue(nageur, { skill: { id: 'natation' }, characteristic: 'force' });
    const jetee = testValue(nageur, { skill: { id: 'natation' }, characteristic: 'force' });
    expect(jetee, 'l’État sépare la nue de la valeur jetée — sinon le test ne prouve rien').toBeLessThan(nue);
    const diff = rule('mer-naufrage-natation') as Difficulty;
    banc.setState({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [] }, } as never);

    beginShipwreck(get, set);
    const step = get().pendingCascade!.participants.find((s) => s.kind === 'naufrageNatation')!;
    expect(step.base, 'Niveau de Compétence NU (LDB 09 l.17)').toBe(nue);
    expect(step.difficulty, 'la ligne DIT sa Difficulté (#1072)').toBe(diff);
    // CIBLE : la valeur de Test jetée, États compris, plus la Difficulté.
    expect(step.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte(diff, '4e'))).target);
    expect(inexplique(step), 'aucune chip « autres » : l’État est nommé').toBe(0);
  });
});

describe('Nuit — contagion / cauchemars / entretien différé montés par `rollStep` (#1153 L3)', () => {
  const restPending = (party: Combatant[]): PendingRest => ({
    places: { auberge: true }, quality: 'normale', jours: 1, phase: 'setup',
    perHero: Object.fromEntries(party.map((h) => [h.id, { lodging: 'chambre-1', food: 'repas' }])),
  } as never);

  it('Contagion, puis Cauchemars au sommeil : cible = valeur RAW + Difficulté, et rien d’anonyme', () => {
    const dormeur = hero({
      id: 'dor', label: 'Dormeur', nightmares: true,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    } as never);
    fresh([dormeur]);
    const { steps } = buildNightCascade(get, set, restPending([dormeur]), {
      fedDaily: 'offert',
      extraContagion: [{ porteurId: dormeur.id, diseaseName: 'courante-de-test', difficulty: 'accessible' }],
    } as never);

    const contagion = jetDe(steps.find((s) => s.kind === 'contagion')!);
    // Contraction = « Test de Résistance » (LDB 20 l.25) : la valeur est celle de la PORTE — base NUE
    // (LDB 09 l.17), État NOMMÉ en chip (LDB 16 l.125), sans formule maison (#1685).
    const nueRes = skillBaseValue(dormeur, { skill: { id: 'resistance' } });
    const jeteeRes = testValue(dormeur, { skill: { id: 'resistance' } });
    expect(jeteeRes, 'l’État sépare la nue de la valeur jetée — sinon le test ne prouve rien').toBeLessThan(nueRes);
    expect(contagion.base).toBe(nueRes);
    expect(contagion.target).toBe(clampTarget(cibleDuTest(jeteeRes + modificateurDeDifficulte('accessible', '4e'))).target);
    expect(inexplique(contagion), 'aucune chip « autres » sur la Contagion').toBe(0);

    expect(steps.map((s) => s.kind), 'le sommeil suit les Tests de la nuit').toEqual(['contagion', 'suiteDuRepos']);
    const sommeil = applierDe('suiteDuRepos')!(get, set, steps[1], undefined, { steps, index: 1 });
    const cauchemar = jetDe((sommeil && sommeil.insert || []).find((s) => s.kind === 'cauchemar')!);
    // Cauchemars = « Test de Calme Facile (+40) » (LDB 21 l.95) : la porte compte l'État comme partout
    // ailleurs (LDB 16 l.125) — base NUE, écart NOMMÉ (#1685).
    const nueCalme = skillBaseValue(dormeur, { skill: { id: 'calme' } });
    const jeteeCalme = testValue(dormeur, { skill: { id: 'calme' } });
    expect(jeteeCalme, 'l’État doit séparer la nue de la valeur jetée').toBeLessThan(nueCalme);
    expect(cauchemar.base).toBe(nueCalme);
    expect(cauchemar.target).toBe(clampTarget(cibleDuTest(jeteeCalme + modificateurDeDifficulte('facile', '4e'))).target);
    expect(inexplique(cauchemar), 'aucune chip « autres » sur les Cauchemars').toBe(0);
  });

  it('Entretien différé (Faim) : base = Niveau NU, l’État ET la pénalité RAW ont chacun leur ligne', () => {
    // RÉÉCRIT depuis la règle (#1153 volet B). Le RAW nomme le Test : « vous devez effectuer un Test
    // de Résistance tous les deux jours » (LDB 18 l.340), de plus en plus dur « −10 % de plus pour
    // chaque Test » (l.336). Le producteur DIT donc ses ids — la base redevient le Niveau de
    // Compétence nu (LDB 09 l.17) et l'État du héros (LDB 16) prend SA chip, à côté de la pénalité
    // cumulative. L'attendu précédent (une seule ligne, −20) mesurait la base FONDUE : il verrouillait
    // l'angle mort au lieu de la règle.
    const affame = hero({
      id: 'aff', label: 'Affamé', conditions: [{ id: 'empoisonne', value: 1 }] as never,
      hunger: { days: 1, tests: 2, failures: 0 },
    } as never);
    fresh([affame]);
    set({ lastUpkeepDay: -1 } as never);
    const deferred: DeferredUpkeepTest[] = [];
    runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: () => {}, onCamp: () => {} });
    const faim = deferred.find((t) => t.kind === 'faim');
    expect(faim, 'un jour sans ration diffère bien le Test de Faim').toBeTruthy();

    const nue = skillBaseValue(affame, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    const jetee = testValue(affame, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    expect(jetee, 'l’État sépare la nue de la valeur jetée — sinon le test ne prouve rien').toBeLessThan(nue);
    expect(faim!.test, 'le producteur NOMME son Test (LDB 18 l.340)').toEqual({ skill: { id: 'resistance' }, characteristic: 'endurance', contexte: 'faim' });
    expect(faim!.base, 'Niveau de Compétence NU (LDB 09 l.17), plus la valeur fondue').toBe(nue);

    const mods = faim!.mods ?? [];
    const cumul = lignesDe(mods, refDeRegle('faim-et-soif')).reduce((s, m) => s + m.value, 0);
    expect(cumul, 'la pénalité cumulative (LDB 18 l.336) reste une ligne NOMMÉE').toBe(-20);
    const etat = mods.filter((m) => !renvoieA(refDeRegle('faim-et-soif'))(m)).reduce((s, m) => s + m.value, 0);
    expect(etat, 'l’État Empoisonné a SA chip, distincte de la base').toBe(jetee - nue);
    expect(etat).toBeLessThan(0);

    // CIBLE : la valeur de Test jetée, plus la Difficulté et la pénalité cumulative.
    expect(faim!.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('intermediaire', '4e') - 20)).target);
    const st = deferredUpkeepSteps(get(), [faim!])[0];
    expect(inexplique(st), 'aucune chip « autres » sur un Test d’entretien').toBe(0);
  });

  it('TOUTES les étapes d’entretien d’une journée réelle : `inexplique === 0`, héros sous État', () => {
    // Harnais RÉEL (`runDailyUpkeep`) sur un héros cumulant Faim, Soif, ivresse et convalescence de
    // fracture — les 4 producteurs joignables en une journée. Ceux qui NOMMENT leur Test se
    // décomposent — TOUS, convalescence comprise (#1685) : l'écart base→cible est INTÉGRALEMENT nommé,
    // sans valeur étrangère sur ces quatre familles.
    const eprouve = hero({
      id: 'epr', label: 'Éprouvé',
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
      skills: [{ id: 'resistance', advances: 15, characteristic: 'endurance' },
        { id: 'resistance-a-l-alcool', advances: 10, characteristic: 'endurance' }] as never,
      hunger: { days: 1, tests: 2, failures: 0 },
      thirst: { days: 0, tests: 1, failures: 0 },
      activeEffects: [effetDIvresseDeTest(2)],
      criticalWounds: 1,
      traumas: [{ kind: 'fracture', label: 'Fracture du bras', location: 'brasD', severity: 'mineur', recoveryDays: 1 }],
    } as never);
    fresh([eprouve]);
    // LDB 18 l.338
    set({ lastUpkeepDay: dayIndex(get().gameTime) - 1 });
    const deferred: DeferredUpkeepTest[] = [];
    banc.recomposer(catalogueDuBanc({ 'penurie-d-eau': true }));
    runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: () => {}, onCamp: () => {} });

    const kinds = deferred.map((t) => t.kind).sort();
    expect(kinds, 'la journée doit bien produire les 4 familles visées').toEqual(['convalescence-fracture', 'dessoulage', 'faim', 'soif']);
    for (const st of deferredUpkeepSteps(get(), deferred)) {
      expect(inexplique(st), `chip « autres » sur l’étape ${st.kind}`).toBe(0);
    }
    // TOUS les producteurs NOMMENT leur Test et livrent une base NUE (#1685 : plus une seule formule maison).
    const nomme = deferred.filter((t) => t.test).map((t) => t.kind).sort();
    expect(nomme, 'les quatre familles nomment leur Test').toEqual(['convalescence-fracture', 'dessoulage', 'faim', 'soif']);
    const faim = deferred.find((t) => t.kind === 'faim')!;
    expect(faim.base).toBe(skillBaseValue(eprouve, { skill: { id: 'resistance' }, characteristic: 'endurance' }));
    const conv = deferred.find((t) => t.kind === 'convalescence-fracture')!;
    // Convalescence = « Test de Résistance Accessible (+20) » (LDB 18 l.200) : base NUE, État en chip.
    expect(conv.test).toEqual({ skill: { id: 'resistance' } });
    expect(conv.base).toBe(skillBaseValue(eprouve, { skill: { id: 'resistance' } }));
    const etatConv = (conv.mods ?? []).reduce((s, m) => s + m.value, 0);
    expect(etatConv, 'l’État Empoisonné pesait en silence : il a désormais SA chip').toBe(testValue(eprouve, { skill: { id: 'resistance' } }) - skillBaseValue(eprouve, { skill: { id: 'resistance' } }));
  });

  it('Dessoûlage : le libellé de compétence est celui du RAW (« Résistance à l’alcool », LDB 09 l.483)', () => {
    const ivre = hero({
      id: 'ivr', label: 'Ivre', activeEffects: [effetDIvresseDeTest(2)],
      skills: [{ id: 'resistance-a-l-alcool', advances: 10, characteristic: 'endurance' }] as never,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    } as never);
    fresh([ivre]);
    set({ lastUpkeepDay: -1 } as never);
    const deferred: DeferredUpkeepTest[] = [];
    runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: () => {}, onCamp: () => {} });
    const desso = deferred.find((t) => t.kind === 'dessoulage')!;
    const st = deferredUpkeepSteps(get(), [desso])[0];
    // RAW verbatim (LDB 09 l.483) : « effectuez un Test de Résistance à l'alcool Intermédiaire (+0) ».
    expect(st.rollLabel, 'plus de « Résistance » générique en position de compétence').toBe("Résistance à l'alcool");
    expect(st.base).toBe(skillBaseValue(ivre, { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' }));
    expect(st.target).toBe(clampTarget(cibleDuTest(testValue(ivre, { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' }) + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(inexplique(st)).toBe(0);
  });
});

/**
 * VOLET A (#1153) — les 5 étapes de nuit de `restFlow` montent leur ligne par `rollStep` : la base est la valeur nue,
 * la Difficulté et les pénalités restent des lignes que le cliquet lexical et `inexplique` voient ; le Test du
 * camp se fait sans Soutien.
 */
describe('Nuit — les 5 étapes de `restFlow` montées par `rollStep` (#1153 volet A)', () => {
  const restPending = (party: Combatant[], lodging: string): PendingRest => ({
    places: { auberge: true }, quality: 'normale', jours: 1, phase: 'setup',
    perHero: Object.fromEntries(party.map((h) => [h.id, { lodging, food: 'repas' }])),
  } as never);

  const campeur = (p: Partial<Combatant>) => hero({
    conditions: [{ id: 'empoisonne', value: 1 }] as never,
    skills: [{ id: 'resistance', advances: 15, characteristic: 'endurance' }] as never,
    ...p,
  } as never);

  it('Marche forcée : base NUE, État nommé, cible = valeur JETÉE (Résistance +0, LDB 51 l.195)', () => {
    const marcheur = campeur({ id: 'mar', label: 'Marcheur' });
    fresh([marcheur]);
    const p = { ...restPending([marcheur], 'chambre-1'), travelMarch: [marcheur.id] } as never as PendingRest;
    const { steps } = buildNightCascade(get, set, p, { fedDaily: 'offert' });
    const st = jetDe(steps.find((s) => s.kind === 'marche-forcee')!);
    const nue = skillBaseValue(marcheur, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    const jetee = testValue(marcheur, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    expect(jetee, 'l’État sépare la nue de la valeur jetée').toBeLessThan(nue);
    expect(st.base, 'la base est la valeur nue, pas la valeur jetée').toBe(nue);
    expect(st.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(inexplique(st)).toBe(0);
  });

  it('Récupération : base NUE + Accessible (+20), valeur de la PORTE (LDB 18 l.294)', () => {
    // Sans Empoisonné : cet État rend le repos INSTABLE (LDB 16 l.105) — aucun Test de récupération.
    // Un Exténué (LDB 16 l.90), lui, laisse dormir ET pèse −10 sur le Test : c'est ce que #1685 rendait
    // la porte compte (`LDB 16 l.125`), et c'est ce que ce test mesure (#1685).
    const blesse = campeur({ id: 'ble', label: 'Blessé', wounds: blessuresDeBase(12, 4), conditions: [{ id: 'extenue', value: 1 }] as never });
    fresh([blesse]);
    const { steps } = buildNightCascade(get, set, restPending([blesse], 'chambre-1'), { fedDaily: 'offert' });
    const st = jetDe(steps.find((s) => s.kind === 'recuperation')!);
    const nue = skillBaseValue(blesse, { skill: { id: 'resistance' } });
    const jetee = testValue(blesse, { skill: { id: 'resistance' } });
    expect(jetee, 'l’État sépare la nue de la valeur jetée — sinon le test ne prouve rien').toBeLessThan(nue);
    expect(st.base).toBe(nue);
    expect((st.mods ?? []).reduce((s, m) => s + m.value, 0)).toBe(jetee - nue);
    expect(st.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('accessible', '4e'))).target);
    expect(inexplique(st)).toBe(0);
  });

  it('Camp : la cible porte la seule valeur du meilleur campeur, sans Soutien, à la Difficulté de la pluie ou de la neige (LDB 09 l.552 ; LDB 12 l.189)', () => {
    const meneur = campeur({
      id: 'men', label: 'Meneur',
      skills: [{ id: 'survie-en-exterieur', advances: 30, characteristic: 'agilite' },
        { id: 'resistance', advances: 15, characteristic: 'endurance' }] as never,
    });
    const aide = campeur({
      id: 'aid', label: 'Aide', conditions: [] as never,
      skills: [{ id: 'survie-en-exterieur', advances: 5, characteristic: 'agilite' }] as never,
    });
    fresh([meneur, aide]);
    set({ scene: { ...scene, meteo: { temps: { id: 'neige' } } } } as never);
    const { steps } = buildNightCascade(get, set, restPending([meneur, aide], 'dehors'), { fedDaily: 'offert' });
    const st = jetDe(steps.find((s) => s.kind === 'campement')!);

    const survie = { skill: { id: 'survie-en-exterieur' } };
    expect(testeurPrevu({ membres: get().party }, survie)!.support.bonus, 'l’aide pourrait soutenir — sinon le test ne prouve rien').toBeGreaterThan(0);
    expect(st.target).toBe(clampTarget(cibleDuTest(testValue(meneur, survie) + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(soutienDe(st)).toBe(0);
    expect(st.base, 'Niveau de Compétence NU du meneur').toBe(skillBaseValue(meneur, survie));
    expect(inexplique(st)).toBe(0);
  });

  it('Exposition : la pénalité « sans manteau » est SUR LA CIBLE et nommée (tente + blizzard)', () => {
    const transi = campeur({
      id: 'tra', label: 'Transi',
      items: [{ ...itemFromTrappingById('tente', idsDeTest)!, uid: 't', enc: 2, equipped: false }] as never,
    });
    fresh([transi]);
    set({ scene: { ...scene, meteo: { temps: { id: 'blizzard' } } } } as never);
    const { steps } = buildNightCascade(get, set, restPending([transi], 'dehors'), { fedDaily: 'offert' });
    startCascade(get, set, { title: fixtureText('Nuit'), purpose: 'night', steps });
    const expo = draineEtapes(get, 60, () => 1).filter((s) => s.kind === 'exposition-nocturne');
    expect(expo.length, 'une nuit extrême SOUS TENTE garde le rythme difficile').toBeGreaterThan(0);
    const st = jetDe(expo[0]);
    const pen = Number(rule('exposition-sans-manteau'));
    expect(pen, 'sans pénalité de manteau, ce test ne mesure rien').toBeGreaterThan(0);
    // Exposition = « Test de Résistance » (LDB 18 l.326) : base NUE, États en chips, pénalité de manteau
    // SUR LA CIBLE — les trois séparément, sans valeur maison (#1685).
    const nue = skillBaseValue(transi, { skill: { id: 'resistance' } });
    const jetee = testValue(transi, { skill: { id: 'resistance' } });
    expect(st.base).toBe(nue);
    expect((st.mods ?? []).reduce((s, m) => s + m.value, 0)).toBe(jetee - nue - pen);
    expect(st.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('intermediaire', '4e') - pen)).target);
    expect(inexplique(st)).toBe(0);
  });
});

describe('Infirmerie / Activité — cibles montées par `rollLine` (#1153 L3)', () => {
  it('Soin : cible = valeur de Guérison JETÉE + Difficulté (soigneur EMPOISONNÉ)', () => {
    const doc = hero({
      id: 'doc', label: 'Doc',
      skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as never,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    });
    const blesse = hero({ id: 'al', label: 'Blessé', wounds: blessuresDeBase(12, 4) });
    fresh([doc, blesse]);
    get().ouvrirLeMedecin('al');
    const ph = soinTenu(get())!;
    // Aucun soutien possible (le patient n'a pas Guérison) → la cible est celle du soigneur seul.
    expect(ph.target).toBe(clampTarget(cibleDuTest(testValue(doc, { skill: { id: 'guerison' } }) + modificateurDeDifficulte(ph.difficulty, '4e'))).target);
    expect(ph.skillValue).toBe(testValue(doc, { skill: { id: 'guerison' } }));
  });

  it('Passe de Rééducation : la cible AFFICHÉE porte l’Accessible +20 que `rollTest` jettera (LDB 18 l.120/179)', () => {
    const doc = hero({ id: 'doc', label: 'Doc', skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }] as never });
    const patient = hero({
      id: 'p', label: 'Patient', wounds: { current: 40, max: 40 },
      traumas: [{ label: 'Épaule luxée (bras perdu)', location: 'brasD', drCible: 6, ops: [{ op: 'maxWeaponHands', hands: 1 }] }],
    } as never);
    fresh([doc, patient]);
    get().ouvrirLeMedecin('p');
    lancerLeSoin(banc);
    const ps = soinTenu(get())!;
    expect(ps.difficulty).toBe('accessible');
    // La cible ne vaut PLUS la compétence nue : elle porte la Difficulté de l'opération engagée.
    expect(ps.target).toBe(clampTarget(cibleDuTest(ps.skillValue + modificateurDeDifficulte('accessible', '4e'))).target);
  });

  it('Activité d’interlude : `travelActivitySpec` pose la cible ÉCRÊTÉE que le jet subira', () => {
    const h = hero({
      id: 'act', skills: [{ id: 'ragot', advances: 20, characteristic: 'sociabilite' }] as never,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    });
    const activite: ActivityDef = { id: 'ragot-complexe', type: 'activities', label: 'Ragot', icon: 'navigation/activite', source: { book: 'livre-de-base', page: 1 }, contexts: ['interlude'], resolution: resolution({ skill: { id: 'ragot' }, difficulty: 'complexe' }) };
    const pick = travelActivitySpec(h, activite)!;
    expect(pick.value).toBe(testValue(h, { skill: { id: 'ragot' } }));
    expect(pick.target).toBe(clampTarget(cibleDuTest(pick.value + modificateurDeDifficulte('complexe', '4e'))).target);
  });
});
