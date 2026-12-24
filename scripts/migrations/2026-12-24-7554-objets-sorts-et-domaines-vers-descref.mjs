/**
 * Migration #7554 — les objets, les sorts et les Domaines de magie ADRESSENT leur passage du livre (`desc` → `descRef`) :
 * un objet, son paragraphe, la note de son tableau ou le tableau qui en dit la mesure ; un sort, son texte sous ses
 * lignes de NI, de Portée, de Cible et de Durée, tableau compris ; un Domaine, sa section entière, Composants compris.
 *
 * ENTRÉES :
 *   - les documents de `ADRESSES`  (les SEULS écrits)
 *   - `Source/**`                 (les chapitres cités)
 *   - `src/data/books.json`       (id de livre → dossier d'extraction)
 *
 * TABLES FIGÉES, mesurées le 2026-12-24. La `desc` met un État au singulier, range l'atelier avant les outils ou
 * abrège une phrase. La preuve est donc une COMPARAISON DE MOTS (`prouverLesMots`), casse ôtée, un nombre avec son
 * signe : chaque mot de la `desc` se lit au moins autant de fois dans le rendu de l'adresse. Ce que le livre dit
 * autrement est nommé par `mots`, `[de la copie, du livre]`, le second vide pour une étiquette que le livre n'a pas ;
 * un nom sans objet est refusé.
 *
 * Le folio de `source` que la page du livre dément est corrigé (`FOLIOS`). Une op `narrative` qui citait la copie cite le
 * livre (`NARRATIFS`).
 *
 * Une preuve qui échoue : RIEN n'est écrit, sortie 1 nominative. IDEMPOTENT : une fiche adressée n'a plus de `desc`,
 * un folio corrigé ne porte plus l'ancien.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { estErreur, fragmentBlocs, ouDeLAdresse, resoudreAdresse } from '../../src/data/schemas/source/decoupe.ts';
import { ecartDeMots, motsDe } from '../raw/reparer-mobilier.mjs';
import { remplacerAncre } from '../source/reecriture-ancree.mjs';
import { migrerParAdressesFigees } from './lib/adressesFigees.mjs';

/** Des blocs `b0` à `b1` d'une section. */
const blocs = (sec, b0, b1 = b0) => ({ sec, secOcc: 1, b0, b1 });

/** Une adresse d'un seul passage. */
const passage = (ch, sec, b0, b1 = b0, mots = []) => ({ ch, parts: [blocs(sec, b0, b1)], mots });

const EN_FLAMMES = ['État En flammes', 'État Enflammé'];

const NOTE_DU_CUIR_SOUPLE = { ch: '63', parts: [{ sec: 'armures', secOcc: 2, b0: 1, b1: 1 }] };
const ENTRAVES = passage('62', 'armes-a-distance', 2);
const TETES_DE_FLECHE = passage('08', 'les-munitions', 0);
const outils = (b) => passage('69', 'outils-professionnels-et-ateliers', b);

/** Un Domaine de Couleur : son étiquette, que le titre de la section porte, puis ce que le livre dit autrement. */
const domaine = (sec, etiquette, b1, mots = []) => passage('48', sec, 0, b1, [[etiquette, ''], ...mots]);

