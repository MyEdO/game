/**
 * La VOIE C ne tolère aucune réfutation (#1225) — ce test prouve que sa liste vide est un solde, pas un
 * angle mort. `book-source-integrity.test.ts` ne peut le montrer : il mesure `src/data` tel quel, où
 * plus aucun folio n'est réfutable par le titre ; un détecteur éteint y rendrait exactement la même
 * liste vide. On mesure donc un dataset FORGÉ dans un bac jetable, contre un livre FORGÉ (`livresForges`, #5573) au
 * dossier que le registre déclare pour son livre : son entrée témoin, au folio du titre, ne rend rien ; remise sur
 * un folio faux, la voie C doit la NOMMER, avec le folio du titre mesuré au livre.
 */
import { describe, it, expect, afterAll } from 'vitest';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditFolios } from '../../scripts/guards/lib/folioIntegrity.mjs';
import { livresForges } from '../../scripts/raw/lib/livreForge.testkit.mjs';
// @ts-expect-error - registre ESM JS (pas de types) — même convention que `vitest.config.ts`
import { livreExtraitDe } from '../../scripts/source/registre-livres.mjs';

const LIVRE = 'livre-de-base';
const DATASET = 'traits.json';
const ID = 'vision-forgee';
/** Folio de la section `Vision forgée` du livre forgé ; le folio faux reste à moins de `MAX_ECART_TITRE` du titre et
 *  sa page ne nomme pas le label (garde-fous (a) et (b) de la voie C, `folioIntegrity.mjs`). */
const FOLIO_REEL = 905;
const FOLIO_FAUX = 901;

/** Un livre forgé : une page par folio de 901 à 906, la section `Vision forgée` en 905. Sa prose, plus courte que
 *  `MIN_DESC`, ne localise rien par la voie B, si bien que seule la voie C peut réfuter son folio. */
const forge = livresForges({
  [livreExtraitDe(LIVRE).dir]: {
    '01 - Chapitre forge.md': [
      `# <span id="page-1-0" data-folio="${FOLIO_FAUX}"></span>**CHAPITRE FORGÉ**`, '', 'Un texte inventé.', '',
      ...[902, 903, 904].flatMap((f) => [`<span id="page-${f}-0" data-folio="${f}"></span>Une page inventée.`, '']),
      `<span id="page-${FOLIO_REEL}-0" data-folio="${FOLIO_REEL}"></span>`, '', '#### **Vision forgée**', '', 'Une prose courte.', '',
      `<span id="page-906-0" data-folio="906"></span>Une fin inventée.`, '',
    ].join('\n'),
  },
});
const bac = mkdtempSync(join(tmpdir(), 'folio-voie-c-'));

afterAll(() => {
  forge.effacer();
  rmSync(bac, { recursive: true, force: true });
});

/** Écrit le dataset forgé dans le bac, `page` de l'entrée témoin forcée, et rend la mesure au livre forgé. */
function auditAvecFolio(page: number): ReturnType<typeof auditFolios> {
  const data = [{ id: ID, label: 'Vision forgée', desc: 'Une prose courte.', source: { book: LIVRE, page } }];
  writeFileSync(join(bac, DATASET), JSON.stringify(data, null, 2));
  return auditFolios(bac, forge.lecteur);
}

describe('voie C — une réfutation par le titre est toujours NOMMÉE (#1225)', () => {
  it('témoin : l’entrée au folio de son titre ne rend aucune réfutation par le titre', () => {
    const { titleViolations, stats } = auditAvecFolio(FOLIO_REEL);
    expect(titleViolations.map((v) => v.key)).toEqual([]);
    expect(stats['titre:titre-ok']).toBe(1);
  });

  it('mutation : un folio remis faux est NOMMÉ, avec le folio du titre mesuré', () => {
    const { titleViolations } = auditAvecFolio(FOLIO_FAUX);
    expect(titleViolations.map((v) => v.key)).toEqual([`${DATASET}:${ID}`]);
    const v = titleViolations[0];
    expect(v.page).toBe(FOLIO_FAUX);
    expect(v.proche?.lo).toBe(FOLIO_REEL);
  });
});
