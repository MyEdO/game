/** Le Niveau qui change et le temps passé en réserve. */
import { describe, expect, it } from 'vitest';
import { contractDisease } from '../engine/disease';
import { enJours } from '../engine/maladie.testkit';
import { aubeApresNuits, MINUTES_PER_DAY } from '../engine/clock';
import { rationsRecues } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { avecLaCompagnie, reserveDuGroupe, reserveDuHeros } from './compagnies';
import { premierTour } from './tourDeCampagne/reglage';
import { hasCondition } from '../engine/conditions';
import { installerLeReserviste, refusDesSejoursDus } from './lieuDeLaReserve';
import { niveauDe } from './developpement';
import { refusDOuvrirLeFlow, runFlow } from './effets/effets';
import { surfaceTientLaMain } from './modalArbiter';
import { DESIGNATIONS } from './designations';
import { faitsDe } from '../engine/faits';
import {
  a,
  AUTRE_LIEU,
  bancALaReserve,
  bancAuLieu,
  blesse,
  carteDeTest,
  compagnieDeLIA,
  couchage,
  etablissement,
  ETABLISSEMENTS,
  HEBERGEMENT_A_NIVEAUX,
  hero,
  herosDe,
  LIEU,
  membre,
  qualiteServie,
  ration,
  rations,
  recharger,
  recuperationsDe,
  saigne,
} from './reserveAuLieu.testkit';

describe('les candidats du logement désignés par la carte de l’état', () => {
  it('le verbe désigne ses lieux et ses établissements, nommés', () => {
    const s = bancALaReserve([hero('temoin')], []).getState();
    expect(DESIGNATIONS.IdDeLieu.lire(s)).toEqual([LIEU, AUTRE_LIEU]);
    expect(DESIGNATIONS.IdDEtablissement.lire(s)).toEqual(ETABLISSEMENTS.map((e) => e.id));
    expect(DESIGNATIONS.IdDEtablissement.nom(s)('relais')).toBe('relais');
  });
});

