/** L'encadré imprimé d'un PNJ, et l'entrée du catalogue en HTML. MyEdO/game#5236 */
import { argentEnPieces, type Argent } from '../kit/argent';
import { encadreImprime } from '../kit/encadreImprime';
import { esc } from '../kit/kit';
import { prose } from '../kit/pages';
import { tableauDeProfil } from '../kit/saisies';
import { ligne, nom, sousTitre } from '../kit/textes';
import { tableDuLivre } from '../../src/hote/texteDuLivre';
import { contenuSurPapier, type Complements, type Habillage } from '../../src/hote/ficheDePnj';

type Fiche = Parameters<typeof contenuSurPapier>[0];

/** Le texte Markdown `md` du catalogue, `cle` au relevé : ses paragraphes, ses listes et ses tables (`tableDuLivre`). */
export const texteDuCatalogue = (md: string, cle: string): string => prose([md], cle, { table: tableDuLivre });

/** Les mêmes données pour Word et pour le papier. */
export const ficheSurPapier = (f: Fiche, h?: Habillage, c?: Complements) => encadreImprime(contenuSurPapier(f, h, c));

type Profil = readonly [string, string | number][];
const tableauDuProfil = (cols: Profil) =>
  tableauDeProfil(cols.map(([a]) => esc(a)), cols.map(([, v]) => esc(v)));

export type FaitDuCatalogue = [string, string | Argent];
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
  const faits = f.faits.map(([libelle, v]) => ligne({ libelle: esc(libelle), valeur: typeof v === 'string' ? esc(v) : argentEnPieces(v) })).join('');
  const corps = (f.sections ?? []).map((s) => ('texte' in s
    ? `<div class="qualite"><b>${esc(s.titre)}</b> ${texteDuCatalogue(s.texte, s.titre)}</div>`
    : `<div class="niveau"><div class="rub">${esc(s.titre)}</div>${s.lignes.map(([l, v]) => ligne({ libelle: esc(l), valeur: esc(v), variante: 'empilee' })).join('')}</div>`)).join('');
  return `<div class="fiche-du-codex">${nom({ texte: esc(f.titre), taille: 'petit' })}${faits}${f.profil ? tableauDuProfil(f.profil) : ''}${
    f.traits?.length ? ligne({ libelle: 'Traits', valeur: esc(f.traits.join(', ')) }) : ''}${corps}${
    f.texte ? `<div class="texte">${texteDuCatalogue(f.texte, 'texte')}</div>` : ''}${f.source ? sousTitre({ texte: esc(f.source) }) : ''}</div>`;
}
