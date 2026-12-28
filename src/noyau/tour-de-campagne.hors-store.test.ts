/**
 * LE TOUR DE CAMPAGNE À ZÉRO SIÈGE (MyEdO/game#5753, #5695, #5585 ; plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3) :
 * une partie d'un jeu qui déclare un réglage s'ouvre au tour 1 ; trois compagnies de l'IA de deux factions hostiles donnent
 * leurs ordres (`conquerir`), partent, arrivent ; la ligue seule prend sans combat le lieu qu'elle doit conquérir, puis
 * rencontre la guilde au second tour, révélé en attente ; le siège de l'hôte ordonne une compagnie non pilotée, jamais une
 * pilotée ; la sauvegarde du tour révélé se rouvre à l'identique ; la même graine rejoue les mêmes ordres. Une partie neuve
 * pose les compagnies de départ de sa carte ; le temps ne passe qu'au tour (plan § 3.12). Deux compagnies hostiles qui se
 * croisent sur une route s'y rencontrent à la minute du croisement selon la marche réelle, une rencontre par route et
 * par croisement ; le vaincu rebrousse chemin, sans prise ; une compagnie sans route à pied marche par la barge (plan § 3.13, § 3.14). Le
 * groupe en scène attend l'écran de son lieu pour résoudre le tour, part par son ordre et arrive à l'écran de son lieu
 * (MyEdO/game#5221, plan du lot B). Un fait du tour à antécédent certain le désigne par le rang de son entrée
 * (`FaitDuTour.origine`), qui résout dans l'archive des faits du tour (`EtatDeJeu.faitsDuTour`) hors de la fenêtre du
 * journal, après une sauvegarde rouverte et après `lancerLaScene` (MyEdO/game#7008).
 *
 * Carte et scènes CONSTRUITES ; factions de fixture posées par la bibliothèque de l'hôte (`factionsDeTest.testkit.ts`), la
 * guilde hostile à la ligue. Compagnies posées et ralliées par les ops du monde d'un Flow de scène (plan § 3.2), ou
 * déclarées compagnies de départ de la carte (plan § 3.12).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { coeurDeLaPartie } from '../data/schemas/catalogue/catalogue';
import { ouvrirAuGroupe, ouvrirLeLancement, rouvrirLaSauvegarde, ErreurDeGeste, type JeuOuvert, type PartieAuGroupe, type PartieOuverte } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { effetDIvresseDeTest } from '../engine/ivresseDeTest.testkit';
import { jouerLeTourDeCampagne } from '../hote/tour';
import { auSiege } from '../hote/geste.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { BELLIGERANTE, factionDeTest, FACTIONS_DES_CRANS, GUILDE, JALOUSE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe } from '../data/schemas/catalogue/catalogue';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { buildScene } from './mapSpec';
import { lancementDuProjet } from './lancementDeScenario';
import { flowFromEffects } from './monde/flow';
import { engage } from './creation/engagement.testkit';
import { heros } from './herosDeRencontre.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { lireSave, snapshotSave } from './persistance/save';
import { jeuBranche } from './branchement';
import { compagnieParId, effectifDeLaCompagnie, herosPlaces, positionDuGroupe, reserveDuHeros } from './compagnies';
import { placesOffertes } from './creation/engagement';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { devisDeTrajet } from './travelFlow';
import { redigerLEntree } from '../hote/journal';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { dawnMinute, dayIndex, joursParSemaine, minutesParSemaine, minutesUntilNext, MINUTES_PER_DAY } from '../engine/clock';
import type { DureeEnJours } from '../data/schemas/grammaire/valeurs/durees';
import { semaineCourante } from '../engine/gages';
import { coutDUnJour } from '../engine/trainDeVie';
import { sansLeSou } from './travailDesCompagnies';
import { nomDe } from '../engine/nom';
import { stacks } from '../engine/conditions';
import { encumbrancePenalties } from '../engine/encumbrance';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { gesteDeLaisserPasserLeTemps } from './horloge';
import { tenantDe } from '../engine/factions';
import { aiDriven, intentAllowedFor, ownsLocal } from './netOwnership';
import { fermerLeSiege, jetSurfaced, nomDuSiege, seatOwns, siegeDe, siegeDuCombattant } from './sieges';
import { initialNet } from './etat';
import { actorIn } from './monde/combatants';
import { t } from '../i18n';
import { fixtureText } from '../i18n/fixtureText';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Combatant, SkillInstance } from '../engine/types';
import { skillCharacteristicById } from '../engine/character';
import type { EntreeDuJournal, FaitDuTour, RaisonDuRefus } from '../engine/journal';
import { faitsDe } from '../engine/faits';
import { profilDeVoyageDeLaRoute, saisonDeLaRoute, type CompagnieDeDepart, type WorldMap } from './worldMap';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import type { Scene } from './monde/scene';
import { departVers } from './tourDeCampagne/gestes';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { ordresDuSiege, siegesEnAttente } from './tourDeCampagne/sieges';
import { partieDeLaRencontre, plateauDeLaRencontre, rapportDeLaRencontre, refusDuReglageDuTour, type RapportDeRencontre } from './tourDeCampagne/rencontre';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { rencontresDuMonde } from './tourDeCampagne/croisements';
import { type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne/etat';
import {
  A,
  B,
  C,
  COMBAT_DE_ROUTE,
  CONQUERANTS,
  D,
  E,
  ENTREES,
  REGLES,
  JEU,
  JEU_D_UN_JOUR,
  LIEUX,
  REGLAGE,
  RECRUTEURS,
  carte,
  enVilleSur,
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
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import { humanizeRefus } from './codex/refus';

const VIDE = catalogueDeTest({});
/** La chaîne de `carte`, ses compagnies de départ déclarées sous le profil `profil` : deux de la guilde en B, une de la
 *  ligue en E. */
const carteDeDepart = (profil = 'conquerants'): WorldMap => {
  const depart = (label: string, faction: string): CompagnieDeDepart => ({ label, profil, faction: { id: faction as never } });
  const compagnies: Partial<Record<string, CompagnieDeDepart[]>> = { [B]: [depart('Guilde 1', GUILDE), depart('Guilde 2', GUILDE)], [E]: [depart('Ligue 1', LIGUE)] };
  return { ...carte(), places: carte().places.map((p) => (compagnies[p.id] ? { ...p, compagnies: compagnies[p.id] } : p)) };
};

/** Une faction alliée de la ligue, et une sans relation, la neutre. MyEdO/game#5958 */
const ALLIEE = factionDeTest('alliee-de-fixture');
const NEUTRE = factionDeTest('neutre-de-fixture');
/** Une faction hostile à la guilde et à la ligue. MyEdO/game#6081 */
const RIVALE = factionDeTest('rivale-de-fixture');
/** Une faction alliée de la seule alliée, et une alliée de la ligue et de la rivale. MyEdO/game#7129 */
const ARRIERE = factionDeTest('arriere-alliee-de-fixture');
const AMBIGUE = factionDeTest('ambigue-de-fixture');
const FACTIONS = [
  ...LIVRE_DES_FACTIONS['factions.json'],
  { type: 'factions', id: RIVALE, label: 'La rivale', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: GUILDE }, attitude: 'hostile' }, { faction: { id: LIGUE }, attitude: 'hostile' }] },
  { type: 'factions', id: ALLIEE, label: 'L’alliée', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: LIGUE }, attitude: 'allie' }] },
  { type: 'factions', id: NEUTRE, label: 'La neutre', source: { book: 'livre-de-base', page: 1 } },
  { type: 'factions', id: ARRIERE, label: 'L’arrière-alliée', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: ALLIEE }, attitude: 'allie' }] },
  { type: 'factions', id: AMBIGUE, label: 'L’ambiguë', source: { book: 'livre-de-base', page: 1 }, relations: [{ faction: { id: LIGUE }, attitude: 'allie' }, { faction: { id: RIVALE }, attitude: 'allie' }] },
  ...FACTIONS_DES_CRANS,
] as const;


/** Les véhicules à passage de la fixture (MyEdO/game#5894) : le bateau fluvial, à voile (Spécialisation chaland) et à
 *  avirons, deux classes et une coque ; le coche et le carrosse, routiers au même Déplacement, le carrosse plus cher. */
const BATEAU = idDeFixtureSousCatalogue('vehicle', 'bateau-de-fixture', undefined, VIDE);
const COCHE = idDeFixtureSousCatalogue('vehicle', 'coche-de-fixture', undefined, VIDE);
const CARROSSE = idDeFixtureSousCatalogue('vehicle', 'carrosse-de-fixture', undefined, VIDE);
/** La bête de selle de la fixture et son profil de monture (EDOC 07 l.17-96), M 7. */
const DESTRIER = idDeFixtureSousCatalogue('creature', 'destrier-de-fixture', undefined, VIDE);
const SOURCE_DE_FIXTURE = { book: 'livre-de-base', page: 306 } as const;
const routier = (id: string, label: string, brassPerKm: number) =>
  ({ id, type: 'vehicles', label, source: SOURCE_DE_FIXTURE, voies: [{ voie: { id: 'terrestre' } }], travel: { movement: 6, classes: [{ id: `place-de-${id}`, label: 'Place', brassPerKm }] } });
const VEHICULES = [
  {
    id: BATEAU, type: 'vehicles', label: 'Bateau de fixture', source: SOURCE_DE_FIXTURE,
    travel: { movement: 8, classes: [{ id: 'cabine-de-fixture', label: 'Cabine', brassPerKm: 5 }, { id: 'pont-de-fixture', label: 'Pont', brassPerKm: 2 }] },
    hull: { char: { endurance: 45, B: 60 }, bodyShape: 'vehicule', footprint: 2 }, voies: [{ voie: { id: 'fluvial' }, m: 8 }],
    manoeuvre: 0, ship: { crew: 4, longueurM: 20 }, propulsions: [{ propulsion: { id: 'voile' }, m: 3, crew: 3, spec: 'chaland' }, { propulsion: { id: 'avirons' }, m: 3, crew: 4 }],
  },
  routier(COCHE, 'Coche de fixture', 1),
  routier(CARROSSE, 'Carrosse de fixture', 3),
];
const CREATURES = [{
  id: DESTRIER, type: 'creatures', label: 'Destrier de fixture', source: SOURCE_DE_FIXTURE,
  char: { M: 7, 'capacite-de-combat': 25, 'capacite-de-tir': null, force: 30, endurance: 45, initiative: 20, agilite: 30, dexterite: null, intelligence: 10, 'force-mentale': 10, sociabilite: 20, B: 24 },
  traits: [{ id: 'dresse-monture' }, { id: 'taille', arg: 'grande' }], optionals: [], skills: [], talents: [], trappings: [], spells: [],
}];
const MONTURES = [{ id: 'destrier-de-fixture', type: 'montures', label: 'Destrier de fixture', creatureIds: [DESTRIER], m: 7, e: 45, trot: true, encPortee: 20, source: SOURCE_DE_FIXTURE }];

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  const plus = (fichier: 'vehicles.json' | 'creatures.json' | 'montures.json', ajouts: readonly unknown[]) => [...BIBLIOTHEQUE[fichier] as readonly unknown[], ...ajouts];
  remplacerLaBibliotheque({
    ...BIBLIOTHEQUE, 'factions.json': FACTIONS, 'vehicles.json': plus('vehicles.json', VEHICULES), 'creatures.json': plus('creatures.json', CREATURES),
    'montures.json': plus('montures.json', MONTURES),
  } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

/** La partie du tour lancée sur la carte, le groupe vide : G1 (guilde) en B, G2 (guilde) en A, L1 (ligue) en E, de l'IA ;
 *  H, sans faction ni pilote, en D. */
function partieDuTour(graine: number = ENTREES.graine, party: Combatant[] = []) {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  const o = ouvrirLeLancement({ ...ENTREES, graine }, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const g1 = poser(o, 'Guilde 1', 'g1', B, GUILDE);
  const g2 = poser(o, 'Guilde 2', 'g2', A, GUILDE);
  const l1 = poser(o, 'Ligue 1', 'l1', E, LIGUE);
  const h = poser(o, 'Errants', 'h1', D, null, false);
  return { o, g1, g2, l1, h };
}

const ou = (o: PartieAuGroupe, id: string) => compagnieParId(o.partie.etat(), id)?.position?.lieu ?? null;
const marche = (route: number, vers: string): OrdreDeCampagne => ({ verbe: 'deplacer', route: `route-${route}`, vers: { lieu: vers as never }, mode: 'pied' });
/** Le refus que le siège de l'hôte reçoit du verbe `type`, dit à l'écran (`refuserGeste`), le tour et le journal
 *  inchangés ; `null` : le verbe ne refuse rien. */
function refusAuSiege(o: PartieAuGroupe, type: string, args: unknown[] = []): RaisonDuRefus | null {
  const avant = o.partie.etat();
  avecSesReprises(o, auSiege(o, type, args));
  const apres = o.partie.etat();
  if (apres.refus === avant.refus) return null;
  expect(apres.tourDeCampagne, `${type} refusé change le tour`).toBe(avant.tourDeCampagne);
  expect(apres.lignesAuJournal, `${type} refusé écrit au journal`).toBe(avant.lignesAuJournal);
  return apres.refus!.raison;
}

describe('le tour de campagne à zéro siège (MyEdO/game#5753, #5695)', () => {
  it('deux tours : l’IA ordonne, ses compagnies partent et arrivent, le siège de l’hôte ordonne la compagnie non pilotée ; la ligue seule prend E sans combat au premier, le second révèle sa rencontre avec la guilde en D, que nul ne prend', () => {
    const { o, g1, g2, l1, h } = partieDuTour();
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 1 : l'hôte fait marcher H de D sur C.
      expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
      resoudreAuSiege(o);
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 1').toEqual([C, B, E, C]);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'la ligue, seule en E, le prend').toEqual({ faction: { id: LIGUE } });
      expect(tenantDe(o.partie.etat(), { lieu: C }), 'C, où les Errants sans faction côtoient la guilde, reste à la guilde').toEqual({ faction: { id: GUILDE } });
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, ordres: {}, trajets: {}, rencontres: [] });
      // Tour 2 : H tient ; la ligue marche sur D, que la guilde atteint.
      expect(ordonnerAuSiege(o, h, { verbe: 'tenir' }).issue).toBe('appliquee');
      resoudreAuSiege(o);
      expect([ou(o, g1), ou(o, g2), ou(o, l1), ou(o, h)], 'tour 2').toEqual([D, C, D, C]);
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 2, rencontres: [{ lieu: { lieu: D }, camps: [[g1], [l1]] }] });
      expect(tenantDe(o.partie.etat(), { lieu: D }), 'D, que deux factions se disputent, ne se prend pas sans combat').toEqual({ faction: { id: GUILDE } });
      const faits = faitsDuTour(o);
      expect(faits.filter((f) => f.genre === 'ordre').map((f) => [f.numero, f.compagnie.id, f.genre === 'ordre' ? f.vers?.id ?? null : undefined]), 'les ordres révélés').toEqual([
        [1, g1, C], [1, g2, B], [1, l1, null], [1, h, C],
        [2, g1, D], [2, g2, C], [2, l1, D], [2, h, null],
      ]);
      expect(faits.map((f) => f.genre).filter((g) => g === 'rencontre' || g === 'cloture' || g === 'prise')).toEqual(['prise', 'cloture', 'rencontre']);
      expect(faits.find((f) => f.genre === 'prise'), 'la prise de E').toMatchObject({ numero: 1, lieu: { id: E }, tenant: { id: LIGUE } });
      expect(refusAuSiege(o, 'resoudreLeTour'), 'le tour révélé attend ses rencontres').toEqual({ motif: 'tourRevele' });
    } finally {
      o.partie.fermer();
    }
  });

  it('un siège qui ordonne une compagnie de l’IA est refusé, l’état inchangé', () => {
    const { o, g1 } = partieDuTour();
    try {
      const avant = o.partie.etat().tourDeCampagne;
      expect(intentAllowedFor(o.partie.etat(), o.partie.etat().net.mySeat, 'ordonner', [g1, { verbe: 'tenir' }])).toBe(false);
      expect(ordonnerAuSiege(o, g1, { verbe: 'tenir' }).issue).toBe('refusee');
      expect(o.partie.etat().tourDeCampagne).toBe(avant);
    } finally {
      o.partie.fermer();
    }
  });

  it('la sauvegarde du tour révélé se rouvre à l’identique, et la même graine rejoue les mêmes ordres', () => {
    const jouer = (graine: number) => {
      const { o } = partieDuTour(graine);
      for (let i = 0; i < 2; i++) resoudreAuSiege(o);
      return o;
    };
    const o = jouer(ENTREES.graine);
    const autre = jouer(ENTREES.graine);
    try {
      expect(faitsDuTour(autre)).toEqual(faitsDuTour(o));
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      const rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      try {
        const { tourDeCampagne, compagnies } = rouverte.partie.etat();
        expect([tourDeCampagne, compagnies]).toEqual([o.partie.etat().tourDeCampagne, o.partie.etat().compagnies]);
      } finally {
        rouverte.partie.fermer();
      }
    } finally {
      o.partie.fermer();
      autre.partie.fermer();
    }
  });

  it('une save dont le tour nomme une compagnie absente est refusée', () => {
    const { o } = partieDuTour();
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const tour = { ...save.data.tourDeCampagne!, ordres: { fantome: { verbe: 'tenir' } } };
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: tour } }), null)).toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('`resoudreLeTour` est refusé sans tour déclaré ; `partirEnVoyage` est refusé sous tour', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const sansTour = ouvrirLeLancement(ENTREES, jeu(null), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      expect(sansTour.partie.etat().tourDeCampagne).toBeNull();
      expect(refusAuSiege(sansTour, 'resoudreLeTour')).toEqual({ motif: 'aucunTour' });
    } finally {
      sansTour.partie.fermer();
    }
    const { o } = partieDuTour(ENTREES.graine, [heros('meneur', 40, [])]);
    try {
      expect(refusAuSiege(o, 'partirEnVoyage', ['route-0', 'pied'])).toEqual({ motif: 'deplacementParOrdre' });
    } finally {
      o.partie.fermer();
    }
  });

  it('le groupe en scène : l’ordre se donne, `resoudreLeTour` est refusé ; à l’écran de son lieu, le tour se résout ; le groupe part par son ordre, l’écran du lieu fermé et hors scène, et arrive, l’écran du lieu ouvert (MyEdO/game#5221, plan du lot B § « Rencontre du groupe (G3) », test 7)', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const longue: WorldMap = { ...carte(), routes: carte().routes.map((r) => (r.id === 'route-0' ? { ...r, km: 80 } : r)) };
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: longue, narratif: emptyNarratif() }, [heros('meneur', 40, [])], scenes[0].id, null), () => {});
    try {
      const groupe = o.partie.etat().compagnieDuGroupe;
      expect([ou(o, groupe), o.partie.etat().scene?.id, o.partie.etat().lieuOuvert], 'en scène à A').toEqual([A, `scene-${A}`, false]);
      expect(ordonnerAuSiege(o, groupe, marche(0, B)).issue, 'l’ordre se donne en scène').toBe('appliquee');
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'groupeEnScene' });
      o.partie.etat().ouvrirLeLieu();
      expect(refusAuSiege(o, 'resoudreLeTour'), 'à l’écran du lieu').toBeNull();
      const parti = o.partie.etat();
      expect([parti.tourDeCampagne!.numero, ou(o, groupe), parti.lieuOuvert, parti.enSceneDepuis], 'parti : en route, l’écran du lieu fermé, hors scène').toEqual([2, null, false, null]);
      for (let tour = 0; tour < 10 && ou(o, groupe) === null; tour++) {
        draineLeTour(o);
        expect(refusAuSiege(o, 'ordonner', [groupe, marche(0, B)]), 'en route, aucun ordre ne se donne').toEqual({ motif: 'compagnieEnRoute', compagnie: compagnieParId(o.partie.etat(), groupe)!.label });
        expect(refusAuSiege(o, 'resoudreLeTour'), 'en route, le tour se résout').toBeNull();
      }
      expect([ou(o, groupe), o.partie.etat().lieuOuvert], 'arrivé en B, l’écran du lieu ouvert').toEqual([B, true]);
    } finally {
      o.partie.fermer();
    }
  });

  it('`resoudreLeTour` est refusé quand le trajet ordonné par un siège est refusé, en nommant la compagnie et le refus du trajet : sans membre debout, ce motif (MyEdO/game#6081)', () => {
    const { o, h } = partieDuTour();
    expect(ordonnerAuSiege(o, h, marche(2, C)).issue).toBe('appliquee');
    const r = inconscients(o, ['h1']);
    try {
      const sansMembreDebout = { motif: 'ordreRefuse', compagnie: 'Errants', raison: { motif: 'sansMembreDebout' } };
      expect(refusAuSiege(r, 'resoudreLeTour'), 'son seul membre inconscient').toEqual(sansMembreDebout);
      r.partie.etat().renvoyerLeHeros('h1');
      expect(refusAuSiege(r, 'resoudreLeTour'), 'son seul membre renvoyé').toEqual(sansMembreDebout);
    } finally {
      r.partie.fermer();
    }
  });

  it('l’ouverture et le lancement d’un projet refusent un réglage d’une durée nulle, dont la scène d’un lieu ne porte pas la rencontre, ou dont une route n’a pas de combat, ou un combat à scène absente ou sans sa rencontre (MyEdO/game#6082)', () => {
    const ouvrir = (reglage: ReglageDuTour, scenes: Scene[], carteDuTour = carte()) => ouvrirAuGroupe(ENTREES, jeu(reglage), () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDuTour, screen: 'campaign',
    });
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const avecLeCombat = (ambush?: NonNullable<WorldMap['routes'][number]['ambush']>): WorldMap =>
      ({ ...carte(), routes: carte().routes.map((r) => (r.id === 'route-1' ? { ...r, ambush } : r)) });
    expect(() => ouvrir({ ...REGLAGE, duree: 0 }, scenes)).toThrow(ErreurDeGeste);
    expect(() => ouvrir(REGLAGE, scenes.map((s, i) => (i === 2 ? sceneDu(C, false) : s)))).toThrow(t('refus.sceneSansRencontre', { lieu: 'Lieu 2', scene: `scene-${C}`, rencontre: REGLAGE.rencontre }));
    expect(() => ouvrir(REGLAGE, scenes, avecLeCombat())).toThrow(t('refus.routeSansPlateau', { route: 'route-1' }));
    expect(() => ouvrir(REGLAGE, scenes, avecLeCombat({ scene: { id: 'scene-absente' }, encounter: 'rencontre' }))).toThrow(t('refus.plateauDeRouteAbsent', { route: 'route-1', scene: 'scene-absente' }));
    expect(() => ouvrir(REGLAGE, scenes, avecLeCombat({ scene: { id: 'scene-route' }, encounter: 'embuscade' }))).toThrow(t('refus.routeSansRencontre', { route: 'route-1', scene: 'scene-route', rencontre: 'embuscade' }));
    const lancer = (reglage: ReglageDuTour, carteDuTour = carte()) => ouvrirLeLancement(ENTREES, jeu(reglage), () => lancementDuProjet({ scenes, worldMap: carteDuTour, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    expect(() => lancer(REGLAGE, avecLeCombat()), 'jugé sur la carte et les scènes du projet lancé').toThrow(JSON.stringify({ motif: 'routeSansPlateau', route: 'route-1' }));
    expect(jeuBranche(), 'la partie refusée au lancement est fermée').toBeNull();
    const o = ouvrir(REGLAGE, scenes);
    try {
      expect(o.partie.etat().tourDeCampagne).toMatchObject({ numero: 1, ordres: {}, trajets: {}, rencontres: [] });
    } finally {
      o.partie.fermer();
    }
  });
  it('une compagnie sans membre vivant ne prend pas le lieu où elle se tient seule', () => {
    const { o: posee } = partieDuTour();
    const o = rouverteChangee(posee, (data) => ({
      ...data, compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => (m.heros.id === 'l1' ? { ...m, heros: { ...m.heros, dead: true } } : m)) })),
    }), JEU);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'E reste sans tenant').toBeNull();
      expect(faitsDuTour(o).filter((f) => f.genre === 'prise')).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('deux compagnies de factions non hostiles au même lieu libre ne le prennent pas et ne le gardent pas pour but `conquerir` (MyEdO/game#7014)', () => {
    const scenes = [sceneDu(E)];
    const isole: WorldMap = { ...carte(), places: carte().places.filter((p) => p.id === E), routes: [] };
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: isole, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      const ligue = poser(o, 'Ligue 1', 'l1', E, LIGUE);
      const alliee = poser(o, 'Alliée 1', 'a1', E, ALLIEE);
      expect([ordreDeLIA(o.partie.etat(), ligue).motif, ordreDeLIA(o.partie.etat(), alliee).motif], 'aucun but `conquerir` sur E').toEqual([undefined, undefined]);
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
      expect(tenantDe(o.partie.etat(), { lieu: E }), 'E reste sans tenant').toBeNull();
      expect(faitsDuTour(o).filter((f) => f.genre === 'prise')).toEqual([]);
    } finally {
      o.partie.fermer();
    }
  });

  it('un membre Inconscient et Hémorragique, sans Destin, meurt au temps du tour ; le journal du tour dit sa mort, une fois, à sa cause (LDB 16 l.105 ; LDB 18 l.34 ; MyEdO/game#7129)', () => {
    const { o: posee } = partieDuTour();
    const o = rouvertAvec(posee, (h) => (h.id === 'h1' ? { ...h, fate: 0, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }, { id: 'hemorragique', value: 3 }] as never } : h));
    try {
      const errants = garanti(o.partie.etat().compagnies.find((c) => c.label === 'Errants'), 'Errants', 'compagnie');
      resoudreAuSiege(o);
      const h1 = membre(o, 'h1');
      expect(h1.dead, 'mort au temps du tour').toBe(true);
      expect(faitsDuTour(o).filter((f) => f.genre === 'mort')).toEqual([{ genre: 'mort', numero: 1, compagnie: { id: errants.id, nom: 'Errants' }, heros: { id: 'h1', nom: nomDe(h1) }, cause: 'hemorragie' }]);
      resoudreAuSiege(o);
      expect(faitsDuTour(o).filter((f) => f.genre === 'mort'), 'un mort ne se redit pas au tour suivant').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('`laisserPasserLeTemps` est refusé sous un tour déclaré, son offre comprise, l’horloge inchangée', () => {
    const { o } = partieDuTour();
    try {
      const avant = o.partie.etat().gameTime;
      expect(gesteDeLaisserPasserLeTemps(o.partie.etat(), 60).refus).toEqual({ motif: 'tempsParLeTour' });
      expect(refusAuSiege(o, 'laisserPasserLeTemps', [60])).toEqual({ motif: 'tempsParLeTour' });
      expect(o.partie.etat().gameTime).toBe(avant);
    } finally {
      o.partie.fermer();
    }
  });

  it('Conscience professionnelle allumée, chaque recrue de départ tire la sienne, le chef et la créature exceptés, et l’effectif est complet (AA 09 l.450-471)', () => {
    const recrue = CONQUERANTS.recrues[0];
    const bande = { ...CONQUERANTS, effectif: 12, recrues: [...Array.from({ length: 11 }, () => recrue), { fiche: { ref: 'gor' as never } }] };
    const o = lancerSur(carteDeDepart('bande'), jeuAuxProfils({ bande }), { 'conscience-professionnelle': true });
    try {
      const s = o.partie.etat();
      const bandes = s.compagnies.filter((c) => c.pilotage).map(({ id }) => effectifDeLaCompagnie(s, id));
      expect(bandes.map((b) => b.length)).toEqual([12, 12, 12]);
      for (const [chef, ...suite] of bandes) {
        expect(chef.conscience).toBeUndefined();
        expect(suite.map((h) => [h.career !== undefined, h.conscience !== undefined])).toEqual(suite.map((h) => [h.career !== undefined, h.career !== undefined]));
      }
    } finally {
      o.partie.fermer();
    }
  });

  it('une partie neuve pose les compagnies de départ de sa carte, posées, ralliées, pilotées et nées à leur effectif, aux mêmes ids et aux mêmes recrues à même graine ; une save rouverte ne les recrée pas', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const lancer = () => ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carteDeDepart('recruteurs'), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    const ouvrir = () => ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDeDepart('recruteurs'), screen: 'campaign',
    });
    const departs = (o: PartieAuGroupe) => {
      const s = o.partie.etat();
      return s.compagnies.filter((c) => c.id !== s.compagnieDuGroupe).map(({ id, label, position, faction, pilotage }) => ({
        label, position, faction, profil: pilotage?.profil, membres: effectifDeLaCompagnie(s, id).filter((h) => !h.dead).map((h) => h.career),
      }));
    };
    const attendues = [
      { label: 'Guilde 1', position: { lieu: B }, faction: GUILDE, profil: 'recruteurs', membres: ['soldat', 'chasseur'] },
      { label: 'Guilde 2', position: { lieu: B }, faction: GUILDE, profil: 'recruteurs', membres: ['soldat', 'chasseur'] },
      { label: 'Ligue 1', position: { lieu: E }, faction: LIGUE, profil: 'recruteurs', membres: ['soldat', 'chasseur'] },
    ];
    const [o, autre, parLaCarte] = [lancer(), lancer(), ouvrir()];
    let rouverte: ReturnType<typeof rouvrirLaSauvegarde> | null = null;
    try {
      expect(departs(o), 'au lancement du projet').toEqual(attendues);
      expect(departs(parLaCarte), 'à l’ouverture sur la carte').toEqual(attendues);
      expect(autre.partie.etat().compagnies, 'les mêmes ids et les mêmes recrues à même graine').toEqual(o.partie.etat().compagnies);
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      expect(rouverte.partie.etat().compagnies, 'la save rouverte garde ses compagnies, sans les recréer').toEqual(o.partie.etat().compagnies);
    } finally {
      for (const p of [o, autre, parLaCarte]) p.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’ouverture sur une carte qui déclare un départ y pose le groupe, et une recrue y reçoit les places de son lieu ; le lancement qui suit ne double aucune compagnie ; la sauvegarde rouverte ne re-pose rien (MyEdO/game#7148)', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const worldMap = { ...carteDeDepart('recruteurs'), depart: { id: B } };
    const o = ouvrirAuGroupe(ENTREES, { ...JEU }, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap, screen: 'campaign',
    });
    let rouverte: ReturnType<typeof rouvrirLaSauvegarde> | null = null;
    try {
      const posees = o.partie.etat().compagnies.map((c) => c.id);
      expect(positionDuGroupe(o.partie.etat()), 'le groupe ouvert au lieu de départ').toEqual({ lieu: B });
      o.partie.etat().recruterLeHeros(engage('recrue'));
      auSiege(o, 'mettreEnReserve', ['recrue']);
      const aB = o.partie.etat().compagnies.filter((c) => c.id !== o.partie.etat().compagnieDuGroupe && c.position?.lieu === B).map((c) => c.id);
      expect(placesOffertes(o.partie.etat()).map((p) => p.engagement.args), 'la recrue reçoit les places des compagnies du départ')
        .toEqual(aB.map((c) => ['recrue', c, { aGages: true }]));
      o.partie.lancer(lancementDuProjet({ scenes, worldMap, narratif: emptyNarratif() }, [], scenes[0].id, { id: 'tour' }));
      expect(o.partie.etat().compagnies.map((c) => c.id), 'le lancement ne re-pose aucune compagnie').toEqual(posees);
      expect(positionDuGroupe(o.partie.etat()), 'le lancement pose le groupe au lieu de sa scène d’entrée').toEqual({ lieu: A });
      const save = lireSave(JSON.stringify(snapshotSave(o.partie.etat(), '2026-12-17T00:00:00.000Z')), null);
      if (typeof save === 'string') throw new Error(`save refusée : ${save}`);
      rouverte = rouvrirLaSauvegarde(save, JEU, () => {});
      expect(rouverte.partie.etat().compagnies, 'la save rouverte garde ses compagnies et la position du groupe').toEqual(o.partie.etat().compagnies);
    } finally {
      o.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('l’ouverture refuse une compagnie de départ d’un profil que le jeu ne déclare pas, en nommant le lieu et le profil', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const refus = { lieu: 'Lieu 1', compagnie: 'Guilde 1', profil: 'inconnu' };
    expect(() => ouvrirAuGroupe(ENTREES, JEU, () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carteDeDepart('inconnu'), screen: 'campaign',
    })).toThrow(t('refus.departProfilInconnu', refus));
    expect(jeuBranche(), 'la partie refusée à l’ouverture est fermée').toBeNull();
    expect(() => ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carteDeDepart('inconnu'), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {})).toThrow(JSON.stringify({ motif: 'departProfilInconnu', ...refus }));
    expect(jeuBranche(), 'la partie refusée au lancement est fermée').toBeNull();
  });

  it('une scène dont un déclencheur met une compagnie en route (`deplacerCompagnie` vers `null`) se lance', () => {
    const sortie = [{ id: 'sortie', rect: { x: 5, y: 5, w: 1, h: 1 }, once: true, flow: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'deplacerCompagnie', vers: null }] } } }] as Parameters<typeof buildScene>[0]['triggers'];
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l, true, l === A ? sortie : []));
    const o = ouvrirLeLancement(ENTREES, JEU, () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    try {
      expect(o.lancement.issue).toBe('appliquee');
    } finally {
      o.partie.fermer();
    }
  });
});

