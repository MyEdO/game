/**
 * L'accueil du site des pages web des projets (`construire-le-site.mjs`) : un cadre du kit par page, qui y mène. #5804
 */
import { cadre, plaque, poserLesTextures } from '../../../hotes/kit/kit.ts';
import { glose } from '../../../hotes/kit/textes.ts';

/** Une page du site : le dossier de son projet sous `projets/`, son titre et sa ligne d'accueil. */
export interface PageDuSite { readonly dossier: string; readonly titre: string; readonly glose: string }

/** Les pages du site, dans l'ordre de l'accueil : chaque projet qui construit une page (`projets/<dossier>/construire.mjs`). */
export const PAGES: readonly PageDuSite[] = [
  { dossier: 'malepierre', titre: 'Malepierre', glose: 'Une bande dans les ruines : recrutez, livrez bataille, rentrez au bourg.' },
  { dossier: 'roguelite', titre: 'Grisefosse', glose: 'Quatre aventuriers rebâtissent un hameau en ruines et partent en expédition, salle après salle.' },
  { dossier: 'chroniques', titre: 'Chroniques du Reikland', glose: 'La carte illustrée du Reikland, et le tour de campagne qui s’y joue.' },
  { dossier: 'atelier-pnj', titre: 'Atelier des PNJ', glose: 'Créez et éditez vos PNJ, avec la fiche que calculent les règles, puis exportez-les.' },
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
