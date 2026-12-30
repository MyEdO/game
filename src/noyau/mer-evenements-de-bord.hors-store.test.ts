/** Les événements de bord : leur jour, leur carte et l'infestation de rats. MDG 15 l.15-261 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { capterLesEntrees } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { runSeaDay, continueSeaDayAfterCascade } from './voyageEnMer/journee';
import { SEA_BOARD_EVENT_TABLE } from './voyageEnMer/tirages';
import { seedBattleRng } from './battleRng';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from '../engine/types';
import type { WorldMap } from './worldMap';
import { formatDice } from '../engine/dice';
import type { CascadeStep } from './pendings/cascade';
import { voyageEnVue } from './voyageEnVue';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { imposerLesD100 } from './battleRng.testkit';
import { EMPTY_FLOW } from '../engine/flowCore';
import { tableSpec } from './cascade';
import { MINUTES_PER_DAY } from '../engine/clock';
import { membresHorsDifficulte, avanceEtapeCascade, draineCascade, tomberLesDes } from './cascade.testkit';
import { entreeDeDonnee, entreeDeJalon, entreeDeNarration, type EntreeDuJournal } from '../engine/journal';
import { redigerLEntree } from '../hote/journal';
import { t } from '../i18n';
import { applyOps } from '../engine/ops';
import { seaBoardEventById } from '../engine/seaVoyage';
import { chargerLaSave, lireSave, snapshotSave } from './persistance/save';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { garanti } from '../lib/garanti';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDe } from '../engine/moralDeTest.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import {
  freshState,
  get,
  set,
  banc,
  stepCascade,
  poserLesEvenementsDeBord,
  poserLaRegle,
  permettreLeSuccesDEquipageAZero,
  ouvrirLEtapeEtendue,
  poserLeBancDeMer,
} from '../voyageEnMer.testkit';

poserLeBancDeMer();

/** Le héros `h` sous protection magique de la météo (op `weatherWard`) : aucun Test d'Exposition. */
function abriteDesIntemperies(h: Combatant): Combatant {
  applyOps(h, [{ op: 'weatherWard' }], { auteurId: null, idNeuf: idsDeTest, label: 'Peau de loup d’hiver' });
  return h;
}

describe('Infestation de rats géants — Extermination des nuisibles Complexe (MDG 15 l.144)', () => {
  beforeEach(freshState);

  function driveDayCaptureExtermination(): CascadeStep | undefined {
    let extra: CascadeStep | undefined;
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-extermination') extra ??= cur;
      stepCascade();
    }
    return extra;
  }

  /** L'infestation que pose la rangée de la donnée, par un événement de bord FORCÉ. */
  function infestationDeLaDonnee(): NonNullable<NonNullable<ReturnType<typeof get>['vessel']>['infestation']> {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'infestation-de-rats-geants' } } });
    runSeaDay(get, set);
    return get().vessel!.infestation!;
  }

  it('l’étape d’Extermination ouverte porte le total de l’infestation en cible de Test étendu (MDG 14 l.98)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    set({ vessel: { ...get().vessel!, infestation: { label: 'Rats de fixture', crewTestType: 'extermination-nuisibles', difficulty: 'intermediaire', drCible: 13, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    expect(ouvrirLEtapeEtendue('equipage-extermination')).toEqual({ cible: 13, sorte: 'etendu' });
  });

  it('Complexe (–10) : chaque membre jette l’Extermination Complexe, aucun DR plat sur le total (MDG 14 l.13)', () => {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    set({ vessel: { ...get().vessel!, infestation: { label: 'Infestation de rats géants', crewTestType: 'extermination-nuisibles', difficulty: 'complexe', drCible: 25, progres: 0, chaqueNuit: EMPTY_FLOW } } });
    const st = driveDayCaptureExtermination()!;
    expect(membresHorsDifficulte(st, 'complexe')).toEqual([]);
    expect(st.meta?.aggregateFlatDR).toBeUndefined(); // Moral 75, sans saboteur ni trait
  });

  it('l’événement de bord FORCÉ pose l’infestation de la donnée sur le navire : Complexe, 25 DR', () => {
    const inf = infestationDeLaDonnee();
    expect(inf.difficulty).toBe('complexe');
    expect(inf.drCible).toBe(25);
    expect(inf.progres).toBe(0);
  });

  it('3d10 : un total NON multiple de 3 (ex. 4/7/11) est ATTEIGNABLE — 1d10×3 en interdirait 20/28', () => {
    const infestation = infestationDeLaDonnee();
    freshState();
    const vessel0 = get().vessel!;
    const contenance = entreeDe('vehicles', vessel0.vehicleId, get().catalogue)!.ship!.capacity; // MDG 12 l.72-77
    const seen = new Set<number>();
    for (let seed = 1; seed <= 60; seed++) {
      freshState();
      set({ vessel: { ...vessel0, infestation, cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: contenance, basePriceGold: 1 }] } });
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: plan });
      const before = get().vessel!.cargo!.reduce((n, l) => n + l.enc, 0);
      seedBattleRng(seed);
      continueSeaDayAfterCascade(get, set);
      tomberLesDes(get);
      const after = get().vessel!.cargo!.reduce((n, l) => n + l.enc, 0);
      const spoiled = before - after;
      expect(spoiled).toBeGreaterThanOrEqual(3);
      expect(spoiled).toBeLessThanOrEqual(30);
      seen.add(spoiled);
    }
    expect([...seen].some((v) => v % 3 !== 0)).toBe(true);
  });
});

