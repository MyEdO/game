import { enJours, maladieAuxDes, MALADIES_DE_TEST } from '../engine/maladie.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { afterEach, describe, it, expect, beforeEach } from 'vitest';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { resetCadence, setCadence, type Cadence } from '../engine/cadence';
import { contractDisease } from '../engine/disease';
import { dechirureFractureFicheId } from '../engine/evolutionDesTraumas';
import { avecSequelles } from '../engine/trauma';
import { traumaAuxDes, type Convalescence } from '../engine/trauma.testkit';
import type { HitLocation } from '../engine/types';
const tk = (k: 'dechirure' | 'fracture', s: 'mineur' | 'majeur', loc: HitLocation, convalescence: Convalescence = { be: 3, d10: 5 }) => traumaAuxDes(dechirureFractureFicheId(k, s, loc), convalescence, loc);
import { MINUTES_PER_DAY } from '../engine/clock';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { deFixe } from '../engine/dice.testkit';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { FIN } from '../engine/journal.testkit';
import { poserLeDataset } from '../data/datasetDeTest.testkit';

poserLeDataset('maladies', (livre) => [...livre, ...MALADIES_DE_TEST]);

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #T3 — Cascade RAW d'horloge (`noyau/upkeep.ts`) : ce que le passage du temps déclenche sur les
 * franchissements de jour, QUEL QUE SOIT le chemin (avancerLeTemps, repos, voyage) :
 *  - maladies (LDB 20) : incubation/durée en jours CALENDAIRES — progressent SANS repos ;
 *  - convalescence des Blessures critiques (LDB 18 l.220 : « un nombre de jours égal à 30 – votre Bonus d'Endurance ») ;
 *  - purge des contrecoups d'incantation à durée d'horloge (LDB 46/40) sur TOUS les chemins ;
 *  - anti-double-comptage : une journée n'est jamais décomptée deux fois (repos compris).
 */
const hero = (p: Partial<Combatant>): Combatant =>
  (blessuresSurLeProfil({
    id: 'h', label: 'H', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 35, sociabilite: 30 },
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    items: ['r1', 'r2', 'r3'].map((uid) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid, enc: 0 })),
    ...p,
  }) as Combatant);

