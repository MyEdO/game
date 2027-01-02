/** La journée du fleuve : navigation, haltes, rencontres, États du bateau et écluses. */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDeJalon, type EntreeDuJournal, entreeDeNarration } from '../engine/journal';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { faitsDe } from '../engine/faits';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { buildRiverPlan } from './etatDeLaDescente';
import { buildRiverDayCascade, runRiverDays, reparationDeCommande } from './riverVoyageFlow';
import { continueRiverDayAfterExposure } from './perilsDuFleuve';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { subirLesCritiques } from './critiqueDeNavire.testkit';
import { devisDeChantier } from './voyageEnMer/chantier';
import { reparationTemporaireTient } from './voyageEnMer/reparationTemporaire';
import { voyageShip } from './voyageEnMer/coque';
import { poserSurLaCoqueDuTrajet } from './coqueDuTrajet.testkit';
import { findRiverPeril } from '../engine/riverNavigation';
import { applierDe } from './cascade';
import { appliquerEnChaine, inexplique, soutienDe, avanceEtapeCascade, draineCascade, draineEtapes, TESTE_DE_TEST } from './cascade.testkit';
import { candidatsDeLEtape, testeurPrevu } from './jetDeGroupe';
import { composeRollLabel } from './libellesDeJet';
import { t } from '../i18n';
import { composer, entreeDe, collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { feedFromMeal } from '../engine/provisions';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { totalDesBourses } from './bourseFlow';
import { fromBrass, toBrass } from '../engine/money';
import { baseHoursPerDay } from './devisDeTrajet';
import { poserLArrivee, reglerLaPartie } from './reglesDeLaPartie.testkit';
import { seedBattleRng } from './battleRng';
import { RULE_REF } from '../engine/ruleRefs';
import { propulsionsDuNavire } from '../engine/shipBuild';
import { skillBaseValue, testValue } from '../engine/skills';
import { modificateurDeDifficulte } from '../engine/types';
import type { CascadeStep, PendingCascade } from './pendings/cascade';
import type { RecapLine } from './recapLine';
import type { TravelRecapDay } from './devisDeTrajet';
import * as cascadeNs from './piloteDeCascade';
import { setClotureDeCascade } from './tableDEtape';
import { dispatchCascadeDone } from './combat/clotureDeLaCascade';
import { jeuBranche } from './branchement';
import { contractDisease } from '../engine/disease';
import { enJours, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { deMin, desEnSuite } from '../engine/dice.testkit';
import { garanti } from '../lib/garanti';
import { lieuDuGroupe, type MapRouteTrace } from './worldMap';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLesTablesDuJour } from '../engine/profilsDeVoyageDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { aguerrir } from './descente.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { banc, BE_DE_LA_BARGE, get, launch, malus, rouvrirLeBanc, set } from './descenteDuFleuve.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

beforeEach(() => rouvrirLeBanc());

/**
 * #1153 L2bis — une étape-jet fluviale pose le Niveau de Compétence NU (`LDB 09 l.17`) et sort le
 * Soutien (LDB 12 l.187-200) en ligne de mod NOMMÉE ; la CIBLE reste dérivée de la valeur SOUTENUE
 * (l.189-190), au point près. Un barreur sous ÉTAT le PROUVE : la pénalité d'État sépare la nue
 * (`skillBaseValue`) de la valeur jetée (`testValue`), qu'une base fondue confondrait.
 */
describe('Navigation du jour — base NUE + Soutien NOMMÉ, cible invariante (#1153 L2bis)', () => {
  it('barreur EMPOISONNÉ soutenu : `base` = Compétence NUE, chip « Soutien », cible = valeur soutenue', () => {
    launch(false, 45);
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    const competence = propulsionsDuNavire(plan.vehicle!.creatureId, plan.vehicle!.upgrades, 'fluvial', get().catalogue)[0].competence;
    // Tout l'équipage sait manœuvrer (chacun est donc ÉLIGIBLE au Soutien, l.195) et tout le monde
    // est EMPOISONNÉ (eau croupie du bord) : quel que soit le barreur retenu, l'État mord SA valeur
    // jetée sans toucher son Niveau de Compétence.
    const party = get().party.map((h) => {
      const c = { ...h, skills: h.skills.map((s) => ({ ...s })), conditions: [{ id: 'empoisonne', value: 1 }] as never };
      aguerrir(c, competence.id, 5, competence.spec);
      return c;
    });
    set({ party, travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });

    const picked = testeurPrevu({ membres: get().party }, { skill: competence })!;
    const lead = get().party.find((h) => h.id === picked.id)!;
    const nue = skillBaseValue(lead, { skill: competence });
    const jetee = testValue(lead, { skill: competence });
    expect(jetee, 'l’État mord le jet, pas le Niveau de Compétence').toBeLessThan(nue);
    expect(picked.support.bonus, 'les camarades éligibles soutiennent (l.195)').toBeGreaterThan(0);

    const built = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    const nav = built.steps.find((s) => s.kind === 'fleuveNavigation')!;
    expect(nav.actorId).toBe(lead.id);
    expect(nav.base, 'Niveau de Compétence NU (LDB 09 l.17)').toBe(nue);
    expect(soutienDe(nav), 'le Soutien est une ligne de mod NOMMÉE').toBe(picked.support.bonus);
    // CIBLE INVARIANTE : valeur SOUTENUE + Difficulté (Intermédiaire +0, aucun malus de dérive ici).
    expect(nav.target).toBe(jetee + picked.support.bonus + modificateurDeDifficulte('intermediaire', '4e'));
    // CLIQUET « zéro chip anonyme » : l'État est NOMMÉ lui aussi, il ne reste aucun écart muet.
    expect(inexplique(nav), 'aucune chip « autres » : États compris, tout est nommé').toBe(0);
  });
});

/**
 * VOLET MONO du journal-projection (#1262 V3 Lj) sur le CHEMIN RÉEL : une journée de descente en
 * route COMMANDÉE se joue d'un bloc par le pilote IMMÉDIAT (`traverseeCommandee` → `runCascadeImmediate`),
 * donc AUCUNE fenêtre ne montre les dés. Avant ce lot, ces jets mono étaient MUETS au journal (seule
 * une bande en laissait trace, #1281). Chacun laisse son entrée de dé, une fois.
 *
 * Règle de CADENCE : la cadence commandée supprime des INTERRUPTIONS, jamais des TRACES.
 */
describe('#1262 V3 Lj — journée fluviale COMMANDÉE : chaque jet mono laisse SON entrée de dé (aucune fenêtre)', () => {
  /** Les entrées de jet du journal. */
  const jetsDuJournal = () => get().journal.flatMap((e) => (e.sorte === 'jet' ? [e] : []));

  it('aucune fenêtre ne s’ouvre sur le jour, et ses jets sont TRACÉS (un par jet, zéro doublon)', () => {
    launch();
    seedBattleRng(2);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    // Route COMMANDÉE : la journée s'est résolue d'un bloc — aucune cascade de JOUR n'est restée ouverte
    // (une halte de nuit peut suivre : c'est une AUTRE surface, elle ne montre pas les dés du jour).
    expect(get().pendingCascade?.purpose ?? null, 'aucune modale de JOUR').not.toBe('travelDay');
    const lignes = jetsDuJournal();
    expect(lignes.length, `journal :\n${JSON.stringify(get().journal)}`).toBeGreaterThanOrEqual(2);
    expect(new Set(lignes.map((l) => JSON.stringify(l))).size, 'aucune entrée de dé en DOUBLE (le jet ne se redit pas)').toBe(lignes.length);
    // Chaque entrée porte le dé, la cible ET l'issue — jamais un dé nu.
    for (const l of lignes) expect(l, JSON.stringify(l)).toMatchObject({ camp: { roll: expect.any(Number), cible: expect.any(Number) }, reussi: expect.any(Boolean) });
  });

  it('cadence JOUR-PAR-JOUR (la fenêtre s’ouvre) : AUCUNE ligne de dé au journal — la rangée les montre', () => {
    launch();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    draineCascade(get); // le joueur roule chaque étape DANS la fenêtre
    expect(jetsDuJournal(), 'la fenêtre a montré les dés : le journal ne les redit pas').toEqual([]);
  });
});

describe('#1111 — le libellé de l’étape de Navigation est celui de `composeRollLabel` (Z1)', () => {
  it('partirEnVoyage → jour de fleuve : l’étape `fleuveNavigation` porte « Navigation (<Compétence du barreur>) » du composeur', () => {
    launch();
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const nav = get().pendingCascade!.participants.find((s) => s.kind === 'fleuveNavigation')!;
    const coque = get().travelPlan!.vehicle!;
    const competence = propulsionsDuNavire(coque.creatureId, coque.upgrades, 'fluvial', get().catalogue)[0].competence;
    expect(nav.label).toBe(composeRollLabel(undefined, t('step.navigation'), { skill: competence }));
    expect(nav.label).toBe(`Navigation (${refLabel('skills', { id: competence.id, spec: competence.spec }, undefined, get().catalogue)})`);
  });
});

describe('l’accostage joue la fin de voyage commune (MyEdO/game#4155)', () => {
  it.each([true, false])('par Étapes (%s), la maladie prise sur le fleuve se déclare, et la Phase d’arrivée se joue ; EDOC 055 l.13, l.15', (etapes) => {
    launch(false, 20);
    reglerLaPartie('voyage-etapes', etapes);
    poserLArrivee({ kind: 'effet', effet: { type: 'ops', on: 'heros', ops: [{ op: 'condition', id: { id: 'assourdi' }, value: 1 }] } });
    seedBattleRng(1);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const [malade] = get().party;
    set({ party: get().party.map((h) => (h.id === malade.id ? { ...h, diseases: [contractDisease('verole-de-test', { incubation: enJours(300), duration: enJours(5) })!] } : h)) });
    for (let jour = 0; jour < 8 && (get().travelPlan || get().pendingCascade); jour++) {
      draineEtapes(get, 400);
      if (get().pendingRest) get().fenetreValider('repos');
    }
    expect(positionDuGroupe(get())?.lieu, 'la descente a accosté').toBe('B');
    expect([get().party.find((h) => h.id === malade.id)!.diseases![0].phase, get().party.filter((h) => hasCondition(h, 'assourdi')).length]).toEqual(etapes ? ['active', 1] : ['incubation', 0]);
  });
});
describe('chronique fluviale (#4574) : chaque jour clos pousse son `TravelRecapDay`, fait des étapes closes du jour', () => {
  /** Les lignes d'une cascade close, rangée par rangée (`stepRecapLines`, sans phase hors catalogue). */
  const lignesDeLEtape = (st: CascadeStep): RecapLine[] => (st.participants ? st.participants.flatMap((p) => p.outcome ?? []) : (st.outcome ?? []));
  const lignesDeLaCascade = (c: PendingCascade): RecapLine[] => c.participants.flatMap(lignesDeLEtape);
  /** Une cascade close du jour où une étape du genre `kind` a des conséquences. */
  const aDesConsequences = (clos: PendingCascade[], kind: string) => clos.some((c) => c.participants.some((st) => st.kind === kind && lignesDeLEtape(st).length > 0));

  /** Joue la descente de `km` à la cadence `cadence` jusqu'à l'accostage, après 45 lignes de journal antérieures, en vidant
   *  le journal à chaque clôture de cascade : rend chaque journée poussée (halte, puis récit d'arrivée) avec les cascades
   *  closes depuis la précédente et l'état fluvial lu à la clôture de son `travelDay`. Les clôtures passent par la
   *  clôture injectée (journée jouée d'un trait) et par la validation d'étape (fenêtre, `advanceCascade`). */
  function descendre(km: number, cadence: 'commande' | 'jourParJour', contagieux: boolean, trace: Partial<MapRouteTrace>) {
    launch(false, km, trace);
    if (contagieux) set({ party: get().party.map((h, k) => (k === 0 ? { ...h, diseases: [contractDisease('verole-de-test', { incubation: 'instant', duration: enJours(5) })!] } : h)) });
    get().ecrireAuJournal(Array.from({ length: 45 }, (_, i) => entreeDeNarration(fixtureText(`ligne antérieure ${i}`))));
    const clos: PendingCascade[] = [];
    const vents: { vent: { force: string; direction: string }; pourcentageDuVent: number; derive: boolean }[] = [];
    const avantLaFin = (done: PendingCascade | null | undefined) => {
      if (!done) return;
      const river = get().travelPlan?.river;
      if (done.purpose === 'travelDay' && river) vents.push({ vent: { force: river.windForce!, direction: river.windDir! }, pourcentageDuVent: river.day?.forceDrift ? 0 : river.day?.pourcentageDuVent ?? 0, derive: !!river.day?.forceDrift });
      clos.push(done);
      set({ journal: [] });
    };
    const b = garanti(jeuBranche(), 'banc', 'jeu branché');
    setClotureDeCascade((done) => { avantLaFin(done); dispatchCascadeDone(b.get, b.set, done); });
    const ns = cascadeNs as unknown as Record<string, unknown>;
    const avancer = ns.advanceCascade as typeof cascadeNs.advanceCascade;
    vi.spyOn(ns, 'advanceCascade', 'get').mockReturnValue(((g, s) => { const d = avancer(g, s); avantLaFin(d); return d; }) as typeof cascadeNs.advanceCascade);
    const journees: { jour: TravelRecapDay; clos: PendingCascade[] }[] = [];
    let depuis = 0;
    banc.subscribe((s, p) => {
      const neuves = (s.travelPlan?.log ?? []).length > (p.travelPlan?.log ?? []).length ? s.travelPlan!.log!.slice((p.travelPlan?.log ?? []).length)
        : s.travelRecap && s.travelRecap !== p.travelRecap ? s.travelRecap.days : [];
      for (const jour of neuves) { journees.push({ jour, clos: clos.slice(depuis) }); depuis = clos.length; }
    });
    try {
      seedBattleRng(1);
      get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence });
      for (let jour = 0; jour < 8 && get().travelPlan; jour++) {
        draineCascade(get, 400);
        if (get().pendingRest) { get().fenetreValider('repos'); draineCascade(get, 400); }
      }
    } finally { vi.restoreAllMocks(); }
    expect(positionDuGroupe(get())?.lieu, 'la descente a accosté').toBe('B');
    return { journees, vents };
  }

  for (const cadence of ['commande', 'jourParJour'] as const) {
    it(`${cadence} : la journée porte EXACTEMENT les conséquences de ses cascades closes, Exposition et contagion comprises, et le vent du jour`, () => {
      const { journees, vents } = descendre(60, cadence, true, { riverPerils: [{ perilId: 'debris', chance: 100 }], riverExposure: { source: 'grande-ville-marais', mode: 'ingestion', chance: 100 } });
      expect(journees.length, 'deux jours : une halte, puis l’accostage').toBe(2);
      journees.forEach(({ jour, clos }, k) => {
        expect(clos.map((c) => c.purpose), `jour ${k + 1}`).toEqual(expect.arrayContaining(['travelDay', 'riverExposure']));
        expect(aDesConsequences(clos, 'maladie-hydrique'), `jour ${k + 1} : l’Exposition a des conséquences`).toBe(true);
        expect(jour.lines.map(({ entree }) => entree), `jour ${k + 1}`).toEqual(clos.flatMap(lignesDeLaCascade).map(({ entree }) => entree));
        expect(jour.river, `jour ${k + 1}`).toEqual(vents[k]);
      });
      expect(aDesConsequences(journees[0].clos, 'contagion'), 'la contagion du premier soir').toBe(true);
    });
  }

  it('un trajet de trois jours et plus pousse une journée par jour, au vent du jour, celle de l’accostage comprise', () => {
    const { journees } = descendre(150, 'commande', false, {});
    expect(journees.length).toBeGreaterThanOrEqual(3);
    for (const [k, { jour }] of journees.entries()) expect([jour.river?.vent.force, jour.kmTo > jour.kmFrom], `jour ${k + 1}`).toEqual([expect.any(String), true]);
    expect(journees[journees.length - 1].jour.kmTo, 'la dernière journée finit à l’accostage').toBe(150);
  });

  it('sans la règle « Navigation fluviale », le bateau arrive sans encombre : ni vent, ni barre, ni péril, au seul courant (MSRC 26 l.5 ; MSRC 29 l.21)', () => {
    launch(false, 60, { riverPerils: [{ perilId: 'debris', chance: 100 }], ecluses: 1 });
    const livre = livreDe(get().catalogue);
    banc.recomposer(catalogueDeTest({ ...livre, regles: { ...livre.regles, 'navigation-fluviale': false } }));
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    let franchies = 0;
    const genres = new Set<string>();
    for (let jour = 0; jour < 8 && get().travelPlan; jour++) {
      for (let i = 0; i < 400 && get().pendingCascade; i++) { genres.add(String(get().pendingCascade!.participants[get().pendingCascade!.cursor]?.kind)); avanceEtapeCascade(get); }
      franchies = get().travelPlan?.river?.eclusesFranchies ?? franchies;
      expect(get().travelPlan?.river?.windForce).toBeUndefined();
      if (get().pendingRest) get().fenetreValider('repos');
    }
    expect(positionDuGroupe(get())?.lieu).toBe('B');
    expect(franchies, 'l’écluse de la route, passée').toBe(1);
    expect([...genres].filter((g) => /fleuveNavigation|fleuveTestDePeril|fleuveVirement|vent/i.test(g))).toEqual([]);
    expect(get().travelRecap!.days.map((j) => [j.river, j.kmTo > j.kmFrom])).toEqual(get().travelRecap!.days.map(() => [undefined, true]));
  });
});

