/**
 * Migration #7554 — 69 entrées tirées de Mer des Griffes ADRESSENT leur prose
 * (`desc` → `descRef`) : le livre en garde la seule copie.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`        (les SEULS écrits)
 *   - `Source/**`                        (les chapitres cités)
 *   - `src/data/books.json`              (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE `ADRESSES`, mesurée le 2026-12-22 : la plus petite unité du livre qui contient la prose, au lieu
 * unique qui la porte. Chaque cible est PROUVÉE avant d'être écrite (`migrerParAdressesFigees`,
 * `scripts/migrations/lib/adressesFigees.mjs`). Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative.
 * IDEMPOTENT : une entrée adressée n'a plus de `desc`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { migrerParAdressesFigees } from './lib/adressesFigees.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));

export const ADRESSES = Object.freeze({
  'src/data/activities.json': {
    'commerce-opportunite': { ch: '15', sec: 'commerce-d-opportunite', secOcc: 1, b0: 0, b1: 0 },
    'entrainement-equipage': { ch: '15', sec: 'entrainement-d-equipage', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/careers.json': {
    'marin-cotier': { ch: '09', sec: 'marin', secOcc: 1, b0: 1, b1: 5 },
    'naufrageur-cotier': { ch: '09', sec: 'naufrageur', secOcc: 1, b0: 1, b1: 4 },
  },
  'src/data/classes.json': {
    cotiers: { ch: '09', sec: 'la-classe-cotier', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/creatures.json': {
    baudroye: { ch: '16', sec: 'baudroye', secOcc: 1, b0: 0, b1: 2 },
    'crabe-boxeur': { ch: '16', sec: 'crabe-boxeur', secOcc: 1, b0: 0, b1: 0 },
    'hydre-d-os': { ch: '16', sec: 'hydre-d-os', secOcc: 1, b0: 0, b1: 2 },
    'sangsue-des-abysses': { ch: '16', sec: 'sangsue-des-abysses', secOcc: 1, b0: 0, b1: 2 },
    'olg-blodsalt': { ch: '07', sec: 'olg-blo-salt', secOcc: 1, b0: 1, b1: 2 },
  },
  'src/data/etats.json': {
    'en-flammes-navire': { ch: '13', sec: 'etats-en-flammes', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/naval-traits.json': {
    'peu-maniable': { ch: '12', sec: 'peu-maniable-indice', secOcc: 1, b0: 0, b1: 0 },
    renforce: { ch: '12', sec: 'renforce-indice', secOcc: 1, b0: 0, b1: 0 },
    robuste: { ch: '12', sec: 'robuste', secOcc: 1, b0: 0, b1: 0 },
    solide: { ch: '12', sec: 'solide-indice', secOcc: 1, b0: 0, b1: 0 },
    ancre: { ch: '12', sec: 'ancre', secOcc: 1, b0: 2, b1: 3 },
    belier: { ch: '12', sec: 'belier', secOcc: 1, b0: 2, b1: 2 },
    'blindage-bronze': { ch: '12', sec: 'blindage', secOcc: 1, b0: 2, b1: 4 },
    'cabine-de-luxe': { ch: '12', sec: 'cabine-de-luxe', secOcc: 1, b0: 2, b1: 2 },
    clinfoc: { ch: '12', sec: 'clinfoc', secOcc: 1, b0: 2, b1: 3 },
    'embarcation-de-bord': { ch: '12', sec: 'embarcation-de-bord', secOcc: 1, b0: 2, b1: 2 },
    'figure-de-proue': { ch: '12', sec: 'figure-de-proue', secOcc: 1, b0: 2, b1: 3 },
    lissage: { ch: '12', sec: 'lissage', secOcc: 1, b0: 2, b1: 3 },
    'nid-de-pie': { ch: '12', sec: 'nid-de-pie', secOcc: 1, b0: 2, b1: 2 },
    'propulsion-a-vapeur': { ch: '12', sec: 'propulsion-a-vapeur', secOcc: 1, b0: 2, b1: 3 },
    'ralentisseurs-lateraux': { ch: '12', sec: 'figure-de-proue', secOcc: 1, b0: 4, b1: 4 },
    sabord: { ch: '12', sec: 'sabord', secOcc: 1, b0: 2, b1: 3 },
  },
  'src/data/sea-shanties.json': {
    'naviguons-tous-ensemble': { ch: '09', sec: 'naviguons-tous-ensemble-ho-hisse-ho-hisse', secOcc: 1, b0: 0, b1: 0 },
    'jacques-bret-a-rencontre-notre-acier': { ch: '09', sec: 'jacques-bret-a-rencontre-notre-acier-sur-les-mers', secOcc: 1, b0: 0, b1: 0 },
    'de-toutes-les-terreurs-sur-les-mers': { ch: '09', sec: 'de-toutes-les-terreurs-sur-les-mers', secOcc: 1, b0: 0, b1: 0 },
    'camarades-d-equipage-rassemblez-vous': { ch: '09', sec: 'camarades-d-equipage-rassemblez-vous', secOcc: 1, b0: 0, b1: 0 },
    'tous-a-la-vigie': { ch: '09', sec: 'tous-a-la-vigie-car-la-nuit-a-des-yeux', secOcc: 1, b0: 0, b1: 0 },
    'les-dames-de-l-anguille': { ch: '09', sec: 'les-dames-de-l-anguille', secOcc: 1, b0: 0, b1: 0 },
    'suivez-le-capitaine': { ch: '09', sec: 'suivez-le-capitaine-suivez-le-heros', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/species.json': {
    'humains-bjornling-norse': { ch: '07', sec: 'personnages-norses', secOcc: 1, b0: 0, b1: 0 },
    'humains-sarl-norse': { ch: '07', sec: 'personnages-norses', secOcc: 1, b0: 0, b1: 0 },
    'humains-skaeling-norse': { ch: '07', sec: 'personnages-norses', secOcc: 1, b0: 0, b1: 0 },
    'nains-norse': { ch: '06', sec: 'personnages-nains-norses', secOcc: 1, b0: 0, b1: 0 },
  },
  'src/data/spells.json': {
    'apaiser-les-eaux': { ch: '10', sec: 'apaiser-les-eaux', secOcc: 1, b0: 1, b1: 1 },
    'benediction-de-l-albatros': { ch: '10', sec: 'benediction-de-l-albatros', secOcc: 1, b0: 2, b1: 2 },
    'benediction-du-marinier': { ch: '10', sec: 'benediction-du-marinier', secOcc: 1, b0: 1, b1: 1 },
    'malediction-de-la-mer': { ch: '10', sec: 'malediction-de-la-mer', secOcc: 1, b0: 3, b1: 3 },
    'navigation-benie': { ch: '10', sec: 'navigation-benie', secOcc: 1, b0: 1, b1: 1 },
    'repousser-une-creature-marine': { ch: '10', sec: 'repousser-une-creature-marine', secOcc: 1, b0: 3, b1: 3 },
    'respiration-aquatique': { ch: '10', sec: 'respiration-aquatique', secOcc: 1, b0: 2, b1: 2 },
    'flairer-le-sang': { ch: '11', sec: 'flairer-le-sang', secOcc: 1, b0: 1, b1: 1 },
    'lame-de-fond': { ch: '11', sec: 'lame-de-fond', secOcc: 1, b0: 2, b1: 2 },
    'mal-de-mer': { ch: '11', sec: 'mal-de-mer', secOcc: 1, b0: 3, b1: 3 },
    'malediction-de-la-maitresse-cruelle': { ch: '11', sec: 'malediction-de-la-maitresse-cruelle', secOcc: 1, b0: 3, b1: 3 },
    'sacrifice-a-stromfels': { ch: '11', sec: 'sacrifice-a-stromfels', secOcc: 1, b0: 3, b1: 3 },
    'vents-de-tempete': { ch: '11', sec: 'vents-de-tempete', secOcc: 1, b0: 3, b1: 3 },
    'bourbier-vivant': { ch: '02', sec: 'bourbier-vivant', secOcc: 1, b0: 4, b1: 4 },
    'que-d-eau-que-d-eau': { ch: '02', sec: 'que-d-eau-que-d-eau', secOcc: 1, b0: 2, b1: 2 },
    'bienfait-de-bel-shanaar': { ch: '02', sec: 'bienfait-de-bel-shanaar', secOcc: 1, b0: 2, b1: 2 },
    'mer-d-huile': { ch: '02', sec: 'mer-d-huile', secOcc: 1, b0: 2, b1: 2 },
    'solution-de-tir-optimal-de-niezlib': { ch: '02', sec: 'solution-de-tir-optimal-de-niezlib', secOcc: 1, b0: 3, b1: 3 },
  },
  'src/data/talents.json': {
    'chanson-de-marin': { ch: '09', sec: 'nouveaux-talents-chanson-de-marin', secOcc: 1, b0: 1, b1: 3 },
    'commandant-emerite': { ch: '09', sec: 'commandant-emerite', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/traits.json': {
    redoutable: { ch: '16', sec: 'petits-et-grands-monstres-marins-et-plusieurs-grands-capitaines', secOcc: 1, b0: 2, b1: 3 },
    'creature-marine': { ch: '16', sec: 'trait-de-creature-creature-marine', secOcc: 1, b0: 0, b1: 1 },
    'marque-de-khorne': { ch: '07', sec: 'nouveau-trait-de-creature-marque-de-khorne', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/trappings.json': {
    'tonneau-d-eau-douce': { ch: '14', sec: 'tonneau-d-eau-douce', secOcc: 1, b0: 0, b1: 0 },
    'tonneau-de-petite-biere': { ch: '14', sec: 'tonneau-de-petite-biere', secOcc: 1, b0: 0, b1: 0 },
    'ration-biscuits-de-mer': { ch: '14', sec: 'ration-de-biscuits-de-mer-pour-un-jour', secOcc: 1, b0: 0, b1: 0 },
    'ration-nourriture-preservee': { ch: '14', sec: 'ration-de-nourriture-preservee-pour-un-jour', secOcc: 1, b0: 0, b1: 0 },
    'ration-soupe-chou-fermente': { ch: '14', sec: 'ration-de-soupe-de-chou-fermente-pour-un-jour', secOcc: 1, b0: 0, b1: 0 },
    boussole: { ch: '14', sec: 'boussole', secOcc: 1, b0: 0, b1: 0 },
    'peau-de-phoque': { ch: '14', sec: 'peau-de-phoque', secOcc: 1, b0: 0, b1: 0 },
    'pieces-detachees-de-navire': { ch: '14', sec: 'pieces-detachees-de-navire', secOcc: 1, b0: 0, b1: 0 },
  },
});

/** Migre le TEXTE du document `fichier`, entrée par entrée : deux entrées peuvent porter la même prose, l'ancre
 *  n'est unique que dans la sienne. Sur panne, le texte rendu est l'entrée intacte.
 *  @param {string} brut @param {string} fichier */
export function migrer(brut, fichier) {
  const gestes = [];
  const echecs = [];
  const texte = brut.replace(/^ {2}\{\n[^]*?\n {2}\}/gmu, (entree) => {
    const bilan = migrerParAdressesFigees(`[${entree}]`, ADRESSES[fichier], fichier);
    gestes.push(...bilan.gestes);
    echecs.push(...bilan.echecs);
    return bilan.texte.slice(1, -1);
  });
  return { texte: echecs.length ? brut : texte, gestes, echecs };
}

if (import.meta.main) {
  const bilans = Object.keys(ADRESSES).map((fichier) => {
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
