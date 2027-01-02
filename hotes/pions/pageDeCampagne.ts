/** La page d'un jeu de campagne (MyEdO/game#5651, MyEdO/game#5585, MyEdO/game#5858, MyEdO/game#5906, MyEdO/game#5994) :
 *  une partie ouverte à une graine de l'entropie de l'hôte, sur l'écran de la carte du monde (`ouvrirLEcranDeLaCarte`) : ses compagnies en pions,
 *  leurs trajets, les rencontres du dernier tour marquées sur la carte, que l'on revoit dans l'écran de combat (`ouvrirLeCombat`) ; son cartouche
 *  dit la date impériale, l'heure et le tour, que « Tour suivant » joue, les pions glissant vers leur nouvelle place ; ses
 *  panneaux, la chronique de chaque tour joué (`dansLaChronique`), ses faits rédigés (`redigerLEntree`),
 *  et les rencontres jouées. Devant elle, l'écran titre du jeu : « Continuer » et « Jouer »
 *  mènent à la partie du groupe (`joueurDeCampagne`), « Jouer en ligne » à la table des joueurs (`partieEnLigne`), « Observer le monde » à cette carte, dont chaque tour et chaque geste
 *  écrit la sauvegarde automatique avec son suivi (`SuiviDeLaCampagne`), « Visiter en 3D » à la ville à pied (`explorer`). Feuille : `pageDeCampagne.css`. MyEdO/game#7160 */
import { poserLaCadenceDuJeu } from '../../src/hote/preferences';
import { nomsDesLieux } from '../../src/hote/carnetDeVisite';
import { domainesDeLaPartie } from '../../src/hote/domaines';
import type { RencontreAMarquer } from './compagnies';
import { graineDEntropie } from '../../src/hote/entropie';
import { ouvrirLEcranDeLaCarte, type EcranDeLaCarte, type EcranDeLaCarteOuvert } from './ecranDeLaCarte';
import { ouvrirLeCombat } from './ecranDeCombat';
import type { Visite } from './immersion';
import { NOM_DU_FIL_DE_VISITE, servirLaVisite, visiteEnFond } from './filDeVisite';
import { campagneAReprendre, enLigneDe } from './enLigne/garde';
import { partieEnLigne } from './enLigne';
import type { ReseauDeLaPage } from './enLigne/etat';
import { oublierLeTutoriel } from './guide';
import { projeterLeFilm } from './film';
import { joueurDeCampagne } from './joueurDeCampagne';
import type { MondeGarde } from '../../src/hote/coop/protocol';
import { portsDeLaPage } from '../../src/hote/coop/page';
import {
  AUTO_SLOT,
  avisDeRemplacement,
  ecrireLaSauvegarde,
  lireLaSauvegarde,
  mettreAuFormatCourant,
  type JeuQuiRelitSesSauvegardes,
} from '../../src/hote/sauvegardes';
import { jouerUnReglage } from '../../src/hote/reglages';
import { reglagesDuStockage } from '../../src/hote/reglesMaison';
import { t } from '../../src/i18n';
import { ecrireLeTexte, lireDictionnaire, type Stockage } from '../../src/lib/stockage';
import type { RosterDuJeu } from '../../src/hote/roster';
import { dessinsSansPartie, installerLaPage, racineDeLaPage, STOCKAGE_DE_LA_PAGE, VIE_DE_LA_PAGE } from './page';
import { monterLaGestion, vueDeLAccueil } from './pageDeGestion';
import { retenuDuFil, SIGNALER, tenirLeFond } from './signalement';
import { monterLeVoile } from './voile';
import type { Retenu } from '../../src/hote/signalement';
import { ecouterLesErreurs } from '../../src/lib/tracesDePage';
import { PAYSAGE_DU_SOIR } from '../kit/paysage';
import type { VueDeLAnnonce } from '../kit/accueilDeScene';
import { monterLeGabarit } from '../kit/gabarits';
import type { MotsDesCommandes } from '../kit/commandes';
import { esc } from '../kit/kit';
import { ligneDeScene, type OutilDeScene } from '../kit/piecesDeScene';
import type { ThemeDuKit } from '../kit/themes';
import { SIGNALER_UN_PROBLEME } from '../kit/signalementDeScene';
import { poserLEcran, poserLesCouches } from '../kit/pose';
import { dansLaChronique, rencontresDuPlan, rencontresDuTour, type PartieDeCampagne, type RencontreDite } from '../../src/hote/partieDeCampagne';
import { bataillesEnFond, repondreEnFond, type DemandeEnFond, type FilDeFond, type ReponseDuFond } from '../../src/hote/bataillesEnFond';
import { redigerLEntree } from '../../src/hote/journal';
import { quandDuMonde } from '../../src/hote/formesDeLaProjection';
import type { IssueDuCombat } from '../../src/hote/combat';
import { motifsDesPlans, type Appel, type EntreeDeLAccueil, type Paysage } from '../../src/hote/elements';
import { jeuDuClic } from '../kit/elements';
import { filsDeFront } from '../kit/filDeTravail';
import { jouerLAppel } from '../../src/hote/geste';

export type { Visite } from './immersion';

