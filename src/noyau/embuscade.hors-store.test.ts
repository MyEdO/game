/**
 * L'EMBUSCADE SUR UNE ROUTE (MyEdO/game#7467) : une bande guette de son lieu une route de terre ; qui en passe le milieu la
 * repère ou non, évite son barrage en selle ou en voiture, ou s'arrête ; détroussée, la bourse et ses objets passent, et le
 * voleur en répond ; tenue par un siège, elle cède sa bourse ou se bat sous la Peur. DSLF 099 l.3-21 ; DSLF 091 l.59-61
 *
 * Carte X-Y de 16 km, bande en X, proie partie de Y à 4 km/h, tour de 200 min : le milieu à la 120e minute. L'issue des Tests
 * est posée par le modulateur des jets, qui fixe le d100 de chacun.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../hote/catalogue';
import { ouvrirLeLancement, type JeuOuvert, type PartieAuGroupe } from '../hote/partie';
import { rouverteChangee } from '../hote/sauvegardes.testkit';
import { ouvrirLaRencontre } from '../hote/tour';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../engine/factionsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { fromBrass, toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { valeurDeLObjet } from '../engine/items/inventaire';
import { poserLesDes } from '../engine/desDesTests.testkit';
import { applyOps } from '../engine/ops';
import { navigationMaritime } from '../engine/seaNavigation';
import { skillCharacteristicById } from '../engine/character';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { tableTotale } from '../lib/tableTotale';
import { catalogueDu } from '../engine/catalogueDu';
import { avanceEtapeCascade, draineCascade, jeteursAuChoix, retenirLesParticipants } from './cascade.testkit';
import { compagnieParId, placeDuHeros } from './compagnies';
import { propulsionTenue } from './bateauDuVoyage';
import { poursuiteEnVue } from './embuscade';
import { heros } from './herosDeRencontre.testkit';
import { lancementDuProjet } from './lancementDeScenario';
import { emptyNarratif } from './monde/campaignNarratif';
import { ordreDeLIA } from './tourDeCampagne/forces';
import { rapportDeLaRencontre } from './tourDeCampagne/rencontre';
import { refusDOrdonner } from './tourDeCampagne/ordres';
import { type OrdreDeCampagne, type ReglageDuTour } from './tourDeCampagne/etat';
import {
  BATAILLE_DE_FIXTURE,
  COMBAT_DE_ROUTE,
  CONQUERANTS,
  ENTREES,
  REGLAGE,
  enVilleSur,
  faitsDuTour,
  jeu,
  jouerLesOps,
  ordonnerAuSiege,
  poserSous,
  sceneDu,
} from './tourDeCampagne.testkit';
import { RIVALE } from '../tourDeCampagneAuBanc.testkit';
import { avecSesReprises, draineLeTour, resoudreAuSiege } from '../tourAuSiege.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Possession } from '../engine/possession';
import type { Combatant, SkillInstance } from '../engine/types';
import type { ProfilDeCompagnie } from './profilsDeCompagnie';
import type { WorldMap } from './worldMap';

const [X, Y, Z] = ['x', 'y', 'z'].map((id) => lieuDeTest(`embuscade-${id}`));
const XY = 'embuscade-xy';
/** Les Vapeurs. VDM 75 l.211 */
const VAPEURS = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as unknown as GameOp;
const DETROUSSEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { detrousser: 1 }, portee: 10 } };
const jeuDesBandes = (reglage: Partial<ReglageDuTour> = {}): JeuOuvert => {
  const j = jeu({ ...REGLAGE, duree: 200, rencontres: 'resumees', ...reglage });
  return { ...j, profilsDeCompagnie: { ...j.profilsDeCompagnie, detrousseurs: DETROUSSEURS } } as never;
};

const [NEF, NEF_A_VOILE, NEF_VIVE] = ['nef-des-embuscades', 'nef-a-voile-des-embuscades', 'nef-vive-des-embuscades'];
/** Un navire de mer à la voile, un homme à la manœuvre, vingt d'encombrement en cale. */
const A_VOILE = {
  id: NEF_A_VOILE, type: 'vehicles', label: NEF_A_VOILE, source: { book: 'mer-des-griffes', page: 1 }, enc: 1, voies: [{ voie: { id: 'maritime' } }], travel: { movement: 4, classes: [{ id: 'a-bord', label: 'À bord', brassPerKm: 2 }] }, hull: { char: { endurance: 30, B: 40 }, bodyShape: 'vehicule' },
  manoeuvre: 0, ship: { crew: 1, longueurM: 12, capacity: 20, traits: [] },
  propulsions: [{ propulsion: { id: 'voile' }, m: 4, crew: 1, spec: 'drakkar' }],
};
/** Le même, plus vif aux avirons, que six rameurs servent. */
const A_RAMES_VIVES = { ...A_VOILE, id: NEF_VIVE, label: NEF_VIVE, propulsions: [...A_VOILE.propulsions, { propulsion: { id: 'avirons' }, m: 6, crew: 2 }] };
/** Le même, qui va aussi aux avirons, aussi vite. */
const A_VOILE_ET_RAMES = { ...A_VOILE, id: NEF, label: NEF, propulsions: [...A_VOILE.propulsions, { propulsion: { id: 'avirons' }, m: 4, crew: 1 }] };

/** Une faction hostile à la guilde et à la ligue. */
const LA_RIVALE = { type: 'factions', id: RIVALE, label: 'La rivale', source: { book: 'livre-de-base', page: 1 }, relations: [GUILDE, LIGUE].map((id) => ({ faction: { id }, attitude: 'hostile' })) } as const;
let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, 'factions.json': [...LIVRE_DES_FACTIONS['factions.json'], LA_RIVALE], 'mass-battle.json': BATAILLE_DE_FIXTURE, 'vehicles.json': [...BIBLIOTHEQUE['vehicles.json'] as unknown[], A_VOILE, A_VOILE_ET_RAMES, A_RAMES_VIVES] } as never);
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));

