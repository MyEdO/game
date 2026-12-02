import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, refusAuSiegeDuMonde } from './banc.testkit';
import { carteEnVue, mondeEnVue, motifDuLieu, trajetsDepuis } from './carteEnVue';
import { boutonsDuVerbe } from '../hote/ecran.testkit';
import { initialNet } from './etat';
import { placeById, type WorldMap } from './worldMap';
import { scenario as maritime } from '../scenes/test-scenarios/14-voyage-maritime';
import { scenario as fluvial } from '../scenes/test-scenarios/15-commerce-fluvial';
import { scenario as voyage } from '../scenes/test-scenarios/voyage';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { quitterLeLieu } from './lieuFlow';
import { bibliothequeAvecLesFactions, GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { cleDuNoeud } from '../data/schemas/grammaire/lieu';
import { lancerLeScenario } from './lancementDeScenario';
import { lancementDuScenario } from '../scenes/test-scenarios/_shared';
import { CADRE_DES_MOTIFS } from '../data/schemas/motifs';

const CAT = catalogueDuBanc();

/** Le geste de chaque mode de la route `route` vue depuis le lieu `ici` de la carte `carte`. */
function departs(carte: WorldMap, route: string, ici: string) {
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: carte });
  const tr = trajetsDepuis(banc.getState(), carte, placeById(carte, lieuDeTest(ici))!).find((x) => x.route === route)!;
  return tr.modes.map((m) => m.geste);
}

/** La carte du scénario `voyage`, sa grand-route offerte aussi en selle. */
function carteAuxTroisModes(): WorldMap {
  const carte = voyage.construire(idsDeTest, CAT).worldMap!;
  return { ...carte, routes: carte.routes.map((r) => (r.id === 'r-grandroute' ? { ...r, modes: ['pied', 'monture', 'diligence'] } : r)) };
}

describe('le départ d’un trajet (`trajetsDepuis`) : un geste par mode, sans cadence, qui part sous les ordres par défaut', () => {
  const partir = (route: string, mode: string) => ({ verbe: 'partirEnVoyage', args: [route, mode] });

  it('à terre, à pied, en selle et en attelage', () => {
    expect(departs(carteAuxTroisModes(), 'r-grandroute', 'p-village')).toEqual(['pied', 'monture', 'diligence'].map((m) => partir('r-grandroute', m)));
  });

  it('en mer', () => {
    expect(departs(maritime.construire(idsDeTest, CAT).worldMap!, 'route-marienburg', 'p-salzenmund')).toEqual([partir('route-marienburg', 'mer')]);
  });

  it('au fleuve', () => {
    const fleuve = fluvial.construire(idsDeTest, CAT).worldMap!;
    const descente = fleuve.routes.find((r) => r.river)!;
    expect(departs(fleuve, descente.id, descente.a.id).find((g) => g.args[1] === 'barge-fluviale'), 'la barge').toEqual(partir(descente.id, 'barge-fluviale'));
  });
});

describe('la longueur d’un trajet (`trajetsDepuis`) : une distance exacte et son unité', () => {
  /** Le trajet de la route `route` vu depuis le lieu `ici` de la carte `carte`. */
  function trajet(carte: WorldMap, route: string, ici: string) {
    const banc = ouvrirLeBanc();
    banc.setState({ worldMap: carte });
    return trajetsDepuis(banc.getState(), carte, placeById(carte, lieuDeTest(ici))!).find((x) => x.route === route)!;
  }

  it('à terre, en km, la longueur de la route', () => {
    const carte = carteAuxTroisModes();
    const route = carte.routes.find((r) => r.id === 'r-grandroute')!;
    expect(trajet(carte, 'r-grandroute', 'p-village').distance).toEqual({ valeur: route.km, unite: 'km' });
  });

  it('en mer, en milles (MDG 13/15 l.57-78)', () => {
    const carte = maritime.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.id === 'route-marienburg')!;
    expect(trajet(carte, 'route-marienburg', 'p-salzenmund').distance).toEqual({ valeur: route.km, unite: 'milles' });
  });
});

