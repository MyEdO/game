/**
 * Garde d'ATTESTATION des emplacements SECONDAIRES `alsoIn[]` (#563 Lot 1 item 2). L'ANCRE
 * (`source`) reste vérifiée par `book-source-integrity.test.ts` (règle 5, voie A/B) ; ce module
 * vérifie que chaque `alsoIn[i]` porte une PREUVE POSITIVE (label de l'entrée, ou `quote` authoré)
 * retrouvée dans le SPAN du folio déclaré — charge de la preuve sur l'auteur, jamais une réfutation
 * par absence (doctrine `folioIntegrity.mjs` — un folio de TABLE ne porte pas la desc, `quote`
 * couvre ce cas, ex. `zweihander-flamberge`/`cimeterre`).
 *
 * Lot 2 (#563) a migré 15 entrées réelles (`traits.json`/`qualities.json`/`trappings.json`/
 * `spells.json`/`naval-traits.json`) : elles se jugent au lecteur que rend la porte du Source (`violationsDuLecteur`,
 * #5573). Les morsures ci-dessous isolent chaque cas sur un livre FORGÉ (`livresForges`) au dossier que le registre
 * déclare pour son livre : folios, titres et prose inventés.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import {
  auditSecondaries, auditSecondaryRef, secondaryEntriesOf,
} from '../../scripts/guards/lib/folioIntegrity.mjs';
import { violationsDuLecteur } from '../../scripts/source/porteDuSource.mjs';
import { livresForges } from '../../scripts/raw/lib/livreForge.testkit.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { livreExtraitDe } from '../../scripts/source/registre-livres.mjs';
import { enTexte } from '../lib/enTexte';

const DIR = __dirname;
/** Les datasets `.json` de `src/data`, en ordre total — UN listage pour les deux sites qui le lisent. */
const DATASETS = listerDossier(DIR).filter((f) => f.endsWith('.json'));

describe('secondaryEntriesOf — walk de `alsoIn[]`', () => {
  it('collecte chaque emplacement secondaire avec le label du porteur et son propre quote', () => {
    const data = [
      {
        id: 'exemple',
        label: 'Exemple',
        source: { book: 'livre-de-base', page: 1 },
        alsoIn: [{ book: 'zoo-imperial', page: 901, quote: 'une preuve' }],
      },
    ];
    expect(secondaryEntriesOf(data)).toEqual([
      { key: 'exemple.alsoIn[0]', book: 'zoo-imperial', page: 901, label: 'Exemple', quote: 'une preuve' },
    ]);
  });

  it('ignore une entrée sans alsoIn', () => {
    expect(secondaryEntriesOf([{ id: 'x', label: 'X', source: { book: 'livre-de-base', page: 1 } }])).toEqual([]);
  });
});

describe('auditSecondaryRef — attestation POSITIVE (#563 Lot 1 item 2, morsures)', () => {
  const LIVRE = 'zoo-imperial';
  /** Folio de la section `SOUFFLE FORGÉ` ; `PHRASE` y est imprimée. */
  const FOLIO = 901;
  const PHRASE = 'cette bête forgée souffle une brume inventée sur toute la page du banc';
  /** Tête de chapitre (#1897) : `03 - Tete.md` porte `QUOTE_DE_TETE` AVANT son premier marqueur (911), et
   *  `02 - Avant.md` finit sur 910 : la continuité situe la tête en 910. */
  const QUOTE_DE_TETE = 'une phrase inventée qui ouvre son chapitre avant tout marqueur de folio';
  const forge = livresForges({
    [livreExtraitDe(LIVRE).dir]: {
      '01 - Bete forgee.md': [
        `# <span id="page-1-0" data-folio="${FOLIO}"></span>**BÊTE FORGÉE**`, '', '#### **SOUFFLE FORGÉ**', '', `${PHRASE}.`, '',
        `<span id="page-2-0" data-folio="${FOLIO + 1}"></span>Une suite inventée.`, '',
      ].join('\n'),
      '02 - Avant.md': [
        '<span id="page-3-0" data-folio="909"></span>Une page inventée.', '',
        '<span id="page-4-0" data-folio="910"></span>La dernière page inventée du chapitre.', '',
      ].join('\n'),
      '03 - Tete.md': [
        '# **TÊTE FORGÉE**', '', `${QUOTE_DE_TETE}.`, '',
        '<span id="page-5-0" data-folio="911"></span>Une page inventée.', '',
      ].join('\n'),
    },
  });
  afterAll(forge.effacer);
  const audit = (entry: { page: number; label: string | undefined; quote: string | undefined }, book = LIVRE) =>
    auditSecondaryRef({ book, ...entry }, forge.lecteur);

  it('ATTESTÉ par LABEL : le titre de section retrouvé dans le span du folio déclaré', () => {
    const r = audit({ page: FOLIO, label: 'Souffle forgé', quote: undefined });
    expect(r.verdict).toBe('attesté');
    expect(r.via).toBe('label');
  });

  it('MORSURE (a) — ni label ni quote dans le span déclaré → non-attesté (rouge)', () => {
    // Le folio 909 existe (dans les bornes), mais ce label fabriqué n'y figure nulle part.
    const r = audit({ page: 909, label: 'Souffle-Inexistant-XYZ', quote: undefined });
    expect(r.verdict).toBe('non-attesté');
  });

  it('MORSURE (b) — folio hors bornes du livre → folio-impossible (rouge)', () => {
    const r = audit({ page: 999999, label: 'Souffle forgé', quote: undefined });
    expect(r.verdict).toBe('folio-impossible');
    expect(r.max).toBe(911);
  });

  it('MORSURE (c) — quote NON verbatim (mot altéré) → non-attesté (rouge)', () => {
    const r = audit({ page: FOLIO, label: undefined, quote: PHRASE.replace('souffle', 'CRACHE') });
    expect(r.verdict).toBe('non-attesté');
  });

  it('ATTESTÉ par QUOTE verbatim (cas TABLE, où le label du porteur ne suffit pas)', () => {
    const r = audit({ page: FOLIO, label: undefined, quote: PHRASE });
    expect(r.verdict).toBe('attesté');
    expect(r.via).toBe('quote');
  });

  it.each([
    [910, 'attesté'],
    [911, 'non-attesté'],
  ] as const)('tête de chapitre, située par continuité : quote en folio %i → %s', (page, verdict) => {
    expect(audit({ page, label: undefined, quote: QUOTE_DE_TETE }).verdict).toBe(verdict);
  });

  it('livre-hors-atlas si le livre déclaré n\'a pas d\'extraction FR', () => {
    const r = audit({ page: 1, label: 'X', quote: undefined }, 'inexistant');
    expect(r.verdict).toBe('livre-hors-atlas');
  });
});

