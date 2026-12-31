/**
 * LE DÉPART D'UN HÉROS (MyEdO/game#7827, #7883), en écrans d'une même forme : où commence l'histoire (`origines`), et
 * qui peut la vivre ; puis qui la vit (`personnages`), un héros prêt ou celui que le joueur crée, ceux à qui elle est fermée
 * et pourquoi ; et celui qu'il compose (`composition`), peuple et métier, toujours debout devant lui. La liste à gauche, le héros en pied devant le lieu, le récit de ce qui est
 * choisi à droite. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css` ; le plateau du fond est à l'hôte.
 */
import type { ChoixDuPersonnage, EntreeDeChoix } from '../../src/hote/herosPrets';
import type { OrigineAChoisir } from '../../src/hote/joueurDeCampagne';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene,
  ligneDeScene,
  modesDeScene,
  ongletsDeScene,
  outilsDeScene,
  pageDeScene,
  panneauDeScene,
  piedDeScene,
  type GesteDeScene,
  type ValeurDeScene,
} from './piecesDeScene';

/** Le héros montré : son nom, et ce qu'il est en une ligne. */
export interface HerosAuDepart { id: string; nom: string; qui: string }

/** Le choix d'une origine, avant tout personnage. */
export interface VueDesOrigines {
  origines: readonly OrigineAChoisir[];
  /** L'origine montrée. */
  choisie: string;
  /** Le geste qui rend la page d'où ce départ s'est ouvert, `null` sans elle. */
  retour: { nom: string; attrs: string } | null;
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

const alineas = (texte: string): string => texte.split(/\n{2,}/).map((p) => `<p>${esc(p)}</p>`).join('');

/** La forme commune : le titre, la liste, le héros en pied, le récit choisi, l'appel et les gestes discrets. */
const depart = (d: DessinsDeLHote, v: { titre: string; liste: string; heros: HerosAuDepart | null; nom?: string; recit: { titre: string; corps: string } | null; appel: GesteDeScene | null; discrets: readonly GesteDeScene[]; refus: string | null }): string => pageDeScene({
  classe: 'gs-depart', titre: v.titre, refus: v.refus,
  corps: `<div class="gs-liste" data-defile="debuts">${v.liste}</div>
    ${v.heros ? `<div class="gs-qui">${piedDeScene(v.heros.id, undefined, d)}<div>${v.nom ?? `<b>${esc(v.heros.nom)}</b>`}<small>${esc(v.heros.qui)}</small></div></div>` : ''}
    ${v.recit ? panneauDeScene({ ...v.recit, pied: outilsDeScene(v.discrets) + (v.appel ? appelDeScene({ ...v.appel, touche: 'Entrée' }) : '') }, d) : ''}`,
});

const rubrique = (nom: string, texte: string): string => `<h3>${nom}</h3><p>${esc(texte)}</p>`;

export function origines({ origines: toutes, choisie, retour, refus }: VueDesOrigines, d: DessinsDeLHote): string {
  const vue = toutes.find((o) => o.id === choisie);
  return depart(d, {
    titre: MOTS.ou, heros: null, refus,
    liste: toutes.map((o) => ligneDeScene({ nom: o.titre, precision: o.sousTitre, attrs: `data-origine="${esc(o.id)}"`, tenue: o === vue })).join(''),
    recit: vue ? { titre: vue.titre, corps: `${alineas(vue.desc)}${rubrique(MOTS.vivre, vue.reserve ?? MOTS.chacun)}${vue.reserve && vue.prets.length ? rubrique(MOTS.prets, vue.prets.join(', ')) : ''}` } : null,
    appel: { nom: MOTS.suite, attrs: `data-origine-dite="${esc(choisie)}"` }, discrets: retour ? [retour] : [],
  });
}

export function personnages({ personnages: tous, heros, recit, selonLui, commencer, retoucher, refus }: VueDesPersonnages, d: DessinsDeLHote): string {
  const [ouverts, fermes] = [tous.filter((p) => !p.refus), tous.filter((p) => p.refus)];
  return depart(d, {
    titre: MOTS.qui, heros, refus,
    liste: ouverts.map((p) => ligneDeScene({ nom: p.nom, precision: p.sous, attrs: `${p.attrs}${p.perd ? ` data-confirme="${esc(p.perd)}"` : ''}`, tenue: p.choisi })).join('')
      + (fermes.length ? `<h3>${MOTS.fermes}</h3>${fermes.map((p) => ligneDeScene({ nom: p.nom, precision: p.sous, attrs: '', fermee: p.refus })).join('')}` : ''),
    recit: { titre: recit.titre, corps: `${alineas(recit.texte)}${selonLui ? rubrique(MOTS.parce, selonLui) : ''}` },
    appel: heros && { nom: MOTS.commencer, attrs: `data-commencer="${esc(commencer)}"` },
    discrets: [...(retoucher ? [{ nom: MOTS.retoucher, attrs: retoucher }] : []), { nom: MOTS.revenir, attrs: 'data-origine-dite=""' }],
  });
}

const valeurDuChoix = (choix: ChoixDuPersonnage, { id, nom, choisie }: EntreeDeChoix): ValeurDeScene => ({ nom, attrs: `data-choix="${choix}" data-choisi="${esc(id)}"`, tenue: choisie });

export function composition({ volet, entrees, sous, heros, sexe, recit, forts, porte, selonLui, commencer, retoucher, refus }: VueDeLaComposition, d: DessinsDeLHote): string {
  const [choix, dedans] = volet === 'peuple' ? (['espece', 'espece'] as const) : (['classe', 'carriere'] as const);
  return depart(d, {
    titre: MOTS.qui, heros, refus,
    liste: ongletsDeScene((['peuple', 'metier'] as const).map((v) => ({ nom: MOTS[v], attrs: `data-volet-du-heros="${v}"`, tenue: v === volet })))
      + entrees.map((e) => ligneDeScene(valeurDuChoix(choix, e)) + (e.choisie && sous.length ? `<div class="gs-sous">${sous.map((s) => ligneDeScene(valeurDuChoix(dedans, s))).join('')}</div>` : '')).join(''),
    nom: `<input type="text" data-champ="nom-du-heros" maxlength="40" aria-label="${MOTS.nom}" style="--lettres:${Math.max(1, heros.nom.length)}" value="${esc(heros.nom)}">`
      + `<div class="gs-reglages">${modesDeScene((['F', 'M'] as const).map((s) => valeurDuChoix('sexe', { id: s, nom: MOTS[s], choisie: s === sexe })))}${outilsDeScene([{ nom: MOTS.autreNom, attrs: 'data-geste="autre-nom"' }])}</div>`,
    recit: { titre: recit.titre, corps: `${alineas(recit.texte)}${selonLui ? rubrique(MOTS.parce, selonLui) : ''}${rubrique(MOTS.forts, forts.join(', '))}${rubrique(MOTS.porte, porte.join(', '))}` },
    appel: { nom: MOTS.commencer, attrs: `data-commencer="${esc(commencer)}"` },
    discrets: [{ nom: MOTS.regler, attrs: retoucher }, { nom: MOTS.prendrePret, attrs: `data-origine-dite="${esc(commencer)}"` }],
  });
}
