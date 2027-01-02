/**
 * Migration #5400 — les entrées tirées de L'Empire en Ruine et de son Compagnon ADRESSENT leur prose : les deux
 * livres sont entrés au registre avec leur texte, le verrou V3 (`src/data/schemas/grammaire/prose.ts`) refuse
 * dès lors leur copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES` et de `MONTAGES`  (les SEULS écrits)
 *   - `Source/**`                                  (les chapitres des deux livres)
 *   - `src/data/books.json`                        (id de livre → dossier d'extraction)
 *
 * TABLES FIGÉES, mesurées le 2026-12-22. `ADRESSES` : la plus petite unité du livre qui contient la prose, au
 * lieu unique qui la porte (`prouver`, `scripts/source/lieux.mjs`). `MONTAGES` : la prose réunit des passages
 * disjoints, ou des blocs dont elle saute une ligne ; chacun de ses paragraphes, chaque rangée de ses tableaux,
 * est contenu dans le rendu de l'adresse. `horsAdresse` nomme le paragraphe qu'un autre chapitre porte, qu'une
 * adresse ne peut pas joindre.
 *
 * Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une entrée adressée n'a plus de
 * `desc`. FORMATAGE PRÉSERVÉ : réécriture ancrée (`remplacerAncre`) dans le texte de la seule entrée.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { LECTEUR_DU_DISQUE, prouver } from '../source/lieux.mjs';
import { jsonIndente, remplacerAncre } from '../source/reecriture-ancree.mjs';
import { aligner, unitesDuTexte } from '../../src/data/schemas/source/decoupe/unites.ts';
import { estErreur, fragmentBlocs, ouDeLAdresse, unitesDeLAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export const ADRESSES = Object.freeze({
  'src/data/creatureTemplates.json': {
    'enseigne-animee': { ch: '027', sec: 'les-signes-des-temps', secOcc: 1, b0: 2, b1: 3 },
    'statue-animee-en-metal': { ch: '027', sec: 'les-signes-des-temps', secOcc: 1, b0: 2, b1: 3 },
    'statue-animee-en-pierre': { ch: '027', sec: 'les-signes-des-temps', secOcc: 1, b0: 2, b1: 3 },
  },
  'src/data/creatures.json': {
    'molosse-du-chaos-a-trois-tetes': { ch: '084', sec: 'molosse-du-chaos-a-trois-tetes', secOcc: 1, b0: 3, b1: 3 },
    'chamane-du-clan-jabo-fou': { ch: '079', sec: 'chamanes', secOcc: 2, b0: 4, finSec: 'sorts', finSecOcc: 3, b1: 0 },
    'fanatique-du-clan-jabo-fou': { ch: '079', sec: 'fanatiques', secOcc: 1, b0: 2, b1: 2 },
    'cultiste-du-chaos': { ch: '010', sec: 'cultistes-du-chaos', secOcc: 1, b0: 0, b1: 0 },
    'fanatique-religieux': { ch: '010', sec: 'fanatique-religieux-bronze-1', secOcc: 1, b0: 4, b1: 5 },
    soldat: { ch: '010', sec: 'soldats', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/etats.json': {
    panique: { ch: '084', sec: 'l-etat-panique', secOcc: 1, b0: 0, b1: 3 },
  },
  'src/data/mutations.json': {
    'declencheur-de-frenesie': { ch: '024', sec: 'declencheur-de-frenesie-mutation', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/qualities.json': {
    'rune-de-tuegobelin': { ch: '010', sec: 'imitation-de-ghal-maraz', secOcc: 1, b0: 3, b1: 3 },
    'rune-de-feu': { ch: '010', sec: 'imitation-de-ghal-maraz', secOcc: 1, b0: 4, b1: 4 },
    'rune-maitresse-de-bris-de-cranes': { ch: '084', sec: 'la-liberation-du-traitre', secOcc: 1, b0: 3, b1: 3 },
    'rune-de-courage': { ch: '084', sec: 'la-liberation-du-traitre', secOcc: 1, b0: 3, b1: 3 },
    'rune-de-brise-sort': { ch: '084', sec: 'la-liberation-du-traitre', secOcc: 1, b0: 3, b1: 3 },
  },
  'src/data/siege-engines.json': {
    'canon-petit-eer': { ch: '066', sec: 'armes-du-carroburg', secOcc: 1, b0: 1, b1: 1 },
    'pierrier-eer': { ch: '066', sec: 'armes-du-carroburg', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/spells.json': {
    'crepitements-vengeurs': { ch: '079', sec: 'rayon-de-haine', secOcc: 1, b0: 4, b1: 4 },
    'couteau-dans-le-dos': { ch: '079', sec: 'couteau-dans-le-dos', secOcc: 1, b0: 4, b1: 4 },
    'gork-va-t-avoir': { ch: '079', sec: 'gork-va-t-avoir', secOcc: 1, b0: 4, b1: 4 },
    'linceul-de-nuit': { ch: '079', sec: 'linceul-de-nuit', secOcc: 1, b0: 4, b1: 4 },
    'forme-spectrale': { ch: '122', sec: 'pas-fantomatiques', secOcc: 1, b0: 4, b1: 4 },
  },
  'src/data/tables.json': {
    'magie-sauvage-eerc': { ch: '021', sec: 'une-magie-plus-sauvage', secOcc: 1, b0: 0, b1: 0 },
    'visions-amanite-mauve-eerc': { ch: '033', sec: 'manger-des-amanites-mauves', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/traits.json': {
    'main-massue': { ch: '078', sec: 'ettins-maudits', secOcc: 1, b0: 4, b1: 4 },
    'trepas-dangereux': { ch: '079', sec: 'squigs-colossaux', secOcc: 1, b0: 3, b1: 3 },
    'impregne-de-mort': { ch: '080', sec: 'colosse-necrofex', secOcc: 1, b0: 3, b1: 3 },
    'jardin-de-cadavres': { ch: '080', sec: 'colosse-necrofex', secOcc: 1, b0: 4, b1: 4 },
    'fontaine-de-flammes': { ch: '024', sec: 'incendiaires-de-tzeentch', secOcc: 2, b0: 3, b1: 3 },
    'portail-vivant': { ch: '103', sec: 'nouveau-trait-portail-vivant', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/trappings.json': {
    'imitation-de-ghal-maraz': { ch: '010', sec: 'imitation-de-ghal-maraz', secOcc: 1, b0: 1, b1: 2 },
    'elthrai-cadaith': { ch: '084', sec: 'elthrai-cadaith', secOcc: 1, b0: 1, b1: 1 },
    'feu-pur': { ch: '093', sec: 'feu-pur', secOcc: 2, b0: 1, b1: 2 },
    'taille-rats': { ch: '010', sec: 'baron-heinrich-todbringer', secOcc: 1, b0: 1, b1: 1 },
    'hache-marteau-de-skoll': { ch: '010', sec: 'lecteur-or-2', secOcc: 2, b0: 5, b1: 5 },
    plateloup: { ch: '010', sec: 'lecteur-or-2', secOcc: 2, b0: 6, b1: 6 },
    'croc-d-horros': { ch: '010', sec: 'chevalier-commandeur-or-2', secOcc: 3, b0: 5, b1: 5 },
    'dague-d-emmanuelle': { ch: '010', sec: 'comtesse-electrice-or-15', secOcc: 1, b0: 4, b1: 4 },
    'bombe-d-acide': { ch: '036', sec: 'sal-gueule', secOcc: 2, b0: 5, b1: 5 },
    'perche-a-morveux': { ch: '079', sec: 'le-vieux-gruntlob', secOcc: 2, b0: 4, b1: 4 },
    'sceau-d-argent': { ch: '010', sec: 'sceau-d-argent', secOcc: 1, b0: 0, b1: 0 },
    'amulette-de-jade': { ch: '010', sec: 'heritier-presomptif-or-10', secOcc: 1, b0: 4, b1: 4 },
    'griffon-de-jade': { ch: '010', sec: 'yorri-xv-lecteur-or-2', secOcc: 1, b0: 5, b1: 5 },
    'baton-de-commandement': { ch: '010', sec: 'yorri-xv-lecteur-or-2', secOcc: 1, b0: 6, b1: 6 },
    'pendentif-des-todbringer': { ch: '010', sec: 'katarina-todbringer-noble-or-3', secOcc: 1, b0: 3, b1: 3 },
    'banniere-de-carroburg': { ch: '039', sec: 'la-proposition-de-vieran', secOcc: 1, b0: 1, b1: 1 },
    'pendentif-predateur-proie': { ch: '068', sec: 'une-embarcation-de-fortune', secOcc: 1, b0: 7, b1: 7 },
    'plume-du-heraut': { ch: '084', sec: 'les-cadeaux-du-heraut', secOcc: 1, b0: 0, b1: 0 },
    'oeil-fletri-du-heraut': { ch: '084', sec: 'les-cadeaux-du-heraut', secOcc: 1, b0: 1, b1: 1 },
    'griffe-du-heraut': { ch: '084', sec: 'les-cadeaux-du-heraut', secOcc: 1, b0: 2, b1: 2 },
    'langue-du-heraut': { ch: '084', sec: 'les-cadeaux-du-heraut', secOcc: 1, b0: 3, b1: 7 },
    'relique-sacree': { ch: '083', sec: 'evenement-2-relique-sacree', secOcc: 1, b0: 2, b1: 2 },
    'crane-d-englebrecht-le-sage': { ch: '008', sec: 'crane-d-englebrecht-le-sage', secOcc: 1, b0: 0, b1: 0 },
    'tete-de-la-hache-de-margritte': { ch: '008', sec: 'tete-de-la-hache-de-margritte', secOcc: 1, b0: 0, b1: 0 },
    'fragment-de-l-illustre-pierre': { ch: '008', sec: 'fragment-de-l-illustre-pierre', secOcc: 1, b0: 0, b1: 0 },
    'amulette-de-scarabee': { ch: '119', sec: 'la-chute-du-seigneur-des-tombes', secOcc: 1, b0: 3, b1: 3 },
    'potion-du-don-de-shallya': { ch: '083', sec: 'evenement-3-don-de-shallya', secOcc: 1, b0: 1, b1: 1 },
    'huile-sainte-de-morr': { ch: '117', sec: 'l-antifantome', secOcc: 1, b0: 0, b1: 1 },
    'purge-de-taal': { ch: '090', sec: 'droguer-affaiblir-mentag', secOcc: 1, b0: 1, b1: 1 },
    'amanite-mauve': { ch: '033', sec: 'manger-des-amanites-mauves', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/vehicles.json': {
    'le-carroburg': { ch: '066', sec: 'le-carroburg', secOcc: 2, b0: 1, b1: 1 },
  },
});

const OBJETS_DU_CHANGELIN = { sec: 'le-changelin-comme-allie-de-gideon', secOcc: 1, b0: 7, b1: 8 };

export const MONTAGES = Object.freeze({
  'src/data/creatures.json': {
    chevalier: { ch: '010', parts: [{ sec: 'chevalier', secOcc: 1, b0: 1, b1: 4 }, { sec: 'nobles', secOcc: 1, b0: 0, b1: 0 }] },
    'altdorfer-meurtrier': { ch: '026', parts: [{ sec: 'altdorfer-meurtrier', secOcc: 1, b0: 1, b1: 1 }, { sec: 'altdorfer-meurtrier', secOcc: 1, b0: 3, b1: 3 }] },
    'membre-des-neuf-yeux': { ch: '042', parts: [{ sec: 'professeur-humain-or-1', secOcc: 1, b0: 2, b1: 3 }] },
  },
  'src/data/trappings.json': {
    'ghal-maraz': { ch: '084', parts: [{ sec: 'la-liberation-du-traitre', secOcc: 1, b0: 2, b1: 3 }] },
    'ghal-maraz-regenere': {
      ch: '084', parts: [{ sec: 'la-liberation-du-traitre', secOcc: 1, b0: 2, b1: 3 }],
      horsAdresse: ["Le pouvoir de l'arme a été régénéré. Ghal-Maraz s'est réveillé."], // ch. 093, § la-regeneration
    },
    'fleche-a-plumes-bleues': { ch: '075', parts: [OBJETS_DU_CHANGELIN] },
    'carreau-a-plumes-bleues': { ch: '075', parts: [OBJETS_DU_CHANGELIN] },
    'medaille-magique': { ch: '075', parts: [{ sec: 'le-changelin-comme-allie-de-gideon', secOcc: 1, b0: 3, b1: 3 }, OBJETS_DU_CHANGELIN] },
    'pierre-a-spirale': { ch: '075', parts: [{ sec: 'le-changelin-comme-allie-de-gideon', secOcc: 1, b0: 5, b1: 5 }, OBJETS_DU_CHANGELIN] },
    'fiole-d-ichor-demoniaque': { ch: '075', parts: [OBJETS_DU_CHANGELIN] },
  },
});

/** Les morceaux d'une prose dont chacun se prouve seul : ses paragraphes, et de chaque tableau ses cellules hors en-tête. */
const morceauxDe = (desc) => desc.split('\n\n').flatMap((p) => (p.startsWith('|')
  ? p.split('\n').slice(2).flatMap((rangee) => rangee.split('|').map((c) => c.trim()).filter(Boolean))
  : [p]));

