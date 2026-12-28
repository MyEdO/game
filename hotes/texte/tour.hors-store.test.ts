/**
 * LE TOUR DE CAMPAGNE JOUÉ À L'HÔTE TEXTE, L'IA QUI ORDONNE (MyEdO/game#5695, #5585 ; plan
 * `docs/plans/2026-12-03-tour-de-campagne.md` § 3.5 à § 3.7, § 3.9, § 3.12) : un jeu qui déclare un réglage du tour et un
 * profil `conquerir`, sa carte une compagnie de départ de la guilde en A ; par les seuls outils de l'hôte, le meneur
 * renvoyé ; la compagnie de départ née à son effectif, la suite du premier `resoudreLeTour` dit l'ordre de l'IA et son
 * départ, le journal son arrivée, la prise de B sans combat et la clôture ; la partie rouverte par son fichier rejoue le
 * même journal ; `ordonner` sur la compagnie de l'IA est refusé, en règle sans siège, en permission au siège.
 *
 * Carte, scènes et scénario CONSTRUITS ; factions de fixture posées par la bibliothèque de l'hôte
 * (`factionsDeTest.testkit.ts`).
 */
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import type { GesteDeLAgent } from './serveur';
import { fermerLaTable, table, verbe } from './hote.testkit';
import { lireLeFichier, rejouer } from './partieTexte';
import { catalogueDeLaPartie, type ContenuDUnJeu } from '../../src/hote/contenu';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from '../../src/hote/catalogue';
import { contenu as contenuDuCommun } from '../../src/scenes/fixtures/contenuDuCommun';
import { BIBLIOTHEQUE } from '../../src/data/_racines-vivantes.generated';
import { GUILDE, LIVRE_DES_FACTIONS } from '../../src/engine/factionsDeTest.testkit';
import { lieuDeTest } from '../../src/engine/lieuDeTest.testkit';
import { buildScene } from '../../src/noyau/mapSpec';
import { heros } from '../../src/noyau/herosDeRencontre.testkit';
import { compagnieParId } from '../../src/noyau/compagnies';
import { t } from '../../src/i18n';
import { minutesParSemaine } from '../../src/engine/clock';
import { catalogueDuProcessus } from '../../src/data/catalogueDuProcessus';
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import type { JeuOuvert } from '../../src/hote/partie';
import type { ReglageDuTour } from '../../src/noyau/tourDeCampagne/etat';
import type { ProfilDeCompagnie } from '../../src/noyau/profilsDeCompagnie';
import type { WorldMap } from '../../src/noyau/worldMap';
import type { Scene } from '../../src/noyau/monde/scene';
import type { Id } from '../../src/data/schemas/grammaire/ref';

const [A, B] = ['a', 'b'].map((id) => lieuDeTest(`tour-texte-${id}`));
/** La durée du tour, en minutes. */
const DUREE_DU_TOUR = 480;
const REGLAGE: ReglageDuTour = { duree: DUREE_DU_TOUR, rencontre: 'rencontre', rencontres: 'jouees' };
/** Le combat de chaque route des cartes du tour : la scène de route, à la rencontre du réglage. MyEdO/game#6082 */
const COMBAT_DE_ROUTE = { scene: { id: 'scene-route' }, encounter: 'rencontre' };
/** Le profil des conquérants : un soldat, sa période la durée du tour. */
const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat' as Id<'career'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: DUREE_DU_TOUR, recompense: { bareme: 'seance/bonne' }, ordres: { buts: { conquerir: 1 }, portee: 10 },
};

/** La scène du lieu `lieu` : la rencontre du réglage ancrée au point d'entrée `adverse`. */
const sceneDu = (lieu: string): Scene => buildScene({
  id: `scene-${lieu}`, label: lieu, size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
  encounters: [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }],
});

