/** L'encadré d'un PNJ dans une page et à l'impression. MyEdO/game#5236 */
import { encadreImprime, PAPIER } from '../kit/encadreImprime';
import { renvoi } from '../kit/compendium';
import { monnaie } from '../kit/figures';
import { apercuDe, esc } from '../kit/kit';
import { ligneDeListe, puce } from '../kit/listes';
import { enLigne, prose } from '../kit/pages';
import { tableauDeSaisie } from '../kit/saisies';
import { etiquette, ligne, nom, rubrique, sousTitre } from '../kit/textes';
import { t } from '../../src/i18n';
import { tableDuLivre } from '../../src/hote/texteDuLivre';
import {
  apercuDuTerme, blocsDe, colonnes, contenuSurPapier, descriptionDe, DESCRIPTIONS_D_OFFICE, SANS_COMPLEMENT, sections, SORTES_DE_PIECES,
  type Complements, type Descriptions, type Entree, type Habillage, type Renvoi,
} from '../../src/hote/ficheDePnj';

type Fiche = Parameters<typeof colonnes>[0];

/** Le texte Markdown `md` du catalogue, `cle` au relevé : ses paragraphes, ses listes et ses tables (`tableDuLivre`). */
export const texteDuCatalogue = (md: string, cle: string): string => prose([md], cle, { table: tableDuLivre });

/** La description `desc` de `nom` : en ligne si elle tient en un paragraphe, en blocs sinon. */
const descriptionEnHtml = (nom: string, desc: string): string =>
  `<span class="description">${/\n{2,}/.test(desc) || tableDuLivre(desc) ? texteDuCatalogue(desc, nom) : enLigne(desc)}</span>`;

/** Le terme `libelle` en HTML : s'il renvoie au catalogue, son aperçu au survol, sa fiche au clic (`data-renvoi`). */
function terme(libelle: string, r: Renvoi | null | undefined, c: Complements): string {
  if (!r) return esc(libelle);
  const apercu = apercuDe(apercuDuTerme(libelle, c.lire(r)));
  return renvoi(esc(libelle), { attrs: `tabindex="0" role="button" data-renvoi="${esc(`${r.categorie}:${r.id}`)}"${apercu}` });
}

/** Les pièces d'une somme `m` : or, argent, cuivre, la nulle tue, tout à zéro au sou de cuivre. */
function pieces(m: Partial<Fiche['bourse']>): string {
  const sortes = SORTES_DE_PIECES.map(([sorte, cle]) => [sorte, m[cle] ?? 0] as const);
  const montrees = sortes.filter(([, n]) => n > 0);
  return `<span class="monnaies">${(montrees.length ? montrees : [sortes[2]]).map(([sorte, n]) => monnaie(sorte, n)).join('')}</span>`;
}

/** Les mêmes données pour Word et pour le papier. */
export const ficheSurPapier = (f: Fiche, h?: Habillage, c?: Complements) => encadreImprime(contenuSurPapier(f, h, c));

/** Les lignes HTML des entrées `liste` d'une section : chaque groupe en une ligne de ses termes, puis leurs descriptions ;
 *  chaque autre entrée en une ligne de liste, sa description sous elle. */
function lignesDe(liste: readonly Entree[], c: Complements, d: Descriptions): string {
  return blocsDe(liste).map((b) => {
    if (!Array.isArray(b)) {
      const desc = descriptionDe(b, c, d);
      const precision = [b.precision?.termes.map((x) => terme(x.libelle, x.renvoi, c)).join(b.precision.sep), desc ? descriptionEnHtml(b.nom, desc) : ''].filter(Boolean).join('<br>');
      return ligneDeListe({ marque: puce(), nom: terme(b.nom, b.renvoi, c), precision, fin: b.valeur === undefined ? '' : etiquette({ texte: esc(b.valeur), variante: 'compte' }) });
    }
    const descriptions = b.flatMap((e) => { const desc = descriptionDe(e, c, d); return desc ? [`<div class="description-de-terme"><b>${esc(e.nom)} :</b> ${descriptionEnHtml(e.nom, desc)}</div>`] : []; });
    return `<div class="groupe-de-termes">${b[0].groupe ? `<b>${esc(b[0].groupe)} :</b> ` : ''}${b.map((e) => terme(e.nom, e.renvoi, c)).join(', ')}${descriptions.join('')}</div>`;
  }).join('');
}

