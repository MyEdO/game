/**
 * LA GRANDE SCÈNE (MyEdO/game#7827) : le lieu en plein écran, où le joueur marche et parle. Le fil de son histoire en haut
 * à gauche, ses outils en haut à droite, sa compagnie et le lieu au pied ; la conversation, l'interlocuteur en grand, prend
 * le pied de l'écran. Chaînes HTML que dessine `grandeScene.css` ; le plateau et ses noms sont à l'hôte.
 */
import type { EnScene, MarqueDeReponse, ReponseEnScene } from '../../src/hote/enScene';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { enLigne } from './pages';

/** Un geste de la grande scène à sa touche. */
export interface OutilDeScene { touche: string; nom: string; attrs: string; fermee?: string | null }

/** Un membre du groupe au pied de l'écran : son visage, sa santé, ses États, l'attribut qui ouvre sa fiche. */
export interface MembreEnScene { id: string; nom: string; vie: readonly [courant: number, max: number]; etats: readonly string[]; attrs: string }

export interface VueDeLaGrandeScene {
  scene: EnScene;
  outils: readonly OutilDeScene[];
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

const touche = (t: string): string => `<kbd class="gs-touche">${esc(t)}</kbd>`;

/** Un outil de la scène, à sa touche. */
export const gesteDeScene = ({ touche: t, nom, attrs, fermee }: OutilDeScene): string =>
  `<button type="button" class="gs-outil" ${fermee ? `aria-disabled="true" data-bulle="${esc(fermee)}"` : attrs} data-touche="${esc(t)}">${touche(t)}${esc(nom)}</button>`;

const filDeLHistoire = ({ ambition, but }: EnScene, mener: VueDeLaGrandeScene['mener']): string => (ambition || but ? `<div class="gs-fil">
  ${ambition ? `<div class="gs-ambition">${esc(ambition)}</div>` : ''}
  ${but ? `<div class="gs-but">${esc(but.titre)}</div>${but.texte ? `<p class="gs-pourquoi">${esc(but.texte)}</p>` : ''}` : ''}
  ${mener ? `<button type="button" class="gs-aller" ${mener.fermee ? `aria-disabled="true" data-bulle="${esc(mener.fermee)}"` : mener.attrs} data-touche="${esc(mener.touche)}">${touche(mener.touche)}<span>${esc(mener.nom)}</span>${mener.precisions.map((x) => `<em>${esc(x)}</em>`).join('')}</button>` : ''}
</div>` : '');

/** La santé d'un membre, en barre. */
export function vieEnScene([courant, max]: MembreEnScene['vie']): string {
  const part = Math.round((100 * Math.max(0, courant)) / Math.max(1, max));
  return `<span class="gs-vie"><i class="${part < 50 ? 'bas' : ''}" style="width:${part}%"></i></span>`;
}

/** Le premier mot d'un nom, que porte le portrait ; sa bulle le dit entier. */
const prenom = (nom: string): string => nom.split(' ')[0];

const membre = ({ id, nom, vie, etats, attrs }: MembreEnScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-membre" ${attrs} data-bulle="${esc(`${nom} : ${vie.join(' / ')} Blessures${etats.length ? `, ${etats.join(', ')}` : ''}`)}"><span class="gs-rond">${d.portrait(id, 'grand')}</span>${vieEnScene(vie)}${esc(prenom(nom))}${etats.map((e) => `<small class="gs-etat">${esc(e)}</small>`).join('')}</button>`;

const marque = ({ genre, texte }: MarqueDeReponse): string => `<em class="gs-marque-${genre}">${esc(texte)}</em>`;

const reponse = (r: ReponseEnScene, k: number): string => {
  const sous = r.refus ?? r.note;
  return `<button type="button" class="gs-reponse" data-reponse="${esc(r.id)}" data-touche="${k + 1}" ${r.refus !== null ? 'aria-disabled="true"' : 'sujet' in r.jeu ? `data-sujet="${esc(r.jeu.sujet ?? '')}"` : joue(r.jeu)}>${touche(String(k + 1))}<span>${esc(r.texte)}</span><span class="gs-marques">${r.marques.map(marque).join('')}</span>${sous ? `<small>${esc(sous)}</small>` : ''}</button>`;
};

/** Les alinéas d'une réplique : l'italique du Markdown (`*…*`) dit ce qui se voit, non ce qui se dit. */
const replique = (texte: string): string => texte.split(/\n{2,}/).map((p) => {
  const vu = /^\*([^*]+)\*$/.exec(p.trim());
  return vu ? `<p class="gs-vu">${esc(vu[1])}</p>` : `<p>${enLigne(p)}</p>`;
}).join('');

const conversation = ({ orateur, replique: dit, reponses }: NonNullable<EnScene['conversation']>, d: DessinsDeLHote): string => `<section class="gs-conversation${orateur?.visage ? '' : ' sans-visage'}" aria-label="${esc(orateur?.nom ?? '')}">
  ${orateur?.visage ? `<div class="gs-visage">${d.portrait(orateur.id, 'affiche')}</div>` : ''}
  <div class="gs-dit"><i class="gs-rayure"></i>${orateur ? `<h2>${esc(orateur.nom)}</h2>` : ''}<div class="gs-replique">${replique(dit)}</div></div>
  <div class="gs-reponses">${reponses.map(reponse).join('')}</div>
</section>`;

/** La page qui clôt un chapitre : l'Ambition, ce qui la suit, et ses étapes faites. */
const finDeChapitre = ({ ambition, but }: EnScene, { titre, faites, suite }: NonNullable<VueDeLaGrandeScene['chapitre']>): string => `<section class="gs-chapitre" aria-label="${esc(titre)}">
  <div class="gs-page"><i class="gs-rayure"></i>${ambition ? `<div class="gs-ambition">${esc(ambition)}</div>` : ''}<h1>${esc(titre)}</h1>
  ${but ? `<div class="gs-replique">${replique(but.texte)}</div>` : ''}
  <ul>${faites.map((f) => `<li>${enLigne(f)}</li>`).join('')}</ul>
  <button type="button" class="gs-aller" ${suite.attrs} data-touche="${esc(suite.touche)}">${touche(suite.touche)}<span>${esc(suite.nom)}</span></button></div>
</section>`;

export function grandeScene(v: VueDeLaGrandeScene, d: DessinsDeLHote): string {
  const { scene, outils, equipe, pied, nouvelles, refus } = v;
  const parle = scene.conversation;
  if (v.chapitre) return `<div class="gs-chrome parle">${finDeChapitre(scene, v.chapitre)}</div>`;
  const libre = !parle && !v.fenetre;
  const recentes = `<div class="gs-nouvelles" role="status">${nouvelles.map((n) => `<p>${esc(n)}</p>`).join('')}${refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : ''}</div>`;
  return `<div class="gs-chrome${parle ? ' parle' : ''}">
    ${v.fenetre ? '' : filDeLHistoire(scene, libre ? v.mener : null)}
    ${libre ? `<nav class="gs-outils">${outils.map(gesteDeScene).join('')}</nav>` : ''}
    ${libre ? '' : recentes}
    ${parle ? conversation(parle, d) : libre ? `<div class="gs-au-pied">${recentes}<div class="gs-equipe">${equipe.map((m) => membre(m, d)).join('')}</div>
    <div class="gs-lieu">${scene.lieu === null ? '' : `<h1>${esc(scene.lieu)}</h1>`}<p>${esc(scene.quand)} · ${esc(scene.bourse)}</p><div class="gs-outils">${pied.map(gesteDeScene).join('')}</div></div></div>` : ''}
  </div>`;
}
