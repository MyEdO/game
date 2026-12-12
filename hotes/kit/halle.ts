/** Les offres, les lots et le chargement communs au port et au marché terrestre. MyEdO/game#6506 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import { dessinerLesElements, type DessinsDeLHote } from './elements';
import { esc, plaque } from './kit';
import { glose, ligne, rubrique } from './textes';

const choisir = (id: string, nom: string, actif: boolean) =>
  plaque(esc(nom), `data-negoce="${esc(id)}" aria-pressed="${actif}"`, { armee: actif, taille: 'petite' });

export function halle(z: ZonesDeLEcran, d: DessinsDeLHote, selection: string) {
  const corps = z['fenetre.corps'];
  const valeur = (id: string) => {
    const x = corps.find((e) => e.id === id);
    return x?.type === 'puce' ? x.valeur ?? '' : '';
  };
  const dessiner = (es: Element[]) => dessinerLesElements(es, d);
  const compte = (es: Element[]) => es.map((e) => e.type === 'puce'
    ? ligne({ libelle: esc(e.libelle), valeur: esc(e.valeur ?? '') }) : dessiner([e])).join('');
  const catalogue = (prefixe: string) => corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe));
  const offres = catalogue('offre/');
  const lots = catalogue('lot/');
  const compose = offres.find((x) => x.elements.some((e) => e.type === 'bouton' && e.id === 'acheter' && e.presse));
  const lot = lots.find((x) => x.id === selection) ?? (selection === 'vente' ? lots[0] : undefined);
  const offre = lot ? undefined : compose ?? offres[0];
  const sujet = lot ?? offre;
  const lieu = valeur('marche/lieu');
  const rail = choisir('achat', 'Acheter', !lot) + (lots.length ? choisir('vente', 'Vendre', !!lot) : '')
    + compte(corps.filter((e) => ['bourse', 'marche/stock', 'marche/charge', 'marche/marchandage'].includes(e.id)));
  const vendeurs = offres.map((o) => `<section class="negociant">${rubrique({ texte: esc(o.nom) })}${compte(o.elements.filter((e) =>
    ['dispo', 'prix', 'estimation', 'evaluer', 'acheter'].includes(e.id)))}</section>`).join('');
  const fret = lots.map((l) => {
    const q = l.elements.find((e) => e.id === 'quantite');
    return choisir(l.id, l.nom + (q?.type === 'puce' ? ' · ' + q.valeur : ''), l === lot);
  }).join('');
  const porteurs = corps.filter((e) => e.id.startsWith('marche/porteur/'));
  const vide = compte(corps.filter((e) => e.id === 'marche/vide'));
  const centre = vendeurs + vide + rubrique({ texte: 'Porteurs du groupe' }) + compte(porteurs) + fret;
  const aide = !sujet ? glose({ texte: 'Aucun lot à traiter ici.' }) : '';
  const reglages = z['fenetre.reglages'];
  const detail = (sujet ? rubrique({ texte: esc(sujet.nom) }) : '')
    + (lot ? compte(lot.elements) : offre ? compte(offre.elements.filter((e) => e.id !== 'acheter' && e.id !== 'evaluer')) : aide)
    + (!lot ? dessiner(reglages) : '') + dessiner(z['fenetre.gestes']);
  return { titre: 'La halle', sous: lieu, rail, centre, detail, ruban: lot ? 'Le lot' : 'Le chargement' };
}
