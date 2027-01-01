/** Les périls du fleuve : échouage, exposition, entretien, descente entière. */
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import { setDesFixes } from '../engine/fixedDie';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { buildRiverDayCascade } from './riverVoyageFlow';
import { findRiverPeril } from '../engine/riverNavigation';
import { appliquerEnChaine, avanceEtapeCascade, cascadeDeTest, draineCascade, TESTE_DE_TEST } from './cascade.testkit';
import { t } from '../i18n';
import { seedBattleRng } from './battleRng';
import { RULE_REF } from '../engine/ruleRefs';
import type { CascadeStep } from './pendings/cascade';
import { aucunDe, desEnSuite } from '../engine/dice.testkit';
import type { Possession } from '../engine/possession';
import { critiquesDeNavireDe, jetDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planDeDescente } from './aubeDeVoyage.testkit';
import { perilsAEchouageCertain } from './descente.testkit';
import { banc, BE_DE_LA_BARGE, get, launch, rateLaDetection, rouvrirLeBanc, set } from './descenteDuFleuve.testkit';

beforeEach(() => rouvrirLeBanc());

/**
 * BARRAGE de débris (MSRC 31 l.11) — CHOIX joueur : forcer au bélier (+10 Dégâts à la coque) ou déblayer
 * à la main (3d10 objets × 4d10 Enc, coque intacte, temps perdu). Aucun défaut : la décision revient au joueur.
 */
