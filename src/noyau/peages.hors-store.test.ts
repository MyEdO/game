/**
 * Les péages d'un trajet (`peagesDuTrajet`) au devis du départ, sur un réseau routier de fixture.
 * EDOC 059 l.7-9 ; EDOC 027 l.7 ; MSRC 23 l.7-13 ; MyEdO/game#7624
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest, regionDeTest } from '../engine/lieuDeTest.testkit';
import { toBrass } from '../engine/money';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { peagesDuTrajet } from './peages';
import { devisDeTrajet, refusDuTrajet } from './devisDeTrajet';
import { partirEnVoyage } from './travelFlow';
import type { WorldMap } from './worldMap';

const [A, B, C] = ['pa', 'pb', 'pc'].map((id) => lieuDeTest(id));
const VILLE = regionDeTest('ville-de-test');
const source = { book: 'livre-de-base', page: 1 };
type Reseau = NonNullable<LivreDeTest['reseau-routier.json']>[number];
const sorte = (id: string, champs: Partial<Reseau>): Reseau => ({ id, type: 'reseau-routier', label: id, kind: 'peage', source, ...champs } as Reseau);

/** A et B hors de toute ville, C une ville à octroi ; `r1` à péage de A à B, `r2` libre de B à C. */
const carte = (over: Record<string, object> = {}): WorldMap => ({
  id: 'carte-test', label: 'Carte de test', regions: [{ id: VILLE, label: 'Ville', milieux: ['ville'], plan: { pos: { x: 0, y: 0 } } }],
  places: [A, B, C].map((id, i) => ({ id, label: id, pos: { x: 20 * i, y: 50 }, scene: { id: 'scene-de-test' }, ...(id === C ? { octroi: { id: 'porte-de-fixture' } } : {}), ...over[id] })),
  routes: [
    { id: 'r1', a: { id: A }, b: { id: B }, km: 100, modes: ['pied'], perilDie: 0, peage: { id: 'barriere-de-fixture' }, ...over.r1 },
    { id: 'r2', a: { id: B }, b: { id: C }, km: 20, modes: ['pied'], perilDie: 0 },
  ],
} as unknown as WorldMap);

let banc: Banc;
const poser = (brass: number, worldMap = carte()) => {
  const heros = (id: string, argent: number): Combatant => withBourseMoney(combattantDeTest({ id, camp: 'groupe' }), { gold: 0, silver: 0, brass: argent }, idsDeTest);
  banc.setState({ party: [heros('a', brass), heros('b', 0)], worldMap, gameTime: 8 * 60 });
};
const devis = (route: number, de = A) => devisDeTrajet(banc.getState(), 'groupe', banc.getState().worldMap!.routes[route], de, 'pied');

beforeEach(() => {
  banc = ouvrirLeBanc();
  const { regles, ...livre } = livreDe(banc.getState().catalogue);
  (banc.setState as (patch: object) => void)({ catalogue: composer({
    ...livre,
    'reseau-routier.json': [
      sorte('barriere-de-fixture', { espacementKmMin: 20, espacementKmMax: 30, tarifBrassMin: 1, tarifBrassMax: 3 }),
      sorte('chenal-de-fixture', { espacementKmMin: 50, espacementKmMax: 50, tarifBrassParMetre: 10 }),
      sorte('ecluse-de-fixture', { tarifBrassParBateau: 480 }),
      sorte('porte-de-fixture', { tarifBrassMin: 2, tarifBrassMax: 4 }),
      sorte('pilote-de-fixture', { tarifBrassParMetre: 12 }),
    ],
  }, { regles: regles ?? {} }) });
  poser(1000);
});

