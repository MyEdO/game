/**
 * LA COMPAGNIE EN SCÈNE (MyEdO/game#7827) : les membres du groupe debout devant leur lieu, celui que le joueur a choisi et
 * ce qu'il porte, ou, au départ d'un voyage (`route`), ce qu'il fera en chemin ; ce que le groupe emporte. Les rôles se
 * rangent par famille, une seule ouverte à la fois. Le fond (`fondDeScene`) est ce que toute fenêtre garde derrière elle :
 * le lieu, assombri, et le héros dont elle parle. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`.
 */
import type { MarcheurEnScene } from '../../src/hote/enScene';
import { joue, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { familleDeScene, ligneDeScene, outilsDeScene, pageDeScene, panneauDeScene, piedDeScene, vieDeScene, type OutilDeScene } from './piecesDeScene';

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
export const compagnonDebout = ({ id, nom, qui, vie, etats, rang }: Pick<MarcheurEnScene, 'id' | 'nom' | 'qui' | 'vie' | 'etats' | 'rang'>, d: DessinsDeLHote): string =>
  `${piedDeScene(id, rang, d)}<b>${esc(nom)}</b>${qui ? `<span>${esc(qui)}</span>` : ''}${vieDeScene(vie)}${etats.map((e) => `<small class="gs-etat">${esc(e)}</small>`).join('')}`;

const membre = (m: MarcheurEnScene, choisi: boolean, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" data-membre-en-scene="${esc(m.id)}" aria-pressed="${choisi}">${compagnonDebout(m, d)}</button>`;

/** Le rang des compagnons `debout`, qui en tient `combien`. */
export const rangDeCompagnons = (debout: string, combien: number): string => `<div class="gs-rang" style="--membres:${combien}">${debout}</div>`;

const role = (r: MarcheurEnScene['roles'][number], effet: string | null): string =>
  ligneDeScene({ nom: r.competence ?? r.libelle, precision: r.refus === null ? effet : null, fermee: r.refus, tenue: r.tenu, attrs: joue(r.jeu) });

/** Une famille de rôles ; l'effet que tous ses rôles partagent s'écrit une fois, en tête. */
function familleDeRoles(nom: string, roles: MarcheurEnScene['roles']): string {
  const commun = roles.length > 1 && roles.every((r) => r.effet === roles[0].effet) ? roles[0].effet : null;
  return familleDeScene({
    groupe: 'roles', nom, combien: roles.filter((r) => r.refus === null).length, precision: commun, ouverte: roles.some((r) => r.tenu),
    lignes: roles.map((r) => role(r, commun === null ? r.effet : null)).join(''),
  });
}

/** Ce que le membre fera sur la route, puis les autres rôles par famille ; le choix du jeu se rend en tête quand il ne le tient pas. */
function rolesDe(roles: MarcheurEnScene['roles']): string {
  const tenu = roles.find((r) => r.tenu);
  return `${tenu ? ligneDeScene({ nom: tenu.libelle, precision: tenu.effet, tenue: true }) : ''}<h3>${MOTS.changer}</h3>
    ${roles.filter((r) => r.famille === null && !r.tenu).map((r) => role(r, null)).join('')}${FAMILLES.flatMap(([f, titre]) => {
      const siens = roles.filter((r) => r.famille === f);
      return siens.length ? [familleDeRoles(titre, siens)] : [];
    }).join('')}`;
}

/** Ce que le membre porte et ce qu'il a dans son sac, chaque nom une fois. */
const affairesDe = ({ porte, sac }: MarcheurEnScene): string => ([[MOTS.porte, porte], [MOTS.sac, sac]] as const)
  .map(([titre, noms]) => `<h3>${titre}</h3><p>${esc([...new Set(noms)].join(', ') || MOTS.rien)}</p>`).join('');

export function compagnieDeScene(v: VueDeLaCompagnie, d: DessinsDeLHote): string {
  const choisi = v.membres.find((m) => m.id === v.choisi);
  return pageDeScene({
    classe: 'gs-compagnie', titre: v.route ? MOTS.route : MOTS.titre, sous: `<p>${v.bagages.map(esc).join(' · ')}</p>`, outils: v.outils, refus: v.refus,
    corps: rangDeCompagnons(v.membres.map((m) => membre(m, m.id === v.choisi, d)).join(''), v.membres.length)
      + (choisi ? panneauDeScene({ titre: choisi.nom, rang: choisi.rang, sousTitre: choisi.qui, corps: (choisi.caractere ? `<p>${esc(choisi.caractere)}</p>` : '') + (v.route ? rolesDe(choisi.roles) : affairesDe(choisi)), pied: outilsDeScene(v.gestes) }, d) : ''),
  });
}

/** Le fond d'une fenêtre : le héros `heros` dont elle parle, en pied ; `null` : le lieu seul. */
export const fondDeScene = ({ heros }: { heros: string | null }, d: DessinsDeLHote): string => `<div class="gs-chrome gs-fond">${heros === null ? '' : piedDeScene(heros, undefined, d)}</div>`;
