/**
 * La planche du kit (#5220) : chaque pièce d'un écran en scène (`piecesDeScene.ts`) dans ses états, puis les effets, les sons et les marques des
 * États, sous l'appel qui les pose ; une recherche filtre par appel. C'est ici que se choisit une pièce avant d'écrire un écran.
 * Les teintes de ses effets viennent du catalogue des rendus (`src/data/rendus.json`). `monterLaPlanche` monte sa page (`index.html`), en joue les
 * effets (`jouerLesEffets`) et les sons au clic (`lecteurDeSons`), depuis son point d'entrée (`hotes/pions/plancheDuKit.ts`) ; `construire.mjs` la
 * construit, le site des pages la publie sous `kit/` (#5971).
 */
import {
  calqueDEffets,
  densiteDeLEcran,
  PROJECTILES,
  secouer,
  TRAINEES,
  vignetteDuGeste,
  VISUELS,
  type NomDeProjectile,
  type NomDeTrainee,
  type NomDeVisuel,
} from './effets';
import type { DessinsDeLHote } from './elements';
import { type Dessin } from './encre';
import { MARQUES, poserLesMarques, type MarqueAPeindre, type NomDeMarque } from './etats';
import * as p from './piecesDeScene';
import { brancherLaRecherche, carteDeLaPlanche, chercherSurLaPlanche, plancheDeScene, sectionDeLaPlanche } from './plancheDeScene';
import { lecteurDeMusique, lecteurDeSons, varianteDuSon, type Son } from './sons';
import { installerLesSurvols } from './survols';
import { TEINTES_DES_VENTS } from './visuelsDesDomaines';

/** La carte d'une pièce, sous l'`appel` qui la pose ; `primitive`, le nom de la fonction qu'elle montre ; `large`, sa largeur en pixels. */
const piece = (primitive: string, appel: string, dessin: string, large?: number): string => carteDeLaPlanche({
  classe: 'piece', attrs: `data-primitive="${primitive}"${large === undefined ? '' : ` style="width:${large}px"`}`, cherche: `${primitive} ${appel}`, dessin, legende: `<code>${appel}</code>`,
});

