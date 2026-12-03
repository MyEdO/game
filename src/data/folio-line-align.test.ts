import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { auditAlignment, citedEntries, refsALaLigne } from '../../scripts/guards/lib/folioLineAlign.mjs';
import {
  FOLIO_LINE_ALIGN_NON_JUGEABLE,
  FOLIO_LINE_ALIGN_RATCHET,
} from '../../scripts/guards/lib/folioLineAlignStock.mjs';
import {
  auditFolioLineAlign,
  citationsParCle,
  DOSSIER_DATA,
  regenerations,
  sitesDesNonJugeables,
  sitesDesViolations,
} from '../../scripts/guards/lib/folioLineAlignAudit';
import { ecartDuVolet } from '../../scripts/guards/lib/stock.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { ecartDeRegeneration, texteEnPlace } from '../../scripts/guards/lib/stockDeSites.mjs';
import { estObjet } from '../lib/objet.mjs';

/**
 * Garde-fou « le FOLIO déclaré tombe sur la LIGNE citée » (#1318).
 *
 * Une entrée qui porte `source: {book, page}` ET une citation à la ligne (`source.note`, ou son
 * champ `ref` frère) se cite DEUX fois ; chaque item `alsoIn[i]` à `{book, page}` se cite de même
 * par chacune des réfs à la ligne de sa `note`, et entre dans la mesure sous l'id `<id>.alsoIn[i]`.
 * L'extraction Marker sème des ancres `data-folio` : la ligne citée tombe donc sous une ancre, et
 * cette ancre EST le folio de l'item. Divergence = l'une des deux citations ment, et rien ne le
 * montre à la lecture.
 *
 * Complément de `book-source-integrity.test.ts` (voies A/B/C), qui part de la `desc` VERBATIM : les
 * enjeux de jet (`stakes`) et le registre des règles
 * optionnelles n'ont pas de `desc` — ils lui sont invisibles, ils ne le sont pas ici.
 *
 * MODE CLIQUET : `FOLIO_LINE_ALIGN_RATCHET` gèle les désalignements restants en entrées
 * `{ fichier, ref, occurrence }` (`ecartDuVolet`, `scripts/guards/lib/stock.mjs`) — la forme que la
 * porte de plage VOIT, et qui se passe de plafond : une entrée de plus se déclare par son `fichier`.
 * Toute NOUVELLE divergence fait rouge nominativement ; toute entrée qui cesse de diverger SORT du
 * stock à la régénération
 * (`npx tsx scripts/guards/lib/regenStock.mts scripts/guards/lib/folioLineAlignAudit.ts`, second volet).
 *
 * COUVERTURE, pas confiance : tout folio posé à `reglesOptionnelles.json` est machine-vérifié, hors
 * ceux qu'une zone SANS ancre exploitable (`reason: 'queue-trouee'`) rend non jugeables : ceux-là sont
 * gelés nominativement dans `FOLIO_LINE_ALIGN_NON_JUGEABLE`, et le `it` MESURE de ce bloc empêche
 * leur compte de dériver en silence.
 */

const DATA_DIR = __dirname;

/** Couverture MESURÉE le 2026-11-30 (#5330) : `src/data/*.json` porte 5253 entrées à `source:{book,page}`, dont 1983
 *  citent AUSSI une ligne, plus 25 réfs à la ligne d'items `alsoIn[]` — 2008 citations, 1175 jugées ici, 833
 *  écartées (831 hors-forme, 2 sans-ancre). Les deux bornes ci-dessous rendent ces chiffres OPPOSABLES, chacune dans
 *  son sens, sans marge : la prochaine entrée d'un livre extrait sourcée SANS citer sa ligne fait rouge, comme la
 *  prochaine citation qui cesse d'être jugée. */
const SCANNED_MIN = 1175;
/** Remesurée le 2026-11-30 (#5330) sur les seuls livres extraits : 5253 sourcées, 1983 citées, 474 d'un livre sans
 *  extraction. */
const SANS_CITATION_MAX = 2800;

/** Livres sans extraction sous `Source/` (sans `dir`, `docs/ajouter-un-livre-source.md` § 3) : leurs entrées n'ont
 *  aucune ligne à citer. */
const SANS_EXTRACTION = new Set(
  (JSON.parse(readFileSync(join(DATA_DIR, 'books.json'), 'utf8')) as { id: string; dir?: string }[]).filter((b) => !b.dir).map((b) => b.id),
);

/** Entrées à `source:{book,page}` (SOURCÉES), celles qui citent AUSSI une ligne (CITÉES), même règle de lecture que
 *  `citedEntries` : `source.note`, à défaut le champ `ref` frère, plus une citation par réf à la ligne de chaque
 *  item `alsoIn[]` à `{book, page}` (`refsALaLigne`), et celles d'un livre extrait qui n'en citent pas. */
