/** Les campagnes du jeu de rôle : chacune est un paquet commité, `campagnes/<campagne>/<campagne>-projet.json` — un
 *  paquet généré est l'octet du `build()` de son `generate.mjs` voisin (#1522, #1601) —, lu par `campagneDuPaquet`. */
import { campagneDuPaquet, type BuiltinCampaign } from '../../../src/noyau/index';
import areneProjet from './arene/arene-projet.json';
import loupEtSaumureProjet from './loup-et-saumure/loup-et-saumure-projet.json';
import bargeDuSelProjet from './barge-du-sel/barge-du-sel-projet.json';
import ceSontTesFuneraillesProjet from './ce-sont-tes-funerailles/ce-sont-tes-funerailles-projet.json';
import colisMortelProjet from './colis-mortel/colis-mortel-projet.json';
import leRetourDuFreuxPecheurProjet from './le-retour-du-freux-pecheur/le-retour-du-freux-pecheur-projet.json';
import troublesEnDoubleProjet from './troubles-en-double/troubles-en-double-projet.json';
import benedictionSanglanteProjet from './benediction-sanglante/benediction-sanglante-projet.json';
import diligenceProjet from './diligence/diligence-projet.json';
import ceQuiFrappeProjet from './ce-qui-frappe/ce-qui-frappe-projet.json';
import lEnferDeferleSurHalltProjet from './l-enfer-deferle-sur-hallt/l-enfer-deferle-sur-hallt-projet.json';
import nuitDeSangProjet from './nuit-de-sang/nuit-de-sang-projet.json';

/** « La Diligence » — chapitre 1 de L'Ennemi Intérieur : paquet éditeur portant SES scènes (la
 *  première étant l'entrée) et la carte du monde du chapitre. */
export const diligenceCampaign: BuiltinCampaign = campagneDuPaquet(diligenceProjet, 'diligence-projet.json');

/** L'Arène, la campagne vitrine. */
export const areneCampaign: BuiltinCampaign = campagneDuPaquet(areneProjet, 'arene-projet.json');

/** « Nuit de Sang », aventure d'une nuit : la route, l'auberge, sa cave et son sanctuaire. #5922 */
export const nuitDeSangCampaign: BuiltinCampaign = campagneDuPaquet(nuitDeSangProjet, 'nuit-de-sang-projet.json');

/** « Ce qui frappe », aventure fluviale : l'épave, le hameau, la nuit aux saules et l'île des pirates. #5922 */
export const ceQuiFrappeCampaign: BuiltinCampaign = campagneDuPaquet(ceQuiFrappeProjet, 'ce-qui-frappe-projet.json');

/** « Ce sont tes funérailles », aventure d'un après-midi : deux enterrements au Jardin de Morr. #5922 */
export const ceSontTesFuneraillesCampaign: BuiltinCampaign = campagneDuPaquet(ceSontTesFuneraillesProjet, 'ce-sont-tes-funerailles-projet.json');

/** « L'enfer déferle sur Hallt », aventure de deux nuits : la grand-route, la ville, la ferme, le moulin et ce qu'il cache. #5922 */
export const lEnferDeferleSurHalltCampaign: BuiltinCampaign = campagneDuPaquet(lEnferDeferleSurHalltProjet, 'l-enfer-deferle-sur-hallt-projet.json');

/** « Colis mortel », aventure de deux nuits à Ubersreik : un paquet mal adressé, un bateau, une chapelle. #5922 */
export const colisMortelCampaign: BuiltinCampaign = campagneDuPaquet(colisMortelProjet, 'colis-mortel-projet.json');

/** « Le Retour du Freux-pêcheur », aventure de quelques nuits : Ubersreik, la route de Bögenhafen, un village et une auberge en ruine. #5922 */
export const leRetourDuFreuxPecheurCampaign: BuiltinCampaign = campagneDuPaquet(leRetourDuFreuxPecheurProjet, 'le-retour-du-freux-pecheur-projet.json');

/** « Troubles en double », aventure de deux ou trois jours : une auberge d’Ubersreik et un manoir de la Colline. #5922 */
export const troublesEnDoubleCampaign: BuiltinCampaign = campagneDuPaquet(troublesEnDoubleProjet, 'troubles-en-double-projet.json');

/** « Bénédiction sanglante », enquête de deux jours : la Marktplatz d’Ubersreik, ses temples, ses quais. #5922 */
export const benedictionSanglanteCampaign: BuiltinCampaign = campagneDuPaquet(benedictionSanglanteProjet, 'benediction-sanglante-projet.json');

/** Les campagnes du jeu, dans l'ordre de la bibliothèque et de « Ouvrir » de l'éditeur (#367). Ajouter une campagne =
 *  un item ICI, jamais un chemin parallèle. */
export const campagnes: readonly BuiltinCampaign[] = [
  areneCampaign,
  campagneDuPaquet(loupEtSaumureProjet, 'loup-et-saumure-projet.json'),
  campagneDuPaquet(bargeDuSelProjet, 'barge-du-sel-projet.json'),
  diligenceCampaign,
  nuitDeSangCampaign,
  ceQuiFrappeCampaign,
  ceSontTesFuneraillesCampaign,
  lEnferDeferleSurHalltCampaign,
  colisMortelCampaign,
  leRetourDuFreuxPecheurCampaign,
  troublesEnDoubleCampaign,
  benedictionSanglanteCampaign,
];
