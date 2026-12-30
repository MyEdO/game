/** Les gestes de la carte du monde : glisser, rapprocher, choisir, consulter un registre. */
import { pointDeLaCompagnie } from '../../../src/hote/formesDeLaProjection';
import { ajusterLaScene } from '../../kit/ecran';
import { cliquerAuClavier, lieuDesigne } from '../../kit/elements';
import { reconnaitreLesGestes } from '../../kit/gestes';
import { viewBoxDeLaVue } from '../carte';
import { filtrer, panneauAGauche, poserLeHud, viserLeRegistre } from './hud';
import type { CarteOuverte, Choix } from './modele';
import { boite } from './panneaux';
import {
  boiteDeLaCarte, centrer, ecranDe, echelleDuFond, fixer, montrer, montrerALImage, poserLaCarte, sousLaMiniCarte, sousLePointeur, zoomer,
} from './vue';

/** Le pas d'une flèche du clavier, en part de la fenêtre montrée. */
const PAS_DU_CLAVIER = 0.12;
/** Chaque flèche du clavier et le sens où elle déplace la fenêtre. */
const FLECHES: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Le point du plan, en fractions, du choix du joueur. */
const pointDuChoix = (s: CarteOuverte): { x: number; y: number } | null => {
  if (!s.choix || 'panneau' in s.choix) return null;
  const { monde } = s.m, { choix } = s;
  if ('compagnie' in choix) return pointDeLaCompagnie(monde, monde.compagnies.find((c) => c.id === choix.compagnie)!);
  const { x, y } = monde.lieux.find((l) => l.id === choix.lieu)!;
  return { x, y };
};

/** Choisit `c` : les lieux, leurs pions et le panneau se redessinent ; `centre` : la vue le rejoint. */
export const choisir = (s: CarteOuverte, c: Choix, centre = false) => {
  s.choix = c;
  poserLaCarte(s);
  poserLeHud(s);
  const p = centre ? pointDuChoix(s) : null;
  if (p) centrer(s, p);
};

/** Ouvre ou referme le panneau du rond `id`, celui de gauche à sa place. */
function basculerLePanneau(s: CarteOuverte, id: string): void {
  if (id !== panneauAGauche(s)?.id) return choisir(s, s.choix && 'panneau' in s.choix && s.choix.panneau === id ? null : { panneau: id });
  s.gauche.ouvert = !s.gauche.ouvert;
  poserLeHud(s);
}

/** Joue un clic `cible` dans un registre : ouvrir celui d'un lieu, y consulter une fiche, ou revenir à sa liste ; faux s'il est ailleurs. */
function consulter(s: CarteOuverte, cible: Element): boolean {
  const donnees = cible.closest<HTMLElement>('[data-domaine]')?.dataset;
  if (donnees?.ouvrirRegistre) {
    choisir(s, { panneau: donnees.ouvrirRegistre, fiche: { lieu: donnees.domaine! } });
    return true;
  }
  const fiche = donnees && { lieu: donnees.domaine!, etablissement: donnees.etablissement };
  const aGauche = panneauAGauche(s)?.id;
  if (fiche && cible.closest('.panneau-a-gauche')) choisir(s, { panneau: aGauche!, fiche });
  else {
    if (!s.choix || !('panneau' in s.choix) || !(fiche || cible.closest('[data-registre]'))) return false;
    if (!fiche && s.choix.panneau === aGauche) {
      s.gauche.ouvert = true;
      choisir(s, null);
      s.hud.querySelector<HTMLElement>('.panneau-a-gauche [data-recherche-domaine]')?.focus();
      return true;
    }
    s.choix.fiche = fiche;
    poserLeHud(s);
  }
  viserLeRegistre(s);
  return true;
}

/** Choisit le pion ou le lieu que le clic `cible` touche sur la carte ; dans le vide, il lâche le choix. Le projet lit ses propres gestes. */
function choisirSurLaCarte(s: CarteOuverte, cible: Element): void {
  if (!s.fond.contains(cible) || cible.closest('.rencontre, [data-jeu]')) return;
  const compagnie = cible.closest<SVGGElement>('[data-compagnie]')?.dataset.compagnie;
  if (compagnie) return choisir(s, { compagnie });
  const lieu = cible.closest<SVGGElement>('.lieu[data-lieu]')?.dataset.lieu;
  if (lieu) return choisir(s, { lieu: lieuDesigne(s.m.monde.lieux, lieu) });
  if (s.choix && !('panneau' in s.choix)) choisir(s, null);
}