/** A, tenu par la guilde, où part la compagnie des Conquérants, ralliée à elle ; et B, tenu par personne, à 4 km à pied. */
const carte = (): WorldMap => ({
  id: 'carte-du-tour-texte', label: 'Carte du tour',
  places: [
    {
      id: A, label: 'Lieu A', pos: { x: 0, y: 0 }, scene: { id: `scene-${A}` }, tenant: { faction: { id: GUILDE } },
      compagnies: [{ label: 'Conquérants', profil: 'conquerants', faction: { id: GUILDE } }],
    },
    { id: B, label: 'Lieu B', pos: { x: 10, y: 0 }, scene: { id: `scene-${B}` } },
  ],
  routes: [{ id: 'route-ab', a: { id: A }, b: { id: B }, km: 4, modes: ['pied'], ambush: COMBAT_DE_ROUTE }],
});

const SCENARIO: TestScenario = {
  id: 'tour-texte', order: 0, category: 'scenarios', icon: 'scenario/voyage', title: 'Tour de campagne', tests: 'le tour joué à l’hôte texte', partyNote: 'Un meneur',
  construire: () => ({ party: [heros('meneur', 40, [])], scene: sceneDu(A), extraScenes: [sceneDu(B), sceneDu('route')], worldMap: carte() }),
};
/** Ce que le jeu déclare : une réserve, le profil des conquérants et le réglage du tour. */
const JEU = { profilsDeCompagnie: { conquerants: CONQUERANTS }, reglageDuTour: REGLAGE } satisfies Partial<JeuOuvert>;
const CONTENU = { ...contenuDuCommun, scenarios: [SCENARIO], ...JEU } satisfies ContenuDUnJeu;
const CATALOGUE = catalogueDeLaPartie(CONTENU.scenarios);

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));
afterEach(fermerLaTable);

/** L'état que rejoue le texte `texte` d'un fichier de partie du contenu `contenu`. */
function etatDuFichier(texte: string, contenu: ContenuDUnJeu = CONTENU) {
  const { entete, gestes } = lireLeFichier(CATALOGUE, contenu.campagnes, texte);
  const r = rejouer(CATALOGUE, contenu.campagnes, contenu, entete, gestes);
  try {
    const { compagnies, tourDeCampagne, net, gameTime } = r.partie.etat();
    return structuredClone({ compagnies, tourDeCampagne, mySeat: net.mySeat, gameTime });
  } finally {
    r.partie.fermer();
  }
}

/** La partie neuve du jeu `jeu` : la compagnie de départ de l'IA posée en A sous les conquérants, ralliée à la guilde, à
 *  son effectif ; le meneur mis en réserve puis renvoyé, le groupe sans membre. Rend aussi l'id de la compagnie de l'IA. */
function partieAuTour(jeu: typeof JEU = JEU, options: { cadence?: 'auto' } = {}) {
  const contenu = { ...CONTENU, ...jeu };
  const tb = table(undefined, [SCENARIO], jeu);
  const applique = (...gestes: GesteDeLAgent[]) => {
    const r = tb.jouer(...gestes);
    if (r.erreur) throw new Error(r.texte);
    return r.texte;
  };
  const n = tb.nouvelle(SCENARIO.id, { graine: 5695, ...options });
  if (n.erreur) throw new Error(n.texte);
  applique(verbe('mettreEnReserve', 'meneur'), verbe('renvoyerLeHeros', 'meneur'));
  const ia = etatDuFichier(tb.fichier(), contenu).compagnies.find((c) => c.label === 'Conquérants');
  expect(ia, 'la compagnie de départ de l’IA, ralliée en A').toMatchObject({ faction: GUILDE, position: { lieu: A }, pilotage: { profil: 'conquerants' } });
  expect(ia!.reserve.map((m) => m.heros.career), 'la compagnie de départ née à son effectif').toEqual(['soldat']);
  return { ...tb, applique, ia: ia!.id, etat: () => etatDuFichier(tb.fichier(), contenu) };
}

/** Les rangs des lignes `lignes` dans `texte`, chacune présente et dans l'ordre. */
function dansLOrdre(texte: string, lignes: readonly string[]): void {
  const rangs = lignes.map((l) => texte.indexOf(l));
  expect(rangs.every((r) => r >= 0), texte).toBe(true);
  expect([...rangs].sort((a, b) => a - b), texte).toEqual(rangs);
}

/** Le journal de la partie lu par `lire` depuis la ligne `depuis`, page après page par la suite que chaque page
 *  donne. */
