/**
 * Jours de mer jugés par le NOYAU (#3059) : le geste `partirEnVoyage` en traversée RAPIDE pose
 * `sea.fast.days` au M de croisière du navire (gréement + Améliorations), au rythme de la règle maison
 * `mer-voguer-de-nuit`, et refuse d'appareiller un navire sans M ou à la cale surchargée. L'estimation
 * de la carte du monde lit les mêmes fonctions. MDG 54 l.71-76 ; MDG 56 l.97 ; MDG 78 l.25 ;
 * MDG 78 l.56-69 ; MDG 78 l.75.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { creerPartie, etatInitialDuJeu, type EntreesDeLaPartie } from './index';
import { tousLesHerosDeScenario } from '../scenes/test-scenarios/_heros';
import type { WorldMap } from './worldMap';
import type { NavalTraitRef } from '../engine/types';
import type { CampaignVessel } from './etat';
import { cargoTotalEnc, type CargoLot } from '../engine/cargo';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { dureeDeTraversee } from './voyageEnMer/traversee';
import { mDeCroisiere, refusDAppareiller } from './voyageEnMer/croisiere';
import type { RuleValue } from '../engine/policy';
import { composerLeJeu } from '../hote/catalogue';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { emptyScene } from './monde/sceneNeuve';

const KM = 550;

const carte: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: KM, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};

interface Navire { vehicleId: string; upgrades?: NavalTraitRef[]; cargo?: CargoLot[]; crew?: CampaignVessel['crew'] }

/** Appareille en traversée rapide par le geste `partirEnVoyage` et rend les jours que le noyau a posés
 *  (`undefined` : aucun départ). */
function joursDeLaTraverseeRapide(navire: Navire, regles: Readonly<Record<string, RuleValue>> = {}): number | undefined {
  const entrees: EntreesDeLaPartie = { graine: 7, catalogue: composerLeJeu({ regles }), cadence: 'manuel', desFixes: true, persisterLeHeros: () => {} };
  const partie = creerPartie({
    ...etatInitialDuJeu(),
    party: tousLesHerosDeScenario(idsDeTest).slice(0, 3),
    scene: { ...emptyScene('port-a', 2, 2), label: 'Port', layers: [{ z: 0, tiles: ['sol', 'sol', 'sol', 'sol'] }] },
    worldMap: carte,
    ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('A') }),
    gameTime: 8 * 60,
    vessel: { uid: 'navire-1', ...navire, jauges: moralDeTest() },
  }, entrees);
  try {
    partie.envoyer({ type: 'partirEnVoyage', args: ['r1', 'mer', { fast: true }] });
    return partie.etat().travelPlan?.sea?.fast?.days;
  } finally {
    partie.fermer();
  }
}

/** Une cogue (Équipage 15, É 8) aux trois héros et à `n` inscrits. */
const cogueA = (n: number): Navire => ({ vehicleId: 'cogue', crew: [{ role: 'timonier', count: n }] });
const COGUE = cogueA(12);
const COGUE_LISSEE: Navire = { ...COGUE, upgrades: [{ id: 'lissage' }] };
const CORACLE_IMMOBILE: Navire = { vehicleId: 'coracle', upgrades: [{ id: 'bouteur' }, { id: 'bouteur' }, { id: 'bouteur' }] };
const joursDuLangskip = (deNuit: boolean) => dureeDeTraversee(KM, mDeCroisiere({ vehicleId: 'langskip' }), deNuit);
/** Cogue chargée au double de sa Contenance, au-delà du plafond dur. */
const COGUE_SURCHARGEE: Navire = { vehicleId: 'cogue', cargo: [{ uid: 'lot-1', cargoId: 'bois-mer', enc: 2 * entreeDe('vehicles', 'cogue', catalogueDuProcessus())!.ship!.capacity, basePriceGold: 10 }] };

describe('#3059 — jours de mer : une seule durée pour la carte et le noyau', () => {
  it('cogue (M 5) qui vogue de nuit : 550 milles en 7 jours', () => {
    expect(joursDeLaTraverseeRapide(COGUE, { 'mer-voguer-de-nuit': true })).toBe(7);
  });

  it('sans voguer de nuit : la distance du jour est divisée par deux, 550 milles en 13 jours', () => {
    expect(joursDeLaTraverseeRapide(COGUE, { 'mer-voguer-de-nuit': false })).toBe(13);
  });

  it('sans assez de bras pour deux bordées de son minimum requis, elle ne vogue que de jour, au plus son Équipage exigé (MDG 54 l.41-43 ; MDG 78 l.75 ; #1595)', () => {
    expect([12, 11, 5].map((n) => joursDeLaTraverseeRapide(cogueA(n)))).toEqual([7, 13, 13]);
    expect([5, 4].map((n) => joursDeLaTraverseeRapide({ ...cogueA(n), vehicleId: 'langskip' })), 'É 4 à la voile, Équipage 32 : huit bras').toEqual([joursDuLangskip(true), joursDuLangskip(false)]);
  });

  it('cogue au Lissage (M 6) : 550 milles en 6 jours', () => {
    expect(joursDeLaTraverseeRapide(COGUE_LISSEE)).toBe(6);
  });

  it('navire à M 0 : aucune traversée ne part', () => {
    expect(joursDeLaTraverseeRapide(CORACLE_IMMOBILE)).toBeUndefined();
  });

  it('cale chargée au-delà du plafond dur : aucune traversée ne part', () => {
    expect(joursDeLaTraverseeRapide(COGUE_SURCHARGEE)).toBeUndefined();
  });

  it("l'estimation de la carte lit le M de croisière et le refus d'appareiller du noyau", () => {
    for (const navire of [COGUE, COGUE_LISSEE]) {
      expect(refusDAppareiller(navire, 0)).toBeNull();
      expect(dureeDeTraversee(KM, mDeCroisiere(navire), true)).toBe(joursDeLaTraverseeRapide(navire));
    }
    expect(refusDAppareiller(CORACLE_IMMOBILE, 0)).toEqual({ motif: 'immobile' });
    expect(refusDAppareiller(COGUE_SURCHARGEE, cargoTotalEnc(COGUE_SURCHARGEE.cargo ?? []))).toEqual({ motif: 'caleSurchargee', pct: 200 });
  });
});
