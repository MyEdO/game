/**
 * LES AFFAIRES DU TOUR JOUÉES À L'HÔTE TEXTE (MyEdO/game#7230) : la visite de site que `r1` accompagne et la rencontre
 * d'une compagnie où il sert s'ouvrent dans leur partie dérivée, se jouent par les gestes du fichier et se rendent au
 * tour ; la rencontre de deux compagnies de l'IA se joue sans ligne au fichier. Chaque fichier se rejoue au même monde.
 *
 * Carte, scènes et scénarios CONSTRUITS ; banc de l'expédition (`bancDeLExpedition.testkit.ts`).
 * Lustria 84 l.9-51 ; Lustria 85 l.27.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { fermerLaTable, table, verbe } from './hote.testkit';
import {
  fermerLaPartie,
  jouerUnGeste,
  ligneDuFichier,
  lireLeFichier,
  nouvelEnteteDuFichier,
  rejouer,
  type EnteteDuFichier,
  type PartieRejouee,
} from './partieTexte';
import { RENDRE_LA_VISITE } from './outils';
import { catalogueDeLaPartie, type ContenuDUnJeu } from '../../src/hote/contenu';
import { choisirSansJoueur } from '../../src/hote/rencontre';
import { fenetreADessiner } from '../../src/hote/gestes';
import { appelDuGeste } from '../../src/hote/elements';
import type { Geste } from '../../src/hote/geste';
import type { JeuOuvert } from '../../src/hote/partie';
import { poserLeDataset } from '../../src/data/datasetDeTest.testkit';
import paquetDeTest from '../../src/scenes/fixtures/paquet-de-test.json';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import { jeuAccompagne, poserLeBancDeLExpedition } from '../../src/bancDeLExpedition.testkit';
import { CONQUERANTS, sceneDu } from '../../src/noyau/tourDeCampagne.testkit';
import { COMPTOIR, FOUILLES, RANGEES, RUINES, carteAuSite } from '../../src/noyau/sites.testkit';
import { GUILDE, LIGUE, LIVRE_DES_FACTIONS } from '../../src/engine/factionsDeTest.testkit';
import { campagneDuPaquet, fenetreDuJeu } from '../../src/noyau';
import { activeCombatant } from '../../src/noyau/combatFlow';
import { heros } from '../../src/noyau/herosDeRencontre.testkit';
import { placesOffertes } from '../../src/noyau/creation/engagement';
import { t } from '../../src/i18n';
import type { WorldMap } from '../../src/noyau/worldMap';

poserLeBancDeLExpedition();
poserLeDataset('factions', (factions) => [...factions, ...LIVRE_DES_FACTIONS['factions.json']] as never);
afterEach(fermerLaTable);

/** Les teneurs : sans ordres, la compagnie de l'IA tient son lieu. */
const { ordres: _ordres, ...TENEURS } = CONQUERANTS;
const ACCOMPAGNE = jeuAccompagne();
const JEU = { ...ACCOMPAGNE, profilsDeCompagnie: { ...ACCOMPAGNE.profilsDeCompagnie, conquerants: CONQUERANTS, teneurs: TENEURS } } satisfies Partial<JeuOuvert>;

/** La carte du comptoir, d'où part la compagnie de la guilde sous le profil `profil`, et des ruines à la rangée profanée,
 *  tenues par les Gardes de la ligue si `gardees`. */
function carteDe(profil: string, gardees: boolean): WorldMap {
  const { places: [comptoir, ruines], ...carte } = carteAuSite({ rangee: RANGEES.profanee });
  return {
    ...carte,
    places: [
      { ...comptoir, compagnies: [{ label: 'Employeurs', profil, faction: { id: GUILDE } }] },
      gardees ? { ...ruines, tenant: { faction: { id: LIGUE } }, compagnies: [{ label: 'Gardes', profil: 'teneurs', faction: { id: LIGUE } }] } : ruines,
    ],
  };
}