describe('Infestation — les rats attaquent sur une étape d’Extermination à DR négatif (MDG 15 l.144, l.148)', () => {
  beforeEach(freshState);

  /** La journée de mer RÉELLE sous l'Infestation `ligne` de la donnée (son op appliquée par son Flow) : le d100 de
   *  chaque rangée de l'Extermination POSÉ à `d100(cible)`, la graine 1 posée au moment de ce jet, la
   *  face `face` au dé qui tire le membre du bord assailli. Rend l'état au dé `nombre` d'une attaque, ou à la nuit. */
  function journeeInfestee(ligne: 'infestation-de-rats-geants' | 'infestation-de-rats', d100: (cible: number) => number, face = 1) {
    const ev = seaBoardEventById(ligne, get().catalogue)!;
    jouerFlowEntier(runFlow(get, set, ev.consequence!, ev.label));
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p || p.participants[p.cursor]?.kind === 'nombreDAttaquesSubies') break;
      avanceEtapeCascade(get, (e, rangee) => (e.kind === 'equipage-extermination' && rangee ? (seedBattleRng(1), d100(rangee.target!))
        : e.kind === 'effetDe' && e.de?.spec.n === 1 ? face : undefined));
    }
    return get();
  }

  it('à l’arrivée, les 1d10 heures d’Extermination sont comprises dans la journée de mer', () => {
    const ev = seaBoardEventById('infestation-de-rats', get().catalogue)!;
    jouerFlowEntier(runFlow(get, set, ev.consequence!, ev.label));
    set({ worldMap: { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 1 }] } });
    const depart = get().gameTime;

    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    const etapes = draineCascade(get, 30, (etape, rangee) =>
      etape.kind === 'equipage-extermination' && rangee ? Math.min(10, rangee.target!) : undefined);

    expect(etapes).toContain('equipage-extermination');
    expect(get().travelPlan).toBeNull();
    expect(get().journal).toContainEqual(expect.objectContaining(entreeDeJalon({
      flux: 'voyage', moment: 'arrivee', lieu: { id: carteDeMer.places[1].id, nom: carteDeMer.places[1].label }, eaux: 'mer',
    })));
    expect(get().gameTime - depart).toBe(MINUTES_PER_DAY);
    expect(get().journal.filter((e) => e.sorte === 'de' && e.libelle === t('sv.exterminationDuree')), 'les heures du Round tombent au dé de monde qu’aucune fenêtre ne montre').toEqual([
      { sorte: 'de', nom: null, libelle: t('sv.exterminationDuree'), roll: 5, total: 5, unite: 'h' },
    ]);
  });

  /** Les étapes de dé `nombre` d'attaques subies, en avant-plan comme derrière (`suspendedCascades`). */
  const etapesDAttaques = (s: ReturnType<typeof get>) => [s.pendingCascade, ...s.suspendedCascades]
    .flatMap((c) => c?.participants ?? []).filter((x) => x.kind === 'nombreDAttaquesSubies');

  /** Le dé `nombre` posé à 1 : la série d'une attaque s'ouvre, son d100 d'attaque et de localisation imposés (`des`),
   *  puis le héros perd sa Défense (97). Rend le coup tranché. */
  function uneAttaquePerdue(des: number[]) {
    avanceEtapeCascade(get, () => 1);
    expect(get().serieSubie).toBeTruthy();
    imposerLesD100(...des);
    get().jetLancer('cascade', idDeLaDefense(get()));
    get().jetImposerLeResultat('cascade', 97, idDeLaDefense(get()));
    const coup = defenseEnCours(get())!.result!;
    get().jetValider('cascade');
    return coup;
  }

  it('Extermination à DR négatif : au soir, le dé `nombre` sur le héros tiré, puis la série ; `chaqueNuit` et la nuit la suivent', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }] } });
    const s = journeeInfestee('infestation-de-rats-geants', (cible) => cible + 10);
    expect(s.pendingRest).toBeNull();
    expect(s.vessel!.infestation!.assaillie).toBeUndefined();
    expect(s.pendingCascade).toMatchObject({ purpose: 'sequence' });
    const [etape, ...autres] = etapesDAttaques(s);
    expect(autres).toEqual([]);
    expect(etape).toMatchObject({ actorId: 'soldat-de-test', de: { spec: { n: 1, sides: 10 } } });
    expect(etape.meta!.attaquesSubies![0].assaillant.statblock).toMatchObject({ label: 'Rats géants', char: { 'capacite-de-combat': 35 } });
    avanceEtapeCascade(get, () => 3);
    expect(get().serieSubie).toMatchObject({ cibleId: 'soldat-de-test', restantes: 3 });
    expect(defenseEnCours(get())).toMatchObject({ attackerId: get().serieSubie!.assaillant.id, defenderId: 'soldat-de-test' });
    for (let i = 0; i < 40 && !get().pendingRest; i++) {
      if (!defenseEnCours(get())) { avanceEtapeCascade(get); continue; }
      jouerLaDefense(get);
    }
    const nuit = get();
    expect(nuit.pendingRest).toBeTruthy();
    expect(nuit.travelPlan!.kmDone).toBeGreaterThan(0);
    expect(faitsDe(nuit.journal).filter((f) => f.genre === 'chargement' && f.contenu === 'cargaison')).toEqual([expect.objectContaining({ cible: nuit.vessel!.uid, valeur: nuit.vessel!.cargo![0].enc - 100 })]);
  });

  it('un événement de bord dont la conséquence porte la série : la journée l’attend, puis reprend et va jusqu’à la halte', () => {
    const { entries } = get().catalogue['sea-events.json'].boardEvents;
    const pose = seaBoardEventById('infestation-de-rats', get().catalogue)!.consequence!;
    const [infeste] = pose.kind === 'effet' && pose.effet.type === 'ops' ? pose.effet.ops : [];
    const consequence = garanti(infeste?.op === 'infestation' ? infeste.surDRNegatif : undefined, 'infestation-de-rats', 'assaut des rats');
    poserLesEvenementsDeBord(entries.map((e) => (e.id === 'bonne-humeur' ? { ...e, consequence } : e)));
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'bonne-humeur' } } });
    seedBattleRng(7); // l’occupant du bord tiré est un héros
    runSeaDay(get, set);
    const joues: string[] = [];
    let pendantLaSerie: { heure: number; milles: number } | undefined;
    for (let i = 0; i < 60 && !get().pendingRest; i++) {
      const { gameTime: heure, travelPlan, serieSubie, pendingCascade: p } = get();
      const milles = travelPlan!.sea!.milesToday;
      if (serieSubie) expect({ heure, milles }, 'rien de la journée ne joue pendant la série').toEqual(pendantLaSerie ??= { heure, milles });
      joues.push(serieSubie ? 'serie' : p!.participants[p!.cursor].kind);
      if (defenseEnCours(get())) jouerLaDefense(get);
      else avanceEtapeCascade(get, (e) => (e.kind === 'nombreDAttaquesSubies' ? 2 : e.kind === 'effetDe' && e.de?.spec.n === 1 ? 1 : undefined));
    }
    expect(joues.filter((k) => k === 'nombreDAttaquesSubies')).toHaveLength(1);
    expect(joues.indexOf('serie')).toBeGreaterThan(0);
    expect(joues.lastIndexOf('serie'), 'la Progression suit la série').toBeLessThan(joues.indexOf('equipage-progression'));
    expect([get().serieSubie, get().suspendedCascades]).toEqual([null, []]);
    expect(get().pendingRest).toBeTruthy();
    expect(get().travelPlan!.kmDone).toBeGreaterThan(0);
  });

  it('échec à DR 0, `test-etendu-dr-minimum` désactivée : aucune attaque', () => {
    const s = journeeInfestee('infestation-de-rats', (cible) => cible + 1);
    expect(s.pendingRest).toBeTruthy();
    expect(etapesDAttaques(s)).toEqual([]);
    expect(s.serieSubie).toBeNull();
  });

  it('échec à DR 0, `test-etendu-dr-minimum` activée : l’étape compte −1 DR, les rats attaquent (LDB 12 l.185)', () => {
    poserLaRegle('test-etendu-dr-minimum', true);
    const s = journeeInfestee('infestation-de-rats', (cible) => cible + 1);
    expect(etapesDAttaques(s).map((e) => e.actorId)).toEqual(['soldat-de-test']);
  });

  it('réussite à DR 0, `test-etendu-dr-minimum` activée : l’étape compte +1 DR, aucune attaque (LDB 12 l.185 ; MDG 14 l.13)', () => {
    poserLaRegle('test-etendu-dr-minimum', true);
    permettreLeSuccesDEquipageAZero();
    const s = journeeInfestee('infestation-de-rats', (cible) => cible);
    expect(s.vessel!.infestation!.progres).toBe(1);
    expect(etapesDAttaques(s)).toEqual([]);
  });

  it('rats géants : une touche qui blesse expose à la fièvre du rongeur (MDG 15 l.144)', () => {
    journeeInfestee('infestation-de-rats-geants', (cible) => cible + 10);
    const coup = uneAttaquePerdue([20, 23]);
    expect(coup.hit && (coup.woundsLost ?? 0) > 0).toBe(true);
    const s = get();
    expect(s.serieSubie).toBeNull();
    expect(s.pendingCascade!.participants.filter((x) => x.kind === 'maladieDeFinDeCombat').map((x) => [x.meta?.disease, x.participants!.map((p) => p.id)]))
      .toEqual([['fievre-du-rongeur', ['soldat-de-test']]]);
  });

  it('rats : une touche qui blesse n’expose à aucune maladie (MDG 15 l.148)', () => {
    journeeInfestee('infestation-de-rats', (cible) => cible + 10);
    const coup = uneAttaquePerdue([20, 23]);
    expect(coup.hit && (coup.woundsLost ?? 0) > 0).toBe(true);
    const s = get();
    expect(s.serieSubie).toBeNull();
    expect((s.pendingCascade?.participants ?? []).filter((x) => x.kind === 'maladieDeFinDeCombat')).toEqual([]);
  });

  it('rats (Très petite) contre un héros halfling (Petite) : la ligne « plus petit » +10 est dans leur jet (LDB 85 l.366)', () => {
    set({ party: tousLesHerosDeScenario(idsDeTest).filter((h) => h.id === 'voleur-de-test') });
    expect(get().party[0].size).toBe('petite');
    journeeInfestee('infestation-de-rats', (cible) => cible + 10);
    avanceEtapeCascade(get, () => 1);
    const pd = defenseEnCours(get())!;
    expect(pd.defenderId).toBe('voleur-de-test');
    expect(ligneDe(pd.atkCompo!.difficultyParts, refDeRegle('taille-modificateurs-en-combat'))?.value).toBe(10);
  });

  it('un membre de l’équipage tiré au sort sous l’attaque des rats : le dé `nombre` est porté par le monde, la série vise un Mousse (MDG 15 l.144 ; MDG 14 l.15)', () => {
    const s = journeeInfestee('infestation-de-rats-geants', (cible) => cible + 10, 9);
    const [etape, ...autres] = etapesDAttaques(s);
    expect(autres).toEqual([]);
    expect(etape).toMatchObject({ worldOwner: true, meta: { membreDuBord: { poste: { role: 'mousse' } } } });
    expect(etape.actorId).toBeUndefined();
    expect(draineCascade(get, 40, (e) => (e.kind === 'nombreDAttaquesSubies' ? 1 : undefined))).toContain('nombreDAttaquesSubies');
    expect(get().journal).toContainEqual(expect.objectContaining({
      sorte: 'fait', nom: 'Mousse', source: { libelle: 'Rats géants' }, fait: expect.objectContaining({ genre: 'presence', camp: 'neutre', raison: 'assailli', valeur: 1 }),
    }));
    expect(get().journal.filter((e) => e.sorte === 'sansObjet')).toEqual([]);
  });

  it('le marqueur `assaillie` et `surDRNegatif` traversent une sauvegarde puis un chargement (MDG 15 l.144, l.148)', () => {
    const ev = seaBoardEventById('infestation-de-rats-geants', get().catalogue)!;
    jouerFlowEntier(runFlow(get, set, ev.consequence!, ev.label));
    const { vessel } = get();
    const infestation = vessel!.infestation!;
    set({ vessel: { ...vessel!, infestation: { ...infestation, assaillie: true } } });
    const lu = lireSave(JSON.stringify(snapshotSave(get(), '2026-11-12T00:00:00Z')), null);
    if (typeof lu === 'string') throw new Error(lu);
    const { etat } = chargerLaSave(lu);
    expect(etat.vessel!.infestation!.assaillie).toBe(true);
    expect(etat.vessel!.infestation!.surDRNegatif).toEqual(infestation.surDRNegatif);
  });
});

