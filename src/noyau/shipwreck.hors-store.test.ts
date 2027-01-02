import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { entreeDeJalon, entreeDeNarration, type EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { capterLesEntrees, catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { entreeDeFait, faitDePossession } from '../engine/faits';
import { possessionLabel } from '../engine/possession';
import { t } from '../i18n';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import { beginShipwreck } from './shipwreck';
import { runSeaDay } from './voyageEnMer/journee';
import { checkBattleOver, constaterLesMisesHorsDeCombat } from './combat/finDeCombat';
import { vehicleCombatant } from '../engine/vehicle';
import { lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { seedBattleRng } from './battleRng';
import { setRule, resetRule } from '../engine/policy';
import { poserLEtat } from '../engine/poseDesEtats';
import type { Combatant } from '../engine/types';
import type { CascadeStep } from './pendings/cascade';
import type { DocumentDeNaufrage } from './shipwreck';
import type { Possession, PossessionInput } from '../engine/possession';
import { resetCadence, setCadence } from '../engine/cadence';
import { draineCascade } from './cascade.testkit';
import { garanti } from '../lib/garanti';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { carteDeMer } from './carteDeMer.testkit';
import { avecLaPosition } from './compagnies';
import { ajouterLaPossession, sinistrerLesCoques } from './possessionsFlow';
import { applyEffects } from './effets/effets';
import { cleDeDe } from '../engine/faitsDOp';
import { fixtureText } from '../i18n/fixtureText';
import type { PlayerText } from '../i18n/playerText';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { planEnMer } from './aubeDeVoyage.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { poserLesBlessures } from '../engine/characteristics';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc() }); });

/**
 * NAUFRAGE (#244, cascade #269) — séquence de survie unique branchée aux deux sites de coulée (avarie de
 * voyage, combat naval). Chaque héros conscient à bord tente un Test de Natation (LDB 09 l.370) — une
 * ÉTAPE de cascade INFLUENÇABLE (Chance/Pacte/Résilience) par héros piloté par un humain (défaut des tests :
 * `combat-cadence` = 'manuel', héros non `aiControlled` → `pilotedByHuman` vrai) ; un groupe SANS pilote
 * humain se résout inline. Les rescapés s'échouent, les noyés meurent (LDB 18 l.342), le navire + la
 * cargaison sombrent (`vessel` → null, IMMÉDIAT). Tous noyés → défaite.
 */
const get = () => banc.getState();
const set: Banc['setState'] = (p) => banc.setState(p);

/** Fixe la valeur de Natation d'un héros par sa Force (Natation non possédée → carac F, cf. `testValue`). */
function swim(h: Combatant, f: number): Combatant {
  return { ...h, characteristics: { ...(h.characteristics ?? {}), force: f } as never };
}

/** Héros Inconscient, à `fate` Points de Destin : ne peut PAS nager → noyade DÉTERMINISTE (chemin sans jet dans `beginShipwreck`). */
function knockedOut(h: Combatant, fate = 0): Combatant {
  const c = { ...h, fate, conditions: [...(h.conditions ?? [])] };
  poserLEtat(c as never, 'inconscient', 1, catalogueDuProcessus(), { auteur: null });
  return c;
}

/** Pilote la cascade de naufrage jusqu'à sa clôture (« Lancer » puis « Continuer » étape par étape) —
 *  sert à driver les scénarios PILOTÉS PAR UN HUMAIN (défaut des tests) jusqu'au dénouement. */
function drainSwimCascade(): void {
  draineCascade(get, 20);
}

/** Les faits du document de naufrage remis, sans son estampille de remise ; `null` sans lui. */
function documentDeNaufrage(): DocumentDeNaufrage | null {
  const d = get().document;
  return d?.genre === 'naufrage' ? { genre: d.genre, navire: d.navire, heros: d.heros, rivage: d.rivage } : null;
}

/** Étape de Natation dont le jet est POSÉ en RÉUSSITE : l'issue du Test ne dépend d'aucun dé ambiant
 *  (position du flux RNG partagé du worker, #1014) — seule la conséquence est sous mesure. */
function swimSuccess(step: CascadeStep): CascadeStep {
  return { ...step, result: { roll: 5, target: step.target!, sl: drFixe(Math.floor((step.target! - 5) / 10)), success: verdictFixe(true) } };
}

function freshState() {
  seedBattleRng(1);
  resetCadence();
  banc.setState({
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    battle: null,
    worldMap: carteDeMer,
    ...avecLaPosition(banc.getState(), { lieu: lieuDeTest('A') }),
    lieuOuvert: false,
    travelPlan: null,
    partyWiped: false,
    document: null,
    gameTime: 8 * 60,
    lastUpkeepDay: 0,
    vessel: { uid: 'navire-1', vehicleId: 'cogue', jauges: moralDeTest(), cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }] },
    journal: [],
    pendingCascade: null,
    suspendedCascades: [],
  } as never);
  // Bandes auto désactivées : les Tests de Natation sont pilotés par la seule valeur (déterminisme).
  setRule('test-bandes-auto', 'off');
}

afterEach(() => { resetRule('test-bandes-auto'); resetRule('mer-naufrage-natation'); resetCadence(); });

describe('beginShipwreck — cascade de survie (héros pilotés par un humain, défaut des tests)', () => {
  beforeEach(freshState);

  it('mélange rescapés / noyés : navire + cargaison perdus, dénouement à l’écran, morts morts', () => {
    setRule('mer-naufrage-natation', 'intermediaire'); // cible = valeur (Natation)
    // party[0]/[2] bons nageurs (F 200) → rescapés ; party[1] Inconscient → noyade déterministe (pas de jet).
    set({ party: [swim(get().party[0], 200), knockedOut(get().party[1]), swim(get().party[2], 200)] } as never);
    set({ travelPlan: { routeId: 'r1', fromPlaceId: 'A', toPlaceId: 'B', mode: 'mer', km: 550, kmDone: 500, hoursPerDay: 24, interrupted: false } as never });

    beginShipwreck(get, set);

    // Vessel/travelPlan purgés IMMÉDIATEMENT (indépendant de l'issue des jets, à l'ouverture de la cascade).
    expect(get().vessel).toBeNull();
    expect(get().travelPlan).toBeNull();
    // Une étape de Natation par nageur CONSCIENT — l'Inconscient n'en porte aucune (déjà noyé).
    const casc = get().pendingCascade!;
    expect(casc).toBeTruthy();
    expect(casc.participants).toHaveLength(2);
    expect(casc.participants.every((s) => s.kind === 'naufrageNatation' && s.rollLabel === 'Natation')).toBe(true);
    expect(get().party[1].dead).toBe(true); // Inconscient → noyé d'office, avant même la cascade

    drainSwimCascade();

    expect(get().pendingCascade).toBeNull();
    expect(get().party[0].dead).toBeFalsy();          // F 200 → rejoint la côte
    expect(get().party[2].dead).toBeFalsy();
    // Dénouement à l'écran : le document porte l'issue de CHAQUE héros à bord, dans l'ordre du groupe, et le rivage.
    const [a, b, c] = get().party;
    expect(documentDeNaufrage()?.heros.map((h) => [h.id, h.issue])).toEqual([[a.id, 'nage'], [b.id, 'inconscient'], [c.id, 'nage']]);
    expect(documentDeNaufrage()?.rivage).not.toBeNull();
    // C13 (#7051) : l'ouverture, puis la clôture qui nomme les seuls nageurs rescapés et le rivage.
    expect(get().journal.filter((e) => e.sorte === 'jalon')).toEqual([
      entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }),
      entreeDeJalon({ flux: 'naufrage', moment: 'cloture', rescapes: [{ id: a.id, nom: 'Soldat' }, { id: c.id, nom: 'Sorcier' }], rivage: { id: lieuDeTest('B'), nom: 'Erengrad' } }),
    ]);
    expect(get().partyWiped).toBeFalsy();             // au moins un rescapé
  });

  it('la Chance est dépensable sur un échec de Natation et TRANSFORME le résultat (survie)', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    const h = swim(get().party[0], 200);
    h.fortune = 1;
    h.resilience = 1;
    set({ party: [h] } as never);

    beginShipwreck(get, set);
    const casc = get().pendingCascade!;
    expect(casc.participants).toHaveLength(1);
    const stepId = casc.participants[0].id;
    // Force un ÉCHEC sur l'étape courante (comme `cascade.hors-store.test.ts`) puis dépense la Chance : succès forcé.
    set({ pendingCascade: { ...casc, participants: [{ ...casc.participants[0], result: { roll: 88, target: casc.participants[0].target!, sl: drFixe(-5), success: verdictFixe(false) } }] } });
    get().jetRelancer('cascade', stepId); // 1 Point de Chance dépensé (relance simple)
    expect(get().party[0].fortune).toBe(0);
    get().jetForcerLaReussite('cascade', stepId); // Résilience — ici on force directement le succès pour clore le test
    expect(get().pendingCascade!.participants[0].result!.success).toBe(true);
    get().jetValider('cascade');

    expect(get().pendingCascade).toBeNull();
    expect(get().party[0].dead).toBeFalsy(); // la Chance a transformé la noyade en survie
    // Chemin RÉEL de clôture : échouage au rivage, dénouement à l'écran, rien de parqué.
    expect(get().lieuOuvert).toBe(true);
    expect(documentDeNaufrage()?.genre).toBe('naufrage');
    expect(get().suspendedCascades).toHaveLength(0);
  });

  it('la clôture échoue le rescapé au rivage : la cascade se ferme et joue son dénouement', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    set({ party: [swim(get().party[0], 200)] } as never);

    beginShipwreck(get, set);
    const casc = get().pendingCascade!;
    expect(casc.participants).toHaveLength(1);
    // Jet POSÉ (aucun dé ambiant : l'issue du Test ne doit rien à la position du flux RNG du worker,
    // #1014) — succès : le rescapé s'échoue.
    set({ pendingCascade: { ...casc, participants: [swimSuccess(casc.participants[0])] } });
    get().jetValider('cascade'); // UN SEUL geste : la dernière étape se valide et clôt la séquence

    expect(get().suspendedCascades).toHaveLength(0);
    expect(get().pendingCascade).toBeNull();
    expect(get().lieuOuvert, 'le rescapé se tient au rivage, son écran ouvert').toBe(true);
    expect(documentDeNaufrage()?.genre).toBe('naufrage');
    expect(get().party[0].dead).toBeFalsy();
  });


  it('un noyé à Destin attend son choix, la défaite avec lui ; survivre dépense le Point (LDB 17 l.29-31)', () => {
    set({ party: [knockedOut(get().party[0], 1), knockedOut(get().party[1])] } as never);
    beginShipwreck(get, set);
    constaterLesMisesHorsDeCombat(get, set);
    const [a, b] = get().party.map((h) => h.id);
    const lu = () => get().party.map((h) => [h.id, h.fate, h.deces?.genre]);
    expect([lu(), get().partyWiped, get().pendingFateSave?.heroId, get().pendingFateSave?.cause.genre]).toEqual([[[a, 1, undefined], [b, 0, 'noyade']], false, a, 'noyade']);
    get().fenetreChoisir('destin', 'issue', 'survivre');
    expect([lu(), get().pendingFateSave, get().partyWiped]).toEqual([[[a, 0, undefined], [b, 0, 'noyade']], null, true]);
  });

  it('tous noyés → défaite hors combat (checkPartyWiped) — aucun nageur conscient, pas de cascade', () => {
    // Tout le groupe Inconscient : nul ne peut nager → noyade totale déterministe → défaite, SANS cascade
    // (aucun nageur conscient à mettre en étape).
    set({ party: get().party.map((h) => knockedOut(h)) } as never);
    beginShipwreck(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(get().party.every((h) => h.dead)).toBe(true);
    expect(get().vessel).toBeNull();
    expect(get().partyWiped).toBe(true);
    expect(get().journal.filter((e) => e.sorte === 'jalon'), 'C13 : tous noyés, aucun rescapé').toEqual([
      entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }),
      entreeDeJalon({ flux: 'naufrage', moment: 'cloture', rescapes: [], rivage: { id: lieuDeTest('A'), nom: 'Salzenmund' } }),
    ]);
  });

  it('n’intervient que sur l’équipage désigné (aboardIds) — aucun nageur conscient, pas de cascade', () => {
    set({ party: get().party.map((h) => knockedOut(h)) } as never);
    beginShipwreck(get, set, { aboardIds: [get().party[0].id] });
    expect(get().pendingCascade).toBeNull();
    expect(get().party[0].dead).toBe(true);   // à bord, noyé
    expect(get().party[1].dead).toBeFalsy();  // hors de l'équipage désigné → non testé
    expect(get().party[2].dead).toBeFalsy();
  });
});

