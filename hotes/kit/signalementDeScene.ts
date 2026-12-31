/**
 * LE SIGNALEMENT D'UN PROBLÈME EN SCÈNE (MyEdO/game#7765) : ce qui s'est passé, écrit par le joueur, l'image de son écran, et ce qui
 * part avec eux. Ses gestes le copient, l'envoient ou enregistrent le fichier. Posé sur la page, qu'il voile.
 */
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import { appelDeScene, outilDeScene, outilsDeScene, panneauDeScene, type GesteDeScene } from './piecesDeScene';

/** Le nom de la fenêtre, et des gestes qui l'ouvrent. */
export const SIGNALER_UN_PROBLEME = 'Signaler un problème';

/** Les gestes de la fenêtre, que la page écoute (`data-signalement`). */
export type GesteDuSignalement = 'fermer' | 'image' | 'copierLImage' | 'copier' | 'envoyer' | 'enregistrer';

/** Ce que la fenêtre montre : l'`image` de l'écran en URL de données, `null` tant qu'elle se prend ou si le navigateur
 *  la refuse, l'`avis` de la page, une alerte ou l'issue du dernier geste, si la page est un `atelier`, dont l'ouvrage part, si le texte à copier est `pret`, et si la
 *  page est `hebergee`, d'où rien ne part que par la copie. */
export interface VueDuSignalement { image: string | null; avis: { texte: string; alerte: boolean } | null; atelier: boolean; pret: boolean; hebergee: boolean }

const partent = (atelier: boolean): string =>
  `Partent avec le message : ${atelier ? 'votre travail tel qu’il est' : 'la partie telle qu’elle est'}, vos derniers gestes, vos réglages, l’erreur s’il y en a une, et la version ${atelier ? 'de l’atelier' : 'du jeu'}.`;
const A_COPIER = 'Copiez le texte, collez-le dans un message ou dans un fichier, puis faites de même avec l’image.';
const geste = (nom: string, g: GesteDuSignalement, reste: Partial<GesteDeScene> = {}): GesteDeScene => ({ nom, attrs: `data-signalement="${g}"`, ...reste });

export function signalementDeScene({ image, avis, atelier, pret, hebergee }: VueDuSignalement, d: DessinsDeLHote): string {
  const copier = geste('Copier le texte', 'copier', { fermee: pret ? null : '' });
  const corps = `<div class="gs-formulaire"><label><span>Que s’est-il passé ?</span><textarea placeholder="Ce que vous faisiez, ce que vous attendiez, ce que vous avez vu"></textarea></label>
    <div class="gs-image" data-zone-posee="image"><span>L’image de l’écran</span>${image ? `<img src="${esc(image)}" alt="L’écran au moment du signalement">${outilDeScene(geste('Copier l’image', 'copierLImage'))}` : ''}${outilDeScene(geste(image ? 'Changer d’image' : 'Choisir une image', 'image'))}</div></div>
    <p data-zone-posee="avis" role="${avis?.alerte ? 'alert' : 'status'}">${esc(avis?.texte ?? `${partent(atelier)}${hebergee ? ` ${A_COPIER}` : ''}`)}</p>`;
  return `<div class="grande-scene gs-signalement" role="dialog" aria-label="${SIGNALER_UN_PROBLEME}"><div class="gs-chrome gs-annonce">${panneauDeScene({
    titre: SIGNALER_UN_PROBLEME, corps, pied: `${outilsDeScene([geste('Fermer', 'fermer', { touche: 'Échap' }), ...(hebergee ? [] : [geste('Enregistrer le fichier', 'enregistrer'), copier])])}${appelDeScene(hebergee ? copier : geste('Envoyer', 'envoyer'))}`,
  }, d)}</div></div>`;
}