/** PROUVE un montage : `{ ref }`, ou `{ erreur }` nominative. */
function prouverLeMontage(entree, { ch, parts, horsAdresse = [] }) {
  const book = entree.source.book;
  const chapitre = LECTEUR_DU_DISQUE.lire(book, ch);
  if (!chapitre) return { erreur: `${entree.id} → ${book} ch.${ch} : chapitre introuvable` };
  const ref = { book, ch, parts: parts.map((choix) => fragmentBlocs(chapitre, choix)) };
  const ou = `${entree.id} → ${ouDeLAdresse(ref)}`;
  const unites = unitesDeLAdresse(chapitre, ref);
  if (estErreur(unites)) return { erreur: `${ou} : ne résout pas — ${unites.error} : ${unites.detail}` };
  const perdus = morceauxDe(entree.desc).filter((m) => !aligner(unitesDuTexte(m), unites.unites));
  if (JSON.stringify(perdus) !== JSON.stringify(horsAdresse)) return { erreur: `${ou} : hors du rendu de l'adresse — ${JSON.stringify(perdus)}` };
  return { ref };
}

/** Le texte de l'entrée `id` d'un document à une entrée par bloc de deux espaces : ses bornes, ou `null`. */
function bornesDeLEntree(texte, id) {
  const ouverture = `\n  {\n    "id": ${JSON.stringify(id)},\n`;
  const debut = texte.indexOf(ouverture);
  if (debut < 0 || texte.indexOf(ouverture, debut + 1) >= 0) return null;
  const fin = texte.indexOf('\n  }', debut + 1);
  return fin < 0 ? null : { debut, fin };
}