describe('barrage fluvial (MSRC 31 l.11) — forcer au bélier OU déblayer à la main', () => {
  /** Déroule la cascade, tranchant chaque étape « choix » avec `key`. */
  function drainChoosing(key: string): void {
    draineCascade(get, 300, undefined, () => key);
  }

  it('cadence COMMANDÉE (#2545) : le choix sans défaut rouvre la fenêtre du JOUR, et le jour reprend après lui', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    const pc = get().pendingCascade!;
    expect(pc.purpose, 'le pilote du jour s’arrête sur la décision, en fenêtre de JOUR').toBe('travelDay');
    const cur = pc.participants[pc.cursor];
    expect(cur.kind).toBe('fleuveChoixDObstacle');
    expect(cur.options!.map((o) => o.key).sort()).toEqual(['deblayer', 'forcer']);
    expect(cur.defaultChoice, 'MSRC 31 l.11 : le choix revient aux Personnages').toBeUndefined();
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B', 'le jour est suspendu au choix').toBeFalsy();
    drainChoosing('forcer');
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B', `journal :\n${get().journal.map((e) => texteRedige(e)).join('\n')}`).toBeTruthy();
  });

  it('cadence COMMANDÉE (#2545) : après la décision, la suite du jour (Débris) se résout d’un bloc — aucun jet n’attend le joueur', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }, { perilId: 'debris', chance: 100 }] });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    const pc = get().pendingCascade!;
    const choix = pc.participants[pc.cursor];
    expect(choix.kind, 'le jour s’arrête sur la décision').toBe('fleuveChoixDObstacle');
    expect(pc.participants.slice(pc.cursor + 1).some((s) => s.kind === 'fleuveTestDePeril'), 'le péril de Débris suit la décision').toBe(true);
    // Le barrage tient tant qu'il lui reste des Blessures : chaque coup de bélier est un choix du joueur, et lui seul.
    for (let p = get().pendingCascade; p?.purpose === 'travelDay' && p.participants[p.cursor]?.kind === 'fleuveChoixDObstacle'; p = get().pendingCascade) {
      avanceEtapeCascade(get, undefined, () => 'forcer');
    }
    const apres = get().pendingCascade;
    expect(apres?.purpose ?? null, `la fenêtre du JOUR s’est refermée — journal :\n${get().journal.map((e) => texteRedige(e)).join('\n')}`).not.toBe('travelDay');
    expect(get().pendingRest || positionDuGroupe(get())?.lieu === 'B', 'le jour est allé à son terme').toBeTruthy();
  });

  // 1d10 × 10 d'Endurance, 2d10 Blessures ; 10 Dégâts moins le BE.
  it.each([
    { endurance: 3, blessures: 7, coups: 1 },
    { endurance: 3, blessures: 8, coups: 2 },
    { endurance: 9, blessures: 3, coups: 3 },
  ])('FORCER au bélier : un barrage de BE $endurance et $blessures Blessures cède au coup $coups, dix Dégâts à la coque chaque fois, son BE déduit (MSRC 31 l.11 ; MSRC 29 l.5)', ({ endurance, blessures: tirees, coups }) => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!, journal: [] });
    const check = buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const { etapes, ouvertes } = appliquerEnChaine(get, set, check, desEnSuite([1, endurance, Math.floor(tirees / 2), Math.ceil(tirees / 2)]));
    expect(etapes.map((e) => e.de?.spec).filter(Boolean)).toEqual([{ n: 1, sides: 10 }, { n: 2, sides: 10 }]);
    const nombre = get().journal.length;
    let choix: CascadeStep | undefined = ouvertes[0];
    let joues = 0;
    for (; choix; joues++) {
      const issue = appliquerEnChaine(get, set, { ...choix, chosen: 'forcer' }, aucunDe);
      issue.applique.forEach((e) => get().ecrireAuJournal(e));
      choix = issue.ouvertes[0];
    }
    expect([joues, nombre]).toEqual([coups, 0]);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(60 - (10 - BE_DE_LA_BARGE) * coups);
    const blessures = get().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'blessures' ? [{ fait: e.fait, source: e.source }] : []));
    expect(blessures).toEqual(Array.from({ length: coups }, () => ({
      fait: { genre: 'blessures', cible: get().travelPlan!.vehicle!.id, camp: 'groupe', valeur: BE_DE_LA_BARGE - 10, mitigation: { be: 'deduit', pa: 'touches' } },
      source: { libelle: findRiverPeril('barrage', get().catalogue)!.label },
    })));
  });

  it('un barrage dont le BE vaut les Dégâts du bélier ne se force pas : l’option le refuse, le déblayage reste (EDO 80 l.17)', () => {
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    set({ travelPlan: planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!, journal: [] });
    const check = buildRiverDayCascade(get, set, get().worldMap!.routes[0]).steps.find((s) => s.kind === 'fleuveTestDePeril')!;
    const [choix] = appliquerEnChaine(get, set, check, desEnSuite([1, 10, 1, 1])).ouvertes;
    expect(choix.options!.map((o) => [o.key, o.refus])).toEqual([['deblayer', undefined], ['forcer', { motif: 'belierSansEffet', degats: 10, bonusDEndurance: 10 }]]);
  });

  it('DÉBLAYER à la main → coque INTACTE ; les objets, puis leur Encombrement, se tirent au monde, et leurs heures amputent le jour (MSRC 31 l.11)', () => {
    setDesFixes(true);
    onTestFinished(() => setDesFixes(false));
    launch(false, 45, { riverPerils: [{ perilId: 'barrage', chance: 100 }] });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    const clear = findRiverPeril('barrage', get().catalogue)!.clear!;
    const poses: Record<string, number> = { 'fleuve-barrage-objets': 10, 'fleuve-barrage-encombrement': 3 * clear.encPerHour - 1 };
    const heuresDues = new Set<number>();
    banc.subscribe((e) => { const h = e.travelPlan?.river?.heuresDues; if (h !== undefined) heuresDues.add(h); });
    const des = [];
    for (let i = 0; i < 300 && get().pendingCascade; i++) {
      const p = get().pendingCascade!;
      const cur = p.participants[p.cursor];
      avanceEtapeCascade(get, (st) => poses[st.kind], () => 'deblayer');
      if (cur && cur.kind in poses) des.push([cur.kind, cur.worldOwner, cur.de!.spec]);
    }
    expect(des).toEqual([
      ['fleuve-barrage-objets', true, clear.objects.dice],
      ['fleuve-barrage-encombrement', true, { ...clear.encPerObject.dice, n: 10 * clear.encPerObject.dice.n }],
    ]);
    expect([...heuresDues], 'trois heures de la journée de marche').toEqual([3]);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(60);
    expect(get().journal.flatMap((e) => (e.sorte === 'compte' ? [e.compte] : []))).toEqual([{ flux: 'voyage', quoi: 'travaux', minutes: 180 }]);
  });
});

