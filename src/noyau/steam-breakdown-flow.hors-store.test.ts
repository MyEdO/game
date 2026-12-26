import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { emptyScene } from './monde/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { etapeCourante } from './cargaison.testkit';
import { jouerLaFile } from './critiqueDeNavire.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { continueSeaDayAfterExhaustion, engineerOf, runSeaDay } from './seaVoyageFlow';
import { STEAM_BREAKDOWNS } from '../data';
import { seedBattleRng } from './battleRng';
import type { WorldMap } from './worldMap';
import type { CascadeStep } from './pendings';
import type { Combatant } from '../engine/types';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { regle } from '../data/schemas/catalogue/catalogue';
import { applyOps } from '../engine/ops';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { recomputeLoadout } from '../engine/items';
import { evaluateTest, extendedTestStep, cibleDuTest } from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { MINUTES_PER_DAY } from '../engine/clock';
import { tableTotale } from '../lib/tableTotale';
import { avanceEtapeCascade, avanceJusquAuGenre, type PoseDe } from './cascade.testkit';
import { t } from '../i18n';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';

let banc: Banc;
// La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
beforeEach(() => {
  banc = ouvrirLeBanc({ desFixes: true });
  banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
});

/** La Panne de Vapeur jouée dans la journée en mer (#184, #6874). MDG 12 l.315-354 */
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

const EXPLOSION = STEAM_BREAKDOWNS.find((b) => b.compartmentDamage != null)!.id;
const entry = (id: string) => STEAM_BREAKDOWNS.find((b) => b.id === id)!;

describe('Panne de Vapeur — déclenchée par le Test de Progression (MDG 12 l.315 ; LDB 12 l.25-28)', () => {
  it('un 99 sous une cible au-delà de 99 est une Maladresse : la table de panne est tirée', () => {
    seedBattleRng(1);
    banc.setState({
      party: tousLesHerosDeScenario(idsDeTest).slice(0, 3).map((h, i) => ({
        ...(i === 1 ? ingenieur(h, 99) : h), characteristics: tableTotale(Object.keys(h.characteristics), () => 99),
      })),
      scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
      battle: null, worldMap: seaMap, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null, pendingRest: null,
      pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
      vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], jauges: moralDeTest() },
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
    const suite = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect([suite.kind, suite.worldOwner, suite.table?.tableId], 'la table de panne de vapeur s’ouvre, au monde').toEqual(['mer-panne-de-vapeur', true, 'pannes-de-vapeur']);
    const depuis = get().journal.length;
    avanceEtapeCascade(get, () => 65);
    expect(get().journal.slice(depuis).find((e) => e.sorte === 'donnee'), 'la panne tirée se dit par sa fiche (#4574)')
      .toMatchObject({ sorte: 'donnee', cible: { category: 'steamBreakdowns', id: 'perte-de-pression' }, detail: { nature: 'prose' } });
  });
});

/** Un ingénieur : Initiative figée à `initiative`, Endurance sous 10 (aucun Bonus d'Endurance), +25 avances en Métier
 *  (Ingénieur). */
const ingenieur = (h: Combatant, initiative: number): Combatant => ({
  ...h, characteristics: { ...h.characteristics, initiative, endurance: 5 },
  skills: [...(h.skills ?? []), { id: 'metier', characteristic: 'intelligence', advances: 25, spec: 'ingenieur' }],
});

/** La journée en mer jour par jour d'un navire à vapeur dont la seule panne est `id`, `patch` corrigeant le document de
 *  la table, jouée jusqu'à la première étape de genre `kind` : la Progression jetée en Maladresse (99) déclenche la
 *  panne. L'ingénieur est le troisième héros. */
