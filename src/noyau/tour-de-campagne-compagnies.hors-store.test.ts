/** Les compagnies en chemin et leur fatigue de marche. MyEdO/game#5585, MyEdO/game#5803 */
import { describe, expect, it } from 'vitest';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { GUILDE, LIGUE } from '../engine/factionsDeTest.testkit';
import { etablissementDeTest } from '../engine/lieuDeTest.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { heros } from './herosDeRencontre.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { compagnieParId } from './compagnies';
import { dawnMinute, minutesUntilNext } from '../engine/clock';
import { nomDe } from '../engine/nom';
import { stacks } from '../engine/conditions';
import { encumbrancePenalties } from '../engine/encumbrance';
import { tenantDe } from '../engine/factions';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant } from '../engine/types';
import type { WorldMap } from './worldMap';
import { partieDeLaRencontre, rapportDeLaRencontre, type RapportDeRencontre } from './tourDeCampagne/rencontre';
import {
  COMBAT_DE_ROUTE,
  ENTREES,
  JEU,
  JEU_D_UN_JOUR,
  REGLAGE,
  faitsDuTour,
  jeu,
  jouerLesOps,
  ordonnerAuSiege,
  poser,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import { fluxDerive } from '../engine/dice';
import {
  lancerSur,
  RIVALE,
  rouvertAvec,
  avecLesMouvements,
  sachant,
  membre,
  ou,
  carteDuChemin,
  X,
  Y,
  P,
  Q,
  parXY,
  XY,
  refusAuSiege,
  fatigueDe,
  marcheDe,
  COCHE,
  aSous,
  duCamp,
  extenuePose,
  TEST_DE_MARCHE,
  marcheForceeDe,
  BATEAU,
  poserLaBibliothequeDuTour,
} from '../tourDeCampagneAuBanc.testkit';

poserLaBibliothequeDuTour();

/** La partie d'un jour `r`, chaque membre assez bon campeur pour que sa nuit dehors ne le fatigue pas. LDB 18 l.294 */
const campant = (r: PartieAuGroupe): PartieAuGroupe => rouvertAvec(r, sachant('survie-en-exterieur', undefined, 60), JEU_D_UN_JOUR);

describe('les compagnies en chemin (MyEdO/game#5585 ; plan § 3.13, § 3.14)', () => {
  it('deux compagnies hostiles en sens inverse se rencontrent sur la route à la minute où elles se croisent en marche réelle : 40 km à 4 et 2 km/h, 8 h par jour, tour de 480 min, croisement à la 400e minute du tour 1 (la lecture linéaire le mettrait au tour 3) ; le pas s’y arrête, la rencontre et son fait portent cette minute', () => {
    const o = lancerSur(carteDuChemin(40));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const tour = r.partie.etat().tourDeCampagne!;
      expect(tour.trajets, 'la marche lue au devis du départ, sa tranche de 8 h pas encore finie').toEqual({
        [a]: { route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 10, H: 8, arrivee: debut + 1440 + 120, aConfronterDepuis: debut, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: expect.any(Number) },
        [b]: { route: XY, mode: 'pied', depuis: { lieu: Y }, vers: { lieu: X }, depart: debut, heures: 20, H: 8, arrivee: debut + 2 * 1440 + 240, aConfronterDepuis: debut, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: expect.any(Number) },
      });
      expect(tour).toMatchObject({ numero: 1, rencontres: [{ route: XY, minute: debut + 400, camps: [[a], [b]] }] });
      expect(r.partie.etat().gameTime, 'le temps arrêté au croisement').toBe(debut + 400);
      expect(faitsDuTour(r).find((f) => f.genre === 'rencontre'), 'la rencontre désigne la route par ses deux lieux, à sa minute')
        .toEqual({ genre: 'rencontre', numero: 1, route: [{ id: X, nom: 'Lieu X' }, { id: Y, nom: 'Lieu Y' }], idDeRoute: XY, minute: debut + 400, camps: [[{ id: a, nom: 'Guilde' }], [{ id: b, nom: 'Ligue' }]] });
    } finally {
      r.partie.fermer();
    }
  });

  it('trois compagnies sur une route, deux de la guilde et une de la ligue en sens inverse, qui se croisent à la même minute : une rencontre, deux camps', () => {
    const o = lancerSur(carteDuChemin(8));
    const g1 = poser(o, 'Guilde 1', 'ga', X, GUILDE, false);
    const g2 = poser(o, 'Guilde 2', 'gb', X, GUILDE, false);
    const l = poser(o, 'Ligue', 'lc', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, gb: 4, lc: 4 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      for (const [id, vers] of [[g1, Y], [g2, Y], [l, X]] as const) expect(ordonnerAuSiege(r, id, parXY(vers)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ route: XY, minute: debut + 60, camps: [[g1, g2], [l]], fait: expect.any(Number) }]);
      expect([ou(r, g1), ou(r, g2), ou(r, l)], 'toutes en chemin à la minute du croisement').toEqual([null, null, null]);
    } finally {
      r.partie.fermer();
    }
  });

  it('le vaincu rebrousse chemin, sans prise : il arrive où ses heures marchées doublent, tous deux à confronter depuis la minute de la rencontre, et la collision de lieu le range avec sa faction postée là contre le vainqueur ; la graine de la rencontre de route lui est propre, et à sa minute', () => {
    const jeuCourt = jeu({ ...REGLAGE, duree: 100 });
    const o = lancerSur(carteDuChemin(8), jeuCourt);
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const posee = poser(o, 'Ligue postée', 'lc', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 }, {}, [], jeuCourt);
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const { graine, numero, rencontres } = r.partie.etat().tourDeCampagne!;
      expect(rencontres).toEqual([{ route: XY, minute: debut + 80, camps: [[a], [b]], fait: expect.any(Number) }]);
      const derivee = partieDeLaRencontre(snapshotSave(r.partie.etat(), '2026-12-03T00:00:00.000Z'));
      expect(derivee.tirage, 'la graine de la route, à la minute du croisement').toBe(fluxDerive(graine, numero, 'en-chemin', XY, debut + 80).graine());
      expect(derivee.tirage, 'distincte de celle d’un lieu de même id').not.toBe(fluxDerive(graine, numero, XY).graine());
      const tenants = [tenantDe(r.partie.etat(), { lieu: X }), tenantDe(r.partie.etat(), { lieu: Y })];
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      const tour = r.partie.etat().tourDeCampagne!;
      // Croisement à la 80e minute (2 h et 4 h de marche) : la Ligue a marché 4/3 h, elle arrive quand elle en a marché 8/3.
      expect(tour.trajets[b], 'le vaincu rebrousse chemin, à confronter depuis la rencontre').toEqual({ route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 4, H: 8, arrivee: debut + 160, aConfronterDepuis: debut + 80, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: expect.any(Number) });
      expect(tour.trajets[a], 'le vainqueur poursuit sa marche, à confronter depuis la rencontre').toEqual({ route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 2, H: 8, arrivee: debut + 120, aConfronterDepuis: debut + 80, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: expect.any(Number) });
      expect(tour.numero, 'le pas repris, le tour de 100 min est clos').toBe(2);
      expect([tenantDe(r.partie.etat(), { lieu: X }), tenantDe(r.partie.etat(), { lieu: Y })], 'aucune prise sur une route').toEqual(tenants);
      expect(faitsDuTour(r).filter((f) => f.genre === 'prise')).toEqual([]);
      expect(faitsDuTour(r).find((f) => f.genre === 'issue')).toEqual({ genre: 'issue', numero: 1, route: [{ id: X, nom: 'Lieu X' }, { id: Y, nom: 'Lieu Y' }], vainqueurs: [{ id: a, nom: 'Guilde' }], origine: expect.any(Number) });
      resoudreAuSiege(r);
      expect([ou(r, a), ou(r, b)], 'au tour suivant, le vainqueur à Y, contre la seule postée').toEqual([Y, null]);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: Y }, camps: [[a], [posee]], fait: expect.any(Number) }]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'impasse')))).issue).toBe('appliquee');
      expect([ou(r, a), ou(r, b)], 'le vaincu de la route rentré à Y').toEqual([Y, Y]);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: Y }, camps: [[a], [b, posee]], fait: expect.any(Number) }]);
    } finally {
      r.partie.fermer();
    }
  });

  it('le rapport d’une rencontre rend ses morts : le journal du tour dit chacun, après l’issue', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    try {
      ordonnerAuSiege(r, a, parXY(Y));
      ordonnerAuSiege(r, b, parXY(X));
      resoudreAuSiege(r);
      const rapport = rapportDeLaRencontre(r.partie.etat(), 'victoire');
      const tue = { ...rapport, compagnies: rapport.compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'lb' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })) };
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(tue)).issue).toBe('appliquee');
      const faits = faitsDuTour(r).filter((f) => f.genre === 'issue' || f.genre === 'mort');
      expect(faits.map((f) => f.genre)).toEqual(['issue', 'mort']);
      expect(faits[1]).toEqual({ genre: 'mort', numero: 1, compagnie: { id: b, nom: 'Ligue' }, heros: { id: 'lb', nom: nomDe(membre(r, 'lb')) } });
    } finally {
      r.partie.fermer();
    }
  });

  it('un croisement né d’une retraite se joue à sa minute, dans le même tour : 12 km, la guilde A à 4 km/h bat la ligue B à 2 km/h à la 120e minute ; B rebrousse et croise à la 160e la guilde C, partie de Y à 1 km/h ; B et C s’y rencontrent', () => {
    const o = lancerSur(carteDuChemin(12));
    const a = poser(o, 'Guilde A', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue B', 'lb', Y, LIGUE, false);
    const c = poser(o, 'Guilde C', 'gc', Y, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2, gc: 1 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      for (const [id, vers] of [[a, Y], [b, X], [c, X]] as const) expect(ordonnerAuSiege(r, id, parXY(vers)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ route: XY, minute: debut + 120, camps: [[a], [b]], fait: expect.any(Number) }]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne!.trajets[b], 'B rebrousse, à confronter depuis la 120e minute')
        .toEqual({ route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 6, H: 8, arrivee: debut + 240, aConfronterDepuis: debut + 120, tranchesJugees: 0, diseasesAtStart: [], faitDuDepart: expect.any(Number) });
      expect(r.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, rencontres: [{ route: XY, minute: debut + 160, camps: [[b], [c]] }] });
      expect(r.partie.etat().gameTime, 'le pas repris jusqu’au croisement').toBe(debut + 160);
      expect(ou(r, b), 'B se bat en chemin avant d’arriver').toBeNull();
    } finally {
      r.partie.fermer();
    }
  });

  it('deux compagnies hostiles parties du même lieu, l’une de son auberge, marchent dans le même sens : aucun croisement, elles arrivent et se rencontrent au lieu', () => {
    const auberge = etablissementDeTest('auberge-du-chemin');
    const carte = carteDuChemin(12);
    const o = lancerSur({ ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, services: [{ id: auberge, kind: { id: 'auberge' as never } }] } : p)) });
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: a }, vers: { lieu: { id: X }, etablissement: { id: auberge } } } as GameOp);
    const b = poser(o, 'Ligue', 'lb', X, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 4 });
    try {
      expect(compagnieParId(r.partie.etat(), a)?.position).toEqual({ lieu: X, etablissement: auberge });
      for (const id of [a, b]) expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: Y }, camps: [[a], [b]], fait: expect.any(Number) }]);
    } finally {
      r.partie.fermer();
    }
  });

  it('la rencontre de route se rend au pas, puis la clôture pose celle du lieu, dans `rencontres` comme au journal', () => {
    const o = lancerSur(carteDuChemin(40));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const g = poser(o, 'Guilde postée', 'gc', Y, GUILDE, false);
    const l = poser(o, 'Ligue postée', 'ld', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    try {
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      const { debut } = r.partie.etat().tourDeCampagne!;
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'au croisement, la seule rencontre de route').toEqual([{ route: XY, minute: debut + 400, camps: [[a], [b]], fait: expect.any(Number) }]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'impasse')))).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'à la clôture, celle du lieu').toEqual([{ lieu: { lieu: Y }, camps: [[g], [l]], fait: expect.any(Number) }]);
      expect(r.partie.etat().gameTime).toBe(debut + REGLAGE.duree);
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'rencontre' ? ['route' in f ? 'route' : 'lieu'] : []))).toEqual(['route', 'lieu']);
    } finally {
      r.partie.fermer();
    }
  });

  it('une compagnie se bat au lieu ennemi à la minute où elle y arrive, avant la fin du tour ; l’impasse ne se rejoue pas à la clôture, et un renfort qui arrive plus tard rouvre la rencontre à sa minute (MyEdO/game#6316)', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde A', 'ga', X, GUILDE, false);
    const g = poser(o, 'Guilde B', 'gb', X, GUILDE, false);
    const l = poser(o, 'Ligue postée', 'lc', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, gb: 2 });
    const impasse = () => expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'impasse')))).issue).toBe('appliquee');
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      for (const id of [a, g]) expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'le premier arrivé, seul').toEqual([{ lieu: { lieu: Y }, camps: [[a], [l]], fait: expect.any(Number) }]);
      expect(r.partie.etat().gameTime, 'le temps arrêté à son arrivée').toBe(debut + 120);
      const tirage = () => partieDeLaRencontre(snapshotSave(r.partie.etat(), '2026-12-29T00:00:00.000Z')).tirage;
      const premier = tirage();
      impasse();
      expect(tirage(), 'chacune à ses propres dés').not.toBe(premier);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'le renfort').toEqual([{ lieu: { lieu: Y }, camps: [[a, g], [l]], fait: expect.any(Number) }]);
      expect(r.partie.etat().gameTime).toBe(debut + 240);
      impasse();
      expect(r.partie.etat().tourDeCampagne, 'le tour clos sans troisième rencontre').toMatchObject({ numero: 2, debut: debut + REGLAGE.duree, rencontres: [] });
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'rencontre' ? [f.minute - debut] : [])), 'chacune datée de sa minute').toEqual([120, 240]);
    } finally {
      r.partie.fermer();
    }
  });

  it('à un lieu où deux ennemies en sont à l’impasse, une troisième, hostile aux deux, se bat à son arrivée contre chacune, à trois camps, et l’impasse à trois ne se rejoue pas (MyEdO/game#6316 ; MyEdO/game#5210)', () => {
    const o = lancerSur(carteDuChemin(8));
    const l = poser(o, 'Ligue postée', 'lc', Y, LIGUE, false);
    const g = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const t = poser(o, 'Rivale', 'rb', X, RIVALE, false);
    const r = avecLesMouvements(o, { ga: 4, rb: 2 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      for (const id of [g, t]) expect(ordonnerAuSiege(r, id, parXY(Y)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const jouees: unknown[] = [];
      while (r.partie.etat().tourDeCampagne!.rencontres.length) {
        const [attendue] = r.partie.etat().tourDeCampagne!.rencontres;
        jouees.push([r.partie.etat().gameTime - debut, 'camps' in attendue && attendue.camps.map((c) => [...c]).sort()]);
        expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'impasse')))).issue).toBe('appliquee');
      }
      expect(jouees).toEqual([[120, [[l], [g]].sort()], [240, [[l], [g], [t]].sort()]]);
    } finally {
      r.partie.fermer();
    }
  });

  it('deux croisements d’un tour à des minutes différentes font deux rencontres successives : 8 km, la guilde A à 4 km/h bat à la 60e minute la ligue B à 4 km/h, puis croise à la 80e la ligue C à 2 km/h ; vainqueur, A arrive à Y dans le tour', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde A', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue B', 'lb', Y, LIGUE, false);
    const c = poser(o, 'Ligue C', 'lc', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 4, lc: 2 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      for (const [id, vers] of [[a, Y], [b, X], [c, X]] as const) expect(ordonnerAuSiege(r, id, parXY(vers)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'la première').toEqual([{ route: XY, minute: debut + 60, camps: [[a], [b]], fait: expect.any(Number) }]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'victoire')))).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'la seconde, au pas repris').toEqual([{ route: XY, minute: debut + 80, camps: [[a], [c]], fait: expect.any(Number) }]);
      expect(r.partie.etat().gameTime).toBe(debut + 80);
      expect(ou(r, a), 'A en chemin au second croisement').toBeNull();
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'victoire')))).issue).toBe('appliquee');
      expect(ou(r, a), 'A arrivé à Y dans le tour').toBe(Y);
      expect(faitsDuTour(r).filter((f) => f.genre === 'arrivee' && f.compagnie.id === a).map((f) => f.numero), 'son arrivée, au tour 1').toEqual([1]);
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'rencontre' && 'route' in f ? [f.minute] : [])), 'deux rencontres de route datées').toEqual([debut + 60, debut + 80]);
    } finally {
      r.partie.fermer();
    }
  });

  it('un vaincu tout entier hors de combat qui rebrousse chemin et croise une compagnie hostile n’entre en aucune rencontre : le tour va à sa fin', () => {
    const o = lancerSur(carteDuChemin(12));
    const a = poser(o, 'Guilde A', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue B', 'lb', Y, LIGUE, false);
    const c = poser(o, 'Guilde C', 'gc', Y, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2, gc: 1 });
    try {
      for (const [id, vers] of [[a, Y], [b, X], [c, X]] as const) expect(ordonnerAuSiege(r, id, parXY(vers)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const rapport = sansJournal(rapportDeLaRencontre(r.partie.etat(), 'victoire'));
      const aTerre = (h: Combatant): Combatant => ({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] as never });
      const tombe = { ...rapport, compagnies: rapport.compagnies.map((x) => (x.id === b ? { ...x, reserve: x.reserve.map((m) => ({ ...m, heros: aTerre(m.heros) })) } : x)) };
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(tombe)).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne, 'aucune rencontre avec C : le tour clos').toMatchObject({ numero: 2, rencontres: [] });
      expect(faitsDuTour(r).filter((f) => f.genre === 'rencontre'), 'la seule rencontre du tour').toHaveLength(1);
    } finally {
      r.partie.fermer();
    }
  });

  it('un croisement à la minute exacte de la fin du tour se pose, se rend, puis le tour se clôt : 8 km, croisement à la 80e minute d’un tour de 80', () => {
    const jeuCourt = jeu({ ...REGLAGE, duree: 80 });
    const o = lancerSur(carteDuChemin(8), jeuCourt);
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 }, {}, [], jeuCourt);
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, rencontres: [{ route: XY, minute: debut + 80, camps: [[a], [b]] }] });
      expect(r.partie.etat().gameTime).toBe(debut + 80);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'impasse')))).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne, 'le tour clos').toMatchObject({ numero: 2, debut: debut + 80, rencontres: [] });
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'rencontre' || f.genre === 'issue' || f.genre === 'cloture' ? [f.genre] : []))).toEqual(['rencontre', 'issue', 'cloture']);
    } finally {
      r.partie.fermer();
    }
  });

  it('la save d’une rencontre en chemin se relit et se rouvre à l’identique ; elle refuse une route inconnue, une rencontre de route sans minute, un trajet qui arrive avant son départ, parti après le début du tour, à confronter d’avant son départ, ou hors des bouts de sa route', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 });
    let rouverte: PartieAuGroupe | null = null;
    try {
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const save = snapshotSave(r.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = save.data.tourDeCampagne!;
      expect(tour.rencontres).toEqual([{ route: XY, minute: tour.debut + 80, camps: [[a], [b]], fait: expect.any(Number) }]);
      const lire = (t: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: t } }), null);
      const lue = lire(tour);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU, () => {});
      expect(rouverte.partie.etat().tourDeCampagne).toEqual(r.partie.etat().tourDeCampagne);
      const trajet = tour.trajets[a]!;
      const avecLeTrajet = (change: Partial<typeof trajet>) => lire({ ...tour, trajets: { ...tour.trajets, [a]: { ...trajet, ...change } } });
      expect(lire({ ...tour, rencontres: [{ ...tour.rencontres[0], route: 'route-fantome' }] }), 'route inconnue').toBe('sceneInvalide');
      expect(lire({ ...tour, rencontres: [{ route: XY, camps: 'camps' in tour.rencontres[0] && tour.rencontres[0].camps, fait: tour.rencontres[0].fait }] }), 'rencontre de route sans sa minute').toBe('sceneInvalide');
      expect(avecLeTrajet({ arrivee: trajet.depart }), 'arrivée au départ').toBe('sceneInvalide');
      expect(avecLeTrajet({ depart: tour.debut + 1 }), 'parti après le début du tour').toBe('sceneInvalide');
      expect(avecLeTrajet({ aConfronterDepuis: trajet.depart - 1 }), 'à confronter d’avant son départ').toBe('sceneInvalide');
      expect(avecLeTrajet({ depuis: { lieu: Y } }), 'hors des bouts de sa route').toBe('sceneInvalide');
      expect(avecLeTrajet({ tranchesJugees: 0.5 }), 'un compte de tranches jugées non entier').toBe('sceneInvalide');
      const { tranchesJugees: _sansCompte, ...sansCompte } = trajet;
      expect(lire({ ...tour, trajets: { ...tour.trajets, [a]: sansCompte } }), 'sans compte de tranches jugées').toBe('sceneInvalide');
    } finally {
      r.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('la save refuse un ordre de marche à une allure au-delà du plafond de la carte de la save (MyEdO/game#5803)', () => {
    const o = lancerSur(carteDuChemin(8));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4 });
    try {
      expect(ordonnerAuSiege(r, a, parXY(Y, 10)).issue).toBe('appliquee');
      const save = snapshotSave(r.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = save.data.tourDeCampagne!;
      const avecLAllure = (heuresParJour: number) =>
        lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...tour, ordres: { ...tour.ordres, [a]: { ...tour.ordres[a], heuresParJour } } } } }), null);
      expect(typeof avecLAllure(10), 'au plafond de la carte').toBe('object');
      expect(avecLAllure(11), 'au-delà du plafond de la carte').toBe('sceneInvalide');
    } finally {
      r.partie.fermer();
    }
  });

  it('une compagnie de l’IA d’un lieu sans route à pied, dont le membre a augmenté Ramer, reçoit son ordre par la route du bateau, y passe contre travail et arrive (LDB 51 l.172)', () => {
    const carte: WorldMap = {
      id: 'carte-du-fleuve', label: 'Carte du fleuve',
      places: [
        { id: P, label: 'Lieu P', pos: { x: 0, y: 0 }, scene: { id: `scene-${P}` }, tenant: { faction: { id: GUILDE } } },
        { id: Q, label: 'Lieu Q', pos: { x: 10, y: 0 }, scene: { id: `scene-${Q}` } },
      ],
      routes: [{ id: 'route-pq', a: { id: P }, b: { id: Q }, km: 12, modes: [BATEAU], voie: { id: 'fluvial' }, sansCourant: true, provenances: { courant: { maison: 'Eau morte de fixture.' } }, ambush: COMBAT_DE_ROUTE }],
    };
    const o = lancerSur(carte);
    const c = poser(o, 'Guilde', 'ga', P, GUILDE);
    const r = rouvertAvec(o, sachant('ramer'));
    try {
      for (let i = 0; i < 10 && ou(r, c) !== Q; i++) resoudreAuSiege(r);
      expect(faitsDuTour(r).find((f) => f.genre === 'depart'), 'le départ de l’IA par le bateau').toMatchObject({ numero: 1, compagnie: { id: c }, vers: { id: Q }, mode: { id: BATEAU } });
      expect(ou(r, c), 'arrivée').toBe(Q);
    } finally {
      r.partie.fermer();
    }
  });
});

