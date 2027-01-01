/** Voyage par Étapes, montures et attelages. EDOC 040-050 */
import { describe, it, expect } from 'vitest';
import { faitsDe } from '../engine/faits';
import { seedBattleRng } from './battleRng';
import { campaignStart, dayIndex } from '../engine/clock';
import { verserEnBourse } from './bourse.testkit';
import { allumerLesEtapes, reglerLaPartie } from './reglesDeLaPartie.testkit';
import type { Possession } from '../engine/possession';
import { draineCascade } from './cascade.testkit';
import { devisDeTrajet } from './devisDeTrajet';
import { nomDe } from '../engine/nom';
import { trajetsDepuis } from './carteEnVue';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { entreeDe, livreAugmente } from '../data/schemas/catalogue/catalogue';
import { donneeDe } from '../engine/journal.testkit';
import { texteRedige } from '../hote/journal.testkit';
import { entreeDeGeste, entreeDeJalon } from '../engine/journal';
import { EXPOSURE_BAND_KINDS } from './bandesDExposition';
import type { CascadeStep } from './pendings/cascade';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { positionDuGroupe } from './compagnies';
import { lameLedCapKmh } from '../engine/mountTravel';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { BETE_DE_FIXTURE, LIVRE_DE_LA_BETE } from './betesDeFixture.testkit';
import { TABLES_D_ETAPE } from '../engine/profilsDeVoyageDeTest.testkit';
import { catalogueSousLesTempsDeTest, MALADIE_DE_TEST } from './meteoDuLieu.testkit';
import { banc, BOURG_B, hero, jalonsDe, map, poserLeBanc, ration, setup, sleepThroughHalt } from './voyage.testkit';

poserLeBanc();

/** Les étapes que `geste` pose à la séquence, chacune une fois. */
function etapesPosees(geste: () => void): CascadeStep[] {
  const vues = new Map<string, CascadeStep>();
  const desabonne = banc.subscribe((s) => { for (const st of s.pendingCascade?.participants ?? []) vues.set(st.id, st); });
  try { geste(); } finally { desabonne(); }
  return [...vues.values()];
}

/**
 * Sous-système OPTIONNEL « Voyage par Étapes » (EDOC 050). Défaut OFF = voyage jour-par-jour
 * INCHANGÉ (aucune ligne de Météo/Étape) ; ON = jet de Météo par jour, Approvisionnement et
 * Exposition de fin d'Étape optionnels.
 */