const [X, Y, P, Q] = ['x', 'y', 'p', 'q'].map((id) => lieuDeTest(`chemin-${id}`));
const XY = 'route-xy';

/** X, tenu par la guilde, et Y, tenu par la ligue, reliés par la route `XY` de `km` km à pied ; 8 h de route par jour. */
const carteDuChemin = (km: number): WorldMap => ({
  id: 'carte-du-chemin', label: 'Carte du chemin', params: { hoursPerDay: 8 },
  places: [
    { id: X, label: 'Lieu X', pos: { x: 0, y: 0 }, scene: { id: `scene-${X}` }, tenant: { faction: { id: GUILDE } } },
    { id: Y, label: 'Lieu Y', pos: { x: 10, y: 0 }, scene: { id: `scene-${Y}` }, tenant: { faction: { id: LIGUE } } },
  ],
  routes: [{ id: XY, a: { id: X }, b: { id: Y }, km, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
});

/** La partie lancée sur la carte `carte`, le groupe vide, sous les règles maison `regles`. */
const lancerSur = (carte: WorldMap, jeuOuvert: JeuOuvert = JEU, regles: Record<string, unknown> = {}) => {
  const scenes = [...carte.places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement({ ...ENTREES, regles: { ...REGLES, ...regles } } as typeof ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: carte, narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
};

describe('la route fermée d’un voisin (MyEdO/game#7888)', () => {
  it('fermée ou ouverte, elle demande les mêmes jours', () => {
    const chemin = carteDuChemin(150);
    const [ouverte, fermee] = [{}, { when: { kind: 'flag' as const, expr: 'libre' }, refus: { texte: fixtureText('Un garde barre la piste.') } }].map((porte) => {
      const o = lancerSur({ ...chemin, routes: chemin.routes.map((r) => ({ ...r, ...porte })) });
      try {
        o.partie.etat().recruterLeHeros(engage('h'));
        return garanti(departVers(o.partie.etat(), Y), Y, 'départ');
      } finally {
        o.partie.fermer();
      }
    });
    expect(ouverte.jours).toBeGreaterThan(1);
    expect([fermee.jours, fermee.prix, fermee.refus === null]).toEqual([ouverte.jours, ouverte.prix, false]);
  });

  it('le départ se montre avec ce qui la ferme, et l’ordre de la prendre reçoit le même refus ; ouverte, elle se prend', () => {
    const chemin = carteDuChemin(6);
    const o = lancerSur({ ...chemin, routes: chemin.routes.map((r) => ({ ...r, when: { kind: 'flag', expr: 'libre' }, refus: { texte: fixtureText('Un garde barre la piste.') } })) });
    try {
      o.partie.etat().recruterLeHeros(engage('h'));
      const s = () => o.partie.etat();
      const depart = garanti(departVers(s(), Y), Y, 'départ');
      expect([humanizeRefus(depart.refus), depart.par]).toEqual(['Un garde barre la piste.', Y]);
      expect(refusDOrdonner(s(), s().compagnieDuGroupe, parXY(Y))).toEqual(depart.refus);
      o.partie.jouerLeFlowDeScene({ flow: flowFromEffects([{ type: 'setFlag', flag: 'libre' }]) });
      expect(departVers(s(), Y)).toMatchObject({ refus: null, par: Y });
    } finally {
      o.partie.fermer();
    }
  });
});

/** La partie `o` du jeu `jeuOuvert` rouverte par sa sauvegarde, le Mouvement de chaque membre nommé par `mouvements`
 *  posé, un lest de l'Encombrement que nomme `lests` porté par chaque membre qu'il nomme, et trois rations sans
 *  Encombrement à chaque membre de `nourris` ; `o` fermée. */
function avecLesMouvements(o: Pick<PartieAuGroupe, 'partie'>, mouvements: Record<string, number>, lests: Record<string, number> = {}, nourris: readonly string[] = [], jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  const rations = (h: Combatant) => (nourris.includes(h.id) ? [1, 2, 3].map((i) => ({ ...itemFromTrappingById('ration', idsDeTest)!, uid: `ration-${i}`, enc: 0 })) : []);
  const lester = (h: Combatant): Combatant => ({ ...h, items: [...h.items ?? [], ...(h.id in lests ? [{ uid: 'lest', label: 'lest', kind: 'misc' as const, qualities: [], enc: lests[h.id], equipped: false }] : []), ...rations(h)] });
  return rouvertAvec(o, (h) => lester(h.id in mouvements ? { ...h, movement: mouvements[h.id] } : h), jeuOuvert);
}

/** La partie `o` du jeu `jeuOuvert`, lancée ou rouverte, rouverte par sa sauvegarde, chaque membre de compagnie changé par
 *  `changer` ; `o` fermée. */
function rouvertAvec(o: Pick<PartieAuGroupe, 'partie'>, changer: (h: Combatant) => Combatant, jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  return rouverteChangee(o, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: changer(m.heros) })) })) }), jeuOuvert);
}

/** La partie d'un jour `r`, chaque membre assez bon campeur pour que sa nuit dehors ne le fatigue pas. LDB 18 l.296 */
const campant = (r: PartieAuGroupe): PartieAuGroupe => rouvertAvec(r, sachant('survie-en-exterieur', undefined, 60), JEU_D_UN_JOUR);

/** L'ordre de voyager par `XY` vers `vers` au mode `mode`, à l'allure `heuresParJour` si elle est donnée. */
const parXY = (vers: string, heuresParJour?: number, mode = 'pied'): OrdreDeCampagne =>
  ({ verbe: 'deplacer', route: XY, vers: { lieu: vers as never }, mode, ...(heuresParJour === undefined ? {} : { heuresParJour }) });

/** Le membre `h`, la Compétence `competence` (Spécialisation `spec`) augmentée de `avances`. */
const sachant = (competence: string, spec?: string, avances = 5) => (h: Combatant): Combatant =>
  ({ ...h, skills: [...h.skills.filter((x) => x.id !== competence), { id: competence, spec, characteristic: skillCharacteristicById(competence), advances: avances } as SkillInstance] });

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
        [a]: { route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 10, H: 8, arrivee: debut + 1440 + 120, aConfronterDepuis: debut, tranchesJugees: 0, faitDuDepart: expect.any(Number) },
        [b]: { route: XY, mode: 'pied', depuis: { lieu: Y }, vers: { lieu: X }, depart: debut, heures: 20, H: 8, arrivee: debut + 2 * 1440 + 240, aConfronterDepuis: debut, tranchesJugees: 0, faitDuDepart: expect.any(Number) },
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
      expect(tour.trajets[b], 'le vaincu rebrousse chemin, à confronter depuis la rencontre').toEqual({ route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 4, H: 8, arrivee: debut + 160, aConfronterDepuis: debut + 80, tranchesJugees: 0, faitDuDepart: expect.any(Number) });
      expect(tour.trajets[a], 'le vainqueur poursuit sa marche, à confronter depuis la rencontre').toEqual({ route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 2, H: 8, arrivee: debut + 120, aConfronterDepuis: debut + 80, tranchesJugees: 0, faitDuDepart: expect.any(Number) });
      expect(tour.numero, 'le pas repris, le tour de 100 min est clos').toBe(2);
      expect([tenantDe(r.partie.etat(), { lieu: X }), tenantDe(r.partie.etat(), { lieu: Y })], 'aucune prise sur une route').toEqual(tenants);
      expect(faitsDuTour(r).filter((f) => f.genre === 'prise')).toEqual([]);
      expect(faitsDuTour(r).find((f) => f.genre === 'issue')).toEqual({ genre: 'issue', numero: 1, route: [{ id: X, nom: 'Lieu X' }, { id: Y, nom: 'Lieu Y' }], vainqueurs: [{ id: a, nom: 'Guilde' }], origine: expect.any(Number) });
      resoudreAuSiege(r);
      expect([ou(r, a), ou(r, b)], 'au tour suivant, tous deux à Y').toEqual([Y, Y]);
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
        .toEqual({ route: XY, mode: 'pied', depuis: { lieu: X }, vers: { lieu: Y }, depart: debut, heures: 6, H: 8, arrivee: debut + 240, aConfronterDepuis: debut + 120, tranchesJugees: 0, faitDuDepart: expect.any(Number) });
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
      routes: [{ id: 'route-pq', a: { id: P }, b: { id: Q }, km: 12, modes: [BATEAU], voie: { id: 'fluvial' }, ambush: COMBAT_DE_ROUTE }],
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
const carteDeBase = (km: number): WorldMap => ({ ...carteDuChemin(km), params: {} });

/** Le rapport `rapport` d'une rencontre qui n'écrit rien au journal : `rapportDeLaRencontre` lit la partie du monde
 *  comme si elle était la dérivée, dont il recopierait le journal. */
const sansJournal = <R extends RapportDeRencontre>(rapport: R): R => ({ ...rapport, journal: [] });
/** Un fait d'Exténué posé au héros `h`, ou à quiconque sans `h` : sa valeur, sinon `null`. */
const extenuePose = (e: EntreeDuJournal, h?: Combatant): number | null =>
  (e.sorte === 'fait' && e.fait.genre === 'etat' && (!h || e.fait.cible === h.id) && e.fait.id === 'extenue' ? e.fait.valeur : null);
/** Le jet `e` est-il un Test de marche forcée ? */
const testDeMarcheForcee = (e: EntreeDuJournal | undefined): e is Extract<EntreeDuJournal, { sorte: 'jet' }> =>
  e?.sorte === 'jet' && 'precision' in e.camp.sujet && e.camp.sujet.precision?.libelle === t('step.marcheForcee');
/** Le fait d'Exténué `i` de `journal` découle-t-il d'un Test de marche forcée ? Les faits de la marche suivent la série
 *  des Tests de la compagnie. */
const deLaMarche = (journal: readonly EntreeDuJournal[], i: number): boolean => {
  let k = i - 1;
  while (k >= 0 && extenuePose(journal[k]!) !== null) k--;
  return testDeMarcheForcee(journal[k]);
};
/** Le fait d'Exténué `i` de `journal` découle-t-il du Test de Résistance du campement ? Il suit son jet. */
const duCamp = (journal: readonly EntreeDuJournal[], i: number): boolean => journal[i - 1]?.sorte === 'jet' && !deLaMarche(journal, i);
/** Le jeton de la Fatigue d'Encombrement de `n` Exténué, dans `marcheDe`. */
const fatigueDe = (n: number): string => `fatigue +${n}`;
/** Le jeton du Test de marche forcée, dans `marcheDe`. */
const TEST_DE_MARCHE = 'test de marche';
/** Le jeton des `n` Exténué de l'échec au Test de marche forcée, dans `marcheDe`. */
const marcheForceeDe = (n: number): string => `marche +${n}`;
/** La marche du héros `h` au journal de `o`, dans l'ordre : sa Fatigue d'Encombrement, fait d'État (`fatigueDe`), son
 *  Test de marche forcée (`TEST_DE_MARCHE`) et le fait d'État de son échec (`marcheForceeDe`), sans le camp de sa
 *  compagnie (plan § 3.17, « Le camp ») ni les Exténué que la nuit lui retire. */