/** La chaîne X-Y de `carteDuChemin`, à la base de 6 h de route par jour et au plafond de 10 de marche forcée du jeu. */
const carteDeBase = (km: number): WorldMap => ({ ...carteDuChemin(km), params: { perilDie: 0 } });

/** Le rapport `rapport` d'une rencontre qui n'écrit rien au journal : `rapportDeLaRencontre` lit la partie du monde
 *  comme si elle était la dérivée, dont il recopierait le journal. */
const sansJournal = <R extends RapportDeRencontre>(rapport: R): R => ({ ...rapport, journal: [] });

/** Les Exténué que le camp de sa compagnie a posés au héros `h` dans la partie `o`, faits de l'échec au Test de
 *  Résistance du campement. */
const extenueDuCamp = (o: PartieAuGroupe, h: Combatant): number => {
  const { journal } = o.partie.etat();
  return journal.reduce((n, e, i) => n + (duCamp(journal, i) ? extenuePose(e, h) ?? 0 : 0), 0);
};

/** Les Exténué que la marche forcée a donnés, lus au jeton de son fait parmi `jetons` (`marcheForceeDe`). */
const extenueDeMarche = (jetons: readonly string[]): number => [1, 2].find((n) => jetons.includes(marcheForceeDe(n))) ?? 0;