const carte = (route: Partial<WorldMap['routes'][number]> = {}): WorldMap => ({
  id: 'carte-des-embuscades', label: 'Carte', params: { hoursPerDay: 8 },
  places: [X, Y, Z].map((id, i) => ({ id, label: `Lieu ${id}`, pos: { x: i * 10, y: 0 }, scene: { id: `scene-${id}` }, ...(id === Y ? { tenant: { faction: { id: GUILDE } } } : {}) })),
  routes: [
    { id: XY, a: { id: X }, b: { id: Y }, km: 16, modes: ['pied'], ambush: COMBAT_DE_ROUTE, ...route } as WorldMap['routes'][number],
    { id: 'embuscade-yz', a: { id: Y }, b: { id: Z }, km: 40, modes: ['pied'], ambush: COMBAT_DE_ROUTE },
  ],
});

type Troupe = { lieu: typeof X; faction: string; membres: string[]; profil?: string };
interface Banc { r: PartieAuGroupe; ids: string[]; fermer: () => void }

const avecLaBourse = (sous: number) => (h: Combatant) => withBourseMoney(h, fromBrass(sous), idsDeTest);
const sachant = (competence: string) => (h: Combatant): Combatant =>
  ({ ...h, skills: [...h.skills.filter((x) => x.id !== competence), { id: competence, characteristic: skillCharacteristicById(competence), advances: 5 } as SkillInstance] });

/** La partie du jeu `jeuOuvert` sur la carte `worldMap`, une compagnie par ligne de `troupes` : de l'IA sous son profil, sinon celle du groupe,
 *  que tient un siège ; chaque membre au Mouvement 4, sans un sou ni un objet, changé par `changer` ; à la cadence `cadence`. */
function ouvrir(troupes: readonly Troupe[], changer: Record<string, (h: Combatant) => Combatant> = {}, worldMap = carte(), jeuOuvert = jeuDesBandes(), cadence: 'auto' | 'manuel' = 'auto'): Banc {
  const scenes = [X, Y, Z, 'route'].map((l) => sceneDu(l));
  const groupe = troupes.find((x) => x.profil === undefined);
  const party = (groupe?.membres ?? []).map((id) => heros(id, 40, []));
  const o = ouvrirLeLancement({ ...ENTREES, cadence }, jeuOuvert, () => lancementDuProjet({ scenes, worldMap, narratif: emptyNarratif() }, party, scenes[0].id, null), () => {});
  const ids = troupes.map(({ lieu, faction, membres, profil }) => (profil === undefined ? o.partie.etat().compagnieDuGroupe : poserSous(o, membres[0], membres, lieu, faction, profil)));
  if (groupe) jouerLesOps(o, { op: 'deplacerCompagnie', compagnie: { id: o.partie.etat().compagnieDuGroupe }, vers: { lieu: { id: groupe.lieu } } } as GameOp);
  const poseDe = (h: Combatant) => (changer[h.id] ?? ((x: Combatant) => x))({ ...avecLaBourse(0)({ ...h, items: (h.items ?? []).filter((i) => i.money !== undefined) }), movement: 4 });
  const r = rouverteChangee(o, (data) => ({ ...data, party: data.party.map(poseDe), compagnies: data.compagnies!.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: poseDe(m.heros) })) })) }), jeuOuvert);
  return { r, ids, fermer: () => r.partie.fermer() };
}
const BANDE: Troupe = { lieu: X, faction: LIGUE, membres: ['b1'], profil: 'detrousseurs' };
const PROIE: Troupe = { lieu: Y, faction: GUILDE, membres: ['p1'], profil: 'conquerants' };
const SIEGE = { profil: undefined };
const guet = { verbe: 'embusquer', route: XY } as OrdreDeCampagne;
const versX = (mode = 'pied') => ({ verbe: 'deplacer', route: XY, vers: { lieu: X }, mode }) as OrdreDeCampagne;
const rapport = (b: Banc, issue: 'victoire' | 'defaite') => rapportDeLaRencontre({ ...b.r.partie.etat(), journal: [] }, issue);
const membre = (b: Banc, id: string): Combatant => garanti(placeDuHeros(b.r.partie.etat(), id), id, 'membre').heros;
const sous = (b: Banc, id: string) => toBrass(bourseOf(membre(b, id)));
const objets = (b: Banc, id: string) => (membre(b, id).items ?? []).filter((i) => i.money === undefined).map((i) => i.trappingId);
const embuscades = (b: Banc) => faitsDuTour(b.r).flatMap((f) => (f.genre === 'embuscade' ? [[f.bande.id, f.proie.id, f.issue]] : []));

/** Résout le tour, le groupe, s'il en est un, à l'écran de son lieu. */
function finirLeTour(b: Banc): void {
  if (b.r.partie.etat().party.length) b.r.partie.etat().ouvrirLeLieu();
  resoudreAuSiege(b.r);
}
type Des = Parameters<typeof poserLesDes>[0];
/** Les ordres `ordres` donnés aux compagnies tels quels, puis le tour résolu sous les dés `des` jusqu'à sa première fenêtre ; rend les jets. */
function resoudre(b: Banc, ordres: Readonly<Record<string, OrdreDeCampagne>>, des: Des): string[] {
  const jeuOuvert = jeuDesBandes({ rencontres: b.r.partie.etat().reglageDuTour!.rencontres });
  b.r = rouverteChangee(b.r, (data) => ({ ...data, tourDeCampagne: { ...data.tourDeCampagne!, ordres } as never }), jeuOuvert);
  const jets = poserLesDes(des);
  finirLeTour(b);
  return jets;
}
/** Le tour résolu (`resoudre`), `choix` répondu à chaque fenêtre de choix ; rend les jets. */
function jouerLeTour(b: Banc, ordres: Readonly<Record<string, OrdreDeCampagne>>, des: Des, choix = 'refuser'): string[] {
  const jets = resoudre(b, ordres, des);
  draineLeTour(b.r, 100, undefined, () => choix);
  return jets;
}
/** `f` jouée sur le banc `b`, fermé ensuite. */
const sur = (b: Banc, f: (b: Banc) => void) => {
  try { f(b); } finally { b.r.partie.fermer(); }
};