const marcheDe = (o: PartieAuGroupe, h: Combatant): string[] => {
  const { journal } = o.partie.etat();
  return journal.flatMap((e, i) => {
    const n = extenuePose(e, h);
    if (n !== null) return n < 0 || duCamp(journal, i) ? [] : [deLaMarche(journal, i) ? marcheForceeDe(n) : fatigueDe(n)];
    return testDeMarcheForcee(e) && e.camp.nom === nomDe(h) ? [TEST_DE_MARCHE] : [];
  });
};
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
/** Le membre `id` de la partie `o`. */
const membre = (o: PartieAuGroupe, id: string): Combatant => garanti(herosPlaces(o.partie.etat()).find((h) => h.id === id), id, 'membre');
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
      expect(videEnTenantLeTour(o), 'le dessoûlage').toEqual(['dessoulage']);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous un tour de 24 h, le groupe ivre hors de la carte, un Test programmé après l’aube : le Test puis le dessoûlage se jouent une fois chacun, le tour au premier jusqu’à leur vidange (MyEdO/game#5904)', () => {
    const o = tourDUnGroupeIvre(1300);
    try {
      resoudreAuSiege(o);
      expect(videEnTenantLeTour(o)).toEqual(['testDeScene', 'dessoulage']);
      expect(issuesDuTest(o), 'le Test, joué une fois').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous un tour de 24 h, le groupe ivre hors de la carte, un Test programmé avant l’aube : le Test puis le dessoûlage se jouent une fois chacun, le tour au premier jusqu’à leur vidange (MyEdO/game#5904)', () => {
    const o = tourDUnGroupeIvre(120);
    try {
      resoudreAuSiege(o);
      expect(videEnTenantLeTour(o)).toEqual(['testDeScene', 'dessoulage']);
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
      expect(videEnTenantLeTour(rouverte)).toEqual(['dessoulage']);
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

  it('en véhicule sur une route qui offre aussi la marche, aucune fatigue de marche : l’allure de l’ordre est ignorée, le trajet va à la cadence du véhicule (plan § 3.18, I2)', () => {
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
      expect(marcheDe(r, membre(r, 'ga')), 'ni Fatigue d’Encombrement ni Test de marche forcée').toEqual([]);
      expect(stacks(membre(r, 'ga'), 'extenue')).toBe(avant.extenue + extenueDuCamp(r, membre(r, 'ga')));
    } finally {
      r.partie.fermer();
    }
  });
});

/** L'auberge payante des compagnies : la salle commune à 8 sous de cuivre, la chambre plus chère, le repas à 3.
 *  LDB 66 l.12-16 */
const AUBERGE_PAYANTE = etablissementDeTest('auberge-payante');
const SOURCE_DES_PRIX = { book: 'livre-de-base', page: 302 } as const;
const couchageAPrix = (id: 'commune' | 'chambre' | 'repas', brass: number) => ({ id, price: { gold: 0, silver: 0, brass }, source: SOURCE_DES_PRIX });
/** La chaîne X-Y de `carteDuChemin` (12 km), l'auberge payante au lieu `ou`, la compagnie de départ de la guilde en X
 *  sous les conquérants si `depart`. */
const carteAAuberge = (ou: string, depart: boolean): WorldMap => {
  const auberge = { id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('chambre', 20), couchageAPrix('commune', 8), couchageAPrix('repas', 3)] } };
  const compagnies: CompagnieDeDepart[] = [{ label: 'Guilde', profil: 'conquerants', faction: { id: GUILDE as never } }];
  return { ...carteDuChemin(12), places: carteDuChemin(12).places.map((p) => ({ ...p, ...(p.id === ou ? { services: [auberge] } : {}), ...(depart && p.id === X ? { compagnies } : {}) })) };
};
/** La carte `carte`, chacune de ses routes au fil d'un fleuve, en bateau de fixture seulement. */
const enBarge = (carte: WorldMap): WorldMap => ({ ...carte, routes: carte.routes.map((r) => ({ ...r, modes: [BATEAU], voie: { id: 'fluvial' } })) });
/** Chaque membre au Mouvement 4, à `brass` sous de cuivre en bourse. */
const aSous = (brass: number) => (h: Combatant): Combatant => withBourseMoney({ ...h, movement: 4 }, { gold: 0, silver: 0, brass }, idsDeTest);
/** Le logement du membre `id` de la partie `o`, et sa bourse en sous de cuivre. */
const logementDe = (o: PartieAuGroupe, id: string) => {
  const { membre } = garanti(reserveDuHeros(o.partie.etat(), id), id, 'membre');
  return { lieu: membre.lieu?.noeud ?? null, bourse: toBrass(bourseOf(membre.heros)) };
};
/** Le premier membre de la compagnie `c` de la partie `o`. */
const premierMembre = (o: PartieAuGroupe, c: string): string => effectifDeLaCompagnie(o.partie.etat(), c)[0].id;

describe('la compagnie pilotée loge où elle s’arrête (MyEdO/game#5906, LDB 66 l.12-16)', () => {
  it('posée à un lieu à auberge, elle y loge ; partie, elle n’y paie aucune nuit ; arrivée à un lieu sans hébergement, elle n’est pas logée et rien n’est débité', () => {
    const o = lancerSur(carteAAuberge(X, true), JEU_D_UN_JOUR);
    const c = garanti(o.partie.etat().compagnies.find((x) => x.label === 'Guilde'), 'Guilde', 'compagnie de départ').id;
    const m = premierMembre(o, c);
    expect(reserveDuHeros(o.partie.etat(), m)?.membre.lieu?.noeud, 'logé à la pose').toEqual({ lieu: X, etablissement: AUBERGE_PAYANTE });
    const r = rouvertAvec(o, aSous(100), JEU_D_UN_JOUR);
    try {
      resoudreAuSiege(r);
      expect(ou(r, c), 'arrivée en Y').toBe(Y);
      expect(logementDe(r, m), 'aucune nuit payée au lieu quitté ni à Y').toEqual({ lieu: null, bourse: 100 });
      resoudreAuSiege(r);
      expect(logementDe(r, m), 'Y sans hébergement : aucun débit').toEqual({ lieu: null, bourse: 100 });
    } finally {
      r.partie.fermer();
    }
  });

  // LDB 51 l.178 : en bateau, le passage de 12 km au pont, 2 sous de cuivre par km.
  it.each([['à pied', (carte: WorldMap) => carte, 0], ['en bateau', enBarge, 12 * 2]] as const)('arrivée %s à un lieu à auberge, elle y loge dès la minute de son arrivée : la nuit qui suit y est payée et dormie, et tenant, elle y reste (MyEdO/game#6083)', (_, route, passage) => {
    const o = lancerSur(route(carteAAuberge(Y, false)), JEU_D_UN_JOUR);
    const c = poser(o, 'Guilde', 'ga', X, GUILDE);
    const r = rouvertAvec(o, aSous(100), JEU_D_UN_JOUR);
    try {
      resoudreAuSiege(r);
      expect(ou(r, c), 'arrivée en Y').toBe(Y);
      expect(logementDe(r, 'ga'), 'logé à l’arrivée, la salle commune et le repas de sa première nuit payés').toEqual({ lieu: { lieu: Y, etablissement: AUBERGE_PAYANTE }, bourse: 100 - passage - 8 - 3 });
      resoudreAuSiege(r);
      expect(faitsDuTour(r).filter((f) => f.genre === 'ordre' && f.numero === 2), 'elle tient').toMatchObject([{ vers: null }]);
      expect(logementDe(r, 'ga'), 'la nuit suivante payée, toujours logée').toEqual({ lieu: { lieu: Y, etablissement: AUBERGE_PAYANTE }, bourse: 100 - passage - 2 * (8 + 3) });
    } finally {
      r.partie.fermer();
    }
  });
});

/** La carte de `carteAAuberge`, l'auberge payante en X, agglomération (`taille` 2), la compagnie de départ de la guilde en X
 *  si `depart`. */
const carteDuTravail = (depart: boolean): WorldMap => {
  const carte = carteAAuberge(X, depart);
  return { ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, taille: 2 } : p)) };
};
/** La carte de `carteAAuberge`, l'auberge payante en Y, X agglomération (`taille` 2) sans établissement, la compagnie de
 *  départ de la guilde en X. */
const carteSansAuberge = (): WorldMap => {
  const carte = carteAAuberge(Y, true);
  return { ...carte, places: carte.places.map((p) => (p.id === X ? { ...p, taille: 2 } : p)) };
};
/** La note d'un jour à l'auberge payante : la salle commune et le repas. LDB 66 l.12-16 */
const NOTE_DU_JOUR = 8 + 3;
/** Le jour de jeu de la partie `o`. */
const jourDe = (o: PartieAuGroupe): number => dayIndex(o.partie.etat().gameTime);
/** Les sous de cuivre crédités au membre `id` par les faits d'argent du journal de `o`. */
const revenusAuJournal = (o: PartieAuGroupe, id: string): number[] =>
  o.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === id && e.source?.libelle !== t('pf.richesseDeDepart') ? [e.fait.valeur] : []));

/** Le jeu `j` dont les conquérants n'ont aucun `ordres` : l'IA les tient, sans cible. */
const sansCible = (j: JeuOuvert): JeuOuvert => {
  const { ordres: _ordres, ...sedentaires } = CONQUERANTS;
  return { ...j, profilsDeCompagnie: { ...j.profilsDeCompagnie, conquerants: sedentaires } };
};
/** La Guilde de départ de la partie `o`, et son premier membre. */
const guildeDe = (o: PartieAuGroupe): { c: string; m: string } => {
  const c = garanti(o.partie.etat().compagnies.find((x) => x.label === 'Guilde'), 'Guilde', 'compagnie de départ').id;
  return { c, m: premierMembre(o, c) };
};
describe('une compagnie sans le sou s’arrête et travaille (MyEdO/game#5906, LDB 08 l.105-112)', () => {
  it('fauchée en agglomération, sans cible, elle tient et se met au travail à la semaine courante ; sa semaine au travail ne paie aucune nuit, la loge et la crédite de ses Revenus ; la save la rouvre au travail (MyEdO/game#6083)', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    let r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), sansCible(JEU_D_UN_JOUR));
    try {
      const S = semaineCourante(r.partie.etat());
      resoudreAuSiege(r);
      expect(faitsDuTour(r).filter((f) => f.genre === 'ordre'), 'sans cible, elle tient').toMatchObject([{ numero: 1, vers: null }]);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'au travail dès la semaine courante').toEqual({ semaine: S, depuis: { [m]: S } });
      const avant = logementDe(r, m).bourse;
      while (jourDe(r) < (S + 1) * J - 1) resoudreAuSiege(r);
      expect(logementDe(r, m), 'la semaine au travail ne paie aucune nuit ni pitance, et loge').toEqual({ lieu: { lieu: X, etablissement: AUBERGE_PAYANTE }, bourse: avant });
      expect(revenusAuJournal(r, m), 'aucun Revenus avant la fin de la semaine').toEqual([]);
      resoudreAuSiege(r);
      const revenus = revenusAuJournal(r, m);
      expect(revenus, 'un Revenus de la semaine').toHaveLength(1);
      expect(revenus[0]).toBeGreaterThan(0);
      expect(logementDe(r, m).bourse, 'crédité à sa bourse').toBe(avant + revenus[0]);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'la semaine payée').toEqual({ semaine: S + 1, depuis: { [m]: S } });
      r = rouvertAvec(r, (h) => h, sansCible(JEU_D_UN_JOUR));
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'la save rouverte au travail').toEqual({ semaine: S + 1, depuis: { [m]: S } });
      const save = snapshotSave(r.partie.etat(), '2026-12-04T00:00:00.000Z');
      const compagnies = save.data.compagnies!.map((x) => (x.id === c ? { ...x, travail: { semaine: S + 2, depuis: { [m]: -1 } } } : x));
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies } }), null), 'une semaine de travail de membre négative refusée').toBe('sceneInvalide');
    } finally {
      r.partie.fermer();
    }
  });

  it('en agglomération, sans cible, ses bourses couvrant une nuit de logement sans couvrir sa semaine, elle tient sans se mettre au travail', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
    const { c } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR), sansCible(JEU_D_UN_JOUR));
    try {
      expect(NOTE_DU_JOUR, 'sa bourse ne couvre pas la semaine').toBeLessThan(J * NOTE_DU_JOUR);
      resoudreAuSiege(r);
      expect(faitsDuTour(r).filter((f) => f.genre === 'ordre'), 'sans cible, elle tient').toMatchObject([{ numero: 1, vers: null }]);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'pas au travail').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it('sans le sou mais une cible à conquérir, elle part sans se mettre au travail', () => {
    const o = lancerSur(carteDuTravail(true), JEU_D_UN_JOUR);
    const { c } = guildeDe(o);
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), JEU_D_UN_JOUR);
    try {
      resoudreAuSiege(r);
      expect(faitsDuTour(r).find((f) => f.genre === 'depart'), 'partie conquérir Y').toMatchObject({ numero: 1, vers: { id: Y } });
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'pas au travail').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it('au travail, une cible à conquérir ne la fait repartir qu’au premier jour de la semaine qui suit sa semaine travaillée, Revenus touchés, sans travail, même sans le sou', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    const fauchee = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), sansCible(JEU_D_UN_JOUR));
    const S = semaineCourante(fauchee.partie.etat());
    resoudreAuSiege(fauchee);
    const r = rouvertAvec(fauchee, (h) => h, JEU_D_UN_JOUR);
    try {
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'au travail dès la semaine courante').toEqual({ semaine: S, depuis: { [m]: S } });
      const tours: { jour: number; bourse: number; travail: boolean }[] = [];
      for (let n = 0; n < 60 && ou(r, c) === X; n++) {
        tours.push({ jour: jourDe(r), bourse: logementDe(r, m).bourse, travail: compagnieParId(r.partie.etat(), c)?.travail !== undefined });
        resoudreAuSiege(r);
      }
      const depart = tours.length - 1;
      expect(tours[depart].jour, 'elle part au premier jour de la semaine qui suit sa semaine travaillée').toBe((S + 1) * J);
      expect(tours.every((x) => x.travail), 'au travail jusqu’à son départ, retenue malgré sa cible').toBe(true);
      const revenus = revenusAuJournal(r, m);
      expect(revenus, 'les seuls Revenus de sa semaine travaillée : son départ ne touche pas sa bourse (MyEdO/game#7129)').toEqual([expect.any(Number)]);
      expect(revenus[0], 'un gain').toBeGreaterThan(0);
      expect(tours[depart].bourse, 'crédités à sa bourse').toBe(tours[depart - 1].bourse + revenus[0]);
      expect(faitsDuTour(r).find((f) => f.genre === 'depart'), 'partie conquérir Y au tour de la borne, le tour 1 joué fauchée').toMatchObject({ numero: depart + 2, vers: { id: Y } });
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'partie, elle ne travaille plus').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it('quatre tours d’une semaine valent quatre fois `joursParSemaine` tours d’un jour : mêmes semaines payées, aucune nuit débitée (MyEdO/game#7009, LDB 08 l.105-112)', () => {
    /** Les tours de `jours` jours chacun joués jusqu'à quatre semaines : les semaines payées depuis la mise au travail, et
     *  les sorties de bourse du membre. */
    const auTravail = (jours: (J: number) => number) => {
      const o = lancerSur(carteDuTravail(true), sansCible(JEU_D_UN_JOUR));
      const { c, m } = guildeDe(o);
      const J = joursParSemaine(o.partie.etat().catalogue);
      const jeuDuTour = sansCible(jeu({ ...REGLAGE, duree: jours(J) * MINUTES_PER_DAY }));
      const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), jeuDuTour);
      try {
        const S = semaineCourante(r.partie.etat());
        for (let n = 0; n < (4 * J) / jours(J); n++) resoudreAuSiege(r);
        const nuits = r.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.fait.cible === m && e.fait.valeur < 0 ? [e.fait.valeur] : []));
        return { semaines: garanti(compagnieParId(r.partie.etat(), c)?.travail, c, 'travail de la guilde').semaine - S, nuits };
      } finally {
        r.partie.fermer();
      }
    };
    const parSemaine = auTravail((J) => J);
    expect(parSemaine, 'quatre semaines payées, aucune nuit débitée').toEqual({ semaines: 4, nuits: [] });
    expect(auTravail(() => 1)).toEqual(parSemaine);
  });

  it('sous un tour de 8 h, la dernière nuit d’une semaine au travail n’est pas débitée après ses Revenus : sa bourse ne bouge que de ses Revenus', () => {
    const o = lancerSur(carteDuTravail(true), sansCible(JEU));
    const { c, m } = guildeDe(o);
    const J = joursParSemaine(o.partie.etat().catalogue);
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), sansCible(JEU));
    try {
      const S = semaineCourante(r.partie.etat());
      while (jourDe(r) < (S + 1) * J + 1) resoudreAuSiege(r);
      const variations: { jour: number; minute: number; delta: number }[] = [];
      while (jourDe(r) < (S + 3) * J + 1 && ou(r, c) === X) {
        const avant = logementDe(r, m).bourse;
        resoudreAuSiege(r);
        const delta = logementDe(r, m).bourse - avant;
        if (delta !== 0) variations.push({ jour: jourDe(r) % J, minute: r.partie.etat().gameTime % MINUTES_PER_DAY, delta });
      }
      expect(ou(r, c), 'au travail deux semaines').toBe(X);
      expect(variations.map(({ jour, minute }) => ({ jour, minute })), 'sa bourse ne bouge qu’à minuit du premier jour de chaque semaine').toEqual([{ jour: 0, minute: 0 }, { jour: 0, minute: 0 }]);
      expect(variations.every(({ delta }) => delta > 0), 'de ses Revenus, jamais d’une nuit').toBe(true);
    } finally {
      r.partie.fermer();
    }
  });

  it('la recrue entrée en cours de semaine au travail y travaille dès le tour suivant : logée, sans nuit débitée, elle touche les Revenus de cette semaine (MyEdO/game#6083)', () => {
    const { ordres: _ordres, ...sedentaires } = RECRUTEURS;
    const jeuDu = (periode: number): JeuOuvert => ({ ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, recruteurs: { ...sedentaires, periode } } });
    const o = lancerSur(carteDuTravail(false), jeuDu(MINUTES_PER_DAY));
    const c = poserSous(o, 'Guilde', ['ga'], X, GUILDE, 'recruteurs');
    const J = joursParSemaine(o.partie.etat().catalogue);
    const S = semaineCourante(o.partie.etat());
    const entree = (S + 1) * J + 3;
    const r = rouvertAvec(o, aSous(NOTE_DU_JOUR - 1), jeuDu(entree * MINUTES_PER_DAY - o.partie.etat().gameTime));
    try {
      while (effectifDeLaCompagnie(r.partie.etat(), c).length < 2) resoudreAuSiege(r);
      expect(jourDe(r), 'entrée en cours de semaine au travail').toBe(entree);
      const recrue = garanti(effectifDeLaCompagnie(r.partie.etat(), c).find((h) => h.id !== 'ga'), c, 'recrue du pilote').id;
      resoudreAuSiege(r);
      expect(compagnieParId(r.partie.etat(), c)?.travail?.depuis, 'au tour suivant, elle travaille dès sa semaine d’entrée').toEqual({ ga: S, [recrue]: S + 1 });
      const arrivee = logementDe(r, recrue).bourse;
      while (jourDe(r) < (S + 2) * J - 1) resoudreAuSiege(r);
      expect(logementDe(r, recrue), 'logée sa semaine d’entrée, sans nuit débitée').toEqual({ lieu: { lieu: X, etablissement: AUBERGE_PAYANTE }, bourse: arrivee });
      expect(revenusAuJournal(r, recrue), 'aucun Revenus avant la fin de la semaine').toEqual([]);
      resoudreAuSiege(r);
      const revenus = revenusAuJournal(r, recrue);
      expect(revenus, 'un Revenus de sa semaine d’entrée').toHaveLength(1);
      expect(logementDe(r, recrue).bourse).toBe(arrivee + revenus[0]);
    } finally {
      r.partie.fermer();
    }
  });

  it('à une agglomération sans auberge, elle loge au lieu même ; ses bourses ne couvrant pas un jour de son gîte et de son couvert, elle se met au travail à la semaine courante (LDB 57 l.36, MyEdO/game#6083)', () => {
    const o = lancerSur(carteSansAuberge(), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    expect(reserveDuHeros(o.partie.etat(), m)?.membre.lieu?.noeud, 'logée au lieu à la pose').toEqual({ lieu: X });
    const r = rouvertAvec(o, aSous(0), sansCible(JEU_D_UN_JOUR));
    try {
      const S = semaineCourante(r.partie.etat());
      expect(sansLeSou(r.partie.etat(), c), 'sans le sou au lieu habité').toBe(true);
      resoudreAuSiege(r);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'au travail dès la semaine courante').toEqual({ semaine: S, depuis: { [m]: S } });
      expect(logementDe(r, m).lieu, 'logée au lieu').toEqual({ lieu: X });
    } finally {
      r.partie.fermer();
    }
  });

  it('à une agglomération sans auberge, ses bourses couvrant son gîte et son couvert, chaque membre en paie chaque jour le coût de son Statut tenu et y mange (LDB 57 l.36, MyEdO/game#6083)', () => {
    const o = lancerSur(carteSansAuberge(), sansCible(JEU_D_UN_JOUR));
    const { c, m } = guildeDe(o);
    const r = rouvertAvec(o, aSous(100), sansCible(JEU_D_UN_JOUR));
    try {
      expect(sansLeSou(r.partie.etat(), c), 'sa bourse couvre un jour').toBe(false);
      resoudreAuSiege(r);
      const { heros: h } = garanti(reserveDuHeros(r.partie.etat(), m), m, 'membre').membre;
      expect(logementDe(r, m), 'un jour de gîte et de couvert payé, toujours logée').toEqual({ lieu: { lieu: X }, bourse: 100 - coutDUnJour(h) });
      expect(h.hunger?.days ?? 0, 'nourrie').toBe(0);
      expect(compagnieParId(r.partie.etat(), c)?.travail, 'pas au travail').toBeUndefined();
    } finally {
      r.partie.fermer();
    }
  });

  it.each([['payes', 0, false], [undefined, 1, true]] as const)('hors de toute agglomération, sous un gîte et un couvert « %s » au réglage du tour, ses membres sans provisions finissent le jour à %s jour de faim, payés de leur bourse au coût de leur Statut tenu, et campent : %s (LDB 57 l.36 ; LDB 09 l.554)', (giteEtCouvert, faim, campent) => {
    const jeuDuTour = sansCible(jeu({ ...REGLAGE, duree: MINUTES_PER_DAY, giteEtCouvert }));
    const o = lancerSur(carteAAuberge(Y, true), jeuDuTour);
    const { m } = guildeDe(o);
    const r = rouvertAvec(o, aSous(100), jeuDuTour);
    try {
      resoudreAuSiege(r);
      const { heros: h } = garanti(reserveDuHeros(r.partie.etat(), m), m, 'membre').membre;
      expect({ faim: h.hunger?.days ?? 0, ...logementDe(r, m) }).toEqual({ faim, lieu: null, bourse: giteEtCouvert ? 100 - coutDUnJour(h) : 100 });
      expect(r.partie.etat().journal.some((e) => JSON.stringify(e).includes('survie-en-exterieur')), 'un Test de camp').toBe(campent);
    } finally {
      r.partie.fermer();
    }
  });

  it('en agglomération, un membre riche dont la bourse couvre la note de tous et un membre sans le sou : la compagnie se met au travail, chacun y est logé et nourri, personne ne meurt de faim (LDB 08 l.107 ; LDB 66 l.12-16 ; MyEdO/game#7129)', () => {
    const o = lancerSur(carteDuTravail(false), sansCible(JEU_D_UN_JOUR));
    const c = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, 'conquerants');
    const r = rouvertAvec(o, (h) => aSous(h.id === 'ga' ? 100 * NOTE_DU_JOUR : 0)(h), sansCible(JEU_D_UN_JOUR));
    try {
      const S = semaineCourante(r.partie.etat());
      expect(sansLeSou(r.partie.etat(), c), 'un membre vivant ne couvre pas sa note').toBe(true);
      for (let i = 0; i < 10; i++) resoudreAuSiege(r);
      expect(compagnieParId(r.partie.etat(), c)?.travail?.depuis, 'au travail dès la semaine courante, chacun').toEqual({ ga: S, gb: S });
      for (const m of ['ga', 'gb']) {
        const { heros: h } = garanti(reserveDuHeros(r.partie.etat(), m), m, 'membre').membre;
        expect({ vivant: !h.dead, faim: h.hunger?.days ?? 0, lieu: logementDe(r, m).lieu }, `${m} logé et nourri`).toEqual({ vivant: true, faim: 0, lieu: { lieu: X, etablissement: AUBERGE_PAYANTE } });
      }
    } finally {
      r.partie.fermer();
    }
  });

  it('au travail, le membre à gages ne prend que ses gages, que lui paie le membre riche, jamais des Revenus (LDB 75 l.5 ; LDB 08 l.105-112 ; MyEdO/game#7129)', () => {
    const { ordres: _ordres, ...aDeux } = RECRUTEURS;
    const jeuADeux: JeuOuvert = { ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, conquerants: aDeux } };
    const o = lancerSur(carteDuTravail(false), jeuADeux);
    const c = poserSous(o, 'Guilde', ['ga', 'gb'], X, GUILDE, 'conquerants');
    const S = semaineCourante(o.partie.etat());
    const J = joursParSemaine(o.partie.etat().catalogue);
    const r = rouvertAvec(o, (h) => (h.id === 'ga' ? aSous(100_000)(h) : { ...aSous(0)(h), gages: { payeeJusqua: S } }), jeuADeux);
    try {
      const avant = r.partie.etat().journal.length;
      for (let i = 0; i < 2 * J; i++) {
        resoudreAuSiege(r);
        draineLeTour(r);
      }
      expect(compagnieParId(r.partie.etat(), c)?.travail?.depuis, 'prémisse : chacun au travail').toEqual({ ga: S, gb: S });
      const faits = faitsDe(r.partie.etat().journal.slice(avant)).filter((f) => f.cible === 'gb' && (f.genre === 'gages' || f.genre === 'argent'));
      const gages = faits.filter((f) => f.genre === 'gages').map((f) => f.valeur);
      expect(gages.length, 'prémisse : ses gages payés chaque semaine').toBeGreaterThan(1);
      expect(faits.filter((f) => f.genre === 'argent').map((f) => f.valeur), 'chaque somme reçue, ses gages seuls').toEqual(gages);
    } finally {
      r.partie.fermer();
    }
  });

  it('la recrue que le pilote engage à une compagnie posée loge aussitôt à l’hébergement de son lieu', () => {
    const { ordres: _ordres, ...sedentaires } = RECRUTEURS;
    const jeuDuRecrutement: JeuOuvert = { ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, recruteurs: { ...sedentaires, periode: MINUTES_PER_DAY } } };
    const o = lancerSur(carteDuTravail(false), jeuDuRecrutement);
    const c = poserSous(o, 'Guilde', ['ga'], X, GUILDE, 'recruteurs');
    const r = rouvertAvec(o, (h) => withBourseMoney({ ...h, movement: 4 }, { gold: 5, silver: 0, brass: 0 }, idsDeTest), jeuDuRecrutement);
    try {
      resoudreAuSiege(r);
      const recrue = garanti(effectifDeLaCompagnie(r.partie.etat(), c).find((h) => h.id !== 'ga'), c, 'recrue du pilote');
      const { membre } = garanti(reserveDuHeros(r.partie.etat(), recrue.id), recrue.id, 'recrue');
      expect([membre.lieu, ...membre.sejoursPasses ?? []].map((l) => l?.noeud), 'logée à l’auberge du lieu').toContainEqual({ lieu: X, etablissement: AUBERGE_PAYANTE });
    } finally {
      r.partie.fermer();
    }
  });
});

