import { critiqueDoc, type CritEntry, type CritTableKey, type JeuDeCritique } from './schemas/catalogue/criticals';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { makeChapterReader, parseLineCitation } from '../../scripts/guards/lib/folioLineAlign.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';


const DATA_DIR = __dirname;

/**
 * Garde-fou « la note d'une Blessure critique de `criticals.json` cite la LIGNE qui porte l'entrée »
 * (#1898), pour les documents-tables du Livre de base (LDB 18), d’Aux Armes (AA 46) et du CRB 038.
 *
 * Chaque rangée et chaque document-table cite SA ligne en `source.note` (réf nue
 * `<ABRÉV> <chapitre> l.<n>`). Que le folio déclaré soit celui qui gouverne cette ligne, c'est la
 * garde canonique `folio-line-align.test.ts` qui le juge. Ce que ce fichier exige, c'est que la ligne
 * citée soit la bonne : celle d'une rangée porte SA fourchette et SON libellé (au CRB, SON effet : son libellé
 * est en français), celle d'un document-table SON titre — et qu'une note décalée d'une ligne, dans un sens ou dans l'autre, soit
 * refusée.
 */

const FAMILLES: CritTableKey[] = ['tete', 'bras', 'corps', 'jambe'];
/** Titre de chaque table, au Livre de base comme dans Aux Armes — la Localisation « corps » s'y intitule
 *  « AU TORSE ». */
const TITRE: Record<CritTableKey, string> = { tete: 'À LA TÊTE', bras: 'AU BRAS', corps: 'AU TORSE', jambe: 'À LA JAMBE' };

/** Où chaque jeu imprime ses tables : id de livre (`books.json`), sigle et chapitre. */
const OU: Record<JeuDeCritique, { book: string; abbr: string; chapitre: number }> = {
  ldb: { book: 'livre-de-base', abbr: 'LDB', chapitre: 18 },
  aa: { book: 'aux-armes', abbr: 'AA', chapitre: 46 },
  crb: { book: 'core-rulebook-5e', abbr: 'CRB', chapitre: 38 },
};
const JEUX: JeuDeCritique[] = ['ldb', 'aa', 'crb'];
const refDe = (jeu: JeuDeCritique) => `${OU[jeu].abbr} ${String(OU[jeu].chapitre).padStart(jeu === 'crb' ? 3 : 2, '0')}`;
/** Les lignes du chapitre d'un jeu. */
type LignesDe = (jeu: JeuDeCritique) => string[];

const aPlat = (s: string) => s.replace(/<br>/g, ' ').replace(/[*_]/g, '').replace(/\s+/g, ' ');
const TITRE_CRB: Record<CritTableKey, string> = { tete: 'HEAD', bras: 'ARM', corps: 'BODY', jambe: 'LEG' };
const deux = (n: number) => (n === 100 ? '00' : String(n).padStart(2, '0'));

/** Les lignes (1-based) du chapitre du jeu qui portent la fourchette (`min-max`, ou `min ou plus`
 *  pour une bande ouverte) et le libellé de la rangée (au CRB, son effet) ; à égalité (même fourchette, même libellé dans
 *  deux tables), celle qui porte aussi l'ouverture de sa `desc`. */
function lignesDeRangee(lignesDe: LignesDe, jeu: JeuDeCritique, f: CritTableKey, r: CritEntry): number[] {
  if (jeu === 'crb') {
    // CRB 038 l.100-198 : le 00 de la Tête est imprimé « 00 or more », les deux
    // bandes 96–100 du Corps et de la Jambe gardent au contraire « 100 ».
    const plage = r.min === null ? `${String(r.max).padStart(2, '0')} or less`
      : r.max === null ? `${deux(r.min)} or more` : `${deux(r.min)}–${String(r.max).padStart(2, '0')}`;
    const fragment = r.descRef?.parts[0];
    if (r.descRef?.ch !== '038' || fragment?.kind !== 'cellule' || fragment.col !== 'Additional Effects') return [];
    const [titre] = lignesDeTitre(lignesDe, jeu, f);
    const fin = Math.min(...FAMILLES.flatMap((autre) => lignesDeTitre(lignesDe, jeu, autre)).filter((n) => n > titre));
    return lignesDe(jeu).flatMap((ligne, i) => {
      if (i + 1 <= titre || i + 1 >= fin) return [];
      const [, de, nom, , effet] = ligne.split('|').map((x) => x.trim());
      return de === plage && [plage, nom].includes(fragment.row) && effet && r.desc && aPlat(effet).trim() === aPlat(r.desc).trim() ? [i + 1] : [];
    });
  }
  if (r.min === null || !r.desc) return [];
  const debut = aPlat(r.desc).slice(0, 40);
  const fourchette = r.max === null ? `${deux(r.min)} ou plus` : r.min === r.max ? deux(r.min) : `${deux(r.min)}[-–]${deux(r.max)}`;
  const re = new RegExp(`(^|[|*\\s])${fourchette}([|*\\s])`);
  const lignes = lignesDe(jeu).map((l, i) => ({ l: aPlat(l), n: i + 1 }));
  let c = lignes.filter(({ l }) => re.test(l) && l.includes(r.label));
  if (c.length > 1) c = c.filter(({ l }) => l.includes(debut));
  return c.map(({ n }) => n);
}
const lignesDeTitre = (lignesDe: LignesDe, jeu: JeuDeCritique, f: CritTableKey) =>
  lignesDe(jeu).flatMap((l, i) => (l.includes(jeu === 'crb' ? `${TITRE_CRB[f]} CRITICAL WOUNDS` : `BLESSURES CRITIQUES ${TITRE[f]}`) ? [i + 1] : []));

