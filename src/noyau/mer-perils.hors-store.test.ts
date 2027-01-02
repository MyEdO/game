/** Les périls de la route : tourbillon, collision, échouage et survitesse. MDG 62 l.11-32, MDG 67 l.11-76 */
import { fixtureText } from '../i18n/fixtureText';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { runSeaDay } from './voyageEnMer/journee';
import { heurterLePeril, entrerDansLeTourbillon } from './voyageEnMer/perils';
import { fixerLesCritiquesDuNavire } from './voyageEnMer/coque';
import { etapesDOrientation } from './voyageEnMer/orientation';
import { EVITEMENT_DU_PERIL, REPERAGE_DU_PERIL } from './voyageEnMer/tirages';
import { buildOverspeedSteps } from './voyageEnMer/allure';
import { rangeeDeVoyage } from '../engine/travelTables';
import { rangeesDeVoyage } from '../engine/travelTables.testkit';
import { modificateurDeDifficulte } from '../engine/types';
import { effectiveChar, poserLesBlessures } from '../engine/characteristics';
import type { WorldMap } from './worldMap';
import type { CascadeStep } from './pendings/cascade';
import { navigationDuNavire } from './shipCrew';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { applierDe } from './cascade';
import { membresHorsDifficulte, avanceEtapeCascade, draineEtapes } from './cascade.testkit';
import { runFlow } from './effets/effets';
import { jouerFlowEntier } from './effets/marche';
import { duskMinute, minutesUntilNext } from '../engine/clock';
import { entreeDeJalon } from '../engine/journal';
import { encombrementDuNavire, findSeaHazard, penaliteDEmpetrement, type SeaHazardDef } from '../engine/seaPerils';
import { sansReperage } from '../engine/seaPerils.testkit';
import { nomDe } from '../engine/nom';
import { hullShipSize, shipSizeOfLength } from '../engine/coque';
import { overspeedRow } from '../engine/seaNavigation';
import { hasCondition } from '../engine/conditions';
import { sourceDeLEtat } from '../engine/poseDesEtats';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { GenreDeCascade } from './tablesPosees';
import { ligneDe } from '../engine/modLine.testkit';
import { RULE_REF } from '../engine/ruleRefs';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import {
  freshState,
  get,
  set,
  banc,
  stepCascade,
  poserLesEvenementsDeBord,
  enjeuDe,
  etatDuPeril,
  ouvrirLEtapeEtendue,
  equipage,
  poserLeBancDeMer,
} from '../voyageEnMer.testkit';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeMer();

/** Recompose le banc avec le péril `perilId` réécrit par `reecrire`. */
function avecLePeril(perilId: string, reecrire: (h: SeaHazardDef) => SeaHazardDef): void {
  const cat = get().catalogue;
  const perils = cat['sea-perils.json'];
  banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...perils, hazards: perils.hazards.map((h) => (h.id === perilId ? reecrire(h) : h)) } }));
}

