/** Les gestes que la page de gestion joue elle-même : ce qu'elle ouvre, presse ou choisit sans la partie. */
import type { Jeu } from '../../../src/hote/elements';
import { combatOuvert } from '../ecranDeCombat';
import { clicAuxOptions } from '../pause';
import { surUneColonne } from './cadre';
import { jouerAuCommerce, tenueAuClic } from './commerce';
import { afficher } from './dessin';
import { poserLaPauseDeScene, type Gestion } from './tenue';
import type { PageDuLieu } from './vue';

/** Un geste de la page sur l'élément `cible` ; vrai quand le clic est à lui. */
type Geste = (g: Gestion, cible: Element, ev: Event) => boolean;

const pres = (cible: Element, motif: string): HTMLElement | null => cible.closest<HTMLElement>(motif);

/** L'Ambition choisie s'ouvre à la vue que rend son geste. */
const choisirUneAmbition: Geste = (g, cible) => {
  const choisie = g.carnet.ouvert && cible.closest('[data-id="choisir"]')?.closest<HTMLElement>('[data-id^="ambition/"]');
  if (choisie) g.carnet.pressee = choisie.dataset.id ?? '';
  return false;
};

const auCarnet: Geste = (g, cible, ev) => {
  const presse = pres(cible, g.carnet.ouvert ? '[data-a="fermer-panneau"], [data-a="presse"]' : '[data-a="carnet"]');
  if (!g.escale || !presse) return false;
  ev.stopPropagation();
  const { a, id } = presse.dataset;
  if (a === 'presse') g.carnet.pressee = id ?? '';
  else {
    g.carnet.ouvert = a === 'carnet';
    if (id) g.carnet.pressee = id;
    if (!g.carnet.ouvert && g.escale.auCarnet) return g.escale.auCarnet(), true;
  }
  afficher(g, g.escale);
  return true;
};

const auTableau: Geste = (g, cible, ev) => {
  const presse = pres(cible, g.tableau ? '[data-a="fermer-panneau"], [data-a="presse"]' : '[data-tableau]');
  if (!g.montree || !presse) return false;
  ev.stopPropagation();
  if (!g.tableau) g.tableau = { service: presse.dataset.tableau ?? '', pressee: presse.dataset.annonce ?? '' };
  else if (presse.dataset.a === 'presse') g.tableau.pressee = presse.dataset.id ?? '';
  else g.tableau = undefined;
  afficher(g, g.montree);
  return true;
};

const auLieu: Geste = (g, cible) => {
  const page = pres(cible, '[data-page-du-lieu]')?.dataset.pageDuLieu as PageDuLieu | undefined;
  const volet = pres(cible, '[data-volet]')?.dataset.volet as Gestion['volet'] | undefined;
  if (!g.montree || !(page || volet)) return false;
  if (page) g.pageDuLieu = { nom: page, tenue: {} };
  else if (volet) g.volet = g.volet === volet ? 'surPlace' : volet;
  afficher(g, g.montree);
  return true;
};

const aLaFiche: Geste = (g, cible, ev) => {
  const section = pres(cible, '[data-piece="sections-du-heros"] [data-a="onglet"]');
  if (!section || !g.fiche) return false;
  ev.stopPropagation();
  g.fiche.pressee = section.dataset.k ?? '';
  // Le volet suit l'onglet : la chose ouverte se referme, et sa vue redessine la fiche.
  if (g.fiche.ouverte && g.jouer) g.jouer({ fiche: { porteur: g.fiche.porteur } });
  else afficher(g, g.fiche.vue);
  return true;
};

