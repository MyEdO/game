#!/usr/bin/env node
// Rapport d'INTÉGRITÉ DU FOLIO (#536) — pour chaque entrée de `src/data/*.json` portant
// `source: {book, page}` + `desc`, retrouve la `desc` VERBATIM dans le `Source/` du livre déclaré
// (règle stricte 5) et compare le folio déclaré à l'encadrement `data-folio` de l'occurrence.
// Mécanique dans `scripts/guards/lib/folioIntegrity.mjs` (partagée avec la garde
// `src/data/book-source-integrity.test.ts`, à zéro). Il donne, pour chaque entrée réfutée, le folio RÉEL à recopier.
//
// Deux voies de réfutation (cf. l'en-tête de `folioIntegrity.mjs`) : `hors-livre` (folio au-delà du
// dernier folio attesté du livre — n'a pas besoin de la desc) et `encadrement` (desc retrouvée entre
// deux marqueurs qui excluent le folio annoncé).
//
// Verdicts non réfutés — le rapport ne les compte pas comme des fautes, mais les AFFICHE : ce sont les
// angles morts de la garde, pas des entrées absoutes. `desc-introuvable` (match verbatim bruité),
// `sans-marqueur`, `livre-hors-atlas` (pas d'extraction FR), `desc-trop-courte`.
//
// VOIE C (#1200) : quand la desc ne localise rien, le TITRE de section prend le relais. Chacune de ses
// réfutations est une régression (aucun stock, #1225), et ce qu'elle ne résout pas non plus est listé
// nommément (`--muets`) : aucune entrée n'échappe en silence.
//
// `--apply` : après une ancre de page déplacée au `Source/`, chaque page réfutée prend le folio de la ligne qu'elle cite
// (`auditDataDir`), à défaut celui de sa prose quand il est unique ; le reste se tranche au livre.
//
// Usage : node scripts/data/audit-folios.mjs [--json] [--out <fichier>] [--muets] [--apply]
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { auditFolios } from '../guards/lib/folioIntegrity.mjs';
import { auditDataDir, recopierLesFolios } from '../guards/lib/folioLineAlign.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DATA_DIR = join(ROOT, 'src', 'data');

const jsonOut = process.argv.includes('--json');
const outArgIdx = process.argv.indexOf('--out');
const outPath = outArgIdx >= 0 ? process.argv[outArgIdx + 1] : null;

/** Pose dans chaque dataset la page (`folio`) mesurée à ses entrées `refutees`, reconnues par `memeEntree` ; rend le nombre de pages posées. */
function poserLesPages(refutees, memeEntree) {
  let poses = 0;
  for (const [file, v] of Map.groupBy(refutees, (r) => r.file)) {
    const chemin = join(DATA_DIR, file), data = JSON.parse(readFileSync(chemin, 'utf8'));
    poses += recopierLesFolios(data, file, (e) => v.find((x) => x.id === e.id && x.page === e.page && memeEntree(x, e))?.folio);
    writeFileSync(chemin, JSON.stringify(data, null, 2));
  }
  return poses;
}

if (process.argv.includes('--apply')) {
  const parLigne = poserLesPages(auditDataDir(DATA_DIR).violations.filter((v) => typeof v.folio === 'number'), (v, e) => v.cite === e.cite);
  const uniques = auditFolios(DATA_DIR).violations.filter((v) => v.voie !== 'hors-livre' && v.ranges.length === 1 && v.ranges[0].lo === v.ranges[0].hi);
  const parProse = poserLesPages(uniques.map((v) => {
    const [file, id] = v.key.split(/:(.*)/s);
    return { file, id, page: v.page, folio: v.ranges[0].lo };
  }), () => true);
  console.log(`Pages posées : ${parLigne} par la ligne citée, ${parProse} par la prose.\n`);
}

const { violations, titleViolations, unresolved, stats, total, multi } = auditFolios(DATA_DIR);

const fmt = (ranges) =>
  ranges.map((r) => (r.hi === null ? `${r.lo}+` : r.lo === r.hi ? `${r.lo}` : `${r.lo}-${r.hi}`)).join(',');

const rows = violations.map((v) => ({
  key: v.key,
  book: v.book,
  declare: v.page,
  voie: v.voie,
  reel: v.voie === 'hors-livre' ? `>${v.max} (dernier folio du livre)` : fmt(v.ranges),
  chapitre: v.ranges[0]?.file ?? '',
}));

if (jsonOut || outPath) {
  const payload = JSON.stringify({ total, stats, rows, multi, titleViolations, unresolved }, null, 2);
  if (outPath) writeFileSync(outPath, payload);
  else console.log(payload);
} else {
  const somme = Object.values(stats).reduce((a, b) => a + b, 0);
  console.log(`Entrées citées scannées : ${total}`);
  console.log('Verdicts :');
  for (const [k, n] of Object.entries(stats).sort((a, b) => b[1] - a[1])) console.log(`  ${k.padEnd(18)} ${n}`);
  console.log(`  ${'(somme)'.padEnd(18)} ${somme}`);
  const resolusTitre = stats['titre:titre-ok'] ?? 0;
  console.log(`\nRÉFUTÉES (voie desc) : ${violations.length} / ${total} scannées — dont ${
    rows.filter((r) => r.voie === 'hors-livre').length
  } hors-livre, ${rows.filter((r) => r.voie === 'encadrement').length} par encadrement, ${
    rows.filter((r) => r.voie === 'adresse').length
  } par adresse`);
  console.log(`VOIE TITRE : ${resolusTitre} entrées confirmées, ${titleViolations.length} réfutées, ${stats['ligne-citee'] ?? 0} situées par leur ligne citée, ${unresolved.length} irrésolues.\n`);
  for (const r of rows) {
    console.log(`  ${r.key.padEnd(48)} ${r.book.padEnd(22)} p.${String(r.declare).padEnd(5)} -> ${r.reel.padEnd(30)} ${r.chapitre}`);
  }
  if (titleViolations.length) {
    console.log(`\nRÉFUTÉES PAR LE TITRE DE SECTION (régressions) : ${titleViolations.length} (le folio montré est celui d'un titre HOMONYME, pas un emplacement prouvé)`);
    for (const v of titleViolations) {
      console.log(`  ${v.key.padEnd(48)} p.${String(v.page).padEnd(5)} -> titre le plus proche ${fmt(v.proche ? [v.proche] : v.ranges).padEnd(10)} écart ${String(v.ecart).padEnd(3)} ${v.proche?.file ?? ''}`);
    }
  }
  if (process.argv.includes('--muets')) {
    console.log(`\nIRRÉSOLUES (ni desc ni titre) : ${unresolved.length}`);
    for (const u of unresolved) console.log(`  ${u.key.padEnd(48)} p.${String(u.page).padEnd(5)} ${u.descVerdict} / ${u.titreVerdict}`);
  }
  if (multi.length) {
    console.log(`\nÀ ARBITRER — desc trouvée sur PLUSIEURS folios (le livre la porte deux fois) : ${multi.length}`);
    for (const m of multi) console.log(`  ${m.key.padEnd(48)} p.${m.declare ?? m.page} vs ${fmt(m.ranges)}`);
  }
}
