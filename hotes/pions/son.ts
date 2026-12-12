/**
 * LES RÉGLAGES DU SON DES PAGES 2D (#6000) : la coupure (`son-coupe`) et le volume de chaque canal (`volume-<canal>`),
 * seuls parmi les préférences des réglages (`zonesDesReglages`), chacun à la forme, aux bornes et au pas de sa
 * préférence, dessinés par les éléments communs (`dessinerLesElements`) et joués par le geste des réglages
 * (`jouerUnReglage`), qui les persiste dans le stockage de la page. Un seul code pour l'écran de combat (`ecranDeCombat.ts`) et les
 * réglages d'une page. Aucune règle n'y entre.
 */
import type { Choix } from '../../src/hote/elements';
import { ErreurDeGeste } from '../../src/hote/partie';
import { jouerUnReglage, zonesDesReglages } from '../../src/hote/reglages';
import type { Stockage } from '../../src/lib/stockage';
import { dessinerLesElements, jeuDuClic, jeuDuCurseur } from '../kit/elements';
import { esc, plaque } from '../kit/kit';
import { dessinsDeLaPage } from './page';

/** L'id du choix de la coupure parmi les préférences des réglages. */
const COUPURE = 'preference/son-coupe';
/** Le préfixe des curseurs du volume d'un canal parmi les préférences des réglages. */
const VOLUME = 'preference/volume-';

/** La coupure puis le volume de chaque canal, tels que les réglages les donnent. */
const elementsDuSon = () => zonesDesReglages(null, {}, null)['reglages.preferences'].filter((e) => e.id === COUPURE || e.id.startsWith(VOLUME));

/** Les dessins des réglages du son, dont aucun élément ne porte de combattant. */
const dessins = () => dessinsDeLaPage(() => {
  throw new Error('les réglages du son ne portent aucun combattant');
});

/** Les réglages du son, dans leur place (`data-son`) où `brancherLeSon` les joue. */
export function dessinerLeSon({ avecCoupure = true } = {}): string {
  const elements = elementsDuSon().filter((e) => avecCoupure || e.id !== COUPURE);
  return `<div class="reglages-du-son" data-son>${dessinerLesElements(elements, dessins())}</div>`;
}

/** La bascule de la coupure en une plaque : pressée quand le son est coupé, son jeu règle la coupure à l'inverse ;
 *  elle se joue dans une place `data-son`. */
export function basculeDuSon(): string {
  const coupure = elementsDuSon().find((e): e is Choix => e.id === COUPURE)!;
  const [non, oui] = coupure.valeurs;
  const coupe = oui.presse;
  return plaque(esc(coupure.libelle), `data-coupure data-jeu="${esc(JSON.stringify((coupe ? non : oui).jeu))}" aria-pressed="${coupe}"`, { armee: coupe, taille: 'petite' });
}

/**
 * Branche sur `racine` le clic et le curseur de chaque réglage du son posé dans une place `data-son` sous elle : le
 * réglage se joue et se persiste dans `stockage`, sans remonter aux éléments qui entourent `racine`, puis `apres`
 * redessine ce qui le montre. Une saisie hors des bornes
 * de sa préférence n'est pas jouée, et `apres` remontre la valeur réglée.
 */
export function brancherLeSon(racine: HTMLElement, stockage: Stockage | null, apres: () => void): void {
  const regler = (ev: Event, jeu: ReturnType<typeof jeuDuClic>) => {
    if (!jeu || !('type' in jeu) || !(ev.target as Element).closest('[data-son]')) return;
    ev.preventDefault();
    ev.stopPropagation();
    try {
      jouerUnReglage(stockage, {}, jeu, null);
    } catch (e) {
      if (!(e instanceof ErreurDeGeste)) throw e;
    }
    apres();
  };
  racine.addEventListener('click', (ev) => regler(ev, jeuDuClic(ev.target)));
  racine.addEventListener('change', (ev) => regler(ev, jeuDuCurseur(ev.target)));
}
