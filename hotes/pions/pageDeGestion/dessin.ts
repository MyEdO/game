/** Dessine une vue de la page de gestion, et ce que la page en tient. */
import { ligne } from '../../../src/hote/elements';
import { PAYSAGE_DU_SOIR } from '../../kit/decision';
import { monterLeGabarit } from '../../kit/gabarits';
import { esc } from '../../kit/kit';
import { combatOuvert } from '../combatALEcran';
import { poserLesOptions } from '../pause';
import { cadreDe, defilerLaPage, texteDeLaConsigne, type Cadre } from './cadre';
import { dessinerLeCommerce } from './commerce';
import { dessinerLeCodex, ficheOuParcours } from './fiche';
import { annoncesDe, nouvellesDuCarnet } from './nouvelles';
import { dessinerLePanneau } from './panneau';
import { poserLaPause, type Gestion } from './tenue';
import { alEcranDuLieu, type Panneau, type Vue } from './vue';

/** Tient les nouvelles que le carnet dit à l'écran du lieu de la vue `v`. */
function tenirLesNouvelles(g: Gestion, v: Vue): void {
  if (v.type === 'accueil' || v.type === 'gestion' || v.type === 'sauvegardes') [g.dites, g.decorDuLieu] = [undefined, undefined];
  else if (v !== g.montree && v.type === 'panneau' && alEcranDuLieu(v, g.bord.postes ? 'postesDeBord' : v.disposition ?? '')) {
    const auCarnet = nouvellesDuCarnet(v.zones['carnet.affaires']);
    g.neuves = g.dites ? auCarnet.filter((n) => !g.dites!.has(n.cle)) : [];
    g.dites = new Set(auCarnet.map((n) => n.cle));
    if (g.neuves.length) g.tableau = undefined;
  }
}

/** Oublie ce que la page tient des écrans absents de la disposition de `escale`. */
function tenirLEscale(g: Gestion, escale: Panneau | undefined): void {
  const disposition = escale?.disposition;
  g.escale = escale;
  if (disposition !== 'voyage') g.bord = { ...g.bord, postes: false, station: false };
  if (disposition !== 'jeuxDeTaverne') g.tableDeJeu = {};
  if (disposition !== 'batailleDeMasse') g.scene = '';
  // La carte reste ouverte sous la fenêtre d'un départ qui attend l'aube.
  if (disposition !== 'carteDuMonde' && disposition !== 'depart') g.surLeMonde = undefined;
  if (!escale) g.bord.membre = '';
}

function tenirLaVue(g: Gestion, v: Vue): void {
  tenirLesNouvelles(g, v);
  g.montree = v;
  const panneau = v.type === 'panneau' ? v : undefined;
  if (!panneau?.zones['carnet.titre'].length) g.carnet.ouvert = false;
  else if (panneau.auCarnet) g.carnet.ouvert = true;
  if (!panneau || (panneau.disposition ?? 'ecranDuLieu') !== 'ecranDuLieu') g.volet = 'surPlace';
  if (g.tableau && !(panneau && annoncesDe(panneau.zones, g.tableau.service))) g.tableau = undefined;
  tenirLEscale(g, panneau);
  if (v.type === 'gestion') g.selection = {};
  else g.salle = {};
  if (!panneau || panneau.surLaCarte || alEcranDuLieu(panneau, panneau.disposition ?? '')) g.repit = undefined;
}

/** Met le menu de la partie de la vue `v` ; vrai quand ses options tiennent l'écran. */
function tenirLeMenu(g: Gestion, v: Vue): boolean {
  g.menu = v.menu;
  if (g.enScene && g.menu?.enScene) g.enScene.rendre();
  else if (!g.pause.hidden) poserLaPause(g, true);
  if (!g.menu) g.options = undefined;
  if (!g.options || !g.menu) return false;
  poserLesOptions(g.vue, g.menu, g.options, g.dessins, () => {
    g.taille?.observe(g.vue.querySelector('.ecran-plein')!);
    g.poserLaVue(g.vue, 720);
  });
  return true;
}