describe('la reprise d’un voyage interrompu, à l’écran : refusée au siège qui ne tient pas le monde (#4813, #5298)', () => {
  /** La carte ouverte en route (`quitterLeLieu`, `ouvrirLaCarte`) sur un trajet interrompu, au siège `mySeat` d'une table
   *  au siège MJ 1. */
  function reprise(mySeat: number) {
    const banc = ouvrirLeBanc();
    const carte = fluvial.construire(idsDeTest, CAT).worldMap!;
    const route = carte.routes.find((r) => r.modes.includes('pied'))!;
    banc.setState({
      worldMap: carte, ...quitterLeLieu(banc.getState()), mode: 'exploration', battle: null,
      net: { ...initialNet(), mode: mySeat === 0 ? 'hote' : 'invite', mySeat, gmSeat: 1, seatNames: { 0: 'Hôte', 1: 'Meneuse' }, roomCode: 'ABCDEF' },
      travelPlan: { routeId: route.id, fromPlaceId: route.a.id, toPlaceId: route.b.id, mode: 'pied', departAt: 0, hoursPerDay: 6, km: route.km, kmDone: 1, interrupted: true },
    });
    banc.getState().ouvrirLaCarte();
    const s = banc.getState();
    return { s, reprendre: carteEnVue(s)?.reprendre, boutons: boutonsDuVerbe(s, 'reprendreLeVoyage') };
  }

  it('chez l’hôte, le siège MJ tenant le monde : le geste offert, refusé en nommant le siège MJ', () => {
    const { s, reprendre, boutons } = reprise(0);
    expect(reprendre).toEqual({ verbe: 'reprendreLeVoyage', args: [] });
    expect(boutons.map((b) => b.refus)).toEqual([refusAuSiegeDuMonde(s)]);
  });

  it('au siège MJ : le geste offert, sans refus', () => {
    expect(reprise(1).boutons.map((b) => b.refus)).toEqual([null]);
  });
});

describe('le monde de la carte, le groupe à aucun lieu (#5583) : son plan, et sous chaque nom son tenant nommé et les compagnies qui s’y tiennent', () => {
  const BOURG = lieuDeTest('bourg');
  const COL = lieuDeTest('col');
  const FERME = lieuDeTest('ferme');
  const carte = (): WorldMap => ({
    id: 'carte', label: 'Carte',
    places: [
      { id: BOURG, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'bourg' }, tenant: { faction: { id: GUILDE } }, presences: [GUILDE, LIGUE] },
      { id: COL, label: 'Col', pos: { x: 100, y: 0 }, scene: { id: 'col' } },
      { id: FERME, label: 'Ferme', pos: { x: 0, y: 100 }, scene: { id: 'ferme' } },
    ],
    routes: [{ id: 'r-col', a: { id: BOURG }, b: { id: COL }, km: 10, modes: ['pied'] }],
  });

  /** Le monde d'une partie dont le groupe n'a aucune position ni trajet, aucune fenêtre ouverte, la bande au col, le col
   *  tenu par elle. */
  function monde() {
    const banc = ouvrirLeBanc({ catalogue: bibliothequeAvecLesFactions() });
    const s = banc.getState();
    banc.setState({
      worldMap: carte(), mode: 'exploration', battle: null, worldMapOpen: false, travelPlan: null,
      compagnies: [...avecLaPosition(s, null).compagnies, { id: 'bande', label: 'La bande', reserve: [], position: { lieu: COL } }],
      tenants: { [cleDuNoeud({ lieu: COL })]: { compagnie: { id: 'bande' } } },
    });
    return mondeEnVue(banc.getState());
  }

  it('le plan de chaque lieu et de chaque route, vu de nulle part', () => {
    const plan = monde();
    expect(plan?.lieux.map((l) => [l.id, l.ici, l.trajets])).toEqual([[BOURG, false, []], [COL, false, []], [FERME, false, []]]);
    expect(plan?.routes).toEqual([{ route: 'r-col', de: BOURG, vers: COL, depuisIci: false }]);
  });

  it('sous chaque nom : le bourg à sa faction nommée, le col à la bande qui s’y tient, la ferme à rien', () => {
    expect(monde()?.lieux.map((l) => [l.id, l.lignes])).toEqual([
      [BOURG, [{ genre: 'tenant', nom: 'La guilde' }]],
      [COL, [{ genre: 'compagnie', nom: 'La bande' }]],
      [FERME, []],
    ]);
  });
});

describe('le symbole d’un lieu (`motifDuLieu`) : le sien, sinon celui de sa Taille (MSRC 13 l.44-50)', () => {
  it('chaque Taille, d’un lieu ou de son port, donne son symbole', () => {
    expect([1, 2, 3, 4].map((taille) => motifDuLieu({ taille }))).toEqual(['lieu/hameau', 'lieu/village', 'lieu/ville', 'lieu/grande-ville']);
    expect(motifDuLieu({ port: { taille: 2, richesse: 1, production: [] } })).toBe('lieu/village');
  });

  it('le symbole du lieu l’emporte sur celui de sa Taille ; sans l’un ni l’autre, aucun', () => {
    expect([motifDuLieu({ motif: 'lieu/capitale', taille: 4 }), motifDuLieu({ motif: 'eau/marais' }), motifDuLieu({})]).toEqual(['lieu/capitale', 'eau/marais', undefined]);
  });
});