describe('le niveau qui change le repos d’un établissement de la carte de l’état', () => {
  const GRAND_RELAIS = etablissement('grand-relais', { qualiteDuRepos: 'normale', couchages: [couchage('chambre'), couchage('repas')] }, undefined, HEBERGEMENT_A_NIVEAUX);
  const carte = () => carteDeTest([...ETABLISSEMENTS, GRAND_RELAIS]);
  const developper = { kind: 'effet', effet: { type: 'developper', target: { lieu: { id: LIEU }, etablissement: { id: GRAND_RELAIS.id } } } } as const;

  it('sert la qualité du niveau atteint au membre qui y loge, et la carte rechargée la garde', () => {
    const banc = bancALaReserve([hero('temoin')], [hero('membre')], carte());
    banc.getState().installerLeMembre('membre', a('grand-relais'));
    expect(qualiteServie(banc.getState(), 'membre')).toBe('normale');
    runFlow(banc.getState, banc.setState, developper);
    expect(qualiteServie(banc.getState(), 'membre')).toBe('grande');
    recharger(banc);
    expect(qualiteServie(banc.getState(), 'membre')).toBe('grande');
  });

  it('refuse la montée tant que la borne d’un séjour passé au même établissement reste due', () => {
    const banc = bancALaReserve([hero('temoin')], [blesse('blesse')], carte());
    banc.getState().installerLeMembre('blesse', a('grand-relais'));
    banc.getState().avancerLHorloge(aubeApresNuits(0, 1));
    banc.getState().installerLeMembre('blesse', a('village'));
    expect(membre(banc, 'blesse').sejoursPasses?.map((s) => s.noeud)).toEqual([a('grand-relais')]);
    const etapesDues = { motif: 'jetFerme', fermeture: 'etapesDues' };
    expect(refusDOuvrirLeFlow(banc.getState(), developper)).toEqual(etapesDues);
    expect([refusDesSejoursDus(banc.getState(), a('grand-relais')), refusDesSejoursDus(banc.getState(), a('village'))]).toEqual([etapesDues, null]);
    runFlow(banc.getState, banc.setState, developper);
    expect(niveauDe(banc.getState(), a('grand-relais'))).toBe(0);
  });
});
describe('le temps passe sur les compagnies au monde (plan 2026-12-03-tour-de-campagne § 3.15)', () => {
  it('le membre sans logement d’une compagnie de l’IA posée dort où elle se tient : son Test de récupération se joue d’office, sans fenêtre, et il regagne des Blessures', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    compagnieDeLIA(banc, [blesse('blesse')]);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(recuperationsDe(banc, 'blesse'), 'aucune fenêtre ouverte pour le membre de l’IA').toBe(0);
    expect(herosDe(banc, 'blesse').wounds.current).toBeGreaterThanOrEqual(3 + 4);
  });

  it('le membre sans logement de la compagnie du groupe posée, mis en réserve, dort aussi : son Test de récupération est une étape, et il regagne des Blessures', () => {
    const banc = bancAuLieu([hero('temoin'), blesse('blesse')], []);
    banc.getState().mettreEnReserve('blesse');
    expect(reserveDuGroupe(banc.getState()).map((m) => [m.heros.id, m.lieu])).toEqual([['blesse', null]]);
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(recuperationsDe(banc, 'blesse')).toBeGreaterThan(0);
    draineCascade(banc.getState);
    expect(herosDe(banc, 'blesse').wounds.current).toBeGreaterThanOrEqual(3 + 4);
  });

  it('le membre d’une compagnie de l’IA en route (un trajet du tour, sans position) dort et saigne aussi', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    const id = compagnieDeLIA(banc, [blesse('blesse'), saigne('saigne')]);
    banc.setState((s) => ({
      compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, position: null })),
      tourDeCampagne: { ...premierTour(0, 1), trajets: { [id]: { route: 'route', mode: 'pied', depuis: { lieu: LIEU }, vers: { lieu: AUTRE_LIEU }, depart: 0, heures: 8, H: 8, arrivee: 10 * MINUTES_PER_DAY, aConfronterDepuis: 0, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: 0 } } },
    }));
    banc.getState().avancerLeTemps(2 * MINUTES_PER_DAY);
    expect(herosDe(banc, 'blesse').wounds.current).toBeGreaterThanOrEqual(3 + 4);
    const h = herosDe(banc, 'saigne');
    expect(!!h.dead || !hasCondition(h, 'hemorragique'), 'le saignement s’est joué : coagulé ou mort').toBe(true);
  });

  it('le membre Hémorragique et Inconscient d’une compagnie de l’IA joue les Rounds écoulés hors combat : il coagule ou meurt selon les dés', () => {
    const banc = bancAuLieu([hero('temoin')], []);
    compagnieDeLIA(banc, [saigne('saigne')]);
    banc.getState().avancerLeTemps(60);
    const h = herosDe(banc, 'saigne');
    expect(!!h.dead || !hasCondition(h, 'hemorragique')).toBe(true);
  });

  it('le membre sans logement de la compagnie du groupe posée mange au minuit la ration de son sac, et celle de son camp lui reste (plan § 3.17, MyEdO/game#5859)', () => {
    const banc = bancAuLieu([hero('temoin')], [hero('du-groupe', { items: [ration('g1')] })]);
    banc.getState().laisserPasserLeTemps(MINUTES_PER_DAY);
    draineCascade(banc.getState, 60, () => 1);
    const membre = herosDe(banc, 'du-groupe');
    expect([rations(membre), membre.hunger?.days ?? 0], 'rations, jours de Faim').toEqual([1, 0]);
    expect(rationsRecues(banc.getState().journal)).toEqual([['du-groupe', 1]]);
  });
  it('le membre logé d’une compagnie posée garde la nuit de son logement : une seule nuit par aube sous un toit, aucune sans toit', () => {
    const banc = bancAuLieu([hero('temoin')], [blesse('blesse'), blesse('au-village')]);
    banc.getState().installerLeMembre('blesse', a('chambre'));
    banc.getState().installerLeMembre('au-village', a('village'));
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect([recuperationsDe(banc, 'blesse'), recuperationsDe(banc, 'au-village')]).toEqual([1, 0]);
  });

  it.each([
    ['sans logement', undefined],
    ['logé à la chambre', a('chambre')],
  ] as const)('le membre %s d’une compagnie de l’IA posée déclare les symptômes de sa maladie : la ligne va au journal, aucune fenêtre ne tient la main (MyEdO/game#5585)', (_cas, logement) => {
    const banc = bancAuLieu([], []);
    compagnieDeLIA(banc, [hero('malade', { diseases: [contractDisease('infection-de-test', { incubation: enJours(1), duration: enJours(6) })!] })]);
    if (logement) {
      installerLeReserviste(banc.getState, banc.setState, ['malade'], logement, 'toutes');
      expect(reserveDuHeros(banc.getState(), 'malade')!.membre.lieu?.noeud).toEqual(logement);
    }
    banc.getState().avancerLeTemps(MINUTES_PER_DAY);
    expect(herosDe(banc, 'malade').diseases![0].phase, 'les symptômes se sont déclarés').toBe('active');
    expect(faitsDe(banc.getState().journal)).toContainEqual({ genre: 'maladie', cible: 'malade', camp: 'neutre', id: 'infection-de-test', issue: 'declaree', valeur: 1 });
    expect(surfaceTientLaMain(banc.getState())).toBe(false);
  });
});
