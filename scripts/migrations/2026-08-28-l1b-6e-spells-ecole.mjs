/**
 * Migration #1467 L1b V-P5 — `spells.json` : le champ `type` devient `ecole`.
 *
 * MOTIF MESURÉ : sur 576 sorts, le champ porte 18 valeurs de PROSE (« Béni », « Magie des Arcanes »,
 * « du Domaine des Ombres »… avec la casse double « Magie mineure » / « Magie Mineure ») — un
 * libellé d'école hérité, pas un discriminant : la logique branche sur `family` et `domainId`.
 * Le nom change, AUCUNE valeur ne bouge (casse comprise) ; la dette est nommée au champ (#1517).
 *
 * POSITION PRÉSERVÉE : `ecole` prend la place exacte qu'occupait `type` dans l'entrée.
 *
 * ENTRÉES : `src/data/spells.json` (la seule donnée lue et écrite).
 *
 * IDEMPOTENT / NO-OP TOLÉRANT À LA FORME : une entrée portant déjà `ecole` (et plus de `type`) est
 * reconnue migrée, comme celle qui n'a ni l'un ni l'autre (`2026-12-30-3691-sorts-sans-ecole-ni-sous-type.mjs`) ;
 * rejouée sur l'état final, la migration n'écrit rien et sort 0.
 * FAIL-FAST : entrée portant `type` ET `ecole`, valeur non-chaîne ou vide, racine VIDE → rien n'est écrit, sortie 1. JAMAIS un cardinal (#1812) : le catalogue des
 * Sorts grandit à chaque livre FR intégré.
 * FORMATAGE PRÉSERVÉ : le fichier est EXACTEMENT `JSON.stringify(doc, null, 2)` (vérifié avant toute
 * écriture — une forme non canonique fait sortir 1 plutôt que reflower le document en silence).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const CIBLE = path.join(ROOT, 'src/data/spells.json');

const brut = fs.readFileSync(CIBLE, 'utf8');
const data = JSON.parse(brut);

if (JSON.stringify(data, null, 2) !== brut) {
  console.error('FORME NON CANONIQUE — src/data/spells.json n’est pas `JSON.stringify(doc, null, 2)` ; AUCUNE écriture.');
  process.exit(1);
}

const echecs = [];
if (!Array.isArray(data)) echecs.push('racine non tableau');
else if (!data.length) echecs.push('racine VIDE — périmètre déplacé');

/**
 * `type` D'ENVELOPPE (#1467 L1b V-FLIP-ENTITE-c) : depuis l'adoption de `document()`, chaque entrée
 * de `spells.json` porte `type: "spells"` — le NOM DU DOCUMENT, pas l'ancienne école. Sans cette
 * distinction, la migration lit l'enveloppe comme un `type` ressuscité et exige un arbitrage sur les
 * 576 entrées. L'ancien `type` était un libellé d'école (18 valeurs), jamais le nom du dataset.
 */
const TYPE_ENVELOPPE = 'spells';
const typeAncien = (e) => (e?.type !== undefined && e.type !== TYPE_ENVELOPPE ? e.type : undefined);

let migres = 0;
let dejaMigres = 0;

const sortie = Array.isArray(data)
  ? data.map((e, i) => {
      const aType = typeAncien(e) !== undefined;
      const aEcole = e?.ecole !== undefined;
      if (aType && aEcole) { echecs.push(`entrée #${i} (${e.id}) : porte À LA FOIS \`type\` et \`ecole\` — arbitrage requis`); return e; }
      if (!aType && !aEcole) { dejaMigres++; return e; }
      const valeur = aEcole ? e.ecole : typeAncien(e);
      if (typeof valeur !== 'string' || !valeur) { echecs.push(`entrée #${i} (${e.id}) : école ${JSON.stringify(valeur)} (chaîne non vide attendue)`); return e; }
      if (aEcole) { dejaMigres++; return e; }
      migres++;
      return Object.fromEntries(Object.entries(e).map(([k, v]) => [k === 'type' ? 'ecole' : k, v]));
    })
  : data;

if (echecs.length) {
  console.error(`ARBITRAGE REQUIS — ${echecs.length} anomalie(s), AUCUNE écriture :`);
  for (const m of echecs) console.error(`  ${m}`);
  process.exit(1);
}

const out = JSON.stringify(sortie, null, 2);
if (out !== brut) fs.writeFileSync(CIBLE, out, 'utf8');

// PREUVE post-écriture : plus aucun `type`, les 18 valeurs sont conservées À L'IDENTIQUE (casse comprise).
const apres = JSON.parse(out);
const residus = apres.filter((e) => typeAncien(e) !== undefined).length;
const avant = data.map((e) => typeAncien(e) ?? e.ecole).join('\u0001');
const rendu = apres.map((e) => e.ecole).join('\u0001');
if (residus || avant !== rendu || apres.length !== data.length) {
  console.error(`VÉRIFICATION POST-ÉCRITURE ROUGE : ${residus} \`type\` résiduel(s), ${apres.length} entrée(s), valeurs ${avant === rendu ? 'conservées' : 'ALTÉRÉES'}`);
  process.exit(1);
}

const distinctes = [...new Set(apres.map((e) => e.ecole))];
console.log(`spells.json — \`type\` → \`ecole\` : ${migres} migrée(s), ${dejaMigres} déjà migrée(s)`);
console.log(`Entrées : ${apres.length} ; \`type\` restant : 0 ; valeurs distinctes : ${distinctes.length}`);
console.log(`Fichier ${out !== brut ? 'réécrit' : 'INCHANGÉ'} : src/data/spells.json`);
