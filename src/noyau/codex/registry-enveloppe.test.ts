import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { CODEX } from './registry';
import { depuisEnveloppe } from './fiche';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { file as fichierDesLivres } from '../../data/schemas/defs/regles/books';
import { EXEMPTS } from '../../data/schemas/exposition-derivee';
import { CATEGORIE_CODEX_DU_FICHIER } from '../../data/schemas/_cles-de-dataset.generated';
import { enTexte } from '../../lib/enTexte';

/**
 * Gel de FORME du Codex + cliquet de PROVENANCE (#1467 L1b V-CODEX).
 *
 * Le registre projette une catégorie par entrée des tables ci-dessous. Aucune mesure ne porte un id,
 * un compte ou une liste d'entrées : ajouter une donnée de forme connue ne fait rougir aucune d'elles
 * (#2995). Cinq mesures, aucune n'étant un dump des items :
 *
 *  1. CLÉS — pour chaque catégorie, le hash de l'ensemble des FORMES d'item distinctes (clés triées).
 *     Aucune valeur n'est filtrée : une clé posée à `undefined`/`null` compte comme présente. Une forme
 *     qui apparaît ou disparaît fait rougir ; un item de plus à une forme connue, jamais.
 *  2. FORME — l'UNION des clés par catégorie, à but de DIAGNOSTIC lisible. Ni (1) ni (2) ne voient un
 *     item isolé qui gagne ou perd une clé qu'une autre forme porte déjà : ce qui compte de cet angle,
 *     que la provenance de la donnée arrive à l'item, c'est (5) qui l'attrape.
 *  3. ANGLE MORT DE (5) — les catégories que le mapping déduit n'atteint pas (Critiques, nichés dans
 *     leur document-table) : chaque item y porte les champs déclarés.
 *  4. CANAL UNIQUE — la provenance passe par `source`, jamais par un fait de `meta` intitulé
 *     « Source » : le canal en double se lit à l'écran, aucune mesure de forme ne l'attrape.
 *     Son second volet gèle la VALEUR : tout `source.book` projeté est une ABRÉVIATION du
 *     catalogue `books`, jamais l'id brut qu'un site oubliant `src()` laisserait passer.
 *  5. PROVENANCE — pour chaque entrée de `src/data/*.json` portant `source` ou `desc`, hors vocabulaire
 *     que son def déclare interne à l'application (`EXEMPTS`, `exposition-derivee.ts`), l'item Codex
 *     de MÊME id doit les porter aussi. Le mapping dataset→catégorie est DÉDUIT (inclusion des ids),
 *     jamais une table à maintenir ; son ANGLE MORT (les tableaux qu'aucune catégorie ne couvre
 *     ENTIÈREMENT) est lui-même gelé, cf. `PARTIELS`/`ORPHELINS`.
 *
 * Régénérer les baselines : mesurer `CODEX` avec le même calcul que `clesDe`/`formeDe`/le corps du
 * test de provenance, et recopier les tables ci-dessous. Un écart NON VOULU se lit catégorie par
 * catégorie ; un écart VOULU se re-gèle avec sa raison dans le message de commit.
 */

const DATA_DIR = resolve(__dirname, '../../data');
/** Les datasets de `src/data`, listés UNE fois — deux faits ci-dessous les relisent tous. */
const DATASETS = listerDossier(DATA_DIR).filter((x) => x.endsWith('.json'));

