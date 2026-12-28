/**
 * Les sauvegardes (#4411, MyEdO/game#7160) : les zones `sauvegardes.*` de l'hôte (`zonesDesSauvegardes` de
 * `src/hote/sauvegardes.ts`) posées aux rôles du gabarit `sauvegardes` : le cartouche, un feuillet par emplacement,
 * l'avis d'une sauvegarde retirée, la croix. Chaînes HTML que dessine `sauvegardes.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Entite, Ligne } from '../../src/hote/elements';
import type { ZonesDesSauvegardes } from '../../src/hote/sauvegardes';
import { CADRES, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, designe, gesteDuBouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, croix, esc } from './kit';
import { filet, separateur } from './listes';
import { sceau } from './marques';
import { releve, titre } from './textes';

/** Le gabarit des sauvegardes : au cartouche, l'instant de la partie ouverte (la `page` du menu de la partie) ; les
 *  feuillets des emplacements, l'avis, le geste qui ferme. */
export const SAUVEGARDES = {
  titre: { icone: 'fichier/enregistrer', zone: 'partie.menu' },
  cadres: [
    { role: 'emplacements', ruban: '', zones: ['sauvegardes.emplacements'] },
    { role: 'avis', ruban: '', zones: ['sauvegardes.avis'] },
  ],
  socle: [],
  geste: 'sauvegardes.gestes',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même aux sauvegardes. */
const MOTS = { titre: 'Sauvegardes' };

/** Les lignes de l'entité `e`. */
const lignesDe = (e: Entite) => e.elements.filter((x): x is Ligne => x.type === 'ligne');

/** Un instant de jeu (une entité nommée de son lieu) en parts : son lieu, sa date et son heure, puis ce qu'il dit
 *  d'autre, le moment réel d'une sauvegarde (`le`). */
const instant = (i: Entite) => {
  const lignes = lignesDe(i);
  return { lieu: esc(i.nom), quand: lignes.filter((l) => l.id !== 'le').map((l) => esc(l.texte)).join(separateur()), le: lignes.find((l) => l.id === 'le') };
};

/** Le feuillet de l'emplacement `e` : son nom au ruban ; la sauvegarde qu'il porte (sa `page` : le lieu, la date et
 *  l'heure de jeu, le moment réel), ou ce que sa ligne dit vide ; ses boutons, celui que la fenêtre joue à l'Entrée
 *  armé, son feuillet visé. */
function feuillet(e: Entite, d: DessinsDeLHote): string {
  const boutons = e.elements.filter((x): x is Bouton => x.type === 'bouton');
  const porte = e.page && instant(e.page);
  const corps = porte
    ? `${titre({ texte: porte.lieu, cle: `lieu ${porte.lieu}` })}<div class="date rubrique">${porte.quand}</div>
      ${filet({ losange: true })}<div class="reel chiffres">${esc(porte.le?.texte ?? '')}</div>`
    : `<div class="blanc">${filet({ losange: true })}<em>${lignesDe(e).map((l) => esc(l.texte)).join('')}</em>${filet({ losange: true })}</div>`;
  return cadre(`
    ${corps}
    <div class="gestes">${boutons.map((b) => bouton(b, d)).join('')}</div>
  `, { fond: 'parchemin', ruban: esc(e.nom), classe: `feuillet${boutons.some((b) => b.focus) ? ' vise' : ''}${porte ? '' : ' libre'}`, attrs: designe('entite', e.id) });
}

/** Les sauvegardes sur les zones `sauvegardes.*` : le cartouche, sous son titre l'instant de la partie ouverte quand le
 *  menu de la partie le porte ; un feuillet par emplacement (`feuillet`) ; l'avis des sauvegardes retirées, puis ce que
 *  l'hôte dit du dernier geste (`dit`, déjà en HTML : une confirmation, un refus) ; la croix du geste qui ferme. */
export function sauvegardes(z: Partial<ZonesDesSauvegardes & Pick<ZonesDeLEcran, 'partie.menu'>>, d: DessinsDeLHote, dit = ''): string {
  const maintenant = z['partie.menu']?.[0]?.page;
  const avis = z['sauvegardes.avis'] ?? [];
  const fermer = z['sauvegardes.gestes']?.find((b) => b.id === 'fermer');
  const disque = d.icone(SAUVEGARDES.titre.icone);
  const cadres = [
    cartoucheAuTitre({ icone: disque, nom: MOTS.titre, sous: maintenant ? [instant(maintenant).lieu, instant(maintenant).quand].filter(Boolean).join(separateur()) : '', cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
    fermer ? croix(d.icone('interface/fermer'), `data-piece="fermer" ${gesteDuBouton(fermer)}`) : '',
    `<div data-piece="emplacements" ${place(CADRES.emplacements)}>${(z['sauvegardes.emplacements'] ?? []).map((e) => feuillet(e, d)).join('')}</div>`,
    avis.length || dit ? `<div data-piece="avis" ${place(CADRES.avis)}>${sceau(disque)}${avis.length ? `<span class="ombre"${releve('avis')}>${avis.map((l) => esc(l.texte)).join(' ')}</span>` : ''}${dit}</div>` : '',
  ].join('');
  return ecran({ nom: MOTS.titre, cadres });
}
