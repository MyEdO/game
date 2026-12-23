/** Les offres, les lots et le chargement communs au port et au marché terrestre. MyEdO/game#6506 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite } from '../../src/hote/elements';
import { dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { cartouche } from './figures';
import { cadre, esc, plaque } from './kit';
import { glose, ligne, nom } from './textes';

const donnee = (e: Entite, id: string) => {
  const x = e.elements.find((p) => p.id === id);
  return x?.type === 'puce' ? x.valeur ?? '' : '';
};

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
  const choisir = (id: string, texte: string, actif: boolean, icone: string, prix = '') =>
    plaque(esc(texte), `data-negoce="${esc(id)}" aria-pressed="${actif}"`, {
      armee: actif, gauche: true, icone: d.icone(icone), prix: esc(prix),
    });
  const modes = choisir('achat', 'Acheter', !lot, 'marchand/panier', valeur('marche/stock'))
    + (lots.length ? choisir('vente', 'Vendre', !!lot, 'interface/balance', valeur('marche/charge')) : '');
  const rail = modes + compte(corps.filter((e) => ['bourse', 'marche/marchandage', 'marche/milieu'].includes(e.id)));
  const vendeurs = offres.map((o) => {
    const achat = o.elements.find((e) => e.id === 'acheter');
    const fiche = cartouche({ icone: d.icone('marchand/ballot'), nom: esc(o.nom),
      sous: esc([donnee(o, 'dispo'), donnee(o, 'prix')].join(' · ')) });
    const lien = achat?.type === 'bouton' ? `<button type="button" class="ouvrir-offre" ${gesteDuBouton(achat)}
      aria-label="Acheter · ${esc(o.nom)}" aria-pressed="${o === offre}"${achat.refus ? ' disabled' : ''}>${fiche}</button>` : fiche;
    return cadre(lien, { fond: 'bois', classe: 'etal' });
  }).join('');
  const fret = lot ? lots.map((l) => choisir(l.id, [l.nom, donnee(l, 'quantite')].join(' · '),
    l === lot, 'marchand/ballot', donnee(l, 'estimation'))).join('') : '';
  const porteurs = corps.filter((e) => e.id.startsWith('marche/porteur/'));
  const cale = porteurs.length || fret ? cadre(cartouche({ nom: 'Transport', sous: 'Porteurs du groupe',
    icone: d.icone('voyage/charrette') }) + compte(porteurs) + fret, { fond: 'bois', classe: 'cale' }) : '';
  const vide = corps.filter((e) => e.id === 'marche/vide');
  const centre = lot ? cale : vendeurs + (vide.length ? cadre(compte(vide), { fond: 'bois', classe: 'etal' }) : '') + cale;
  const entete = sujet ? `<div class="objet-du-devis">${nom({ texte: esc(sujet.nom), taille: 'grand' })}
    <span>${esc(donnee(sujet, lot ? 'quantite' : 'dispo'))}</span></div>` : '';
  const secondaires = ['braderie', 'brader', 'deplacer'];
  const detail = entete + (lot ? compte(lot.elements.filter((e) => e.id !== 'quantite' && !secondaires.includes(e.id)))
    + '<details class="autres-gestes"><summary>Brader ou déplacer le lot</summary>'
    + compte(lot.elements.filter((e) => secondaires.includes(e.id))) + '</details>'
    : offre ? compte(offre.elements.filter((e) => !['acheter', 'dispo'].includes(e.id)))
    : glose({ texte: 'Aucun lot à traiter ici.', variante: 'vide' }))
    + (lot ? '' : dessiner(z['fenetre.reglages'])) + dessiner(z['fenetre.gestes']);
  return { titre: 'La halle', sous: lieu, rail, modes, centre, detail, ruban: lot ? 'Le lot' : 'Le chargement' };
}
