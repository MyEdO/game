/**
 * LA GRANDE SCÈNE (MyEdO/game#7827) : le lieu en plein écran, où le joueur marche et parle. Le fil de son histoire en haut
 * à gauche, sa compagnie, le lieu et ses gestes au pied ; la conversation, l'interlocuteur en grand, prend
 * le pied de l'écran. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css` ; le plateau et ses noms sont à l'hôte.
 */
import type { EnScene, MarcheurEnScene, MarqueDeReponse, ReponseEnScene } from '../../src/hote/enScene';
import type { fouilleEnScene, Trouvaille } from '../../src/hote/gainsEnScene';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { separateur } from './listes';
import { metierDeScene, type VueDuMetier } from './metierDeScene';
import { momentDeScene } from './momentDeScene';
import { enLigne } from './pages';
import {
  carteDeScene,
  appelDeScene,
  barreDeScene,
  ligneDeScene,
  outilsDeScene,
  panneauDeScene,
  rondDeScene,
  vieDeScene,
  type CarteDeScene,
  type GesteDeScene,
  type GroupeDeScene,
  type OutilDeScene,
  gainsDeScene,
  bourseDeScene,
} from './piecesDeScene';

/** Un membre du groupe au pied de l'écran : son visage, sa santé, ses États, l'attribut qui ouvre sa fiche. */
export interface MembreEnScene extends Pick<MarcheurEnScene, 'id' | 'nom' | 'vie' | 'rang'> { etats: readonly string[]; attrs: string }

export interface VueDeLaGrandeScene {
  scene: EnScene;
  equipe: readonly MembreEnScene[];
  /** La bourse, en haut, quand la semaine se compte. */
  bourse: Parameters<typeof bourseDeScene>[0] | null;
  /** Les gestes au pied : ceux que le projet y montre, puis ce qui range les autres. */
  pied: readonly (OutilDeScene | GroupeDeScene)[];
  /** Ce qui mène au but : le départ vers son lieu, ce qu'il coûte, ou, sur place, qui aborder. */
  mener: (OutilDeScene & { precisions: readonly string[] }) | null;
  /** Ce que le groupe a à choisir, sous son `titre` s'il en a un : sa semaine, vue de son camp ; la piste qu'il suit. */
  choix: { titre?: string; cartes: readonly CarteDeScene[] } | null;
  /** La fin d'un chapitre, le temps qu'on la lise : son titre, ce que le groupe a fait, le geste qui la ferme. */
  chapitre: { titre: string; faites: readonly string[]; suite: OutilDeScene } | null;
  /** Le métier qu'on vient d'ouvrir au meneur, le temps qu'il choisisse. */
  metier: VueDuMetier | null;
  /** Une fenêtre tient le pied de l'écran : le groupe, le lieu et les outils s'effacent. */
  fenetre: boolean;
  /** Ce qui vient d'arriver, la plus neuve en dernier. */
  nouvelles: readonly string[];
  /** Ce que l'un des siens vient de trouver au site où le groupe est entré. */
  trouvaille: Trouvaille | null;
  /** La fouille de la semaine, le temps qu'on la lise : son lieu, la bataille qu'elle suit (`apres`), ce qu'il était devenu et sa gravure, ce qu'on y a pris, le geste qui la ferme. */
  fouille: (Omit<NonNullable<ReturnType<typeof fouilleEnScene>>, 'lieu'> & { lieu: string; apres: string | null; suite: OutilDeScene }) | null;
  refus: string | null;
  /** Le geste qui répond à ce refus. */
  remede?: GesteDeScene | null;
}

/** Ce que le groupe a devant lui, à côté de ses objectifs plus lointains, que dit son journal. */
const MOT_DU_BUT = 'À faire';
/** Le fil de l'histoire : ce qu'il faut faire, et pourquoi au survol ; l'Ambition à défaut. */
export const filDeLHistoire = ({ ambition, but }: Pick<EnScene, 'ambition' | 'but'>): string =>
  (but ? `<div class="gs-fil"><small>${MOT_DU_BUT}</small><div class="gs-but"${but.texte ? ` data-bulle="${esc(but.texte)}"` : ''}>${esc(but.titre)}</div></div>` : ambition ? `<div class="gs-fil"><div class="gs-ambition">${esc(ambition)}</div></div>` : '');

