/**
 * LE TOUR DE CAMPAGNE JOUÉ À L'HÔTE TEXTE, L'IA QUI ORDONNE (MyEdO/game#5695, #5585 ; plan
 * `docs/plans/2026-12-03-tour-de-campagne.md` § 3.5 à § 3.7, § 3.9, § 3.12) : un jeu qui déclare un réglage du tour et un
 * profil `conquerir`, sa carte une compagnie de départ de la guilde en A ; par les seuls outils de l'hôte, le meneur
 * renvoyé ; le premier `resoudreLeTour` passe le temps où le pilote recrute ; au second, la suite du geste dit l'ordre de
 * l'IA et son départ, le journal son arrivée, la prise de B sans combat et la clôture ; la partie rouverte par son fichier
 * rejoue le même journal ; `ordonner` sur la compagnie de l'IA est refusé, en règle sans siège, en permission au siège.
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
import type { TestScenario } from '../../src/scenes/test-scenarios/_shared';
import type { JeuOuvert } from '../../src/hote/partie';
import type { ReglageDuTour } from '../../src/noyau/tourDeCampagne';
import type { ProfilDeCompagnie } from '../../src/noyau/profilsDeCompagnie';
import type { WorldMap } from '../../src/noyau/worldMap';
import type { Scene } from '../../src/noyau/monde/scene';
import type { Id } from '../../src/data/schemas/grammaire/ref';

const [A, B] = ['a', 'b'].map((id) => lieuDeTest(`tour-texte-${id}`));
const REGLAGE: ReglageDuTour = { duree: 480, rencontre: 'rencontre', sceneDeRoute: 'scene-route' };
/** Le profil des conquérants : sa période est la durée du tour, son pilote recrute pendant le temps du premier tour. */
const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat' as Id<'career'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: REGLAGE.duree, recompense: { bareme: 'seance/bonne' }, ordres: { cible: 'conquerir' },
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
  routes: [{ id: 'route-ab', a: { id: A }, b: { id: B }, km: 4, modes: ['pied'] }],
});

const SCENARIO: TestScenario = {
  id: 'tour-texte', order: 0, category: 'scenarios', icon: 'scenario/voyage', title: 'Tour de campagne', tests: 'le tour joué à l’hôte texte', partyNote: 'Un meneur',
  construire: () => ({ party: [heros('meneur', 40, [])], scene: sceneDu(A), extraScenes: [sceneDu(B), sceneDu('route')], worldMap: carte() }),
};
/** Ce que le jeu déclare : une réserve, le profil des conquérants et le réglage du tour. */
const JEU = { tientUneReserve: true, profilsDeCompagnie: { conquerants: CONQUERANTS }, reglageDuTour: REGLAGE } satisfies Partial<JeuOuvert>;
const CONTENU = { ...contenuDuCommun, scenarios: [SCENARIO], ...JEU } satisfies ContenuDUnJeu;
const CATALOGUE = catalogueDeLaPartie(CONTENU.scenarios);

let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
beforeAll(() => {
  bibliotheque = bibliothequeDeLHote();
  remplacerLaBibliotheque({ ...BIBLIOTHEQUE, ...LIVRE_DES_FACTIONS });
});
afterAll(() => remplacerLaBibliotheque(bibliotheque));
afterEach(fermerLaTable);

/** L'état que rejoue le texte `texte` d'un fichier de partie. */
function etatDuFichier(texte: string) {
  const { entete, gestes } = lireLeFichier(CATALOGUE, texte);
  const r = rejouer(CATALOGUE, CONTENU, entete, gestes);
  try {
    const { compagnies, tourDeCampagne, net } = r.partie.etat();
    return structuredClone({ compagnies, tourDeCampagne, mySeat: net.mySeat });
  } finally {
    r.partie.fermer();
  }
}

/** La partie neuve : la compagnie de départ de l'IA posée en A sous les conquérants, ralliée à la guilde ; le meneur mis en
 *  réserve puis renvoyé, le groupe sans membre. Rend aussi l'id de la compagnie de l'IA. */