/** sha256 (16 hex) de l'ensemble des formes d'item distinctes (clés triées) d'une catégorie. */
const CLES: Record<string, string> = {
  "arcanePhenomena": '886ec722aaecdd8b',
  "advancementCosts": '865800cac699c951',
  "airNavigation": 'c36032d40e3c6576',
  "disponibilite": 'be7be9a901f0f010',
  "recolte": 'be7be9a901f0f010',
  "sizes": '8617635e65741ec9',
  "drivingMishap": 'ed935a21da6026cc',
  "dispersion": 'cc7975018f78a439',
  "tableauCapricieux": '06f42ede145518a6',
  "reactionAuStatut": '06f42ede145518a6',
  "drunkenness": 'a51735b3d8064fc7',
  "encumbranceTiers": 'b16dc6e3cefa104a',
  "riverNavigation": 'c36032d40e3c6576',
  "landCargo": 'c36032d40e3c6576',
  "lieuxServices": 'b7b11ae953f97048',
  "grapple": 'be7be9a901f0f010',
  "imparfaites": '73266016a0d1fdd2',
  "imparfaiteRows": '5dfb90ebe01e267e',
  "contacts": 'a7ad957d8671f158',
  "contrebande": '752abe9d64b8ec06',
  "creatureTemplates": 'b745b45e143e1496',
  "stakes": '9e9c15efbfa983e1',
  "especes": '8aabb731f0e694a1',
  "especesCrb": 'de209928012422c0',
  "careers": '02cbf65ead863693',
  "cargoes": 'd57e0f96e7a3f9d4',
  "characteristics": '8f583e09b7e35f6e',
  "classes": '379df048977ddf91',
  "stars": '8f583e09b7e35f6e',
  "skills": '5837eb6693a3d9e3',
  "talents": 'c0dc2e84b3589396',
  "talentsAleatoires": '15b1ab79bf407e8a',
  "carrieresAleatoires": '0efad77909a216b4',
  "especesAleatoires": '0efad77909a216b4',
  "cargaisonsAleatoires": '15b1ab79bf407e8a',
  "tablesDeSites": 'fd2d7c170b5438dd',
  "rangeesDeSite": '72598e897c12cd55',
  "trappings": '055790912b959fe9',
  "siegeEngines": '9dd4349671ccff88',
  "weaponGroups": '0efad77909a216b4',
  "astres": 'd1af6a0d9745d934',
  "qualities": '89420da73ee09064',
  "etats": '4a79ca8345eb3413',
  "etatsDObjet": 'f63acf5c95ec3072',
  "maladies": '5837eb6693a3d9e3',
  "methodesDIntrigue": '1fdd3d23e72a0dda',
  "symptoms": '9b9bd8c06a47ee77',
  "mutations": '5dfb90ebe01e267e',
  "materials": '5e54bf1063ade837',
  "merchants": 'bffa89ce70568233',
  "mutationNature": '0efad77909a216b4',
  "mutationTables": '15b1ab79bf407e8a',
  "effectTableRows": '772e102c284d7627',
  "effectTables": '7ed76eaf0e223dc7',
  "maneuvers": '5837eb6693a3d9e3',
  "psychologie": '5dfb90ebe01e267e',
  "domains": '0b9b076f58acb769',
  "spells": '89420da73ee09064',
  "gods": 'a45ca18ee604e95a',
  "ventsTourbillonnants": 'cc7975018f78a439',
  "creatures": '134bf21532167f19',
  "traits": '6562abdb1b45a714',
  "locations": '05a6649b6c4e0447',
  "books": '07b120469c3198ea',
  "careerLevels": '9d886278fb37841d',
  "eyes": '15b1ab79bf407e8a',
  "factions": '9a54068cd3479026',
  "milieux": '26f0dd25a163d81d',
  "terrainsDElection": '752abe9d64b8ec06',
  "groupesDePlace": 'fc072dd256014b9b',
  "modelesDeBatiment": '7ec365878940bd8f',
  "metiersDeMaison": 'fc072dd256014b9b',
  "trainsDeVie": 'fc072dd256014b9b',
  "motivations": 'bf1827f311a9436c',
  "sortesDAmbition": 'f6e3a2f2907595ea',
  "profilsDeVoyage": '752abe9d64b8ec06',
  "propulsions": '9e6cc9e95f638a0d',
  "voiesDeDeplacement": '9e6cc9e95f638a0d',
  "gardeRobe": '048881ec8690c89b',
  "generateurs": '9a54068cd3479026',
  "lisieres": '8617635e65741ec9',
  "croissances": 'be7be9a901f0f010',
  "affairesDeVille": 'd1af6a0d9745d934',
  "plansDeCarriere": 'ccbd49ae53a50267',
  "doctrines": 'c5ccf60afbeb7d87',
  "hairs": '15b1ab79bf407e8a',
  "calendarMonths": 'e1300533d7ab7bdf',
  "calendarIntercalary": 'e1300533d7ab7bdf',
  "calendarWeekdays": 'd6999c398eb1da98',
  "calendarPhases": '06f42ede145518a6',
  "weather": '15b1ab79bf407e8a',
  "precipitations": '7ec365878940bd8f',
  "vents": 'c36032d40e3c6576',
  "visibilites": '7ec365878940bd8f',
  "weatherConditions": 'fb222087b22be32a',
  "weatherTemperatures": 'c36032d40e3c6576',
  "raceAppearance": '42a66dc2ab19b49c',
  "pregens": '89420da73ee09064',
  "oups": '865800cac699c951',
  "petitsProdiges": '799aa086566ba67c',
  "activities": '7a9f924fcf6c4e44',
  "massBattlePowerEstimate": 'e68bab3586d6a3af',
  "massBattleMightModifiers": '3205a391e6b2d623',
  "massBattleWarMachines": '8617635e65741ec9',
  "massBattleStructures": '7ec365878940bd8f',
  "massBattleHazards": 'a7ad957d8671f158',
  "massBattleTravaux": '2290fc987b28c4b7',
  "details": '8617635e65741ec9',
  "semencesDeScene": '8617635e65741ec9',
  "defautsDeCompilation": '8617635e65741ec9',
  "races": 'f97a06ffe0a84346',
  "structures": '3cfcbcc97343fd44',
  "terrains": 'bd7c3c3b82195184',
  "buildings": '7b343ef76a1171dd',
  "vehicles": 'f834b774fa629573',
  "celestialHouses": 'd8970b82531d0dd6',
  "groups": '93eb991d8e507a85',
  "psychologies": '57a6bfb12a966af1',
  "seaShanties": '379df048977ddf91',
  "crewRoles": '57a6bfb12a966af1',
  "crewTestTypes": 'c36032d40e3c6576',
  "navalTraits": '6562abdb1b45a714',
  "stations": '787b0cd98af7f936',
  "traumas": 'a7ad957d8671f158',
  "criticalsTete": '8f583e09b7e35f6e',
  "criticalsBras": '8f583e09b7e35f6e',
  "criticalsCorps": '8f583e09b7e35f6e',
  "criticalsJambe": '5837eb6693a3d9e3',
  "aaCriticalsTete": '8f583e09b7e35f6e',
  "accords": '2290fc987b28c4b7',
  "actions": '5cc9d3990e6b73f7',
  "aaCriticalsBras": '8f583e09b7e35f6e',
  "aaCriticalsCorps": '8f583e09b7e35f6e',
  "aaCriticalsJambe": '8f583e09b7e35f6e',
  "crbCriticalsTete": '5837eb6693a3d9e3',
  "crbCriticalsBras": '5837eb6693a3d9e3',
  "crbCriticalsCorps": '5837eb6693a3d9e3',
  "crbCriticalsJambe": '5837eb6693a3d9e3',
  "issuesDIncidentDeTir": '8d0caf6fd088004a',
  "critiquesDeCoque": 'c3f44fd1cde9509f',
  "localisationsDeCoque": 'f0072fde3e0cd0f3',
  "rangeesDeCritiqueDeCoque": '5dfb90ebe01e267e',
  "tablesDeCoque": 'd1af6a0d9745d934',
  "jauges": 'de1aa7f76f613e28',
  "waterExposure": '787b0cd98af7f936',
  "navalPorts": 'd3791eacd3d3264f',
  "navalProgression": 'd8970b82531d0dd6',
  "shipHullSizes": 'c36032d40e3c6576',
  "shipSpeedTraits": '7ec365878940bd8f',
  "shipConstructionTraits": '7ec365878940bd8f',
  "seaNavigation": 'be7be9a901f0f010',
  "seaCargo": 'be7be9a901f0f010',
  "seaPerils": '379df048977ddf91',
  "montures": 'de209928012422c0',
  "tavernGames": '632aa0a2a519310f',
  "obsessions": '06f42ede145518a6',
  "optionsDeCreation": '5837eb6693a3d9e3',
  "reglesOptionnelles": '093173b82fd8356c',
  "reseauRoutier": '5788e3910e7ad5ff',
  "surincantation": '865800cac699c951',
  "surincantationCrb": '865800cac699c951',
  "structureCriticals": 'a51735b3d8064fc7',
  "artefacts": 'de1aa7f76f613e28',
  "artilleryMisfire": 'ed935a21da6026cc',
  "riverPerils": 'ff0c91e55f80694b',
  "crewMorale": 'be7be9a901f0f010',
  "regles": '1dcde28f13a0c42a',
};

