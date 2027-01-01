/** Le trajet à terre, son allure et ses périls d’auteur. */
import { TABLES_DE_VOYAGE } from '../engine/travelTables';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { catalogueDuJeu5e } from './banc.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { seedBattleRng } from './battleRng';
import { bonus } from '../engine/characteristics';
import { garanti } from '../lib/garanti';
import { PERIPETIE_EREINTANTE } from '../engine/profilsDeVoyageDeTest.testkit';
import { type WorldMap } from './worldMap';
import { campaignStart } from '../engine/clock';
import { allumerLesEtapes, reglerLaPartie } from './reglesDeLaPartie.testkit';
import { runFlow } from './effets/effets';
import { setCadence } from '../engine/cadence';
import { setDesFixes, resetDesFixes } from '../engine/fixedDie';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import type { Effect, FlowDeScene } from '../data/schemas/defs-scenes/effets';
import { buildStageSteps } from './travelPostes';
import { verserEnBourse } from './bourse.testkit';
import { modificateurDeDifficulte, montantDe, type Combatant } from '../engine/types';
import { applierDe } from './cascade';
import { testeurPrevu } from './jetDeGroupe';
import { inexplique, soutienDe, draineCascade, draineEtapes, avanceEtapeCascade } from './cascade.testkit';
import { refusPersonneNePeutTenter, skillBaseValue, testValue } from '../engine/skills';
import { lignesDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { ligneAllureForcee } from '../engine/vehicle';
import { entreeDeDonnee, type EntreeDuJournal } from '../engine/journal';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { banc, get, hero, map, poserLesTablesDuVoyage, ration, rouvrirLeBanc, sceneA, sceneB, set, setup } from './trajetATerre.testkit';

beforeEach(() => rouvrirLeBanc());

describe('#341 — breakdown de mods sur les rangées BATCH d’activité (source unique avec le mono)', () => {
  it('Pluie diluvienne : Plein air porte la ligne « Météo » ; carto (Métier=Dex) la ligne « Tests physiques »', () => {
    allumerLesEtapes();
    const hOut = hero({ id: 'hOut', travelRole: { activityId: 'plein-air' }, skills: [{ id: 'survie-en-exterieur', advances: 20 } as never] });
    const hCarto = hero({ id: 'hCarto', travelRole: { activityId: 'etablir-cartes' }, skills: [{ id: 'metier', spec: 'cartographe', advances: 20 } as never] });
    set({ party: [hOut, hCarto], travelPlan: {
      routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false, etapes: 1,
      postes: { hOut: { activityId: 'plein-air' }, hCarto: { activityId: 'etablir-cartes' } },
    } as never });
    const steps = buildStageSteps(get, set, 'groupe', 'pluie-diluvienne', 'ete', 0);
    const batch = steps.find((s) => s.kind === 'etapePosteEnBande')!;
    const outPart = batch.participants!.find((p) => p.id === 'hOut')!;
    const cartoPart = batch.participants!.find((p) => p.id === 'hCarto')!;
    expect(cartoPart.teste).toEqual({ skill: { id: 'metier', spec: 'cartographe' } });
    expect(outPart.mods?.filter((m) => m.ref?.category === 'weatherConditions').map((m) => m.value)).toEqual([-20]); // Plein air -20 (EDOC 053 l.15)
    expect(lignesDe(cartoPart.mods, { category: 'weatherConditions', id: 'pluie-diluvienne' }).map((m) => m.value)).toEqual([-10]); // EDOC 052 l.33, carac Dex
  });

  /** #1153 L2bis (sonde du juge B3) : la rangée batch monte sa ligne par le MONTEUR — un `mods` posé
   *  APRÈS l'étalement l'écrasait, et l'écart météo repartait en chip « autres ». */
  it('la rangée d’Étape n’a AUCUNE part anonyme : base nue, chips météo, cible et écrêtage du monteur', () => {
    allumerLesEtapes();
    const hOut = hero({ id: 'hOut', travelRole: { activityId: 'plein-air' }, skills: [{ id: 'survie-en-exterieur', advances: 20 } as never] });
    const hCarto = hero({ id: 'hCarto', travelRole: { activityId: 'etablir-cartes' }, skills: [{ id: 'metier', spec: 'cartographe', advances: 20 } as never] });
    set({ party: [hOut, hCarto], travelPlan: {
      routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false, etapes: 1,
      postes: { hOut: { activityId: 'plein-air' }, hCarto: { activityId: 'etablir-cartes' } },
    } as never });
    const batch = buildStageSteps(get, set, 'groupe', 'pluie-diluvienne', 'ete', 0).find((s) => s.kind === 'etapePosteEnBande')!;
    expect(batch.participants!.length).toBeGreaterThan(1);
    for (const part of batch.participants!) {
      const st = { base: part.base, target: part.target, mods: part.mods, difficulty: part.difficulty, clamped: part.clamped } as never;
      expect(inexplique(st), `rangée ${part.id} : chip « autres » = un monteur qui ment`).toBe(0);
      // …et les chips météo sont bien LÀ (le résidu nul ne vient pas d'une ligne vidée de ses mods).
      expect(part.mods?.length ?? 0).toBeGreaterThan(0);
    }
  });
});

/**
 * #1153 L2bis — l'étape-jet insérée par une péripétie pose le Niveau de Compétence NU (`LDB 09 l.17`)
 * et sort le Soutien (LDB 12 l.187-200) en ligne de mod NOMMÉE ; la CIBLE reste dérivée de la valeur
 * SOUTENUE (l.189-190), au point près. Un meneur sous ÉTAT le PROUVE : la pénalité d'État sépare la
 * nue (`skillBaseValue`) de la valeur jetée (`testValue`), qu'une base fondue confondrait.
 */
describe('Péripétie terrestre — base NUE + Soutien NOMMÉ, cible invariante (#1153 L2bis)', () => {
  /** La rangée `rangeeId` de la table des péripéties (LDB 51 l.210-221) tirée : son applier joue sa conséquence, dont le
   *  Test attend le joueur. */
  const peripetieTestee = (rangeeId: string) => {
    const step = { id: 'p', kind: 'rencontreDeVoyage', meta: { tirageDeRencontre: 'p' }, table: { tableId: 'peripeties', result: { id: rangeeId, roll: 4, die: 4, lines: [] } } } as never;
    applierDe('rencontreDeVoyage')!(get, set, step, undefined, { steps: [step], index: 0 });
    return garanti(testOuvert(get()), rangeeId, 'Test de la péripétie');
  };

  it('Péripétie au Test de Survie : `base` = Survie NUE du meneur EMPOISONNÉ, chip « Soutien », cible = valeur soutenue', () => {
    const lead = hero({ id: 'lead', skills: [{ id: 'survie-en-exterieur', advances: 25 } as never], conditions: [{ id: 'empoisonne', value: 1 }] as never });
    // DEUX soutiens (+20) : le Soutien ne compense pas exactement l'État (−10), donc une base FONDUE
    // ne peut pas se faire passer pour la nue par coïncidence arithmétique.
    const aide = hero({ id: 'aide', skills: [{ id: 'survie-en-exterieur', advances: 3 } as never] });
    const aide2 = hero({ id: 'aide2', skills: [{ id: 'survie-en-exterieur', advances: 2 } as never] });
    setup(map({ perilDie: 8 }), [lead, aide, aide2]);
    poserLesTablesDuVoyage(PERIPETIE_EREINTANTE);
    set({ travelPlan: { routeId: 'r1', fromPlaceId: 'pa', toPlaceId: 'pb', mode: 'pied', hoursPerDay: 6, km: 12, kmDone: 0, diseasesAtStart: [], interrupted: false } as never });

    const nue = skillBaseValue(lead, { skill: { id: 'survie-en-exterieur' } });
    const jetee = testValue(lead, { skill: { id: 'survie-en-exterieur' } });
    expect(jetee, 'l’État mord le jet, pas le Niveau de Compétence').toBeLessThan(nue);
    const soutien = testeurPrevu({ membres: get().party, impose: lead }, { skill: { id: 'survie-en-exterieur' } })!.support;
    expect(soutien.bonus, 'le camarade éligible soutient (EDOC 054 l.16)').toBeGreaterThan(0);

    const st = peripetieTestee('peripetie-ereintante');
    expect(st.actorId).toBe('lead');
    expect(st.base, 'Niveau de Compétence NU (LDB 09 l.17)').toBe(nue);
    expect(soutienDe(st), 'le Soutien est une ligne de mod NOMMÉE').toBe(soutien.bonus);
    // CIBLE INVARIANTE : la valeur SOUTENUE + la Difficulté Accessible (+20) — inchangée par la migration.
    expect(st.target).toBe(jetee + soutien.bonus + modificateurDeDifficulte('accessible', '4e'));
    // CLIQUET « zéro chip anonyme » : l'État est NOMMÉ lui aussi, il ne reste aucun écart muet.
    expect(inexplique(st), 'aucune chip « autres » : États compris, tout est nommé').toBe(0);
  });
});

/**
 * #1153 L2bis (sondes du juge B1/B4) — l'attelage forcé au fil des kilomètres : chaque km REDEMANDE le
 * même Test de Conduite d'attelage, avec le MÊME conducteur soutenu (`LDB 12 l.189` : « le Personnage
 * qui possède la plus forte chance de réussite lance les dés. Chaque Personnage qui apporte son
 * soutien octroie un bonus de +10 au Test ») — les passagers sont adjacents (l.196) et ce Test n'est
 * pas une résistance (l.197). La pénalité de −10/km (`EDOC 044 l.48`) est fondue dans la valeur et
 * NOMMÉE une seule fois.
 */
describe('#1153 — allure forcée : km suivant et reprise de contrôle, une seule grandeur', () => {
  beforeEach(() => setDesFixes(true));
  afterEach(() => resetDesFixes());
  function attelage(avances: number): { lead: Combatant; aide: Combatant } {
    const lead = hero({ id: 'lead', label: 'Lead', skills: [{ id: 'conduite-d-attelage', advances: avances } as never] });
    const aide = hero({ id: 'aide', label: 'Aide', skills: [{ id: 'conduite-d-attelage', advances: 5 } as never] });
    return { lead, aide };
  }

  function ouvreJournee(avances = 40): void {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const { lead, aide } = attelage(avances);
    banc.setState({ party: [lead, aide], gameTime: campaignStart(), travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
    get().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap: { id: 'c', label: 'c', places: [
      { id: 'pa', label: 'A', pos: { x: 0, y: 0 }, scene: { id: 'lieu-a-scene' } },
      { id: 'pb', label: 'B', pos: { x: 70, y: 0 }, scene: { id: 'lieu-b-scene' } },
    ], routes: [{ id: 'r1', a: { id: 'pa' }, b: { id: 'pb' }, km: 20, modes: ['diligence', 'pied'], perilDie: 0 }] } as WorldMap, projet: null });
    banc.setState({ gameTime: campaignStart() });
    verserEnBourse(get, set, 'lead', { gold: 500, silver: 0, brass: 0 });
    get().partirEnVoyage('r1', 'diligence', { allure: 'galop', cadence: 'jourParJour' });
  }

  it('1ᵉʳ km : base NUE, Soutien NOMMÉ, aucune chip anonyme', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const picked = testeurPrevu({ membres: get().party }, { skill: { id: 'conduite-d-attelage' } })!;
    expect(st.base).toBe(skillBaseValue(get().party.find((h) => h.id === picked.id)!, { skill: { id: 'conduite-d-attelage' } }));
    expect(soutienDe(st)).toBe(picked.support.bonus);
    expect(st.target).toBe(picked.value + modificateurDeDifficulte('intermediaire', '4e'));
    expect(inexplique(st)).toBe(0);
  });

  it('le conducteur que le groupe désigne au 1ᵉʳ km garde les rênes au km suivant (LDB 12 l.189 ; EDOC 044 l.48)', () => {
    ouvreJournee();
    const st = () => get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    expect(st().actorId, 'le plus fort est proposé').toBe('lead');
    get().jetRegler('cascade', 'participants', ['aide'], st().id);
    expect(st().actorId).toBe('aide');
    const designe = st();
    const reussi = { ...designe, result: { roll: 5, target: designe.target!, sl: 3, success: true } } as typeof designe;
    const aide = get().party.find((h) => h.id === 'aide')!;
    const out = applierDe('rythmeForceATerre')!(get, set, reussi, aide, { steps: [reussi], index: 0 });
    const km2 = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerre')!;
    expect(km2.actorId).toBe('aide');
    expect(km2.candidats, 'le conducteur ne se désigne qu’une fois').toBeUndefined();
  });

  it('2ᵉ km : le −10/km est NOMMÉ une seule fois et la cible ne le compte pas deux fois (B1)', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const picked = testeurPrevu({ membres: get().party }, { skill: { id: 'conduite-d-attelage' } })!;
    // Le km courant RÉUSSIT → l'applier insère le km suivant (`galloped = 1`, pénalité −10).
    const reussi = { ...st, result: { roll: 5, target: st.target!, sl: 3, success: true } } as typeof st;
    const out = applierDe('rythmeForceATerre')!(get, set, reussi, get().party[0], { steps: [reussi], index: 0 });
    const km2 = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerre')!;
    expect(km2, 'le kilomètre suivant s’insère').toBeTruthy();
    expect(km2.base, 'base NUE : ni le Soutien ni la pénalité ne s’y cachent').toBe(skillBaseValue(get().party.find((h) => h.id === picked.id)!, { skill: { id: 'conduite-d-attelage' } }));
    expect(lignesDe(km2.mods, refDeRegle('allure-forcee-attelage'))).toEqual([ligneAllureForcee(1)]);
    expect(soutienDe(km2)).toBe(picked.support.bonus);
    expect(km2.target).toBe(picked.value + montantDe(ligneAllureForcee(1)!) + modificateurDeDifficulte('intermediaire', '4e'));
    expect(inexplique(km2), 'aucune chip « autres » : le −10 compte UNE fois').toBe(0);
  });

  it('sous le cœur 5e, le km suivant porte sa pénalité au DR du Test, jamais à sa cible (CRB 116 l.17-19 ; CRB 024 l.58-63)', () => {
    rouvrirLeBanc({ catalogue: catalogueDuJeu5e() });
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const reussi = { ...st, result: { roll: 5, target: st.target!, sl: 3, success: true } } as typeof st;
    const out = applierDe('rythmeForceATerre')!(get, set, reussi, get().party[0], { steps: [reussi], index: 0 });
    const km2 = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerre')!;
    expect([km2.meta?.modificateurDR, km2.target, lignesDe(km2.mods, refDeRegle('allure-forcee-attelage'))]).toEqual([-1, st.target, []]);
  });

  /** La journée jouée, le km raté d'un cheveu et chaque bête tombée à `d100`, son dé de Blessures à 9 ; rend les étapes
   *  des bêtes et le journal. EDOC 044 l.48, l.72 */
  function repasserAuPas(d100: number) {
    ouvreJournee();
    const cible = garanti(get().pendingCascade!.participants[0].target, 'km', 'cible du km');
    const avant = get().journal.length;
    const des: Record<string, number> = { rythmeForceATerre: cible + 1, rythmeForceATerreBete: d100, rythmeForceATerreBeteBlessures: 9 };
    const etapes = draineEtapes(get, 60, (e) => des[e.kind]).filter((e) => e.kind.startsWith('rythmeForceATerreBete'));
    return { etapes, entrees: get().journal.slice(avant) };
  }
  /** Ce que chaque bête du transporteur perd, dans l'ordre du journal : son genre et sa valeur. #6875 */
  const pertesDesBetes = (entrees: readonly EntreeDuJournal[]) => entrees.flatMap((e) => (e.sorte === 'fait' && ['attelage-1', 'attelage-2'].includes(e.fait.cible) && (e.fait.genre === 'etat' || e.fait.genre === 'blessures') ? [[e.fait.genre, e.fait.valeur]] : []));

  it.each([
    ['réussite', 5, []], ['échec', 50, [['etat', 1]]], ['Échec Impressionnant', 90, [['etat', 2]]],
  ] as const)('%s d’une bête repassée au pas : un Test du monde par bête, posé, puis ses États (EDOC 044 l.48, EDOC 044 l.72)', (_nom, d100, attendu) => {
    const { etapes, entrees } = repasserAuPas(d100);
    expect(etapes.map((e) => e.meta?.beteLiee), 'chacune la sienne').toEqual(['attelage-1', 'attelage-2']);
    expect(etapes.map((e) => [e.kind, e.worldOwner, e.target])).toEqual([['rythmeForceATerreBete', true, 45], ['rythmeForceATerreBete', true, 45]]);
    expect(entrees, 'le retour au pas').toContainEqual(expect.objectContaining({ sorte: 'geste', geste: { verbe: 'repasserAuPas' } }));
    expect(pertesDesBetes(entrees)).toEqual([...attendu, ...attendu]);
  });

  it('Échec Stupéfiant d’une bête : son dé de Blessures s’ouvre après son Test, moins son Bonus d’Endurance (EDOC 044 l.72)', () => {
    const { etapes, entrees } = repasserAuPas(100);
    expect(etapes.map((e) => [e.kind, e.de?.spec])).toEqual([
      ['rythmeForceATerreBete', undefined], ['rythmeForceATerreBeteBlessures', { n: 1, sides: 10 }],
      ['rythmeForceATerreBete', undefined], ['rythmeForceATerreBeteBlessures', { n: 1, sides: 10 }],
    ]);
    expect(pertesDesBetes(entrees)).toEqual([['etat', 2], ['blessures', -5], ['etat', 2], ['blessures', -5]]);
  });

  /** L'Échec Stupéfiant (−6 DR) du km ouvert : l'étape du tirage des Problèmes de véhicule, sa rangée `id` tirée. EDOC 044 l.72 */
  function problemeTire(id: string) {
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const rate = { ...st, result: { roll: 99, target: st.target!, sl: -6, success: false } } as typeof st;
    const [tirage, ...reste] = (applierDe('rythmeForceATerre')!(get, set, rate, get().party[0], { steps: [rate], index: 0 })?.insert ?? []).filter((e) => e.kind !== 'rythmeForceATerreBete');
    expect(reste, 'le tirage suit les Tests des bêtes').toEqual([]);
    expect(tirage).toMatchObject({ kind: 'rythmeForceATerreVehicule', actorId: 'lead', table: { tableId: 'problemes-vehicule' } });
    return { ...tirage, table: { ...tirage.table!, result: { id, roll: 1, die: 1, lines: [] } } } as typeof st;
  }
  const jouerLeProbleme = (id: string) => {
    const tiree = problemeTire(id);
    return applierDe('rythmeForceATerreVehicule')!(get, set, tiree, get().party[0], { steps: [tiree], index: 0 });
  };
  const probleme = (id: string) => entreeDeDonnee({ category: 'effectTableRows', id }, { nature: 'problemeDeVehicule', vehicule: nomDe(get().travelPlan!.vehicle!) });
  const coque = () => get().travelPlan!.vehicle!;
  const D2D10 = { n: 2, sides: 10 };
  const desOuverts = () => (get().pendingCascade?.participants ?? []).filter((e) => e.kind === 'operationsDe' && !e.de!.result).map((e) => [e.actorId, e.de!.spec]);
  /** Le km raté de 6 DR, joué par la porte, tire la rangée du d100 `d100` ; rend les entrées dites depuis. EDOC 044 l.72 */
  function raterLeKm(d100: number): readonly EntreeDuJournal[] {
    ouvreJournee(5);
    const avant = get().journal.length;
    const jouees = [100, 50, 50, d100].map((de) => avanceEtapeCascade(get, () => de));
    expect(jouees, 'le km, ses deux bêtes, le tirage du Problème').toEqual(['rythmeForceATerre', 'rythmeForceATerreBete', 'rythmeForceATerreBete', 'rythmeForceATerreVehicule']);
    return get().journal.slice(avant);
  }
  const etatsDe = (c: Combatant) => c.conditions.map((e) => e.id);
  const etapeEnCours = () => get().pendingCascade?.participants[get().pendingCascade!.cursor];

  it('EDOC 044 l.72 — un Échec ordinaire du conducteur ne tire aucun Problème de véhicule', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const rate = { ...st, result: { roll: 99, target: st.target!, sl: -5, success: false } } as typeof st;
    expect(applierDe('rythmeForceATerre')!(get, set, rate, get().party[0], { steps: [rate], index: 0 })?.insert?.some((e) => e.kind === 'rythmeForceATerreVehicule')).toBe(false);
  });

  it('EDOC 044 l.103 — plus personne ne peut tenir les rênes : l’attelage Incontrôlable devient un Accident, sans jet', () => {
    ouvreJournee();
    const tiree = problemeTire('incontrolable');
    // Le conducteur et son aide tombent Inconscients pendant le km (LDB 16 l.113).
    banc.setState({ party: get().party.map((h) => ({ ...h, conditions: [...h.conditions, { id: 'inconscient', value: 1 }] })) });
    const out = applierDe('rythmeForceATerreVehicule')!(get, set, tiree, get().party[0], { steps: [tiree], index: 0 });
    expect(out?.insert ?? [], 'aucune reprise de contrôle à jouer').toEqual([]);
    expect(out?.applique?.slice(0, 3)).toEqual([
      probleme('incontrolable'),
      { sorte: 'refus', raison: refusPersonneNePeutTenter({ skill: { id: 'conduite-d-attelage' } }) },
      probleme('accident'),
    ]);
    expect(desOuverts()).toEqual([[undefined, D2D10], ['lead', D2D10], ['aide', D2D10]]);
  });

  it('EDOC 044 l.93 — « Endommagé » : la coque garde ses Blessures, ne roule plus qu’au pas, et nul n’est blessé', () => {
    ouvreJournee();
    const [intacte, indemnes] = [coque().wounds.current, get().party.map((h) => h.wounds.current)];
    const out = jouerLeProbleme('endommage');
    expect(out?.applique?.[0]).toEqual(probleme('endommage'));
    expect(etatsDe(coque())).toEqual(['vehicule-endommage']);
    expect([coque().wounds.current, get().party.map((h) => h.wounds.current)]).toEqual([intacte, indemnes]);
  });

  it('EDOC 044 l.95 — « Cassé » au pas de course se traite comme un Accident : ses dés tombés, la coque hors d’usage, chaque occupant blessé', () => {
    const dites = raterLeKm(80);
    expect(dites.filter((e) => e.sorte === 'donnee')).toMatchObject([probleme('casse'), probleme('accident')]);
    const [intacte, indemnes] = [coque().wounds.current, get().party.map((h) => h.wounds.current)];
    expect(etatsDe(coque()), 'rien avant la chute des dés').toEqual([]);
    expect(desOuverts(), 'la coque et chaque occupant ont le leur').toEqual([[undefined, D2D10], ['lead', D2D10], ['aide', D2D10]]);
    const roulante = coque();
    avanceEtapeCascade(get, () => 20);
    expect(etatsDe(coque())).toEqual(['vehicule-hors-d-usage']);
    expect(coque().wounds.current).toBe(Math.max(0, intacte - (20 - bonus(roulante.characteristics.endurance))));
    for (let pas = 0; pas < 10 && desOuverts().length; pas++) avanceEtapeCascade(get, () => 20);
    draineCascade(get);
    get().party.forEach((h, i) => expect(h.wounds.current, h.id).toBeLessThan(indemnes[i]));
  });

  describe('« Cassé » sans l’Accident de la course (EDOC 044 l.93)', () => {
    poserLeDataset('effectTables', (l) => l.map((table) => (table.id !== TABLES_DE_VOYAGE.vehicule ? table : { ...table, entries: table.entries.map((r) => (r.id === 'casse' ? { ...r, plusViteQueLaMarche: undefined } : r)) })) as never);
    it.each([[95, true], [1, false]])('qui mène l’attelage, seul, tâche de ne pas tomber de 2 mètres : au dé %i, chute %s', (d100, chute) => {
      raterLeKm(80);
      const [avant, roulante] = [get().party.map((h) => h.wounds.current), coque()];
      const epreuves: unknown[] = [];
      for (let e = etapeEnCours(); e && ['operationsDe', 'testDeclencheEnBande', 'chuteDe'].includes(e.kind); e = etapeEnCours()) {
        if (e.kind === 'testDeclencheEnBande') epreuves.push(...e.participants!.map((r) => [r.id, r.teste, r.difficulty]));
        avanceEtapeCascade(get, (x) => (x.de ? 5 : d100));
      }
      expect(epreuves).toEqual([['lead', { skill: { id: 'athletisme' } }, 'intermediaire']]);
      const perdues = get().party.map((h, k) => avant[k] - h.wounds.current);
      expect([perdues[0] > 0, perdues[1], etatsDe(roulante)], 'la Blessure de chacun déjà prise').toEqual([chute, 0, ['vehicule-hors-d-usage']]);
    });
  });

  it('la journée ne s’achève qu’une fois tombé le dernier dé de l’accident (EDOC 044 l.48, l.103)', () => {
    raterLeKm(100);
    for (const reste of [2, 1, 0]) {
      expect(get().travelPlan, 'le trajet attend').not.toBeNull();
      avanceEtapeCascade(get, () => 2);
      expect(desOuverts()).toHaveLength(reste);
    }
    draineCascade(get);
    expect(get().journal[get().journal.length - 1]).toMatchObject({ sorte: 'jalon', jalon: { flux: 'voyage', moment: 'arrivee' } });
  });

  it('reprise de contrôle : MÊME conducteur soutenu que le km, sur les DEUX surfaces (B4)', () => {
    ouvreJournee();
    const st = get().pendingCascade!.participants.find((s) => s.kind === 'rythmeForceATerre')!;
    const picked = testeurPrevu({ membres: get().party }, { skill: { id: 'conduite-d-attelage' } })!;
    // Échec STUPÉFIANT (−6 DR), « Incontrôlable » tiré : l'étape du tirage insère la reprise de contrôle.
    const out = jouerLeProbleme('incontrolable');
    expect(out?.applique).toEqual([probleme('incontrolable')]);
    const control = (out?.insert ?? []).find((s) => s.kind === 'rythmeForceATerreControle') as typeof st | undefined;
    expect(control, 'la reprise de contrôle se joue').toBeTruthy();
    expect(control!.actorId).toBe(picked.id);
    expect(control!.base).toBe(skillBaseValue(get().party.find((h) => h.id === picked.id)!, { skill: { id: 'conduite-d-attelage' } }));
    expect(soutienDe(control!), 'le Soutien s’applique aussi à la reprise (LDB 12 l.189)').toBe(picked.support.bonus);
    expect(control!.target, 'la cible NE dépend PAS de la surface : même valeur soutenue').toBe(picked.value + modificateurDeDifficulte('intermediaire', '4e'));
    expect(inexplique(control!)).toBe(0);
    // Ratée, l'attelage subit l'Accident (EDOC 044 l.103) ; réussie, il ne subit rien.
    const issue = (success: boolean) => {
      const jouee = { ...control!, result: { roll: 50, target: control!.target!, sl: 0, success } } as typeof st;
      return applierDe('rythmeForceATerreControle')!(get, set, jouee, get().party[0], { steps: [jouee], index: 0 })?.applique ?? [];
    };
    expect(issue(true)).toEqual([]);
    expect(etatsDe(coque())).toEqual([]);
    expect(issue(false)[0]).toEqual(probleme('accident'));
    expect(desOuverts()).toEqual([[undefined, D2D10], ['lead', D2D10], ['aide', D2D10]]);
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4006 — sous `jouerLaJournee` (appelé par `runTravelDays`, `travelFlow.ts`), ce que l'applier d'un péril d'auteur ouvre arrête le jour.
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('péril d’auteur dont l’effet ouvre un nœud de scène sous la journée pilotée (#4006)', () => {
  /** Cadence déférée : aucun siège ne tient les dés du jour, le pilote joue l'applier du péril lui-même. */
  beforeEach(() => { setCadence('rapide'); reglerLaPartie('priere-petites', true); });
  afterEach(() => setCadence('manuel'));
  const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  const NOEUDS: { noeud: string; etape: string; reward: FlowDeScene }[] = [
    { noeud: 'test', etape: 'testDeScene', reward: { kind: 'test', test: { characteristic: 'force' }, reussite: drapeau('branche'), echec: drapeau('branche') } },
    { noeud: 'choix', etape: 'choixDeFlux', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: drapeau('branche') }, { id: 'non', label: 'Non', flow: drapeau('branche') }] } },
  ];
  /** Le jour : le péril « Sanctuaire » (sa Petite Prière exaucée d'office, Prière à 200 avances, joue le nœud),
   *  puis le péril « Rien », qui ne survient jamais. 30 km : la journée finit sur la halte de nuit. */
  const partir = (reward: FlowDeScene) => {
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
    setup(map({ km: 30, perils: [
      { label: 'Sanctuaire', chance: 100, effects: [{ type: 'petitePriere', heroId: h.id, reward }] },
      { label: 'Rien', chance: 0, effects: [{ type: 'setFlag', flag: 'rien' }] },
    ] }), [h]);
    get().partirEnVoyage('r1', 'pied');
  };
  /** Les traces du dé du péril `libelle` au verdict `verdict` (`unwitnessedTraceLines`). */
  const traces = (libelle: string, verdict: string) => get().journal
    .filter((l) => l.sorte === 'jet' && l.contexte?.id === 'seuil' && l.contexte.verdict === verdict && 'libelle' in l.camp.sujet && l.camp.sujet.libelle === libelle).length;
  const exaucee = () => get().journal.filter((l) => l.sorte === 'de' && l.auMJ).length;
  const jours = () => get().travelPlan?.log?.length ?? 0;

  for (const { noeud, etape, reward } of NOEUDS) it(`nœud \`${noeud}\` : il passe avant la suite du jour, repris une fois à sa clôture, une journée comptée, la halte après`, () => {
    partir(reward);
    expect(exaucee(), `prémisse (${noeud}) : l’applier du péril a joué l’effet`).toBe(1);
    expect(get().pendingCascade?.participants[get().pendingCascade!.cursor]?.kind, `prémisse (${noeud}) : le nœud ouvert tient le slot`).toBe(etape);
    expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour en vol est parqué derrière son péril et le dé de sa prière, sous le nœud (${noeud})`).toEqual([['travelDay', 3]]);

    expect(get().suspendedCascades[0]!.participants[3]!.committed, `la suite du jour attend le nœud (${noeud})`).toBeFalsy();
    expect(traces('Rien', t('seuil.evite')), `le péril suivant n’est pas joué par-dessus (${noeud})`).toBe(0);
    expect(jours(), `aucune journée comptée sous le nœud (${noeud})`).toBe(0);
    expect(get().pendingRest, `aucune halte sous le nœud (${noeud})`).toBeNull();
    for (let i = 0; i < 20 && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
      if (get().flags.branche) break;
    }
    expect(get().flags.branche, `la branche du nœud est jouée (${noeud})`).toBe(true);

    expect(get().pendingCascade, `le jour repris va au bout (${noeud})`).toBeNull();
    expect(get().suspendedCascades, `la pile est vide (${noeud})`).toEqual([]);
    expect(traces('Rien', t('seuil.evite')), `la suite du jour jouée une fois, après le nœud (${noeud})`).toBe(1);
    expect(traces('Sanctuaire', t('seuil.survient')), `le péril ouvrant n’est pas rejoué (${noeud})`).toBe(1);
    expect(exaucee(), `son effet n’est pas rejoué (${noeud})`).toBe(1);
    expect(jours(), `une journée comptée (${noeud})`).toBe(1);
    expect(get().pendingRest, `la halte de nuit s’ouvre après la clôture (${noeud})`).toBeTruthy();
  });

  /** Les deux branches du nœud quittent la scène du départ ; un second péril, qui survient toujours, suit. */
  const quitteLaRoute: FlowDeScene = { kind: 'sequence', etapes: [drapeau('branche'), { kind: 'effet', effet: { type: 'transition', scene: { id: 'lieu-b-scene' } } }] };
  const NOEUDS_QUI_QUITTENT: { noeud: string; reward: FlowDeScene }[] = [
    { noeud: 'test', reward: { kind: 'test', test: { characteristic: 'force' }, reussite: quitteLaRoute, echec: quitteLaRoute } },
    { noeud: 'choix', reward: { kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: quitteLaRoute }, { id: 'non', label: 'Non', flow: quitteLaRoute }] } },
    { noeud: 'si', reward: { kind: 'si', condition: { kind: 'always' }, alors: quitteLaRoute } },
  ];
  for (const cadence of ['rapide', 'manuel'] as const) for (const { noeud, reward } of NOEUDS_QUI_QUITTENT) it(`cadence ${cadence}, nœud \`${noeud}\` dont la branche change de scène : le voyage s’interrompt, sans journée comptée, sans halte, sans péril restant (#4115)`, () => {
    setCadence(cadence);
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
    setup(map({ km: 30, perils: [
      { label: 'Sanctuaire', chance: 100, effects: [{ type: 'petitePriere', heroId: h.id, reward }] },
      { label: 'Encore', chance: 100, effects: [{ type: 'setFlag', flag: 'encore' }] },
    ] }), [h]);
    get().partirEnVoyage('r1', 'pied');
    for (let i = 0; i < 30 && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
    }
    expect(get().flags.branche, `prémisse (${noeud}) : la branche du nœud est jouée`).toBe(true);
    expect(get().scene?.id, `la branche a changé de scène (${noeud})`).toBe('lieu-b-scene');
    expect(get().travelPlan?.interrupted, `le voyage est interrompu (${noeud})`).toBe(true);
    expect(get().travelRecap?.status, `le récit du segment dit l’interruption (${noeud})`).toBe('interrupted');
    expect(jours(), `aucune journée comptée (${noeud})`).toBe(0);
    expect(get().pendingRest, `aucune halte dans la scène d’arrivée (${noeud})`).toBeNull();
    expect(get().flags.encore, `le péril restant n’est pas joué (${noeud})`).toBeUndefined();
    expect([get().pendingCascade, get().suspendedCascades], `rien ne reste en vol (${noeud})`).toEqual([null, []]);
  });

  /** Une transition vers la scène du départ ne la quitte pas : au premier niveau comme dans une branche. */
  const resteIci: FlowDeScene = { kind: 'effet', effet: { type: 'transition', scene: { id: 'lieu-a-scene' } } };
  const RESTENT: { niveau: string; effects: (heroId: string) => Effect[] }[] = [
    { niveau: 'premier niveau', effects: () => [{ type: 'transition', scene: { id: 'lieu-a-scene' } }] },
    { niveau: 'branche `si`', effects: (heroId) => [{ type: 'petitePriere', heroId, reward: { kind: 'si', condition: { kind: 'always' }, alors: resteIci } }] },
  ];
  for (const cadence of ['rapide', 'manuel'] as const) for (const { niveau, effects } of RESTENT) it(`cadence ${cadence}, transition vers la scène du départ (${niveau}) : le voyage continue, une journée comptée, le péril suivant joué (#4115)`, () => {
    setCadence(cadence);
    seedBattleRng(1);
    const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
    setup(map({ km: 30, perils: [
      { label: 'Sanctuaire', chance: 100, effects: effects(h.id) },
      { label: 'Encore', chance: 100, effects: [{ type: 'setFlag', flag: 'encore' }] },
    ] }), [h]);
    get().partirEnVoyage('r1', 'pied');
    for (let i = 0; i < 30 && get().pendingCascade; i++) {
      avanceEtapeCascade(get);
    }
    expect(get().scene?.id, `prémisse (${niveau}) : le groupe est dans la scène du départ`).toBe('lieu-a-scene');
    expect(get().travelPlan?.interrupted, `le voyage n’est pas interrompu (${niveau})`).toBe(false);
    expect(get().flags.encore, `le péril suivant est joué (${niveau})`).toBe(true);
    expect(jours(), `une journée comptée (${niveau})`).toBe(1);
    expect(get().pendingRest, `la halte de nuit s’ouvre (${niveau})`).toBeTruthy();
  });
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4075 — la journée tenue au SLOT (cadence manuelle) suit la règle de son pilote : ce que l'applier de sa
// DERNIÈRE étape ouvre passe avant son dénouement (`cascade.ts › sequenceDuPiloteAContexteHorsCombat`).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('péril d’auteur, dernière étape du jour tenu au slot, dont l’effet ouvre un nœud (#4075)', () => {
  beforeEach(() => reglerLaPartie('priere-petites', true));
  afterEach(() => reglerLaPartie('priere-petites', false));
  const drapeau = (flag: string): FlowDeScene => ({ kind: 'effet', effet: { type: 'setFlag', flag } });
  const priere = (reward: FlowDeScene) => [{ type: 'petitePriere', heroId: 'h', reward }];
  const PERILS: { noeud: string; effects: unknown[] }[] = [
    { noeud: 'Test d’exposition', effects: [{ type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' }] },
    { noeud: 'choix', effects: priere({ kind: 'choix', invite: 'Prier encore', options: [{ id: 'oui', label: 'Oui', flow: drapeau('branche') }, { id: 'non', label: 'Non', flow: drapeau('branche') }] }) },
    { noeud: 'Test de scène', effects: priere({ kind: 'test', test: { characteristic: 'force' }, reussite: drapeau('branche'), echec: drapeau('branche') }) },
    { noeud: 'poursuite', effects: [{ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: 'loup' }] }] },
  ];
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}` : '-'} test=${!!testOuvert(s)} pile=[${s.suspendedCascades.map((c) => `${c.purpose}@${c.cursor}/${c.participants.length}`)}] jours=${jours()} halte=${!!s.pendingRest} combat=${!!s.battle}`; };

  for (const geste of ['Suivant', 'Tout résoudre'] as const) for (const { noeud, effects } of PERILS) {
    it(`${noeud}, par « ${geste} » : la journée se compte et la halte s’ouvre à la clôture du nœud, une fois`, () => {
      seedBattleRng(1);
      const h = hero({ items: [ration('r1')], skills: [{ id: 'priere', characteristic: 'sociabilite', advances: 200 } as any] });
      setup(map({ km: 30, perils: [{ label: 'Péril', chance: 100, effects: effects as any }] }), [h]);
      get().partirEnVoyage('r1', 'pied');
      const jour = get().pendingCascade!;
      expect([jour.purpose, jour.cursor, jour.participants.length], `prémisse : le péril est la dernière étape du jour, au slot (${etat()})`).toEqual(['travelDay', 1, 2]);
      if (geste === 'Suivant') avanceEtapeCascade(get); else get().jetLancer('cascade');
      banc.reprendreTout();
      expect(get().pendingCascade?.purpose ?? (testOuvert(get()) ? 'test' : null), `prémisse : le nœud ouvert tient le slot (${etat()})`).not.toBeNull();
      let tours = 0;
      for (; tours < 80 && get().pendingCascade; tours++) {
        expect(jours(), `aucune journée comptée sous le nœud (${etat()})`).toBe(0);
        expect(get().pendingRest, `aucune halte sous le nœud (${etat()})`).toBeNull();
        expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor === c.participants.length]), `le jour attend en pile, fini (${etat()})`).toEqual([['travelDay', true]]);
        avanceEtapeCascade(get);
        banc.reprendreTout();
      }
      expect(tours, `le nœud s’est clos (${etat()})`).toBeLessThan(80);
      expect(get().suspendedCascades, `la pile est vide (${etat()})`).toEqual([]);
      expect(jours(), `une journée comptée (${etat()})`).toBe(1);
      expect(get().pendingRest, `la halte s’ouvre après la clôture (${etat()})`).toBeTruthy();
    });
  }
});

