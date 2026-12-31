/** Les gestes que la page de gestion joue elle-même : ce qu'elle ouvre, presse ou choisit sans la partie. */
import type { Jeu } from '../../../src/hote/elements';
import { combatOuvert } from '../combatALEcran';
import { jouerAuCommerce, tenueAuClic } from './commerce';
import { afficher } from './dessin';
import { poserLaPause, type Gestion } from './tenue';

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
  const volet = pres(cible, '[data-volet]')?.dataset.volet as Gestion['volet'] | undefined;
  if (!g.montree || !volet) return false;
  g.volet = g.volet === volet ? 'surPlace' : volet;
  afficher(g, g.montree);
  return true;
};

const auCompendium: Geste = (g, cible, ev) => {
  if (!g.codex) return false;
  const local = pres(cible, '.gs-compendium :is([data-a="index"], [data-a="renvois"], [data-a="facettes"], [data-a="lettre"])');
  if (!local) {
    // Une catégorie choisie à l'Index le referme ; son geste se joue ensuite, et sa vue le redessine.
    if (pres(cible, '.gs-compendium.a-l-index > .gs-panneau:last-child .gs-ligne')) g.codex.tenue.index = false;
    return false;
  }
  ev.stopPropagation();
  const { a, k = '' } = local.dataset;
  const { tenue } = g.codex;
  if (a === 'lettre') g.vue.querySelector(`.gs-au-sommaire [data-initiale="${CSS.escape(k)}"]`)?.scrollIntoView({ block: 'start' });
  else {
    if (a === 'index') tenue.index = !tenue.index;
    if (a === 'renvois') tenue.onglet = k;
    if (a === 'facettes') tenue.deplie = tenue.deplie === k ? '' : k;
    afficher(g, g.codex.vue);
  }
  return true;
};

const aBord: Geste = (g, cible) => {
  const presse = pres(cible, '[data-bord], [data-bord-membre]');
  if (!presse || !g.escale || presse.matches(':disabled')) return false;
  const { bord, bordMembre } = presse.dataset;
  if (bord) g.bord.postes = bord === 'postes';
  if (bordMembre) g.bord.membre = bordMembre;
  afficher(g, g.escale);
  return true;
};

const aLaBataille: Geste = (g, cible) => {
  const scene = pres(cible, '[data-bataille]')?.dataset.bataille;
  if (scene === undefined || !g.escale) return false;
  g.scene = scene;
  afficher(g, g.escale);
  return true;
};

const aLaTableDeJeu: Geste = (g, cible) => {
  const presse = pres(cible, '[data-table], [data-table-joueur]');
  if (!presse || !g.escale) return false;
  const { table, tableJoueur: joueur } = presse.dataset;
  g.tableDeJeu = table ? { table } : { ...g.tableDeJeu, joueur };
  afficher(g, g.escale);
  return true;
};

const surLaCarte: Geste = (g, cible) => {
  const presse = pres(cible, '.gs-sur-la-carte :is([data-carte-lieu], [data-lieu], [data-carte-moyen])');
  if (!g.surLeMonde || !presse || presse.matches('[data-jeu]') || !g.montree) return false;
  const { carteLieu = presse.dataset.lieu, carteMoyen: moyen, carteClasse: classe } = presse.dataset;
  const { tenue, vue } = g.surLeMonde;
  g.surLeMonde.tenue = moyen ? { ...tenue, moyen, classe } : { choisi: vue.monde?.lieux.find((l) => l.id === carteLieu)?.sortie?.lieu ?? carteLieu };
  afficher(g, g.montree);
  return true;
};

const auComptoir: Geste = (g, cible) => {
  const presse = pres(cible, '[data-regard]')?.dataset.regard;
  if (!presse || !g.montree) return false;
  g.regard = { ...g.regard, ...(JSON.parse(presse) as Partial<Gestion['regard']>) };
  afficher(g, g.montree);
  return true;
};

const auCommerce: Geste = (g, cible) => {
  if (!g.negoce) return false;
  const presse = pres(cible, '[data-commerce-service], [data-commerce-choisi], [data-commerce-voie]');
  if (!presse) return true;
  g.negoce.tenue = tenueAuClic(g.negoce.tenue, presse.dataset);
  // Le geste que la même pièce porte se joue ensuite, et sa vue redessine la page.
  if (!cible.closest('[data-jeu]')) afficher(g, g.negoce.vue);
  return true;
};

/** Les gestes de la page, le premier à qui le clic revient. */
const GESTES: readonly Geste[] = [
  choisirUneAmbition, auCarnet, auTableau, auLieu, auCompendium, aBord, aLaBataille,
  aLaTableDeJeu, surLaCarte, auComptoir, auCommerce,
];

export const cliquerSurLaVue = (g: Gestion, ev: Event): void => {
  if (!combatOuvert()) GESTES.some((geste) => geste(g, ev.target as Element, ev));
};

/** Joue un geste pressé dans la page : les options au menu, au commerce ce qui lui revient, le reste à la partie par `jouer`. */
export function jouerSurLaPage(g: Gestion, jeu: Jeu, jouer: (jeu: Jeu) => void): void {
  const { negoce } = g;
  if ('reglages' in jeu) poserLaPause(g, jeu.reglages ? 'options' : null);
  else if (negoce && 'type' in jeu) jouerAuCommerce(negoce, jeu, jouer, () => afficher(g, negoce.vue));
  else jouer(jeu);
}
