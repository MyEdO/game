import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { emptyScene } from './monde/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { buildSeaPlan, applySteamBreakdown, continueSeaDayAfterExhaustion, engineerOf, runSeaDay } from './seaVoyageFlow';
import { STEAM_BREAKDOWNS } from '../data';
import { seedBattleRng, battleRng } from './battleRng';
import type { WorldMap } from './worldMap';
import type { CascadeStep } from './pendings';
import type { Combatant } from '../engine/types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { evaluateTest, extendedTestStep, rollTest, type TestResult, cibleDuTest } from '../engine/tests';
import { JET_DE_TEST } from '../engine/tests.testkit';
import { getTestPolicy } from '../engine/testPolicy';
import { testValue } from '../engine/skills';
import { makeRNG } from '../engine/dice';
import { tableTotale } from '../lib/tableTotale';
import { avanceEtapeCascade } from './cascade.testkit';
import { t } from '../i18n';
import { texteDe } from '../engine/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

let banc: Banc;
// La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
});

/**
 * PANNE DE VAPEUR (MDG 12 l.313-352) résolue au voyage (#184) : la table Panne de Vapeur ne se narre
 * plus — chaque champ first-class est EXÉCUTÉ. « Fuite de vapeur » → étape du Test d'Initiative de la personne au moteur ;
 * « Explosion » → dégâts Perforante à la personne au moteur + moteur détruit + Coup Critique Coque ; les
 * pannes à redémarrage roulent leurs Tests et perdent la fraction de journée immobilisée.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const seaMap: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

const entry = (id: string) => STEAM_BREAKDOWNS.find((b) => b.id === id)!;

/** Navire de campagne À VAPEUR (Amélioration Propulsion à vapeur) en pleine traversée, milles du jour posés. */
function steamAtSea(milesToday = 80) {
  seedBattleRng(1);
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null,
    worldMap: seaMap,
    ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }),
    travelPlan: null,
    gameTime: 8 * 60,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], morale: { score: 75, lastMoraleWeek: 0, factors: [] } },
    journal: [],
  } as never);
  const plan = buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])!;
  plan.sea!.milesToday = milesToday;
  set({ travelPlan: plan });
}