/** La marche forcée jugée d'un héros : son Test, puis le fait de ses `gagnes` Exténué s'il l'a raté. */
const testDeMarche = (gagnes: number): string[] => [TEST_DE_MARCHE, ...(gagnes ? [marcheForceeDe(gagnes)] : [])];

/** Ce que la fatigue de marche doit au héros `h` avant la marche : sa Fatigue d'Encombrement, ses Exténué, s'il est
 *  Surchargé. */
const avantLaMarche = (h: Combatant) => ({ fatigue: encumbrancePenalties(h).travelFatigue, extenue: stacks(h, 'extenue'), surcharge: encumbrancePenalties(h).tier > 0 });

/** Les verbes de la suite confiée aux étapes de la cascade en cours de `o`. */
const suiteConfiee = (o: PartieAuGroupe): string[] =>
  o.partie.etat().pendingCascade?.participants.flatMap((p) => p.meta?.apresSuite ?? []).map((s) => s.verbe) ?? [];

/** Les verbes de la suite confiée aux séquences de `o`, celle du slot puis les parquées (`PendingCascade.apresSequence`). */
const suiteDesSequences = (o: PartieAuGroupe): string[] => {
  const s = o.partie.etat();
  return [...(s.pendingCascade ? [s.pendingCascade] : []), ...s.suspendedCascades].flatMap((c) => c.apresSequence ?? []).map((c) => c.verbe);
};