/** Union des clés PRÉSENTES par catégorie (diagnostic lisible — un item isolé qui gagne une clé que
 *  ses voisins portent déjà lui échappe : c'est `CLES` qui l'attrape). */
const FORME: Record<string, string> = {
  "arcanePhenomena": 'desc group id label meta sections source sub',
  "advancementCosts": 'id label meta source sub',
  "airNavigation": 'id label meta sections source',
  "disponibilite": 'id label sections source',
  "recolte": 'id label sections source',
  "sizes": 'id label sections',
  "drivingMishap": 'desc id label meta sub',
  "dispersion": 'id label meta sub',
  "tableauCapricieux": 'id label sub',
  "reactionAuStatut": 'id label sub',
  "drunkenness": 'desc id label meta sections sub',
  "encumbranceTiers": 'id label maison meta source',
  "riverNavigation": 'id label meta sections source',
  "landCargo": 'id label meta sections source',
  "lieuxServices": 'id label maison sections source',
  "merchants": 'id label maison meta sections source',
  "grapple": 'id label sections source',
  "imparfaites": 'id label meta sections source sub',
  "imparfaiteRows": 'desc group id label maison meta sections source sub',
  "contacts": 'desc id label maison sections source sub',
  "contrebande": 'id label maison sections source',
  "creatureTemplates": 'desc group id label maison meta sections source',
  "stakes": 'desc group id label maison sections source',
  "especes": 'aussiDans desc group id label maison meta source tabs',
  "especesCrb": 'id label maison meta sections source',
  "careers": 'aussiDans desc group id label maison meta source sub tabs',
  "cargoes": 'group id label maison meta source sub',
  "characteristics": 'desc id label meta sections source sub',
  "classes": 'desc id label sections source',
  "stars": 'desc id label meta sections source sub',
  "skills": 'desc id label maison meta sections source sub',
  "talents": 'aussiDans desc id label maison meta sections source',
  "talentsAleatoires": 'id label sections source sub',
  "carrieresAleatoires": 'id label maison sections source sub',
  "especesAleatoires": 'id label maison sections source sub',
  "cargaisonsAleatoires": 'id label sections source sub',
  "tablesDeSites": 'id label maison sections source sub',
  "rangeesDeSite": 'desc group id label maison sections source sub',
  "trappings": 'aussiDans desc id label maison meta sections source sub',
  "siegeEngines": 'aussiDans desc id label maison meta sections source sub',
  "weaponGroups": 'id label maison sections source sub',
  "astres": 'id label maison meta sections source',
  "qualities": 'aussiDans desc id label maison meta sections source sub',
  "etats": 'aussiDans desc id label maison meta sections source',
  "etatsDObjet": 'aussiDans id label maison sections source sub',
  "maladies": 'desc id label maison meta sections source sub',
  "methodesDIntrigue": 'aussiDans id label maison sections source',
  "symptoms": 'aussiDans desc id label maison sections source',
  "mutations": 'desc group id label maison meta sections source sub',
  "materials": 'group id label meta sub',
  "mutationNature": 'id label maison sections source sub',
  "mutationTables": 'id label sections source sub',
  "effectTableRows": 'desc group id label maison meta sections source sub',
  "effectTables": 'aussiDans desc id label maison sections source sub',
  "maneuvers": 'desc id label maison meta sections source sub',
  "psychologie": 'desc group id label maison meta sections source sub',
  "domains": 'aussiDans desc id label maison meta sections source',
  "spells": 'aussiDans desc id label maison meta sections source sub',
  "gods": 'aussiDans desc id label maison meta sections source sub',
  "ventsTourbillonnants": 'id label meta sub',
  "creatures": 'aussiDans desc group id label maison meta sections source statblock sub',
  "traits": 'aussiDans desc id label maison meta sections source sub',
  "locations": 'desc group id label meta sections source sub',
  "books": 'desc group id label sections sub',
  "careerLevels": 'desc group id label maison sections source sub',
  "eyes": 'id label sections source sub',
  "factions": 'id label maison sections source',
  "milieux": 'aussiDans id label maison sections source',
  "terrainsDElection": 'id label maison sections source',
  "groupesDePlace": 'id label meta sections',
  "modelesDeBatiment": 'id label meta source',
  "metiersDeMaison": 'id label meta sections',
  "trainsDeVie": 'id label meta sections',
  "motivations": 'aussiDans desc id label maison sections source',
  "sortesDAmbition": 'aussiDans desc id label maison meta sections source',
  "profilsDeVoyage": 'id label maison sections source',
  "propulsions": 'aussiDans id label maison meta sections source',
  "voiesDeDeplacement": 'aussiDans id label maison meta sections source',
  "gardeRobe": 'id label sections source sub',
  "generateurs": 'id label maison sections source',
  "lisieres": 'id label sections',
  "croissances": 'id label sections source',
  "affairesDeVille": 'id label maison meta sections source',
  "plansDeCarriere": 'id label maison meta sections',
  "doctrines": 'desc id label maison meta sections',
  "hairs": 'id label sections source sub',
  "calendarMonths": 'aussiDans desc id label meta source sub',
  "calendarIntercalary": 'aussiDans desc id label meta source sub',
  "calendarWeekdays": 'desc id label source',
  "calendarPhases": 'id label sub',
  "weather": 'id label sections source sub',
  "precipitations": 'id label meta source',
  "vents": 'id label meta sections source',
  "visibilites": 'id label meta source',
  "weatherConditions": 'desc id label maison meta sections source',
  "weatherTemperatures": 'id label meta sections source',
  "raceAppearance": 'id label',
  "pregens": 'aussiDans desc id label maison meta sections source sub',
  "oups": 'id label meta source sub',
  "petitsProdiges": 'group id label maison meta sections source',
  "activities": 'aussiDans desc id label maison meta sections source sub',
  "massBattlePowerEstimate": 'desc id label maison meta source',
  "massBattleMightModifiers": 'desc id label maison meta source',
  "massBattleWarMachines": 'id label sections',
  "massBattleStructures": 'id label meta source',
  "massBattleHazards": 'desc id label maison sections source sub',
  "massBattleTravaux": 'id label maison meta source',
  "details": 'id label sections',
  "semencesDeScene": 'id label sections',
  "defautsDeCompilation": 'id label sections',
  "races": 'aussiDans id label maison sections source sub',
  "structures": 'desc id label maison meta sections source sub',
  "terrains": 'id label maison meta sections source',
  "buildings": 'id label maison meta',
  "vehicles": 'aussiDans desc id label maison meta sections source',
  "celestialHouses": 'desc id label source sub',
  "groups": 'aussiDans id label maison source',
  "psychologies": 'desc id label maison sections source',
  "seaShanties": 'desc id label sections source',
  "crewRoles": 'desc id label maison sections source',
  "crewTestTypes": 'id label meta sections source',
  "navalTraits": 'aussiDans desc id label maison meta sections source sub',
  "stations": 'desc id label meta sections source',
  "traumas": 'desc id label maison sections source sub',
  "criticalsTete": 'desc id label meta sections source sub',
  "criticalsBras": 'desc id label meta sections source sub',
  "criticalsCorps": 'desc id label meta sections source sub',
  "criticalsJambe": 'desc id label maison meta sections source sub',
  "aaCriticalsTete": 'desc id label meta sections source sub',
  "accords": 'id label maison meta source',
  "actions": 'aussiDans id label maison meta sections source',
  "aaCriticalsBras": 'desc id label meta sections source sub',
  "aaCriticalsCorps": 'desc id label meta sections source sub',
  "aaCriticalsJambe": 'desc id label meta sections source sub',
  "crbCriticalsTete": 'desc id label maison meta sections source sub',
  "crbCriticalsBras": 'desc id label maison meta sections source sub',
  "crbCriticalsCorps": 'desc id label maison meta sections source sub',
  "crbCriticalsJambe": 'desc id label maison meta sections source sub',
  "issuesDIncidentDeTir": 'id label source sub',
  "critiquesDeCoque": 'aussiDans id label maison meta sections source',
  "localisationsDeCoque": 'aussiDans id label meta sections source',
  "rangeesDeCritiqueDeCoque": 'desc group id label maison meta sections source sub',
  "tablesDeCoque": 'id label maison meta sections source',
  "jauges": 'desc id label maison meta sections source',
  "waterExposure": 'desc id label meta sections source',
  "navalPorts": 'aussiDans desc group id label meta sections source',
  "navalProgression": 'desc id label source sub',
  "shipHullSizes": 'id label meta sections source',
  "shipSpeedTraits": 'id label meta source',
  "shipConstructionTraits": 'id label meta source',
  "seaNavigation": 'id label sections source',
  "seaCargo": 'id label sections source',
  "seaPerils": 'desc id label sections source',
  "montures": 'id label maison meta sections source',
  "tavernGames": 'desc id label meta source',
  "obsessions": 'id label sub',
  "optionsDeCreation": 'desc id label maison meta sections source sub',
  "reglesOptionnelles": 'desc id label maison meta sections source sub',
  "reseauRoutier": 'desc id label maison sections source',
  "surincantation": 'id label meta source sub',
  "surincantationCrb": 'id label meta source sub',
  "structureCriticals": 'desc id label meta sections sub',
  "artefacts": 'desc id label maison meta sections source',
  "artilleryMisfire": 'desc id label meta sub',
  "riverPerils": 'id label maison source sub',
  "crewMorale": 'id label sections source',
  "regles": 'aussiDans desc id label maison sections source',
};