describe('Tourbillon — l’Évasion se joue à la Difficulté du gabarit (MDG 67 l.72-76)', () => {
  beforeEach(freshState);

  it('C16 — l’entrée dans le tourbillon est son jalon : le tourbillon nommé et le DR cible de l’Évasion (#7051)', () => {
    const cat = get().catalogue;
    const perils = cat['sea-perils.json'];
    const tourbillon = { ...perils.tourbillons[0], id: 'tourbillon-de-fixture', label: 'Tourbillon (fixture)', evasion: { difficulty: 'accessible' as const, drCible: 10 } };
    banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...perils, tourbillons: [...perils.tourbillons, tourbillon] } }));
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    expect(entrerDansLeTourbillon(get, set, tourbillon.id, tourbillon.id)).toEqual([
      entreeDeJalon({ flux: 'tourbillon', moment: 'ouverture', tourbillon: { id: 'tourbillon-de-fixture', nom: 'Tourbillon (fixture)' }, cible: 10 }),
    ]);
  });

  function evasion(whirlpoolId: string): CascadeStep {
    get().partirEnVoyage('r1', 'mer', { cadence: 'jourParJour' });
    entrerDansLeTourbillon(get, set, whirlpoolId, whirlpoolId);
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      const p = get().pendingCascade;
      if (!p) break;
      const cur = p.participants[p.cursor];
      if (cur?.kind === 'equipage-tourbillon') return cur;
      stepCascade();
    }
    throw new Error(`aucune étape d’Évasion jouée pour ${whirlpoolId}`);
  }

  it.each([
    ['tourbillon', 'intermediaire'],
    ['maelstrom', 'difficile'],
    ['rotation-lente', 'accessible'],
  ] as const)('%s : chaque membre jette l’Évasion %s, aucun DR plat sur le total (MDG 72 l.9)', (whirlpoolId, difficulte) => {
    const reference = Number(evasion('tourbillon').meta?.aggregateFlatDR ?? 0);
    freshState();
    const st = evasion(whirlpoolId);
    expect(membresHorsDifficulte(st, difficulte)).toEqual([]);
    expect(Number(st.meta?.aggregateFlatDR ?? 0)).toBe(reference);
  });

  it('l’Évasion d’un tourbillon compte la Man du navire, ses Salissures et ses crabes (MDG 62 l.5-9, l.40-49 ; MDG 79 l.72)', () => {
    const plat = (vessel: object) => {
      freshState();
      set({ vessel: { ...get().vessel!, ...vessel } });
      return Number(evasion('tourbillon').meta?.aggregateFlatDR ?? 0);
    };
    const propre = plat({});
    expect(plat({ modificateurs: [{ label: 'Crabes', m: -1, manDR: -1, jusqua: 'carenage' }] }) - propre).toBe(-1);
    expect(plat({ fouling: { niveau: 1 } }) - propre).toBe(-1);
    expect(plat({ fouling: { niveau: 5 } }) - propre).toBe(-4);
    const man = (id: string) => entreeDe('vehicles', id, get().catalogue)?.manoeuvre ?? 0;
    expect([man('navire-epervier'), plat({ vehicleId: 'navire-epervier' }) - plat({ vehicleId: 'bateau-de-patrouille' })]).toEqual([3, 3 - man('bateau-de-patrouille')]);
  });

  // MSRC 39 l.65/135 ; Test de Navigation = Compétence de propulsion (MDG 60 l.7-9), Manœuvre comprise (MDG 62 l.9).
  it.each([
    ['bouteur', 'Bouteur', 20],
    ['greement-de-course', 'Gréement de course', -10],
  ] as const)('%s : ligne nommée %s sur la cible des seules rangées qui jettent la Compétence de propulsion, aucun DR plat', (traitId, label, value) => {
    const postes = ['capitaine', 'timonier', 'mousse', 'navigateur'];
    equipage(postes, [1, 2]);
    const sans = evasion('tourbillon');
    freshState();
    equipage(postes, [1, 2]);
    set({ vessel: { ...get().vessel!, upgrades: [{ id: traitId }] } });
    const avec = evasion('tourbillon');
    const navigation = navigationDuNavire(get, get().travelPlan!.vehicle!);
    const rangees = avec.participants!;
    const propulsion = rangees.filter((r) => r.teste.skill?.id === navigation.id);
    const autres = rangees.filter((r) => r.teste.skill?.id !== navigation.id);
    expect(propulsion.map((r) => r.roleId).sort()).toEqual(['mousse', 'timonier']);
    expect(autres.length).toBeGreaterThan(0);
    for (const r of propulsion) {
      expect(r.mods).toContainEqual({ label, value, famille: 'circonstance', ref: { category: 'navalTraits', id: traitId } });
      expect(r.target).toBe(sans.participants!.find((s) => s.id === r.id)!.target! + value);
    }
    for (const r of autres) {
      expect(r.mods?.some((m) => m.label === label)).toBeFalsy();
      expect(r.target).toBe(sans.participants!.find((s) => s.id === r.id)!.target);
    }
    expect(membresHorsDifficulte(avec, 'intermediaire')).toEqual([]);
    expect(Number(avec.meta?.aggregateFlatDR ?? 0)).toBe(Number(sans.meta?.aggregateFlatDR ?? 0));
  });
});

describe('Périls d’AUTEUR lus au fil des jours en mer — C.22 (route.perils)', () => {
  beforeEach(freshState);

  it('un `route.perils` à 100 % se déclenche CHAQUE jour de mer (patron terrestre), en plus de l’ambush ANCRÉE', () => {
    const perilMap: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Récif affleurant', chance: 100, effects: [{ type: 'journal', desc: 'La coque frôle un récif.' }] }] }],
    };
    set({ worldMap: perilMap } as never);
    get().partirEnVoyage('r1', 'mer');
    // On déroule la 1ʳᵉ journée jusqu’à la halte : le péril d’auteur DOIT avoir joué son effet (journal).
    for (let i = 0; i < 30 && !get().pendingRest; i++) {
      if (!get().pendingCascade) break;
      stepCascade();
    }
    expect(get().journal.filter((l) => l.sorte === 'narration' && l.texte === 'La coque frôle un récif.')).toHaveLength(1);
  });

  it.each([
    ['INTERROMPT la traversée (comme l’embuscade)', undefined, 'ilot'],
    ['ne remplace pas l’interruption qui attend déjà', { kind: 'effects', effects: [] }, 'port-a'],
  ] as const)('un péril d’auteur `transition` %s', (_, interrupt, arrivee) => {
    const port = emptyScene('scene-test', 2, 2); port.id = 'port-a'; port.label = 'Port';
    const ilot = emptyScene('scene-test', 10, 10); ilot.id = 'ilot'; ilot.label = 'Îlot';
    const perilDeTransition: WorldMap = {
      ...carteDeMer,
      routes: [{ ...carteDeMer.routes[0], perils: [{ label: 'Îlot en vue', chance: 100, effects: [{ type: 'transition', scene: { id: 'ilot' } }] }] }],
    };
    get().chargerLeProjet({ scenes: [port, ilot], entryId: 'port-a', worldMap: perilDeTransition, projet: null });
    set({ vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest() }, journal: [] } as never); // lancerLaScene remet le vessel de campagne — repose-le
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), perilDeTransition.routes[0])!;
    set({ travelPlan: plan } as never);
    runSeaDay(get, set);
    // Le péril d'auteur est une ÉTAPE de monde (#1426) : son dé se joue dans la cascade du jour, comme
    // celui du péril à 100 % du cas précédent — on la déroule jusqu'à ce que la traversée s'arrête.
    if (interrupt) set({ travelPlan: { ...get().travelPlan!, interrupted: true, interrupt } } as never);
    for (let i = 0; i < 30 && get().pendingCascade && (interrupt || !get().travelPlan!.interrupted); i++) stepCascade();
    // La traversée s’arrête sur le péril d’auteur ; une journée finie dans sa scène ne l'interrompt plus (MyEdO/game#6189).
    expect([get().travelPlan!.interrupted, get().travelPlan!.interrupt]).toEqual([!interrupt, interrupt]);
    expect(get().scene!.id).toBe(arrivee); // la mer applique ses effets sur-le-champ
  });
});

