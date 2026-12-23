/**
 * Migration #7554 — 190 entrées tirées des Vents de la Magie ADRESSENT leur prose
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
    'accomplir-un-rituel': { ch: '02', sec: 'accomplir-un-rituel', secOcc: 1, b0: 0, b1: 2 },
    'ameliorer-un-familier': { ch: '02', sec: 'ameliorer-un-familier', secOcc: 1, b0: 0, b1: 3 },
    'brasser-une-potion': { ch: '02', sec: 'brasser-une-potion', secOcc: 1, b0: 0, b1: 1 },
    'reunir-des-ingredients': { ch: '02', sec: 'reunir-des-ingredients', secOcc: 1, b0: 0, b1: 0 },
    'alchimie-ordinaire': { ch: '03', sec: 'l-alchimie-ordinaire', secOcc: 1, b0: 0, b1: 2 },
    'haute-alchimie': { ch: '03', sec: 'la-haute-alchimie', secOcc: 1, b0: 0, b1: 3 },
    'ecrire-des-parchemins': { ch: '12', sec: 'ecrire-des-parchemins', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/careers.json': {
    devin: { ch: '03', sec: 'le-probleme-des-golems', secOcc: 1, b0: 11, b1: 18 },
    druide: { ch: '06', sec: 'symbolisme-de-l-ordre-de-jade', secOcc: 1, b0: 3, b1: 8 },
    astromancien: { ch: '07', sec: 'un-vent-celeste', secOcc: 1, b0: 3, b1: 7 },
    spirite: { ch: '09', sec: 'symbolisme-de-l-ordre-d-amethyste', secOcc: 1, b0: 2, b1: 7 },
    pyromancien: { ch: '10', sec: 'quand-souffle-le-sirocco', secOcc: 1, b0: 2, b1: 7 },
    chamane: { ch: '11', sec: 'traces-et-empreintes-de-l-ordre-d-ambre', secOcc: 1, b0: 3, b1: 8 },
    umbramancien: { ch: '08', sec: 'symbolisme-de-l-ordre-gris', secOcc: 1, b0: 3, b1: 7 },
  },
  'src/data/creatures.json': {
    'familier-de-combat': { ch: '13', sec: 'familiers-contre-fabriques', secOcc: 1, b0: 0, b1: 0 },
    'familier-de-pouvoir': { ch: '13', sec: 'ameliorer-des-familiers', secOcc: 1, b0: 0, b1: 0 },
    'p-tarix-celui-qui-ecrit': { ch: '15', sec: 'la-destruction-de-tzeentch', secOcc: 1, b0: 1, b1: 1 },
  },
  'src/data/qualities.json': {
    maudit: { ch: '12', sec: 'l-atout-maudit', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/skills.json': {
    psychometrie: { ch: '03', sec: 'psychometrie-int', secOcc: 1, b0: 0, b1: 1 },
  },
  'src/data/spells.json': {
    'assaut-de-pierre': { ch: '04', sec: 'assaut-de-pierre', secOcc: 1, b0: 3, b1: 3 },
    'bibliothecaire-instantane-de-meissner': { ch: '04', sec: 'bibliothecaire-instantane-de-meissner', secOcc: 1, b0: 3, b1: 4 },
    'collet-d-abulla': { ch: '04', sec: 'collet-d-abulla', secOcc: 1, b0: 4, b1: 4 },
    'comprehension-parfaite': { ch: '04', sec: 'comprehension-parfaite', secOcc: 1, b0: 3, b1: 3 },
    'crevasse-lumiere': { ch: '04', sec: 'crevasse', secOcc: 1, b0: 4, b1: 4 },
    'distorsion-temporelle': { ch: '04', sec: 'distorsion-temporelle', secOcc: 1, b0: 3, b1: 3 },
    'edifice-erige': { ch: '04', sec: 'edifice-erige', secOcc: 1, b0: 3, b1: 5 },
    'halo-purificateur': { ch: '04', sec: 'halo-purificateur', secOcc: 1, b0: 4, b1: 4 },
    'intention-inspiree': { ch: '04', sec: 'intention-inspiree', secOcc: 1, b0: 4, b1: 4 },
    'lever-le-voile': { ch: '04', sec: 'lever-le-voile', secOcc: 1, b0: 2, b1: 2 },
    'mains-de-karkora': { ch: '04', sec: 'mains-de-karkora', secOcc: 1, b0: 3, b1: 4 },
    'manteau-miroitant': { ch: '04', sec: 'manteau-miroitant', secOcc: 1, b0: 3, b1: 3 },
    'orbe-de-hysh': { ch: '04', sec: 'orbe-de-hysh', secOcc: 1, b0: 4, b1: 4 },
    'yeux-de-volans': { ch: '04', sec: 'yeux-de-volans', secOcc: 1, b0: 2, b1: 2 },
    'bouclier-en-acier-dore': { ch: '05', sec: 'bouclier-en-acier-dore', secOcc: 1, b0: 3, b1: 4 },
    'boussole-d-argent-de-puchta': { ch: '05', sec: 'boussole-d-argent-de-puchta', secOcc: 1, b0: 4, b1: 4 },
    'cage-doree': { ch: '05', sec: 'cage-doree', secOcc: 1, b0: 3, b1: 3 },
    'contact-dore': { ch: '05', sec: 'contact-dore', secOcc: 1, b0: 3, b1: 3 },
    'defaut-metal': { ch: '05', sec: 'defaut', secOcc: 1, b0: 4, b1: 5 },
    'denouer-les-noeuds': { ch: '05', sec: 'denouer-les-n-uds', secOcc: 1, b0: 3, b1: 3 },
    'devoiler-l-inconnu': { ch: '05', sec: 'devoiler-l-inconnu', secOcc: 1, b0: 4, b1: 5 },
    'globe-dore-de-gehenna': { ch: '05', sec: 'globe-dore-de-gehenna', secOcc: 1, b0: 4, b1: 4 },
    inscription: { ch: '05', sec: 'inscription', secOcc: 1, b0: 2, b1: 3 },
    'malediction-de-la-rouille': { ch: '05', sec: 'malediction-de-la-rouille', secOcc: 1, b0: 4, b1: 5 },
    'methode-essai-erreur': { ch: '05', sec: 'methode-essai-erreur', secOcc: 1, b0: 4, b1: 4 },
    'protections-de-fer-meteorique': { ch: '05', sec: 'protections-de-fer-meteorique', secOcc: 1, b0: 4, b1: 4 },
    'refraction-prismatique-de-habermas': { ch: '05', sec: 'refraction-prismatique-de-habermas', secOcc: 1, b0: 3, b1: 3 },
    'reparer-du-metal': { ch: '05', sec: 'reparer-du-metal', secOcc: 1, b0: 2, b1: 3 },
    'reproduction-de-levorg': { ch: '05', sec: 'reproduction-de-levorg', secOcc: 1, b0: 1, b1: 4 },
    'apotheose-verdoyante': { ch: '06', sec: 'apotheose-verdoyante', secOcc: 1, b0: 4, b1: 5 },
    'cercueil-de-jade': { ch: '06', sec: 'cercueil-de-jade', secOcc: 1, b0: 4, b1: 4 },
    'chair-de-pierre': { ch: '06', sec: 'chair-de-pierre', secOcc: 1, b0: 4, b1: 4 },
    'chant-revigorant': { ch: '06', sec: 'chant-revigorant', secOcc: 1, b0: 2, b1: 3 },
    'chute-de-feuilles': { ch: '06', sec: 'chute-de-feuilles', secOcc: 1, b0: 2, b1: 2 },
    'cri-de-guerre-du-druide': { ch: '06', sec: 'cri-de-guerre-du-druide', secOcc: 1, b0: 3, b1: 3 },
    'croissance-vitale': { ch: '06', sec: 'croissance-vitale', secOcc: 1, b0: 4, b1: 4 },
    'escalier-en-colimacon': { ch: '06', sec: 'escalier-en-colimacon', secOcc: 1, b0: 3, b1: 3 },
    'etres-du-dessous': { ch: '06', sec: 'etres-du-dessous', secOcc: 1, b0: 4, b1: 5 },
    geyser: { ch: '06', sec: 'geyser', secOcc: 1, b0: 4, b1: 4 },
    'murmure-de-la-nature': { ch: '06', sec: 'murmure-de-la-nature', secOcc: 1, b0: 2, b1: 3 },
    'transmutation-fantasmagorique-de-colchis': { ch: '06', sec: 'transmutation-fantasmagorique-de-colchis', secOcc: 1, b0: 2, b1: 2 },
    'trouver-des-lignes-de-force-telluriques': { ch: '06', sec: 'trouver-des-lignes-de-force-telluriques', secOcc: 1, b0: 4, b1: 4 },
    'la-voie-de-paranoth': { ch: '06', sec: 'la-voie-de-paranoth', secOcc: 1, b0: 4, b1: 4 },
    'arche-de-saphir': { ch: '07', sec: 'arche-de-saphir', secOcc: 1, b0: 3, b1: 3 },
    'destin-eclairci': { ch: '07', sec: 'destin-eclairci', secOcc: 1, b0: 4, b1: 5 },
    'ennemi-previsible': { ch: '07', sec: 'ennemi-previsible', secOcc: 1, b0: 2, b1: 2 },
    'lames-d-azur': { ch: '07', sec: 'lames-d-azur', secOcc: 1, b0: 2, b1: 2 },
    'lentille-celeste': { ch: '07', sec: 'lentille-celeste', secOcc: 1, b0: 2, b1: 2 },
    'lueur-stellaire': { ch: '07', sec: 'lueur-stellaire', secOcc: 1, b0: 4, b1: 4 },
    'malediction-du-destin': { ch: '07', sec: 'malediction-du-destin', secOcc: 1, b0: 4, b1: 5 },
    'miroir-mystique': { ch: '07', sec: 'miroir-mystique', secOcc: 1, b0: 4, b1: 4 },
    'mistral-de-la-stratosphere': { ch: '07', sec: 'mistral-de-la-stratosphere', secOcc: 1, b0: 2, b1: 3 },
    'nettoyage-impeccable': { ch: '07', sec: 'nettoyage-impeccable', secOcc: 1, b0: 3, b1: 3 },
    'prediction-prodigieuse': { ch: '07', sec: 'prediction-prodigieuse', secOcc: 1, b0: 3, b1: 3 },
    'projection-astrale': { ch: '07', sec: 'projection-astrale', secOcc: 1, b0: 3, b1: 3 },
    'que-soufflent-les-quatre-vents': { ch: '07', sec: 'que-soufflent-les-quatre-vents', secOcc: 1, b0: 4, b1: 4 },
    'tempete-de-shemtek': { ch: '07', sec: 'tempete-de-shemtek', secOcc: 1, b0: 4, b1: 6 },
    'tornade-de-thorsen': { ch: '07', sec: 'tornade-de-thorsen', secOcc: 1, b0: 3, b1: 3 },
    'ailes-grises': { ch: '08', sec: 'ailes-grises', secOcc: 1, b0: 3, b1: 4 },
    'bosquet-d-ombre': { ch: '08', sec: 'bosquet-d-ombre', secOcc: 1, b0: 3, b1: 5 },
    'corne-d-andar': { ch: '08', sec: 'corne-d-andar', secOcc: 1, b0: 4, b1: 4 },
    'danse-du-desespoir': { ch: '08', sec: 'danse-du-desespoir', secOcc: 1, b0: 4, b1: 4 },
    'horreurs-noires': { ch: '08', sec: 'horreurs-noires', secOcc: 1, b0: 3, b1: 3 },
    'illusion-grandiose': { ch: '08', sec: 'illusion-grandiose', secOcc: 1, b0: 2, b1: 3 },
    'illusion-retroactive-de-ribauld': { ch: '08', sec: 'illusion-retroactive-de-ribauld', secOcc: 1, b0: 3, b1: 4 },
    'ombre-errante': { ch: '08', sec: 'ombre-errante', secOcc: 1, b0: 2, b1: 3 },
    'poches-profondes': { ch: '08', sec: 'poches-profondes', secOcc: 1, b0: 3, b1: 3 },
    'pont-des-ombres': { ch: '08', sec: 'pont-des-ombres', secOcc: 1, b0: 4, b1: 5 },
    'puits-de-tarnus': { ch: '08', sec: 'puits-de-tarnus', secOcc: 1, b0: 3, b1: 3 },
    'substance-de-l-ombre': { ch: '08', sec: 'substance-de-l-ombre', secOcc: 1, b0: 4, b1: 6 },
    'traitre-de-tarn': { ch: '08', sec: 'traitre-de-tarn', secOcc: 1, b0: 4, b1: 5 },
    amarante: { ch: '09', sec: 'amarante', secOcc: 1, b0: 3, b1: 3 },
    'ame-emprisonnee': { ch: '09', sec: 'ame-emprisonnee', secOcc: 1, b0: 4, b1: 5 },
    'apercu-de-la-mort': { ch: '09', sec: 'apercu-de-la-mort', secOcc: 1, b0: 3, b1: 4 },
    'cendre-et-poussiere': { ch: '09', sec: 'cendre-et-poussiere', secOcc: 1, b0: 4, b1: 5 },
    'destin-de-bjuna': { ch: '09', sec: 'destin-de-bjuna', secOcc: 1, b0: 4, b1: 5 },
    'embrasser-son-destin': { ch: '09', sec: 'embrasser-son-destin', secOcc: 1, b0: 4, b1: 5 },
    'etreinte-d-iyrtu': { ch: '09', sec: 'etreinte-d-iyrtu', secOcc: 1, b0: 2, b1: 2 },
    'liberation-de-la-mort': { ch: '09', sec: 'liberation-de-la-mort', secOcc: 1, b0: 4, b1: 4 },
    'parent-sauvage-de-zandox': { ch: '09', sec: 'parent-sauvage-de-zandox', secOcc: 1, b0: 3, b1: 3 },
    'poids-des-annees': { ch: '09', sec: 'poids-des-annees', secOcc: 1, b0: 4, b1: 5 },
    'shyish-a-decouvert': { ch: '09', sec: 'shyish-a-decouvert', secOcc: 1, b0: 4, b1: 4 },
    telepathie: { ch: '09', sec: 'telepathie', secOcc: 1, b0: 4, b1: 5 },
    'vitesse-de-lykos': { ch: '09', sec: 'vitesse-de-lykos', secOcc: 1, b0: 4, b1: 4 },
    'allumer-le-feu': { ch: '10', sec: 'allumer-le-feu', secOcc: 1, b0: 4, b1: 5 },
    'blizzard-ardent-d-ygethmor': { ch: '10', sec: 'blizzard-ardent-d-ygethmor', secOcc: 1, b0: 2, b1: 3 },
    'cognat-de-l-atre': { ch: '10', sec: 'cognat-de-l-atre', secOcc: 1, b0: 3, b1: 4 },
    'corps-de-feu': { ch: '10', sec: 'corps-de-feu', secOcc: 1, b0: 3, b1: 4 },
    embrasement: { ch: '10', sec: 'embrasement', secOcc: 1, b0: 4, b1: 4 },
    'epees-sanguines': { ch: '10', sec: 'epees-sanguines', secOcc: 1, b0: 4, b1: 5 },
    'flamme-fascinante': { ch: '10', sec: 'flamme-fascinante', secOcc: 1, b0: 4, b1: 5 },
    'flamme-inextinguible': { ch: '10', sec: 'flamme-inextinguible', secOcc: 1, b0: 5, b1: 6 },
    'la-forge-de-tarnus': { ch: '10', sec: 'la-forge-de-tarnus', secOcc: 1, b0: 3, b1: 3 },
    'fournaise-fletrissante': { ch: '10', sec: 'fournaise-fletrissante', secOcc: 1, b0: 4, b1: 5 },
    'sang-bouillant': { ch: '10', sec: 'sang-bouillant', secOcc: 1, b0: 4, b1: 4 },
    'tempete-de-flammes': { ch: '10', sec: 'tempete-de-flammes', secOcc: 1, b0: 3, b1: 3 },
    'tempete-de-magma': { ch: '10', sec: 'tempete-de-magma', secOcc: 1, b0: 4, b1: 5 },
    'appeler-une-monture': { ch: '11', sec: 'appeler-une-monture', secOcc: 1, b0: 3, b1: 3 },
    'capuche-vengeresse': { ch: '11', sec: 'capuche-vengeresse', secOcc: 1, b0: 2, b1: 2 },
    'eveil-du-bois': { ch: '11', sec: 'eveil-du-bois', secOcc: 1, b0: 3, b1: 3 },
    'les-lunes-du-chasseur': { ch: '11', sec: 'les-lunes-du-chasseur', secOcc: 1, b0: 2, b1: 2 },
    'malediction-d-anraheir': { ch: '11', sec: 'malediction-d-anraheir', secOcc: 1, b0: 3, b1: 4 },
    'obstination-du-boeuf': { ch: '11', sec: 'obstination-du-b-uf', secOcc: 1, b0: 3, b1: 3 },
    'pelage-d-hiver': { ch: '11', sec: 'pelage-d-hiver', secOcc: 1, b0: 3, b1: 3 },
    'regiment-monstrueux-de-merciw': { ch: '11', sec: 'regiment-monstrueux-de-merciw', secOcc: 1, b0: 4, b1: 4 },
    'suivre-le-fumet': { ch: '11', sec: 'suivre-le-fumet', secOcc: 1, b0: 2, b1: 2 },
    'transe-ambree': { ch: '11', sec: 'transe-ambree', secOcc: 1, b0: 4, b1: 5 },
    'traversee-rapide': { ch: '11', sec: 'traversee-rapide', secOcc: 1, b0: 2, b1: 2 },
    'yeux-de-la-meute': { ch: '11', sec: 'yeux-de-la-meute', secOcc: 1, b0: 4, b1: 4 },
    'agressivite-de-la-maresang': { ch: '02', sec: 'agressivite-de-la-maresang', secOcc: 1, b0: 2, b1: 2 },
    'argile-fertile': { ch: '02', sec: 'argile-fertile', secOcc: 1, b0: 2, b1: 2 },
    'decrypter-une-malediction': { ch: '02', sec: 'decrypter-une-malediction', secOcc: 1, b0: 3, b1: 4 },
    'effondrement-de-fabrique': { ch: '02', sec: 'effondrement-de-fabrique', secOcc: 1, b0: 4, b1: 4 },
    'perturber-la-magie': { ch: '02', sec: 'perturber-la-magie', secOcc: 1, b0: 4, b1: 4 },
    'secourir-un-serviteur-magique': { ch: '02', sec: 'secourir-un-serviteur-magique', secOcc: 1, b0: 3, b1: 4 },
    'varech-avarie': { ch: '02', sec: 'varech-avarie', secOcc: 1, b0: 2, b1: 2 },
    'bourbier-d-abattement': { ch: '15', sec: 'magie-du-marais-de-mona-bourbier-d-abattement', secOcc: 1, b0: 4, b1: 4 },
    'brume-mystique-magie-du-marais': { ch: '15', sec: 'brume-mystique', secOcc: 1, b0: 3, b1: 3 },
    'de-la-boue-jusqu-au-bout': { ch: '15', sec: 'de-la-boue-jusqu-au-bout', secOcc: 1, b0: 2, b1: 2 },
    'empreint-de-bruine': { ch: '15', sec: 'empreint-de-bruine', secOcc: 1, b0: 3, b1: 3 },
    'piqures-de-moustiques': { ch: '15', sec: 'piqures-de-moustiques', secOcc: 1, b0: 3, b1: 3 },
    'tourner-en-rond': { ch: '15', sec: 'tourner-en-rond', secOcc: 1, b0: 4, b1: 4 },
    'peau-d-ecorce-et-d-os': { ch: '15', sec: 'peau-d-ecorce-et-d-os', secOcc: 1, b0: 3, b1: 4 },
    'art-de-la-malediction': { ch: '02', sec: 'art-de-la-malediction', secOcc: 1, b0: 6, b1: 6 },
    'corrompre-une-pierre-gardienne': { ch: '02', sec: 'corrompre-une-pierre-gardienne', secOcc: 1, b0: 5, b1: 6 },
    'creer-un-familier': { ch: '02', sec: 'creer-un-familier', secOcc: 1, b0: 6, b1: 8 },
    'creer-une-pierre-de-pouvoir': { ch: '02', sec: 'creer-une-pierre-de-pouvoir', secOcc: 1, b0: 4, b1: 4 },
    'creer-une-propriete-de-pierre-gardienne': { ch: '02', sec: 'creer-une-propriete-de-pierre-gardienne', secOcc: 1, b0: 6, b1: 7 },
    'les-faux-croisees': { ch: '02', sec: 'les-faux-croisees', secOcc: 1, b0: 5, b1: 8 },
    'graver-une-pierre-d-ogham': { ch: '02', sec: 'graver-une-pierre-d-ogham', secOcc: 1, b0: 6, b1: 6 },
    'impregner-un-baton': { ch: '02', sec: 'impregner-un-baton', secOcc: 1, b0: 6, b1: 6 },
    'invocation-de-demon': { ch: '02', sec: 'invocation-de-demon', secOcc: 1, b0: 6, b1: 8 },
    'invocation-de-l-elementaire-incarne-de-la-mort': { ch: '02', sec: 'invocation-de-l-elementaire-incarne-de-la-mort', secOcc: 1, b0: 5, b1: 5 },
    'invocation-de-jack-des-cendres': { ch: '02', sec: 'invocation-de-jack-des-cendres', secOcc: 1, b0: 7, b1: 7 },
    'invocation-du-predateur-sanglant': { ch: '02', sec: 'invocation-du-predateur-sanglant', secOcc: 1, b0: 7, b1: 7 },
    'lever-une-malediction': { ch: '02', sec: 'lever-une-malediction', secOcc: 1, b0: 7, b1: 7 },
    'lier-une-bete-monstrueuse': { ch: '02', sec: 'lier-une-bete-monstrueuse', secOcc: 1, b0: 6, b1: 7 },
    'lier-un-esprit-a-une-pierre-de-pouvoir': { ch: '02', sec: 'lier-un-esprit-sup-a-sup-une-pierre-de-pouvoir', secOcc: 1, b0: 5, b1: 6 },
    'materialiser-le-marais-vivant': { ch: '02', sec: 'materialiser-le-marais-vivant', secOcc: 1, b0: 6, b1: 6 },
  },
  'src/data/talents.json': {
    'assistant-magique': { ch: '13', sec: 'nouveau-talent-assistant-magique', secOcc: 1, b0: 1, b1: 2 },
    'empreint-d-aqshy': { ch: '13', sec: 'nouveau-talent-empreint-de-vent', secOcc: 1, b0: 2, b1: 4 },
  },
  'src/data/traits.json': {
    'incantateur-hasardeux': { ch: '15', sec: 'nouveau-trait-incantateur-hasardeux', secOcc: 1, b0: 0, b1: 0 },
    'siphonnage-de-sort': { ch: '15', sec: 'nouveau-trait-siphonnage-de-sort', secOcc: 1, b0: 0, b1: 0 },
    'mauvais-oeil': { ch: '15', sec: 'mauvais-il', secOcc: 1, b0: 0, b1: 2 },
  },
  'src/data/trappings.json': {
    'robe-de-sorcier-fonctionnelle': { ch: '12', sec: 'robes-de-sorcier', secOcc: 1, b0: 7, b1: 8 },
    'robe-de-sorcier-ordinaire': { ch: '12', sec: 'robes-de-sorcier', secOcc: 1, b0: 9, b1: 10 },
    'robe-de-sorcier-elaboree': { ch: '12', sec: 'robes-de-sorcier', secOcc: 1, b0: 11, b1: 12 },
    'baton-enchante': { ch: '12', sec: 'baton-enchante', secOcc: 1, b0: 1, b1: 3 },
    'parchemin-de-sort': { ch: '12', sec: 'parchemins', secOcc: 1, b0: 0, b1: 6 },
    'l-ami-debauche': { ch: '12', sec: 'l-ami-debauche', secOcc: 1, b0: 0, b1: 4 },
    'concentre-de-pouvoir': { ch: '12', sec: 'concentre-de-pouvoir', secOcc: 1, b0: 0, b1: 4 },
    'lotion-capillaire': { ch: '12', sec: 'lotion-capillaire', secOcc: 1, b0: 0, b1: 5 },
    'musc-de-sanglier': { ch: '12', sec: 'musc-de-sanglier', secOcc: 1, b0: 0, b1: 5 },
    'nectar-de-beaute': { ch: '12', sec: 'nectar-de-beaute', secOcc: 1, b0: 0, b1: 4 },
    'nectar-de-veracite': { ch: '12', sec: 'nectar-de-veracite', secOcc: 1, b0: 0, b1: 4 },
    'nectar-de-vitalite': { ch: '12', sec: 'nectar-de-vitalite', secOcc: 1, b0: 0, b1: 5 },
    'panacea-universalis': { ch: '12', sec: 'panacea-universalis', secOcc: 1, b0: 0, b1: 4 },
    'potion-de-divination': { ch: '12', sec: 'potion-de-divination', secOcc: 1, b0: 0, b1: 5 },
    'potion-de-puissance': { ch: '12', sec: 'potion-de-puissance', secOcc: 1, b0: 0, b1: 4 },
    'potion-de-vol': { ch: '12', sec: 'potion-de-vol', secOcc: 1, b0: 0, b1: 5 },
    'tonifiant-de-lucidite': { ch: '12', sec: 'tonifiant-de-lucidite', secOcc: 1, b0: 0, b1: 5 },
    'les-ecrits-de-sedelmann': { ch: '12', sec: 'les-ecrits-de-sedelmann', secOcc: 1, b0: 0, b1: 1 },
    'les-livres-de-wa': { ch: '12', sec: 'les-livres-de-wa', secOcc: 1, b0: 0, b1: 2 },
    'les-livres-caches-de-chamon': { ch: '12', sec: 'les-livres-caches-de-chamon', secOcc: 1, b0: 0, b1: 2 },
    'le-tome-de-pouvoir-de-krampi': { ch: '12', sec: 'le-tome-de-pouvoir-de-krampi', secOcc: 1, b0: 0, b1: 1 },
    'arc-d-empathie-sanglante': { ch: '12', sec: 'arc-d-empathie-sanglante', secOcc: 1, b0: 0, b1: 2 },
    'bottes-du-remords-soudain': { ch: '12', sec: 'bottes-du-remords-soudain', secOcc: 1, b0: 0, b1: 2 },
    'dague-voleuse-de-chance': { ch: '12', sec: 'dague-voleuse-de-chance', secOcc: 1, b0: 0, b1: 2 },
    'dechireur-de-sociabilite': { ch: '12', sec: 'dechireur-de-sociabilite', secOcc: 1, b0: 0, b1: 2 },
    'fibule-d-attraction-non-souhaitee': { ch: '12', sec: 'fibule-d-attraction-non-souhaitee', secOcc: 1, b0: 0, b1: 2 },
    'pistolet-de-solitude-involontaire': { ch: '12', sec: 'pistolet-de-solitude-involontaire', secOcc: 1, b0: 0, b1: 2 },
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