// ─────────────────────────────────────────────────────────────────────────────────────────────
// #4075 — la révélation émise sous la journée tenue au SLOT (cadence manuelle) ouvre sa fenêtre, comme quand
// le pilote joue l'étape lui-même (`effets/journal.ts › pushReveal`).
// ─────────────────────────────────────────────────────────────────────────────────────────────
describe('péril d’auteur qui émet une révélation, dernière étape du jour tenu au slot : sa carte se montre (#4075)', () => {
  const MALADIE = 'fievre-de-route';
  const label = 'Fièvre de route';
  const titreDeMaladie = t('eff.titreDeMaladie', { disease: label });
  const maladie = { type: 'inflictDisease', disease: MALADIE } as const;
  beforeEach(() => {
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({
      ...bibliothequeDe(catalogue),
      'maladies.json': [
        ...catalogue['maladies.json'] ?? [],
        {
          id: MALADIE, type: 'maladies', label, desc: 'Une fièvre.',
          source: { book: 'livre-du-banc', page: 1 }, contractDifficulty: 'intermediaire',
          incubation: { dice: { n: 1, sides: 10 }, unite: 'days' },
          duration: { dice: { n: 1, sides: 10 }, unite: 'days' },
          symptoms: [],
        },
      ],
    }));
  });
  const exposition = { type: 'exposureNight', kind: 'froid', count: 1, target: 'groupe' };
  const jours = () => get().travelPlan?.log?.length ?? 0;
  const etat = () => { const s = get(); const p = s.pendingCascade; return `slot=${p ? `${p.purpose}@${p.cursor}/${p.participants.length}` : '-'} pile=[${s.suspendedCascades.map((c) => `${c.purpose}@${c.cursor}/${c.participants.length}`)}] jours=${jours()} halte=${!!s.pendingRest}`; };
  /** Le jour au slot, son péril seule étape, joué par « Suivant » ; puis la cascade jusqu'au slot libre : rend la suite des
   *  séquences tenues au slot (`purpose`, ou le titre pour une carte), sans répétition. Sous elles, aucune journée comptée. */
  const jouerLeJour = (effects: unknown[], auPremierSlot?: () => void) => {
    seedBattleRng(1);
    setup(map({ km: 30, perils: [{ label: 'Péril', chance: 100, effects: effects as any }] }), [hero({ items: [ration('r1')] })]);
    get().partirEnVoyage('r1', 'pied');
    const jour = get().pendingCascade!;
    expect([jour.purpose, jour.cursor, jour.participants.length], `prémisse : le péril est la dernière étape du jour, au slot (${etat()})`).toEqual(['travelDay', 1, 2]);
    avanceEtapeCascade(get);
    banc.reprendreTout();
    auPremierSlot?.();
    const vues: string[] = [];
    for (let i = 0; i < 80 && get().pendingCascade; i++) {
      const p = get().pendingCascade!;
      const vue = p.purpose === 'affichage' ? p.title : p.purpose;
      if (vues[vues.length - 1] !== vue) vues.push(vue);
      expect(jours(), `aucune journée comptée tant que le slot est tenu (${etat()})`).toBe(0);
      expect(get().pendingRest, `aucune halte tant que le slot est tenu (${etat()})`).toBeNull();
      avanceEtapeCascade(get);
      banc.reprendreTout();
    }
    expect(get().suspendedCascades, `la pile est vide (${etat()})`).toEqual([]);
    expect(jours(), `une journée comptée (${etat()})`).toBe(1);
    expect(get().pendingRest, `la halte s’ouvre après la clôture (${etat()})`).toBeTruthy();
    return vues;
  };

  it('A.1 : sous le Test de scène, le départ commandé attend la carte de maladie avant son dénouement', () => {
    const { catalogue } = get();
    banc.recomposer(catalogueDeTest({ ...livreDe(catalogue), regles: { ...catalogue.composition.regles, 'voyage-etapes': false } }));
    seedBattleRng(1);
    setup(map({ km: 30, perils: [{ label: 'Péril', chance: 100, effects: [maladie] }] }), [hero({ items: [ration('r1')] })]);

    const branche: FlowDeScene = { kind: 'effet', effet: { type: 'setFlag', flag: 'test-joue' } };
    runFlow(banc.getState, banc.setState, { kind: 'test', test: { characteristic: 'force' }, reussite: branche, echec: branche });
    expect(get().pendingCascade?.participants.map((s) => s.kind)).toEqual(['testDeScene']);

    get().partirEnVoyage('r1', 'pied', { cadence: 'commande' });
    expect(testOuvert(get())).not.toBeNull();
    expect(get().party[0].diseases?.map((d) => d.id)).toContain(MALADIE);
    expect(get().pendingCascade?.participants.map((s) => s.kind)).toEqual(['testDeScene', 'effet']);
    expect(get().suspendedCascades.map((s) => [s.purpose, s.cursor, s.participants.length])).toEqual([['travelDay', 2, 3]]);
    expect([jours(), get().pendingRest]).toEqual([0, null]);

    get().jetLancer('cascade', idDuTest(get()));
    get().jetValider('cascade');
    banc.reprendreTout();
    expect(get().flags['test-joue']).toBe(true);
    expect(testOuvert(get())).toBeNull();
    const slot = get().pendingCascade;
    expect(slot?.participants[slot.cursor]?.label).toBe(titreDeMaladie);
    expect([jours(), get().pendingRest]).toEqual([0, null]);

    avanceEtapeCascade(get);
    banc.reprendreTout();
    expect(get().pendingCascade).toBeNull();
    expect(get().suspendedCascades).toEqual([]);
    expect(jours()).toBe(1);
    expect(get().pendingRest).toBeTruthy();
  });

  it('[inflictDisease] : la carte de maladie tient le slot, une fois, le jour attend en pile ; fermée, le jour se dénoue une fois', () => {
    const carteAuSlot = () => {
      const carte = get().pendingCascade;
      expect([carte?.purpose, carte?.title, carte?.cursor], `la carte de maladie est au curseur du slot (${etat()})`).toEqual(['affichage', titreDeMaladie, 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor]), `le jour attend en pile, fini (${etat()})`).toEqual([['travelDay', 2]]);
    };
    expect(jouerLeJour([maladie], carteAuSlot), 'la carte, seule, une fois').toEqual([titreDeMaladie]);
  });

  it('[inflictDisease, exposureNight] : la carte de maladie et son dé passent avant le Test d’exposition, puis le jour se dénoue une fois', () => {
    expect(jouerLeJour([maladie, exposition]), 'la carte, puis le Test ; le dé tombe sans fenêtre').toEqual([titreDeMaladie, 'test']);
  });

  it('[exposureNight, inflictDisease] : la carte rejoint le Test, qui n’a pas de pilote, puis le jour se dénoue une fois', () => {
    const carteDansLeTest = () => expect(get().pendingCascade?.participants.map((x) => x.label), `la carte est une étape du Test (${etat()})`).toContain(titreDeMaladie);
    expect(jouerLeJour([exposition, maladie], carteDansLeTest), 'le Test seul, la carte en son sein').toEqual(['test']);
  });

  it('[setTime] qui franchit minuit : la carte d’entretien quotidien tient le slot, une fois, le jour attend en pile ; fermée, le jour se dénoue une fois', () => {
    const carteAuSlot = () => {
      expect([get().pendingCascade?.purpose, get().pendingCascade?.cursor], `la carte d’entretien est au curseur du slot (${etat()})`).toEqual(['upkeep', 0]);
      expect(get().suspendedCascades.map((c) => [c.purpose, c.cursor, c.participants.length]), `le jour attend en pile, fini (${etat()})`).toEqual([['travelDay', 2, 2]]);
    };
    expect(jouerLeJour([{ type: 'setTime', heure: 6 }], carteAuSlot), 'la carte, seule, une fois').toEqual(['upkeep']);
  });
});
