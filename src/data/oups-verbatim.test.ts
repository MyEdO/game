/**
 * GARDE DE VERBATIM — `oups.json` `label` ↔ `Source/` (AGENTS.md règle 5) : chaque bande du Tableau des Oups ! porte le
 * texte de SA ligne du livre (LDB 14 l.24-30), et l'Incident de Tir celui de son paragraphe (LDB 14 l.34). Les sauts de
 * ligne de cellule (`<br>`) du Markdown extrait se lisent comme une espace ; aucun autre caractère n'est réécrit.
 *
 * Le chapitre est celui que cite la `source.note` de chaque rangée, dans le livre de sa `source.book`, lu par la porte du
 * Source (`violationsDesLivres`, #5573) : l'invariant rend ses écarts, jamais la prose.
 */
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { oupsMisfire, oupsTable } from './schemas/catalogue/oups';
import { describe, it, expect } from 'vitest';
import { fichierDuChapitre } from './schemas/source/decoupe/chapitre';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';
import { citationsALaLigne } from '../../scripts/guards/lib/folioLineAlign.mjs';

/** Les bandes du Tableau des Oups ! d'un chapitre : `min-max` (00 vaut 100) → le texte de la cellule. */
function bandesDuChapitre(lignes: string[]): Map<string, string> {
  const bandes = new Map<string, string>();
  for (const l of lignes) {
    const m = /^\| (\d\d)-(\d\d)\s*\| (.*?)\s*\|$/.exec(l);
    if (m) bandes.set(`${Number(m[1])}-${m[2] === '00' ? 100 : Number(m[2])}`, m[3].split('<br>').join(' '));
  }
  return bandes;
}

/** Le paragraphe qui suit le titre « INCIDENT DE TIR » d'un chapitre. */
const incidentDuChapitre = (lignes: string[]) =>
  lignes.slice(lignes.findIndex((l) => l.startsWith('#### INCIDENT DE TIR')) + 1).find((l) => l.trim());

/** Le numéro de chapitre que cite une note (`… LDB 14 l.34` → `14`). */
const chapitreDeLaNote = (note: string | undefined) => citationsALaLigne(note)[0]?.chapter;

const bandes = oupsTable(catalogueDuProcessus());
const incident = oupsMisfire(catalogueDuProcessus());
const rangees = [...bandes, incident].map((e) => ({ id: e.id, label: e.label, book: e.source.book, note: e.source.note, bande: e.kind === 'misfire' ? null : `${e.min}-${e.max}` }));

/** Ce que l'invariant constate : les bandes de chaque chapitre cité, et chaque rangée dont le libellé n'est pas le texte
 *  de sa ligne (`chapitre-introuvable`, `different`). */
type Constat = { chapitre: string; bandes: string[] } | { id: string; ecart: 'chapitre-introuvable' | 'different' };

let constats: Constat[] | undefined;
/** Les constats de chaque livre cité, joués DANS la porte. Mémoïsé : un seul passage pour toute la garde. */
function constatsDesLivres(): Constat[] {
  constats ??= violationsDesLivres(
    (chapitres, deLivre): Constat[] => {
      const lignesDe = (ch: number | undefined) => {
        const fichier = fichierDuChapitre(chapitres.map((c) => c.fichier), ch);
        return chapitres.find((c) => c.fichier === fichier)?.texte.split('\n');
      };
      const cites = [...new Set(deLivre.map((r) => chapitreDeLaNote(r.note)))];
      const parChapitre: Constat[] = cites.flatMap((ch) => {
        const lignes = lignesDe(ch);
        return lignes ? [{ chapitre: String(ch), bandes: [...bandesDuChapitre(lignes).keys()] }] : [];
      });
      const ecarts = deLivre.flatMap((r): Constat[] => {
        const lignes = lignesDe(chapitreDeLaNote(r.note));
        if (!lignes) return [{ id: r.id, ecart: 'chapitre-introuvable' }];
        const attendu = r.bande === null ? incidentDuChapitre(lignes) : bandesDuChapitre(lignes).get(r.bande);
        return r.label === attendu ? [] : [{ id: r.id, ecart: 'different' }];
      });
      return [...parChapitre, ...ecarts];
    },
    { cites: rangees },
  ).map(({ violation }) => violation);
  return constats!;
}

describe('oups.json — chaque libellé est le VERBATIM de sa ligne du Tableau des Oups ! (règle 5)', () => {
  it('le chapitre cité porte les 7 bandes de la table', () => {
    expect(constatsDesLivres().flatMap((c) => ('chapitre' in c ? [c.bandes] : []))).toEqual([
      ['1-20', '21-40', '41-60', '61-70', '71-80', '81-90', '91-100'],
    ]);
  });

  it('chaque bande, et l’Incident de Tir (paragraphe « INCIDENT DE TIR ! »), porte le texte de sa ligne du livre', () => {
    expect(rangees.filter((r) => r.bande === null)).toHaveLength(1);
    expect(constatsDesLivres().filter((c) => 'id' in c)).toEqual([]);
  });
});