/** Un profil des conquérants aux buts `buts`, à la portée `portee` en km. MyEdO/game#5956 */
const auxButs = (buts: NonNullable<ProfilDeCompagnie['ordres']>['buts'], portee = 4): ProfilDeCompagnie => ({ ...CONQUERANTS, ordres: { buts, portee } });
/** Le jeu du tour qui déclare en outre les profils `profils`. */
const jeuAuxProfils = (profils: Record<string, ProfilDeCompagnie>): JeuOuvert => ({ ...JEU, profilsDeCompagnie: { ...JEU.profilsDeCompagnie, ...profils } });
/** L'ordre et le motif que l'IA donne à la compagnie `id` de la partie `o`. */
const choixDeLIA = (o: PartieAuGroupe, id: string) => ordreDeLIA(o.partie.etat(), id);
const vise = (but: string, lieu: string) => ({ but, cible: { lieu } });

/** La carte du tour, D à la guilde et clos d'une enceinte, les autres lieux à la ligue, et les scènes de son lancement : l'enceinte y porte l'assaut des camps `assauts`. MyEdO/game#7566 */
const ENCEINTE = 'scene-enceinte';
const carteALEnceinte = (clos = true): WorldMap => ({
  ...carte(), places: carte().places.map((p) => (p.id === D && clos ? { ...p, assaut: { id: ENCEINTE as never } } : p.id === D ? p : { ...p, tenant: { faction: { id: LIGUE } } })),
});
const scenesALEnceinte = (assauts: readonly ('groupe' | 'ennemis')[]): Scene[] => [
  ...[...LIEUX, 'route'].map((l) => sceneDu(l)),
  buildScene({
    id: ENCEINTE, label: 'Enceinte', size: [8, 8], terrain: 'herbe', heroStart: [1, 1], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
    encounters: assauts.map((siege) => ({ id: `assaut-${siege}`, siege, adversaire: { id: 'adverse' } })),
  }),
];
const lancerALEnceinte = (assauts: readonly ('groupe' | 'ennemis')[] = ['groupe', 'ennemis'], jeuOuvert: JeuOuvert = JEU) => {
  const scenes = scenesALEnceinte(assauts);
  return ouvrirLeLancement(ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap: carteALEnceinte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
};

describe('l’assaut d’un lieu clos (MyEdO/game#7566)', () => {
  it('le lancement refuse une enceinte où l’un des deux camps n’a pas de rencontre d’assaut', () => {
    for (const assauts of [[], ['groupe'], ['ennemis']] as const) {
      expect(() => lancerALEnceinte(assauts), assauts.join()).toThrow(JSON.stringify({ motif: 'enceinteSansAssaut', lieu: 'Lieu 3', scene: ENCEINTE }));
    }
    lancerALEnceinte().partie.fermer();
  });

  it('la rencontre d’un lieu clos se joue devant son enceinte, le camp sans place au lieu à l’assaut ; entre deux étrangers au lieu, et à un lieu ouvert, sur la scène du lieu', () => {
    const o = lancerALEnceinte();
    try {
      const garde = poser(o, 'Garde', 'g1', D, GUILDE, false);
      const ligue = poser(o, 'Ligue', 'l1', D, LIGUE, false);
      const rivale = poser(o, 'Rivale', 'r1', D, RIVALE, false);
      const plateau = (lieu: string, ...camps: [string, string]) => plateauDeLaRencontre(o.partie.etat(), { lieu: { lieu: lieu as never }, camps: camps.map((id) => [id]) as never, fait: 0 });
      expect(plateau(D, ligue, garde), 'le camp du groupe assaille').toEqual({ scene: ENCEINTE, rencontre: 'assaut-groupe' });
      expect(plateau(D, garde, ligue), 'le camp adverse assaille').toEqual({ scene: ENCEINTE, rencontre: 'assaut-ennemis' });
      expect(plateau(D, ligue, rivale), 'aucun n’y tient les murs').toEqual({ scene: `scene-${D}`, rencontre: REGLAGE.rencontre });
      expect(plateau(C, ligue, garde), 'lieu ouvert').toEqual({ scene: `scene-${C}`, rencontre: REGLAGE.rencontre });
      expect(plateauDeLaRencontre(o.partie.etat(), { lieu: { lieu: D as never }, visite: ligue } as never), 'une visite').toEqual({ scene: `scene-${D}` });
    } finally {
      o.partie.fermer();
    }
  });

  it('sous son `rapportMin`, une compagnie ne chasse ni ne conquiert un lieu clos à force égale, mais bien le même lieu ouvert ; à deux pour un, ou sans seuil, elle y va', () => {
    const profils = (but: 'chasser' | 'conquerir') => {
      const sage = auxButs({ [but]: 1 }, 12);
      return jeuAuxProfils({ sage: { ...sage, ordres: { ...sage.ordres!, rapportMin: 2 / 3 } }, waaagh: sage });
    };
    for (const but of ['chasser', 'conquerir'] as const) {
      const visee = (clos: boolean, profil: string, membres: readonly string[]) => {
        const o = clos ? lancerALEnceinte(undefined, profils(but)) : lancerSur(carteALEnceinte(false), profils(but));
        try {
          poser(o, 'Garde', 'g1', D, GUILDE, false);
          return choixDeLIA(o, poserSous(o, 'Ligue', membres, E, LIGUE, profil)).motif?.cible.lieu;
        } finally {
          o.partie.fermer();
        }
      };
      expect(visee(true, 'sage', ['l1']), `${but} : clos, un contre un`).not.toBe(D);
      expect(visee(false, 'sage', ['l1']), `${but} : ouvert, un contre un`).toBe(D);
      expect(visee(true, 'sage', ['l1', 'l2']), `${but} : clos, deux contre un`).toBe(D);
      expect(visee(true, 'waaagh', ['l1']), `${but} : clos, sans seuil`).toBe(D);
    }
  });

  it('une machine de siège que ses hommes servent lui ouvre le lieu clos à force égale ; sans la moitié de l’équipe, non (MyEdO/game#7632)', () => {
    const sage = auxButs({ conquerir: 1 }, 12);
    const profils = jeuAuxProfils({ sage: { ...sage, ordres: { ...sage.ordres!, rapportMin: 2 / 3 } } });
    const visee = (hommes: number) => {
      const o = lancerALEnceinte(undefined, profils);
      try {
        for (let i = 0; i < hommes; i++) poser(o, `Garde ${i}`, `g${i}`, D, GUILDE, false);
        const membres = Array.from({ length: hommes }, (_, i) => `l${i}`);
        const c = poserSous(o, 'Ligue', membres, E, LIGUE, 'sage');
        const sans = choixDeLIA(o, c).motif?.cible.lieu;
        o.partie.etat().ajouterLaPossession({ nature: 'engin', trappingId: 'belier-ade2', ownerId: 'l0', location: { kind: 'avec-son-proprietaire' }, items: [] });
        return [sans, choixDeLIA(o, c).motif?.cible.lieu].map((l) => l === D);
      } finally {
        o.partie.fermer();
      }
    };
    expect([visee(2), visee(3)]).toEqual([[false, false], [false, true]]);
  });
});

describe('les buts pesés de l’IA (MyEdO/game#5956)', () => {
  it('chaque but choisit sa cible : conquérir le lieu le plus proche que sa faction ne tient pas, chasser une compagnie hostile où elle se tient puis là où elle marche, défendre le lieu de sa faction vers lequel elle marche ; sans menace, tenir à sa place au but `defendre` ; le fait `ordre` porte le but et la cible (MyEdO/game#7129)', () => {
    const PROFILS = { conquerir: auxButs({ conquerir: 1 }), defendre: auxButs({ defendre: 1 }), chasser: auxButs({ chasser: 1 }) };
    const longue: WorldMap = { ...carte(), routes: carte().routes.map((r) => (r.id === 'route-3' ? { ...r, km: 100 } : r)) };
    const o = lancerSur(longue, jeuAuxProfils(PROFILS));
    try {
      const conquerant = poserSous(o, 'Conquérant', ['gc'], A, GUILDE, 'conquerir');
      const defenseur = poserSous(o, 'Défenseur', ['gd'], A, GUILDE, 'defendre');
      const chasseur = poserSous(o, 'Chasseur', ['gh'], A, GUILDE, 'chasser');
      const ligue = poser(o, 'Ligue', 'l1', E, LIGUE, false);
      expect([choixDeLIA(o, conquerant), choixDeLIA(o, defenseur), choixDeLIA(o, chasseur)], 'la ligue en E').toEqual([
        { ordre: marche(0, B), motif: vise('conquerir', E) },
        { ordre: { verbe: 'tenir' }, motif: vise('defendre', A) },
        { ordre: marche(0, B), motif: vise('chasser', E) },
      ]);
      expect(ordonnerAuSiege(o, ligue, marche(3, D)).issue).toBe('appliquee');
      resoudreAuSiege(o);
      expect(faitsDuTour(o).filter((f) => f.genre === 'ordre' && f.compagnie.id !== ligue), 'les ordres révélés et leurs motifs').toEqual([
        { genre: 'ordre', numero: 1, compagnie: { id: conquerant, nom: 'Conquérant' }, vers: { id: B, nom: 'Lieu 1' }, but: 'conquerir', cible: { id: E, nom: 'Lieu 4' } },
        { genre: 'ordre', numero: 1, compagnie: { id: defenseur, nom: 'Défenseur' }, vers: null, but: 'defendre', cible: { id: A, nom: 'Lieu 0' } },
        { genre: 'ordre', numero: 1, compagnie: { id: chasseur, nom: 'Chasseur' }, vers: { id: B, nom: 'Lieu 1' }, but: 'chasser', cible: { id: E, nom: 'Lieu 4' } },
      ]);
      expect(o.partie.etat().tourDeCampagne?.trajets[ligue]?.vers, 'la ligue marche vers D').toEqual({ lieu: D });
      expect([choixDeLIA(o, conquerant), choixDeLIA(o, defenseur), choixDeLIA(o, chasseur)], 'la ligue en marche vers D').toEqual([
        { ordre: marche(1, C), motif: vise('conquerir', E) },
        { ordre: marche(0, B), motif: vise('defendre', D) },
        { ordre: marche(1, C), motif: vise('chasser', D) },
      ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('la conquête ne vise et ne prend que le lieu libre ou tenu par une faction hostile : ni l’alliée ni la neutre (MyEdO/game#5958)', () => {
    const tenants: Record<string, string | undefined> = { [A]: GUILDE, [C]: ALLIEE, [D]: LIGUE, [E]: NEUTRE };
    const tenue: WorldMap = { ...carte(), places: carte().places.map(({ tenant: _t, ...p }) => (tenants[p.id] ? { ...p, tenant: { faction: { id: tenants[p.id] as never } } } : p)) };
    const vise = lancerSur(tenue);
    try {
      const conquerant = poser(vise, 'Conquérant', 'lc', D, LIGUE);
      expect(choixDeLIA(vise, conquerant), 'de D, l’alliée en C et la neutre en E à 4 km passées, le libre B à 8 km').toEqual({ ordre: marche(2, C), motif: { but: 'conquerir', cible: { lieu: B } } });
    } finally {
      vise.partie.fermer();
    }
    const prend = lancerSur(tenue);
    try {
      for (const lieu of [A, B, C, E]) poser(prend, `Ligue ${lieu}`, `l-${lieu}`, lieu, LIGUE, false);
      resoudreAuSiege(prend);
      expect([A, B, C, E].map((lieu) => tenantDe(prend.partie.etat(), { lieu })), 'seuls l’hostile A et le libre B passent à la ligue').toEqual([
        { faction: { id: LIGUE } }, { faction: { id: LIGUE } }, { faction: { id: ALLIEE } }, { faction: { id: NEUTRE } },
      ]);
    } finally {
      prend.partie.fermer();
    }
  });

  it('l’utilité arbitre entre deux buts : le poids divisé par un plus les km sur la portée, la cible proche pondérée l’emporte ; sur sa cible, la compagnie tient et garde son motif', () => {
    const PROFILS = { egaux: auxButs({ conquerir: 1, chasser: 1 }), conquete: auxButs({ conquerir: 2, chasser: 1 }), veille: auxButs({ defendre: 1 }) };
    const o = lancerSur(carte(), jeuAuxProfils(PROFILS));
    try {
      poser(o, 'Ligue', 'l1', B, LIGUE, false);
      const egaux = poserSous(o, 'Égaux', ['ge'], C, GUILDE, 'egaux');
      const conquete = poserSous(o, 'Conquête', ['gq'], C, GUILDE, 'conquete');
      const veille = poserSous(o, 'Veille', ['gv'], B, GUILDE, 'veille');
      expect(choixDeLIA(o, egaux), 'chasser B à 4 km (1/2) passe conquérir E à 8 km (1/3)').toEqual({ ordre: marche(1, B), motif: vise('chasser', B) });
      expect(choixDeLIA(o, conquete), 'conquérir E à 8 km au poids 2 (2/3) passe chasser B (1/2)').toEqual({ ordre: marche(2, D), motif: vise('conquerir', E) });
      expect(choixDeLIA(o, veille), 'la ligue en B, que la guilde tient').toEqual({ ordre: { verbe: 'tenir' }, motif: vise('defendre', B) });
    } finally {
      o.partie.fermer();
    }
  });

  it('conquérir et chasser pèsent le rapport de forces : leurs membres debout sur la force hostile du lieu, borné à 1, multiplie l’utilité ; la cible forte cède à la faible plus lointaine', () => {
    const PROFILS = { conquiert: auxButs({ conquerir: 1 }), chasse: auxButs({ chasser: 1 }) };
    const eALaLigue: WorldMap = { ...carte(), places: carte().places.map((p) => (p.id === E ? { ...p, tenant: { faction: { id: LIGUE as never } } } : p)) };
    const o = lancerSur(eALaLigue, jeuAuxProfils(PROFILS));
    try {
      const conquerant = poserSous(o, 'Conquérant', ['lc'], E, LIGUE, 'conquiert');
      const garnison = poserSous(o, 'Garnison', ['g1', 'g2', 'g3'], D, GUILDE, undefined);
      expect(choixDeLIA(o, conquerant), 'D à 4 km sous trois gardes (1/3 ÷ 2 = 1/6) cède à C à 8 km, sans garde (1/3)').toEqual({ ordre: marche(3, D), motif: vise('conquerir', C) });
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: garnison }, vers: { lieu: { id: A } } } as GameOp);
      const sentinelle = poserSous(o, 'Sentinelle', ['g4'], D, GUILDE, undefined);
      expect(choixDeLIA(o, conquerant), 'à forces égales en D, le rapport vaut 1 : D à 4 km (1/2)').toEqual({ ordre: marche(3, D), motif: vise('conquerir', D) });
      jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: sentinelle }, vers: { lieu: { id: A } } } as GameOp);
      poserSous(o, 'Ligue forte', ['l1', 'l2', 'l3'], B, LIGUE, undefined);
      const chasseur = poserSous(o, 'Chasseur', ['gh'], C, GUILDE, 'chasse');
      expect(choixDeLIA(o, chasseur), 'B à 4 km sous trois ligueurs (1/6) cède à E à 8 km sous le seul conquérant (1/3)').toEqual({ ordre: marche(2, D), motif: vise('chasser', E) });
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie alliée d’une force hostile pèse sur cette force à son lieu, jamais à un lieu sans force hostile (Lustria 18 l.13 ; MyEdO/game#7129)', () => {
    const o = lancerSur(carte(), jeuAuxProfils({ chasse: auxButs({ chasser: 1 }) }));
    try {
      poserSous(o, 'Ligue de B', ['l1', 'l2'], B, LIGUE, undefined);
      poser(o, 'Ligue de E', 'l3', E, LIGUE, false);
      const chasseur = poserSous(o, 'Chasseur', ['rh'], C, RIVALE, 'chasse');
      poser(o, 'Alliée seule', 'a1', D, ALLIEE, false);
      expect(choixDeLIA(o, chasseur), 'E à 8 km (1/3) passe B à 4 km (1/2 ÷ 2 = 1/4) ; l’alliée seule en D n’y fait aucune force à chasser').toEqual({ ordre: marche(2, D), motif: vise('chasser', E) });
      poserSous(o, 'Alliée de E', ['a2', 'a3'], E, ALLIEE, undefined);
      expect(choixDeLIA(o, chasseur), 'E sous la ligue et son alliée (1/3 ÷ 3 = 1/9) cède à B (1/4)').toEqual({ ordre: marche(1, B), motif: vise('chasser', B) });
    } finally {
      o.partie.fermer();
    }
  });

  it('la force hostile ne compte que l’alliée de la force hostile qui ne l’est pas du chasseur : ni l’alliée d’une alliée, ni l’alliée des deux, comme la rencontre (Lustria 18 l.17 ; MyEdO/game#7129)', () => {
    for (const [faction, cas] of [[ARRIERE, 'l’alliée de l’alliée'], [AMBIGUE, 'l’alliée de la ligue et de la rivale']] as const) {
      const o = lancerSur(carte(), jeuAuxProfils({ chasse: auxButs({ chasser: 1 }) }));
      try {
        poserSous(o, 'Ligue de B', ['l1', 'l2', 'l4', 'l5'], B, LIGUE, undefined);
        poser(o, 'Ligue de E', 'l3', E, LIGUE, false);
        poser(o, 'Alliée de E', 'a1', E, ALLIEE, false);
        poser(o, 'Tierce de E', 't1', E, faction, false);
        const chasseur = poserSous(o, 'Chasseur', ['rh'], C, RIVALE, 'chasse');
        expect(choixDeLIA(o, chasseur), `E sous la ligue et son alliée, sans ${cas} (1/2 ÷ 3 = 1/6), passe B sous quatre ligueurs (1/4 ÷ 2 = 1/8)`).toEqual({ ordre: marche(2, D), motif: vise('chasser', E) });
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('à utilité égale, l’ordre des buts départage, puis l’id du lieu', () => {
    const PROFILS = { egaux: auxButs({ chasser: 1, conquerir: 1 }), chasse: auxButs({ chasser: 1 }) };
    const o = lancerSur(carte(), jeuAuxProfils(PROFILS));
    try {
      poser(o, 'Ligue 1', 'l1', A, LIGUE, false);
      poser(o, 'Ligue 2', 'l2', E, LIGUE, false);
      const egaux = poserSous(o, 'Égaux', ['ge'], C, GUILDE, 'egaux');
      const chasse = poserSous(o, 'Chasse', ['gh'], C, GUILDE, 'chasse');
      expect(choixDeLIA(o, egaux), 'conquérir E et chasser A ou E, à 8 km chacun').toEqual({ ordre: marche(2, D), motif: vise('conquerir', E) });
      expect(choixDeLIA(o, chasse), 'chasser A ou E, à 8 km chacun').toEqual({ ordre: marche(1, B), motif: vise('chasser', A) });
    } finally {
      o.partie.fermer();
    }
  });

  it('sous le seul but `conquerir`, à toute portée, l’IA marche vers le lieu à conquérir le plus proche par le premier pas du plus court chemin, les chemins égaux pris par l’id du lieu', () => {
    const [P, Q, R, S] = ['p', 'q', 'r', 's'].map((id) => lieuDeTest(`losange-${id}`));
    const losange: WorldMap = {
      id: 'losange', label: 'Losange',
      places: [P, Q, R, S].map((id, i) => ({ id, label: id, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === S ? {} : { tenant: { faction: { id: GUILDE } } }) })),
      routes: [[P, R], [P, Q], [Q, S], [R, S]].map(([a, b]) => ({ id: `${a}-${b}`, a: { id: a }, b: { id: b }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE })),
    };
    const o = lancerSur(losange, jeuAuxProfils({ proche: auxButs({ conquerir: 1 }, 1), loin: auxButs({ conquerir: 1 }, 1000) }));
    try {
      const proche = poserSous(o, 'Proche', ['gp'], P, GUILDE, 'proche');
      const loin = poserSous(o, 'Loin', ['gl'], P, GUILDE, 'loin');
      const parQ = { ordre: { verbe: 'deplacer', route: `${P}-${Q}`, vers: { lieu: Q }, mode: 'pied' }, motif: vise('conquerir', S) };
      expect([choixDeLIA(o, proche), choixDeLIA(o, loin)]).toEqual([parQ, parQ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('la save refuse le motif gardé d’une compagnie à un lieu hors de la carte ou à un but inconnu (MyEdO/game#7013)', () => {
    const { o, g1 } = partieDuTour();
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const lire = (motif: object) => lireSave(JSON.stringify({
        ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((c) => (c.id === g1 ? { ...c, pilotage: { ...c.pilotage!, motif } } : c)) },
      }), null);
      expect(typeof lire(vise('conquerir', E)), 'un motif admis').toBe('object');
      expect(lire(vise('conquerir', 'lieu-fantome')), 'un lieu hors de la carte').toBe('sceneInvalide');
      expect(lire(vise('patrouiller', E)), 'un but inconnu').toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('le motif gardé mène la compagnie à sa cible d’un tour à l’autre, save comprise : le but plus lourd né derrière elle ne la fait pas rebrousser chemin ; à la cible, le choix revient à l’utilité (MyEdO/game#7013)', () => {
    const jeuDuGardien = jeuAuxProfils({ gardien: auxButs({ conquerir: 1, defendre: 2 }) });
    const o = lancerSur(carte(), jeuDuGardien);
    const g = poserSous(o, 'Gardien', ['gg'], C, GUILDE, 'gardien');
    resoudreAuSiege(o);
    poser(o, 'Ligue', 'l1', C, LIGUE, false);
    const r = rouvertAvec(o, (h) => h, jeuDuGardien);
    try {
      expect([ou(r, g), compagnieParId(r.partie.etat(), g)?.pilotage?.motif], 'de C, E à conquérir à 8 km : en D, le motif gardé par la save').toEqual([D, vise('conquerir', E)]);
      expect(choixDeLIA(r, g), 'défendre C derrière elle, à 4 km (2/2), passerait conquérir E à 4 km (1/2) : le motif gardé l’emporte').toEqual({ ordre: marche(3, E), motif: vise('conquerir', E) });
      resoudreAuSiege(r);
      expect(ou(r, g), 'à la cible').toBe(E);
      expect(choixDeLIA(r, g), 'à la cible, le motif gardé sort du choix : C, que la ligue a pris, à conquérir à 8 km').toEqual({ ordre: marche(3, D), motif: vise('conquerir', C) });
    } finally {
      r.partie.fermer();
    }
  });
});

describe('le but `defendre` lit les places de la compagnie (MyEdO/game#7129)', () => {
  const jeuDesGardiens = jeuAuxProfils({ defendre: auxButs({ defendre: 1 }), gardien: auxButs({ defendre: 1, chasser: 0.8 }) });

  it('sans motif de son profil, elle rentre à sa place : un établissement que tient sa faction, ou le lieu qui la déclare présente ; jamais le lieu d’une alliée', () => {
    const sansTenant = carteDesRefuges().places.map(({ presences: _p, ...p }) => p);
    const aLEtablissement: WorldMap = { ...carte(), places: sansTenant.map((p) => (p.id === D ? { ...p, services: [{ id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('commune', 8)] }, tenant: { faction: { id: LIGUE as never } } }] } : p)) } as never;
    const allieeSeule: WorldMap = { ...carte(), places: sansTenant };
    for (const [carteDuCas, attendu, cas] of [
      [aLEtablissement, { ordre: marche(1, C), motif: vise('defendre', D) }, 'l’établissement que tient la ligue en D'],
      [carteDesRefuges(), { ordre: marche(0, A), motif: vise('defendre', A) }, 'la présence déclarée en A, l’alliée en B passée'],
      [allieeSeule, { ordre: { verbe: 'tenir' } }, 'l’alliée en B seule : aucune place'],
    ] as const) {
      const o = lancerSur(carteDuCas, jeuDesGardiens);
      try {
        const ligue = poserSous(o, 'Ligue', ['l1'], B, LIGUE, 'defendre');
        expect(choixDeLIA(o, ligue), cas).toEqual(attendu);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('chez elle, un hostile dans sa portée, la compagnie qui défend et chasse chasse : sa place sans menace n’est qu’un dernier recours', () => {
    const o = lancerSur(carte(), jeuDesGardiens);
    try {
      const gardien = poserSous(o, 'Gardien', ['gg'], A, GUILDE, 'gardien');
      poser(o, 'Ligue', 'l1', E, LIGUE, false);
      expect(choixDeLIA(o, gardien)).toEqual({ ordre: marche(0, B), motif: vise('chasser', E) });
    } finally {
      o.partie.fermer();
    }
  });
});

/** La chaîne de `carte` sans tenant d'auteur, A déclarant la ligue présente et B tenu par l'alliée de la ligue. */
const carteDesRefuges = (): WorldMap => ({
  ...carte(),
  places: carte().places.map(({ tenant: _t, ...p }) => (p.id === A ? { ...p, presences: [LIGUE] } : p.id === B ? { ...p, tenant: { faction: { id: ALLIEE } } } : p)),
});
/** Les conquérants de trois recrues qui se replient sous la moitié de leur effectif. */
const REPLIEURS: ProfilDeCompagnie = { ...CONQUERANTS, effectif: 3, recrues: [0, 1, 2].map(() => CONQUERANTS.recrues[0]), ordres: { buts: { conquerir: 1 }, portee: 4, seuilDeRepli: 1 / 2 } };
/** Les recruteurs sans ordres, une recrue par jour, sous le tour d'un jour. */
const RECRUTEURS_D_UN_JOUR: JeuOuvert = (() => {
  const { ordres: _ordres, ...sedentaires } = RECRUTEURS;
  return { ...JEU_D_UN_JOUR, profilsDeCompagnie: { ...JEU_D_UN_JOUR.profilsDeCompagnie, recruteurs: { ...sedentaires, periode: MINUTES_PER_DAY } } };
})();
/** Les membres `morts` de la partie `o` tués, par sa sauvegarde rouverte sous le jeu `jeuOuvert`. */
const tues = (o: PartieAuGroupe, morts: readonly string[], jeuOuvert: JeuOuvert) => rouvertAvec(o, (h) => (morts.includes(h.id) ? { ...h, dead: true } : h), jeuOuvert);

const [S, H, N, N2, I] = ['s', 'h', 'n', 'n2', 'i'].map((id) => lieuDeTest(`vivres-${id}`));
/** La carte des vivres : S, sans Taille ni établissement ; H, agglomération que tient la guilde, à 4 km de S ; N,
 *  agglomération libre, à 8 km de S ; N2, agglomération libre, à 6 km de N ; I, l'auberge payante sans Taille, à 4 km de N. */
const carteDesVivres = (): WorldMap => {
  const auberge = { id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('commune', 8), couchageAPrix('repas', 3)] } };
  const lieu = (id: string, x: number, champs: object = {}) => ({ id, label: id, pos: { x, y: 0 }, scene: { id: `scene-${id}` }, ...champs });
  const route = (id: string, a: string, b: string, km: number) => ({ id, a: { id: a }, b: { id: b }, km, modes: ['pied'], ambush: COMBAT_DE_ROUTE });
  return {
    id: 'carte-des-vivres', label: 'Carte des vivres',
    places: [lieu(S, 0), lieu(H, 10, { taille: 2, tenant: { faction: { id: GUILDE } } }), lieu(N, 20, { taille: 2 }), lieu(N2, 30, { taille: 2 }), lieu(I, 40, { services: [auberge] })],
    routes: [route('s-h', S, H, 4), route('s-n', S, N, 8), route('n-n2', N, N2, 6), route('i-n', I, N, 4)],
  } as WorldMap;
};
/** Le membre affamé d'un jour. LDB 18 l.338 */
const affame = (h: Combatant): Combatant => ({ ...h, hunger: { days: 1, tests: 0, failures: 0 } });
/** Le membre Inconscient à 0 Blessure. LDB 18 l.15 */
const aTerre = (h: Combatant): Combatant => ({ ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] as never });
/** La ligue des conquérants, `debout` et `tombe`, posée à `lieu` sur la carte `vivres` (la carte des vivres), rouverte,
 *  `tombe` changé par `changer` et chaque membre à `brass` sous de cuivre (`aSous`). */
function ligueAuxVivres(lieu: string, changer: (h: Combatant) => Combatant, brass = 0, vivres = carteDesVivres()): { r: PartieAuGroupe; ligue: string } {
  const o = lancerSur(vivres);
  const ligue = poserSous(o, 'Ligue', ['debout', 'tombe'], lieu, LIGUE, 'conquerants');
  return { r: rouvertAvec(o, (h) => aSous(brass)(h.id === 'tombe' ? changer(h) : h)), ligue };
}
const versParRoute = (route: string, vers: string): OrdreDeCampagne => ({ verbe: 'deplacer', route, vers: { lieu: vers as never }, mode: 'pied' });

describe('le repli, le recrutement au lieu de la faction et la dissolution (MyEdO/game#5959)', () => {
  it('sous son seuil, la compagnie se replie vers le plus proche lieu de sa faction, au même calcul d’utilité ; sans refuge, elle garde ses buts', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    const neutre = poserSous(o, 'Neutre', ['n1', 'n2', 'n3'], D, NEUTRE, 'replieurs');
    const r = tues(o, ['r1', 'r2', 'n1', 'n2'], jeuOuvert);
    try {
      expect(choixDeLIA(r, ligue), 'un vivant sur trois, sous ⌈3 × 1/2⌉ : l’alliée en B à 8 km passe la présence en A à 12 km').toEqual({ ordre: marche(2, C), motif: vise('replier', B) });
      expect(choixDeLIA(r, neutre), 'la neutre, sans lieu de sa faction, ne conquiert pas D où se tient la ligue, qui ne lui est pas hostile : elle vise C').toEqual({ ordre: marche(2, C), motif: vise('conquerir', C) });
      resoudreAuSiege(r);
      expect(faitsDuTour(r).find((f) => f.genre === 'ordre' && f.compagnie.id === ligue)).toMatchObject({ vers: { id: C }, but: 'replier', cible: { id: B } });
    } finally {
      r.partie.fermer();
    }
  });

  it('au seuil, deux vivants sur trois, la compagnie poursuit ses buts', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    const r = tues(o, ['r1'], jeuOuvert);
    try {
      expect(choixDeLIA(r, ligue)).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('conquerir', D) });
    } finally {
      r.partie.fermer();
    }
  });

  it('une compagnie d’une faction posée sur la carte ne recrute qu’à un lieu de sa faction : où elle est présente, où son alliée tient ; une compagnie sans faction, partout', () => {
    const o = lancerSur(carteDesRefuges(), RECRUTEURS_D_UN_JOUR);
    try {
      const ailleurs = poserSous(o, 'Ligue en C', ['lc'], C, LIGUE, 'recruteurs');
      const presente = poserSous(o, 'Ligue en A', ['la'], A, LIGUE, 'recruteurs');
      const alliee = poserSous(o, 'Ligue en B', ['lb'], B, LIGUE, 'recruteurs');
      const errante = poserSous(o, 'Errants en C', ['ec'], C, null, 'recruteurs');
      resoudreAuSiege(o);
      expect([ailleurs, presente, alliee, errante].map((c) => effectifDeLaCompagnie(o.partie.etat(), c).length)).toEqual([1, 2, 2, 2]);
    } finally {
      o.partie.fermer();
    }
  });

  it('à la clôture du tour, la compagnie pilotée que la mort a vidée se dissout : elle sort de l’état, sa dissolution dite au journal où elle se tenait', () => {
    const o = lancerSur(carteDesRefuges());
    const videe = poser(o, 'Ligue', 'l1', E, LIGUE);
    const vivante = poser(o, 'Guilde', 'g1', A, GUILDE);
    const r = tues(o, ['l1'], JEU);
    try {
      resoudreAuSiege(r);
      expect(r.partie.etat().compagnies.map((c) => c.id)).toEqual([r.partie.etat().compagnieDuGroupe, vivante]);
      expect(faitsDuTour(r).filter((f) => f.genre === 'dissolution')).toEqual([{ genre: 'dissolution', numero: 1, compagnie: { id: videe, nom: 'Ligue' }, lieu: { id: E, nom: 'Lieu 4' } }]);
      expect(r.partie.etat().tourDeCampagne?.numero, 'le tour est clos').toBe(2);
    } finally {
      r.partie.fermer();
    }
  });

  it('ce que portaient la compagnie dissoute et son mort échoue à la clôture, chacun dit par son nom (MyEdO/game#7128)', () => {
    const o = lancerSur(carteDesRefuges());
    const videe = poser(o, 'Ligue', 'l1', E, LIGUE);
    const porte = (id: string, porteur: object) => ({ id, titre: id, texte: id, porteur });
    const r = tues(rouverteChangee(o, (data) => ({ ...data, objectives: [porte('du-mort', { heros: 'l1' }), porte('de-la-ligue', { compagnie: videe })] as never }), JEU), ['l1'], JEU);
    try {
      const nom = nomDe(membre(r, 'l1'));
      resoudreAuSiege(r);
      expect(r.partie.etat().compagnies.some((c) => c.id === videe), 'dissoute').toBe(false);
      expect(faitsDuTour(r).flatMap((f) => (f.genre === 'objectif-echoue' ? [[f.objectif.id, f.porteur?.nom]] : []))).toEqual([['du-mort', nom], ['de-la-ligue', 'Ligue']]);
    } finally {
      r.partie.fermer();
    }
  });

  it('dissoute la dernière compagnie de sa faction, le lieu que tient sa faction perd son tenant, sauf si une levée du réglage la nomme ; l’établissement garde le sien (MyEdO/game#7129)', () => {
    const comptoir = { lieu: E, etablissement: AUBERGE_PAYANTE };
    const aLaLigue: WorldMap = {
      ...carte(),
      places: carte().places.map((p) => (p.id === E ? { ...p, tenant: { faction: { id: LIGUE as never } }, services: [{ id: AUBERGE_PAYANTE, kind: { id: 'auberge' as never }, rest: { couchages: [couchageAPrix('commune', 8)] }, tenant: { faction: { id: LIGUE as never } } }] } : p)),
    } as never;
    for (const [jeuOuvert, tenantDuLieu, cas] of [
      [JEU, null, 'sans levée : le lieu libéré'],
      [jeuDeLevee(REGLAGE, 1_000, 10), { faction: { id: LIGUE } }, 'la ligue levée au réglage : le lieu gardé'],
    ] as const) {
      const o = lancerSur(aLaLigue, jeuOuvert);
      poser(o, 'Ligue', 'l1', E, LIGUE);
      const r = tues(o, ['l1'], jeuOuvert);
      try {
        resoudreAuSiege(r);
        expect(r.partie.etat().compagnies.some((c) => c.faction === LIGUE), `${cas} : la ligue dissoute`).toBe(false);
        expect([tenantDe(r.partie.etat(), { lieu: E }), tenantDe(r.partie.etat(), comptoir)], cas).toEqual([tenantDuLieu, { faction: { id: LIGUE } }]);
      } finally {
        r.partie.fermer();
      }
    }
  });

  it('au-dessus de son seuil, la compagnie sans le sou dont un membre hors de combat est privé travaille sur l’agglomération où elle se tient, motif replier (MyEdO/game#6112, MyEdO/game#7147)', () => {
    const { r, ligue } = ligueAuxVivres(N, (h) => affame(aTerre(h)));
    try {
      expect(choixDeLIA(r, ligue)).toEqual({ ordre: { verbe: 'travailler' }, motif: vise('replier', N) });
    } finally {
      r.partie.fermer();
    }
  });

  it('sur un lieu qui ne la nourrit pas, elle marche vers le plus proche lieu à l’abri qui la nourrit, et passe le lieu plus proche que tient un hostile, en ville comme hors de la ville (MyEdO/game#6112 ; MyEdO/game#7191)', () => {
    for (const [vivres, cas] of [[carteDesVivres(), 'hors de la ville'], [enVilleSur(carteDesVivres(), [H, N, N2]), 'en ville']] as const) {
      const { r, ligue } = ligueAuxVivres(S, (h) => affame(aTerre(h)), 0, vivres);
      try {
        expect(choixDeLIA(r, ligue), `${cas}, H, à 4 km, tenu par la guilde : N, à 8 km`).toEqual({ ordre: versParRoute('s-n', N), motif: vise('replier', N) });
      } finally {
        r.partie.fermer();
      }
    }
  });

  it('nourri, le membre hors de combat ne la retient pas : elle reprend ses buts, et sans le sou travaille où elle se tient (MyEdO/game#6112, MyEdO/game#7147)', () => {
    const { r, ligue } = ligueAuxVivres(N, aTerre);
    try {
      expect(choixDeLIA(r, ligue), 'elle conquiert N, libre, où elle se tient').toEqual({ ordre: { verbe: 'travailler' }, motif: vise('conquerir', N) });
    } finally {
      r.partie.fermer();
    }
  });

  it('vaincue, elle quitte son lieu même s’il la nourrit (MyEdO/game#6112)', () => {
    const { r: posee, ligue } = ligueAuxVivres(N, (h) => affame(aTerre(h)));
    const r = rouverteChangee(posee, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === ligue ? { ...c, vaincue: true as const } : c)) }), JEU);
    try {
      expect(choixDeLIA(r, ligue), 'N exclu : N2, à 6 km').toEqual({ ordre: versParRoute('n-n2', N2), motif: vise('replier', N2) });
    } finally {
      r.partie.fermer();
    }
  });

  it('sur un lieu à auberge sans Taille, la compagnie sans le sou n’y tient pas : elle gagne le lieu habité le plus proche ; sa bourse couvrant la note, elle y tient (MyEdO/game#6112)', () => {
    const sansLeSou = ligueAuxVivres(I, (h) => affame(aTerre(h)), 0);
    try {
      expect(choixDeLIA(sansLeSou.r, sansLeSou.ligue)).toEqual({ ordre: versParRoute('i-n', N), motif: vise('replier', N) });
    } finally {
      sansLeSou.r.partie.fermer();
    }
    const couverte = ligueAuxVivres(I, (h) => affame(aTerre(h)), 100);
    try {
      expect(choixDeLIA(couverte.r, couverte.ligue)).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('replier', I) });
    } finally {
      couverte.r.partie.fermer();
    }
  });
});

