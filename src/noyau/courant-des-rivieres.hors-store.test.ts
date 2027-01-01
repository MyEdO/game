/** Le courant d'une rivière au devis d'un trajet et à la journée de descente, dans les deux sens, sous des taux de fixture par
 *  cœur ; les taux du livre. LDB 51 l.197 ; CRB 032 l.69 ; CRB 076 l.175 ; MSRC 28 l.22 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer, entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { contenanceDuNavire } from '../engine/navalTraits';
import { vehicleTravel } from '../engine/travel';
import { garanti } from '../lib/garanti';
import { JEU_DE_TEST_5E, ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { trajetsDepuis } from './carteEnVue';
import { auCourant } from './courantDeRiviere';
import { buildScene } from './mapSpec';
import { buildRiverDayCascade, continueRiverDayAfterCascade } from './riverVoyageFlow';
import type { MapRoute, WorldMap } from './worldMap';
import { buildRiverPlan } from './etatDeLaDescente';
import { baseHoursPerDay, devisDeTrajet } from './devisDeTrajet';
import { vitesseDuTrajet } from './meteoDuTrajet';

const [AMONT, AVAL] = [lieuDeTest('amont'), lieuDeTest('aval')];
const REGLE = {
  id: 'courant-des-rivieres', type: 'regles', label: 'Courant de fixture', desc: '', source: sourceDuCoeur('4e'), courant: { aval: 25, amont: 50, maison: 'Fixture.' },
  variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), courant: { aval: 75, amont: 12.5, surcharge: { parPalier: 6.25, plafond: 25 }, maison: 'Fixture.' } }],
};
const LIVRE = { ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [REGLE]) };
const FACTEURS = { '4e': { aval: 1.25, amont: 0.5 }, '5e': { aval: 1.75, amont: 0.875 } } as const;
type Coeur = keyof typeof FACTEURS;
const compositionDe = (coeur: Coeur) => (coeur === '5e' ? JEU_DE_TEST_5E.composition : { regles: {} });

const quai = (id: string) => buildScene({ id, label: id, desc: '.', size: [8, 6], terrain: 'planches', heroStart: [2, 3] });
const carteDe = (extra: Partial<MapRoute>): WorldMap => ({
  id: 'm', label: 'La rivière',
  places: [{ id: AMONT, label: 'Amont', pos: { x: 0, y: 0 }, scene: { id: 'quai-a' } }, { id: AVAL, label: 'Aval', pos: { x: 90, y: 0 }, scene: { id: 'quai-b' } }],
  routes: [{ id: 'r', a: { id: AMONT }, b: { id: AVAL }, km: 400, modes: ['barge-fluviale', 'pied'], voie: { id: 'fluvial' }, inns: true, perilDie: 0, ...extra } as MapRoute],
});

/** Le banc d'un groupe au quai, avec un batelier ou sans, la rivière `extra`. */
function auQuai(coeur: Coeur, extra: Partial<MapRoute>, batelier: boolean): Banc {
  const banc = ouvrirLeBanc({ catalogue: composer(LIVRE, compositionDe(coeur)) });
  seedBattleRng(7);
  const heros = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: batelier ? 'batelier' : 'garde', label: 'h', seed: 11, id: 'h' });
  if (batelier) heros.skills.push({ id: 'voile', spec: 'chaland', characteristic: 'agilite', advances: 40 });
  banc.getState().fixerLeGroupe([heros]);
  banc.getState().chargerLeProjet({ scenes: [quai('quai-a'), quai('quai-b')], entryId: 'quai-a', worldMap: carteDe(extra), projet: null });
  banc.setState({ travelPlan: null, pendingRest: null, pendingCascade: null, travelRecap: null, journal: [] });
  return banc;
}
const COURANT = { aval: { id: AVAL } } as Partial<MapRoute>;
const NEGLIGEABLE = { ...COURANT, courantNegligeable: true } as Partial<MapRoute>;
const SANS = { sansCourant: true } as Partial<MapRoute>;