describe('#5167 — la halte d’une nuit sans jet attend le Test qui tient la main, puis la descente reprend', () => {
  it('un héros Brisé à la halte : le Test de fin de Round ouvert la nuit se valide, et la descente commandée arrive', () => {
    launch(false, 90);
    let brise = false;
    seedBattleRng(1);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    const tests: string[] = [];
    for (let garde = 0; garde < 50 && get().travelPlan; garde++) {
      if (get().pendingRest) {
        if (!brise) set({ party: get().party.map((h) => (h.id === 'r-otto' ? { ...h, conditions: [{ id: 'brise', value: 1 }] } : h)) });
        brise = true;
        get().fenetreValider('repos');
        continue;
      }
      const p = get().pendingCascade;
      expect(p, `la descente s’arrête à ${get().travelPlan?.kmDone} km sans fenêtre ouverte`).toBeTruthy();
      const etape = p!.participants[p!.cursor];
      if (etape) tests.push(`${etape.actorId}:${etape.label}`);
      avanceEtapeCascade(get, () => 1);
    }
    expect(tests, 'le Test du Brisé s’est ouvert en fenêtre').toContain('r-otto:Récupération du Brisé');
    expect(get().travelPlan, 'la descente est arrivée').toBeNull();
    expect(get().travelRecap?.status).toBe('arrived');
    expect(get().compagnies[0].routesFinies, 'la route finie').toEqual([{ route: get().worldMap!.routes[0].id, jour: dayIndex(get().gameTime - 1) }]);
  });
});