function jusquALaPanne(id: string, kind: string, patch: { roundsDeRedemarrageMax?: number } = {}): CascadeStep {
  seedBattleRng(1);
  const { catalogue } = get();
  const document = catalogue['steam-breakdown.json'];
  banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), 'steam-breakdown.json': { ...document, ...patch, entries: [{ ...entry(id), min: 1, max: 100 }] } }));
  const [a, b, c] = tousLesHerosDeScenario(idsDeTest).slice(0, 3);
  banc.setState({
    party: [a, c, ingenieur(b, 40)],
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null, worldMap: seaMap, ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }), travelPlan: null, travelRecap: null, pendingRest: null,
    pendingCascade: null, suspendedCascades: [], gameTime: 8 * 60, lastUpkeepDay: 0, journal: [],
    vessel: { uid: 'navire-1', vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }], jauges: moralDeTest() },
  } as never);
  set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0], { cadence: 'jourParJour' })! });
  runSeaDay(get, set);
  return avanceJusquAuGenre(get, kind, (st) => (st.kind === 'equipage-progression' ? 99 : undefined));
}

/** Milles du jour où une minute d'arrêt complet en coûte mille. */
const MILLES = 1000 * MINUTES_PER_DAY;

/** Joue la panne `id` dés posés par `poser`, sur `MILLES` milles prévus, jusqu'à la suite du jour : ses étapes jouées, les
 *  entrées qu'elle écrit et les milles qu'elle coûte. */
function jouerLaPanne(id: string, poser: PoseDe, patch?: { roundsDeRedemarrageMax?: number }) {
  jusquALaPanne(id, 'mer-panne-de-vapeur', patch);
  const plan = get().travelPlan!;
  set({ travelPlan: { ...plan, sea: { ...plan.sea!, milesToday: MILLES } } });
  const depuis = get().journal.length;
  const enPanne = () => {
    const p = get().pendingCascade;
    const cur = p?.participants[p.cursor];
    return !!cur && (cur.kind === 'mer-panne-de-vapeur' || cur.meta?.panneId === id);
  };
  for (let i = 0; i < 60 && enPanne(); i++) avanceEtapeCascade(get, poser);
  const etapes = (get().pendingCascade?.participants ?? []).filter((st) => st.meta?.panneId === id);
  const sea = get().travelPlan!.sea!;
  return { etapes, entrees: get().journal.slice(depuis), perdus: MILLES - sea.milesToday, panneDuJour: sea.panneDuJour };
}

/** Les milles que coûtent `rounds` Rounds et `minutes` minutes à l'arrêt, ou à l'`allure` donnée. */
const milles = (rounds: number, minutes = 0, allure = 0): number =>
  Math.round(1000 * (minutes + rounds * regle('combat-round-secondes', get().catalogue) / 60) * (1 - allure));

const drDe = (etapes: readonly CascadeStep[]): number => etapes[etapes.length - 1].result!.sl;

