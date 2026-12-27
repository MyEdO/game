/** La page de gestion d'une compagnie, son panneau et la place du combat. MyEdO/game#5236 */
import { zonesDeLAccueil, zonesDeLEcranTitre, type TitreDuJeu } from '../../src/hote/accueil';
import { zonesDesSauvegardes, type JeuQuiRelitSesSauvegardes, type ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import { auService, preparerAQuai, type TenueAuCommerce } from '../../src/hote/commerce';
import { quitteLeLieuTenu } from '../../src/hote/lieuTenu';
import type { RecitEnScene } from '../../src/hote/recit';
import type { RencontreEnScene } from '../../src/hote/rencontreEnScene';
import type { ZonesDeLaSuite, ZonesDeLEcran } from '../../src/hote/ecran';
import { clesARetenir, cleDuJeu } from '../../src/hote/fenetreDeCombat';
import { zonesDeLaPartie, zonesDuMenuDeLaPartie } from '../../src/hote/groupe';
import type { Stockage } from '../../src/lib/stockage';
import { t } from '../../src/i18n';
import { ligne, type Appel, type Entite, type Jeu, type EntreeDeLAccueil } from '../../src/hote/elements';
import { ajusterLaScene } from '../kit/ecran';
import { decorPose, poserLEcran, poserLesCouches } from '../kit/pose';
import { brancherLesElements, type DessinsDeLHote, type GesteDePage } from '../kit/elements';
import type { DepartDeLaCompagnie, TenueDeLaCompagnie } from '../kit/compagnie';
import type { TenueDuCompendium } from '../kit/compendium';
import { annoncesDuService, offresDe } from '../kit/carnet';
import { monterLeGabarit, type EcranMonte } from '../kit/gabarits';
import { bulle, esc, plaque } from '../kit/kit';
import type { PagesDuLieu, VoletDuLieu } from '../kit/lieuOuvert';
import { sceau } from '../kit/marques';
import { decorDuCabinet } from '../kit/decorDuCabinet';
import { decorDuMarche } from '../kit/decorDuMarche';
import { decorDeLaBataille } from '../kit/bataille';
import { decorDeLaSalle } from '../kit/decorDeLaSalle';
import type { TenueDeLaNuit } from '../kit/nuit';
import type { CadrageDeLaCarte, TenueDeLaCarte } from '../kit/carteDuMonde';
import { PAYSAGE_DU_SOIR, type RepitEnVue } from '../kit/decision';
import { tracerLaFrise } from '../kit/etapes';
import { OUVRIR_LE_MENU, rondDuMenu } from '../kit/ouverture';
import { deALancer } from '../kit/pieces';
import { etiquette, glose, nom } from '../kit/textes';
import { carteFigee, VUE_D_ENSEMBLE, type MondeAMontrer } from './carte';
import { combatOuvert, fermerLeCombat } from './ecranDeCombat';
import { installerLaPage } from './page';
import {
  clicAuxOptions,
  menuDeLaPage,
  poserLeMenu,
  poserLesOptions,
  repriseDuMenu,
  type Menu,
  type OptionsTenues,
} from './pause';
import { ouvrirLaPauseDeScene, type PageDeLaPause } from './pauseDeScene';

type ZonesDuPanneau = ZonesDeLEcran & Partial<ZonesDeLaSuite>;

/** La vue des sauvegardes du jeu `jeu` sur `stockage`, la partie `etat` ouverte (`null` : depuis l'accueil, sans partie) :
 *  ses emplacements, et l'instant de la partie à son cartouche. */
export const vueDesSauvegardes = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, etat: (Parameters<typeof zonesDeLaPartie>[0] & NonNullable<Parameters<typeof zonesDesSauvegardes>[2]>) | null) =>
  ({ type: 'sauvegardes' as const, zones: { ...zonesDesSauvegardes(stockage, jeu, etat), 'partie.menu': etat ? zonesDeLaPartie(etat, null, [])['partie.menu'] : [] } });

/** La vue de l'accueil du jeu `jeu` sur `stockage`, à son titre `titre` : l'écran titre, « Continuer » sur sa sauvegarde
 *  la plus récente, les entrées que la page sert (« Jouer », les sauvegardes de la partie) et les options, que la page
 *  ouvre elle-même, celles d'un jeu qui se joue `enScene`. */
export const vueDeLAccueil = (stockage: Stockage | null, jeu: JeuQuiRelitSesSauvegardes, titre: TitreDuJeu, entrees: readonly EntreeDeLAccueil[] = ['jouer'], enScene = false) => ({
  type: 'accueil' as const, menu: menuDeLaPage(stockage, jeu, null, () => false, [], enScene ? null : undefined),
  zones: {
    ...zonesDeLEcranTitre(stockage, jeu, titre),
    ...zonesDeLAccueil(stockage, jeu, entrees),
    'partie.gestes': zonesDuMenuDeLaPartie()['partie.gestes'].filter((b) => 'sauvegardes' in b.jeu),
  },
});