function compteSources(dir: string): { sourcees: number; citees: number; sansCitation: number } {
  let sourcees = 0;
  let citees = 0;
  let sansCitation = 0;
  const walk = (node: unknown): void => {
    if (Array.isArray(node)) return node.forEach(walk);
    if (!node || typeof node !== 'object') return;
    const rec = node as Record<string, unknown>;
    const s = rec.source as Record<string, unknown> | undefined;
    if (estObjet(s) && typeof s.book === 'string' && typeof s.page === 'number') {
      sourcees++;
      if (typeof s.note === 'string' || typeof rec.ref === 'string') citees++;
      else if (!SANS_EXTRACTION.has(s.book)) sansCitation++;
    }
    if (Array.isArray(rec.alsoIn)) {
      for (const a of rec.alsoIn) {
        if (estObjet(a) && typeof a.book === 'string' && typeof a.page === 'number') citees += refsALaLigne(a.note).length;
      }
    }
    for (const [k, v] of Object.entries(rec)) if (k !== 'source') walk(v);
  };
  for (const f of listerDossier(dir).filter((x) => x.endsWith('.json'))) {
    walk(JSON.parse(readFileSync(join(dir, f), 'utf8')));
  }
  return { sourcees, citees, sansCitation };
}

const STOCK = 'scripts/guards/lib/folioLineAlignStock.mjs';
const REGEN = 'npx tsx scripts/guards/lib/regenStock.mts scripts/guards/lib/folioLineAlignAudit.ts';

describe('garde-fou « folio déclaré ↔ ligne citée » (cliquet, #1318)', () => {
  const [rapport] = violationsDuLecteur((lecteur) => [auditFolioLineAlign(DOSSIER_DATA, lecteur)]);
  const { scanned, violations, ignored } = rapport;
  const ecartDesalignes = ecartDuVolet({
    sites: sitesDesViolations(violations), stock: FOLIO_LINE_ALIGN_RATCHET, ou: STOCK,
  });
  const ecartNonJugeables = ecartDuVolet({
    sites: sitesDesNonJugeables(ignored), stock: FOLIO_LINE_ALIGN_NON_JUGEABLE, ou: STOCK,
  });

  /** La citation et les DEUX folios, RENDUS depuis le disque du jour — le stock ne les grave pas
   *  (une copie gelée dirait le folio d'hier après une ré-extraction Marker). */
  const citations = citationsParCle(violations);
  const avecCitation = (lignes: readonly string[]) =>
    lignes.map((l) => {
      const cite = [...citations].find(([cle]) => l.includes(`${cle} ::`))?.[1];
      return cite ? `${l}\n      ${cite}` : l;
    });

  it('aucun désalignement NOUVEAU (hors stock gelé)', () => {
    const nouvelles = avecCitation(ecartDesalignes.neuves);
    expect(
      nouvelles,
      'Folio déclaré et ligne citée se contredisent — RELEVER le passage au `Source/` (marqueur ' +
        `data-folio) et corriger celle des deux qui ment :\n${nouvelles.join('\n')}`,
    ).toEqual([]);
  });

  it('CLIQUET : toute entrée du stock qui ne diverge plus doit en être RETIRÉE', () => {
    const { perimees } = ecartDesalignes;
    expect(perimees, `Entrée(s) alignée(s) — régénérer (${REGEN}) :\n${perimees.join('\n')}`).toEqual([]);
  });

  it('le stock committé est un point fixe de sa régénération', () => {
    for (const r of regenerations(rapport)) expect(ecartDeRegeneration(r, texteEnPlace(r.chemin))).toBeNull();
  });

  it('CLIQUET DE COUVERTURE : les entrées JUGÉES ne reculent pas, les entrées SANS citation ne croissent pas (2026-09-01)', () => {
    const { sourcees, citees, sansCitation } = compteSources(DATA_DIR);
    expect(citees, 'le compte de citations diverge de celui de `citedEntries` — la mesure ci-dessous ne porte plus sur la même population').toBe(
      scanned + ignored.length,
    );
    expect(
      scanned,
      `couverture EN RECUL : ${scanned} entrées jugées pour ${SCANNED_MIN} au relevé — une entrée cesse d'être machine-vérifiée sans le dire`,
    ).toBeGreaterThanOrEqual(SCANNED_MIN);
    expect(
      sansCitation,
      `entrées d'un livre extrait SANS citation à la ligne : ${sansCitation} pour ${SANS_CITATION_MAX} au relevé (${sourcees} sourcées, ${citees} citées) — une entrée neuve doit citer sa ligne, pas grossir l'angle mort`,
    ).toBeLessThanOrEqual(SANS_CITATION_MAX);
  });

  it('MESURE : les folios de reglesOptionnelles sont MACHINE-vérifiés, hors les non-jugeables nommés au stock', () => {
    expect(scanned).toBeGreaterThan(200);
    const regles = violations.filter((v) => v.file === 'reglesOptionnelles.json');
    expect(regles, `reglesOptionnelles.json doit rester à ZÉRO désalignement :\n${regles.map((v) => v.key).join('\n')}`).toEqual([]);

    const nonJugees = ignored
      .filter((i) => i.file === 'reglesOptionnelles.json' && i.reason !== 'hors-forme')
      .map((i) => i.id);
    expect(new Set(nonJugees)).toEqual(
      new Set(FOLIO_LINE_ALIGN_NON_JUGEABLE
        .filter((e) => e.fichier === `${DOSSIER_DATA}/reglesOptionnelles.json`)
        .map((e) => e.ref)),
    );
  });

  it('COUVERTURE : aucune entrée n\'est jugée depuis un span à TROU, et les non-jugeables sont ceux du stock', () => {
    const trous = ignored.filter((i) => i.reason === 'span-a-trou').map((i) => `${i.key} (« ${i.cite} »)`);
    expect(
      trous,
      'Entrée(s) citant une ligne dans un span sans ancre intermédiaire — le folio n\'y est PAS ' +
        `mesurable : les geler dans FOLIO_LINE_ALIGN_NON_JUGEABLE :\n${trous.join('\n')}`,
    ).toEqual([]);

    const bouge = [...ecartNonJugeables.neuves, ...ecartNonJugeables.perimees];
    expect(bouge, `La liste des entrées non jugeables a bougé — régénérer (${REGEN}) :\n${bouge.join('\n')}`).toEqual([]);
  });
});