describe('Panne de Vapeur — chaque dé est une étape de la journée (MDG 12 l.315-354)', () => {
  it.each([[false, 12, 0], [true, 0, 12 - 2 * 3]] as const)('l’explosion du compartiment, la personne au moteur gardée par un Martyr : %s (MDG 12 l.351-354 ; LDB 43 l.107)', (gardee, auMoteur, auPretre) => {
    const moteur = () => engineerOf(get().party, get().catalogue)!;
    const perdues = (id: string): number => { const c = get().party.find((h) => h.id === id)!; return c.wounds.max - c.wounds.current; };
    jusquALaPanne(EXPLOSION, 'mer-panne-de-vapeur');
    const [m, pretre] = [moteur(), get().party[0]];
    for (const c of [m, pretre]) { c.wounds = blessuresDeBase(30); c.items = []; recomputeLoadout(c, get().catalogue); }
    pretre.characteristics.endurance = 30;
    if (gardee) applyOps(m, [{ op: 'martyr', ajoutAuBE: { bonusOf: 'endurance' } }], { idNeuf: idsDeTest, caster: pretre, auteurId: pretre.id, defaultDurationRounds: 3, catalogue: get().catalogue, now: get().gameTime });
    avanceEtapeCascade(get, () => 50);
    expect([perdues(m.id), perdues(pretre.id)]).toEqual([auMoteur, auPretre]);
  });

  it('« Moteur broute » : M − 3 pendant les Rounds du dé', () => {
    const { etapes, perdus } = jouerLaPanne('moteur-broute', (st) => (st.de ? 6 : 1));
    expect(etapes.map((st) => [st.kind, st.worldOwner, st.de?.result?.total])).toEqual([['mer-panne-de-vapeur-duree', true, 6]]);
    expect(perdus, 'un M de 4 tombe à 1').toBe(milles(6, 0, 1 / 4));
  });

  it('« Perte de pression » : le Test se retente jusqu’à la réussite, un Round chacun, puis 5 − DR Rounds de pression', () => {
    const jets = [99, 98, 1];
    const { etapes, perdus } = jouerLaPanne('perte-de-pression', (st) => (st.kind === 'mer-redemarrage' ? jets.shift() : 1));
    expect(etapes.map((st) => [st.kind, st.result?.success])).toEqual([['mer-redemarrage', false], ['mer-redemarrage', false], ['mer-redemarrage', true]]);
    expect(new Set(etapes.map((st) => st.id)).size, 'chaque Test a son adresse').toBe(3);
    expect(perdus).toBe(milles(3 + Math.max(0, 5 - drDe(etapes))));
  });

  it('« Feu éteint » : le Test étendu de Force cumule ses DR, négatifs compris (LDB 12 l.170-185), puis Métier (Ingénieur)', () => {
    const jets = [1, 99, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1];
    const { etapes, entrees, perdus } = jouerLaPanne('feu-eteint', (st) => (st.kind === 'mer-redemarrage' ? jets.shift() : 1));
    const force = etapes.filter((st) => st.meta?.rangDuTest === 0);
    const metier = etapes.filter((st) => st.meta?.rangDuTest === 1);
    expect(force.every((st) => st.teste?.characteristic === 'force' && st.extendedDrTarget === 10)).toBe(true);
    let cumul = 0;
    const cumuls = force.map((st) => (cumul = extendedTestStep(cumul, { ...st.result!, isDouble: false }, 10, getTestPolicy(get().catalogue)).total));
    expect(cumuls[1], 'un raté fait reculer le cumul').toBeLessThan(cumuls[0]);
    expect(cumuls[cumuls.length - 1], 'le Test étendu s’arrête à sa cible').toBeGreaterThanOrEqual(10);
    expect(cumuls.slice(0, -1).every((n) => n < 10)).toBe(true);
    expect(entrees.filter((e) => e.sorte === 'etendu')).toMatchObject(cumuls.map((n) => ({ sorte: 'etendu', test: 'foyer', objet: entry('feu-eteint').label, cumul: n, cible: 10 })));
    expect(metier.map((st) => st.result?.success)).toEqual([true]);
    expect(perdus).toBe(milles(force.length + 1 + Math.max(0, 5 - drDe(metier))));
  });

  it('« Rupture du réservoir » : le refroidissement s’ajoute aux Tests, à M − 3, et passe au relevé du jour clos (C8-d)', () => {
    const { etapes, perdus, panneDuJour } = jouerLaPanne('rupture-du-reservoir', (st) => (st.de ? 4 : 1));
    const minutes = etapes.find((st) => st.de)!.de!.result!.total;
    const tests = etapes.filter((st) => st.kind === 'mer-redemarrage');
    expect(minutes).toBeGreaterThan(20);
    expect(tests.map((st) => st.teste?.skill?.id ?? st.teste?.characteristic).filter((v, i, l) => v !== l[i - 1]), 'le charbon, puis la réparation et la relance').toEqual(['force', 'metier']);
    expect(tests.filter((st) => st.teste?.skill), 'réparer, puis relancer').toHaveLength(2);
    expect(perdus).toBe(milles(tests.length + Math.max(0, 5 - drDe(tests)), minutes, 1 / 4));
    expect(panneDuJour).toEqual({ minutes: expect.any(Number), perdus });
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, milesToday: 10 } } });
    continueSeaDayAfterExhaustion(get, set);
    expect(get().travelPlan!.log![0].sea!.panne).toEqual(panneDuJour);
    expect(get().travelPlan!.sea!.panneDuJour, 'le jour suivant repart sans panne').toBeUndefined();
  });

  it('au dernier Test permis raté, le moteur reste arrêté jusqu’au lendemain (maison, `roundsDeRedemarrageMax`)', () => {
    const { etapes, perdus } = jouerLaPanne('perte-de-pression', () => 99, { roundsDeRedemarrageMax: 3 });
    expect(etapes).toHaveLength(3);
    expect(perdus, 'la journée entière').toBe(MILLES);
  });

  it.each(['perte-de-pression', 'feu-eteint'])('« %s », personne ne sait relancer le moteur : le refus est dit, le moteur reste arrêté (LDB 09 l.30)', (id) => {
    jusquALaPanne(id, 'mer-panne-de-vapeur');
    const plan = get().travelPlan!;
    set({ party: get().party.map((h) => ({ ...h, skills: (h.skills ?? []).filter((s) => s.id !== 'metier') })), travelPlan: { ...plan, sea: { ...plan.sea!, milesToday: MILLES } } });
    const depuis = get().journal.length;
    avanceEtapeCascade(get, () => 1);
    while (get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind === 'mer-redemarrage') avanceEtapeCascade(get, () => 1);
    expect(get().journal.slice(depuis)).toContainEqual(expect.objectContaining({ sorte: 'refus', raison: refusPersonneNePeutTenter({ skill: { id: 'metier', spec: 'ingenieur' } }) }));
    expect(get().travelPlan!.sea!.milesToday).toBe(0);
  });

  it('« Explosion » : la personne au moteur est frappée, la vapeur est perdue, la coque encaisse un Critique (l.349-352)', () => {
    jusquALaPanne('explosion', 'mer-panne-de-vapeur');
    const mecano = engineerOf(get().party, get().catalogue)!;
    const avant = mecano.wounds.current;
    avanceEtapeCascade(get, () => 1);
    expect(etapeCourante(get)?.kind, 'la Blessure critique de la personne d’abord').toBe('deviation');
    avanceJusquAuGenre(get, 'critiqueDeNavire');
    expect([get().party.find((h) => h.id === mecano.id)!.wounds.current, get().vessel!.criticals ?? []], 'la personne a encaissé la sienne, la coque attend').toEqual([0, []]);
    expect(jouerLaFile(get)).toEqual(['critiqueDeNavire']);
    expect(get().party.find((h) => h.id === mecano.id)!.wounds.current).toBeLessThan(avant);
    expect(get().vessel!.upgrades!.some((u) => u.id === 'propulsion-a-vapeur')).toBe(false);
    expect(get().vessel!.criticals!.length).toBeGreaterThan(0);
  });
});