/** Les pièces, par ce qu'on en fait. */
const pieces = (d: DessinsDeLHote): string => {
  const rien = '';
  const [prix, reste] = [{ gold: 2, silver: 5, brass: 0 }, { gold: 14, silver: 3, brass: 6 }];
  const valeurs = [{ nom: 'Tous', attrs: rien, tenue: true }, { nom: 'Armes', marque: '3', attrs: rien, tenue: false }];
  const chiffres = [{ valeur: '41', nom: 'CC' }, { valeur: '35', nom: 'F' }, { valeur: '30', nom: 'Ag' }];
  const partir = { nom: 'Partir', attrs: rien };
  return [
    { titre: 'Ce qui se presse', cartes: [
      piece('outilDeScene', "outilDeScene({ nom, touche: 'C' })", p.outilDeScene({ nom: 'Carte', touche: 'C', attrs: rien })),
      piece('outilDeScene', 'outilDeScene({ nom, fermee })', p.outilDeScene({ nom: 'Carte', attrs: rien, fermee: 'Le combat court encore.' })),
      piece('outilsDeScene', 'outilsDeScene([…])', p.outilsDeScene([{ nom: 'Carnet', touche: 'J', attrs: rien }, { nom: 'Fermer', touche: 'Échap', attrs: rien }])),
      piece('appelDeScene', 'appelDeScene({ nom, precision })', p.appelDeScene({ nom: 'Partir à l’aube', precision: 'Trois jours de route', attrs: rien }), 300),
      piece('appelDeScene', 'appelDeScene({ nom, prix })', p.appelDeScene({ nom: 'Payer', prix, attrs: rien }), 300),
      piece('appelDeScene', 'appelDeScene({ nom, fermee })', p.appelDeScene({ nom: 'Partir', attrs: rien, fermee: 'Personne n’est prêt.' }), 300),
      piece('carteDeScene', 'carteDeScene({ nom, precision, ou }, d)', p.carteDeScene({ nom: 'Fouiller la ruine', precision: 'Test de Perception', ou: 'Quartier du port', attrs: rien }, d), 320),
      piece('entreeDeScene', 'entreeDeScene({ nom, precision, touche })', p.entreeDeScene({ nom: 'Reprendre', precision: 'Bögenhafen, jour 12', touche: 'Entrée', attrs: rien }), 340),
      piece('barreDeScene', 'barreDeScene([geste, { rubriques }], d)', p.barreDeScene([{ nom: 'Attaquer', touche: '1', icone: 'objet/arme', attrs: rien },
        { nom: 'Sac', icone: 'ressource/bourse', rubriques: [{ titre: 'Boire', gestes: [{ nom: 'Potion de soins', touche: '2', attrs: rien }] }] }], d)),
      piece('demandeDeScene', 'demandeDeScene({ question, oui, non })', p.demandeDeScene({ question: 'Effacer cette sauvegarde ?', oui: { nom: 'Effacer', attrs: rien }, non: { nom: 'Garder', attrs: rien } }), 340),
    ] },
    { titre: 'Ce qui se choisit', cartes: [
      piece('ligneDeScene', 'ligneDeScene({ nom, precision, marques, tenue })', p.ligneDeScene({ nom: 'Dague', precision: 'Dégâts +2', marques: '<em>2</em>', tenue: true, attrs: rien }), 300),
      piece('ligneDeScene', 'ligneDeScene({ nom, fermee })', p.ligneDeScene({ nom: 'Arbalète', fermee: 'Aucun carreau.', attrs: rien }), 300),
      piece('familleDeScene', 'familleDeScene({ groupe, nom, combien, lignes })', p.familleDeScene({ groupe: 'planche', nom: 'Armes', combien: 2, precision: null, ouverte: true, lignes: p.ligneDeScene({ nom: 'Dague', attrs: rien }) + p.ligneDeScene({ nom: 'Hache', attrs: rien }) }), 300),
      piece('ongletsDeScene', 'ongletsDeScene(valeurs)', p.ongletsDeScene(valeurs)),
      piece('modesDeScene', 'modesDeScene(valeurs)', p.modesDeScene(valeurs)),
      piece('basculeDeScene', 'basculeDeScene({ nom, valeur, allumee })', p.basculeDeScene({ nom: 'Retenir ses coups', valeur: '41 %', allumee: false, attrs: rien }) + p.basculeDeScene({ nom: 'Feinter', allumee: true, attrs: rien }), 340),
      piece('corpsDeScene', 'corpsDeScene({ figure, lieux })', p.corpsDeScene({ nom: 'Localisation', figure: d.figurine?.('greta', true) ?? '', lieux: [{ localisation: 'tete', nom: 'Tête', valeur: '31 %', tenue: true, attrs: rien }, { localisation: 'corps', nom: 'Corps', valeur: '51 %', tenue: false, attrs: rien }, { localisation: 'brasD', nom: 'Bras droit', valeur: '31 %', tenue: false, attrs: rien }, { localisation: 'brasG', nom: 'Bras gauche', valeur: '31 %', tenue: false, attrs: rien }, { localisation: 'jambeD', nom: 'Jambe droite', valeur: '31 %', tenue: false, attrs: rien }, { localisation: 'jambeG', nom: 'Jambe gauche', valeur: '31 %', tenue: false, attrs: rien }] }), 480),
      piece('cocheDeScene', 'cocheDeScene(true), cocheDeScene(false)', p.cocheDeScene(true) + p.cocheDeScene(false)),
      piece('tuileDeScene', 'tuileDeScene({ nom, precision, scores })', p.tuileDeScene({ nom: 'Spadassin', precision: 'Combattant', scores: chiffres, attrs: rien, tenue: true }), 380),
      piece('tuileDeScene', 'tuileDeScene({ nom, prix, mention })', p.tuileDeScene({ nom: 'Mercenaire', prix: '3 CO', mention: 'par semaine', attrs: rien, tenue: false }), 300),
      piece('reglageDeScene', 'reglageDeScene({ nom, precision, reglage })', p.reglageDeScene({ nom: 'Difficulté', precision: 'Celle du livre', reglage: p.modesDeScene([{ nom: 'Normale', attrs: rien, tenue: true }, { nom: 'Dure', attrs: rien, tenue: false }]) }), 340),
      piece('curseurDeScene', 'curseurDeScene({ nom, valeur, min, max, pas, texte })', p.curseurDeScene({ nom: 'Musique', valeur: 60, min: 0, max: 100, pas: 5, texte: '60 %', attrs: rien, ferme: false }), 300),
      piece('rechercheDeScene', 'rechercheDeScene({ nom, valeur, touche })', p.rechercheDeScene({ nom: 'Chercher un objet', valeur: '', touche: 'F', attrs: rien }), 300),
      piece('sauvegardeDeScene', 'sauvegardeDeScene({ nom, faits, image })', p.sauvegardeDeScene({ nom: 'Bögenhafen', faits: ['Jour 12', 'Quatre héros'], image: null, attrs: rien, tenue: false }), 340),
    ] },
    { titre: 'Ce qui se lit', cartes: [
      piece('panneauDeScene', 'panneauDeScene({ titre, sousTitre, corps, pied }, d)', p.panneauDeScene({ titre: 'Le Coq et le Taureau', sousTitre: 'Auberge', corps: '<p>Le feu fume, la bière est tiède.</p>', pied: p.appelDeScene(partir) }, d), 360),
      piece('panneauDeScene', 'panneauDeScene({ regardee, corps }, d)', p.panneauDeScene({ regardee: { dessin: 'objet/epee', nom: 'Épée', sous: 'Armes de mêlée · Base' }, corps: p.chosesLuesDeScene([{ dessin: 'objet/sac', nom: 'Enc', valeur: '1' }], d) }, d), 360),
      piece('regardeeDeScene', 'regardeeDeScene({ dessin, nom, sous, chiffre }, d)', p.regardeeDeScene({ dessin: 'objet/marteau', nom: 'Métier', sous: 'Imprimerie · Pamphlétaire', chiffre: '36' }, d), 360),
      piece('chosesLuesDeScene', 'chosesLuesDeScene([{ dessin, nom, valeur }], d)', p.chosesLuesDeScene([{ dessin: 'objet/sac', nom: 'Enc', valeur: '1' }, { dessin: 'objet/lance', nom: 'Allonge', valeur: 'Moyenne' }, { dessin: 'navigation/des', nom: 'Tests', valeur: 'Tous ceux de Calme' }], d), 360),
      piece('mesuresDUneChose', 'mesuresDUneChose([{ icone, nom, valeur, mal }], d)', p.mesuresDUneChose([{ icone: 'journal/degats', nom: 'Dégâts', valeur: 'Bonus de Force +4' }, { icone: 'objet/sac', nom: 'Encombrement', valeur: '1' }, { icone: 'interface/attention', nom: 'Dangereuse', mal: true }], d), 340),
      piece('attenteDeScene', 'attenteDeScene({ titre, jour, nouvelles }, d)', p.attenteDeScene({ titre: 'La semaine passe', jour: 'Marktag', nouvelles: [{ nom: 'Les Reiklander recrutent.' }] }, d), 360),
      piece('chosesDeScene', 'chosesDeScene([{ dessin, nom, valeur, mot, pale }], d)', p.chosesDeScene([{ dessin: 'objet/marteau', nom: 'Force', valeur: '41', mot: '+5' }, { dessin: 'navigation/compendium', nom: 'Langue (Bretonnien)', valeur: '35' }, { dessin: 'objet/arme', nom: 'Dague', valeur: '×2' }, { nom: 'Libre', pale: true }], d), 520),
      piece('chosesDeScene', 'chosesDeScene([{ dessin, nom, mot, tenue, vu, fermee }], d, { choisir: true })', p.chosesDeScene([{ dessin: 'objet/arme', nom: 'Dague', attrs: rien, tenue: true }, { dessin: 'objet/bouclier', nom: 'Bouclier', mot: '2 CO', attrs: rien, vu: true }, { dessin: 'objet/arbalete', nom: 'Arbalète', attrs: rien, fermee: 'Aucun carreau.' }], d, { choisir: true }), 620),
      piece('chosesDeScene', 'chosesDeScene([{ dessin, nom, prix, sous, cher, coche }], d, { choisir: true })', p.chosesDeScene([{ dessin: 'objet/bouclier', nom: 'Bouclier', prix: p.prixDeScene({ prix }, d), coche: true, sous: p.lieuDeScene({ signe: p.peinture('repos/campement', d), nom: 'Votre camp' }), attrs: rien, vu: true }, { dessin: 'objet/arbalete', nom: 'Arbalète', prix: p.prixDeScene({ prix }, d), cher: true, sous: p.visagesDeScene(['greta', 'greta'], d), attrs: rien }], d, { choisir: true }), 460),
      piece('chosesDeScene', 'chosesDeScene([{ dessin, nom, valeur }], d, { choisir: true, chemin: true })', p.chosesDeScene([{ dessin: 'objet/bouclier', nom: 'Endurance', valeur: '100 PX', attrs: rien, vu: true }, { dessin: 'objet/arme', nom: 'Corps à corps (Base)', valeur: '150 PX', attrs: rien, pale: true }], d, { choisir: true, chemin: true }), 460),
      piece('chosesDeScene', 'chosesDeScene([{ dessin, nom }], d, { choisir: true, ou: true })', p.chosesDeScene([{ dessin: 'objet/arme', nom: 'Dague', attrs: rien }, { dessin: 'objet/bouclier', nom: 'Bouclier', attrs: rien }], d, { choisir: true, ou: true }), 420),
      piece('chosesDeScene', 'chosesDeScene([{ dessin, nom, valeur, dose }], d, { choisir: true })', p.chosesDeScene([{ dessin: 'objet/marteau', nom: 'Force', valeur: '12', attrs: rien, dose: { pris: 8, crans: 14, moins: rien, plus: rien } }, { dessin: 'objet/main', nom: 'Dextérité', valeur: '4', attrs: rien, dose: { pris: 0, crans: 14, moins: null, plus: rien } }], d, { choisir: true }), 420),
      piece('etapesDeScene', 'etapesDeScene([{ nom, dessin, faite, tenue }], d)', p.etapesDeScene([{ nom: 'Race', dessin: 'scenario/village', attrs: rien, faite: true, tenue: false }, { nom: 'Carrière', dessin: 'objet/etendard', attrs: rien, faite: false, tenue: true }, { nom: 'Signe', dessin: 'interface/etoile', faite: false, tenue: false }], d), 620),
      piece('pucesDeScene', 'pucesDeScene([{ nom, valeur, tenue, mal, pale }])', p.pucesDeScene([{ nom: 'Perception', valeur: '41' }, { nom: 'Pisteur', attrs: rien, tenue: true }, { nom: 'Blessé', mal: true }, { nom: 'Vide', pale: true }])),
      piece('faitsDeScene', 'faitsDeScene([{ libelle, valeur }])', p.faitsDeScene([{ libelle: 'Race', valeur: 'Humaine' }, { libelle: 'Carrière', valeur: 'Agitatrice' }]), 300),
      piece('listeDeScene', 'listeDeScene({ titre, lignes }, d)', p.listeDeScene({ titre: 'Ce qu’on y trouve', lignes: [{ icone: 'objet/arme', nom: 'Hallebarde', valeur: '2 CO' }, { icone: 'ressource/bourse', nom: 'Une bourse', precieux: true }] }, d), 320),
      piece('scoresDeScene', 'scoresDeScene(scores, 3)', p.scoresDeScene(chiffres, 3), 260),
      piece('chiffreDeScene', "chiffreDeScene({ valeur, nom, ecart, ton: 'mieux' })", p.chiffreDeScene({ valeur: '4', nom: 'Dégâts', ecart: '+1', ton: 'mieux' })),
      piece('pxDeScene', 'pxDeScene(120)', `<h3>Greta${p.pxDeScene(120)}</h3>`),
      piece('pxEnScene', 'pxEnScene(150)', p.pxEnScene(150)),
      piece('casesDeScene', 'casesDeScene(4, 12)', p.casesDeScene(4, 12), 320),
      piece('chevronsDuRangDeScene', "chevronsDuRangDeScene(2), chevronsDuRangDeScene(3, 'venir'), chevronsDuRangDeScene(3, 'prendre')", p.chevronsDuRangDeScene(2) + p.chevronsDuRangDeScene(3, 'venir') + p.chevronsDuRangDeScene(3, 'prendre')),
      piece('uneCaseDeScene', 'uneCaseDeScene(true)', p.uneCaseDeScene(true)),
      piece('prixDeScene', 'prixDeScene({ prix, reserve }, d)', p.prixDeScene({ prix, reserve: [{ icone: 'objet/arme', nom: 'De la réserve', n: 1 }] }, d)),
      piece('lieuDeScene', 'lieuDeScene({ signe, nom, ferme })', p.lieuDeScene({ signe: p.peinture('repos/campement', d), nom: 'Votre camp' }) + p.lieuDeScene({ signe: p.peinture('outil-de-carte/epingle', d), nom: 'La Fosse', ferme: true })),
      piece('comptesDeScene', 'comptesDeScene([{ nom, montant, signe, ton }])', p.comptesDeScene([{ nom: 'Solde', montant: prix, signe: '−', ton: 'depense' }, { nom: 'Reste', montant: reste, ton: 'reste' }]), 320),
      piece('bourseDeScene', 'bourseDeScene({ argent, manque }, d)', p.bourseDeScene({ argent: reste }, d)),
      piece('bourseDeScene', 'bourseDeScene({ argent, manque: true }, d)', p.bourseDeScene({ argent: { gold: 0, silver: 2, brass: 0 }, manque: true }, d)),
      piece('gainsDeScene', 'gainsDeScene(gains, d)', p.gainsDeScene([{ id: 'argent', nom: 'Argent', icone: 'ressource/bourse', precieux: false, argent: prix }, { id: 'arme', nom: 'Dagues', icone: 'objet/arme', precieux: true, nombre: 2 }], d), 340),
      piece('vieDeScene', 'vieDeScene([9, 12])', p.vieDeScene([9, 12]), 220),
      piece('vieDeScene', 'vieDeScene([3, 12])', p.vieDeScene([3, 12]), 220),
      piece('mesureDeScene', 'mesureDeScene({ nom, valeur, barre })', p.mesureDeScene({ nom: 'Fatigue', valeur: '2 / 5', barre: p.jaugeDeScene(2, 5) }), 260),
      piece('jaugeDeScene', 'jaugeDeScene(2, 5)', p.jaugeDeScene(2, 5), 220),
      piece('blessuresDeScene', 'blessuresDeScene([9, 12])', p.blessuresDeScene([9, 12]), 260),
      piece('chargeDeScene', 'chargeDeScene({ porte, limite, cout })', p.chargeDeScene({ porte: 9, limite: 7, cout: 'Mouvement −1', bulle: '' }), 260),
    ] },
    { titre: 'Qui s’y montre', cartes: [
      piece('membreDeScene', 'membreDeScene({ id, nom, dits, mesure, tenu }, d)', p.membreDeScene({ id: 'greta', rang: 'chef', nom: 'Greta Hartmann', dits: ['Agitatrice'], mesure: p.blessuresDeScene([9, 12]), attrs: rien, tenu: true }, d), 320),
      piece('rondDeScene', "rondDeScene(id, 'lieutenant', d)", p.rondDeScene('greta', 'lieutenant', d)),
      piece('visagesDeScene', 'visagesDeScene(ids, d)', p.visagesDeScene(['greta', 'greta'], d)),
      piece('insigneDeScene', "insigneDeScene('chef', d)", p.insigneDeScene('chef', d)),
      piece('chevronsDeScene', 'chevronsDeScene(id, d)', p.chevronsDeScene('greta', { ...d, chevrons: () => 2 })),
      piece('placesDeLieutenantDeScene', 'placesDeLieutenantDeScene({ tenues, max }, d)', p.placesDeLieutenantDeScene({ tenues: 1, max: 2 }, d)),
    ] },
  ].map((g) => sectionDeLaPlanche({ titre: g.titre, groupes: [{ cartes: g.cartes }] })).join('');
};