/** Joue la journée étape par étape JUSQU'À ce que l'étape d'événement de bord soit tirée et validée, et la rend : un
 *  tirage de MONDE que le siège ne fixe pas n'est pas un vrai choix, la journée le passe d'elle-même (#3534). Le
 *  `RecapEvent` du jour vit dans `travelPlan.evenements` tant que le jour n'est pas CLOS (la clôture le déplace dans
 *  `travelPlan.log`, cf. le bloc « Clôture du jour de mer » ci-dessous). */
function evenementDeBordTire(max = 40): CascadeStep {
  const tire = () => get().pendingCascade?.participants.find((s) => s.kind === 'mer-evenement-de-bord' && s.committed);
  for (let i = 0; i < max && get().pendingCascade && !tire(); i++) avanceEtapeCascade(get);
  const etape = tire();
  if (!etape) throw new Error('la journée s’est close sans montrer l’événement de bord tiré');
  return etape;
}

describe('Événement de bord RACONTÉ → carte-parchemin (#371 LOT 4, non couvert avant #383)', () => {
  beforeEach(freshState);

  it('un événement de bord FORCÉ (`forcedEventId` + `runSeaDay`) : sa source, son titre et son texte VERBATIM (`sea-events.json`), le dé de sa table, sans jet', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'calme-plat' } } });
    runSeaDay(get, set);
    const def = seaBoardEventById('calme-plat', get().catalogue)!;
    expect(voyageEnVue(get())!.evenements).toEqual([{
      source: { table: SEA_BOARD_EVENT_TABLE, id: 'calme-plat' }, title: def.label, text: def.desc, de: { n: 1, sides: 100 },
    }]);
  });

  /** CONTRAT (#1426) : l'événement de bord est une ÉTAPE À TABLE du canal de cascade (`mer-evenement-de-bord`, dé de
   *  MONDE) ; le `RecapEvent` naît quand l'étape est DRAINÉE. L'Humeur de Manann décale le dé (MDG 15 l.85). */
  it('un événement de bord TIRÉ sous l’Humeur de Manann : sa source (table, rangée), le dé naturel et le dé effectif, le dé de sa table', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1, jauges: { 'humeur-de-manann': { score: -10 } } }, travelPlan: plan });
    imposerLesD100(70);
    runSeaDay(get, set);
    const etape = evenementDeBordTire();
    expect(etape.worldOwner, 'dé de MONDE : aucun acteur ne le porte').toBe(true);
    const def = seaBoardEventById('navigation-ordinaire', get().catalogue)!;
    expect(voyageEnVue(get())!.evenements, 'servi à l’hôte par le champ du trajet pendant le jour').toEqual([{
      source: { table: SEA_BOARD_EVENT_TABLE, id: 'navigation-ordinaire' }, title: def.label, text: def.desc,
      jet: { naturel: 70, effectif: 60 }, de: { n: 1, sides: 100 },
    }]);
  });

  it('un événement dû ne fixe pas le prochain délai du navire acquis en cours de journée', () => {
    const ancien = { ...get().vessel!, uid: 'navire-initial', daysToEvent: 1 };
    const route = {
      ...carteDeMer.routes[0],
      perils: [{ label: 'Un nouveau navire', chance: 100, effects: [{ type: 'setVessel' as const, navire: { id: 'cogue' } }] }],
    };
    set({ worldMap: { ...carteDeMer, routes: [route] }, vessel: ancien });
    get().partirEnVoyage(route.id, 'mer', { cadence: 'jourParJour' });
    expect(get().vessel!.daysToEvent).toBe(0);
    expect(avanceEtapeCascade(get, () => 1)).toBe('perilDeScene');
    expect(get().vessel!.uid).not.toBe(ancien.uid);
    expect(evenementDeBordTire().table?.result).toBeDefined();
    expect(get().vessel!.daysToEvent).toBeUndefined();
  });

  it('l’étape d’événement de bord tire au `die` de la table en donnée, jamais à un dé recopié (MDG 15 l.133 ; #1667)', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    const { catalogue } = get();
    const document = catalogue['sea-events.json'];
    banc.recomposer(catalogueDeTest({
      ...livreDe(catalogue),
      'sea-events.json': { ...document, boardEvents: { ...document.boardEvents, die: { n: 1, sides: 10 } } },
    }));
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    runSeaDay(get, set);
    const etape = get().pendingCascade!.participants.find((s) => s.kind === 'mer-evenement-de-bord')!;
    expect(formatDice(tableSpec(etape.table!))).toBe('1d10');
  });

  /** L'Humeur de Manann DÉCALE le d100 de l'événement (MDG 15 l.85) : elle est le `mod` de la table
   *  d'étape, versé par `liveTableDecl` au rang du tirage. */
  it('l’Humeur de Manann du navire est le `mod` de la table d’événement de bord', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, jauges: { 'humeur-de-manann': { score: -40 } } } });
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    runSeaDay(get, set);
    const etape = evenementDeBordTire();
    expect(etape.table!.mod).toBe(-40);
    expect(etape.table!.result!.die).toBe(etape.table!.result!.roll - 40); // le dé EFFECTIF est décalé
  });

  /** La FOURCHETTE 48-80 de la table (`sea-events.json`) rend « Navigation ordinaire », rangée narrative
   *  (MDG 15 l.159) — mesurée par la table du jour. */
  it('dé posé à 60 (Humeur neutre) → l’entrée « Navigation ordinaire », et la journée ne raconte aucun incident', () => {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: plan });
    imposerLesD100(60);
    runSeaDay(get, set);
    const tiree = evenementDeBordTire().table!.result!;
    expect(tiree.die).toBe(60);
    expect(tiree.id).toBe('navigation-ordinaire');
    const rangee = seaBoardEventById(tiree.id, get().catalogue)!;
    expect(rangee.consequence).toBeUndefined();
  });

  /** UNE voix par événement, avant sa conséquence (MDG 15 l.133) : l'événement se désigne au journal par sa prose de
   *  donnée, écrit avant ce que sa conséquence écrit, et la rangée validée le GARDE en `outcome`.
   *  MUTATION : l'entrée écrite après `resolveBoardEvent`, ou `dejaDites` omis (`noyau/voyageEnMer/perils.ts`) — rouge. */
  it('l’événement de bord ne s’écrit QU’UNE fois au journal, AVANT sa conséquence, et la rangée validée le GARDE', () => {
    poserLesEvenementsDeBord([{
      id: 'grain-fixture', label: 'Grain (fixture)', min: 1, max: 100, desc: 'Grain (fixture) : le pont ruisselle.',
      consequence: { kind: 'effet', effet: { type: 'journal', desc: 'Les écoutilles sont closes (fixture).' } },
      source: { book: 'mer-des-griffes', page: 131 },
    }]);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ vessel: { ...get().vessel!, daysToEvent: 1 }, travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'grain-fixture' } } });
    const entrees = capterLesEntrees(banc);
    runSeaDay(get, set);
    const etape = evenementDeBordTire();
    const evenement = entreeDeDonnee({ category: 'seaBoardEvents', id: 'grain-fixture' }, { nature: 'prose' });
    expect(entrees.filter((e) => (e.sorte === 'donnee' && e.cible.category === 'seaBoardEvents') || e.sorte === 'narration'))
      .toEqual([evenement, entreeDeNarration(fixtureText('Les écoutilles sont closes (fixture).'))]);
    expect(etape.committed, 'précondition : l’étape a bien été validée').toBe(true);
    expect(etape.outcome?.map((l) => l.entree), 'la pile garde l’événement de l’étape').toEqual([evenement]);
    expect(redigerLEntree(evenement)).toBe('Grain (fixture) : le pont ruisselle.');
  });
});

