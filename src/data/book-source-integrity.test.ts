/**
 * Garde d'INTÉGRITÉ DU FOLIO (#536, #1200, #1389, #6140).
 *
 * QUESTION : la `desc` verbatim d'une entrée (A), retrouvée dans le `Source/` du livre que déclare sa `source` (B),
 * tombe-t-elle sous la page déclarée (C) ? Une entrée adressée (`descRef`) entre au même dénominateur avec le texte que
 * son adresse résout.
 *
 * PRIMITIVE : `auditDesEntrees` (`scripts/guards/lib/folioIntegrity.mjs`), jouée dans la porte du Source
 * (`violationsDesLivres`). La `desc` juge la première ; à défaut la ligne citée, que juge
 * `folio-line-align.test.ts` ; à défaut le titre de section, puis la section que nomme l'adresse.
 *
 * PÉRIMÈTRE : toutes les entrées à prose de `src/data/*.json` dont le livre est extrait, sans stock ni plafond : aucune
 * réfutation, aucune entrée irrésolue.
 *
 * ANGLES MORTS : un livre sans extraction ; un folio à borne haute inconnue (aucun marqueur ne suit dans le chapitre).
 */
import { describe, it, expect } from 'vitest';
import {
  auditDesEntrees, auditFolio, citedEntriesOf, entreesCiteesDuDossier,
  type AuditDesFolios,
} from '../../scripts/guards/lib/folioIntegrity.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { sigleDe } from '../../scripts/raw/_lib.mjs';
import type { LecteurDesFolios } from '../../scripts/source/lieux.mjs';
import { violationsDesLivres } from '../../scripts/source/porteDuSource.mjs';
import { fragmentBlocs, parseChapitre } from './schemas/source/decoupe/chapitre';

const DIR = __dirname;

/** Ce que l'audit des folios rend d'une entrée. */
type Constats = Pick<AuditDesFolios, 'violations' | 'titleViolations' | 'unresolved'>;
const LISTES = ['violations', 'titleViolations', 'unresolved'] as const;
type Liste = (typeof LISTES)[number];
type Constat = { [K in Liste]: { liste: K; v: Constats[K][number] } }[Liste];

/**
 * L'audit des folios (`auditDesEntrees`) joué DANS la porte (`violationsDesLivres`), livre par livre, sur les entrées
 * citées de `src/data` dont le livre est extrait (`livre-hors-atlas` n'entre dans aucune liste), au lecteur que la porte
 * rend (`LecteurDesFolios` : chapitres parsés et textes bruts, sommaire `00 - Index.md` compris), comme la production
 * (`audit-folios.mjs`).
 * Mémoïsé : un seul passage par la porte pour toute la garde.
 */
let constats: Constats | undefined;
function auditDesLivres(): Constats {
  if (constats) return constats;
  const cites = entreesCiteesDuDossier(DIR).filter((e) => sigleDe(e.book) !== null);
  const lus = violationsDesLivres(
    (_, deLivre, lecteur): Constat[] => {
      const r = auditDesEntrees(deLivre, lecteur);
      return LISTES.flatMap((liste) => (r[liste] as Constats[Liste][number][]).map((v) => ({ liste, v }) as Constat));
    },
    { cites },
  ).map(({ violation }) => violation);
  const de = <K extends Liste>(liste: K) => lus.filter((c) => c.liste === liste).map((c) => c.v) as Constats[K];
  constats = { violations: de('violations'), titleViolations: de('titleViolations'), unresolved: de('unresolved') };
  return constats;
}

const folios = (ranges: { lo: number; hi: number | null }[]) =>
  ranges.map((r) => (r.hi === null ? `${r.lo}+` : r.lo === r.hi ? `${r.lo}` : `${r.lo}-${r.hi}`)).join(',');

