/** La fenêtre qui signale un problème : ce qui s'est passé, écrit par le joueur, l'image de son écran, et ce qui part avec
 *  eux ; ses gestes le copient, l'envoient ou enregistrent le fichier. Posée sur le jeu, qu'elle voile. MyEdO/game#7765 */
import { CADRES, cadreA, ecran } from './ecran';
import type { DessinsDeLHote } from './elements';
import { croix, esc, plaque } from './kit';
import { champ } from './saisies';
import { glose } from './textes';

/** Le signalement en table. */
export const SIGNALEMENT = { cadres: [{ role: 'signalement', ruban: 'Signaler un problème', zones: ['message', 'image', 'avis', 'gestes'] }], socle: [], classe: 'sur-le-jeu' } as const;

/** Les gestes de la fenêtre, que la page écoute (`data-signalement`). */
export type GesteDuSignalement = 'fermer' | 'image' | 'copierLImage' | 'copier' | 'envoyer' | 'enregistrer';

/** Ce que la fenêtre montre : l'`image` de l'écran en URL de données, `null` tant qu'elle se prend ou si le navigateur
 *  la refuse, l'`avis` de la page, une alerte ou l'issue du dernier geste, si la page est un `atelier`, dont l'ouvrage part, si le texte à copier est `pret`, et si la
 *  page est `hebergee`, d'où rien ne part que par la copie. */
export interface VueDuSignalement { image: string | null; avis: { texte: string; alerte: boolean } | null; atelier: boolean; pret: boolean; hebergee: boolean }

const partent = (atelier: boolean): string =>
  `Partent avec le message : ${atelier ? 'votre travail tel qu’il est' : 'la partie telle qu’elle est'}, vos derniers gestes, vos réglages, l’erreur s’il y en a une, et la version ${atelier ? 'de l’atelier' : 'du jeu'}.`;
const A_COPIER = 'Copiez le texte, collez-le dans un message ou dans un fichier, puis faites de même avec l’image.';
const geste = (g: GesteDuSignalement): string => `data-signalement="${g}"`;

export function signalement({ image, avis, atelier, pret, hebergee }: VueDuSignalement, d: DessinsDeLHote): string {
  const [{ role, ruban }] = SIGNALEMENT.cadres;
  return ecran({
    nom: ruban, classe: SIGNALEMENT.classe,
    cadres: cadreA(CADRES[role], `${champ('Que s’est-il passé ?', '', { nature: 'lignes', attente: 'Ce que vous faisiez, ce que vous attendiez, ce que vous avez vu' })}
      <div class="image-du-signalement" data-zone-posee="image"><span class="rubrique">L’image de l’écran</span>${image ? `<img src="${esc(image)}" alt="L’écran au moment du signalement">` : ''}${
        image ? plaque('Copier l’image', geste('copierLImage')) : ''}${plaque(image ? 'Changer d’image' : 'Choisir une image', geste('image'))}</div>
      <div class="avis-du-signalement" data-zone-posee="avis" role="${avis?.alerte ? 'alert' : 'status'}">${glose({ texte: esc(avis?.texte ?? `${partent(atelier)}${hebergee ? ` ${A_COPIER}` : ''}`), variante: avis?.alerte ? 'avertissement' : 'courante' })}</div>
      <div class="gestes">${plaque('Copier le texte', geste('copier'), { armee: hebergee, fermee: !pret })}${
        hebergee ? '' : `${plaque('Enregistrer le fichier', geste('enregistrer'))}${plaque('Envoyer', geste('envoyer'), { armee: true })}`}</div>`,
    { ruban, classe: 'fenetre-du-signalement', tete: croix(d.icone('interface/fermer'), geste('fermer')) }),
  });
}