describe('#T3 — cascade d’horloge (maladies/convalescence/purge sur franchissement de jour)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, mode: 'exploration', journal: [], travelPlan: null });
  });

  it('une maladie en incubation progresse quand le temps passe SANS repos (avancerLeTemps)', () => {
    const c = hero({ diseases: [contractDisease('infection-de-test', { incubation: enJours(2), duration: enJours(5) })!] });
    banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0 });
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY); // 2 jours d'aventure, personne ne dort
    const dz = banc.getState().party[0].diseases![0];
    expect(dz.phase).toBe('active'); // l'incubation (2 j) s'est écoulée — calendaire, pas « au repos »
  });

  it('un jour franchi hors nuit compte le soignant du groupe comme la nuit (LDB 09 l.265)', () => {
    const c = hero({ diseases: [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(6) })!] });
    const soignant = hero({ id: 's', skills: [{ id: 'guerison', advances: 10, characteristic: 'intelligence' }] });
    banc.setState({ party: [c, soignant], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(banc.getState().party[0].diseases![0].minutesLeft).toBe(4 * MINUTES_PER_DAY);
  });

  it('le malade ne se soigne pas lui-même : sa Guérison ne compte pas pour sa maladie (LDB 09 l.265)', () => {
    const c = hero({ skills: [{ id: 'guerison', advances: 10, characteristic: 'intelligence' }], diseases: [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(6) })!] });
    banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(banc.getState().party[0].diseases![0].minutesLeft).toBe(5 * MINUTES_PER_DAY);
  });

  it('un jour de maladie passé par avancerLeTemps joue son Test quotidien par les tables du noyau', () => {
    const c = hero({ diseases: [maladieAuxDes('pneumonie-de-test', deFixe(1), { incubation: 'instant' })!] });
    banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(draineCascade(banc.getState)).toContain('maladie-test-quotidien');
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('le bilan d’entretien d’avancerLeTemps est VISIBLE et INFLUENÇABLE : le Test de Faim ouvre une cascade (#253), jamais un témoin pré-résolu', () => {
    const c = hero({ items: [], hunger: { days: 1, tests: 0, failures: 0 } }); // affamé, sans rations → Test de Faim ce jour
    banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    // Le jet d'entretien passe par la SURFACE influençable (cascade), pas un reveal pré-résolu (LDB 17 : Chance sur tout Test raté).
    const p = banc.getState().pendingCascade;
    expect(p).toBeTruthy();
    expect(p!.purpose).toBe('upkeep');
    expect(p!.participants.some((s) => s.kind === 'faim')).toBe(true);
    banc.setState({ pendingCascade: null }); // ne pas geler l'IA des tests suivants (piège connu)
  });

  it('le jour qui diffère un Test montre aussi son bilan, en tête de la même fenêtre, sans le redire au journal (#5819)', () => {
    const affame = hero({ items: [], hunger: { days: 1, tests: 0, failures: 0 } });
    const convalescent = hero({ id: 'c', label: 'C', items: [], traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 29, d10: 5 })]) });
    banc.setState({ party: [affame, convalescent], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null, journal: [] });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    const [bilan, ...tests] = banc.getState().pendingCascade!.participants;
    expect([bilan.kind, tests.map((s) => s.kind)]).toEqual(['round', expect.arrayContaining(['faim'])]);
    const gueri = bilan.outcome!.filter(({ entree }) => entree.sorte === 'fait' && entree.fait.cible === 'c').map((l) => l.entree);
    expect(gueri.length).toBeGreaterThan(0);
    draineCascade(banc.getState);
    for (const entree of gueri) expect(banc.getState().journal.filter((l) => JSON.stringify(l).includes(JSON.stringify(entree).slice(1, -1)))).toHaveLength(1);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('un jeu qui joue l’entretien d’office n’ouvre aucune fenêtre : le Test de Faim se joue et se dit au journal (#7875)', () => {
    const c = hero({ items: [], hunger: { days: 1, tests: 0, failures: 0 } });
    banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null, journal: [], reglageDuTour: { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'jouees', entretienDOffice: true } });
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect([banc.getState().pendingCascade, banc.getState().party[0].hunger!.tests]).toEqual([null, 1]);
    expect(banc.getState().journal.length).toBeGreaterThan(0);
  });

  describe('un entretien qui suit la cadence (`fondSelonLaCadence`, #7875)', () => {
    const apresUnJour = (mode: Cadence, fortune: number, de: number) => {
      setCadence(mode);
      const c = hero({ items: [], hunger: { days: 1, tests: 0, failures: 0 }, fortune });
      banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0, pendingCascade: null, journal: [], reglageDuTour: { duree: MINUTES_PER_DAY, rencontre: 'rencontre', rencontres: 'jouees', entretienDOffice: true, fondSelonLaCadence: true } });
      deDeCombat(de);
      banc.getState().avancerLeTemps(MINUTES_PER_DAY);
      const p = banc.getState().pendingCascade, etape = p?.participants[p.cursor];
      return etape ? [etape.kind, etape.participants!.every((r) => r.result)] : null;
    };
    afterEach(() => { resetCadence(); });
    it.each([
      ['manuel', 1, 100, ['faim', false]],
      ['essentiel', 1, 100, ['faim', true]],
      ['essentiel', 1, 1, null],
      ['essentiel', 0, 100, null],
      ['rapide', 1, 100, null],
    ] as const)('%s, %i Chance, dé %i', (mode, fortune, de, attendu) => {
      expect(apresUnJour(mode, fortune, de)).toEqual(attendu);
    });
    it('« L’essentiel » : la perte laissée telle quelle, l’entretien finit', () => {
      apresUnJour('essentiel', 1, 100);
      expect(banc.getState().party[0].hunger!.failures).toBe(0);
      banc.getState().jetValider('cascade');
      expect([banc.getState().pendingCascade, banc.getState().party[0].hunger!.failures]).toEqual([null, 1]);
    });
  });

  it('la convalescence d’un trauma décompte les jours CALENDAIRES (LDB 18 l.220), repos ou pas', () => {
    const c = hero({ traumas: avecSequelles([], [tk('dechirure', 'mineur', 'jambeD', { be: 28, d10: 5 })]) }); // 30−28 = 2 jours
    banc.setState({ party: [c], gameTime: 0, lastUpkeepDay: 0 });
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(banc.getState().party[0].traumas!.length).toBe(0); // guéri sans avoir « dormi »
  });

  it('anti-double-comptage : une nuit de repos ne décompte à la maladie que son temps', () => {
    const c = hero({ diseases: [contractDisease('infection-de-test', { incubation: 'instant', duration: enJours(6) })!] });
    banc.setState({ party: [c], gameTime: 12 * 60, lastUpkeepDay: 0 });
    banc.getState().reposerLeGroupe(); // dort jusqu'à l'aube → 1 franchissement de jour
    expect(banc.getState().party[0].diseases![0].minutesLeft).toBe(6 * MINUTES_PER_DAY - (banc.getState().gameTime - 12 * 60)); // LDB 20 l.13
  });

  it('un contrecoup d’incantation à durée d’horloge expiré est purgé par le REPOS (bug A1)', () => {
    const t0 = 12 * 60;
    const c = hero({ castPenalties: [{ label: 'Pensez à vos actes', skill: 'priere', maxZeroDR: true, untilTime: t0 + 60 }] });
    banc.setState({ party: [c], gameTime: t0, lastUpkeepDay: 0 });
    banc.getState().reposerLeGroupe(); // le repos pose gameTime directement (pas avancerLeTemps)
    expect(banc.getState().party[0].castPenalties ?? []).toHaveLength(0);
    expect(banc.getState().journal).toContainEqual(FIN(c, 'Pensez à vos actes'));
  });

  it('un buff de sort à durée d’HORLOGE (« 1 heure ») expire à son échéance, pas à 9999 Rounds (A4)', () => {
    const t0 = 12 * 60;
    const c = hero({});
    // Buff posé comme le ferait applyCast pour une durée « 1 heure » : durée d horloge (untilTime, sans sentinelle).
    applyOps(c, [{ op: 'charMod', characteristic: 'force', mod: 10 }], { auteurId: null, idNeuf: idsDeTest, label: 'Tour de force', defaultUntilTime: t0 + 60,
    });
    banc.setState({ party: [c], gameTime: t0, lastUpkeepDay: 0 });
    banc.getState().avancerLeTemps(30); // 30 min : toujours actif
    expect(banc.getState().party[0].activeEffects).toHaveLength(1);
    banc.getState().avancerLeTemps(31); // 61 min : échéance dépassée → dissipé
    expect(banc.getState().party[0].activeEffects ?? []).toHaveLength(0);
    expect(banc.getState().journal).toContainEqual(FIN(c, 'Tour de force'));
  });
});