// #6551 — le jour sur la rivière tire la rencontre du jour par le même dé et le même applier que le jour à terre, sur la
// table que le modèle de l'édition nomme pour la rivière ; aucune sans table nommée. Les tables du jour sont posées en
// fixture. LDB 51 l.208 ; CRB 076 l.183
describe('rencontre du jour sur la rivière : la table que le modèle nomme pour la rivière (#6551)', () => {
  const rangee = (id: string) => ({ id, label: id, min: 1, max: 10 });
  /** Le jour sur la rivière sous l'édition `progression`, le dé du jour à la face de la route : la rangée tirée, aucune
   *  sans dé du jour. `avant` : ce qui survient avant le dé. */
  const tireeSurLaRiviere = (progression?: '5e', avant?: () => void) => {
    launch(false, 45, { perilDie: 3 });
    if (progression) set({ party: get().party.map((h) => ({ ...h, progression })) });
    banc.recomposer(avecLesTablesDuJour(get().catalogue, [
      { id: 'peripeties', rangee: rangee('rangee-des-peripeties') },
      { id: 'rencontres-de-route', lieu: 'route', rangee: rangee('rangee-de-la-route') },
      { id: 'rencontres-de-riviere', lieu: 'riviere', rangee: rangee('rangee-de-la-riviere') },
    ], progression ?? '4e'));
    const trajet = get().worldMap!.routes[0];
    set({ travelPlan: garanti(planDeDescente(get, trajet.id, lieuDeTest('A'), lieuDeTest('B'), trajet, 'barge-fluviale'), trajet.id, 'plan fluvial') });
    const duJour = buildRiverDayCascade(get, set, trajet).steps.find((s) => s.kind === 'rencontreDeVoyageDuJour');
    if (!duJour) return null;
    const tire = { ...duJour, table: { ...duJour.table!, result: { id: 'rencontre', roll: 3, die: 3, lines: [] } } };
    avant?.();
    const [tirage] = applierDe(tire.kind)!(get, set, tire, undefined, { steps: [tire], index: 0 })!.insert ?? [];
    if (!tirage) return null;
    const table = garanti(entreeDe('effectTables', tirage.table!.tableId, get().catalogue), tirage.table!.tableId, 'table tirée');
    return { kind: tirage.kind, rangee: table.entries[0].id };
  };

  it('édition 5e : le dé du jour fait tirer la table de rivière du modèle', () => {
    expect(tireeSurLaRiviere('5e')).toEqual({ kind: 'rencontreDeVoyage', rangee: 'rangee-de-la-riviere' });
  });

  it('le bateau coulé, ou la journée interrompue par une embuscade qui attend, le dé du jour ne fait plus rien rencontrer', () => {
    expect(tireeSurLaRiviere('5e', () => poserSurLaCoqueDuTrajet(banc, 'naufrage'))).toBeNull();
    expect(tireeSurLaRiviere('5e', () => set({ travelPlan: { ...get().travelPlan!, interrupted: true, interrupt: { kind: 'effects', effects: [] } } }))).toBeNull();
  });

  it('édition 4e : le modèle ne nomme aucune table pour la rivière, le jour fluvial ne tire rien', () => {
    expect(tireeSurLaRiviere()).toBeNull();
  });
});

