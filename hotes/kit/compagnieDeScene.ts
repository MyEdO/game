/**
 * LA COMPAGNIE EN SCÈNE (MyEdO/game#7827) : les membres du groupe debout devant leur lieu, celui que le joueur a choisi et
 * ce qu'il porte, ou, au départ d'un voyage (`route`), ce qu'il fera en chemin ; ce que le groupe emporte. Les rôles se rangent par famille, une seule ouverte à la fois. Le fond (`fondDeScene`) est ce que toute fenêtre garde derrière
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
  /** Le groupe se prépare à la route : ses membres montrent leurs rôles, et non ce qu'ils portent. */
  route: boolean;
  /** Ce que le groupe emporte, en une ligne. */
  bagages: readonly string[];
  /** Les gestes de la page : la fermer, la fiche du membre choisi. */
  outils: readonly OutilDeScene[];
  gestes: readonly OutilDeScene[];
  refus: string | null;
}

/** Les gabarits de la compagnie et du fond d'une fenêtre. */
export const COMPAGNIE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

/** Ce que le kit écrit lui-même à la page de la compagnie. */
const MOTS = { titre: 'Votre compagnie', route: 'Qui fait quoi sur la route', changer: 'Lui donner un autre rôle', porte: 'Sur soi', sac: 'Dans son sac', rien: 'Rien' };
/** Les familles de rôles, dans l'ordre où la page les range, et ce qu'elles disent d'elles. */
const FAMILLES = [['marche', 'Aider le groupe'], ['vivres', 'Trouver à manger'], ['exercice', 'S’entraîner']] as const;

/** Un membre du groupe en pied, son nom, son métier, ses Blessures et ses États. */
export const compagnonDebout = ({ id, nom, qui, vie, etats }: Pick<MarcheurEnScene, 'id' | 'nom' | 'qui' | 'vie' | 'etats'>, d: DessinsDeLHote): string =>
  `<span class="gs-pied">${d.figurine?.(id) ?? ''}</span><b>${esc(nom)}</b>${qui ? `<span>${esc(qui)}</span>` : ''}${vieEnScene(vie)}${etats.map((e) => `<em class="gs-etat">${esc(e)}</em>`).join('')}`;

const membre = (m: MarcheurEnScene, choisi: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon${choisi ? ' choisi' : ''}" data-membre-en-scene="${esc(m.id)}" aria-pressed="${choisi}">${compagnonDebout(m, d)}</button>`;

const role = (r: MarcheurEnScene['roles'][number], effet: string): string =>
  `<button type="button" class="gs-role${r.tenu ? ' choisi' : ''}" aria-pressed="${r.tenu}" ${r.refus === null ? joue(r.jeu) : 'aria-disabled="true"'}><span>${esc(r.competence ?? r.libelle)}</span>${effet || r.refus ? `<small>${esc(r.refus ?? effet)}</small>` : ''}</button>`;

/** Une famille de rôles, repliée sous son nom ; l'effet que tous ses rôles partagent s'écrit une fois, en tête. */
function familleDeRoles(titre: string, roles: MarcheurEnScene['roles']): string {
  const commun = roles.length > 1 && roles.every((r) => r.effet === roles[0].effet) ? roles[0].effet : null;
  return `<details class="gs-famille" name="roles"${roles.some((r) => r.tenu) ? ' open' : ''}><summary><span>${titre}</span><em>${roles.filter((r) => r.refus === null).length}</em></summary>
    ${commun ? `<p>${esc(commun)}</p>` : ''}${roles.map((r) => role(r, commun === null ? r.effet ?? '' : '')).join('')}</details>`;
}

/** Ce que le membre fera sur la route, puis les autres rôles par famille ; le choix du jeu se rend en tête quand il ne le tient pas. */
function rolesDe(roles: MarcheurEnScene['roles']): string {
  const tenu = roles.find((r) => r.tenu);
  return `${tenu ? `<div class="gs-tenu"><b>${esc(tenu.libelle)}</b>${tenu.effet ? `<p>${esc(tenu.effet)}</p>` : ''}</div>` : ''}<h3>${MOTS.changer}</h3>
    <div class="gs-roles">${roles.filter((r) => r.famille === null && !r.tenu).map((r) => role(r, '')).join('')}${FAMILLES.flatMap(([f, titre]) => {
      const siens = roles.filter((r) => r.famille === f);
      return siens.length ? [familleDeRoles(titre, siens)] : [];
    }).join('')}</div>`;
}

/** Ce que le membre porte et ce qu'il a dans son sac, chaque nom une fois. */
const affairesDe = ({ porte, sac }: MarcheurEnScene): string => ([[MOTS.porte, porte], [MOTS.sac, sac]] as const)
  .map(([titre, noms]) => `<h3>${titre}</h3><p class="gs-affaires">${esc([...new Set(noms)].join(', ') || MOTS.rien)}</p>`).join('');

export function compagnieDeScene(v: VueDeLaCompagnie, d: DessinsDeLHote): string {
  const choisi = v.membres.find((m) => m.id === v.choisi);
  return `<div class="gs-chrome gs-compagnie">
    <h1>${v.route ? MOTS.route : MOTS.titre}</h1><p class="gs-bagages">${v.bagages.map(esc).join(' · ')}</p>
    <nav class="gs-outils">${v.outils.map(gesteDeScene).join('')}</nav>
    <div class="gs-rang" style="--membres:${v.membres.length}">${v.membres.map((m) => membre(m, m.id === v.choisi, d)).join('')}</div>
    ${choisi ? `<section class="gs-ordres"><i class="gs-rayure"></i><h2>${esc(choisi.nom)}</h2>${choisi.qui ? `<p>${esc(choisi.qui)}</p>` : ''}${choisi.caractere ? `<p class="gs-affaires">${esc(choisi.caractere)}</p>` : ''}
      ${v.route ? rolesDe(choisi.roles) : affairesDe(choisi)}<div class="gs-outils">${v.gestes.map(gesteDeScene).join('')}</div></section>` : ''}
    ${v.refus ? `<div class="gs-nouvelles"><p class="gs-refus" role="alert">${esc(v.refus)}</p></div>` : ''}
  </div>`;
}

/** Le fond d'une fenêtre : le héros `heros` dont elle parle, en pied ; `null` : le lieu seul. */
export const fondDeScene = ({ heros }: { heros: string | null }, d: DessinsDeLHote): string => `<div class="gs-chrome gs-fond">${heros === null ? '' : herosEnPied(heros, d)}</div>`;