describe('#1652 — chaque événement lit SES paramètres en donnée (MDG 15 l.131-261)', () => {
  beforeEach(freshState);

  function jourForce(id: string): void {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: id } } });
    runSeaDay(get, set);
  }

  it('Bonne humeur : sa `consequence` fait bouger le Moral (MDG 15 l.166 « Gagnez 2d10 Moral »)', () => {
    const moral = (delta: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'jauge', jauge: { id: 'moral-d-equipage' }, delta }] } });
    expect(seaBoardEventById('bonne-humeur', get().catalogue)?.consequence).toEqual(moral({ sign: 1, dice: { n: 2, sides: 10 } }));
    poserLesEvenementsDeBord(get().catalogue['sea-events.json'].boardEvents.entries.map((e) => (e.id === 'bonne-humeur' ? { ...e, consequence: moral({ sign: 1, dice: { n: 0, sides: 10, plus: 4 } }) } : e)));
    jourForce('bonne-humeur');
    expect(moralDe(get().vessel).score).toBe(75 + 4);
  });
});

describe('l’événement de bord tombe le jour où son compteur arrive à zéro (MDG 15 l.15, l.19)', () => {
  beforeEach(freshState);
  /** Une route assez longue pour qu'aucune arrivée ne coupe la traversée observée. */
  const merLongue: WorldMap = { ...carteDeMer, routes: [{ ...carteDeMer.routes[0], km: 5000 }] };
  /** Appareille sous la graine, avec le délai du navire s’il est déjà connu. */
  const appareiller = (graine: number, daysToEvent?: number, cadence: 'jourParJour' | 'commande' = 'jourParJour') => {
    set({ worldMap: merLongue } as never);
    seedBattleRng(graine);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), merLongue.routes[0], { cadence })!;
    set({ travelPlan: plan, vessel: { ...get().vessel!, daysToEvent } });
    runSeaDay(get, set);
  };
  /** Joue la journée en cours jusqu'à sa halte (Activités hebdo validées en route) ; rend le compteur du soir. */
  const jouerLaJournee = (jour: number) => {
    for (let i = 0; i < 300 && !get().pendingRest; i++) {
      if (get().pendingCascade) avanceEtapeCascade(get);
      else if (get().pendingSeaActivities) get().fenetreValider('activitesEnMer');
      else break;
      banc.reprendreTout();
    }
    expect(get().pendingRest, `prémisse : la journée ${jour} se dénoue sur la halte`).toBeTruthy();
    return get().vessel!.daysToEvent;
  };
  /** Joue `jours` journées de plus (la halte de la veille validée, celle du dernier soir laissée) ; rend les
   *  compteurs du soir. */
  const traverser = (jours: number) => {
    const soirs: (number | undefined)[] = [];
    for (let jour = 1; jour <= jours; jour++) {
      if (get().pendingRest) { get().fenetreValider('repos'); banc.reprendreTout(); }
      soirs.push(jouerLaJournee(jour));
    }
    return soirs;
  };
  /** Les jours (1 = premier jour en mer) dont le procès-verbal raconte un événement de bord. */
  const joursDEvenement = () => (get().travelPlan!.log ?? []).flatMap((j, i) => (j.events?.length ? [i + 1] : []));

  it.each([1, 2, 3])('compteur posé à %i au départ : l’événement tombe ce jour-là, aucun avant', (compteur) => {
    appareiller(6, compteur);
    traverser(compteur);
    expect(joursDEvenement()).toEqual([compteur]);
  });

  it.each(Array.from({ length: 10 }, (_, k) => k + 1))('traversée commandée, compteur posé à %i au départ : l’événement tombe ce jour-là, aucun avant', (compteur) => {
    set({ gameTime: 160 * 1440 + 8 * 60, lastUpkeepDay: 160 } as never);
    // Le groupe tient dix jours sans vivres ni intempéries : LDB 18 l.15, l.342.
    set({ party: get().party.map((h) => abriteDesIntemperies(blessuresSurLeProfil({ ...h, wounds: blessuresDeBase(40) }))) });
    appareiller(1, compteur, 'commande');
    traverser(compteur);
    expect(joursDEvenement()[0]).toBe(compteur);
  });

  /** Les délais tirés au monde, dans l'ordre. */
  const delaisTires = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'de' && e.libelle === t('step.seaNextEvent') ? [e.total] : []));

  it.each([{ graine: 1, tirage: 5 }, { graine: 6, tirage: 1 }])('après un événement, le délai suivant, tiré le lendemain, le pose autant de jours plus tard (graine $graine : $tirage)', ({ graine, tirage }) => {
    // Le groupe tient la traversée sans vivres : LDB 18 l.15, l.342.
    set({ party: get().party.map((h) => blessuresSurLeProfil({ ...h, wounds: blessuresDeBase(40) })) });
    appareiller(2, 1);
    expect(traverser(1), 'le délai écoulé n’est plus au navire').toEqual([undefined]);
    expect(joursDEvenement()).toEqual([1]);
    seedBattleRng(graine);
    const entrees = capterLesEntrees(banc);
    const [lendemain] = traverser(tirage);
    expect(delaisTires(entrees), 'prémisse : le délai de cette graine').toEqual([tirage]);
    expect(lendemain, 'le lendemain est déjà décompté').toBe(tirage > 1 ? tirage - 1 : undefined);
    expect(joursDEvenement()).toEqual([1, 1 + tirage]);
  });

  it('premier événement d’une traversée : le délai tiré au départ le pose ce jour-là', () => {
    set({ gameTime: 160 * 1440 + 8 * 60, lastUpkeepDay: 160 } as never); // été : le froid ne coupe pas la traversée
    // Le groupe tient la traversée sans vivres : LDB 18 l.15, l.342.
    set({ party: get().party.map((h) => blessuresSurLeProfil({ ...h, wounds: blessuresDeBase(40) })) });
    const entrees = capterLesEntrees(banc);
    appareiller(20);
    const [tirage] = delaisTires(entrees);
    expect(tirage).toBeGreaterThan(1);
    expect(traverser(tirage)[0], 'le jour du départ est déjà décompté').toBe(tirage - 1);
    expect(joursDEvenement()).toEqual([tirage]);
  });
});