// CRB 038 l.13. Reprendre au point où la journée de navigation a déjà fixé ses kilomètres.
it.each(['arrivée', 'naufrage', 'halte'] as const)('un minuit fluvial en 5e sous Aux Armes interrompt la traversée avant la suite (%s)', (issue) => {
  launch();
  banc.recomposer(composer(livreDe(get().catalogue), { coeur: '5e', regles: { 'maladie-mode': 'off', 'combat-aa-blessures': 'aa', 'voyage-heure-de-depart': false } }));
  const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale', { cadence: 'jourParJour' })!;
  const debut = issue === 'halte' ? 23 * 60 : 8 * 60;
  const jour = { kmFrom: 0, kmTo: issue === 'arrivée' ? plan.km : 0, hours: 24, lines: [] };
  get().party.forEach(feedFromMeal);
  const h = get().party[0];
  poserLesBlessures(h, { ...h.wounds, current: h.wounds.max - 1 });
  set({
    gameTime: debut, lastUpkeepDay: 0,
    travelPlan: { ...plan, river: { ...plan.river!, pendingFinish: { etape: 'exposition', jour } } },
  });
  if (issue === 'naufrage') {
    poserSurLaCoqueDuTrajet(banc, 'naufrage');
    set(avecLaPosition(get(), null));
  }
  continueRiverDayAfterExposure(get, set);
  expect(get().gameTime).toBe(MINUTES_PER_DAY);
  expect(get().travelPlan?.river?.pendingFinish?.etape).toBe('contagion');
  expect(get().pendingCascade?.purpose).toBe('riverExposure');
  set({ pendingCascade: structuredClone(get().pendingCascade), travelPlan: structuredClone(get().travelPlan) });
  const jets = draineCascade(get, 30, () => 1);
  expect(jets.filter((k) => k === 'recuperation')).toHaveLength(1);
  expect(get().party[0].wounds.current).toBe(h.wounds.max);
  expect(get().lastUpkeepDay).toBe(1);
  expect(get().gameTime).toBe(MINUTES_PER_DAY + (issue === 'halte' ? 18 * 60 : debut));
  if (issue === 'halte') expect(get().pendingRest?.travelHalt).toBe(true);
  else expect(get().travelPlan).toBeNull();
  // C11c, C12 (#7051)
  expect(get().journal.filter((e) => e.sorte === 'jalon'), 'l’accostage fluvial, ou le naufrage, a son jalon').toEqual({
    'arrivée': [entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('B'), nom: 'Altdorf' }, eaux: 'fleuve' })],
    naufrage: [
      entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }),
      { ...entreeDeJalon({ flux: 'naufrage', moment: 'cloture', rescapes: get().party.map(({ id, label }) => ({ id, nom: label! })), rivage: { id: lieuDeTest('A'), nom: get().worldMap!.places[0].label } }), deFixe: true },
    ],
    halte: [],
  }[issue]);
  if (issue === 'naufrage') expect(lieuDuGroupe(get())?.id, 'le groupe s’échoue au lieu le plus proche').toBe(lieuDeTest('A'));
});

