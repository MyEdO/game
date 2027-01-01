/**
 * Migration #7554 — les dieux ADRESSENT leur passage du livre (`desc` → `descRef`), chacun dans son chapitre : ceux du
 * Reikland (LDB 24), des nains (LDB 36), des elfes (LDB 37), des halflings (LDB 38) et des gnomes (NADJ 15), la TABLE
 * entière de leur panthéon et les paragraphes de la fiche ; les dix grands cultes (LDB 26 à 35), leur chapitre entier ;
 * Handrich, son paragraphe (LDB 24) ; les dieux du Chaos, leur paragraphe de la Magie du Chaos (LDB 51).
 *
 * ENTRÉES :
 *   - `src/data/gods.json`   (le SEUL écrit)
 *   - `src/data/regles.json` (les pages de règles que `ailleurs` nomme)
 *   - `Source/**`            (les chapitres cités)
 *   - `src/data/books.json`  (id de livre → dossier d'extraction)
 *
 * TABLES FIGÉES, mesurées le 2026-12-24. La `desc` est un montage : des étiquettes et des intertitres ajoutés, une rangée de
 * table mise en lignes, parfois deux colonnes mêlées, parfois plusieurs chapitres. La preuve est donc une COMPARAISON DE
 * MOTS (`prouverLesMots`), casse ôtée : étiquettes et intertitres ôtés, chaque mot de la `desc` se lit au moins autant de
 * fois dans le rendu de l'adresse, réuni à celui des pages de règles que la cible nomme (`ailleurs`). Ce que l'adresse
 * seule ne porte pas se lit là : la rangée du culte dans la table des principaux dieux de l'Empire et la phrase du Grand
 * Conclave sur Handrich (`principaux-cultes-de-l-empire`, LDB 25), la phrase sur Khaine et le paragraphe des quatre dieux
 * du Chaos (`dieux-de-l-empire`, LDB 24), les Puissances de la Ruine (`dieux-du-chaos`, LDB 39). Chaque mot lu ailleurs
 * s'imprime sous sa fiche.
 *
 * Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une fiche adressée n'a plus de `desc`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estErreur, fragmentBlocs, ouDeLAdresse, resoudreAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { ecartDeMots, motsDe } from '../raw/reparer-mobilier.mjs';
import { migrerParAdressesFigees } from './lib/adressesFigees.mjs';

const FICHIER = 'src/data/gods.json';

const REIKLAND = { ch: '24', parts: [{ sec: 'les-dieux-du-reikland', secOcc: 1, b0: 0, b1: 1 }] };

const NAINS = {
  ch: '36',
  parts: [{ sec: 'les-dieux-ancetres-nains', secOcc: 1, b0: 0, finSec: 'principaux-dieux-nains', finSecOcc: 1, b1: 0 }],
};

const ELFES = {
  ch: '37',
  parts: [{ sec: 'les-dieux-elfes', secOcc: 1, b0: 0, finSec: 'principaux-dieux-elfes', finSecOcc: 1, b1: 0 }],
};

/** Le chapitre d'un grand culte, de son titre à la fin des Commandements. */
const culte = (ch, sec) => ({
  ch,
  parts: [{ sec, secOcc: 1, b0: 0, finSec: 'commandements', finSecOcc: 1, b1: 0 }],
  ailleurs: ['principaux-cultes-de-l-empire'],
});

/** Le premier paragraphe d'une section de la Magie du Chaos. */
const chaos = (sec) => ({ ch: '51', parts: [{ sec, secOcc: 1, b0: 0, b1: 0 }], ailleurs: ['dieux-de-l-empire', 'dieux-du-chaos'] });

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
  asuryan: ELFES,
  atharti: ELFES,
  hoeth: ELFES,
  isha: ELFES,
  khaine: { ...ELFES, ailleurs: ['dieux-de-l-empire'] },
  kurnous: ELFES,
  mathlann: ELFES,
  'morai-heg': ELFES,
  manann: culte('26', 'le-culte-de-manann-dieu-de-la-mer'),
  morr: culte('27', 'le-culte-de-morr-dieu-de-la-mort'),
  myrmidia: culte('28', 'le-culte-de-myrmidia-deesse-de-la-strategie'),
  ranald: culte('29', 'le-culte-de-ranald-dieu-de-la-ruse'),
  rhya: culte('30', 'le-culte-de-rhya-deesse-de-la-fertilite'),
  shallya: culte('31', 'le-culte-de-shallya-deesse-de-la-misericorde'),
  sigmar: culte('32', 'le-culte-de-sigmar-dieu-de-l-empire'),
  taal: culte('33', 'le-culte-de-taal-dieu-de-la-nature'),
  ulric: culte('34', 'le-culte-d-ulric-dieu-de-la-guerre'),
  verena: culte('35', 'le-culte-de-verena-deesse-de-la-sagesse'),
  handrich: {
    ch: '24',
    parts: [{ sec: 'les-dieux-provinciaux', secOcc: 1, b0: 0, b1: 0 }],
    ailleurs: ['principaux-cultes-de-l-empire'],
  },
  khorne: chaos('magie-du-chaos'),
  nurgle: chaos('le-domaine-de-nurgle'),
  slaanesh: chaos('le-domaine-de-slaanesh'),
  tzeentch: chaos('le-domaine-de-tzeentch'),
});

