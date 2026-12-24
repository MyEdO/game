/**
 * Migration #7554 — les dieux du Reikland (LDB 24), des nains (LDB 36), des halflings (LDB 38) et des gnomes (NADJ 15)
 * ADRESSENT leur passage du livre (`desc` → `descRef`) : la TABLE entière de leur panthéon, avec les paragraphes de la
 * fiche.
 *
 * ENTRÉES :
 *   - `src/data/gods.json`   (le SEUL écrit)
 *   - `Source/**`            (les chapitres cités)
 *   - `src/data/books.json`  (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-24. La `desc` est un montage : des étiquettes et des intertitres ajoutés, une rangée de
 * table mise en lignes, parfois deux colonnes mêlées. La preuve est donc une COMPARAISON DE MOTS (`prouverLesMots`) :
 * étiquettes et intertitres ôtés, chaque mot de la `desc` se lit au moins autant de fois dans le rendu de l'adresse.
 *
 * Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une fiche adressée n'a plus de `desc`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estErreur, fragmentBlocs, ouDeLAdresse, resoudreAdresse } from '../../src/data/schemas/source/decoupe.ts';
import { ecartDeMots, motsDe } from '../raw/reparer-mobilier.mjs';
import { migrerParAdressesFigees } from './lib/adressesFigees.mjs';

const FICHIER = 'src/data/gods.json';

const REIKLAND = { ch: '24', parts: [{ sec: 'les-dieux-du-reikland', secOcc: 1, b0: 0, b1: 1 }] };

const NAINS = {
  ch: '36',
  parts: [{ sec: 'les-dieux-ancetres-nains', secOcc: 1, b0: 0, finSec: 'principaux-dieux-nains', finSecOcc: 1, b1: 0 }],
};

const HALFLINGS = {
  ch: '38',
  parts: [{ sec: 'les-dieux-halflings', secOcc: 1, b0: 0, finSec: 'principaux-dieux-halflings', finSecOcc: 1, b1: 0 }],
};

/** La table des dieux gnomes, puis la section du dieu, Commandements compris. */
const gnome = (sec, finSecOcc) => ({
  ch: '15',
  parts: [
    { sec: 'dieux-des-gnomes', secOcc: 1, b0: 0, b1: 0 },
    { sec, secOcc: 1, b0: 0, finSec: 'commandements', finSecOcc, b1: 0 },
  ],
});

export const ADRESSES = Object.freeze({
  bogenauer: REIKLAND,
  borchbach: REIKLAND,
  clio: REIKLAND,
  dyrath: REIKLAND,
  'grand-pere-reik': REIKLAND,
  katya: REIKLAND,
  grimnir: NAINS,
  grungni: NAINS,
  valaya: NAINS,
  esmeralda: HALFLINGS,
  hyacinthe: HALFLINGS,
  josias: HALFLINGS,
  quinsberry: HALFLINGS,
  evawn: gnome('evawn', 1),
  mabyn: gnome('mabyn', 2),
  ringil: gnome('ringil', 3),
});

/** La `desc` sans ses étiquettes de tête (`**Sphères:**`) ni ses intertitres. */
const sansMontage = (desc) => desc.replace(/^\*\*\p{L}+:\*\*/gmu, '').replace(/^###.*$/gmu, '');

function prouverLesMots(entree, { ch, parts }, lecteur) {
  const { book } = entree.source;
  const chapitre = lecteur.lire(book, ch);
  if (!chapitre) return { erreur: `${entree.id} → ${book} ch.${ch} : chapitre introuvable` };
  const ref = { book, ch, parts: parts.map((choix) => fragmentBlocs(chapitre, choix)) };
  const rendu = resoudreAdresse(chapitre, ref);
  if (estErreur(rendu)) return { erreur: `${entree.id} → ${ouDeLAdresse(ref)} : ${rendu.error} : ${rendu.detail}` };
  const perdus = [...ecartDeMots(motsDe(sansMontage(entree.desc)), motsDe(rendu.md)).retires.keys()];
  return perdus.length ? { erreur: `${entree.id} → ${ouDeLAdresse(ref)} : mots perdus ${JSON.stringify(perdus)}` } : { ref };
}

if (import.meta.main) {
  const chemin = fileURLToPath(new URL(`../../${FICHIER}`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const { texte, gestes, echecs } = migrerParAdressesFigees(brut, ADRESSES, FICHIER, undefined, prouverLesMots);
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  if (texte !== brut) writeFileSync(chemin, texte, 'utf8');
  console.log(`${FICHIER} — ${gestes.length} adressée(s)`);
  for (const g of gestes) console.log(`  ${g.id.padEnd(20)} ${g.adresse}`);
}