// MSRC 28 l.22-25, MSRC 29 l.29-61 ; #4574 L2
describe('États du bateau fluvial : la coque du trajet en porte la seule vérité', () => {
  const coque = () => get().travelPlan!.vehicle!;
  const faitsDEtat = (a: readonly EntreeDuJournal[] | undefined) => (a ?? []).flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'etat' ? [e] : []));
  const rate = { roll: 99, target: 60, sl: drFixe(-4), success: verdictFixe(false) };
  const reussi = { roll: 5, target: 60, sl: drFixe(5), success: verdictFixe(true) };
  /** L'étape `kind` jouée par le premier héros, à l'issue `result` : rend l'issue de son applier. */
  function jouer(kind: CascadeStep['kind'], result: CascadeStep['result'], meta?: CascadeStep['meta']) {
    const step = {
      id: kind, kind, actorId: get().party[0].id, icon: 'nautique/vent' as const, label: fixtureText(kind), rollLabel: 'Voile',
      teste: TESTE_DE_TEST, base: 40, difficulty: 'accessible' as const, target: 60, result, interactive: true, ...(meta ? { meta } : {}),
    };
    return applierDe(kind)!(get, set, step, get().party[0], { steps: [step], index: 0 });
  }
  /** Le fait d'État `id` de valeur `valeur` sur la coque du trajet, au camp du groupe. */
  const etatDeLaCoque = (id: string, valeur: number) => expect.objectContaining({ sorte: 'fait', fait: expect.objectContaining({ genre: 'etat', id, cible: coque().id, camp: 'groupe', valeur }) });

  beforeEach(() => {
    launch(false, 45);
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
  });

  it('bateau de route, Critique au gréement : l’entrée du Critique de navire, puis « Dérive » sur la coque, que la journée suivante lit', () => {
    seedBattleRng(3);
    const applique = jouer('fleuveGreement', rate)?.applique ?? [];
    const i = applique.findIndex((e) => e.sorte === 'critiqueDeNavire');
    expect(applique[i]).toMatchObject({ sorte: 'critiqueDeNavire', critique: { localisation: 'greement' } });
    expect(applique[i + 1]).toEqual(etatDeLaCoque('derive', 1));
    expect(hasCondition(coque(), 'derive', get().catalogue)).toBe(true);
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'arriere' } } });
    const { steps } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    expect(reparationDeCommande(get)?.kind).toBe('fleuveReparationDeCommande');
    expect(malus(steps.find((s) => s.kind === 'fleuveNavigation')!).map((m) => [m.ref, m.value])).toEqual([[RULE_REF['navigation-greement'], -20]]); // MSRC 28 l.25
  });

  it('chavirage raté : « Chaviré » +1 sur la coque ; le redressement réussi le lève (−1)', () => {
    expect(faitsDEtat(jouer('fleuveChavirage', rate)?.applique)).toEqual([etatDeLaCoque('chavire', 1)]);
    expect(faitsDEtat(jouer('fleuveRedressement', reussi, { rightRound: 0, rightRounds: 3 })?.applique)).toEqual([etatDeLaCoque('chavire', -1)]);
    expect(hasCondition(coque(), 'chavire', get().catalogue)).toBe(false);
  });

  it('calfatage réussi d’une voie d’eau : « Voie d’eau » −1, « Réparation temporaire » +1, puis les Blessures rendues au dé, dans cet ordre', () => {
    poserSurLaCoqueDuTrajet(banc, 'voie-d-eau');
    poserLesBlessures(coque(), { ...coque().wounds, current: 30 });
    const calfatage: CascadeStep = {
      id: 'calfatage', kind: 'fleuveReparationDeBreche', actorId: get().party[0].id, icon: 'nautique/vent', label: fixtureText('calfatage'),
      rollLabel: 'Métier', teste: TESTE_DE_TEST, difficulty: 'accessible', target: 60, result: reussi,
    };
    const { etapes, applique } = appliquerEnChaine(get, set, calfatage, desEnSuite([7]), { hero: get().party[0] });
    expect(etapes.map((e) => e.de?.spec)).toEqual([undefined, { n: 1, sides: 10 }]);
    expect(applique.filter((e) => e.sorte === 'fait')).toEqual([
      etatDeLaCoque('voie-d-eau', -1),
      etatDeLaCoque('reparation-temporaire', 1),
      expect.objectContaining({ fait: expect.objectContaining({ genre: 'blessures', cible: coque().id, valeur: 7 }) }),
    ]);
  });

  describe('la mémoire des Critiques du navire de campagne (MSRC 29 l.29-61, MSRC 30 l.3-13)', () => {
    const embarquer = () => set({ travelPlan: buildRiverPlan(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')! });
    const subir = (localisation: string) => {
      subirLesCritiques(banc, { coqueId: coque().id, file: [{ id: localisation }] });
      set({ pendingCascade: null });
    };
    beforeEach(() => {
      set({ vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest() } });
      embarquer();
    });

    it('la brèche non colmatée fuit encore au voyage suivant ; colmatée, elle ne fuit plus et garde ses suites', () => {
      subir('coque');
      expect(get().vessel!.criticals).toEqual(['coque-fluvial']);
      const fuite = () => stacks(voyageShip(get, 'fluvial')!.hull, 'coque-percee', get().catalogue);
      expect(fuite()).toBe(1);
      jouer('fleuveReparationDeBreche', reussi);
      expect(get().vessel!.criticals).toEqual([]);
      expect(fuite()).toBe(0);
      set({ travelPlan: null });
      embarquer();
      expect(coque().critEntriesSuffered).toEqual([]);
      expect(stacks(coque(), 'coque-percee', get().catalogue)).toBe(0);
      expect(reparationTemporaireTient(get().vessel!)).toBe(true);
    });

    it('deux brèches : la première colmatée appelle le calfatage de la seconde (MSRC 29 l.59)', () => {
      subir('coque');
      subir('coque');
      expect(get().vessel!.criticals).toEqual(['coque-fluvial', 'coque-fluvial']);
      const { insert } = jouer('fleuveReparationDeBreche', reussi)!;
      expect(insert!.map((s) => s.kind)).toEqual(['fleuveReparationDeBreche']);
      expect([get().vessel!.criticals, stacks(coque(), 'coque-percee', get().catalogue)]).toEqual([['coque-fluvial'], 1]);
      expect(jouer('fleuveReparationDeBreche', reussi)!.insert).toEqual([]);
      expect(get().vessel!.criticals).toEqual([]);
    });

    it('la commande réparée oublie le Critique qui l’avait ôtée, et lui seul', () => {
      subir('greement');
      subir('coque');
      expect(get().vessel!.criticals).toEqual(['greement-fluvial', 'coque-fluvial']);
      jouer('fleuveReparationDeCommande', reussi);
      expect(get().vessel!.criticals).toEqual(['coque-fluvial']);
      expect(coque().critEntriesSuffered).toEqual(['coque-fluvial']);
    });

    it('arrivé la commande brisée, il repart à la dérive tant qu’elle n’est pas réparée ; réparée, il repart libre (MSRC 29 l.35-39)', () => {
      subir('greement');
      const repartir = () => { set({ travelPlan: null }); embarquer(); };
      const etats = () => coque().conditions.map((e) => e.id);
      repartir();
      expect(etats()).toEqual(['derive']);
      expect(voyageShip(get, 'fluvial')!.hull.conditions.map((e) => e.id)).toEqual(['derive']);
      jouer('fleuveReparationDeCommande', reussi);
      repartir();
      expect(etats()).toEqual([]);
    });

    it('le gouvernail brisé l’est encore au départ suivant (MSRC 29 l.43)', () => {
      subir('gouvernail');
      set({ travelPlan: null });
      embarquer();
      expect(coque().conditions.map((e) => e.id)).toEqual(['gouvernail-brise']);
    });

    it('la superstructure ne laisse pas d’avarie : rien au registre, aucune réparation à payer au port (MSRC 29 l.49-51)', () => {
      expect(ouvrirLesCritiques(get, set, { coqueId: coque().id, file: [{ id: 'superstructure' }] }).filter((e) => e.sorte === 'critiqueDeNavire')).toHaveLength(1);
      set({ pendingCascade: null });
      expect(get().vessel!.criticals ?? []).toEqual([]);
      expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparation).toEqual({ motif: 'hullIntact' });
      subir('coque');
      expect(devisDeChantier(get().vessel!, null, get().party, get().party, get().catalogue).refusReparation).not.toEqual({ motif: 'hullIntact' });
    });
  });

  it('échoué, renflouage raté : la journée ne progresse pas, son relevé le dit, et le renflouage se rouvre ; sa réussite lève « Échoué » (MSRC 29 l.55)', () => {
    poserSurLaCoqueDuTrajet(banc, 'echoue');
    runRiverDays(get, set);
    expect(draineCascade(get, 50, () => 100)).toContain('fleuveEchouageForce');
    const [jour] = get().travelPlan!.log!;
    expect(jour.kmTo).toBe(jour.kmFrom);
    expect(jour.river?.echoue).toBe(true);
    expect(hasCondition(coque(), 'echoue', get().catalogue)).toBe(true);
    const renflouage = buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveEchouageForce');
    expect(renflouage).toBeTruthy();
    expect(faitsDEtat(jouer('fleuveEchouageForce', reussi)?.applique)).toEqual([etatDeLaCoque('echoue', -1)]);
  });

  it('réparateur non piloté : la voie d’eau ouvre l’étape de calfatage, que la cascade résout d’office (#1508)', () => {
    banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), 'river-perils.json': {
      ...get().catalogue['river-perils.json'],
      perils: get().catalogue['river-perils.json'].perils.map((p) => (p.id === 'rochers' ? { ...p, onHit: { hullDamage: 0, holeChancePct: 100 } } : p)),
    } }));
    const lots = [{ uid: 'l1', cargoId: 'vin-eau-de-vie', enc: 5, basePriceGold: 1 }, { uid: 'l2', cargoId: 'laine-terre', enc: 7, basePriceGold: 1 }];
    set({ party: get().party.map((h) => ({ ...h, aiControlled: true })), vessel: { uid: 'navire-1', vehicleId: 'barge-fluviale', jauges: moralDeTest(), cargo: lots } });
    seedBattleRng(8);
    const detect = {
      id: 'river-peril-0', kind: 'fleuveEvitementDEcueil' as const, actorId: get().party[0].id, icon: 'nautique/louvoyage' as const, label: fixtureText('Évitement'),
      result: rate, meta: { perilId: 'rochers' },
    };
    const { applique } = appliquerEnChaine(get, set, detect, deMin);
    expect(get().vessel!.cargo, 'l’eau gâte la laine, pas le vin en tonneau (MSRC 29 l.61)').toEqual([lots[0]]);
    expect(faitsDe(applique).filter((f) => f.genre === 'chargement')).toMatchObject([{ cible: 'navire-1', contenu: 'cargaison', valeur: -7, total: 5 }]);
    expect(draineEtapes(get).map((e) => [e.kind, !!e.result]), 'le calfatage est jeté d’office').toEqual([['fleuveReparationDeBreche', true]]);
    const [calfatage] = get().journal.flatMap((e) => (e.sorte === 'jet' ? [e] : []));
    expect(hasCondition(coque(), calfatage.reussi ? 'reparation-temporaire' : 'naufrage', get().catalogue)).toBe(true);
  });

  it('chavirage sans barreur : « Naufrage » +1 sur la coque, à la source du chavirage sans barreur', () => {
    set({ party: get().party.map((h) => ({ ...h, skills: h.skills.filter((s) => s.id !== 'ramer' && s.id !== 'voile') })) });
    const plan = get().travelPlan!;
    set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'tres-fort', windDir: 'cote' } } });
    const { log } = buildRiverDayCascade(get, set, get().worldMap!.routes[0]);
    expect(faitsDEtat(log).filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'naufrage')).toEqual([
      expect.objectContaining({ source: { libelle: t('fleuve.chavirageSansBarreur') }, fait: { genre: 'etat', id: 'naufrage', cible: coque().id, camp: 'groupe', valeur: 1 } }),
    ]);
  });
});