describe('Les péages d’un trajet (MyEdO/game#7624)', () => {
  it('chaque poste de la route se paie par jambe, au tarif moyen ; une route sans péage est libre', () => {
    expect(devis(0).peages, '4 postes, 4 jambes, 2 sous').toBe(32);
    expect(peagesDuTrajet(banc.getState(), { ...carte().routes[0], peage: undefined }, A, 'pied', { voyageurs: banc.getState().party, coque: null, passage: false, faction: undefined })).toEqual({ postes: 0, octrois: 0 });
  });

  it('l’octroi d’une ville se paie à l’entrée comme à la sortie, pas entre deux lieux de la même ville, ni par la faction qui la tient', () => {
    expect([devis(1, B).peages, devis(1, C).peages], '4 jambes, 3 sous').toEqual([12, 12]);
    poser(1000, carte({ [B]: { region: { id: VILLE } }, [C]: { region: { id: VILLE }, octroi: { id: 'porte-de-fixture' } } }));
    expect(devis(1, B).peages).toBe(0);
    poser(1000, carte({ [C]: { octroi: { id: 'porte-de-fixture' }, tenant: { faction: { id: 'ligue-de-fixture' } } } }));
    const du = (faction: string | undefined) => peagesDuTrajet(banc.getState(), banc.getState().worldMap!.routes[1], B, 'pied', { voyageurs: banc.getState().party, coque: null, passage: false, faction }).octrois;
    expect([du(undefined), du('ligue-de-fixture')]).toEqual([12, 0]);
  });

  it('d’un quartier à l’autre, la barrière d’une rue se paie une fois, si courte soit-elle ; la rue sans barrière est libre (#4277)', () => {
    const quartiers = (rue: object) => carte({ [B]: { region: { id: VILLE } }, [C]: { region: { id: VILLE } }, r1: { a: { id: B }, b: { id: C }, km: 1, peage: undefined, ...rue } });
    poser(1000, quartiers({ peage: { id: 'porte-de-fixture' } }));
    expect([devis(0, B).peages, devis(0, C).peages], '4 jambes, 3 sous').toEqual([12, 12]);
    poser(1000, quartiers({}));
    expect(devis(0, B).peages).toBe(0);
  });

  it('un billet comprend les postes de la route, pas l’octroi ; une coque qui navigue paie au mètre, une écluse comme un poste', () => {
    const [route] = carte({ r1: { b: { id: C }, peage: { id: 'chenal-de-fixture' }, ecluses: 1 } }).routes;
    const s = banc.getState();
    const bateau = s.catalogue['vehicles.json'].find((v) => v.ship?.longueurM && v.hull)!;
    const metres = bateau.voies.find((v) => v.voie.id === route.voie?.id)?.longueurM ?? bateau.ship!.longueurM;
    const du = (passage: boolean, coque: Combatant | null) => peagesDuTrajet(s, route, A, 'pied', { voyageurs: s.party, coque, passage, faction: undefined });
    expect(du(true, null)).toEqual({ postes: 0, octrois: 12 });
    expect(du(false, combattantDeTest({ id: 'coque', creatureId: bateau.id })), '3 passages').toEqual({ postes: 3 * 10 * metres, octrois: 12 });
  });

  it('le bateau d’une compagnie paie le fleuve à sa longueur ; à sec, il ne contourne pas les postes (MSRC 23 l.13 ; EDOC 059 l.7)', () => {
    const [route] = carte({ r1: { b: { id: B }, voie: { id: 'fluvial' }, peage: { id: 'chenal-de-fixture' } } }).routes;
    const fiche = banc.getState().catalogue['vehicles.json'].find((v) => v.ship && v.voies.some((x) => x.voie.id === 'fluvial'))!;
    const metres = fiche.voies.find((v) => v.voie.id === 'fluvial')!.longueurM ?? fiche.ship!.longueurM;
    const auBateau = (brass: number) => {
      poser(brass, carte({ r1: route }));
      const s = banc.getState();
      banc.setState({
        compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: A } } : c)),
        possessions: [{ uid: 'coque', nature: 'navire', vehicleId: fiche.id, ownerId: 'a', location: { kind: 'au-lieu', ref: { lieu: A } }, items: [], jauges: {} }] as never,
      });
      return devisDeTrajet(banc.getState(), { compagnie: s.compagnieDuGroupe }, route, A, fiche.id as never, { bateau: 'coque' });
    };
    expect([metres > 0, auBateau(100000).peages]).toEqual([true, 2 * 10 * metres]);
    expect(auBateau(1)).toMatchObject({ peages: 2 * 10 * metres, contourne: false });
  });

  it('un pilote se paie au mètre du navire, à l’entrée comme à la sortie du port, en mer aussi, même à qui y réside (MDG 10 l.21)', () => {
    const catalogue = banc.getState().catalogue;
    const navire = catalogue['vehicles.json'].find((v) => v.id === 'cogue')!;
    const du = 12 * navire.ship!.longueurM;
    poser(1000, carte({
      r1: { b: { id: C }, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' },
      [C]: { octroi: { id: 'pilote-de-fixture' }, tenant: { faction: { id: 'ligue-de-fixture' } } },
    }));
    const enMer = (de = A) => devisDeTrajet(banc.getState(), 'groupe', banc.getState().worldMap!.routes[0], de, 'mer');
    banc.setState({ vessel: { uid: 'navire', vehicleId: navire.id, jauges: {} } });
    expect([enMer().peages, enMer(C).peages]).toEqual([du, du]);
    const s = banc.getState();
    const octrois = (coque: { creatureId: string } | null) => peagesDuTrajet(s, s.worldMap!.routes[0], A, 'mer', { voyageurs: s.party, coque, passage: false, faction: 'ligue-de-fixture' }).octrois;
    expect([octrois({ creatureId: navire.id }), octrois(null)], 'le passager ne paie pas le pilote').toEqual([du, 0]);
    banc.setState({ party: s.party.map((h) => withBourseMoney(h, { gold: 0, silver: 0, brass: h.id === 'a' ? 5 : 0 }, idsDeTest)) });
    expect(enMer().peages, 'qui n’a pas de quoi y laisse ce qu’il a').toBe(5);
  });

  it('sans espacement, seules les écluses de la route se paient, au forfait du bateau (MSR 40 l.5)', () => {
    const [route] = carte({ r1: { peage: { id: 'ecluse-de-fixture' }, ecluses: 2 } }).routes;
    const s = banc.getState();
    const bateau = s.catalogue['vehicles.json'].find((v) => v.ship?.longueurM && v.hull)!;
    expect(peagesDuTrajet(s, route, A, 'pied', { voyageurs: s.party, coque: combattantDeTest({ id: 'coque', creatureId: bateau.id }), passage: false, faction: undefined }).postes).toBe(960);
  });

  it('qui n’a pas de quoi paie l’octroi de ce qu’il a, sans quitter la route ; s’il en contourne les postes, l’octroi reste dû', () => {
    poser(5);
    expect(devis(1, B)).toMatchObject({ peages: 5, contourne: false });
    poser(20, carte({ r1: { b: { id: C } } }));
    expect(devis(0)).toMatchObject({ peages: 12, contourne: true });
  });

  it('au départ, le groupe les paie ; sans de quoi, il les contourne à travers champs, plus lentement', () => {
    const paye = devis(0);
    poser(31);
    const contourne = devis(0);
    expect([contourne.peages, contourne.contourne, paye.contourne]).toEqual([0, true, false]);
    expect(contourne.kmh).toBeLessThan(paye.kmh);
    const refus = () => refusDuTrajet(banc.getState(), 'groupe', banc.getState().worldMap!.routes[0], A, 'pied');
    expect(refus()).toBeNull();
    banc.setState({ possessions: [{ uid: 'charrette', ownerId: 'a', nature: 'vehicule', vehicleId: 'charrette', location: { kind: 'avec-son-proprietaire' }, items: [] }] as never });
    expect([devis(0).contourne, refus()?.motif], 'une voiture ne quitte pas la chaussée').toEqual([false, 'bourseInsuffisante']);
    banc.setState({ possessions: [] });

    for (const [avant, apres] of [[1000, 968], [31, 31]] as const) {
      poser(avant);
      const s = banc.getState();
      banc.setState({ compagnies: s.compagnies.map((c) => (c.id === s.compagnieDuGroupe ? { ...c, position: { lieu: A } } : c)) });
      partirEnVoyage(banc.getState, banc.setState, 'r1', 'pied');
      expect(banc.getState().party.reduce((n, h) => n + toBrass(bourseOf(h)), 0)).toBe(apres);
    }
  });
});
