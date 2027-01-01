import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { lancerLeScenario } from '../lancementDeScenario';
import { lancementDuScenario } from '../../scenes/test-scenarios/_shared';
import { testScenarios } from '../../scenes/test-scenarios/index';
import { seedBattleRng } from '../../noyau/battleRng';
import { partyMoneyTotal } from '../../noyau/bourseFlow';
import { findSpellById } from '../../data';
import { knowsCastingSkill, isMagicMissile } from '../../engine/magic';
import { isArcaneSpell } from '../../engine/canauxDeMagie';
import { spellEffectOps } from '../../engine/flowCore';
import { avanceEtapeCascade, draineCascade } from '../../noyau/cascade.testkit';
import { toBrass } from '../../engine/money';
import { lotPerime, rationsDuVivre } from '../../engine/provisions';
import { positionDuGroupe } from '../compagnies';
import { setVesselHull } from '../voyageEnMer/coque';
import { moralDe, semaineDuMoral } from '../../engine/moralDeTest.testkit';
import { validerLeLotDeDes } from '../cargaison.testkit';

const CAT = catalogueDuBanc();

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const scen = testScenarios.find((s) => s.id === 'voyage-maritime')!;
const scenConstruit = scen.construire(idsDeTest, CAT);
const get = () => banc.getState();

/** Lance le scénario par le lanceur du menu (`lancerLeScenario`). */
function launch(seed = 1) {
  seedBattleRng(seed);
  lancerLeScenario(get, banc.setState, lancementDuScenario(scen, idsDeTest, banc.getState().catalogue));
  // La carte d'ENTRÉE de zone est une étape d'AFFICHAGE de cascade (#942 L8) : comme toute fenêtre de
  // cascade, elle gèle les actions du bord (`partirEnVoyage` compris) tant qu'elle n'est pas acquittée.
  // Le scénario l'acquitte donc, comme un joueur, AVANT d'appareiller.
  draineCascade(get);
}

/** Dort à une halte de nuit (« Dormir » → cascade de nuit → reprise de la route au matin). */
function sleepThroughHalt(): void {
  get().fenetreValider('repos');
  draineCascade(get, 80);
}

/** Déroule la traversée jusqu'à l'ACCOSTAGE (travelPlan retombé à null + scène du port d'arrivée) —
 *  la journée est UNE cascade `purpose:'travelDay'` (#275 Ronde 2 cran 3) : roule chaque étape (mono ou
 *  À PARTICIPANTS), saute les Activités, dort aux haltes. Renvoie les `kind` d'étape rencontrés (Tests
 *  d'équipage de voyage : progression/orientation/entretien…). */
function sailToPort(maxSteps = 400): string[] {
  const kinds: string[] = [];
  for (let i = 0; i < maxSteps; i++) {
    if (!get().travelPlan && positionDuGroupe(get())?.lieu === 'p-marienburg') break; // arrivé
    if (get().pendingCascade) {
      const k = avanceEtapeCascade(get);
      if (k !== undefined) kinds.push(k);
      continue;
    }
    if (get().pendingSeaActivities) { get().fenetreValider('activitesEnMer'); continue; }
    if (get().pendingRest) { sleepThroughHalt(); continue; }
    if (get().pendingShoreLeave) { get().fenetreChoisir('relacheATerre', 'accorder', true); continue; } // accoste : relâche accordée par défaut (MDG 79 l.164)
    if (!get().travelPlan) break; // sécurité : plus de plan et pas au port → on s'arrête
  }
  return kinds;
}

describe('Scénario Voyage maritime — enregistrement & carte', () => {
  it('est dans la section Naval, avec route MARITIME (milles) entre 2 ports dont un à phare + le navire de campagne', () => {
    expect(scen.category).toBe('naval');
    expect(scenConstruit.vessel?.vehicleId).toBe('cogue');
    const route = scenConstruit.worldMap!.routes.find((r) => r.id === 'route-marienburg')!;
    expect(route.voie?.id).toBe('maritime');
    expect(route.modes).toContain('mer');
    const marienburg = scenConstruit.worldMap!.places.find((p) => p.id === 'p-marienburg')!;
    expect(marienburg.port).toBeTruthy();
    expect(marienburg.port!.signal).toBe('phare');
    expect(scenConstruit.extraScenes?.some((s) => s.id === 'test-mer-arrivee')).toBe(true);
  });

  it('cap EST — vent de dos sur les dominantes d\'ouest (MDG 63 l.92), jamais de face permanent (#408)', () => {
    const route = scenConstruit.worldMap!.routes.find((r) => r.id === 'route-marienburg')!;
    expect(route.seaHeading).toBe('est');
  });
});