/**
 * SLOT PASSIF (#1262 V2 L4) — sonde du juge promue. Une étape dont le jet est POSÉ chez un porteur
 * qu'aucun siège ne surface ne se retouche pas : ni Résilience (LDB 17 l.68), ni Résistance (Menace),
 * ni renversement. Le naufrage mêle dans la MÊME cascade un nageur piloté à la main et un autre conduit par
 * l'IA, dont le socle tire l'étape à son tour (`cascade.tirageSansSiege`).
 *
 * La passivité est DÉRIVÉE (`passive`, `fluxDeJet/testDuSlot.ts` : jet posé + porteur non surfacé), plus déclarée
 * par un drapeau d'étape : ces deux cas sont donc la mesure du contrat, pas celle d'un booléen.
 */
describe('#1262 V2 L4 — un jet POSÉ sans pilote ne se force pas ; un jet VIVANT, si', () => {
  beforeEach(freshState);

  /** Un nageur conduit par l'IA et un nageur piloté, qui ont de quoi payer ; `premier` ouvre la cascade. */
  function mixte(premier: 'ia' | 'humain'): { humain: string; ia: string } {
    const [a, b] = get().party;
    const humain = { ...swim(a, 200), resilience: 2 };
    const ia = { ...swim(b, 1), aiControlled: true, resilience: 2 } as Combatant;
    set({ party: premier === 'ia' ? [ia, humain] : [humain, ia] } as never);
    return { humain: humain.id, ia: ia.id };
  }

  it('étape TIRÉE PAR LE SOCLE d’un porteur non surfacé : la Résilience ne la retouche pas, aucun point dépensé', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    const { ia } = mixte('ia');

    beginShipwreck(get, set);

    const etape = get().pendingCascade!.participants.find((s) => s.actorId === ia)!;
    expect(etape.result, 'le socle tire le jet de l’IA à son tour (aucune fenêtre ne le lui demandera)').toBeTruthy();
    expect(etape.result!.success, 'et il est RATÉ (Natation 1) — il y aurait donc de quoi forcer').toBe(false);
    const avant = { ...etape.result! };

    get().jetForcerLaReussite('cascade', etape.id);

    const apres = get().pendingCascade!.participants.find((s) => s.actorId === ia)!;
    expect(apres.result, 'le jet d’un slot PASSIF ne se force pas').toEqual(avant);
    expect(get().party.find((h) => h.id === ia)!.resilience, 'et aucun point n’est débité').toBe(2);
  });

  it('étape VIVANTE d’un porteur surfacé : la Résilience la force et débite SON point', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    const { humain } = mixte('humain');

    beginShipwreck(get, set);

    const casc = get().pendingCascade!;
    const etape = casc.participants.find((s) => s.actorId === humain)!;
    expect(etape.result, 'le porteur surfacé garde SON jet à jouer').toBeNull();
    // Échec POSÉ (aucun dé ambiant) : c'est l'état nominal où la Résilience se dépense (LDB 17 l.68).
    set({ pendingCascade: { ...casc, participants: casc.participants.map((s) => (s.id === etape.id
      ? { ...s, result: { roll: 88, target: s.target!, sl: drFixe(-5), success: verdictFixe(false) } } : s)) } });

    get().jetForcerLaReussite('cascade', etape.id);

    const apres = get().pendingCascade!.participants.find((s) => s.actorId === humain)!;
    expect(apres.result!.success, 'le verbe reste OUVERT sur un jet vivant').toBe(true);
    expect(get().party.find((h) => h.id === humain)!.resilience).toBe(1);
  });

  /**
   * CONTRAT FIGÉ, dit (#1262 V2 L4) — la passivité inclut la CADENCE, que l'ancien drapeau ignorait :
   * `surfaceOf` = `!cadenceAuto() && jetSurfaced(...)`. En cadence AUTO, le jet posé d'un héros même
   * surfacé devient donc PASSIF : « en cadence auto, on ne joue pas », y compris on ne dépense pas.
   *
   * Défense en PROFONDEUR : mesuré, le cas n'est atteignable par AUCUN écran (en cadence auto la modale
   * de cascade ne s'ouvre pas). Ce test fige le verbe lui-même, pas l'affordance qui n'existe pas.
   */
  it('CADENCE : verbe OUVERT en cadence normale, FERMÉ en cadence auto (même étape, même porteur)', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    const { humain } = mixte('humain');
    beginShipwreck(get, set);

    const casc = get().pendingCascade!;
    const etape = casc.participants.find((s) => s.actorId === humain)!;
    /** Échec POSÉ, identique dans les deux régimes : seule la cadence change entre les deux mesures. */
    const rate = () => set({ pendingCascade: { ...get().pendingCascade!, participants: get().pendingCascade!.participants
      .map((s) => (s.id === etape.id ? { ...s, result: { roll: 97, target: 40, sl: drFixe(-6), success: verdictFixe(false) }, forcee: undefined } : s)) } });
    const resultOf = () => get().pendingCascade!.participants.find((s) => s.id === etape.id)!.result!;

    rate();
    setCadence('auto');
    get().jetForcerLaReussite('cascade', etape.id);
    expect(resultOf(), 'cadence AUTO : le jet posé est PASSIF — rien n’est retouché').toEqual({ roll: 97, target: 40, sl: -6, success: false });
    expect(get().party.find((h) => h.id === humain)!.resilience, 'et aucun point n’est débité').toBe(2);

    resetCadence();
    rate();
    get().jetForcerLaReussite('cascade', etape.id);
    expect(resultOf().success, 'cadence NORMALE : le même verbe, sur la même étape, force la réussite').toBe(true);
    expect(get().party.find((h) => h.id === humain)!.resilience, 'et débite SON point').toBe(1);
  });
});
describe('beginShipwreck — repli IA/rafale (aucun pilote humain à bord) : inline VISIBLE', () => {
  beforeEach(freshState);

  it('cadence auto (rafale) → résolution inline, aucune modale de cascade', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    setCadence('auto'); // héros non remontés en modale (cf. noyau/netOwnership.pilotedByHuman)
    set({ party: [swim(get().party[0], 200)] } as never);

    beginShipwreck(get, set);

    expect(get().pendingCascade).toBeNull(); // pas de cascade : résolu inline, comme aujourd'hui
    expect(get().party[0].dead).toBeFalsy();
    expect(documentDeNaufrage()?.genre).toBe('naufrage');
    expect(get().journal).toContainEqual(entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }));
  });
});