describe('le nom de chaque lieu posé sans chevauchement, et le plan cadré sur ses lieux (#5642), sur la carte du Reik marchand', () => {
  /** La chasse d'un caractère et la hauteur d'une ligne mesurées sur la police rendue (IM Fell, `hotes/kit/kit.css`), en
   *  corps : le Fell, le Fell SC en capitales. */
  const FELL = 0.585;
  const FELL_SC = 0.82;
  type Boite = { x: number; y: number; l: number; h: number };
  const coupe = (a: Boite, b: Boite) => a.x < b.x + b.l && b.x < a.x + a.l && a.y < b.y + b.h && b.y < a.y + a.h;
  const contient = (a: Boite, b: Boite) => a.x <= b.x && a.y <= b.y && b.x + b.l <= a.x + a.l && b.y + b.h <= a.y + a.h;

  /** Le plan du monde, le scénario lancé par la séquence du menu, le groupe à son quai de départ. */
  function plan() {
    const banc = ouvrirLeBanc();
    lancerLeScenario(banc.getState, banc.setState, lancementDuScenario(fluvial, idsDeTest, banc.getState().catalogue));
    return mondeEnVue(banc.getState())!;
  }

  /** Chaque symbole et chaque texte montré du plan `p`, en unités de son cadre : la boîte du texte à la chasse mesurée,
   *  son halo compris, ancrée comme l'hôte l'ancre. */
  function boites(p: ReturnType<typeof plan>) {
    const { w, h } = p.cadre;
    const cote = p.symbole * w;
    const haut = (cote * CADRE_DES_MOTIFS.hauteur) / CADRE_DES_MOTIFS.largeur;
    const symboles = p.lieux.map((l): Boite => ({ x: l.x * w - cote / 2, y: l.y * h - haut / 2, l: cote, h: haut }));
    const textes = p.lieux.flatMap((l): { id: string; b: Boite }[] => {
      const e = l.etiquette;
      if (!e) return [];
      const corpsDuNom = (l.bandeau ? p.corpsDuBandeau : p.corps) * w;
      const corps = p.corps * w;
      const larg = Math.max(l.nom.length * (l.bandeau ? FELL_SC : FELL) * corpsDuNom, ...l.lignes.map((g) => g.nom.length * (g.genre === 'tenant' ? FELL_SC : FELL) * corps));
      const halo = (p.halo * corpsDuNom) / 2;
      const gauche = { debut: e.x * w, milieu: e.x * w - larg / 2, fin: e.x * w - larg }[e.ancre];
      return [{ id: l.id, b: { x: gauche - halo, y: e.y * h - halo, l: larg + 2 * halo, h: (corpsDuNom + l.lignes.length * corps) * p.interligne + 2 * halo } }];
    });
    return { symboles, textes };
  }

  it('aucun nom montré ne coupe un autre nom ni le symbole d’un autre lieu, et tous restent dans le cadre', () => {
    const p = plan();
    const { symboles, textes } = boites(p);
    expect(p.lieux.length, 'la carte entière du Reik').toBeGreaterThan(20);
    expect(textes.length).toBeGreaterThan(0);
    const cadre = { x: 0, y: 0, l: p.cadre.w, h: p.cadre.h };
    const fautes = textes.flatMap(({ id, b }, i) => [
      ...(contient(cadre, b) ? [] : [`${id} hors du cadre`]),
      ...textes.slice(i + 1).filter((o) => coupe(o.b, b)).map((o) => `${id} coupe le nom de ${o.id}`),
      ...p.lieux.filter((l, j) => l.id !== id && coupe(symboles[j], b)).map((l) => `${id} coupe le symbole de ${l.id}`),
    ]);
    expect(fautes).toEqual([]);
  });

  it('le lieu du groupe et les bouts des routes ouvertes depuis lui gardent leur nom', () => {
    const p = plan();
    const ici = p.lieux.find((l) => l.ici)!;
    const bouts = p.routes.filter((r) => r.depuisIci).map((r) => (r.de === ici.id ? r.vers : r.de));
    expect(bouts.length).toBeGreaterThan(0);
    expect(p.lieux.filter((l) => [ici.id, ...bouts].includes(l.id)).map((l) => [l.id, l.etiquette !== null]))
      .toEqual(p.lieux.filter((l) => [ici.id, ...bouts].includes(l.id)).map((l) => [l.id, true]));
  });

  it('l’emprise, aux proportions du cadre, contient chaque symbole et chaque nom montré', () => {
    const p = plan();
    const { symboles, textes } = boites(p);
    const e = { x: p.emprise.x * p.cadre.w, y: p.emprise.y * p.cadre.h, l: p.emprise.largeur * p.cadre.w, h: p.emprise.hauteur * p.cadre.h };
    expect(e.l / e.h).toBeCloseTo(p.cadre.w / p.cadre.h);
    expect([...symboles, ...textes.map((t) => t.b)].filter((b) => !contient(e, b))).toEqual([]);
  });
});
