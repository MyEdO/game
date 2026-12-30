/**
 * LA PARTIE EN LIGNE D'UNE CAMPAGNE À BANDES (MyEdO/game#5325), chaque joueur sur son propre écran : le salon, la faction de
 * chacun, la fondation des bandes, la semaine et son attente. L'hôte ouvre le monde, seul à le tenir, quand chacun a sa
 * faction ; il joue sa bande dessus, envoie à chaque siège la partie de la sienne et résout le tour quand tous ont donné
 * leurs ordres ; une affaire ou une fenêtre du tour qui est à la bande d'un invité se joue chez lui, et la bataille que des
 * joueurs se livrent, tenue par l'hôte, sur l'écran de chacun (`reflet.ts`). L'invité joue la partie
 * qu'il reçoit, gardée au stockage de sa session, et la rend. Les écrans de la table se lisent à une partie neutre, sans
 * joueur : aucun ne sait rien de la bande d'un autre. Au début de chaque semaine, chacun garde le monde, qu'il peut rouvrir
 * en hôte un autre soir.
 */
import type { Accueil, EtatDeLaLigne, PartieEnLigne } from './enLigne/etat';
import { monterLaGestion } from './pageDeGestion';
import { dessinsDeLaPage } from './page';
import { coeurDuMonde } from '../../src/hote/bandesEnLigne';
import { lireDictionnaire } from '../../src/lib/stockage';
import { gestesDuClic } from './gestesDuClic';
import { jouerLeGeste, salonDe } from './enLigne/salon';
import { niveauDeLaTable, quitter } from './enLigne/monde';
import { montrerLaTable, rendre } from './enLigne/rendu';

/** La partie en ligne de la campagne `campagne`, sous `salle`, l'élément de la page qui la montre le temps de `vie` ; `duGroupe` y ouvre la
 *  session de chaque joueur, sous une section que `nouvelleSection` ajoute. L'hôte y rouvre le monde `reprise`, s'il en
 *  reprend un. Rend l'écran titre par `retour`. */
export function partieEnLigne({ vie: page, poser, ...accueil }: Accueil): void {
  const { campagne, graine, salle, jeu, reseau } = accueil;
  const neutre = campagne.ouvrir(graine(), undefined, []).partie;
  const controle = new AbortController();
  const { afficher, brancher } = monterLaGestion(salle, dessinsDeLaPage(neutre.etat), AbortSignal.any([page, controle.signal]), poser);
  const cle = `wfrp4.en-ligne.${jeu.id}`;
  const etat: EtatDeLaLigne = {
    ecran: 'salon', ouverture: null, table: null, avis: null, courante: neutre, desabonner: null, monde: null, sienne: null, semaineZero: null,
    coeur: coeurDuMonde(neutre), niveau: niveauDeLaTable(campagne), bandes: new Map(), pretes: new Set(), tropGrosses: new Set(), enCite: false, ordonnee: 0, resolue: 0, enService: false,
    chez: null, bataille: null, reflet: null, attendusEncore: new Set(), mondeDeLaSemaine: null, gardiens: new Set(),
  };
  const ligne: PartieEnLigne = {
    ...accueil, ...etat, page, neutre, controle, afficher, cle,
    garde: { code: '', nom: '', id: '', save: null, ...lireDictionnaire(reseau.stockage(), cle) },
    get salon() { return salon; },
    demandes: gestesDuClic((action, args) => salon.jouerAuMonde(action, args)),
  };
  const salon = salonDe(ligne);
  brancher((jeuPresse) => jouerLeGeste(ligne, jeuPresse));
  salle.addEventListener('click', (e) => {
    const cible = e.target as Element;
    if (cible.closest('[data-geste="quitter"]')) return quitter(ligne);
    if (cible.closest('[data-geste="table"]')) return montrerLaTable(ligne);
    const ecu = cible.closest<HTMLElement>('.rang-des-ecus [data-a="presse"]');
    if (!ecu) return;
    ligne.regardee = ecu.dataset.id;
    rendre(ligne);
  });
  rendre(ligne);
}
