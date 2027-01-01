/**
 * L'accueil du site des pages web du dépôt (`construire-le-site.mjs`) : une carte par page, qui y mène. #5804
 */
import { esc } from '../../../hotes/kit/kit.ts';
import { plancheDeScene } from '../../../hotes/kit/plancheDeScene.ts';

/** Une page du site : son dossier, sous lequel elle se publie, le script qui la construit sous `dist/<dossier>/` (chemin
 *  relatif au dépôt), son titre et ce que sa carte en `dit`. */
export interface PageDuSite { readonly dossier: string; readonly construire: string; readonly titre: string; readonly dit: string }

/** Les pages du site, dans l'ordre de l'accueil : chaque projet qui construit une page, puis le guide des règles, la planche
 *  du kit, la galerie des pions, le studio d'animation, sa cinématique et les plateaux de combat des projets. */
export const PAGES: readonly PageDuSite[] = [
  { dossier: 'malepierre', construire: 'projets/malepierre/construire.mjs', titre: 'Malepierre', dit: 'Huit bandes se disputent la cité en ruines : choisissez la vôtre, recrutez, et prenez-la quartier par quartier.' },
  { dossier: 'lustrie', construire: 'projets/lustrie/construire.mjs', titre: 'Lustrie', dit: 'Montez votre compagnie à Skeggi, équipez-la, et partez en expédition dans la jungle, ou fondez votre colonie.' },
  { dossier: 'roguelite', construire: 'projets/roguelite/construire.mjs', titre: 'Grisefosse', dit: 'Le hameau de Grisefosse : engagez une compagnie, explorez les ruines, rentrez soigner et équiper vos héros.' },
  { dossier: 'jeu-de-role', construire: 'projets/jeu-de-role/construire.mjs', titre: 'Le jeu de rôle', dit: 'Quatre aventuriers, et leurs campagnes : l’auberge de La Diligence, l’Arène, la barge du sel, la mer aux loups, et les aventures des recueils.' },
  { dossier: 'chroniques', construire: 'projets/chroniques/construire.mjs', titre: 'Chroniques du Reikland', dit: 'La carte illustrée du Reikland, et le tour de campagne qui s’y joue.' },
  { dossier: 'ubersreik', construire: 'projets/ubersreik/construire.mjs', titre: 'Ubersreik', dit: 'La ville d’Ubersreik, ses quartiers et ses puissances : le Guet, les gangs et les cultes s’y disputent la rue.' },
  { dossier: 'atelier-pnj', construire: 'projets/atelier-pnj/construire.mjs', titre: 'Atelier des PNJ', dit: 'Créez et éditez vos PNJ, avec la fiche que calculent les règles, puis exportez-les.' },
  { dossier: 'atelier-des-villes', construire: 'projets/atelier-des-villes/construire.mjs', titre: 'Atelier des villes', dit: 'Tracez le bâti d’une ville, maison par maison, puis voyez-le en 3D.' },
  { dossier: 'guide-des-regles', construire: 'scripts/docs/guide/construire.mjs', titre: 'Guide des règles', dit: 'Les règles de Warhammer à la table, en 4e ou en 5e : choisissez vos livres, lisez le système complet qu’ils donnent.' },
  { dossier: 'compendium', construire: 'hotes/pions/compendium/construire.mjs', titre: 'Le Compendium', dit: 'Tout ce que les livres décrivent : carrières, talents, sorts, objets, créatures, et leurs renvois.' },
  { dossier: 'manuel-de-lustrie', construire: 'scripts/docs/manuel/construire.mjs', titre: 'Manuel de Lustrie', dit: 'Le livret du joueur, et la solution complète à la fin.' },
  { dossier: 'kit', construire: 'hotes/kit/construire.mjs', titre: 'Planche du kit', dit: 'Chaque effet de combat du kit, à l’encre et au lavis : coups, sorts, zones, gestes et marques.' },
  { dossier: 'pions', construire: 'hotes/pions/galerie/construire.mjs', titre: 'Galerie des pions', dit: 'Chaque race, carrière et espèce du bestiaire en pion, à sa taille en jeu et au triple.' },
  { dossier: 'decors', construire: 'hotes/pions/decors/construire.mjs', titre: 'Galerie des décors', dit: 'Chaque décor, mur, porte et terrain du plateau, dessiné comme en jeu, et ce qui attend encore son dessin.' },
  { dossier: 'animation', construire: 'hotes/pions/animation/construire.mjs', titre: 'Studio d’animation', dit: 'Chaque pion du jeu qui marche, parle, se bat ou lève une lanterne : ce que jouent les cinématiques et les dialogues.' },
  { dossier: 'cinematiques', construire: 'hotes/pions/cinematiques/construire.mjs', titre: 'Le sauvetage du roi nain', dit: 'Une cinématique jouée par les pions du jeu : Sigmar, le roi Kurgan et le marteau.' },
  { dossier: 'plateaux', construire: 'hotes/pions/plateaux/construire.mjs', titre: 'Plateaux de combat', dit: 'Chaque plateau de combat des projets 2D, tel que le joue l’hôte 2D.' },
];

/** L'accueil dans `racine` : le titre, puis une carte par page, qui l'ouvre. */
export function dessinerLAccueil(racine: HTMLElement): void {
  racine.innerHTML = plancheDeScene({
    titre: 'Les jeux du Reikland', dit: 'Les pages web du dépôt, reconstruites à chaque fusion.',
    corps: `<nav class="pages">${PAGES.map((p) => `<a class="gs-carte" href="${esc(p.dossier)}/"><span><b>${esc(p.titre)}</b><small>${esc(p.dit)}</small></span></a>`).join('')}</nav>`,
  });
}

if (import.meta.main) dessinerLAccueil(document.getElementById('accueil')!);