/** Une rencontre jouée au tour `numero`, au lieu `nom` (`ou`), entre les camps `camps` ; `combat` : son rang parmi les
 *  combats de la session, que l'on revoit ; `null` depuis une sauvegarde, qui n'en garde pas le déroulé. */
interface RencontreDuTour extends Omit<RencontreDite, 'combat'> { numero: number; combat: number | null }
/** La chronique du tour `numero` : ses faits que la chronique garde (`dansLaChronique`), rédigés (`redigerLEntree`). */
interface ChroniqueDuTour { numero: number; faits: string[] }
/** Ce qu'une page de campagne garde de sa partie hors de l'état du noyau : sa chronique et ses rencontres. */
interface SuiviDeLaCampagne { tours: ChroniqueDuTour[]; rencontres: RencontreDuTour[] }

/** Le dernier tour raconté : au-delà, la sauvegarde oublie les plus anciens. */
const TOURS_GARDES = 60;
const cleDuSuivi = (jeu: JeuQuiRelitSesSauvegardes): string => `wfrp4.chronique.${jeu.id}`;
/** Le suivi gardé avec la sauvegarde datée de `date`, `null` s'il est d'une autre ou illisible. */
function lireLeSuivi(stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, date: string): SuiviDeLaCampagne | null {
  const lu = lireDictionnaire(stockage, cleDuSuivi(jeu));
  return lu?.date === date ? lu.suivi as SuiviDeLaCampagne : null;
}

/** La rencontre `r` à marquer sur la carte, et le geste qui la revoit si la session l'a jouée. */
const rencontreDeLaCarte = (r: RencontreDuTour): RencontreAMarquer => ({
  ou: r.ou, apercu: { nom: `Rencontre à ${r.nom}`, nature: `Tour ${r.numero}`, texte: r.camps },
  ...(r.combat === null ? {} : { revoir: { attrs: `data-revoir="${r.combat}"`, geste: 'Revoir le combat' } }),
});

/** La liste des rencontres `rencontres`, la dernière en tête, chacune que l'on revoit si la session l'a jouée. */
const listeDesRencontres = (rencontres: readonly RencontreDuTour[]): string =>
  (rencontres.length ? rencontres.map((r) => ligneDeScene({
    nom: r.nom, marques: `Tour ${r.numero}`, precision: r.camps, ...(r.combat === null ? {} : { attrs: `data-revoir="${r.combat}"`, dit: 'Revoir le combat' }),
  })).reverse().join('') : '<p>Aucune rencontre.</p>');

/** La chronique des tours `tours`, le dernier en tête, chacun ses faits rédigés (`redigerLEntree`). */
const chronique = (tours: readonly ChroniqueDuTour[]): string =>
  (tours.length ? tours.map(({ numero, faits }) => `<h3>Tour ${numero}</h3>${faits.map((texte) => `<p>${esc(texte)}</p>`).join('')}`).reverse().join('') : '<p>Aucun tour joué.</p>');

/** Ce que la partie d'une page de campagne rend à sa page : l'écran de la carte à montrer, son appel ouvert, et les
 *  combats des rencontres jouées depuis le rendu précédent, dans l'ordre, que la page garde pour les revoir ; après un
 *  tour ou un geste joué, la sauvegarde et le suivi à garder. Il passe d'un fil à l'autre par clonage (`postMessage`). */
interface RenduDeLaPartie { modele: EcranDeLaCarte & Required<Pick<EcranDeLaCarte, 'appel'>>; combats: IssueDuCombat[]; garder: { save: Sauvegarde; suivi: SuiviDeLaCampagne } | null }
type Sauvegarde = ReturnType<PartieDeCampagne['sauver']>;
/** Ce que la page demande à sa partie : l'ouvrir, sous le titre de la page, neuve à la graine et aux règles maison de `de` ou reprise de la sauvegarde `de`, puis jouer le tour
 *  suivant, ou l'appel qu'un élément de la carte porte (`data-jeu`), celui qui montre sa carte au cadre d'une ville ou du
 *  monde (`changerDeCadre`). MyEdO/game#4277 */
type DemandeALaPartie = { ouvrir: string; de: { graine: number; reglages: ReturnType<typeof reglagesDuStockage> } | { save: Sauvegarde; suivi: SuiviDeLaCampagne | null } } | 'tour' | Appel;

/** Ouvre une partie du jeu de campagne `partie`, neuve ou reprise selon `de`, montrée sur l'écran de la carte de `titre` : son premier
 *  rendu, `tourSuivant`, qui joue le tour, garde ses rencontres jouées et les faits de sa chronique et rend le rendu
 *  qui suit, et `jouer`, qui joue l'appel `appel` (`jouerLAppel`) et rend le rendu qui suit ; un tour refusé se dit
 *  sous le cartouche. Le choix et la vue sont à la page. */
