/**
 * LE DÉPART D'UN HÉROS (MyEdO/game#7827, #7883), en deux écrans d'une même forme : où commence l'histoire (`origines`), et
 * qui peut la vivre ; puis qui la vit (`personnages`), un héros prêt ou celui que le joueur crée, ceux à qui elle est fermée
 * et pourquoi. La liste à gauche, le héros en pied devant le lieu, le récit de ce qui est choisi à droite. Chaînes HTML que
 * dessine `grandeScene.css` ; le plateau du fond est à l'hôte.
 */
import type { OrigineAChoisir } from '../../src/hote/joueurDeCampagne';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';

/** Le héros montré : son nom, et ce qu'il est en une ligne. */
export interface HerosAuDepart { id: string; nom: string; qui: string }

/** Le choix d'une origine, avant tout personnage. */
export interface VueDesOrigines {
  origines: readonly OrigineAChoisir[];
  /** L'origine montrée. */
  choisie: string;
  refus: string | null;
}

/** Une entrée de la liste des personnages : son nom, une ligne sous lui, l'attribut qui la choisit ; fermée par `refus`. */
export interface PersonnageAuDepart { nom: string; sous: string; attrs: string; choisi: boolean; perd?: string; refus?: string }

/** Le choix de son personnage : les entrées, celui qui est montré (`heros`, `null` : l'origine se rappelle), son récit et ce
 *  que l'origine y gagne (`selonLui`), l'origine où il commence (`commencer`), l'attribut qui retouche le héros créé
 *  (`retoucher`). */
export interface VueDesPersonnages {
  personnages: readonly PersonnageAuDepart[];
  heros: HerosAuDepart | null;
  recit: { titre: string; texte: string };
  selonLui: string | null;
  commencer: string;
  retoucher: string | null;
  refus: string | null;
}

/** Le gabarit des deux écrans du départ. */
export const ORIGINES = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Ce que le kit écrit lui-même au départ d'un héros. */
const MOTS = {
  ou: 'Où commence votre histoire ?', vivre: 'Qui peut la vivre', chacun: 'Tout le monde.', suite: 'Choisir mon personnage',
  qui: 'Qui êtes-vous ?', fermes: 'Cette histoire n’est pas la leur', prets: 'Personnages prêts', parce: 'Ce que cela change pour vous', retoucher: 'Retoucher ce personnage', commencer: 'Commencer', revenir: 'Changer d’histoire',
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

const rubrique = (nom: string, texte: string): string => `<h3>${nom}</h3><p>${esc(texte)}</p>`;

export function origines({ origines: toutes, choisie, refus }: VueDesOrigines, d: DessinsDeLHote): string {
  const vue = toutes.find((o) => o.id === choisie);
  return depart(d, {
    titre: MOTS.ou, heros: null, refus,
    liste: toutes.map((o) => entree(o.titre, o.sousTitre, `data-origine="${esc(o.id)}"`, { choisie: o === vue })).join(''),
    recit: vue ? `<h2>${esc(vue.titre)}</h2>${alineas(vue.desc)}${rubrique(MOTS.vivre, vue.reserve ?? MOTS.chacun)}${vue.reserve && vue.prets.length ? rubrique(MOTS.prets, vue.prets.join(', ')) : ''}` : '',
    appel: appel(MOTS.suite, `data-origine-dite="${esc(choisie)}"`),
    discret: '',
  });
}

export function personnages({ personnages: tous, heros, recit, selonLui, commencer, retoucher, refus }: VueDesPersonnages, d: DessinsDeLHote): string {
  const [ouverts, fermes] = [tous.filter((p) => !p.refus), tous.filter((p) => p.refus)];
  return depart(d, {
    titre: MOTS.qui, heros, refus,
    liste: ouverts.map((p) => entree(p.nom, p.sous, `${p.attrs}${p.perd ? ` data-confirme="${esc(p.perd)}"` : ''}`, { choisie: p.choisi })).join('')
      + (fermes.length ? `<p>${MOTS.fermes}</p>${fermes.map((p) => entree(p.nom, p.sous, `aria-disabled="true" title="${esc(p.refus!)}"`, { fermee: true })).join('')}` : ''),
    recit: `<h2>${esc(recit.titre)}</h2>${alineas(recit.texte)}${selonLui ? rubrique(MOTS.parce, selonLui) : ''}`,
    appel: heros ? appel(MOTS.commencer, `data-commencer="${esc(commencer)}"`) : '',
    discret: (retoucher ? discret(MOTS.retoucher, retoucher) : '') + discret(MOTS.revenir, 'data-origine-dite=""'),
  });
}
