/**
 * LES PERSONNAGES EN SCÈNE (MyEdO/game#7945) : d'où un personnage naît et tous ceux qu'on garde, debout ; un seul, à la fiche de tout le
 * jeu (`corpsDeLaFiche`), ou ses réglages à la place de cette fiche. Chaînes HTML que dessinent `piecesDeScene.css`,
 * `grandeScene.css` et `personnageDeScene.css`.
 */
import { compagnonDebout } from './compagnieDeScene';
import type { DessinsDeLHote } from './elements';
import { corpsDeLaFiche, type VueDeLaFiche } from './ficheDeScene';
import { esc, moinsPlus } from './kit';
import {
  appelDeScene, fondDeLEmpire, ligneDeScene, ongletsDeScene, outilsDeScene, pageDeScene, panneauDeScene, piedDeScene, type CarteDeScene, type GesteDeScene, type ValeurDeScene,
} from './piecesDeScene';

type Appel = GesteDeScene & { precision?: string };
/** Un personnage de la galerie : `attrs` l'ouvre ou le choisit ; `courant` : le dernier ouvert ; `choisi`, absent hors d'un choix ; `bulle`, ses notes. */
export interface PersonnageEnScene extends Pick<Parameters<typeof compagnonDebout>[0], 'id' | 'nom' | 'qui' | 'etats'> { attrs: string; courant: boolean; choisi?: boolean; bulle?: string }

export type VueDuPersonnage = { outils: readonly GesteDeScene[] } & (
  | {
    sorte: 'liste'; recherche: string; naissances: readonly Required<Pick<CarteDeScene, 'nom' | 'attrs' | 'precision'>>[]; hasard: Appel;
    titre: string; filtre: string; tete: readonly GesteDeScene[]; personnages: readonly PersonnageEnScene[]; vide: string;
    choix?: { dit: string; gestes: readonly GesteDeScene[]; appel: Appel };
  }
  | {
    /** `aide` : ce qu'explique le survol de `sous`. */
    sorte: 'fiche'; nom: string; sous: string; aide: string; appel: Appel;
    /** Sa fiche, ou les fautes (HTML) qui l'empêchent de se lire. */
    fiche: Omit<VueDeLaFiche, 'refus'> | { fautes: string };
  }
  | {
    /** Ses réglages (HTML) sous leurs onglets ; `cle` : leur défilement repart du haut quand elle change. */
    sorte: 'reglages'; id: string; nom: string; sous: string; aide: string; appel: Appel; onglets: readonly ValeurDeScene[]; cle: string; html: string;
  }
);

/** Une chose qui se règle d'un personnage : son nom et ce qui la situe, son réglage (HTML), son total, son retrait. */
export interface AReglerEnScene { nom: string; precision?: string; suite?: string; reglage?: string; total?: string; retrait?: { nomme: string; attrs: string }; attrs?: string }
/** Un nombre qui se tape ou avance d'un geste de `pas` (`data-pas`), au moins `min`. */
export const nombreARegler = ({ nomme, attrs, valeur, pas = 1, min = 0 }: { nomme: string; attrs: string; valeur: number | undefined; pas?: number; min?: number }, d: Pick<DessinsDeLHote, 'icone'>): string =>
  moinsPlus(`<b class="chiffres"><input type="number" min="${min}" value="${valeur ?? ''}" aria-label="${esc(nomme)}" ${attrs}></b>`, {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, taille: 'petit', attrsMoins: `data-pas="${-pas}"`, attrsPlus: `data-pas="${pas}"`, moins: (valeur ?? 0) > min,
  });