/** La consigne du moment : l'objectif, et ce qui y mène. */
interface Consigne { objectif: string; aide: string }

type Vue = { refus: string | null; menu?: Menu } & (
  | { type: 'repos' }
  | { type: 'recit'; zones: Parameters<typeof monterLeGabarit<'recit'>>[1]; surLaCarte?: true }
  | { type: 'recitDeScene'; recit: RecitEnScene }
  | { type: 'accueil'; zones: Parameters<typeof monterLeGabarit<'accueil'>>[1] }
  | { type: 'gestion'; zones: ZonesDeLEcran; depart: DepartDeLaCompagnie }
  | ({ type: 'fondation'; decor: readonly string[]; pressee?: string; geste?: GesteDePage; retour: GesteDePage; zones: Parameters<typeof monterLeGabarit<'faction'>>[1] & Parameters<typeof monterLeGabarit<'fondation'>>[1]; gabarit: 'faction' | 'fondation' })
  | { type: 'salon'; zones: Parameters<typeof monterLeGabarit<'salon'>>[1]; aide: string }
  | { type: 'table'; decor: readonly string[]; retour: GesteDePage; zones: Parameters<typeof monterLeGabarit<'table'>>[1] }
  | { type: 'sauvegardes'; zones: ZonesDesSauvegardes & Pick<ZonesDeLEcran, 'partie.menu'>; confirmation: string }
  | { type: 'lieu'; zones: ZonesDuPanneau; consigne?: Consigne; sortie?: PagesDuLieu['sortie']; avis?: string; colonie?: import('../../src/hote/domaines').DomaineEnVue }
  | { type: 'panneau'; disposition?: string; scene?: { rencontre: RencontreEnScene | null }; garde?: true; monde: MondeAMontrer | null; surLaCarte?: true; auCarnet?: () => void; quitterLeLieu?: () => void; rolesDeRoute?: string; auLieu?: Omit<PagesDuLieu, 'volet'>; commerce?: (tenue: TenueAuCommerce) => Partial<ZonesDeLEcran> | null; pagesDuLieu?: Record<PageDuLieu, (tenue: TenueAuCommerce) => Partial<ZonesDeLEcran> | null>; duJet?: Partial<ZonesDeLEcran> | null; zones: ZonesDuPanneau; etape?: Consigne & { fond?: import('../../src/hote/domaines').DomaineEnVue } }
);

/** Les pages que l'écran d'un lieu ouvre, la plaque qui y mène et leur décor. */
export const PLAQUES_DU_LIEU = { tenir: 'ecran.lieuTenu.tenir', gouverner: 'ecran.gouverner.gouverner', garder: 'ecran.prisonniers.prisonniers' } as const;
export type PageDuLieu = keyof typeof PLAQUES_DU_LIEU;
const DECORS_DU_LIEU: Record<PageDuLieu, (d: DessinsDeLHote) => string> = { tenir: decorDeLaBataille, gouverner: () => decorDeLaSalle([], 4), garder: decorDeLaBataille };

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