describe('Panne de Vapeur — résolution first-class (MDG 12 l.313-352)', () => {
  beforeEach(() => steamAtSea());

  it('« Perte de pression » (mSet + restart) : roule le Test de redémarrage (retry jusqu’à réussite), sans sauvegarde perso', () => {
    const jBefore = get().journal.length;
    expect(applySteamBreakdown(get, set, entry('perte-de-pression'), battleRng()), 'aucune étape à insérer').toEqual([]);
    expect(get().journal.slice(jBefore).some((l) => /relancé/i.test(texteDe(l)))).toBe(true); // Métier (Ingénieur) de redémarrage exécuté
    // Mise en pression de 5 − DR Rounds : à l'échelle voyage (24 h), quelques Rounds ≈ 0 mille perdu.
    expect(get().travelPlan!.sea!.milesToday).toBeLessThanOrEqual(80);
  });

  it('« Rupture du réservoir » (coolMinutes 20+1d10) : les ~25 min de refroidissement coûtent des milles sur la journée', () => {
    applySteamBreakdown(get, set, entry('rupture-du-reservoir'), battleRng());
    expect(get().travelPlan!.sea!.milesToday).toBeLessThan(80); // refroidissement obligatoire → immobilisation mesurable
  });

  it('la panne immobilisante passe au relevé du jour clos : ses minutes et les milles qu’elle a coûtés (C8-d)', () => {
    applySteamBreakdown(get, set, entry('rupture-du-reservoir'), battleRng());
    continueSeaDayAfterExhaustion(get, set);
    const [jour] = get().travelPlan!.log!;
    expect(jour.sea!.panne).toEqual({ minutes: expect.any(Number), perdus: 80 - (jour.kmTo - jour.kmFrom) });
    expect(jour.sea!.panne!.minutes).toBeGreaterThan(0);
    expect(get().travelPlan!.sea!.panneDuJour, 'le jour suivant repart sans panne').toBeUndefined();
  });

  it('« Feu éteint » (Test étendu de Force + Métier) : les DEUX Tests de redémarrage sont roulés', () => {
    const jBefore = get().journal.length;
    applySteamBreakdown(get, set, entry('feu-eteint'), battleRng());
    const lines = get().journal.slice(jBefore).map((e) => texteDe(e)).join('\n');
    expect(/Test étendu/i.test(lines)).toBe(true); // Force étendu (10 DR)
    expect(/relancé/i.test(lines)).toBe(true); // Métier (Ingénieur) de redémarrage
  });

  it('« Feu éteint » : le Test étendu de Force cumule ses DR NÉGATIFS (LDB 12 l.170-185), par `extendedTestStep`', () => {
    const force = entry('feu-eteint').restart![0];
    const valeur = testValue(engineerOf(get().party)!, { characteristic: force.test.characteristic });
    const issue = (seed: number, pas: (total: number, r: TestResult) => number) => {
      const rng = makeRNG(seed);
      let total = 0;
      for (let i = 0; total < force.drCible! && i < 20; i++) total = pas(total, rollTest(JET_DE_TEST, valeur, force.test.difficulty, rng));
      return total >= force.drCible!;
    };
    const cumul = (total: number, r: TestResult) => extendedTestStep(total, r, force.drCible!, getTestPolicy(get().catalogue)).total;
    const seed = Array.from({ length: 500 }, (_, i) => i + 1).find((s) => issue(s, cumul) !== issue(s, (total, r) => total + Math.max(0, r.sl)));
    expect(seed, 'une graine où plancher chaque DR à 0 change l’issue').toBeDefined();
    const jBefore = get().journal.length;
    applySteamBreakdown(get, set, entry('feu-eteint'), makeRNG(seed!));
    const attendue = t(issue(seed!, cumul) ? 'sv.engineCleared' : 'sv.engineStruggling');
    expect(get().journal.slice(jBefore).some((l) => texteDe(l).includes('Test étendu') && texteDe(l).endsWith(attendue))).toBe(true);
  });

  it('« Explosion » (compartmentDamage + engineDestroyed + hullCritical) : la personne au moteur est frappée, la vapeur est perdue, la coque encaisse un Critique', () => {
    const eng = get().party[0];
    const before = eng.wounds.current;
    applySteamBreakdown(get, set, entry('explosion'), battleRng());
    // 12 Dégâts Perforante à la personne au moteur (un PJ a perdu des Blessures).
    expect(get().party.some((h) => h.wounds.current < before || h.wounds.current < h.wounds.max)).toBe(true);
    // Moteur détruit : l'Amélioration Propulsion à vapeur saute.
    expect((get().vessel!.upgrades ?? []).some((u) => u.id === 'propulsion-a-vapeur')).toBe(false);
    // Coup Critique à la Coque noté sur le navire.
    expect((get().vessel!.criticals ?? []).length).toBeGreaterThan(0);
  });
});

