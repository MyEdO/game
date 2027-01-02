/**
 * Migration #7554 — les créatures ADRESSENT leur passage du livre (`desc` → `descRef`) : le récit de leur section, puis
 * leurs capacités, sans le tableau de profil. Un profil nommé sous un récit commun prend le passage qui parle de lui.
 *
 * ENTRÉES :
 *   - `src/data/creatures.json` (le SEUL écrit)
 *   - `Source/**`               (les chapitres cités)
 *   - `src/data/books.json`     (id de livre → dossier d'extraction)
 *
 * TABLE FIGÉE, mesurée le 2026-12-24. La `desc` est le plus souvent un RÉSUMÉ : ses mots ne sont pas ceux du livre, la
 * preuve porte donc sur ce qu'une règle ne peut pas perdre (`faitsDe`) : chaque nombre et chaque Test de la `desc` se lit
 * dans le rendu de l'adresse. Un fait que le livre dit autrement, ou qu'il ne dit pas là, est nommé par la cible
 * (`autrement`) ; un nom sans objet est refusé. Les faits de chaque fiche s'impriment sous elle.
 *
 * Le folio de `source` que la page du livre dément est corrigé (`FOLIOS`).
 *
 * Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une fiche adressée n'a plus de `desc`.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estErreur, fragmentBlocs, ouDeLAdresse, resoudreAdresse } from '../../src/data/schemas/source/decoupe/chapitre.ts';
import { migrerParAdressesFigees } from './lib/adressesFigees.mjs';

const FICHIER = 'src/data/creatures.json';

/** Des blocs `b0` à `b1` d'une section. */
const blocs = (sec, b0, b1 = b0, secOcc = 1) => ({ sec, secOcc, b0, b1 });

const PREMIER_INCIDENT = 'le-premier-incident-le-griffon-et-les-hommes-rats';
const WHEBURG = 'le-second-incident-ce-qui-se-passe-a-wheburg';
const MANGEUSE = 'mangeuse-d-hommes-de-la-drakwald-araignee-geante';
const SQUIGS = 'nuee-de-squigs-des-cavernes-des-gobelins-de-la-nuit';
const TERRES_DU_SUD = 'creatures-fantastiques-des-terres-du-sud';