describe('guetter une route', () => {
  const refusDuGuet = (route: Partial<WorldMap['routes'][number]>, ville = false) => {
    let motif: string | undefined;
    sur(ouvrir([{ ...BANDE, ...SIEGE }], {}, ville ? enVilleSur(carte(route)) : carte(route)), (b) => { motif = refusDOrdonner(b.r.partie.etat(), b.ids[0], guet)?.motif; });
    return motif;
  };
  it('une route de terre se guette ; ni la mer sans navire, ni le fleuve, ni une route en ville', () => {
    expect(refusDuGuet({})).toBeUndefined();
    expect([refusDuGuet({ voie: { id: 'maritime' }, modes: ['mer'] }), refusDuGuet({ voie: { id: 'fluvial' }, sansCourant: true, provenances: { courant: { maison: 'Eau morte de fixture.' } }, modes: ['barge-fluviale'] }), refusDuGuet({}, true)]).toEqual(['ordreNonOffert', 'ordreNonOffert', 'ordreNonOffert']);
  });

  it('une bande vaincue ne tend pas d’embuscade avant d’avoir quitté son lieu', () => {
    const b = ouvrir([{ ...BANDE, ...SIEGE }]);
    b.r = rouverteChangee(b.r, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === b.ids[0] ? { ...c, vaincue: true as const } : c)) }), jeuDesBandes());
    sur(b, () => expect(refusDOrdonner(b.r.partie.etat(), b.ids[0], guet)).toMatchObject({ motif: 'compagnieVaincue' }));
  });
});

describe('le repérage et le barrage', () => {
  it('à pied, qui repère l’embuscade passe ; la meilleure Perception contre la pire Discrétion, un jet chacune', () => {
    sur(ouvrir([{ ...BANDE, membres: ['b1', 'b2'] }, { ...PROIE, membres: ['p1', 'p2'] }], { p1: avecLaBourse(100) }), (b) => {
      const [bande, proie] = b.ids;
      const jets = jouerLeTour(b, { [bande]: guet, [proie]: versX() }, { perception: 1, discretion: 99, intimidation: 1, calme: 99 });
      expect([[...jets], embuscades(b), sous(b, 'p1')]).toEqual([['perception', 'discretion'], [[bande, proie, 'evitee']], 100]);
    });
  });

  it.each([[1, 'detroussement'], [99, 'evitee']] as const)('sous les Vapeurs, la bande passe un Calme au dé %i, la proie aucun : %s (VDM 75 l.211)', (calme, issue) => {
    const sous = (h: Combatant): Combatant => { applyOps(h, [VAPEURS], { idNeuf: idsDeTest, auteurId: null }); return h; };
    sur(ouvrir([BANDE, PROIE], { b1: sous, p1: sous }), (b) => {
      const jets = jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, { perception: 21, discretion: 1, calme: [calme, 1, 99], intimidation: 1 });
      expect([jets, embuscades(b).map((f) => f[2])]).toEqual([['perception', 'discretion', 'calme', ...(calme === 1 ? ['intimidation', 'calme', 'calme'] : [])], [issue]]);
    });
  });

  it('en voiture, la proie qui a repéré la bande a +2 DR contre son barrage ; elle l’évite et passe', () => {
    const enVoiture = (perception: number) => {
      let rendu: { dr?: number; issues: unknown[] } | undefined;
      sur(ouvrir([BANDE, PROIE], { b1: sachant('piegeage'), p1: avecLaBourse(10_000) }, carte({ modes: ['pied', 'diligence'], km: 32 })), (b) => {
        jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX('diligence') }, { perception, discretion: 100 - perception, piegeage: 99, 'conduite-d-attelage': 1 });
        const [conduite] = b.r.partie.etat().journal.flatMap((e) => (e.sorte === 'jet' && e.camp.sujet && 'teste' in e.camp.sujet && 'skill' in e.camp.sujet.teste && e.camp.sujet.teste.skill?.id === 'conduite-d-attelage' ? [e.camp.dr] : []));
        rendu = { dr: conduite, issues: embuscades(b).map((f) => f[2]) };
      });
      return rendu!;
    };
    const [reperee, surprise] = [enVoiture(1), enVoiture(99)];
    expect([reperee.issues, surprise.issues, reperee.dr! - surprise.dr!]).toEqual([['evitee'], ['evitee'], 2]);
  });

  it('en voiture, le barrage gagné par la bande arrête même qui l’avait repérée', () => {
    sur(ouvrir([BANDE, PROIE], { b1: sachant('piegeage'), p1: avecLaBourse(10_000) }, carte({ modes: ['pied', 'diligence'], km: 32 })), (b) => {
      const [bande, proie] = b.ids;
      const jets = jouerLeTour(b, { [bande]: guet, [proie]: versX('diligence') }, { perception: 1, discretion: 99, piegeage: 1, 'conduite-d-attelage': 99, intimidation: 1, calme: 99 });
      expect([[...jets], embuscades(b)]).toEqual([['perception', 'discretion', 'piegeage', 'conduite-d-attelage', 'intimidation', 'calme'], [[bande, proie, 'detroussement']]]);
    });
  });

  it('de deux bandes sur une route, la première seule arrête la proie', () => {
    sur(ouvrir([BANDE, { ...BANDE, membres: ['b2'] }, PROIE]), (b) => {
      const [une, autre, proie] = b.ids;
      jouerLeTour(b, { [une]: guet, [autre]: guet, [proie]: versX() }, { perception: 99, discretion: 1, intimidation: 1, calme: 99 });
      expect(embuscades(b)).toEqual([[une, proie, 'detroussement']]);
    });
  });

  it('laisse passer qui la surpasse en nombre, une alliée de sa faction, et la seconde proie du tour', () => {
    const detroussees = (...proies: Troupe[]) => {
      let faits: unknown[] = [];
      sur(ouvrir([BANDE, ...proies]), (b) => {
        jouerLeTour(b, tableTotale(b.ids, (_id, i) => (i ? versX() : guet)), { perception: 99, discretion: 1, intimidation: 1, calme: 99 });
        faits = embuscades(b).map(([, proie]) => b.ids.indexOf(proie));
      });
      return faits;
    };
    expect([detroussees(PROIE), detroussees({ ...PROIE, membres: ['p1', 'p2'] }), detroussees({ ...PROIE, faction: LIGUE }), detroussees(PROIE, { ...PROIE, membres: ['q1'] })]).toEqual([[1], [], [], [1]]);
  });
});