/** ANGLE MORT de la PROVENANCE : catégories dont la donnée échappe au mapping déduit — les Critiques
 *  (rangées nichées dans un document-table, `criticals.json#0` en `ORPHELINS`). Chaque item y porte les champs déclarés. */
const PORTES_HORS_MAPPING: Record<string, readonly ('desc' | 'source')[]> = {
  criticalsTete: ['desc', 'source'],
  criticalsBras: ['desc', 'source'],
  criticalsCorps: ['desc', 'source'],
  criticalsJambe: ['desc', 'source'],
  aaCriticalsTete: ['desc', 'source'],
  aaCriticalsBras: ['desc', 'source'],
  aaCriticalsCorps: ['desc', 'source'],
  aaCriticalsJambe: ['desc', 'source'],
  crbCriticalsTete: ['desc', 'source'],
  crbCriticalsBras: ['desc', 'source'],
  crbCriticalsCorps: ['desc', 'source'],
  crbCriticalsJambe: ['desc', 'source'],
};
/** Cliquet POSITIF DÉCROISSANT : catégories dont ≥1 item DÉFAUSSE une `source`/`desc` que la donnée
 *  porte (#1472 T3). AUCUN item apparié ne tait ce que sa donnée porte. Le gel à vide est l'assertion : une projection qui redroppe un champ
 *  repeuple cette table et rougit, nominativement. Ne JAMAIS y réinscrire une catégorie. */
