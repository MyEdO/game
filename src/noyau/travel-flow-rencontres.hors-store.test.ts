/** Les Rencontres d’Étape d’un trajet à terre. */
import { prevoirLaMeteo } from './meteoPrevue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { TEMPERATURES_DE_TEST, TEMPS_DE_TEST } from './meteoDuLieu.testkit';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testSkillLabel } from '../data/schemas/catalogue/libelles';
import { activitiesFor } from '../engine/activities';
import { describe, it, expect, beforeEach, afterEach, vi, onTestFinished } from 'vitest';
import { saisonsDuCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { battleRng, seedBattleRng } from './battleRng';
import type { BatchParticipant } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { LIVRE_DES_PROFILS, PERIPETIE_ATTAQUE, PERIPETIE_EREINTANTE, avecLesTablesDEtape, type RangeeDEtape } from '../engine/profilsDeVoyageDeTest.testkit';
import { type WorldMap } from './worldMap';
import { allumerLesEtapes, reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { applierQuiOuvre, avecLesTables } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { stacks } from '../engine/pionsDEtat';
import { poserLEtat } from '../engine/poseDesEtats';
import { jouerFlowEntier } from './effets/marche';
import { runFlow } from './effets/effets';
import { refusDOpDuMonde } from './opsDuMonde';
import { setCadence } from '../engine/cadence';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { t } from '../i18n';
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { saisonDuProfil } from '../engine/travelStages';
import { verserEnBourse } from './bourse.testkit';
import { type Combatant } from '../engine/types';
import type { Possession } from '../engine/possession';
import { jouerLaJournee } from './piloteDeCascade';
import { bandStep } from './bandes';
import { monoStep } from './rollSeam';
import { rollStep } from './jetMonte';
import { avanceEtapeCascade, type ChoisitCle, type PoseDe } from './cascade.testkit';
import { DEFAULT_VOYAGE_ORDERS } from './voyageCadence';
import { entreeDeJalon } from '../engine/journal';
import { fixtureText } from '../i18n/fixtureText';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { bibliothequeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import {
  banc,
  drainCascade,
  draineEtJoueLeTest,
  get,
  hero,
  map,
  passerLaMeteo,
  poserLesTablesDuVoyage,
  ration,
  rouvrirLeBanc,
  set,
  setup,
} from './trajetATerre.testkit';
import { MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

beforeEach(() => rouvrirLeBanc());

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4006 — l'applier de la Rencontre d'Étape (`rencontresDeVoyage.ts › TABLES.appliers.rencontreDeVoyage`), joué
// d'office par le pilote du jour (`jouerLaJournee`), ouvre un nœud de scène : il passe avant le dénouement du jour,
// halte ou arrivée.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre d’Étape dont l’applier ouvre un nœud sous la journée pilotée (#4006)', () => {
  beforeEach(() => { setCadence('rapide'); allumerLesEtapes(); });
  afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); });
  const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  const OUVREURS: { ouvreur: string; etape: string; flow: FlowDeScene }[] = [
    { ouvreur: 'test', etape: 'testDeScene', flow: { kind: 'test', test: { characteristic: 'force' }, reussite: drapeau('branche'), echec: drapeau('branche') } },
    { ouvreur: 'choix', etape: 'choixDeFlux', flow: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: drapeau('branche') }, { id: 'non', label: 'Non', flow: drapeau('branche') }] } },
    { ouvreur: 'volontaires', etape: 'volontaireDeFlux', flow: { kind: 'effet', effet: { type: 'ops', on: { volontaires: 'Qui monte la garde ?' }, ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } } },
    { ouvreur: 'contagion', etape: 'maladieDeFinDeCombat', flow: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: 'purulence-de-test' } }] } } },
  ];
  const volontaire: ChoisitCle = (etape) => (etape.kind === 'volontaireDeFlux' ? 'oui' : undefined);
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}:${p.participants[p.cursor]?.kind}` : '-'} test=${!!testOuvert(s)} pile=[${s.suspendedCascades.map((c) => `${c.purpose}@${c.cursor}/${c.participants.length}`)}] jours=${jours()} halte=${!!s.pendingRest} lieu=${positionDuGroupe(s)?.lieu}`; };
  const rencontreQuiOuvre = (flow: FlowDeScene | null) => applierQuiOuvre('rencontreDeVoyage', flow);
  /** Le jour : l'Approvisionnement de Hilda au slot, puis le pilote joue le bilan d'Étape et sa Rencontre tirée. */
  const partir = (km: number, graine: number) => {
    seedBattleRng(graine);
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [ration('r1')], skills: [{ id: 'survie-en-exterieur', advances: 60 } as any] });
    setup(map({ km, perilDie: 0 }), [h]);
    get().partirEnVoyage('r1', 'pied');
    expect([get().pendingCascade?.purpose, get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind], `prémisse : le poste du jour tient le slot (${etat()})`).toEqual(['travelDay', 'etapePosteEnBande']);
    avanceEtapeCascade(get);
  };
  /** Les rangées du nœud telles qu'elles se valident, jets compris. */
  let rangeesDuNoeud: readonly BatchParticipant[] = [];
  /** Le nœud au slot, le jour en pile derrière sa Rencontre, devant `reste` : la seule fin d'Étape le jour de l'arrivée,
   *  rien un jour sans arrivée, où l'Étape tient (EDOC 048 l.9, EDOC 052 l.41) ; joué jusqu'à sa clôture, le jour se dénoue. */
  const jouerLeNoeud = (cas: string, etape: string, reste: readonly string[]) => {
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind, `le nœud tient le slot (${cas}, ${etat()})`).toBe(etape);
    const jour = get().suspendedCascades.map((c) => [c.purpose, c.participants.slice(c.cursor).map((st) => st.kind)]);
    expect(jour, `le jour attend en pile, devant ${reste.join(', ') || 'rien'} (${cas}, ${etat()})`).toEqual([['travelDay', reste]]);
    let tours = 0;
    for (; tours < 20 && get().pendingCascade; tours++) {
      expect(jours(), `aucune journée comptée sous le nœud (${cas}, ${etat()})`).toBe(0);
      expect(get().pendingRest, `aucune halte sous le nœud (${cas}, ${etat()})`).toBeNull();
      expect(get().travelPlan, `aucune arrivée sous le nœud (${cas}, ${etat()})`).not.toBeNull();
      expect(get().suspendedCascades.map((c) => c.purpose), `le jour attend en pile (${cas}, ${etat()})`).toEqual(['travelDay']);
      const noeud = get().pendingCascade?.participants.find((p) => p.kind === etape);
      if (noeud) rangeesDuNoeud = noeud.participants ?? [];
      avanceEtapeCascade(get, undefined, volontaire);
    }
    banc.reprendreTout();
    expect(tours, `le nœud s’est clos (${cas}, ${etat()})`).toBeLessThan(20);
    expect([get().pendingCascade, get().suspendedCascades], `le slot est libre, la pile vide (${cas}, ${etat()})`).toEqual([null, []]);
  };
  /** L'effet du nœud est joué : la branche du Test ou du choix, l'État du volontaire, le verdict de contagion. */
  const brancheJouee = (ouvreur: string) => {
    if (ouvreur === 'volontaires') return get().party[0]!.conditions.some((c) => c.id === 'extenue');
    // LDB 20 l.10-14
    if (ouvreur === 'contagion') return rangeesDuNoeud.length > 0 && rangeesDuNoeud.every((r) => r.result) && ((get().party[0]!.diseases ?? []).length > 0) === rangeesDuNoeud.some((r) => !r.result!.success);
    return !!get().flags.branche;
  };

  for (const graine of [7, 2]) for (const { ouvreur, etape, flow } of OUVREURS) it(`${ouvreur}, graine ${graine}, 30 km : le nœud passe avant le dénouement du jour, une journée comptée, la halte après`, () => {
    const cas = `${ouvreur}, graine ${graine}`;
    const passages = rencontreQuiOuvre(flow);
    partir(30, graine);
    expect(passages.n, `prémisse (${cas}) : le pilote a joué l’applier de la Rencontre`).toBe(1);
    jouerLeNoeud(cas, etape, []);
    expect(brancheJouee(ouvreur), `l’effet du nœud est joué (${cas})`).toBe(true);
    expect(passages.n, `la Rencontre n’est pas rejouée (${cas})`).toBe(1);
    expect(jours(), `une journée comptée (${cas})`).toBe(1);
    expect(get().pendingRest, `la halte s’ouvre après la clôture (${cas})`).toBeTruthy();
  });

  /** Le dénouement « arrivée », que le témoin sans nœud fixe : plan clos au lieu d'arrivée, sans halte. */
  const arrivee = () => [get().travelPlan, positionDuGroupe(get())?.lieu, get().pendingRest, get().scene?.id, get().journal.slice(-1)[0]];
  const ARRIVEE = [null, 'pb', null, 'lieu-a-scene', entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('pb'), nom: 'B' } })];
  it('témoin sans nœud, 12 km : le jour de la Rencontre finit sur l’arrivée', () => {
    const passages = rencontreQuiOuvre(null);
    partir(12, 7);
    banc.reprendreTout();
    expect(passages.n, 'prémisse : le pilote a joué l’applier de la Rencontre').toBe(1);
    expect([get().pendingCascade, get().suspendedCascades], 'le jour s’est dénoué').toEqual([null, []]);
    expect(arrivee()).toEqual(ARRIVEE);
  });
  for (const { ouvreur, etape, flow } of OUVREURS) it(`${ouvreur}, 12 km : le nœud passe avant l’arrivée, puis le voyage arrive comme le témoin`, () => {
    const passages = rencontreQuiOuvre(flow);
    partir(12, 7);
    expect(passages.n, `prémisse (${ouvreur}) : le pilote a joué l’applier de la Rencontre`).toBe(1);
    jouerLeNoeud(ouvreur, etape, ['etapeFinDEtape']);
    expect(brancheJouee(ouvreur), `l’effet du nœud est joué (${ouvreur})`).toBe(true);
    expect(passages.n, `la Rencontre n’est pas rejouée (${ouvreur})`).toBe(1);
    expect(arrivee(), `le même dénouement que le témoin (${ouvreur})`).toEqual(ARRIVEE);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — la rangée de Rencontre porte sa `consequence` (Flow de scène), jouée par
// `rencontresDeVoyage.ts › TABLES.appliers.rencontreDeVoyage` après l'événement du jour. EDOC 054 l.46, l.53
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre d’Étape porteuse d’une conséquence : jouée sous la journée (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const MALADIE = 'fievre-du-gue';
  const survie: Consequence = {
    kind: 'test', test: { skill: { id: 'survie-en-exterieur' }, difficulty: 'accessible' },
    reussite: { kind: 'sequence', etapes: [] },
    echec: { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'extenue' }, value: 1 }] } },
  };
  const exposition: Consequence = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'exposeDisease', disease: { id: MALADIE } }] } };
  /** Les trois tables de Rencontre, au d6, ne portent qu'une rangée : celle de la conséquence `consequence`. */
  function livreAConsequence(consequence: Consequence): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-des-rencontres', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'Le gué', consequence });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Rencontres au gué', abbr: 'TEST', langue: 'VF', folder: null }],
      'maladies.json': [...fond['maladies.json'] ?? [], {
        id: MALADIE, type: 'maladies', label: 'Fièvre du gué', desc: 'Une fièvre.', source, contractDifficulty: 'intermediaire',
        incubation: { dice: { n: 1, sides: 10 }, unite: 'days' }, duration: { dice: { n: 1, sides: 10 }, unite: 'days' }, symptoms: [],
      }],
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('gue-positif')] : c === 'fortuites' ? [rangee('gue-fortuit')] : [rangee('gue-dangereux')])),
    });
  }
  /** Les États Exténué de chaque héros juste avant la Rencontre, relevés au seam des tables ; `n` : passages de l'applier. */
  const releve = { n: 0, extenue: {} as Record<string, number> };
  const releverAvantLaRencontre = () => {
    releve.n = 0; releve.extenue = {};
    const jeu = garanti(tablesDuJeu().appliers.rencontreDeVoyage, 'rencontreDeVoyage', 'applier');
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, rencontreDeVoyage: (g, s, step, h, sctx) => {
      releve.n++;
      for (const m of g().party) releve.extenue[m.id] = stacks(m, 'extenue');
      return jeu(g, s, step, h, sctx);
    } } });
  };
  const groupe = (): Combatant[] => [
    hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
    hero({ id: 'b', label: 'Bert', items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
    hero({ id: 'c', label: 'Cora', items: [ration('rc')] }),
  ];
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}:${p.participants[p.cursor]?.kind}` : '-'} test=${testOuvert(s)?.actorId ?? '-'} pile=[${s.suspendedCascades.map((c) => c.purpose)}] jours=${jours()} halte=${!!s.pendingRest}`; };
  const partir = (consequence: Consequence, orders?: { cadence: 'commande' }) => {
    banc.recomposer(livreAConsequence(consequence));
    releverAvantLaRencontre();
    seedBattleRng(7);
    setup(map({ km: 30, perilDie: 0 }), groupe());
    get().partirEnVoyage('r1', 'pied', orders);
    for (let i = 0; i < 40 && releve.n === 0; i++) avanceEtapeCascade(get);
    expect(releve.n, `prémisse : la Rencontre est tirée (${etat()})`).toBe(1);
  };
  /** Le Test de Survie de la conséquence tient le jour : posé, Accessible, le jour fini en pile, ni halte ni journée. */
  const leTestTientLeJour = () => {
    const pt = garanti(testOuvert(get()), 'r1', `Test de la conséquence (${etat()})`);
    expect([pt.difficulty, pt.rollLabel], `le Test de la conséquence (${etat()})`).toEqual(['accessible', testSkillLabel({ skill: { id: 'survie-en-exterieur' } }, get().catalogue)]);
    expect(get().suspendedCascades.map((c) => c.purpose), `le jour attend en pile (${etat()})`).toEqual(['travelDay']);
    expect([jours(), get().pendingRest], `ni journée ni halte sous le Test (${etat()})`).toEqual([0, null]);
  };
  const resoudreLeTest = (d100: number) => {
    get().jetLancer('cascade', idDuTest(get()));
    setDesFixes(true);
    try { get().jetImposerLeResultat('cascade', d100, idDuTest(get())); } finally { resetDesFixes(); }
    get().jetValider('cascade');
    for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(get);
    banc.reprendreTout();
  };
  const extenues = () => Object.fromEntries(get().party.map((m) => [m.id, stacks(m, 'extenue')]));
  const plus = (n: number) => Object.fromEntries(Object.entries(releve.extenue).map(([id, v]) => [id, v + n]));
  const laHalteSOuvre = () => {
    expect([get().pendingCascade, get().suspendedCascades], `le slot est libre, la pile vide (${etat()})`).toEqual([null, []]);
    expect(jours(), `une journée comptée (${etat()})`).toBe(1);
    expect(get().pendingRest, `la halte s’ouvre une fois la conséquence résolue (${etat()})`).toBeTruthy();
  };

  describe('cadence rapide', () => {
    beforeEach(() => { setCadence('rapide'); allumerLesEtapes(); });
    afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); });
    for (const [issue, d100, n] of [['échec', 96, 1], ['réussite', 5, 0]] as const) it(`Test de Survie, ${issue} : ${n} Exténué à chaque héros du groupe, puis la halte`, () => {
      partir(survie);
      leTestTientLeJour();
      resoudreLeTest(d100);
      expect(extenues(), `Exténué de chaque héros (${issue})`).toEqual(plus(n));
      laHalteSOuvre();
    });
    it('exposition à une maladie : chaque héros a son Test de contraction', () => {
      partir(exposition);
      const p = garanti(get().pendingCascade, 'r1', `contagion (${etat()})`);
      const contagion = p.participants[p.cursor];
      expect(contagion.kind, `la contagion tient le slot (${etat()})`).toBe('maladieDeFinDeCombat');
      expect((contagion.participants ?? []).map((r) => r.id), 'une rangée de contraction par héros').toEqual(['a', 'b', 'c']);
      let rangees: readonly BatchParticipant[] = [];
      for (let i = 0; i < 40 && get().pendingCascade; i++) {
        const noeud = get().pendingCascade?.participants.find((st) => st.kind === 'maladieDeFinDeCombat');
        if (noeud) rangees = noeud.participants ?? [];
        avanceEtapeCascade(get);
      }
      banc.reprendreTout();
      for (const m of get().party) {
        const r = garanti(rangees.find((x) => x.id === m.id)?.result, m.id, 'contraction');
        expect((m.diseases ?? []).some((d) => d.id === MALADIE), `${m.label} contracte la maladie ssi son Test échoue`).toBe(!r.success);
      }
      laHalteSOuvre();
    });
  });

  it('cadence manuelle, Test de Survie échoué : le jour parqué puis repris jusqu’à la halte', () => {
    setCadence('manuel');
    allumerLesEtapes();
    try {
      partir(survie);
      leTestTientLeJour();
      resoudreLeTest(96);
      expect(extenues()).toEqual(plus(1));
      laHalteSOuvre();
    } finally { retablirLaPartie('voyage-etapes'); }
  });

  it('sous ordres (cadence commande), Test de Survie échoué : le Test arrête le jour, la halte s’ouvre une fois résolu', () => {
    allumerLesEtapes();
    try {
      partir(survie, { cadence: 'commande' });
      leTestTientLeJour();
      resoudreLeTest(96);
      expect(extenues()).toEqual(plus(1));
      laHalteSOuvre();
    } finally { retablirLaPartie('voyage-etapes'); }
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Très mauvais temps » : la Rencontre pose le modificateur du PROCHAIN jet de Météo (op du groupe
// `meteoDuProchainJet`), servi une fois à la Météo de l'Étape suivante, perdu avec le trajet. EDOC 054 l.51
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Très mauvais temps » : +40 au prochain jet de Météo (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const orage: Consequence = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'meteoDuProchainJet', mod: 40 }] } };
  /** Chaque saison tire au d100 Beau temps (1-60), Pluie (61-90), puis Blizzard, ouvert en haut ; chaque table de Rencontre
   *  au d6 : l'orage (1-3, la conséquence), le calme (4-6, sans conséquence). */
  function livreDeLOrage(): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-de-l-orage', page: 1 };
    const rangees = (cat: string): RangeeDEtape[] => [
      { min: 1, max: 3, id: `orage-${cat}`, label: 'L’orage', consequence: orage },
      { min: 4, max: 6, id: `calme-${cat}`, label: 'Le calme' },
    ];
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Le livre de l’orage', abbr: 'TEST', langue: 'VF', folder: null }],
      'weather.json': {
        ...fond['weather.json'],
        saisons: saisonsDuCalendrierDeFixture([
          { min: 1, max: 60, temps: { id: 'beau' } }, { min: 61, max: 90, temps: { id: 'pluie' } }, { min: 91, max: null, temps: { id: 'blizzard' } },
        ], { n: 1, sides: 100 }),
        conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau' })),
        physicalTestChars: [],
      },
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? rangees('positif') : c === 'fortuites' ? rangees('fortuit') : rangees('dangereux'))),
    });
  }
  /** Les Météos jouées, relevées au seam des tables : le `mod` déclaré, la rangée et le total lus ; et le modificateur
   *  que le plan porte encore à la sortie de l'applier. Les Rencontres tirées, par rangée. */
  const meteos: { mod: number; id: string; die: number; reste?: { mod: number } }[] = [];
  const rencontres: string[] = [];
  const releverLesMeteos = () => {
    meteos.length = 0;
    rencontres.length = 0;
    const meteo = garanti(tablesDuJeu().appliers['etape-meteo'], 'etape-meteo', 'applier');
    const rencontre = garanti(tablesDuJeu().appliers.rencontreDeVoyage, 'rencontreDeVoyage', 'applier');
    avecLesTables({ appliers: { ...tablesDuJeu().appliers, 'etape-meteo': (g, s, step, h, sctx) => {
      const out = meteo(g, s, step, h, sctx);
      meteos.push({ mod: step.table!.mod ?? 0, id: step.table!.result!.id, die: step.table!.result!.die, reste: g().travelPlan?.prochaineMeteo });
      return out;
    }, rencontreDeVoyage: (g, s, step, h, sctx) => {
      rencontres.push(step.table!.result!.id);
      return rencontre(g, s, step, h, sctx);
    } } });
  };
  /** Le geste du joueur : la Météo au naturel 70 ; chaque poste à Test échoue (100), d'où une Rencontre dangereuse, tout
   *  autre Test réussit (1) ; la Rencontre de l'Étape `n` (1 d'abord) au dé que `rencontre(n)` dit. */
  const poser = (rencontre: (n: number) => number): PoseDe => (etape, rangee) =>
    etape.kind === 'etape-meteo' ? 70 : etape.kind === 'rencontreDeVoyage' ? rencontre(meteos.length)
      : etape.kind === 'etapePosteEnBande' || etape.kind === 'etapePoste' ? 100 : rangee || etape.target != null ? 1 : undefined;
  const groupe = (): Combatant[] => [hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra'), ration('rb'), ration('rc')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] })];
  /** Joue le trajet jusqu'à `fin` : chaque étape au geste `pose`, chaque halte dormie. */
  const jouer = (pose: PoseDe, fin: () => boolean) => {
    for (let i = 0; i < 400 && !fin(); i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, pose);
      else if (get().pendingRest) get().fenetreValider('repos');
      else banc.reprendreTout();
    }
  };
  const partir = (km: number, carte: WorldMap = map({ km, perilDie: 0 })) => {
    banc.recomposer(livreDeLOrage());
    releverLesMeteos();
    seedBattleRng(7);
    setup(carte, groupe());
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
  };
  beforeEach(() => { allumerLesEtapes(); setDesFixes(true); });
  afterEach(() => { retablirLaPartie('voyage-etapes'); resetDesFixes(); });

  it('la Météo de l’Étape suivante se tire à +40 : le naturel 70 lit la dernière rangée, ouverte (110), puis l’Étape d’après revient à +0', () => {
    partir(200);
    jouer(poser((n) => (n === 1 ? 1 : 4)), () => meteos.length >= 3);
    expect(rencontres.slice(0, 2), 'prémisse : l’orage à la première Étape, le calme à la deuxième').toEqual(['orage-dangereux', 'calme-dangereux']);
    expect(meteos.map(({ mod, id, die }) => ({ mod, id, die })), 'Météo des trois premières Étapes').toEqual([
      { mod: 0, id: 'pluie', die: 70 },
      { mod: 40, id: 'blizzard', die: 110 },
      { mod: 0, id: 'pluie', die: 70 },
    ]);
    expect(meteos.map((m) => m.reste), 'le modificateur est servi une fois : effacé par la Météo qui le lit').toEqual([undefined, undefined, undefined]);
  });

  it('le modificateur s’ajoute au décalage de la région de la route : −20 puis +20, borné à la table (EDOC 052 l.17, EDOC 054 l.51)', () => {
    partir(200, {
      ...map({ km: 200, perilDie: 0, region: { id: regionDeTest('sud') } }),
      regions: [{ id: regionDeTest('sud'), label: 'Sud', decalageMeteo: -20, provenanceDuDecalage: { maison: 'fixture' } }],
    });
    jouer(poser((n) => (n === 1 ? 1 : 4)), () => meteos.length >= 3);
    expect(meteos.map(({ mod, id, die }) => ({ mod, id, die })), 'Météo des trois premières Étapes').toEqual([
      { mod: -20, id: 'beau', die: 50 },
      { mod: 20, id: 'pluie', die: 90 },
      { mod: -20, id: 'beau', die: 50 },
    ]);
  });

  it('le temps prévu tombe à l’Étape prévue, quel que soit le dé posé alors, et s’arrête à la saison (ISS 12 l.33-35)', () => {
    partir(200);
    const auxPrevues = (naturel: number): PoseDe => (etape, rangee) => (etape.kind === 'meteoPrevue' ? naturel : poser(() => 4)(etape, rangee));
    jouer(poser(() => 4), () => meteos.length >= 1 && !get().pendingCascade);
    const ouvertes = get().travelPlan!.etapesOuvertes!;
    banc.setState({ gameTime: get().gameTime - 20 * 24 * 60 });
    expect(prevoirLaMeteo(get, set, 400, get().party[0])).toBe(true);
    jouer(auxPrevues(95), () => !get().pendingCascade);
    const prevues = get().travelPlan!.meteosPrevues!;
    expect([Object.keys(prevues).map(Number)[0], new Set(Object.values(prevues).map((p) => p.roll))]).toEqual([ouvertes, new Set([95])]);
    expect(get().journal.filter((e) => e.sorte === 'revelation')).toHaveLength(Object.keys(prevues).length);
    expect(prevoirLaMeteo(get, set, 400, get().party[0])).toBe(true);
    jouer(auxPrevues(10), () => !get().pendingCascade);
    expect(get().travelPlan!.meteosPrevues, 'un temps prévu ne se retire pas').toEqual(prevues);
    const deja = meteos.length;
    jouer(poser(() => 4), () => meteos.length > deja);
    expect(meteos[deja].id).toBe('blizzard');
  });

  it('la prévision ne passe ni ses jours, ni la saison, ni un trajet sans route (ISS 12 l.35)', () => {
    partir(200);
    jouer(poser(() => 4), () => meteos.length >= 1 && !get().pendingCascade);
    const compter = (jours: number, gameTime: number) => {
      const avant = { travelPlan: get().travelPlan, gameTime: get().gameTime };
      banc.setState({ gameTime });
      prevoirLaMeteo(get, set, jours, get().party[0]);
      jouer((etape) => (etape.kind === 'meteoPrevue' ? 50 : undefined), () => !get().pendingCascade);
      const n = Object.keys(get().travelPlan!.meteosPrevues ?? {}).length;
      banc.setState(avant);
      return n;
    };
    const jour = 24 * 60, ici = get().gameTime - 20 * jour;
    const saison = (minute: number) => saisonDuProfil(minute, get().catalogue['profils-de-voyage.json']![0], () => false, get().catalogue).id;
    let veille = ici;
    while (saison(veille + jour) === saison(ici)) veille += jour;
    const tout = compter(400, ici);
    expect(tout).toBeGreaterThan(1);
    expect(compter(1, ici)).toBeLessThan(tout);
    expect(compter(400, veille)).toBeLessThan(tout);
    banc.setState({ travelPlan: null });
    expect(prevoirLaMeteo(get, set, 3, get().party[0])).toBe(false);
  });

  it('un trajet qui arrive emporte le modificateur : le trajet suivant tire sa première Météo à +0', () => {
    partir(12);
    jouer(poser(() => 1), () => get().travelPlan === null);
    expect([meteos.map((m) => m.mod), rencontres], 'le trajet d’une Étape, sa Rencontre d’orage tirée').toEqual([[0], ['orage-dangereux']]);
    expect(positionDuGroupe(get())?.lieu, 'le groupe est arrivé').toBe('pb');
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    jouer(poser(() => 4), () => meteos.length >= 2);
    expect(meteos.map((m) => m.mod)).toEqual([0, 0]);
  });

  it('hors d’un trajet terrestre, l’op est refusée et ne pose rien (N3)', () => {
    banc.recomposer(livreDeLOrage());
    setup(map({ km: 200, perilDie: 0 }), groupe());
    const op = { op: 'meteoDuProchainJet', mod: 40 } as const;
    expect(refusDOpDuMonde(get(), op), 'au lieu, sans trajet').toEqual({ motif: 'horsDuTrajet' });
    jouerFlowEntier(runFlow(get, set, orage, 'L’orage'));
    expect(get().travelPlan, 'aucun trajet n’est créé').toBeNull();
    get().partirEnVoyage('r1', 'pied');
    expect(refusDOpDuMonde(get(), op), 'en route : l’op se joue').toBeNull();
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4005 — « Temps libre » : chaque héros choisit une Activité de voyage supplémentaire (op du groupe
// `activiteDeVoyageSupplementaire`), tenue en une bande et soldée par son bilan avant la fin d'Étape. EDOC 054 l.16
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('Rencontre « Temps libre » : une Activité de voyage supplémentaire par héros (#4005)', () => {
  type Consequence = NonNullable<RangeeDEtape['consequence']>;
  const tempsLibre: Consequence = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'activiteDeVoyageSupplementaire' }] } };
  /** Chaque saison tire au d100 Beau temps (1-60), puis Pluie, à la Météo `pluie` dès 1 ; chaque table de Rencontre au d6
   *  ne porte qu'une rangée, le Temps libre. */
  function livreDuTempsLibre(pluie = false): Catalogue {
    const fond = get().catalogue;
    const source = { book: 'livre-du-temps-libre', page: 1 };
    const rangee = (id: string): RangeeDEtape => ({ min: 1, max: 6, id, label: 'Le temps libre', consequence: tempsLibre });
    return catalogueDeTest({
      ...bibliothequeDe(fond), regles: fond.composition.regles,
      'books.json': [...fond['books.json'], { id: source.book, type: 'books', label: 'Le livre du temps libre', abbr: 'TEST', langue: 'VF', folder: null }],
      'weather.json': {
        ...fond['weather.json'],
        saisons: saisonsDuCalendrierDeFixture([
          ...(pluie ? [] : [{ min: 1, max: 60, temps: { id: 'beau' as const } }]), { min: pluie ? 1 : 61, max: null, temps: { id: 'pluie' as const } },
        ], { n: 1, sides: 100 }),
        conditions: fond['weather.json'].conditions.map(({ id }) => ({ id, label: `Météo ${id}`, icon: 'meteo/beau', ...(id === 'pluie' ? { temperature: TEMPS_DE_TEST[0].temperature } : {}) })),
        temperatures: [...fond['weather.json'].temperatures, ...TEMPERATURES_DE_TEST],
        physicalTestChars: [],
      },
      ...LIVRE_DES_PROFILS,
      'tables.json': avecLesTablesDEtape(fond['tables.json'], { n: 1, sides: 6 }, (c) => (c === 'positives' ? [rangee('libre-positif')] : c === 'fortuites' ? [rangee('libre-fortuit')] : [rangee('libre-dangereux')])),
    });
  }
  type Applier = NonNullable<ReturnType<typeof tablesDuJeu>['appliers'][string]>;
  /** Les étapes de l'Étape appliquées, dans l'ordre : genre, porteur, rangées et le poste de leur meta (Activité, puis
   *  Compétence pratiquée), clé choisie. */
  const jouees: { kind: string; actorId?: string; rangees?: [string, string][]; chosen?: string }[] = [];
  const GENRES = ['etapePosteEnBande', 'etapePoste', 'etapeBilan', 'etapePosteCamp', 'rencontreDeVoyage', 'choixDActiviteSupplementaire', 'etapeBilanSupplementaire', 'etapeFinDEtape', 'etapeExposition'];
  const relever = () => {
    jouees.length = 0;
    const jeu = tablesDuJeu().appliers;
    const espion = (kind: string): Applier => (g, s, step, h, sctx) => {
      jouees.push({
        kind: step.kind, ...(step.actorId ? { actorId: step.actorId } : {}), ...(step.chosen ? { chosen: step.chosen } : {}),
        ...(step.participants ? { rangees: step.participants.map((r): [string, string] => [r.id, [r.meta?.activityId, r.meta?.freeSkillId].filter((x) => x !== undefined).join(':')]) } : {}),
      });
      return garanti(jeu[kind], kind, 'applier')(g, s, step, h, sctx);
    };
    avecLesTables({ appliers: { ...jeu, ...tableTotale(GENRES, (kind) => espion(kind)) } });
  };
  /** Les options offertes au choix de chaque héros, relevées au geste, et son Exténué à cet instant. */
  const offertes: Record<string, { cles: string[]; extenue: number }> = {};
  const choisir = (cles: Record<string, string>): ChoisitCle => (etape) => {
    if (etape.kind === 'etapePosteCamp') { const cle = cles[`camp-${etape.actorId}`]; return etape.options?.some((o) => o.key === cle) ? cle : 'renoncer'; }
    if (etape.kind !== 'choixDActiviteSupplementaire' || !etape.actorId) return undefined;
    const heros = garanti(get().party.find((h) => h.id === etape.actorId), etape.actorId, 'héros du choix');
    offertes[etape.actorId] = { cles: (etape.options ?? []).map((o) => o.key), extenue: stacks(heros, 'extenue') };
    return garanti(cles[etape.actorId], etape.actorId, 'clé choisie');
  };
  /** Les Activités de voyage que l'Exténué de l'Étape ferme, lues sur leur donnée. EDOC 053 l.50 */
  const fermeesParLExtenue = () => activitiesFor('voyage', get().catalogue).filter((d) => d.fermeeParLEtat?.id === 'extenue').map((d) => d.id);
  const jouer = (fin: () => boolean, choix?: ChoisitCle, pose?: PoseDe) => {
    for (let i = 0; i < 300 && !fin(); i++) {
      if (get().pendingCascade) avanceEtapeCascade(get, pose, choix);
      else banc.reprendreTout();
    }
  };
  const finDuJour = () => !!get().pendingRest || !get().travelPlan;
  const choixAuSlot = () => { const p = get().pendingCascade; const st = p?.participants[p.cursor]; return st?.kind === 'choixDActiviteSupplementaire' ? st : undefined; };
  /** Un trajet d'une Étape : 30 km, la halte du soir la laisse ouverte ; 12 km, l'arrivée du soir la clôt. EDOC 048 l.9 */
  const partir = (groupe: Combatant[], orders?: { cadence: 'commande' | 'jourParJour' }, pluie = false, km = 30) => {
    for (const k of Object.keys(offertes)) delete offertes[k];
    banc.recomposer(livreDuTempsLibre(pluie));
    relever();
    seedBattleRng(7);
    setup(map({ km, perilDie: 0 }), groupe);
    get().partirEnVoyage('r1', 'pied', orders);
  };

  describe('chaque héros choisit ou renonce, sa bande et son bilan passent avant les Expositions de fin d’Étape', () => {
    const groupe = (): Combatant[] => [
      hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
      hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'approvisionnement' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
      hero({ id: 'c', label: 'Cora', travelRole: { activityId: 'approvisionnement' }, items: [ration('rc')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
    ];
    /** Sous la Pluie, chaque dé du jet tombe à 70 : chaque Test d'Activité et d'Exposition échoue. */
    const desA70 = () => { const des = vi.spyOn(battleRng(), 'int').mockImplementation((_min, max) => Math.min(max, 70)); onTestFinished(() => des.mockRestore()); };
    const CADENCES = [
      ['rapide', () => setCadence('rapide'), undefined],
      ['manuelle', () => setCadence('manuel'), { cadence: 'jourParJour' }],
      ['sous ordres', () => setCadence('manuel'), { cadence: 'commande' }],
    ] as const;
    beforeEach(() => { reglerLaPartie('voyage-attraper-froid', true); allumerLesEtapes(); });
    afterEach(() => { setCadence('manuel'); retablirLaPartie('voyage-etapes'); retablirLaPartie('voyage-attraper-froid'); });
    for (const [nom, poserLaCadence, orders] of CADENCES) it(`cadence ${nom} : le choix s’ouvre sans défaut, puis la bande supplémentaire, son bilan, la fin d’Étape à l’arrivée`, () => {
      poserLaCadence();
      partir(groupe(), orders, true, 12);
      desA70();
      jouer(() => !!choixAuSlot() || finDuJour());
      const choix = garanti(choixAuSlot(), 'r1', `le choix du premier héros tient le slot (${nom})`);
      expect([choix.actorId, choix.defaultChoice, jouees.some((j) => j.kind === 'choixDActiviteSupplementaire')], `aucun défaut pris d’office (${nom})`).toEqual(['a', undefined, false]);
      jouer(finDuJour, choisir({ a: 'plein-air', b: 'renoncer', c: 'approvisionnement' }));
      const apres = jouees.slice(jouees.findIndex((j) => j.kind === 'rencontreDeVoyage'));
      expect(apres.map(({ kind, actorId, rangees, chosen }) => [kind, actorId ?? rangees ?? null, chosen ?? null]), `la suite de la Rencontre (${nom})`).toEqual([
        ['rencontreDeVoyage', null, null],
        ['choixDActiviteSupplementaire', 'a', 'plein-air'],
        ['choixDActiviteSupplementaire', 'b', 'renoncer'],
        ['choixDActiviteSupplementaire', 'c', 'approvisionnement'],
        ['etapePosteEnBande', [['a', 'plein-air'], ['c', 'approvisionnement']], null],
        ['etapeBilanSupplementaire', null, null],
        ['etapeFinDEtape', null, null],
        ['etapeExposition', [['a', ''], ['b', ''], ['c', '']], null],
      ]);
      expect(jouees.filter((j) => j.kind === 'rencontreDeVoyage'), `une seule Rencontre à l’Étape (${nom}) ; EDOC 054 l.58`).toHaveLength(1);
      expect(positionDuGroupe(get())?.lieu, `le trajet arrive (${nom})`).toBe('pb');
    });
  });

  describe('cadence manuelle, dés posés', () => {
    beforeEach(() => { allumerLesEtapes(); setDesFixes(true); });
    afterEach(() => { retablirLaPartie('voyage-etapes'); resetDesFixes(); });
    /** Beau temps, la Rencontre au 1, chaque rangée au dé que `rangs` lui donne (5 sinon). */
    const poser = (rangs: Record<string, number>): PoseDe => (etape, rangee) =>
      etape.kind === 'etape-meteo' || etape.kind === 'rencontreDeVoyage' ? 1 : rangee ? rangs[rangee.id] ?? 5 : etape.target != null ? 5 : undefined;

    it('Récupérer exclue pour l’Exténué de l’Étape, levé par le camp ou toujours là ; Pratiquer une Compétence offre ses Compétences', () => {
      const cora = hero({ id: 'c', label: 'Cora', travelRole: { activityId: 'approvisionnement' }, items: [ration('rc')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] });
      poserLEtat(cora, 'extenue', 1, catalogueDuProcessus());
      partir([
        hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'plein-air' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 5 } as any] }),
        hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'monter-camp' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any, { id: 'pistage', advances: 10 } as any] }),
        cora,
      ], { cadence: 'jourParJour' });
      jouer(finDuJour, choisir({ 'camp-b': 'extenue:a', a: 'renoncer', b: 'pratiquer-competence:pistage', c: 'renoncer' }), poser({ a: 100 }));
      const fermees = fermeesParLExtenue();
      expect(fermees.length, 'prémisse : une Activité de voyage se ferme à l’Exténué').toBeGreaterThan(0);
      expect(offertes.a.extenue, 'prémisse : le camp a levé l’Exténué de Plein air raté').toBe(0);
      expect(fermees.filter((id) => offertes.a.cles.includes(id)), 'levé par le camp pendant l’Étape : exclue').toEqual([]);
      expect(fermees.filter((id) => offertes.c.cles.includes(id)), 'Exténué au choix : exclue').toEqual([]);
      expect(fermees.filter((id) => offertes.b.cles.includes(id)), 'sans Exténué de l’Étape : offerte').toEqual(fermees);
      const pratiquer = offertes.b.cles.filter((k) => k.startsWith('pratiquer-competence'));
      expect(pratiquer, 'une option par Compétence, keyée par ids').toContain('pratiquer-competence:pistage');
      expect(pratiquer.every((k) => k.startsWith('pratiquer-competence:')), 'jamais l’Activité sans sa Compétence').toBe(true);
      const bande = garanti(jouees.filter((j) => j.kind === 'etapePosteEnBande')[1], 'r1', 'bande supplémentaire');
      expect(bande.rangees, 'Bert pratique sa Compétence').toEqual([['b', 'pratiquer-competence:pistage']]);
    });

    for (const [choix, attendues] of [['renoncer', ['a', 'b']], ['plein-air', []]] as const) it(`Activité supplémentaire « ${choix} » sous la Pluie : les Expositions de fin d’Étape le lisent ; EDOC 052 l.41, EDOC 053 l.15`, () => {
      reglerLaPartie('voyage-attraper-froid', true);
      onTestFinished(() => retablirLaPartie('voyage-attraper-froid'));
      partir([
        hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'approvisionnement' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
        hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'approvisionnement' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
      ], { cadence: 'jourParJour' }, true, 12);
      jouer(finDuJour, choisir({ a: choix, b: 'renoncer' }), poser({}));
      expect(jouees.some((j) => j.kind === 'etapeFinDEtape'), 'prémisse : la fin d’Étape est jouée').toBe(true);
      expect(jouees.filter((j) => j.kind === 'etapeExposition').flatMap((j) => j.rangees?.map(([id]) => id) ?? []), 'un Plein air supplémentaire réussi dispense le groupe').toEqual(attendues);
    });

    it('la chaîne de camp du bilan supplémentaire s’ouvre au camp neuf : le camp de la première bande ne se rejoue pas', () => {
      partir([
        hero({ id: 'a', label: 'Anna', travelRole: { activityId: 'monter-camp' }, items: [ration('ra')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
        hero({ id: 'b', label: 'Bert', travelRole: { activityId: 'approvisionnement' }, items: [ration('rb')], skills: [{ id: 'survie-en-exterieur', advances: 40 } as any] }),
      ], { cadence: 'jourParJour' });
      jouer(finDuJour, choisir({ a: 'renoncer', b: 'monter-camp' }), poser({}));
      const camps = jouees.filter((j) => j.kind === 'etapePosteCamp');
      expect(camps.map((j) => [j.actorId, j.chosen]), 'Anna renonce à ses DR, Bert campe à l’Activité supplémentaire et renonce aux siens').toEqual([['a', 'renoncer'], ['b', 'renoncer']]);
      expect(jouees.findIndex((j) => j.kind === 'etapePosteCamp' && j.actorId === 'b'), 'le camp de Bert suit le bilan supplémentaire')
        .toBeGreaterThan(jouees.findIndex((j) => j.kind === 'etapeBilanSupplementaire'));
    });
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #3935 — la route de terre se joue sous les ordres du trajet (`TravelPlan.orders`, `traverseeCommandee`).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('#3935 — la route de terre se joue sous les ordres du trajet', () => {
  /** Quatre héros, chacun tient un poste à Test. */
  const quatrePostes = (): Combatant[] => ([
    ['h1', 'Hilda', 'plein-air', 'survie-en-exterieur'],
    ['h2', 'Gunther', 'approvisionnement', 'survie-en-exterieur'],
    ['h3', 'Elsa', 'recueillir-informations', 'ragot'],
    ['h4', 'Bruno', 'rester-aux-aguets', 'perception'],
  ] as const).map(([id, label, activityId, skill]) => hero({ id, label, travelRole: { activityId }, items: [ration(`${id}-r`)], skills: [{ id: skill, advances: 20 } as any] }));
  const traceDe = (label: string) => get().journal.filter((e) => e.sorte === 'jet' && e.camp.nom === label);
  /** Route à péripétie d'attaque (au d8) dont l'embuscade est configurée. */
  const routeAEmbuscade = () => map({ km: 30, perilDie: 8, ambush: { scene: { id: 'lieu-a-scene' }, encounter: 'enc-test' } });
  /** Draine la cascade de nuit ; s'arrête sur celle du jour suivant si elle s'ouvre. */
  const dormir = () => {
    get().fenetreValider('repos');
    for (let i = 0; i < 40 && get().pendingCascade && get().pendingCascade!.purpose !== 'travelDay'; i++) avanceEtapeCascade(get);
  };

  it('sous ordres, quatre postes tenus : du départ à la halte sans arrêt, chaque Test au journal', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    setup(map({ km: 30, perilDie: 0 }), quatrePostes());
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(get().travelPlan!.orders, 'le plan de terre porte les ordres du départ').toEqual({ cadence: 'commande' });
    expect(get().pendingCascade, 'aucune fenêtre ne s’ouvre dans la journée').toBeNull();
    expect(get().pendingRest, 'la journée va à la halte').toBeTruthy();
    for (const label of ['Hilda', 'Gunther', 'Elsa', 'Bruno']) expect(traceDe(label).length, `le Test de poste de ${label} laisse sa ligne`).toBeGreaterThanOrEqual(1);
  });

  it('jour par jour (défaut du départ), la même journée s’arrête sur la bande des postes', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    setup(map({ km: 30, perilDie: 0 }), quatrePostes());
    get().partirEnVoyage('r1', 'pied');
    expect(get().travelPlan!.orders, 'le plan de terre porte les ordres par défaut').toEqual(DEFAULT_VOYAGE_ORDERS);
    passerLaMeteo();
    const pc = get().pendingCascade!;
    expect(pc.purpose).toBe('travelDay');
    expect(pc.participants[pc.cursor].kind).toBe('etapePosteEnBande');
    expect(pc.participants[pc.cursor].participants!.every((r) => r.result == null), 'aucune rangée roulée').toBe(true);
  });

  it('sous ordres, le Test d’une péripétie tient le jour comme toute conséquence de Rencontre, puis le jour va au bout', () => {
    seedBattleRng(2);
    setup(map({ km: 12, perilDie: 8 }), [hero({ items: [ration('r1')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any, { id: 'perception', advances: 20 } as any] })]);
    poserLesTablesDuVoyage(PERIPETIE_EREINTANTE);
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    const pc = garanti(get().pendingCascade, 'r1', 'Test de la péripétie');
    const test = pc.participants[pc.cursor];
    expect(test, 'le Test de Survie de la péripétie (LDB 51 l.215)').toMatchObject({ kind: 'testDeScene', stake: { key: { kind: 'route-peripetie-survie' } } });
    expect(draineEtJoueLeTest().test?.skill, 'le Test se joue sous le jour').toBe('survie-en-exterieur');
    expect(positionDuGroupe(get())?.lieu).toBe('pb');
  });

  for (const [nom, peripetie, skill] of [['éreintant', PERIPETIE_EREINTANTE, 'survie-en-exterieur'], ['attaqués', PERIPETIE_ATTAQUE, 'perception']] as const) {
    it(`péripétie ${nom} : le Test de ${skill} passe par la porte des participants, sans étape de choix (LDB 51 l.215-221)`, () => {
      seedBattleRng(2);
      const membre = (id: string, advances: number) => hero({ id, label: id, skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances }, { id: 'perception', characteristic: 'initiative', advances }] });
      setup(map({ perilDie: 8 }), [membre('faible', 0), membre('fort', 60)]);
      poserLesTablesDuVoyage(peripetie);
      get().partirEnVoyage('r1', 'pied');
      const genres: string[] = [];
      for (let i = 0; i < 40 && get().pendingCascade; i++) {
        const pc = get().pendingCascade!;
        genres.push(pc.participants[pc.cursor].kind);
        if (pc.participants[pc.cursor].kind === 'testDeScene') break;
        avanceEtapeCascade(get);
      }
      expect(genres[genres.length - 1], 'le Test de la péripétie tient la cascade').toBe('testDeScene');
      expect(genres.some((k) => /choix|AuChoix|testeur/i.test(k)), 'aucune étape de choix dédiée').toBe(false);
      expect(testOuvert(get())?.sujet.skill?.id).toBe(skill);
      expect(testOuvert(get())?.actorId, 'le plus fort proposé').toBe('fort');
      get().jetRegler('cascade', 'participants', ['faible'], idDuTest(get()));
      expect(testOuvert(get())?.actorId, 'le joueur désigne par la porte').toBe('faible');
    });
  }

  it('une péripétie qui ouvre un combat arrête le jour par l’interruption de terre', () => {
    seedBattleRng(326);
    setup(routeAEmbuscade(), [hero({ skills: [{ id: 'perception', advances: 20 } as any] })]);
    poserLesTablesDuVoyage(PERIPETIE_ATTAQUE);
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    drainCascade();
    expect(get().pendingCascade).toBeNull();
    expect(get().travelPlan!.interrupted).toBe(true);
    expect(get().travelRecap!.then?.kind).toBe('ambush');
    expect(get().pendingRest, 'interrompu : aucune halte').toBeFalsy();
    expect(get().battle, 'le combat attend l’acquittement du récit').toBeNull();
  });

  it('à terre, les ordres donnés à la première fenêtre sont ceux du premier jour (#4173)', () => {
    seedBattleRng(1);
    setup(map({ km: 60, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] })]);
    allumerLesEtapes();
    banc.setState({ party: get().party.map((h) => ({ ...h, travelRole: { activityId: 'approvisionnement' } })) });
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    expect(get().pendingCascade, 'chemin : le premier jour attend').toMatchObject({ purpose: 'travelDay' });
    get().fixerLaCadence('commande');
    expect(get().pendingCascade?.purpose, 'le premier jour ne rouvre aucune fenêtre').not.toBe('travelDay');
    expect(get().travelPlan!.log!.length).toBeGreaterThan(0);
  });

  it('fixerLaCadence en route : jour par jour → commandée, les jours suivants se jouent sans arrêt jusqu’à l’arrivée', () => {
    seedBattleRng(1);
    setup(map({ km: 60, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] })]);
    allumerLesEtapes();
    banc.setState({ party: get().party.map((h) => ({ ...h, travelRole: { activityId: 'approvisionnement' } })) });
    get().partirEnVoyage('r1', 'pied', { cadence: 'jourParJour' });
    expect(get().pendingCascade?.purpose, 'jour 1 : la journée ouvre ses fenêtres').toBe('travelDay');
    drainCascade();
    expect(get().pendingRest).toBeTruthy();
    get().fixerLaCadence('commande');
    dormir();
    expect([get().pendingCascade, get().pendingRest, positionDuGroupe(get())?.lieu], 'aucune fenêtre du matin à l’arrivée').toEqual([null, null, 'pb']);
  });

  it('fixerLaCadence en route : commandée → jour par jour, le jour suivant s’arrête', () => {
    seedBattleRng(1);
    setup(map({ km: 60, perilDie: 0 }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] })]);
    allumerLesEtapes();
    banc.setState({ party: get().party.map((h) => ({ ...h, travelRole: { activityId: 'approvisionnement' } })) });
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(get().pendingCascade, 'jour 1 : aucune fenêtre').toBeNull();
    expect(get().pendingRest).toBeTruthy();
    get().fixerLaCadence('jourParJour');
    dormir();
    expect(get().pendingCascade?.purpose, 'jour 2 : la journée ouvre ses fenêtres').toBe('travelDay');
    expect(get().travelPlan!.log!.length).toBe(1);
  });

  it('sous ordres, l’allure forcée d’un conducteur joueur se joue d’office, chaque km au journal', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero({ id: 'h', skills: [{ id: 'conduite-d-attelage', advances: 40 } as any] });
    setup({ ...map({ km: 20, perilDie: 0 }), routes: [{ ...map().routes[0], km: 20, modes: ['diligence', 'pied'], perilDie: 0 }] }, [h]);
    verserEnBourse(get, set, 'h', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'commande' });
    expect(get().pendingCascade, 'aucune fenêtre ne s’ouvre dans la journée').toBeNull();
    const kms = traceDe('Hilda');
    expect(kms.length, 'prémisse : des km au pas de course').toBeGreaterThan(0);
    expect(new Set(kms.map((e) => (e.sorte === 'jet' && 'teste' in e.camp.sujet ? e.camp.sujet.teste.skill?.id : undefined))), 'chaque km joué laisse la trace de son Test de Conduite d’attelage').toEqual(new Set(['conduite-d-attelage']));
  });

  /** Chaque moyen de terre, sous ordres puis sans cadence déclarée : en selle, transport payant, attelage conduit. */
  const monture = (uid: string, ownerId: string): Possession => ({ uid, ownerId, nature: 'bete', ref: { id: 'cheval-de-monte' }, location: { kind: 'avec-son-proprietaire' }, items: [] } as Possession);
  it.each([
    { moyen: 'en selle', mode: 'monture', opts: { allure: 'trot' }, montures: true },
    { moyen: 'transport payant', mode: 'diligence', opts: {}, montures: false },
    { moyen: 'attelage conduit au galop', mode: 'diligence', opts: { allure: 'galop' }, montures: false },
  ] as const)('$moyen : sous ordres, aucune fenêtre ; sans cadence déclarée, jour par jour, la journée ouvre la sienne', ({ mode, opts, montures }) => {
    for (const cadence of ['commande', undefined] as const) {
      reglerLaPartie('voyage-allures', true);
      allumerLesEtapes();
      seedBattleRng(1);
      setup(map({ km: 30, modes: ['pied', 'diligence'] }), [
        hero({ id: 'h1', label: 'Hilda', travelRole: { activityId: 'approvisionnement' }, items: [ration('a'), ration('b')], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any, { id: 'conduite-d-attelage', advances: 40 } as any, { id: 'equitation', advances: 20 } as any] }),
        hero({ id: 'h2', label: 'Bruno', travelRole: { activityId: 'rester-aux-aguets' }, items: [ration('c'), ration('d')], skills: [{ id: 'perception', advances: 20 } as any] }),
      ]);
      if (montures) banc.setState({ possessions: [monture('m1', 'h1'), monture('m2', 'h2')] });
      verserEnBourse(get, set, 'h1', { gold: 500, silver: 0, brass: 0 });
      get().partirEnVoyage('r1', mode, { ...opts, ...(cadence ? { cadence } : {}) });
      if (cadence) {
        expect(get().pendingCascade, 'sous ordres : aucune fenêtre').toBeNull();
        expect(positionDuGroupe(get())?.lieu, 'la route va au bout sans arrêt').toBe('pb');
      } else {
        expect(get().travelPlan?.mode, 'le trajet part par ce moyen').toBe(mode);
        expect(get().pendingCascade?.purpose, 'jour par jour : la journée ouvre sa fenêtre').toBe('travelDay');
      }
    }
  });

  it('hors mode local, un jour de terre aux ordres commandés reste jour par jour', () => {
    allumerLesEtapes();
    seedBattleRng(1);
    setup(map({ km: 30, perilDie: 0 }), quatrePostes());
    banc.setState({ net: { ...get().net, mode: 'hote' } });
    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(get().travelPlan!.orders).toEqual({ cadence: 'commande' });
    expect(get().pendingCascade?.purpose, 'la journée ouvre ses fenêtres').toBe('travelDay');
  });

  it('le pilote du jour (`jouerLaJournee`) : commandé, la bande et le Test qui la suit se jouent d’office au journal ; sinon il s’arrête sur la bande', () => {
    for (const commandee of [false, true]) {
      const a = hero({ id: 'a', label: 'Anna', skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 5 } as any] });
      const b = hero({ id: 'b', label: 'Bert', skills: [{ id: 'survie-en-exterieur', characteristic: 'intelligence', advances: 5 } as any] });
      banc.setState({ party: [a, b], pendingCascade: null, journal: [] });
      const bande = bandStep({ stake: { authored: 'Le Test.' }, id: 'stage-postes', kind: 'etapePosteEnBande', label: t('step.stagePostes') }, [a, b].map((h) => ({
        id: h.id, teste: { skill: { id: 'survie-en-exterieur' } }, label: testSkillLabel({ skill: { id: 'survie-en-exterieur' } }, get().catalogue), interactive: true, result: null, difficulty: 'intermediaire' as const,
        ...rollStep({ actor: h, test: { skill: { id: 'survie-en-exterieur' } }, difficulty: 'intermediaire' }),
      })))!;
      const peril = monoStep({ id: 'peril-survie', kind: 'etapePoste', actor: a, label: t('step.stagePostes'), difficulty: 'accessible',
        stake: stakeRef('voyage', 'route-peripetie-survie', undefined, get().catalogue), ligne: { test: { skill: { id: 'survie-en-exterieur' } } } })!;
      banc.setState({ travelPlan: commandee ? { orders: { cadence: 'commande' } } as never : null });
      jouerLaJournee(get, set, [bande, peril], { title: fixtureText('Jour'), purpose: 'travelDay' }, true);
      const pc = get().pendingCascade;
      if (!commandee) {
        expect(pc?.participants[pc.cursor].kind, 'jour par jour : arrêt sur la bande').toBe('etapePosteEnBande');
        continue;
      }
      expect(pc, 'commandé : la journée va au bout').toBeNull();
      for (const label of ['Anna', 'Bert']) expect(traceDe(label).length, `la rangée de ${label} laisse sa ligne`).toBeGreaterThanOrEqual(1);
      expect(traceDe('Anna').length, 'le Test qui suit laisse aussi la sienne').toBe(2);
    }
  });
});