/** La teinte de chaque visuel, de chaque projectile et de chaque traînée sur la planche, celle d'un rendu qui le porte
 *  (`rendus.json`) ou du Domaine qui le joue (`domains.json`). */
const TEINTES: Record<NomDeVisuel | NomDeProjectile | NomDeTrainee, string> = {
  'eclair-de-bouche': '#ffb050', canalisation: '#9b7bff', etincelles: '#d8d8e0', poussiere: '#c8b48a', explosion: '#ff8030', 'eclat-magique': '#9b7bff',
  halo: '#ffe08a', nuage: '#a6d03a', onde: '#e8e8ff', 'nappe-de-flammes': '#ff6a20', entaille: '#d8d8e0', perforation: '#c8b48a', sillage: '#d8d8e0', choc: '#c8a080',
  ...TEINTES_DES_VENTS, 'poing-de-la-waaagh': '#3f8a1e',
  bourbier: '#6b8e23', 'crocs-du-sol': '#c0392b', dechirure: '#c02060', fureur: '#c0392b', harangue: '#e8c45a', effroi: '#8a70c0', deroute: '#c060c0',
  griffures: '#b04030', machoires: '#a8281e', balayage: '#7f9a4a', encorne: '#d8c8a0', fouet: '#8a4a9a', claquement: '#d0607a', givre: '#a8dcff',
  petrification: '#b0aca0', secousse: '#9c8462', regain: '#6fce8e', dissipation: '#9b7bff',
  'tresse-des-vents': '#b8f5eb', 'mains-spectrales': '#6fae6f', 'yeux-dans-la-brume': '#4a4658', 'lame-d-eau': '#3fa0bf', 'vortex-noir': '#5a1a6a',
  'poussiere-de-course': '#c8b48a', 'elan-de-charge': '#d08a3a', glissade: '#9c8462',
  fleche: '#c8b48a', carreau: '#a89070', balle: '#ffb050', boulet: '#ffa040', pierre: '#a0a0a0', 'objet-lance': '#c0c0c8', 'trait-magique': '#9b7bff',
  'jet-de-flammes': '#ff6a20', 'jet-de-souffle': '#6fbf3f', eclair: '#5fb8ff', rayon: '#fff6d0',
};
/** La scène d'un effet de la planche, qui le rejoue en boucle (`jouerLesEffets`) ; `secoue` l'ébranle à chaque fois. */
const effet = (genre: 'visuel' | 'projectile' | 'trainee' | 'geste', nom: string, largeur: number, secoue = false): string =>
  `<div class="scene-d-effet" data-effet="${genre}" data-nom="${nom}"${secoue ? ' data-secoue' : ''} style="position:relative;width:${largeur}px;height:170px"></div>`;