describe('renflouage à l\'échouage (MSRC 29 l.55) — l\'Enc de la CARGAISON entre dans le malus de Force', () => {
  /** La Détection ratée d'Eaux peu profondes échoue le bateau, cargaison `cargoEnc` embarquée : rend son issue. */
  function strand(cargoEnc: number) {
    launch();
    banc.recomposer(catalogueDeTest({ ...livreDe(get().catalogue), 'river-perils.json': perilsAEchouageCertain(get().catalogue) }));
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    // La cargaison vit sur un porteur RÉEL embarqué (chariot de convoi, Possession — SOCLE POSSESSIONS
    // #617/#618) — `partyCargoTotalEnc` la lit (#327).
    const ownerId = get().party[0].id;
    const possessions: Possession[] = [
      { uid: 'convoi-1', ownerId, nature: 'vehicule', vehicleId: 'diligence', location: { kind: 'avec-son-proprietaire' }, items: [], cargo: cargoEnc > 0 ? [{ uid: 'lot-1', cargoId: 'vin-eau-de-vie', enc: cargoEnc, basePriceGold: 10 }] : [] },
    ];
    set({ possessions, travelPlan: plan, journal: [] });
    seedBattleRng(7);
    const issue = rateLaDetection();
    return { applique: issue.applique, renflouage: issue.ouvertes.find((st) => st.kind === 'fleuveEchouageForce') };
  }
  /** Le malus de renflouage de l'Encombrement `enc` (bateau et cargaison). MSRC 29 l.55 */
  const malusDEnc = (enc: number) => expect.objectContaining({ value: -enc, famille: 'circonstance', ref: RULE_REF['navigation-echouage'] });

  it('une barge vide s’échoue : l’État « Échoué » sur la coque au camp du groupe, et le renflouage porte le malus de son propre Encombrement', () => {
    const { applique, renflouage } = strand(0);
    const coque = get().travelPlan!.vehicle!;
    expect(applique.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat')).toEqual([
      expect.objectContaining({ source: { libelle: t('fleuve.sourceEchouage') }, fait: expect.objectContaining({ genre: 'etat', id: 'echoue', cible: coque.id, camp: 'groupe', valeur: 1 }) }),
    ]);
    expect(renflouage?.mods).toContainEqual(malusDEnc(100));
  });

  it('CHARGÉE lourdement → Force Intermédiaire, malus = Enc totale (bateau + cargaison), MSRC 29 l.55', () => {
    const { renflouage } = strand(80);
    expect(renflouage?.difficulty).toBe('intermediaire');
    expect(renflouage?.mods).toContainEqual(malusDEnc(180));
  });

  it('cargaison légère ≠ cargaison lourde → malus DIFFÉRENT (l\'Enc suivie)', () => {
    expect(strand(20).renflouage?.mods).toContainEqual(malusDEnc(120));
    expect(strand(120).renflouage?.mods).toContainEqual(malusDEnc(220));
  });

  it('la coque encaisse 12 Dégâts à l\'échouage (MSRC 29 l.55), son BE déduit, cargaison ou non', () => {
    strand(50);
    expect(get().travelPlan!.vehicle!.wounds.current).toBe(60 - (12 - BE_DE_LA_BARGE));
  });
});