/** Avance le nombre que règle le rond `rond` et le joue comme une saisie. */
export function avancerLeNombre(rond: HTMLElement): void {
  const champ = rond.closest('.moins-plus')!.querySelector('input')!;
  champ.value = String(Math.max(Number(champ.min), Number(champ.value) + Number(rond.dataset.pas)));
  champ.dispatchEvent(new Event('change', { bubbles: true }));
}
const aReglerDeScene = ({ nom, precision, suite = '', reglage = '', total, retrait, attrs = '' }: AReglerEnScene): string =>
  `<div class="gs-a-regler"${attrs && ` ${attrs}`}><span><b>${esc(nom)}</b>${precision ? `<small>${esc(precision)}</small>` : ''}${suite}</span>${reglage}${total === undefined ? '' : `<strong>${esc(total)}</strong>`}${
    retrait ? `<button type="button" class="gs-retrait" ${retrait.attrs} aria-label="Retirer ${esc(retrait.nomme)}">×</button>` : ''}</div>`;
/** Des choses qui se règlent, en deux colonnes quand la place le permet, `tetes` au-dessus de leurs nombres. */
export const listeARegler = (choses: readonly AReglerEnScene[], tetes?: readonly [string, string]): string =>
  `<div class="gs-a-regler-tous">${(choses.length > 1 ? [choses.slice(0, Math.ceil(choses.length / 2)), choses.slice(Math.ceil(choses.length / 2))] : [choses]).map((l) =>
    `<div>${tetes ? `<p>${tetes.map((x) => `<small>${esc(x)}</small>`).join('')}</p>` : ''}${l.map(aReglerDeScene).join('')}</div>`).join('')}</div>`;

/** Le gabarit des personnages. */
export const PERSONNAGE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

const personnage = ({ attrs, courant, choisi, bulle, ...p }: PersonnageEnScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" ${attrs}${courant ? ' aria-current="true"' : ''}${choisi === undefined ? '' : ` aria-pressed="${choisi}"`}${bulle ? ` data-bulle="${esc(bulle)}"` : ''}>${compagnonDebout({ ...p, rang: undefined, vie: null }, d)}</button>`;

/** Ce qui se lit sous le nom, et son aide au survol. */
const sousTitre = ({ sous, aide }: { sous: string; aide: string }): string => sous && `<p${aide && ` data-bulle="${esc(aide)}"`}>${esc(sous)}</p>`;

export function personnageDeScene(v: VueDuPersonnage, d: DessinsDeLHote): string {
  const page = (classe: string, titre: string, corps: string, sous = '') =>
    pageDeScene({ classe: `gs-personnages ${classe}`, titre, sous, outils: v.outils, refus: null, corps: fondDeLEmpire(d) + corps });
  if (v.sorte === 'fiche') {
    const { nom, fiche } = v;
    const appel = appelDeScene(v.appel);
    return page('gs-fiche', nom, 'fautes' in fiche ? `<div class="gs-page">${fiche.fautes}</div><div class="gs-a-droite">${appel}</div>` : corpsDeLaFiche(fiche, d, appel), sousTitre(v));
  }
  if (v.sorte === 'reglages') {
    return page('en-reglage', v.nom, `${piedDeScene(v.id, undefined, d)}<div class="gs-saisie">${ongletsDeScene(v.onglets)}${panneauDeScene({ corps: v.html, cle: v.cle }, d)}</div>${appelDeScene(v.appel)}`, sousTitre(v));
  }
  return page('gs-tous', 'Personnages', `<div class="gs-naissance">${panneauDeScene({
    titre: 'Nouveau personnage', corps: `<div class="gs-renfort">${v.recherche}</div>${v.naissances.map(ligneDeScene).join('')}`, pied: appelDeScene(v.hasard),
  }, d)}</div>
    <section class="gs-gardes"><div class="gs-tete-des-gardes"><h2>${esc(v.titre)}</h2>${v.filtre}${outilsDeScene(v.tete)}</div>
    <div class="gs-galerie">${v.personnages.map((p) => personnage(p, d)).join('')}${v.vide ? `<p>${esc(v.vide)}</p>` : ''}</div>${
    v.choix ? `<footer><p>${esc(v.choix.dit)}</p>${outilsDeScene(v.choix.gestes)}${appelDeScene(v.choix.appel)}</footer>` : ''}</section>`);
}