function ouvrirLaPartieDeLaPage({ ouvrir, jouerLOuverture, jouerLeTour, projeterLaPartie, recharger, sauver }: PartieDeCampagne, { ouvrir: titre, de }: Extract<DemandeALaPartie, { ouvrir: string }>): { rendu: RenduDeLaPartie; tourSuivant(): RenduDeLaPartie; jouer(appel: Appel): RenduDeLaPartie } {
  const { o, suivi } = 'graine' in de ? { o: ouvrir(de.graine, de.reglages), suivi: null } : { o: recharger(de.save), suivi: de.suivi };
  if ('graine' in de) jouerLOuverture(o);
  const { tours, rencontres }: SuiviDeLaCampagne = { tours: [...suivi?.tours ?? []], rencontres: [...suivi?.rencontres ?? []] };
  let combats = 0;
  const garder = (): RenduDeLaPartie['garder'] => {
    const depuis = o.partie.etat().tourDeCampagne!.numero - TOURS_GARDES;
    const recents = <T extends { numero: number }>(l: readonly T[]) => l.filter((x) => x.numero >= depuis);
    return {
      save: sauver(o, new Date().toISOString()),
      suivi: { tours: recents(tours), rencontres: recents(rencontres).map((r) => ({ ...r, combat: null })) },
    };
  };
  let refus: string | null = null;
  const modele = (): RenduDeLaPartie['modele'] => {
    const p = projeterLaPartie(o);
    const domaines = domainesDeLaPartie(o.partie.etat());
    const numero = o.partie.etat().tourDeCampagne!.numero;
    return {
      titre: { nom: titre, sous: quandDuMonde(o.partie.etat().gameTime), marque: `Tour ${numero}` },
      monde: p.monde!,
      motifs: motifsDesPlans(),
      rencontres: rencontresDuPlan(o, p.monde!, rencontres.filter((r) => r.numero === numero - 1)).map(rencontreDeLaCarte),
      panneaux: [
        { id: 'lieux', nom: 'Lieux', touche: 'L', icone: 'scenario/port', contenu: { domaines, entree: 'lieux' }, aGauche: true },
        { id: 'etablissements', nom: 'Établissements', touche: 'E', icone: 'ressource/bourse', contenu: { domaines, entree: 'etablissements' } },
        { id: 'compagnies', nom: 'Compagnies', touche: 'C', icone: 'nautique/equipage', contenu: { compagnies: true } },
        { id: 'chronique', nom: 'Chronique', touche: 'J', icone: 'navigation/journal', contenu: chronique(tours) },
        { id: 'rencontres', nom: 'Rencontres', touche: 'R', icone: 'action/attaquer', contenu: listeDesRencontres(rencontres) },
      ],
      gestes: [{ nom: SIGNALER_UN_PROBLEME, touche: '', attrs: `data-geste="${SIGNALER}"` }, { nom: 'Écran titre', touche: '', attrs: 'data-accueil' }],
      appel: { nom: 'Tour suivant', touche: 'Entrée', attrs: 'data-tour' },
      avertissement: refus,
    };
  };
  return {
    rendu: { modele: modele(), combats: [], garder: null },
    tourSuivant: () => {
      const numero = o.partie.etat().tourDeCampagne!.numero;
      const jouees: IssueDuCombat[] = [];
      refus = null;
      try {
        const tour = jouerLeTour(o);
        for (const { combat, ...r } of rencontresDuTour(tour)) {
          rencontres.push({ numero, ...r, combat: combat && combats++ });
          if (combat) jouees.push(combat);
        }
        tours.push({ numero, faits: tour.journal.filter(dansLaChronique).flatMap((e) => redigerLEntree(e) ?? []) });
      } catch (e) {
        refus = e instanceof Error ? e.message : String(e);
      }
      return { modele: modele(), combats: jouees, garder: refus === null ? garder() : null };
    },
    jouer: (appel) => {
      jouerLAppel(o.partie, appel);
      return { modele: modele(), combats: [], garder: garder() };
    },
  };
}

/** Ce que le fil de fond dit à sa page : le rendu de sa demande, `null` quand une erreur l'a interrompue, et ce qu'il
 *  retient pour un signalement. MyEdO/game#7765 */
interface MessageDuFond { rendu: RenduDeLaPartie | null; retenu: Retenu }
/** Ce que répond un fil des batailles en fond (`filDeFond`). MyEdO/game#7989 */
interface MessageDuFilDeFond { enFond: ReponseDuFond }

/** La partie du jeu de campagne `partie` au service de sa page : chaque demande (`DemandeALaPartie`) rend son rendu. */
export function servirLaPartie(partie: PartieDeCampagne): (demande: DemandeALaPartie) => RenduDeLaPartie {
  let ouverte: ReturnType<typeof ouvrirLaPartieDeLaPage>;
  return (demande) => {
    if (demande === 'tour') return ouverte.tourSuivant();
    if ('type' in demande) return ouverte.jouer(demande);
    ouverte = ouvrirLaPartieDeLaPage(partie, demande);
    return ouverte.rendu;
  };
}

/** Le jeu de campagne `partie` d'une page : son `titre`, l'`adresse` du module qui sert son fil de fond, et le jeu
 *  `joueur` dont l'id nomme ses sauvegardes, celle de la carte observée et celle de la partie du groupe
 *  (`joueurDeCampagne`). */