function journalDepuis(lire: ReturnType<typeof table>['lire'], depuis: number): string {
  const pages: string[] = [];
  for (let k: number | null = depuis; k !== null;) {
    const page = lire('journal', { depuis: k }).texte;
    pages.push(page);
    const suite = /: `lire \{"quoi":"journal","depuis":(\d+)\}`$/.exec(page);
    k = suite ? Number(suite[1]) : null;
  }
  return pages.join('\n');
}

const ORDRE = t('tour.journal.but.conquerir', { numero: 1, compagnie: 'Conquérants', cible: 'Lieu B' });
const DEPART = 'Conquérants se met en route (à pied) ; arrivée attendue';

describe('le tour de campagne à l’hôte texte : l’IA ordonne (MyEdO/game#5695)', () => {
  it('`resoudreLeTour` : la suite dit l’ordre de l’IA et son départ, le journal son arrivée, la prise de B et la clôture ; la partie rouverte par son fichier rejoue le même tour', () => {
    const tb = partieAuTour();
    const suite = tb.applique(verbe('resoudreLeTour'));
    dansLOrdre(suite, [ORDRE, DEPART]);
    const journal = journalDepuis(tb.lire, 0);
    dansLOrdre(journal, [
      ORDRE, DEPART, t('tour.journal.arrivee', { compagnie: 'Conquérants', lieu: 'Lieu B' }),
      t('tour.journal.prise', { lieu: 'Lieu B', tenant: 'La guilde' }), t('tour.journal.cloture', { numero: 1 }),
    ]);

    const rejoue = etatDuFichier(tb.fichier());
    expect(compagnieParId(rejoue, tb.ia)?.position, 'la compagnie de l’IA est à B').toEqual({ lieu: B });
    expect(rejoue.tourDeCampagne, 'le tour 2 attend').toMatchObject({ numero: 2, ordres: {}, trajets: {}, rencontres: [] });
    tb.hote.fermer();
    expect(journalDepuis(tb.lire, 0), 'la partie rouverte par son fichier').toBe(journal);
  });

  it('un tour d’une semaine (`joursParSemaine` jours) : l’horloge avance d’autant, la compagnie de l’IA arrive à B et le tour 2 attend (MyEdO/game#7009)', () => {
    const semaine = minutesParSemaine(catalogueDuProcessus());
    const tb = partieAuTour({ ...JEU, reglageDuTour: { ...REGLAGE, duree: { semaines: 1 } } });
    const avant = tb.etat().gameTime;
    tb.applique(verbe('resoudreLeTour'));
    const apres = tb.etat();
    expect([apres.gameTime - avant, compagnieParId(apres, tb.ia)?.position, apres.tourDeCampagne?.numero]).toEqual([semaine, { lieu: B }, 2]);
  });

  it('en cadence auto, où chaque appel programme son pilote, un geste refusé reste refusé (MyEdO/game#7781)', () => {
    const tb = partieAuTour(JEU, { cadence: 'auto' });
    const avant = tb.fichier();
    const r = tb.jouer(verbe('ordonner', tb.ia, { verbe: 'tenir' }));
    expect(r.erreur, r.texte).toBe('regle');
    expect(tb.fichier()).toBe(avant);
  });

  it('`ordonner` sur la compagnie de l’IA : refusé en règle sans siège, en permission au siège, rien ne s’écrit', () => {
    const tb = partieAuTour();
    const avant = tb.fichier();
    const sansSiege = tb.jouer(verbe('ordonner', tb.ia, { verbe: 'tenir' }));
    expect(sansSiege.erreur, sansSiege.texte).toBe('regle');
    expect(sansSiege.texte.replace(/\s+/g, ' ')).toContain(t('refus.tenueParLIA', { compagnie: 'Conquérants' }));
    const siege = etatDuFichier(tb.fichier()).mySeat;
    const auSiege = tb.jouer({ ...verbe('ordonner', tb.ia, { verbe: 'tenir' }), siege });
    expect(auSiege.erreur, auSiege.texte).toBe('permission');
    expect(auSiege.texte).toContain(`ordonner refusée au siège ${siege}`);
    expect(tb.fichier()).toBe(avant);
  });
});
