/** LES CAPTIFS EN SCÈNE (MyEdO/game#5215) : chacun debout devant le lieu, à droite celui que le joueur regarde, ce qu'on peut décider de lui, et le geste
 *  qui le fait. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`. */
import type { CaptifsEnScene } from '../../src/hote/captifsEnScene';
import { compagnonDebout, rangDeCompagnons } from './compagnieDeScene';
import type { DessinsDeLHote } from './elements';
import { esc, picto } from './kit';
import {
  appelDeScene,
  bourseDeScene,
  gesteDuBoutonDeScene,
  ligneDeScene,
  pageDeScene,
  panneauDeScene,
  listeDeScene,
  type OutilDeScene,
} from './piecesDeScene';

export interface VueDesCaptifs {
  captifs: CaptifsEnScene;
  bourse: Parameters<typeof bourseDeScene>[0];
  outils: readonly OutilDeScene[];
  refus: string | null;
  /** Ce que le dernier geste de la page a fait. */
  dit: string | null;
}

export function captifsDeScene({ captifs: { titre, captifs, choisi, sorts }, bourse, outils, refus, dit }: VueDesCaptifs, d: DessinsDeLHote): string {
  const debout = captifs.map((c) =>
    `<button type="button" class="gs-compagnon" data-captif="${esc(c.id)}" aria-pressed="${c.id === choisi.id}">${compagnonDebout({ ...c, vie: null, etats: c.chez ? [c.chez] : [] }, d)}</button>`).join('');
  const lignes = sorts.valeurs.map((b) => ligneDeScene({
    tete: b.dessin ? picto(d.icone(b.dessin)) : '', nom: b.libelle, fermee: b.refus, marques: b.prix ? `<em>${esc(b.prix)}</em>` : '', precision: b.refus ?? b.exige, tenue: b.id === sorts.tenu.id, attrs: `data-sort-du-captif="${esc(b.id)}"`,
  })).join('');
  return pageDeScene({
    classe: 'gs-compagnie gs-captifs', titre, sous: bourseDeScene(bourse, d), outils, refus, dit,
    corps: rangDeCompagnons(debout, captifs.length, 6) + panneauDeScene({
      titre: choisi.nom, sousTitre: choisi.sousTitre, cle: choisi.id, corps: `${listeDeScene({ lignes: choisi.faits }, d)}${choisi.alerte ? `<p class="gs-refus">${esc(choisi.alerte)}</p>` : ''}<h3>${esc(sorts.titre)}</h3>${lignes}`,
      pied: appelDeScene({ ...gesteDuBoutonDeScene(sorts.tenu), touche: 'Entrée', precision: sorts.tenu.detail === sorts.tenu.exige ? undefined : sorts.tenu.detail ?? undefined }),
    }, d),
  });
}