/** Le papier de l'encadré, aux teintes de l'imprimé, que lit `ficheDePnj.css`. */
const TEINTES = `--imprime-encre:${PAPIER.encre};--imprime-fond:${PAPIER.fond};--imprime-bord:${PAPIER.bord};--imprime-filet:${PAPIER.filet};--imprime-bandeau:${PAPIER.bandeau}`;

/** La fiche `f` en HTML, sur son papier : son nom, le sous-titre, l'apparence et la description de l'habillage `h`,
 *  son profil, sa bourse si `h.bourse`, chaque section non vide, ses notes, la source de son profil ; `c` : ce qu'elle
 *  lit hors de la fiche du noyau. */
export function ficheEnHtml(f: Fiche, h: Habillage = {}, c: Complements = SANS_COMPLEMENT): string {
  const d = h.descriptions ?? DESCRIPTIONS_D_OFFICE;
  const cols = colonnes(f);
  const profil = tableauDuProfil(cols);
  const corps = sections(f, c, d).map(({ cle, bandeau, liste }) => `<section data-section="${cle}">${rubrique({ texte: esc(bandeau) })}${lignesDe(liste, c, d)}</section>`).join('');
  const bourse = !h.bourse ? '' : `<div class="bourse" data-section="bourse">${rubrique({ texte: esc(t('ecran.bourse')), fin: pieces(f.bourse) })}</div>`;
  const source = f.source ? sousTitre({ texte: esc(t('ecran.statbloc.source', { source: f.source.libelle })) }) : '';
  const tete = `${h.apparence ? `<p class="apparence" data-section="apparence">${esc(h.apparence)}</p>` : ''}${h.description ? `<p class="description" data-section="description"><i>${esc(h.description)}</i></p>` : ''}`;
  const notes = h.notes ? `<div class="notes" data-section="notes">${rubrique({ texte: 'Notes' })}<p>${esc(h.notes)}</p></div>` : '';
  const valeur = c.valeur === undefined ? '' : `<div data-section="valeur">${ligne({ libelle: 'Valeur', valeur: String(Math.round(c.valeur)), format: 'nombre' })}</div>`;
  return `<div class="fiche-de-pnj" style="${TEINTES}">${nom({ texte: esc(f.nom) })}${h.sousTitre ? sousTitre({ texte: esc(h.sousTitre) }) : ''}${tete}${profil}${valeur}${bourse}${corps}${notes}${source}</div>`;
}

type Profil = readonly [string, string | number][];
const tableauDuProfil = (cols: Profil) =>
  tableauDeSaisie({ centre: true, classe: 'profil', tetes: cols.map(([a]) => ({ texte: esc(a) })), rangs: [{ cellules: cols.map(([, v]) => esc(v)) }] });

export type FaitDuCatalogue = [string, string | Parameters<typeof pieces>[0]];
export type SectionsDuCatalogue = readonly ({ titre: string; texte: string } | { titre: string; lignes: [string, string][] })[];
export interface FicheDuCatalogue {
  titre: string;
  faits: FaitDuCatalogue[];
  profil?: Profil;
  traits?: string[];
  sections?: SectionsDuCatalogue;
  texte?: string;
  source?: string;
}

/** L'encadré d'une entrée du catalogue ou d'une aide de création. Les libellés, valeurs et descriptions sont du texte. */
export function ficheDuCatalogue(f: FicheDuCatalogue): string {
  const faits = f.faits.map(([libelle, v]) => ligne({ libelle: esc(libelle), valeur: typeof v === 'string' ? esc(v) : pieces(v) })).join('');
  const corps = (f.sections ?? []).map((s) => ('texte' in s
    ? `<div class="qualite"><b>${esc(s.titre)}</b> ${texteDuCatalogue(s.texte, s.titre)}</div>`
    : `<div class="niveau"><div class="rub">${esc(s.titre)}</div>${s.lignes.map(([l, v]) => ligne({ libelle: esc(l), valeur: esc(v), variante: 'empilee' })).join('')}</div>`)).join('');
  return `<div class="fiche-du-codex">${nom({ texte: esc(f.titre), taille: 'petit' })}${faits}${f.profil ? tableauDuProfil(f.profil) : ''}${
    f.traits?.length ? ligne({ libelle: 'Traits', valeur: esc(f.traits.join(', ')) }) : ''}${corps}${
    f.texte ? `<div class="texte">${texteDuCatalogue(f.texte, 'texte')}</div>` : ''}${f.source ? sousTitre({ texte: esc(f.source) }) : ''}</div>`;
}