describe('influence effective — Résilience sur un jet du jour fluvial', () => {
  it('la Résilience force la réussite d\'un jet du jour (le mécanisme UNIQUE de cascade s\'applique)', () => {
    launch();
    // Un héros doté de points de Résilience à dépenser sur son jet du jour.
    set({ party: get().party.map((h) => (h.id === 'r-gunnar' ? { ...h, resilience: 2 } : h)) });
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    const pc = get().pendingCascade!;
    expect(pc.purpose).toBe('travelDay');
    // La 1ʳᵉ étape-jet est bien un participant influençable de la cascade.
    const cur = pc.participants[pc.cursor];
    expect(cur.target).not.toBeNull();
    // On force la réussite (forceSuccess) AVANT de rouler : l'API de cascade l'accepte (mécanisme partagé).
    get().jetForcerLaReussite('cascade', cur.id);
    const after = get().pendingCascade!.participants[get().pendingCascade!.cursor];
    expect(after.result?.success).toBe(true);
  });
});

describe('exposition hydrique de la descente (MSRC 53 l.5-9, MSRC 54 l.3-5) — dé d’auteur puis Test de Résistance par héros', () => {
  /** Les entrées de dé du Test d'Exposition (Résistance). */
  const lignesDeResistance = () => get().journal.filter((e) => jetDe({ skill: 'resistance' }).asymmetricMatch(e));

  it('route COMMANDÉE : tirage garanti → aucune fenêtre, une ligne de Résistance au journal par héros exposé', () => {
    launch(false, 45, { riverExposure: { source: 'aval-grande-ville-8km', mode: 'ingestion', chance: 100 } });
    seedBattleRng(4);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'commande' });
    expect(get().pendingCascade, 'ni la fenêtre du jour, ni celle du dé, ni celle des Tests').toBeNull();
    const exposes = get().party.filter((h) => !h.dead);
    const lignes = lignesDeResistance();
    expect(lignes.length, `journal :\n${JSON.stringify(get().journal)}`).toBe(exposes.length);
    for (const h of exposes) expect(lignes.filter((l) => l.sorte === 'jet' && l.camp.nom === h.label), h.label).toHaveLength(1);
  });

  it('cadence JOUR-PAR-JOUR (déclarée au départ) : le dé de MONDE puis les Tests s’ouvrent en fenêtre, sans ligne de dé au journal', () => {
    launch(false, 45, { riverExposure: { source: 'aval-grande-ville-8km', mode: 'ingestion', chance: 100 } });
    seedBattleRng(4);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    let g = 0;
    while (get().pendingCascade?.purpose === 'travelDay' && g++ < 200) avanceEtapeCascade(get);
    const chance = get().pendingCascade!;
    expect(chance.participants[chance.cursor].kind, 'le dé d’auteur est joué par le siège du monde (#1426)').toBe('fleuveExpositionTirage');
    expect(chance.purpose, 'purpose dédié : sa clôture reprend la fin du jour (#344)').toBe('riverExposure');
    avanceEtapeCascade(get);
    // Le dé réussi insère dans SA cascade la bande des Tests d'Exposition, une rangée par héros.
    const pc = get().pendingCascade;
    expect(pc?.purpose).toBe('riverExposure');
    expect(pc?.participants.slice(pc.cursor).map((s) => [s.kind, s.participants?.map((r) => r.id)])).toEqual([['fleuveExposition', get().party.filter((h) => !h.dead).map((h) => h.id)]]);
    expect(lignesDeResistance(), 'la fenêtre montre les dés : le journal ne les redit pas').toEqual([]);
  });

  it('#344 : jour → Exposition → halte de nuit DIFFÉRÉE → jour suivant se ré-arme (aucun soft-lock)', () => {
    // 24 km (1 jour ne suffit pas : ~plusieurs étapes de descente) avec exposition GARANTIE chaque jour.
    launch(false, 24, { riverExposure: { source: 'grande-ville-marais', mode: 'ingestion', chance: 100 } });
    seedBattleRng(4);
    get().partirEnVoyage('r-reik', 'barge-fluviale', { cadence: 'jourParJour' });
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    // Draine la cascade du JOUR puis, ENCHAÎNÉE, la cascade d'Exposition (purpose riverExposure).
    draineCascade(get);
    // La halte de nuit s'est ouverte APRÈS l'Exposition (jamais court-circuitée) — plus aucune cascade pendante.
    expect(get().pendingCascade).toBeNull();
    expect(get().pendingRest).toBeTruthy();
    // La nuit franchie, la journée SUIVANTE se ré-arme (nouvelle cascade travelDay) — le voyage repart.
    get().fenetreValider('repos');
    expect(get().pendingRest).toBeNull();
    expect(get().pendingCascade?.purpose).toBe('travelDay');
    expect(get().travelPlan?.river).toBeTruthy();
    expect(get().travelPlan?.interrupted).toBe(false);
  });

  it('un héros peut CONTRACTER la maladie sur échec du Test d\'Exposition (contraction directe, MSRC 55)', () => {
    launch(false, 45, { riverExposure: { source: 'grande-ville-marais', mode: 'ingestion', chance: 100 } });
    set({ party: get().party.map((h) => ({ ...h, characteristics: { ...h.characteristics, endurance: 1 } })) });
    seedBattleRng(1);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get); // draine le jour PUIS l'exposition (chaînés)
    const anyDiseased = get().party.some((h) => (h.diseases ?? []).length > 0);
    expect(anyDiseased).toBe(true);
  });
});