const MUETS: Record<string, number> = {};

/** ANGLE MORT du mapping déduit : tableaux qu'une catégorie couvre PARTIELLEMENT (ids en commun,
 *  mais pas tous) — ils sortent du cliquet de provenance. Gelé : un dataset qui cesse d'être
 *  couvert en entier atterrit ici et rougit, au lieu de disparaître du filet en silence.
 *  Ce qui est gelé est le TABLEAU (fichier + rang), jamais son nombre d'entrées : un dataset
 *  app-owned croît légitimement, et un cardinal gelé ferait payer un recalage à chaque ajout (#1812). */
const PARTIELS: string[] = [
  // Les statuts tirés (#7473) : la fiche unique de la contrebande les expose, une autre catégorie porte l'id de l'un d'eux.
  "contrebande.json#1",
  "river-navigation.json#0",
  "sea-perils.json#0",
  "sea-perils.json#1",
  "sea-perils.json#2",
  "surincantation.json#0",
  "water-exposure.json#0",
];

/** Tableaux identifiés qu'AUCUNE catégorie ne touche (manifestes d'outillage, vocabulaires de
 *  rendu, tables nichées exposées autrement). Gelé au même titre que `PARTIELS` — le tableau,
 *  jamais son cardinal. */
const ORPHELINS: string[] = [
  // La navigation aérienne, exposée par sa fiche unique. EER 014
  "air-navigation.json#0",
  // Les natures et les rumeurs de la contrebande (#7473), exposées par sa fiche unique.
  "contrebande.json#0",
  "contrebande.json#2",
  // Les DOCUMENTS-tables de `criticals.json` (#1657 B2a) — même angle mort que `miscast.json#0` :
  // ce que le Codex expose, ce sont leurs RANGÉES, jamais le document porteur. Un document sans item
  // Codex propre n'est donc pas un manque, c'est la charge qui compte.
  "criticals.json#0",
  // Les rangées du Tableau des rumeurs (#7082) : identifiées pour que la rumeur entendue désigne sa rangée, que le
  // carnet relit ; une table nichée, même angle mort que celles de `sea-navigation.json`.
  "land-cargo.json#0",
  "river-navigation.json#1",
  // La surcharge du bateau de rivière, exposée par la fiche unique de la navigation fluviale. MSRC 32 l.31
  "river-navigation.json#2",
  "sea-cargo.json#0",
  // Les zones de mer, identifiées pour que le trajet désigne la sienne : même angle mort.
  "sea-navigation.json#0",
  "sea-navigation.json#2",
];

