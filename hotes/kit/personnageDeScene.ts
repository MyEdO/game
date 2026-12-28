/**
 * LES PERSONNAGES EN SCÈNE (MyEdO/game#7945) : d'où un personnage naît et tous ceux qu'on garde, debout ; un seul, sa fiche et ce qui se fait de
 * lui ; ses réglages à côté de sa fiche. Chaînes HTML que dessinent `piecesDeScene.css` et `personnageDeScene.css`.
 */
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene, carteDeScene, fondDeLEmpire, ligneDeScene, ongletsDeScene, outilsDeScene, pageDeScene, panneauDeScene, piedDeScene,
  type CarteDeScene, type GesteDeScene, type ValeurDeScene,
} from './piecesDeScene';

type Appel = GesteDeScene & { precision?: string };
/** Un personnage de la galerie : `attrs` l'ouvre ou le choisit ; `courant` : le dernier ouvert ; `choisi`, absent hors d'un choix ; `bulle`, ses notes. */
export interface PersonnageEnScene { id: string; nom: string; precision: string; valeur: string; attrs: string; courant: boolean; choisi?: boolean; bulle?: string }
/** Un corps du kit (HTML), et l'identité de ce qu'il montre : son défilement repart du haut quand elle change. */
interface Corps { cle: string; html: string }

export type VueDuPersonnage = { outils: readonly GesteDeScene[] } & (
  | {
    sorte: 'liste'; recherche: string; naissances: readonly Required<Pick<CarteDeScene, 'nom' | 'attrs' | 'precision'>>[]; hasard: Appel;
    titre: string; filtre: string; tete: readonly GesteDeScene[]; personnages: readonly PersonnageEnScene[]; vide: string;
    choix?: { dit: string; gestes: readonly GesteDeScene[]; appel: Appel };
  }
  | { sorte: 'ouvert'; id: string; nom: string; fiche: Corps; gestes: readonly CarteDeScene[]; appel: Appel }
  | { sorte: 'reglages'; nom: string; onglets: readonly ValeurDeScene[]; saisie: Corps; fiche: Corps; appel: Appel }
);

/** Le gabarit des personnages. */
export const PERSONNAGE_DE_SCENE = { cadres: [], socle: [], classe: 'grande-scene' } as const;

const personnage = ({ id, nom, precision, valeur, attrs, courant, choisi, bulle }: PersonnageEnScene, d: DessinsDeLHote): string =>
  `<button type="button" class="gs-personnage" ${attrs}${courant ? ' aria-current="true"' : ''}${choisi === undefined ? '' : ` aria-pressed="${choisi}"`}${bulle ? ` data-bulle="${esc(bulle)}"` : ''}>${
    piedDeScene(id, undefined, d)}<b>${esc(nom)}</b><small>${esc(precision)}</small>${valeur ? `<em>Force ${esc(valeur)}</em>` : ''}</button>`;

const fiche = ({ cle, html }: Corps, d: DessinsDeLHote): string => `<div class="gs-sa-fiche">${panneauDeScene({ corps: html, cle }, d)}</div>`;

export function personnageDeScene(v: VueDuPersonnage, d: DessinsDeLHote): string {
  const { outils } = v;
  const page = (classe: string, titre: string, corps: string) =>
    pageDeScene({ classe: `gs-personnages ${classe}`, titre, outils, refus: null, corps: fondDeLEmpire(d) + corps });
  switch (v.sorte) {
    case 'liste': return page('gs-tous', 'Personnages', `<div class="gs-naissance">${panneauDeScene({
      titre: 'Nouveau personnage', corps: `<div class="gs-renfort">${v.recherche}</div>${v.naissances.map(ligneDeScene).join('')}`, pied: appelDeScene(v.hasard),
    }, d)}</div>
      <section class="gs-gardes"><div class="gs-tete-des-gardes"><h2>${esc(v.titre)}</h2>${outilsDeScene(v.tete)}${v.filtre}</div>
      <div class="gs-galerie">${v.personnages.map((p) => personnage(p, d)).join('')}${v.vide ? `<p>${esc(v.vide)}</p>` : ''}</div>${
      v.choix ? `<footer><p>${esc(v.choix.dit)}</p>${outilsDeScene(v.choix.gestes)}${appelDeScene(v.choix.appel)}</footer>` : ''}</section>`);
    case 'ouvert': return page('gs-un-personnage', v.nom, `${piedDeScene(v.id, undefined, d)}${fiche(v.fiche, d)}
      <nav class="gs-ses-gestes">${v.gestes.map((g) => carteDeScene(g, d)).join('')}${appelDeScene(v.appel)}</nav>`);
    case 'reglages': return page('gs-ses-reglages', v.nom, `<div class="gs-saisie">${ongletsDeScene(v.onglets)}${
      panneauDeScene({ corps: v.saisie.html, cle: v.saisie.cle, pied: appelDeScene(v.appel) }, d)}</div>${fiche(v.fiche, d)}`);
  }
}