const jusquALaFuite = (): CascadeStep => jusquALaPanne('fuite-de-vapeur', 'mer-fuite-de-vapeur');

/** Les genres des étapes qui suivent l'étape courante de la journée. */
const suiteDuJour = (): string[] => {
  const p = get().pendingCascade;
  return p ? p.participants.slice(p.cursor).map((st) => st.kind) : [];
};

describe('C5 — la Fuite de vapeur est une étape de la journée : la personne au moteur jette, sans Soutien (MDG 12 l.328-330 ; LDB 12 l.197)', () => {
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

  it('raté : 1d10 − 5 Dégâts, 1 au moins, qui ignorent l’Armure ; réussi : indemne et sans dé', () => {
    for (const [test, de, degats] of [[99, 9, 4], [99, 2, 1], [1, undefined, 0]] as const) {
      const fuite = jusquALaFuite();
      const avant = get().party.find((h) => h.id === fuite.actorId)!.wounds.current;
      const depuis = get().journal.length;
      avanceEtapeCascade(get, () => test);
      const suite = get().pendingCascade!.participants[get().pendingCascade!.cursor];
      expect(suite.kind === 'mer-fuite-de-vapeur-degats', 'le raté ouvre le dé des Dégâts, au siège du mécano').toBe(de !== undefined);
      if (de !== undefined) { expect(suite.actorId).toBe(fuite.actorId); avanceEtapeCascade(get, () => de); }
      expect(get().party.find((h) => h.id === fuite.actorId)!.wounds.current).toBe(avant - degats);
      expect(get().journal.slice(depuis).filter((l) => l.sorte === 'fait' && l.fait.genre === 'blessures')).toMatchObject(degats
        ? [{ sorte: 'fait', fait: { genre: 'blessures', cible: fuite.actorId, valeur: -degats }, source: { libelle: t('sv.fuiteDeVapeur') } }] : []);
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