describe('Voyage par Étapes (EDOC 050, règle optionnelle)', () => {
  /** `geste` pose-t-il à la séquence une bande d'Exposition au froid, tenue ou ratée ? LDB 18 l.332 */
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
    expect(st.journal.some((l) => texteRedige(l).includes('Météo'))).toBe(false);
    expect(st.journal.some((l) => texteRedige(l).includes('Approvisionnement'))).toBe(false);
    expect(expose).toBe(false);
  });

  it('ON : la Météo du jour est journalisée par sa donnée (le d100 est un tirage de MONDE, pas montré)', () => {
    allumerLesEtapes();
    setup(map({ km: 12, perilDie: 0 }));
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // cascade travelDay (postes) → drainer, puis arrivée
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
      draineCascade(banc.getState); // cascade travelDay (poste Récupérer) → drainer
    });
    const st = banc.getState();
    expect(expose).toBe(false);
    // Le poste assigné (Récupérer) a bien été résolu pour l'Étape (EDOC 053 l.5 : un héros = une Activité).
    expect(st.journal, 'Récupérer résolu : l’Étape compte comme un repos').toContainEqual(entreeDeGeste({ id: h.id, nom: nomDe(h) }, { verbe: 'seMenager' }));
  });

  it('ON : un héros au poste Approvisionnement fourrage (Test de Survie en extérieur, EDOC 053 l.19)', () => {
    allumerLesEtapes();
    const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 20 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // cascade travelDay (poste Approvisionnement) → drainer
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
        draineCascade(banc.getState); // cascade travelDay (poste + Exposition insérée) → drainer
      });
    }
    expect(exposed).toBe(true);
  });

  it('saison froide + Exposition RATÉE : la maladie contractée en route se DÉCLARE à la Phase d’arrivée (EDOC 052 l.43, EDOC 055 l.13)', () => {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    banc.recomposer(catalogueSousLesTempsDeTest(banc.getState().catalogue));
    let sick: { id: string; phase: string; minutesLeft: number; durationMinutes: number } | undefined;
    for (let seed = 1; seed <= 40 && !sick; seed++) {
      seedBattleRng(seed);
      setup(map({ km: 12, perilDie: 0 }), [hero({ travelRole: { activityId: 'recuperer' } })]);
      banc.setState({ gameTime: campaignStart() }); // fin Jahrdrung = printemps, saison froide
      banc.getState().partirEnVoyage('r1', 'pied');
      draineCascade(banc.getState);
      sick = (banc.getState().party[0].diseases ?? []).find((d) => d.id === MALADIE_DE_TEST.id);
    }
    expect(sick, 'aucune Exposition ratée en saison froide sur 40 graines').toBeDefined();
    // Le trajet (12 km à pied) tient dans la journée : le groupe est ARRIVÉ à destination…
    expect(positionDuGroupe(banc.getState())?.lieu, 'le voyage doit avoir abouti au lieu de destination').toBe('pb');
    // …et la Phase d'arrivée a déclaré la maladie contractée en route : phase active, durée authorée
    // en place du reste d'incubation, ligne au journal.
    expect(sick!.phase).toBe('active');
    expect(sick!.minutesLeft).toBe(sick!.durationMinutes);
    expect(faitsDe(banc.getState().journal)).toContainEqual({ genre: 'maladie', cible: banc.getState().party[0].id, camp: 'groupe', id: MALADIE_DE_TEST.id, issue: 'declaree', valeur: 1 });
  });

  it('ré-exposition d’un héros déjà malade : la durée de la maladie est PROLONGÉE de 1d10 jours (EDOC 052 l.73)', () => {
    reglerLaPartie('voyage-attraper-froid', true);
    allumerLesEtapes();
    banc.recomposer(catalogueSousLesTempsDeTest(banc.getState().catalogue));
    const JOUR = 24 * 60;
    let mesure: { avant: number; apres: number } | undefined;
    for (let seed = 1; seed <= 40 && !mesure; seed++) {
      seedBattleRng(seed);
      // La maladie DÉJÀ active au départ (5 jours restants) : il ne se re-contracte pas, il s'allonge.
      const porteur = hero({ travelRole: { activityId: 'recuperer' } });
      porteur.diseases = [{ id: MALADIE_DE_TEST.id, symptoms: [], phase: 'active', minutesLeft: 5 * JOUR, durationMinutes: 5 * JOUR }];
      setup(map({ km: 12, perilDie: 0 }), [porteur]);
      banc.setState({ gameTime: campaignStart() });
      banc.getState().partirEnVoyage('r1', 'pied');
      draineCascade(banc.getState);
      const dz = (banc.getState().party[0].diseases ?? []).find((d) => d.id === MALADIE_DE_TEST.id)!;
      if (dz.durationMinutes > 5 * JOUR) mesure = { avant: 5 * JOUR, apres: dz.durationMinutes };
    }
    expect(mesure, 'aucune Exposition ratée sur 40 graines').toBeDefined();
    const jours = (mesure!.apres - mesure!.avant) / JOUR;
    expect(jours).toBeGreaterThanOrEqual(1);
    expect(jours).toBeLessThanOrEqual(10);
    expect(Number.isInteger(jours)).toBe(true);
    expect(banc.getState().journal.map(donneeDe)).toContainEqual(expect.objectContaining({ genre: 'dureeDeMaladie', id: MALADIE_DE_TEST.id, valeur: jours }));
  });

  it('porte « Plein air » : un héros réussit Plein air → le groupe SAUTE le Test d’Exposition (EDOC 053 l.15)', () => {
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
        draineCascade(banc.getState); // cascade travelDay (Plein air, l'Exposition sautée si réussi) → drainer
      });
      // Plein air joué et réussi (aucun Exténué : l'échec en porte un), et aucune Exposition cette Étape.
      const exhausted = banc.getState().party[0].conditions.some((c) => c.id === 'extenue');
      if (!exhausted && !expose) suppressed = true;
    }
    expect(suppressed).toBe(true);
  });

  it('poste Établir des cartes : Test ÉTENDU de cartographie cumulé via extendedTestStep (EDOC 053 l.35)', () => {
    allumerLesEtapes();
    const h = hero({ travelRole: { activityId: 'etablir-cartes' }, skills: [{ id: 'metier', spec: 'cartographe', advances: 80 } as any] });
    setup(map({ km: 12, perilDie: 0 }), [h]);
    banc.getState().partirEnVoyage('r1', 'pied');
    draineCascade(banc.getState); // cascade travelDay (poste Établir des cartes, Test étendu) → drainer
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
    draineCascade(banc.getState); // cascade travelDay éventuelle (poste par défaut) → drainer, puis arrivée
    // Trajet bouclé le jour même → plan purgé ; le départ n'aura de toute façon créé aucune coque.
    expect(banc.getState().travelPlan).toBeNull();
  });

  it('Rencontre : un échec d’Activité déclenche une Rencontre EDOC, au journal par l’entrée qui désigne sa rangée', () => {
    allumerLesEtapes();
    // EDOC 054 l.22-54
    const rangeesDeRencontre = [TABLES_D_ETAPE[1], TABLES_D_ETAPE[2]].flatMap((table) => (entreeDe('effectTables', table, banc.getState().catalogue)?.entries ?? []).map((e) => e.id));
    let met = false;
    for (let seed = 1; seed <= 20 && !met; seed++) {
      seedBattleRng(seed);
      const h = hero({ travelRole: { activityId: 'approvisionnement' }, items: [], skills: [{ id: 'survie-en-exterieur', advances: 0 } as any] });
      setup(map({ km: 12, perilDie: 0 }), [h]);
      banc.getState().partirEnVoyage('r1', 'pied');
      draineCascade(banc.getState); // cascade travelDay (échec de poste → Rencontre tirée après l'agrégation) → drainer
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
 * Montures et attelages en voyage (EDOC 040-047, règle optionnelle `voyage-allures`) : voyage en selle
 * (vitesse par allure EDOC 043 l.5, endurance EDOC 043 l.7-11, Incidents de monte EDOC 043 l.13-39) et allure forcée
 * d'un attelage (EDOC 044 l.48 + Problème de véhicule EDOC 044 l.72).
 */
describe('Montures & attelages (EDOC 040-047, règle optionnelle voyage-allures)', () => {
  /** Possession `nature: 'bete'` montable (SOCLE POSSESSIONS #617/#618) — `cheval-de-monte` = Palefroi. */
  const mountPossession = (
    uid: string, ownerId: string, creatureId = 'cheval-de-monte',
    injury?: 'sangle-cassee' | 'perte-d-un-fer' | 'boiteux' | 'patte-brisee',
  ): Possession => ({ uid, ownerId, nature: 'bete', ref: { id: creatureId }, location: { kind: 'avec-son-proprietaire' }, items: [], mountInjuries: injury && [injury] });
  /** Chien de trait (EDOC 041, BE 2) dressé à la monte : Dressé (Monture) appris (AA 67 l.9 ; #4816). */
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

  it('ON, groupe monté : 12 km au trot (Palefroi M7 → 17,5 km/h, EDOC 043 l.5) = 41 min', () => {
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

  it('budget EN SELLE (LDB 51 l.195) : les heures déjà faites du jour l’épuisent, chevauchées ou marchées', () => {
    reglerLaPartie('voyage-allures', true);
    const h = hero();
    setup(map(), [h], [mountPossession('m1', h.id)]);
    const jour = dayIndex(banc.getState().gameTime);
    // 6 h déjà chevauchées aujourd'hui : l'allure de base est épuisée → nuit sur place, aucun jour de 0 h.
    banc.setState({ travelDayHours: { day: jour, foot: 0, mount: 6, marched: false } });
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'trot' });
    expect(banc.getState().travelPlan).toBeNull();
    expect(banc.getState().pendingDeparture?.cause).toBe('budget');
    banc.setState({ pendingDeparture: null, travelDayHours: { day: jour, foot: 6, mount: 0, marched: false } });
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'trot' });
    expect(banc.getState().travelPlan).toBeNull();
    expect(banc.getState().pendingDeparture?.cause).toBe('budget');
    // Test opposé : une allure plus longue, choisie au départ, laisse des heures.
    banc.setState({ pendingDeparture: null });
    banc.getState().partirEnVoyage('r1', 'monture', { allure: 'trot', hoursPerDay: 12 });
    expect(banc.getState().pendingDeparture).toBeNull();
    expect(draineCascade(banc.getState), 'la chevauchée passe les heures de base').toEqual(['marche-forcee']);
    expect(positionDuGroupe(banc.getState())?.lieu).toBe('pb');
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
      draineCascade(banc.getState); // LDB 09 l.552
      const st = banc.getState();
      if (st.journal.some((l) => l.sorte === 'geste' && l.geste.verbe === 'continuerAPied')) {
        degraded = true;
        // Le plan (s'il court encore) est repassé à pied.
        if (st.travelPlan) expect(st.travelPlan.mode).toBe('pied');
      }
    }
    expect(degraded).toBe(true);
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
      return p.nature === 'bete' ? p.mountInjuries : undefined;
    };
    expect(injuryOf('m2')).toEqual([]); // TÉMOIN : les soins d'arrivée ont bien tourné
    expect(injuryOf('m1')).toEqual(['patte-brisee']); // …et n'ont rien pu pour celle-ci (`notHealedByCare`)
  });

  it('une bête laissée au lieu ne bride plus la marche (EDOC 043 l.22) et n’est pas soignée à l’arrivée du groupe (MyEdO/game#5474)', () => {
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
      return p.nature === 'bete' ? p.mountInjuries : undefined;
    };
    expect(injuryOf('m1')).toEqual([]);
    expect(injuryOf('m2')).toEqual(['boiteux']);
  });

  it('attelage forcé (diligence, EDOC 044 l.48) : Tests de Conduite d’attelage par km ; Échec Stupéfiant → Problème de véhicule', () => {
    reglerLaPartie('voyage-allures', true);
    // Conducteur sans Compétence (Ag 30 → cible basse) : échecs fréquents, Stupéfiants fréquents.
    let problem = false;
    for (let seed = 1; seed <= 30 && !problem; seed++) {
      seedBattleRng(seed);
      setup(map({ km: 30, modes: ['diligence'] }));
      const etapes = etapesPosees(() => {
        banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', allure: 'galop' });
        draineCascade(banc.getState); // #270 : le Test de Conduite d'attelage au km est une étape influençable (conducteur piloté par un humain)
      });
      const st = banc.getState();
      expect(etapes.some((e) => e.kind === 'rythmeForceATerre'), 'le km d’allure forcée pose son Test de Conduite d’attelage').toBe(true);
      if (st.journal.some((l) => l.sorte === 'donnee' && l.cible.category === 'effectTableRows')) problem = true;
      // Fin de trajet propre : arrivé, ou dégradé à pied (véhicule hors d'usage), ou halte de nuit.
      while (banc.getState().pendingRest && banc.getState().travelPlan) sleepThroughHalt();
    }
    expect(problem).toBe(true);
  });

  it('attelage hors d’usage en route : le trajet continue à pied (EDOC 044 l.87, l.105)', () => {
    reglerLaPartie('voyage-allures', true);
    const horsDUsage = () => !!banc.getState().travelPlan?.vehicle?.conditions.some((e) => e.id === 'vehicule-hors-d-usage');
    for (let seed = 1; seed <= 60 && !horsDUsage(); seed++) {
      seedBattleRng(seed);
      setup(map({ km: 200, modes: ['diligence'] }), [hero({ wounds: blessuresDeBase(80), items: [ration('r1'), ration('r2'), ration('r3')] })]);
      verserEnBourse(banc.getState, banc.setState, 'h', { gold: 5, silver: 0, brass: 0 });
      banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', allure: 'galop' });
      draineCascade(banc.getState);
    }
    expect(horsDUsage()).toBe(true);
    const plan = banc.getState().travelPlan!;
    expect([plan.mode, plan.allure]).toEqual(['pied', undefined]);
  });

  it('attelage « Endommagé » : la coque du trajet porte l’État au camp du groupe, et le jour suivant roule à la cadence de base (EDOC 044 l.99)', () => {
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
      verserEnBourse(banc.getState, banc.setState, 'h', { gold: 5, silver: 0, brass: 0 });
      banc.getState().partirEnVoyage('r1', 'diligence', { classeId: 'exterieur', allure: 'galop' });
      draineCascade(banc.getState); // #270 : le Test de Conduite d'attelage au km est une étape influençable (conducteur piloté par un humain)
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
    draineCascade(banc.getState);
    expect(jours().length).toBeGreaterThan(avant);
    const suivant = jours()[jours().length - 1];
    expect((suivant.kmTo - suivant.kmFrom) / suivant.hours).toBeCloseTo(auPas);
  });
});