function cliquer(s: CarteOuverte, cible: Element): void {
  if (s.surLaMiniCarte) return;
  const cran = cible.closest<HTMLElement>('[data-zoom]');
  if (cran) return zoomer(s, Number(cran.dataset.zoom));
  const panneau = cible.closest<HTMLElement>('[data-panneau]')?.dataset.panneau;
  if (panneau !== undefined) return basculerLePanneau(s, panneau);
  if (consulter(s, cible)) return;
  if (cible.closest('[data-lacher]')) return choisir(s, null);
  if (cible.closest('[data-centrer]')) {
    const p = pointDuChoix(s);
    return p ? centrer(s, p) : undefined;
  }
  const compagnie = cible.closest<HTMLElement>('[data-choisir-compagnie]')?.dataset.choisirCompagnie;
  if (compagnie) return choisir(s, { compagnie }, true);
  const lieu = cible.closest<HTMLElement>('[data-choisir-lieu]')?.dataset.choisirLieu;
  if (lieu) return choisir(s, { lieu }, true);
  choisirSurLaCarte(s, cible);
}

function presserUneTouche(s: CarteOuverte, e: KeyboardEvent): void {
  if (e.key === 'Escape') return choisir(s, null);
  const fleche = FLECHES[e.key];
  const pas = { '+': 1, '=': 1, '-': -1, '−': -1 }[e.key];
  if (!fleche && pas === undefined) return;
  e.preventDefault();
  if (pas !== undefined) return zoomer(s, pas);
  const { monde } = s.m, { centre } = s.vue, [, , l, h] = boite(viewBoxDeLaVue(monde, s.vue));
  centrer(s, { x: centre.x + (fleche[0] * PAS_DU_CLAVIER * l) / monde.cadre.w, y: centre.y + (fleche[1] * PAS_DU_CLAVIER * h) / monde.cadre.h });
}

function brancherLePointeur(s: CarteOuverte): void {
  const { racine, fond } = s;
  racine.addEventListener('pointerdown', (e) => {
    const mini = (e.target as Element).closest<SVGSVGElement>('svg.mini-carte-du-monde');
    if (!mini && !fond.contains(e.target as Node)) return;
    e.preventDefault();
    if (!mini) return fond.focus({ preventScroll: true });
    mini.setPointerCapture(e.pointerId);
    s.surLaMiniCarte = true;
    montrer(s, { ...s.vue, centre: sousLaMiniCarte(s, e.clientX, e.clientY) });
  });
  racine.addEventListener('pointermove', (e) => {
    if (s.surLaMiniCarte) montrerALImage(s, { ...s.vue, centre: sousLaMiniCarte(s, e.clientX, e.clientY) });
  });
  reconnaitreLesGestes(fond, {
    glisser: (dx, dy) => {
      s.glisse = true;
      const v = s.aMontrer ?? s.vue, { w, h } = s.m.monde.cadre;
      const { e: pixels } = ecranDe(s, boiteDeLaCarte(s));
      montrerALImage(s, { ...v, centre: { x: v.centre.x - dx / pixels / w, y: v.centre.y - dy / pixels / h } });
    },
    zoomer: (pas, p) => zoomer(s, pas, sousLePointeur(s, p.x, p.y)),
  });
  const lacher = () => {
    if (s.aMontrer) montrer(s, s.aMontrer);
    s.aMontrer = null;
    if (s.glisse || s.surLaMiniCarte) fixer(s);
    s.glisse = false;
    setTimeout(() => { s.surLaMiniCarte = false; });
  };
  racine.addEventListener('pointerup', lacher);
  racine.addEventListener('pointercancel', lacher);
}

/** Branche les gestes de la carte, dont l'écoute de la fenêtre finit avec `vie`. */
export function brancherLaCarte(s: CarteOuverte, vie: AbortSignal): void {
  const { racine, fond, hud } = s;
  brancherLePointeur(s);
  hud.addEventListener('input', ({ target }) => {
    if (!(target instanceof HTMLInputElement && target.hasAttribute('data-recherche-domaine'))) return;
    if (target.closest('.panneau-a-gauche')) s.gauche.filtre = target.value;
    else if (s.choix && 'panneau' in s.choix) s.choix.filtre = target.value;
    filtrer(s);
  });
  cliquerAuClavier(racine);
  racine.addEventListener('click', (e) => cliquer(s, e.target as Element));
  fond.addEventListener('dblclick', (e) => zoomer(s, 1, sousLePointeur(s, e.clientX, e.clientY)));
  fond.addEventListener('keydown', (e) => presserUneTouche(s, e));
  addEventListener('resize', () => {
    // Retirée, la carte laisse son échelle à l'écran qui la remplace.
    if (!racine.isConnected) return;
    filtrer(s);
    ajusterLaScene(720);
    if (Math.abs(echelleDuFond(s) - s.echelle) > 0.02) poserLaCarte(s);
  }, { signal: vie });
}