describe('Panne de Vapeur — déclenchée par le Test de Progression (MDG 12 l.313 ; LDB 12 l.25-28)', () => {
  it('un 99 sous une cible au-delà de 99 est une Maladresse : la table de panne est tirée', () => {
    seedBattleRng(1);
    banc.setState({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3).map((h, i) => ({
        ...(i === 1 ? ingenieur(h, 99) : h), characteristics: tableTotale(Object.keys(h.characteristics), () => 99),
      })),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null, worldMap: seaMap, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null, pendingRest: null,
      pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
      vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], morale: { score: 75, lastMoraleWeek: 0, factors: [] } },
    } as never);
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const pc = get().pendingCascade;
      if (!pc || pc.participants[pc.cursor]?.kind === 'equipage-progression') break;
      avanceEtapeCascade(get);
    }
    const p = get().pendingCascade!;
    const step = p.participants[p.cursor];
    expect(step?.kind).toBe('equipage-progression');
    const rows = step.participants!;
    const auMoteur = rows.findIndex((r) => r.teste?.skill?.id === 'metier');
    expect(auMoteur, 'la personne au moteur contribue à la Progression').toBeGreaterThanOrEqual(0);
    expect(rows[auMoteur].target!, 'la cible du contributeur dépasse la borne haute').toBeGreaterThanOrEqual(99);
    const jet = evaluateTest(99, cibleDuTest(rows[auMoteur].target!));
    const reussi = evaluateTest(1, cibleDuTest(99));
    const poses = p.participants.map((s, i) => (i !== p.cursor ? s : {
      ...s, participants: s.participants!.map((part, j) => {
        const { roll, target, sl, success } = j === auMoteur ? jet : reussi;
        return { ...part, result: { roll, target, sl, success } };
      }),
    }));
    set({ pendingCascade: { ...p, participants: poses } });
    get().jetValider('cascade');
    const panne = t('sv.steamBreakdown', { label: '' }).split(' —')[0];
    const i = get().journal.findIndex((l) => texteDe(l).includes(panne));
    expect(i, 'la table de panne de vapeur est tirée').toBeGreaterThanOrEqual(0);
    // MUTATIONS : désigner la panne sous une autre catégorie que `steamBreakdowns`, ou sous une autre panne que celle tirée
    // (seaVoyageFlow.ts, `equipage-progression`).
    const prose = get().journal[i + 1];
    expect(prose, 'la panne tirée se dit par sa fiche, sa prose lue au Codex (#4574)').toEqual({ sorte: 'donnee', cible: { category: 'steamBreakdowns', id: expect.any(String) }, detail: { nature: 'prose' } });
    const designee = prose.sorte === 'donnee' ? entreeDe('steamBreakdowns', prose.cible.id, get().catalogue) : undefined;
    expect(texteDe(get().journal[i]), 'la fiche désignée est celle de la panne que le tirage annonce').toContain(`— ${designee?.label}.`);
  });
});

/** Un ingénieur : Initiative figée à `initiative`, Endurance sous 10 (aucun Bonus d'Endurance), +25 avances en Métier
 *  (Ingénieur). */
const ingenieur = (h: Combatant, initiative: number): Combatant => ({
  ...h, characteristics: { ...h.characteristics, initiative, endurance: 5 },
  skills: [...(h.skills ?? []), { id: 'metier', characteristic: 'intelligence', advances: 25, spec: 'ingenieur' }],
});

/** La journée en mer jour par jour d'un navire à vapeur dont la seule panne est la « Fuite de vapeur », jouée jusqu'à
 *  son étape : la Progression jetée en Maladresse (99) la déclenche. L'ingénieur est le troisième héros. */
function jusquALaFuite(): CascadeStep {
  seedBattleRng(1);
  const { catalogue } = get();
  const document = catalogue['steam-breakdown.json'];
  banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'steam-breakdown.json': { ...document, entries: [{ ...entry('fuite-de-vapeur'), min: 1, max: 100 }] } }));
  const [a, b, c] = tousLesHerosDeScenario(idsDeTest).slice(0, 3);
  banc.setState({
    party: [a, c, ingenieur(b, 40)],
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: seaMap, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null, pendingRest: null,
    pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], morale: { score: 75, lastMoraleWeek: 0, factors: [] } },
  } as never);
  set({ travelPlan: buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0], { cadence: 'jourParJour' })! });
  runSeaDay(get, set);
  for (let i = 0; i < 30 && get().pendingCascade; i++) {
    const p = get().pendingCascade!;
    const kind = p.participants[p.cursor]?.kind;
    if (kind === 'mer-fuite-de-vapeur') break;
    avanceEtapeCascade(get, (st) => (st.kind === 'equipage-progression' ? 99 : undefined));
  }
  const p = get().pendingCascade!;
  return p.participants[p.cursor];
}

