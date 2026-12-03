/**
 * Les saisies du kit (#5220) : le choix parmi quelques valeurs nommées, le champ de texte, la liste à choisir et la case
 * à cocher (MyEdO/game#5805). Chaînes HTML que dessinent `kit.css` et, pour les deux dernières, `page.css`.
 */
import { esc, picto } from './kit';
import { ligneDeListe, puce } from './listes';

/** Un choix parmi quelques valeurs nommées (`[clé, nom, refus]`) : chacune un bouton qui porte `attrs` et sa clé
 *  (`data-k`), la valeur tenue (`la`) dorée, une valeur refusée fermée, son refus en bulle ; `egaux` : cases de même
 *  largeur. */
export const segments = (options: (readonly [string, string, (string | null)?])[], la: string, attrs: string, { egaux = false } = {}) =>
  `<span class="segments${egaux ? ' egaux' : ''}" role="group" data-primitive="segments">${options.map(([k, n, refus]) => `<button type="button"${k === la ? ' class="la"' : ''} ${attrs} data-k="${k}" aria-pressed="${k === la}"${refus ? ` disabled data-bulle="${esc(refus)}"` : ''}>${n}</button>`).join('')}</span>`;

/** Saisir un texte : le libellé de rubrique s'il y en a un, le champ, sa `valeur` ou l'`attente` d'un champ vide ;
 *  `nature` : un texte d'une ligne, un nombre, ou un texte sur plusieurs `lignes`. */
export const champ = (libelle: string, attrs: string, { valeur = '', attente = '', nature = 'texte' as 'texte' | 'nombre' | 'lignes' } = {}) =>
  `<label class="champ" data-primitive="champ">${libelle ? `<span class="rubrique">${libelle}</span>` : ''}${nature === 'lignes'
    ? `<textarea ${attrs} placeholder="${esc(attente)}">${esc(valeur)}</textarea>`
    : `<input type="${nature === 'nombre' ? 'number' : 'text'}" ${attrs} value="${esc(valeur)}" placeholder="${esc(attente)}">`}</label>`;

/** Une entrée d'une liste à choisir : sa clé (`data-k`), son nom, sa `precision` sous le nom. */
interface Entree { cle: string; nom: string; precision?: string }
/** Le texte qu'un filtre compare : en minuscules, sans accents. */
const pourLeFiltre = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

/** Choisir une entrée dans une longue liste groupée (MyEdO/game#5805), à la place du `<select>` natif : un `champ` qui
 *  la filtre (`installerLesListesAChoisir`), puis chaque groupe sous son nom, chaque entrée une ligne de liste
 *  (`ligneDeListe`) dans un bouton qui porte `attrs` et sa clé (`data-k`), la choisie (`la`) marquée de `coche`, le
 *  dessin `interface/fait`. Textes échappés ici. */
export const listeAChoisir = (groupes: { nom: string; entrees: Entree[] }[], la: string, attrs: string, { libelle = '', attente = 'Filtrer', coche }: { libelle?: string; attente?: string; coche: string }) =>
  `<div class="liste-a-choisir" data-primitive="listeAChoisir">${champ(esc(libelle), 'data-filtre', { attente })}<div class="entrees">${groupes.map((g) =>
    `<div class="groupe" role="group" aria-label="${esc(g.nom)}"><span class="rubrique">${esc(g.nom)}</span>${g.entrees.map(({ cle, nom, precision }) =>
      `<button type="button" class="entree" ${attrs} data-k="${esc(cle)}" aria-pressed="${cle === la}" data-texte="${esc(pourLeFiltre(`${nom} ${precision ?? ''}`))}">${ligneDeListe({ marque: puce(cle === la ? coche : ''), nom: esc(nom), precision: precision ? esc(precision) : '', choisie: cle === la })}</button>`).join('')}</div>`).join('')}</div></div>`;

/** Filtre chaque liste à choisir de la page à la saisie de son champ : une entrée dont le texte ne contient pas la
 *  saisie se cache, et un groupe vide avec elle. */
export function installerLesListesAChoisir(): void {
  document.addEventListener('input', (ev) => {
    const champDuFiltre = ev.target as HTMLInputElement;
    const liste = champDuFiltre.closest?.('.liste-a-choisir');
    if (!liste || !champDuFiltre.matches('[data-filtre]')) return;
    const texte = pourLeFiltre(champDuFiltre.value.trim());
    liste.querySelectorAll<HTMLElement>('.groupe').forEach((g) => {
      const entrees = [...g.querySelectorAll<HTMLElement>('.entree')];
      entrees.forEach((e) => { e.hidden = !e.dataset.texte!.includes(texte); });
      g.hidden = entrees.every((e) => e.hidden);
    });
  });
}

/** Cocher : la case du kit, son `libelle` à côté, `attrs` sur la case native (cachée), `cochee` son état, `coche` le
 *  dessin `interface/fait`. */
export const caseACocher = (libelle: string, attrs: string, { cochee = false, coche }: { cochee?: boolean; coche: string }) =>
  `<label class="case-a-cocher" data-primitive="caseACocher"><input type="checkbox" ${attrs}${cochee ? ' checked' : ''}><i class="trou">${picto(coche, 14)}</i><span>${libelle}</span></label>`;