describe('Périls en mer — collision routée par la DONNÉE (#444, MDG 67 l.11-35, zéro IC/chance en dur)', () => {
  beforeEach(() => { freshState(); banc.recomposer(sansReperage(get().catalogue)); });

  /** La Collision soudaine heurte le péril `id` (op `perilDeMer`). */
  function forceHazard(id: string): void {
    const consequence = { kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'perilDeMer', collision: { id } }] } };
    poserLesEvenementsDeBord(rangeesDeVoyage('bord', get().catalogue).map((e) => (e.id === 'collision-soudaine' ? { ...e, consequence } : e)));
  }

  it('la Collision soudaine heurte un Rocher (MDG 79 l.71 « se heurte à un rocher »)', () => {
    expect(rangeeDeVoyage('bord', 'collision-soudaine', get().catalogue)?.consequence).toEqual({ kind: 'effet', effet: { type: 'ops', on: 'navire', ops: [{ op: 'perilDeMer', collision: { id: 'rocher' } }] } });
  });

  /** Les Blessures que la coque a perdues sous le péril `libelle`, telles que le journal les dit. */
  const blessuresDuPeril = (libelle: string) => get().journal.flatMap((e) => (
    e.sorte === 'fait' && e.fait.genre === 'blessures' && e.source?.libelle === libelle ? [e.fait.valeur] : []));

  // MDG 66 l.25, MDG 67 l.11-15
  it('heurter un péril dit les Blessures que perd la coque du groupe, sous le péril ; la cargaison reste intacte', () => {
    const cargo = [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }];
    set({ vessel: { ...get().vessel!, cargo } });
    set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])! });
    const coque = get().travelPlan!.vehicle!;
    const avant = coque.wounds.current;
    const j = heurterLePeril(get, set, coque, 'iceberg');
    const perte = get().travelPlan!.vehicle!.wounds.current - avant;
    expect(perte).toBeLessThan(0);
    expect(j).toEqual([{
      sorte: 'fait', nom: nomDe(coque), source: { libelle: findSeaHazard('iceberg')!.label },
      fait: { genre: 'blessures', cible: get().vessel!.uid, camp: 'groupe', valeur: perte, mitigation: { be: 'deduit', pa: 'touches' } },
    }]);
    expect(get().vessel!.cargo).toEqual(cargo);
  });

  it('le dégât suit l’IC de la donnée : dix points d’IC de plus, dix Blessures de plus', () => {
    const blessuresSousLIC = (ic: number) => {
      freshState();
      const cat = get().catalogue;
      const perils = cat['sea-perils.json'];
      banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...perils, hazards: perils.hazards.map((h) => (h.id === 'rocher' ? { ...h, ic } : h)) } }));
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
      runSeaDay(get, set);
      const [valeur, ...autres] = blessuresDuPeril(findSeaHazard('rocher', get().catalogue)!.label);
      expect(autres).toEqual([]);
      return valeur;
    };
    expect(blessuresSousLIC(40) - blessuresSousLIC(30)).toBe(-10);
  });

  it('l’op `perilDeMer` résout chacun des 4 périls de la donnée (dégâts de coque encaissés)', () => {
    for (const id of ['iceberg', 'debris-marins', 'rocher', 'bas-fonds']) {
      freshState();
      forceHazard(id);
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
      const before = get().travelPlan!.vehicle!.wounds.current;
      runSeaDay(get, set);
      const hazard = findSeaHazard(id)!;
      expect(blessuresDuPeril(hazard.label)).toEqual([get().travelPlan!.vehicle!.wounds.current - before]);
    }
  });

  /** Les faits d'État `id` que le journal du voyage porte. */
  const faitsDEtat = (id: string) => get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === id ? [e.fait] : []));

  it('Rocher : l’Échouage pose l’État « Échoué » sur la coque, au camp du groupe, à la source du péril ; le dégagement = Test de Force (MDG 67 l.7-9, #444)', () => {
    avecLePeril('rocher', (h) => ({ ...h, strandChancePct: 100 }));
    forceHazard('rocher');
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    expect(faitsDEtat('echoue'), 'rien avant le dé').toEqual([]);
    draineEtapes(get, 1);
    const coque = get().travelPlan!.vehicle!;
    expect(faitsDEtat('echoue')).toEqual([expect.objectContaining({ id: 'echoue', cible: coque.id, camp: 'groupe', valeur: 1 })]);
    expect(sourceDeLEtat(coque, 'echoue')).toBe('rocher');
  });

  it('un péril SANS `entangleChancePct` n’ouvre aucun dé d’empêtrement ; à 0 %, il s’en ouvre un, qui ne mord pas (MDG 67 l.21, #1479)', () => {
    const desOuverts = (chance: number | undefined) => {
      freshState();
      avecLePeril('debris-marins', ({ entangleChancePct: _, ...reste }) => (chance === undefined ? reste : { ...reste, entangleChancePct: chance }));
      forceHazard('debris-marins');
      const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
      set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
      runSeaDay(get, set);
      const des = draineEtapes(get).filter((e) => e.kind === 'mer-peril-empetrer').map((e) => e.target);
      return { des, empetre: faitsDEtat('empetre-navire').length };
    };
    expect([desOuverts(0), desOuverts(undefined)]).toEqual([{ des: [0], empetre: 0 }, { des: [], empetre: 0 }]);
  });

  it('Débris marins : l’empêtrement pose l’État « Empêtré » sur la coque à la source du péril (MDG 67 l.21)', () => {
    avecLePeril('debris-marins', (h) => ({ ...h, entangleChancePct: 100 }));
    forceHazard('debris-marins');
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    expect(faitsDEtat('empetre-navire'), 'rien avant le dé').toEqual([]);
    draineEtapes(get, 1);
    const coque = get().travelPlan!.vehicle!;
    expect(faitsDEtat('empetre-navire')).toEqual([expect.objectContaining({ id: 'empetre-navire', cible: coque.id, camp: 'groupe', valeur: 1 })]);
    expect(sourceDeLEtat(coque, 'empetre-navire')).toBe('debris-marins');
  });
  // MDG 67 l.21-27 ; MDG 55 l.17-24 ; #5338
  it.each([
    { longueur: 40, taille: 'grande', manDR: -1 },
    { longueur: 60, taille: 'enorme', manDR: 0 },
    { longueur: 100, taille: 'monstrueuse', manDR: 0 },
  ] as const)('Débris marins, navire de Taille $taille : empêtré (Man $manDR DR), son Test étendu de dégagement entre au jour', ({ longueur, taille, manDR }) => {
    const cat = get().catalogue;
    banc.recomposer(catalogueDeTest({
      ...livreDe(cat),
      'vehicles.json': cat['vehicles.json'].map((v) => (v.id === get().vessel!.vehicleId ? { ...v, ship: { ...v.ship!, longueurM: longueur } } : v)),
    }));
    avecLePeril('debris-marins', (h) => ({ ...h, entangleChancePct: 100 }));
    expect(shipSizeOfLength(longueur, get().catalogue)).toBe(taille);
    forceHazard('debris-marins');
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    let etat: string | undefined;
    let cible: number | undefined;
    for (let i = 0; i < 80 && get().pendingCascade && cible === undefined; i++) {
      const { participants, cursor } = get().pendingCascade!;
      const cur = participants[cursor];
      if (cur?.kind === 'liberation' && !cur.couture) { cible = cur.extendedDrTarget; etat = String(cur.meta?.etat); }
      else avanceEtapeCascade(get);
    }
    const coque = get().travelPlan!.vehicle!;
    expect(sourceDeLEtat(coque, 'empetre-navire')).toBe('debris-marins');
    expect(penaliteDEmpetrement(findSeaHazard('debris-marins', get().catalogue)!, hullShipSize(coque, get().catalogue)!)).toEqual({ manDR, mMod: 0 });
    expect([etat, cible], 'le Test étendu de dégagement se joue le jour de la collision').toEqual(['empetre-navire', 10]);
  });
});

