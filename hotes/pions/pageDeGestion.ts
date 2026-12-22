/** La page de gestion d'une compagnie, son panneau, ses onglets et la place du combat. MyEdO/game#5236 */
import { t } from '../../src/i18n';
import { zonesDeLAccueil, zonesDeLEcranTitre, type TitreDuJeu } from '../../src/hote/accueil';
import { zonesDesSauvegardes, type JeuQuiRelitSesSauvegardes, type ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import { preparerAQuai, type TenueAuCommerce } from '../../src/hote/commerce';
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { clesARetenir, cleDuJeu } from '../../src/hote/fenetreDeCombat';
import { zonesDeLaPartie, zonesDuMenuDeLaPartie } from '../../src/hote/groupe';
import type { Stockage } from '../../src/lib/stockage';
import type { Appel, Bouton, Choix, Entite, Jeu } from '../../src/hote/elements';
import { ajusterLaScene } from '../kit/ecran';
import {
  bouton,
  brancherLesElements,
  dessinerLesElements,
  gesteDuBouton,
  journalAuPied,
  rangDeLEntite,
  type DessinsDeLHote,
  type GesteDePage,
} from '../kit/elements';
import type { TenueDuCompendium } from '../kit/compendium';
import { annoncesDuService, offresDe } from '../kit/carnet';
import { monterLeGabarit } from '../kit/gabarits';
import { bulle, cadre, coins, esc, onglets, plaque } from '../kit/kit';
import { lieuOuvert, type PagesDuLieu, type VoletDuLieu } from '../kit/lieuOuvert';
import { sceau } from '../kit/marques';
import { decorDuMarche } from '../kit/decorDuMarche';
import { echoppe } from '../kit/echoppe';
import { nuitDuPanneau, type TenueDeLaNuit } from '../kit/nuit';
import type { CadrageDeLaCarte, TenueDeLaCarte } from '../kit/carteDuMonde';
import { trajetDuPanneau } from '../kit/trajet';
import { bordDuPanneau } from '../kit/bord';
import { batailleDuPanneau } from '../kit/bataille';
import { etapeDuComptoir } from '../kit/comptoir';
import { decisionEnScene, PAYSAGE_DU_SOIR } from '../kit/decision';
import { tracerLaFrise } from '../kit/etapes';
import { segments } from '../kit/saisies';
import { OUVRIR_LE_MENU, rondDuMenu } from '../kit/ouverture';
import { etiquette, glose, nom, rubrique } from '../kit/textes';
import { ecranDeLaBande, type BandeAMontrer } from './bande';
import { carteFigee, VUE_D_ENSEMBLE, type MondeAMontrer } from './carte';
import { combatOuvert, fermerLeCombat } from './ecranDeCombat';
import { dessinerLesZones } from './elements';
import { installerLaPage } from './page';
import { clicAuxOptions, menuDeLaPage, poserLeMenu, poserLesOptions, REPRENDRE, repriseDuMenu, type Menu, type OptionsTenues } from './pause';

type ZonesDuPanneau = Parameters<typeof dessinerLesZones>[0];

/** La vue des sauvegardes du jeu `jeu` sur `stockage`, la partie `etat` ouverte (`null` : depuis l'accueil, sans partie) :
 *  ses emplacements, et l'instant de la partie à son cartouche. */
export const vueDesSauvegardes = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, etat: (Parameters<typeof zonesDeLaPartie>[0] & NonNullable<Parameters<typeof zonesDesSauvegardes>[2]>) | null) =>
  ({ type: 'sauvegardes' as const, zones: { ...zonesDesSauvegardes(stockage, jeu, etat), 'partie.menu': etat ? zonesDeLaPartie(etat, null, [])['partie.menu'] : [] } });

/** La vue de l'accueil du jeu `jeu` sur `stockage`, à son titre `titre` : l'écran titre, « Continuer » sur sa sauvegarde
 *  la plus récente, les entrées que la page sert (« Jouer », les sauvegardes de la partie) et les options, que la page
 *  ouvre elle-même. */
export const vueDeLAccueil = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, titre: TitreDuJeu) => ({
  type: 'accueil' as const, menu: menuDeLaPage(stockage, jeu, null, () => false),
  zones: {
    ...zonesDeLEcranTitre(stockage, jeu, titre),
    'accueil.gestes': zonesDeLAccueil(stockage, jeu)['accueil.gestes'].filter((b) => 'reglages' in b.jeu || ('accueil' in b.jeu && b.jeu.accueil === 'jouer')),
    'partie.gestes': zonesDuMenuDeLaPartie()['partie.gestes'].filter((b) => 'sauvegardes' in b.jeu),
  },
});

/** La consigne du moment : l'objectif, et ce qui y mène. */
interface Consigne { objectif: string; aide: string }