describe('voyage — une coque à 0 Blessure navigue (MDG 70 l.5, l.23)', () => {
  beforeEach(freshState);

  it('runSeaDay déroule la journée sur une coque à 0 : ni naufrage ni perte du navire', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    set({ party: get().party.map((h) => swim(h, 200)) } as never);
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0])!;
    poserLesBlessures(plan.vehicle!, { ...plan.vehicle!.wounds, current: 0 });
    set({ travelPlan: plan });
    runSeaDay(get, set);
    expect(get().vessel).not.toBeNull();
    expect(documentDeNaufrage()).toBeNull();
    expect(get().journal).not.toContainEqual(entreeDeJalon({ flux: 'naufrage', moment: 'ouverture' }));
    expect(get().travelPlan, 'la traversée continue').not.toBeNull();
  });

  it('buildSeaPlan arme une traversée sur un navire de campagne à 0 Blessure', () => {
    set({ vessel: { ...get().vessel!, wounds: { current: 0, max: 30 } } });
    const plan = planEnMer(get, 'r1', lieuDeTest('A'), lieuDeTest('B'), carteDeMer.routes[0]);
    expect(plan).not.toBeNull();
    expect(plan!.vehicle!.wounds.current).toBe(0);
  });
});

describe('ce qui sombre avec un navire (#6877 ; MDG 70 l.23 ; Lustria 87 l.35)', () => {
  beforeEach(freshState);

  /** Le lot `cargoId` perdu de la cale (`enc` signé), son reste `total`, sur la coque `coque` du navire de campagne. */
  const lotPerdu = (coque: string, cargoId: string, enc: number, total: number, libelle: PlayerText) => expect.objectContaining({
    sorte: 'fait', source: { libelle },
    fait: expect.objectContaining({ genre: 'chargement', contenu: 'cargaison', cible: coque, objet: expect.objectContaining({ id: cargoId }), valeur: enc, total }),
  });
  const perte = (p: Possession, libelle: PlayerText) => {
    const proprietaire = garanti(get().party.find((h) => h.id === p.ownerId), p.ownerId, 'propriétaire');
    return entreeDeFait(proprietaire, faitDePossession(proprietaire, { possession: { id: p.uid, nom: possessionLabel(p, get().catalogue) } }, -1), { libelle });
  };
  const possession = (uid: string) => garanti(get().possessions.find((p) => p.uid === uid), uid, 'possession');
  const pertesEtLots = (journal: EntreeDuJournal[]) => journal.filter((e) => e.sorte === 'fait' && (e.fait.genre === 'possession' || e.fait.genre === 'chargement'));
  const mule = (ownerId: string, location: PossessionInput['location'] = { kind: 'avec-son-proprietaire' }) =>
    ajouterLaPossession(get, set, { nature: 'bete', ownerId, location, items: [], ref: { id: 'mule' } });

  /** Un héros à bord, un autre resté à terre (`aboardIds`), chacun avec sa mule ; une mule laissée au lieu. */
  function groupeAuDepart() {
    setRule('mer-naufrage-natation', 'intermediaire');
    const [aBord, aTerre] = get().party;
    set({ party: [swim(aBord, 200), aTerre], possessions: [] } as never);
    return { aBord, aTerre, muleABord: mule(aBord.id), muleATerre: mule(aTerre.id), auLieu: mule(aBord.id, { kind: 'au-lieu', ref: { lieu: lieuDeTest('A') } }) };
  }

  it('naufrage du navire de campagne : la mule d’un héros à bord sombre chez lui, après les lots de la cale', () => {
    set({ vessel: null } as never);
    applyEffects(get, set, [{ type: 'setVessel', navire: { id: 'cogue' } }]);
    const coque = garanti(get().vessel, 'navire', 'navire posé').uid;
    set({ vessel: { ...get().vessel!, cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 100, basePriceGold: 1 }] } });
    const { aBord, muleABord, muleATerre, auLieu } = groupeAuDepart();
    const journal = capterLesEntrees(banc);

    beginShipwreck(get, set, { aboardIds: [aBord.id] });
    drainSwimCascade();

    expect(pertesEtLots(journal), 'la cale, puis la mule du héros à bord').toEqual([lotPerdu(coque, 'bois-mer', -100, 0, t('wreck.title')), perte(possession(muleABord), t('wreck.title'))]);
    expect([muleABord, muleATerre, auLieu].map((uid) => possession(uid).destroyed ?? false)).toEqual([true, false, false]);
  });

  it('naufrage d’un navire de passage : la mule d’un héros à bord sombre chez lui', () => {
    set({ vessel: null, travelPlan: { routeId: 'r1', fromPlaceId: lieuDeTest('A'), toPlaceId: lieuDeTest('B'), mode: 'mer', km: 550, kmDone: 100, hoursPerDay: 24, interrupted: false, vehicle: vehicleCombatant(entreeDe('vehicles', 'cogue', get().catalogue)!, 'coque-de-passage') } } as never);
    const { aBord, muleABord, muleATerre, auLieu } = groupeAuDepart();
    const journal = capterLesEntrees(banc);

    beginShipwreck(get, set, { aboardIds: [aBord.id] });
    drainSwimCascade();

    expect(pertesEtLots(journal)).toEqual([perte(possession(muleABord), t('wreck.title'))]);
    expect([muleABord, muleATerre, auLieu].map((uid) => possession(uid).destroyed ?? false)).toEqual([true, false, false]);
  });

  it('sinistre d’une Possession navire laissée au lieu : la coque et la bête d’un autre héros qu’elle embarque, chacune chez son propriétaire', () => {
    const [h1, h2] = get().party;
    set({ vessel: null, possessions: [] } as never);
    const navire = ajouterLaPossession(get, set, {
      nature: 'navire', ownerId: h1.id, location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('A') } },
      items: [], vehicleId: 'cogue', jauges: moralDeTest(),
    });
    const bete = mule(h2.id, { kind: 'embarquee', hostUid: navire });
    const source = { libelle: fixtureText('Incendie du port') };
    expect(sinistrerLesCoques(get, set, 100, new Map([[cleDeDe(0, 'coque'), 1]]), source))
      .toEqual([perte(possession(navire), source.libelle), perte(possession(bete), source.libelle)]);
    expect([navire, bete].map((uid) => possession(uid).destroyed)).toEqual([true, true]);
  });

  it('sinistre du navire de campagne à quai : les lots de sa cale, les possessions du groupe intactes', () => {
    const [h1] = get().party;
    set({ vessel: { ...get().vessel!, escale: lieuDeTest('A') }, possessions: [] });
    const coque = get().vessel!.uid;
    const sienne = mule(h1.id);
    const source = { libelle: fixtureText('Incendie du port') };
    expect(sinistrerLesCoques(get, set, 100, new Map([[cleDeDe(0, 'coque'), 1]]), source)).toEqual([lotPerdu(coque, 'bois-mer', -100, 0, source.libelle)]);
    expect(get().vessel).toBeNull();
    expect(possession(sienne).destroyed ?? false).toBe(false);
  });
});

