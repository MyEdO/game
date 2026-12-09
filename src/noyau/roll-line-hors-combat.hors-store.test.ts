import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { testeurDOffice } from './rollSeam';
import { itemFromTrappingById } from '../engine/items';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { beginShipwreck } from './shipwreck';
import { buildNightCascade, deferredUpkeepSteps, type PendingRest } from './restFlow';
import { runDailyUpkeep, type DeferredUpkeepTest } from './upkeep';
import { dayIndex } from '../engine/clock';
import { travelActivitySpec, type ActivityDef } from '../engine/activities';
import { inexplique, soutienDe, jetDe } from './cascade.testkit';
import { skillBaseValue, testValue } from '../engine/skills';
import { applierDe } from './cascade';
import { clampTarget, cibleDuTest } from '../engine/tests';
import { modificateurDeDifficulte, type Combatant, type Difficulty } from '../engine/types';
import { rule } from '../engine/policy';
import { lignesDe, renvoieA } from '../engine/modLine.testkit';
import { RULE_REF } from '../engine/ruleRefs';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';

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
    id: 'h1', label: 'Héros', kind: 'heros',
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
    scene: scene as never, worldMap: null, vessel: null, medic: null, pendingHeal: null,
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
    banc.setState({ vessel: { vehicleId: 'cogue', morale: { score: 75, lastMoraleWeek: 0, factors: [] }, cargo: [] }, } as never);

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
    places: { auberge: true }, quality: 'normale', days: 1, phase: 'setup',
    perHero: Object.fromEntries(party.map((h) => [h.id, { lodging: 'chambre-1', food: 'repas' }])),
  } as never);

  it('Contagion + Cauchemars : cible = valeur RAW + Difficulté, et rien d’anonyme', () => {
    const dormeur = hero({
      id: 'dor', label: 'Dormeur', nightmares: true,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    } as never);
    fresh([dormeur]);
    const { steps } = buildNightCascade(get, set, restPending([dormeur]), {
      fedDaily: true,
      extraContagion: [{ porteurId: dormeur.id, diseaseName: 'courante-galopante', difficulty: 'accessible' }],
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

    const cauchemar = jetDe(steps.find((s) => s.kind === 'cauchemar')!);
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
    // de Résistance tous les deux jours » (LDB 18 l.342), de plus en plus dur « −10 % de plus pour
    // chaque Test » (l.338). Le producteur DIT donc ses ids — la base redevient le Niveau de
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
    runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: () => {} });
    const faim = deferred.find((t) => t.kind === 'faim');
    expect(faim, 'un jour sans ration diffère bien le Test de Faim').toBeTruthy();

    const nue = skillBaseValue(affame, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    const jetee = testValue(affame, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    expect(jetee, 'l’État sépare la nue de la valeur jetée — sinon le test ne prouve rien').toBeLessThan(nue);
    expect(faim!.test, 'le producteur NOMME son Test (LDB 18 l.342)').toEqual({ skill: { id: 'resistance' }, characteristic: 'endurance' });
    expect(faim!.base, 'Niveau de Compétence NU (LDB 09 l.17), plus la valeur fondue').toBe(nue);

    const mods = faim!.mods ?? [];
    const cumul = lignesDe(mods, RULE_REF['faim-et-soif']).reduce((s, m) => s + m.value, 0);
    expect(cumul, 'la pénalité cumulative (LDB 18 l.338) reste une ligne NOMMÉE').toBe(-20);
    const etat = mods.filter((m) => !renvoieA(RULE_REF['faim-et-soif'])(m)).reduce((s, m) => s + m.value, 0);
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
      drunk: { failedTests: 2, drunk: true },
      criticalWounds: 1,
      traumas: [{ kind: 'fracture', label: 'Fracture du bras', location: 'brasD', severity: 'mineur', recoveryDays: 1 }],
    } as never);
    fresh([eprouve]);
    // LDB 18 l.340
    set({ lastUpkeepDay: dayIndex(get().gameTime) - 1 });
    const deferred: DeferredUpkeepTest[] = [];
    banc.recomposer(catalogueDuBanc({ 'penurie-d-eau': true }));
    runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: () => {} });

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
    // Convalescence = « Test de Résistance Accessible (+20) » (LDB 18 l.202) : base NUE, État en chip.
    expect(conv.test).toEqual({ skill: { id: 'resistance' } });
    expect(conv.base).toBe(skillBaseValue(eprouve, { skill: { id: 'resistance' } }));
    const etatConv = (conv.mods ?? []).reduce((s, m) => s + m.value, 0);
    expect(etatConv, 'l’État Empoisonné pesait en silence : il a désormais SA chip').toBe(testValue(eprouve, { skill: { id: 'resistance' } }) - skillBaseValue(eprouve, { skill: { id: 'resistance' } }));
  });

  it('Dessoûlage : le libellé de compétence est celui du RAW (« Résistance à l’alcool », LDB 09 l.485)', () => {
    const ivre = hero({
      id: 'ivr', label: 'Ivre', drunk: { failedTests: 2, drunk: true },
      skills: [{ id: 'resistance-a-l-alcool', advances: 10, characteristic: 'endurance' }] as never,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    } as never);
    fresh([ivre]);
    set({ lastUpkeepDay: -1 } as never);
    const deferred: DeferredUpkeepTest[] = [];
    runDailyUpkeep(get, set, { onDeferTest: (t) => deferred.push(t), onContagion: () => {} });
    const desso = deferred.find((t) => t.kind === 'dessoulage')!;
    const st = deferredUpkeepSteps(get(), [desso])[0];
    // RAW verbatim (LDB 09 l.485) : « effectuez un Test de Résistance à l'alcool Intermédiaire (+0) ».
    expect(st.rollLabel, 'plus de « Résistance » générique en position de compétence').toBe("Résistance à l'alcool");
    expect(st.base).toBe(skillBaseValue(ivre, { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' }));
    expect(st.target).toBe(clampTarget(cibleDuTest(testValue(ivre, { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' }) + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(inexplique(st)).toBe(0);
  });
});

/**
 * VOLET A (#1153) — les 5 lignes que `restFlow` montait HORS monteur : leur cible sortait d'un
 * helper qui intégrait déjà la Difficulté ou la pénalité (`forcedMarchTarget`, `exposureTarget`),
 * donc ni le cliquet lexical ni `inexplique` ne les voyaient. L'abri de fortune était l'angle mort
 * DOUBLE (Soutien du testeur fondu dans la base, `target = base`).
 */
describe('Nuit — les 5 étapes de `restFlow` montées par `rollStep` (#1153 volet A)', () => {
  const restPending = (party: Combatant[], lodging: string): PendingRest => ({
    places: { auberge: true }, quality: 'normale', days: 1, phase: 'setup',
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
    const { steps } = buildNightCascade(get, set, p, { fedDaily: true });
    const st = jetDe(steps.find((s) => s.kind === 'marche-forcee')!);
    const nue = skillBaseValue(marcheur, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    const jetee = testValue(marcheur, { skill: { id: 'resistance' }, characteristic: 'endurance' });
    expect(jetee, 'l’État sépare la nue de la valeur jetée').toBeLessThan(nue);
    expect(st.base, 'la base n’est plus `forcedMarchTarget` (valeur FONDUE)').toBe(nue);
    expect(st.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(inexplique(st)).toBe(0);
  });

  it('Récupération : base NUE + Accessible (+20), valeur de la PORTE (LDB 18 l.296)', () => {
    // Sans Empoisonné : cet État rend le repos INSTABLE (LDB 16 l.105) — aucun Test de récupération.
    // Un Exténué (LDB 16 l.90), lui, laisse dormir ET pèse −10 sur le Test : c'est ce que #1685 rendait
    // la porte compte (`LDB 16 l.125`), et c'est ce que ce test mesure (#1685).
    const blesse = campeur({ id: 'ble', label: 'Blessé', wounds: blessuresDeBase(12, 4), conditions: [{ id: 'extenue', value: 1 }] as never });
    fresh([blesse]);
    const { steps } = buildNightCascade(get, set, restPending([blesse], 'chambre-1'), { fedDaily: true });
    const st = jetDe(steps.find((s) => s.kind === 'recuperation')!);
    const nue = skillBaseValue(blesse, { skill: { id: 'resistance' } });
    const jetee = testValue(blesse, { skill: { id: 'resistance' } });
    expect(jetee, 'l’État sépare la nue de la valeur jetée — sinon le test ne prouve rien').toBeLessThan(nue);
    expect(st.base).toBe(nue);
    expect((st.mods ?? []).reduce((s, m) => s + m.value, 0)).toBe(jetee - nue);
    expect(st.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('accessible', '4e'))).target);
    expect(inexplique(st)).toBe(0);
  });

  it('Abri de fortune : le Soutien FONDU (LDB 12) ressort en ligne nommée, la cible ne bouge pas', () => {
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
    set({ scene: { ...scene, weather: { id: 'neige' } } } as never);
    const { steps } = buildNightCascade(get, set, restPending([meneur, aide], 'dehors'), { fedDaily: true });
    const st = jetDe(steps.find((s) => s.kind === 'abri-de-fortune')!);

    const assiste = testeurDOffice({ membres: get().party }, { skill: { id: 'survie-en-exterieur' } }, 'horsHote')!;
    expect(assiste.support.bonus, 'l’aide doit réellement soutenir — sinon le test ne prouve rien').toBeGreaterThan(0);
    // CIBLE : la valeur de l'aidé, Soutien compris, plus la Difficulté.
    expect(st.target).toBe(clampTarget(cibleDuTest(assiste.value + modificateurDeDifficulte('intermediaire', '4e'))).target);
    expect(soutienDe(st), 'le Soutien a SA ligne, distincte de la base').toBe(assiste.support.bonus);
    expect(st.base, 'Niveau de Compétence NU du meneur').toBe(skillBaseValue(assiste.actor, { skill: { id: 'survie-en-exterieur' } }));
    expect(inexplique(st)).toBe(0);
  });

  it('Exposition : la pénalité « sans manteau » est SUR LA CIBLE et nommée (tente + blizzard)', () => {
    const transi = campeur({
      id: 'tra', label: 'Transi',
      items: [{ ...itemFromTrappingById('tente', idsDeTest)!, uid: 't', enc: 2, equipped: false }] as never,
    });
    fresh([transi]);
    set({ scene: { ...scene, weather: { id: 'blizzard' } } } as never);
    const { steps } = buildNightCascade(get, set, restPending([transi], 'dehors'), { fedDaily: true });
    const expo = steps.filter((s) => s.kind === 'exposition-nocturne');
    expect(expo.length, 'une nuit extrême SOUS TENTE garde le rythme difficile').toBeGreaterThan(0);
    const st = jetDe(expo[0]);
    const pen = Number(rule('exposition-sans-manteau'));
    expect(pen, 'sans pénalité de manteau, ce test ne mesure rien').toBeGreaterThan(0);
    // Exposition = « Test de Résistance » (LDB 18 l.328) : base NUE, États en chips, pénalité de manteau
    // SUR LA CIBLE — les trois séparément, sans valeur maison (#1685).
    const nue = skillBaseValue(transi, { skill: { id: 'resistance' } });
    const jetee = testValue(transi, { skill: { id: 'resistance' } });
    expect(st.base).toBe(nue);
    expect((st.mods ?? []).reduce((s, m) => s + m.value, 0)).toBe(jetee - nue - pen);
    expect(st.target).toBe(clampTarget(cibleDuTest(jetee + modificateurDeDifficulte('intermediaire', '4e') - pen)).target);
    expect(inexplique(st)).toBe(0);
  });

  it('Gueule de bois : l’étape INSÉRÉE par le dessoûlage porte le Test du RAW (LDB 09 l.485)', () => {
    const ivre = campeur({
      id: 'ivr', label: 'Ivre', drunk: { failedTests: 2, drunk: true },
      skills: [{ id: 'resistance-a-l-alcool', advances: 10, characteristic: 'endurance' },
        { id: 'resistance', advances: 15, characteristic: 'endurance' }] as never,
    });
    fresh([ivre]);
    set({ lastUpkeepDay: -1 } as never);
    const { steps } = buildNightCascade(get, set, restPending([ivre], 'chambre-1'), { fedDaily: true });
    const desso = steps.find((s) => s.kind === 'dessoulage')!;
    desso.participants![0].result = { roll: 50, target: desso.participants![0].target, sl: 0, success: true } as never;
    const out = applierDe('dessoulage')!(get, set, desso, get().party[0], { steps, index: 0 } as never);
    const bande = (out!.insert ?? [])[0];
    expect(bande.kind).toBe('dessoulage-gueule-de-bois');
    const st = jetDe(bande);
    expect(st.label).toBe("Résistance à l'alcool");
    expect(st.base, 'base NUE — l’État a sa chip').toBe(skillBaseValue(ivre, { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' }));
    expect(st.target).toBe(clampTarget(cibleDuTest(testValue(ivre, { skill: { id: 'resistance-a-l-alcool' }, characteristic: 'endurance' }) + modificateurDeDifficulte('intermediaire', '4e'))).target);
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
    const ph = get().pendingHeal!;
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
    set({ pendingSurgery: null } as never);
    get().ouvrirLeMedecin('p');
    get().jetLancer('soins'); // ARME la rééducation du brouillon et pose sa 1re passe
    const sg = get().medic!.surgery!;
    expect(sg.difficulty).toBe('accessible');
    const ps = get().pendingSurgery!;
    // La cible ne vaut PLUS la compétence nue : elle porte la Difficulté de l'opération engagée.
    expect(ps.target).toBe(clampTarget(cibleDuTest(sg.skill + modificateurDeDifficulte('accessible', '4e'))).target);
  });

  it('Activité d’interlude : `travelActivitySpec` pose la cible ÉCRÊTÉE que le jet subira', () => {
    const h = hero({
      id: 'act', skills: [{ id: 'ragot', advances: 20, characteristic: 'sociabilite' }] as never,
      conditions: [{ id: 'empoisonne', value: 1 }] as never,
    });
    const activite: ActivityDef = { id: 'ragot-complexe', type: 'activities', label: 'Ragot', icon: 'navigation/activite', source: { book: 'livre-de-base', page: 1 }, contexts: ['interlude'], tests: [{ skill: { id: 'ragot' }, difficulty: 'complexe' }] };
    const pick = travelActivitySpec(h, activite)!;
    expect(pick.value).toBe(testValue(h, { skill: { id: 'ragot' } }));
    expect(pick.target).toBe(clampTarget(cibleDuTest(pick.value + modificateurDeDifficulte('complexe', '4e'))).target);
  });
});