/** Les sons de démonstration de la planche, recopiés du registre (`src/data/schemas/sons/defs/`), que le site des pages
 *  dépose sous `sons/` ; chacun joue au clic sur son bouton (`data-son`). */
const SONS: Record<string, Son> = {
  tranche: { id: 'tranche', fichiers: ['tranche-1.ogg', 'tranche-2.ogg'], volume: 1, canal: 'effets' },
  impact: { id: 'impact', fichiers: ['impact-1.ogg', 'impact-2.ogg', 'impact-3.ogg'], volume: 1, canal: 'effets' },
  parade: { id: 'parade', fichiers: ['parade-1.ogg', 'parade-2.ogg'], volume: 1, canal: 'effets' },
  critique: { id: 'critique', fichiers: ['critique.ogg'], volume: 0.8, canal: 'effets' },
  sort: { id: 'sort', fichiers: ['sort.ogg'], volume: 0.8, canal: 'effets' },
  hurlement: { id: 'hurlement', fichiers: ['hurlement-1.ogg', 'hurlement-2.ogg', 'hurlement-3.ogg'], volume: 0.9, canal: 'effets' },
};
/** Les musiques de démonstration, recopiées du même registre ; chacune relaie la précédente au clic (`data-musique`), le silence l'arrête. */
const MUSIQUES: Record<string, Son> = {
  taverne: { id: 'musique-taverne', fichiers: ['musique-taverne.mp3'], volume: 0.45, canal: 'musique' },
  combat: { id: 'musique-combat', fichiers: ['musique-combat.mp3'], volume: 0.5, canal: 'musique' },
};