export const ADRESSES = Object.freeze({
  'src/data/trappings.json': {
    fouet: ENTRAVES,
    lasso: ENTRAVES,
    'bombe-incendiaire': passage('62', 'armes-a-distance', 3, 3, [EN_FLAMMES]),
    'calotte-de-cuir': NOTE_DU_CUIR_SOUPLE,
    'jambieres-en-cuir': NOTE_DU_CUIR_SOUPLE,
    'justaucorps-de-cuir': NOTE_DU_CUIR_SOUPLE,
    'veste-de-cuir': NOTE_DU_CUIR_SOUPLE,
    besace: passage('64', 'sacs-et-contenants', 3),
    'sac-a-dos': passage('64', 'sacs-et-contenants', 8),
    'necessaire-antipoison': passage('67', 'outils-et-necessaires', 4, 4, [['tout État', 'tous les États']]),
    perche: { ch: '67', parts: [blocs('outils-et-necessaires', 7), blocs('outils-et-necessaires', 10)] },
    'atelier-apothicaire': outils(2),
    'atelier-charpentier': outils(4),
    'atelier-forgeron': outils(4),
    'atelier-graveur': outils(4),
    'atelier-artiste': outils(6),
    'atelier-herboriste': outils(7),
    'atelier-ingenieur': outils(8),
    'atelier-medecin': outils(9),
    'outils-professionnels-herboriste': outils(7),
    'brise-coeur': passage('71', 'drogues-et-poisons', 4, 4, [['4 État', '4 États']]),
    'lotus-noir': passage('71', 'drogues-et-poisons', 7, 7, [['2 État Empoisonnés', '2 États Empoisonné s']]),
    faxtoryll: passage('72', 'herbes-et-potions', 4, 4, [['tout État', 'tous les États']]),
    'potion-de-vitalite': passage('72', 'herbes-et-potions', 6, 6, [['tout État', 'tous les États']]),
    corde: passage('74', 'possessions-diverses', 1),
    lanterne: passage('74', 'possessions-diverses', 9),
    'demi-lance-de-cavalerie': {
      ch: '08',
      parts: [blocs('les-armes-de-cavalerie', 1), blocs('tableau-des-armes-de-cavalerie', 1)],
    },
    'lacet-etrangleur': passage('08', 'les-armes-de-bagarre', 8),
    'fleche-barbelee': TETES_DE_FLECHE,
    'fleche-bodkin': TETES_DE_FLECHE,
    'bombe-incendiaire-mortier': passage('12', 'pierriers', 3),
    'boulet-crache-plomb': passage('02', 'munitions-des-ogres', 1),
    'pansiere-ogre': { ch: '02', parts: [blocs('armures-des-ogres', 1), blocs('pansiere', 0)] },
  },
  'src/data/spells.json': {
    'benediction-de-la-chasse': passage('41', 'benediction-de-la-chasse', 3),
    'benediction-de-puissance': passage('41', 'benediction-de-puissance', 3),
    'benediction-de-sagesse': passage('41', 'benediction-de-sagesse', 3),
    'benediction-de-vivacite': passage('41', 'benediction-de-vivacite', 3),
    'marteau-ardent-de-sigmar': passage('43', 'marteau-ardent-de-sigmar', 2, 2, [["l'État En flammes et l'État À Terre", 'les États Enflammé et À Terre']]),
    'tendre-l-oreille': passage('47', 'tendre-l-oreille', 4),
    enchevetrement: passage('47', 'enchevetrement', 3, 3, [['tout État Empêtré soient', 'tous les États Empêtré soient']]),
    'forme-bestiale': passage('48', 'forme-bestiale', 3, 5, [['F, E, Ag et Dex', 'F, E, Agi et Dex']]),
    'comete-de-cassandora': passage('48', 'comete-de-cassandora', 4, 5, [EN_FLAMMES]),
    'grands-feux-d-u-zhul': passage('48', 'grands-feux-d-u-zhul', 3, 3, [["+2 État En flammes et l'État", "+2 États Enflammé et l'État"], EN_FLAMMES]),
    'l-egide-d-aqshy': passage('48', 'l-egide-d-aqshy', 3, 3, [['tout État En flammes', 'tous les États Enflammé']]),
    'l-epee-ardente-de-rhuin': passage('48', 'l-epee-ardente-de-rhuin', 4, 4, [EN_FLAMMES]),
    'mur-de-feu': passage('48', 'mur-de-feu', 4, 4, [EN_FLAMMES]),
    purification: passage('48', 'purification', 3, 3, [EN_FLAMMES]),
    'plume-de-plomb': passage('48', 'plume-de-plomb', 3, 5),
    'transmutation-de-chamon': passage('48', 'transmutation-de-chamon', 3, 3, [['+1 État Aveuglé, +1 État Assourdi et +1 État Sonné', '+1 États Aveuglé, Assourdi et Sonné']]),
    'vol-de-vie': passage('48', 'vol-de-vie', 4, 4, [['tout État', 'tous les États']]),
    'miasme-mystifiant': passage('48', 'miasme-mystifiant', 3, 3, [['+1 État Aveuglé, +1 État Assourdi et +1 État Exténué', '+1 États Aveuglé, Assourdi et Exténué']]),
    ecorce: passage('48', 'ecorce', 4),
    'mauvais-oeil': passage('49', 'mauvais-il', 3),
    'allure-demoniaque': {
      ch: '13',
      parts: [blocs('tableau-des-effets-de-l-allure-demoniaque', 0), blocs('allure-demoniaque', 2)],
      mots: [['| 1d10 | Nurgle', '|  | Nurgle']],
    },
    'faire-fi-de-l-humeur-de-manann': {
      ch: '11',
      parts: [{ sec: 'faire-fi-de-l-humeur-de-manann', secOcc: 1, b0: 2, finSec: 'faire-fi-de-l-humeur-de-manann', finSecOcc: 2, b1: 0 }],
    },
    desorientation: passage('08', 'desorientation', 4, 5),
  },
  'src/data/domains.json': {
    feu: domaine('le-domaine-du-feu', 'Domaine du Feu (Aqshy).', 1),
    lumiere: domaine('le-domaine-de-la-lumiere', 'Domaine de la Lumière (Hysh).', 2),
    mort: domaine('le-domaine-de-la-mort', 'Domaine de la Mort (Shyish).', 1),
    vie: domaine('le-domaine-de-la-vie', 'Domaine de la Vie (Ghyran).', 2, [
      ['Bonus de +10 pour', 'bonus de +10 aux lancers pour'],
      ['(sans les Traits', 'ne possédant pas les Traits'],
      ["subissent à l'inverse un nombre de Dégâts égal", "à l'inverse, subissent un nombre de Dégâts supplémentaires égal"],
    ]),
    cieux: domaine('le-domaine-des-cieux', 'Domaine des Cieux (Azyr).', 1),
    metal: domaine('le-domaine-du-metal', 'Domaine du Métal (Chamon).', 1),
    ombres: domaine('le-domaine-des-ombres', 'Domaine des Ombres (Ulgu).', 1),
    bete: domaine('le-domaine-de-la-bete', 'Domaine de la Bête (Ghur).', 1),
    gueule: passage('02', 'le-domaine-de-la-gueule', 0, 1),
  },
});