/** La `desc` sans ses étiquettes de tête (`**Sphères:**`) ni ses intertitres, deux mots collés rendus à la page 213. */
const sansMontage = (desc) =>
  desc.replace(/^\*\*\p{L}+:\*\*/gmu, '').replace(/^###.*$/gmu, '').replace('Middenheimet', 'Middenheim et');

const mots = (texte) => motsDe(texte.toLowerCase());

/** Le rendu de `ref` par le Source, ou son erreur. */
function rendre(ref, lecteur) {
  const chapitre = lecteur.lire(ref.book, ref.ch);
  if (!chapitre) return { erreur: `${ref.book} ch.${ref.ch} : chapitre introuvable` };
  const rendu = resoudreAdresse(chapitre, ref);
  return estErreur(rendu) ? { erreur: `${ouDeLAdresse(ref)} : ${rendu.error} : ${rendu.detail}` } : { md: rendu.md };
}

/** La preuve d'une fiche ; les mots que l'adresse seule ne porte pas vont dans `lusAilleurs`, sous son id. */
const prouverLesMots = (regles, lusAilleurs) => (entree, { ch, parts, ailleurs = [] }, lecteur) => {
  const { book } = entree.source;
  const chapitre = lecteur.lire(book, ch);
  if (!chapitre) return { erreur: `${entree.id} → ${book} ch.${ch} : chapitre introuvable` };
  const ref = { book, ch, parts: parts.map((choix) => fragmentBlocs(chapitre, choix)) };
  const pages = ailleurs.map((id) => regles.find((r) => r.id === id));
  if (pages.includes(undefined)) return { erreur: `${entree.id} : page de règles absente parmi ${JSON.stringify(ailleurs)}` };
  const rendus = [ref, ...pages.map((page) => page.descRef)].map((adresse) => rendre(adresse, lecteur));
  const faute = rendus.find((rendu) => rendu.erreur);
  if (faute) return { erreur: `${entree.id} → ${faute.erreur}` };
  const avant = mots(sansMontage(entree.desc));
  const perdus = [...ecartDeMots(avant, mots(rendus.map(({ md }) => md).join('\n'))).retires.keys()];
  if (perdus.length) return { erreur: `${entree.id} → ${ouDeLAdresse(ref)} : mots perdus ${JSON.stringify(perdus)}` };
  lusAilleurs.set(entree.id, [...ecartDeMots(avant, mots(rendus[0].md)).retires.keys()]);
  return { ref };
};

if (import.meta.main) {
  const chemin = fileURLToPath(new URL(`../../${FICHIER}`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const regles = JSON.parse(readFileSync(new URL('../../src/data/regles.json', import.meta.url), 'utf8'));
  const lusAilleurs = new Map();
  const { texte, gestes, echecs } = migrerParAdressesFigees(brut, ADRESSES, FICHIER, undefined, prouverLesMots(regles, lusAilleurs));
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  if (texte !== brut) writeFileSync(chemin, texte, 'utf8');
  console.log(`${FICHIER} — ${gestes.length} adressée(s)`);
  for (const g of gestes) {
    console.log(`  ${g.id.padEnd(20)} ${g.adresse}`);
    const lus = lusAilleurs.get(g.id);
    if (lus.length) console.log(`    lus dans ${ADRESSES[g.id].ailleurs.join(', ')} : ${lus.join(' ')}`);
  }
}