describe('les items `alsoIn[]` cités à la ligne entrent dans la même mesure (#5330)', () => {
  /** Registre FIXTURE à livres inventés : le chapitre 8 de ALF met sa ligne 3 sous le folio 102, sa ligne 6 sous le 104 ;
   *  le chapitre 16 de BTA, ses lignes 2 et 3 sous le 157. */
  const chapitres: Record<string, string[]> = {
    'ALF|8': ['', '<span data-folio="102"></span>', 'Infectée', '<span data-folio="103"></span>', '<span data-folio="104"></span>', 'Infectée (suite)', '<span data-folio="105"></span>'],
    'BTA|16': ['<span data-folio="157"></span>', 'Malepierre', 'Malepierre (suite)', '<span data-folio="158"></span>'],
  };
  const abbrOf = (book: string) => ({ 'livre-alpha': 'ALF', 'livre-beta': 'BTA' })[book];
  const lignes = (abbr: string, ch: number) => chapitres[`${abbr}|${ch}`] ?? null;
  const mesure = (data: unknown) => auditAlignment(citedEntries(data, 'qualities.json'), abbrOf, lignes);
  /** Réf de FIXTURE construite, jamais écrite en graphie canonique (patron `fixtureRef` de `src/raw-ref-integrity.test.ts`). */
  const fixtureRef = (abbr: string, ch: string, line: number): string => [abbr, ch, `l.${line}`].join(' ');

  it('un item `alsoIn` à folio faux est un désalignement nommé à son site `<id>.alsoIn[i]`, citation rendue', () => {
    const { violations } = mesure([{
      id: 'infecte',
      alsoIn: [{ book: 'livre-alpha', page: 102, note: fixtureRef('ALF', '08', 3) }, { book: 'livre-alpha', page: 102, note: fixtureRef('ALF', '08', 6) }],
    }]);
    expect(sitesDesViolations(violations)).toEqual([{ fichier: `${DOSSIER_DATA}/qualities.json`, ref: 'infecte.alsoIn[1]' }]);
    expect(citationsParCle(violations).get(`${DOSSIER_DATA}/qualities.json :: infecte.alsoIn[1]`)).toBe(
      `« ${fixtureRef('ALF', '08', 6)} » tombe sous data-folio="104", source.page dit 102`,
    );
  });

  it('une note à DEUX réfs donne deux citations jugées, alignées sur le folio de l’item', () => {
    const { scanned, violations, ignored } = mesure([{
      id: 'malepierre',
      alsoIn: [{ book: 'livre-beta', page: 157, note: `${fixtureRef('BTA', '16', 2)} ; ${fixtureRef('BTA', '16', 3)}` }],
    }]);
    expect({ scanned, violations, ignored }).toEqual({ scanned: 2, violations: [], ignored: [] });
  });
});