describe('la bourse ou la vie', () => {
  const NON_REPEREE = { perception: 99, discretion: 1 };
  /** Le membre `h` à 30 partout, sans Compétence ni Talent. */
  const egal = (h: Combatant): Combatant => ({ ...h, skills: [], talents: [], characteristics: tableTotale(Object.keys(h.characteristics) as (keyof Combatant['characteristics'])[], () => 30) });
  const PORTE = { b1: egal, p1: (h: Combatant) => ({ ...egal(avecLaBourse(100)(h)), items: [...avecLaBourse(100)(h).items!, ...['dague', 'epee-batarde'].map((id) => ({ ...itemFromTrappingById(id, idsDeTest)!, equipped: false }))] }) };

  it('menacée avec succès, une compagnie de l’IA donne sa bourse, puis un objet par DR net après le premier, le plus cher d’abord ; elle poursuit sa route', () => {
    sur(ouvrir([BANDE, PROIE], PORTE), (b) => {
      const [bande, proie] = b.ids;
      const cat = catalogueDu(b.r.partie.etat());
      const [cher, autre] = membre(b, 'p1').items!.filter((i) => i.money === undefined).sort((i, j) => valeurDeLObjet(j, cat) - valeurDeLObjet(i, cat));
      jouerLeTour(b, { [bande]: guet, [proie]: versX() }, { ...NON_REPEREE, intimidation: 15, calme: 30 });
      expect([sous(b, 'p1'), sous(b, 'b1')]).toEqual([0, 100]);
      expect([cher, autre].map((i) => [objets(b, 'b1'), objets(b, 'p1')].findIndex((ids) => ids.includes(i.trappingId))), '2 DR nets : un seul objet').toEqual([0, 1]);
      expect(embuscades(b)).toEqual([[bande, proie, 'detroussement']]);
      expect([b.r.partie.etat().tourDeCampagne!.trajets[proie]?.vers, faitsDuTour(b.r).some((f) => f.genre === 'rencontre')]).toEqual([{ lieu: X }, false]);
    });
  });

  it('le délit du voleur suit la valeur prise : Grave jusqu’à une couronne, Odieux au-delà', () => {
    const casier = (valeur: number) => {
      let gravite: string | undefined;
      sur(ouvrir([BANDE, PROIE], { b1: egal, p1: (h) => egal(avecLaBourse(valeur)(h)) }), (b) => {
        jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, { ...NON_REPEREE, intimidation: 10, calme: 30 });
        gravite = membre(b, 'b1').casier?.gravite;
      });
      return gravite;
    };
    expect([casier(100), casier(1000)]).toEqual(['grave', 'odieux']);
  });

  it('qui tient bon se bat sur la route : la bande plus forte lui prend sa bourse seule ; battue, elle est vaincue à son lieu', () => {
    const { membres: _m, ...bande } = BANDE;
    const combat = (forces: string[], issue: 'defaite' | 'victoire') => {
      let rendu: unknown;
      sur(ouvrir([{ ...bande, membres: forces }, PROIE], PORTE, carte(), jeuDesBandes({ rencontres: 'jouees' })), (b) => {
        jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, { ...NON_REPEREE, intimidation: 99, calme: 1 });
        const [rencontre] = b.r.partie.etat().tourDeCampagne!.rencontres;
        expect(rencontre).toMatchObject({ route: XY, camps: [[b.ids[0]], [b.ids[1]]] });
        expect(avecSesReprises(b.r, b.r.partie.rendreLaRencontre(rapport(b, issue))).issue).toBe('appliquee');
        rendu = { faits: embuscades(b).map((f) => f[2]), bourse: sous(b, 'p1'), arme: objets(b, 'p1').includes('epee-batarde'), vaincue: compagnieParId(b.r.partie.etat(), b.ids[0])?.vaincue, vers: b.r.partie.etat().tourDeCampagne!.trajets[b.ids[1]]?.vers.lieu };
      });
      return rendu;
    };
    expect(combat(['b1'], 'victoire')).toEqual({ faits: ['combat'], bourse: 0, arme: true, vaincue: undefined, vers: Y });
    expect(combat(['b1'], 'defaite')).toEqual({ faits: ['combat'], bourse: 100, arme: true, vaincue: true, vers: X });
  });
});