/** Le folio faux d'une fiche, puis celui où le livre imprime son passage. */
const FOLIOS = Object.freeze({
  'src/data/trappings.json': {
    'lotus-noir': [306, 307],
    lanterne: [308, 309],
    'demi-lance-de-cavalerie': [90, 93],
    'lacet-etrangleur': [90, 94],
    'bombe-incendiaire-mortier': [106, 101],
  },
  'src/data/domains.json': {
    bete: [48, 245],
    cieux: [48, 246],
    feu: [48, 247],
    lumiere: [48, 248],
    metal: [48, 249],
    mort: [48, 250],
    ombres: [48, 251],
    vie: [48, 253],
  },
});

/** La phrase que cite l'op `narrative` d'une fiche, `[de la copie, du livre]`. */
const NARRATIFS = Object.freeze({
  'src/data/spells.json': {
    'l-egide-d-aqshy': ['ignorez tout État En flammes que vous subissez. Vous recevez', 'ignorez tous les États Enflammé que vous subissez. Vous recevez'],
    'plume-de-plomb': ["\n\n• Considéré comme Surchargé de deux paliers supplémentaires\n\n• N'est pas", "\n\n- Considéré comme Surchargé de deux paliers supplémentaires\n- N'est pas"],
  },
});

/** Les mots d'un texte, casse ôtée, le signe d'un nombre ou d'un DR avec lui. */
const mots = (texte) =>
  motsDe(texte.toLowerCase().replace(/(?<![\p{L}\d])\+(?=[\p{L}\d])/gu, 'plus').replace(/(?<![\p{L}\d])[-–−](?=[\p{L}\d])/gu, 'moins'));

