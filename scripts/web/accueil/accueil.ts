/**
 * L'accueil du site des pages web du dépôt (`construire-le-site.mjs`) : un cadre du kit par page, qui y mène. #5804
 */
import { cadre, plaque, poserLesTextures } from '../../../hotes/kit/kit.ts';
import { glose } from '../../../hotes/kit/textes.ts';

/** Une page du site : son dossier, sous lequel elle se publie, le script qui la construit sous `dist/<dossier>/` (chemin
 *  relatif au dépôt ; absent : le script de la page dont le dossier contient le sien), son titre et sa ligne d'accueil. */
export interface PageDuSite { readonly dossier: string; readonly construire?: string; readonly titre: string; readonly glose: string }

/** Les pages du site, dans l'ordre de l'accueil : chaque projet qui construit une page, puis le guide des règles, la planche
 *  du kit, la galerie des pions, le studio d'animation, sa cinématique et les plateaux de combat des projets. */
export const PAGES: readonly PageDuSite[] = [
  { dossier: 'malepierre', construire: 'projets/malepierre/construire.mjs', titre: 'Malepierre', glose: 'Huit bandes se disputent la cité en ruines : choisissez la vôtre, recrutez, et prenez-la quartier par quartier.' },
  { dossier: 'lustrie/skeggi', titre: 'Lustrie', glose: 'Montez votre compagnie à Skeggi, équipez-la, et partez en expédition dans la jungle jusqu’à Pahuax.' },
  { dossier: 'lustrie', construire: 'projets/lustrie/construire.mjs', titre: 'Lustrie, la colonie', glose: 'Fondez une colonie, explorez les cités de la jungle et commercez avec les cinq ports de la côte.' },
  { dossier: 'roguelite', construire: 'projets/roguelite/construire.mjs', titre: 'Grisefosse', glose: 'Le hameau de Grisefosse : engagez une compagnie, explorez les ruines, rentrez soigner et équiper vos héros.' },
  { dossier: 'jeu-de-role', construire: 'projets/jeu-de-role/construire.mjs', titre: 'Le jeu de rôle', glose: 'Quatre aventuriers, quatre campagnes : l’auberge de La Diligence, l’Arène, la barge du sel et la mer aux loups.' },
  { dossier: 'chroniques', construire: 'projets/chroniques/construire.mjs', titre: 'Chroniques du Reikland', glose: 'La carte illustrée du Reikland, et le tour de campagne qui s’y joue.' },
  { dossier: 'ubersreik', construire: 'projets/ubersreik/construire.mjs', titre: 'Ubersreik', glose: 'La ville d’Ubersreik, ses quartiers et ses puissances : le Guet, les gangs et les cultes s’y disputent la rue.' },
  { dossier: 'atelier-pnj', construire: 'projets/atelier-pnj/construire.mjs', titre: 'Atelier des PNJ', glose: 'Créez et éditez vos PNJ, avec la fiche que calculent les règles, puis exportez-les.' },
  { dossier: 'atelier-des-villes', construire: 'projets/atelier-des-villes/construire.mjs', titre: 'Atelier des villes', glose: 'Tracez le bâti d’une ville, maison par maison, puis voyez-le en 3D.' },
  { dossier: 'guide-des-regles', construire: 'scripts/docs/guide/construire.mjs', titre: 'Guide des règles', glose: 'Les règles de Warhammer à la table, en 4e ou en 5e : choisissez vos livres, lisez le système complet qu’ils donnent.' },
  { dossier: 'compendium', construire: 'hotes/pions/compendium/construire.mjs', titre: 'Le Compendium', glose: 'Tout ce que les livres décrivent : carrières, talents, sorts, objets, créatures, et leurs renvois.' },
  { dossier: 'manuel-de-lustrie', construire: 'scripts/docs/manuel/construire.mjs', titre: 'Manuel de Lustrie', glose: 'Le livret du joueur, et la solution complète à la fin.' },
  { dossier: 'kit', construire: 'hotes/kit/construire.mjs', titre: 'Planche du kit', glose: 'Chaque effet de combat du kit, à l’encre et au lavis : coups, sorts, zones, gestes et marques.' },
  { dossier: 'pions', construire: 'hotes/pions/galerie/construire.mjs', titre: 'Galerie des pions', glose: 'Chaque race, carrière et espèce du bestiaire en pion, à sa taille en jeu et au triple.' },
  { dossier: 'animation', construire: 'hotes/pions/animation/construire.mjs', titre: 'Studio d’animation', glose: 'Chaque pion du jeu qui marche, parle, se bat ou lève une lanterne : ce que jouent les cinématiques et les dialogues.' },
  { dossier: 'cinematiques', construire: 'hotes/pions/cinematiques/construire.mjs', titre: 'Le sauvetage du roi nain', glose: 'Une cinématique jouée par les pions du jeu : Sigmar, le roi Kurgan et le marteau.' },
  { dossier: 'decors', construire: 'hotes/pions/decors/construire.mjs', titre: 'Galerie des décors', glose: 'Chaque décor, mur, porte et terrain du plateau, dessiné comme en jeu, et ce qui attend encore son dessin.' },
  { dossier: 'pions-avant-apres', construire: 'hotes/pions/avant-apres/construire.mjs', titre: 'Pions et décors, avant et après', glose: 'Chaque pion et chaque décor sur sa case, tels qu’ils étaient avant la refonte et tels qu’ils sont aujourd’hui.' },
  { dossier: 'plateaux', construire: 'hotes/pions/plateaux/construire.mjs', titre: 'Plateaux de combat', glose: 'Chaque plateau de combat des projets 2D, tel que le joue l’hôte 2D.' },
];

/** L'accueil dans `racine` : le titre, puis un cadre par page, dont la plaque ouvre la page. */
export function dessinerLAccueil(racine: HTMLElement): void {
  racine.innerHTML = `<h1 class="titre ecran gothique">Les jeux du Reikland</h1>${glose({ texte: 'Les pages web du dépôt, reconstruites à chaque fusion.' })}`
    + `<div class="pages">${PAGES.map((p) => cadre(`${glose({ texte: p.glose })}${plaque('Ouvrir', `data-page="${p.dossier}/"`, { armee: true, taille: 'appel' })}`, { ruban: p.titre, fond: 'parchemin' })).join('')}</div>`;
  racine.addEventListener('click', (ev) => {
    const page = (ev.target as Element).closest<HTMLElement>('[data-page]')?.dataset.page;
    if (page) location.assign(page);
  });
}

if (import.meta.main) {
  poserLesTextures();
  dessinerLAccueil(document.getElementById('accueil')!);
}
