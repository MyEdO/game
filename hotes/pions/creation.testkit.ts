/** La création d'un héros menée au clic dans une page des pions, au gabarit `parcours` du kit. MyEdO/game#6916 */
import { zonesDeLaCreation } from '../../src/hote/creation';
import type { Bouton, Choix, CreationOuverte } from '../../src/hote/elements';

/** Les tirages qu'une page de la création offre au dé ou au hasard, joués avant ses choix. */
const TIRAGES = ['tirage', 'defaut', 'bourse', 'nom', 'physique'];
/** Les compteurs à répartir que la suivante attend pleins : les Augmentations de carrière, Destin et Résilience. */
const A_REPARTIR = (id: string) => id.startsWith('augmentation/') || id === 'destin';

/** Ce qui ouvre l'écran d'un choix. */
const QUI_OUVRENT = '.gs-cartes-de-choix [data-detail], [data-element="choix"][data-detail]';
/** La création ouverte sous `racine` menée de sa page jusqu'à « Engager », au clic de ce que le parcours rend : à chaque
 *  page, chacun de ses tirages libres puis `apres` (la fenêtre qu'il ouvre menée), puis chaque choix sans valeur
 *  pressée à sa première valeur libre, à défaut un compteur à répartir d'un pas (`A_REPARTIR`, la valeur libre après la pressée), à
 *  défaut le premier bouton libre hors des tirages, `apres` mené de même, jusqu'à la suivante. Ce que joue la page se lit
 *  aux zones de la création de `etat` (`zonesDeLaCreation`) à la page en cours de la frise ; l'élément qui le joue est
 *  celui que le parcours rend à son jeu, sur l'écran de son choix (`data-detail`) s'il le faut, chacun ouvert à son tour ; sans lui le pilote échoue. */
export function menerLaCreation(racine: HTMLElement, cliquer: (cible: HTMLElement | null) => void,
  etat: () => Parameters<typeof zonesDeLaCreation>[0], apres = () => {}): void {
  const tous = (sel: string) => [...racine.querySelectorAll<HTMLElement>(`.gs-vitrine ${sel}`)];
  const $ = (sel: string): HTMLElement | null => tous(sel)[0] ?? null;
  const pas = (id: string) => $(`.gs-appel[data-id="${id}"]`);
  const corps = () => zonesDeLaCreation(etat(), { page: $('.gs-etapes > [aria-pressed="true"]')!.dataset.id as CreationOuverte['page'] })['creation.corps'];
  /** Revient de l'écran d'un choix à sa page. */
  const revenir = () => {
    const sortie = pas('suivante') ? null : $('[data-detail=""]:not([aria-disabled="true"], [data-jeu])');
    if (sortie) cliquer(sortie);
  };
  const rendu = (b: Bouton) => {
    const jeu = JSON.stringify(b.jeu), jouee = () => tous('[data-jeu]').find((e) => e.dataset.jeu === jeu);
    /** La valeur `b` regardée sur l'écran ouvert, où son geste paraît. */
    const regardee = () => {
      const vue = jouee() ? null : tous('[data-detail]').find((e) => e.dataset.detail === b.id);
      if (vue) cliquer(vue);
      return jouee();
    };
    let el = regardee();
    const cartes = tous(QUI_OUVRENT).length;
    for (let k = 0; !el && k < cartes; k++) {
      cliquer(tous(QUI_OUVRENT)[k]);
      el = regardee();
      if (!el) revenir();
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
  for (let page = 0; page < 12 && !pas('engager'); page++) {
    for (const id of TIRAGES) {
      const tirage = corps().find((e): e is Bouton => e.type === 'bouton' && e.id === id && e.refus === null);
      if (tirage) {
        cliquer(rendu(tirage));
        apres();
      }
    }
    for (let n = 0; n < 40 && !pas('suivante')?.matches(':not([aria-disabled="true"])'); n++) {
      cliquer(aTrancher());
      apres();
      revenir();
    }
    cliquer(pas('suivante'));
  }
  cliquer($('.gs-appel[data-id="engager"]:not([aria-disabled="true"])'));
}
