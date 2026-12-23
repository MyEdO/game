import { idsDeTest } from '../engine/idsDeTest.testkit';
import { acheterAuMarche } from './cargaison.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { describe, it, expect, beforeEach } from 'vitest';
import { t } from '../i18n';
import { jouerLaSemaine } from './semaineEnMer.testkit';
import { emptyScene } from './monde/scene';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLeCalendrierDeFixture } from '../engine/profilsDeVoyageDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { seedBattleRng } from './battleRng';
import { buildSeaPlan } from './seaVoyageFlow';
import { encEmbarquable, encLibreNominale } from './carriers';
import { cargoOverload } from '../engine/seaVoyage';
import { seaActivityBlocked } from './seaActivities';
import { devisDAchatEnPort } from './portFlow';
import { activityById } from '../engine/activities';
import { activityStakeRef } from '../data';
import { toBrass, PA_PER_CO } from '../engine/money';
import { entreeDeFait, faitDArgent } from '../engine/faits';
import { campOf } from '../engine/relations';
import { partyMoneyTotal, creditBourse, debitBourse } from './bourseFlow';
import { bourseOf } from '../engine/bourse';
import type { WorldMap } from './worldMap';
import type { Combatant } from '../engine/types';
import { avanceEtapeCascade, cascadeDeTest, TESTE_DE_TEST } from './cascade.testkit';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { fixtureText } from '../i18n/fixtureText';
import type { CascadeStep } from './pendings';
import { texteRedige } from '../hote/journal.testkit';
import { humanizeRefus } from './codex/refus';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { escaleEnVue } from './escaleEnVue';
import { escale } from '../hote/escale';
import { zonesDeLEcran } from '../hote/ecran';
import { fenetreADessiner } from '../hote/gestes';
import { projeter, PROJECTION_SANS_BORNE } from '../hote/projection';
import type { Element, Entite } from '../hote/elements';
import { moralDeTest } from '../engine/moralDeTest.testkit';

let banc: Banc;
// La saison du jour de mer se lit au calendrier de fixture : l'époque y tombe au printemps.
beforeEach(() => {
  banc = ouvrirLeBanc();
  banc.recomposer(avecLeCalendrierDeFixture(banc.getState().catalogue));
});

/** Remet la Bourse d'un héros à un montant EXACT (test) — vide puis crédite (SOCLE POSSESSIONS #531). */
function fund(id: string, m: { gold: number; silver: number; brass: number }): void {
  const h = get().party.find((x) => x.id === id)!;
  debitBourse(get, set, id, bourseOf(h), { motif: 'perte' });
  creditBourse(get, set, id, m);
}

/**
 * FINITION du chantier naval (reliquats 7a/7b) — les consommateurs joueur :
 *  #28 Température câblée (Exposition + eau), #27 Forcer le rythme (+M + Épuisement),
 *  #30 écran Port (commerce d'escale), #29 Activités en mer (semaine de 8 jours).
 */
const get = () => banc.getState();
const set: Banc['setState'] = (e) => banc.setState(e);

const seaMap: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' }, port: { taille: 4, richesse: 4, production: ['bois-mer'], surplus: { 'produits-de-luxe-mer': 1 } } },
    { id: lieuDeTest('B'), label: 'Marienburg', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 4, richesse: 5, production: ['commerce-mer'], demande: { 'bois-mer': 1 }, cosmopolite: true } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

function freshState() {
  seedBattleRng(7);
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    battle: null,
    worldMap: seaMap,
    ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }),
    travelPlan: null,
    travelRecap: null,
    pendingRest: null,
    pendingSeaActivities: null,
    port: null,
    gameTime: 8 * 60,
    lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), escale: 'A' },
    journal: [],
  } as never);
  creditBourse(get, set, get().party[0].id, { gold: 5000, silver: 0, brass: 0 }); // bourse du groupe (SOCLE POSSESSIONS #531)
}

/** Déroule la journée maritime jusqu'à une SUSPENSION (halte, Activités en mer) — la journée est
 *  UNE cascade `purpose:'travelDay'` (#275 Ronde 2 cran 3) : chaque étape est soit MONO
 *  (Forcer le rythme/Prière) soit À PARTICIPANTS (batch, Tests d'équipage MDG
 *  ch.14 — `jetLancer('cascadeEnBande')` par contributeur). Garde-fou 40 pas (crises/événements possibles).
 *  `await tick()` reprend le jeton de reprise (`programmer`, 0 ms) d'un applier surfacé isolément
 *  (Ouragan/Prière — `seaVoyageFlow.ts`), comme un vrai clic UI l'espacerait. */
