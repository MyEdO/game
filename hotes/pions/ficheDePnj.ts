/** L'encadré d'un PNJ dans une page et à l'impression. MyEdO/game#5236 */
import { apercuDe, esc } from '../kit/kit';
import { ligneDeListe, puce } from '../kit/listes';
import { etiquette, ligne, nom, rubrique, sousTitre } from '../kit/textes';
import { t } from '../../src/i18n';
import {
  colonnes, coupe, descriptionDe, DESCRIPTIONS_D_OFFICE, nu, SANS_COMPLEMENT, sections, SORTES_DE_PIECES,
  type Complements, type Descriptions, type Entree, type Habillage, type Renvoi,
} from '../../src/hote/ficheDePnj';

type Fiche = Parameters<typeof colonnes>[0];

/** Le texte Markdown `md` du catalogue en paragraphes, son gras et son italique rendus, échappé. */
const prose = (md: string): string => md.split(/\n{2,}/).map((p) => `<p>${esc(p.trim())
  .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>').replace(/\*([^*\s][^*]*)\*/g, '<i>$1</i>').replace(/\n/g, '<br>')}</p>`).join('');

/** Le texte du catalogue rendu dans une bulle du kit. */
export function apercuDuCatalogue(texte: string): Node[] {
  const d = document.createElement('div');
  d.innerHTML = prose(texte);
  return [...d.childNodes];
}

/** Le terme `libelle` en HTML : s'il renvoie au catalogue, son aperçu au survol, sa fiche au clic (`data-renvoi`). */
function terme(libelle: string, r: Renvoi | null | undefined, c: Complements): string {
  if (!r) return esc(libelle);
  const lu = c.lire(r);
  const apercu = apercuDe({ nom: libelle, ...(lu?.nature ? { nature: lu.nature } : {}), ...(lu?.texte ? { texte: nu(coupe(lu.texte, 'paragraphe')) } : {}), ...(lu?.source ? { pied: lu.source } : {}) });
  return `<span class="terme" tabindex="0" role="button" data-renvoi="${esc(`${r.categorie}:${r.id}`)}"${apercu}>${esc(libelle)}</span>`;
}

/** Une pièce colorée de la sorte `sorte`, qui porte `texte`. MyEdO/game#5816 */
export const piece = (sorte: (typeof SORTES_DE_PIECES)[number][0], texte: string | number): string => `<span class="piece ${sorte}">${texte}</span>`;

/** Les pièces d'une somme `m` : or, argent, cuivre, chacune colorée, la nulle tue, tout à zéro au sou de cuivre. */
function pieces(m: Partial<Fiche['bourse']>): string {
  const sortes = SORTES_DE_PIECES.map(([sorte, cle]) => [sorte, m[cle] ?? 0] as const);
  const montrees = sortes.filter(([, n]) => n > 0);
  return `<span class="pieces">${(montrees.length ? montrees : [sortes[2]]).map(([sorte, n]) => piece(sorte, n)).join('')}</span>`;
}

/** Les lignes HTML des entrées `liste` d'une section : chaque groupe en une ligne de ses termes, puis leurs descriptions ;
 *  chaque autre entrée en une ligne de liste, sa description sous elle. */
function lignesDe(liste: readonly Entree[], c: Complements, d: Descriptions): string {
  const blocs: (Entree | Entree[])[] = [];
  for (const e of liste) {
    const groupe = e.groupe === undefined ? undefined : blocs.find((b): b is Entree[] => Array.isArray(b) && b[0].groupe === e.groupe);
    if (groupe) groupe.push(e);
    else blocs.push(e.groupe === undefined ? e : [e]);
  }
  return blocs.map((b) => {
    if (!Array.isArray(b)) {
      const desc = descriptionDe(b, c, d);
      const precision = [b.precision?.termes.map((x) => terme(x.libelle, x.renvoi, c)).join(b.precision.sep), desc ? `<span class="description">${esc(nu(desc))}</span>` : ''].filter(Boolean).join('<br>');
      return ligneDeListe({ marque: puce(), nom: terme(b.nom, b.renvoi, c), precision, fin: b.valeur === undefined ? '' : etiquette({ texte: esc(b.valeur), variante: 'compte' }) });
    }
    const descriptions = b.flatMap((e) => { const desc = descriptionDe(e, c, d); return desc ? [`<p class="description"><b>${esc(e.nom)} :</b> ${esc(nu(desc))}</p>`] : []; });
    return `<div class="groupe-de-termes">${b[0].groupe ? `<b>${esc(b[0].groupe)} :</b> ` : ''}${b.map((e) => terme(e.nom, e.renvoi, c)).join(', ')}${descriptions.join('')}</div>`;
  }).join('');
}

/** La fiche `f` en HTML du kit : son nom, le sous-titre, l'apparence et la description de l'habillage `h`,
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
  return `${nom({ texte: esc(f.nom) })}${h.sousTitre ? sousTitre({ texte: esc(h.sousTitre) }) : ''}${tete}${profil}${valeur}${bourse}${corps}${notes}${source}`;
}

type Profil = readonly [string, string | number][];
const tableauDuProfil = (cols: Profil) =>
  `<table class="profil"><tr>${cols.map(([a]) => `<th>${esc(a)}</th>`).join('')}</tr><tr>${cols.map(([, v]) => `<td>${esc(v)}</td>`).join('')}</tr></table>`;

export type FaitDuCatalogue = [string, string | Parameters<typeof pieces>[0]];
export type SectionsDuCatalogue = readonly ({ titre: string; texte: string } | { titre: string; lignes: [string, string][] })[];
interface FicheDuCatalogue {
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
    ? `<div class="qualite"><b>${esc(s.titre)}</b> ${prose(s.texte)}</div>`
    : `<div class="niveau"><div class="rub">${esc(s.titre)}</div>${s.lignes.map(([l, v]) => ligne({ libelle: esc(l), valeur: esc(v), variante: 'empilee' })).join('')}</div>`)).join('');
  return `<div class="fiche-du-codex">${nom({ texte: esc(f.titre), taille: 'petit' })}${faits}${f.profil ? tableauDuProfil(f.profil) : ''}${
    f.traits?.length ? ligne({ libelle: 'Traits', valeur: esc(f.traits.join(', ')) }) : ''}${corps}${
    f.texte ? `<div class="texte">${prose(f.texte)}</div>` : ''}${f.source ? sousTitre({ texte: esc(f.source) }) : ''}</div>`;
}