interface Campagne {
  partie: PartieDeCampagne;
  titre: string;
  adresse: string;
  joueur: JeuQuiRelitSesSauvegardes;
  /** Le lieu où « Jouer » fait partir le groupe, et d'où la carte observée offre de partir ; absent, le groupe part du lieu
   *  de la faction qu'il choisit. Valeur d'adaptation MyEdO/game#7541 ; MyEdO/game#5215 */
  depart?: string;
  /** Le thème du kit de ses fenêtres, tant que le joueur n'en choisit pas un ; `empire` sans lui. */
  theme?: ThemeDuKit;
  /** Ce que l'écran titre dit sous le nom du jeu ; « La campagne » sans lui. */
  campagne?: string;
  /** Les couches du paysage derrière l'écran titre et la fondation du groupe ; absent, celui du soir. */
  decor?: Readonly<Paysage['paysage']>;
  /** Les mots que le projet donne aux commandes de sa scène. MyEdO/game#7875 */
  enScene: MotsDesCommandes;
  /** Le jeu dont ses campagnes partagent les personnages du joueur ; absent, elle n'en garde aucun. */
  roster?: RosterDuJeu['jeu'];
  visites?: ReadonlyMap<string, Visite>;
  /** La visite de la ville : `accueil` sous ses panoramas `vues`, `arrivee` où « Visiter en 3D » pose le visiteur à pied. */
  survol?: { accueil: Visite; arrivee: Visite; vues: readonly string[] };
  /** L'entrée que l'écran titre montre seule ; l'adresse en `?jeu` lui rend toutes les siennes. MyEdO/game#7254 */
  seuleEntree?: EntreeDeLAccueil;
}

/** Le réseau du navigateur ; la panne d'un message de l'autre bout se dit à la console. */
const RESEAU_DE_LA_PAGE: ReseauDeLaPage = { ...portsDeLaPage(), panne: (erreur) => console.error('Salon coop :', erreur) };

/** Le module de la campagne se charge dans les deux fils. Le même lancement monte la page dans le navigateur
 *  et sert les demandes de la partie dans le fil de fond. Importer la configuration ne lance aucun des deux. */
export function pageDeCampagne(config: Campagne) {
  return (page?: HTMLElement, stockage: Stockage | null = STOCKAGE_DE_LA_PAGE, graine: () => number = graineDEntropie, reseau: ReseauDeLaPage = RESEAU_DE_LA_PAGE, vie: AbortSignal = VIE_DE_LA_PAGE) => {
    if (typeof document !== 'undefined') return demarrerLaPageDeCampagne(page ?? racineDeLaPage(), config, stockage, graine, reseau, vie);
    if (typeof self !== 'undefined' && self.name === NOM_DU_FIL_DE_VISITE) return servirLaVisite(config.partie.contenu.campagnes ?? []);
    const servir = servirLaPartie(config.partie);
    const poster = (rendu: RenduDeLaPartie | null) => postMessage({ rendu, retenu: retenuDuFil() } satisfies MessageDuFond);
    addEventListener('message', ({ data }: MessageEvent<DemandeALaPartie | { enFond: DemandeEnFond }>) => (typeof data === 'object' && 'enFond' in data
      ? postMessage({ enFond: repondreEnFond(config.partie, data.enFond) } satisfies MessageDuFilDeFond) : poster(servir(data))));
    ecouterLesErreurs(() => poster(null));
  };
}

/** L'écran titre du jeu sous `page`, puis la partie de son groupe ou son monde observé, neufs ou repris ; le monde sur
 *  l'écran de la carte de `titre`, redessiné à chaque tour, les pions en marche ; la vue et le choix survivent au tour, et se perdent au
 *  rechargement. La partie se joue hors du fil de l'image, dans un fil de
 *  fond lancé depuis le module `adresse` (`pageDeCampagne`), l'appel du coin fermé pendant le tour ; sans
 *  `Worker`, sur-le-champ. MyEdO/game#6757 */