/** Les conquérants sans ordres : ils tiennent leur lieu. */
const SEDENTAIRES: ProfilDeCompagnie = (({ ordres: _ordres, ...p }) => p)(CONQUERANTS);
/** Le jeu des sédentaires dont le réglage `reglage` lève la ligue sous les sédentaires, au rythme `rythme` et au plafond
 *  `plafond`. */
const jeuDeLevee = (reglage: ReglageDuTour, rythme: DureeEnJours, plafond: number): JeuOuvert => ({
  ...jeuAuxProfils({ sedentaires: SEDENTAIRES }),
  reglageDuTour: { ...reglage, levees: { [LIGUE]: { profil: 'sedentaires', label: 'Levée de la ligue', rythme, plafond } } },
});
const leveesDuTour = (o: PartieAuGroupe, numero: number) => faitsDuTour(o).filter((f) => f.genre === 'levee' && f.numero === numero);

describe('les levées (MyEdO/game#5959)', () => {
  it('la levée est échue au tour dont la fenêtre franchit un multiple de son rythme, et pas avant', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(REGLAGE, 1, 10));
    try {
      const fenetres: { franchit: boolean; levees: number }[] = [];
      for (let numero = 1; numero <= 4; numero++) {
        const debut = o.partie.etat().tourDeCampagne!.debut;
        resoudreAuSiege(o);
        const fin = o.partie.etat().gameTime;
        fenetres.push({ franchit: Math.floor(fin / MINUTES_PER_DAY) > Math.floor(debut / MINUTES_PER_DAY), levees: leveesDuTour(o, numero).length });
      }
      expect(fenetres.map((f) => f.levees), 'une levée au seul tour qui franchit minuit').toEqual(fenetres.map((f) => (f.franchit ? 1 : 0)));
      expect(new Set(fenetres.map((f) => f.franchit)), 'quatre tours de 8 h : des fenêtres qui franchissent minuit et d’autres non').toEqual(new Set([true, false]));
    } finally {
      o.partie.fermer();
    }
  });

  it('chaque compagnie levée porte un nom à elle, le premier nu, les suivants numérotés à partir de 2 (MyEdO/game#7576)', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 3));
    try {
      for (let numero = 1; numero <= 3; numero++) resoudreAuSiege(o);
      expect(o.partie.etat().compagnies.filter((c) => c.faction === LIGUE && c.label.startsWith('Levée')).map((c) => c.label))
        .toEqual(['Levée de la ligue', 'Levée de la ligue 2', 'Levée de la ligue 3']);
    } finally {
      o.partie.fermer();
    }
  });

  it('un rythme d’une semaine compte la semaine du calendrier : sur `joursParSemaine` tours d’un jour, la levée tombe au seul tour qui franchit un multiple de `minutesParSemaine` (MyEdO/game#7091)', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, { semaines: 1 }, 100));
    try {
      const { catalogue } = o.partie.etat();
      const semaine = minutesParSemaine(catalogue);
      const fenetres: { franchit: boolean; levees: number }[] = [];
      for (let numero = 1; numero <= joursParSemaine(catalogue); numero++) {
        const debut = o.partie.etat().tourDeCampagne!.debut;
        resoudreAuSiege(o);
        const fin = o.partie.etat().gameTime;
        fenetres.push({ franchit: Math.floor(fin / semaine) > Math.floor(debut / semaine), levees: leveesDuTour(o, numero).length });
      }
      expect(fenetres.map((f) => f.levees), 'une levée au seul tour qui franchit une semaine').toEqual(fenetres.map((f) => (f.franchit ? 1 : 0)));
      expect(fenetres.filter((f) => f.franchit), 'une semaine de tours d’un jour en franchit une').toHaveLength(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous son plafond seulement, la faction lève une compagnie par échéance, chacune sous un id neuf', () => {
    const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 3));
    try {
      poserSous(o, 'Ligue', ['l1'], C, LIGUE, 'sedentaires');
      // Lues au journal tour par tour : les dés de chaque levée y entrent aussi, et il ne garde que ses dernières lignes.
      const parTour = [1, 2, 3].map((n) => {
        resoudreAuSiege(o);
        return leveesDuTour(o, n).length;
      });
      expect(parTour, 'une compagnie posée, plafond 3 : deux levées, puis rien').toEqual([1, 1, 0]);
      const levees = o.partie.etat().compagnies.filter((c) => c.label.startsWith('Levée de la ligue'));
      expect(new Set(levees.map((c) => c.id)).size).toBe(2);
      expect(o.partie.etat().compagnies.filter((c) => c.faction === LIGUE)).toHaveLength(3);
    } finally {
      o.partie.fermer();
    }
  });

  it('un tour d’une semaine lève autant de compagnies que `joursParSemaine` tours d’un jour, chacune sous le plafond (MyEdO/game#7009)', () => {
    /** Les compagnies de la ligue levées par les tours de `jours` jours chacun joués jusqu'à une semaine, au rythme d'un
     *  jour et au plafond `plafond`, et les compagnies que nomme un fait `levee`, relevées à chaque écriture : le journal ne
     *  garde que ses dernières lignes. */
    const leveesAuxTours = (jours: (J: number) => number, plafond: number) => {
      const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, plafond));
      const J = joursParSemaine(o.partie.etat().catalogue);
      const r = rouvertAvec(o, (h) => h, jeuDeLevee({ ...REGLAGE, duree: jours(J) * MINUTES_PER_DAY }, 1, plafond));
      const faits = new Set<string>();
      const desabonner = r.partie.abonner((e) => {
        for (const x of e.journal) if (x.sorte === 'tour' && x.fait.genre === 'levee') faits.add(x.fait.compagnie.id);
      });
      try {
        for (let n = 0; n < J / jours(J); n++) resoudreAuSiege(r);
        return { J, compagnies: r.partie.etat().compagnies.filter((c) => c.faction === LIGUE).length, faits: faits.size };
      } finally {
        desabonner();
        r.partie.fermer();
      }
    };
    const semaine = leveesAuxTours((J) => J, 100);
    expect(semaine.compagnies, 'un tour d’une semaine au rythme d’un jour : une levée par jour franchi').toBe(semaine.J);
    expect(semaine.faits, 'chacune son fait `levee`').toBe(semaine.J);
    expect(leveesAuxTours(() => 1, 100).compagnies, 'autant que ses tours d’un jour').toBe(semaine.compagnies);
    expect(leveesAuxTours((J) => J, 3).compagnies, 'sous un plafond de 3 : trois, puis rien').toBe(3);
  });

  it('la levée se tient au lieu de la faction où elle compte le moins de compagnies, sans hostile vivant, égalité par l’ordre de la carte ; fait `levee` au journal', () => {
    const leveeSur = (poser: (o: PartieOuverte) => void) => {
      const o = lancerSur(carteDesRefuges(), jeuDeLevee(JEU_D_UN_JOUR.reglageDuTour!, 1, 10));
      try {
        poser(o);
        resoudreAuSiege(o);
        const [fait] = leveesDuTour(o, 1);
        const c = fait?.genre === 'levee' ? compagnieParId(o.partie.etat(), fait.compagnie.id) : undefined;
        return { fait, c: c && { faction: c.faction, lieu: c.position?.lieu, profil: c.pilotage?.profil, effectif: effectifDeLaCompagnie(o.partie.etat(), c.id).length } };
      } finally {
        o.partie.fermer();
      }
    };
    const egalite = leveeSur(() => {});
    expect(egalite.fait, 'A et B à zéro compagnie de la ligue : A, premier à la carte').toMatchObject({ genre: 'levee', numero: 1, compagnie: { nom: 'Levée de la ligue' }, lieu: { id: A, nom: 'Lieu 0' } });
    expect(egalite.c, 'posée à son lieu, ralliée, pilotée sous son profil et engagée à son effectif').toEqual({ faction: LIGUE, lieu: A, profil: 'sedentaires', effectif: 1 });
    expect(leveeSur((o) => void poserSous(o, 'Ligue', ['l1'], A, LIGUE, 'sedentaires')).fait, 'la ligue compte une compagnie en A : B').toMatchObject({ lieu: { id: B } });
    expect(leveeSur((o) => {
      poserSous(o, 'Ligue', ['l1'], A, LIGUE, 'sedentaires');
      poserSous(o, 'Guilde', ['g1'], B, GUILDE, 'sedentaires');
    }).fait, 'la guilde hostile vivante en B l’exclut : A').toMatchObject({ lieu: { id: A } });
  });

  it('l’ouverture et le lancement d’un projet refusent une levée d’une faction hors catalogue, d’un profil non déclaré, d’un rythme ou d’un plafond non entier ou nul', () => {
    const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
    const levee = { profil: 'conquerants', label: 'Levée', rythme: { semaines: 1 }, plafond: 2 };
    const ouvrir = (levees: ReglageDuTour['levees']) => ouvrirAuGroupe(ENTREES, jeu({ ...REGLAGE, levees }), () => {}, 0, {
      campaignDoc: { scenes, startSceneId: scenes[0].id, narratif: emptyNarratif(), projet: { id: 'tour' } }, worldMap: carte(), screen: 'campaign',
    });
    const absente = 'faction-absente' as typeof LIGUE;
    expect(() => ouvrir({ [absente]: levee })).toThrow(t('refus.leveeFactionInconnue', { faction: absente }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, profil: 'inconnu' } })).toThrow(t('refus.leveeProfilInconnu', { faction: LIGUE, profil: 'inconnu' }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, rythme: 0 } })).toThrow(t('refus.leveeRythmeNonEntier', { faction: LIGUE, rythme: 0 }));
    expect(() => ouvrir({ [LIGUE]: { ...levee, plafond: 1.5 } })).toThrow(t('refus.leveePlafondNonEntier', { faction: LIGUE, plafond: 1.5 }));
    const lancer = () => ouvrirLeLancement(ENTREES, jeu({ ...REGLAGE, levees: { [LIGUE]: { ...levee, rythme: -7 } } }), () => lancementDuProjet({ scenes, worldMap: carte(), narratif: emptyNarratif() }, [], scenes[0].id, null), () => {});
    expect(lancer, 'jugé au lancement du projet').toThrow(t('refus.leveeRythmeNonEntier', { faction: LIGUE, rythme: -7 }));
    expect(jeuBranche()).toBeNull();
    ouvrir({ [LIGUE]: levee }).partie.fermer();
  });
});