/** Une seule installation des gestes et des survols pour toutes les vues de la page, dont les écoutes finissent avec `vie`. */
export function monterLaGestion(racine: HTMLElement, dessins: DessinsDeLHote, vie: AbortSignal, poserLaVue = installerLaPage()) {
  // `pause` : le menu de la partie, posé sur la vue qu'il voile : le rond du coin l'ouvre, « Reprendre », son rond et Échap
  // le referment, comme tout geste qui s'y joue.
  const { vue, pause, combat } = poserLesCouches(racine, { vue: { classes: 'vue' }, pause: { classes: 'pause', cachee: true }, combat: { classes: 'combat', cachee: true } });
  let menu: Menu | undefined;
  // Les options, que le menu ouvre sur la vue et que leur croix referme.
  let options: OptionsTenues | undefined;
  let montree: Vue | undefined;
  // La pause d'un jeu en scène, et ce qu'un réglage y joue.
  let enScene: ReturnType<typeof ouvrirLaPauseDeScene> | undefined;
  let reglerEnScene: (reglage: Appel) => void = () => undefined;
  /** Pose la pause d'un jeu en scène à sa page `page`, ou, `null`, la retire. */
  const poserLaPauseDeScene = (page: PageDeLaPause | null): void => {
    enScene?.clore();
    enScene = undefined;
    pause.hidden = !page;
    if (page) enScene = ouvrirLaPauseDeScene(pause, page, { menu: () => menu!.enScene!, dessins, regler: (r) => reglerEnScene(r), fermer: () => poserLaPauseDeScene(null) });
  };
  const poserLaPause = (ouverte: boolean): void => {
    if (enScene || (ouverte && menu?.enScene)) return poserLaPauseDeScene(ouverte && menu?.enScene ? 'menu' : null);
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
    if (ev.key !== 'Escape' || !racine.isConnected) return;
    if (combatOuvert()) return fermerLeCombat();
    if (!pause.hidden) return void (ev.preventDefault(), poserLaPause(false));
    if (!(ev.target as Element).closest('input, textarea, select')) {
      const visible = (motif: string) => [...racine.querySelectorAll<HTMLElement>(motif)].find((b) => !b.closest('[hidden]'));
      const fermer = visible('[data-a="fermer-panneau"], [data-piece="fermer"]') ?? visible('[data-geste="scene"]');
      if (!fermer) return;
      ev.preventDefault();
      fermer.click();
    }
  }, { signal: vie });

  // Le commerce montré : ce que la page en tient (`TenueAuCommerce`, le rayon ou le porteur ouvert à l'échoppe compris), l'étal
  // dont un jet décide, les gestes à retenir avant de les jouer, et ce que le prochain dessin amène en vue sur une colonne.
  let negoce: { vue: Extract<Vue, { type: 'panneau' }>; auQuai: boolean; tenue: TenueAuCommerce; etal?: ZonesDuPanneau; aRetenir: ReadonlySet<string>; montrer?: string } | undefined;
  // Le lieu dont on commande les hommes, que sa plaque ouvre sur l'écran du lieu et que son retour ferme. MyEdO/game#7672
  // La page du lieu ouverte, et ce qu'on y tient : elle se retrouve telle quelle après un jet.
  let pageDuLieu: { nom: PageDuLieu; tenue: TenueAuCommerce } | undefined;
  let escale: Extract<Vue, { type: 'panneau' }> | undefined;
  let postes = false;
  let marin = '';
  let station = false;
  // La disposition du dernier trajet, bord, nuit ou bataille dessiné, dont l'écran garde son défilement.
  let trajetMontre = '';
  // Le décor du dernier lieu dessiné, que garde un Test ou un choix qui s'y ouvre.
  let decorDuLieu: (() => string) | undefined;
  const retenirLeDecor = (): void => { [decorDuLieu, repit] = [decorPose(vue), undefined]; };
  // La Scène de la bataille de masse dont on règle les postes, ou son facteur à choisir.
  let scene = '';
  // La carte du monde ouverte : sa vue, ce que l'on y a choisi.
  let surLeMonde: { vue: Extract<Vue, { type: 'panneau' }>; tenue: Pick<TenueDeLaCarte, 'choisi' | 'moyen' | 'classe'> } | undefined;
  // La table de jeu ouverte à la taverne et celui qui y joue.
  let tableDeJeu: TenueDeLaNuit = {};
  let selection: { membre?: string; service?: string } = {};
  // Ce que la compagnie à composer tient ouvert.
  let salle: TenueDeLaCompagnie = {};
  // L'interlude montré, que la fenêtre d'un jet ou d'une décision garde derrière elle.
  let repit: RepitEnVue | undefined;
  // Le soin demandé à l'infirmerie, que son jet attend.
  let soinAuJet = false;
  // La fiche montrée, l'id de son porteur, la section pressée, que le clic de son onglet change, si une chose y est ouverte,
  // laquelle, et l'élément que tient pressé le dossier qu'elle montre.
  let fiche: { vue: Vue; porteur: string; pressee: string; ouverte: string | undefined; presseeAuDossier: string } | undefined;
  // Ce qui joue un geste de la page, branché par `brancher`.
  let jouer: ((jeu: Jeu) => void) | undefined;
  // Le parcours montré, son étape ouverte et l'élément pressé, que le clic d'un élément qui se presse change.
  let parcours: { vue: Vue; etape: string; pressee: string; tire: string } | undefined;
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
  vie.addEventListener('abort', () => taille?.disconnect(), { once: true });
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
        if (!carnet.ouvert && escale.auCarnet) return escale.auCarnet();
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
    const auLieu = (ev.target as Element).closest<HTMLElement>('[data-page-du-lieu]')?.dataset.pageDuLieu as PageDuLieu | undefined;
    if (montree && auLieu) {
      pageDuLieu = { nom: auLieu, tenue: {} };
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
    // Le dossier d'un bien tient pressé ce qui s'y ouvre (un transfert, une liste de porteurs, le nom en saisie) ; le
    // presser de nouveau le referme.
    const ouvre = fiche && (ev.target as Element).closest<HTMLElement>('[data-zone="fiche.objet"] [data-a="presse"]');
    if (fiche && ouvre) {
      ev.stopPropagation();
      fiche.presseeAuDossier = fiche.presseeAuDossier === ouvre.dataset.id ? '' : ouvre.dataset.id ?? '';
      return afficher(fiche.vue);
    }
    // Le dé se lance à la place du geste qui l'appelle.
    const tire = (ev.target as Element).closest<HTMLElement>('.parcours-par-etapes [data-piece="choix"] [data-element="bouton"][data-jeu]');
    if (tire && parcours && !tire.closest('.de-en-main')) parcours.tire = tire.dataset.id!;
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
    const enSalle = montree?.type === 'gestion' && (ev.target as Element).closest<HTMLElement>('[data-provenance], [data-tour-de-salle], [data-recrue], [data-a="fermer-panneau"]');
    if (montree && enSalle) {
      if (enSalle.dataset.a) return jouer?.({ quitter: true });
      const { provenance, tourDeSalle: tour, recrue } = enSalle.dataset;
      salle = provenance ? { provenance } : tour ? { ...salle, tour: Number(tour), recrue: undefined } : { ...salle, recrue };
      return afficher(montree);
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
      negoce.tenue = service ? auService(tenue, service) : choisi ? { ...tenue, choisi, voie: undefined, recrues: undefined, hommes: undefined } : { ...tenue, voie, hommes: undefined };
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
    // Sur une colonne, le lieu ouvert se dessine sous la ville : la vue y descend.
    if (service && window.innerWidth < 900) vue.querySelector('#lieu')?.scrollIntoView({ block: 'start' });
  });

  /** Dessine la vue `v` ; `suite` suit la pose de son écran, que l'appui en cours peut retarder. */
  const afficher = (v: Vue, suite?: () => void): void => {
    // Le combat ouvert tient l'écran et la main : la vue ne dessine rien sous lui.
    if (combatOuvert()) return vue.replaceChildren();
    taille?.disconnect();
    if (v.type === 'accueil' || v.type === 'gestion' || v.type === 'sauvegardes') [dites, decorDuLieu] = [undefined, undefined];
    else if (v !== montree && v.type === 'panneau' && alEcranDuLieu(v, postes ? 'postesDeBord' : v.disposition ?? '')) {
      const auCarnet = nouvellesDuCarnet(v.zones['carnet.affaires']);
      neuves = dites ? auCarnet.filter((n) => !dites!.has(n.cle)) : [];
      dites = new Set(auCarnet.map((n) => n.cle));
      if (neuves.length) tableau = undefined;
    }
    montree = v;
    if (v.type !== 'panneau' || !v.zones['carnet.titre'].length) carnet.ouvert = false;
    else if (v.auCarnet) carnet.ouvert = true;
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
    if (v.type === 'gestion') selection = {};
    if (v.type !== 'gestion') salle = {};
    if (v.type !== 'panneau' || v.surLaCarte || alEcranDuLieu(v, v.disposition ?? '')) repit = undefined;
    const avis = v.refus ? glose({ texte: esc(v.refus), variante: 'avertissement' }) : '';
    const message = avis ? `<div class="refus" role="alert">${avis}</div>` : '';
    menu = v.menu;
    const auCoin = (): string => (menu ? rondDuMenu(menu.zones, dessins) : '');
    const coin = auCoin();
    if (enScene && menu?.enScene) enScene.rendre();
    else if (!pause.hidden) poserLaPause(true);
    if (!menu) options = undefined;
    if (options && menu) {
      return poserLesOptions(vue, menu, options, dessins, () => {
        taille?.observe(vue.querySelector('.ecran-plein')!);
        poserLaVue(vue, 720);
      });
    }
    // Un écran plein couvre la page : le menu de la partie se pose au coin bas-droit de sa scène, sous le journal s'il y est,
    // sauf à l'écran qui porte le sien (`ronds` vide). La page cale elle-même ses défilements dans `apres`.
    const poser = (ecran: EcranMonte, apres?: () => void, ronds = coin, garder = false): void => poserLEcran(vue, ecran, {
      forcer: true, ...(garder ? {} : { repartir: true }), coin: ronds,
      apres: () => {
        const plein = vue.querySelector('.ecran-plein');
        if (plein) taille?.observe(plein);
        poserLaVue(vue);
        apres?.();
        suite?.();
      },
    });
    const sansRonds = (ecran: EcranMonte, apres?: () => void, garder?: boolean): void => poser(ecran, apres, '', garder);
    if (v.type === 'panneau') {
      const tenue = negoce?.tenue ?? pageDuLieu?.tenue ?? {};
      if (!alEcranDuLieu(v, v.disposition ?? '') && !v.zones['fenetre.titre'].length) pageDuLieu = undefined;
      if (pageDuLieu) pageDuLieu.tenue = tenue;
      const duCommerce = pageDuLieu ? v.pagesDuLieu?.[pageDuLieu.nom](tenue) : v.commerce?.(tenue);
      const auMarche = !!duCommerce?.['commerce.services']?.length, auJet = !!duCommerce?.['fenetre.titre']?.length;
      const etal = v.disposition === 'marchand' ? v.zones : auJet && !auMarche ? negoce?.etal : undefined;
      if (duCommerce || etal) {
        const auQuai = v.disposition === 'port' || (auJet && !!negoce?.auQuai);
        const z = { ...v.zones, 'journal.lignes': [], ...duCommerce }, o = { avis: message, decor: pageDuLieu ? DECORS_DU_LIEU[pageDuLieu.nom](dessins) : decorDuMarche(auQuai) };
        const montrer = auJet ? '[data-piece="fenetre"]' : negoce?.montrer;
        const haut = negoce ? vue.querySelector('.ecran-plein')?.scrollTop ?? 0 : 0;
        // Une liste garde son défilement tant que ce qui l'ouvre ne change pas.
        const listes = () => new Map([...vue.querySelectorAll<HTMLElement>('.fond, [data-defile]')].reverse()
          .map((e) => [e.querySelector('.nom-propre, .titre, .rub, .rubrique')?.textContent ?? '', e] as const));
        const hauts = [...listes()].map(([cle, e]) => [cle, e.scrollTop] as const);
        negoce = { vue: v, auQuai, tenue, etal, aRetenir: auJet ? clesARetenir(v.zones) : new Set() };
        return poser(etal ? monterLeGabarit('echoppe', etal, dessins, { ...o, choisi: tenue.choisi, jet: auJet ? monterLeGabarit('fenetreDeCombat', z, dessins) : '' })
          : monterLeGabarit('commerce', z, dessins, { ...tenue, ...o }), () => {
          retenirLeDecor();
          if (auJet) {
            vue.querySelectorAll<HTMLElement>('.scene-fixe > :not([data-piece="fenetre"])').forEach((el) => { el.inert = true; });
            (vue.querySelector<HTMLElement>('[data-piece="fenetre"] [data-jeu].armee:enabled') ?? vue.querySelector<HTMLElement>('[data-piece="fenetre"] [data-jeu]:enabled'))?.focus();
          }
          const suivantes = listes();
          for (const [cle, y] of hauts) if (y) suivantes.get(cle)?.scrollTo(0, y);
          if (window.innerWidth >= 900) return;
          if (montrer) vue.querySelector(montrer)?.scrollIntoView({ block: 'start' });
          else vue.querySelector('.ecran-plein')!.scrollTop = haut;
        });
      }
    }
    negoce = undefined;
    const zones = v.type === 'panneau' ? v.zones : null;
    const porteur = zones?.['fiche.porteur'][0]?.id;
    const auDossier = !!zones?.['fiche.objet'].some((e) => e.id.startsWith('dossier/'));
    const fichee = fiche;
    fiche = zones && porteur ? { vue: v, porteur, pressee: fiche?.porteur === porteur ? fiche.pressee : '', ouverte: zones['fiche.objet'][0]?.id,
      presseeAuDossier: auDossier && fiche?.porteur === porteur ? fiche.presseeAuDossier : '' } : undefined;
    const etape = zones?.['creation.titre'].flatMap((l) => l.etapes ?? []).find((b) => b.presse)?.id;
    const memeEtape = !!etape && parcours?.etape === etape;
    const desDuParcours = () => [...vue.querySelectorAll('.parcours-par-etapes [data-piece="choix"] .des-tires')];
    const tires = memeEtape ? desDuParcours().map((e) => e.textContent) : null;
    parcours = zones && !fiche && etape ? { vue: v, etape, ...(memeEtape ? { pressee: parcours!.pressee, tire: parcours!.tire } : { pressee: '', tire: '' }) } : undefined;
    const lue = JSON.stringify(zones?.['compendium.fiche']?.[0] ?? null);
    const listee = (zones?.['compendium.liste'] ?? []).flatMap((c) => [c.id, ...c.valeurs.map((b) => b.id)]).join();
    const [relue, memeListe, ouvert] = [codex?.lue === lue, codex?.liste === listee, !!codex];
    codex = zones?.['compendium.familles'] ? { vue: v, tenue: codex?.tenue ?? {}, lue, liste: listee } : undefined;
    if (zones && codex) {
      // La liste garde son défilement tant qu'elle montre les mêmes entrées, le corps de la fiche tant que la même est lue.
      const defiles = () => [...(memeListe ? ['[data-piece="liste-du-compendium"] [data-defile]'] : []), ...(relue ? ['[data-piece="fiche-du-compendium"] .gauche > [data-defile]'] : [])].map((s) => vue.querySelector<HTMLElement>(s));
      const hauts = defiles().map((e) => e?.scrollTop ?? 0);
      return sansRonds(monterLeGabarit('compendium', zones, dessins, codex.tenue), () => {
        defiles().forEach((e, k) => { if (e) e.scrollTop = hauts[k]; });
        // Sur une colonne, ce que le geste vient de changer vient en vue : l'entrée lue, sinon la liste.
        if (ouvert && window.innerWidth < 900 && !(relue && memeListe)) vue.querySelector(`[data-piece="${relue ? 'liste' : 'fiche'}-du-compendium"]`)?.scrollIntoView({ block: 'start' });
      });
    }
    // La fiche et le parcours se ferment à leur croix : du coin, le seul menu, sans les pages de l'hôte.
    if (zones && (fiche || parcours)) {
      const haut = fiche && fichee?.porteur === fiche.porteur ? vue.querySelector('.ecran-plein')?.scrollTop ?? 0 : 0;
      const { ouverte } = fiche ?? {};
      return sansRonds(fiche ? monterLeGabarit('fiche', zones, dessins, { pressee: auDossier ? fiche.presseeAuDossier : fiche.pressee, avis: message, coin: auCoin() })
        : monterLeGabarit('parcours', { ...zones, ...(v.type === 'panneau' && !deALancer(zones['fenetre.corps'], zones['fenetre.gestes']) ? v.duJet : {}) }, dessins, { pressee: parcours!.pressee, tire: parcours!.tire, avis: v.refus ? bulle(`<span class="refus" role="alert">${esc(v.refus)}</span>`) : '', coin: auCoin(), ...(v.type === 'panneau' ? { disposition: v.disposition, garde: v.garde } : {}) }), () => {
        // Sur une colonne, la fiche garde son défilement ; la chose qui vient de s'y ouvrir vient en vue.
        if (fiche && window.innerWidth < 900) {
          vue.querySelector('.ecran-plein')!.scrollTop = haut;
          if (ouverte && ouverte !== fichee?.ouverte) vue.querySelector('.chose-ouverte')?.scrollIntoView({ block: 'nearest' });
        }
        tracerLaFrise(vue);
        // Un dé qui vient de tomber roule à sa place.
        const tombes = tires ? desDuParcours().filter((e, k) => e.textContent && e.textContent !== tires[k]) : [];
        for (const e of tombes) e.classList.add('tombe');
        if (tombes.length) vue.querySelector('[data-piece="choix"]')!.classList.add('de-tombe');
      }, !!parcours && memeEtape);
    }
    if (v.type === 'repos') { vue.replaceChildren(); return; }
    if (v.type === 'accueil') return sansRonds(monterLeGabarit('accueil', v.zones, dessins, { dessus: message }));
    if (v.type === 'salon') return sansRonds(monterLeGabarit('salon', v.zones, dessins, { dessus: message, aideDeLHote: v.aide }));
    if (v.type === 'table') return sansRonds(monterLeGabarit('table', v.zones, dessins, { dessus: message, decor: dessins.paysage(v.decor), retour: v.retour }));
    if (v.type === 'fondation') {
      // Le geste joué au clavier garde sa place : le même bouton, sinon la recrue du même rang.
      const tenu = document.activeElement?.closest<HTMLElement>('[data-id]')?.dataset.id;
      const rangDeRecrue = [...vue.querySelectorAll('.recrue')].indexOf(document.activeElement!);
      return sansRonds(monterLeGabarit(v.gabarit, v.zones, dessins, { dessus: message, decor: dessins.paysage(v.decor), pressee: v.pressee, geste: v.geste, retour: v.retour }), () => {
        const recrues = vue.querySelectorAll<HTMLElement>('.recrue');
        ((tenu && vue.querySelector<HTMLElement>(`[data-id="${CSS.escape(tenu)}"]`)) || recrues[Math.min(rangDeRecrue, recrues.length - 1)])?.focus();
      });
    }
    if (v.type === 'recit') return poser(monterLeGabarit('recit', v.zones, dessins, { dessus: message, decor: v.surLaCarte ? '' : decorDuLieu?.() || dessins.paysage(PAYSAGE_DU_SOIR) }));
    if (v.type === 'recitDeScene') return poser(monterLeGabarit('recitDeScene', { recit: v.recit, refus: v.refus }, dessins));
    if (v.type === 'sauvegardes') return poser(monterLeGabarit('sauvegardes', v.zones, dessins, { avis: message + (v.confirmation ? `<span class="ombre" role="status">${esc(v.confirmation)}</span>` : '') }));
    if (tableau && annonces) return poser(monterLeGabarit('carnet', annonces, dessins, { dessus: message, fermer: true, pressee: tableau.pressee }));
    if (v.type === 'lieu') {
      repit = { zones: v.zones, selection: { ...selection, colonie: v.colonie } };
      return poser(monterLeGabarit('lieu', { ...v.zones, 'journal.lignes': v.zones['journal.lignes'] ?? [] }, dessins, { selection: repit.selection, sortie: v.sortie, avis: (v.avis ?? '') + avis + (v.consigne ? texteDeLaConsigne(v.consigne) : '') }));
    }
    if (v.type === 'panneau') {
      const disposition = v.disposition ?? '';
      const trajet = monterLeGabarit('enRoute', { zones: v.zones, disposition, avis: message, bord: { postes, membre: marin, station }, bataille: { ouverte: scene }, nuit: tableDeJeu, duJet: v.duJet }, dessins);
      if (!trajet) trajetMontre = '';
      else {
        // L'écran et ses couchages gardent leur défilement d'un réglage à l'autre ; ce qui s'y ouvre ou y tombe se lit d'en haut.
        const jets = [...v.zones['fenetre.corps'], ...v.zones['groupe.heros'].flatMap((h) => h.elements)].flatMap((e) => (e.type === 'jet' ? [[e.id, e.resultat]] : []));
        const montre = JSON.stringify([disposition, station, postes, v.zones['fenetre.titre'].map((l) => l.texte), v.zones['fenetre.etape'].map((l) => l.texte), jets]);
        const hauteur = montre === trajetMontre ? vue.querySelector('.ecran-plein')?.scrollTop ?? 0 : 0;
        trajetMontre = montre;
        const couchages = () => vue.querySelector<HTMLElement>('#dortoir [data-defile]');
        const haut = couchages()?.scrollTop ?? 0;
        return poser(trajet, () => {
          retenirLeDecor();
          if (haut) couchages()?.scrollTo(0, haut);
          vue.querySelector('.ecran-plein')!.scrollTop = hauteur;
        });
      }
      const tenues = { ...v.zones, ...v.duJet };
      const devantLaScene = v.scene && tenues['fenetre.titre'].length ? { zones: tenues, rencontre: v.scene.rencontre, refus: v.refus } : null;
      if (v.duJet && devantLaScene) return poser(monterLeGabarit('fenetreDeScene', devantLaScene, dessins));
      if (carnet.ouvert) return poser(monterLeGabarit('carnet', v.zones, dessins, { dessus: message, fermer: true, pressee: carnet.pressee }));
      const ici = v.monde?.lieux.find((l) => l.ici);
      if (disposition === 'carteDuMonde') surLeMonde = { vue: v, tenue: surLeMonde?.tenue ?? {} };
      if (surLeMonde) {
        const { vue: { monde, zones: ouverte }, tenue } = surLeMonde;
        const feuille = (cadrage: CadrageDeLaCarte, tus: ReadonlySet<string>) => (monde ? carteFigee(monde, { ...VUE_D_ENSEMBLE, ...cadrage }, { choisi: tenue.choisi ?? null, tus }) : '');
        // Sur une colonne, la carte garde son défilement d'un geste à l'autre ; ouverte, elle se défile sur le groupe.
        const sousLeDoigt = () => vue.querySelector<HTMLElement>('#monde > .fond');
        const avant = sousLeDoigt();
        const defile = avant && { left: avant.scrollLeft, top: avant.scrollTop };
        return poser(monterLeGabarit('carteDuMonde', ouverte, dessins, { ...tenue, feuille, avis: message, ...(v === surLeMonde.vue ? {} : { fenetre: v.zones }) }), () => {
          const carte = sousLeDoigt(), groupe = carte?.querySelector<HTMLElement>('.lieu-de-la-carte.ici');
          if (carte && defile) carte.scrollTo(defile);
          else if (carte && groupe) carte.scrollTo(groupe.offsetLeft - carte.clientWidth / 2, groupe.offsetTop - carte.clientHeight / 2);
        });
      }
      const surface = v.monde ? carteFigee(v.monde, ici ? { niveau: 1, centre: ici } : VUE_D_ENSEMBLE, { choisi: ici?.id ?? null }) : '';
        const depart = monterLeGabarit('preparatifs', v.zones, dessins, { surface, nom: ici?.nom, avis: message, roles: v.rolesDeRoute });
      if (depart) {
        const defile = () => vue.querySelector<HTMLElement>('.preparer-le-depart .demandes');
        const haut = defile()?.scrollTop ?? 0;
        return poser(depart, () => defile()?.scrollTo(0, haut));
      }
      if (alEcranDuLieu(v, disposition)) {
        const avant = panneauDuLieu;
        panneauDuLieu = JSON.stringify([ici?.id, v.zones['fenetre.titre'][0]?.texte, volet]);
        const defile = () => vue.querySelector<HTMLElement>('.sur-place > .fond');
        const relu = panneauDuLieu === avant;
        const haut = relu ? defile()?.scrollTop ?? 0 : 0, page = relu ? vue.querySelector('.ecran-plein')?.scrollTop ?? 0 : 0;
        return poser(monterLeGabarit('lieuOuvert', { 'journal.lignes': [], ...v.zones }, dessins, {
          surface,
          ...v.auLieu, gestes: (Object.keys(PLAQUES_DU_LIEU) as PageDuLieu[]).map((p) => (v.pagesDuLieu?.[p]({}) ? plaque(t(PLAQUES_DU_LIEU[p]), `data-page-du-lieu="${p}"`) : '')).join('') + (v.auLieu?.gestes ?? ''), nom: ici?.nom, volet, avis: message + noteDuCarnet(neuves, dessins) + (v.etape ? texteDeLaConsigne(v.etape) : '') + (v.auLieu?.avis ?? ''),
        }), () => {
          retenirLeDecor();
          const fond = defile();
          if (fond) fond.scrollTop = haut;
          vue.querySelector('.ecran-plein')!.scrollTop = page;
        });
      }
      const o = { avis: message, decor: dessins.paysage(PAYSAGE_DU_SOIR) };
      const auChapitre = monterLeGabarit('chapitre', v.zones, dessins, o);
      if (auChapitre) return poser(auChapitre);
      const auChevet = !v.etape && monterLeGabarit('soins', v.zones, dessins, { ...o, decor: v.zones['soins.praticien']?.length ? decorDuCabinet() : decorDuLieu?.() || o.decor, auJet: soinAuJet, duJet: v.duJet });
      if (auChevet) return poser(auChevet);
      const derriere = !!repit;
      if (devantLaScene) return poser(monterLeGabarit('fenetreDeScene', devantLaScene, dessins));
      const decision = !v.etape && monterLeGabarit('decision', tenues, dessins, { disposition, avis: v.refus ? esc(v.refus) : '', surLaCarte: v.surLaCarte, decor: decorDuLieu?.(), repit });
      if (decision) {
        return poser(decision, () => {
          if (derriere) vue.querySelectorAll<HTMLElement>('.interlude .scene-fixe > :not(.fenetre-au-role, [data-piece="fenetre"], .avis-de-la-scene)').forEach((el) => { el.inert = true; });
        });
      }
      const z = { 'journal.lignes': [], ...tenues };
      return sansRonds(v.etape ? monterLeGabarit('etape', z, dessins, { etape: v.etape, disposition, dessus: message })
        : monterLeGabarit('panneaux', z, dessins, { disposition, dessus: coin + message }));
    }
    const haut = vue.querySelector('.compagnie-a-composer .ecran-plein')?.scrollTop ?? 0;
    return poser(monterLeGabarit('gestion', { ...v.zones, 'groupe.campagnes': [], 'salon.sieges': [], 'groupe.avis': [...v.zones['groupe.avis'], ...(v.refus ? [ligne('refus', v.refus, 'alerte')] : [])] }, dessins,
      { ...salle, depart: v.depart, salle: true, fermer: true }), () => { vue.querySelector('.ecran-plein')!.scrollTop = haut; });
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
    afficher, combat,
    /** `j` joue un geste de la partie ; `regler`, celui d'une page qui montre un menu de la partie, un geste des
     *  réglages (`jouerUnReglage`) pressé dans les options, que la page ouvre et ferme elle-même. */
    brancher: (j: (jeu: Jeu) => void, regler: (reglage: Appel) => void = j) => {
      reglerEnScene = regler;
      // Ce qui se prépare à quai et la valeur à retenir d'un choix restent à la page ; ce qui se joue les solde.
      const auCommerce = (n: NonNullable<typeof negoce>, jeu: Appel): void => {
        if (quitteLeLieuTenu(jeu)) {
          pageDuLieu = undefined;
          return n.vue.quitterLeLieu ? n.vue.quitterLeLieu() : afficher(n.vue);
        }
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
          if (menu?.enScene) return poserLaPauseDeScene(jeu.reglages ? 'options' : null);
          options = jeu.reglages ? { rangs: [0] } : undefined;
          if (montree) afficher(montree);
        } else if (options && 'type' in jeu) regler(jeu);
        else if (negoce && 'type' in jeu) auCommerce(negoce, jeu);
        else {
          // Le geste joué, la salle vise la première recrue encore libre.
          salle = { ...salle, recrue: undefined };
          j(jeu);
        }
      };
      brancherLesElements(racine, jouer);
    },
  };
}