describe('détection en combat — coque de campagne coulée → naufrage (pas défaite)', () => {
  beforeEach(freshState);

  const coqueDeCampagne = (heroes: Combatant[], coulee: boolean): Combatant => {
    const hull = vehicleCombatant(entreeDe('vehicles', 'cogue', get().catalogue)!)!;
    lierLaCoqueDeCampagne(hull, get().vessel!);
    hull.id = 'hull-campagne'; hull.camp = 'ennemis';
    hull.crewIds = heroes.map((h) => h.id);
    poserLesBlessures(hull, { ...hull.wounds, current: 0 });
    if (coulee) poserLEtat(hull, 'naufrage', 1, catalogueDuProcessus(), { auteur: null }); // MDG 70 l.23
    return hull;
  };

  it('coque à 0 Blessure sans État naufrage : le combat continue, le navire reste (MDG 70 l.5)', () => {
    const heroes = get().party.slice(0, 2).map((h) => swim(h, 200));
    const hull = coqueDeCampagne(heroes, false);
    const battle = {
      combatants: [hull, ...heroes], order: [], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    set({ party: heroes, battle } as never);
    checkBattleOver(get, set);
    expect(get().vessel).not.toBeNull();
    expect(documentDeNaufrage()).toBeNull();
    expect(heroes.every((h) => !h.outOfRencontre)).toBe(true);
  });

  it('le canot du navire coulé au combat recueille ceux qui sont passés par-dessus bord (MDG 56 l.79)', () => {
    set({ vessel: { ...get().vessel!, upgrades: [{ id: 'embarcation-de-bord' }] } });
    const heroes = get().party.slice(0, 2).map((h) => swim(h, 1));
    const hull = coqueDeCampagne(heroes, true);
    set({ party: heroes, battle: {
      combatants: [hull, ...heroes], order: [], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never } as never);
    expect(checkBattleOver(get, set)).toBe(true);
    expect(get().pendingCascade).toBeNull();
    expect(documentDeNaufrage()?.heros.map((h) => h.issue)).toEqual(['canot', 'canot']);
    expect(get().party.map((h) => [!!h.dead, !!h.outOfRencontre, h.exitReason])).toEqual([[false, false, undefined], [false, false, undefined]]);
  });

  it('route l’équipage de la coque de campagne coulée même si l’ennemi du même type est listé en premier', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    const heroes = get().party.slice(0, 2).map((h) => swim(h, 200)); // bons nageurs → rescapés
    const hull = coqueDeCampagne(heroes, true);
    const hostile = vehicleCombatant(entreeDe('vehicles', 'cogue', get().catalogue)!, 'hull-hostile')!;
    const battle = {
      combatants: [hostile, hull, ...heroes], order: [], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
    } as never;
    set({ party: heroes, battle } as never);

    const over = checkBattleOver(get, set);
    drainSwimCascade();

    expect(over).toBe(true);
    expect(get().battle).toBeNull();               // combat clos par le naufrage, pas par la défaite
    expect(get().vessel).toBeNull();               // navire de campagne perdu
    expect(documentDeNaufrage()?.genre).toBe('naufrage'); // dénouement à l’écran
    expect(get().party.every((h) => !h.dead)).toBe(true); // rescapés (F 200)
  });
});

describe('le canot de sauvetage : l’Embarcation de bord recueille ceux du bord (MDG 56 l.79)', () => {
  beforeEach(freshState);

  /** Le navire de `freshState` avec son Embarcation de bord, dont le bateau porte `crew` personnes de Taille Moyenne et aucune cargaison. */
  function avecUnCanotDe(crew: number, criticals: string[] = []): void {
    const origine = get().catalogue;
    const canot = garanti(entreeDe('navalTraits', 'embarcation-de-bord', origine)?.canot, 'embarcation-de-bord', 'canot').id;
    banc.recomposer(catalogueDeTest({ ...livreDe(origine), 'vehicles.json': origine['vehicles.json'].map((v) => (v.id === canot ? { ...v, ship: { ...v.ship!, crew, capacity: 0 } } : v)) }));
    set({ vessel: { ...get().vessel!, upgrades: [{ id: 'embarcation-de-bord' }], criticals } });
  }
  const issues = () => documentDeNaufrage()?.heros.map((h) => h.issue);

  it('assez de places : nul ne nage, l’inconscient compris, et tous gagnent le rivage', () => {
    avecUnCanotDe(3);
    set({ party: [swim(get().party[0], 1), knockedOut(get().party[1]), swim(get().party[2], 1)] } as never);
    beginShipwreck(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(issues()).toEqual(['canot', 'canot', 'canot']);
    expect(get().party.map((h) => !!h.dead)).toEqual([false, false, false]);
    expect(get().lieuOuvert).toBe(true);
    const cloture = get().journal.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'naufrage' && e.jalon.moment === 'cloture' ? [e.jalon.rescapes.map((r) => r.id)] : []));
    expect(cloture).toEqual([get().party.map((h) => h.id)]);
  });

  it('deux places pour trois : l’inconscient d’abord, puis l’ordre du groupe ; le dernier nage', () => {
    setRule('mer-naufrage-natation', 'intermediaire');
    avecUnCanotDe(2);
    set({ party: [swim(get().party[0], 200), swim(get().party[1], 200), knockedOut(get().party[2])] } as never);
    beginShipwreck(get, set);
    expect(get().pendingCascade!.participants.map((e) => e.actorId)).toEqual([get().party[1].id]);
    drainSwimCascade();
    expect(issues()).toEqual(['canot', 'nage', 'canot']);
  });

  it('le modèle choisi à la pose recueille les siens, à la place de celui de la donnée (MDG 56 l.73-79)', () => {
    avecUnCanotDe(0);
    const canot = garanti(entreeDe('navalTraits', 'embarcation-de-bord', get().catalogue)?.canot, 'embarcation-de-bord', 'canot').id;
    const modele = garanti(get().catalogue['vehicles.json'].find((v) => v.id !== canot && (v.ship?.crew ?? 0) >= 3), 'vehicles.json', 'bateau de trois places').id;
    set({ vessel: { ...get().vessel!, upgrades: [{ id: 'embarcation-de-bord', modele: { id: modele } }] } });
    beginShipwreck(get, set);
    expect(get().pendingCascade).toBeNull();
    expect(issues()).toEqual(['canot', 'canot', 'canot']);
  });

  it('une Grande personne prend trois places (MDG 54 l.33)', () => {
    avecUnCanotDe(2);
    const [a, b] = get().party;
    set({ party: [{ ...swim(a, 200), size: 'grande' }, swim(b, 200)] } as never);
    beginShipwreck(get, set);
    expect(get().pendingCascade!.participants.map((e) => e.actorId)).toEqual([a.id]);
  });

  it('l’Embarcation de bord perdue (MDG 70 l.112) : tous nagent', () => {
    avecUnCanotDe(3, ['embarcation-de-bord-perdue']);
    beginShipwreck(get, set);
    expect(get().pendingCascade!.participants).toHaveLength(3);
  });
});

