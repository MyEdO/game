/**
 * LE NÉGOCE EN MAQUETTE (#4411, #7160) : les fabriques de la halle et du port, aux formes que l'hôte donne au commerce
 * (`src/hote/commerce.ts`) : l'offre d'un négociant, un porteur du groupe et ses lots, la page de l'achat en composition, une
 * voie de la vente, les parts des bourses.
 */
import type { Bouton, Curseur, Element, Entite, Jauge, Jeu, Puce } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau } from './compagnie.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import type { Commerce } from './maquette.ts';

/** Le geste qui règle l'axe `axe` du marché. */
export const brouillon = (axe: string, ...valeur: unknown[]): Jeu => ({ type: 'fenetreChoisir', args: ['marcheDeTerre', axe, ...valeur] });

/** Une charge de `porte` Enc sur `max`, l'`ajout` prévu hachuré. */
export const charge = (porte: number, max: number, ajout = 0): Jauge => ({ ...jauge('charge', porte === 0 ? 'Vide' : porte === max ? 'Pleine' : 'Chargée', porte, max), texte: `${max - porte} / ${max} Enc libres`, ajout });

/** L'offre d'un négociant : sa denrée et son dessin, ce qu'il en a, son prix, l'estimation de l'achat, ses gestes ; `surplus`. */
export const offre = (id: string, nom: string, icone: string, negociant: string, dispo: string, prix: string, estimation: string | null, gestes: Bouton[], surplus = false): Entite => ({
  ...entite(`offre/${id}`, nom, [ligne('sous', negociant), ...(surplus ? [puce('marque', 'Surplus', null)] : []), puce('dispo', 'Disponible', dispo), puce('prix', 'Prix de base', prix),
    ...(estimation === null ? [] : [puce('estimation', 'Estimation avant Marchandage', estimation)]), ...gestes]), icone,
});

/** Un porteur du groupe, sa charge et les `lots` qu'il tient. */
export const porteur = (id: string, nom: string, icone: string, porte: number, max: number, lots: Entite[] = [], { sous = 'Porteur du groupe', ajout = 0, mesures = [] as Element[] } = {}): Entite =>
  ({ ...entite(`porteur/${id}`, nom, [ligne('sous', sous), ...mesures, charge(porte, max, ajout), ...lots]), icone });

/** Un porteur à choisir pour l'achat, sa charge ; `pris`, le retenu. */
export const cargaison = (id: string, nom: string, dessin: string, porte: number, max: number, ajout = 0, pris = false): Bouton => ({ ...bouton(`porteur/${id}`, nom, brouillon('porteur', id), pris), dessin, jauge: charge(porte, max, ajout) });

/** Un curseur de `valeur` entre ses bornes ; `texte`, sa valeur et son unité ; `aide`, ce que son libellé tait. */
export const curseur = (id: string, libelle: string, valeur: number, min: number, max: number, { texte, aide, pas = 1 }: { texte?: string; aide?: string; pas?: number } = {}): Curseur =>
  ({ type: 'curseur', id, ton: 'neutre', libelle, valeur, min, max, pas, verbe: 'fenetreChoisir', arguments: ['marcheDeTerre', id], refus: null, ...(texte ? { texte } : {}), ...(aide ? { aide } : {}) });

/** Les parts des bourses du groupe et leur total : le héros, son nom, sa part, son avoir ; `regle`, celui dont la part se règle. */
export const parts = (qui: [id: string, nom: string, part: string, avoir: string][], total: string, regle?: string): Element[] => [
  ...qui.map(([id, nom, part, avoir]) => (id === regle ? curseur(`part/${id}`, nom, 1, 0, 2, { texte: part, aide: avoir }) : puce(`part/${id}`, nom, part, avoir))), puce('part/total', 'Total', total)];

/** Une voie de la vente d'un lot, ou un travail du chantier : son dessin, son Test, ce qu'elle fait, son prix ; `presse`, la prise. */
export const voie = (id: string, nom: string, dessin: string, exige: string, detail: string, prix?: string, presse = false): Bouton =>
  ({ ...bouton(id, nom, brouillon(id), presse), dessin, exige, detail, ...(prix ? { prix } : {}) });

/** La page de l'achat en composition : ses porteurs, sa quantité (sa valeur, ses bornes, son aide), son compte, ses parts, sa conclusion. */
export const achat = (nom: string, sous: string, o: { porteurs: Bouton[]; quantite: [valeur: number, min: number, max: number, aide?: string]; compte: Puce[]; parts: Element[]; refus?: string | null }): Entite => {
  const [valeur, min, max, aide] = o.quantite;
  return entite('page', nom, [
    ligne('titre', 'Le chargement'), ligne('sous', sous), ligne('note', 'Le Marchandage se joue à la conclusion, contre le négociant.'),
    choix('porteur', 'Porteur', o.porteurs), curseur('encombrement', 'Enc à acheter', valeur, min, max, { texte: `${valeur} Enc`, aide }), ...o.compte, ...o.parts,
    bouton('conclure', 'Conclure l’achat', brouillon('acheter', true), false, o.refus ?? null),
  ]);
};

/** Un commerce sur son décor : ses zones, la sortie que dit `retour`. */
export const commerce = (nom: string, decor: Commerce['decor'], zones: Partial<Commerce['zones']>, retour: string, tenue: Commerce['tenue'] = {}): Commerce => ({
  nom, gabarit: 'lieu-et-voyage', decor, kit: 'commerce', tenue,
  zones: { 'exploration.lieu': [], 'commerce.services': [], 'commerce.rumeur': [], 'commerce.main': [], 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [], 'fenetre.reglages': [], 'groupe.heros': groupeAuBandeau(), 'fenetre.gestes': [bouton('fenetreFermer', retour, { type: 'fenetreFermer', args: ['marcheDeTerre'] })], ...zones },
});

/** Un départ d'une escale : sa voie et sa longueur, un moyen par bouton (son dessin, sa durée, son nom), la `place` vendue. */
export const depart = (id: string, nom: string, sous: string, moyens: [icone: string, duree: string, nom: string][], place?: string): Entite => entite(`depart/${id}`, nom, [
  ligne('sous', sous), ...(place ? [ligne('place', place)] : []), ...moyens.map(([icone, prix, libelle], k) => ({ ...bouton(`moyen/${k}`, libelle, { type: 'partirVers', args: [id, k] }), icone, prix }))]);

/** Ce qu'une escale offre à ses bords : sa carte, l'exploration. */
export const gestesDeLEscale: Bouton[] = [{ ...bouton('lieu/carte', 'Ouvrir la carte', { type: 'ouvrirLaCarte', args: [] }), icone: 'interface/rechercher' }, { ...bouton('fenetreFermer', 'Explorer', { type: 'fenetreFermer', args: ['port'] }), icone: 'scenario/voyage' }];