const auCompendium: Geste = (g, cible, ev) => {
  if (!g.codex) return false;
  const local = pres(cible, '[data-piece$="-du-compendium"] :is([data-a="index"], [data-a="renvois"], [data-a="facettes"], [data-a="lettre"])');
  if (!local) {
    // Une catégorie choisie à l'Index le referme ; son geste se joue ensuite, et sa vue le redessine.
    if (pres(cible, '[data-piece="index-du-compendium"] .categories [data-jeu]')) g.codex.tenue.index = false;
    return false;
  }
  ev.stopPropagation();
  const { a, k = '' } = local.dataset;
  const { tenue } = g.codex;
  if (a === 'lettre') g.vue.querySelector(`[data-piece="liste-du-compendium"] [data-initiale="${CSS.escape(k)}"]`)?.scrollIntoView({ block: 'start' });
  else {
    if (a === 'index') tenue.index = !tenue.index;
    if (a === 'renvois') tenue.onglet = k;
    if (a === 'facettes') tenue.deplie = tenue.deplie === k ? '' : k;
    afficher(g, g.codex.vue);
  }
  return true;
};

/** Le dossier d'un bien tient pressé ce qui s'y ouvre (un transfert, une liste de porteurs, le nom en saisie) ; le presser
 *  de nouveau le referme. */
const auDossier: Geste = (g, cible, ev) => {
  const ouvre = pres(cible, '[data-zone="fiche.objet"] [data-a="presse"]');
  if (!g.fiche || !ouvre) return false;
  ev.stopPropagation();
  g.fiche.presseeAuDossier = g.fiche.presseeAuDossier === ouvre.dataset.id ? '' : ouvre.dataset.id ?? '';
  afficher(g, g.fiche.vue);
  return true;
};

const auParcours: Geste = (g, cible) => {
  if (!g.parcours) return false;
  // Le dé se lance à la place du geste qui l'appelle.
  const tire = pres(cible, '.parcours-par-etapes [data-piece="choix"] [data-element="bouton"][data-jeu]');
  if (tire && !tire.closest('.de-en-main')) g.parcours.tire = tire.dataset.id!;
  // Choisir une option montre son détail : son geste se joue ensuite, et sa vue redessine le parcours.
  const option = pres(cible, '.parcours-par-etapes [data-ouvre]');
  if (option) g.parcours.pressee = option.dataset.ouvre!;
  const presse = pres(cible, '.parcours-par-etapes [data-a="presse"]');
  if (!presse) return false;
  g.parcours.pressee = presse.dataset.id ?? '';
  // Un geste pressé dans l'élément se joue ensuite, et sa vue le redessine.
  if (!cible.closest('[data-jeu]')) afficher(g, g.parcours.vue);
  return true;
};

const aBord: Geste = (g, cible) => {
  const presse = pres(cible, '[data-bord], [data-bord-heros], #bord [data-a="onglet"]');
  if (!presse || !g.escale || presse.matches(':disabled')) return false;
  const { bord, bordHeros, a, k } = presse.dataset;
  if (bord) g.bord.postes = bord === 'postes';
  if (bordHeros) g.bord.membre = bordHeros;
  g.bord.station = a === 'onglet' ? k === 'onglet-2' : g.bord.station && !bord;
  afficher(g, g.escale);
  return true;
};

const aLaBataille: Geste = (g, cible) => {
  const scene = pres(cible, '[data-bataille]')?.dataset.bataille;
  if (scene === undefined || !g.escale) return false;
  g.scene = g.scene === scene ? '' : scene;
  afficher(g, g.escale);
  if (g.scene) g.vue.querySelector('[data-piece="fenetre"]')?.scrollIntoView({ block: 'nearest' });
  return true;
};

const aLaTableDeJeu: Geste = (g, cible) => {
  const presse = pres(cible, '[data-nuit-table], [data-nuit-joueur]');
  if (!presse || !g.escale) return false;
  const { nuitTable: table, nuitJoueur: joueur } = presse.dataset;
  g.tableDeJeu = table ? { table } : { ...g.tableDeJeu, joueur };
  afficher(g, g.escale);
  return true;
};

const enSalle: Geste = (g, cible) => {
  const presse = g.montree?.type === 'gestion' && pres(cible, '[data-provenance], [data-tour-de-salle], [data-recrue], [data-a="fermer-panneau"]');
  if (!g.montree || !presse) return false;
  const { a, provenance, tourDeSalle: tour, recrue } = presse.dataset;
  if (a) return g.jouer?.({ quitter: true }), true;
  g.salle = provenance ? { provenance } : tour ? { ...g.salle, tour: Number(tour), recrue: undefined } : { ...g.salle, recrue };
  afficher(g, g.montree);
  return true;
};

