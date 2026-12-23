// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { filtrerLesDomaines } from './domaines';
import { planche } from './planche';

/** Les modules du kit et leurs exports : tout module de `hotes/kit/` hors tests et outils de test, hors la planche et hors les outils de
 *  peinture (`peinture.ts`), qui ne rendent aucune pièce. */
const modules = import.meta.glob<Record<string, unknown>>(['./*.ts', '!./*.test.ts', '!./*.testkit.ts', '!./planche.ts', '!./peinture.ts'], { eager: true });
/** Les exports du kit qui ne sont pas une primitive de la planche. Les outils DOM : l'échappement, « de » élidé,
 *  l'attribut d'aperçu, celui du relevé, les textures, les survols, le pli des lignes de liste, la place d'un rectangle, une place d'un cadre, le contenu d'un cadre et la colonne d'un panneau à leurs places et le cartouche de titre
 *  posé à la sienne, l'ancrage et l'échelle de la scène, la lecture des fichiers, les filtres de listes et de domaines, la préférence de mouvement réduit, l'id des
 *  motifs d'un plan, le lieu que désigne un point et les points d'un tracé au cadre, la densité de rendu d'un écran, les gestes du pointeur, le zoom d'un champ et la pose des ronds du zoom, le tracé du rail d'une frise, et la lecture du jeu d'un clic, d'un curseur ou d'un formulaire et son branchement. Les interprètes
 *  du type de l'hôte qui composent les primitives : les éléments de la vue (`Element`) et ceux d'une place, un bouton et les attributs de
 *  son jeu, le sens d'un jet, la case d'un héros du groupe au bandeau, une jauge en mesure, les attributs d'une puce et les jetons de réserve de ses puces, ceux qui désignent un élément et celui qui se presse, une saisie et sa place, la carte d'une entité, celles des héros au socle, ce qui entre dans sa carte et son rang, les offres d'un service et son tableau aux zones du carnet, les symboles, le décor et les annotations d'un plan, et les gabarits d'un écran (la fiche du héros, le parcours par étapes : sa frise, son registre, ses gestes de pas, son groupe en bande, le Compendium, ses pièces à leurs rôles et sa prose aux renvois). */