describe('l’embuscade qui tourne au combat met en lice qui s’y trouve (MyEdO/game#5210)', () => {
  /** Les camps de l'embuscade de la première des `troupes` à la deuxième, par rang de troupe, les ordres `ordres` à chacune ; et ce que chaque bande a de son ordre. */
  const camps = (troupes: Troupe[], ordres: readonly OrdreDeCampagne[], reglage: Partial<ReglageDuTour> = { rencontres: 'jouees' }) => {
    let rendu: { camps: number[][][]; ordres: unknown[] } | undefined;
    sur(ouvrir(troupes, {}, carte(), jeuDesBandes(reglage)), (b) => {
      jouerLeTour(b, tableTotale(b.ids, (_id, i) => ordres[i]), { perception: 99, discretion: 1, intimidation: 99, calme: 1 });
      const tour = b.r.partie.etat().tourDeCampagne!;
      rendu = {
        camps: tour.rencontres.map((r) => ('camps' in r ? r.camps.map((camp) => camp.map((id) => b.ids.indexOf(id))) : [])),
        ordres: b.ids.map((id) => tour.ordres[id]?.verbe),
      };
    });
    return rendu!;
  };
  const deLa = (faction: string, id: string, reste: Partial<Troupe> = {}): Troupe => ({ ...BANDE, faction, membres: [id], ...reste });

  it('une autre bande au guet du même passage s’y bat, du même camp ou du sien, et a joué son tour ; qui marche au même pas défend la proie', () => {
    expect(camps([BANDE, PROIE, deLa(LIGUE, 'b2')], [guet, versX(), guet])).toEqual({ camps: [[[0, 2], [1]]], ordres: ['tenir', 'deplacer', 'tenir'] });
    expect(camps([BANDE, PROIE, deLa(RIVALE, 'r1')], [guet, versX(), guet]).camps).toEqual([[[0], [1], [2]]]);
    expect(camps([BANDE, PROIE, { ...PROIE, membres: ['p2'] }], [guet, versX(), versX()]).camps).toEqual([[[0], [1, 2]]]);
  });

  it('qui ne s’y trouve pas n’en est pas : une bande sans guet, une bande trop faible pour en faire sa proie', () => {
    expect(camps([BANDE, PROIE, deLa(RIVALE, 'r1')], [guet, versX(), { verbe: 'tenir' }]).camps).toEqual([[[0], [1]]]);
    expect(camps([{ ...BANDE, membres: ['b1', 'b3'] }, { ...PROIE, membres: ['p1', 'p2'] }, deLa(RIVALE, 'r1')], [guet, versX(), guet]).camps).toEqual([[[0], [1]]]);
  });

  it('la bande battue l’est à son lieu, même si les deux autres camps ne se départagent pas', () => {
    sur(ouvrir([BANDE, PROIE, deLa(RIVALE, 'r1')], {}, carte(), jeuDesBandes({ rencontres: 'jouees' })), (b) => {
      jouerLeTour(b, tableTotale(b.ids, (_id, i) => (i === 1 ? versX() : guet)), { perception: 99, discretion: 1, intimidation: 99, calme: 1 });
      for (const issues of [['defaite', 'victoire', 'victoire'], ['impasse', 'impasse']] as const) {
        expect(avecSesReprises(b.r, b.r.partie.rendreLaRencontre({ ...rapport(b, 'victoire'), issues } as never)).issue).toBe('appliquee');
      }
      expect(b.ids.map((id) => compagnieParId(b.r.partie.etat(), id)?.vaincue)).toEqual([true, undefined, undefined]);
    });
  });

  it('aux dés de l’escarmouche comme au plateau d’un joueur, les trois camps en sont, la bande et sa proie aux prises les premières', () => {
    const troupes = [BANDE, PROIE, deLa(RIVALE, 'r1')];
    const auxDes = (groupe: boolean) => {
      let vus: number[][][] = [];
      sur(ouvrir(groupe ? [troupes[0], { ...PROIE, ...SIEGE }, troupes[2]] : troupes), (b) => {
        jouerLeTour(b, tableTotale(b.ids, (_id, i) => (i === 1 ? versX() : guet)), { perception: 99, discretion: 1, intimidation: 99, calme: 1 });
        vus = faitsDuTour(b.r).flatMap((f) => (f.genre === 'rencontre' ? [f.camps.map((camp) => camp.map(({ id }) => b.ids.indexOf(id)))] : []));
      });
      return vus[0];
    };
    expect([auxDes(false), auxDes(true)]).toEqual([[[0], [1], [2]], [[1], [0], [2]]]);
  });
});

