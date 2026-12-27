/**
 * LA GRANDE SCÈNE (MyEdO/game#7827) : le lieu en plein écran, où le joueur marche et parle. Le fil de son histoire en haut
 * à gauche, ses outils en haut à droite, sa compagnie et le lieu au pied ; la conversation, l'interlocuteur en grand, prend
 * le pied de l'écran. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css` ; le plateau et ses noms sont à l'hôte.
 */
import type { EnScene, MarcheurEnScene, MarqueDeReponse, ReponseEnScene } from '../../src/hote/enScene';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { enLigne } from './pages';
import { appelDeScene, bourseDeScene, ligneDeScene, outilsDeScene, panneauDeScene, rondDeScene, vieDeScene, type OutilDeScene } from './piecesDeScene';

/** Un membre du groupe au pied de l'écran : son visage, sa santé, ses États, l'attribut qui ouvre sa fiche. */
export interface MembreEnScene extends Pick<MarcheurEnScene, 'id' | 'nom' | 'vie' | 'rang'> { etats: readonly string[]; attrs: string }

export interface VueDeLaGrandeScene {
  scene: EnScene;
  outils: readonly OutilDeScene[];
  bourse: Parameters<typeof bourseDeScene>[0];
  equipe: readonly MembreEnScene[];
  /** Les gestes au pied : la nuit, la ville. */
  pied: readonly OutilDeScene[];
  /** Ce qui mène au but : le départ vers son lieu, ce qu'il coûte, ou, sur place, qui aborder. */
  mener: (OutilDeScene & { precisions: readonly string[] }) | null;
  /** La fin d'un chapitre, le temps qu'on la lise : son titre, ce que le groupe a fait, le geste qui la ferme. */
  chapitre: { titre: string; faites: readonly string[]; suite: OutilDeScene } | null;
  /** Une fenêtre tient le pied de l'écran : le groupe, le lieu et les outils s'effacent. */
  fenetre: boolean;
  /** Ce qui vient d'arriver, la plus neuve en dernier. */
  nouvelles: readonly string[];
  refus: string | null;
}

/** Le gabarit de la grande scène. */
export const GRANDE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Le fil de l'histoire : l'Ambition, ce qu'il faut faire et pourquoi, le geste qui y mène. */
export const filDeLHistoire = ({ ambition, but }: Pick<EnScene, 'ambition' | 'but'>, mener: VueDeLaGrandeScene['mener']): string => (ambition || but || mener ? `<div class="gs-fil">
  ${ambition ? `<div class="gs-ambition">${esc(ambition)}</div>` : ''}
  ${but ? `<div class="gs-but">${esc(but.titre)}</div>${but.texte ? `<p class="gs-pourquoi">${esc(but.texte)}</p>` : ''}` : ''}
  ${mener ? appelDeScene({ ...mener, precision: mener.precisions.join(' · ') }) : ''}
</div>` : '');

/** Le premier mot d'un nom, que porte le portrait ; sa bulle le dit entier. */
const prenom = (nom: string): string => nom.split(' ')[0];

const membre = ({ id, nom, vie, etats, rang, attrs }: MembreEnScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-membre" ${attrs} data-bulle="${esc(`${nom} : ${vie.join(' / ')} Blessures${etats.length ? `, ${etats.join(', ')}` : ''}`)}">${rondDeScene(id, rang, d)}${vieDeScene(vie)}${esc(prenom(nom))}${etats.map((e) => `<small class="gs-etat">${esc(e)}</small>`).join('')}</button>`;

/** Le groupe au pied de l'écran. */
export const membresAuPied = (equipe: readonly MembreEnScene[], d: DessinsDeLHote): string => `<div class="gs-equipe">${equipe.map((m) => membre(m, d)).join('')}</div>`;

const marque = ({ genre, texte }: MarqueDeReponse): string => `<em class="gs-marque-${genre}">${esc(texte)}</em>`;

const reponse = (r: ReponseEnScene, k: number): string => ligneDeScene({
  nom: r.texte, touche: String(k + 1), marques: r.marques.map(marque).join(''), precision: r.refus === null ? r.note : null, fermee: r.refus,
  attrs: 'sujet' in r.jeu ? `data-sujet="${esc(r.jeu.sujet ?? '')}"` : joue(r.jeu), designe: `data-reponse="${esc(r.id)}"`,
});

/** Les alinéas d'une réplique : l'italique du Markdown (`*…*`) dit ce qui se voit, non ce qui se dit. */
const replique = (texte: string): string => texte.split(/\n{2,}/).map((p) => {
  const vu = /^\*([^*]+)\*$/.exec(p.trim());
  return vu ? `<p class="gs-vu">${esc(vu[1])}</p>` : `<p>${enLigne(p)}</p>`;
}).join('');

const conversation = ({ orateur, replique: dit, reponses }: NonNullable<EnScene['conversation']>, d: DessinsDeLHote): string => `<div class="gs-conversation${orateur?.visage ? '' : ' sans-visage'}">
  ${orateur?.visage ? `<div class="gs-visage">${d.portrait(orateur.id, 'affiche')}</div>` : ''}
  ${panneauDeScene({ titre: orateur?.nom, corps: `<div class="gs-replique">${replique(dit)}</div>`, pied: reponses.map(reponse).join('') }, d)}
</div>`;

/** La page qui clôt un chapitre : l'Ambition, ce qui la suit, et ses étapes faites. */
const finDeChapitre = ({ ambition, but }: EnScene, { titre, faites, suite }: NonNullable<VueDeLaGrandeScene['chapitre']>, d: DessinsDeLHote): string => `<div class="gs-chapitre">${panneauDeScene({
  titre, sousTitre: ambition, pied: appelDeScene(suite),
  corps: `${but ? `<div class="gs-replique">${replique(but.texte)}</div>` : ''}<ul>${faites.map((f) => `<li>${enLigne(f)}</li>`).join('')}</ul>`,
}, d)}</div>`;

export function grandeScene(v: VueDeLaGrandeScene, d: DessinsDeLHote): string {
  const { scene, outils, equipe, pied, nouvelles, refus } = v;
  const parle = scene.conversation;
  if (v.chapitre) return `<div class="gs-chrome parle">${finDeChapitre(scene, v.chapitre, d)}</div>`;
  const libre = !parle && !v.fenetre;
  const recentes = `<div class="gs-nouvelles" role="status">${nouvelles.map((n) => `<p>${esc(n)}</p>`).join('')}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}</div>`;
  return `<div class="gs-chrome${parle ? ' parle' : ''}">
    ${v.fenetre ? '' : filDeLHistoire(scene, libre ? v.mener : null)}
    ${libre ? bourseDeScene(v.bourse, d) + outilsDeScene(outils) : ''}
    ${libre ? '' : recentes}
    ${parle ? conversation(parle, d) : libre ? `<div class="gs-au-pied">${recentes}${membresAuPied(equipe, d)}
    <div class="gs-lieu">${scene.lieu === null ? '' : `<h1>${esc(scene.lieu)}</h1>`}<p>${esc(scene.quand)}</p>${outilsDeScene(pied)}</div></div>` : ''}
  </div>`;
}