describe('Gestion des périls — trois chances de repérer, puis la barre (MDG 66 l.7-19)', () => {
  beforeEach(freshState);

  /** Joue la Collision soudaine, la vigie repérant à sa chance de rang `reperee` et la barre évitant ou non : les étapes
   *  du péril, leur Difficulté, et les Blessures que la coque perd avant le Test d'Orientation qui les suit. */
  function collision(reperee: number | null, evitee: boolean) {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: { ...plan, sea: { ...plan.sea!, forcedEventId: 'collision-soudaine' } } });
    const avant = get().travelPlan!.vehicle!.wounds.current;
    runSeaDay(get, set);
    const etapes: [string, string | undefined][] = [];
    let guets = 0;
    for (let i = 0; i < 60 && get().pendingCascade; i++) {
      const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor]!;
      if (etapes.length && cur.kind === 'equipage-orientation') return { etapes, perte: avant - get().travelPlan!.vehicle!.wounds.current };
      if (cur.kind === REPERAGE_DU_PERIL || cur.kind === EVITEMENT_DU_PERIL) etapes.push([cur.kind, cur.participants?.[0].difficulty]);
      avanceEtapeCascade(get, (e) => (e.kind === REPERAGE_DU_PERIL ? (guets++ === reperee ? 1 : 99) : e.kind === EVITEMENT_DU_PERIL ? (evitee ? 1 : 99) : undefined));
    }
    throw new Error('aucun Test d’Orientation après le péril');
  }

  it('repéré à 100 m et évité : aucune Blessure', () => {
    expect(collision(0, true)).toEqual({ etapes: [[REPERAGE_DU_PERIL, 'difficile'], [EVITEMENT_DU_PERIL, 'facile']], perte: 0 });
  });

  it('repéré à 50 m et manqué à la barre : le navire le heurte', () => {
    const { etapes, perte } = collision(1, false);
    expect(etapes).toEqual([[REPERAGE_DU_PERIL, 'difficile'], [REPERAGE_DU_PERIL, 'intermediaire'], [EVITEMENT_DU_PERIL, 'accessible']]);
    expect(perte).toBeGreaterThan(0);
  });

  it('jamais repéré : le navire le heurte sans que la barre ait son mot', () => {
    const { etapes, perte } = collision(null, true);
    expect(etapes).toEqual([[REPERAGE_DU_PERIL, 'difficile'], [REPERAGE_DU_PERIL, 'intermediaire'], [REPERAGE_DU_PERIL, 'accessible']]);
    expect(perte).toBeGreaterThan(0);
  });
});

