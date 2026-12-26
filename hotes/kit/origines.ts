/**
 * LE DÉPART D'UN HÉROS (MyEdO/game#7827, #7883), en écrans d'une même forme : où commence l'histoire (`origines`), et
 * qui peut la vivre ; puis qui la vit (`personnages`), un héros prêt ou celui que le joueur crée, ceux à qui elle est fermée
 * et pourquoi ; et celui qu'il compose (`composition`), peuple et métier, toujours debout devant lui. La liste à gauche, le héros en pied devant le lieu, le récit de ce qui est choisi à droite. Chaînes HTML que
 * dessine `grandeScene.css` ; le plateau du fond est à l'hôte.
 */
import type { ChoixDuPersonnage, EntreeDeChoix } from '../../src/hote/herosPrets';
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

/** Le personnage que le joueur compose : le volet ouvert et ses entrées, celles que la choisie ouvre (`sous`), le héros et
 *  son sexe, ce qui se dit de lui. */
export interface VueDeLaComposition {
  volet: 'peuple' | 'metier';
  entrees: readonly EntreeDeChoix[];
  sous: readonly EntreeDeChoix[];
  heros: HerosAuDepart;
  sexe: 'M' | 'F';
  recit: { titre: string; texte: string };
  forts: readonly string[];
  porte: readonly string[];
  selonLui: string | null;
  commencer: string;
  retoucher: string;
  refus: string | null;
}

/** Le gabarit des écrans du départ. */
export const ORIGINES = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Ce que le kit écrit lui-même au départ d'un héros. */
const MOTS = {
  ou: 'Où commence votre histoire ?', vivre: 'Qui peut la vivre', chacun: 'Tout le monde.', suite: 'Choisir mon personnage',
  qui: 'Qui êtes-vous ?', fermes: 'Cette histoire n’est pas la leur', prets: 'Personnages prêts', parce: 'Ce que cela change pour vous', retoucher: 'Retoucher ce personnage', commencer: 'Commencer', revenir: 'Changer d’histoire',
  peuple: 'Peuple', metier: 'Métier', nom: 'Nom', autreNom: 'Autre nom', M: 'Homme', F: 'Femme', forts: 'Points forts', porte: 'Sur soi', prendrePret: 'Personnages prêts', regler: 'Tout régler moi-même',
};

const entree = (titre: string, sous: string, attrs: string, { choisie = false, fermee = false } = {}): string =>
  `<button type="button" class="gs-debut${choisie ? ' choisi' : ''}${fermee ? ' ferme' : ''}" aria-pressed="${choisie}" ${attrs}><b>${esc(titre)}</b><span>${esc(sous)}</span></button>`;

const alineas = (texte: string): string => texte.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('');

/** Le héros `id` en pied devant le lieu. */
export const herosEnPied = (id: string, d: DessinsDeLHote): string => `<div class="gs-heros">${d.figurine?.(id) ?? ''}</div>`;

/** La forme commune : le titre, la liste, le héros en pied, le récit choisi, l'appel et le geste discret. */
function depart(d: DessinsDeLHote, v: { titre: string; liste: string; heros: HerosAuDepart | null; nom?: string; recit: string; appel: string; discret: string; refus: string | null }): string {
  return `<div class="gs-chrome gs-origines">
    <h1>${v.titre}</h1>
    <div class="gs-debuts" data-defile="debuts">${v.liste}</div>
    ${v.heros ? `${herosEnPied(v.heros.id, d)}<div class="gs-qui">${v.nom ?? `<b>${esc(v.heros.nom)}</b>`}<span>${esc(v.heros.qui)}</span></div>` : ''}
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

const entreeDeChoix = (choix: ChoixDuPersonnage, { id, nom, choisie }: EntreeDeChoix, classe: string): string =>
  `<button type="button" class="${classe}${choisie ? ' choisi' : ''}" aria-pressed="${choisie}" data-choix="${choix}" data-choisi="${esc(id)}"><b>${esc(nom)}</b></button>`;

export function composition({ volet, entrees, sous, heros, sexe, recit, forts, porte, selonLui, commencer, retoucher, refus }: VueDeLaComposition, d: DessinsDeLHote): string {
  const [choix, dedans] = volet === 'peuple' ? (['espece', 'espece'] as const) : (['classe', 'carriere'] as const);
  return depart(d, {
    titre: MOTS.qui, heros, refus,
    liste: `<div class="gs-volets">${(['peuple', 'metier'] as const).map((v) => `<button type="button" class="${v === volet ? 'choisi' : ''}" aria-pressed="${v === volet}" data-volet-du-heros="${v}">${MOTS[v]}</button>`).join('')}</div>`
      + entrees.map((e) => entreeDeChoix(choix, e, 'gs-debut') + (e.choisie && sous.length ? `<div class="gs-sous">${sous.map((s) => entreeDeChoix(dedans, s, 'gs-metier')).join('')}</div>` : '')).join(''),
    nom: `<input type="text" data-champ="nom-du-heros" maxlength="40" aria-label="${MOTS.nom}" style="--lettres:${Math.max(1, heros.nom.length)}" value="${esc(heros.nom)}">`
      + `<div class="gs-sexe">${(['F', 'M'] as const).map((s) => entreeDeChoix('sexe', { id: s, nom: MOTS[s], choisie: s === sexe }, '')).join('')}<button type="button" data-geste="autre-nom"><b>${MOTS.autreNom}</b></button></div>`,
    recit: `<h2>${esc(recit.titre)}</h2>${alineas(recit.texte)}${selonLui ? rubrique(MOTS.parce, selonLui) : ''}${rubrique(MOTS.forts, forts.join(', '))}${rubrique(MOTS.porte, porte.join(', '))}`,
    appel: appel(MOTS.commencer, `data-commencer="${esc(commencer)}"`),
    discret: discret(MOTS.regler, retoucher) + discret(MOTS.prendrePret, `data-origine-dite="${esc(commencer)}"`),
  });
}
