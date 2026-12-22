/**
 * #T2 Voyage — flux du noyau : trajets sur la carte du monde (temps, rations, paiement, péripéties
 * d'auteur, interruption/reprise). RAW : section « Voyage » du LDB (`51 - Magie du Chaos.md`).
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items';
import {
  catalogueDuJeu5e,
  ouvrirLeBanc,
  type Banc,
  capterLesEntrees,
} from './banc.testkit';
import { entreeDeFait, faitDePossession, faitsDe } from '../engine/faits';
import { possessionLabel } from '../engine/possession';
import { seedBattleRng } from './battleRng';
import { emptyScene, Scene } from './monde/scene';
import { avecRencontres } from './monde/encounterAuthoring';
import type { MapRouteTrace, WorldMap } from './worldMap';
import { campaignStart, dayIndex } from '../engine/clock';
import { toBrass } from '../engine/money';
import { partyMoneyTotal, creditBourse } from './bourseFlow';
import { rationCount } from '../engine/provisions';
import { allumerLesEtapes, reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Combatant, ItemInstance } from '../engine/types';
import type { Possession } from '../engine/possession';
import { draineCascade } from './cascade.testkit';
import { devisDeTrajet, refusDOuvrirLaCarte } from './travelFlow';
import { t } from '../i18n';
import { nomDe } from '../engine/nom';
import { ECRAN_DE_LA_CARTE_DU_MONDE, planDepuis, trajetsDepuis } from './carteEnVue';
import { TRAVEL_DEFAULTS } from '../engine/travel';
import { placeById } from './worldMap';
import { blessuresDeBase, blessuresSurLeProfil } from '../engine/combattantDeTest.testkit';
import { entreeDe, livreAugmente } from '../data/schemas/catalogue/catalogue';
import { recitEnVue } from './recitEnVue';
import { donneeDe, texteDe } from '../engine/journal.testkit';
import { entreeDeJalon, type EntreeDuJournal } from '../engine/journal';
import { EXPOSURE_BAND_KINDS } from './bandesDExposition';
import type { CascadeStep } from './pendings';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition, positionDuGroupe } from './compagnies';
import { lameLedCapKmh } from '../engine/mountTravel';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { TABLES_D_ETAPE } from '../engine/profilsDeVoyageDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const ration = (uid: string): ItemInstance => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 });

const hero = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'Hilda', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: [], movement: 4,
    ...p,
  }) as Combatant);

/** Les jalons de flux d'une tranche du journal (#7051). */
const jalonsDe = (entrees: readonly EntreeDuJournal[]) => entrees.filter((e) => e.sorte === 'jalon');
/** Le lieu d'arrivée de la carte de test, tel que le journal le désigne. */
const BOURG_B = { id: lieuDeTest('pb'), nom: 'Bourg B' };

function sceneA(): Scene {
  const s = emptyScene('scene-test', 10, 10);
  s.id = 'lieu-a-scene';
  s.label = 'Village A';
  // Rencontre pour la péripétie d'auteur « brigands » (statblock → pas de dépendance bestiaire).
  return avecRencontres(s, [{
    id: 'enc-test',
    enemies: [{ statblock: { type: 'statblock', label: 'Brigand', char: { 'capacite-de-combat': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, B: 8 } }, pos: { x: 5, y: 5 } }],
  }]);
}
function sceneB(): Scene {
  const s = emptyScene('scene-test', 10, 10);
  s.id = 'lieu-b-scene';
  s.label = 'Bourg B';
  return s;
}

function map(routePatch: Partial<MapRouteTrace> = {}): WorldMap {
  return {
    id: 'carte-test', label: 'Carte de test',
    places: [
      { id: lieuDeTest('pa'), label: 'Village A', pos: { x: 20, y: 50 }, scene: { id: 'lieu-a-scene' } },
      { id: lieuDeTest('pb'), label: 'Bourg B', pos: { x: 70, y: 40 }, scene: { id: 'lieu-b-scene' } },
    ],
    routes: [{ id: 'r1', a: { id: lieuDeTest('pa') }, b: { id: lieuDeTest('pb') }, km: 12, modes: ['pied'], perilDie: 0, ...routePatch }],
  };
}

/** Charge le projet de test (2 scènes + carte) et pose le groupe. La bourse de départ (5 pistoles =
 *  60 sous) vit sur le meneur, seedée après le chargement du projet (#531). */
function setup(worldMap: WorldMap, party: Combatant[] = [hero({ items: [ration('r1'), ration('r2'), ration('r3')] })], possessions: Possession[] = []) {
  banc.setState({ party });
  banc.getState().chargerLeProjet({ scenes: [sceneA(), sceneB()], entryId: 'lieu-a-scene', worldMap, projet: null });
  if (possessions.length) banc.setState({ possessions });
  creditBourse(banc.getState, banc.setState, party[0].id, { gold: 0, silver: 5, brass: 0 });
}

/** Les étapes que `geste` pose à la séquence, chacune une fois. */
function etapesPosees(geste: () => void): CascadeStep[] {
  const vues = new Map<string, CascadeStep>();
  const desabonne = banc.subscribe((s) => { for (const st of s.pendingCascade?.participants ?? []) vues.set(st.id, st); });
  try { geste(); } finally { desabonne(); }
  return [...vues.values()];
}

/** Déroule la cascade OUVERTE (jour `travelDay` OU nuit) : roule chaque étape-jet puis avance jusqu'à
 *  sa clôture. Depuis la Phase B, les jets du JOUR de voyage (Activités d'Étape, Exposition, péripéties
 *  Survie/Perception) sont une cascade influençable qui SUSPEND la journée → il faut la drainer. */
function drainCascade(): void {
  let guard = 0;
  while (banc.getState().pendingCascade && guard++ < 200) {
    const p = banc.getState().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur?.participants && cur.participants.some((part) => !part.result)) { for (const part of cur.participants) if (!part.result) banc.getState().jetLancer('cascadeEnBande', part.id); }
    else if (cur?.table && !cur.table.result) banc.getState().jetLancer('cascadeTirage', cur.id); // étape à TABLE (Météo d'Étape…)
    else if (cur && cur.target != null && !cur.result) banc.getState().jetLancer('cascade', cur.id);
    else banc.getState().jetValider('cascade');
  }
}

/** Dort à une halte de nuit : « Dormir » puis déroule la CASCADE séquentielle (lance + valide chaque
 *  jet) s'il y en a une — sinon (rien à influencer) la route a déjà repris. La fin de cascade reprend
 *  le voyage (borne `travelHalt`). */
function sleepThroughHalt(): void {
  banc.getState().fenetreValider('repos');
  drainCascade();
}