/** Nombre d'éléments de TOUT tableau `alsoIn` du document, quelle que soit leur forme — le compte que
 *  l'audit doit avoir VU, mesuré sans passer par son marcheur (`secondaryEntriesOf`). */
function alsoInPoses(node: unknown): number {
  if (!node || typeof node !== 'object') return 0;
  if (Array.isArray(node)) return node.reduce((n: number, x) => n + alsoInPoses(x), 0);
  return Object.entries(node).reduce(
    (n, [k, v]) => n + (k === 'alsoIn' && Array.isArray(v) ? v.length : 0) + alsoInPoses(v),
    0,
  );
}

let reel: ReturnType<typeof auditSecondaries> | undefined;
/** L'audit des `alsoIn` réels, joué au lecteur que rend la porte du Source (`violationsDuLecteur`, livres extraits de
 *  `books.json`). Mémoïsé : un seul passage par la porte pour toute la garde. */
function auditReel(): ReturnType<typeof auditSecondaries> {
  reel ??= violationsDuLecteur((lecteur) => [auditSecondaries(DIR, lecteur)])[0];
  return reel;
}

describe('auditSecondaries — les entrées `alsoIn` réelles de src/data/*.json', () => {
  it('toutes les entrées `alsoIn` réelles sont ATTESTÉES (aucune violation)', () => {
    expect(auditReel().violations).toEqual([]);
  });

  it('l’audit VOIT chaque `alsoIn` posé : aucun emplacement secondaire ne sort de la mesure en silence', () => {
    const poses = DATASETS.filter((f) => f !== 'books.json')
      .reduce((n, f) => n + alsoInPoses(JSON.parse(readFileSync(join(DIR, f), 'utf8'))), 0);
    const { total } = auditReel();
    expect(poses, 'aucun `alsoIn` posé : la garde ne mesurerait rien').toBeGreaterThan(0);
    expect(total, `${poses} emplacement(s) posé(s), ${total} audité(s)`).toBe(poses);
  });
});

/**
 * Un `alsoIn` STRICTEMENT égal à son ancre (même `book` ET même `page`) n'atteste rien : l'entrée
 * est déjà à cet emplacement par sa `source`. C'est un no-op documentaire — en pratique un canal
 * détourné pour transporter une donnée du livre faute de champ typé (la donnée appartient à la
 * `desc`, règle stricte 5). Distinct du cas LÉGITIME multi-folios : même livre, page DIFFÉRENTE
 * (une entrée à cheval sur deux pages, ex. `cimeterre`).
 */
function selfRepublications(data: unknown): string[] {
  const out: string[] = [];
  const walk = (o: unknown): void => {
    if (o == null || typeof o !== 'object') return;
    if (Array.isArray(o)) { for (const x of o) walk(x); return; }
    const rec = o as Record<string, unknown>;
    const src = rec.source as { book?: unknown; page?: unknown } | undefined;
    if (Array.isArray(rec.alsoIn) && src && typeof src.book === 'string' && typeof src.page === 'number') {
      rec.alsoIn.forEach((raw, i) => {
        const s = raw as { book?: unknown; page?: unknown };
        if (s?.book === src.book && s?.page === src.page) out.push(`${enTexte(rec.id ?? rec.label ?? '?')}.alsoIn[${i}] = source (${enTexte(src.book)} p.${enTexte(src.page)})`);
      });
    }
    for (const v of Object.values(rec)) walk(v);
  };
  walk(data);
  return out;
}

describe('un `alsoIn` ne républie JAMAIS son ancre (livre ET folio identiques)', () => {
  it('EXHAUSTIF : aucun dataset de src/data/*.json ne porte de secondaire égal à sa source', () => {
    const offenders = DATASETS.flatMap((f) => selfRepublications(JSON.parse(readFileSync(join(DIR, f), 'utf8'))).map((k) => `${f}: ${k}`));
    expect(offenders).toEqual([]);
  });

  it('MORSURE — un secondaire forgé sur le folio de l\'ancre est dénoncé', () => {
    expect(
      selfRepublications([
        { id: 'forge', source: { book: 'vents-de-la-magie', page: 901 }, alsoIn: [{ book: 'vents-de-la-magie', page: 901, quote: 'une preuve' }] },
      ]),
    ).toEqual(['forge.alsoIn[0] = source (vents-de-la-magie p.901)']);
  });

  it('LÉGITIME — même livre, folio DIFFÉRENT (entrée à cheval sur deux pages) reste muet', () => {
    expect(
      selfRepublications([{ id: 'cheval', source: { book: 'livre-de-base', page: 901 }, alsoIn: [{ book: 'livre-de-base', page: 902 }] }]),
    ).toEqual([]);
  });
});