const surLaCarte: Geste = (g, cible) => {
  const presse = pres(cible, '.carte-ouverte :is([data-carte-lieu], [data-lieu], [data-carte-moyen])');
  if (!g.surLeMonde || !presse || presse.matches('[data-jeu]') || !g.montree) return false;
  const { carteLieu = presse.dataset.lieu, carteMoyen: moyen, carteClasse: classe } = presse.dataset;
  const { tenue, vue } = g.surLeMonde;
  g.surLeMonde.tenue = moyen ? { ...tenue, moyen, classe } : { choisi: vue.monde?.lieux.find((l) => l.id === carteLieu)?.sortie?.lieu ?? carteLieu };
  afficher(g, g.montree);
  return true;
};

const auCommerce: Geste = (g, cible) => {
  if (!g.negoce) return false;
  const presse = pres(cible, '[data-commerce-service], [data-commerce-choisi], [data-commerce-voie]');
  if (!presse || presse.closest('[inert]')) return true;
  g.negoce.tenue = tenueAuClic(g.negoce.tenue, presse.dataset);
  g.negoce.montrer = presse.dataset.commerceService ? '[data-piece="hotes"]' : '[data-piece="page"], .compte';
  // Le geste que la même pièce porte se joue ensuite, et sa vue redessine la page.
  if (!cible.closest('[data-jeu]')) afficher(g, g.negoce.vue);
  return true;
};

const aLaColonie: Geste = (g, cible) => {
  const presse = pres(cible, '[data-membre-du-lieu], [data-service]');
  if (!presse || !g.montree) return false;
  const { membreDuLieu, service } = presse.dataset;
  if (membreDuLieu) g.selection.membre = membreDuLieu;
  if (service) g.selection.service = service;
  afficher(g, g.montree);
  // Sur une colonne, le lieu ouvert se dessine sous la ville : la vue y descend.
  if (service && surUneColonne()) g.vue.querySelector('#lieu')?.scrollIntoView({ block: 'start' });
  return true;
};

/** Les gestes de la page, le premier à qui le clic revient. */
const GESTES: readonly Geste[] = [
  choisirUneAmbition, auCarnet, auTableau, auLieu, aLaFiche, auCompendium, auDossier, auParcours, aBord, aLaBataille,
  aLaTableDeJeu, enSalle, surLaCarte, auCommerce, aLaColonie,
];

export const cliquerSurLaVue = (g: Gestion, ev: Event): void => {
  if (!combatOuvert()) GESTES.some((geste) => geste(g, ev.target as Element, ev));
};

/** Dans les options, un signet ouvre son domaine, un rond du pied tourne la page. */
export function cliquerAuxOptions(g: Gestion, ev: MouseEvent): void {
  if (!g.options || !g.montree || combatOuvert()) return;
  const suite = clicAuxOptions(g.options, ev);
  if (!suite) return;
  g.options = suite;
  afficher(g, g.montree);
}

/** Joue un geste pressé dans la page : aux options et au commerce ce qui leur revient, le reste à la partie par `jouer`. */
export function jouerSurLaPage(g: Gestion, jeu: Jeu, jouer: (jeu: Jeu) => void): void {
  const { negoce } = g;
  if ('reglages' in jeu) {
    if (g.menu?.enScene) return poserLaPauseDeScene(g, jeu.reglages ? 'options' : null);
    g.options = jeu.reglages ? { rangs: [0] } : undefined;
    if (g.montree) afficher(g, g.montree);
  } else if (g.options && 'type' in jeu) g.regler(jeu);
  else if (negoce && 'type' in jeu) jouerAuCommerce(g, negoce, jeu, jouer, () => afficher(g, negoce.vue));
  else {
    // Le geste joué, la salle vise la première recrue encore libre.
    g.salle = { ...g.salle, recrue: undefined };
    jouer(jeu);
  }
}