function demarrerLaPageDeCampagne(page: HTMLElement, { partie, titre, adresse, joueur, depart, theme: matiere = 'empire', campagne = 'La campagne', decor = PAYSAGE_DU_SOIR, enScene, roster, visites, survol, seuleEntree }: Campagne, stockage: Stockage | null, graine: () => number, reseau: ReseauDeLaPage, vie: AbortSignal): void {
  page.classList.add('page-de-campagne');
  const { monde: racine, combat, seuil } = poserLesCouches(page, { monde: { classes: 'monde', cachee: true }, combat: { classes: 'combat', cachee: true }, seuil: { classes: 'accueil-de-campagne' } });
  const poser = installerLaPage(matiere, vie);
  poserLaCadenceDuJeu(partie.contenu.cadence);
  const combats: IssueDuCombat[] = [];
  let gardee = true;
  let dernier: RenduDeLaPartie['modele'];
  let ecran: EcranDeLaCarteOuvert | null = null;
  let enCours = false;
  let interrompue = false;
  /** Le panorama que l'adresse de la page nomme. */
  const panoramaDuLien = () => survol?.vues.find((id) => location.hash === '#' + id);
  const panoramas: OutilDeScene[] = survol ? [{ nom: 'Panoramas de la ville en 3D', touche: '', attrs: 'data-panorama' }] : [];
  const modele = (): EcranDeLaCarte => interrompue ? {
    ...dernier, gestes: [...panoramas, ...dernier.gestes],
    avertissement: gardee ? 'La partie a été interrompue. Elle reprend à sa dernière sauvegarde.' : 'La partie a été interrompue, et le navigateur n’a pas pu la sauvegarder.',
    appel: { nom: 'Revenir au titre', touche: 'Entrée', attrs: 'data-accueil' },
  } : {
    ...dernier, gestes: [...panoramas, ...dernier.gestes], appel: { ...dernier.appel, fermee: enCours ? 'Le tour se joue…' : null },
    avertissement: dernier.avertissement ?? (gardee ? null : 'Le navigateur n’a plus de place : cette partie ne se sauvegarde pas.'),
  };
  const rendre = (rendu: RenduDeLaPartie): void => {
    if (interrompue) return;
    racine.removeAttribute('aria-busy');
    combats.push(...rendu.combats);
    dernier = rendu.modele;
    if (rendu.garder) {
      const { save, suivi } = rendu.garder;
      gardee = ecrireLaSauvegarde(stockage, joueur, AUTO_SLOT, save) && ecrireLeTexte(stockage, cleDuSuivi(joueur), JSON.stringify({ date: save.savedAt, suivi }));
    }
    for (const p of dernier.panneaux) {
      if (typeof p.contenu === 'string' || !('domaines' in p.contenu)) continue;
      p.contenu.joueur = depart !== undefined;
      if (visites) p.contenu.lieuxAExplorer = visites;
    }
    if (!ecran) {
      ecran = ouvrirLEcranDeLaCarte(racine, modele, dessins, vie);
      if (survol) {
        const survoler = () => {
          if (racine.hidden || enCours || !combat.hidden || !page.isConnected) return;
          racine.hidden = true;
          visiter({ ...survol.accueil, panorama: panoramaDuLien() ?? survol.vues[0] }, () => revenirALaCarte('[data-panorama]'));
        };
        racine.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-panorama]')) survoler(); });
        const depuisLeLien = () => {
          if (panoramaDuLien()) survoler();
        };
        window.addEventListener('hashchange', depuisLeLien, { signal: vie });
        queueMicrotask(depuisLeLien);
      }
      return;
    }
    enCours = false;
    ecran.redessiner({ anime: true });
  };
  const dessins = dessinsSansPartie();
  /** L'annonce `vue` hors de la partie, dans le conteneur `dans`. */
  const dire = (dans: HTMLElement, vue: Omit<VueDeLAnnonce, 'titre'>) => {
    poserLEcran(dans, monterLeGabarit('annonceDeScene', { titre, decor, ...vue }, dessins));
  };
  const attendre = (echec: boolean) => dire(racine, echec
    ? { role: 'alert', texte: 'La campagne n’a pas pu démarrer.', reponses: [{ nom: 'Réessayer', attrs: 'data-recommencer' }, { nom: SIGNALER_UN_PROBLEME, attrs: `data-geste="${SIGNALER}"` }] }
    : { role: 'status', texte: 'Ouverture de la campagne…', reponses: [] });
  const interrompre = () => {
    interrompue = true;
    racine.removeAttribute('aria-busy');
    if (ecran) ecran.redessiner();
    else attendre(true);
  };
  let envoyer: (demande: DemandeALaPartie) => void;
  const demander = (demande: DemandeALaPartie) => {
    racine.setAttribute('aria-busy', 'true');
    try {
      if (typeof demande === 'object' && 'ouvrir' in demande) envoyer = enFond(partie, adresse, rendre, interrompre);
      envoyer(demande);
    } catch {
      interrompre();
    }
  };
  let derniere: Extract<DemandeALaPartie, { ouvrir: string }>;
  const ouvrir = (demande: Extract<DemandeALaPartie, { ouvrir: string }>) => {
    derniere = demande;
    interrompue = false;
    quitterLeTitre();
    racine.hidden = false;
    attendre(false);
    demander(demande);
  };
  const { afficher, brancher } = monterLaGestion(seuil, dessins, vie, poser);
  /** Cache l'écran titre, vidé : les dégradés d'un paysage se nomment par id, et celui d'un écran caché ne peint rien. */
  const quitterLeTitre = () => {
    seuil.hidden = true;
    seuil.querySelector('.vue')!.replaceChildren();
  };
  // Le monde ne s'observe que de tour en tour, d'une carte d'où le groupe peut partir ; la partie en ligne est d'une campagne à bandes dont chaque joueur choisit la sienne. MyEdO/game#5325 ; MyEdO/game#5215
  const duTour = partie.contenu.reglageDuTour !== null, enLigne = duTour && depart === undefined;
  const titrer = () => {
    const vue = vueDeLAccueil(duGroupe.garde, duGroupe.jeu, { sur: 'Warhammer Fantasy', nom: titre, campagne, decor: [...decor] }, ['jouer', ...(enLigne ? ['salon' as const] : []), ...(duTour && !enLigne ? ['observer' as const] : []), ...(survol ? ['visiter' as const] : [])]);
    const seule = new URLSearchParams(location.search).has('jeu') ? undefined : seuleEntree;
    afficher({ ...vue, zones: seule ? { ...vue.zones, 'accueil.reprise': [], 'accueil.gestes': vue.zones['accueil.gestes'].filter((b) => b.id === seule) } : vue.zones, refus: null });
  };
  /** Ce que l'écran titre demande avant d'ouvrir : `texte`, ses `gestes`, et « Annuler ». */
  const demanderAuTitre = (texte: string, gestes: VueDeLAnnonce['reponses']) =>
    dire(seuil.querySelector<HTMLElement>('.vue')!, { texte, reponses: [...gestes.map((g, i) => (i ? g : { ...g, touche: 'Entrée' })), { nom: t('verbe.annuler'), touche: 'Échap', attrs: 'data-accueil' }] });
  /** Une section neuve de la page pour la partie du groupe, l'écran `derriere` caché ; `fermer` la retire. */
  const sectionDuGroupe = (derriere: HTMLElement) => {
    const section = document.createElement('section');
    section.className = 'joueur-de-campagne';
    page.append(section);
    derriere.hidden = true;
    return { section, fermer: () => { section.remove(); derriere.hidden = false; } };
  };
  const voile = monterLeVoile(page);
  /** La partie du groupe depuis l'écran titre, neuve, après son film, ou de sa `reprise`, à qui sa sortie rend la main, ou à la place d'une
   *  autre, une fois celle-ci quittée (`quitter`) ; le voile dit l'attente. */
  const mener = (reprise: Sauvegarde | null, quitter = () => {}) => {
    if (voile.tenu()) return;
    projeterLeFilm(page, reprise ? undefined : partie.films?.ouverture, vie, () => voile.passer(() => {
      quitter();
      const { section, fermer } = sectionDuGroupe(seuil);
      quitterLeTitre();
      duGroupe.lancer(section, depart, reprise, (autre) => {
        if (autre) return mener(autre, fermer);
        fermer();
        titrer();
      });
    }, { titre, sous: 'Ouverture de la campagne…' }));
  };
  /** La partie en ligne depuis l'écran titre, chaque écran de ce joueur sous sa section, le monde `reprise` rouvert s'il
   *  l'héberge. MyEdO/game#5325 */
  const menerEnLigne = (reprise: MondeGarde | null) => {
    const { section, fermer } = sectionDuGroupe(seuil);
    quitterLeTitre();
    partieEnLigne({ campagne: partie, jeu: duGroupe.jeu, duGroupe, reseau, poser, graine, decor, vie, salle: section, nouvelleSection: () => sectionDuGroupe(section).section, reprise, retour: () => { fermer(); titrer(); } });
  };
  /** Un monde neuf observé, aux règles maison réglées pour le jeu à l'écran titre. MyEdO/game#8053 */
  const observerUnMondeNeuf = () => ouvrir({ ouvrir: titre, de: { graine: graine(), reglages: reglagesDuStockage(duGroupe.garde, duGroupe.jeu) } });
  /** Le monde observé, repris de sa sauvegarde `save`. */
  const reprendreLObservation = (save: Sauvegarde) => ouvrir({ ouvrir: titre, de: { save, suivi: lireLeSuivi(stockage, joueur, save.savedAt) } });
  /** La ville visitée en 3D depuis l'écran titre, à pied ou au panorama du lien ; son retour rend l'écran titre. MyEdO/game#7254 */
  const visiterDepuisLeTitre = ({ accueil, arrivee }: NonNullable<typeof survol>) => {
    const panorama = panoramaDuLien();
    quitterLeTitre();
    visiter(panorama ? { ...accueil, panorama } : arrivee, () => {
      seuil.hidden = false;
      titrer();
      seuil.querySelector<HTMLElement>('[data-id="visiter"]')?.focus();
    }, 'au titre');
  };
  brancher((jeu) => {
    if ('accueil' in jeu) {
      if (jeu.accueil === 'visiter') return visiterDepuisLeTitre(survol!);
      if (jeu.accueil === 'observer') {
        return lireLaSauvegarde(stockage, joueur, AUTO_SLOT) ? demanderAuTitre(t('ecran.accueil.observer.reprise'), [
          { nom: t('ecran.accueil.observer.reprendre'), attrs: 'data-observation="reprendre"' }, { nom: t('ecran.accueil.observer.nouvelle'), attrs: 'data-observation="nouvelle"' },
        ]) : observerUnMondeNeuf();
      }
      if (jeu.accueil === 'salon') {
        const gardee = campagneAReprendre(duGroupe.garde, duGroupe.jeu);
        return gardee ? demanderAuTitre(t('ecran.table.reprise', { noms: gardee.noms, n: gardee.semaine }), [
          { nom: t('ecran.table.reprise.heberger'), attrs: 'data-en-ligne="reprendre"' }, { nom: t('ecran.table.reprise.salon'), attrs: 'data-en-ligne="salon"' },
        ]) : menerEnLigne(null);
      }
      const avis = avisDeRemplacement(duGroupe.garde, duGroupe.jeu);
      return avis ? demanderAuTitre(avis.texte, [{ nom: avis.remplacer, attrs: 'data-remplacer' }]) : mener(null);
    }
    const save = 'charger' in jeu && lireLaSauvegarde(duGroupe.garde, duGroupe.jeu, jeu.charger);
    if (save) mener(save);
    else titrer();
  }, (reglage) => {
    jouerUnReglage(duGroupe.garde, duGroupe.jeu, reglage, null);
    oublierLeTutoriel(stockage);
    titrer();
  });
  /** Visite la ville, ses quartiers sous leurs noms de la carte. */
  const visiter = (visite: Visite, retour: () => void, retourVers?: string) => {
    const nomsLocaux = () => nomsDesLieux(partie.contenu.campagnes ?? []);
    return explorer(page, { ...visite, filDeVisite: visiteEnFond(adresse), nomsLocaux }, retour, retourVers);
  };
  const revenirALaCarte = (selecteur: string) => {
    racine.hidden = false;
    ecran?.redessiner();
    racine.querySelector<HTMLElement>(selecteur)?.focus();
  };
  const duGroupe = joueurDeCampagne(partie, joueur, stockage, poser, graine, decor, vie, enScene, visites && survol ? {
    destination: (lieu) => visites.get(lieu),
    ouvrir: visiter,
  } : undefined, roster && stockage ? { stockage, jeu: roster } : undefined,
  typeof Worker === 'undefined' ? undefined : bataillesEnFond(() => filDeFond(adresse), filsDeFront(FILS_DE_FOND)));
  const misesAuFormat = [joueur, duGroupe.jeu, enLigneDe(duGroupe.jeu)].flatMap((jeu) => mettreAuFormatCourant(stockage, jeu) ?? []);
  if (misesAuFormat.length) void Promise.allSettled(misesAuFormat).then(titrer);
  else titrer();
  page.addEventListener('click', (e) => {
    const cible = e.target as Element;
    if (cible.closest('[data-remplacer]')) return mener(null);
    const observation = cible.closest<HTMLElement>('[data-observation]')?.dataset.observation;
    if (observation) {
      const save = observation === 'reprendre' && lireLaSauvegarde(stockage, joueur, AUTO_SLOT);
      return save ? reprendreLObservation(save) : observerUnMondeNeuf();
    }
    const table = cible.closest<HTMLElement>('[data-en-ligne]')?.dataset.enLigne;
    if (table) return menerEnLigne(table === 'reprendre' ? campagneAReprendre(duGroupe.garde, duGroupe.jeu)?.monde ?? null : null);
    // La partie ouverte rend la main avec son fil : la page repart de son titre.
    if (cible.closest('[data-accueil]:enabled')) return ecran ? location.reload() : titrer();
  });
  /** La partie du groupe au lieu `depart` que la carte observée nomme `nom`, neuve ou de sa `reprise`. */
  const jouerDIci = (lieu: string, nom: string, reprise?: Sauvegarde) => {
    const { section, fermer } = sectionDuGroupe(racine);
    duGroupe.depuisLaCarte(section, lieu, nom, (autre) => {
      fermer();
      if (autre) return jouerDIci(lieu, nom, autre);
      revenirALaCarte('[data-jouer-ici]');
    }, reprise);
  };
  racine.addEventListener('click', (e) => {
    const cible = e.target as Element;
    const lieu = cible.closest<HTMLElement>('[data-explorer]')?.dataset.explorer;
    const visite = lieu && visites?.get(lieu);
    if (visite && !enCours && !racine.hidden) {
      racine.hidden = true;
      return visiter(visite, () => revenirALaCarte('[data-explorer]'));
    }
    const ici = cible.closest<HTMLElement>('[data-jouer-ici]');
    if (ici && !enCours && !racine.hidden) return jouerDIci(ici.dataset.jouerIci!, ici.dataset.nomDepart!);
    if (cible.closest('[data-recommencer]')) return ouvrir(derniere);
    if (cible.closest('[data-tour]')) {
      if (enCours) return;
      enCours = true;
      demander('tour');
      if (enCours) ecran!.redessiner();
      return;
    }
    const appel = jeuDuClic(cible);
    if (appel && 'type' in appel) {
      if (enCours) return;
      enCours = true;
      return demander(appel);
    }
    const revoir = cible.closest<HTMLElement | SVGElement>('[data-revoir]');
    if (!revoir) return;
    ouvrirLeCombat(combat, { vie, issue: combats[Number(revoir.dataset.revoir)], suite: '', fin: () => {} });
  });
}