export const ADRESSES = Object.freeze({
  'grand-cerf': { ch: '01', parts: [blocs('grand-cerf', 0, 3), blocs('grand-cerf', 4, 4, 2), blocs('l-ombre-du-fleuve', 6, 7)] },
  'l-ombre-du-fleuve': { ch: '01', parts: [blocs('grand-cerf', 0, 3), blocs('l-ombre-du-fleuve', 5, 7)] },
  arachnarok: { ch: '01', parts: [blocs('araignee-et-gobelin-des-forets', 1), blocs('araignee-et-gobelin-des-forets', 4), blocs('arachnarok', 3)] },
  'mangeuse-d-hommes-de-la-drakwald-araignee-geante': { ch: '01', parts: [blocs('araignee-et-gobelin-des-forets', 0, 3), blocs(MANGEUSE, 4), blocs(MANGEUSE, 6)] },
  'gobelin-des-forets': { ch: '01', parts: [blocs(MANGEUSE, 7, 10), blocs('gobelin-des-forets', 4)] },
  'chamane-gobelin-des-forets': { ch: '01', parts: [blocs(MANGEUSE, 7, 10), blocs('chamane-gobelin-des-forets', 4, 5)] },
  'grand-loup': { ch: '01', parts: [blocs('loup-geant', 0, 5), blocs('loup-geant', 10), blocs('loup-geant', 12)] },
  raukos: { ch: '01', parts: [blocs('loup-geant', 5), blocs('raukos', 5)] },
  razorgor: { ch: '01', parts: [blocs('razorgor', 0, 5)] },
  'le-vieux-dos-de-pus': { ch: '01', parts: [blocs('razorgor', 5), blocs('le-vieux-dos-de-pus', 4)] },
  'griffon-zoo-imperial': { ch: '02', parts: [blocs('griffon', 0, 5), blocs('griffon', 3, 4, 2), blocs('griffon', 6, 6, 2)] },
  'gueule-d-effroi': { ch: '02', parts: [blocs('gueule-d-effroi', 0, 5), blocs('gueule-d-effroi', 9, 12)] },
  rhinox: { ch: '02', parts: [blocs('rhinox', 0, 5), blocs('rhinox', 3, 3, 2)] },
  'brise-krag': { ch: '02', parts: [blocs('rhinox', 2), blocs('brise-krag', 5, 6)] },
  'nuee-de-squigs-des-cavernes': { ch: '02', parts: [blocs('squig-et-gobelin-de-la-nuit', 0, 3)] },
  'gobelin-de-la-nuit': { ch: '02', parts: [blocs(SQUIGS, 3, 6), blocs('gobelin-de-la-nuit', 3, 4), blocs('gobelin-de-la-nuit', 6)] },
  'dragon-de-la-foret': { ch: '03', parts: [blocs('dragon', 0, 3), blocs('dragon-de-la-foret', 4, 5), blocs('dragon-de-la-foret', 7)] },
  'caledair-la-faux-de-feu': { ch: '03', parts: [blocs('dragon-de-la-foret', 8), blocs('caledair-la-faux-de-feu', 5)] },
  'vouivre-zoo-imperial': { ch: '03', parts: [blocs('vouivre', 0, 1), blocs('vouivre', 4, 4, 2), blocs('vouivre', 7, 10, 2)] },
  'l-abominable-halagrundsor': { ch: '04', parts: [blocs('l-abominable-halagrundsor', 0, 12)] },
  'brochet-du-stir': { ch: '04', parts: [blocs('brochet-du-stir', 0, 4), blocs('brochet-du-stir', 3, 4, 2)] },
  'choses-du-bois-mort': { ch: '04', parts: [blocs('bilan-de-la-premiere-expedition', 2, 8), blocs('choses-du-bois-mort', 4), blocs('choses-du-bois-mort', 6)] },
  'chef-de-meute-du-clan-moulder': { ch: '04', parts: [blocs(PREMIER_INCIDENT, 6), blocs('chef-de-meute-du-clan-moulder', 5)] },
  'rat-ogre-briseur-d-os': { ch: '04', parts: [blocs(PREMIER_INCIDENT, 6), blocs('rat-ogre-briseur-d-os', 3), blocs('rat-ogre-briseur-d-os', 5)] },
  'rat-loup': { ch: '04', parts: [blocs(PREMIER_INCIDENT, 10), blocs('rat-loup', 4)] },
  'experience-unique-du-clan-moulder': { ch: '04', parts: [blocs(PREMIER_INCIDENT, 6), blocs('experience-unique-du-clan-moulder', 3)] },
  amibe: { ch: '05', parts: [blocs('amibe', 0, 5), blocs('amibe', 3, 5, 2)] },
  'jetsam-la-gelee-intelligente': { ch: '05', parts: [blocs('amibe', 3, 4), blocs('amibe', 3, 4, 2), blocs('jetsam-la-gelee-intelligente', 5, 6)] },
  amphisbaena: { ch: '05', parts: [blocs('amphisbaena', 0, 4), blocs('amphisbaena', 8)] },
  'troll-des-rivieres': { ch: '05', parts: [blocs('troll-des-rivieres', 0, 7), blocs('troll-des-rivieres', 3, 4, 2)] },
  'sorciere-troll-des-rivieres': { ch: '05', parts: [blocs('troll-des-rivieres', 5, 7), blocs('troll-des-rivieres', 4, 4, 2), blocs('sorciere-troll-des-rivieres', 3, 4)] },
  'sangsue-cameleon': { ch: '05', parts: [blocs('sangsue-cameleon', 0, 2), blocs('sangsue-cameleon', 4, 5, 2), blocs('sangsue-cameleon', 7, 8, 2)] },
  'ver-des-marais': { ch: '05', parts: [blocs('ver-des-marais', 0, 3), blocs('ver-des-marais', 4, 4, 2), blocs('ver-des-marais', 6, 6, 2)] },
  'le-dechiqueteur-de-cadavres': { ch: '05', parts: [blocs('le-dechiqueteur-de-cadavres-de-carroburg', 0, 4), blocs('le-dechiqueteur-de-cadavres', 5)] },
  'pegase-noir': { ch: '05', parts: [blocs('pegase-noir', 0, 5), blocs('pegase-noir', 3, 3, 2)] },
  'volee-de-noctecorbes': { ch: '05', parts: [blocs('noctecorbe', 0, 4), blocs('volee-de-noctecorbes', 3)] },
  preyton: { ch: '05', parts: [blocs('preyton', 0, 4), blocs('preyton', 3, 3, 2)] },
  'grand-aigle': { ch: '05', parts: [blocs('grand-rapace-des-montagnes-grises', 0, 1), blocs('grand-aigle', 4)] },
  'faucon-des-montagnes-grises': { ch: '05', parts: [blocs('grand-rapace-des-montagnes-grises', 2)] },
  'heomreth-hibou-geant': { ch: '05', parts: [blocs('faucon-des-montagnes-grises', 4)] },
  cockatrice: { ch: '06', parts: [blocs('cockatrice', 0, 6), blocs('cockatrice', 3, 3, 2)] },
  chimere: { ch: '07', parts: [blocs('chimere', 0, 5), blocs('chimere', 3, 3, 2), blocs('la-bete-de-l-oblast', 7, 9)] },
  'la-bete-de-l-oblast': { ch: '07', parts: [blocs('chimere', 2), blocs('la-bete-de-l-oblast', 5, 9)] },
  'cultiste-de-la-lune-imprevisible': { ch: '07', parts: [blocs(WHEBURG, 15), blocs('cultiste-de-la-lune-imprevisible', 5)] },
  'peau-de-loup': { ch: '07', parts: [blocs(WHEBURG, 14, 18), blocs('peau-de-loup', 3)] },
  'grand-taurus': { ch: '08', parts: [blocs('grand-taurus', 0, 5), blocs('grand-taurus', 3, 4, 2)] },
  tregara: { ch: '09', parts: [blocs('tregara', 0, 4), blocs('tregara', 4, 6, 2)] },
  'macareux-a-bec-tranchant': { ch: '10', parts: [blocs('macareux-a-bec-tranchant', 0, 3), blocs('macareux-a-bec-tranchant', 3, 4, 2)] },
  stegadon: { ch: '10', parts: [blocs(TERRES_DU_SUD, 7), blocs('stegadon', 3)] },
  cornu: { ch: '10', parts: [blocs('cornu', 4)] },
  carnosaure: { ch: '10', parts: [blocs(TERRES_DU_SUD, 4, 6), blocs('stegadon', 5), blocs('carnosaure', 3)] },
  'chat-sauvage': { ch: '11', parts: [blocs('chat-sauvage', 0, 3), blocs('chat-sauvage', 4, 4, 2)] },
  'lion-de-guerre-de-chrace': { ch: '11', parts: [blocs('lion-de-guerre-de-chrace', 4), blocs('lion-de-guerre-de-chrace', 6)] },
  leviathan: { ch: '12', parts: [blocs('il-potente-granchio', 2, 3), blocs('leviathan', 3, 4)] },
  'il-potente-granchio': { ch: '12', parts: [blocs('il-potente-granchio', 0, 3), blocs('il-potente-granchio', 4, 5, 2)] },
  sirene: { ch: '13', parts: [blocs('sirene', 0, 4), blocs('sirene', 3, 5, 2), blocs('sirene', 7, 7, 2)] },
  'wyrm-des-mers': { ch: '13', parts: [blocs('wyrm-des-mers', 0, 4), blocs('wyrm-des-mers', 3, 3, 2), blocs('wyrm-des-mers', 5, 5, 2)] },
  'dragon-barbele': { ch: '13', parts: [blocs('dragon-barbele', 0, 4), blocs('dragon-barbele', 4, 6, 2), blocs('dragon-barbele', 8, 11, 2)] },
  'le-fantasma': { ch: '13', parts: [blocs('dragon-barbele', 3), blocs('le-fantasma', 5, 7)] },
  'chevalier-mort-vivant-revenant': { ch: '13', parts: [blocs('le-dernier-incident-moindres-maux', 9), blocs('chevalier-mort-vivant-revenant', 4), blocs('chevalier-mort-vivant-revenant', 6)] },
  'prototype-du-clan-skryre': { ch: '13', parts: [blocs('chevalier-mort-vivant-revenant', 9, 10), blocs('prototype-du-clan-skryre', 3, 5)] },
  triton: { ch: '16', parts: [blocs('triton', 0, 5), { sec: 'triton', secOcc: 1, b0: 11, finSec: 'trident-de-triton', finSecOcc: 1, b1: 2 }] },
  'jaego-roth': {
    ch: '16',
    parts: [
      blocs('capitaine-jaego-roth-corsaire-de-sartosa', 0, 6),
      { sec: 'jaego-roth-capitaine-corsaire-or-2', secOcc: 1, b0: 5, finSec: 'reliques-d-indigio-roth', finSecOcc: 1, b1: 3 },
    ],
  },
  'vrisk-gratte-le-fer': { ch: '16', parts: [blocs('archiseigneur-des-mers-vrisk-gratte-le-fer', 0, 6), blocs('archiseigneur-des-mers-vrisk-gratte-le-fer', 11, 16)] },
  'demigriffon-adulte': {
    ch: '09',
    parts: [
      { sec: 'les-chevaliers-demigriffons', secOcc: 1, b0: 0, finSec: 'acquerir-un-demigriffon', finSecOcc: 1, b1: 3 },
      blocs('la-monture-demigriffon', 0),
    ],
  },
  'fabrique-par-magie': { ch: '02', parts: [blocs('creer-un-fabrique', 7)] },
});