/** La marque de chaque visuel sur la planche, sous un nom et une teinte de démonstration : ceux d'une entité qui la porte
 *  (`src/data/etats.json`, `psychology.json`, `actions.json`, la Focalisation au violet de l'arcane) ; `flammeche` et `lueur`, visuels de lumière qu'aucun État ne porte, un nom et une teinte de
 *  flamme. */
const MARQUES_DE_LA_PLANCHE: Record<NomDeMarque, MarqueAPeindre> = {
  feu: { texte: 'En flammes', couleur: '#ff7a2a', visuel: 'feu' },
  flammeche: { texte: 'Flammèche', couleur: '#ffd070', visuel: 'flammeche' },
  lueur: { texte: 'Lueur', couleur: '#ffd070', visuel: 'lueur' },
  etoiles: { texte: 'Sonné', couleur: '#e0d060', visuel: 'etoiles' },
  sommeil: { texte: 'Inconscient', couleur: '#6a6a90', visuel: 'sommeil' },
  effroi: { texte: 'Peur', couleur: '#8a70c0', visuel: 'effroi' },
  deroute: { texte: 'Brisé', couleur: '#c060c0', visuel: 'deroute' },
  sursaut: { texte: 'Surpris', couleur: '#e8b830', visuel: 'sursaut' },
  voile: { texte: 'Aveuglé', couleur: '#8a8aa8', visuel: 'voile' },
  bourdonnement: { texte: 'Assourdi', couleur: '#9aa4b0', visuel: 'bourdonnement' },
  liens: { texte: 'Empêtré', couleur: '#7aa050', visuel: 'liens' },
  'souffle-court': { texte: 'Exténué', couleur: '#8a8aa0', visuel: 'souffle-court' },
  saignement: { texte: 'Hémorragique', couleur: '#d02828', visuel: 'saignement' },
  bulles: { texte: 'Empoisonné', couleur: '#5fc05a', visuel: 'bulles' },
  rage: { texte: 'Frénésie', couleur: '#c0301e', visuel: 'rage' },
  mire: { texte: 'Viser', couleur: '#d8c060', visuel: 'mire' },
  garde: { texte: 'Défensive', couleur: '#7090b0', visuel: 'garde' },
  concentration: { texte: 'Focaliser', couleur: '#9b7bff', visuel: 'concentration' },
};
/** Plusieurs États sur une figure, leurs noms l'un au-dessus de l'autre ; À Terre n'a que son nom. */
const ENSEMBLE: MarqueAPeindre[] = [MARQUES_DE_LA_PLANCHE.etoiles, MARQUES_DE_LA_PLANCHE.saignement, MARQUES_DE_LA_PLANCHE.bulles, { texte: 'À Terre', couleur: '#b08a5a', visuel: null }];
/** Le pied et la tête de la figure d'une scène de marque, dans son repère. */
const FIGURE_DE_LA_SCENE = { pied: [75, 182] as const, tete: [75, 120] as const };
/** La figure d'une scène de marque, son pied et sa tête en `FIGURE_DE_LA_SCENE` : une silhouette d'encre, sa tête à
 *  hauteur de celle d'un pion. */
