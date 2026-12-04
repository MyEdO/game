import { describe, it, expect } from 'vitest';
import { auditFolio } from '../../scripts/guards/lib/folioIntegrity.mjs';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';
import { structures } from './index';

/**
 * Garde-fou « le folio déclaré par une structure est celui où vit sa `desc` » (#1467 L1b V-Src).
 *
 * `structures.json` portait une réf de source à granularité CHAPITRE (`{book, chapter}`), forme
 * PROPRE au dataset qu'aucun instrument du dépôt ne savait confronter : ni `auditFolio` (voie
 * desc-verbatim → ancre `data-folio`), ni `auditAlignment` ne mordent sans `page`. La migration
 * `scripts/migrations/2026-08-27-l1b-1a-structures-folio.mjs` l'a passée au `sourceRefSchema`
 * commun ; ce test est ce qui rend la migration VÉRIFIABLE plutôt que déclarée.
 *
 * Ce qu'il mesure : chaque entrée `aux-armes` porte une `desc` VERBATIM, donc `auditFolio` peut
 * chercher où ce texte vit dans l'extraction et le confronter au folio déclaré. Le verdict exigé est
 * `folio-ok` — un folio faux rend `folio-ment`, un folio hors livre `folio-impossible`.
 *
 * Les entrées `archives-de-l-empire-2` n'ont PAS de `desc` (elles sont des lignes de table nues) :
 * elles sont hors de portée de cette voie et le test le DIT plutôt que de les compter vertes. Leur
 * folio 89 est attesté par l'ancre de titre de leur table (`ADE II 8` l.280
 * « BARRICADES ET PROTECTIONS TYPIQUES », folio gouvernant 89), relevé au geste de migration.
 */

const ENTREES = structures;
const AUX_ARMES = ENTREES.filter((s) => s.source.book === 'aux-armes');
const ADE_II = ENTREES.filter((s) => s.source.book === 'archives-de-l-empire-2');

/** Le folio VOISIN de la table AA (119↔120) : la plus petite erreur possible. */
const croise = (page: number) => (page === 119 ? 120 : 119);

let verdicts: Map<string, { declare: string; croise: string }> | undefined;
/** Les verdicts d'`auditFolio` de chaque entrée aux-armes à `desc`, au folio déclaré et au folio croisé, joués DANS la
 *  porte du Source (`violationsDesLivres`, patron de `book-source-integrity.test.ts`). Mémoïsé : un seul passage. */
const verdictsAuxArmes = () => (verdicts ??= new Map(violationsDesLivres(
  (_, deLivre, lecteur) => deLivre.map(({ id, book, page, desc }) => [id, {
    declare: auditFolio({ book, page, desc }, lecteur).verdict,
    croise: auditFolio({ book, page: croise(page), desc }, lecteur).verdict,
  }] as const),
  { cites: AUX_ARMES.flatMap(({ id, source: { book, page }, desc }) => (desc && page !== undefined ? [{ id, book, page, desc }] : [])) },
).map(({ violation }) => violation)));

describe('structures.json — folio de source confronté à l’extraction (#1467 L1b)', () => {
  it('chaque entrée aux-armes déclare le folio où vit sa `desc` (auditFolio → folio-ok)', () => {
    expect(AUX_ARMES.length).toBeGreaterThan(0);
    const verdicts = AUX_ARMES.map((s) => {
      expect(s.desc, `${s.id} : desc absente, la voie verbatim ne peut pas juger`).toBeTruthy();
      const verdict = verdictsAuxArmes().get(s.id)?.declare;
      return `${s.id} p.${s.source.page} → ${verdict}`;
    });
    const fautifs = verdicts.filter((v) => !v.endsWith('→ folio-ok'));
    expect(fautifs, `folio(s) non attesté(s) :\n  ${fautifs.join('\n  ')}`).toEqual([]);
  });

  it('l’instrument MORD : au folio CROISÉ (119↔120), chaque entrée rend `folio-ment`', () => {
    // Sans ce volet, le test précédent ne prouve rien : un `auditFolio` qui dirait `folio-ok` à
    // tout le monde le passerait aussi. La table AA court sur deux folios voisins — échanger l'un
    // pour l'autre est la plus PETITE erreur possible, et elle doit déjà être vue.
    const survivants = AUX_ARMES.filter((s) => verdictsAuxArmes().get(s.id)?.croise !== 'folio-ment');
    expect(survivants.map((s) => s.id), 'entrée(s) que le folio croisé ne réfute PAS').toEqual([]);
    expect(AUX_ARMES.length).toBeGreaterThan(0);
  });

  it('la source est au FOLIO (`page`), jamais au chapitre — sur chaque entrée', () => {
    expect(ENTREES.length).toBeGreaterThan(0);
    for (const s of ENTREES) {
      expect(typeof s.source.page, `${s.id} : \`page\` absente ou non numérique`).toBe('number');
    }
  });

  it('les folios posés sont exactement ceux attestés : ADE II 89, AA 119-120', () => {
    expect(new Set(ADE_II.map((s) => s.source.page))).toEqual(new Set([89]));
    expect(new Set(AUX_ARMES.map((s) => s.source.page))).toEqual(new Set([119, 120]));
  });

  it('les entrées ADE II sont HORS de la voie verbatim (aucune `desc`) — couverture dite, pas supposée', () => {
    expect(ADE_II.every((s) => !s.desc)).toBe(true);
  });
});