describe('la barre qui évite un péril est un Test de Manœuvre comme un autre', () => {
  beforeEach(freshState);

  /** L'étape de la barre devant la Collision soudaine, ouverte par le repérage, sous ce que `preparer` fait à la coque. */
  function devantLePeril(preparer: () => void): CascadeStep {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0], { cadence: 'jourParJour' })!;
    set({ travelPlan: plan });
    preparer();
    set({ travelPlan: { ...get().travelPlan!, sea: { ...get().travelPlan!.sea!, forcedEventId: 'collision-soudaine' } } });
    runSeaDay(get, set);
    for (let i = 0; i < 60 && get().pendingCascade; i++) {
      const cur = get().pendingCascade!.participants[get().pendingCascade!.cursor]!;
      if (cur.kind === EVITEMENT_DU_PERIL) return cur;
      avanceEtapeCascade(get, (e) => (e.kind === REPERAGE_DU_PERIL ? 1 : undefined));
    }
    throw new Error('la barre n’a pas eu son mot');
  }

  it('l’empêtrement lui ôte son DR, une fois, et le Pilote y traverse un péril des eaux (MDG 67 l.23-25 ; LDB 10 l.962)', () => {
    const empetrement = () => devantLePeril(() => etatDuPeril('empetre-navire', 'debris-marins'));
    const cat = get().catalogue;
    const { manDR } = penaliteDEmpetrement(findSeaHazard('debris-marins', cat)!, 'grande');
    banc.recomposer(catalogueDeTest({ ...livreDe(cat), 'vehicles.json': cat['vehicles.json'].map((v) => (v.id === get().vessel!.vehicleId ? { ...v, ship: { ...v.ship!, longueurM: 40 } } : v)) }));
    const etape = empetrement();
    expect([manDR, etape.contexte]).toEqual([-1, 'perilDesEaux']);
    expect((etape.meta?.aggregateDRMods ?? []).filter((m) => m.ref?.id === RULE_REF['echouer-en-mer'].id).map((m) => m.dr)).toEqual([manDR]);
  });

  it('manquée de trois DR, elle brise la barre abîmée, puis le Test d’Orientation compte la carte marine (MDG 70 l.74 ; MDG 64 l.5-7)', () => {
    const etape = devantLePeril(() => fixerLesCritiquesDuNavire(get, set, get().vessel!, ['barre-abimee']));
    const rate = { ...etape, result: { roll: 99, target: 30, sl: drFixe(-6), success: verdictFixe(false) } };
    const rendu = applierDe(EVITEMENT_DU_PERIL)!(get, set, rate, undefined, { steps: [rate], index: 0 });
    expect(hasCondition(get().travelPlan!.vehicle!, 'barre-brisee', get().catalogue)).toBe(true);
    expect((rendu as { insert?: CascadeStep[] }).insert?.map(({ kind, meta }) => [kind, meta?.aggregateDRMods])).toEqual(etapesDOrientation(get).map(({ kind, meta }) => [kind, meta?.aggregateDRMods]));
  });
});