describe('document du naufrage (#4574) : les faits du naufrage, les mêmes par chaque chemin', () => {
  /** Coule le navire de `freshState` avec trois héros à bord, le deuxième Inconscient, sur la graine 1 : `direct` sans
   *  pilote humain (cadence auto), `etapes` par la cascade de Natation, `mixte` le troisième conduit par l'IA ; `avant`
   *  lignes de journal antérieures. Rend le document remis. */
  function couler(chemin: 'direct' | 'etapes' | 'mixte', avant = 0): DocumentDeNaufrage {
    freshState();
    setRule('mer-naufrage-natation', 'intermediaire');
    const [a, b, c] = get().party;
    set({ party: [a, knockedOut(b), chemin === 'mixte' ? { ...c, aiControlled: true } : c] } as never);
    set({ travelPlan: { routeId: 'r1', fromPlaceId: 'A', toPlaceId: 'B', mode: 'mer', km: 550, kmDone: 500, hoursPerDay: 24, interrupted: false } as never });
    if (chemin === 'direct') setCadence('auto');
    if (avant) get().ecrireAuJournal(Array.from({ length: avant }, (_, i) => entreeDeNarration(fixtureText(`ligne antérieure ${i}`))));
    seedBattleRng(1);
    beginShipwreck(get, set);
    expect(!!get().pendingCascade, `chemin ${chemin}`).toBe(chemin !== 'direct');
    drainSwimCascade();
    return garanti(documentDeNaufrage(), chemin, 'document du naufrage');
  }

  it('le chemin direct et le chemin par étapes rendent le MÊME document, l’issue de chaque héros à bord comprise', () => {
    const direct = couler('direct');
    const etapes = couler('etapes');
    expect(etapes).toEqual(direct);
    expect(direct.heros.map((h) => [h.id, h.issue === 'inconscient' ? 'inconscient' : 'test'])).toEqual(get().party.map((h, k) => [h.id, k === 1 ? 'inconscient' : 'test']));
  });

  it('chemin mixte IA/joueur : chaque nageur, le dernier compris, porte l’issue de son Test, celle de son sort', () => {
    const doc = couler('mixte');
    const nageurs = get().party.filter((_, k) => k !== 1);
    expect(doc.heros.filter((h) => h.issue !== 'inconscient').map((h) => [h.id, h.issue])).toEqual(nageurs.map((h) => [h.id, h.dead || h.mortEnSuspens ? 'emporte' : 'nage']));
  });

  it('des lignes de journal antérieures, au-delà de sa fenêtre, ne changent pas le document', () => {
    expect(couler('etapes', 45)).toEqual(couler('etapes'));
  });
});
