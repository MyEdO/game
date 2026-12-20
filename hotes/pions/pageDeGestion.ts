/** La page de gestion d'une compagnie, son panneau, ses onglets et la place du combat. MyEdO/game#5236 */
import { t } from '../../src/i18n';
import type { ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Choix, Jeu } from '../../src/hote/elements';
import { ajusterLaScene } from '../kit/ecran';
import { bouton, brancherLesElements, dessinerLesElements, gesteDuBouton, rangDeLEntite, type DessinsDeLHote, type GesteDePage } from '../kit/elements';
import type { TenueDuCompendium } from '../kit/compendium';
import { monterLeGabarit } from '../kit/gabarits';
import { bulle, cadre, coins, esc, onglets } from '../kit/kit';
import { commerce, lieuDeCommerce, suiteDuCommerce, repriseDuMarche, type Commerce } from '../kit/commerce';
import { halteDeNuit } from '../kit/nuit';
import { routeDeVoyage } from '../kit/route';
import { bordDuNavire } from '../kit/bord';
import { etapeDuComptoir } from '../kit/comptoir';
import { tracerLaFrise } from '../kit/etapes';
import { segments } from '../kit/saisies';
import { menuDePartie } from '../kit/menuDePartie';
import { glose, rubrique } from '../kit/textes';
import { ecranDeLaBande, type BandeAMontrer } from './bande';
import { dessinerLaCadence } from './cadence';
import { combatOuvert } from './ecranDeCombat';
import { dessinerLesZones } from './elements';
import { installerLaPage } from './page';

type ZonesDuPanneau = Parameters<typeof dessinerLesZones>[0];

type Vue = { refus: string | null } & (
  | { type: 'repos' }
  | { type: 'gestion'; menu?: Bouton; aide?: string; titre: string; zones: ZonesDeLEcran; geste: GesteDePage; raccourcis: GesteDePage[] }
  | { type: 'sauvegardes'; zones: ZonesDesSauvegardes; confirmation: string }
  | { type: 'lieu'; menu?: Bouton; options?: string; zones: ZonesDuPanneau; consigne?: { objectif: string; aide: string }; retour?: string; colonie?: import('../../src/hote/domaines').DomaineEnVue }
  | { type: 'panneau'; menu?: Bouton; options?: string; disposition?: string; zones: ZonesDuPanneau; etape?: { fond?: import('../../src/hote/domaines').DomaineEnVue; aide?: string } }
  | {
    type: 'onglets';
    ouvrir: Bouton;
    menu: Bouton;
    bataille: GesteDePage;
    formation: { nom: string; rang: Choix }[];
    gestes: GesteDePage[];
    onglets: [string, string][];
    onglet: string;
    contenu: BandeAMontrer | ZonesDuPanneau;
  }
);

