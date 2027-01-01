/**
 * LE DÉPART EN SCÈNE (MyEdO/game#7967) : ce que la route demande, un besoin par carte, tenu ou non, et l'achat qui y répond ; à droite la
 * bourse, ce qui sert aussi, puis ce qui manque et le geste qui part. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { Bouton } from '../../src/hote/elements';
import type { BesoinDeLaRoute, PreparatifsEnScene } from '../../src/hote/preparatifsEnScene';
import type { DessinsDeLHote } from './elements';
import { partsDeScene } from './elementsDeScene';
import { esc } from './kit';
import {
  appelDeScene,
  bourseDeScene,
  comptesDeScene,
  gesteDuBoutonDeScene,
  outilsDeScene,
  pageDeScene,
  panneauDeScene,
  peinture,
  type GesteDeScene,
} from './piecesDeScene';

export interface VueDuDepart {
  depart: PreparatifsEnScene;
  /** Les gestes de la fenêtre : celui qui part, celui qui y renonce. */
  partir: Bouton | undefined;
  rester: Bouton | undefined;
  outils: readonly GesteDeScene[];
  refus: string | null;
}

function besoin({ id, nom, icone, couvert, dit, gestes }: BesoinDeLaRoute, d: DessinsDeLHote): string {
  return `<article class="gs-besoin${couvert ? ' couvert' : ''}" data-besoin="${esc(id)}"><i>${peinture(icone, d)}</i><div><b>${esc(nom)}</b><p>${esc(dit)}</p>${
    outilsDeScene(gestes.map(gesteDuBoutonDeScene))}</div><i class="gs-etat" aria-label="${couvert ? 'Prêt' : 'Manque'}">${couvert ? '✓' : '✗'}</i></article>`;
}

export function departDeScene({ depart, partir, rester, outils, refus }: VueDuDepart, d: DessinsDeLHote): string {
  const { titre, sous, besoins, utiles, bourse, frais, parts, tout, manque } = depart;
  return pageDeScene({
    classe: 'gs-bilan gs-preparatifs', titre, sous: `<p>${sous.map(esc).join(' · ')}</p>`, refus,
    outils: [...outils, ...(rester ? [{ ...gesteDuBoutonDeScene(rester), touche: 'Échap' }] : [])],
    corps: `<div class="gs-vecu" data-cle="depart"><section><h3>Ce qu’il vous faut</h3><div>${besoins.map((b) => besoin(b, d)).join('')}</div></section></div>
    <div class="gs-cote">${panneauDeScene({ titre: 'Votre bourse', cle: 'bourse', corps: `${bourseDeScene({ argent: bourse }, d)}${comptesDeScene(frais.map((f) => ({ nom: f.nom, montant: f.montant })))}${partsDeScene(parts, 'Chacun paie en partant')}${
      utiles.length ? `<h3>Utile aussi</h3>${outilsDeScene(utiles.map(gesteDuBoutonDeScene))}` : ''}` }, d)}
      <div class="gs-pret"><p${manque ? ' class="gs-alerte"' : ''}>${esc(manque ?? 'Tout est prêt.')}</p>${tout ? outilsDeScene([gesteDuBoutonDeScene(tout)]) : ''}${
        partir ? appelDeScene({ ...gesteDuBoutonDeScene(partir), touche: 'Entrée', nom: manque ? 'Partir quand même' : 'Partir' }) : ''}</div></div>`,
  });
}