/** Ce que dure à l'écran ce que la visite annonce. */
const ANNONCE_MS = 6000;
/** Ouvre `visite` dans `page` ; `retour` dit qu'elle s'est refermée, sur ce que `retourVers` nomme. */
export function explorer(page: HTMLElement, visite: Visite, retour: () => void, retourVers = visite.groupe ? 'au groupe' : 'à la carte') {
  const dessins = dessinsSansPartie();
  const section = document.createElement('section');
  section.className = 'visite-de-campagne';
  const { vue, barre } = poserLesCouches(section, { vue: { classes: 'vue-de-la-visite' }, barre: { classes: 'barre-de-la-visite en-scene gs-commandes' } });
  page.append(section);
  vue.tabIndex = -1;
  const dire = (dit: Parameters<typeof monterLeGabarit<'visite'>>[1]['dit']) =>
    poserLEcran(barre, monterLeGabarit('visite', { retour: 'Retour ' + retourVers, dit }, dessins));
  dire({ texte: 'Chargement de la visite…', part: 0 });
  const controle = new AbortController();
  const { signal } = controle;
  let noterSaPlace = () => {}, silence: ReturnType<typeof setTimeout> | undefined;
  /** Dit `texte` au visiteur, un moment. */
  const annoncer = (texte: string) => {
    clearTimeout(silence);
    dire({ texte });
    silence = setTimeout(() => { if (!signal.aborted) dire(null); }, ANNONCE_MS);
  };
  const fermer = () => {
    if (signal.aborted) return;
    noterSaPlace();
    if (document.pointerLockElement) document.exitPointerLock();
    if (visite.ville && location.hash) history.replaceState(history.state, '', location.pathname + location.search);
    controle.abort();
    section.remove();
    retour();
  };
  barre.addEventListener('click', (e) => { if ((e.target as Element).closest('[data-retour-carte]')) fermer(); }, { signal });
  barre.querySelector<HTMLElement>('[data-retour-carte]')!.focus();
  addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.repeat || e.defaultPrevented || section.hidden) return;
    if (document.pointerLockElement) document.exitPointerLock();
    else fermer();
  }, { signal });
  void import('./immersion').then(async ({ ouvrirLaVisite }) => {
    if (signal.aborted) return;
    noterSaPlace = await ouvrirLaVisite(vue, visite, signal, (part) => {
      dire({ texte: 'Chargement de la visite…', part });
    }, annoncer);
    if (signal.aborted) return;
    if (visite.ville) return dire(null);
    const afficherLesCommandes = () => {
      const regard = vue.contains(document.pointerLockElement)
        ? 'Souris pour regarder · Échap pour libérer la souris'
        : 'Glisser avec le bouton gauche pour regarder · Échap pour revenir';
      dire({ texte: `ZQSD pour marcher · Maj pour courir · ← → pour tourner · E ou clic pour les portes · ${regard}` });
    };
    document.addEventListener('pointerlockchange', afficherLesCommandes, { signal });
    afficherLesCommandes();
  }).catch((erreur: unknown) => {
    if (signal.aborted) return;
    console.error('Impossible d’ouvrir la visite 3D.', erreur);
    vue.replaceChildren();
    dire({ texte: `Impossible d’ouvrir la visite 3D. Revenez ${retourVers} pour réessayer.`, alerte: true });
  });
  return {
    fermer, annoncer,
    suspendre(pause: boolean) {
      if (signal.aborted || section.hidden === pause) return;
      if (pause) noterSaPlace();
      if (pause && vue.contains(document.pointerLockElement)) document.exitPointerLock();
      section.hidden = pause;
      if (!pause) vue.focus({ preventScroll: true });
    },
  };
}

