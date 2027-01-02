/**
 * Migration #8146 — un état posé au lieu, et la fin d'une fuite, chacun une op.
 *
 * GESTE : `annoncerLaRuine`, `bloquerLePort` et `renforcerLeGuet` → `peserSurLeLieu { etatDuLieu }` ; `montureRetrouvee` et
 * `monturePerdue` → `finDeLaFuite { issue }`. Lustria 87 l.15, l.75 ; DSLF 084 l.18 ; EDOC 054 l.54
 *
 * ENTRÉES : les documents de `lib/renommage.mjs`.
 *
 * Arrêt, sans écriture : un formatage hors de sa forme, un compte de gestes inattendu. IDEMPOTENT : 0 geste sur l'arbre migré.
 */
import { fileURLToPath } from 'node:url';
import { jouerLeRenommage } from './lib/renommage.mjs';

const APRES = {
  annoncerLaRuine: { op: 'peserSurLeLieu', etatDuLieu: 'ruinesAnnoncees' },
  bloquerLePort: { op: 'peserSurLeLieu', etatDuLieu: 'blocus' },
  renforcerLeGuet: { op: 'peserSurLeLieu', etatDuLieu: 'guetRenforce' },
  montureRetrouvee: { op: 'finDeLaFuite', issue: 'retrouvee' },
  monturePerdue: { op: 'finDeLaFuite', issue: 'perdue' },
};

function regrouper(v, compte) {
  if (v === null || typeof v !== 'object') return;
  for (const x of Object.values(v)) regrouper(x, compte);
  if (!Object.hasOwn(APRES, v.op)) return;
  compte[v.op] = (compte[v.op] ?? 0) + 1;
  Object.assign(v, APRES[v.op]);
}

jouerLeRenommage({
  racine: fileURLToPath(new URL('../..', import.meta.url)),
  titre: '8146-ops-regroupees',
  regles: [],
  cardinal: { annoncerLaRuine: 2, bloquerLePort: 1, renforcerLeGuet: 4, montureRetrouvee: 3, monturePerdue: 3 },
  ensuite: (doc, _rel, compte) => regrouper(doc, compte),
});