/** Un tour de 24 h d'un groupe vivant hors de la carte dont le `meneur` a bu (`effetDIvresseDeTest`), cadence `manuel`, lancé sur
 *  la scène de route ; les conquérants `ma`, nourris, en X ; un Test de Force programmé à `minutes` (`delayedEffect`),
 *  sinon aucun. MyEdO/game#5904 */
function tourDUnGroupeIvre(minutes: number | null): PartieAuGroupe {
  const carte = carteDeBase(40);
  const scenes = [...carte.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  const ivre = { ...heros('meneur', 40, []), activeEffects: [effetDIvresseDeTest(1)] };
  const o = ouvrirLeLancement({ ...ENTREES, cadence: 'manuel' }, JEU_D_UN_JOUR,
    () => lancementDuProjet({ scenes, worldMap: carte, narratif: emptyNarratif() }, [ivre], scenes[scenes.length - 1].id, null), () => {});
  poserSous(o, 'Conquérants', ['ma'], X, GUILDE, 'conquerants');
  const r = campant(avecLesMouvements(o, { ma: 4 }, { ma: 10 }, ['ma'], JEU_D_UN_JOUR));
  if (minutes !== null) {
    const issue = (desc: string) => ({ kind: 'effet', effet: { type: 'journal', desc } }) as const;
    const test = { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: issue('réussi'), echec: issue('raté') } as const;
    r.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: minutes, flow: test } } });
  }
  return r;
}