describe('intégrité du folio — source.page pointe sur la page qui porte la desc (#536)', () => {
  it('aucune entrée ne déclare un folio que son livre réfute', () => {
    expect(
      auditDesLivres().violations.map((v) =>
        v.voie === 'hors-livre'
          ? `${v.key} (${v.book}) déclare p.${v.page}, or le livre s’arrête au folio ${v.max}`
          : `${v.key} (${v.book}) déclare p.${v.page}, trouvée en folio ${folios(v.ranges)}`),
    ).toEqual([]);
  });

  it('aucune entrée ne déclare un folio réfuté par le titre de sa section (#1225)', () => {
    expect(
      auditDesLivres().titleViolations.map(
        (v) => `${v.key} (${v.book}) déclare p.${v.page}, titre le plus proche en folio ${v.proche?.lo ?? '?'} (écart ${v.ecart})`,
      ),
    ).toEqual([]);
  });

  it('aucune entrée ne reste sans preuve : desc, ligne citée, titre ou section adressée', () => {
    expect(
      auditDesLivres().unresolved.map((u) => `${u.key} p.${u.page} (${u.descVerdict}/${u.titreVerdict})`),
      'Citer la ligne du livre dans `source.note` (`<SIGLE> <chapitre> l.<ligne>`)',
    ).toEqual([]);
  });
});

/** Un livre FORGÉ en mémoire (`LecteurDesFolios`) : les `fichiers` du livre `livre`, sous le texte qu'ils portent. */
function livreForge(livre: string, fichiers: Record<string, string>): LecteurDesFolios {
  const parse = new Map(Object.entries(fichiers).map(([fichier, texte]) => [fichier.split(' ')[0], parseChapitre(texte)]));
  return {
    lire: (b, ch) => (b === livre ? parse.get(ch) ?? null : null),
    chapitres: (b) => (b === livre ? [...parse.keys()] : []),
    textes: (b) => (b === livre ? Object.entries(fichiers).map(([fichier, texte]) => ({ fichier, texte })) : []),
  };
}

/**
 * INVARIANCE de la preuve de folio sous ADRESSAGE (#1389 C4) : `citedEntriesOf` est l'HÔTE UNIQUE de
 * la question « qui entre au dénominateur, et avec quel texte ? ». Une entrée qui migre de `desc`
 * inline vers `descRef` doit y entrer AVEC LE MÊME TEXTE, donc recevoir le MÊME verdict — sans quoi
 * l'adressage déplacerait des entrées hors de l'audit en silence (l'évasion que #536 ferme).
 *
 * Fixture FORGÉE (ni donnée ni `Source/` du dépôt) : le MÊME passage d'un chapitre forgé, une fois recopié et une
 * fois adressé.
 */
const PASSAGE_FORGE =
  'Un passage forgé pour le banc des folios, assez long pour localiser son entrée sans ambiguïté dans son livre.';
const LIVRE_ADRESSE = livreForge('livre-de-base', {
  '01 - Chapitre forge.md': `# Avant\n\nUn premier paragraphe forgé, qui ouvre la page et précède la section adressée.\n\n<span data-folio="190"></span>\n\n# Passage\n\n${PASSAGE_FORGE}\n\n<span data-folio="191"></span>\n\n# Apres\n\nLa page suivante du chapitre forgé.\n`,
});
const ADRESSE_FORGEE = {
  book: 'livre-de-base',
  ch: '01',
  parts: [fragmentBlocs(LIVRE_ADRESSE.lire('livre-de-base', '01')!, { sec: 'passage', secOcc: 1, b0: 0, b1: 0 })],
};
const SOURCE_FORGEE = { book: 'livre-de-base', page: 190 };