/** Un fichier qui déclare sa catégorie (`CATEGORIE_CODEX_DU_FICHIER`) ne se compare qu'à elle : un id
 *  partagé avec une autre catégorie n'est pas une projection (#5600). Même déduction pour les deux
 *  cliquets de provenance ci-dessous. */
const seCompareA = (fichier: string, categorie: string): boolean =>
  CATEGORIE_CODEX_DU_FICHIER[fichier] === undefined || CATEGORIE_CODEX_DU_FICHIER[fichier] === categorie;

const clesDe = (items: readonly object[]): string =>
  createHash('sha256').update([...new Set(items.map((i) => Object.keys(i).sort().join(',')))].sort().join('\n')).digest('hex').slice(0, 16);

function formeDe(items: readonly object[]): string {
  const k = new Set<string>();
  for (const i of items) for (const key of Object.keys(i)) k.add(key);
  return [...k].sort().join(' ');
}

/** Tableaux d'entrées IDENTIFIÉES nichés dans un JSON de donnée (un fichier peut en porter plusieurs). */
function tableauxIdentifies(v: unknown, out: Record<string, unknown>[][] = []): Record<string, unknown>[][] {
  if (Array.isArray(v)) {
    if (v.length && v.every((x) => x && typeof x === 'object' && typeof (x as { id?: unknown }).id === 'string')) out.push(v as Record<string, unknown>[]);
    return out;
  }
  if (v && typeof v === 'object') for (const x of Object.values(v)) tableauxIdentifies(x, out);
  return out;
}