/** La preuve d'une fiche, `parts` et `mots` de sa cible. */
function prouverLesMots(entree, { ch, parts, mots: couples = [] }, lecteur) {
  const { book } = entree.source;
  const chapitre = lecteur.lire(book, ch);
  if (!chapitre) return { erreur: `${entree.id} → ${book} ch.${ch} : chapitre introuvable` };
  const ref = { book, ch, parts: parts.map((choix) => fragmentBlocs(chapitre, choix)) };
  const ou = `${entree.id} → ${ouDeLAdresse(ref)}`;
  const rendu = resoudreAdresse(chapitre, ref);
  if (estErreur(rendu)) return { erreur: `${ou} : ${rendu.error} : ${rendu.detail}` };
  let { desc } = entree;
  for (const [ancien, nouveau] of couples) {
    if (!desc.includes(ancien)) return { erreur: `${ou} : « ${ancien} » absent de la desc` };
    desc = desc.replaceAll(ancien, nouveau);
  }
  const perdus = [...ecartDeMots(mots(desc), mots(rendu.md)).retires.keys()];
  return perdus.length ? { erreur: `${ou} : mots perdus ${JSON.stringify(perdus)}` } : { ref };
}

/** Le texte d'un document, ses folios faux corrigés ; `poses` reçoit chaque fiche corrigée. */
const corrigerLesFolios = (texte, folios, poses) =>
  texte.replace(/^ {2}\{\n[^]*?\n {2}\}/gmu, (entree) => {
    const { id, source } = JSON.parse(entree);
    const [faux, juste] = Object.hasOwn(folios, id) ? folios[id] : [];
    if (faux === undefined || source.page !== faux) return entree;
    poses.push(`${id} : folio ${faux} → ${juste}`);
    const tete = `\n    "source": {\n      "book": "${source.book}",\n      "page": `;
    return entree.replace(`${tete}${faux}`, `${tete}${juste}`);
  });

/** Le texte d'un document, l'op `narrative` de chaque fiche de `phrases` citant le livre. */
const citerLeLivre = (texte, phrases, echecs) =>
  texte.replace(/^ {2}\{\n[^]*?\n {2}\}/gmu, (entree) => {
    const { id } = JSON.parse(entree);
    if (!Object.hasOwn(phrases, id)) return entree;
    const [copie, livre] = phrases[id].map((phrase) => JSON.stringify(phrase).slice(1, -1));
    if (entree.includes(livre)) return entree;
    const pose = remplacerAncre(entree, copie, livre);
    if (pose.erreur) echecs.push(`${id} : « ${copie} » : ${pose.erreur}`);
    return pose.texte ?? entree;
  });

if (import.meta.main) {
  const bilans = Object.entries(ADRESSES).map(([fichier, adresses]) => {
    const chemin = fileURLToPath(new URL(`../../${fichier}`, import.meta.url));
    const brut = readFileSync(chemin, 'utf8');
    const { texte, gestes, echecs } = migrerParAdressesFigees(brut, adresses, fichier, undefined, prouverLesMots);
    const folios = [];
    const cite = citerLeLivre(texte, NARRATIFS[fichier] ?? {}, echecs);
    return { fichier, chemin, brut, gestes, echecs, folios, texte: corrigerLesFolios(cite, FOLIOS[fichier] ?? {}, folios) };
  });
  const echecs = bilans.flatMap((bilan) => bilan.echecs);
  if (echecs.length) {
    console.error(`PANNE — ${echecs.length} adresse(s) refusée(s), RIEN n'a été écrit :`);
    for (const e of echecs) console.error(`  ${e}`);
    process.exit(1);
  }
  for (const { fichier, chemin, brut, texte, gestes, folios } of bilans) {
    if (texte !== brut) writeFileSync(chemin, texte, 'utf8');
    console.log(`${fichier} — ${gestes.length} adressée(s)`);
    for (const folio of folios) console.log(`  ${folio}`);
    for (const g of gestes) console.log(`  ${g.id.padEnd(36)} ${g.adresse}`);
  }
}