describe('preuve de folio sur la prose ADRESSÉE — même hôte, même verdict (#1389)', () => {
  it('une entrée adressée entre au dénominateur avec le texte que son adresse RÉSOUT', () => {
    const inline = citedEntriesOf([{ id: 'sonde', label: 'Passage', desc: PASSAGE_FORGE, source: SOURCE_FORGEE }], LIVRE_ADRESSE);
    const adressee = citedEntriesOf([{ id: 'sonde', label: 'Passage', descRef: ADRESSE_FORGEE, source: SOURCE_FORGEE }], LIVRE_ADRESSE);
    expect(adressee, "l'entrée adressée sort du dénominateur — la preuve de folio ne la voit plus").toHaveLength(1);
    expect(adressee[0].desc).toBe(inline[0].desc);
    expect(auditFolio(adressee[0], LIVRE_ADRESSE).verdict).toBe(auditFolio(inline[0], LIVRE_ADRESSE).verdict);
    expect(auditFolio(adressee[0], LIVRE_ADRESSE).verdict).toBe('folio-ok');
  });

  it('FAIL-CLOSED : une adresse dont l’empreinte diverge LÈVE, elle ne disparaît pas de l’audit', () => {
    const faux = {
      id: 'sonde',
      descRef: { ...ADRESSE_FORGEE, parts: [{ ...ADRESSE_FORGEE.parts[0], sum: '0'.repeat(16) }] },
      source: SOURCE_FORGEE,
    };
    expect(() => citedEntriesOf([faux], LIVRE_ADRESSE)).toThrow(/empreinte-divergente/);
  });
});

/**
 * TÊTE DE CHAPITRE (#1897) : une desc placée AVANT le premier marqueur de son chapitre est située par
 * CONTINUITÉ (`preMarkerRange`), la même primitive que la voie titre : le chapitre précédent finit sur le folio 82, le
 * premier marqueur du suivant ouvre le 83. Fixture FORGÉE.
 */
const PASSAGE_EN_TETE =
  'Un passage forgé en tête de chapitre, avant tout marqueur de folio, que seule la continuité situe dans le livre.';
const LIVRE_TETE = livreForge('zoo-imperial', {
  '10 - Precedent.md': '# Precedent\n\n<span data-folio="81"></span>\n\nLa page 81.\n\n<span data-folio="82"></span>\n\nLa page 82.\n',
  '11 - Suivant.md': `# Suivant\n\n${PASSAGE_EN_TETE}\n\n<span data-folio="83"></span>\n\nLa page 83.\n`,
});

describe('preuve de folio en TÊTE de chapitre — située par continuité (#1897)', () => {
  it('une desc avant le premier marqueur de son chapitre reçoit le folio que la partition établit', () => {
    const r = auditFolio({ book: 'zoo-imperial', page: 82, desc: PASSAGE_EN_TETE }, LIVRE_TETE);
    expect(r.ranges).toEqual([{ lo: 82, hi: 82, file: '11 - Suivant.md' }]);
    expect(r.verdict).toBe('folio-ok');
  });
});

/**
 * PROSE À CHEVAL sur deux folios : l'ancre de page vide que Marker sème entre deux blocs (`<span id="page-…"
 * data-folio="N"></span>`) n'est pas du texte, la desc qui l'enjambe se localise et s'encadre des deux folios.
 * Fixture FORGÉE.
 */
const AVANT_LA_PAGE = 'Un premier paragraphe forgé qui finit sa page, sous le folio quarante et un du livre.';
const APRES_LA_PAGE = '**UNE TABLE FORGÉE** qui ouvre la page suivante.';
const LIVRE_A_CHEVAL = livreForge('zoo-imperial', {
  '12 - A cheval.md': `# A cheval\n\n<span id="page-40-0" data-folio="41"></span>\n\n${AVANT_LA_PAGE}\n\n<span id="page-41-0" data-folio="42"></span>${APRES_LA_PAGE}\n\n<span id="page-42-0" data-folio="43"></span>\n\nLa page 43.\n`,
});

/** SECTION ADRESSÉE : une prose trop courte, sous un titre qui n'est pas le label de l'entrée, se juge par les folios de
 *  la section que nomme son `descRef`. Fixture FORGÉE. */