/** Un fil des batailles en fond (`bataillesEnFond`), lancé depuis le module `adresse`. MyEdO/game#7989 */
function filDeFond(adresse: string): FilDeFond {
  const fil = new Worker(adresse, { type: 'module' });
  return {
    demander: (enFond) => new Promise((rendre, casser) => {
      const rompre = () => casser(new Error('Le fil de fond s’est interrompu.'));
      fil.onmessage = ({ data }: MessageEvent<MessageDuFilDeFond | MessageDuFond>) => ('enFond' in data ? rendre(data.enFond) : rompre());
      fil.onerror = (e) => { e.preventDefault(); rompre(); };
      fil.onmessageerror = rompre;
      fil.postMessage({ enFond });
    }),
    couper: () => fil.terminate(),
  };
}
/** Au plus autant de fils des batailles en fond, un cœur laissé à la page. */
const FILS_DE_FOND = 3;

/** La partie du jeu de campagne `partie` jouée dans un fil de fond, lancé depuis le module `adresse` : chaque demande
 *  lui part, et `rendre` reçoit chaque rendu, dans l'ordre ; sans `Worker` (jsdom), servie sur-le-champ. */
function enFond(partie: PartieDeCampagne, adresse: string, rendre: (rendu: RenduDeLaPartie) => void, interrompre: () => void): (demande: DemandeALaPartie) => void {
  if (typeof Worker === 'undefined') {
    const servir = servirLaPartie(partie);
    return (demande) => rendre(servir(demande));
  }
  const fil = new Worker(adresse, { type: 'module' });
  const couper = () => {
    fil.terminate();
    interrompre();
  };
  fil.addEventListener('message', ({ data: { rendu, retenu } }: MessageEvent<MessageDuFond>) => {
    tenirLeFond(retenu);
    if (rendu) rendre(rendu);
    else couper();
  });
  fil.onerror = (e) => { e.preventDefault(); couper(); };
  fil.onmessageerror = couper;
  return (demande) => {
    try { fil.postMessage(demande); } catch { couper(); }
  };
}
