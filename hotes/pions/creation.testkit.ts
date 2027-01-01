/** La création d'un héros menée au clic dans une page des pions, au gabarit `parcours` du kit. MyEdO/game#6916 */
import { zonesDeLaCreation } from '../../src/hote/creation';
import type { Bouton, Choix, CreationOuverte } from '../../src/hote/elements';

/** Les tirages qu'une page de la création offre au dé ou au hasard, joués avant ses choix. */
const TIRAGES = ['tirage', 'defaut', 'bourse', 'nom', 'physique'];
/** Les compteurs à répartir que la suivante attend pleins : les Augmentations de carrière, Destin et Résilience. */
const A_REPARTIR = (id: string) => id.startsWith('augmentation/') || id === 'destin';

/** La création ouverte sous `racine` menée de sa page jusqu'à « Engager », au clic de ce que le parcours rend : à chaque
 *  page, chacun de ses tirages libres puis `apres` (la fenêtre qu'il ouvre menée), puis chaque choix sans valeur
 *  pressée à sa première valeur libre, à défaut un compteur à répartir d'un pas (`A_REPARTIR`, la valeur libre après la pressée), à
 *  défaut le premier bouton libre hors des tirages, `apres` mené de même, jusqu'à la suivante. Ce que joue la page se lit
 *  aux zones de la création de `etat` (`zonesDeLaCreation`) à la page en cours de la frise ; l'élément qui le joue est
 *  celui que le parcours rend à son id et à son jeu, au détail d'un élément du choix qui se presse (`data-a="presse"`)
 *  s'il le faut, chacun pressé à son tour ; sans lui le pilote échoue. */
export function menerLaCreation(racine: HTMLElement, cliquer: (cible: HTMLElement | null) => void,
  etat: () => Parameters<typeof zonesDeLaCreation>[0], apres = () => {}): void {
  const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
  const pas = (id: string) => $(`:is([data-piece="pas-du-parcours"], .gs-creation footer) [data-id="${id}"]`);
  const corps = () => zonesDeLaCreation(etat(), { page: $('[data-piece="etapes"] .en-cours, .gs-etapes > [aria-pressed="true"]')!.dataset.id as CreationOuverte['page'] })['creation.corps'];
  const rendu = (b: Bouton) => {
    const cherche = () => [...racine.querySelectorAll<HTMLElement>(`:is([data-piece="choix"], [data-piece="detail"], .gs-creation > .gs-panneau) [data-id="${b.id}"]`)]
      .find((e) => e.dataset.jeu === JSON.stringify(b.jeu));
    const aPresser = [...racine.querySelectorAll<HTMLElement>('[data-piece="choix"] [data-a="presse"]')].map((e) => e.dataset.id!);
    let el = cherche();
    for (let k = 0; !el && k < aPresser.length; k++) {
      cliquer($(`[data-piece="choix"] [data-a="presse"][data-id="${aPresser[k]}"]`));
      el = cherche();
    }
    if (!el) throw new Error(`le parcours ne rend pas le geste « ${b.libelle} » (${b.id})`);
    return el;
  };
  const libre = (b: Bouton) => !b.presse && b.refus === null;
  const aTrancher = () => {
    const els = corps();
    const choix = els.filter((e): e is Choix => e.type === 'choix' || e.type === 'liste');
    const ouvert = choix.find((c) => !c.valeurs.some((v) => v.presse));
    const suivanteDe = (c: Choix) => c.valeurs[c.valeurs.findIndex((v) => v.presse) + 1];
    const b = ouvert ? ouvert.valeurs.find(libre)
      : choix.filter((c) => A_REPARTIR(c.id)).map(suivanteDe).find((v) => v && libre(v)) ?? els.find((e): e is Bouton => e.type === 'bouton' && libre(e) && !TIRAGES.includes(e.id));
    if (!b) throw new Error('rien à trancher sur la page, la suivante fermée');
    return rendu(b);
  };
  for (let page = 0; page < 12 && pas('suivante'); page++) {
    for (const id of TIRAGES) {
      const tirage = corps().find((e): e is Bouton => e.type === 'bouton' && e.id === id && e.refus === null);
      if (tirage) {
        cliquer(rendu(tirage));
        apres();
      }
    }
    for (let n = 0; n < 40 && pas('suivante')!.matches('[disabled], [aria-disabled="true"]'); n++) {
      cliquer(aTrancher());
      apres();
    }
    cliquer(pas('suivante'));
  }
  cliquer($(':is([data-piece="pas-du-parcours"], .gs-creation footer) [data-id="engager"]:not([disabled], [aria-disabled="true"])'));
}