/** Une seule installation des gestes et des survols pour toutes les vues de la page. */
export function monterLaGestion(racine: HTMLElement, dessins: DessinsDeLHote, poserLaVue = installerLaPage()) {
  racine.innerHTML = '<div class="vue"></div><div class="combat" hidden></div>';
  const cadence = document.createElement('div');
  cadence.className = 'cadence';
  const vue = racine.querySelector<HTMLElement>('.vue')!;
  const combat = racine.querySelector<HTMLElement>('.combat')!;

  let lieu: Extract<Vue, { type: 'lieu' }> | undefined;
  let negoce: { type: Commerce; page: Extract<Vue, { type: 'panneau' }>; selection: string } | undefined;
  let escale: Extract<Vue, { type: 'panneau' }> | undefined;
  let postes = false;
  let marin = '';
  let selection: { membre?: string; service?: string } = {};
  // La fiche montrée, l'id de son porteur, la section pressée, que le clic de son onglet change, si une chose y est ouverte,
  // et l'élément que tient pressé le dossier qu'elle montre.
  let fiche: { vue: Vue; porteur: string; pressee: string; ouverte: boolean; presseeAuDossier: string } | undefined;
  // Ce qui joue un geste de la page, branché par `brancher`.
  let jouer: ((jeu: Jeu) => void) | undefined;
  // Le parcours montré, son étape ouverte et l'élément pressé, que le clic d'un élément qui se presse change.
  let parcours: { vue: Vue; etape: string; pressee: string } | undefined;
  // Le carnet d'enquête, que sa pastille ouvre et sa croix ferme, et l'affaire qu'il tient ouverte.
  const carnet = { ouvert: false, pressee: '' };
  // Le Compendium montré, ce que la page en tient (l'Index ouvert, l'onglet de renvois, la facette dépliée) et l'id de l'entrée lue.
  let codex: { vue: Vue; tenue: TenueDuCompendium; lue: string } | undefined;
  const taille = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => ajusterLaScene(720));
  vue.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const auCarnet = escale && (ev.target as Element).closest<HTMLElement>(carnet.ouvert ? '[data-a="fermer-panneau"], [data-a="presse"]' : '[data-a="carnet"]');
    if (escale && auCarnet) {
      ev.stopPropagation();
      if (auCarnet.dataset.a === 'presse') carnet.pressee = auCarnet.dataset.id ?? '';
      else carnet.ouvert = auCarnet.dataset.a === 'carnet';
      return afficher(escale);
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
    const presse = (ev.target as Element).closest<HTMLElement>('.parcours-par-etapes [data-a="presse"]');
    if (presse && parcours) {
      parcours.pressee = presse.dataset.id ?? '';
      // Un geste pressé dans l'élément se joue ensuite, et sa vue le redessine.
      if (!(ev.target as Element).closest('[data-jeu]')) afficher(parcours.vue);
      return;
    }
    const bord = (ev.target as Element).closest<HTMLElement>('[data-bord], [data-bord-heros]');
    if (bord && escale && !bord.matches(':disabled')) {
      if (bord.dataset.bord) postes = bord.dataset.bord === 'postes';
      if (bord.dataset.bordHeros) marin = bord.dataset.bordHeros;
      afficher(escale);
      return;
    }
    if (negoce) {
      // Le clic remonte ensuite à la commande du noyau, qui redessine le nouveau devis.
      const offre = (ev.target as Element).closest('.ouvrir-offre:enabled');
      if (offre && !offre.closest('[inert]')) negoce.selection = 'achat';
      const cible = (ev.target as Element).closest<HTMLElement>('[data-negoce]');
      if (cible && !cible.matches(':disabled') && !cible.closest('[inert]')) {
        negoce.selection = cible.dataset.negoce ?? '';
        afficher(negoce.page);
        const ligne = vue.querySelector<HTMLElement>('.registre-du-port [aria-pressed=true]');
        if (ligne && negoce.selection.startsWith('escale/')) ligne.focus({ preventScroll: true });
        ligne?.scrollIntoView({ block: 'nearest' });
        if (window.innerWidth < 900) {
          const cible = ligne && !negoce.selection.startsWith('escale/') ? '.negociants' : '.compte';
          vue.querySelector(cible)?.scrollIntoView({ block: 'nearest' });
        }
      }
      return;
    }
    if (!lieu) return;
    const cible = (ev.target as Element).closest<HTMLElement>('[data-membre-du-lieu], [data-service]');
    if (!cible) return;
    const { membreDuLieu, service } = cible.dataset;
    if (membreDuLieu) selection.membre = membreDuLieu;
    if (service) selection.service = service;
    afficher(lieu);
  });

  const afficher = (v: Vue): void => {
    taille?.disconnect();
    lieu = v.type === 'lieu' ? v : undefined;
    escale = v.type === 'panneau' ? v : undefined;
    if (escale?.disposition !== 'voyage') postes = false;
    if (!escale) marin = '';
    if (v.type === 'onglets' || v.type === 'gestion') selection = {};
    const avis = v.refus ? glose({ texte: esc(v.refus), variante: 'avertissement' }) : '';
    const message = avis ? `<div class="refus" role="alert">${avis}</div>` : '';
    const coin = 'menu' in v && v.menu ? menuDePartie(bouton(v.menu, dessins) + ('options' in v ? v.options ?? '' : ''), dessins) : '';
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
      const type = commerce(v.disposition);
      const bas = type ? '' : suiteDuCommerce(v.zones, dessins, v.disposition, negoce?.page.zones, negoce?.selection);
      if (type) negoce = { type, page: v, selection: negoce?.type === type ? negoce.selection : '' };
      if (type || bas) {
        vue.innerHTML = negoce ? lieuDeCommerce(negoce.type, negoce.page.zones, dessins, negoce.selection, message, bas)
          : repriseDuMarche(bas);
        if (bas) {
          vue.querySelectorAll<HTMLElement>('.commerce .scene-fixe > :not(.marchandage)').forEach((el) => { el.inert = true; });
          (vue.querySelector<HTMLElement>('.marchandage [data-jeu].armee:enabled') ?? vue.querySelector<HTMLElement>('.marchandage [data-jeu]:enabled'))?.focus();
        }
        return poserLEcranPlein();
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
    const lue = zones?.['compendium.liste']?.[0]?.valeurs.find((b) => b.presse)?.id ?? '';
    const relue = codex?.lue === lue;
    codex = zones?.['compendium.familles'] ? { vue: v, tenue: codex?.tenue ?? {}, lue } : undefined;
    if (zones && codex) {
      // La liste garde son défilement d'une vue à l'autre, le corps de la fiche tant que la même entrée est lue.
      const defiles = () => ['[data-piece="liste-du-compendium"] [data-defile]', ...(relue ? ['[data-piece="fiche-du-compendium"] .gauche > [data-defile]'] : [])].map((s) => vue.querySelector<HTMLElement>(s));
      const hauts = defiles().map((e) => e?.scrollTop ?? 0);
      vue.innerHTML = monterLeGabarit('compendium', zones, dessins, codex.tenue);
      defiles().forEach((e, k) => { if (e) e.scrollTop = hauts[k]; });
      vue.querySelector('[data-piece="liste-du-compendium"] .choisie')?.scrollIntoView({ block: 'nearest' });
      taille?.observe(vue.querySelector('.ecran-plein')!);
      return poserLaVue(vue, 720);
    }
    if (zones && (fiche || parcours)) {
      vue.innerHTML = (fiche ? monterLeGabarit('fiche', zones, dessins, { pressee: auDossier ? fiche.presseeAuDossier : fiche.pressee, avis: message, coin })
        : monterLeGabarit('parcours', zones, dessins, { pressee: parcours!.pressee, avis: v.refus ? bulle(`<span class="refus" role="alert">${esc(v.refus)}</span>`) : '', coin, ...(v.type === 'panneau' && v.disposition ? { disposition: v.disposition } : {}) }));
      taille?.observe(vue.querySelector('.ecran-plein')!);
      poserLaVue(vue, 720);
      return tracerLaFrise(vue);
    }
    if (v.type !== 'onglets') {
      cadence.replaceChildren();
      if (v.type === 'repos') { vue.replaceChildren(); return; }
      if (v.type === 'sauvegardes') {
        const z = v.zones;
        const statut = `<div role="status">${esc(v.confirmation)}</div>`;
        vue.innerHTML = message + cadre(statut + dessinerLesElements(z['sauvegardes.avis'], dessins)
          + z['sauvegardes.emplacements'].map((e) => rangDeLEntite(e, dessins)).join('')
          + dessinerLesElements(z['sauvegardes.gestes'], dessins), { fond: 'parchemin', ruban: esc(t('ecran.partie.sauvegardes')) });
        return poserLaVue(vue);
      }
      if (v.type === 'lieu') {
        const consigne = v.consigne ? glose({ texte: '<strong>' + esc(v.consigne.objectif) + '</strong> · ' + esc(v.consigne.aide) }) : '';
        vue.innerHTML = monterLeGabarit('lieu', { ...v.zones, 'journal.lignes': v.zones['journal.lignes'] ?? [] }, dessins, { selection: { ...selection, colonie: v.colonie }, avis: (v.retour ?? '') + avis + consigne });
        return poserLEcranPlein();
      }
      if (v.type === 'panneau') {
        const disposition = postes ? 'postesDeBord' : v.disposition ?? '';
        const trajet = bordDuNavire(v.zones, dessins, disposition, message, marin)
          || halteDeNuit(v.zones, dessins, v.disposition, message)
          || routeDeVoyage(v.zones, dessins, v.disposition ?? '', message);
        if (trajet) {
          vue.innerHTML = trajet;
          return poserLEcranPlein();
        }
        if (carnet.ouvert && v.zones['carnet.titre'].length) {
          vue.innerHTML = message + monterLeGabarit('carnet', v.zones, dessins, { fermer: true, pressee: carnet.pressee });
          return poserLEcranPlein();
        }
        const panneaux = dessinerLesZones(v.etape ? { ...v.zones, 'groupe.heros': [] } : v.zones, dessins, disposition);
        vue.innerHTML = (v.etape ? '' : coin) + message + (v.etape ? etapeDuComptoir(panneaux, v.zones['groupe.heros'], dessins, v.etape.fond, v.etape.aide) : panneaux);
        return poserLaVue(vue);
      }
      const compagnie = {
        titre: v.titre, raccourci: 'Commencez avec un chef et ses hommes. Vous pourrez modifier la bande avant de partir.',
        aide: v.aide ?? 'Créez votre chef, puis engagez vos hommes de main dans le registre.',
      };
      vue.innerHTML = coin + message
        + monterLeGabarit('gestion', { ...v.zones, 'salon.sieges': [] }, dessins, { compagnie, geste: v.geste, raccourcis: v.raccourcis });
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
      + (z['exploration.gestes'].length ? rubrique({ texte: 'Sur place' }) + dessinerLesElements(z['exploration.gestes'], dessins) : ''),
    { fond: 'parchemin', ruban: 'Halte' });
    const journal = z['journal.lignes']?.length ? cadre(`<div data-zone="journal.lignes">${dessinerLesElements(z['journal.lignes'], dessins)}</div>`,
      { ruban: t('ecran.journal'), fond: 'parchemin' }) : '';
    const plan = `<div class="compagnie">${equipe}<div class="etapes">${combatSuivant}${halte}</div></div>`;
    const menuOuvert = 'showPopover' in vue && vue.querySelector('#menu-de-partie')?.matches(':popover-open');
    vue.innerHTML = coin + navigation + message + panneaux + plan + journal;
    cadence.innerHTML = dessinerLaCadence(dessins);
    vue.querySelector('.choix-de-partie')!.append(cadence);
    if (menuOuvert) vue.querySelector<HTMLElement>('#menu-de-partie')!.showPopover();
    poserLaVue(vue);
  };

  const ecouter = (actions: Record<'onglet' | 'geste' | 'membre', (id: string) => void>) => {
    racine.addEventListener('click', (ev) => {
      if (combatOuvert()) return;
      const cible = ev.target as Element;
      const ong = cible.closest<HTMLElement>('[data-a="onglet"]');
      if (ong) return actions.onglet(ong.dataset.k!);
      const geste = cible.closest<HTMLButtonElement>('[data-geste]');
      if (geste && !geste.disabled) return actions.geste(geste.dataset.geste!);
      const membre = cible.closest<HTMLElement>('.membre[data-id]');
      if (membre) actions.membre(membre.dataset.id!);
    });
  };
  return {
    afficher, combat, cadence, ecouter,
    brancher: (j: (jeu: Jeu) => void) => {
      jouer = j;
      brancherLesElements(racine, j);
    },
  };
}
