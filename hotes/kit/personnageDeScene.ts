/**
 * LES PERSONNAGES EN SCÈNE (MyEdO/game#7945) : d'où un personnage naît et tous ceux qu'on garde, debout ; un seul, à la fiche de tout le
 * jeu (`corpsDeLaFiche`), ou ses réglages à la place de cette fiche. Chaînes HTML que dessinent `piecesDeScene.css`,
 * `grandeScene.css` et `personnageDeScene.css`.
 */
import { compagnonDebout } from './compagnieDeScene';
import type { DessinsDeLHote } from './elements';
import { corpsDeLaFiche, type VueDeLaFiche } from './ficheDeScene';
import { esc } from './kit';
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
    sorte: 'fiche'; nom: string; sous: string; appel: Appel;
    /** Sa fiche, ou les fautes (HTML) qui l'empêchent de se lire. */
    fiche: Omit<VueDeLaFiche, 'refus'> | { fautes: string };
  }
  | {
    /** Ses réglages (HTML) sous leurs onglets ; `cle` : leur défilement repart du haut quand elle change. */
    sorte: 'reglages'; id: string; nom: string; sous: string; appel: Appel; onglets: readonly ValeurDeScene[]; cle: string; html: string;
  }
);

/** Le gabarit des personnages. */
export const PERSONNAGE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

const personnage = ({ attrs, courant, choisi, bulle, ...p }: PersonnageEnScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-compagnon" ${attrs}${courant ? ' aria-current="true"' : ''}${choisi === undefined ? '' : ` aria-pressed="${choisi}"`}${bulle ? ` data-bulle="${esc(bulle)}"` : ''}>${compagnonDebout({ ...p, rang: undefined, vie: null }, d)}</button>`;

export function personnageDeScene(v: VueDuPersonnage, d: DessinsDeLHote): string {
  const page = (classe: string, titre: string, corps: string, sous = '') =>
    pageDeScene({ classe: `gs-personnages ${classe}`, titre, sous, outils: v.outils, refus: null, corps: fondDeLEmpire(d) + corps });
  if (v.sorte === 'fiche') {
    const { nom, sous, fiche } = v;
    const appel = appelDeScene(v.appel);
    return page('gs-fiche', nom, 'fautes' in fiche ? `<div class="gs-page">${fiche.fautes}</div>${panneauDeScene({ corps: '', pied: appel }, d)}` : corpsDeLaFiche(fiche, d, appel), sous && `<p>${esc(sous)}</p>`);
  }
  if (v.sorte === 'reglages') {
    return page('en-reglage', v.nom, `${piedDeScene(v.id, undefined, d)}<div class="gs-saisie">${ongletsDeScene(v.onglets)}${panneauDeScene({ corps: v.html, cle: v.cle, pied: appelDeScene(v.appel) }, d)}</div>`, v.sous && `<p>${esc(v.sous)}</p>`);
  }
  return page('gs-tous', 'Personnages', `<div class="gs-naissance">${panneauDeScene({
    titre: 'Nouveau personnage', corps: `<div class="gs-renfort">${v.recherche}</div>${v.naissances.map(ligneDeScene).join('')}`, pied: appelDeScene(v.hasard),
  }, d)}</div>
    <section class="gs-gardes"><div class="gs-tete-des-gardes"><h2>${esc(v.titre)}</h2>${v.filtre}${outilsDeScene(v.tete)}</div>
    <div class="gs-galerie">${v.personnages.map((p) => personnage(p, d)).join('')}${v.vide ? `<p>${esc(v.vide)}</p>` : ''}</div>${
    v.choix ? `<footer><p>${esc(v.choix.dit)}</p>${outilsDeScene(v.choix.gestes)}${appelDeScene(v.choix.appel)}</footer>` : ''}</section>`);
}
