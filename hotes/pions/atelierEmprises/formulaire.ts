/** Le formulaire de l'emprise choisie et ses ajouts. */
import type { Atelier } from './atelier';
import type { Emprise } from '../documentEmprises';
import type { ElementDuFormulaire, GesteDuFormulaire } from '../../../src/hote/formulaire';
import { elementsDuTrace } from '../formulaireDuTrace';
import type { Ajout } from './contrat';
import { esc } from '../../kit/kit';
import { dessinerLesElements } from '../../kit/elements';

/** Le choix de l'escalier calculé, que montre le volet « Intérieur ». */
const ESCALIER = 'valeur/batisseur/escalier';
/** Un seul format pour toutes les lignes : `toLocaleString` en construit un par nombre. */
const auCentieme = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 });
/** Les éléments du formulaire de `e` sous les seules branches `branches`. */
const elementsDe = (atelier: Atelier, e: Emprise, branches: (offerts: string[]) => string[]): ElementDuFormulaire[] =>
  elementsDuTrace(e.id, atelier.options.formulaire.formulaireDEmprise(e, atelier.options.catalogue, atelier.repere.metresPerTile), branches);
/** Les valeurs de `e` hors de ses ajouts, et « Ajouter » de la liste des ajouts, qui porte le rang neuf et sa place libre. */
const elementsDesValeurs = (atelier: Atelier, e: Emprise) =>
  elementsDe(atelier, e, (offerts) => [...offerts.filter((b) => b !== 'valeur/ajouts'), 'valeur/ajouts/ajouter']);
/** Les champs de l'ajout de rang `rang` de `e`, seuls : `dessine` compare des préfixes, et ceux d'un autre rang
 *  (`1` pour `12`) sont écartés. */
function elementsDeLAjout(atelier: Atelier, e: Emprise, rang: number): ElementDuFormulaire[] {
  const ici = `valeur/ajouts/${rang}`;
  return elementsDe(atelier, e, () => [ici + '/']).filter((el) => el.id === ici || el.id.startsWith(ici + '/'));
}
/** La ligne de l'ajout `a`, de rang `rang` : son type, son côté et sa position. */
function ligneDAjout(atelier: Atelier, a: Ajout, rang: number, ouvert: boolean): string {
  const nombre = (v: number) => auCentieme.format(v);
  const position = [
    'cote' in a && a.cote !== undefined ? `côté ${a.cote}` : '', 'x' in a ? `x ${nombre(a.x)}` : '', 'y' in a && typeof a.y === 'number' ? `y ${nombre(a.y)}` : '',
  ].filter(Boolean).join(' · ');
  return `<li><button type="button" data-ajout="${rang}" aria-pressed="${ouvert}">${esc(atelier.libelles.get(a.type) ?? a.type)}${position ? ' · ' + esc(position) : ''}</button></li>`;
}
function dessinerLAjout(atelier: Atelier, e: Emprise, ouvert: number | undefined) {
  const ajout = ouvert === undefined ? [] : elementsDeLAjout(atelier, e, ouvert);
  atelier.ajoutDuFormulaire.innerHTML = dessinerLesElements(ajout, atelier.dessinsDuFormulaire);
  return ajout;
}
/** Le formulaire de l'emprise `e` (`formulaireDEmprise`), en trois parts : ses valeurs hors des ajouts, une ligne par
 *  ajout, et les champs du seul ajout ouvert. Une part ne se redessine que si ce qu'elle montre a changé ; figé, son
 *  `fieldset` est désactivé, sans le redessiner. */
export function montrerLeFormulaire(atelier: Atelier, e: Emprise | undefined, figee: boolean) {
  atelier.conteneurDuFormulaire.disabled = atelier.choixDeLEscalier.disabled = figee;
  const avant = atelier.formulaireMontre;
  if (avant?.emprise === e) return;
  if (!e) {
    atelier.formulaireMontre = undefined;
    for (const part of [atelier.valeursDuFormulaire, atelier.choixDeLEscalier, atelier.listeDesAjouts, atelier.ajoutDuFormulaire]) part.replaceChildren();
    return;
  }
  const meme = avant?.emprise.id === e.id ? avant : undefined;
  const ajouts = e.ajouts ?? [];
  const ouvert = meme?.ouvert !== undefined && meme.ouvert < ajouts.length ? meme.ouvert : undefined;
  const valeursChangees = !meme || Object.keys({ ...meme.emprise, ...e }).some((cle) => meme.emprise[cle as keyof Emprise] !== e[cle as keyof Emprise]);
  let valeurs = meme?.valeurs ?? [];
  if (valeursChangees) {
    valeurs = elementsDesValeurs(atelier, e);
    const deLEscalier = (el: ElementDuFormulaire) => el.id.startsWith(ESCALIER);
    atelier.valeursDuFormulaire.innerHTML = dessinerLesElements(valeurs.filter((el) => !deLEscalier(el)), atelier.dessinsDuFormulaire);
    atelier.choixDeLEscalier.innerHTML = dessinerLesElements(valeurs.filter(deLEscalier), atelier.dessinsDuFormulaire);
  }
  const anciens = meme?.emprise.ajouts ?? [];
  if (!meme || anciens.length !== ajouts.length || meme.ouvert !== ouvert) atelier.listeDesAjouts.innerHTML = ajouts.map((a, rang) => ligneDAjout(atelier, a, rang, rang === ouvert)).join('');
  else ajouts.forEach((a, rang) => { if (a !== anciens[rang]) atelier.listeDesAjouts.children[rang].outerHTML = ligneDAjout(atelier, a, rang, rang === ouvert); });
  const dejaDessine = meme && (ouvert === undefined ? meme.dessine === undefined : meme.dessine?.rang === ouvert && meme.dessine.objet === ajouts[ouvert]);
  const ajout = dejaDessine ? meme.ajout : dessinerLAjout(atelier, e, ouvert);
  atelier.formulaireMontre = { emprise: e, valeurs, ouvert, ajout, dessine: ouvert === undefined ? undefined : { rang: ouvert, objet: ajouts[ouvert] } };
}
/** Ouvre l'ajout de rang `rang` de l'emprise montrée, ou le referme s'il l'était. */
export function ouvrirLAjout(atelier: Atelier, rang: number) {
  const montre = atelier.formulaireMontre;
  if (!montre) return;
  const ouvert = montre.ouvert === rang ? undefined : rang;
  const ajouts = montre.emprise.ajouts ?? [];
  atelier.formulaireMontre = { ...montre, ouvert, ajout: dessinerLAjout(atelier, montre.emprise, ouvert), dessine: ouvert === undefined ? undefined : { rang: ouvert, objet: ajouts[ouvert] } };
  atelier.listeDesAjouts.querySelectorAll<HTMLButtonElement>('[data-ajout]').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.ajout) === ouvert)));
}
/** Le rang de l'ajout ouvert après le geste `geste` sur la liste des ajouts, qui en comptait `longueur` : l'ajout
 *  posé au rang neuf s'ouvre, un retrait le referme ou le décale, une montée le suit. */
export function ouvertApres(ouvert: number | undefined, geste: GesteDuFormulaire<unknown>, longueur: number): number | undefined {
  const rang = geste.chemin[1] as number;
  if (geste.geste === 'monter') return ouvert === rang ? rang - 1 : ouvert === rang - 1 ? rang : ouvert;
  if (geste.chemin.length !== 2) return ouvert;
  if (rang === longueur) return rang;
  if (('valeur' in geste && geste.valeur !== undefined) || ouvert === undefined) return ouvert;
  return ouvert === rang ? undefined : ouvert > rang ? ouvert - 1 : ouvert;
}
