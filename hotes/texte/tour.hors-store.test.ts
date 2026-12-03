/**
 * LE TOUR DE CAMPAGNE JOUÉ À L'HÔTE TEXTE, L'IA QUI ORDONNE (MyEdO/game#5695 ; plan `docs/plans/2026-12-03-tour-de-campagne.md`
 * § 3.5 à § 3.7, § 3.9) : un jeu qui déclare un réglage du tour et un profil `conquerir` ; par les seuls outils de l'hôte,
 * une compagnie de l'IA créée, recrutée par son pilote, ralliée à la guilde par le Flow d'un déclencheur de la scène, le
 * meneur renvoyé ; puis `resoudreLeTour` : la suite du geste dit l'ordre de l'IA et son départ, le journal son arrivée et
 * la clôture ; la partie rouverte par son fichier rejoue le même journal ; `ordonner` sur la compagnie de l'IA est refusé,
 * en règle sans siège, en permission au siège.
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
const REGLAGE: ReglageDuTour = { duree: 480, rencontre: 'rencontre' };
/** La période du pilote, celle du tour : il recrute sa compagnie au premier tour que le temps fait passer. */
const PERIODE = REGLAGE.duree;
const CONQUERANTS: ProfilDeCompagnie = {
  effectif: 1, recrues: [{ carriere: 'soldat' as Id<'career'>, budget: { px: 0, argent: { gold: 0, silver: 0, brass: 0 } } }],
  periode: PERIODE, recompense: { bareme: 'seance/bonne' }, ordres: { cible: 'conquerir' },
};
/** L'id que la partie forge à la compagnie de l'IA, la première qu'elle crée après son lancement. */
const IA = 'compagnie-1';
/** La case du déclencheur, voisine du départ du groupe. */
const RALLIEMENT = { x: 3, y: 2 };

/** La scène du lieu `lieu` : la rencontre du réglage ancrée au point d'entrée `adverse` ; à A, le déclencheur qui rallie la
 *  compagnie de l'IA à la guilde. */
const sceneDu = (lieu: string): Scene => buildScene({
  id: `scene-${lieu}`, label: lieu, size: [8, 8], terrain: 'herbe', heroStart: [2, 2], ambientLight: 'jour', entryPoints: { adverse: [6, 6] },
  encounters: [{ id: REGLAGE.rencontre, adversaire: { id: 'adverse' } }],
  triggers: lieu === A ? [{
    id: 'ralliement', rect: { ...RALLIEMENT, w: 1, h: 1 }, once: true,
    flow: { kind: 'effet', effet: { type: 'ops', ops: [
      { op: 'changerDeFaction', compagnie: { id: IA }, faction: { id: GUILDE } },
    ] } },
  }] : [],
});

/** A, tenu par la guilde, et B, tenu par personne, à 4 km à pied. */
const carte = (): WorldMap => ({
  id: 'carte-du-tour-texte', label: 'Carte du tour',
  places: [
    { id: A, label: 'Lieu A', pos: { x: 0, y: 0 }, scene: { id: `scene-${A}` }, tenant: { faction: { id: GUILDE } } },
    { id: B, label: 'Lieu B', pos: { x: 10, y: 0 }, scene: { id: `scene-${B}` } },
  ],
  routes: [{ id: 'route-ab', a: { id: A }, b: { id: B }, km: 4, modes: ['pied'] }],
});

const SCENARIO: TestScenario = {
  id: 'tour-texte', order: 0, category: 'scenarios', icon: 'scenario/voyage', title: 'Tour de campagne', tests: 'le tour joué à l’hôte texte', partyNote: 'Un meneur',
  construire: () => ({ party: [heros('meneur', 40, [])], scene: sceneDu(A), extraScenes: [sceneDu(B)], worldMap: carte() }),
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

/** La partie neuve : la compagnie de l'IA créée sous les conquérants, recrutée par son pilote au premier tour que le temps
 *  fait passer, ralliée à la guilde par le déclencheur de A ; le meneur mis en réserve puis renvoyé, le groupe sans membre. */
function partieAuTour() {
  const tb = table(undefined, [SCENARIO], JEU);
  const applique = (...gestes: GesteDeLAgent[]) => {
    const r = tb.jouer(...gestes);
    if (r.erreur) throw new Error(r.texte);
    return r.texte;
  };
  const n = tb.nouvelle(SCENARIO.id, { graine: 5695 });
  if (n.erreur) throw new Error(n.texte);
  applique(verbe('creerLaCompagnie', 'Conquérants', 'conquerants'), verbe('laisserPasserLeTemps', PERIODE), verbe('cliquerLaCase', RALLIEMENT));
  applique(verbe('mettreEnReserve', 'meneur'), verbe('renvoyerLeHeros', 'meneur'));
  expect(compagnieParId(etatDuFichier(tb.fichier()), IA), 'la compagnie de l’IA, ralliée à A').toMatchObject({ faction: GUILDE, position: { lieu: A } });
  return { ...tb, applique };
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

const ORDRE = t('tour.journal.marche', { numero: 1, compagnie: 'Conquérants', lieu: 'Lieu B' });
const DEPART = t('tour.journal.depart', { compagnie: 'Conquérants', lieu: 'Lieu B' });

describe('le tour de campagne à l’hôte texte : l’IA ordonne (MyEdO/game#5695)', () => {
  it('`resoudreLeTour` : la suite dit l’ordre de l’IA et son départ, le journal son arrivée et la clôture ; la partie rouverte par son fichier rejoue le même tour', () => {
    const tb = partieAuTour();
    const suite = tb.applique(verbe('resoudreLeTour'));
    dansLOrdre(suite, [ORDRE, DEPART]);
    const journal = journalDepuis(tb.lire, 0);
    dansLOrdre(journal, [ORDRE, DEPART, t('tour.journal.arrivee', { compagnie: 'Conquérants', lieu: 'Lieu B' }), t('tour.journal.cloture', { numero: 1 })]);

    const rejoue = etatDuFichier(tb.fichier());
    expect(compagnieParId(rejoue, IA)?.position, 'la compagnie de l’IA est à B').toEqual({ lieu: B });
    expect(rejoue.tourDeCampagne, 'le tour 2 attend').toMatchObject({ numero: 2, ordres: {}, trajets: {}, rencontres: [] });
    tb.hote.fermer();
    expect(journalDepuis(tb.lire, 0), 'la partie rouverte par son fichier').toBe(journal);
  });

  it('`ordonner` sur la compagnie de l’IA : refusé en règle sans siège, en permission au siège, rien ne s’écrit', () => {
    const tb = partieAuTour();
    const avant = tb.fichier();
    const sansSiege = tb.jouer(verbe('ordonner', IA, { verbe: 'tenir' }));
    expect(sansSiege.erreur, sansSiege.texte).toBe('regle');
    expect(sansSiege.texte.replace(/\s+/g, ' ')).toContain(t('compagnie.tenueParLIA', { compagnie: 'Conquérants' }));
    const siege = etatDuFichier(tb.fichier()).mySeat;
    const auSiege = tb.jouer({ ...verbe('ordonner', IA, { verbe: 'tenir' }), siege });
    expect(auSiege.erreur, auSiege.texte).toBe('permission');
    expect(auSiege.texte).toContain(`ordonner refusée au siège ${siege}`);
    expect(tb.fichier()).toBe(avant);
  });
});