describe('Échouage/Empêtrement — dégagement par Test de Force (#444, appliers `mer-degagement`/`liberation`)', () => {
  beforeEach(freshState);

  function planWithSea() {
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    set({ travelPlan: plan });
    return plan;
  }
  function step(kind: GenreDeCascade, sl: number, success = sl >= 1): CascadeStep {
    return { id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(success) }};
  }
  const apply = (kind: GenreDeCascade, sl: number, success = sl >= 1) =>
    applierDe(kind)!(get, set, step(kind, sl, success), undefined, { steps: [], index: 0 });

  it('mer-degagement : succès → l’État « Échoué » levé de la coque (MDG 67 l.9)', () => {
    planWithSea();
    etatDuPeril('echoue', 'rocher');
    const coque = () => get().travelPlan!.vehicle!;
    expect(apply('mer-degagement', 3, true)?.applique).toEqual([
      expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'etat', id: 'echoue', cible: coque().id, valeur: -1 }) }),
    ]);
    expect(hasCondition(coque(), 'echoue', get().catalogue)).toBe(false);
  });

  it('mer-degagement : échec → l’État « Échoué » PERSISTE (à retenter)', () => {
    planWithSea();
    etatDuPeril('echoue', 'rocher');
    apply('mer-degagement', -2, false);
    expect(hasCondition(get().travelPlan!.vehicle!, 'echoue', get().catalogue)).toBe(true);
  });

  const empetrement = () => get().travelPlan!.vehicle!.conditions.find((e) => e.id === 'empetre-navire');
  const degager = (sl: number) =>
    applierDe('liberation')!(get, set, { ...step('liberation', sl, true), extendedDrTarget: 10, meta: { etat: 'empetre-navire', hullId: get().travelPlan!.vehicle!.id } }, undefined, { steps: [], index: 0 });

  it('Débris marins : l’étape ouverte porte le total que l’État demande en cible de Test étendu (MDG 67 l.27)', () => {
    planWithSea();
    etatDuPeril('empetre-navire', 'debris-marins');
    runSeaDay(get, set);
    expect(ouvrirLEtapeEtendue('liberation')).toEqual({ cible: 10, sorte: 'etendu' });
  });

  it('Débris marins : deux Tests cumulent sur l’État, et le total atteint les lève (MDG 67 l.27)', () => {
    planWithSea();
    etatDuPeril('empetre-navire', 'debris-marins');
    degager(6);
    expect(empetrement()).toMatchObject({ drCumule: 6 });
    degager(5);
    expect(empetrement()).toBeUndefined();
    expect(get().vessel!.conditions).toBeUndefined();
  });

  it('ÉCHOUÉ : aucune Progression le temps du dégagement (`buildSeaDayCascade` route un Test de Force, milesToday reste à 0)', () => {
    planWithSea();
    etatDuPeril('echoue', 'rocher');
    runSeaDay(get, set);
    expect(get().travelPlan!.sea!.milesToday).toBe(0);
    expect(get().travelPlan!.sea!.causeDuJour).toEqual({ cause: 'echoue' });
    expect(get().pendingCascade?.participants.map((st) => st.kind), 'aucun jour de voyage, aucun repère à prendre (MDG 64 l.7)').not.toContain('equipage-orientation');
  });

  it('ÉCHOUÉ, l’Encombrement propre du navire, sa cargaison de 18 Enc et 3 héros Moyens en surnombre (18 Enc) : le Test de Force de dégagement reste Intermédiaire et porte leur somme sur la cible (MDG 67 l.9 ; MDG 54 l.21-35)', () => {
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-6', cargoId: 'vin', enc: 18, basePriceGold: 0 }] } });
    const plan = planWithSea();
    set({ travelPlan: { ...plan, orders: { cadence: 'jourParJour' } } });
    etatDuPeril('echoue', 'rocher');
    runSeaDay(get, set);
    const st = get().pendingCascade?.participants.find((x) => x.kind === 'mer-degagement');
    expect(st?.difficulty).toBe('intermediaire');
    const propre = encombrementDuNavire(get().vessel!.vehicleId, get().catalogue);
    expect([propre, propre > 0]).toEqual([get().catalogue['vehicles.json'].find((v) => v.id === get().vessel!.vehicleId)?.enc, true]);
    expect(ligneDe(st?.mods, RULE_REF['echouer-en-mer'])).toMatchObject({ value: -36 - propre, famille: 'circonstance' });
  });
});