describe('partirEnVoyage — à pied', () => {
  it('C8 — le départ à pied puis l’arrivée sont deux jalons : destination, distance et moyen, puis le lieu atteint (#7051)', () => {
    setup(map());
    const j0 = banc.getState().journal.length;
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(jalonsDe(banc.getState().journal.slice(j0))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: BOURG_B, distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'pied' } }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: BOURG_B }),
    ]);
  });

  it('court trajet (12 km à M4, 3 h) : arrive le jour même, horloge avancée, transition vers la scène du lieu', () => {
    setup(map());
    const t0 = banc.getState().gameTime;
    expect(t0).toBe(campaignStart());
    banc.getState().partirEnVoyage('r1', 'pied');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.gameTime - t0).toBe(180); // 12 km ÷ 4 km/h = 3 h (l.222)
    expect(st.journal).toContainEqual(entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('pb'), nom: 'Bourg B' } }));
  });

  it('trajet multi-jours (30 km à M4) : 6 h/jour (LDB 51 l.195), HALTE de nuit (modale de Repos), rations consommées', () => {
    setup(map({ km: 30 }));
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'pied');
    // Nuit 1 : le voyage se SUSPEND sur la modale de Repos (campement — pas d'auberge sur la route).
    let st = banc.getState();
    expect(st.scene?.id).toBe('lieu-a-scene'); // toujours en route
    expect(st.pendingRest?.phase).toBe('setup');
    expect(st.pendingRest?.places.auberge).toBeFalsy();
    sleepThroughHalt(); // « Dormir » → cascade (ou reprise directe) → la route repart au matin
    st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    // Jour 1 : 6 h de marche (24 km) + nuit jusqu'à l'aube ; jour 2 : 1 h 30 (6 km) → > 17 h au total.
    expect(st.gameTime - t0).toBeGreaterThan(17 * 60);
    expect(st.journal.filter((l) => l.sorte === 'jalon' && l.jalon.flux === 'repos')).toEqual([{ sorte: 'jalon', jalon: { flux: 'repos', moment: 'ouverture', jours: 1 } }]);
    // L'entretien quotidien a consommé une ration au franchissement de jour.
    expect(rationCount(st.party[0])).toBe(2);
  });

  it('marche forcée (allure > 6 h/jour) : les jets ouvrent la cascade INFLUENÇABLE de la halte de nuit', () => {
    setup(map({ km: 60 })); // assez long pour une halte de nuit après le 1er jour
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 8 }); // > 6 h → marche forcée (LDB 51 l.195)
    const p = banc.getState().pendingRest!;
    expect(p.phase).toBe('setup');
    expect((p.travelMarch ?? []).length).toBeGreaterThan(0); // héros à tester en marche forcée
    banc.getState().fenetreValider('repos');
    const cas = banc.getState().pendingCascade!;
    // Le jet de marche forcée du jour est une ÉTAPE influençable de la cascade de nuit.
    expect(cas.participants[0].kind).toBe('marche-forcee');
    expect(cas.participants.filter((s) => s.kind === 'marche-forcee').length).toBe(1); // 1 héros
  });

  it('route à RELAIS (inns) : la halte de nuit propose l’auberge — chambre privée débitée, puis arrivée', () => {
    setup(map({ km: 30, inns: true }));
    creditBourse(banc.getState, banc.setState, 'h', { gold: 2, silver: 0, brass: 0 }); // la nuitée est débitée de la bourse (restFlow → payFromGroup)
    banc.getState().partirEnVoyage('r1', 'pied');
    const p = banc.getState().pendingRest!;
    expect(p.places.auberge).toBe(true);
    expect(p.perHero[banc.getState().party[0].id].lodging).toBe('chambre-1'); // défaut auberge
    const before = toBrass(partyMoneyTotal(banc.getState));
    sleepThroughHalt();
    expect(toBrass(partyMoneyTotal(banc.getState))).toBe(before - 120 - 12); // chambre 10 pa + repas 1 pa
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
  });

  it('la vitesse est celle du PLUS LENT (l.222) : M3 dans le groupe → 4 h pour 12 km', () => {
    setup(map(), [hero(), hero({ id: 'h2', label: 'Nain', movement: 3 })]);
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(banc.getState().gameTime - t0).toBe(240);
  });

  it('marche forcée : une allure de 10 h/jour évite la nuit de camp sur 30 km', () => {
    setup(map({ km: 30 }));
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 10 });
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.gameTime - t0).toBe(450); // 30 km ÷ 4 km/h = 7 h 30, d'une traite
    // Marche forcée (LDB 51 l.195) : Tests de Résistance journalisés.
    expect(st.journal).toContainEqual(expect.objectContaining({ sorte: 'jet', contexte: { id: 'marcheForcee' } }));
  });

  it.each([
    { endurance: 1, reussi: false },
    { endurance: 100, reussi: true },
  ])('marche forcée roulée d’office à l’arrivée (Endurance $endurance) : son jet, puis le fait de son échec, au journal comme à l’issue du récap (LDB 51 l.195)', ({ endurance, reussi }) => {
    const h = hero({ characteristics: { ...hero().characteristics, endurance }, items: [ration('r1')] });
    setup(map({ km: 30 }), [h]);
    seedBattleRng(1);
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 10 });
    const { journal, travelRecap } = banc.getState();
    const i = journal.findIndex((e) => e.sorte === 'jet' && e.contexte?.id === 'marcheForcee');
    const faits = reussi ? [] : [{ sorte: 'fait', fait: { genre: 'etat', cible: h.id, id: 'extenue', valeur: 1 } }];
    expect(journal.slice(i, i + 1 + faits.length), 'le jet, puis ses faits').toMatchObject([{ sorte: 'jet', reussi, contexte: { id: 'marcheForcee' } }, ...faits]);
    const rangee = travelRecap!.days.flatMap((d) => d.entries ?? []).find((e) => e.label === t('step.marcheForcee'));
    expect(rangee?.issue, 'l’issue de la rangée du récap').toMatchObject(faits);
    expect(rangee?.issue).toHaveLength(faits.length);
  });

  it('cœur 5e : l’allure de 10 h/jour ne recense aucune marche forcée, règle du seul LDB (LDB 51 l.195 ; #1816)', () => {
    banc.recomposer(catalogueDuJeu5e());
    setup(map({ km: 30 }));
    banc.getState().partirEnVoyage('r1', 'pied', { hoursPerDay: 10 });
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.journal.filter((e) => e.sorte === 'jet' && e.contexte?.id === 'marcheForcee')).toEqual([]);
  });
});

describe('partirEnVoyage — transports payants (LDB 51 l.178-189)', () => {
  it('diligence : débite prix/km × km × passagers et voyage à M6', () => {
    setup(map({ modes: ['pied', 'diligence'] })); // 12 km — bourse de départ : 5 SC = 60 PA
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur' }); // 1 sou/km × 12 × 1 passager
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(toBrass(partyMoneyTotal(() => st))).toBe(48); // 60 − 12
    expect(st.gameTime - t0).toBe(120); // 12 km ÷ 6 km/h = 2 h
  });

  it('bourse insuffisante → voyage refusé', () => {
    setup(map({ km: 600, modes: ['diligence'] })); // Intérieur 2 sous/km × 600 km = 1200 PA ≫ 60 PA
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'interieur' });
    const st = banc.getState();
    expect(st.scene?.id).toBe('lieu-a-scene'); // pas parti
    expect(st.travelPlan).toBeNull();
    expect(toBrass(partyMoneyTotal(() => st))).toBe(60); // rien débité
    expect(st.refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: { gold: 5, silver: 0, brass: 0 } });
  });

  it('vitesse d’auteur sur la route (EiS ch.1 : diligence à 3 km/h) respectée', () => {
    setup(map({ modes: ['diligence'], speed: { diligence: 3 } }));
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur' });
    expect(banc.getState().gameTime - t0).toBe(240); // 12 km ÷ 3 km/h = 4 h
  });
});