describe('entretien du jour de voyage — la Faim se résout À LA HALTE, après le repas (LDB 18 l.335-341)', () => {
  const stripRations = () => set({ party: get().party.map((h) => ({ ...h, items: (h.items ?? []).filter((i) => i.trappingId !== 'ration'), hunger: undefined })) });

  it('AUCUN Test de Faim n\'est roulé EAGER pendant le jour de descente (avant la halte)', () => {
    launch(false, 45);
    stripRations();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get); // draine la cascade du jour → halte de nuit
    expect(get().pendingRest).toBeTruthy();
    expect(get().journal.map((e) => texteRedige(e)).join('\n')).not.toMatch(/Faim : Test de Résistance/);
    for (const h of get().party) expect(h.hunger?.days ?? 0).toBe(0);
  });

  it('le repas d\'auberge à la halte couvre la journée → PERSONNE n\'est affamé au réveil', () => {
    launch(false, 45);
    stripRations();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
    for (const h of get().party) get().fenetreChoisir('repos', 'pitance', 'repas', h.id);
    get().fenetreValider('repos');
    draineCascade(get);
    for (const h of get().party) {
      expect(h.hunger?.days ?? 0).toBe(0);
      expect(h.hunger?.failures ?? 0).toBe(0);
    }
  });

  it('SANS repas ni ration (belle étoile, ventre vide), la Faim suit son cours — étape de cascade, pas de régression', () => {
    launch(false, 45);
    stripRations();
    seedBattleRng(7);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    draineCascade(get);
    expect(get().pendingRest).toBeTruthy();
    for (const h of get().party) { get().fenetreChoisir('repos', 'couchage', 'dehors', h.id); get().fenetreChoisir('repos', 'pitance', 'rien', h.id); }
    get().fenetreValider('repos');
    draineCascade(get);
    for (const h of get().party) expect(h.hunger?.days ?? 0).toBe(1);
  });
});

describe('descente end-to-end — le Reik jusqu\'à Altdorf (cascades jour + nuit enchaînées)', () => {
  beforeEach(() => launch(false, 120, { riverPerils: [{ perilId: 'debris', chance: 40 }] }));

  it('la barge descend jusqu\'à destination (jours + haltes traversés), le voyage retombe à null', () => {
    seedBattleRng(9);
    get().partirEnVoyage('r-reik', 'barge-fluviale');
    for (let i = 0; i < 120; i++) {
      if (!get().travelPlan && positionDuGroupe(get())?.lieu === 'B') break;
      if (get().pendingCascade) { draineCascade(get); continue; }
      if (get().pendingRest) { get().fenetreValider('repos'); draineCascade(get); continue; }
      if (!get().travelPlan) break;
    }
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe('B'); // arrivée à Altdorf
    expect(get().gameTime).toBeGreaterThanOrEqual(24 * 60); // au moins une journée a passé
  });
});