/** Vide la cascade de `o` étape par étape (`avanceEtapeCascade`), le tour tenu au premier tant qu'une séquence est
 *  ouverte, puis clos au second : rend les `kind` des étapes jouées. MyEdO/game#5904 */
function videEnTenantLeTour(o: PartieAuGroupe): string[] {
  const jouees: string[] = [];
  for (let i = 0; i < 20 && o.partie.etat().pendingCascade; i++) {
    expect(o.partie.etat().tourDeCampagne?.numero, 'le tour tenu sous une séquence ouverte').toBe(1);
    const p = o.partie.etat().pendingCascade!;
    const cur = p.participants[p.cursor];
    if (cur) jouees.push(cur.kind);
    avanceEtapeCascade(() => o.partie.etat());
    if (!o.partie.etat().pendingCascade) avecSesReprises(o, o.partie.reprendreLaCadence());
  }
  expect([o.partie.etat().pendingCascade, o.partie.etat().suspendedCascades], 'les séquences vidées').toEqual([null, []]);
  expect(o.partie.etat().tourDeCampagne?.numero, 'le tour clos une fois').toBe(2);
  return jouees;
}

/** Les issues du Test de Force de `tourDUnGroupeIvre` au journal de `o`. */
const issuesDuTest = (o: PartieAuGroupe): string[] =>
  o.partie.etat().journal.flatMap((e) => (e.sorte === 'narration' && (e.texte === 'réussi' || e.texte === 'raté') ? [e.texte] : []));

/** Un tour de 24 h dont le pas rencontre un Test (MyEdO/game#5803) : le groupe vivant hors de la carte, lancé sur la scène
 *  de route ; les conquérants `ma`, Encombré, frais et nourri, en X ; un Test de Force programmé à +2 h (`delayedEffect`) ;
 *  le tour résolu, suspendu au Test, la suite de son pas confiée. */
function tourSuspenduAuTest(): { r: PartieAuGroupe; c: string; fatigue: number } {
  const carte = carteDeBase(40);
  const scenes = [...carte.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, cadence: 'manuel' }, JEU_D_UN_JOUR,
    () => lancementDuProjet({ scenes, worldMap: carte, narratif: emptyNarratif() }, [heros('meneur', 40, [])], scenes[scenes.length - 1].id, null), () => {});
  const c = poserSous(o, 'Conquérants', ['ma'], X, GUILDE, 'conquerants');
  const r = campant(avecLesMouvements(o, { ma: 4 }, { ma: 10 }, ['ma'], JEU_D_UN_JOUR));
  try {
    const avant = avantLaMarche(membre(r, 'ma'));
    expect([avant.fatigue > 0, avant.extenue], 'Encombré, frais').toEqual([true, 0]);
    const issue = (desc: string) => ({ kind: 'effet', effet: { type: 'journal', desc } }) as const;
    const test = { kind: 'test', test: { characteristic: 'force', label: 'Force' }, reussite: issue('réussi'), echec: issue('raté') } as const;
    r.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'delayedEffect', afterMinutes: 120, flow: test } } });
    resoudreAuSiege(r);
    expect(r.partie.etat().tourDeCampagne, 'le tour suspendu au Test').toMatchObject({ numero: 1, trajets: { [c]: { tranchesJugees: 0 } } });
    expect(suiteConfiee(r), 'la suite du pas confiée au Test').toContain('reprendreLeTour');
    return { r, c, fatigue: avant.fatigue };
  } catch (e) {
    r.partie.fermer();
    throw e;
  }
}