/** Les membres `tombes` de la partie `o` Inconscients à 0 Blessure, par sa sauvegarde rouverte sous le jeu `jeuOuvert`.
 *  LDB 18 l.15 */
const inconscients = (o: PartieAuGroupe, tombes: readonly string[], jeuOuvert: JeuOuvert = JEU) => rouvertAvec(o, (h) => (tombes.includes(h.id)
  ? { ...h, wounds: { ...h.wounds, current: 0 }, conditions: [{ id: 'inconscient', value: 1 }] as never }
  : h), jeuOuvert);

describe('les crans d’hostilité et la ville (DSLF 060 l.49-51 ; Lustria 18 l.11-17 ; Lustria 20 l.9 ; MyEdO/game#7191)', () => {
  it('au lieu, la rivale ne se bat jamais ; l’hostile se bat hors de la ville, jamais en ville ; celle en guerre se bat partout', () => {
    const rencontres = (c: WorldMap, autre: string, faction: string) => {
      const o = lancerSur(c);
      try {
        const x = poser(o, 'X', 'x1', C, faction, false);
        const y = poser(o, 'Y', 'y1', C, autre, false);
        const rs = rencontresDuMonde(o.partie.etat());
        return rs.length === 0 ? 'aucune' : JSON.stringify(rs) === JSON.stringify([{ lieu: { lieu: C }, camps: [[x], [y]] }]) ? 'combat' : rs;
      } finally {
        o.partie.fermer();
      }
    };
    const releve = [carte(), enVilleSur(carte())].map((c) => [rencontres(c, GUILDE, JALOUSE), rencontres(c, LIGUE, RIVALE), rencontres(c, GUILDE, BELLIGERANTE)]);
    expect(releve, '[hors de la ville, en ville] × [rivale, hostile, en guerre]').toEqual([['aucune', 'combat', 'combat'], ['aucune', 'aucune', 'combat']]);
  });

  it('sur une route de la cité entre deux lieux hors de la ville, l’hostile croise sans se battre et gagne son bout ; celle en guerre s’y bat au croisement', () => {
    const croise = (faction: string) => {
      const o = lancerSur(enVilleSur(carteDuChemin(8), [XY]));
      const a = poser(o, 'Guilde', 'ga', X, GUILDE, false);
      const b = poser(o, 'Autre', 'ob', Y, faction, false);
      const r = avecLesMouvements(o, { ga: 4, ob: 4 });
      try {
        const { debut } = r.partie.etat().tourDeCampagne!;
        expect(ordonnerAuSiege(r, a, parXY(Y)).issue).toBe('appliquee');
        expect(ordonnerAuSiege(r, b, parXY(X)).issue).toBe('appliquee');
        resoudreAuSiege(r);
        return { rencontres: r.partie.etat().tourDeCampagne!.rencontres.map(({ fait: _f, ...x }) => x), lieux: [ou(r, a), ou(r, b)], debut, a, b };
      } finally {
        r.partie.fermer();
      }
    };
    expect(croise(LIGUE), 'l’hostile').toMatchObject({ rencontres: [], lieux: [Y, X] });
    const guerre = croise(BELLIGERANTE);
    expect(guerre.rencontres, 'en guerre').toEqual([{ route: XY, minute: guerre.debut + 60, camps: [[guerre.a], [guerre.b]] }]);
  });

  it('en ville, le lieu que tient une faction hostile reste à prendre pour la conquête et la prise sans combat ; une compagnie de cette faction qui s’y tient, sans se battre, l’en garde', () => {
    const cite = enVilleSur(carte());
    const vise = lancerSur(cite);
    try {
      const conquerant = poser(vise, 'Conquérant', 'lc', D, LIGUE);
      expect(choixDeLIA(vise, conquerant), 'D, que tient la guilde, où elle se tient').toEqual({ ordre: { verbe: 'tenir' }, motif: { but: 'conquerir', cible: { lieu: D } } });
    } finally {
      vise.partie.fermer();
    }
    const prend = lancerSur(cite);
    try {
      poser(prend, 'Ligue en A', 'la', A, LIGUE, false);
      poser(prend, 'Ligue en B', 'lb', B, LIGUE, false);
      poser(prend, 'Guilde en B', 'gb', B, GUILDE, false);
      resoudreAuSiege(prend);
      expect(prend.partie.etat().tourDeCampagne!.rencontres, 'aucune rencontre en ville').toEqual([]);
      expect([A, B].map((lieu) => tenantDe(prend.partie.etat(), { lieu })), 'A passe à la ligue ; B, où se tient la guilde, lui reste').toEqual([{ faction: { id: LIGUE } }, { faction: { id: GUILDE } }]);
    } finally {
      prend.partie.fermer();
    }
  });
});

describe('la rencontre de lieu se dénoue (MyEdO/game#6081)', () => {
  it('une compagnie dont tous les membres sont hors de combat n’entre en aucune rencontre ; debout, elle y entre', () => {
    const o = lancerSur(carte(), JEU_D_UN_JOUR);
    const guilde = poser(o, 'Guilde', 'g1', D, GUILDE, false);
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE, false);
    const r = avecLesMouvements(rouvertAvec(inconscients(o, ['l1']), sachant('resistance', undefined, 60)), {}, {}, ['l1'], JEU_D_UN_JOUR);
    try {
      expect(rencontresDuMonde(r.partie.etat()), 'la ligue tombée').toEqual([]);
      resoudreAuSiege(r);
      expect(membre(r, 'l1').conditions.some((c) => c.id === 'inconscient'), 'revenue à elle par la Récupération de la nuit (LDB 18 l.15)').toBe(false);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'la ligue debout').toEqual([{ lieu: { lieu: D }, camps: [[guilde], [ligue]], fait: expect.any(Number) }]);
    } finally {
      r.partie.fermer();
    }
  });

  it('les camps sont cohérents : aucun n’a de paire hostile, chaque compagnie du second est hostile à tout le premier ; la tierce hostile aux deux attend, la neutre n’entre pas', () => {
    const o = lancerSur(carte());
    const g1 = poser(o, 'Guilde 1', 'g1', E, GUILDE, false);
    const l1 = poser(o, 'Ligue', 'l1', E, LIGUE, false);
    poser(o, 'Rivale', 'r1', E, RIVALE, false);
    poser(o, 'Neutre', 'n1', E, NEUTRE, false);
    const g2 = poser(o, 'Guilde 2', 'g2', E, GUILDE, false);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: E }, camps: [[g1, g2], [l1]], fait: expect.any(Number) }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('le vaincu qui garde un membre debout quitte le lieu de sa défaite à son prochain ordre, vers un refuge de sa faction ; le vainqueur prend le lieu', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const guilde = poserSous(o, 'Guilde', ['g1', 'g2', 'g3'], A, GUILDE, 'replieurs');
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], A, LIGUE, 'replieurs');
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: A }, camps: [[guilde], [ligue]], fait: expect.any(Number) }]);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(tenantDe(o.partie.etat(), { lieu: A }), 'la guilde prend A').toEqual({ faction: { id: GUILDE } });
      expect([compagnieParId(o.partie.etat(), guilde)?.vaincue, compagnieParId(o.partie.etat(), ligue)?.vaincue]).toEqual([undefined, true]);
      expect(rencontresDuMonde(o.partie.etat()), 'la ligue vaincue, hors de lice, ne rejoue pas la rencontre').toEqual([]);
      expect(choixDeLIA(o, ligue), 'A, où la ligue reste présente, exclu : l’alliée en B à 4 km').toEqual({ ordre: marche(0, B), motif: vise('replier', B) });
      resoudreAuSiege(o);
      expect(faitsDuTour(o).find((f) => f.genre === 'ordre' && f.numero === 2 && f.compagnie.id === ligue)).toMatchObject({ vers: { id: B }, but: 'replier', cible: { id: B } });
      expect(compagnieParId(o.partie.etat(), ligue)?.vaincue, 'le départ retire la défaite').toBeUndefined();
    } finally {
      o.partie.fermer();
    }
  });

  it('sans refuge, le vaincu gagne l’abri le plus proche, sans hostile ni tenant hostile ; une impasse ne fait partir personne', () => {
    const o = lancerSur(carte());
    const guilde = poser(o, 'Guilde', 'g1', D, GUILDE, false);
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE);
    try {
      resoudreAuSiege(o);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'impasse'))).issue).toBe('appliquee');
      expect([compagnieParId(o.partie.etat(), guilde)?.vaincue, compagnieParId(o.partie.etat(), ligue)?.vaincue], 'l’impasse').toEqual([undefined, undefined]);
      expect(choixDeLIA(o, ligue), 'après l’impasse, la ligue conquiert D où elle se tient').toEqual({ ordre: { verbe: 'tenir' }, motif: vise('conquerir', D) });
      resoudreAuSiege(o);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(choixDeLIA(o, ligue), 'A à C tenus par la guilde, D exclu : E, libre, à 4 km').toEqual({ ordre: marche(3, E), motif: vise('replier', E) });
    } finally {
      o.partie.fermer();
    }
  });

  it('un repli n’entre dans aucun lieu à compagnie hostile : la route du refuge passe par l’ennemi, le vaincu gagne l’abri', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const guilde = poserSous(o, 'Guilde', ['g1', 'g2', 'g3'], D, GUILDE, 'replieurs');
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    poser(o, 'Guilde postée', 'gp', C, GUILDE, false);
    try {
      resoudreAuSiege(o);
      expect(o.partie.etat().tourDeCampagne!.rencontres).toEqual([{ lieu: { lieu: D }, camps: [[guilde], [ligue]], fait: expect.any(Number) }]);
      expect(avecSesReprises(o, o.partie.rendreLaRencontre(rapportDeLaRencontre(o.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect(choixDeLIA(o, ligue), 'A et B derrière la guilde postée en C : E, libre, à 4 km').toEqual({ ordre: marche(3, E), motif: vise('replier', E) });
    } finally {
      o.partie.fermer();
    }
  });

  it('le vaincu tout entier hors de combat est vaincu : il tient à terre sans rejouer la rencontre, puis, relevé, gagne l’abri', () => {
    const o = lancerSur(carte());
    const guilde = poser(o, 'Guilde', 'g1', D, GUILDE, false);
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE);
    let r: PartieAuGroupe = o;
    try {
      resoudreAuSiege(o);
      r = inconscients(o, ['l1']);
      expect(avecSesReprises(r, r.partie.rendreLaRencontre(rapportDeLaRencontre(r.partie.etat(), 'victoire'))).issue).toBe('appliquee');
      expect([compagnieParId(r.partie.etat(), guilde)?.vaincue, compagnieParId(r.partie.etat(), ligue)?.vaincue]).toEqual([undefined, true]);
      expect(choixDeLIA(r, ligue), 'à terre, elle tient').toEqual({ ordre: { verbe: 'tenir' } });
      resoudreAuSiege(r);
      expect(r.partie.etat().tourDeCampagne!.rencontres, 'vaincue à D, hors de lice').toEqual([]);
      r = rouvertAvec(r, (h) => (h.id === 'l1' ? { ...h, wounds: { ...h.wounds, current: 1 }, conditions: [] } : h));
      expect(rencontresDuMonde(r.partie.etat()), 'relevée, toujours vaincue à D').toEqual([]);
      expect(choixDeLIA(r, ligue), 'A à C tenus par la guilde, D exclu : E, libre, à 4 km').toEqual({ ordre: marche(3, E), motif: vise('replier', E) });
    } finally {
      r.partie.fermer();
    }
  });

  it('le seuil de repli compte les membres debout, et la marche va au pas des membres debout, qui portent les autres', () => {
    const jeuOuvert = jeuAuxProfils({ replieurs: REPLIEURS });
    const o = lancerSur(carteDesRefuges(), jeuOuvert);
    const ligue = poserSous(o, 'Ligue', ['r1', 'r2', 'r3'], D, LIGUE, 'replieurs');
    const r = inconscients(o, ['r1', 'r2'], jeuOuvert);
    try {
      expect(choixDeLIA(r, ligue), 'un debout sur trois, sous ⌈3 × 1/2⌉').toEqual({ ordre: marche(2, C), motif: vise('replier', B) });
      resoudreAuSiege(r);
      expect(ou(r, ligue), 'elle a marché jusqu’en C').toBe(C);
    } finally {
      r.partie.fermer();
    }
  });

  it('la save refuse une défaite hors de toute position ou d’une autre valeur que `true`, et une route finie hors de sa forme', () => {
    const o = lancerSur(carte());
    const ligue = poser(o, 'Ligue', 'l1', D, LIGUE, false);
    try {
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      const lire = (changer: (c: object) => object) => lireSave(JSON.stringify({ ...save, data: { ...save.data, compagnies: save.data.compagnies!.map((c) => (c.id === ligue ? changer(c) : c)) } }), null);
      expect(typeof lire((c) => ({ ...c, vaincue: true })), 'vaincue à son lieu').toBe('object');
      expect(lire((c) => ({ ...c, vaincue: true, position: null })), 'hors de toute position').toBe('sceneInvalide');
      expect(lire((c) => ({ ...c, vaincue: false })), 'autre valeur').toBe('sceneInvalide');
      expect([[], [{ route: 'r', jour: 3 }, { route: 'r', jour: 3, heures: 2 }], [{ route: 'r', jour: 3 }, { route: 'r', jour: -1 }], [{ jour: 3 }], { route: 'r', jour: 3 }].map((routesFinies) => typeof lire((c) => ({ ...c, routesFinies }))), 'les routes finies').toEqual(['object', 'object', 'string', 'string', 'string']);
    } finally {
      o.partie.fermer();
    }
  });
});