/** Le scénario `id` sur la carte `worldMap` : `r1` seul au groupe, chaque lieu et la route à leur scène. */
const scenarioSur = (id: string, worldMap: WorldMap): TestScenario => ({
  id, order: 0, category: 'scenarios', icon: 'scenario/voyage', title: id, tests: 'les affaires du tour à l’hôte texte', partyNote: 'Un héros',
  construire: () => ({ party: [heros('r1', 60, [])], scene: sceneDu(COMPTOIR), extraScenes: [sceneDu(RUINES), sceneDu('route')], worldMap }),
});
const VISITE = scenarioSur('visite-du-tour', carteDe('explorateurs', false));
const RENCONTRE = scenarioSur('rencontre-du-tour', carteDe('conquerants', true));
const SCENARIOS = [VISITE, RENCONTRE];
/** La campagne de fixture : le paquet de test du commun sur la carte de la rencontre. */
const CAMPAGNE = campagneDuPaquet({
  ...paquetDeTest, id: 'campagne-du-tour', scenes: [...paquetDeTest.scenes, ...[COMPTOIR, RUINES, 'route'].map((l) => sceneDu(l))], worldMap: carteDe('conquerants', true),
}, 'campagne-du-tour-projet.json');
const CONTENU = { ...contenuDuCommun, scenarios: SCENARIOS, campagnes: [CAMPAGNE], ...JEU } satisfies ContenuDUnJeu;
const CATALOGUE = catalogueDeLaPartie(CONTENU.scenarios);

const geste = (type: string, ...args: unknown[]): Geste => ({ type, args });

/** Joue sur `r` le geste attendu de chaque fenêtre, ou son choix sans joueur, ou son premier geste ouvert, jusqu'au repos. */
function fermerLesFenetres(r: PartieRejouee): void {
  for (;;) {
    const e = r.partie.etat();
    const tenue = fenetreDuJeu(e);
    if (!tenue) return;
    const gestes = fenetreADessiner(e)?.gestes ?? [];
    const attendu = gestes.find((g) => g.attendu);
    const suite = attendu ? appelDuGeste(attendu) : choisirSansJoueur(tenue, e) ?? gestes.filter((g) => g.ouvert && !g.reglage && !g.aChoisir).map(appelDuGeste)[0];
    if (!suite) throw new Error(`la fenêtre ${tenue.cle} n’offre aucun geste`);
    jouerUnGeste(r, suite as Geste);
  }
}

/** La partie neuve du scénario `sc`, à la cadence `cadence` : `r1` mis en réserve, détaché auprès des Employeurs s'il
 *  `accompagne`, renvoyé sinon. */
function partieDe(sc: TestScenario, { accompagne = true, cadence = 'auto' }: { accompagne?: boolean; cadence?: string } = {}): PartieRejouee {
  const r = rejouer(CATALOGUE, CONTENU.campagnes, CONTENU, nouvelEnteteDuFichier(CATALOGUE, CONTENU.campagnes, { scenario: sc.id, graine: 7230, cadence }), []);
  jouerUnGeste(r, geste('mettreEnReserve', 'r1'));
  jouerUnGeste(r, accompagne ? (placesOffertes(r.partie.etat())[0].engagement as unknown as Geste) : geste('renvoyerLeHeros', 'r1'));
  return r;
}

/** Le fichier de la partie `r`. */
const fichierDe = (r: { entete: EnteteDuFichier; gestes: readonly Geste[] }) => [r.entete, ...r.gestes].map(ligneDuFichier).join('');

/** Ce que rend le monde de `r` : son horloge, son tour, ses compagnies, ses héros, ses sites visités et son journal. */
function mondeDe(r: PartieRejouee) {
  const { gameTime, tourDeCampagne, compagnies, party, sitesVisites, scene } = r.partie.etat();
  return structuredClone({ gameTime, tourDeCampagne, compagnies, party, sitesVisites, scene: scene?.id, journal: r.journal, reprises: r.reprises, affaire: r.affaire && Object.keys(r.affaire).sort() });
}