describe('les écluses de la route (MSRC 24 l.5-36 ; MyEdO/game#7624)', () => {
  const embarquer = (ecluses: number, km = 45) => {
    launch(false, km, { ecluses });
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    set({ pendingCascade: null });
  };
  const ecluse = () => garanti(findRiverPeril('ecluse', get().catalogue)?.ecluse, 'ecluse', 'manœuvre');
  const coque = () => get().travelPlan!.vehicle!;
  const atteintes = () => buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.filter((s) => s.kind === 'fleuveEcluse').map((s) => s.id);
  const approche = (barreur: string | undefined) => {
    const step = { id: 'e', kind: 'fleuveEcluse' as const, icon: 'nautique/coque' as const, label: fixtureText('Écluse') };
    const barre = { id: 'b', kind: 'fleuveNavigation' as const, actorId: barreur, icon: 'nautique/coque' as const, label: fixtureText('Barre') };
    return applierDe('fleuveEcluse')!(get, set, step, undefined, { steps: [barre, step], index: 1 });
  };
  const manoeuvre = (dr: number, success = false) => {
    const step = {
      id: 'e-manoeuvre', kind: 'fleuveManoeuvreDEcluse' as const, actorId: 'r-otto', icon: 'nautique/coque' as const, label: fixtureText('Manœuvre'),
      result: { roll: 50, target: 40, sl: drFixe(dr), success: verdictFixe(success) },
    };
    const genres = (applierDe('fleuveManoeuvreDEcluse')!(get, set, step, get().party.find((h) => h.id === 'r-otto'), { steps: [step], index: 0 })?.insert ?? []).map((s) => s.kind);
    const { eclusesFranchies = 0, porteAbimee = 0 } = get().travelPlan!.river!;
    return { genres, franchies: eclusesFranchies, porteAbimee };
  };
  const tomber = (kind: 'fleuve-ecluse-choc' | 'fleuve-ecluse-porte' | 'fleuve-ecluse-heures' | 'fleuve-ecluse-blessures' | 'fleuve-ecluse-amende', total: number, meta?: CascadeStep['meta']) => {
    const step: CascadeStep = { id: 't', kind, icon: 'nautique/coque', label: fixtureText('Dé'), meta, de: { spec: { n: 1, sides: 10 }, result: { roll: total, total } } };
    return applierDe(kind)!(get, set, step, undefined, { steps: [step], index: 0 })?.insert ?? [];
  };
  const charpentier = (success: boolean, meta?: CascadeStep['meta']) => {
    const step = {
      id: 't', kind: 'fleuve-ecluse-travaux' as const, icon: 'voyage/reparer' as const, label: fixtureText('Travaux'), meta,
      result: { roll: 50, target: 30, sl: drFixe(0), success: verdictFixe(success) },
    };
    return applierDe('fleuve-ecluse-travaux')!(get, set, step, undefined, { steps: [step], index: 0 })?.insert ?? [];
  };

  it('chaque écluse franchie tire une fois la table que la route nomme (MSRC 25 l.3-5 ; MyEdO/game#6595)', () => {
    embarquer(2);
    expect(manoeuvre(0, true)).toMatchObject({ genres: [], franchies: 1 });
    embarquer(2);
    const carte = get().worldMap!;
    const id = garanti(collectionDuCatalogue('effectTables', get().catalogue).find((table) => table.nature === 'rencontre'), 'rencontre', 'table').id as Id<'table', 'tiree'>;
    set({ worldMap: { ...carte, routes: carte.routes.map((r) => ({ ...r, rencontresALEcluse: { id } })) } });
    expect(manoeuvre(0, true)).toMatchObject({ genres: ['rencontreDeVoyage'], franchies: 1 });
    expect(manoeuvre(0, true)).toMatchObject({ genres: ['rencontreDeVoyage'], franchies: 2 });
  });

  it('sans barreur au jour, qui manœuvre est au choix du groupe, le plus agile proposé (LDB 12 l.189)', () => {
    embarquer(1);
    set({ party: get().party.filter((h) => h.id !== 'r-gunnar') });
    const [manoeuvreur] = garanti(approche(undefined)?.insert, 'ecluse', 'Test de la manœuvre');
    const meilleur = garanti(testeurPrevu({ membres: get().party }, { characteristic: 'agilite' }), 'agilite', 'le plus agile');
    expect([manoeuvreur.actorId, candidatsDeLEtape(manoeuvreur)?.map((c) => c.id).sort()]).toEqual([meilleur.id, get().party.map((h) => h.id).sort()]);
  });

  it('jalonnent la route : seules celles que la journée atteint se présentent, et la franchie ne revient pas', () => {
    embarquer(1, 4500);
    expect(atteintes()).toEqual([]);
    embarquer(2, 1);
    expect(atteintes()).toEqual(['fleuve-ecluse-0', 'fleuve-ecluse-1']);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, eclusesFranchies: 1 } } });
    expect(atteintes()).toEqual(['fleuve-ecluse-1']);
  });

  it('le batelier passe sans Test ; tout autre barreur jette l’Agilité à la Difficulté du livre', () => {
    embarquer(1);
    expect(approche('r-otto')?.insert).toMatchObject([{ kind: 'fleuveManoeuvreDEcluse', actorId: 'r-otto', teste: { characteristic: 'agilite' }, difficulty: ecluse().difficulty }]);
    expect(get().travelPlan!.river!.eclusesFranchies ?? 0).toBe(0);
    const passe = approche('r-gunnar');
    expect([passe?.insert ?? [], get().travelPlan!.river!.eclusesFranchies]).toEqual([[], 1]);
  });

  it('réussie, le bateau est dedans ; manquée, chaque DR a son palier : le choc à la coque, la porte abîmée, et le bateau dedans ou à représenter', () => {
    embarquer(1);
    expect(manoeuvre(2, true)).toEqual({ genres: [], franchies: 1, porteAbimee: 0 });
    for (const { drMin = -9, chocs, porte = 0, entre } of ecluse().paliers) {
      for (const [k, { hullDamage, echouageChancePct }] of chocs.entries()) {
        embarquer(1);
        const avant = coque().wounds.current;
        const issue = manoeuvre(drMin);
        const genres = chocs.length === 1 ? issue.genres : tomber('fleuve-ecluse-choc', k + 1, { dr: drMin }).map((s) => s.kind);
        if (chocs.length > 1) expect(issue.genres).toEqual(['fleuve-ecluse-choc']);
        expect(avant - coque().wounds.current).toBe(Math.max(0, hullDamage - BE_DE_LA_BARGE));
        const abimee = Math.max(0, porte - ecluse().bonusDEndurance);
        expect(get().travelPlan!.river!.porteAbimee ?? 0).toBe(abimee);
        expect(get().travelPlan!.river!.eclusesFranchies ?? 0).toBe(entre ? 1 : 0);
        expect(genres, `DR ${drMin}`).toEqual([...(echouageChancePct ? ['fleuve-chance-echouage'] : []), ...(abimee ? ['fleuve-ecluse-porte'] : []), ...(entre ? (abimee ? ['fleuve-ecluse-travaux'] : []) : ['fleuveEcluse'])]);
      }
    }
  });

  it('la porte abîmée retient le bateau jusqu’à la fin des travaux, puis le groupe paie chaque point et l’amende', () => {
    embarquer(1);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, porteAbimee: 12 } } });
    const { genres } = manoeuvre(1, true);
    expect(genres).toEqual(['fleuve-ecluse-travaux']);
    expect(charpentier(false, { rendues: 2 })).toMatchObject([{ kind: 'fleuve-ecluse-heures', meta: { rendues: 2, reussi: false } }]);
    expect(tomber('fleuve-ecluse-heures', 4, { rendues: 2, reussi: false }), 'manqué, ses heures passent et le Test recommence').toMatchObject([{ kind: 'fleuve-ecluse-travaux', difficulty: ecluse().travaux.difficulty, meta: { rendues: 2 } }]);
    const [premier, second] = [...tomber('fleuve-ecluse-heures', 6, { reussi: true }), ...tomber('fleuve-ecluse-blessures', 7)];
    expect([premier?.kind, second?.kind, second?.meta]).toEqual(['fleuve-ecluse-blessures', 'fleuve-ecluse-travaux', { rendues: 7 }]);
    expect(get().travelPlan!.river!.heuresDues).toBe(10);
    expect(tomber('fleuve-ecluse-blessures', 5, { rendues: 7 })[0]?.kind).toBe('fleuve-ecluse-amende');
    const avant = toBrass(totalDesBourses(get().party));
    tomber('fleuve-ecluse-amende', 3);
    expect(avant - toBrass(totalDesBourses(get().party))).toBe(12 * ecluse().travaux.brassParPoint + toBrass({ gold: 3, silver: 0, brass: 0 }));
    expect(get().travelPlan!.river!.porteAbimee).toBeUndefined();
  });

  it('l’amende prend ce que porte le pot, jamais la bourse d’un membre à gages (MyEdO/game#7875)', () => {
    const { composition } = catalogueDuProcessus();
    rouvrirLeBanc({ catalogue: catalogueAvec({}, { ...composition, regles: { ...composition.regles, 'solde-des-hommes-de-main': true } }) });
    embarquer(1);
    set({
      travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, porteAbimee: 12 } },
      party: get().party.map((h, i) => withBourseMoney(i ? { ...h, gages: { payeeJusqua: 9999 } } : h, fromBrass(i ? 24000 : 100), idsDeTest)),
    });
    tomber('fleuve-ecluse-amende', 3);
    expect(get().party.map((h) => toBrass(bourseOf(h)))).toEqual(get().party.map((_, i) => (i ? 24000 : 0)));
  });

  it('la porte détruite, dehors, se remplace d’abord ; l’amende payée, le bateau se représente', () => {
    embarquer(1);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, porteAbimee: 12 } } });
    tomber('fleuve-ecluse-porte', 12);
    expect(approche('r-otto')?.insert?.map((s) => s.kind), 'elle tient encore').toEqual(['fleuveManoeuvreDEcluse']);
    tomber('fleuve-ecluse-porte', 11);
    expect(approche('r-otto')?.insert).toMatchObject([{ kind: 'fleuve-ecluse-travaux', meta: { dehors: true } }]);
    expect(tomber('fleuve-ecluse-heures', 6, { dehors: true, reussi: true })).toMatchObject([{ kind: 'fleuve-ecluse-blessures', meta: { dehors: true } }]);
    expect(tomber('fleuve-ecluse-blessures', 12, { dehors: true })).toMatchObject([{ kind: 'fleuve-ecluse-amende', meta: { dehors: true } }]);
    expect(tomber('fleuve-ecluse-amende', 3, { dehors: true }).map((s) => s.kind)).toEqual(['fleuveEcluse']);
    expect(get().travelPlan!.river).toMatchObject({ porteAbimee: undefined, blessuresDeLaPorte: undefined });
    expect(get().travelPlan!.river!.eclusesFranchies ?? 0).toBe(0);
  });

  it('les heures dues au-delà de la journée passent aux suivantes', () => {
    launch(false, 4500);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const journee = baseHoursPerDay(get().worldMap!);
    set({ travelPlan: { ...get().travelPlan!, river: { ...get().travelPlan!.river!, heuresDues: journee + 3 } } });
    draineCascade(get);
    expect(get().travelPlan!.kmDone, 'la journée entière à quai').toBe(0);
    expect(get().travelPlan!.river!.heuresDues).toBe(3);
  });
});