const CORPS = `<ellipse cx="3" cy="2" rx="22" ry="8" fill="#000" opacity=".3"/><path d="M-8 0L-6-26-12-28-13-50-6-54H6L13-50 12-28 6-26 8 0H2L0-22-2 0Z" fill="#6a5038" stroke="#1b120a" stroke-width="1.4"/><circle cy="-62" r="9" fill="#d8b090" stroke="#1b120a" stroke-width="1.4"/><circle cx="4" cy="-63" r="1.3" fill="#1b120a"/>`;
const silhouette = `<svg width="150" height="200" viewBox="-75 -182 150 200" style="position:absolute;left:0;top:0">${CORPS}</svg>`;
/** La scène d'une marque de la planche, que `jouerLesEffets` pose en boucle sur sa figure. */
const sceneDeMarque = (cle: string) => `<div class="scene-de-marque" data-marques="${cle}" style="position:relative;width:150px;height:200px">${silhouette}</div>`;


const nomsDe = <T extends string>(table: Readonly<Record<T, unknown>>): T[] => Object.keys(table) as T[];

const effets = (): string => sectionDeLaPlanche({ titre: 'Effets', attrs: 'data-primitive="calqueDEffets"', groupes: [
  { titre: 'Visuels', cartes: nomsDe(VISUELS).map((n) => piece('VISUELS', `VISUELS['${n}']`, effet('visuel', n, 130))) },
  { titre: 'Projectiles', cartes: nomsDe(PROJECTILES).map((n) => piece('PROJECTILES', `PROJECTILES['${n}']`, effet('projectile', n, 250))) },
  { titre: 'Traînées', cartes: nomsDe(TRAINEES).map((n) => piece('TRAINEES', `TRAINEES['${n}']`, effet('trainee', n, 250))) },
  { titre: 'Vignettes et secousses', cartes: [
    piece('vignetteDuGeste', "vignetteDuGeste(x, pied, 'Frénésie', { couleur })", effet('geste', 'Frénésie', 180)),
    piece('secouer', "secouer(el, 7) sous VISUELS['entaille']", effet('visuel', 'entaille', 130, true)),
  ] },
] });