describe('les compagnies tenues par un siège (MyEdO/game#5221, lot B1)', () => {
  /** La table de trois sièges de l'hôte, le siège 2 au rôle MJ si `gmSeat` est posé, par le verbe de l'hôte. */
  function asseoir(o: PartieAuGroupe, gmSeat: 2 | null): void {
    o.partie.etat().poserLeReseau({ ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Anna', 2: 'Bruno' } });
    if (gmSeat !== null) o.partie.etat().affecterLeSiegeMJ(gmSeat);
  }
  /** Le siège `siege` joue le verbe `type` par la porte des intentions d'un siège. */
  const auSiegeN = (o: PartieAuGroupe, siege: number, type: string, args: unknown[] = []) => o.partie.envoyer({ type, args, siege } as never);

  type Kind = Combatant['kind'];
  /** La matrice de tenue : `kind` du membre au combat, compagnie attribuée au siège 1 ou non, `gmSeat` nul ou 2, porteur le
   *  membre ou sa possession. MyEdO/game#6358 */
  const MATRICE = (['heros', 'ennemi'] as const).flatMap((kind) => [false, true].flatMap((attribuee) =>
    ([null, 2] as const).flatMap((gmSeat) => (['membre', 'possession'] as const).map((porteur) =>
      [`${kind}, ${attribuee ? 'au siège 1' : 'non attribuée'}, gmSeat ${gmSeat ?? 'nul'}, ${porteur}`, kind, attribuee, gmSeat, porteur] as const))));

  it.each(MATRICE)('tenue : %s', (_cas, kind: Kind, attribuee, gmSeat, porteur) => {
    const { o, h } = partieDuTour();
    try {
      const rivaux = poser(o, 'Rivaux', 'r1', D, null, false);
      asseoir(o, gmSeat);
      if (attribuee) o.partie.etat().affecterLaCompagnieAuSiege(h, 1);
      const monture = o.partie.etat().ajouterLaPossession({ ownerId: 'h1', nature: 'vehicule', vehicleId: 'vehicule-de-test', location: { kind: 'avec-son-proprietaire' }, items: [] });
      const errants = { compagnie: h, membres: ['h1'] };
      const autres = { compagnie: rivaux, membres: ['r1'] };
      o.partie.entrer({ scene: sceneDu(D), combat: { rencontre: REGLAGE.rencontre, camps: kind === 'heros' ? { groupe: [errants], adverses: [autres] } : { groupe: [autres], adverses: [errants] } } });
      const s = o.partie.etat();
      const membre = garanti(actorIn(s, 'h1'), 'h1', 'membre au combat');
      const id = porteur === 'membre' ? 'h1' : monture;
      const attendu = attribuee ? 1 : gmSeat ?? 0;
      expect({ kind: membre.kind, siegeDe: siegeDe(s, id), seatOwns: [0, 1, 2].filter((x) => seatOwns(s, x, id)), ownsLocal: ownsLocal(s, id), jetSurfaced: jetSurfaced(s, membre), aiDriven: aiDriven(s, membre) }).toEqual({
        kind, siegeDe: attendu, seatOwns: [attendu], ownsLocal: attendu === s.net.mySeat,
        jetSurfaced: kind === 'heros' || attribuee || gmSeat !== null, aiDriven: kind === 'heros' || attribuee || gmSeat === null,
      });
    } finally {
      o.partie.fermer();
    }
  });

  /** Camp × siège × présence : Anna et une alliée de l'IA contre Bruno et une alliée de l'IA. MyEdO/game#6358 */
  const PRESENCES = ['present', 'absent', 'parti'] as const;
  const DUELS = PRESENCES.flatMap((anna) => PRESENCES.flatMap((bruno) => ([null, 0] as const).map((gmSeat) => [anna, bruno, gmSeat] as const)));

  it.each(DUELS)('deux contre deux, Anna %s, Bruno %s, gmSeat %s : chaque joueur présent mène sa bande, l’IA les autres', (anna, bruno, gmSeat) => {
    const { o } = partieDuTour();
    try {
      const [a, ia, b, ib] = [poser(o, 'Bande d’Anna', 'a1', C, GUILDE, false), poser(o, 'Alliée d’Anna', 'a2', C, GUILDE), poser(o, 'Bande de Bruno', 'b1', C, RIVALE, false), poser(o, 'Alliée de Bruno', 'b2', C, RIVALE)];
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(a, 1);
      o.partie.etat().affecterLaCompagnieAuSiege(b, 2);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[a, ia], [b, ib]] }]);
      const engagee = (compagnie: string, membre: string) => ({ compagnie, membres: [membre] });
      o.partie.entrer({ scene: sceneDu(C), combat: { rencontre: REGLAGE.rencontre, camps: { groupe: [engagee(a, 'a1'), engagee(ia, 'a2')], adverses: [engagee(b, 'b1'), engagee(ib, 'b2')] } } });
      const { net } = o.partie.etat();
      let table = { ...net, gmSeat: gmSeat ?? undefined, presence: Object.fromEntries([[1, anna], [2, bruno]].filter(([, p]) => p !== 'parti')) } as typeof net;
      for (const [siege, p] of [[1, anna], [2, bruno]] as const) if (p === 'parti') table = fermerLeSiege(table, siege);
      o.partie.etat().poserLeReseau(table);
      const s = o.partie.etat();
      expect(tableTotale(['a1', 'a2', 'b1', 'b2'], (id) => siegeDuCombattant(s, garanti(actorIn(s, id), id, 'combattant')))).toEqual({
        a1: anna === 'present' ? 1 : null, a2: null, b1: bruno === 'present' ? 2 : gmSeat, b2: null,
      });
    } finally {
      o.partie.fermer();
    }
  });

  it('gmSeat posé : une compagnie non attribuée tient le siège du monde, seul le siège 2 l’ordonne, et elle ne bloque pas la résolution', () => {
    const { o, h } = partieDuTour();
    try {
      asseoir(o, 2);
      expect(siegesEnAttente(o.partie.etat())).toEqual([]);
      expect([0, 1].map((siege) => auSiegeN(o, siege, 'ordonner', [h, { verbe: 'tenir' }]).issue)).toEqual(['refusee', 'refusee']);
      expect(o.partie.etat().tourDeCampagne!.ordres[h]).toBeUndefined();
      expect(avecSesReprises(o, auSiegeN(o, 2, 'resoudreLeTour')).issue).toBe('appliquee');
      expect([o.partie.etat().tourDeCampagne!.numero, ou(o, h)], 'le tour clos, les Errants tiennent sans ordre').toEqual([2, D]);
      expect(auSiegeN(o, 2, 'ordonner', [h, { verbe: 'tenir' }]).issue).toBe('appliquee');
      expect(o.partie.etat().tourDeCampagne!.ordres[h]).toEqual({ verbe: 'tenir' });
    } finally {
      o.partie.fermer();
    }
  });

  it('une recrue engagée dans une compagnie du siège 1 est tenue par le siège 1, sans attribution de héros', () => {
    const { o, h } = partieDuTour();
    try {
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(h, 1);
      o.partie.etat().recruterLeHeros(engage('recrue'), h);
      expect(siegeDe(o.partie.etat(), 'recrue')).toBe(1);
    } finally {
      o.partie.fermer();
    }
  });

  it('le siège 1 ordonne sa compagnie et se voit refuser celle du siège du monde ; le tour attend le siège 1, nommé, jusqu’à son ordre', () => {
    const { o: neuve, h } = partieDuTour();
    let o: PartieAuGroupe = neuve;
    try {
      const anna = poser(o, 'Bande d’Anna', 'a1', C, null, false);
      o = avecLesMouvements(rouvertAvec(o, (m) => (m.id === 'a1' ? { ...m, wounds: { ...m.wounds, current: 1 } } : m)), {}, {}, ['a1'], JEU_D_UN_JOUR);
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(siegesEnAttente(o.partie.etat())).toEqual([1]);
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'ordresAttendus', sieges: [nomDuSiege(o.partie.etat().net, 1)] });
      expect([auSiegeN(o, 1, 'ordonner', [h, { verbe: 'tenir' }]).issue, auSiegeN(o, 0, 'ordonner', [anna, { verbe: 'tenir' }]).issue]).toEqual(['refusee', 'refusee']);
      expect(auSiegeN(o, 1, 'ordonner', [anna, marche(1, B)]).issue).toBe('appliquee');
      const [{ compagnie, offre, ordre }] = ordresDuSiege(o.partie.etat(), 1);
      expect([compagnie, ordre, offre.map((x) => (x.verbe === 'deplacer' ? x.vers.lieu : x.verbe))]).toEqual([anna, marche(1, B), ['tenir', 'embusquer', 'embusquer', B, D]]);
      expect(siegesEnAttente(o.partie.etat())).toEqual([]);
      expect(refusAuSiege(o, 'resoudreLeTour')).toBeNull();
      expect(o.partie.etat().pendingCascade, 'la récupération de sa blessée s’ouvre à l’écran (MyEdO/game#6356)').not.toBeNull();
      draineLeTour(o);
      expect(ou(o, anna)).toBe(B);
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie du siège 1 hostile à une compagnie de l’IA au même lieu tient le premier camp, même venue après (lot B2, test 5)', () => {
    const { o } = partieDuTour();
    try {
      const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
      const anna = poser(o, 'Bande d’Anna', 'a1', C, GUILDE, false);
      asseoir(o, null);
      expect(rencontresDuMonde(o.partie.etat()), 'non attribuée, la bande d’Anna est au monde et suit l’ordre des compagnies').toEqual([{ lieu: { lieu: C }, camps: [[ia], [anna]] }]);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[anna], [ia]] }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('une compagnie présente que nul camp n’admet se rallie à la fin du camp dont sa faction tient une compagnie pour alliée ; une neutre reste hors des camps (Lustria 18 l.13 ; MyEdO/game#7129)', () => {
    const { o } = partieDuTour();
    try {
      const alliee = poser(o, 'Alliée', 'a1', C, ALLIEE);
      const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
      poser(o, 'Neutres', 'n1', C, NEUTRE);
      const ligue = poser(o, 'Ligue', 'l9', C, LIGUE);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue, alliee]] }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('le ralliement se lit contre les camps du partage, quel que soit l’ordre des compagnies : l’alliée d’une ralliée et l’alliée des deux camps restent hors (Lustria 18 l.17 ; MyEdO/game#7129)', () => {
    for (const [tierce, ordre] of [[ARRIERE, 'avant'], [ARRIERE, 'apres'], [AMBIGUE, 'avant'], [AMBIGUE, 'apres']] as const) {
      const { o } = partieDuTour();
      try {
        const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
        const ligue = poser(o, 'Ligue', 'l9', C, LIGUE);
        const [alliee] = ordre === 'apres' ? [poser(o, 'Alliée', 'a1', C, ALLIEE), poser(o, 'Tierce', 't1', C, tierce)] : [poser(o, 'Tierce', 't1', C, tierce), poser(o, 'Alliée', 'a1', C, ALLIEE)].reverse();
        expect(rencontresDuMonde(o.partie.etat()), `${tierce}, posée ${ordre} l’alliée`).toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue, alliee]] }]);
      } finally {
        o.partie.fermer();
      }
    }
  });

  it('une compagnie tenue par un siège ne se rallie jamais au camp de ses alliés (Lustria 18 l.17 ; MyEdO/game#7129)', () => {
    const { o } = partieDuTour();
    try {
      const ia = poser(o, 'Rivaux', 'r1', C, RIVALE);
      const ligue = poser(o, 'Ligue', 'l9', C, LIGUE);
      const anna = poser(o, 'Bande d’Anna', 'a1', C, ALLIEE, false);
      asseoir(o, null);
      expect(rencontresDuMonde(o.partie.etat()), 'au monde, la bande d’Anna se rallie').toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue, anna]] }]);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      expect(rencontresDuMonde(o.partie.etat())).toEqual([{ lieu: { lieu: C }, camps: [[ia], [ligue]] }]);
    } finally {
      o.partie.fermer();
    }
  });

  it('de trois bandes de joueurs hostiles au même lieu, deux se rencontrent et la troisième attend ; la compagnie du groupe tient toujours le premier camp ; `lancerLeCombat` admet une compagnie de siège au camp adverse (MyEdO/game#6358)', () => {
    const { o } = partieDuTour();
    try {
      const anna = poser(o, 'Bande d’Anna', 'a1', C, GUILDE, false);
      const bruno = poser(o, 'Bande de Bruno', 'b1', C, RIVALE, false);
      asseoir(o, null);
      o.partie.etat().affecterLaCompagnieAuSiege(anna, 1);
      o.partie.etat().affecterLaCompagnieAuSiege(bruno, 2);
      expect(rencontresDuMonde(o.partie.etat()), 'Anna contre Bruno').toEqual([{ lieu: { lieu: C }, camps: [[anna], [bruno]] }]);
      const carl = poser(o, 'Bande de Carl', 'c1', C, LIGUE, false);
      o.partie.etat().affecterLaCompagnieAuSiege(carl, 3);
      const [seule, ...autres] = rencontresDuMonde(o.partie.etat());
      expect([seule.camps, autres], 'Carl, hostile aux deux, attend').toEqual([[[anna], [bruno]], []]);
      const combat = { rencontre: REGLAGE.rencontre, camps: { groupe: [{ compagnie: anna, membres: ['a1'] }], adverses: [{ compagnie: bruno, membres: ['b1'] }] } };
      o.partie.entrer({ scene: sceneDu(C), combat });
      expect(o.partie.etat().battle!.combatants.map((c) => [c.id, c.kind])).toEqual([['a1', 'heros'], ['b1', 'ennemi']]);
    } finally {
      o.partie.fermer();
    }
  });

  it('sous la carte ouverte sur l’écran du lieu, l’ordre se donne et le tour ne se résout pas ; sous une autre fenêtre, les deux sont refusés (plan du lot B, G11 ; MyEdO/game#7024)', () => {
    const { o, h } = partieDuTour(ENTREES.graine, [heros('meneur', 40, [])]);
    try {
      o.partie.etat().ouvrirLeLieu();
      o.partie.etat().ouvrirLaCarte();
      expect([o.partie.etat().lieuOuvert, o.partie.etat().worldMapOpen], 'l’écran du lieu sous la carte').toEqual([true, true]);
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'mainTenue' });
      auSiege(o, 'ordonner', [h, { verbe: 'tenir' }]);
      expect(o.partie.etat().tourDeCampagne!.ordres[h]).toEqual({ verbe: 'tenir' });
      for (const fenetre of ['carteDuMonde', 'ecranDuLieu']) auSiege(o, 'fenetreFermer', [fenetre]);
      o.partie.jouerLeFlowDeScene({ flow: { kind: 'effet', effet: { type: 'interlude', semaines: 1 } } });
      expect(o.partie.etat().interlude, 'l’interlude ouvert').not.toBeNull();
      expect(refusAuSiege(o, 'ordonner', [h, { verbe: 'tenir' }])).toEqual({ motif: 'mainTenue' });
      expect(refusAuSiege(o, 'resoudreLeTour')).toEqual({ motif: 'mainTenue' });
    } finally {
      o.partie.fermer();
    }
  });
});

/** La chaîne X-Y de `carteDuChemin` (`km` km), sa route aux modes `modes`, au fil d'un fleuve si `fleuve`. */
const carteAuxModes = (km: number, modes: readonly string[], fleuve = false): WorldMap =>
  ({ ...carteDuChemin(km), routes: carteDuChemin(km).routes.map((r) => ({ ...r, modes: [...modes], ...(fleuve ? { voie: { id: 'fluvial' } } : {}) })) });
/** Chaque membre de compagnie changé par la fonction que `parId` nomme pour son id, les autres tels quels. */
const parMembre = (parId: Record<string, (h: Combatant) => Combatant>) => (h: Combatant): Combatant => (parId[h.id] ?? ((x: Combatant) => x))(h);
/** Le membre `h` sans aucune avance de Voile ni de Ramer. */
const sansMarine = (h: Combatant): Combatant => ({ ...h, skills: h.skills.filter((x) => x.id !== 'voile' && x.id !== 'ramer') });
/** Les ordres de marche de l'offre du siège de l'hôte à la compagnie `c` : leur mode. */
const modesOfferts = (o: PartieAuGroupe, c: string): string[] => {
  const etat = o.partie.etat();
  return (ordresDuSiege(etat, etat.net.mySeat).find((x) => x.compagnie === c)?.offre ?? []).flatMap((x) => (x.verbe === 'deplacer' ? [x.mode] : []));
};
/** La partie `o` du jeu `jeuOuvert` rouverte par sa sauvegarde, une bête de selle de la fixture (`DESTRIER`) avec chaque
 *  membre de `cavaliers` ; `o` fermée. */
function rouvertAvecLesBetes(o: PartieOuverte, cavaliers: readonly string[], jeuOuvert: JeuOuvert): PartieAuGroupe {
  const betes = cavaliers.map((id) => ({ uid: `bete-${id}`, ownerId: id, nature: 'bete', ref: { id: DESTRIER }, location: { kind: 'avec-son-proprietaire' }, items: [] }));
  return rouverteChangee(o, (data) => ({ ...data, possessions: [...data.possessions ?? [], ...betes] as NonNullable<typeof data.possessions> }), jeuOuvert);
}
/** Le prix en sous de cuivre du passage de la compagnie `c` en bateau par `XY` depuis X (`devisDeTrajet`). */
const passageDe = (o: PartieAuGroupe, c: string): number | null => {
  const etat = o.partie.etat();
  const cost = devisDeTrajet(etat, { compagnie: c as never }, etat.worldMap!.routes[0], X, BATEAU).passage?.cost;
  return cost ? toBrass(cost) : null;
};

describe('les modes de voyage des compagnies (MyEdO/game#5894 ; plan § 3.18 ; LDB 51 l.172, l.178)', () => {
  it('T1 : une compagnie solvable sur une route à pied et en coche a deux ordres de marche ; sans le sou, la marche seule, et `ordonner` le coche est refusé par le montant', () => {
    const o = lancerSur(carteAuxModes(12, ['pied', COCHE]));
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = rouvertAvec(o, aSous(1000));
    expect(modesOfferts(r, c), 'solvable').toEqual(['pied', COCHE]);
    const p = rouvertAvec(r, aSous(0));
    try {
      expect(modesOfferts(p, c), 'sans le sou').toEqual(['pied']);
      expect(refusAuSiege(p, 'ordonner', [c, parXY(Y, undefined, COCHE)]), '12 km à 1 sou de cuivre')
        .toEqual({ motif: 'bourseInsuffisante', cout: fromBrass(12) });
    } finally {
      p.partie.fermer();
    }
  });

  it('T2 : sans personne qui sait, la compagnie paie la classe la moins chère × km × vivants, l’Inconscient porté compris, sans jamais lire la coque du groupe ; au départ ses bourses baissent d’autant, un fait d’argent au journal, et le départ nomme son mode (T9)', () => {
    const o = lancerSur(carteAuxModes(12, [BATEAU], true));
    const c = poserSous(o, 'Passeurs', ['p1', 'p2'], X, GUILDE, undefined);
    const r = rouvertAvec(o, parMembre({ p1: (h) => aSous(100)(sansMarine(h)), p2: (h) => aTerre(aSous(0)(sansMarine(h))) }));
    try {
      const etat = r.partie.etat();
      const route = etat.worldMap!.routes[0];
      const avecUnBatelier = { ...etat, party: [sachant('voile', 'chaland')(membre(r, 'p1'))] };
      expect(devisDeTrajet(avecUnBatelier, 'groupe', route, X, BATEAU).coqueFluviale, 'le groupe et son batelier ont leur coque').toMatchObject({ creatureId: BATEAU });
      expect(devisDeTrajet(avecUnBatelier, { compagnie: c as never }, route, X, BATEAU), 'la compagnie, passagère, au pont').toMatchObject({ coqueFluviale: null, passage: { cost: fromBrass(12 * 2 * 2) } });
      expect(ordonnerAuSiege(r, c, parXY(Y, undefined, BATEAU)).issue).toBe('appliquee');
      resoudreAuSiege(r);
      expect([logementDe(r, 'p1').bourse, logementDe(r, 'p2').bourse], 'le passage payé par la cotisation').toEqual([100 - 48, 0]);
      const argent = r.partie.etat().journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'argent' && e.source?.libelle !== t('pf.richesseDeDepart') ? [{ cible: e.fait.cible, valeur: e.fait.valeur, source: e.source }] : []));
      expect(argent, 'un fait d’argent par porteur débité').toEqual([{ cible: 'p1', valeur: -48, source: { libelle: t('tour.journal.passage') } }]);
      const depart = r.partie.etat().journal.find((e) => e.sorte === 'tour' && e.fait.genre === 'depart');
      expect(depart?.sorte === 'tour' && depart.fait, 'le départ nomme son mode').toMatchObject({ compagnie: { id: c }, mode: { id: BATEAU, nom: 'Bateau de fixture' } });
      expect(redigerLEntree(depart!)).toContain('(bateau de fixture)');
    } finally {
      r.partie.fermer();
    }
  });

  it('T4 : en selle (`voyage-allures`, chaque membre debout monté), M × 1,5 km/h au pas, et aucun Test à 8 h ; règle éteinte, ou un membre sans bête, la selle hors de l’offre (EDOC 07 l.140-142)', () => {
    const enSelle = { 'voyage-allures': true };
    const carte = { ...carteAuxModes(168, ['pied']), params: {} };
    const o = lancerSur(carte, JEU_D_UN_JOUR, enSelle);
    const c = poserSous(o, 'Cavaliers', ['ca', 'cb'], X, GUILDE, undefined);
    const r = rouvertAvecLesBetes(o, ['ca', 'cb'], JEU_D_UN_JOUR);
    try {
      expect(modesOfferts(r, c), 'tous montés').toEqual(['pied', 'monture']);
      expect(ordonnerAuSiege(r, c, parXY(Y, 8, 'monture')).issue).toBe('appliquee');
      resoudreAuSiege(r);
      const trajet = r.partie.etat().tourDeCampagne!.trajets[c];
      expect(trajet ? { mode: trajet.mode, H: trajet.H, heures: trajet.heures } : ou(r, c), '168 km à 7 × 1,5 km/h').toEqual({ mode: 'monture', H: 8, heures: 16 });
      expect([marcheDe(r, membre(r, 'ca')), marcheDe(r, membre(r, 'cb'))], 'aucune fatigue de marche').toEqual([[], []]);
    } finally {
      r.partie.fermer();
    }
    const e = rouvertAvecLesBetes(lancerAvec(carte, {}, ['ca', 'cb']), ['ca', 'cb'], JEU_D_UN_JOUR);
    try {
      expect(modesOfferts(e, e.partie.etat().compagnies.find((x) => x.label === 'Cavaliers')!.id), 'règle éteinte').toEqual(['pied']);
    } finally {
      e.partie.fermer();
    }
    const u = rouvertAvecLesBetes(lancerAvec(carte, enSelle, ['ca', 'cb']), ['ca'], JEU_D_UN_JOUR);
    try {
      expect(modesOfferts(u, u.partie.etat().compagnies.find((x) => x.label === 'Cavaliers')!.id), 'un membre debout sans bête').toEqual(['pied']);
    } finally {
      u.partie.fermer();
    }
  });

  it('T5 : l’IA prend le mode qui arrive le plus tôt, puis le moins cher ; sans le sou, la marche ; rejouable', () => {
    const o = lancerSur(carteAuxModes(12, ['pied', CARROSSE, COCHE]));
    const c = poser(o, 'Guilde', 'ga', X, GUILDE);
    const r = rouvertAvec(o, aSous(1000));
    const choix = choixDeLIA(r, c);
    expect(choix.ordre, 'le coche, aussi rapide que le carrosse et moins cher').toEqual({ verbe: 'deplacer', route: XY, vers: { lieu: Y }, mode: COCHE });
    expect(choixDeLIA(r, c), 'rejouable').toEqual(choix);
    const p = rouvertAvec(r, aSous(0));
    try {
      expect(choixDeLIA(p, c).ordre, 'sans le sou').toMatchObject({ mode: 'pied' });
    } finally {
      p.partie.fermer();
    }
  });

  it('T6 : la save refuse un ordre ou un trajet sans mode, ou à un mode que sa route ne dessert pas ; l’aller-retour rend l’identique', () => {
    const o = lancerSur(carteAuxModes(120, ['pied', COCHE]));
    const c = poser(o, 'Guilde', 'ga', X, GUILDE, false);
    const r = rouvertAvec(o, aSous(1000));
    let rouverte: PartieAuGroupe | undefined;
    try {
      expect(ordonnerAuSiege(r, c, parXY(Y, undefined, COCHE)).issue).toBe('appliquee');
      const avecLOrdre = snapshotSave(r.partie.etat(), '2026-12-06T00:00:00.000Z');
      const lireLOrdre = (ordre: unknown) => {
        const tour = avecLOrdre.data.tourDeCampagne!;
        return lireSave(JSON.stringify({ ...avecLOrdre, data: { ...avecLOrdre.data, tourDeCampagne: { ...tour, ordres: { ...tour.ordres, [c]: ordre } } } }), null);
      };
      const { mode: _sansMode, ...sansMode } = avecLOrdre.data.tourDeCampagne!.ordres[c] as Extract<OrdreDeCampagne, { verbe: 'deplacer' }>;
      expect(lireLOrdre(sansMode), 'ordre sans mode').toBe('sceneInvalide');
      expect(lireLOrdre({ ...sansMode, mode: BATEAU }), 'ordre à un mode que la route ne dessert pas').toBe('sceneInvalide');
      expect(typeof lireLOrdre({ ...sansMode, mode: 'monture' }), 'la selle sur une route à pied').toBe('object');
      resoudreAuSiege(r);
      const save = snapshotSave(r.partie.etat(), '2026-12-06T00:00:00.000Z');
      const tour = save.data.tourDeCampagne!;
      const lire = (trajet: unknown) => lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...tour, trajets: { ...tour.trajets, [c]: trajet } } } }), null);
      const { mode: _m, ...sansModeDuTrajet } = tour.trajets[c]!;
      expect(lire(sansModeDuTrajet), 'trajet sans mode').toBe('sceneInvalide');
      expect(lire({ ...sansModeDuTrajet, mode: BATEAU }), 'trajet à un mode que la route ne dessert pas').toBe('sceneInvalide');
      const lue = lire(tour.trajets[c]);
      if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
      rouverte = rouvrirLaSauvegarde(lue, JEU, () => {});
      expect(rouverte.partie.etat().tourDeCampagne, 'aller-retour').toEqual(r.partie.etat().tourDeCampagne);
    } finally {
      r.partie.fermer();
      rouverte?.partie.fermer();
    }
  });

  it('T7 : le réglage du tour refuse une route à billet d’auteur à suite, en la nommant, et admet un billet sans suite', () => {
    const scenes = [...carteDuChemin(12).places.map((p) => p.id), 'route'].map((l) => sceneDu(l));
    const sceneDe = (id: string) => scenes.find((x) => x.id === id);
    const avecLeBillet = (suite: readonly string[]): WorldMap => {
      const carte = carteAuxModes(12, ['pied', COCHE]);
      const billet = { price: { [`place-de-${COCHE}`]: 10 }, ...(suite.length ? { suite } : {}), maison: 'fixture' };
      return { ...carte, routes: carte.routes.map((r) => ({ ...r, billets: { [COCHE]: billet } as never })) };
    };
    expect(refusDuReglageDuTour(REGLAGE, { worldMap: avecLeBillet(['route-suivante']), profilsDeCompagnie: {} }, sceneDe), 'billet à suite')
      .toEqual({ motif: 'billetASuite', route: XY });
    expect(refusDuReglageDuTour(REGLAGE, { worldMap: avecLeBillet([]), profilsDeCompagnie: {} }, sceneDe), 'billet sans suite').toBeNull();
  });

  it('T10 : passage contre travail, passager par passager : quatre qui savent la Voile, gratuit ; un seul à Ramer, sa part (0, ou 50 % réglée), les trois autres le plein tarif ; personne, le plein tarif ; règle éteinte, le plein tarif ; le groupe sans coque suit la même loi (LDB 51 l.172 ; LDB 09 l.442, l.569-571)', () => {
    const quatre = ['b1', 'b2', 'b3', 'b4'];
    const plein = 10 * 2;
    const prix = (regles: Record<string, unknown>, sait: (id: string) => ((h: Combatant) => Combatant) | undefined): number | null => {
      const o = lancerSur(carteAuxModes(10, [BATEAU], true), JEU, regles);
      const c = poserSous(o, 'Bateliers', quatre, X, GUILDE, undefined);
      const r = rouvertAvec(o, (h) => (sait(h.id) ?? ((x: Combatant) => x))(sansMarine(h)));
      try {
        return passageDe(r, c);
      } finally {
        r.partie.fermer();
      }
    };
    const voile = sachant('voile', 'chaland');
    const ramer = sachant('ramer');
    expect(prix({}, () => voile), 'quatre à la Voile').toBe(0);
    expect(prix({}, (id) => (id === 'b1' ? ramer : undefined)), 'un seul à Ramer, sa part par défaut').toBe(3 * plein);
    expect(prix({ 'passage-contre-travail-part': 50 }, (id) => (id === 'b1' ? ramer : undefined)), 'un seul à Ramer, la moitié').toBe(plein / 2 + 3 * plein);
    expect(prix({}, () => undefined), 'personne ne sait').toBe(4 * plein);
    expect(prix({ 'passage-contre-travail': false }, () => voile), 'règle éteinte').toBe(4 * plein);
    const o = lancerSur(carteAuxModes(10, [BATEAU], true));
    const c = poserSous(o, 'Bateliers', ['g1', 'g2'], X, GUILDE, undefined);
    const r = rouvertAvec(o, sansMarine);
    try {
      const etat = r.partie.etat();
      const groupe = { ...etat, party: [ramer(membre(r, 'g1')), membre(r, 'g2')] };
      expect(devisDeTrajet(groupe, 'groupe', etat.worldMap!.routes[0], X, BATEAU), 'Ramer ne pilote pas un bateau à voile : passager, sa part')
        .toMatchObject({ coqueFluviale: null, passage: { cost: fromBrass(plein) } });
      expect(passageDe(r, c), 'la compagnie des mêmes sans savoir').toBe(2 * plein);
    } finally {
      r.partie.fermer();
    }
  });

  it('T11 : un siège ordonne un passage payable, puis une recrue rejoint la compagnie sans le sou : `resoudreLeTour` est refusé en nommant la compagnie et le nouveau montant, l’état inchangé (G2)', () => {
    const o = lancerSur(carteAuxModes(12, [BATEAU], true));
    const c = poserSous(o, 'Bateliers', ['m1', 'm2'], X, GUILDE, undefined);
    const r = rouvertAvec(o, (h) => aSous(h.id === 'm1' ? 50 : 0)(sansMarine(h)));
    try {
      expect(ordonnerAuSiege(r, c, parXY(Y, undefined, BATEAU)).issue, 'deux passagers, 48 sous de cuivre').toBe('appliquee');
      r.partie.etat().recruterLeHeros(engage('m3'), c);
      expect(refusAuSiege(r, 'resoudreLeTour'), 'trois passagers')
        .toEqual({ motif: 'ordreRefuse', compagnie: 'Bateliers', raison: { motif: 'bourseInsuffisante', cout: { gold: 0, silver: 6, brass: 0 } } });
    } finally {
      r.partie.fermer();
    }
  });
});