/** Où en est le groupe, au-dessus des gestes rangés : sa bourse, puis son Ambition. */
export const affairesDuGroupe = ({ ambition, but }: Pick<EnScene, 'ambition' | 'but'>, bourse: Parameters<typeof bourseDeScene>[0], d: DessinsDeLHote): string =>
  `${bourseDeScene(bourse, d)}${but && ambition ? `<div class="gs-ambition">${esc(ambition)}</div>` : ''}`;

/** Le premier mot d'un nom, que porte le portrait ; sa bulle le dit entier. */
const prenom = (nom: string): string => nom.split(' ')[0];

const membre = ({ id, nom, vie, etats, rang, attrs }: MembreEnScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-membre" ${attrs} data-bulle="${esc(`${nom} : ${vie.join(' / ')} Blessures${etats.length ? `, ${etats.join(', ')}` : ''}`)}">${rondDeScene(id, rang, d)}${vieDeScene(vie)}<span class="gs-prenom">${esc(prenom(nom))}</span>${etats.map((e) => `<small class="gs-etat">${esc(e)}</small>`).join('')}</button>`;

/** Le groupe au pied de l'écran. */
export const membresAuPied = (equipe: readonly MembreEnScene[], d: DessinsDeLHote): string => `<div class="gs-equipe">${equipe.map((m) => membre(m, d)).join('')}</div>`;

const marque = ({ genre, texte }: MarqueDeReponse): string => `<em class="gs-marque-${genre}">${esc(texte)}</em>`;

const reponse = (r: ReponseEnScene, k: number): string => ligneDeScene({
  nom: r.texte, touche: String(k + 1), marques: r.marques.map(marque).join(''), precision: r.refus === null ? r.note : null, fermee: r.refus,
  attrs: 'sujet' in r.jeu ? `data-sujet="${esc(r.jeu.sujet ?? '')}"` : joue(r.jeu), designe: `data-reponse="${esc(r.id)}"`,
});

/** Les réponses d'une conversation, chacune à sa touche. */
export const reponsesDeScene = (reponses: readonly ReponseEnScene[]): string => reponses.map(reponse).join('');

/** Les alinéas d'une réplique : l'italique du Markdown (`*…*`) dit ce qui se voit, non ce qui se dit. */
const alineas = (texte: string): string => texte.split(/\n{2,}/).map((p) => {
  const vu = /^\*([^*]+)\*$/.exec(p.trim());
  return vu ? `<p class="gs-vu">${esc(vu[1])}</p>` : `<p>${enLigne(p)}</p>`;
}).join('');
/** Ce qui se dit. */
export const repliqueDeScene = (texte: string): string => `<div class="gs-replique">${alineas(texte)}</div>`;

const trouve = ({ par, gains }: NonNullable<VueDeLaGrandeScene['trouvaille']>, d: DessinsDeLHote): string =>
  `<div class="gs-trouvaille"><div>${rondDeScene(par.id, undefined, d)}<span><b>${esc(par.nom)}</b> a trouvé</span></div>${gainsDeScene(gains, d)}</div>`;

const conversation = ({ orateur, site, replique: dit, reponses }: NonNullable<EnScene['conversation']>, trouvaille: VueDeLaGrandeScene['trouvaille'], recentes: string, d: DessinsDeLHote): string => `<div class="gs-conversation${orateur?.visage ? '' : ' sans-visage'}">${recentes}
  ${orateur?.visage ? `<div class="gs-visage">${d.portrait(orateur.id, 'affiche')}</div>` : ''}
  ${panneauDeScene({ titre: orateur?.nom ?? site, corps: `${dit ? repliqueDeScene(dit) : ''}${trouvaille ? trouve(trouvaille, d) : ''}`, pied: reponsesDeScene(reponses) }, d)}
</div>`;

/** La page qui clôt un chapitre : l'Ambition, ce qui la suit, et ses étapes faites. */
const finDeChapitre = ({ ambition, but }: EnScene, { titre, faites, suite }: NonNullable<VueDeLaGrandeScene['chapitre']>, d: DessinsDeLHote): string => `<div class="gs-chapitre">${panneauDeScene({
  titre, sousTitre: ambition, pied: appelDeScene(suite),
  corps: `${but ? repliqueDeScene(but.texte) : ''}<ul>${faites.map((f) => `<li>${enLigne(f)}</li>`).join('')}</ul>`,
}, d)}</div>`;

/** Les points d'une face de dé, sur une grille de trois. */
const POINTS: Readonly<Record<number, readonly (readonly [number, number])[]>> = {
  1: [[1, 1]], 2: [[0, 0], [2, 2]], 3: [[0, 0], [1, 1], [2, 2]], 4: [[0, 0], [2, 0], [0, 2], [2, 2]], 5: [[0, 0], [2, 0], [1, 1], [0, 2], [2, 2]], 6: [[0, 0], [2, 0], [0, 1], [2, 1], [0, 2], [2, 2]],
};
const de = (face: number): string =>
  `<svg viewBox="0 0 40 40" role="img" aria-label="${face}"><rect x="2" y="2" width="36" height="36" rx="7"/>${POINTS[face].map(([x, y]) => `<circle cx="${11 + 9 * x}" cy="${11 + 9 * y}" r="3.6"/>`).join('')}</svg>`;

/** La main de dés de la fouille : chaque dé sous qui l'a jeté, les égaux en avant, et ce que vaut leur somme. */
const laMain = ({ des, gain }: NonNullable<NonNullable<VueDeLaGrandeScene['fouille']>['main']>, d: DessinsDeLHote): string =>
  `<div class="gs-main"><ul>${des.map(({ face, par, egal }) => `<li${egal ? ' class="egal"' : ''}>${par ? rondDeScene(par, undefined, d) : '<i class="gs-de-plus" data-bulle="Un dé de plus">+1</i>'}${de(face)}</li>`).join('')}</ul>${gainsDeScene([gain], d)}</div>`;

/** Ce que la fouille de la semaine a donné. */
const laFouille = ({ titre, lieu, apres, dits, gravure, main, trouvaille, suite }: NonNullable<VueDeLaGrandeScene['fouille']>, d: DessinsDeLHote): string => momentDeScene({
  gravure, titre, sousTitre: `La fouille · ${lieu}`, suite, dits: [...(apres ? [apres] : []), ...dits], corps: (main ? laMain(main, d) : '') + (trouvaille ? trouve(trouvaille, d) : ''),
}, d);

export function grandeScene(v: VueDeLaGrandeScene, d: DessinsDeLHote): string {
  const { scene, equipe, pied, nouvelles, refus } = v;
  const parle = scene.conversation;
  if (v.fouille) return laFouille(v.fouille, d);
  if (v.metier) return metierDeScene(v.metier, d);
  if (v.chapitre) return `<div class="gs-chrome parle">${finDeChapitre(scene, v.chapitre, d)}</div>`;
  const libre = !parle && !v.fenetre;
  const recentes = `<div class="gs-nouvelles" role="status">${nouvelles.map((n) => `<p>${esc(n)}</p>`).join('')}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}${refus && v.remede ? outilsDeScene([v.remede]) : ''}</div>`;
  return `<div class="gs-chrome${parle ? ' parle' : ''}">
    ${v.fenetre ? '' : filDeLHistoire(scene)}
    ${libre && v.bourse ? bourseDeScene(v.bourse, d) : ''}
    ${v.fenetre && !parle ? recentes : ''}
    ${parle ? conversation(parle, v.trouvaille, recentes, d) : libre ? `<div class="gs-au-pied">${recentes}${membresAuPied(equipe, d)}
    <div class="gs-lieu">${scene.lieu === null ? '' : `<h1>${esc(scene.lieu)}</h1>`}<p>${[scene.etage, scene.quand].flatMap((x) => (x ? [esc(x)] : [])).join(separateur())}</p>${v.choix ? `<div class="gs-de-la-semaine">${v.choix.titre ? `<h3>${esc(v.choix.titre)}</h3>` : ''}<div>${v.choix.cartes.map((a) => carteDeScene(a, d)).join('')}</div></div>` : ''}${v.mener ? appelDeScene({ ...v.mener, precision: v.mener.precisions.join(' · ') }) : ''}${barreDeScene(pied, d)}</div></div>` : ''}
  </div>`;
}