const sons = (): string => sectionDeLaPlanche({ titre: 'Sons', groupes: [
  { titre: 'Effets', cartes: Object.keys(SONS).map((n) => piece('lecteurDeSons', `lecteurDeSons(gain).jouer(SONS['${n}'])`, p.outilDeScene({ nom: n, attrs: `data-son="${n}"` }))) },
  { titre: 'Musiques', cartes: [...Object.keys(MUSIQUES), 'silence'].map((n) => piece('lecteurDeMusique', `lecteurDeMusique(gain).jouer(${n in MUSIQUES ? `MUSIQUES['${n}']` : 'null'})`, p.outilDeScene({ nom: n, attrs: `data-musique="${n}"` }))) },
  { titre: 'Variantes', cartes: [piece('varianteDuSon', "varianteDuSon(SONS['impact']), quatre fois", `<p>${[1, 2, 3, 4].map(() => varianteDuSon(SONS.impact)).join(' · ')}</p>`)] },
] });

const marquesDesEtats = (): string => sectionDeLaPlanche({ titre: 'Marques des États', groupes: [{ cartes: [
  ...nomsDe(MARQUES).map((n) => piece('poserLesMarques', `MARQUES['${n}']`, sceneDeMarque(n))),
  piece('poserLesMarques', 'poserLesMarques(pion, [Sonné, Hémorragique, Empoisonné, À Terre], …)', sceneDeMarque('ensemble')),
] }] });