const LIVRE_COURT = livreForge('zoo-imperial', {
  '13 - Court.md': '# Court\n\n<span data-folio="60"></span>\n\n#### Forged\n\nUne ligne.\n\n<span data-folio="61"></span>\n\n#### Next\n\nUne autre.\n',
});
const ADRESSE_COURTE = {
  book: 'zoo-imperial', ch: '13',
  parts: [fragmentBlocs(LIVRE_COURT.lire('zoo-imperial', '13')!, { sec: 'forged', secOcc: 1, b0: 0, b1: 0 })],
};

describe('preuve de folio par la section que nomme le `descRef` (#7376)', () => {
  const auditer = (page: number, noeud: Record<string, unknown>, note?: string) =>
    auditDesEntrees([{ file: 'forge.json', id: 'sonde', book: 'zoo-imperial', page, noeud, label: 'Sonde', note }], LIVRE_COURT);

  it('le folio de la section adressée prouve la page, ou la réfute', () => {
    const juste = auditer(60, { descRef: ADRESSE_COURTE });
    expect([juste.violations, juste.unresolved]).toEqual([[], []]);
    const fausse = auditer(61, { descRef: ADRESSE_COURTE });
    expect(fausse.violations.map((v) => [v.key, v.voie, v.ranges.map((r) => r.lo)])).toEqual([['forge.json:sonde', 'adresse', [60]]]);
    expect(fausse.unresolved).toEqual([]);
  });

  it('une note qui cite une ligne du livre n’exempte pas l’adresse', () => {
    expect(auditer(61, { descRef: ADRESSE_COURTE }, ['ZI', '13', 'l.7'].join(' ')).violations.map((v) => v.voie)).toEqual(['adresse']);
  });

  it('la même prose recopiée reste irrésolue, sauf si sa note cite une ligne de son livre', () => {
    expect(auditer(60, { desc: 'Une ligne.' }).unresolved.map((u) => u.key)).toEqual(['forge.json:sonde']);
    const citee = auditer(60, { desc: 'Une ligne.' }, ['ZI', '13', 'l.7'].join(' '));
    expect([citee.violations, citee.titleViolations, citee.unresolved]).toEqual([[], [], []]);
  });
});

describe('preuve de folio d’une prose à cheval sur deux folios', () => {
  it('la desc qui enjambe une ancre de page se localise, encadrée de ses deux folios', () => {
    const r = auditFolio({ book: 'zoo-imperial', page: 41, desc: `${AVANT_LA_PAGE}\n\n${APRES_LA_PAGE}` }, LIVRE_A_CHEVAL);
    expect(r.ranges).toEqual([{ lo: 41, hi: 42, file: '12 - A cheval.md' }]);
    expect(r.verdict).toBe('folio-ok');
  });
});

/**
 * TITRE ATX que l'adresse rend en gras : la marque `#` du Source n'est pas du texte, la desc qui porte le
 * titre se localise. Fixture FORGÉE.
 */
const TITRE_FORGE = '**UN TITRE DE TABLE FORGÉ**';
const PROSE_SOUS_LE_TITRE = 'Une prose forgée sous le titre, assez longue pour que la voie desc la juge au folio.';
const LIVRE_A_TITRE = livreForge('zoo-imperial', {
  '13 - Titres.md': `# Titres\n\n<span id="page-50-0" data-folio="51"></span>\n\n# ${TITRE_FORGE}\n\n${PROSE_SOUS_LE_TITRE}\n\n<span id="page-51-0" data-folio="52"></span>\n\nLa page 52.\n`,
});

describe('preuve de folio d’une desc qui porte un titre ATX', () => {
  it('la desc qui rend un titre `#` en gras se localise à son folio', () => {
    const r = auditFolio({ book: 'zoo-imperial', page: 51, desc: `${TITRE_FORGE}\n\n${PROSE_SOUS_LE_TITRE}` }, LIVRE_A_TITRE);
    expect(r.ranges).toEqual([{ lo: 51, hi: 51, file: '13 - Titres.md' }]);
    expect(r.verdict).toBe('folio-ok');
  });
});