/** Rejoue trois fois le fichier de `r` : chaque rejeu rend le monde de `r`. */
function seRejoue(r: PartieRejouee): void {
  const monde = mondeDe(r);
  for (let i = 0; i < 3; i++) {
    const { entete, gestes } = lireLeFichier(CATALOGUE, CONTENU.campagnes, fichierDe(r));
    const rejouee = rejouer(CATALOGUE, CONTENU.campagnes, CONTENU, entete, gestes);
    try {
      expect(mondeDe(rejouee), `rejeu ${i + 1}`).toEqual(monde);
    } finally {
      fermerLaPartie(rejouee);
    }
  }
}

describe('les affaires du tour à l’hôte texte (MyEdO/game#7230)', () => {
  it('la visite que r1 accompagne s’ouvre, ses gestes jouent le site, la ligne de l’hôte la rend au tour ; en cours comme rendue, le fichier se rejoue', () => {
    const r = partieDe(VISITE);
    try {
      const { numero } = r.partie.etat().tourDeCampagne!;
      jouerUnGeste(r, geste('resoudreLeTour'));
      fermerLesFenetres(r);
      expect([r.affaire && 'visite' in r.affaire && r.affaire.visite, r.partie.etat().scene?.id], 'la visite ouverte à la scène de son site').toEqual([RUINES, `scene-${RUINES}`]);
      expect(() => jouerUnGeste(r, geste(RENDRE_LA_VISITE)), 'le site jamais visité').toThrow(t('hote.refus.visiteEnCours'));
      jouerUnGeste(r, geste('entrerAuSite'));
      fermerLesFenetres(r);
      expect(() => jouerUnGeste(r, geste(RENDRE_LA_VISITE)), 'le site ouvert').toThrow(t('hote.refus.visiteEnCours'));
      seRejoue(r);
      jouerUnGeste(r, geste('fouillerLeSite', 'r1', FOUILLES.sansTest));
      fermerLesFenetres(r);
      jouerUnGeste(r, geste('fouillerLeSite', 'r1', FOUILLES.poursuite));
      fermerLesFenetres(r);
      jouerUnGeste(r, geste('quitterLeSite'));
      fermerLesFenetres(r);
      jouerUnGeste(r, geste(RENDRE_LA_VISITE));
      fermerLesFenetres(r);
      expect([r.affaire, r.partie.etat().tourDeCampagne!.numero, r.partie.etat().sitesVisites[RUINES]?.closes], 'le tour clos, la fouille au monde').toEqual([null, numero + 1, [FOUILLES.sansTest]]);
      expect(() => jouerUnGeste(r, geste(RENDRE_LA_VISITE)), 'aucune visite').toThrow(t('hote.refus.aucuneVisite'));
      jouerUnGeste(r, geste('resoudreLeTour'));
      fermerLesFenetres(r);
      expect(r.partie.etat().faitsDuTour.map(({ fait }) => fait.genre), 'au tour suivant, l’expédition rentre').toContain('expedition-rentree');
      seRejoue(r);
    } finally {
      fermerLaPartie(r);
    }
  }, 180_000);

  it('la rencontre de la compagnie où r1 sert attend, dans sa partie dérivée, le geste de r1 à son tour ; en plein combat, le fichier se rejoue', () => {
    const r = partieDe(RENCONTRE, { cadence: 'manuel' });
    try {
      jouerUnGeste(r, geste('resoudreLeTour'));
      fermerLesFenetres(r);
      const { battle, scene } = r.partie.etat();
      expect([r.affaire && Object.keys(r.affaire).sort(), scene?.id, activeCombatant(battle!)?.id], 'le tour de r1, à la scène du lieu').toEqual([['monde', 'temoin'], `scene-${RUINES}`, 'r1']);
      expect(() => jouerUnGeste(r, geste(RENDRE_LA_VISITE)), 'une rencontre n’est pas une visite').toThrow(t('hote.refus.aucuneVisite'));
      seRejoue(r);
    } finally {
      fermerLaPartie(r);
    }
  }, 180_000);

  it('en cadence `auto`, la même rencontre va à son issue, qui la rend au tour', () => {
    const r = partieDe(RENCONTRE);
    try {
      const { numero } = r.partie.etat().tourDeCampagne!;
      jouerUnGeste(r, geste('resoudreLeTour'));
      fermerLesFenetres(r);
      expect([r.affaire, r.partie.etat().tourDeCampagne!.numero], 'la rencontre rendue, le tour clos').toEqual([null, numero + 1]);
      expect(r.partie.etat().faitsDuTour.map(({ fait }) => fait.genre), 'la rencontre a eu lieu').toContain('issue');
      seRejoue(r);
    } finally {
      fermerLaPartie(r);
    }
  }, 180_000);

  it('la rencontre de deux compagnies de l’IA se joue aux dés du monde, sans ligne au fichier', () => {
    const r = partieDe(RENCONTRE, { accompagne: false });
    try {
      const { numero } = r.partie.etat().tourDeCampagne!;
      const avant = r.gestes.length;
      jouerUnGeste(r, geste('resoudreLeTour'));
      expect([r.affaire, r.gestes.length - avant, r.partie.etat().tourDeCampagne!.numero], 'un seul geste, le tour clos').toEqual([null, 1, numero + 1]);
      expect(r.partie.etat().faitsDuTour.map(({ fait }) => fait.genre), 'la rencontre a eu lieu').toContain('issue');
      seRejoue(r);
    } finally {
      fermerLaPartie(r);
    }
  }, 180_000);

  it('une campagne se joue un tour, la rencontre de ses compagnies aux dés du monde, et son fichier se rejoue', () => {
    const r = rejouer(CATALOGUE, CONTENU.campagnes, CONTENU, nouvelEnteteDuFichier(CATALOGUE, CONTENU.campagnes, { campagne: CAMPAGNE.id, graine: 7230 }), []);
    try {
      const { numero } = r.partie.etat().tourDeCampagne!;
      jouerUnGeste(r, geste('resoudreLeTour'));
      fermerLesFenetres(r);
      expect([r.affaire, r.partie.etat().tourDeCampagne!.numero, r.partie.etat().faitsDuTour.some(({ fait }) => fait.genre === 'issue')]).toEqual([null, numero + 1, true]);
      seRejoue(r);
    } finally {
      fermerLaPartie(r);
    }
  }, 180_000);

  it('la vue de l’outil nomme la visite, ce qui la retient, puis le geste qui la rend', () => {
    const tb = table(undefined, SCENARIOS, JEU);
    const r = partieDe(VISITE);
    jouerUnGeste(r, geste('resoudreLeTour'));
    fermerLesFenetres(r);
    const gestes = r.gestes.map((g) => verbe(g.type, ...g.args));
    fermerLaPartie(r);
    expect(tb.nouvelle(VISITE.id, { graine: 7230, cadence: 'auto' }).erreur).toBeNull();
    const ouverte = tb.jouer(...gestes);
    expect(ouverte.texte).toContain(`visite du tour, Ruines : ${t('hote.refus.visiteEnCours')}`);
    const quittee = tb.jouer(verbe('entrerAuSite'), verbe('quitterLeSite'));
    expect(quittee.texte).toContain(`visite du tour, Ruines : \`jouer {"gestes":[{"verbe":"${RENDRE_LA_VISITE}"}]}\``);
    expect(tb.jouer(verbe(RENDRE_LA_VISITE)).texte).not.toContain('visite du tour');
  }, 180_000);
});