/** La partie d'un jour lancée sur la carte `carte` sous les règles maison `regles`, la compagnie « Cavaliers » de la
 *  guilde, non pilotée, aux membres `membres`, posée en X. */
function lancerAvec(carte: WorldMap, regles: Record<string, unknown>, membres: readonly string[]): PartieOuverte {
  const o = lancerSur(carte, JEU_D_UN_JOUR, regles);
  poserSous(o, 'Cavaliers', membres, X, GUILDE, undefined);
  return o;
}

describe('les causes du tour (MyEdO/game#7008)', () => {
  /** La chaîne de `carte`, la route de A à B longue de 80 km : plus d'un tour de marche. */
  const carteLongue = (): WorldMap => ({ ...carte(), routes: carte().routes.map((r) => (r.id === 'route-0' ? { ...r, km: 80 } : r)) });

  /** La chaîne des faits que remonte, par leurs origines dans l'archive de `o`, le fait archivé `fait`, lui compris. */
  function remonter(o: PartieAuGroupe, fait: FaitDuTour): FaitDuTour[] {
    const archive = new Map(o.partie.etat().faitsDuTour.map((f) => [f.rang, f.fait]));
    const chaine = [fait];
    for (let f: FaitDuTour | undefined = fait; f && 'origine' in f;) {
      f = archive.get(f.origine);
      expect(f, 'l’origine résout dans l’archive').toBeDefined();
      chaine.push(f!);
    }
    return chaine;
  }

  /** Les faits archivés de `o` du genre `genre` de la compagnie `id`. */
  const faitsDe = (o: PartieAuGroupe, genre: FaitDuTour['genre'], id: string): FaitDuTour[] =>
    o.partie.etat().faitsDuTour.flatMap(({ fait }) => (fait.genre === genre && 'compagnie' in fait && fait.compagnie.id === id ? [fait] : []));

  /** La guilde en A marche sur B, à 80 km : la partie, la compagnie et son arrivée, tour par tour jusqu'à elle. */
  function marcheLongue(): { o: PartieOuverte; guilde: string; arrivee: FaitDuTour } {
    const o = lancerSur(carteLongue());
    const guilde = poser(o, 'Guilde 1', 'g1', A, GUILDE);
    for (let tour = 0; tour < 20 && !faitsDe(o, 'arrivee', guilde).length; tour++) jouerLeTourDeCampagne(o, JEU);
    return { o, guilde, arrivee: faitsDe(o, 'arrivee', guilde)[0] };
  }

  it('l’arrivée remonte à son départ, puis à l’ordre qui l’a lancé, à travers au moins trois tours', () => {
    const { o, guilde, arrivee } = marcheLongue();
    try {
      const chaine = remonter(o, arrivee);
      expect(chaine.map((f) => f.genre), 'arrivée, départ, ordre').toEqual(['arrivee', 'depart', 'ordre']);
      expect(chaine.map((f) => ('compagnie' in f ? f.compagnie.id : null)), 'les trois de la guilde').toEqual([guilde, guilde, guilde]);
      expect(chaine[2], 'l’ordre du premier tour, sur B').toMatchObject({ numero: 1, vers: { id: B } });
      expect(arrivee.numero - chaine[2].numero, 'trois tours au moins').toBeGreaterThanOrEqual(2);
    } finally {
      o.partie.fermer();
    }
  });

  it('la même remontée après plus de cent entrées écrites, hors de la fenêtre du journal, puis après sauvegarde, rechargement et `lancerLaScene`', () => {
    const { o, arrivee } = marcheLongue();
    const rangDeLOrdre = (p: PartieAuGroupe) => p.partie.etat().faitsDuTour.find(({ fait }) => fait === remonter(p, arrivee)[2])!.rang;
    const horsFenetre = (p: PartieAuGroupe) => {
      const etat = p.partie.etat();
      expect(etat.lignesAuJournal - rangDeLOrdre(p), 'plus de cent entrées écrites depuis l’ordre').toBeGreaterThan(100);
      expect(etat.journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'ordre' && e.fait.numero === 1), 'l’ordre a quitté la fenêtre').toBe(false);
      expect(remonter(p, arrivee).map((f) => f.genre)).toEqual(['arrivee', 'depart', 'ordre']);
    };
    const ordreEnVue = () => o.partie.etat().journal.some((e) => e.sorte === 'tour' && e.fait.genre === 'ordre' && e.fait.numero === 1);
    for (let tour = 0; tour < 100 && ordreEnVue(); tour++) jouerLeTourDeCampagne(o, JEU);
    horsFenetre(o);
    const archive = o.partie.etat().faitsDuTour;
    const r = rouvertAvec(o, (h) => h);
    try {
      expect(r.partie.etat().faitsDuTour, 'l’archive rouverte').toEqual(archive);
      horsFenetre(r);
      r.partie.etat().lancerLaScene(sceneDu(B));
      expect(r.partie.etat().scene?.id, 'la scène lancée').toBe(`scene-${B}`);
      horsFenetre(r);
    } finally {
      r.partie.fermer();
    }
  });

  it('l’issue d’une rencontre remonte à sa rencontre', () => {
    const o = lancerSur(carte());
    poser(o, 'Guilde 1', 'g1', B, GUILDE);
    poser(o, 'Ligue 1', 'l1', E, LIGUE);
    try {
      for (let tour = 0; tour < 4 && !o.partie.etat().faitsDuTour.some(({ fait }) => fait.genre === 'issue'); tour++) jouerLeTourDeCampagne(o, JEU);
      const issue = o.partie.etat().faitsDuTour.find(({ fait }) => fait.genre === 'issue')!.fait;
      const [, rencontre, ...reste] = remonter(o, issue);
      expect(reste, 'la rencontre n’a pas d’origine').toEqual([]);
      expect(rencontre, 'la rencontre du même tour, au même lieu').toMatchObject({ genre: 'rencontre', numero: issue.numero, lieu: { id: D } });
      expect(issue).toMatchObject({ lieu: { id: D } });
    } finally {
      o.partie.fermer();
    }
  });

  it('le fait d’une compagnie dissoute garde son nom, la compagnie sortie de l’état', () => {
    const o = lancerSur(carteLongue());
    const guilde = poser(o, 'Guilde 1', 'g1', A, GUILDE);
    jouerLeTourDeCampagne(o, JEU);
    const r = tues(o, ['g1'], JEU);
    try {
      jouerLeTourDeCampagne(r, JEU);
      expect(compagnieParId(r.partie.etat(), guilde), 'dissoute').toBeUndefined();
      expect(faitsDe(r, 'dissolution', guilde).map((f) => f.numero), 'sa dissolution au second tour').toEqual([2]);
      expect(['ordre', 'depart', 'dissolution'].flatMap((g) => faitsDe(r, g as FaitDuTour['genre'], guilde)).map((f) => 'compagnie' in f && f.compagnie.nom), 'son nom à chacun de ses faits')
        .toEqual(['Guilde 1', 'Guilde 1', 'Guilde 1']);
    } finally {
      r.partie.fermer();
    }
  });

  it('une sauvegarde dont une origine ou le départ d’un trajet ne résout pas dans l’archive est refusée', () => {
    const o = lancerSur(carteLongue());
    const guilde = poser(o, 'Guilde 1', 'g1', A, GUILDE);
    try {
      jouerLeTourDeCampagne(o, JEU);
      const save = snapshotSave(o.partie.etat(), '2026-12-03T00:00:00.000Z');
      expect(lireSave(JSON.stringify(save), null), 'saine').not.toBeTypeOf('string');
      const archives = new Set(save.data.faitsDuTour.map(({ rang }) => rang));
      const orphelin = Array.from({ length: save.data.lignesAuJournal }, (_, rang) => rang).find((rang) => !archives.has(rang))!;
      expect(orphelin, 'un rang écrit qui n’est pas un fait du tour').toBeTypeOf('number');
      const archive = save.data.faitsDuTour.map((f) => (f.fait.genre === 'depart' ? { ...f, fait: { ...f.fait, origine: orphelin } } : f));
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, faitsDuTour: archive } }), null), 'l’origine du départ orpheline').toBe('sceneInvalide');
      const tour = save.data.tourDeCampagne!;
      const trajets = { ...tour.trajets, [guilde]: { ...tour.trajets[guilde]!, faitDuDepart: orphelin } };
      expect(lireSave(JSON.stringify({ ...save, data: { ...save.data, tourDeCampagne: { ...tour, trajets } } }), null), 'le départ du trajet orphelin').toBe('sceneInvalide');
    } finally {
      o.partie.fermer();
    }
  });

  it('un départ, une arrivée ou une issue sans origine ne compile pas', () => {
    const lieu = { id: A, nom: 'Lieu 0' };
    // @ts-expect-error -- `origine` requise sur un départ
    const depart: FaitDuTour = { numero: 1, genre: 'depart', compagnie: lieu, vers: lieu, mode: lieu, arrivee: 0 };
    // @ts-expect-error -- `origine` requise sur une arrivée
    const arrivee: FaitDuTour = { numero: 1, genre: 'arrivee', compagnie: lieu, lieu };
    // @ts-expect-error -- `origine` requise sur une issue
    const issue: FaitDuTour = { numero: 1, genre: 'issue', lieu, vainqueurs: null };
    expect([depart, arrivee, issue].map((f) => f.genre)).toEqual(['depart', 'arrivee', 'issue']);
  });
});

/** La chaîne de `carte`, tenue par les tenants `tenants` s'ils sont donnés, des sites aux lieux `sites`, la ligue de départ
 *  en E sous le profil `profil`, à l'Ambition `ambitionId` si elle est donnée. MyEdO/game#7020 ; MyEdO/game#7113 */
const carteDeLAmbition = (ambitionId: string | undefined, profil = 'conquerants', tenants: Record<string, string> = {}, sites: readonly string[] = []): WorldMap => ({
  ...carte(),
  places: carte().places.map((p) => ({
    ...p,
    ...(tenants[p.id] ? { tenant: { faction: { id: tenants[p.id] as never } } } : {}),
    ...(sites.includes(p.id) ? { site: { table: { id: 'cite-temple' } } } : {}),
    ...(p.id === E ? { compagnies: [{ label: 'Ligue 1', profil, faction: { id: LIGUE as never }, ...(ambitionId ? { ambitionId } : {}) }] } : {}),
  })),
});
/** L'Ambition de groupe `id`, à long terme, à ses étapes `etapes`. */
const deGroupe = (id: string, etapes: Ambition['etapes']): Ambition => ({ id, titre: `Ambition ${id}`, desc: `Ambition ${id}.`, sorte: { id: 'ambition-de-groupe-longue' }, etapes });
/** Une étape `id` qui ne se solde pas, à la conduite `conduite`. */
const etape = (id: string, conduite?: Ambition['etapes'][number]['conduite']): Ambition['etapes'][number] =>
  ({ id, desc: `Étape ${id}.`, when: { kind: 'flag', expr: 'jamais' }, ...(conduite ? { conduite } : {}) });
/** La partie lancée sur la carte `worldMap` sous le jeu `jeuOuvert`, son narratif portant les Ambitions `ambitions`. */
function lancerAuNarratif(worldMap: WorldMap, ambitions: readonly Ambition[], jeuOuvert: JeuOuvert = JEU): PartieAuGroupe {
  const scenes = [...LIEUX, 'route'].map((l) => sceneDu(l));
  return ouvrirLeLancement(ENTREES, jeuOuvert, () => lancementDuProjet({ scenes, worldMap, narratif: { ...emptyNarratif(), ambitions: [...ambitions] } }, [], scenes[0].id, null), () => {});
}
const laLigue = (o: PartieAuGroupe): string => garanti(o.partie.etat().compagnies.find((c) => c.label === 'Ligue 1'), 'Ligue 1', 'ligue de départ').id;

describe('l’Ambition de groupe d’une compagnie de l’IA fixe son but (MyEdO/game#7020)', () => {
  it('la compagnie de départ reçoit son Ambition au lancement : ses étapes à sa pile, son ordre vers la cible de l’étape', () => {
    const o = lancerAuNarratif(carteDeLAmbition('prendre-c'), [deGroupe('prendre-c', [etape('c-pris', { but: 'conquerir', lieu: { id: C } })])]);
    try {
      const ligue = laLigue(o);
      expect(o.partie.etat().objectives.map(({ id, porteur }) => [id, porteur])).toEqual([['c-pris', { compagnie: ligue }]]);
      expect(choixDeLIA(o, ligue), 'C plutôt que E, son lieu').toEqual({ ordre: marche(3, D), motif: vise('conquerir', C) });
    } finally {
      o.partie.fermer();
    }
  });

  it('l’ouverture refuse une Ambition de départ inconnue, personnelle, ou donnée sous un profil sans ordres', () => {
    const { ordres: _ordres, ...sansOrdres } = CONQUERANTS;
    const personnelle: Ambition = { id: 'perso', titre: 'Ambition perso', desc: 'Ambition perso.', sorte: { id: 'ambition-longue' }, etapes: [etape('perso-1')] };
    const groupe = deGroupe('groupe', [etape('groupe-1', { but: 'explorer' })]);
    const refus = (motif: string, ambition: string) => ({ motif, lieu: 'Lieu 4', compagnie: 'Ligue 1', ambition });
    for (const [carteDuCas, attendu, jeuOuvert] of [
      [carteDeLAmbition('inconnue'), refus('ambitionInconnue', 'inconnue'), JEU],
      [carteDeLAmbition('perso'), refus('ambitionPersonnelle', 'perso'), JEU],
      [carteDeLAmbition('groupe', 'sans-ordres'), { ...refus('ambitionSansOrdres', 'groupe'), profil: 'sans-ordres' }, jeuAuxProfils({ 'sans-ordres': sansOrdres })],
    ] as const) {
      expect(() => lancerAuNarratif(carteDuCas, [personnelle, groupe], jeuOuvert)).toThrow(JSON.stringify(attendu));
      expect(jeuBranche(), 'la partie refusée est fermée').toBeNull();
    }
  });

  it('deux étapes de même but, à cibles C puis B : la première soldée en marche, le motif gardé suit B', () => {
    const o = lancerAuNarratif(carteDeLAmbition('deux-lieux'), [deGroupe('deux-lieux', [
      { ...etape('vers-c', { but: 'conquerir', lieu: { id: C } }), when: { kind: 'position', lieu: { lieu: { id: D } } } },
      etape('vers-b', { but: 'conquerir', lieu: { id: B } }),
    ])]);
    try {
      const ligue = laLigue(o);
      resoudreAuSiege(o);
      const s = o.partie.etat();
      expect([ou(o, ligue), compagnieParId(s, ligue)?.pilotage?.motif], 'prémisse : en D, son motif gardé vers C').toEqual([D, vise('conquerir', C)]);
      expect([s.objectives.map(({ id }) => id), s.objectifsSoldes.map(({ id }) => id)], 'la première étape soldée en D').toEqual([['vers-b'], ['vers-c']]);
      resoudreAuSiege(o);
      expect(faitsDuTour(o).filter((f) => f.genre === 'ordre' && f.numero === 2 && f.compagnie.id === ligue)).toEqual([
        { genre: 'ordre', numero: 2, compagnie: { id: ligue, nom: 'Ligue 1' }, vers: { id: C, nom: 'Lieu 2' }, but: 'conquerir', cible: { id: B, nom: 'Lieu 1' } },
      ]);
    } finally {
      o.partie.fermer();
    }
  });

  it('l’étape qui ne rend aucun motif, sa cible non candidate ou son but sans candidat, rend l’ordre aux poids du profil', () => {
    for (const conduite of [{ but: 'conquerir', lieu: { id: C } }, { but: 'explorer' }] as const) {
      const o = lancerAuNarratif(carteDeLAmbition('vaine', 'conquerants', { [C]: LIGUE }), [deGroupe('vaine', [etape('vaine-1', conduite)])]);
      try {
        expect(choixDeLIA(o, laLigue(o)), `${conduite.but} : conquérir E, son lieu`).toEqual({ ordre: { verbe: 'tenir' }, motif: vise('conquerir', E) });
      } finally {
        o.partie.fermer();
      }
    }
  });
});

/** Les marchands, qui commercent d'abord et explorent ensuite. */
const MARCHANDS = auxButs({ commercer: 1, explorer: 0.5 }, 10);
/** La Condition d'un objet grevé au profit de la faction jalouse, détenu par la compagnie. */
const GRIEF_DETENU = { kind: 'grief', lese: { id: JALOUSE as never }, detenu: true } as const;

describe('un objectif en cours d’une compagnie de l’IA fixe son but (MyEdO/game#7113)', () => {
  it('un objectif à sa pile sans conduite, d’un objet grevé détenu : explorer le site lointain que lèse la prise, pas le proche d’une autre faction', () => {
    const o = lancerAuNarratif(carteDeLAmbition(undefined, 'marchands', { [A]: JALOUSE }, [A, C]), [], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      const s = o.partie.etat();
      expect(ordreDeLIA(s, ligue), 'sans objectif, son profil : explorer le site le plus proche').toEqual({ ordre: marche(3, D), motif: vise('explorer', C) });
      const objectif = { id: 'reprendre', titre: 'L’idole', texte: 'Reprendre l’idole.', porteur: { compagnie: ligue as never }, when: GRIEF_DETENU };
      expect(ordreDeLIA({ ...s, objectives: [...s.objectives, objectif] }, ligue), 'A, que lèse la prise, plutôt que C').toEqual({ ordre: marche(3, D), motif: vise('explorer', A) });
    } finally {
      o.partie.fermer();
    }
  });

  it('explorer attend la saison propice du profil de voyage de sa route. Lustria 83 l.21', () => {
    const o = lancerAuNarratif(carteDeLAmbition(undefined, 'marchands', { [A]: JALOUSE }, [A, C]), [], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      const s = o.partie.etat();
      const profil = profilDeVoyageDeLaRoute(s.worldMap, 'route-3', s.catalogue);
      const profils = bibliothequeDe(s.catalogue)['profils-de-voyage.json'] as (typeof profil)[];
      const estCourante = (id: string) => id === saisonDeLaRoute(s, 'route-3', s.catalogue).id;
      const but = (saisonsPropices: typeof profil.saisons) => ordreDeLIA({
        ...s, catalogue: catalogueDeTest({ ...livreDe(s.catalogue), 'profils-de-voyage.json': profils.map((p) => (p.id === profil.id ? { ...p, saisonsPropices } : p)) }),
      }, ligue).motif?.but;
      expect(but(profil.saisons.filter(estCourante)), 'en saison').toBe('explorer');
      expect(but(profil.saisons.filter((id) => !estCourante(id))), 'hors saison').not.toBe('explorer');
    } finally {
      o.partie.fermer();
    }
  });

  it('une Ambition à deux étapes : l’étape en cours, à sa conduite, fixe le but ; la suivante, d’un objet grevé, ne pèse pas', () => {
    const ambition = deGroupe('reprendre', [etape('e1', { but: 'conquerir', lieu: { id: A } }), { id: 'e2', desc: 'Étape e2.', when: GRIEF_DETENU }]);
    const o = lancerAuNarratif(carteDeLAmbition('reprendre', 'marchands', { [C]: JALOUSE }, [A, C]), [ambition], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      expect(o.partie.etat().objectives.map(({ id }) => id).sort(), 'prémisse : les deux étapes à sa pile').toEqual(['e1', 'e2']);
      expect(choixDeLIA(o, ligue), 'conquérir A, pas explorer C').toEqual({ ordre: marche(3, D), motif: vise('conquerir', A) });
    } finally {
      o.partie.fermer();
    }
  });
});

describe('un objectif de position d’une compagnie de l’IA la fait tenir son lieu (MyEdO/game#7216)', () => {
  it('sans conduite d’auteur, à un lieu sans place ni force : elle y marche pour le défendre, puis y reste', () => {
    const o = lancerAuNarratif(carteDeLAmbition(undefined, 'marchands'), [], jeuAuxProfils({ marchands: MARCHANDS }));
    try {
      const ligue = laLigue(o);
      const s = o.partie.etat();
      expect(ordreDeLIA(s, ligue), 'sans objectif, rien à commercer ni explorer').toEqual({ ordre: { verbe: 'tenir' } });
      const objectif = { id: 'tenir-c', titre: 'C', texte: 'Tenir C.', porteur: { compagnie: ligue as never }, when: { kind: 'position', lieu: { lieu: { id: C as never } } } } as const;
      const avecLObjectif = { ...s, objectives: [...s.objectives, objectif] };
      expect(ordreDeLIA(avecLObjectif, ligue), 'vers C').toEqual({ ordre: marche(3, D), motif: vise('defendre', C) });
      const enC = { ...avecLObjectif, compagnies: avecLObjectif.compagnies.map((c) => (c.id === ligue ? { ...c, position: { lieu: C as never } } : c)) };
      expect(ordreDeLIA(enC, ligue), 'en C, elle y reste').toEqual({ ordre: { verbe: 'tenir' }, motif: vise('defendre', C) });
    } finally {
      o.partie.fermer();
    }
  });
});