type Citation = { jeu: JeuDeCritique; cle: string; note: string | undefined; lignes: number[] };
/** Chaque document-table et chaque rangée des jeux : la note qu'il porte, et la (les) ligne(s) du
 *  chapitre de son jeu où vit ce qu'il décrit. */
const citationsDe = (lignesDe: LignesDe): Citation[] =>
  JEUX.flatMap((jeu) =>
    FAMILLES.flatMap((f) => {
      const d = critiqueDoc(jeu, f, catalogueDuProcessus());
      return [
        { jeu, cle: `${jeu}/${f}/${d.id}`, note: d.source?.note, lignes: lignesDeTitre(lignesDe, jeu, f) },
        ...d.entries.map((r) => ({ jeu, cle: `${jeu}/${f}/${r.id}`, note: r.source.note, lignes: lignesDeRangee(lignesDe, jeu, f, r) })),
      ];
    }),
  );
/** Les citations des jeux, leurs lignes lues au lecteur que rend la porte du Source (`violationsDuLecteur`), aux
 *  livres que citent les jeux. */
const citations = (): Citation[] =>
  violationsDuLecteur((lecteur) => {
    const chapitres = makeChapterReader(JSON.parse(readFileSync(join(DATA_DIR, 'books.json'), 'utf8')), lecteur);
    return citationsDe((jeu) => chapitres(OU[jeu].abbr, OU[jeu].chapitre) ?? []);
  }, { cites: JEUX.map((jeu) => ({ book: OU[jeu].book })) });
/** Les citations dont la note n'est pas la réf nue `<ABRÉV> <chapitre> l.<n>` de l'UNIQUE ligne qui
 *  porte l'entrée. */
const fautives = (cs: readonly Citation[]) =>
  cs.flatMap(({ jeu, cle, note, lignes }) => {
    const c = parseLineCitation(note);
    const ok = lignes.length === 1 && note === `${refDe(jeu)} l.${lignes[0]}` && c?.line === lignes[0];
    return ok ? [] : [`${cle} : note « ${note} », ligne(s) de l'entrée dans ${refDe(jeu)} : ${lignes.join(', ') || 'aucune'}`];
  });

describe('criticals.json — la note cite la LIGNE qui porte l’entrée, dans chaque jeu (#1898)', () => {
  it.each(JEUX)('%s : 4 documents-tables de 20 rangées, tous au livre du jeu', (jeu) => {
    for (const f of FAMILLES) {
      const d = critiqueDoc(jeu, f, catalogueDuProcessus());
      expect(d.source?.book, `${jeu}/${f} : livre`).toBe(OU[jeu].book);
      expect(d.entries.length, `${jeu}/${f} : 20 rangées attendues`).toBe(20);
      for (const r of d.entries) expect(r.source.book, `${jeu}/${f}/${r.id} : livre`).toBe(OU[jeu].book);
    }
  });

  it('chaque note est la réf nue de SA ligne : fourchette et libellé pour une rangée, titre pour une table', () => {
    const f = fautives(citations());
    expect(f, `citation(s) hors de leur ligne :\n  ${f.join('\n  ')}`).toEqual([]);
  });

  it('l’instrument MORD : une note décalée d’une ligne, dans un sens ou dans l’autre, est refusée', () => {
    const cs = citations();
    for (const d of [1, -1]) {
      for (const [i, x] of cs.entries()) {
        const decale = cs.map((y, j) =>
          j === i ? { ...y, note: `${refDe(y.jeu)} l.${(parseLineCitation(y.note)?.line ?? 0) + d}` } : y,
        );
        expect(fautives(decale).map((s) => s.split(' ')[0]), `${x.cle} décalée de ${d}`).toEqual([x.cle]);
      }
    }
  });
});