/**
 * #270 / #1657 B3-2 — CONSÉQUENCE d'un Critique au gréement sur les personnes à bord (MSRC 29 l.35 :
 * « Toute personne présente sur le pont doit faire un Test d'Initiative ou subir +5 Dégâts, et gagner
 * un État *Empêtré* »). Le jet ne se dérive plus au voyage : c'est le MÊME nœud `test` de la rangée
 * que lit le combat naval, ouvert par la PORTE canonique. La SURFACE reste la seule variable, et elle
 * est tranchée par le socle : porteurs tenus par un siège → UNE bande de N rangées ; personne à bord
 * n'est piloté par un humain → voie INLINE, journalisée.
 */
describe('#270 / #1657 B3-2 — Critique au gréement : le coup à l’équipage passe par la porte', () => {
  function riggingFailStep(actorId: string) {
    return cascadeDeTest([{ difficulty: 'intermediaire', teste: TESTE_DE_TEST, id: 'rig', kind: 'fleuveGreement', actorId, rollLabel: 'Voile', base: 40, target: 40,
      result: { roll: 90, target: 40, sl: drFixe(-5), success: verdictFixe(false) } }], { title: fixtureText('Journée'), purpose: 'travelDay' });
  }

  /** MSRC 29 l.35 : « Toute personne présente sur le pont » — la rangée vise la STATION, et personne
   *  n'y est sans épinglage joueur (`Combatant.station`, aucun défaut inféré). */
  const surLePont = () => set({ party: get().party.map((x) => ({ ...x, station: 'pont' })) });

  it('personnes PILOTÉES PAR UN HUMAIN → UNE bande influençable (une rangée par siège), rien de résolu d’office', () => {
    launch();
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: plan, journal: [] });
    seedBattleRng(1);
    surLePont();
    const h = get().party[0];
    set({ pendingCascade: riggingFailStep(h.id) as never });
    get().jetValider('cascade'); // valide l'échec → Critique au gréement
    const pc = get().pendingCascade;
    expect(pc).toBeTruthy();
    const bande = pc!.participants.find((s) => s.kind === 'testDeclencheEnBande');
    expect(bande, 'aucune bande : le Test d’Initiative de la rangée est resté silencieux').toBeTruthy();
    expect(bande!.participants!.map((p) => p.id)).toEqual(get().party.map((x) => x.id));
    expect(bande!.participants!.every((p) => p.interactive && !p.result), 'un dé est déjà tombé').toBe(true);
    expect(get().party.find((x) => x.id === h.id)!.dead).toBeFalsy(); // pas encore résolu
  });

  it('même Critique, personnes IA (`aiControlled`) → voie INLINE de la porte (aucune bande), et le journal PORTE les jets', () => {
    launch();
    const plan = planDeDescente(get, 'r-reik', lieuDeTest('A'), lieuDeTest('B'), get().worldMap!.routes[0], 'barge-fluviale')!;
    set({ travelPlan: plan, journal: [] });
    seedBattleRng(1);
    set({ party: get().party.map((x) => ({ ...x, aiControlled: true, station: 'pont' })) });
    const h = get().party[0];
    set({ pendingCascade: riggingFailStep(h.id) as never });
    get().jetValider('cascade');
    expect(get().pendingCascade).toBeNull(); // 1 seule étape, tout résolu inline → cascade close
    // MSRC 29 l.29-35
    expect(critiquesDeNavireDe(get().journal).map((c) => c.localisation)).toEqual(['greement']);
    // Le journal est la SEULE surface d'un porteur que personne ne tient : il PORTE le jet (une ligne
    // par personne à bord), au lieu de ne rendre que son issue.
    expect(get().journal.filter((e) => jetDe({ characteristic: 'initiative' }).asymmetricMatch(e)), 'un jet inline n’est pas dit au journal')
      .toHaveLength(get().party.length);
  });
});