type Vue = { refus: string | null; menu?: Menu } & (
  | { type: 'repos' }
  | { type: 'recit'; zones: Parameters<typeof monterLeGabarit<'recit'>>[1] }
  | { type: 'accueil'; zones: Parameters<typeof monterLeGabarit<'accueil'>>[1] }
  | { type: 'gestion'; avis?: string; aide?: string; titre: string; zones: ZonesDeLEcran; geste: GesteDePage; raccourcis: GesteDePage[] }
  | { type: 'sauvegardes'; zones: ZonesDesSauvegardes & Pick<ZonesDeLEcran, 'partie.menu'>; confirmation: string }
  | { type: 'lieu'; zones: ZonesDuPanneau; consigne?: Consigne; retour?: string; colonie?: import('../../src/hote/domaines').DomaineEnVue }
  | { type: 'panneau'; disposition?: string; monde: MondeAMontrer | null; surLaCarte?: true; auLieu?: Omit<PagesDuLieu, 'volet'>; commerce?: (tenue: TenueAuCommerce) => Partial<ZonesDeLEcran> | null; zones: ZonesDuPanneau; etape?: Consigne & { fond?: import('../../src/hote/domaines').DomaineEnVue } }
  | {
    type: 'onglets';
    ouvrir: Bouton;
    bataille: GesteDePage;
    formation: { nom: string; rang: Choix }[];
    gestes: GesteDePage[];
    onglets: [string, string][];
    onglet: string;
    contenu: BandeAMontrer | ZonesDuPanneau;
  }
);

const texteDeLaConsigne = ({ objectif, aide }: Consigne) => glose({ texte: '<strong>' + esc(objectif) + '</strong> · ' + esc(aide) });

/** Le tableau d'annonces du service `service` aux zones `z`, aux zones du carnet (`annoncesDuService`), le lieu nommé par
 *  le titre de sa fenêtre ; `undefined` sans offre. MyEdO/game#7025 */