function partieAuTour() {
  const tb = table(undefined, [SCENARIO], JEU);
  const applique = (...gestes: GesteDeLAgent[]) => {
    const r = tb.jouer(...gestes);
    if (r.erreur) throw new Error(r.texte);
    return r.texte;
  };
  const n = tb.nouvelle(SCENARIO.id, { graine: 5695 });
  if (n.erreur) throw new Error(n.texte);
  applique(verbe('mettreEnReserve', 'meneur'), verbe('renvoyerLeHeros', 'meneur'));
  const ia = etatDuFichier(tb.fichier()).compagnies.find((c) => c.label === 'Conquérants');
  expect(ia, 'la compagnie de départ de l’IA, ralliée en A').toMatchObject({ faction: GUILDE, position: { lieu: A }, pilotage: { profil: 'conquerants' } });
  return { ...tb, applique, ia: ia!.id };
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

const ORDRE = t('tour.journal.marche', { numero: 2, compagnie: 'Conquérants', lieu: 'Lieu B' });
const DEPART = t('tour.journal.depart', { compagnie: 'Conquérants', lieu: 'Lieu B' });

describe('le tour de campagne à l’hôte texte : l’IA ordonne (MyEdO/game#5695)', () => {
  it('`resoudreLeTour` : le pilote recrute au premier tour ; au second, la suite dit l’ordre de l’IA et son départ, le journal son arrivée, la prise de B et la clôture ; la partie rouverte par son fichier rejoue les mêmes tours', () => {
    const tb = partieAuTour();
    tb.applique(verbe('resoudreLeTour'));
    expect(compagnieParId(etatDuFichier(tb.fichier()), tb.ia)?.reserve, 'le pilote a recruté pendant le temps du tour 1').toHaveLength(1);
    const suite = tb.applique(verbe('resoudreLeTour'));
    dansLOrdre(suite, [ORDRE, DEPART]);
    const journal = journalDepuis(tb.lire, 0);
    dansLOrdre(journal, [
      t('tour.journal.cloture', { numero: 1 }), ORDRE, DEPART, t('tour.journal.arrivee', { compagnie: 'Conquérants', lieu: 'Lieu B' }),
      t('tour.journal.prise', { lieu: 'Lieu B', tenant: 'La guilde' }), t('tour.journal.cloture', { numero: 2 }),
    ]);

    const rejoue = etatDuFichier(tb.fichier());
    expect(compagnieParId(rejoue, tb.ia)?.position, 'la compagnie de l’IA est à B').toEqual({ lieu: B });
    expect(rejoue.tourDeCampagne, 'le tour 3 attend').toMatchObject({ numero: 3, ordres: {}, trajets: {}, rencontres: [] });
    tb.hote.fermer();
    expect(journalDepuis(tb.lire, 0), 'la partie rouverte par son fichier').toBe(journal);
  });

  it('`ordonner` sur la compagnie de l’IA : refusé en règle sans siège, en permission au siège, rien ne s’écrit', () => {
    const tb = partieAuTour();
    const avant = tb.fichier();
    const sansSiege = tb.jouer(verbe('ordonner', tb.ia, { verbe: 'tenir' }));
    expect(sansSiege.erreur, sansSiege.texte).toBe('regle');
    expect(sansSiege.texte.replace(/\s+/g, ' ')).toContain(t('compagnie.tenueParLIA', { compagnie: 'Conquérants' }));
    const siege = etatDuFichier(tb.fichier()).mySeat;
    const auSiege = tb.jouer({ ...verbe('ordonner', tb.ia, { verbe: 'tenir' }), siege });
    expect(auSiege.erreur, auSiege.texte).toBe('permission');
    expect(auSiege.texte).toContain(`ordonner refusée au siège ${siege}`);
    expect(tb.fichier()).toBe(avant);
  });
});