describe('Codex — défaut d’enveloppe (#1467 L1b)', () => {
  it('les FORMES d’item de chaque catégorie sont celles gelées (aucune n’apparaît ni ne disparaît)', () => {
    const mesure: Record<string, string> = {};
    for (const c of CODEX) mesure[c.key] = clesDe(c.items);
    expect(mesure).toEqual(CLES);
  });

  it('la FORME de chaque catégorie est celle gelée', () => {
    const mesure: Record<string, string> = {};
    for (const c of CODEX) mesure[c.key] = formeDe(c.items);
    expect(mesure).toEqual(FORME);
  });

  it('ANGLE MORT de la provenance : chaque item des catégories hors mapping porte ses champs déclarés', () => {
    const manques: string[] = [];
    for (const [cle, champs] of Object.entries(PORTES_HORS_MAPPING)) {
      const c = CODEX.find((x) => x.key === cle);
      if (!c) { manques.push(`${cle}: catégorie absente du Codex`); continue; }
      for (const i of c.items) for (const k of champs) if (!(k in i)) manques.push(`${cle}/${i.id}: ${k}`);
    }
    expect(manques).toEqual([]);
  });

  it('la PROVENANCE a UN seul canal : `source`, jamais un fait de méta intitulé « Source »', () => {
    const doublons = CODEX.flatMap((c) =>
      c.items.flatMap((i) => (i.meta ?? []).filter((f) => /^sources?$/i.test(f.label.trim())).map((f) => `${c.key}/${i.id}: ${f.label}`)),
    );
    expect(doublons).toEqual([]);
  });

  it('la VALEUR de `source.book` est une ABRÉVIATION du catalogue, jamais l’id brut du livre', () => {
    const abreviations = new Set(collectionDuCatalogue('books', catalogueDuProcessus()).map((b) => b.abbr));
    const bruts = CODEX.flatMap((c) =>
      c.items
        .filter((i) => i.source && !abreviations.has(i.source.book))
        .map((i) => `${c.key}/${i.id}: book=${i.source!.book}`),
    );
    expect(bruts).toEqual([]);
  });

  it('le vocabulaire interne déclaré au def ne constitue pas une dette de provenance', () => {
    expect([...PARTIELS, ...ORPHELINS].filter((cle) => cle.split('#')[0] in EXEMPTS)).toEqual([]);
  });

  it('PROVENANCE : un item dont la donnée porte source/desc les porte au Codex — et l’angle mort du mapping est gelé', () => {
    const muets: Record<string, number> = {};
    const apparies: string[] = [];
    const partiels: string[] = [];
    const orphelins: string[] = [];
    for (const f of DATASETS) {
      if (f in EXEMPTS) continue;
      for (const [n, arr] of tableauxIdentifies(JSON.parse(readFileSync(join(DATA_DIR, f), 'utf8'))).entries()) {
        const ids = arr.map((e) => e.id as string);
        let etat: 'total' | 'partiel' | 'orphelin' = 'orphelin';
        for (const c of CODEX) {
          const byId = new Map(c.items.map((i) => [i.id, i]));
          const couverts = ids.filter((id) => byId.has(id)).length;
          if (couverts === 0) continue;
          if (couverts < ids.length) { if (etat === 'orphelin') etat = 'partiel'; continue; }
          etat = 'total';
          if (!seCompareA(f, c.key)) continue;
          let m = 0;
          for (const e of arr) {
            const item = byId.get(e.id as string)!;
            const porteSource = !!(e.source && typeof e.source === 'object');
            const porteDesc = typeof e.desc === 'string' && e.desc.length > 0;
            if ((porteSource && !item.source) || (porteDesc && !item.desc)) m++;
          }
          if (m) muets[c.key] = Math.max(muets[c.key] ?? 0, m);
        }
        // La clé gelée est le TABLEAU (fichier + rang), jamais son cardinal (#1812).
        (etat === 'total' ? apparies : etat === 'partiel' ? partiels : orphelins).push(`${f}#${n}`);
      }
    }
    expect(muets).toEqual(MUETS);
    expect(partiels).toEqual(PARTIELS);
    expect(orphelins).toEqual(ORPHELINS);
    // Les listes GELÉES sont celles des DÉFAUTS (`PARTIELS`, `ORPHELINS`), qui doivent DÉCROÎTRE ; les
    // appariés sont le RESTE, et leur nombre croît à chaque dataset relié au Codex — geler ce compte
    // ferait payer un recalage à ce lot-là (#1812).
  });
});

