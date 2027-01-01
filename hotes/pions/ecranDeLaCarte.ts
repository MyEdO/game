/**
 * L'ÉCRAN DE LA CARTE DU MONDE DES PIONS (MyEdO/game#5858) : la carte du monde plein écran, son sol (`dessinerLeSol`)
 * dessiné une fois, ses lieux (`dessinerLaCarte`), ses compagnies en pions et leurs trajets (`dessinerLesCompagnies`)
 * redessinés à chaque cran, les noms au corps que le plan leur donne pour sa boîte (`Plan.ecran`), quelle que soit la
 * taille de l'écran, et par-dessus les pions ; par-dessus, la scène d'un lieu du kit (`ecran({ classe: 'lieu' })`) : le
 * cartouche de l'écran, les ronds des panneaux du projet, le panneau du choix du joueur (une compagnie, un lieu, ou un
 * panneau du projet), à gauche le panneau du projet qui s'y tient (`aGauche`), la mini-carte et son cadre de vue, le zoom, le geste du coin (l'appel du projet) et le socle,
 * chaque compagnie en carte.
 *
 * On la glisse au pointeur, on la rapproche à la molette (`reconnaitreLesGestes`), au double clic, au clavier (flèches, + et −, Échap) et aux
 * ronds du zoom, chaque changement de cran glissé d'une fenêtre à l'autre ; un clic sur un pion, une carte du socle ou
 * un lieu le choisit (une sortie, le lieu où elle mène, `lieuDesigne`, MyEdO/game#7300), un clic dans le vide le lâche ; la mini-carte recentre la vue. Un geste du projet (`data-…` de son
 * appel, de ses panneaux, de ses rencontres, et l'appel du noyau qui entre dans une ville par son symbole ou sort de
 * son plan, `data-jeu`, MyEdO/game#4277) n'est pas lu ici : le projet l'écoute sur la même racine, puis redessine
 * l'écran, ses pions glissés de leur ancienne position à la nouvelle quand il le demande.
 */
import { dessinDeLIcone } from '../../src/hote/icones';
import { piedsDesPions } from '../../src/hote/projection';
import { bornerLaVue, VUE_D_ENSEMBLE } from './carte';
import { brancherLaCarte, choisir } from './ecranDeLaCarte/gestes';
import { poserLeHud } from './ecranDeLaCarte/hud';
import type { CarteOuverte, Choix, EcranDeLaCarte } from './ecranDeLaCarte/modele';
import { fairePasserLesPions, poserLaCarte, rapprocherDeLaMarche } from './ecranDeLaCarte/vue';

export type { EcranDeLaCarte } from './ecranDeLaCarte/modele';

/** Les dessins des gestes de l'écran, au jeu d'icônes de l'hôte. */
export const ICONES_DE_LA_CARTE: EcranDeLaCarte['icones'] = {
  fermer: dessinDeLIcone('interface/fermer'), zoomAvant: dessinDeLIcone('interface/zoom-avant'), zoomArriere: dessinDeLIcone('interface/zoom-arriere'), centrer: dessinDeLIcone('interface/oeil'),
};

/** Ce que l'écran ouvert offre au projet : le redessiner, après un geste qui a changé la partie ; `anime` : les pions
 *  glissent de leur ancienne position à la nouvelle. */
export interface EcranDeLaCarteOuvert { redessiner(o?: { anime?: boolean }): void }

/** Ouvre l'écran de la carte sous `racine`, écran à surface du kit (`.ecran-a-surface`, `ecran.css`), montrant ce que
 *  rend `modele`, relu à chaque redessin, ses écoutes finies avec `vie` ; `compagnie` : celle que l'écran centre à son ouverture et à son départ, quand son plan la montre, et choisit, sauf `centree` seulement. */
export function ouvrirLEcranDeLaCarte(racine: HTMLElement, modele: () => EcranDeLaCarte, vie: AbortSignal, compagnie?: string, { centree = false } = {}): EcranDeLaCarteOuvert {
  racine.innerHTML = '<div class="ecran-a-surface ecran-de-la-carte"><div class="surface-de-l-ecran fond-de-carte" tabindex="0" aria-label="Carte du monde : glisser pour la déplacer, molette, + et − pour la rapprocher ou l’éloigner, Échap pour lâcher le choix"></div><div class="hud"></div></div>';
  const m = modele();
  const s: CarteOuverte = {
    racine, modele, m, fond: racine.querySelector<HTMLElement>('.fond-de-carte')!, hud: racine.querySelector<HTMLElement>('.hud')!,
    vue: bornerLaVue(m.monde, VUE_D_ENSEMBLE), choix: null, suivie: compagnie, gauche: { ouvert: !matchMedia?.('(max-width: 899px)').matches, filtre: '' },
    sol: '', lieux: '', pose: '', echelle: 1, surLaMiniCarte: false, glisse: false, aMontrer: null,
  };
  brancherLaCarte(s, vie);
  poserLaCarte(s, true);
  poserLeHud(s);
  const enRoute = () => s.m.monde.compagnies.some((c) => c.id === compagnie && 'marche' in c.ou);
  const suivre = () => {
    if (!compagnie || !s.m.monde.compagnies.some((c) => c.id === compagnie)) return;
    if (enRoute()) rapprocherDeLaMarche(s, compagnie);
    choisir(s, { compagnie }, true);
    if (centree) choisir(s, null);
  };
  suivre();
  return { redessiner: ({ anime } = {}) => {
    const marchait = enRoute();
    redessiner(s, anime);
    if (!marchait && enRoute()) suivre();
  } };
}

/** Le choix `x` se montre-t-il encore au modèle `m` ? */
const seMontre = ({ monde, panneaux }: EcranDeLaCarte, x: Choix): boolean => {
  if (!x) return true;
  if ('panneau' in x) return panneaux.some((p) => p.id === x.panneau);
  return 'compagnie' in x ? monde.compagnies.some((c) => c.id === x.compagnie) : monde.lieux.some((l) => l.id === x.lieu);
};

function redessiner(s: CarteOuverte, anime = false): void {
  const avant = piedsDesPions(s.m.monde, s.vue.niveau, s.echelle);
  s.m = s.modele();
  s.vue = bornerLaVue(s.m.monde, s.vue);
  if (!seMontre(s.m, s.choix)) s.choix = null;
  poserLaCarte(s, true);
  poserLeHud(s);
  if (anime) fairePasserLesPions(s, avant);
}