const tick = async (): Promise<void> => { banc.avancer(0); };

async function runOneSeaDay(vues: CascadeStep[] = []): Promise<string[]> {
  const kinds: string[] = [];
  for (let i = 0; i < 40 && get().pendingCascade && !get().pendingRest && !get().pendingSeaActivities; i++) {
    const casc = get().pendingCascade!;
    const cur = casc.participants[casc.cursor];
    if (cur) { kinds.push(cur.kind); vues.push(cur); }
    avanceEtapeCascade(get);
    await tick();
  }
  return kinds;
}

/** Déroule la cascade des Activités en mer (#273 Étape 2, `purpose:'seaActivities'`) + un éventuel
 *  Commerce d'opportunité SÉQUENCÉ (Test étendu, #273 Étape 1) — jusqu'à la halte de nuit
 *  (`pendingRest`). Garde-fou 40 pas. */
async function runSeaActivities() {
  for (let i = 0; i < 40; i++) {
    if (get().pendingRest) break;
    const casc = get().pendingCascade;
    const ext = get().pendingExtendedTest;
    // La fenêtre `extended` d'abord : son étape hôte n'est prête que quand elle a rendu sa donnée (#1765).
    if (ext) {
      const cur = ext.rounds[ext.rounds.length - 1];
      if (!cur.result) get().jetLancer('testEtendu', cur.id);
      get().jetValider('testEtendu');
      await tick();
      continue;
    }
    if (casc) {
      avanceEtapeCascade(get);
      await tick();
      continue;
    }
    break;
  }
}

describe('#27 Forcer le rythme (MDG 13 l.95-107)', () => {
  beforeEach(freshState);

  it('buildSeaPlan({pace}) porte le bonus de M demandé sur l’état naval', () => {
    const plan = buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0], { pace: 1 })!;
    expect(plan.sea!.forcePace).toBe(1);
    const plain = buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])!;
    expect(plain.sea!.forcePace).toBeUndefined();
  });

  it('une journée à rythme forcé → Test de Voile puis Test d’Épuisement Complexe de qui a forcé (MDG 13 l.111)', async () => {
    seedBattleRng(1); // jour 1 navigable (ni Encalminé ni Affaler) → la Voile/le rythme se joue
    // Voile est une Compétence Avancée (LDB 09 l.30) : un PJ formé tente le Test du rythme forcé.
    const [marin, ...reste] = get().party;
    set({ party: [{ ...marin, skills: [...marin.skills, { id: 'voile', characteristic: 'agilite', advances: 10 }] }, ...reste] } as never);
    get().partirEnVoyage('r1', 'mer', { seaPace: 1, cadence: 'jourParJour' });
    const vues: CascadeStep[] = [];
    const kinds = await runOneSeaDay(vues);
    expect(vues.filter((st) => st.kind === 'mer-forcer-le-rythme')).toHaveLength(1);
    expect(kinds.indexOf('mer-epuisement')).toBeGreaterThan(kinds.indexOf('mer-forcer-le-rythme'));
    const bande = vues.find((st) => st.kind === 'mer-epuisement')!;
    expect(bande.participants!.find((r) => r.id === marin.id)?.difficulty, 'qui a forcé teste en Complexe').toBe('complexe');
  });

  it('la bande d’Épuisement à deux rangées, l’une ratée : exactement le fait de +1 Exténué de qui l’a ratée (MDG 13 l.111)', () => {
    // Qui rate n'est pas Surchargé : ni la bourse du groupe (`party[0]`) ni objet porté. LDB 61 l.33
    const [, sansCharge, tient] = get().party;
    const rate = { ...sansCharge!, items: [] };
    set({ party: get().party.map((h) => (h.id === rate.id ? rate : h)) } as never);
    const rangee = (h: Combatant, reussi: boolean) => ({ difficulty: 'complexe' as const, teste: TESTE_DE_TEST, id: h.id, interactive: true, label: 'Résistance', base: 40, target: 40,
      result: reussi ? { roll: 10, target: 40, sl: drFixe(3), success: verdictFixe(true) } : { roll: 99, target: 40, sl: drFixe(-5), success: verdictFixe(false) } });
    set({ pendingCascade: cascadeDeTest([{ id: 'bande-ep', kind: 'mer-epuisement', label: fixtureText('Épuisement'), aggregate: 'none', participants: [rangee(rate!, false), rangee(tient!, true)] }]) });
    const avant = get().journal.length;
    get().jetValider('cascade');
    expect(get().pendingCascade).toBeNull();
    expect(get().journal.slice(avant).filter((e) => e.sorte === 'fait')).toMatchObject([{ sorte: 'fait', fait: { genre: 'etat', cible: rate!.id, id: 'extenue', valeur: 1 } }]);
  });

  it('personne qui puisse tenter la Voile (LDB 09 l.30) : refus NOMMÉ au recap, aucune étape forcée, aucun impliqué donc aucun Épuisement', async () => {
    seedBattleRng(1);
    // Aucun prétiré n'a d'Augmentation en Voile : le rythme demandé ne peut pas être tenté.
    expect(get().party.some((h) => h.skills.some((sk) => sk.id === 'voile' && (sk.advances ?? 0) > 0))).toBe(false);
    get().partirEnVoyage('r1', 'mer', { seaPace: 1, cadence: 'jourParJour' });
    const kinds = await runOneSeaDay();
    const refus = get().travelPlan!.log!.slice(-1)[0]!.lines.flatMap((l) => (l.entree.sorte === 'refus' ? [l.entree.raison] : []));
    expect(refus.map((r) => humanizeRefus(r))).toEqual(['Personne dans le groupe ne peut tenter le Test de Voile (Cogue).']);
    expect(kinds).not.toContain('mer-forcer-le-rythme');
    expect(kinds).not.toContain('mer-epuisement');
  });
});

