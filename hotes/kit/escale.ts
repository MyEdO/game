/**
 * L'escale au kit (MyEdO/game#7160, #4411) : le lieu où l'on arrive, port ou relais. Au cartouche son nom, sous lui le récit
 * de l'arrivée ; ce qui s'y tient dans la scène (qui accueille, le navire du groupe) ; à droite la carte, son ouverture et les
 * départs qui s'offrent ; le groupe au socle. Chaînes HTML que dessinent `escale.css`, `commerce.css` et `scene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Element, Entite } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { ditDuHeros, hoteDuLieu } from './commerce';
import { CADRES, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { dessinerLesElements, gesteDuBouton, texteDeLigne, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, esc, ouvrir, picto, plaque, retour } from './kit';
import { auxSeparateurs } from './listes';
import { defile } from './pages';
import { recitDeLaScene } from './scene';
import { nom, rubrique } from './textes';

/** Le gabarit de l'escale. */
export const ESCALE = {
  titre: { icone: 'repos/lit', zone: 'exploration.lieu' },
  cadres: [
    { role: 'hotes', ruban: '', zones: ['escale.services'] },
    { role: 'colonne-droite-basse', ruban: 'Partir', zones: ['escale.departs'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le trajet a laissé, sous les départs quand le lieu en a. */
const RECIT = 'Récit de voyage';

/** La carte de l'escale : son dessin (HTML), le titre de son ruban quand elle en porte un. */
export interface CarteDeLEscale { dessin: string; ruban?: string }

const de = <T extends Element['type']>(es: readonly Element[], type: T) => es.filter((e): e is Extract<Element, { type: T }> => e.type === type);
const ligneDe = (e: Entite, id: string) => de(e.elements, 'ligne').find((l) => l.id === id);

/** Un départ : sa destination, sa voie et sa longueur, la place qu'une voiture y vend ; un bouton par moyen, sa durée. */
function depart(e: Entite, d: DessinsDeLHote): string {
  const place = ligneDe(e, 'place');
  return `<div class="depart"><div class="ou">${nom({ texte: esc(e.nom) })}<span class="rubrique">${auxSeparateurs(ligneDe(e, 'sous')?.texte ?? '')}</span>${place ? `<p>${esc(place.texte)}</p>` : ''}</div>
    <div class="moyens">${de(e.elements, 'bouton').map((b) => plaque('', `${gesteDuBouton(b)} aria-label="${esc(b.libelle)}"`, { prix: esc(b.prix ?? ''), taille: 'petite', fermee: b.refus !== null, titre: esc(b.refus ?? b.libelle), ...(b.icone ? { icone: d.icone(b.icone) } : {}) })).join('')}</div></div>`;
}

/** L'escale sur ses zones `z`, la `carte` que l'hôte dessine ; vide hors d'un lieu où l'on arrive. */
export function escale(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, { avis = '', decor = '', carte }: { avis?: string; decor?: string; carte?: CarteDeLEscale } = {}): string {
  const [lieu] = z['exploration.lieu'] ?? [], services = z['escale.services'] ?? [], departs = z['escale.departs'] ?? [];
  if (!lieu) return '';
  const recit = ligneDe(lieu, 'recit'), ciel = de(lieu.elements, 'puce').find((p) => p.id === 'ciel');
  const gestes = de(z['fenetre.gestes'] ?? [], 'bouton'), sortie = gestes.find((b) => b.id.startsWith('fenetreFermer')), laCarte = gestes.find((b) => b.id === 'lieu/carte');
  // Au-delà de deux, ce qui se tient au lieu se range sur deux colonnes.
  const serre = services.length > 2 ? 'hotes-en-deux' : 'hotes';
  const reste = (z['fenetre.corps'] ?? []);
  return `<div class="commerce escale">${ecran({
    nom: lieu.nom, classe: ESCALE.classe, decor,
    cadres: [
      cartoucheAuTitre({ icone: d.icone(lieu.icone ?? ESCALE.titre.icone), nom: esc(lieu.nom), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"',
        sous: [auxSeparateurs(ligneDe(lieu, 'sous')?.texte ?? ''), ...(ciel ? [`${ciel.icone ? picto(d.icone(ciel.icone), 13, 'var(--creme-2)') : ''} ${esc(ciel.libelle)}`] : [])] }),
      recitDeLaScene({ avis, ...(recit ? { sur: recit.detail ?? '', textes: [texteDeLigne(recit)], lieu: !!recit.detail } : {}) }),
      services.length ? `<div id="scene-du-commerce"${serre === 'hotes' ? '' : ' class="en-deux"'} data-piece="${serre}" ${place(CADRES[serre])}>${defile(services.map((e) => hoteDuLieu(e, d)).join(''), { liste: true })}</div>` : '',
      carte ? cadre(carte.dessin, { fond: 'parchemin', ...(carte.ruban ? { ruban: esc(carte.ruban) } : {}), attrs: `id="carte-du-lieu" data-piece="vignette" ${place(CADRES.vignette)}` }) : '',
      laCarte ? ouvrir(esc(laCarte.libelle), d.icone(laCarte.icone ?? 'interface/rechercher'), `data-piece="ouvrir-1" ${place(CADRES['ouvrir-1'])} ${gesteDuBouton(laCarte)}`) : '',
      departs.length || reste.length ? cadre(colonneAuxPlaces('colonne-droite-basse', { corps: departs.map((e) => depart(e, d)).join('') + (departs.length && reste.length ? rubrique({ texte: RECIT }) : '') + dessinerLesElements(reste, d) }), { fond: 'bois', ruban: esc(departs.length ? ligneDe(lieu, 'departs')?.texte ?? ESCALE.cadres[1].ruban : RECIT), attrs: `id="partir" data-piece="colonne-droite-basse" ${place(CADRES['colonne-droite-basse'])}` }) : '',
      bandeauDesHeros(z['groupe.heros'] ?? [], d, '', (h) => ditDuHeros(lieu, h, d)),
      sortie ? retour(esc(sortie.libelle), d.icone(sortie.icone ?? 'interface/sortir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(sortie)}`) : '',
    ].join(''),
  })}</div>`;
}
