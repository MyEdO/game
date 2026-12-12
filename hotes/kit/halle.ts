/** Les offres, les lots et le chargement communs au port et au marché terrestre. MyEdO/game#6506 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Element, Entite, Puce } from '../../src/hote/elements';
import { dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { cartouche } from './figures';
import { cadre, esc, plaque } from './kit';
import { glose, ligne, nom } from './textes';

const puceDuLot = (e: Entite, id: string) => e.elements.find((p): p is Puce => p.type === 'puce' && p.id === id);
const donnee = (e: Entite, id: string) => puceDuLot(e, id)?.valeur ?? '';
const porteur = (lot: Entite) => puceDuLot(lot, 'porteur')?.libelle;
type Marche = Pick<ZonesDeLEcran, 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes'>;

function selectionDuMarche(corps: Element[], selection: string) {
  const catalogue = (prefixe: string) => corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe));
  const offres = catalogue('offre/');
  const lots = catalogue('lot/');
  const compose = offres.find((x) => x.elements.some((e) => e.type === 'bouton' && e.id === 'acheter' && e.presse));
  const lot = lots.find((x) => x.id === selection) ?? (selection === 'vente' || selection.startsWith('lot/') ? lots[0] : undefined);
  const offre = lot ? undefined : compose ?? offres[0];
  return { offres, lots, compose, lot, offre };
}

/** Le dernier devis affiché, conservé pendant les jets. */
export function contexteDuMarche(z: Pick<Marche, 'fenetre.corps'>, choix: string) {
  const { lot, compose } = selectionDuMarche(z['fenetre.corps'], choix);
  const sujet = lot ?? compose;
  if (!sujet) return {};
  const devis = puceDuLot(sujet, 'estimation');
  return { lot: sujet.nom, estimation: devis?.valeur ? devis.libelle + ' ' + devis.valeur : undefined };
}

export function halle(z: Marche, d: DessinsDeLHote, selection: string) {
  const corps = z['fenetre.corps'];
  const { offres, lots, lot, offre } = selectionDuMarche(corps, selection);
  const sujet = lot ?? offre;
  const valeur = (id: string) => {
    const x = corps.find((e) => e.id === id);
    return x?.type === 'puce' ? x.valeur ?? '' : '';
  };
  const dessiner = (es: Element[]) => dessinerLesElements(es, d);
  const compte = (es: Element[]) => es.map((e) => e.type === 'puce'
    ? ligne({ libelle: esc(e.libelle), valeur: esc(e.valeur ?? '') }) : dessiner([e])).join('');
  const lieu = valeur('marche/lieu');
  const choisir = (id: string, texte: string, actif: boolean, icone: string, prix = '') =>
    plaque(esc(texte), `data-negoce="${esc(id)}" aria-pressed="${actif}"`, {
      armee: actif, gauche: true, icone: d.icone(icone), prix: esc(prix),
    });
  const modes = choisir('achat', 'Acheter', !lot, 'marchand/panier', valeur('marche/stock'))
    + (lots.length ? choisir('vente', 'Vendre', !!lot, 'interface/balance', valeur('marche/charge')) : '');
  const rail = modes + compte(corps.filter((e) => ['bourse', 'marche/marchandage'].includes(e.id)));
  const vendeurs = offres.map((o) => {
    const achat = o.elements.find((e) => e.id === 'acheter');
    const fiche = cartouche({ icone: d.icone('marchand/ballot'), nom: esc(o.nom),
      sous: esc([donnee(o, 'dispo'), donnee(o, 'prix')].join(' · ')) });
    const lien = achat?.type === 'bouton' ? `<button type="button" class="ouvrir-offre" ${gesteDuBouton(achat)}
      aria-label="Acheter · ${esc(o.nom)}" aria-pressed="${o === offre}"${achat.refus ? ' disabled' : ''}>${fiche}</button>` : fiche;
    return cadre(lien, { fond: 'bois', classe: 'etal' });
  }).join('');
  const fret = lot ? lots.map((l) => choisir(l.id, [l.nom, donnee(l, 'quantite'), porteur(l)].filter(Boolean).join(' · '),
    l === lot, 'marchand/ballot', donnee(l, 'estimation'))).join('') : '';
  const porteurs = corps.filter((e) => e.id.startsWith('marche/porteur/'));
  const cale = porteurs.length || fret ? cadre(cartouche({ nom: 'Transport', sous: 'Porteurs du groupe',
    icone: d.icone('voyage/charrette') }) + compte(porteurs) + fret, { fond: 'bois', classe: 'cale' }) : '';
  const centre = lot ? cale : vendeurs + compte(corps.filter((e) => e.id === 'marche/vide')) + cale;
  const entete = sujet ? `<div class="objet-du-devis">${nom({ texte: esc(sujet.nom), taille: 'grand' })}
    <span>${esc([donnee(sujet, lot ? 'quantite' : 'dispo'), lot && porteur(lot)].filter(Boolean).join(' · '))}</span></div>` : '';
  const voies = (lot: Entite) => {
    const vente = lot.elements.find((e) => e.id === 'vendre');
    const brader = lot.elements.find((e) => e.id === 'brader');
    const deplacer = lot.elements.find((e) => e.id === 'deplacer');
    const prix = donnee(lot, 'braderie');
    return compte(lot.elements.filter((e) => !['porteur', 'quantite', 'braderie', 'brader', 'deplacer'].includes(e.id)))
      + (vente?.type === 'bouton' && vente.refus ? glose({ texte: esc(vente.refus), variante: 'avertissement' }) : '')
      + (brader?.type === 'bouton' ? `<details class="autres-gestes"><summary>${esc(brader.libelle)} · ${esc(brader.refus ?? prix)}</summary>${dessiner([brader])}</details>` : '')
      + (deplacer ? `<div class="transfert-du-lot">${dessiner([deplacer])}</div>` : '');
  };
  const detail = entete + (lot ? voies(lot)
    : offre ? compte(offre.elements.filter((e) => !['acheter', 'dispo'].includes(e.id)))
    : glose({ texte: 'Aucun lot à traiter ici.' }))
    + (lot ? '' : dessiner(z['fenetre.reglages'])) + dessiner(z['fenetre.gestes']);
  return { titre: 'La halle', sous: lieu, rail, modes, centre, detail, ruban: lot ? 'Le lot' : 'Le chargement' };
}