describe('Scénario Voyage maritime — durée bornée sur un échantillon de seeds (#408)', () => {
  /** `seaHeading: 'ouest'` (avant fix #408) mettait le cap DIRECTEMENT contre les vents dominants
   *  d'ouest (`windAspect` → 'face' quand cap==vent, Affaler quasi systématique dès Vent violent) :
   *  sur seeds 1..30, la traversée s'étirait jusqu'à 106,875 jours (moyenne 12,1) au lieu des
   *  « plusieurs jours » attendus. Cap EST (vent de dos dominant) : plafond large pour couvrir la
   *  variance légitime des tempêtes (RAW), mais qui aurait échoué sur l'ancien cap.
   *
   *  MESURE du 2026-09-27 (#1897 ; MDG 63 l.108, l.130 ; MDG 76 l.9) :
   *  [2,875 · 1,875 · 1,875 · 1,875 · 10,875 · 3,875 · 1,875 · 13,875 · 2,875 · 1,875 · 1,875 · 1,875
   *   · 1,875 · 1,875 · 2,875], max 13,875 (seed 8), moyenne 3,608 ; équipages décalés (graines
   *  +1 / +2 / +7000) : max 13,875 / 16,875 / 21,875. Le plafond de 42 j n'est donc pas serré : il
   *  reste la borne qui aurait ROUGI sur l'ancien cap ouest. */
  it('aucune des 15 premières seeds ne dépasse 42 jours de mer (l\'ancien cap ouest atteignait 106,875)', () => {
    const days: number[] = [];
    for (let seed = 1; seed <= 15; seed++) {
      launch(seed);
      const t0 = get().gameTime;
      get().partirEnVoyage('route-marienburg', 'mer');
      sailToPort(2000);
      days.push((get().gameTime - t0) / (24 * 60));
    }
    for (const d of days) expect(d).toBeLessThanOrEqual(42);
    expect(days.reduce((a, b) => a + b, 0) / days.length).toBeLessThan(10);
  });
});

describe('Scénario Voyage maritime — beat de Magie des mers (lancer en mer)', () => {
  const navi = scen.construire(idsDeTest, CAT).party.find((h) => h.id === 'mar-navi')!;

  it('le Navigateur est un Astromancien : il maîtrise l’incantation et connaît Bienfait de Bel Shanaar', () => {
    expect(knowsCastingSkill(navi, { id: 'langue', spec: 'magick' })).toBe(true); // incantation des Arcanes
    expect(knowsCastingSkill(navi, { id: 'focalisation' })).toBe(true); // Test étendu de Focalisation
    expect(navi.spells).toContain('bienfait-de-bel-shanaar'); // runtime = id de sort
    const sp = findSpellById('bienfait-de-bel-shanaar')!;
    expect(sp.domain).toEqual({ id: 'cieux' });
    expect(isArcaneSpell(sp)).toBe(true); // → bouton « ✨ Focaliser »
    expect(isMagicMissile(sp)).toBe(false); // non offensif → lançable en mer, hors combat
  });

  it('Bienfait de Bel Shanaar a un effet MÉCANIQUE : +2 DR aux Tests d’Orientation (skillDRBonus)', () => {
    const sp = findSpellById('bienfait-de-bel-shanaar')!;
    const ops = spellEffectOps(sp.effects);
    const dr = ops.find((o) => o.op === 'skillDRBonus') as { op: string; skill: string; bonus: number } | undefined;
    expect(dr).toBeTruthy();
    expect(dr!.skill).toEqual({ id: 'orientation' });
    expect(dr!.bonus).toBe(2);
  });
});