/** Le folio faux d'une fiche, puis celui où le livre imprime la créature. */
const FOLIOS = Object.freeze({
  'brise-krag': [28, 25],
  'nuee-de-squigs-des-cavernes': [30, 27],
  'vouivre-zoo-imperial': [34, 32],
  'experience-unique-du-clan-moulder': [26, 41],
  'faucon-des-montagnes-grises': [62, 63],
  'lion-de-guerre-de-chrace': [97, 82],
  carnosaure: [78, 81],
});

const uni = (texte) => texte.replace(/[*_]/gu, '').replace(/[–−]/gu, '-').replace(/’/gu, "'").replace(/\s+/gu, ' ').toLowerCase();

/** Les nombres et les Tests d'un texte, chacun une fois : « Test de force mentale difficile (-20) », « 1d10 », « +3 ». */
const faitsDe = (texte) => {
  const lu = uni(texte);
  return [...new Set([
    ...(lu.match(/tests? (?:opposé )?(?:de |d')[\p{L}' ]+?\([+-]?\d+\)/gu) ?? []),
    ...(lu.match(/(?<![\p{L}\d])[+-]?\d+(?:[.,]\d+)?(?:d\d+)?/gu) ?? []),
  ])];
};

/** La preuve d'une fiche ; ses faits vont dans `lus`, sous son id. */
const prouverLesFaits = (lus) => (entree, { ch, parts, autrement = [] }, lecteur) => {
  const { book } = entree.source;
  const chapitre = lecteur.lire(book, ch);
  if (!chapitre) return { erreur: `${entree.id} → ${book} ch.${ch} : chapitre introuvable` };
  const ref = { book, ch, parts: parts.map((choix) => fragmentBlocs(chapitre, choix)) };
  const rendu = resoudreAdresse(chapitre, ref);
  if (estErreur(rendu)) return { erreur: `${entree.id} → ${ouDeLAdresse(ref)} : ${rendu.error} : ${rendu.detail}` };
  if (/^\|\s*M\s*\|/mu.test(rendu.md)) return { erreur: `${entree.id} → ${ouDeLAdresse(ref)} : l'adresse porte un tableau de profil` };
  const faits = faitsDe(entree.desc);
  const imprimes = new Set(faitsDe(rendu.md));
  const absents = faits.filter((fait) => !imprimes.has(fait));
  if (absents.join('|') !== autrement.join('|')) {
    return { erreur: `${entree.id} → ${ouDeLAdresse(ref)} : faits absents ${JSON.stringify(absents)}, nommés ${JSON.stringify(autrement)}` };
  }
  lus.set(entree.id, faits);
  return { ref };
};