/** La planche entière, aux dessins `d` de l'hôte. */
export const planche = (d: DessinsDeLHote): string => plancheDeScene({
  titre: 'La planche du kit', dit: 'Les pièces d’un écran, sous l’appel qui les pose.', outils: chercherSurLaPlanche('Chercher une pièce', 'Aucune pièce ne porte ces mots.'),
  corps: pieces(d) + effets() + sons() + marquesDesEtats(),
});

/** Le dessin d'une scène d'effet de la planche, à l'échelle `k`, de graine `graine`. */
function dessinDeLaScene(el: HTMLElement, k: number, graine: number): Dessin {
  const nom = el.dataset.nom!;
  const l = el.clientWidth;
  if (el.dataset.effet === 'visuel') {
    const dessin: Dessin = VISUELS[nom as NomDeVisuel](l / 2, 140, { couleur: TEINTES[nom as NomDeVisuel], echelle: k, graine, sens: 1 });
    return { dureeMs: dessin.dureeMs, peindre: (ctx, ms) => { dessin.derriere?.(ctx, ms); dessin.peindre(ctx, ms); } };
  }
  if (el.dataset.effet === 'geste') return vignetteDuGeste(l / 2, 140, nom, { couleur: TEINTES.fureur, echelle: k * 0.8, graine });
  if (el.dataset.effet === 'trainee') return TRAINEES[nom as NomDeTrainee]([[24, 150], [l * 0.45, 128], [l - 28, 146]], { couleur: TEINTES[nom as NomDeTrainee], echelle: k * 0.8, graine, dureeMs: 450 });
  return PROJECTILES[nom as NomDeProjectile]([24, 150], [l - 24, 150], { couleur: TEINTES[nom as NomDeProjectile], echelle: k * 0.8, graine, dureeMs: 700, cloche: 26 });
}

/** Rejoue en boucle chaque effet de la planche posée dans `racine`, chacun sur son calque, et pose chaque marque d'État
 *  sur sa figure. */
export function jouerLesEffets(racine: HTMLElement): void {
  const k = 1.2;
  const finesse = densiteDeLEcran(window.devicePixelRatio);
  for (const el of racine.querySelectorAll<HTMLElement>('.scene-d-effet')) {
    const calque = calqueDEffets(el, { x: 0, y: 0, largeur: el.clientWidth, hauteur: el.clientHeight }, finesse);
    let graine = 1;
    const rejouer = () => {
      const dessin = dessinDeLaScene(el, k, graine++);
      calque.poser(dessin);
      if (el.dataset.secoue !== undefined) setTimeout(() => secouer(el, 7), 80);
      setTimeout(rejouer, dessin.dureeMs + 700);
    };
    rejouer();
  }
  racine.querySelectorAll<HTMLElement>('.scene-de-marque').forEach((el, i) => {
    const cle = el.dataset.marques!;
    poserLesMarques(el, cle === 'ensemble' ? ENSEMBLE : [MARQUES_DE_LA_PLANCHE[cle as NomDeMarque]], { ...FIGURE_DE_LA_SCENE, graine: i + 1, finesse });
  });
}

/** Monte la planche dans `racine`, aux dessins `d` de l'hôte : sa recherche, ses effets rejoués, ses survols et ses sons au clic. */
export function monterLaPlanche(racine: HTMLElement, d: DessinsDeLHote): void {
  racine.innerHTML = planche(d);
  brancherLaRecherche(racine);
  jouerLesEffets(racine);
  installerLesSurvols();
  const lecteur = lecteurDeSons((son) => son.volume);
  const musique = lecteurDeMusique((son) => son.volume);
  racine.addEventListener('click', (ev) => {
    const { son, musique: air } = (ev.target as Element).closest<HTMLElement>('[data-son], [data-musique]')?.dataset ?? {};
    if (son) lecteur.jouer(SONS[son]);
    if (air) musique.jouer(air in MUSIQUES ? { cle: air, pistes: [MUSIQUES[air]] } : null);
  });
}