/** Les genres des étapes qui suivent l'étape courante de la journée. */
const suiteDuJour = (): string[] => {
  const p = get().pendingCascade;
  return p ? p.participants.slice(p.cursor).map((st) => st.kind) : [];
};

describe('C5 — la Fuite de vapeur est une étape de la journée : la personne au moteur jette, sans Soutien (MDG 12 l.326-328 ; LDB 12 l.197)', () => {
  it('la personne au moteur jette son Test d’Initiative, par son rôle, et aucun Soutien n’est proposé ni retenable', () => {
    const fuite = jusquALaFuite();
    const [, autre, mecano] = get().party;
    expect(fuite.kind).toBe('mer-fuite-de-vapeur');
    expect(fuite.actorId, 'le mécano de la chaudière jette, pas le premier du groupe').toBe(mecano.id);
    expect(fuite.teste?.characteristic).toBe('initiative');
    expect([fuite.candidats, fuite.support], 'ni candidats ni Soutien : aucun réglage des participants').toEqual([undefined, undefined]);
    get().jetRegler('cascade', 'participants', [mecano.id, autre.id]);
    const apres = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect([apres.actorId, apres.candidats, apres.support], 'aucun aidant ne se retient').toEqual([mecano.id, undefined, undefined]);
  });

  it('raté : la personne au moteur est ébouillantée (Dégâts qui ignorent l’Armure) ; réussi : indemne', () => {
    for (const [de, ebouillante] of [[99, true], [1, false]] as const) {
      const fuite = jusquALaFuite();
      const avant = get().party.find((h) => h.id === fuite.actorId)!.wounds.current;
      expect(fuite.meta?.opsEchec?.[0], 'ignorent l’Armure seule, 1 minimum').toMatchObject({ op: 'wounds', ignoreAP: true, ignoreTB: false });
      get().jetLancer('cascade', fuite.id);
      get().jetImposerLeResultat('cascade', de, fuite.id);
      const depuis = get().journal.length;
      get().jetValider('cascade');
      const mecano = get().party.find((h) => h.id === fuite.actorId)!;
      const degats = (fuite.meta!.opsEchec![0] as { amount: number }).amount;
      expect(degats, '1 minimum').toBeGreaterThanOrEqual(1);
      expect(mecano.wounds.current, ebouillante ? 'ébouillanté' : 'indemne').toBe(ebouillante ? Math.max(0, avant - degats) : avant);
      const issue = get().journal.slice(depuis).filter((l) => l.sorte === 'ligne' || (l.sorte === 'fait' && l.fait.genre === 'blessures'));
      expect(issue, 'l’ébouillanté s’écrit une fois, par le fait de ses Blessures au libellé de la fuite ; l’indemne, par la seule rangée de son Test (MDG 12 l.326-328)').toMatchObject(ebouillante
        ? [{ sorte: 'fait', fait: { genre: 'blessures', cible: mecano.id, valeur: mecano.wounds.current - avant }, source: { libelle: t('sv.fuiteDeVapeur') } }]
        : []);
    }
  });

  it('la journée continue après l’étape : le reste du jour est inséré une seule fois, derrière elle', () => {
    const fuite = jusquALaFuite();
    expect(suiteDuJour(), 'le reste du jour attend la fuite').toEqual(['mer-fuite-de-vapeur']);
    get().jetLancer('cascade', fuite.id);
    get().jetImposerLeResultat('cascade', 1, fuite.id);
    get().jetValider('cascade');
    const suite = suiteDuJour();
    expect(suite.length, 'le reste du jour est atteint').toBeGreaterThan(0);
    expect(suite.filter((k) => k === 'equipage-orientation'), 'une seule fois').toHaveLength(1);
  });

  it('les gardes de la journée lisent l’étape en cours : la journée ne se relance pas sous la fuite', () => {
    jusquALaFuite();
    const enCours = get().pendingCascade;
    const jours = get().travelPlan!.sea!.daysAtSea;
    runSeaDay(get, set);
    expect([get().pendingCascade, get().travelPlan!.sea!.daysAtSea]).toEqual([enCours, jours]);
  });
});