function annoncesDe(z: ZonesDuPanneau, service: string) {
  const svc = z['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === service && offresDe(e).length > 0);
  return svc && annoncesDuService(svc, z['fenetre.titre']?.[0]?.texte ?? '');
}

/** Une nouvelle de l'écran du lieu, à son sceau : ce qui arrive (`arrive`), ce que c'est (`corps`), et le geste qui la suit. */
export const noteDuLieu = (d: DessinsDeLHote, arrive: string, corps: string, geste = ''): string =>
  `<div class="avis pris" role="status">${sceau(d.icone('interface/fait'))}<div>${etiquette({ texte: arrive, teinte: 'or' })}${corps}</div>${geste}</div>`;

/** Une nouvelle du carnet, à sa clé : ce qui arrive, son nom et l'entrée `page` où elle se lit. */
interface NouvelleDuCarnet { cle: string; arrive: string; nom: string; page: string }

const porteLaPuce = (e: Entite, id: string): boolean => e.elements.some((x) => x.type === 'puce' && x.id === id);

/** Ce que dit le carnet `entrees` (`carnet.affaires`) : chaque entrée inscrite, puis son Ambition accomplie ou chacune de
 *  ses étapes franchies. MyEdO/game#7459 */
const nouvellesDuCarnet = (entrees: readonly Entite[]): NouvelleDuCarnet[] => entrees.flatMap((e) => {
  const dire = (cle: string, arrive: string, nom: string): NouvelleDuCarnet => ({ cle, arrive, nom, page: e.id });
  return [
    dire(e.id, 'Inscrit au carnet', e.nom),
    ...(porteLaPuce(e, 'accomplie') ? [dire(`${e.id}/accomplie`, 'Ambition accomplie', e.nom)]
      : e.elements.flatMap((x) => (x.type === 'entite' && porteLaPuce(x, 'franchie') ? [dire(`${e.id}/${x.id}`, 'Étape franchie', x.nom)] : []))),
  ];
});

const noteDuCarnet = (nouvelles: readonly NouvelleDuCarnet[], d: DessinsDeLHote) =>
  nouvelles.map((n) => noteDuLieu(d, n.arrive, nom({ texte: esc(n.nom), taille: 'petit' }), plaque('Lire', `data-a="carnet" data-id="${esc(n.page)}"`, { taille: 'petite' }))).join('');

/** La vue `v` se dessine-t-elle à l'écran du lieu, sous la disposition `disposition` ? */
const alEcranDuLieu = (v: Extract<Vue, { type: 'panneau' }>, disposition: string): boolean =>
  v.disposition === 'ecranDuLieu'
  || (!disposition && !v.etape && !!v.monde?.lieux.some((l) => l.ici) && !v.zones['dialogue.orateur'].length);

/** Une seule installation des gestes et des survols pour toutes les vues de la page. */
export function monterLaGestion(racine: HTMLElement, dessins: DessinsDeLHote, poserLaVue = installerLaPage()) {
  racine.innerHTML = '<div class="vue"></div><div class="pause" hidden></div><div class="combat" hidden></div>';
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;
  // Le menu de la partie, posé sur la vue qu'il voile : le rond du coin l'ouvre, « Reprendre », son rond et Échap le
  // referment, comme tout geste qui s'y joue.
  const pause = racine.querySelector<HTMLElement>('.pause')!;
  let menu: Menu | undefined;
  // Les options, que le menu ouvre sur la vue et que leur croix referme.
  let options: OptionsTenues | undefined;
  let montree: Vue | undefined;
  const poserLaPause = (ouverte: boolean): void => {
    pause.hidden = !ouverte || !menu;
    if (pause.hidden || !menu) return pause.replaceChildren();
    poserLeMenu(pause, menu, dessins);
    taille?.observe(pause.querySelector('.ecran-plein')!);
    poserLaVue(pause, 720);
    repriseDuMenu(pause)?.focus();
  };
  racine.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const geste = (ev.target as Element).closest<HTMLButtonElement>(`[data-geste="${OUVRIR_LE_MENU}"], .pause :is([data-geste], [data-jeu])`);
    if (geste && !geste.disabled) poserLaPause(geste.dataset.geste === OUVRIR_LE_MENU);
  });
  document.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Escape') return;
    if (combatOuvert()) return fermerLeCombat();
    if (!pause.hidden) return poserLaPause(false);
    if (!(ev.target as Element).closest('input, textarea, select')) vue.querySelector<HTMLElement>('[data-a="fermer-panneau"], [data-piece="fermer"]')?.click();
  });

  // Le commerce montré : ce que la page en tient (`TenueAuCommerce`, le rayon ou le porteur ouvert à l'échoppe compris), l'étal
  // dont un jet décide, les gestes à retenir avant de les jouer, et ce que le prochain dessin amène en vue sur une colonne.
  let negoce: { vue: Extract<Vue, { type: 'panneau' }>; tenue: TenueAuCommerce; etal?: ZonesDuPanneau; aRetenir: ReadonlySet<string>; montrer?: string } | undefined;
  let escale: Extract<Vue, { type: 'panneau' }> | undefined;
  let postes = false;
  let marin = '';
  let station = false;
  // La disposition du dernier trajet, bord, nuit ou bataille dessiné, dont l'écran garde son défilement.
  let trajetMontre = '';
  // La Scène de la bataille de masse dont on règle les postes, ou son facteur à choisir.
  let scene = '';
  // La carte du monde ouverte : sa vue, ce que l'on y a choisi.
  let surLeMonde: { vue: Extract<Vue, { type: 'panneau' }>; tenue: Pick<TenueDeLaCarte, 'choisi' | 'moyen' | 'classe'> } | undefined;
  // La table de jeu ouverte à la taverne et celui qui y joue.
  let tableDeJeu: TenueDeLaNuit = {};
  let selection: { membre?: string; service?: string } = {};
  // Le soin demandé à l'infirmerie, que son jet attend.
  let soinAuJet = false;
  // La fiche montrée, l'id de son porteur, la section pressée, que le clic de son onglet change, si une chose y est ouverte,
  // et l'élément que tient pressé le dossier qu'elle montre.
  let fiche: { vue: Vue; porteur: string; pressee: string; ouverte: boolean; presseeAuDossier: string } | undefined;
  // Ce qui joue un geste de la page, branché par `brancher`.
  let jouer: ((jeu: Jeu) => void) | undefined;
  // Le parcours montré, son étape ouverte et l'élément pressé, que le clic d'un élément qui se presse change.
  let parcours: { vue: Vue; etape: string; pressee: string } | undefined;
  // Le carnet d'enquête, que sa pastille ouvre et sa croix ferme, et l'affaire qu'il tient ouverte.
  const carnet = { ouvert: false, pressee: '' };
  // Le tableau d'annonces ouvert au lieu en page du carnet : l'id de son service, que son enseigne ouvre et sa croix
  // ferme, et l'annonce qu'il tient ouverte. MyEdO/game#7025
  let tableau: { service: string; pressee: string } | undefined;
  // Ce que montre le panneau de l'écran du lieu.
  let volet: VoletDuLieu = 'surPlace';
  // Le lieu et le volet au dernier dessin, dont le panneau garde son défilement. MyEdO/game#7392
  let panneauDuLieu = '';
  // Les nouvelles du carnet déjà dites, à leur clé, et celles que dit l'écran du lieu montré.
  let dites: ReadonlySet<string> | undefined;
  let neuves: NouvelleDuCarnet[] = [];
  // Le Compendium montré, ce que la page en tient (l'Index ouvert, l'onglet de renvois, la facette dépliée), l'entrée lue et ce que la liste montre.
  let codex: { vue: Vue; tenue: TenueDuCompendium; lue: string; liste: string } | undefined;
  const taille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => ajusterLaScene(720));
  vue.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    // L'Ambition choisie s'ouvre à la vue que rend son geste.
    const choisie = carnet.ouvert && (ev.target as Element).closest('[data-id="choisir"]')?.closest<HTMLElement>('[data-id^="ambition/"]');
    if (choisie) carnet.pressee = choisie.dataset.id ?? '';
    const auCarnet = escale && (ev.target as Element).closest<HTMLElement>(carnet.ouvert ? '[data-a="fermer-panneau"], [data-a="presse"]' : '[data-a="carnet"]');
    if (escale && auCarnet) {
      ev.stopPropagation();
      if (auCarnet.dataset.a === 'presse') carnet.pressee = auCarnet.dataset.id ?? '';
      else {
        carnet.ouvert = auCarnet.dataset.a === 'carnet';
        if (auCarnet.dataset.id) carnet.pressee = auCarnet.dataset.id;
      }
      return afficher(escale);
    }
    const auTableau = (ev.target as Element).closest<HTMLElement>(tableau ? '[data-a="fermer-panneau"], [data-a="presse"]' : '[data-tableau]');
    if (montree && auTableau) {
      ev.stopPropagation();
      if (!tableau) tableau = { service: auTableau.dataset.tableau ?? '', pressee: auTableau.dataset.annonce ?? '' };
      else if (auTableau.dataset.a === 'presse') tableau.pressee = auTableau.dataset.id ?? '';
      else tableau = undefined;
      return afficher(montree);
    }
    const auVolet = (ev.target as Element).closest<HTMLElement>('[data-volet]')?.dataset.volet as VoletDuLieu | undefined;
    if (montree && auVolet) {
      volet = volet === auVolet ? 'surPlace' : auVolet;
      return afficher(montree);
    }
    const section = (ev.target as Element).closest<HTMLElement>('[data-piece="sections-du-heros"] [data-a="onglet"]');
    if (section && fiche) {
      ev.stopPropagation();
      fiche.pressee = section.dataset.k ?? '';
      // Le volet suit l'onglet : la chose ouverte se referme, et sa vue redessine la fiche.
      if (fiche.ouverte && jouer) jouer({ fiche: { porteur: fiche.porteur } });
      else afficher(fiche.vue);
      return;
    }
    const local = codex && (ev.target as Element).closest<HTMLElement>('[data-piece$="-du-compendium"] :is([data-a="index"], [data-a="renvois"], [data-a="facettes"], [data-a="lettre"])');
    if (codex && local) {
      ev.stopPropagation();
      const { a, k = '' } = local.dataset;
      if (a === 'lettre') return vue.querySelector(`[data-piece="liste-du-compendium"] [data-initiale="${CSS.escape(k)}"]`)?.scrollIntoView({ block: 'start' });
      if (a === 'index') codex.tenue.index = !codex.tenue.index;
      if (a === 'renvois') codex.tenue.onglet = k;
      if (a === 'facettes') codex.tenue.deplie = codex.tenue.deplie === k ? '' : k;
      return afficher(codex.vue);
    }
    // Une catégorie choisie à l'Index le referme ; son geste se joue ensuite, et sa vue le redessine.
    if (codex && (ev.target as Element).closest('[data-piece="index-du-compendium"] .categories [data-jeu]')) codex.tenue.index = false;
    // Le dossier d'un bien tient pressé ce qui s'y ouvre (un transfert, la liste d'embarquement, le nom en saisie) ; le
    // presser de nouveau le referme.
    const ouvre = fiche && (ev.target as Element).closest<HTMLElement>('[data-zone="fiche.objet"] [data-a="presse"]');
    if (fiche && ouvre) {
      ev.stopPropagation();
      fiche.presseeAuDossier = fiche.presseeAuDossier === ouvre.dataset.id ? '' : ouvre.dataset.id ?? '';
      return afficher(fiche.vue);
    }
    // Choisir une option montre son détail : son geste se joue ensuite, et sa vue redessine le parcours.
    const option = (ev.target as Element).closest<HTMLElement>('.parcours-par-etapes [data-ouvre]');
    if (option && parcours) parcours.pressee = option.dataset.ouvre!;
    const presse = (ev.target as Element).closest<HTMLElement>('.parcours-par-etapes [data-a="presse"]');
    if (presse && parcours) {
      parcours.pressee = presse.dataset.id ?? '';
      // Un geste pressé dans l'élément se joue ensuite, et sa vue le redessine.
      if (!(ev.target as Element).closest('[data-jeu]')) afficher(parcours.vue);
      return;
    }
    const bord = (ev.target as Element).closest<HTMLElement>('[data-bord], [data-bord-heros], #bord [data-a="onglet"]');
    if (bord && escale && !bord.matches(':disabled')) {
      if (bord.dataset.bord) postes = bord.dataset.bord === 'postes';
      if (bord.dataset.bordHeros) marin = bord.dataset.bordHeros;
      station = bord.dataset.a === 'onglet' ? bord.dataset.k === 'onglet-2' : station && !bord.dataset.bord;
      afficher(escale);
      return;
    }
    const auChamp = (ev.target as Element).closest<HTMLElement>('[data-bataille]')?.dataset.bataille;
    if (auChamp !== undefined && escale) {
      scene = scene === auChamp ? '' : auChamp;
      afficher(escale);
      if (scene) vue.querySelector('[data-piece="fenetre"]')?.scrollIntoView({ block: 'nearest' });
      return;
    }
    const jeu = (ev.target as Element).closest<HTMLElement>('[data-nuit-table], [data-nuit-joueur]');
    if (jeu && escale) {
      const { nuitTable: table, nuitJoueur: joueur } = jeu.dataset;
      tableDeJeu = table ? { table } : { ...tableDeJeu, joueur };
      afficher(escale);
      return;
    }
    const surLaCarte = surLeMonde && (ev.target as Element).closest<HTMLElement>('.carte-ouverte :is([data-carte-lieu], [data-lieu], [data-carte-moyen])');
    if (surLeMonde && surLaCarte && !surLaCarte.matches('[data-jeu]') && montree) {
      const { carteLieu = surLaCarte.dataset.lieu, carteMoyen: moyen, carteClasse: classe } = surLaCarte.dataset;
      const { tenue } = surLeMonde;
      surLeMonde.tenue = moyen ? { ...tenue, moyen, classe } : { choisi: surLeMonde.vue.monde?.lieux.find((l) => l.id === carteLieu)?.sortie?.lieu ?? carteLieu };
      return afficher(montree);
    }
    if (negoce) {
      const cible = (ev.target as Element).closest<HTMLElement>('[data-commerce-service], [data-commerce-choisi], [data-commerce-voie]');
      if (!cible || cible.closest('[inert]')) return;
      const { commerceService: service, commerceChoisi: choisi, commerceVoie: voie } = cible.dataset;
      const { tenue } = negoce;
      negoce.tenue = service ? { service } : choisi ? { ...tenue, choisi, voie: undefined, recrues: undefined } : { ...tenue, voie };
      negoce.montrer = service ? '[data-piece="hotes"]' : '[data-piece="page"], .compte';
      // Le geste que la même pièce porte se joue ensuite, et sa vue redessine la page.
      if (!(ev.target as Element).closest('[data-jeu]')) afficher(negoce.vue);
      return;
    }
    const cible = (ev.target as Element).closest<HTMLElement>('[data-membre-du-lieu], [data-service], [data-soin]');
    if (!cible || !montree) return;
    const { membreDuLieu, service, soin } = cible.dataset;
    if (soin) soinAuJet = soin === 'jet';
    if (membreDuLieu) selection.membre = membreDuLieu;
    if (service) selection.service = service;
    afficher(montree);
  });

  const afficher = (v: Vue): void => {
    // Le combat ouvert tient l'écran et la main : la vue ne dessine rien sous lui.
    if (combatOuvert()) return vue.replaceChildren();
    taille?.disconnect();
    if (v.type === 'accueil' || v.type === 'gestion' || v.type === 'sauvegardes') dites = undefined;
    else if (v !== montree && v.type === 'panneau' && alEcranDuLieu(v, postes ? 'postesDeBord' : v.disposition ?? '')) {
      const auCarnet = nouvellesDuCarnet(v.zones['carnet.affaires']);
      neuves = dites ? auCarnet.filter((n) => !dites!.has(n.cle)) : [];
      dites = new Set(auCarnet.map((n) => n.cle));
      if (neuves.length) tableau = undefined;
    }
    montree = v;
    if (v.type !== 'panneau' || !v.zones['carnet.titre'].length) carnet.ouvert = false;
    if (v.type !== 'panneau' || (v.disposition ?? 'ecranDuLieu') !== 'ecranDuLieu') volet = 'surPlace';
    const annonces = tableau && v.type === 'panneau' ? annoncesDe(v.zones, tableau.service) : undefined;
    if (!annonces) tableau = undefined;
    escale = v.type === 'panneau' ? v : undefined;
    if (escale?.disposition !== 'voyage') postes = station = false;
    if (escale?.disposition !== 'jeuxDeTaverne') tableDeJeu = {};
    if (escale?.disposition !== 'batailleDeMasse') scene = '';
    // La carte reste ouverte sous la fenêtre d'un départ qui attend l'aube.
    if (escale?.disposition !== 'carteDuMonde' && escale?.disposition !== 'depart') surLeMonde = undefined;
    if (!escale) marin = '';
    if (!escale?.zones['fenetre.corps'].some((e) => e.type === 'jet' && e.resultat === null)) soinAuJet = false;
    if (v.type === 'onglets' || v.type === 'gestion') selection = {};
    const avis = v.refus ? glose({ texte: esc(v.refus), variante: 'avertissement' }) : '';
    const message = avis ? `<div class="refus" role="alert">${avis}</div>` : '';
    menu = v.menu;
    const coin = menu ? rondDuMenu(menu.zones, dessins) : '';
    if (!pause.hidden) poserLaPause(true);
    if (!menu) options = undefined;
    if (options && menu) {
      return poserLesOptions(vue, menu, options, dessins, () => {
        taille?.observe(vue.querySelector('.ecran-plein')!);
        poserLaVue(vue, 720);
      });
    }
    // Un écran plein couvre la page : le menu de la partie se pose au coin bas-droit de sa scène, sous le journal s'il y est.
    const poserLEcranPlein = (): void => {
      const scene = vue.querySelector('.ecran-plein > .scene-fixe');
      const pile = scene?.querySelector(':scope > [data-primitive="coins"]');
      if (coin && pile) pile.insertAdjacentHTML('beforeend', coin);
      else if (coin) scene?.insertAdjacentHTML('beforeend', coins(coin, 'data-piece="coins"'));
      taille?.observe(vue.querySelector('.ecran-plein')!);
      poserLaVue(vue, 720);
    };
    if (v.type === 'panneau') {
      const tenue = negoce?.tenue ?? {};
      const duCommerce = v.commerce?.(tenue);
      const auMarche = !!duCommerce?.['commerce.services']?.length, auJet = !!duCommerce?.['fenetre.titre']?.length;
      const etal = v.disposition === 'marchand' ? v.zones : auJet && !auMarche ? negoce?.etal : undefined;
      if (duCommerce || etal) {
        const z = { ...v.zones, 'journal.lignes': [], ...duCommerce }, o = { avis: message, decor: decorDuMarche(v.disposition === 'port') };
        const montrer = auJet ? '[data-piece="fenetre"]' : negoce?.montrer;
        const haut = vue.querySelector('.ecran-plein')?.scrollTop ?? 0;
        // Une liste garde son défilement tant que ce qui l'ouvre ne change pas.
        const listes = () => new Map([...vue.querySelectorAll<HTMLElement>('.fond, [data-defile]')].reverse()
          .map((e) => [e.querySelector('.nom-propre, .titre, .rub, .rubrique')?.textContent ?? '', e] as const));
        const hauts = [...listes()].map(([cle, e]) => [cle, e.scrollTop] as const);
        negoce = { vue: v, tenue, etal, aRetenir: auJet ? clesARetenir(v.zones) : new Set() };
        vue.innerHTML = etal ? echoppe(etal, dessins, { ...o, choisi: tenue.choisi, jet: auJet ? monterLeGabarit('fenetreDeCombat', z, dessins) : '' })
          : monterLeGabarit('commerce', z, dessins, { ...tenue, ...o });
        if (auJet) {
          vue.querySelectorAll<HTMLElement>('.scene-fixe > :not([data-piece="fenetre"])').forEach((el) => { el.inert = true; });
          (vue.querySelector<HTMLElement>('[data-piece="fenetre"] [data-jeu].armee:enabled') ?? vue.querySelector<HTMLElement>('[data-piece="fenetre"] [data-jeu]:enabled'))?.focus();
        }
        poserLEcranPlein();
        const suivantes = listes();
        for (const [cle, y] of hauts) if (y) suivantes.get(cle)?.scrollTo(0, y);
        if (window.innerWidth < 900) {
          if (montrer) vue.querySelector(montrer)?.scrollIntoView({ block: 'start' });
          else vue.querySelector('.ecran-plein')!.scrollTop = haut;
        }
        return;
      }
    }
    negoce = undefined;
    const zones = v.type === 'panneau' ? v.zones : v.type === 'onglets' && !('membres' in v.contenu) ? v.contenu : null;
    const porteur = zones?.['fiche.porteur'][0]?.id;
    const auDossier = !!zones?.['fiche.objet'].some((e) => e.id.startsWith('dossier/'));
    fiche = zones && porteur ? { vue: v, porteur, pressee: fiche?.porteur === porteur ? fiche.pressee : '', ouverte: zones['fiche.objet'].length > 0,
      presseeAuDossier: auDossier && fiche?.porteur === porteur ? fiche.presseeAuDossier : '' } : undefined;
    const etape = zones?.['creation.titre'].flatMap((l) => l.etapes ?? []).find((b) => b.presse)?.id;
    parcours = zones && !fiche && etape ? { vue: v, etape, pressee: parcours?.etape === etape ? parcours.pressee : '' } : undefined;
    const lue = JSON.stringify(zones?.['compendium.fiche']?.[0] ?? null);
    const listee = (zones?.['compendium.liste'] ?? []).flatMap((c) => [c.id, ...c.valeurs.map((b) => b.id)]).join();
    const [relue, memeListe, ouvert] = [codex?.lue === lue, codex?.liste === listee, !!codex];
    codex = zones?.['compendium.familles'] ? { vue: v, tenue: codex?.tenue ?? {}, lue, liste: listee } : undefined;
    if (zones && codex) {
      // La liste garde son défilement tant qu'elle montre les mêmes entrées, le corps de la fiche tant que la même est lue.
      const defiles = () => [...(memeListe ? ['[data-piece="liste-du-compendium"] [data-defile]'] : []), ...(relue ? ['[data-piece="fiche-du-compendium"] .gauche > [data-defile]'] : [])].map((s) => vue.querySelector<HTMLElement>(s));
      const hauts = defiles().map((e) => e?.scrollTop ?? 0);
      vue.innerHTML = monterLeGabarit('compendium', zones, dessins, codex.tenue);
      defiles().forEach((e, k) => { if (e) e.scrollTop = hauts[k]; });
      taille?.observe(vue.querySelector('.ecran-plein')!);
      poserLaVue(vue, 720);
      // Sur une colonne, ce que le geste vient de changer vient en vue : l'entrée lue, sinon la liste.
      if (ouvert && window.innerWidth < 900 && !(relue && memeListe)) vue.querySelector(`[data-piece="${relue ? 'liste' : 'fiche'}-du-compendium"]`)?.scrollIntoView({ block: 'start' });
      return;
    }
    if (zones && (fiche || parcours)) {
      vue.innerHTML = (fiche ? monterLeGabarit('fiche', zones, dessins, { pressee: auDossier ? fiche.presseeAuDossier : fiche.pressee, avis: message, coin })
        : monterLeGabarit('parcours', zones, dessins, { pressee: parcours!.pressee, avis: v.refus ? bulle(`<span class="refus" role="alert">${esc(v.refus)}</span>`) : '', coin, ...(v.type === 'panneau' && v.disposition ? { disposition: v.disposition } : {}) }));
      taille?.observe(vue.querySelector('.ecran-plein')!);
      poserLaVue(vue, 720);
      return tracerLaFrise(vue);
    }
    if (v.type !== 'onglets') {
      if (v.type === 'repos') { vue.replaceChildren(); return; }
      if (v.type === 'accueil') {
        vue.innerHTML = message + monterLeGabarit('accueil', v.zones, dessins);
        taille?.observe(vue.querySelector('.ecran-plein')!);
        return poserLaVue(vue, 720);
      }
      if (v.type === 'recit') {
        vue.innerHTML = message + monterLeGabarit('recit', v.zones, dessins);
        return poserLEcranPlein();
      }
      if (v.type === 'sauvegardes') {
        vue.innerHTML = monterLeGabarit('sauvegardes', v.zones, dessins, { avis: message + (v.confirmation ? `<span class="ombre" role="status">${esc(v.confirmation)}</span>` : '') });
        return poserLEcranPlein();
      }
      if (tableau && annonces) {
        vue.innerHTML = message + monterLeGabarit('carnet', annonces, dessins, { fermer: true, pressee: tableau.pressee });
        return poserLEcranPlein();
      }
      if (v.type === 'lieu') {
        vue.innerHTML = monterLeGabarit('lieu', { ...v.zones, 'journal.lignes': v.zones['journal.lignes'] ?? [] }, dessins, { selection: { ...selection, colonie: v.colonie }, avis: (v.retour ?? '') + avis + (v.consigne ? texteDeLaConsigne(v.consigne) : '') });
        return poserLEcranPlein();
      }
      if (v.type === 'panneau') {
        const disposition = v.disposition ?? '';
        const trajet = bordDuPanneau(v.zones, dessins, disposition, message, { postes, membre: marin, station })
          || batailleDuPanneau(v.zones, dessins, disposition, message, { ouverte: scene })
          || nuitDuPanneau(v.zones, dessins, v.disposition, message, tableDeJeu)
          || trajetDuPanneau(v.zones, dessins, disposition, message);
        if (!trajet) trajetMontre = '';
        else {
          // L'écran et ses couchages gardent leur défilement d'un réglage à l'autre.
          const hauteur = disposition === trajetMontre ? vue.querySelector('.ecran-plein')?.scrollTop ?? 0 : 0;
          trajetMontre = disposition;
          const couchages = () => vue.querySelector<HTMLElement>('#dortoir [data-defile]');
          const haut = couchages()?.scrollTop ?? 0;
          vue.innerHTML = trajet;
          poserLEcranPlein();
          if (haut) couchages()?.scrollTo(0, haut);
          vue.querySelector('.ecran-plein')!.scrollTop = hauteur;
          return;
        }
        if (carnet.ouvert) {
          vue.innerHTML = message + monterLeGabarit('carnet', v.zones, dessins, { fermer: true, pressee: carnet.pressee });
          return poserLEcranPlein();
        }
        const ici = v.monde?.lieux.find((l) => l.ici);
        if (disposition === 'carteDuMonde') surLeMonde = { vue: v, tenue: surLeMonde?.tenue ?? {} };
        if (surLeMonde) {
          const { vue: { monde, zones: ouverte }, tenue } = surLeMonde;
          const feuille = (cadrage: CadrageDeLaCarte, tus: ReadonlySet<string>) => (monde ? carteFigee(monde, { ...VUE_D_ENSEMBLE, ...cadrage }, { choisi: tenue.choisi ?? null, tus }) : '');
          // Sur une colonne, la carte garde son défilement d'un geste à l'autre ; ouverte, elle se défile sur le groupe.
          const sousLeDoigt = () => vue.querySelector<HTMLElement>('#monde > .fond');
          const avant = sousLeDoigt();
          const defile = avant && { left: avant.scrollLeft, top: avant.scrollTop };
          vue.innerHTML = monterLeGabarit('carteDuMonde', ouverte, dessins, { ...tenue, feuille, avis: message, ...(v === surLeMonde.vue ? {} : { fenetre: v.zones }) });
          poserLEcranPlein();
          const carte = sousLeDoigt(), groupe = carte?.querySelector<HTMLElement>('.lieu-de-la-carte.ici');
          if (carte && defile) carte.scrollTo(defile);
          else if (carte && groupe) carte.scrollTo(groupe.offsetLeft - carte.clientWidth / 2, groupe.offsetTop - carte.clientHeight / 2);
          return;
        }
        if (alEcranDuLieu(v, disposition)) {
          const avant = panneauDuLieu;
          panneauDuLieu = JSON.stringify([ici?.id, v.zones['fenetre.titre'][0]?.texte, volet]);
          const defile = () => vue.querySelector<HTMLElement>('.sur-place > .fond');
          const haut = panneauDuLieu === avant ? defile()?.scrollTop ?? 0 : 0;
          vue.innerHTML = lieuOuvert(v.zones, dessins, v.monde ? carteFigee(v.monde, ici ? { niveau: 1, centre: ici } : VUE_D_ENSEMBLE, { choisi: ici?.id ?? null }) : '', {
            ...v.auLieu, nom: ici?.nom, volet, avis: message + noteDuCarnet(neuves, dessins) + (v.etape ? texteDeLaConsigne(v.etape) : '') + (v.auLieu?.avis ?? ''),
          });
          const fond = defile();
          if (fond) fond.scrollTop = haut;
          return poserLEcranPlein();
        }
        const o = { avis: message, decor: dessins.paysage(PAYSAGE_DU_SOIR) };
        const seance = monterLeGabarit('chapitre', v.zones, dessins, o) || (disposition === 'finDeSeance' ? monterLeGabarit('seance', v.zones, dessins, o) : '');
        if (seance) {
          vue.innerHTML = seance;
          return poserLEcranPlein();
        }
        const auChevet = v.etape ? '' : monterLeGabarit('soins', v.zones, dessins, { ...o, auJet: soinAuJet });
        if (auChevet) {
          vue.innerHTML = auChevet;
          return poserLEcranPlein();
        }
        const decision = v.etape ? '' : decisionEnScene(v.zones, dessins, disposition, message, v.surLaCarte);
        if (decision) {
          vue.innerHTML = decision;
          return poserLEcranPlein();
        }
        const panneaux = dessinerLesZones(v.etape ? { ...v.zones, 'groupe.heros': [] } : v.zones, dessins, disposition);
        vue.innerHTML = (v.etape ? '' : coin) + message + (v.etape ? etapeDuComptoir(panneaux, v.zones['groupe.heros'], dessins, v.etape.fond, v.etape.aide) : panneaux);
        return poserLaVue(vue);
      }
      const compagnie = {
        titre: v.titre, raccourci: v.avis ? null : 'Commencez avec un chef et ses hommes. Vous pourrez modifier la bande avant de partir.',
        aide: v.aide ?? 'Créez votre chef, puis engagez vos hommes de main dans le registre.',
      };
      vue.innerHTML = coin + message
        + monterLeGabarit('gestion', { ...v.zones, 'salon.sieges': [] }, dessins, { compagnie, geste: v.geste, raccourcis: v.raccourcis, avis: v.avis });
      return poserLaVue(vue);
    }
    const navigation = onglets(v.onglets.map(([id, titre]) => [id, esc(titre)]), v.onglet);
    const recruter = bouton(v.ouvrir, dessins);
    const recrutement = `<div class="renforts">${recruter}</div>`;
    if ('membres' in v.contenu) {
      vue.innerHTML = coin + navigation + message + ecranDeLaBande(v.contenu) + recrutement;
      return poserLaVue(vue);
    }
    const z = v.contenu;
    const panneaux = dessinerLesZones({ ...z, 'journal.lignes': [], 'exploration.gestes': [], 'groupe.heros': [], 'groupe.gestes': [] }, dessins);
    const membres = z['groupe.heros'].map((h) => rangDeLEntite(h, dessins)).join('');
    const comptes = z['groupe.titre'].map((e) => dessinerLesElements(e.elements.filter((x) => x.type !== 'ligne'), dessins)).join('');
    const equipe = cadre(`<div class="comptes">${comptes}</div><div data-zone="groupe.heros">${membres}</div>${recrutement}`,
      { classe: 'effectif', ruban: 'La bande', fond: 'parchemin' });
    const aide = v.bataille.refus ? glose({ texte: esc(v.bataille.refus), variante: 'avertissement' }) : '';
    const deployee = vue.querySelector<HTMLDetailsElement>('.formation')?.open ?? window.innerWidth >= 900;
    const rangs = v.formation.map(({ nom, rang }) => {
      const options = segments(rang.valeurs.map((b, i) => [String(i), esc(b.libelle), b.refus]),
        String(rang.valeurs.findIndex((b) => b.presse)), (cle) => gesteDuBouton(rang.valeurs[Number(cle)]));
      return `<div data-element="choix" data-id="${esc(rang.id)}"><span>${esc(nom)}</span>${options}</div>`;
    }).join('');
    const formation = rangs ? `<details class="formation"${deployee ? ' open' : ''}><summary>${esc(v.formation[0].rang.libelle)}</summary>${rangs}</details>` : '';
    const combatSuivant = cadre(`<div class="preparation">${formation}${aide}${bouton(v.bataille, dessins, 'appel')}</div>`,
      { fond: 'bois', ruban: 'Prochaine bataille' });
    const halte = cadre(`<div class="gestes">${v.gestes.map((g) => bouton(g, dessins, 'petite')).join('')}</div>`
      + (z['exploration.gestes'].length ? rubrique({ texte: 'Sur place' }) + `<div class="gestes">${dessinerLesElements(z['exploration.gestes'], dessins)}</div>` : ''),
    { fond: 'parchemin', ruban: 'Halte' });
    const journal = z['journal.lignes']?.length ? cadre(journalAuPied(z['journal.lignes'], dessins),
      { ruban: t('ecran.journal'), fond: 'parchemin' }) : '';
    const plan = `<div class="compagnie">${equipe}<div class="etapes">${combatSuivant}${halte}</div></div>`;
    vue.innerHTML = coin + navigation + message + panneaux + plan + journal;
    poserLaVue(vue);
  };

  const ecouter = (actions: Record<'onglet' | 'geste' | 'membre', (id: string) => void>) => {
    racine.addEventListener('click', (ev) => {
      if (combatOuvert()) return;
      if (options) return;
      const cible = ev.target as Element;
      const ong = cible.closest<HTMLElement>('[data-a="onglet"]');
      if (ong) return actions.onglet(ong.dataset.k!);
      const geste = cible.closest<HTMLButtonElement>('[data-geste]');
      if (geste && !geste.disabled && geste.dataset.geste !== OUVRIR_LE_MENU && geste.dataset.geste !== REPRENDRE) return actions.geste(geste.dataset.geste!);
      const membre = cible.closest<HTMLElement>('.membre[data-id]');
      if (membre) actions.membre(membre.dataset.id!);
    });
  };
  // Dans les options, un signet ouvre son domaine, un rond du pied tourne la page.
  racine.addEventListener('click', (ev) => {
    if (!options || !montree || combatOuvert()) return;
    const suite = clicAuxOptions(options, ev);
    if (!suite) return;
    options = suite;
    afficher(montree);
  });
  return {
    afficher, combat, ecouter,
    /** `j` joue un geste de la partie ; `regler`, celui d'une page qui montre un menu de la partie, un geste des
     *  réglages (`jouerUnReglage`) pressé dans les options, que la page ouvre et ferme elle-même. */
    brancher: (j: (jeu: Jeu) => void, regler: (reglage: Appel) => void = j) => {
      // Ce qui se prépare à quai et la valeur à retenir d'un choix restent à la page ; ce qui se joue les solde.
      const auCommerce = (n: NonNullable<typeof negoce>, jeu: Appel): void => {
        const preparee = preparerAQuai(n.tenue, jeu), cle = cleDuJeu(jeu);
        if (preparee ?? (n.aRetenir.has(cle) && n.tenue.retenue !== cle)) {
          n.tenue = preparee ?? { ...n.tenue, retenue: cle };
          return afficher(n.vue);
        }
        const { service, choisi, voie } = n.tenue;
        n.tenue = { service, choisi, voie };
        j(jeu);
      };
      jouer = (jeu) => {
        if ('reglages' in jeu) {
          options = jeu.reglages ? { rangs: [0] } : undefined;
          if (montree) afficher(montree);
        } else if (options && 'type' in jeu) regler(jeu);
        else if (negoce && 'type' in jeu) auCommerce(negoce, jeu);
        else j(jeu);
      };
      brancherLesElements(racine, jouer);
    },
  };
}