/** Le texte du document, les folios faux corrigés ; `poses` reçoit chaque fiche corrigée. */
const corrigerLesFolios = (texte, poses) =>
  texte.replace(/^ {2}\{\n[^]*?\n {2}\}/gmu, (entree) => {
    const { id, source } = JSON.parse(entree);
    const [faux, juste] = Object.hasOwn(FOLIOS, id) ? FOLIOS[id] : [];
    if (faux === undefined || source.page !== faux) return entree;
    poses.push(`${id} : folio ${faux} → ${juste}`);
    return entree.replace(`\n    "source": {\n      "book": "${source.book}",\n      "page": ${faux}`, `\n    "source": {\n      "book": "${source.book}",\n      "page": ${juste}`);
  });

if (import.meta.main) {
  const chemin = fileURLToPath(new URL(`../../${FICHIER}`, import.meta.url));
  const brut = readFileSync(chemin, 'utf8');
  const lus = new Map();
  const { texte, gestes, echecs } = migrerParAdressesFigees(brut, ADRESSES, FICHIER, undefined, prouverLesFaits(lus));
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  const folios = [];
  const corrige = corrigerLesFolios(texte, folios);
  if (corrige !== brut) writeFileSync(chemin, corrige, 'utf8');
  console.log(`${FICHIER} — ${gestes.length} adressée(s)`);
  for (const f of folios) console.log(`  ${f}`);
  for (const g of gestes) {
    const faits = lus.get(g.id);
    console.log(`  ${g.id.padEnd(50)} ${g.adresse}${faits.length ? `\n    lus : ${faits.join(' | ')}` : ''}`);
  }
}
