/**
 * LA COMPAGNIE EN SCÈNE (MyEdO/game#7827) : les membres du groupe debout devant leur lieu, celui que le joueur a choisi et
 * ce qu'il fera sur la route, ce que le groupe emporte. Le fond (`fondDeScene`) est ce que toute fenêtre garde derrière
 * elle : le lieu, assombri, et le héros dont elle parle. Chaînes HTML que dessine `grandeScene.css`.
 */
import type { MarcheurEnScene } from '../../src/hote/enScene';
import { joue, type DessinsDeLHote } from './elements';
import { gesteDeScene, vieEnScene, type OutilDeScene } from './grandeScene';
import { esc } from './kit';
import { herosEnPied } from './origines';

export interface VueDeLaCompagnie {
  membres: readonly MarcheurEnScene[];
  /** Le membre choisi. */
  choisi: string;
  /** Ce que le groupe emporte, en une ligne. */
  bagages: readonly string[];
  /** Les gestes de la page : la fermer, la fiche du membre choisi, le lieu que le groupe tient. */
  outils: readonly OutilDeScene[];
  gestes: readonly OutilDeScene[];
  refus: string | null;
}

/** Les gabarits de la compagnie et du fond d'une fenêtre. */
export const COMPAGNIE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Ce que le kit écrit lui-même à la page de la compagnie. */
const MOTS = { titre: 'Votre compagnie', route: 'Sur la route', sansRoute: 'Nul rôle à tenir : la route se fait sans étape.' };

const membre = ({ id, nom, qui, vie, etats }: MarcheurEnScene, choisi: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon${choisi ? ' choisi' : ''}" data-membre-en-scene="${esc(id)}" aria-pressed="${choisi}"><span class="gs-pied">${d.figurine?.(id) ?? ''}</span><b>${esc(nom)}</b>${qui ? `<span>${esc(qui)}</span>` : ''}${vieEnScene(vie)}${etats.map((e) => `<em class="gs-etat">${esc(e)}</em>`).join('')}</button>`;

const role = (r: MarcheurEnScene['roles'][number]): string =>
  `<button type="button" class="gs-role${r.tenu ? ' choisi' : ''}" aria-pressed="${r.tenu}" ${r.refus === null ? joue(r.jeu) : `aria-disabled="true" data-bulle="${esc(r.refus)}"`}><span>${esc(r.libelle)}</span>${r.competence ? `<em>${esc(r.competence)}</em>` : ''}</button>`;

export function compagnieDeScene(v: VueDeLaCompagnie, d: DessinsDeLHote): string {
  const choisi = v.membres.find((m) => m.id === v.choisi);
  return `<div class="gs-chrome gs-compagnie">
    <h1>${MOTS.titre}</h1><p class="gs-bagages">${v.bagages.map(esc).join(' · ')}</p>
    <nav class="gs-outils">${v.outils.map(gesteDeScene).join('')}</nav>
    <div class="gs-rang" style="--membres:${v.membres.length}">${v.membres.map((m) => membre(m, m.id === v.choisi, d)).join('')}</div>
    ${choisi ? `<section class="gs-ordres"><i class="gs-rayure"></i><h2>${esc(choisi.nom)}</h2><p>${choisi.roles.length ? MOTS.route : MOTS.sansRoute}</p>
      <div class="gs-roles">${choisi.roles.map(role).join('')}</div><div class="gs-outils">${v.gestes.map(gesteDeScene).join('')}</div></section>` : ''}
    ${v.refus ? `<div class="gs-nouvelles"><p class="gs-refus" role="alert">${esc(v.refus)}</p></div>` : ''}
  </div>`;
}

/** Le fond d'une fenêtre : le héros `heros` dont elle parle, en pied ; `null` : le lieu seul. */
export const fondDeScene = ({ heros }: { heros: string | null }, d: DessinsDeLHote): string => `<div class="gs-chrome gs-fond">${heros === null ? '' : herosEnPied(heros, d)}</div>`;