describe('Survitesse — « Ça va lâcher, capitaine ! » (#443, MDG 62 l.11-32)', () => {
  beforeEach(freshState);

  // Cogue : sail.m = 5 (M de conception). Légère brise + vent arrière/latéral = pctSail 0 (aucun mod de
  // vent) → `eff.m` dépend UNIQUEMENT du modificateur `m` du navire (deterministe, aucun bruit de la météo tirée).
  function planWithSea(m?: number) {
    if (m != null) set({ vessel: { ...get().vessel!, modificateurs: [{ label: 'Vents favorables', m, jusqua: 'evenementDeBord' }] } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = {
      ...plan.sea!,
      weather: { ...plan.sea!.weather, vent: 'legere-brise' as const },
      windFrom: 'ouest' as const, // heading 'est' + vent d'ouest → aspect ARRIÈRE (pctSail 0)
    };
    set({ travelPlan: { ...plan, sea } });
    return plan;
  }
  function step(kind: GenreDeCascade, sl: number, success = sl >= 1, meta?: CascadeStep['meta']): CascadeStep {
    return { id: kind, kind, label: fixtureText(kind), result: { roll: 0, target: 0, sl: drFixe(sl), success: verdictFixe(success) }, meta };
  }
  const apply = (kind: GenreDeCascade, sl: number, success = sl >= 1, meta?: CascadeStep['meta']) =>
    applierDe(kind)!(get, set, step(kind, sl, success, meta), undefined, { steps: [], index: 0 });

  it('pas de survitesse (M dans les clous, ≤ M+4) → la Progression n’insère aucun Test de survitesse', () => {
    planWithSea(); // aucun modificateur → M 5, sous le seuil M+4 (safeBonus)
    const out = apply('equipage-progression', 2, true);
    expect(get().travelPlan!.sea!.effMToday).toBeLessThanOrEqual(9); // baseM(5) + safeBonus(4)
    expect(out?.insert?.some((s) => s.kind === 'mer-survitesse')).toBeFalsy();
  });

  it('survitesse (modificateur M +5 → M+5) → la Progression insère un Test de survitesse (ligne « ÇA VA LÂCHER, CAPITAINE ! »)', () => {
    planWithSea(5); // baseM_local 5+5=10, vent neutre (pctSail 0) → eff.m 10 = M+5
    const out = apply('equipage-progression', 2, true);
    expect(get().travelPlan!.sea!.effMToday).toBe(10);
    const row = overspeedRow(5, 10, get().catalogue)!;
    expect(row).toMatchObject({ difficulty: 'accessible', per: 'heure', damage: 1 }); // M+5
    const st = out?.insert?.find((s) => s.kind === 'mer-survitesse');
    expect(st).toBeTruthy();
    expect(st!.meta?.overspeedDamage).toBe(row.damage);
    expect(st!.worldOwner, 'MDG 54 l.59 : le navire teste, le MONDE tient le dé').toBe(true);
    expect(st!.actorId).toBeUndefined();
  });

  it('le Test se lance sur l’Endurance du NAVIRE ± la Difficulté, tenu par le MONDE (MDG 62 l.15, MDG 54 l.59)', () => {
    planWithSea(5);
    const st = apply('equipage-progression', 2, true)?.insert?.find((s) => s.kind === 'mer-survitesse');
    const hullE = effectiveChar(get().travelPlan!.vehicle!, 'endurance');
    expect(st!.target).toBe(hullE + modificateurDeDifficulte(overspeedRow(5, 10, get().catalogue)!.difficulty, '4e'));
    expect(st!.base).toBe(hullE);
    expect(st!.worldOwner).toBe(true);
  });

  it('deux PJ de Résistance différente donnent la MÊME cible', () => {
    const cible = (endurancePJ: number) => {
      freshState();
      set({ party: get().party.map((h, i) => (i === 0 ? { ...h, characteristics: { ...h.characteristics, endurance: endurancePJ } } : h)) });
      planWithSea(5);
      return apply('equipage-progression', 2, true)?.insert?.find((s) => s.kind === 'mer-survitesse')?.target;
    };
    const faible = cible(20);
    expect(faible).toBeDefined();
    expect(cible(70)).toBe(faible);
  });

  it('applier mer-survitesse : échec du Test de Résistance → Dégâts de coque = damage + X (X = DR négatifs), routés par damageVesselHull (#296)', () => {
    const plan = planWithSea();
    poserLesBlessures(plan.vehicle!, { ...plan.vehicle!.wounds, current: plan.vehicle!.wounds.max });
    const before = plan.vehicle!.wounds.current;
    apply('mer-survitesse', -5, false, { overspeedDamage: 1 }); // ligne M+5 : 1+X, X=5 → 6, moins le BE 4 de la coque
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(before - 2);
    expect(get().vessel!.wounds!.current).toBe(before - 2); // persisté (#296)
  });

  it('applier mer-survitesse : succès → aucun Dégât', () => {
    const plan = planWithSea();
    poserLesBlessures(plan.vehicle!, { ...plan.vehicle!.wounds, current: plan.vehicle!.wounds.max });
    const before = plan.vehicle!.wounds.current;
    expect(apply('mer-survitesse', 3, true, { overspeedDamage: 1 })).toBeUndefined();
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(before);
  });

  it('données éditées (`sea-navigation.json` via `overspeedRow`) : le Test de survitesse suit le tableau — bande extrême « M+9 ou plus » → damage 8', () => {
    planWithSea(20); // baseM_local 5+20=25, vent neutre → eff.m 25 = M+20 (plafonné par la table à « M+9 ou plus »)
    const row = overspeedRow(5, 25, get().catalogue)!;
    expect(row.damage).toBe(8); // « M+9 ou plus » — le calcul de la ligne suit la DONNÉE, jamais une valeur en dur
    const out = apply('equipage-progression', 2, true);
    const st = out?.insert?.find((s) => s.kind === 'mer-survitesse');
    expect(st!.meta?.overspeedDamage).toBe(8);
  });

  it('règle éditable `mer-survitesse-tests-par-jour` (#443, cadence infra-journalière mappée sur le jour) : N=2 → deux Tests de survitesse insérés', () => {
    banc.recomposer(catalogueDuBanc({ 'mer-survitesse-tests-par-jour': 2 }));
    planWithSea(5);
    const out = apply('equipage-progression', 2, true);
    expect(out?.insert?.filter((s) => s.kind === 'mer-survitesse').length).toBe(2);
  });

  // Navire MIXTE : Langskip (sail.m 4, oars.m 6, distincts — #524). Le référent M de conception DOIT
  // suivre le mode PERSISTÉ du jour (`sea.modeToday`), jamais la voile par défaut.
  function planLangskip(modeToday: 'voile' | 'avirons', effMToday: number) {
    set({ vessel: { ...get().vessel!, vehicleId: 'langskip' } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = { ...plan.sea!, milesToday: 1, effMToday, modeToday };
    set({ travelPlan: { ...plan, sea } });
    return plan;
  }

  it('navire MIXTE, modeToday=avirons → bande de survitesse calculée sur oars.m (Langskip : sail.m 4, oars.m 6)', () => {
    planLangskip('avirons', 11); // oars.m 6 → M+5 (safeBonus 4)
    const [st] = buildOverspeedSteps(get);
    expect(st).toBeTruthy();
    expect(enjeuDe(st!.stake).text).toContain('Survitesse M+5');
    expect(st!.meta?.overspeedDamage).toBe(overspeedRow(6, 11, get().catalogue)!.damage);
  });

  it('navire MIXTE, modeToday=voile → bande de survitesse calculée sur sail.m (Langskip : sail.m 4, oars.m 6)', () => {
    planLangskip('voile', 11); // sail.m 4 → M+7
    const [st] = buildOverspeedSteps(get);
    expect(st).toBeTruthy();
    expect(enjeuDe(st!.stake).text).toContain('Survitesse M+7');
    expect(st!.meta?.overspeedDamage).toBe(overspeedRow(4, 11, get().catalogue)!.damage);
  });

  it('navire à VAPEUR (Cogue + propulsion à vapeur), sans `modeToday` → référent M 4, pas la voile (MDG 56 l.115)', () => {
    set({ vessel: { ...get().vessel!, vehicleId: 'cogue', upgrades: [{ id: 'propulsion-a-vapeur' }] } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    const sea = { ...plan.sea!, modeToday: undefined, milesToday: 1, effMToday: 10 }; // M 4 → M+6 (sail.m 5 → M+5)
    set({ travelPlan: { ...plan, sea } });
    const [st] = buildOverspeedSteps(get);
    expect(st).toBeTruthy();
    expect(enjeuDe(st!.stake).text).toContain('Survitesse M+6');
    expect(st!.meta?.overspeedDamage).toBe(overspeedRow(4, 10, get().catalogue)!.damage);
  });
});

describe('Une scène quittée par l’horloge sous une traversée (MyEdO/game#6190)', () => {
  beforeEach(freshState);
  const jusquAuSlotLibre = () => { for (let i = 0; i < 80 && get().pendingCascade; i++) { avanceEtapeCascade(get); banc.reprendreTout(); } };
  /** Les journées comptées, les jours dénoués, la halte ouverte. */
  const jourFini = () => [get().travelPlan!.sea!.daysAtSea, get().travelPlan!.log?.length, !!get().pendingRest];

  it('une transition que l’horloge joue dans le jour ou la nuit de mer : aucune halte dans la scène d’arrivée, la reprise finit la halte ou part au jour suivant (MyEdO/game#6190)', () => {
    const scene = (id: string) => { const s = emptyScene('scene-test', 2, 2); s.id = id; s.label = id; return s; };
    for (const deNuit of [false, true]) {
      const vessel = get().vessel;
      get().chargerLeProjet({ scenes: [scene('port-a'), scene('port-b'), scene('ilot')], entryId: 'port-a', worldMap: carteDeMer, projet: null });
      set({ vessel: { ...vessel!, daysToEvent: 5 } });
      set({ travelPlan: planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], { cadence: 'commande' })! });
      const attente = deNuit ? minutesUntilNext(get().gameTime, duskMinute()) + 60 : 30;
      jouerFlowEntier(runFlow(get, set, { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: attente, flow: { kind: 'effet', effet: { type: 'transition', scene: { id: 'ilot' } } } } }, 'minuterie'));
      runSeaDay(get, set);
      jusquAuSlotLibre();
      if (deNuit) {
        expect(jourFini(), 'prémisse : la halte du départ').toEqual([1, 1, true]);
        expect(get().scene!.id).toBe('port-a');
        get().fenetreValider('repos');
        jusquAuSlotLibre();
      }
      expect([get().scene!.id, get().travelPlan!.interrupted, get().travelPlan!.sea!.daysAtSea, get().pendingRest, get().suspendedCascades]).toEqual(['ilot', true, 1, null, []]);
      set({ travelRecap: null, pendingCouncil: null });
      get().reprendreLeVoyage();
      jusquAuSlotLibre();
      if (deNuit) expect(get().travelPlan!.sea!.daysAtSea).toBe(2);
      else expect(jourFini(), 'la halte que l’interruption faisait attendre').toEqual([1, 1, true]);
    }
  });
});