describe('#28 Température en mer (MDG 13 l.203-225) — câblée au jour', () => {
  beforeEach(freshState);

  it('la journée en mer consomme de l’eau selon la bande de Température (tonneaux suivis)', async () => {
    seedBattleRng(3);
    set({ vessel: { ...get().vessel!, waterLitres: 500 } });
    get().partirEnVoyage('r1', 'mer');
    await runOneSeaDay();
    // Une journée entière est passée : l'eau a été consommée (crew × litres de la bande).
    const reste = get().vessel!.waterLitres!;
    expect(reste).toBeLessThan(500);
    expect(get().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'chargement')).toEqual([
      expect.objectContaining({ source: { libelle: t('sv.sourceEauBue') }, fait: expect.objectContaining({ contenu: 'eauDouce', cible: get().vessel!.uid, valeur: reste - 500, total: reste }) }),
    ]);
  });
});

describe('#29 Activités en mer (MDG 15 l.266-306)', () => {
  beforeEach(freshState);

  it('la semaine de 8 jours ouvre la modale d’Activités (déclencheur hebdomadaire)', async () => {
    seedBattleRng(3);
    const plan = buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])!;
    // On amorce au 7ᵉ jour révolu : la journée suivante franchit la 8ᵉ → pendingSeaActivities.
    set({ travelPlan: { ...plan, kmDone: 40, sea: { ...plan.sea!, daysAtSea: 7 } } });
    get().reprendreLeVoyage();
    await runOneSeaDay();
    // Soit la modale d'Activités s'ouvre (8ᵉ jour), soit l'arrivée/halte (selon les milles) — mais
    // sur 550 milles à ~40 milles restants elle ne peut pas arriver : la modale doit s'ouvrir.
    expect(get().pendingSeaActivities).toBeTruthy();
  });

  it('la semaine validée — Cartographie réussie → la Carte marine de la route sur le héros, valant ses DR en CO (MDG 15 l.290)', async () => {
    seedBattleRng(3);
    const heroes = get().party;
    // Un cartographe hors pair : Métier (Cartographe) à 90.
    (heroes[0] as Combatant).skills = [{ id: 'metier', spec: 'cartographe', advances: 60 } as never];
    (heroes[0] as Combatant).characteristics = { ...heroes[0].characteristics, dexterite: 40 };
    const plan = buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])!;
    set({ party: [...heroes], travelPlan: plan, pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } });
    // Seam de jet (#273 Étape 2) : Cartographie est une étape de CASCADE influençable —
    // La validation de la semaine ouvre `pendingCascade`, à dérouler (`runSeaActivities`).
    jouerLaSemaine(get, { [heroes[0].id]: { activityId: 'cartographie' } });
    let jet: { success: boolean; sl: number } | undefined;
    const desabonner = banc.subscribe((etat) => {
      const etape = etat.pendingCascade?.participants.find((p) => p.meta?.activityId === 'cartographie' && p.result);
      jet = etape?.result ?? jet;
    });
    await runSeaActivities();
    desabonner();
    const owner = get().party[0];
    const chart = (owner.items ?? []).find((it) => it.trappingId === 'carte-marine');
    expect(jet?.success, 'prémisse : la Cartographie réussit').toBe(true);
    expect([chart?.spec, chart?.valeurDeMarche]).toEqual(['r1', { gold: Math.max(0, jet!.sl), silver: 0, brass: 0 }]);
    expect(get().pendingRest).toBeTruthy(); // la halte de nuit suit la confirmation
    expect(get().pendingSeaActivities).toBeNull();
  });

  it('Entraînement d’équipage est BLOQUÉ (équipage PNJ abstrait, MDG 14 l.39)', () => {
    const def = activityById('entrainement-equipage')!;
    expect(seaActivityBlocked(get(), def)).toEqual({ motif: 'aucunMarinAEntrainer' });
  });

  it('Commerce d’opportunité sans Enc libre : l’Activité se refuse ; Entretien sans navire : refusé', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'plein', cargoId: 'bois-mer', enc: 100000, basePriceGold: 1 }] } });
    expect(seaActivityBlocked(get(), activityById('commerce-opportunite')!)).toEqual({ motif: 'navireSansEncLibre' });
    expect(seaActivityBlocked({ ...get(), vessel: null }, { ...activityById('commerce-opportunite')!, resolver: 'shipMaintenance' })).toEqual({ motif: 'entretienSansNavire' });
  });

  it('Commerce d’opportunité sans mise : le récit du jour le dit, aucun Test étendu, aucune dépense', () => {
    set({ travelPlan: buildSeaPlan(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), seaMap.routes[0])!, pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } });
    const [h] = get().party;
    const avant = toBrass(partyMoneyTotal(get));
    jouerLaSemaine(get, { [h.id]: { activityId: 'commerce-opportunite', investGold: 0 } });
    expect(get().travelPlan?.log?.flatMap((jour) => jour.lines.map((l) => l.entree))).toEqual([{ sorte: 'refus', raison: { motif: 'sansMise', qui: h.label } }]);
    expect(get().pendingExtendedTest).toBeNull();
    expect(toBrass(partyMoneyTotal(get))).toBe(avant);
  });

  it('Cartographie réussie + stashGold → Planque gratuite (MDG 15 l.292, découverte ≤ 50)', async () => {
    seedBattleRng(3);
    const heroes = get().party;
    // Même cartographe hors pair que le test précédent, jet déterministe (roll 73 ≤ cible 99).
    (heroes[0] as Combatant).skills = [{ id: 'metier', spec: 'cartographe', advances: 80 } as never];
    (heroes[0] as Combatant).characteristics = { ...heroes[0].characteristics, dexterite: 60 };
    set({ party: [...heroes], pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } });
    // Planque = DÉBIT solo du cartographe (soloPayer, seaActivities.ts) → SA bourse (freshState : 5000 CO).
    const before = toBrass(bourseOf(get().party[0]));
    jouerLaSemaine(get, { [heroes[0].id]: { activityId: 'cartographie', stashGold: 50 } });
    await runSeaActivities();
    const dep = get().bank.find((b) => b.heroId === heroes[0].id && b.kind === 'planque');
    expect(dep).toBeTruthy();
    expect(dep!.brass).toBe(50 * PA_PER_CO);
    expect(dep!.rate).toBe(50); // seuil de découverte MDG (au lieu de 10, ch.23 l.170)
    expect(toBrass(bourseOf(get().party[0]))).toBe(before - 50 * PA_PER_CO);
    const h = get().party[0];
    const source = { entite: { kind: 'activite', id: 'cartographie' } } as const;
    const planque = { genre: 'depot', cible: h.id, camp: campOf(h), depot: 'planque', montant: 50 * PA_PER_CO, valeur: 1, decouverte: 50 } as const;
    expect(get().journal.slice(-2)).toEqual([entreeDeFait(h, faitDArgent(h, -50 * PA_PER_CO), source), entreeDeFait(h, planque, source)]);
  });

  it('Cartographie sans mise de Planque (stashGold absent) → aucun dépôt créé', async () => {
    seedBattleRng(3);
    const heroes = get().party;
    (heroes[0] as Combatant).skills = [{ id: 'metier', spec: 'cartographe', advances: 80 } as never];
    (heroes[0] as Combatant).characteristics = { ...heroes[0].characteristics, dexterite: 60 };
    set({ party: [...heroes], pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } } });
    jouerLaSemaine(get, { [heroes[0].id]: { activityId: 'cartographie' } });
    await runSeaActivities();
    expect(get().bank.find((b) => b.heroId === heroes[0].id && b.kind === 'planque')).toBeUndefined();
  });

  it('Commerce d’opportunité — Test étendu SÉQUENCÉ (#273 Étape 1, ≤ 3 tentatives, MDG 15 l.274-286)', async () => {
    seedBattleRng(3);
    const heroes = get().party;
    (heroes[0] as Combatant).skills = [{ id: 'marchandage', advances: 40 } as never];
    set({
      party: [...heroes],
      pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } },
    });
    fund(heroes[0].id, { gold: 100, silver: 0, brass: 0 }); // investissement de GROUPE (payFromGroup)
    const before = toBrass(partyMoneyTotal(get));
    jouerLaSemaine(get, { [heroes[0].id]: { activityId: 'commerce-opportunite', investGold: 10 } });
    // La mise est débitée D'OFFICE (avant tout jet).
    expect(toBrass(partyMoneyTotal(get))).toBe(before - 10 * PA_PER_CO);
    expect(get().pendingExtendedTest).toBeTruthy(); // Test étendu ouvert (primitive #273 Étape 1)
    expect(get().pendingExtendedTest!.tentativesMax).toBe(3);
    // L'enjeu est celui de l'Activité, sur l'étape que la fenêtre lit (#1117).
    expect(get().pendingCascade?.participants.find((e) => e.jet === 'testEtendu')?.stake).toEqual(activityStakeRef('commerce-opportunite'));
    await runSeaActivities();
    // La halte suit la clôture du Test étendu (file `opportunityQueue` vidée).
    expect(get().pendingExtendedTest).toBeNull();
    expect(get().pendingRest).toBeTruthy();
    expect(get().pendingSeaActivities).toBeNull();
  });

  it('Commerce d’opportunité : la mise prise à deux bourses, sa moitié rendue à chacune, l’autre à l’échec (MDG 15 l.284)', () => {
    const [a, b] = get().party;
    set({ party: [a, b], pendingSeaActivities: { picks: {}, day: { kmFrom: 0, kmTo: 40, hours: 24, lines: [] } }, journal: [] });
    fund(a.id, { gold: 6, silver: 0, brass: 0 });
    fund(b.id, { gold: 6, silver: 0, brass: 0 });
    jouerLaSemaine(get, { [a.id]: { activityId: 'commerce-opportunite', investGold: 10 } });
    const source = { entite: { kind: 'activite', id: 'commerce-opportunite' } } as const;
    const argent = (h: Combatant, valeur: number) => entreeDeFait(h, faitDArgent(h, valeur), source);
    const mises = get().party.map((h) => 6 * PA_PER_CO - toBrass(bourseOf(h)));
    expect(mises.reduce((n, m) => n + m, 0)).toBe(10 * PA_PER_CO);
    expect(mises.every((m) => m > 0)).toBe(true);
    for (const dr of [2, 2, 1]) {
      const p = get().pendingExtendedTest!;
      const courant = p.rounds[p.rounds.length - 1];
      set({ pendingExtendedTest: { ...p, rounds: [...p.rounds.slice(0, -1), { ...courant, result: { target: 50, roll: 10, sl: drFixe(dr), success: verdictFixe(true) } }] } });
      get().jetValider('testEtendu');
    }
    const rendus = mises.map((m) => Math.floor(m / 2));
    expect(get().journal.filter((e) => e.sorte === 'fait')).toEqual([argent(a, -mises[0]), argent(b, -mises[1]), argent(a, rendus[0]), argent(b, rendus[1])]);
    expect(get().party.map((h) => toBrass(bourseOf(h)))).toEqual(mises.map((m, i) => 6 * PA_PER_CO - m + rendus[i]));
  });
});

