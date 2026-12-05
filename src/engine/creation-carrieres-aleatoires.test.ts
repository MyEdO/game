/**
 * #3578 L2a — le Tableau des Classes et Carrières aléatoires lu sur ses documents (`carrieres-aleatoires.json`,
 * LDB 05 l.214-299 ; portions MDG 09 l.9, l.21-30 ; variantes AA 02 l.109-128 ; substitutions ADE I 07 l.9-23,
 * Middenheim 09 l.57, VDM 03 l.11) :
 * le tirage suit le dé de la colonne et rend au jet près la carrière tirée d'avant les documents ; ce que le jet offre
 * (`offreDuJet`) est la carrière tirée et ses substitutions, le second lancer (`rollVariante`, AA 02 l.109-113) en ajoute
 * les rangées de sa variante.
 */
import { describe, expect, it } from 'vitest';
import { rollCareer, rollVariante } from './creation';
import { deFixe, deMax, deMin } from './dice.testkit';
import { makeRNG } from './dice';
import { carrieresTirables, offreDuJet, tableDeCarrieres, varianteDe } from '../data/schemas/catalogue/carrieresAleatoires';
import { collectionDuCatalogue, entreeDe, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from '../noyau/banc.testkit';
import { findTableEntry } from './tables';

const livre = livreDe(catalogueDuBanc());
const cat = catalogueDeTest(livre);
const species = collectionDuCatalogue('species', cat);
const findSpeciesById = (id: string) => entreeDe('species', id, cat);
const carrieresAleatoires = collectionDuCatalogue('carrieresAleatoires', cat);
/** Les carrières que le tirage de `sp` atteint, sans puis avec le remplacement (`carrieresTirables`). */
const atteintesDe = (sp: EntreeDuDataset<'species'>): string[] => [false, true].flatMap((avecPortion) => carrieresTirables(sp, avecPortion, cat).map((c) => c.id));

/** Témoin : `careerRollPool` (`src/noyau/creation/brouillon.ts` l.284-308) puis `rollCareer`
 *  (`src/engine/creation.ts` l.82-92) de 62ec12bfc, rejoués sur ses `careers.json`/`classes.json`, d100 injecté
 *  de 1 à 100, par colonne, sans puis avec le remplacement (`+`). Bandes de jets consécutifs de même résultat :
 *  `de-à:ids`, la carrière tirée en tête, puis ce que son offre (`offreDuJet`) atteint sans ou avec le second lancer. Écarts à 62ec12bfc : Gnome 30 sans Prêtre de Myrmidia (UiA 07 l.370) ;
 *  bandes de Middenheim, Middenland, Nordland et Gnome au livre (#3578 L2b), ensembles offerts inchangés ; seconds
 *  lancers du VDM (VDM 03 l.17-31, #3908 L1) : sur une colonne `tableauDuLdb`, Garde, Apothicaire, Sorcier et
 *  Mystique offrent en plus Bedeau, Alchimiste ordinaire, Magister Vigilant et Devin admis à la race ; substitutions
 *  (#3908 L2) : Sorcier offre les 8 carrières de Collège admises à la race (VDM 03 l.11, l.27), Frère Loup offre
 *  Flagellant (Middenheim 09 l.57), Soldat n'offre plus le Chevaucheur de blaireau, gardé par sa règle optionnelle
 *  inactive par défaut (ADE I 07 l.9). */
const TEMOIN: Record<string, string> = {
  'humain': '1-1:agitateur 2-3:artisan 4-6:bourgeois 7-7:enqueteur 8-8:marchand 9-10:mendiant 11-11:milicien 12-13:ratier 14-14:artiste 15-15:conseiller 16-16:duelliste 17-17:emissaire 18-18:espion 19-19:intendant 20-20:noble 21-23:serviteur 24-25:cavalier,cavalier-leger 26-26:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 27-28:garde,bedeau 29-29:gladiateur 30-30:pretre-guerrier,pretre-de-myrmidia 31-34:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 35-35:spadassin 36-36:chasseur-de-primes 37-37:cocher 38-38:colporteur,suiveur-de-camp 39-40:flagellant 41-41:messager 42-42:patrouilleur-routier 43-43:repurgateur 44-45:saltimbanque 46-46:apothicaire,alchimiste-ordinaire 47-48:erudit,cartographe 49-49:ingenieur,artilleur 50-50:juriste 51-51:medecin 52-53:nonne 54-58:pretre 59-59:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 60-61:batelier 62-62:contrebandier 63-64:debardeur 65-67:femme-du-fleuve 68-69:marin 70-70:naufrageur 71-71:nautonier 72-73:patrouilleur-fluvial 74-74:charlatan 75-76:entremetteur 77-80:hors-la-loi 81-81:pilleur-de-tombes 82-82:ranconneur 83-83:receleur 84-84:sorcier-dissident 85-87:voleur 88-88:bailli 89-90:chasseur 91-91:eclaireur 92-92:herboriste 93-93:mineur 94-94:mystique,devin 95-95:sorcier-de-village 96-100:villageois',
  'humain+': '1-1:agitateur 2-3:artisan 4-6:bourgeois 7-7:enqueteur 8-8:marchand 9-10:mendiant 11-11:milicien 12-13:ratier 14-14:artiste 15-15:conseiller 16-16:duelliste 17-17:emissaire 18-18:espion 19-19:intendant 20-20:noble 21-23:serviteur 24-25:cavalier,cavalier-leger 26-26:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 27-28:garde,bedeau 29-29:gladiateur 30-30:pretre-guerrier,pretre-de-myrmidia 31-34:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 35-35:spadassin 36-36:chasseur-de-primes 37-37:cocher 38-38:colporteur,suiveur-de-camp 39-40:flagellant 41-41:messager 42-42:patrouilleur-routier 43-43:repurgateur 44-45:saltimbanque 46-46:apothicaire,alchimiste-ordinaire 47-48:erudit,cartographe 49-49:ingenieur,artilleur 50-50:juriste 51-51:medecin 52-53:nonne 54-58:pretre 59-59:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 60-61:artilleur-de-navire 62-62:chansonnier 63-66:marin-cotier 67-67:naufrageur-cotier 68-68:nautonier-cotier 69-70:officier 71-71:pretre-marin-de-manann 72-73:ratisseur-de-plages 74-74:charlatan 75-76:entremetteur 77-80:hors-la-loi 81-81:pilleur-de-tombes 82-82:ranconneur 83-83:receleur 84-84:sorcier-dissident 85-87:voleur 88-88:bailli 89-90:chasseur 91-91:eclaireur 92-92:herboriste 93-93:mineur 94-94:mystique,devin 95-95:sorcier-de-village 96-100:villageois',
  'halfling': '1-2:agitateur 3-7:artisan 8-10:bourgeois 11-12:enqueteur 13-16:marchand 17-20:mendiant 21-22:milicien 23-25:ratier 26-27:artiste 28-28:conseiller 29-29:emissaire 30-30:espion 31-32:intendant 33-38:serviteur 39-40:garde,bedeau 41-41:gladiateur 42-44:soldat,archer,hallebardier,arquebusier,specialiste-de-siege 45-45:chasseur-de-primes 46-47:cocher 48-49:colporteur,suiveur-de-camp 50-51:messager 52-52:patrouilleur-routier,gardechamps 53-55:saltimbanque 56-56:apothicaire,alchimiste-ordinaire 57-58:erudit,cartographe 59-59:ingenieur,artilleur 60-61:juriste 62-63:medecin 64-64:batelier 65-68:contrebandier 69-71:debardeur 72-74:femme-du-fleuve 75-75:marin 76-76:nautonier 77-77:patrouilleur-fluvial 78-78:charlatan 79-81:entremetteur 82-82:hors-la-loi 83-83:pilleur-de-tombes 84-84:ranconneur 85-85:receleur 86-89:voleur 90-90:bailli 91-92:chasseur 93-93:eclaireur 94-96:herboriste 97-97:mineur 98-100:villageois',
  'halfling+': '1-2:agitateur 3-7:artisan 8-10:bourgeois 11-12:enqueteur 13-16:marchand 17-20:mendiant 21-22:milicien 23-25:ratier 26-27:artiste 28-28:conseiller 29-29:emissaire 30-30:espion 31-32:intendant 33-38:serviteur 39-40:garde,bedeau 41-41:gladiateur 42-44:soldat,archer,hallebardier,arquebusier,specialiste-de-siege 45-45:chasseur-de-primes 46-47:cocher 48-49:colporteur,suiveur-de-camp 50-51:messager 52-52:patrouilleur-routier,gardechamps 53-55:saltimbanque 56-56:apothicaire,alchimiste-ordinaire 57-58:erudit,cartographe 59-59:ingenieur,artilleur 60-61:juriste 62-63:medecin 64-65:artilleur-de-navire 66-71:marin-cotier 72-73:nautonier-cotier 74-77:ratisseur-de-plages 78-78:charlatan 79-81:entremetteur 82-82:hors-la-loi 83-83:pilleur-de-tombes 84-84:ranconneur 85-85:receleur 86-89:voleur 90-90:bailli 91-92:chasseur 93-93:eclaireur 94-96:herboriste 97-97:mineur 98-100:villageois',
  'nain': '1-2:agitateur 3-8:artisan 9-14:bourgeois 15-16:enqueteur 17-20:marchand 21-21:mendiant 22-24:milicien 25-25:ratier 26-26:artiste 27-28:conseiller 29-29:duelliste 30-31:emissaire 32-32:espion 33-34:intendant 35-35:noble 36-36:serviteur 37-39:garde,bedeau 40-42:gladiateur 43-45:soldat,hallebardier,arquebusier,specialiste-de-siege 46-48:spadassin 49-52:tueur 53-56:chasseur-de-primes 57-57:cocher 58-59:colporteur,suiveur-de-camp 60-61:messager,patrouilleur-des-karak 62-63:saltimbanque 64-64:apothicaire,alchimiste-ordinaire 65-66:erudit,cartographe 67-69:ingenieur,artilleur 70-71:juriste 72-72:medecin 73-74:batelier 75-76:contrebandier 77-78:debardeur 79-80:femme-du-fleuve 81-81:marin 82-82:naufrageur 83-83:nautonier 84-86:hors-la-loi 87-87:ranconneur 88-88:receleur 89-89:voleur 90-91:bailli 92-93:chasseur 94-94:eclaireur 95-99:mineur 100-100:villageois',
  'nain+': '1-2:agitateur 3-8:artisan 9-14:bourgeois 15-16:enqueteur 17-20:marchand 21-21:mendiant 22-24:milicien 25-25:ratier 26-26:artiste 27-28:conseiller 29-29:duelliste 30-31:emissaire 32-32:espion 33-34:intendant 35-35:noble 36-36:serviteur 37-39:garde,bedeau 40-42:gladiateur 43-45:soldat,hallebardier,arquebusier,specialiste-de-siege 46-48:spadassin 49-52:tueur 53-56:chasseur-de-primes 57-57:cocher 58-59:colporteur,suiveur-de-camp 60-61:messager,patrouilleur-des-karak 62-63:saltimbanque 64-64:apothicaire,alchimiste-ordinaire 65-66:erudit,cartographe 67-69:ingenieur,artilleur 70-71:juriste 72-72:medecin 73-75:artilleur-de-navire 76-78:marin-cotier 79-79:naufrageur-cotier 80-81:nautonier-cotier 82-83:officier 84-86:hors-la-loi 87-87:ranconneur 88-88:receleur 89-89:voleur 90-91:bailli 92-93:chasseur 94-94:eclaireur 95-99:mineur 100-100:villageois',
  // NADJ 14 l.81-125 ; 97-100 maison, #3578
  'gnome': '1-1:agitateur 2-3:artisan 4-9:bourgeois 10-10:enqueteur 11-12:marchand 13-13:mendiant 14-14:milicien 15-15:ratier 16-16:artiste 17-17:conseiller 18-18:emissaire 19-23:espion 24-25:intendant 26-26:noble 27-28:serviteur 29-29:garde 30-30:pretre-guerrier 31-31:soldat 32-32:chasseur-de-primes 33-38:colporteur 39-39:messager 40-44:saltimbanque 45-45:apothicaire 46-46:juriste 47-48:erudit 49-50:medecin 51-51:pretre 52-58:sorcier 59-59:batelier 60-62:contrebandier 63-66:femme-du-fleuve 67-71:charlatan 72-73:entremetteur 74-74:hors-la-loi 75-76:ranconneur 77-77:receleur 78-80:voleur 81-81:bailli 82-83:chasseur 84-87:eclaireur 88-88:herboriste 89-96:mineur 97-100:villageois',
  'gnome+': '1-1:agitateur 2-3:artisan 4-9:bourgeois 10-10:enqueteur 11-12:marchand 13-13:mendiant 14-14:milicien 15-15:ratier 16-16:artiste 17-17:conseiller 18-18:emissaire 19-23:espion 24-25:intendant 26-26:noble 27-28:serviteur 29-29:garde 30-30:pretre-guerrier 31-31:soldat 32-32:chasseur-de-primes 33-38:colporteur 39-39:messager 40-44:saltimbanque 45-45:apothicaire 46-46:juriste 47-48:erudit 49-50:medecin 51-51:pretre 52-58:sorcier 59-59:batelier 60-62:contrebandier 63-66:femme-du-fleuve 67-71:charlatan 72-73:entremetteur 74-74:hors-la-loi 75-76:ranconneur 77-77:receleur 78-80:voleur 81-81:bailli 82-83:chasseur 84-87:eclaireur 88-88:herboriste 89-96:mineur 97-100:villageois',
  'ogre': '1-1:artisan 2-3:mendiant 4-9:milicien 10-11:ratier 12-12:serviteur 13-19:garde 20-30:gladiateur 31-37:mangeur-d-hommes 38-46:soldat 47-51:spadassin 52-54:chasseur-de-primes 55-61:colporteur 62-64:saltimbanque 65-65:boucher-ogre 66-68:debardeur 69-69:marin 70-78:hors-la-loi 79-82:pilleur-de-tombes 83-87:ranconneur 88-88:bailli 89-95:chasseur 96-98:gardien-de-troupeaux-de-rhinox 99-100:mineur',
  'ogre+': '1-1:artisan 2-3:mendiant 4-9:milicien 10-11:ratier 12-12:serviteur 13-19:garde 20-30:gladiateur 31-37:mangeur-d-hommes 38-46:soldat 47-51:spadassin 52-54:chasseur-de-primes 55-61:colporteur 62-64:saltimbanque 65-65:boucher-ogre 66-68:debardeur 69-69:marin 70-78:hors-la-loi 79-82:pilleur-de-tombes 83-87:ranconneur 88-88:bailli 89-95:chasseur 96-98:gardien-de-troupeaux-de-rhinox 99-100:mineur',
  'haut-elfe': '1-3:artisan 4-5:bourgeois 6-7:enqueteur 8-12:marchand 13-13:milicien 14-14:artiste 15-16:conseiller 17-18:duelliste 19-21:emissaire 22-24:espion 25-26:intendant 27-29:noble 30-33:cavalier,cavalier-leger 34-34:chevalier 35-36:garde 37-38:gladiateur 39-40:soldat,archer,specialiste-de-siege 41-41:spadassin 42-44:chasseur-de-primes 45-45:messager 46-48:saltimbanque 49-50:apothicaire 51-54:erudit,cartographe 55-58:juriste 59-60:medecin 61-64:sorcier 65-65:batelier 66-66:contrebandier 67-81:marin 82-84:charlatan 85-86:entremetteur 87-89:hors-la-loi 90-92:chasseur 93-98:eclaireur 99-100:herboriste',
  'haut-elfe+': '1-3:artisan 4-5:bourgeois 6-7:enqueteur 8-12:marchand 13-13:milicien 14-14:artiste 15-16:conseiller 17-18:duelliste 19-21:emissaire 22-24:espion 25-26:intendant 27-29:noble 30-33:cavalier,cavalier-leger 34-34:chevalier 35-36:garde 37-38:gladiateur 39-40:soldat,archer,specialiste-de-siege 41-41:spadassin 42-44:chasseur-de-primes 45-45:messager 46-48:saltimbanque 49-50:apothicaire 51-54:erudit,cartographe 55-58:juriste 59-60:medecin 61-64:sorcier 65-65:artilleur-de-navire 66-66:chansonnier 67-76:marin-cotier 77-77:nautonier-cotier 78-81:officier 82-84:charlatan 85-86:entremetteur 87-89:hors-la-loi 90-92:chasseur 93-98:eclaireur 99-100:herboriste',
  'elfe-sylvain': '1-5:artisan 6-9:artiste 10-13:conseiller 14-20:emissaire 21-24:espion 25-30:noble 31-35:cavalier,cavalier-leger 36-37:chevalier 38-39:garde 40-41:gladiateur 42-45:soldat,archer 46-47:chasseur-de-primes,rodeur-fantome 48-50:messager 51-55:saltimbanque 56-56:erudit,cartographe 57-60:sorcier 61-61:naufrageur 62-67:hors-la-loi 68-77:chasseur 78-88:eclaireur 89-95:herboriste 96-100:mystique',
  'elfe-sylvain+': '1-5:artisan 6-9:artiste 10-13:conseiller 14-20:emissaire 21-24:espion 25-30:noble 31-35:cavalier,cavalier-leger 36-37:chevalier 38-39:garde 40-41:gladiateur 42-45:soldat,archer 46-47:chasseur-de-primes,rodeur-fantome 48-50:messager 51-55:saltimbanque 56-56:erudit,cartographe 57-60:sorcier 61-61:naufrageur-cotier 62-67:hors-la-loi 68-77:chasseur 78-88:eclaireur 89-95:herboriste 96-100:mystique',
  // Middenheim 09 l.13-46, l.65-98
  'middenheim': '1-1:apothicaire,alchimiste-ordinaire 2-2:ingenieur,artilleur 3-3:juriste 4-5:nonne 6-6:medecin 7-11:pretre 12-13:erudit,cartographe 14-14:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 15-15:agitateur 16-18:artisan 19-21:mendiant 22-22:enqueteur 23-24:marchand 25-26:ratier 27-28:bourgeois 29-31:milicien 32-32:conseiller 33-33:artiste 34-34:duelliste 35-35:emissaire 36-36:noble 37-39:serviteur 40-40:espion 41-41:intendant 42-42:bailli 43-43:sorcier-de-village 44-44:herboriste 45-45:chasseur 46-47:mineur 48-48:mystique,devin 49-49:eclaireur 50-54:villageois 55-55:chasseur-de-primes 56-57:cocher 58-60:saltimbanque 61-61:messager 62-63:colporteur,suiveur-de-camp 64-64:patrouilleur-routier 65-65:repurgateur 66-68:frere-loup,flagellant 69-69:contrebandier 70-71:debardeur 72-73:entremetteur 74-74:charlatan 75-76:receleur 77-77:pilleur-de-tombes 78-79:hors-la-loi 80-82:ranconneur 83-86:voleur 87-87:sorcier-dissident 88-89:cavalier,cavalier-leger 90-92:garde,bedeau 93-93:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 94-94:gladiateur 95-95:spadassin 96-99:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 100-100:pretre-guerrier,pretre-de-myrmidia',
  'middenheim+': '1-1:apothicaire,alchimiste-ordinaire 2-2:ingenieur,artilleur 3-3:juriste 4-5:nonne 6-6:medecin 7-11:pretre 12-13:erudit,cartographe 14-14:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 15-15:agitateur 16-18:artisan 19-21:mendiant 22-22:enqueteur 23-24:marchand 25-26:ratier 27-28:bourgeois 29-31:milicien 32-32:conseiller 33-33:artiste 34-34:duelliste 35-35:emissaire 36-36:noble 37-39:serviteur 40-40:espion 41-41:intendant 42-42:bailli 43-43:sorcier-de-village 44-44:herboriste 45-45:chasseur 46-47:mineur 48-48:mystique,devin 49-49:eclaireur 50-54:villageois 55-55:chasseur-de-primes 56-57:cocher 58-60:saltimbanque 61-61:messager 62-63:colporteur,suiveur-de-camp 64-64:patrouilleur-routier 65-65:repurgateur 66-68:frere-loup,flagellant 69-69:contrebandier 70-71:debardeur 72-73:entremetteur 74-74:charlatan 75-76:receleur 77-77:pilleur-de-tombes 78-79:hors-la-loi 80-82:ranconneur 83-86:voleur 87-87:sorcier-dissident 88-89:cavalier,cavalier-leger 90-92:garde,bedeau 93-93:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 94-94:gladiateur 95-95:spadassin 96-99:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 100-100:pretre-guerrier,pretre-de-myrmidia',
  'middenland': '1-1:apothicaire,alchimiste-ordinaire 2-2:ingenieur,artilleur 3-3:juriste 4-5:nonne 6-6:medecin 7-11:pretre 12-13:erudit,cartographe 14-14:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 15-15:agitateur 16-17:artisan 18-19:mendiant 20-20:enqueteur 21-21:marchand 22-23:ratier 24-26:bourgeois 27-27:milicien 28-28:conseiller 29-29:artiste 30-30:duelliste 31-31:emissaire 32-32:noble 33-35:serviteur 36-36:espion 37-37:intendant 38-38:bailli 39-39:sorcier-de-village 40-40:herboriste 41-42:chasseur 43-43:mineur 44-44:mystique,devin 45-45:eclaireur 46-50:villageois 51-51:chasseur-de-primes 52-52:cocher 53-54:saltimbanque 55-55:messager 56-56:colporteur,suiveur-de-camp 57-57:patrouilleur-routier 58-58:repurgateur 59-60:frere-loup,flagellant 61-62:batelier 63-63:nautonier 64-65:patrouilleur-fluvial 66-68:femme-du-fleuve 69-70:marin 71-71:contrebandier 72-73:debardeur 74-74:naufrageur 75-76:entremetteur 77-77:charlatan 78-78:receleur 79-79:pilleur-de-tombes 80-83:hors-la-loi 84-84:ranconneur 85-87:voleur 88-88:sorcier-dissident 89-90:cavalier,cavalier-leger 91-92:garde,bedeau 93-93:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 94-94:gladiateur 95-95:spadassin 96-99:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 100-100:pretre-guerrier,pretre-de-myrmidia',
  'middenland+': '1-1:apothicaire,alchimiste-ordinaire 2-2:ingenieur,artilleur 3-3:juriste 4-5:nonne 6-6:medecin 7-11:pretre 12-13:erudit,cartographe 14-14:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 15-15:agitateur 16-17:artisan 18-19:mendiant 20-20:enqueteur 21-21:marchand 22-23:ratier 24-26:bourgeois 27-27:milicien 28-28:conseiller 29-29:artiste 30-30:duelliste 31-31:emissaire 32-32:noble 33-35:serviteur 36-36:espion 37-37:intendant 38-38:bailli 39-39:sorcier-de-village 40-40:herboriste 41-42:chasseur 43-43:mineur 44-44:mystique,devin 45-45:eclaireur 46-50:villageois 51-51:chasseur-de-primes 52-52:cocher 53-54:saltimbanque 55-55:messager 56-56:colporteur,suiveur-de-camp 57-57:patrouilleur-routier 58-58:repurgateur 59-60:frere-loup,flagellant 61-62:batelier 63-63:nautonier 64-65:patrouilleur-fluvial 66-68:femme-du-fleuve 69-70:marin 71-71:contrebandier 72-73:debardeur 74-74:naufrageur 75-76:entremetteur 77-77:charlatan 78-78:receleur 79-79:pilleur-de-tombes 80-83:hors-la-loi 84-84:ranconneur 85-87:voleur 88-88:sorcier-dissident 89-90:cavalier,cavalier-leger 91-92:garde,bedeau 93-93:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 94-94:gladiateur 95-95:spadassin 96-99:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 100-100:pretre-guerrier,pretre-de-myrmidia',
  'nordland': '1-1:apothicaire,alchimiste-ordinaire 2-2:ingenieur,artilleur 3-3:juriste 4-5:nonne 6-6:medecin 7-10:pretre 11-12:erudit,cartographe 13-13:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 14-14:agitateur 15-16:artisan 17-18:mendiant 19-19:enqueteur 20-20:marchand 21-22:ratier 23-24:bourgeois 25-25:milicien 26-26:conseiller 27-27:artiste 28-28:duelliste 29-29:emissaire 30-30:noble 31-33:serviteur 34-34:espion 35-35:intendant 36-36:bailli 37-37:sorcier-de-village 38-38:herboriste 39-40:chasseur 41-41:mineur 42-42:mystique,devin 43-43:eclaireur 44-48:villageois 49-49:chasseur-de-primes 50-50:cocher 51-52:saltimbanque 53-53:messager 54-54:colporteur,suiveur-de-camp 55-55:patrouilleur-routier 56-56:repurgateur 57-58:frere-loup,flagellant 59-60:batelier 61-61:nautonier 62-63:patrouilleur-fluvial 64-66:femme-du-fleuve 67-70:marin 71-72:contrebandier 73-74:debardeur 75-75:naufrageur 76-77:entremetteur 78-78:charlatan 79-79:receleur 80-80:pilleur-de-tombes 81-84:hors-la-loi 85-85:ranconneur 86-87:voleur 88-88:sorcier-dissident 89-90:cavalier,cavalier-leger 91-92:garde,bedeau 93-93:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 94-94:gladiateur 95-95:spadassin 96-99:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 100-100:pretre-guerrier,pretre-de-myrmidia',
  'nordland+': '1-1:apothicaire,alchimiste-ordinaire 2-2:ingenieur,artilleur 3-3:juriste 4-5:nonne 6-6:medecin 7-10:pretre 11-12:erudit,cartographe 13-13:sorcier,hierophante,alchimiste,druide,astromancien,spirite,pyromancien,chamane,umbramancien,magister-vigilant 14-14:agitateur 15-16:artisan 17-18:mendiant 19-19:enqueteur 20-20:marchand 21-22:ratier 23-24:bourgeois 25-25:milicien 26-26:conseiller 27-27:artiste 28-28:duelliste 29-29:emissaire 30-30:noble 31-33:serviteur 34-34:espion 35-35:intendant 36-36:bailli 37-37:sorcier-de-village 38-38:herboriste 39-40:chasseur 41-41:mineur 42-42:mystique,devin 43-43:eclaireur 44-48:villageois 49-49:chasseur-de-primes 50-50:cocher 51-52:saltimbanque 53-53:messager 54-54:colporteur,suiveur-de-camp 55-55:patrouilleur-routier 56-56:repurgateur 57-58:frere-loup,flagellant 59-60:batelier 61-61:nautonier 62-63:patrouilleur-fluvial 64-66:femme-du-fleuve 67-70:marin 71-72:contrebandier 73-74:debardeur 75-75:naufrageur 76-77:entremetteur 78-78:charlatan 79-79:receleur 80-80:pilleur-de-tombes 81-84:hors-la-loi 85-85:ranconneur 86-87:voleur 88-88:sorcier-dissident 89-90:cavalier,cavalier-leger 91-92:garde,bedeau 93-93:chevalier,chevalier-errant,chevalier-du-soleil-flamboyant,chevalier-du-loup-blanc,chevalier-panthere 94-94:gladiateur 95-95:spadassin 96-99:soldat,archer,hallebardier,arquebusier,joueur-d-epee,piquier,specialiste-de-siege 100-100:pretre-guerrier,pretre-de-myrmidia',
  'norse': '1-2:agitateur 3-6:artisan 7-8:marchand 9-10:mendiant 11-11:ratier 12-19:marin-cotier 20-24:naufrageur-cotier 25-27:nautonier-cotier 28-29:ratisseur-de-plages 30-30:artiste 31-33:conseiller 34-34:noble 35-41:serviteur 42-44:cavalier 45-48:gladiateur 49-56:soldat 57-59:spadassin 60-62:colporteur 63-63:messager 64-65:saltimbanque 66-67:erudit 68-69:nonne 70-71:charlatan 72-74:hors-la-loi 75-77:sorcier-dissident 78-81:voleur 82-85:chasseur 86-88:eclaireur 89-91:herboriste 92-94:mystique 95-100:villageois',
  'norse+': '1-2:agitateur 3-6:artisan 7-8:marchand 9-10:mendiant 11-11:ratier 12-19:marin-cotier 20-24:naufrageur-cotier 25-27:nautonier-cotier 28-29:ratisseur-de-plages 30-30:artiste 31-33:conseiller 34-34:noble 35-41:serviteur 42-44:cavalier 45-48:gladiateur 49-56:soldat 57-59:spadassin 60-62:colporteur 63-63:messager 64-65:saltimbanque 66-67:erudit 68-69:nonne 70-71:charlatan 72-74:hors-la-loi 75-77:sorcier-dissident 78-81:voleur 82-85:chasseur 86-88:eclaireur 89-91:herboriste 92-94:mystique 95-100:villageois',
};

/** La première espèce dont la colonne est `colonne`. */
const especeDe = (colonne: string): EntreeDuDataset<'species'> => species.find((s) => s.refCareer === colonne)!;
const trie = (ids: readonly string[]) => [...ids].sort().join(',');

describe('rollCareer — documents du Tableau des Classes et Carrières aléatoires', () => {
  it('tire, jet par jet, la carrière de 62ec12bfc, et son offre atteint sans ou avec le second lancer les carrières du témoin : 11 colonnes × remplacement oui/non × d100 1..100', () => {
    for (const [cle, bandes] of Object.entries(TEMOIN)) {
      const avecPortion = cle.endsWith('+');
      const sp = especeDe(cle.replace('+', ''));
      for (const bande of bandes.split(' ')) {
        const [plage, ids] = bande.split(':');
        const [de, a] = plage.split('-').map(Number);
        for (let r = de; r <= a; r++) {
          const { id } = rollCareer(sp, avecPortion, deFixe(r), cat);
          expect(id, `${cle} d100=${r}, carrière tirée`).toBe(ids.split(',')[0]);
          const seconds = (varianteDe(id, sp, cat)?.entries ?? []).flatMap((second) => offreDuJet(sp, { id, second }, cat));
          expect(trie([...new Set([...offreDuJet(sp, { id }, cat), ...seconds])]), `${cle} d100=${r}`).toBe(trie(ids.split(',')));
        }
      }
    }
    expect(Object.keys(TEMOIN)).toHaveLength(22);
  });

  it('un halfling qui tire 43 reçoit Soldat, et sa substitution sous sa règle optionnelle ; les variantes admises à sa race ne viennent que du second lancer (ADE I 07 l.9-11 ; AA 02 l.109-128)', () => {
    const halfling = findSpeciesById('halflings')!;
    const jet = rollCareer(halfling, false, deFixe(43), cat);
    expect(jet).toEqual({ roll: 43, id: 'soldat' });
    expect(offreDuJet(halfling, jet, cat)).toEqual(['soldat']);
    const sous = catalogueDeTest({ ...livre, regles: { 'creation-chevaucheur-de-blaireau': true } });
    expect(offreDuJet(halfling, jet, sous)).toEqual(['soldat', 'chevaucheur-de-blaireau']);
    expect(offreDuJet(halfling, { ...jet, second: { id: 'archer' } }, cat)).toEqual(['archer']);
    expect(offreDuJet(halfling, { ...jet, second: { id: 'joueur-d-epee' } }, cat), 'Joueur d’épée n’est pas admis aux halflings : Soldat reste').toEqual(['soldat']);
  });

  it('Gerd : 98 sur une colonne humaine, Soldat ; son second lancer de 47 en fait un archer (AA 02 l.113)', () => {
    const gerd = findSpeciesById('humains-middenheim')!;
    const jet = rollCareer(gerd, false, deFixe(98), cat);
    expect(jet).toEqual({ roll: 98, id: 'soldat' });
    const second = rollVariante(varianteDe(jet.id, gerd, cat)!, deFixe(47));
    expect(second).toEqual({ roll: 47, id: 'archer' });
    expect(offreDuJet(gerd, { ...jet, second }, cat)[0]).toBe('archer');
  });

  it('le second lancer suit le `die` de sa variante, jamais celui de la colonne (AA 02 l.109)', () => {
    const imprimes = [...carrieresAleatoires];
    const cat = catalogueDeTest({ ...livre, 'carrieres-aleatoires.json': imprimes.map((d) => (d.id === 'variantes-soldat' ? { ...d, die: { n: 1, sides: 10 } } : d)) });
    const variante = varianteDe('soldat', findSpeciesById('humains-reiklander')!, cat)!;
    expect(rollVariante(variante, deMax)).toEqual({ roll: 10, id: 'soldat' });
    const jets = Array.from({ length: 300 }, (_, i) => rollVariante(variante, makeRNG(i + 1)).roll);
    expect(Math.max(...jets), 'un 1d10 ne dépasse pas 10').toBe(10);
  });

  it('la portée des seconds jets est celle de la colonne : un Reiklander atteint les carrières du VDM admises aux humains, un Norse ni celles d’AA ni celles du VDM (AA 02 l.109 ; VDM 03 l.17 ; MDG 07 l.271)', () => {
    const reiklander = atteintesDe(findSpeciesById('humains-reiklander')!);
    expect(reiklander).toEqual(expect.arrayContaining(['alchimiste-ordinaire', 'bedeau', 'devin', 'magister-vigilant']));
    const norse = atteintesDe(findSpeciesById('humains-bjornling-norse')!);
    expect(norse).toEqual(expect.arrayContaining(['soldat', 'mystique']));
    expect(norse.filter((id) => ['archer', 'devin'].includes(id))).toEqual([]);
  });

  it('`carrieresTirables` rend, par colonne, les carrières que le tirage atteint avec ou sans le remplacement', () => {
    for (const colonne of new Set(Object.keys(TEMOIN).map((cle) => cle.replace('+', '')))) {
      const atteintes = [TEMOIN[colonne], TEMOIN[`${colonne}+`]].flatMap((bandes) => bandes.split(' ').flatMap((b) => b.split(':')[1].split(',')));
      expect(trie([...new Set(atteintesDe(especeDe(colonne)))]), colonne).toBe(trie([...new Set(atteintes)]));
    }
  });

  it('le tirage suit le `die` de la colonne, jamais un d100 recopié (LDB 05 l.214 ; #3578)', () => {
    const imprimes = [...carrieresAleatoires];
    const humain = findSpeciesById('humains-reiklander')!;
    const cat = catalogueDeTest({ ...livre, 'carrieres-aleatoires.json': imprimes.map((d) => (d.id === humain.refCareer && d.kind === 'colonne' ? { ...d, die: { n: 1, sides: 10 } } : d)) });
    const base = imprimes.find((d) => d.id === humain.refCareer)!.entries;
    const atteignables = new Set(Array.from({ length: 10 }, (_, i) => findTableEntry(base, i + 1).id));
    const tires = new Set(Array.from({ length: 300 }, (_, i) => rollCareer(humain, false, makeRNG(i + 1), cat).id));
    expect(tires, 'un 1d10 n’atteint que les rangées de 1 à 10').toEqual(atteignables);
    expect(rollCareer(humain, false, deMin, cat).roll).toBe(1);
  });

  it('avec la portion, la table se tire au dé de sa colonne, et suit sa surcharge (MDG 09 l.9)', () => {
    const imprimes = [...carrieresAleatoires];
    const cat = catalogueDeTest({ ...livre, 'carrieres-aleatoires.json': imprimes.map((d) => (d.id === 'humain' && d.kind === 'colonne' ? { ...d, die: { n: 2, sides: 50 } } : d)) });
    expect(tableDeCarrieres('humain', true, cat).die).toMatchObject({ n: 2, sides: 50 });
  });
});