describe.each<Coeur>(['4e', '5e'])('le courant au cœur %s', (coeur) => {
  const { aval, amont } = FACTEURS[coeur];
  const devis = (banc: Banc, depuis = AMONT, mode = 'barge-fluviale') => {
    const s = banc.getState();
    return devisDeTrajet(s, 'groupe', s.worldMap!.routes[0], depuis, mode);
  };

  it.each([['menée par le groupe', true], ['payée en passager', false]] as const)('la barge %s gagne vers l’aval, perd vers l’amont, et va son pas sur une eau sans courant', (_nom, batelier) => {
    const morte = devis(auQuai(coeur, SANS, batelier));
    expect(!!morte.coqueFluviale).toBe(batelier);
    expect(morte.kmh).toBeGreaterThan(0);
    const banc = auQuai(coeur, COURANT, batelier), descente = devis(banc), remontee = devis(banc, AVAL);
    expect([descente.kmh, remontee.kmh]).toEqual([morte.kmh * aval, morte.kmh * amont]);
    expect([descente, remontee].map((d) => d.plan!.days)).toEqual([aval, amont].map((f) => Math.ceil(400 / (morte.kmh * f * morte.hours))));
  });
  it('un courant négligeable ne change la vitesse dans aucun sens', () => {
    const { kmh } = devis(auQuai(coeur, SANS, true)), lente = auQuai(coeur, NEGLIGEABLE, true);
    expect([devis(lente).kmh, devis(lente, AVAL).kmh]).toEqual([kmh, kmh]);
  });
  it('qui longe la rivière à pied ne la sent pas', () => {
    const banc = auQuai(coeur, COURANT, false);
    expect(devis(banc, AMONT, 'pied').kmh).toBe(devis(banc, AVAL, 'pied').kmh);
  });
  it('la carte affiche les jours du sens pris', () => {
    const jours = (depuis: 0 | 1) => {
      const s = auQuai(coeur, COURANT, true).getState();
      const trajet = trajetsDepuis(s, s.worldMap!, s.worldMap!.places[depuis])[0];
      return garanti(trajet.modes.find((m) => m.mode.id === 'barge-fluviale'), 'r', 'mode').jours;
    };
    const prevus = (depuis: typeof AMONT) => devis(auQuai(coeur, COURANT, true), depuis).plan!.days;
    expect([jours(0), jours(1)]).toEqual([prevus(AMONT), prevus(AVAL)]);
    expect(jours(0)).toBeLessThan(jours(1)!);
  });

  /** La journée d'une descente en route de `de` à `vers`, commencée à `kmDone` : ses km prévus, puis où elle laisse le bateau. */
  function journee(extra: Partial<MapRoute>, de: typeof AMONT, vers: typeof AMONT, kmDone: number, derive = false) {
    const banc = auQuai(coeur, extra, true), get = () => banc.getState(), set: Banc['setState'] = (e) => banc.setState(e);
    const route = get().worldMap!.routes[0];
    const plan = garanti(buildRiverPlan(get, 'r', de, vers, route, 'barge-fluviale'), 'r', 'plan');
    set({ travelPlan: { ...plan, kmDone, river: { ...plan.river!, windForce: 'leger', windDir: 'cote' } } });
    buildRiverDayCascade(get, set, route);
    const { travelPlan } = get();
    const jour = { ...travelPlan!.river!.day!, pourcentageDuVent: 0, forceDrift: derive };
    set({ travelPlan: { ...travelPlan!, river: { ...travelPlan!.river!, day: jour } } });
    const heures = baseHoursPerDay(get().worldMap!);
    continueRiverDayAfterCascade(get, set);
    return { jour, heures, get };
  }
  it('le bateau en route fait dans la journée ce que le devis annonce, dans les deux sens', () => {
    for (const [de, vers] of [[AMONT, AVAL], [AVAL, AMONT]]) {
      const { jour, heures, get } = journee(COURANT, de, vers, 100);
      expect(jour.baseKm).toBeCloseTo(devis(auQuai(coeur, COURANT, true), de).kmh * heures);
      expect(get().travelPlan!.kmDone).toBeCloseTo(100 + jour.baseKm);
    }
  });
  it('à la dérive il va vers l’aval, au quart de sa vitesse sans courant, même quand il remonte', () => {
    const quart = journee(SANS, AMONT, AVAL, 100).jour.baseKm / 4;
    for (const eau of [COURANT, NEGLIGEABLE]) {
      expect(journee(eau, AMONT, AVAL, 100, true).get().travelPlan!.kmDone).toBeCloseTo(100 + quart);
      expect(journee(eau, AVAL, AMONT, 100, true).get().travelPlan!.kmDone).toBeCloseTo(100 - quart);
    }
  });
  it('à la dérive sur une eau sans courant, il n’avance ni ne recule', () => {
    for (const [de, vers] of [[AMONT, AVAL], [AVAL, AMONT]]) {
      const { jour, get } = journee(SANS, de, vers, 100, true);
      expect(jour.baseKm).toBeGreaterThan(0);
      expect(get().travelPlan!.kmDone).toBe(100);
    }
  });
  it('la dérive qui le ramène à son quai de départ l’y accoste', () => {
    const { get } = journee(COURANT, AVAL, AMONT, 1, true);
    expect(get().travelPlan).toBeNull();
    expect(get().travelRecap).toMatchObject({ depart: AVAL, arrivee: AVAL, status: 'arrived' });
  });
  it('la surcharge ralentit le bateau du groupe au cœur 5e seul, au devis comme en route : par palier, jusqu’au plafond ; vers l’amont, la plus grande des deux pertes', () => {
    const charge = (eau: Partial<MapRoute>, pct: number, batelier = true) => {
      const banc = auQuai(coeur, eau, batelier), cat = banc.getState().catalogue;
      const enc = Math.ceil(contenanceDuNavire('barge-fluviale', undefined, cat) * pct / 100);
      banc.setState({ vessel: { uid: 'n', vehicleId: 'barge-fluviale', jauges: moralDeTest(), cargo: [{ uid: 'l', cargoId: 'laine-terre', enc, basePriceGold: 1 }] } });
      return banc;
    };
    const pertes = (eau: Partial<MapRoute>, depuis: typeof AMONT) => {
      const morte = devis(auQuai(coeur, SANS, true)).kmh;
      return [100, 110, 120, 150].map((pct) => {
        const banc = charge(eau, pct), { kmh } = devis(banc, depuis);
        const get = () => banc.getState(), set: Banc['setState'] = (e) => banc.setState(e), route = get().worldMap!.routes[0];
        const plan = garanti(buildRiverPlan(get, 'r', depuis, depuis === AMONT ? AVAL : AMONT, route, 'barge-fluviale'), 'r', 'plan');
        set({ travelPlan: { ...plan, river: { ...plan.river!, windForce: 'leger', windDir: 'cote' } } });
        buildRiverDayCascade(get, set, route);
        expect(get().travelPlan!.river!.day!.baseKm).toBeCloseTo(kmh * baseHoursPerDay(get().worldMap!));
        return Math.round((kmh / morte - 1) * 10_000) / 100;
      });
    };
    const au5e = coeur === '5e';
    expect(pertes(SANS, AMONT)).toEqual(au5e ? [0, -6.25, -12.5, -25] : [0, 0, 0, 0]);
    expect(pertes(COURANT, AVAL)).toEqual(au5e ? [-12.5, -12.5, -12.5, -25] : [-50, -50, -50, -50]);
    expect(pertes(COURANT, AMONT)).toEqual(au5e ? [75, 68.75, 62.5, 50] : [25, 25, 25, 25]);
    expect(devis(charge(COURANT, 150, false)).kmh, 'un passage payé').toBe(devis(auQuai(coeur, COURANT, false)).kmh);
  });
  it('un passager en route va à la vitesse de son devis', () => {
    const banc = auQuai(coeur, COURANT, false), { kmh } = devis(banc, AVAL);
    banc.setState({ travelPlan: { routeId: 'r', fromPlaceId: AVAL, toPlaceId: AMONT, mode: 'barge-fluviale', hoursPerDay: 6, km: 400, kmDone: 0, diseasesAtStart: [], interrupted: false } });
    expect(vitesseDuTrajet(banc.getState())).toBe(kmh);
  });
});

it('les taux du livre : 30 % au plus au cœur 4e ; au cœur 5e, une barge fait 65 km par jour vers l’aval et 24 vers l’amont', () => {
  const kmParJour = (coeur: Coeur) => {
    const cat = composer(BIBLIOTHEQUE, compositionDe(coeur)), jour = garanti(vehicleTravel('barge-fluviale', cat), 'barge-fluviale', 'passage').movement * baseHoursPerDay(carteDe({}));
    expect(entreeDe('regles', 'courant-des-rivieres', cat)?.source.book).toBe(coeur === '5e' ? 'core-rulebook-5e' : 'livre-de-base');
    return [AMONT, AVAL].map((depuis) => auCourant(jour, COURANT, depuis, cat) / (coeur === '5e' ? 1 : jour / 100)).map(Math.round);
  };
  expect(kmParJour('4e'), 'pour cent de sa vitesse').toEqual([130, 70]);
  expect(kmParJour('5e'), 'en km').toEqual([65, 24]);
});