/** Draine la CASCADE de vente au port (le choix `vendre` au port, dernier reliquat #275/#274 — Ragot → acheteur
 *  → Marchandage, chacun un `openRoll` séparé enchaîné via `chainStep`/`programmer(…, 0)`, patron
 *  `seaVoyageFlow.ts` `merDesertion`) : un `tick()` par itération reprend le jeton d'une étape
 *  déférée, comme un clic UI l'espacerait. */
async function drainPortSellCascade(): Promise<void> {
  for (let i = 0; i < 30; i++) {
    avanceEtapeCascade(get);
    await tick();
  }
}

describe('#30 Écran Port — commerce maritime (MDG 15 l.309-399)', () => {
  beforeEach(freshState);

  it('ouvrirLePort génère les offres d’achat de l’escale (Production + Surplus)', () => {
    seedBattleRng(2); // d10 non-1 → disponibilités non nulles (le 1 sur le d10 = « aucune », l.327)
    get().ouvrirLePort();
    const st = get().port!;
    expect(st.placeId).toBe('A');
    expect(st.offers.length).toBeGreaterThan(0); // bois (Production) et/ou produits de luxe (Surplus)
  });

  it('l’achat de cargaison débite la bourse et embarque la cargaison  ; la vente la revend (cascade Ragot→acheteur→Marchandage)', async () => {
    seedBattleRng(2);
    get().ouvrirLePort();
    const offer = get().port!.offers[0];
    const before = partyMoneyTotal(get).gold;
    acheterAuMarche(get, 'port', get().vessel!.uid, offer.cargoId, Math.min(10, offer.enc));
    await drainPortSellCascade(); // #266 — l'achat marchande par cascade (openRoll), comme la vente
    const vessel = get().vessel!;
    expect((vessel.cargo ?? []).length).toBe(1);
    expect(partyMoneyTotal(get).gold).toBeLessThanOrEqual(before);
    // Vente dans un autre port : on pose le navire à Marienburg (« commerce ») et on solde le lot.
    set({ vessel: { ...get().vessel!, lastVoyageMilles: 550, escale: lieuDeTest('B') }, port: null, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    get().ouvrirLePort();
    const cargoLen = (get().vessel!.cargo ?? []).length;
    get().fenetreChoisir('port', 'vendre', get().vessel!.cargo![0].uid);
    await drainPortSellCascade();
    // La cascade se termine TOUJOURS (jamais de pendingCascade qui traîne) — vendu, ou refusé (RNG),
    // jamais cassé.
    expect(get().pendingCascade).toBeNull();
    expect((get().vessel!.cargo ?? []).length).toBeLessThanOrEqual(cargoLen);
    expect(get().journal.some((e) => (e.sorte === 'fait' && e.fait.genre === 'chargement' && e.fait.valeur < 0) || /intéressé|Ragot/.test(texteRedige(e)))).toBe(true);
  });

  it('#243 — headroom nominal vs plafond dur de surcharge (Cogue : Contenance 300, dur 450 ; 3 héros Moyens en surnombre, 18 Enc)', () => {
    // MDG 12 l.21-33 : 15 inscrits remplissent l'Équipage 15, les 3 héros embarquent au-delà, 6 Enc chacun.
    set({ vessel: { ...get().vessel!, crew: [{ roleId: 'mousse', count: 15 }], cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 270, basePriceGold: 1 }] } });
    expect(encLibreNominale(get())).toBe(12); // 300 − (270 + 18) (nominal)
    expect(encEmbarquable(get())).toBe(162); // 450 − (270 + 18) (surcharge possible)
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-2', cargoId: 'bois-mer', enc: 420, basePriceGold: 1 }] } });
    expect(encLibreNominale(get())).toBe(0); // au-delà de la Contenance : plus de headroom nominal
    expect(encEmbarquable(get())).toBe(12); // 450 − (420 + 18)
  });

  it('l’escale dit, au navire, combien de recrues il prend sans surcharge, et le marché qu’un achat surcharge la cale (MDG 12 l.21, l.70-75)', () => {
    seedBattleRng(2);
    // 15 inscrits remplissent l'Équipage 15 et les 3 héros en surnombre prennent 18 Enc de cale.
    const cale = (enc: number) => set({ vessel: { ...get().vessel!, crew: [{ roleId: 'mousse', count: 15 }], cargo: [{ uid: 'lot-s', cargoId: 'bois-mer', enc, basePriceGold: 1 }] } });
    const alerte = (elements: readonly Element[]) => elements.some((e) => e.type === 'ligne' && e.id === 'surcharge' && e.ton === 'alerte');
    const navire = () => escale(get()).find((e) => e.id === 'escale/navire')!;
    const achatEnSurcharge = () => {
      const corps = zonesDeLEcran(get(), projeter(get(), 0, 0, PROJECTION_SANS_BORNE), fenetreADessiner(get()), null, null, [])['fenetre.corps'];
      const cartes = corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('offre/'));
      expect(cartes.length).toBeGreaterThan(0);
      return cartes.map((c) => alerte(c.elements));
    };
    get().ouvrirLePort();
    if (get().pendingEtalLot) get().jetValider('etalLot'); // le lot de l'étal tient la main avant le port
    cale(276); // 300 − (276 + 18) : la place d'une recrue de 6, et l'achat de défaut de 6 Enc
    expect(escaleEnVue(get())!.equipage.sansSurcharge).toBe(1);
    expect(alerte(navire().elements)).toBe(false);
    expect(achatEnSurcharge().every((a) => !a)).toBe(true);
    cale(277);
    expect(escaleEnVue(get())!.equipage.sansSurcharge).toBe(0);
    expect(alerte(navire().elements)).toBe(true);
    cale(282); // la Contenance est pleine : l'achat de défaut d'1 Enc la passe
    expect(achatEnSurcharge().every((a) => a), 'un achat au-delà de la Contenance surcharge la cale').toBe(true);
  });

  it('l’escale dit au navire déjà surchargé son palier, même quand ses places d’Équipage libres prennent encore des recrues (MDG 12 l.68-77)', () => {
    seedBattleRng(2);
    // 5 inscrits et les 3 héros laissent 7 places d'Équipage libres, hors cale.
    const cale = (enc: number) => set({ vessel: { ...get().vessel!, crew: [{ roleId: 'mousse', count: 5 }], cargo: [{ uid: 'lot-c', cargoId: 'bois-mer', enc, basePriceGold: 1 }] } });
    const enSurcharge = () => escale(get()).find((e) => e.id === 'escale/navire')!.elements.find((e) => e.type === 'ligne' && e.id === 'cale' && e.ton === 'alerte');
    get().ouvrirLePort();
    if (get().pendingEtalLot) get().jetValider('etalLot');
    cale(300);
    expect(escaleEnVue(get())!.cale.palierId).toBeNull();
    expect(enSurcharge()).toBeUndefined();
    cale(301);
    const vue = escaleEnVue(get())!;
    expect(vue.equipage.sansSurcharge).toBe(7);
    expect(vue.cale).toEqual(cargoOverload(301, 300, 'mer', get().catalogue));
    expect(vue.cale.palierId).not.toBeNull();
    expect(enSurcharge()).toMatchObject({ texte: t('port.overloaded', { pct: vue.cale.ratioPct, label: vue.cale.label, m: vue.cale.mMod, dr: vue.cale.drDeManoeuvre }) });
  });

  it('#243 — l’achat au-delà de la Contenance surcharge (jusqu’à 150 %) et l’avertit ; jamais au-delà du plafond dur', async () => {
    seedBattleRng(2);
    set({ vessel: { ...get().vessel!, crew: [{ roleId: 'mousse', count: 15 }], cargo: [{ uid: 'lot-3', cargoId: 'bois-mer', enc: 290, basePriceGold: 1 }] } });
    fund(get().party[0].id, { gold: 100000, silver: 0, brass: 0 }); // bourse large pour l'achat en surcharge
    get().ouvrirLePort();
    const offer = get().port!.offers[0]; // production/surplus copieux (Taille 4 + Richesse 4 × d10 × 10)
    get().fenetreChoisir('port', 'offre', offer.cargoId);
    const plafond = Math.min(offer.enc, 142); // plafond dur : 450 − (290 + 18 Enc des 3 héros en surnombre des 15 inscrits, MDG 12 l.21-33)
    expect(reglageDuChoixDeFenetre(get(), 'port', 'encombrement').bornes?.max, 'l’Enc se borne au plafond dur').toBe(plafond);
    expect(acheterAuMarche(get, 'port', get().vessel!.uid, offer.cargoId, plafond + 1), 'au-delà du plafond dur').toEqual({ motif: 'choixHorsBornes' });
    acheterAuMarche(get, 'port', get().vessel!.uid, offer.cargoId, plafond);
    await drainPortSellCascade(); // #266 — Marchandage d'achat SURFACÉ (cascade openRoll)
    const charge = (get().vessel!.cargo ?? []).reduce((s, l) => s + l.enc, 0) + 18;
    expect(charge).toBeLessThanOrEqual(450); // jamais au-delà du maximum absolu (150 %)
    expect(charge).toBeGreaterThan(300); // a bien SURchargé (au-delà de la Contenance nominale)
    expect(get().journal, 'achat en zone de surcharge : avertissement').toContainEqual(expect.objectContaining({ sorte: 'donnee', detail: expect.objectContaining({ nature: 'caleSurchargee' }) }));
  });

  it('le bradage de cargaison brade à ¼ du prix de base dans un port « commerce »', () => {
    seedBattleRng(2);
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-4', cargoId: 'bois-mer', enc: 100, basePriceGold: 2 }], escale: lieuDeTest('B') }, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    get().ouvrirLePort();
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('port', 'jeter', 'lot-4');
    expect((get().vessel!.cargo ?? []).length).toBe(0);
    expect(partyMoneyTotal(get).gold).toBeGreaterThan(before); // ¼ × 100 × 2 = 50 CO
  });

  it('Gangs des quais : la perte en attente frappe le premier lot déchargé dans ce port, puis se lève (MDG 15 l.250)', () => {
    seedBattleRng(2);
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-4', cargoId: 'bois-mer', enc: 100, basePriceGold: 2 }, { uid: 'lot-5', cargoId: 'bois-mer', enc: 10, basePriceGold: 2 }], perteAuDechargement: 30, escale: lieuDeTest('B') }, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    get().ouvrirLePort();
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('port', 'jeter', 'lot-4');
    expect(partyMoneyTotal(get).gold - before).toBe(35); // ¼ × (100 − 30) × 2
    expect(get().vessel!.perteAuDechargement).toBeUndefined();
    get().fenetreChoisir('port', 'jeter', 'lot-5');
    expect(partyMoneyTotal(get).gold - before).toBe(35 + 5); // ¼ × 10 × 2 : la perte ne frappe qu'une fois
  });

  it('devis d’achat au port : l’offre absente avant le porteur, puis le porteur qui n’est pas le navire', () => {
    seedBattleRng(2);
    get().ouvrirLePort();
    const { uid } = get().vessel!;
    const [offre] = get().port!.offers;
    expect(devisDAchatEnPort(get(), uid, 'cargaison-absente').refus).toEqual({ motif: 'offreRetiree' });
    expect(devisDAchatEnPort(get(), 'pos-mule', offre.cargoId).refus).toEqual({ motif: 'horsDuNavire' });
    expect(devisDAchatEnPort({ ...get(), vessel: null }, uid, offre.cargoId).refus).toEqual({ motif: 'horsDuNavire' });
  });

  it('l’achat de cargaison au port : seule la cale du navire se négocie, un autre porteur est refusé en le disant', () => {
    seedBattleRng(2);
    set({ possessions: [{ uid: 'pos-mule', ownerId: get().party[0].id, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [] }] });
    get().ouvrirLePort();
    const offer = get().port!.offers[0];
    const before = partyMoneyTotal(get).gold;
    acheterAuMarche(get, 'port', 'pos-mule', offer.cargoId, Math.min(10, offer.enc));
    expect(get().vessel!.cargo ?? []).toEqual([]);
    expect(partyMoneyTotal(get).gold).toBe(before);
    expect(get().refus?.raison).toEqual({ motif: 'horsDuNavire' });
  });

  it('le bradage de cargaison au port : deux lots du même bien, seul le lot désigné quitte la cale, à SON prix', () => {
    seedBattleRng(2);
    const garde = { uid: 'lot-a', cargoId: 'bois-mer', enc: 100, basePriceGold: 2 };
    set({ vessel: { ...get().vessel!, cargo: [garde, { uid: 'lot-b', cargoId: 'bois-mer', enc: 100, basePriceGold: 6 }], escale: lieuDeTest('B') }, ...avecLaPosition(get(), { lieu: lieuDeTest('B') }) });
    get().ouvrirLePort();
    const before = partyMoneyTotal(get).gold;
    get().fenetreChoisir('port', 'jeter', 'lot-b');
    expect(get().vessel!.cargo).toEqual([garde]);
    expect(partyMoneyTotal(get).gold).toBe(before + 150); // ¼ × 100 × 6 CO
  });
});