describe('une compagnie tenue par un siège', () => {
  const JOUEES = jeuDesBandes({ rencontres: 'jouees' });
  const NON_REPEREE = { perception: 99, discretion: 1 };

  it('arrêtée, cède sa bourse sans un jet de plus, ou refuse et se bat', () => {
    const arretee = (choix: string) => {
      let rendu: unknown;
      sur(ouvrir([BANDE, { ...PROIE, ...SIEGE }], { p1: avecLaBourse(100) }, carte(), JOUEES, 'manuel'), (b) => {
        const jets = jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, { ...NON_REPEREE, intimidation: 99, calme: 1 }, choix);
        rendu = [jets.length, embuscades(b).map((f) => f[2]), sous(b, 'p1'), b.r.partie.etat().tourDeCampagne!.rencontres.map((x) => 'camps' in x && x.camps.map(([id]) => b.ids.indexOf(id)))];
      });
      return rendu;
    };
    expect(arretee('ceder')).toEqual([2, ['detroussement'], 0, []]);
    expect(arretee('refuser')).toEqual([4, ['combat'], 100, [[1, 0]]]);
  });

  it('en voiture au barrage, désigne qui tient les rênes, le meilleur proposé (LDB 12 l.189)', () => {
    const attele = (h: Combatant) => sachant('conduite-d-attelage')(avecLaBourse(10_000)(h));
    const proie = { ...PROIE, ...SIEGE, membres: ['p1', 'p2'] };
    sur(ouvrir([{ ...BANDE, membres: ['b1', 'b2'] }, proie], { b1: sachant('piegeage'), p1: avecLaBourse(10_000), p2: attele }, carte({ modes: ['pied', 'diligence'], km: 32 }), JOUEES, 'manuel'), (b) => {
      resoudre(b, { [b.ids[0]]: guet, [b.ids[1]]: versX('diligence') }, { ...NON_REPEREE, piegeage: 50 });
      const etat = () => b.r.partie.etat();
      const teste = () => { const p = etat().pendingCascade; const e = p?.participants[p.cursor]?.teste; return e && 'skill' in e ? e.skill?.id : undefined; };
      for (let i = 0; i < 6 && teste() !== 'conduite-d-attelage'; i++) avanceEtapeCascade(etat);
      expect(jeteursAuChoix(etat)).toEqual({ retenu: 'p2', candidats: ['p1', 'p2'] });
      retenirLesParticipants(etat, ['p1']);
      expect(jeteursAuChoix(etat).retenu).toBe('p1');
    });
  });

  it('menacée avec succès, se bat sous la Peur du meneur, ce combat-là seul, sauf immunité ; battue, elle garde sa bourse', () => {
    const immunise = (h: Combatant): Combatant => ({ ...h, psychImmune: true });
    sur(ouvrir([{ ...BANDE, membres: ['b1', 'b2'] }, { ...PROIE, ...SIEGE, membres: ['p1', 'p2'] }], { p1: avecLaBourse(100), p2: immunise }, carte(), JOUEES), (b) => {
      jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, { ...NON_REPEREE, intimidation: 1, calme: 99 });
      const derivee = ouvrirLaRencontre(b.r, JOUEES as never);
      const peurDe = (id: string) => (derivee.partie.etat().battle!.combatants.find((c) => c.id === id)!.psychState ?? []).map((p) => [p.type, p.sourceId]);
      try {
        expect([peurDe('p1').map(([type]) => type), peurDe('p2')]).toEqual([['peur'], []]);
        expect(['b1', 'b2']).toContain(peurDe('p1')[0][1]);
        expect(derivee.partie.etat().battle!.combatants.find((c) => c.id === 'p1')!.activeEffects ?? [], 'l’effet se lève en posant la Peur').toEqual([]);
      } finally { derivee.partie.fermer(); }
      expect(avecSesReprises(b.r, b.r.partie.rendreLaRencontre(rapport(b, 'defaite'))).issue).toBe('appliquee');
      expect(sous(b, 'p1')).toBe(100);
    });
  });

  it('guette elle-même et détrousse une compagnie de l’IA, ou s’y bat au premier camp', () => {
    const guettee = (intimidation: number) => {
      let faits: unknown;
      sur(ouvrir([{ ...BANDE, ...SIEGE }, PROIE], { p1: avecLaBourse(100) }, carte(), JOUEES), (b) => {
        jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, { ...NON_REPEREE, intimidation, calme: 100 - intimidation });
        faits = [embuscades(b).map((f) => f[2]), sous(b, 'b1'), b.r.partie.etat().tourDeCampagne!.rencontres.map((x) => 'camps' in x && x.camps.map(([id]) => b.ids.indexOf(id)))];
      });
      return faits;
    };
    expect([guettee(1), guettee(99)]).toEqual([[['detroussement'], 100, []], [['combat'], 0, [[0, 1]]]]);
  });

  it('la sommation ouverte se reprend à la sauvegarde', () => {
    sur(ouvrir([BANDE, { ...PROIE, ...SIEGE }], { p1: avecLaBourse(100) }, carte(), JOUEES, 'manuel'), (b) => {
      resoudre(b, { [b.ids[0]]: guet, [b.ids[1]]: versX() }, NON_REPEREE);
      const acte = () => b.r.partie.etat().pendingCascade?.participants.map((e) => e.meta?.embuscade?.acte);
      while (acte()?.every((a) => a !== 'sommation')) avanceEtapeCascade(b.r.partie.etat);
      expect(acte()).toContain('sommation');
      const somme = b.r.partie.etat().pendingCascade!.participants.find((e) => e.meta?.embuscade?.acte === 'sommation')!;
      expect(somme.options!.map(({ key, detail }) => [key, detail]), 'refuser dit ce que vaudrait le combat (MyEdO/game#8041)').toEqual([['ceder', undefined], ['refuser', 'Puissance de bataille : 50 pour vous, 50 pour eux. Ils sont au moins aussi forts que vous.']]);
      b.r = rouverteChangee(b.r, (data) => data, JOUEES);
      draineLeTour(b.r, 100, undefined, () => 'ceder');
      expect([embuscades(b).map((f) => f[2]), sous(b, 'b1')]).toEqual([['detroussement'], 100]);
    });
  });
});