describe('Scénario Voyage maritime — traversée JOUABLE de bout en bout', () => {
  beforeEach(() => launch(1));

  it('appareille, enchaîne des jours de mer (Tests d’équipage + haltes) et ACCOSTE au Grand Port', () => {
    const t0 = get().gameTime;
    expect(get().scene?.id).toBe('test-mer-depart');
    get().partirEnVoyage('route-marienburg', 'mer', { cadence: 'jourParJour' }); // mode MER : appareillage sur le navire de campagne
    expect(get().travelPlan?.mode).toBe('mer');
    expect(get().travelPlan?.sea).toBeTruthy();

    const kinds = sailToPort();

    // ARRIVÉE : la traversée est finie, on est à Marienburg, plusieurs jours ont passé.
    expect(get().travelPlan).toBeNull();
    expect(positionDuGroupe(get())?.lieu).toBe('p-marienburg');
    expect(get().gameTime - t0).toBeGreaterThan(24 * 60); // plus d’un jour de mer
    expect(kinds).toContain('mer-epuisement'); // la Timonière manie la voile chaque jour navigable (MDG 61 l.72)
    // Les Tests d’équipage de VOYAGE ont bien été joués (Progression quotidienne, Orientation).
    expect(kinds).toContain('equipage-progression');
    expect(kinds).toContain('equipage-orientation');
    // La coque partie endommagée a fait l’objet d’un entretien du soir (Test d’équipage d’entretien).
    expect(kinds).toContain('equipage-entretien');
    const arrivees = get().journal.flatMap((e) => (e.sorte === 'jalon' && e.jalon.flux === 'voyage' && e.jalon.moment === 'arrivee' ? [e.jalon] : []));
    expect(arrivees.map((j) => ['lieu' in j ? j.lieu.id : null, 'eaux' in j ? j.eaux : null])).toEqual([['p-marienburg', 'mer']]);
  });

  it('MDG 76 l.5 — la cale part fraîche : aucun lot n’a pourri à l’heure du lancement', () => {
    expect(get().vessel!.provisions!.every((l) => !lotPerime(l, get().gameTime))).toBe(true);
  });

  it('#1652 — la cale passe aux biscuits de mer : le facteur de Moral est posé avant le premier recalcul hebdomadaire (MDG 74 l.13, l.36)', () => {
    const semaine = semaineDuMoral(get().vessel);
    get().partirEnVoyage('route-marienburg', 'mer', { cadence: 'jourParJour' });
    sailToPort();
    const v = get().vessel!;
    expect(semaineDuMoral(v)).toBe(semaine);
    expect(rationsDuVivre(v.provisions, 'nourriture-courses-journee')).toBe(0);
    expect(moralDe(v).notes).toContain('nourriture-biscuits-de-mer');
  });

  it('le départ vers Marienburg paie son pilote, une pistole par mètre des 25 mètres de la cogue (MDG 10 l.21)', () => {
    const avant = toBrass(partyMoneyTotal(get));
    get().partirEnVoyage('route-marienburg', 'mer', { cadence: 'jourParJour' });
    expect(avant - toBrass(partyMoneyTotal(get))).toBe(toBrass({ gold: 0, silver: 25, brass: 0 }));
  });

  it('à quai : l’écran Port ouvre et propose réparation + offres de commerce', () => {
    get().partirEnVoyage('route-marienburg', 'mer');
    sailToPort();
    expect(positionDuGroupe(get())?.lieu).toBe('p-marienburg');

    // MDG 69 l.7
    setVesselHull(get, banc.setState, get().vessel!.wounds!.max - 5, get().vessel!.wounds!.max);
    const goldBefore = partyMoneyTotal(get).gold;
    get().reparerLeNavire();
    draineCascade(get);
    expect(get().vessel!.wounds!.current).toBe(get().vessel!.wounds!.max); // remise à neuf
    expect(partyMoneyTotal(get).gold).toBeLessThan(goldBefore); // 1 CO par Blessure

    // Écran Port : offres de commerce du grand port cosmopolite (Production + Surplus).
    get().ouvrirLePort();
    validerLeLotDeDes(get);
    expect(get().port!.placeId).toBe('p-marienburg');
    expect(get().port!.offers.length).toBeGreaterThan(0);
  });
});