describe('péripéties d’auteur — interruption et reprise', () => {
  it('C10 — la péripétie qui interrompt dit l’interruption vers la destination ; la reprise s’ouvre sur son jalon (#7051)', () => {
    setup(map({ km: 30, perils: [{ label: 'Brigands sur la route !', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    const j0 = banc.getState().journal.length;
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade();
    expect(jalonsDe(banc.getState().journal.slice(j0))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: BOURG_B, distance: { valeur: 30, unite: 'km' }, moyen: { mode: 'pied' } }),
      entreeDeJalon({ flux: 'voyage', moment: 'interruption', vers: BOURG_B }),
    ]);
    banc.getState().fenetreFermer('recitDeVoyage');
    const wm = banc.getState().worldMap!;
    banc.setState({ worldMap: { ...wm, routes: wm.routes.map((r) => ({ ...r, perils: [] })) } });
    const j1 = banc.getState().journal.length;
    banc.getState().reprendreLeVoyage();
    expect(banc.getState().journal[j1]).toEqual(entreeDeJalon({ flux: 'voyage', moment: 'reprise' }));
  });

  it('C11a — repris au dernier kilomètre, le voyage arrive : le jalon d’arrivée ouvre la tranche de la reprise (#7051)', () => {
    setup(map({ perils: [{ label: 'Toujours là !', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade();
    banc.getState().fenetreFermer('recitDeVoyage');
    const j1 = banc.getState().journal.length;
    banc.getState().reprendreLeVoyage();
    expect(jalonsDe(banc.getState().journal.slice(j1))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'reprise' }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: BOURG_B }),
    ]);
  });

  it('péripétie à 100 % qui mène à une autre scène : le RÉCIT s’affiche AVANT — la transition part à l’acquittement', () => {
    setup(map({
      km: 30,
      perils: [{ label: 'Brigands sur la route !', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }],
    }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // la péripétie du jour est une étape de la cascade travelDay → la drainer
    let st = banc.getState();
    // DIFFÉRÉ derrière le récit : la scène ne change pas tant que le recap n'est pas acquitté.
    expect(st.scene?.id).toBe('lieu-a-scene');
    expect(st.travelRecap?.then?.kind).toBe('effects');
    expect(st.travelPlan?.interrupted).toBe(true);
    expect(st.travelPlan!.kmDone).toBeGreaterThan(0);
    // Pas d'esquive : la reprise est REFUSÉE tant que l'embuscade attend son acquittement.
    banc.getState().reprendreLeVoyage();
    expect(banc.getState().travelRecap?.then).toBeTruthy();
    expect(banc.getState().travelPlan?.interrupted).toBe(true);
    // « Faire face » : l'acquittement applique la transition.
    banc.getState().fenetreFermer('recitDeVoyage');
    st = banc.getState();
    expect(st.scene?.id).toBe('lieu-b-scene');
    expect(st.travelRecap).toBeNull();
    // Reprise (la péripétie est neutralisée pour ne pas re-déclencher).
    const wm = banc.getState().worldMap!;
    banc.setState({ worldMap: { ...wm, routes: wm.routes.map((r) => ({ ...r, perils: [] })) } });
    banc.getState().reprendreLeVoyage();
    // Les 6 h du jour sont déjà marchées (LDB 51 l.195) : le groupe fait halte, il repart au matin.
    expect(banc.getState().pendingRest?.travelHalt).toBe(true);
    sleepThroughHalt();
    st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
  });

  it('interrompu sur le DERNIER kilomètre (kmDone = km) : la reprise arrive sans rejouer la journée', () => {
    // 12 km à M4 = 3 h → la péripétie tombe le jour de l'arrivée ; la reprise ne doit PAS re-tirer
    // la péripétie (sinon une péripétie à 100 % boucle indéfiniment).
    setup(map({ perils: [{ label: 'Toujours là !', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // péripétie du jour en cascade → drainer pour l'interruption
    expect(banc.getState().travelPlan?.interrupted).toBe(true);
    expect(banc.getState().travelPlan?.kmDone).toBeCloseTo(12);
    banc.getState().fenetreFermer('recitDeVoyage'); // « Faire face » → la transition part
    expect(banc.getState().scene?.id).toBe('lieu-b-scene');
    banc.getState().reprendreLeVoyage(); // péripétie TOUJOURS à 100 % — ne doit plus se déclencher
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
  });

  it('« Attaqués ! » (table d10) configuré : l’acquittement transitionne et lance la rencontre (noSurprise)', () => {
    setup(map());
    banc.setState({
      travelRecap: {
        depart: lieuDeTest('pa'), arrivee: lieuDeTest('pb'), route: 'r1', mode: 'pied', status: 'interrupted', km: 12, kmDone: 6, days: [],
        then: { kind: 'ambush', scene: 'lieu-a-scene', encounter: 'enc-test', noSurprise: true },
      },
    });
    banc.getState().fenetreFermer('recitDeVoyage');
    const st = banc.getState();
    expect(st.battle).toBeTruthy();
    expect(st.travelRecap).toBeNull();
  });

  it('péripétie purement narrative (journal) : le voyage continue', () => {
    setup(map({ perils: [{ label: 'Un colporteur partage la route.', chancePct: 100, effects: [{ type: 'journal', desc: 'Il vend des amulettes.' }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // péripétie narrative en cascade travelDay → drainer, puis arrivée
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb'); // arrivé malgré la péripétie
    expect(st.journal.some((l) => texteDe(l).includes('Il vend des amulettes.'))).toBe(true);
  });
});

describe('nourriture en voyage (LDB 18 l.337-343)', () => {
  it('sans rations, un long voyage affame le groupe (compteur de faim) et bloque la récup nocturne', () => {
    setup(map({ km: 72 }), [hero({ items: [], wounds: blessuresDeBase(12, 5) })]); // 3 jours pleins à M4
    banc.getState().partirEnVoyage('r1', 'pied');
    // Chaque nuit : halte (modale de Repos) → dormir (cascade) → reprendre la route au matin.
    for (let n = 0; n < 6 && banc.getState().pendingRest; n++) {
      sleepThroughHalt();
    }
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    const h = st.party[0];
    expect(h.hunger?.days).toBeGreaterThanOrEqual(2); // plusieurs jours sans manger
    expect(st.journal, 'la nuit dit la récupération refusée (LDB 18 l.338)').toContainEqual({ sorte: 'sansObjet', nom: nomDe(h), raison: { motif: 'sansRecuperation', cause: 'prive' } });
  });

  it('ouvrirLaCarte et sa sortie : overlay piloté par le store (pas en combat)', () => {
    setup(map());
    banc.getState().ouvrirLaCarte();
    expect(banc.getState().worldMapOpen).toBe(true);
    banc.getState().fenetreFermer('carteDuMonde');
    expect(banc.getState().worldMapOpen).toBe(false);
  });

  it('ouvrirLaCarte refuse et ne propose pas la carte quand le groupe ne se tient à aucun lieu ni en route (MyEdO/game#5474)', () => {
    setup(map());
    banc.setState(avecLaPosition(banc.getState(), null));
    expect(refusDOuvrirLaCarte(banc.getState())).toEqual({ motif: 'niLieuNiRoute' });
    banc.getState().ouvrirLaCarte();
    expect(banc.getState().worldMapOpen).toBe(false);
  });
});

describe('récapitulatif de voyage (audit M4) — modale à l’arrivée/interruption', () => {
  it('arrivée : recap « arrived » avec ses journées', () => {
    setup(map({ perils: [{ label: 'Un colporteur partage la route.', chancePct: 100, effects: [{ type: 'journal', desc: 'Il vend des amulettes.' }] }] }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // péripétie du jour en cascade travelDay → drainer, puis recap d'arrivée
    const r = banc.getState().travelRecap!;
    expect(r.status).toBe('arrived');
    expect([r.depart, r.arrivee, r.route]).toEqual(['pa', 'pb', 'r1']);
    expect(r.kmDone).toBeCloseTo(12);
    expect(r.days.length).toBe(1); // 12 km à M4 = 3 h
    expect(recitEnVue(banc.getState()), 'le récit en données : les lieux par id et par nom, le mode, la distance, la durée, chaque journée').toEqual({
      issue: 'arrivee', depart: 'pa', arrivee: 'pb', route: 'r1', de: 'Village A', vers: 'Bourg B', mode: { id: 'pied', nom: 'À pied' },
      distance: { valeur: 12, unite: 'km' }, reste: null, dureeMin: 180,
      journees: [{
        depuis: 0, jusqua: r.days[0].kmTo, heures: r.days[0].hours, meteo: null, lignes: r.days[0].lines, evenements: [], entrees: r.days[0].entries ?? [], mer: null, fleuve: null,
      }],
    });
    banc.getState().fenetreFermer('recitDeVoyage');
    expect(banc.getState().travelRecap).toBeNull();
  });

  it('interruption par péripétie de transition : recap « interrupted » avec km restants ; la reprise produit SON recap', () => {
    setup(map({
      km: 30,
      perils: [{ label: 'Brigands sur la route !', chancePct: 100, effects: [{ type: 'transition', scene: { id: 'lieu-b-scene' } }] }],
    }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // péripétie du jour en cascade travelDay → drainer pour l'interruption
    let r = banc.getState().travelRecap!;
    expect(r.status).toBe('interrupted');
    expect(r.kmDone).toBeLessThan(30);
    // « Faire face » : la transition différée part à l'acquittement du recap.
    banc.getState().fenetreFermer('recitDeVoyage');
    expect(banc.getState().scene?.id).toBe('lieu-b-scene');
    // reprise : nouveau segment, nouveau recap
    const wm = banc.getState().worldMap!;
    banc.setState({ worldMap: { ...wm, routes: wm.routes.map((x) => ({ ...x, perils: [] })) } });
    banc.getState().reprendreLeVoyage();
    sleepThroughHalt(); // budget du jour épuisé (LDB 51 l.195) : halte, puis la route au matin
    r = banc.getState().travelRecap!;
    expect(r.status).toBe('arrived');
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
  });

  it('surcharge EN ROUTE (le groupe se charge à la halte) : le refus `surcharge` au journal, recap « stalled »', () => {
    setup(map({ km: 30 }));
    banc.getState().partirEnVoyage('r1', 'pied');
    expect(banc.getState().pendingRest?.phase).toBe('setup');
    // Huit hallebardes (Enc 3) : 24 > 3 × (BF 3 + BE 4) — immobilisé (LDB 61 l.40).
    const h = banc.getState().party[0];
    const hallebardes = Array.from({ length: 8 }, (_, i): ItemInstance => ({ ...itemFromTrappingById('hallebarde', idsDeTest)!, uid: `hb${i}`, enc: 3 }));
    banc.setState({ party: [{ ...h, items: [...(h.items ?? []), ...hallebardes] }] });
    const avant = banc.getState().journal.length;
    sleepThroughHalt();
    expect(banc.getState().journal.slice(avant).filter((e) => e.sorte === 'refus'), 'l’arrêt dit son refus typé (#6719)').toEqual([{ sorte: 'refus', raison: { motif: 'surcharge' } }]);
    expect(banc.getState().travelRecap?.status).toBe('stalled');
    expect(banc.getState().travelPlan?.interrupted).toBe(true);
  });
});

describe('refus de départ (#3059) — `partirEnVoyage` refuse en le disant', () => {
  it('vitesse nulle au départ : aucun voyage, aucun recap, le refus au journal', () => {
    setup(map({ speed: { pied: 0 } }));
    banc.getState().partirEnVoyage('r1', 'pied');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(st.travelRecap).toBeNull();
    expect(st.refus?.raison).toEqual({ motif: 'groupeTropCharge' });
  });

  it('bourse insuffisante : rien débité, le refus de la bourse dit le prix', () => {
    setup(map({ km: 600, modes: ['diligence'] }));
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'interieur' });
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(toBrass(partyMoneyTotal(() => st))).toBe(60);
    expect(st.refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout: { gold: 5, silver: 0, brass: 0 } });
  });

  it('offre absente (véhicule sans tarif) : aucun voyage, le refus au journal', () => {
    setup(map({ modes: ['charrette'], speed: { charrette: 4 } }));
    banc.getState().partirEnVoyage('r1', 'charrette');
    const st = banc.getState();
    expect(st.travelPlan).toBeNull();
    expect(st.scene?.id).toBe('lieu-a-scene');
    expect(st.refus?.raison).toEqual({ motif: 'passageSansTarif' });
  });
});

describe('le trajet hors-piste (`MapRoute.horsPiste`), MyEdO/game#5702', () => {
  /** Le plan et les trajets de la carte `carte` vus du lieu de départ `pa`. */
  const vu = (carte: WorldMap) => {
    setup(carte);
    const st = banc.getState();
    const ici = placeById(st.worldMap!, lieuDeTest('pa'))!;
    const trajets = trajetsDepuis(st, st.worldMap!, ici);
    return { dessinees: planDepuis(st, st.worldMap!, ici, ECRAN_DE_LA_CARTE_DU_MONDE, null).routes.map((r) => r.route), offerts: trajets.map((tr) => tr.route) };
  };
  /** La durée en minutes du trajet `r1` à pied depuis `pa`, sur la carte `carte`. */
  const duree = (carte: WorldMap) => {
    setup(carte);
    const st = banc.getState();
    return devisDeTrajet(st, 'groupe', st.worldMap!.routes[0], lieuDeTest('pa'), 'pied').plan!.travelMinutes;
  };

  it('n’est pas tracé sur le plan de la carte, mais reste offert parmi les trajets', () => {
    expect(vu(map())).toEqual({ dessinees: ['r1'], offerts: ['r1'] });
    expect(vu(map({ horsPiste: true }))).toEqual({ dessinees: [], offerts: ['r1'] });
  });

  it('dure ce que dure le même trajet sur route, divisé par le facteur hors-piste de la carte (défaut maison)', () => {
    const surRoute = duree(map());
    expect(duree(map({ horsPiste: true }))).toBeCloseTo(surRoute / TRAVEL_DEFAULTS.offRoadSpeedFactor);
    expect(duree({ ...map({ horsPiste: true }), params: { offRoadSpeedFactor: 0.25 } })).toBeCloseTo(surRoute / 0.25);
  });
});

describe('rations des nuits en route — les haltes consomment (LDB 66 l.20)', () => {
  const dixRations = () => Array.from({ length: 10 }, (_, i) => ration(`r${i}`));
  const nuitsConsommees = (h: Combatant): number => {
    setup(map({ km: 90 }), [h]);
    const st = banc.getState();
    const devis = devisDeTrajet(st, 'groupe', st.worldMap!.routes[0], lieuDeTest('pa'), 'pied');
    expect(devis.plan?.days).toBe(4); // 24 + 24 + 24 + 18 km : trois nuits en route
    banc.getState().partirEnVoyage('r1', 'pied');
    let garde = 0;
    while (banc.getState().pendingRest && garde++ < 10) sleepThroughHalt();
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
    return 10 - rationCount(banc.getState().party[0]);
  };

  it('le départ dit les jours de vivres du héros le moins pourvu quand ils ne couvrent pas la route (MyEdO/game#7288)', () => {
    /** Les jours de route et de vivres du trajet `r1` à pied, pour les héros `party`. */
    const vus = (party: Combatant[], route: Partial<MapRouteTrace> = {}) => {
      setup(map({ km: 90, ...route }), party);
      const st = banc.getState();
      const [{ jours, vivres }] = trajetsDepuis(st, st.worldMap!, placeById(st.worldMap!, lieuDeTest('pa'))!)[0].modes;
      return { jours, vivres };
    };
    const sac = (n: number) => dixRations().slice(0, n);
    expect(vus([hero({ items: sac(1) }), hero({ id: 'h2', items: sac(6) })]), 'une ration pour quatre jours').toEqual({ jours: 4, vivres: 1 });
    expect(vus([hero({ items: sac(4) })]), 'quatre rations suffisent').toEqual({ jours: 4, vivres: null });
    expect(vus([hero({ items: sac(6), traits: [{ id: 'ogre' }] })]), 'ADE II 02 l.751').toEqual({ jours: 4, vivres: 3 });
    expect(vus([hero({ items: sac(2), talents: [{ talentId: 'brouet', times: 1 }] })]), 'LDB 10 l.139').toEqual({ jours: 4, vivres: null });
    expect(vus([hero({ items: [] })], { inns: true }), 'une route à auberges').toEqual({ jours: 4, vivres: null });
    expect(vus([hero({ items: [] }), hero({ id: 'h2', activeEffects: [{ label: 'Rationnement', bonus: 0, duration: { scale: 'adventure' }, vivresAssures: true }] })]), 'Lustria 88 l.68').toEqual({ jours: 4, vivres: null });
  });

  it('Ogre (ADE II 2 l.751) : 3 nuits × 2 = 6 rations', () => {
    expect(nuitsConsommees(hero({ items: dixRations(), traits: [{ id: 'ogre' }] }))).toBe(6);
  });

  it('Brouet (LDB 10 l.139) : 3 nuits à demi-ration = 2 rations', () => {
    expect(nuitsConsommees(hero({ items: dixRations(), talents: [{ talentId: 'brouet', times: 1 }] }))).toBe(2);
  });
});

/**
 * Sous-système OPTIONNEL « Voyage par Étapes » (EDOC 8). Défaut OFF = voyage jour-par-jour
 * INCHANGÉ (aucune ligne de Météo/Étape) ; ON = jet de Météo par jour, Approvisionnement et
 * Exposition de fin d'Étape optionnels.
 */
describe('Voyage par Étapes (EDOC 8, règle optionnelle)', () => {
  /** `geste` pose-t-il à la séquence une bande d'Exposition au froid, tenue ou ratée ? LDB 18 l.334 */
  const exposeAuFroid = (geste: () => void): boolean =>
    etapesPosees(geste).some((st) => (EXPOSURE_BAND_KINDS as readonly string[]).includes(st.kind) && st.meta?.kind === 'froid');
  it('OFF (défaut) : voyage INCHANGÉ — aucune ligne de Météo/Étape, arrivée identique au chemin de base', () => {
    setup(map({ km: 12, perilDie: 0 }));
    const t0 = banc.getState().gameTime;
    const expose = exposeAuFroid(() => banc.getState().partirEnVoyage('r1', 'pied'));
    const st = banc.getState();
    // Comportement de base : arrive le jour même (12 km à M4 = 3 h), comme le test de référence.
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.gameTime - t0).toBe(180);
    expect(st.journal).toContainEqual(entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: { id: lieuDeTest('pb'), nom: 'Bourg B' } }));
    // Aucune trace du sous-système d'Étapes (la règle est éteinte → chemin court-circuité).
    expect(st.journal.some((l) => texteDe(l).includes('Météo'))).toBe(false);
    expect(st.journal.some((l) => texteDe(l).includes('Approvisionnement'))).toBe(false);
    expect(expose).toBe(false);
  });

  it('ON : la Météo du jour est journalisée par sa donnée (le d100 est un tirage de MONDE, pas montré)', () => {
    allumerLesEtapes();
    setup(map({ km: 12, perilDie: 0 }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // cascade travelDay (postes) → drainer, puis arrivée
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb'); // arrive toujours (l'enrichissement ne bloque pas la route)
    expect(st.journal.filter((l) => l.sorte === 'donnee' && l.cible.category === 'weatherConditions'), 'la Météo du jour au journal, désignée par sa donnée, sans son d100').toHaveLength(1);
  });

  it('ON, sans « Attraper froid » : les POSTES se résolvent, mais aucun Test d’Exposition de fin d’Étape', () => {
    allumerLesEtapes();
    // Héros au poste Récupérer (sans Test, n'ouvre PAS la porte « Plein air ») → l'Exposition resterait
    // possible si le flag était mis, mais il ne l'est pas ici.
    const h = hero({ travelRole: { activityId: 'recuperer' }, items: [ration('r1')] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    const expose = exposeAuFroid(() => {
      banc.getState().partirEnVoyage('r1', 'pied');
      drainCascade(); // cascade travelDay (poste Récupérer) → drainer
    });
    const st = banc.getState();
    expect(expose).toBe(false);
    // Le poste assigné (Récupérer) a bien été résolu pour l'Étape (EDOC 8 l.131 : un héros = une Activité).
    expect(st.journal.map(texteDe), 'Récupérer résolu : l’Étape compte comme un repos').toContain(t('tp.countsAsRest', { name: nomDe(h) }));
  });

  it('ON : un héros au poste Approvisionnement fourrage (Test de Survie en extérieur, EDOC 8 l.145)', () => {
    allumerLesEtapes();
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // cascade travelDay (poste Approvisionnement) → drainer
    const st = banc.getState();
    // Le Test lui-même est DÉJÀ affiché par la rangée de l'étape (CascadeModal) — succès sans effet
    // propre (rien à re-print, #295 Lot 5) : on vérifie la CONSÉQUENCE réelle (ration OU Exténué),
    // quelle que soit l'issue du jet.
    const gotRation = (st.party[0].items ?? []).length > 0;
    const exhausted = st.party[0].conditions.some((c) => c.id === 'extenue');
    expect(gotRation || exhausted).toBe(true);
  });

  it('ON + voyage-attraper-froid : un Test d’Exposition de fin d’Étape est tenté (héros sans manteau)', () => {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    // Hiver garantit pluie/neige/blizzard fréquents ; on balaie quelques graines pour en obtenir un
    // (la météo est seedée — au moins une graine produit des intempéries imposant un Test).
    let exposed = false;
    for (let seed = 1; seed <= 20 && !exposed; seed++) {
      seedBattleRng(seed);
      const winter = campaignStart() + 0; // la date par défaut (fin Jahrdrung) suffit : printemps a aussi pluie/neige
      // Poste Récupérer : pas de « Plein air » → la porte `suppressExposure` reste fermée, l'Exposition se joue.
      setup(map({ km: 12, perilDie: 0 }), [hero({ travelRole: { activityId: 'recuperer' } })]);
      banc.setState({ gameTime: winter });
      exposed = exposeAuFroid(() => {
        banc.getState().partirEnVoyage('r1', 'pied');
        drainCascade(); // cascade travelDay (poste + Exposition insérée) → drainer
      });
    }
    expect(exposed).toBe(true);
  });

  it('saison froide + Exposition RATÉE : le Rhume commun contracté en route se DÉCLARE à la Phase d’arrivée (EDOC 8 l.92, EDOC 9 l.21)', () => {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    let sick: { id: string; phase: string; minutesLeft: number; durationMinutes: number } | undefined;
    for (let seed = 1; seed <= 40 && !sick; seed++) {
      seedBattleRng(seed);
      setup(map({ km: 12, perilDie: 0 }), [hero({ travelRole: { activityId: 'recuperer' } })]);
      banc.setState({ gameTime: campaignStart() }); // fin Jahrdrung = printemps, saison froide
      banc.getState().partirEnVoyage('r1', 'pied');
      drainCascade();
      sick = (banc.getState().party[0].diseases ?? []).find((d) => d.id === 'rhume-commun');
    }
    expect(sick, 'aucune Exposition ratée en saison froide sur 40 graines').toBeDefined();
    // Le trajet (12 km à pied) tient dans la journée : le groupe est ARRIVÉ à destination…
    expect(positionDuGroupe(banc.getState())?.lieu, 'le voyage doit avoir abouti au lieu de destination').toBe('pb');
    // …et la Phase d'arrivée a déclaré la maladie contractée en route : phase active, durée authorée
    // en place du reste d'incubation, ligne au journal.
    expect(sick!.phase).toBe('active');
    expect(sick!.minutesLeft).toBe(sick!.durationMinutes);
    expect(faitsDe(banc.getState().journal)).toContainEqual({ genre: 'maladie', cible: banc.getState().party[0].id, camp: 'groupe', id: 'rhume-commun', issue: 'declaree', valeur: 1 });
  });

  it('ré-exposition d’un héros déjà enrhumé : la durée du Rhume est PROLONGÉE de 1d10 jours (EDOC 8 l.122)', () => {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    const JOUR = 24 * 60;
    let mesure: { avant: number; apres: number } | undefined;
    for (let seed = 1; seed <= 40 && !mesure; seed++) {
      seedBattleRng(seed);
      // Rhume DÉJÀ actif au départ (5 jours restants) : il ne se re-contracte pas, il s'allonge.
      const porteur = hero({ travelRole: { activityId: 'recuperer' } });
      porteur.diseases = [{ id: 'rhume-commun', symptoms: [], phase: 'active', minutesLeft: 5 * JOUR, durationMinutes: 5 * JOUR }];
      setup(map({ km: 12, perilDie: 0 }), [porteur]);
      banc.setState({ gameTime: campaignStart() });
      banc.getState().partirEnVoyage('r1', 'pied');
      drainCascade();
      const dz = (banc.getState().party[0].diseases ?? []).find((d) => d.id === 'rhume-commun')!;
      if (dz.durationMinutes > 5 * JOUR) mesure = { avant: 5 * JOUR, apres: dz.durationMinutes };
    }
    expect(mesure, 'aucune Exposition ratée sur 40 graines').toBeDefined();
    const jours = (mesure!.apres - mesure!.avant) / JOUR;
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    expect(Number.isInteger(jours)).toBe(true);
    expect(banc.getState().journal.map(donneeDe)).toContainEqual(expect.objectContaining({ genre: 'dureeDeMaladie', id: 'rhume-commun', valeur: jours }));
  });

  it('porte « Plein air » : un héros réussit Plein air → le groupe SAUTE le Test d’Exposition (EDOC 8 l.141)', () => {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    // Héros expert en Survie au poste Plein air : sa réussite dispense tout le groupe de l'Exposition.
    let suppressed = false;
    for (let seed = 1; seed <= 20 && !suppressed; seed++) {
      seedBattleRng(seed);
      const h = hero({ travelRole: { activityId: 'plein-air' }, skills: [{ id: 'survie-en-exterieur', advances: 60 } as any] });
      setup(map({ km: 12, perilDie: 0 }), [h]);
      banc.setState({ gameTime: campaignStart() });
      const expose = exposeAuFroid(() => {
        banc.getState().partirEnVoyage('r1', 'pied');
        drainCascade(); // cascade travelDay (Plein air, l'Exposition sautée si réussi) → drainer
      });
      // Plein air joué et réussi (aucun Exténué : l'échec en porte un), et aucune Exposition cette Étape.
      const exhausted = banc.getState().party[0].conditions.some((c) => c.id === 'extenue');
      if (!exhausted && !expose) suppressed = true;
    }
    expect(suppressed).toBe(true);
  });

  it('poste Établir des cartes : Test ÉTENDU de cartographie cumulé via extendedTestStep (EDOC 8 l.161)', () => {
    allumerLesEtapes();
    const h = hero({ travelRole: { activityId: 'etablir-cartes' }, skills: [{ id: 'metier', spec: 'cartographe', advances: 80 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // cascade travelDay (poste Établir des cartes, Test étendu) → drainer
    const j = banc.getState().journal;
    // Le cumul se dit par l'entrée `etendu`, la carte achevée par le seul fait de la carte remise.
    expect(j.some((e) => (e.sorte === 'etendu' && e.test === 'activite') || (e.sorte === 'fait' && e.fait.genre === 'possession'))).toBe(true);
  });

  it('véhicule à coque : `plan.vehicle` est bâti depuis la facette hull (Diligence E45/B50)', () => {
    allumerLesEtapes();
    // Trajet > 36 km/jour (M6 × 6 h) → halte de nuit, `travelPlan` persiste (vehicle inspectable).
    // Extérieur 1 sou/km × 50 km = 50 PA ≤ 60 PA de bourse de départ.
    setup(map({ km: 50, modes: ['diligence'], perilDie: 0 }));
    banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur' });
    const plan = banc.getState().travelPlan;
    expect(plan?.vehicle?.bodyShape).toBe('vehicule');
    expect(plan?.vehicle?.wounds.max).toBe(50);
    expect(plan?.vehicle?.characteristics.endurance).toBe(45);
  });

  it('à pied : aucun `plan.vehicle` (pas de coque pour un trajet à pied)', () => {
    allumerLesEtapes();
    setup(map({ km: 12, perilDie: 0 }));
    banc.getState().partirEnVoyage('r1', 'pied');
    drainCascade(); // cascade travelDay éventuelle (poste par défaut) → drainer, puis arrivée
    // Trajet bouclé le jour même → plan purgé ; le départ n'aura de toute façon créé aucune coque.
    expect(banc.getState().travelPlan).toBeNull();
  });

  it('Rencontre : un échec d’Activité déclenche une Rencontre EDOC, au journal par l’entrée qui désigne sa rangée', () => {
    allumerLesEtapes();
    // EDOC 08 l.201-233
    const rangeesDeRencontre = [TABLES_D_ETAPE[1], TABLES_D_ETAPE[2]].flatMap((table) => (entreeDe('effectTables', table, banc.getState().catalogue)?.entries ?? []).map((e) => e.id));
    let met = false;
    for (let seed = 1; seed <= 20 && !met; seed++) {
      seedBattleRng(seed);
      const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 0 } as any] });
      setup(map({ km: 12, perilDie: 0 }), [h]);
      banc.getState().partirEnVoyage('r1', 'pied');
      drainCascade(); // cascade travelDay (échec de poste → Rencontre tirée après l'agrégation) → drainer
      if (banc.getState().journal.map(donneeDe).some((d) => typeof d === 'object' && 'category' in d && rangeesDeRencontre.includes(d.id))) met = true;
    }
    expect(met).toBe(true);
  });

  it('affecterAuRoleDeMarche épingle puis détache le rôle de marche PERSISTANT', () => {
    setup(map(), [hero({ id: 'h1' })]);
    banc.getState().affecterAuRoleDeMarche('h1', { activityId: 'plein-air' });
    expect(banc.getState().party[0].travelRole).toEqual({ activityId: 'plein-air' });
    banc.getState().affecterAuRoleDeMarche('h1', null);
    expect(banc.getState().party[0].travelRole).toBeUndefined();
  });
});

/**
 * Montures et attelages en voyage (EDOC 7, règle optionnelle `voyage-allures`) : voyage en selle
 * (vitesse par allure l.140, endurance l.142-146, Incidents de monte l.148-174) et allure forcée
 * d'un attelage (l.229 + Problème de véhicule l.253).
 */
describe('Montures & attelages (EDOC 7, règle optionnelle voyage-allures)', () => {
  /** Possession `nature: 'bete'` montable (SOCLE POSSESSIONS #617/#618) — `cheval-de-monte` = Palefroi. */
  const mountPossession = (
    uid: string, ownerId: string, creatureId = 'cheval-de-monte',
    injury?: 'sangle-cassee' | 'perte-d-un-fer' | 'boiteux' | 'patte-brisee',
  ): Possession => ({ uid, ownerId, nature: 'bete', ref: { id: creatureId }, location: { kind: 'avec-son-proprietaire' }, items: [], mountInjury: injury });
  /** Chien de trait (EDOC 07, BE 2) dressé à la monte : Dressé (Monture) appris (AA 09 l.23 ; #4816). */
  const chienDeTraitDresse = (uid: string, ownerId: string): Possession =>
    ({ ...mountPossession(uid, ownerId, 'chien-de-trait'), learnedTraits: ['dresse-monture'] }) as Possession;

  it('OFF (défaut) : le départ « en selle » est refusé', () => {
    const h = hero();
    setup(map(), [h], [mountPossession('m1', h.id)]);
    banc.getState().partirEnVoyage('r1', 'monture');
    expect(banc.getState().travelPlan).toBeNull();
    expect(banc.getState().scene?.id).toBe('lieu-a-scene');
  });

  it('ON sans monture pour chaque héros vivant : refusé', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h, hero({ id: 'h2', label: 'Nain' })], [mountPossession('m1', h.id)]);
    banc.getState().partirEnVoyage('r1', 'monture');
    expect(banc.getState().travelPlan).toBeNull();
    expect(banc.getState().scene?.id).toBe('lieu-a-scene');
  });

  it('C8 — le départ en selle au galop porte son allure (#7051)', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h], [mountPossession('m1', h.id)]);
    const j0 = banc.getState().journal.length;
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'galop' });
    expect(jalonsDe(banc.getState().journal.slice(j0))).toEqual([
      entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: BOURG_B, distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'monture', allure: 'galop' } }),
      entreeDeJalon({ flux: 'voyage', moment: 'arrivee', lieu: BOURG_B }),
    ]);
  });

  it('ON, groupe monté : 12 km au trot (Palefroi M7 → 17,5 km/h, EDOC 07 l.140) = 41 min', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h], [mountPossession('m1', h.id)]);
    const t0 = banc.getState().gameTime;
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'trot' });
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    expect(st.gameTime - t0).toBe(Math.round((12 / 17.5) * 60)); // 41 min
    expect(st.journal).toContainEqual(entreeDeJalon({ flux: 'voyage', moment: 'depart', vers: { id: lieuDeTest('pb'), nom: 'Bourg B' }, distance: { valeur: 12, unite: 'km' }, moyen: { mode: 'monture', allure: 'trot' } }));
  });

  it('une route réservée aux montures permet un départ en selle', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map({ modes: ['monture'] }), [h], [mountPossession('m1', h.id)]);
    banc.getState().partirEnVoyage('r1', 'monture');
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
  });

  it('une route à pied et en selle propose chaque mode une fois au groupe monté', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    const carte = map({ modes: ['pied', 'monture'] });
    setup(carte, [h], [mountPossession('m1', h.id)]);
    const [trajet] = trajetsDepuis(banc.getState(), carte, carte.places[0]);
    expect(trajet.modes.map(({ mode, refus }) => ({ mode: mode.id, refus }))).toEqual([
      { mode: 'pied', refus: null },
      { mode: 'monture', refus: null },
    ]);
  });

  it('budget EN SELLE (LDB 51 l.195) : les heures déjà chevauchées du jour l’épuisent, pas celles marchées', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h], [mountPossession('m1', h.id)]);
    const jour = dayIndex(banc.getState().gameTime);
    // 6 h déjà chevauchées aujourd'hui : l'allure de base est épuisée → nuit sur place, aucun jour de 0 h.
    banc.setState({ travelDayHours: { day: jour, foot: 0, mount: 6, marched: false } });
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'trot' });
    expect(banc.getState().travelPlan).toBeNull();
    expect(banc.getState().pendingDeparture?.cause).toBe('budget');
    // Test opposé : 6 h MARCHÉES n'usent pas le budget en selle — le groupe monté part et arrive.
    banc.setState({ pendingDeparture: null, travelDayHours: { day: jour, foot: 6, mount: 0, marched: false } });
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'trot' });
    expect(banc.getState().pendingDeparture).toBeNull();
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
  });

  it('sur-endurance au galop (Chien BE 2, 6 h) : la bête s’épuise — Incident de monte ou effondrement', () => {
    reglerLaPartie('voyage-allures', true);
    // Chien M4 : galop 12 km/h, endurance ½ BE = 1 h → une longue journée dépasse LARGEMENT.
    const h = hero();
    setup(map({ km: 80 }), [h], [chienDeTraitDresse('m1', h.id)]);
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'galop' });
    const j = banc.getState().journal;
    expect(j.some((l) => texteDe(l).includes('Incident de monte') || texteDe(l).includes('s’effondre') || texteDe(l).includes("s'effondre"))).toBe(true);
  });

  it('journée en selle : la rangée du Test de la bête porte le dé et son ton, sans issue ; l’Exténué se dit par sa ligne (EDOC 07 l.142-146)', () => {
    reglerLaPartie('voyage-allures', true);
    seedBattleRng(1);
    const h = hero();
    const chien = chienDeTraitDresse('m1', h.id);
    setup(map({ km: 80 }), [h], [chien]);
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'galop' });
    const [jour] = banc.getState().travelPlan!.log!;
    const selle = (jour.entries ?? []).filter((e) => e.icon === 'voyage/en-selle');
    expect(selle.map((e) => e.tone), 'témoin : la bête rate ses Tests').toContain('echec');
    for (const e of selle) expect(e).toEqual({ actorId: h.id, icon: 'voyage/en-selle', label: expect.any(String), d: expect.objectContaining({ roll: expect.any(Number) }), tone: expect.stringMatching(/^(reussite|echec)$/) });
    expect(jour.lines.map((l) => texteDe(l.entree))).toContain(t('mt.wearyDay', { mount: possessionLabel(chien, banc.getState().catalogue), n: 4 }));
  });

  it('bête perdue en route (Boiteux/Patte brisée/morte) : la route continue à pied', () => {
    reglerLaPartie('voyage-allures', true);
    // La cascade du chien épuisé finit toujours par le rendre inutilisable ou mort sur 80 km au galop.
    let degraded = false;
    for (let seed = 1; seed <= 20 && !degraded; seed++) {
      seedBattleRng(seed);
      const h = hero();
      setup(map({ km: 80 }), [h], [chienDeTraitDresse('m1', h.id)]);
      banc.getState().partirEnVoyage('r1', 'monture', { allure: 'galop' });
      // Les dés de la journée (Dégâts de chute de selle, #1508) se jouent avant la nuit, comme au joueur.
      draineCascade(banc.getState);
      // La bascule à pied se joue en tête de la journée suivante (#4804).
      if (banc.getState().pendingRest) banc.getState().fenetreValider('repos');
      const st = banc.getState();
      if (st.journal.some((l) => l.sorte === 'geste' && l.geste.verbe === 'continuerAPied')) {
        degraded = true;
        // Le plan (s'il court encore) est repassé à pied.
        if (st.travelPlan) expect(st.travelPlan.mode).toBe('pied');
      }
    }
    expect(degraded).toBe(true);
  });

  it('bête morte ou à la patte brisée abandonnée sur la route : son propriétaire la perd au journal, sous ce qui l’a perdue (EDOC 07 l.146, l.163)', () => {
    reglerLaPartie('voyage-allures', true);
    let perdue = false;
    for (let seed = 1; seed <= 20 && !perdue; seed++) {
      seedBattleRng(seed);
      const h = hero();
      setup(map({ km: 80 }), [h], [chienDeTraitDresse('m1', h.id)]);
      const bete = banc.getState().possessions[0];
      const journal = capterLesEntrees(banc);
      banc.getState().partirEnVoyage('r1', 'monture', { allure: 'galop' });
      draineCascade(banc.getState);
      const apres = banc.getState().possessions[0];
      if (!apres.destroyed) continue;
      perdue = true;
      const morte = apres.nature === 'bete' && !!apres.corps?.dead;
      const proprietaire = banc.getState().party[0];
      expect(journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'possession')).toEqual([
        entreeDeFait(proprietaire, faitDePossession(proprietaire, { possession: { id: 'm1', nom: possessionLabel(bete, banc.getState().catalogue) } }, -1), { libelle: t(morte ? 'tf.morteDEpuisement' : 'tf.abandonSurLaRoute') }),
      ]);
    }
    expect(perdue).toBe(true);
  });

  it('fer/sangle/boiteux sont remis en état à l’ARRIVÉE (choix documenté — RAW sans coût ni durée)', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h], [mountPossession('m1', h.id, 'cheval-de-monte', 'perte-d-un-fer')]);
    banc.getState().partirEnVoyage('r1', 'monture'); // au pas (le fer force déjà le pas)
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    const mount = st.possessions.find((p) => p.uid === 'm1')!;
    expect(mount.nature === 'bete' ? mount.mountInjury : undefined).toBeUndefined();
    expect(st.journal.some((l) => texteDe(l).includes('remise en état'))).toBe(true);
  });

  it('la séquelle déclarée HORS de portée des soins (Patte brisée) survit à l’arrivée — le boiteux du même voyage, lui, est soigné', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h], [
      mountPossession('m1', h.id, 'cheval-de-monte', 'patte-brisee'),
      mountPossession('m2', h.id, 'poney', 'boiteux'),
    ]);
    banc.getState().partirEnVoyage('r1', 'pied'); // aucune des deux bêtes n'est montable (`preventsMount`)
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb'); // le voyage est bien ARRIVÉ (sinon l'assertion suivante serait vide)
    const injuryOf = (uid: string) => {
      const p = st.possessions.find((x) => x.uid === uid)!;
      return p.nature === 'bete' ? p.mountInjury : undefined;
    };
    expect(injuryOf('m2')).toBeUndefined(); // TÉMOIN : les soins d'arrivée ont bien tourné
    expect(injuryOf('m1')).toBe('patte-brisee'); // …et n'ont rien pu pour celle-ci (`notHealedByCare`)
  });

  it('une bête laissée au lieu ne bride plus la marche (EDOC 07 l.157) et n’est pas soignée à l’arrivée du groupe (MyEdO/game#5474)', () => {
    const fond = banc.getState().catalogue;
    banc.recomposer(catalogueDeTest({
      ...livreDe(fond), regles: { ...fond.composition.regles, 'voyage-allures': true },
      ...livreAugmente(fond, LIVRE_DE_LA_BETE),
    }));
    const h = hero();
    setup(map(), [h], [
      mountPossession('m1', h.id, BETE_DE_FIXTURE, 'perte-d-un-fer'),
      mountPossession('m2', h.id, BETE_DE_FIXTURE, 'boiteux'),
    ]);
    expect(lameLedCapKmh(banc.getState().party, banc.getState().possessions)).toBe(3);
    banc.getState().remiserLaPossession('m2');
    expect(lameLedCapKmh(banc.getState().party, banc.getState().possessions)).toBeNull();
    banc.getState().partirEnVoyage('r1', 'pied');
    const st = banc.getState();
    expect(positionDuGroupe(st)?.lieu).toBe('pb');
    const injuryOf = (uid: string) => {
      const p = st.possessions.find((x) => x.uid === uid)!;
      return p.nature === 'bete' ? p.mountInjury : undefined;
    };
    expect(injuryOf('m1')).toBeUndefined();
    expect(injuryOf('m2')).toBe('boiteux');
  });

  it('chute de selle (Dégâts de Chute, EDOC 07 l.167/l.174) : le héros encaisse ET `party` est FLUSHÉ (nouvelle référence, re-rendu HUD/fiche)', () => {
    reglerLaPartie('voyage-allures', true);
    // Chien M4/BE2 au galop sur 80 km : Incidents de monte garantis ; on cherche une graine qui produit
    // une chute de selle (Sangle cassée/Perte d'un fer ratée, l.166/l.171) sans tuer/estropier la bête
    // avant (le héros doit rester en selle assez longtemps pour chuter au moins une fois).
    let fell = false;
    for (let seed = 1; seed <= 60 && !fell; seed++) {
      seedBattleRng(seed);
      const h = hero();
      setup(map({ km: 80 }), [h], [chienDeTraitDresse('m1', h.id)]);
      const partyRefBefore = banc.getState().party;
      const woundsBefore = banc.getState().party[0].wounds.current;
      banc.getState().partirEnVoyage('r1', 'monture', { allure: 'galop' });
      // Le 1d10 des Dégâts de chute de selle tombe à la PORTE (#1508) : l'étape à dé nu appendue à la
      // journée est jouée ici, comme n'importe quel jet de la séquence de voyage.
      draineCascade(banc.getState);
      const st = banc.getState();
      const heroAfter = st.party.find((p) => p.id === h.id);
      if (heroAfter && heroAfter.wounds.current < woundsBefore) {
        fell = true;
        // Le `set` de fin de journée porte une NOUVELLE référence `party` (flush) — sinon les abonnés
        // Zustand keyés par référence (`useGame(s => s.party)`, HUD/fiche) ne re-rendent jamais la
        // mutation en place d'`applyFall` (régression relevée en revue #617/#618 Lot 2).
        expect(st.party).not.toBe(partyRefBefore);
        expect(heroAfter.wounds.current).toBeLessThan(woundsBefore);
      }
    }
    expect(fell).toBe(true);
  });

  it('attelage forcé (diligence, l.229) : Tests de Conduite d’attelage par km ; Échec Stupéfiant → Problème de véhicule', () => {
    reglerLaPartie('voyage-allures', true);
    // Conducteur sans Compétence (Ag 30 → cible basse) : échecs fréquents, Stupéfiants fréquents.
    let problem = false;
    for (let seed = 1; seed <= 30 && !problem; seed++) {
      seedBattleRng(seed);
      setup(map({ km: 30, modes: ['diligence'] }));
      const etapes = etapesPosees(() => {
        banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', allure: 'galop' });
        drainCascade(); // #270 : le Test de Conduite d'attelage au km est une étape influençable (conducteur piloté par un humain)
      });
      const st = banc.getState();
      expect(etapes.some((e) => e.kind === 'rythmeForceATerre'), 'le km d’allure forcée pose son Test de Conduite d’attelage').toBe(true);
      if (st.journal.some((l) => texteDe(l).includes('Problème de véhicule'))) problem = true;
      // Fin de trajet propre : arrivé, ou dégradé à pied (véhicule hors d'usage), ou halte de nuit.
      while (banc.getState().pendingRest && banc.getState().travelPlan) sleepThroughHalt();
    }
    expect(problem).toBe(true);
  });

  it('attelage « Endommagé » : la coque du trajet porte l’État au camp du groupe, et le jour suivant roule à la cadence de base (EDOC 07 l.280)', () => {
    reglerLaPartie('voyage-allures', true);
    // On cherche une graine où le Problème tiré est « Endommagé » (01-50 Incontrôlable maîtrisé exclu).
    const endommage = () => {
      const vehicule = banc.getState().travelPlan?.vehicle;
      return !!vehicule?.conditions.some((e) => e.id === 'vehicule-endommage');
    };
    let lame = false;
    for (let seed = 1; seed <= 60 && !lame; seed++) {
      seedBattleRng(seed);
      setup(map({ km: 200, modes: ['diligence'] }), [hero({ items: [ration('r1'), ration('r2'), ration('r3')] })]);
      creditBourse(banc.getState, banc.setState, 'h', { gold: 5, silver: 0, brass: 0 });
      banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', allure: 'galop' });
      drainCascade(); // #270 : le Test de Conduite d'attelage au km est une étape influençable (conducteur piloté par un humain)
      lame = endommage();
      while (banc.getState().pendingRest && banc.getState().travelPlan && !lame) {
        sleepThroughHalt();
        lame = endommage();
      }
    }
    expect(lame).toBe(true);
    const vehicule = banc.getState().travelPlan!.vehicle!;
    expect(banc.getState().journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat' && e.fait.id === 'vehicule-endommage')).toEqual([
      expect.objectContaining({ fait: expect.objectContaining({ genre: 'etat', id: 'vehicule-endommage', cible: vehicule.id, camp: 'groupe', valeur: 1 }) }),
    ]);
    const st = banc.getState();
    const auPas = devisDeTrajet(st, 'groupe', st.worldMap!.routes[0], lieuDeTest('pa'), 'diligence').kmh;
    const jours = () => banc.getState().travelPlan?.log ?? [];
    const avant = jours().length;
    sleepThroughHalt();
    drainCascade();
    expect(jours().length).toBeGreaterThan(avant);
    const suivant = jours()[jours().length - 1];
    expect((suivant.kmTo - suivant.kmFrom) / suivant.hours).toBeCloseTo(auPas);
  });
});