describe('en mer (MDG 65 l.5-52 ; MyEdO/game#8024)', () => {
  const MER = { voie: { id: 'maritime' as const }, modes: [NEF] as never };
  const JOUEES = jeuDesBandes({ rencontres: 'jouees' });
  const NON_REPEREE = { perception: 99, discretion: 1 };
  /** Le membre `h` à 40 partout, sachant la seule Compétence `skill`. */
  const matelot = (skill: { id: string; spec?: string }) => (h: Combatant): Combatant => ({
    ...h, talents: [], characteristics: tableTotale(Object.keys(h.characteristics) as (keyof Combatant['characteristics'])[], () => 40),
    skills: [{ ...skill, characteristic: skillCharacteristicById(skill.id), advances: 5 } as SkillInstance],
  });
  const [VOILIER, RAMEUR] = [matelot({ id: 'voile', spec: 'drakkar' }), matelot({ id: 'ramer' })];
  const navire = (uid: string, ownerId: string, lieu: typeof X, cale: readonly [number, number][] = [], vehicleId = NEF): Possession => ({
    uid, nature: 'navire', vehicleId, ownerId, location: { kind: 'au-lieu', ref: { lieu } }, items: [], jauges: {},
    cargo: cale.map(([enc, basePriceGold], i) => ({ uid: `${uid}-lot-${i}`, cargoId: 'sel', enc, basePriceGold })),
  }) as Possession;
  const [CHASSEUR, MARCHAND] = [navire('chasseur', 'b1', X, [[7, 1]]), navire('marchand', 'p1', Y, [[10, 1], [8, 5]])];
  /** Le banc `ouvrir` sur la carte dont la route X-Y est de mer, les navires `navires` à quai. */
  const enMer = (troupes: readonly Troupe[], navires: readonly Possession[], changer: Record<string, (h: Combatant) => Combatant> = { b1: VOILIER, p1: RAMEUR }, jeuOuvert = JOUEES, cadence: 'auto' | 'manuel' = 'auto'): Banc => {
    const b = ouvrir(troupes, changer, carte(MER), jeuOuvert, cadence);
    b.r = rouverteChangee(b.r, (data) => ({ ...data, possessions: [...(data.possessions ?? []), ...navires] as never }), jeuOuvert);
    return b;
  };
  const surMer = { verbe: 'deplacer', route: XY, vers: { lieu: X }, mode: NEF, bateau: 'marchand' } as OrdreDeCampagne;
  const bord = (b: Banc, uid: string) => garanti(b.r.partie.etat().possessions.find((p) => p.uid === uid), uid, 'navire');
  const cale = (b: Banc, uid: string) => (bord(b, uid).cargo ?? []).map((l) => l.enc);
  const course = (b: Banc, des: Des, choix?: string) => jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: surMer }, des, choix);

  it('se guette d’un navire à quai, tenu par qui sait le mener', () => {
    const offert = (navires: readonly Possession[], changer: Record<string, (h: Combatant) => Combatant>) => {
      let refus: string | undefined;
      sur(enMer([{ ...BANDE, ...SIEGE }], navires, changer), (b) => { refus = refusDOrdonner(b.r.partie.etat(), b.ids[0], guet)?.motif; });
      return refus;
    };
    expect([offert([CHASSEUR], { b1: VOILIER }), offert([CHASSEUR], { b1: RAMEUR }), offert([], { b1: VOILIER }), offert([navire('chasseur', 'b1', X, [], NEF_A_VOILE)], { b1: RAMEUR }), offert([navire('ailleurs', 'b1', Y)], { b1: VOILIER })])
      .toEqual([undefined, undefined, 'ordreNonOffert', 'ordreNonOffert', 'ordreNonOffert']);
  });

  it('la proie rattrapée cède sa bourse et de sa cale ce que celle de la bande charge, le plus cher d’abord ; elle garde son navire et sa route', () => {
    sur(enMer([BANDE, PROIE], [CHASSEUR, MARCHAND], { b1: VOILIER, p1: (h) => RAMEUR(avecLaBourse(100)(h)) }), (b) => {
      const [bande, proie] = b.ids;
      const jets = course(b, { ...NON_REPEREE, voile: 1, ramer: 99, intimidation: 1, calme: 99 });
      expect([[...jets], embuscades(b)]).toEqual([['perception', 'discretion', 'voile', 'ramer', 'intimidation', 'calme'], [[bande, proie, 'detroussement']]]);
      expect([sous(b, 'b1'), cale(b, 'chasseur'), cale(b, 'marchand')]).toEqual([100, [7, 8, 5], [5]]);
      expect([bord(b, 'marchand').ownerId, b.r.partie.etat().tourDeCampagne!.trajets[proie]]).toEqual(['p1', expect.objectContaining({ vers: { lieu: X }, bateau: 'marchand' })]);
    });
  });

  it('la proie qui distance la bande passe ; à écart nul, une manche de plus', () => {
    const issue = (voile: number[], ramer: number[]) => {
      let rendu: unknown;
      sur(enMer([BANDE, PROIE], [CHASSEUR, MARCHAND]), (b) => {
        const jets = course(b, { ...NON_REPEREE, voile, ramer, intimidation: 1, calme: 99 });
        rendu = [jets.filter((j) => j === 'voile').length, embuscades(b).map((f) => f[2])];
      });
      return rendu;
    };
    expect([issue([99], [1]), issue([45, 1], [45, 99])]).toEqual([[1, ['evitee']], [2, ['detroussement']]]);
  });

  it('un équipage qui ne sait pas mener son navire ne jette rien, et il est rattrapé', () => {
    sur(enMer([BANDE, PROIE], [CHASSEUR, navire('marchand', 'p1', Y, [], NEF_A_VOILE)]), (b) => {
      const jets = jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: { ...surMer, mode: NEF_A_VOILE } as OrdreDeCampagne }, { ...NON_REPEREE, voile: 40, intimidation: 1, calme: 99 });
      expect([jets.filter((j) => j === 'voile').length, embuscades(b).map((f) => f[2])]).toEqual([1, ['detroussement']]);
    });
  });

  it('la fenêtre dit que nul à bord ne sait mener le navire', () => {
    sur(enMer([{ ...BANDE, ...SIEGE }, PROIE], [CHASSEUR, navire('marchand', 'p1', Y, [], NEF_A_VOILE)], undefined, JOUEES, 'manuel'), (b) => {
      resoudre(b, { [b.ids[0]]: guet, [b.ids[1]]: { ...surMer, mode: NEF_A_VOILE } as OrdreDeCampagne }, { ...NON_REPEREE, voile: 40 });
      for (let i = 0; i < 8 && !poursuiteEnVue(b.r.partie.etat()); i++) avanceEtapeCascade(b.r.partie.etat);
      expect(b.r.partie.etat().pendingCascade!.participants.map((x) => x.label)).toContain(t('sv.sansPilote', { compagnie: 'p1' }));
    });
  });

  it('mène le navire à sa propulsion la plus vive que ses bras servent et que l’un d’eux sait mener (MDG 60 l.7-14)', () => {
    const menee = (membres: string[], changer: Record<string, (h: Combatant) => Combatant>) => {
      let rendu: unknown;
      sur(enMer([{ ...BANDE, membres }], [navire('chasseur', 'b1', X, [], NEF_VIVE)], changer), (b) => {
        const s = b.r.partie.etat();
        const p = propulsionTenue(s, b.ids[0], bord(b, 'chasseur') as never, garanti(s.worldMap!.routes.find((r) => r.id === XY), XY, 'route'));
        rendu = [p?.propulsion.id, p?.menee];
      });
      return rendu;
    };
    expect([menee(['b1', 'b2'], { b1: VOILIER, b2: RAMEUR }), menee(['b1'], { b1: VOILIER }), menee(['b1'], { b1: RAMEUR })])
      .toEqual([['avirons', true], ['voile', true], ['voile', false]]);
  });

  it('la course reprend d’une sauvegarde prise à chacune de ses étapes, et finit de même', () => {
    const issue = (sauver: boolean) => {
      let rendu: unknown;
      sur(enMer([BANDE, { ...PROIE, ...SIEGE }], [CHASSEUR, MARCHAND], { b1: VOILIER, p1: (h) => RAMEUR(avecLaBourse(100)(h)) }, JOUEES, 'manuel'), (b) => {
        const des = { ...NON_REPEREE, voile: 45, ramer: 45, intimidation: 1, calme: 99 };
        resoudre(b, { [b.ids[0]]: guet, [b.ids[1]]: surMer }, des);
        const ecarts: (number | undefined)[] = [];
        for (let i = 0; i < 40 && b.r.partie.etat().pendingCascade; i++) {
          const { voile, ramer } = ecarts.filter((x) => x !== undefined).length > 2 ? { voile: 1, ramer: 99 } : des;
          ecarts.push(poursuiteEnVue(b.r.partie.etat())?.distance);
          if (sauver) b.r = rouverteChangee(b.r, (data) => data, JOUEES);
          poserLesDes({ ...des, voile, ramer });
          avanceEtapeCascade(b.r.partie.etat, undefined, () => 'ceder');
        }
        rendu = [ecarts, embuscades(b).map((f) => f[2]), sous(b, 'b1'), cale(b, 'chasseur'), cale(b, 'marchand')];
      });
      return rendu;
    };
    const suivie = issue(false);
    expect(suivie).toEqual([expect.arrayContaining([10]), ['detroussement'], 100, [7, 8, 5], [5]]);
    expect(issue(true)).toEqual(suivie);
  });

  it('ne s’en prend pas au passager d’un navire de ligne', () => {
    sur(enMer([BANDE, PROIE], [CHASSEUR], { b1: VOILIER, p1: avecLaBourse(100_000) }), (b) => {
      jouerLeTour(b, { [b.ids[0]]: guet, [b.ids[1]]: versX(NEF) }, NON_REPEREE);
      expect([b.r.partie.etat().tourDeCampagne!.trajets[b.ids[1]]?.mode, embuscades(b)]).toEqual([NEF, []]);
    });
  });

  it('battue, la proie perd son navire, qui s’amarre au port de la bande, et fait demi-tour une seule fois ; tenue par un siège, elle le garde', () => {
    const battue = (proie: Troupe) => {
      let rendu: unknown;
      sur(enMer([BANDE, proie], [CHASSEUR, MARCHAND, navire('entrepot', 'p1', Z, [[5, 1]])]), (b) => {
        course(b, { ...NON_REPEREE, voile: 1, ramer: 99, intimidation: 99, calme: 1 });
        const [rencontre] = b.r.partie.etat().tourDeCampagne!.rencontres;
        expect(rencontre).toMatchObject({ route: XY });
        const auPremierCamp = 'camps' in rencontre && rencontre.camps[0][0] === b.ids[0];
        expect(avecSesReprises(b.r, b.r.partie.rendreLaRencontre(rapport(b, auPremierCamp ? 'victoire' : 'defaite'))).issue).toBe('appliquee');
        expect(bord(b, 'entrepot'), 'son navire chargé d’un autre port lui reste').toMatchObject({ ownerId: 'p1', location: { ref: { lieu: Z } } });
        const { ownerId, location } = bord(b, 'marchand');
        rendu = [ownerId, location, b.r.partie.etat().tourDeCampagne!.trajets[b.ids[1]]?.vers];
      });
      return rendu;
    };
    expect(battue(PROIE)).toEqual(['b1', { kind: 'au-lieu', ref: { lieu: X } }, { lieu: Y }]);
    expect(battue({ ...PROIE, ...SIEGE })).toEqual(['p1', expect.anything(), { lieu: Y }]);
  });

  it('au siège, la fenêtre de la manche montre l’écart entre les deux navires', () => {
    sur(enMer([BANDE, { ...PROIE, ...SIEGE }], [CHASSEUR, MARCHAND], undefined, JOUEES, 'manuel'), (b) => {
      resoudre(b, { [b.ids[0]]: guet, [b.ids[1]]: surMer }, { ...NON_REPEREE, voile: 45, ramer: 45 });
      const { guet: { surprise, echappement }, escapeDistances } = navigationMaritime(catalogueDu(b.r.partie.etat())).poursuite;
      expect(poursuiteEnVue(b.r.partie.etat())).toBeNull();
      for (let i = 0; i < 8 && !poursuiteEnVue(b.r.partie.etat()); i++) avanceEtapeCascade(b.r.partie.etat);
      expect(poursuiteEnVue(b.r.partie.etat())).toMatchObject({ fuit: true, distance: surprise, echappement: escapeDistances.find((d) => d.id === echappement)!.distance });
    });
  });
});