/** Migre le TEXTE du document `fichier` ; sur panne, le texte rendu est l'entrée intacte.
 *  @param {string} brut @param {string} fichier */
export function migrer(brut, fichier) {
  const adresses = ADRESSES[fichier] ?? {};
  const montages = MONTAGES[fichier] ?? {};
  const echecs = [];
  const gestes = [];
  let texte = brut;
  for (const entree of JSON.parse(brut)) {
    const [table, preuveDe] = Object.hasOwn(adresses, entree.id) ? [adresses, prouver] : [montages, prouverLeMontage];
    if (!Object.hasOwn(table, entree.id) || entree.desc === undefined) continue;
    const preuve = preuveDe(entree, table[entree.id]);
    if (preuve.erreur) { echecs.push(`${fichier} ${preuve.erreur}`); continue; }
    const bornes = bornesDeLEntree(texte, entree.id);
    const pose = bornes
      ? remplacerAncre(texte.slice(bornes.debut, bornes.fin), `"desc": ${JSON.stringify(entree.desc)}`, ({ indentation }) => `"descRef": ${jsonIndente(preuve.ref, indentation)}`)
      : { erreur: 'entrée introuvable au texte' };
    if (pose.erreur) { echecs.push(`${fichier} ${entree.id} : ${pose.erreur}`); continue; }
    texte = texte.slice(0, bornes.debut) + pose.texte + texte.slice(bornes.fin);
    gestes.push({ id: entree.id, adresse: ouDeLAdresse(preuve.ref) });
  }
  return { texte: echecs.length ? brut : texte, gestes, echecs };
}

if (import.meta.main) {
  const bilans = [...new Set([...Object.keys(ADRESSES), ...Object.keys(MONTAGES)])].map((fichier) => {
    const cible = path.join(ROOT, fichier);
    const brut = readFileSync(cible, 'utf8');
    return { fichier, cible, brut, ...migrer(brut, fichier) };
  });
  const echecs = bilans.flatMap((b) => b.echecs);
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  for (const b of bilans) {
    if (b.texte !== b.brut) writeFileSync(b.cible, b.texte, 'utf8');
    console.log(`${b.fichier} — ${b.gestes.length} adressée(s)`);
    for (const g of b.gestes) console.log(`  ${g.id.padEnd(40)} ${g.adresse}`);
  }
}