/** Le tour de `tourSuspenduAuTest` repris dans `o`, son Test vidé : le tour clos, la tranche jugée une fois, sa
 *  Fatigue d'Encombrement `fatigue` au journal, la nuit tombée après elle. */
function reprisApresLeTest(o: PartieAuGroupe, c: string, fatigue: number): void {
  draineLeTour(o);
  expect(o.partie.etat().pendingCascade, 'le Test vidé').toBeFalsy();
  expect(o.partie.etat().tourDeCampagne, 'le tour clos').toMatchObject({ numero: 2, trajets: { [c]: { tranchesJugees: 1 } } });
  expect(marcheDe(o, membre(o, 'ma')), 'la tranche, jugée une fois').toEqual([fatigueDe(fatigue)]);
  expect(stacks(membre(o, 'ma'), 'extenue'), 'la nuit tombée après la fatigue l’annule').toBe(0);
}

describe('l’allure et la fatigue de marche des compagnies (MyEdO/game#5803 ; plan § 3.17)', () => {
  it('à 8 h par jour (profil de l’IA) sur une carte à 6 h de base, la première tranche de 40 km à pied donne à chaque membre la Fatigue d’Encombrement s’il est Encombré et un Test de marche forcée, une fois', () => {
    const o = lancerSur(carteDeBase(40));
    const c = poserSous(o, 'Marcheurs', ['ma', 'mb'], X, GUILDE, 'marcheurs');
    const r = avecLesMouvements(o, { ma: 4, mb: 4 }, { ma: 10 });
    try {
      const avant = { ma: avantLaMarche(membre(r, 'ma')), mb: avantLaMarche(membre(r, 'mb')) };
      expect([avant.ma.fatigue > 0, avant.mb.fatigue], 'ma est Encombré, mb ne l’est pas').toEqual([true, 0]);
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.H, 'l’allure du profil').toBe(8);
      for (const id of ['ma', 'mb'] as const) {
        const h = membre(r, id);
        const fatigue = avant[id].fatigue > 0 ? [fatigueDe(avant[id].fatigue)] : [];
        const gagnes = extenueDeMarche(marcheDe(r, h));
        expect([0, avant[id].surcharge ? 2 : 1], `${id} : Exténué de la marche forcée`).toContain(gagnes);
        expect(marcheDe(r, h), `${id} : sa fatigue, puis son Test`).toEqual([...fatigue, ...testDeMarche(gagnes)]);
        expect(stacks(h, 'extenue'), `${id} : la marche et le camp, rien d'autre`).toBe(avant[id].extenue + avant[id].fatigue + gagnes + extenueDuCamp(r, h));
      }
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.tranchesJugees, 'la tranche finie à la fin du tour, jugée').toBe(1);
      const marche = marcheDe(r, membre(r, 'mb'));
      resoudreAuSiege(r);
      expect(marcheDe(r, membre(r, 'mb')), 'la tranche n’est jugée qu’une fois').toEqual(marche);
    } finally {
      r.partie.fermer();
    }
  });

  it('cœur 5e : à 8 h par jour, la tranche donne la Fatigue d’Encombrement, sans Test de marche forcée, règle du seul LDB (LDB 51 l.195 ; CRB 085 l.51 ; #1816)', () => {
    const jeu5e: JeuOuvert = { ...JEU, composition: { regles: {}, coeur: '5e' } };
    const o = lancerSur(carteDeBase(40), jeu5e);
    const c = poserSous(o, 'Marcheurs', ['ma', 'mb'], X, GUILDE, 'marcheurs', o.partie.etat().catalogue);
    const r = avecLesMouvements(o, { ma: 4, mb: 4 }, { ma: 10 }, [], jeu5e);
    try {
      expect(coeurDeLaPartie(r.partie.etat().catalogue), 'rouverte au cœur 5e').toBe('5e');
      const avant = avantLaMarche(membre(r, 'ma'));
      expect(avant.fatigue, 'ma est Encombré').toBeGreaterThan(0);
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.H, 'l’allure du profil').toBe(8);
      expect(marcheDe(r, membre(r, 'ma'))).toEqual([fatigueDe(avant.fatigue)]);
      expect(marcheDe(r, membre(r, 'mb'))).toEqual([]);
    } finally {
      r.partie.fermer();
    }
  });

  it('à l’allure de base (profil sans allure), la tranche de 6 h donne la Fatigue d’Encombrement, sans Test', () => {
    const o = lancerSur(carteDeBase(40));
    const c = poserSous(o, 'Conquérants', ['ma', 'mb'], X, GUILDE, 'conquerants');
    const r = avecLesMouvements(o, { ma: 4, mb: 4 }, { ma: 10 });
    try {
      const avant = avantLaMarche(membre(r, 'ma'));
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.trajets[c]?.H).toBe(6);
      const ma = membre(r, 'ma');
      expect(marcheDe(r, ma)).toEqual([fatigueDe(avant.fatigue)]);
      expect(stacks(ma, 'extenue')).toBe(avant.extenue + avant.fatigue + extenueDuCamp(r, ma));
      expect(marcheDe(r, membre(r, 'mb'))).toEqual([]);
    } finally {
      r.partie.fermer();
    }
  });

  it('le vaincu qui rebrousse chemin est jugé à la fin de sa tranche, sur les heures qu’il a marchées : 18 km à 8 h par jour, croisement à la 3e heure, la retraite finie à la 6e heure, une tranche de 6 h, sans Test', () => {
    const o = lancerSur(carteDeBase(18));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 }, { lb: 10 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      const avant = avantLaMarche(membre(r, 'lb'));
      expect(avant.fatigue).toBeGreaterThan(0);
      expect(ordonnerAuSiege(r, a, parXY(Y, 8)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X, 8)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'la rencontre à la 3e heure').toMatchObject([{ route: XY, minute: debut + 180 }]);
      expect(marcheDe(r, membre(r, 'lb')), 'sa tranche n’est pas finie au croisement').toEqual([]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'victoire')))).issue).toBe('appliquee');
      expect(ou(r, b), 'arrivé à Y à la 6e heure, dans le tour').toBe(Y);
      expect(marcheDe(r, membre(r, 'lb')), 'ses 6 h marchées : la base atteinte, pas passée').toEqual([fatigueDe(avant.fatigue)]);
    } finally {
      r.partie.fermer();
    }
  });

  it('une tranche que seule la retraite du vaincu fait finir dans le tour se juge à sa fin, au pas repris : 20 km, la ligue à 2 km/h et 10 h par jour croise la guilde à la 200e minute, rebrousse et arrive à la 400e, 6 h 40 marchées', () => {
    const o = lancerSur(carteDeBase(20));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = avecLesMouvements(o, { ga: 4, lb: 2 }, { lb: 10 });
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      const avant = avantLaMarche(membre(r, 'lb'));
      expect(ordonnerAuSiege(r, a, parXY(Y, 8)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X, 10)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toMatchObject([{ route: XY, minute: debut + 200 }]);
      expect(marcheDe(r, membre(r, 'lb')), 'sa tranche de 10 h finit après le tour').toEqual([]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(ou(r, b), 'arrivé à Y à la 400e minute, dans le tour').toBe(Y);
      const lb = membre(r, 'lb');
      const gagnes = extenueDeMarche(marcheDe(r, lb));
      expect(marcheDe(r, lb), 'la base passée : la fatigue, puis le Test').toEqual([fatigueDe(avant.fatigue), ...testDeMarche(gagnes)]);
    } finally {
      r.partie.fermer();
    }
  });

  it('sous un tour de 24 h qui franchit une aube, la fatigue de la tranche tombe à sa fin, avant la nuit : le long repos d’un membre nourri l’annule', () => {
    const o = lancerSur(carteDeBase(40), JEU_D_UN_JOUR);
    const c = poserSous(o, 'Conquérants', ['ma'], X, GUILDE, 'conquerants');
    const r = campant(avecLesMouvements(o, { ma: 4 }, { ma: 10 }, ['ma'], JEU_D_UN_JOUR));
    try {
      const avant = avantLaMarche(membre(r, 'ma'));
      expect([avant.fatigue > 0, avant.extenue], 'Encombré, frais').toEqual([true, 0]);
      resoudreAuSiege(r);
      const ma = membre(r, 'ma');
      expect(r.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, trajets: { [c]: { H: 6, tranchesJugees: 1 } } });
      expect(marcheDe(r, ma), 'la tranche de 6 h, jugée une fois').toEqual([fatigueDe(avant.fatigue)]);
      expect(stacks(ma, 'extenue'), 'la nuit et le camp ne laissent rien de la marche').toBe(0);
    } finally {
      r.partie.fermer();
    }
  });

  it('sous un tour de 24 h ouvert à 22 h, la tranche que la retraite du vaincu fait finir avant l’aube se juge à sa fin, avant la nuit, qui l’annule au membre nourri : 18 km, la ligue à 2 km/h et 10 h par jour croise la guilde à la 3e heure, rebrousse et arrive à la 6e, l’aube à la 7e (LDB 61 l.48)', () => {
    const o = lancerSur(carteDeBase(18), jeu({ ...REGLAGE, duree: 14 * 60 }));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    resoudreAuSiege(o);
    const r = campant(avecLesMouvements(o, { ga: 4, lb: 2 }, { lb: 10 }, ['lb'], JEU_D_UN_JOUR));
    try {
      const { debut } = r.partie.etat().tourDeCampagne!;
      expect(minutesUntilNext(debut, dawnMinute()), 'l’aube à la 7e heure du tour').toBe(420);
      const avant = avantLaMarche(membre(r, 'lb'));
      expect([avant.fatigue > 0, avant.extenue], 'Encombré, frais').toEqual([true, 0]);
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X, 10)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres).toEqual([{ route: XY, minute: debut + 180, camps: [[a], [b]], fait: expect.any(Number) }]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'victoire')))).issue).toBe('appliquee');
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'le vaincu rentré trouve la guilde à Y').toEqual([{ lieu: { lieu: Y }, camps: [[a], [b]], fait: expect.any(Number) }]);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(r.partie.etat(), 'impasse')))).issue).toBe('appliquee');
      const lb = membre(r, 'lb');
      expect(marcheDe(r, lb), 'ses 6 h marchées, jugées une fois : la base atteinte, pas passée').toEqual([fatigueDe(avant.fatigue)]);
      expect(stacks(lb, 'extenue'), 'au matin, rien de la marche ne reste').toBe(extenueDuCamp(r, lb));
    } finally {
      r.partie.fermer();
    }
  });

  it('sous un tour de 24 h, un croisement à la minute où finit la tranche du vainqueur : la tranche se juge au pas, avant la pose de la rencontre ; une sauvegarde prise à la rencontre, rouverte, la rend sans rien rejuger, et la nuit tombe après la fatigue : 30 km, croisement à la 6e heure', () => {
    const o = lancerSur(carteDeBase(30), JEU_D_UN_JOUR);
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const b = poser(o, 'Ligue', 'lb', Y, LIGUE, false);
    const r = campant(avecLesMouvements(o, { ga: 4, lb: 2 }, { ga: 10 }, ['ga'], JEU_D_UN_JOUR));
    let rouverte: PartieAuGroupe | undefined;
    try {
      const avant = avantLaMarche(membre(r, 'ga'));
      expect([avant.fatigue > 0, avant.extenue], 'Encombré, frais').toEqual([true, 0]);
      expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
      expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
      const { debut } = r.partie.etat().tourDeCampagne!;
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, rencontres: [{ route: XY, minute: debut + 360, camps: [[a], [b]] }], trajets: { [a]: { tranchesJugees: 1 } } });
      const jugee = [fatigueDe(avant.fatigue)];
      expect(marcheDe(r, membre(r, 'ga')), 'jugée au pas de sa fin, avant la pose').toEqual(jugee);
      const lue = lireSave(JSON.stringify(snapshotSave(r.partie.etat(), '2026-12-04T00:00:00.000Z')), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU_D_UN_JOUR, () => {});
      expect(avecSesReprises(rouverte, rouverte.partie.rendreLaRencontre(sansJournal(rapportDeLaRencontre(rouverte.partie.etat(), 'victoire')))).issue).toBe('appliquee');
      expect(rouverte.partie.etat().tourDeCampagne!.numero, 'le pas repris jusqu’à la clôture').toBe(2);
      expect(marcheDe(rouverte, membre(rouverte, 'ga')), 'la tranche, jugée une fois').toEqual(jugee);
      expect(stacks(membre(rouverte, 'ga'), 'extenue'), 'la nuit tombée après la fatigue l’annule').toBe(0);
    } finally {
      r.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('sous un tour de 24 h, le groupe vivant hors de la carte, un Test programmé qui tombe pendant le pas suspend le tour ; le Test vidé, la tranche est jugée une fois, avant la nuit', () => {
    const { r, c, fatigue } = tourSuspenduAuTest();
    try {
      reprisApresLeTest(r, c, fatigue);
    } finally {
      r.partie.fermer();
    }
  });

  it('sous un tour de 24 h suspendu au Test d’un groupe hors de la carte, la sauvegarde prise pendant la suspension, rouverte et vidée, juge la tranche une fois, avant la nuit', () => {
    const { r, c, fatigue } = tourSuspenduAuTest();
    let rouverte: PartieAuGroupe | undefined;
    try {
      const lue = lireSave(JSON.stringify(snapshotSave(r.partie.etat(), '2026-12-04T00:00:00.000Z')), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU_D_UN_JOUR, () => {});
      expect(suiteConfiee(rouverte), 'la suite du pas, sauvegardée').toContain('reprendreLeTour');
      reprisApresLeTest(rouverte, c, fatigue);
    } finally {
      r.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('sous un tour de 24 h, le groupe ivre hors de la carte : le dessoûlage de l’entretien suspend le pas, la suite confiée à sa séquence ; le tour reste au premier tant qu’elle n’est pas vidée, puis se clôt (MyEdO/game#5904)', () => {
    const o = tourDUnGroupeIvre(null);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().pendingCascade?.purpose, 'le dessoûlage au slot').toBe('upkeep');
      expect(suiteDesSequences(o), 'la suite du pas confiée à la séquence').toEqual(['reprendreLeTour']);
      expect(videEnTenantLeTour(o), 'le bilan du jour, puis le dessoûlage').toEqual(['round', 'dessoulage']);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous un tour de 24 h, le groupe ivre hors de la carte, un Test programmé après l’aube : le Test puis le dessoûlage se jouent une fois chacun, le tour au premier jusqu’à leur vidange (MyEdO/game#5904)', () => {
    const o = tourDUnGroupeIvre(1300);
    try {
      resoudreAuSiege(o);
      expect(videEnTenantLeTour(o)).toEqual(['testDeScene', 'round', 'dessoulage']);
      expect(issuesDuTest(o), 'le Test, joué une fois').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous un tour de 24 h, le groupe ivre hors de la carte, un Test programmé avant l’aube : le Test puis le dessoûlage se jouent une fois chacun, le tour au premier jusqu’à leur vidange (MyEdO/game#5904)', () => {
    const o = tourDUnGroupeIvre(120);
    try {
      resoudreAuSiege(o);
      expect(videEnTenantLeTour(o)).toEqual(['testDeScene', 'round', 'dessoulage']);
      expect(issuesDuTest(o), 'le Test, joué une fois').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous un tour de 24 h suspendu au dessoûlage du groupe ivre, la sauvegarde prise pendant la suspension, rouverte et vidée, clôt le tour une fois (MyEdO/game#5904)', () => {
    const o = tourDUnGroupeIvre(null);
    let rouverte: PartieAuGroupe | undefined;
    try {
      resoudreAuSiege(o);
      const lue = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-06T00:00:00.000Z')), null);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU_D_UN_JOUR, () => {});
      expect(suiteDesSequences(rouverte), 'la suite du pas, sauvegardée avec sa séquence').toEqual(['reprendreLeTour']);
      expect(videEnTenantLeTour(rouverte)).toEqual(['round', 'dessoulage']);
    } finally {
      o.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’allure d’un ordre est un entier de 1 au plafond de marche forcée de la carte : 11 h refusées sous 10, 8 h admises et portées par le trajet', () => {
    const o = lancerSur(carteDeBase(40));
    const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = avecLesMouvements(o, { ga: 4 });
    try {
      for (const heuresParJour of [11, 0, 7.5]) {
        expect(refusAuSiege(r, 'ordonner', [a, parXY(Y, heuresParJour)]), `${heuresParJour} h`).toEqual({ motif: 'allureRefusee', heures: heuresParJour, max: 10 });
      }
      expect(ordonnerAuSiege(r, a, parXY(Y, 8)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.trajets[a]?.H).toBe(8);
    } finally {
      r.partie.fermer();
    }
  });

  it('en véhicule sur une route qui offre aussi la marche, l’allure de l’ordre est ignorée : à la cadence du véhicule, la Fatigue d’Encombrement sans Test de marche forcée (plan § 3.18, I2 ; LDB 61 l.48 ; MyEdO/game#6409)', () => {
    const carte: WorldMap = { ...carteDuChemin(120), params: {}, routes: carteDuChemin(120).routes.map((r) => ({ ...r, modes: ['pied', COCHE] })) };
    const o = lancerSur(carte);
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = rouvertAvec(avecLesMouvements(o, {}, { ga: 10 }), aSous(1000));
    try {
      const avant = avantLaMarche(membre(r, 'ga'));
      expect(avant.fatigue).toBeGreaterThan(0);
      expect(ordonnerAuSiege(r, c, parXY(Y, 8, COCHE)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.trajets[c], 'la cadence du véhicule, la base de la carte').toMatchObject({ mode: COCHE, H: 6 });
      expect(marcheDe(r, membre(r, 'ga')), 'la Fatigue d’Encombrement, sans Test de marche forcée').toEqual([fatigueDe(avant.fatigue)]);
      expect(stacks(membre(r, 'ga'), 'extenue')).toBe(avant.extenue + avant.fatigue + extenueDuCamp(r, membre(r, 'ga')));
    } finally {
      r.partie.fermer();
    }
  });
});
