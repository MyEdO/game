/**
 * LE DÉPART D'UN HÉROS (MyEdO/game#7827), en deux écrans d'une même forme : qui il est (`personnages`), un héros prêt ou
 * celui que le joueur crée ; puis où commence son histoire (`origines`), les débuts qui lui sont ouverts, ceux qui lui sont
 * fermés et pourquoi. La liste à gauche, le héros en pied devant le lieu, le récit de ce qui est choisi à droite. Chaînes
 * HTML que dessine `grandeScene.css` ; le plateau du fond est à l'hôte.
 */
import type { OrigineAChoisir } from '../../src/hote/joueurDeCampagne';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';

/** Le héros montré : son nom, et ce qu'il est en une ligne. */
export interface HerosAuDepart { id: string; nom: string; qui: string }

/** Le choix d'une origine par le héros. */
export interface VueDesOrigines {
  heros: HerosAuDepart;
  origines: readonly OrigineAChoisir[];
  /** L'origine montrée. */
  choisie: string;
  refus: string | null;
}

/** Une entrée de la liste des personnages : son nom, une ligne sous lui, l'attribut qui la choisit. */
export interface PersonnageAuDepart { nom: string; sous: string; attrs: string; choisi: boolean; perd?: string }

/** Le choix de son personnage : les entrées, celui qui est montré (`heros`, `null` : le jeu se présente), son récit, et ce
 *  qui suit (`suite`), l'attribut qui retouche le héros créé (`retoucher`). */
export interface VueDesPersonnages {
  personnages: readonly PersonnageAuDepart[];
  heros: HerosAuDepart | null;
  recit: { titre: string; texte: string };
  suite: string;
  retoucher: string | null;
  refus: string | null;
}

/** Le gabarit des deux écrans du départ. */
export const ORIGINES = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Ce que le kit écrit lui-même au départ d'un héros. */
const MOTS = {
  qui: 'Qui êtes-vous ?', suite: 'Choisir où commencer', retoucher: 'Retoucher ce personnage',
  ou: 'Où commence votre histoire ?', fermees: 'Fermées à ce personnage', parce: 'Ce que cela change pour vous', commencer: 'Commencer ici', revenir: 'Changer de personnage',
};

const entree = (titre: string, sous: string, attrs: string, { choisie = false, fermee = false } = {}): string =>
  `<button type="button" class="gs-debut${choisie ? ' choisi' : ''}${fermee ? ' ferme' : ''}" aria-pressed="${choisie}" ${attrs}><b>${esc(titre)}</b><span>${esc(sous)}</span></button>`;

const alineas = (texte: string): string => texte.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('');

/** Le héros `id` en pied devant le lieu. */
export const herosEnPied = (id: string, d: DessinsDeLHote): string => `<div class="gs-heros">${d.figurine?.(id) ?? ''}</div>`;

/** La forme commune : le titre, la liste, le héros en pied, le récit choisi, l'appel et le geste discret. */
function depart(d: DessinsDeLHote, v: { titre: string; liste: string; heros: HerosAuDepart | null; recit: string; appel: string; discret: string; refus: string | null }): string {
  return `<div class="gs-chrome gs-origines">
    <h1>${v.titre}</h1>
    <div class="gs-debuts">${v.liste}</div>
    ${v.heros ? `${herosEnPied(v.heros.id, d)}<div class="gs-qui"><b>${esc(v.heros.nom)}</b><span>${esc(v.heros.qui)}</span></div>` : ''}
    <article>${v.recit}</article>
    <div class="gs-commencer">${v.refus ? `<p class="gs-refus" role="alert">${esc(v.refus)}</p>` : ''}${v.appel}${v.discret}</div>
  </div>`;
}

const appel = (nom: string, attrs: string): string => `<button type="button" class="gs-appel" ${attrs} data-touche="Entrée">${nom}</button>`;
const discret = (nom: string, attrs: string): string => `<button type="button" class="gs-discret" ${attrs}>${nom}</button>`;

export function personnages({ personnages: tous, heros, recit, suite, retoucher, refus }: VueDesPersonnages, d: DessinsDeLHote): string {
  return depart(d, {
    titre: MOTS.qui, heros, refus,
    liste: tous.map((p) => entree(p.nom, p.sous, `${p.attrs}${p.perd ? ` data-confirme="${esc(p.perd)}"` : ''}`, { choisie: p.choisi })).join(''),
    recit: `<h2>${esc(recit.titre)}</h2>${alineas(recit.texte)}`,
    appel: heros ? appel(MOTS.suite, suite) : '',
    discret: retoucher ? discret(MOTS.retoucher, retoucher) : '',
  });
}

export function origines({ heros, origines: toutes, choisie, refus }: VueDesOrigines, d: DessinsDeLHote): string {
  const [ouvertes, fermees] = [toutes.filter((o) => o.refus === null), toutes.filter((o) => o.refus !== null)];
  const vue = ouvertes.find((o) => o.id === choisie);
  return depart(d, {
    titre: MOTS.ou, heros, refus,
    liste: ouvertes.map((o) => entree(o.titre, o.sousTitre, `data-origine="${esc(o.id)}"`, { choisie: o.id === choisie })).join('')
      + (fermees.length ? `<p>${MOTS.fermees}</p>${fermees.map((o) => entree(o.titre, o.refus!, 'aria-disabled="true"', { fermee: true })).join('')}` : ''),
    recit: vue ? `<h2>${esc(vue.titre)}</h2>${alineas(vue.desc)}${vue.selonLui ? `<h3>${MOTS.parce}</h3><p>${esc(vue.selonLui)}</p>` : ''}` : '',
    appel: appel(MOTS.commencer, `data-commencer="${esc(choisie)}"`),
    discret: discret(MOTS.revenir, 'data-geste="revoir"'),
  });
}