describe('la bande de l’IA', () => {
  it('guette la route où une proie est en marche, ou s’y met ce tour, ordonnée avant elle ou non ; sans proie, non', () => {
    const ordonnes = (troupes: Troupe[], ordonner?: (b: Banc) => void) => {
      let faits: unknown;
      sur(ouvrir(troupes), (b) => {
        poserLesDes({ perception: 99, discretion: 1, intimidation: 1, calme: 99 });
        ordonner?.(b);
        const bande = b.ids[troupes.indexOf(BANDE)];
        expect(ordreDeLIA(b.r.partie.etat() as never, bande).ordre.verbe).toBe(ordonner ? 'embusquer' : 'tenir');
        finirLeTour(b);
        draineCascade(b.r.partie.etat, 100, undefined, () => 'refuser');
        faits = embuscades(b).length;
      });
      return faits;
    };
    expect(ordonnes([BANDE, { ...PROIE, ...SIEGE }], (b) => ordonnerAuSiege(b.r, b.ids[1], versX()))).toBe(1);
    expect(ordonnes([BANDE, PROIE]), 'la proie de l’IA part conquérir X après elle au rang').toBe(1);
    expect(ordonnes([BANDE])).toBe(0);
  });

  it('vaincue, elle quitte son lieu au lieu de guetter', () => {
    const b = ouvrir([BANDE, { ...PROIE, ...SIEGE }]);
    ordonnerAuSiege(b.r, b.ids[1], versX());
    b.r = rouverteChangee(b.r, (data) => ({ ...data, compagnies: data.compagnies!.map((c) => (c.id === b.ids[0] ? { ...c, vaincue: true as const } : c)) }), jeuDesBandes());
    sur(b, () => expect(ordreDeLIA(b.r.partie.etat() as never, b.ids[0]).ordre.verbe).not.toBe('embusquer'));
  });
});