const OUTILS = new Set([
  // Les gabarits de gestion composent les primitives à partir des zones du moteur.
  'commerce',
  'enTeteDuComptoir', 'pagesDuComptoir', 'tableauDuComptoir', 'etapeDuComptoir', 'decorDuMarche', 'echoppe', 'annonce', 'campement', 'bande', 'panneaux',
  'nuit', 'nuitDuPanneau', 'decorDeLaNuit', 'decorDeLaSalle', 'decorDuCabinet', 'decorPeint', 'el', 'flammes', 'lumiere', 'tracerSous', 'eauDe', 'escale', 'hoteDuLieu', 'ditDuHeros', 'partsDesBourses', 'railDesServices', 'servicesDeLaMaison', 'compagnieAComposer', 'trajet', 'trajetDuPanneau', 'carteDuMonde', 'tempsDuJour', 'recitDeLaJournee', 'carteDuTrajet', 'friseDuTrajet', 'etatDuNavire', 'fenetreDuTest', 'dessinDuTrajet', 'apercuDuTest', 'carteDeLaValeur', 'plaqueDuFormulaire', 'tableDApercu', 'lignesDApercu',
  'exploration', 'recitDeLaScene', 'soins', 'hote', 'fenetreDuRecit', 'heros', 'autre', 'paginer', 'tournerLaPage',
  'decisionDuGroupe', 'fenetreDeLaScene', 'epreuveDuGroupe', 'fenetreHorsDuCombat', 'testeursDe', 'courantDe', 'estUnGeste', 'estUneQuestion', 'choixDe', 'ligneDe', 'texteDe', 'textesDe', 'vignette', 'frise', 'decorDeLArrivee', 'bord', 'bordDuPanneau', 'bataille', 'batailleDuPanneau', 'dossier', 'carnet', 'offresDe', 'annoncesDuService', 'sauvegardes', 'salon', 'ecrireLeCode', 'menuDeLaPartie', 'ecranTitre', 'instantRepris', 'rondDuMenu', 'ecranDesOptions', 'feuilletDuClic', 'suivreLaPrise', 'pageDuClic', 'repartirLesRegles', 'auxSeparateurs', 'pionDuDecor',
  'filtrerLesDomaines', 'nomDeLaFiche', 'filtrerLeVolet', 'pourLeFiltre',
  'barreDEdition', 'voletsDEdition', 'logiqueDuVoletDeCarte', 'inspecteurDEdition',
  'echelleDeLaScene', 'ancrerLeCadre', 'estUnePlanche', 'choisirUnePlanche', 'choisirUnFichier',
  'esc', 'enLigne', 'de', 'pluriel', 'calque', 'apercuDe', 'releve', 'poserLesTextures', 'installerLesSurvols', 'plierLesLignes', 'defilerAuBesoin', 'montrerLesCochees', 'defilerAuPied', 'gloserAvec', 'place', 'aLaPlace', 'auxPlaces', 'colonneAuxPlaces', 'cartoucheAuTitre', 'ajusterLaScene', 'installerLesListesAChoisir', 'mouvementReduit', 'reconnaitreLesGestes', 'zoomDuChamp', 'reposerLesRondsDuZoom', 'tracerLaFrise',
  'refDesMotifs', 'lieuDesigne', 'pointsAuCadre', 'densiteDeLEcran', 'jeuDuClic', 'jeuDuCurseur', 'appelDuFormulaire', 'brancherLesElements',
  'dessinerLesElements', 'elementsDeLaPlace', 'bouton', 'gesteDuBouton', 'gesteEnRond', 'gesteOuRefus', 'carteDeLEntite', 'cartesDesHeros', 'dansLaCarte', 'dansLesPages', 'rangDeLEntite', 'poseDuSymbole', 'symbolesDesMotifs', 'annoterLePlan', 'groupeDuDecor', 'monterLeGabarit', 'hameauDuKit', 'voyageDuKit', 'lieu', 'lieuOuvert', 'finDeSeance', 'seanceDuChapitre', 'gestesAuCoin', 'chapitre', 'tourDeCombat', 'chromeDuCombat', 'campDuJet', 'seuilDuJet', 'sensDuJet', 'facesDuD100', 'bandeauDeJet', 'fenetreDeCombat', 'decisionEnScene', 'journalAuPied', 'fenetreEnBandeau',
  'bandeauDesHeros', 'pucesEnLigne', 'mesureDe', 'jetonsDesReserves', 'gesteDeLaPuce', 'genreDe', 'mentionDe', 'designe', 'joue', 'presse', 'saisie', 'saisieALaPlace', 'ficheDuHeros', 'compendium', 'compendiumDuKit', 'proseARenvois', 'parcoursParEtapes', 'friseDesEtapes', 'registreDesEtapes', 'gestesDePas', 'bandeDuGroupe',
]);
const primitives = Object.values(modules).flatMap((m) => Object.entries(m).filter(([n, v]) => typeof v === 'function' && !OUTILS.has(n)).map(([n]) => n));

describe('la planche du kit', () => {
  const page = document.createElement('div');
  page.innerHTML = planche(() => ({ trace: '<path d="M4 4h16"/>' }));

  it.each(primitives)('montre la primitive %s', (n) => {
    expect(page.querySelector(`[data-primitive="${n}"]`)).not.toBeNull();
  });

  it('l’accès joueur désigne le lieu de départ du registre', () => {
    const bouton = page.querySelector<HTMLButtonElement>('[data-primitive="accesDuJoueur"] button')!;
    expect(bouton.textContent).toContain('Partie joueur');
    expect(bouton.dataset.jouerIci).toBe('comptoir');
    expect(bouton.dataset.nomDepart).toBe('Le comptoir');
  });

  it('la recherche du registre accepte le nom sans accent et la casse du lecteur', () => {
    const panneau = page.querySelector<HTMLElement>('[data-comptoir]')!;
    filtrerLesDomaines(panneau, 'ECLAIREURS');
    const visibles = panneau.querySelectorAll('[data-resultats] > :not([hidden])');
    expect(visibles).toHaveLength(1);
    expect(visibles[0].textContent).toContain('Les Éclaireurs');
  });

  it('nomme chaque primitive d’un nom que nulle autre ne porte', () => {
    expect(new Set(primitives).size).toBe(primitives.length);
  });
});