describe('depuisEnveloppe — le défaut lui-même', () => {
  const livre = { id: 'livre-de-test-enveloppe', type: 'books', label: 'Livre de test', abbr: 'LTE', langue: null, folder: null } as const;
  const cat = catalogueDeTest({ [fichierDesLivres]: [livre] });
  const enveloppe = { id: 'x', label: 'X', desc: 'prose', source: { book: livre.id, page: 42 } };

  it('la source passe par src() : ABRÉVIATION du livre, jamais son id', () => {
    expect(depuisEnveloppe(enveloppe, undefined, cat).source).toEqual({ book: 'LTE', page: 42 });
  });

  it('les extras l’emportent sur le défaut (le renommage reste visible au site)', () => {
    expect(depuisEnveloppe(enveloppe, { desc: 'enjeu', label: 'Autre' }, cat)).toMatchObject({ desc: 'enjeu', label: 'Autre' });
  });

  it('desc ET source absentes restent ABSENTES — ni chaîne vide, ni null', () => {
    const item = depuisEnveloppe({ id: 'x', label: 'X' }, undefined, cat);
    expect(Object.keys(item)).toEqual(['id', 'label']);
  });

  it('`maison` est projetée telle quelle quand la donnée la porte, et sa CLÉ reste absente sinon', () => {
    const raison = 'aucun folio n’imprime de catalogue de sols';
    expect(depuisEnveloppe({ ...enveloppe, maison: raison }, undefined, cat).maison).toBe(raison);
    expect(Object.keys(depuisEnveloppe({ id: 'x', label: 'X' }, undefined, cat))).not.toContain('maison');
  });

  it('chaque autre emplacement arrive par `src()`, sa citation avec lui (#2179)', () => {
    const lu = depuisEnveloppe({ ...enveloppe, alsoIn: [{ book: livre.id, page: 7 }, { book: livre.id, page: 9, quote: 'cité' }] }, undefined, cat);
    expect(lu.aussiDans).toEqual([{ book: 'LTE', page: 7 }, { book: 'LTE', page: 9, quote: 'cité' }]);
  });

  it('la donnée RÉELLE arrive à l’item : toute entrée de `src/data/*.json` portant `maison` ou `alsoIn` le porte au Codex', () => {
    // INVARIANT, pas un cardinal : le défaut d’enveloppe ne prouve rien seul — c’est le PASSAGE par
    // les catégories qui compte. Même déduction du mapping que le test de PROVENANCE ci-dessus
    // (inclusion des ids), donc aucune table à tenir ; une catégorie qui perdrait la projection se
    // dénoncerait ici avec le NOM de l’entrée muette (catégorie comparée : `seCompareA`).
    const muets: string[] = [];
    for (const f of DATASETS) {
      for (const arr of tableauxIdentifies(JSON.parse(readFileSync(join(DATA_DIR, f), 'utf8')))) {
        const porteuses = arr.filter((e) => e.maison || e.alsoIn);
        if (!porteuses.length) continue;
        for (const c of CODEX) {
          if (!seCompareA(f, c.key)) continue;
          const byId = new Map(c.items.map((i) => [i.id, i]));
          if (arr.some((e) => !byId.has(e.id as string))) continue; // couverture PARTIELLE : hors mapping
          for (const e of porteuses) {
            const item = byId.get(e.id as string)!;
            if (item.maison !== e.maison || item.aussiDans?.length !== (e.alsoIn as unknown[] | undefined)?.length) muets.push(`${c.key}/${enTexte(e.id)}`);
          }
        }
      }
    }
    expect(muets).toEqual([]);
  });
});