function dessinerLaCompagnie(g: Gestion, v: Extract<Vue, { type: 'gestion' }>, c: Cadre): void {
  const haut = g.vue.querySelector('.compagnie-a-composer .ecran-plein')?.scrollTop ?? 0;
  const avis = [...v.zones['groupe.avis'], ...(v.refus ? [ligne('refus', v.refus, 'alerte')] : [])];
  c.poser(monterLeGabarit('gestion', { ...v.zones, 'groupe.campagnes': [], 'salon.sieges': [], 'groupe.avis': avis }, g.dessins,
    { ...g.salle, depart: v.depart, salle: true, fermer: true }), () => defilerLaPage(g, haut));
}

function dessinerLaColonie(g: Gestion, v: Extract<Vue, { type: 'lieu' }>, c: Cadre): void {
  g.repit = { zones: v.zones, selection: { ...g.selection, colonie: v.colonie } };
  const avis = (v.avis ?? '') + c.avis + (v.consigne ? texteDeLaConsigne(v.consigne) : '');
  c.poser(monterLeGabarit('lieu', { ...v.zones, 'journal.lignes': v.zones['journal.lignes'] ?? [] }, g.dessins, { selection: g.repit.selection, sortie: v.sortie, avis }));
}

function dessinerLEcran(g: Gestion, v: Exclude<Vue, { type: 'compendium' }>, c: Cadre): void {
  const { dessins } = g, dessus = c.message, seul = { sansCoin: true } as const;
  switch (v.type) {
    case 'repos': return g.vue.replaceChildren();
    case 'accueil': return c.poser(monterLeGabarit('accueil', v.zones, dessins, { dessus }), undefined, seul);
    case 'salon': return c.poser(monterLeGabarit('salon', v.zones, dessins, { dessus, aideDeLHote: v.aide }), undefined, seul);
    case 'table': return c.poser(monterLeGabarit('table', v.zones, dessins, { dessus, decor: dessins.paysage(v.decor), retour: v.retour }), undefined, seul);
    case 'faction': return c.poser(monterLeGabarit('faction', v.zones, dessins, { dessus, decor: dessins.paysage(v.decor), pressee: v.pressee, retour: v.retour }), undefined, seul);
    case 'recit': return c.poser(monterLeGabarit('recit', v.zones, dessins, { dessus, decor: v.surLaCarte ? '' : g.decorDuLieu?.() || dessins.paysage(PAYSAGE_DU_SOIR) }));
    case 'recitDeScene': return c.poser(monterLeGabarit('recitDeScene', { recit: v.recit, refus: v.refus }, dessins));
    case 'sauvegardes': return c.poser(monterLeGabarit('sauvegardes', v.zones, dessins, { avis: dessus + (v.confirmation ? `<span class="ombre" role="status">${esc(v.confirmation)}</span>` : '') }));
    case 'lieu': return dessinerLaColonie(g, v, c);
    case 'panneau': return dessinerLePanneau(g, v, c);
    case 'gestion': return dessinerLaCompagnie(g, v, c);
  }
}

/** Dessine la vue `v` ; `suite` suit la pose de son écran, que l'appui en cours peut retarder. */
export function afficher(g: Gestion, v: Vue, suite?: () => void): void {
  // Le combat ouvert tient l'écran et la main : la vue ne dessine rien sous lui.
  if (combatOuvert()) return g.vue.replaceChildren();
  g.taille?.disconnect();
  tenirLaVue(g, v);
  if (tenirLeMenu(g, v)) return;
  const c = cadreDe(g, v, suite);
  if (v.type === 'panneau' && dessinerLeCommerce(g, v, c)) return;
  g.negoce = undefined;
  const dessinerLaFeuille = ficheOuParcours(g, v, c);
  if (v.type === 'compendium') return dessinerLeCodex(g, v, v.zones, c);
  if (v.type === 'panneau' && v.zones['compendium.familles']) return dessinerLeCodex(g, v, v.zones, c);
  g.codex = undefined;
  if (dessinerLaFeuille) return dessinerLaFeuille();
  dessinerLEcran(g, v, c);
}
