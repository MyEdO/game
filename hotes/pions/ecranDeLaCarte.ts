/**
 * L'ÉCRAN DE LA CARTE DU MONDE DES PIONS (MyEdO/game#5858) : la carte du monde plein écran, son sol (`dessinerLeSol`)
 * dessiné une fois, ses lieux (`dessinerLaCarte`), ses compagnies en pions et leurs trajets (`dessinerLesCompagnies`)
 * redessinés à chaque cran, les noms au corps que le plan leur donne pour sa boîte (`Plan.ecran`), quelle que soit la
 * taille de l'écran, et par-dessus les pions ; par-dessus, en pièces de scène (`ecranDeLaCarte.css`), à droite la fiche du choix du joueur (une compagnie,
 * un lieu, ou un panneau du projet), à gauche le panneau du projet qui s'y tient (`aGauche`), et au pied le groupe ou les compagnies du plan, où l'on
 * est, l'appel du projet et la barre de ses gestes.
 *
 * On la glisse au pointeur, on la rapproche à la molette (`reconnaitreLesGestes`), au double clic, au clavier (flèches, + et −, Échap) et à la
 * barre, chaque changement de cran glissé d'une fenêtre à l'autre ; un clic sur un pion, une compagnie au pied ou
 * un lieu le choisit (une sortie, le lieu où elle mène, `lieuDesigne`, MyEdO/game#7300), un clic dans le vide le lâche. Un geste du projet (`data-…` de son
 * appel, de ses panneaux, de ses rencontres, et l'appel du noyau qui entre dans une ville par son symbole ou sort de
 * son plan, `data-jeu`, MyEdO/game#4277) n'est pas lu ici : le projet l'écoute sur la même racine, puis redessine
 * l'écran, ses pions glissés de leur ancienne position à la nouvelle quand il le demande.
 */
import { bornerLaVue, VUE_D_ENSEMBLE } from './carte';
import { brancherLaCarte, choisir } from './ecranDeLaCarte/gestes';
import { poserLeHud } from './ecranDeLaCarte/hud';
import type { CarteOuverte, Choix, EcranDeLaCarte } from './ecranDeLaCarte/modele';
import { fairePasserLesPions, poserLaCarte, rapprocherDeLaMarche } from './ecranDeLaCarte/vue';
import type { DessinsDeLHote } from '../kit/elements';
import { piedsDesPions } from '../../src/hote/pionsDeLaCarte';

export type { EcranDeLaCarte } from './ecranDeLaCarte/modele';

/** Ce que l'écran ouvert offre au projet : le redessiner, après un geste qui a changé la partie ; `anime` : les pions
 *  glissent de leur ancienne position à la nouvelle. */
export interface EcranDeLaCarteOuvert { redessiner(o?: { anime?: boolean }): void }

/** Ouvre l'écran de la carte sous `racine`, en scène, aux dessins `dessins`, montrant ce que
 *  rend `modele`, relu à chaque redessin, ses écoutes finies avec `vie` ; `compagnie` : celle que l'écran centre à son ouverture et à son départ, quand son plan la montre, et choisit, sauf `centree` seulement. */
export function ouvrirLEcranDeLaCarte(racine: HTMLElement, modele: () => EcranDeLaCarte, dessins: DessinsDeLHote, vie: AbortSignal, compagnie?: string, { centree = false } = {}): EcranDeLaCarteOuvert {
  racine.innerHTML = '<div class="grande-scene ecran-de-la-carte"><div class="fond-de-carte" tabindex="0" aria-label="Carte du monde : glisser pour la déplacer, molette, + et − pour la rapprocher ou l’éloigner, Échap pour lâcher le choix"></div><div class="hud"></div></div>';
  const m = modele();
  const s: CarteOuverte = {
    racine, dessins, modele, m, fond: racine.querySelector<HTMLElement>('.fond-de-carte')!, hud: racine.querySelector<HTMLElement>('.hud')!,
    vue: bornerLaVue(m.monde, VUE_D_ENSEMBLE), choix: null, suivie: compagnie, gauche: { ouvert: !matchMedia?.('(max-width: 899px)').matches, filtre: '' },
    sol: '', lieux: '', pose: '', echelle: 1, glisse: false, aMontrer: null,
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
