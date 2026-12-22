/** Échoppe de la halle. Les prix, les quantités et les refus sont ceux du marchand en vue.
 * Seul le rayon ou le porteur consulté est local à cette page. MyEdO/game#4411, #6506 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Entite } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES, cadreA, cartoucheAuTitre, ecran, place } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { esc, plaque, retour, rond } from './kit';
import { filet, ligneDeListe, puce } from './listes';
import { glose, ligne, rubrique, titre } from './textes';

const articles = (e: Entite) => e.elements.filter((b): b is Bouton => b.type === 'bouton');

/** Le nom d'un service : le libellé de son réglage, sinon celui de son seul geste. */
const nomDuService = (e: ZonesDeLEcran['fenetre.reglages'][number]): string => e.libelle || (e.type === 'choix' ? e.valeurs[0]?.libelle ?? '' : '');

/** Un exemplaire par clic. Le même objet peut se retirer depuis son porteur ou depuis le lot. */
function article(b: Bouton, d: DessinsDeLHote, sens: 'achat' | 'vente' | 'retrait') {
  const retirer = sens === 'retrait' || (sens === 'vente' && b.presse);
  const action = retirer ? 'Retirer' : 'Ajouter';
  const libelle = esc([action + ' · ' + b.libelle, b.refus ?? b.detail].filter(Boolean).join(' · '));
  return ligneDeListe({
    marque: puce(b.presse ? d.icone('interface/fait') : undefined),
    nom: esc(b.libelle), choisie: b.presse, refus: b.refus, apercu: b.apercu,
    precision: esc(b.refus ?? b.detail ?? ''),
    fin: rond(d.icone(retirer ? 'interface/retirer' : 'interface/ajouter'), libelle,
      gesteDuBouton(b) + ' aria-pressed="' + b.presse + '"', 'petit', { ferme: b.refus !== null }),
  });
}

type Zones = Pick<ZonesDeLEcran, 'fenetre.corps' | 'fenetre.titre' | 'fenetre.etape' | 'fenetre.reglages' | 'fenetre.gestes' | 'groupe.heros'>;

/** L'échoppe sur ses zones `z` : ses rayons et les porteurs au rail, le rayon `choisi`, le compte à la page ; la fenêtre
 *  `jet` qui en décide prend la place du groupe. */
export function echoppe(z: Zones, d: DessinsDeLHote, { choisi = '', avis = '', decor = '', jet = '' }: { choisi?: string; avis?: string; decor?: string; jet?: string } = {}): string {
  const corps = z['fenetre.corps'];
  const bourse = corps.find((e) => e.type === 'puce' && e.id === 'bourse');
  const groupes = corps.filter((e): e is Entite => e.type === 'entite');
  const rayons = groupes.filter((e) => e.id.startsWith('etal/'));
  const porteurs = groupes.filter((e) => e.id.startsWith('vente/'));
  const panier = groupes.find((e) => e.id === 'panier');
  const achats = panier ? articles(panier).filter((b) => b.id !== 'payer') : [];
  const payer = panier?.elements.find((e) => e.id === 'payer');
  const vendre = corps.find((e) => e.id === 'vendre');
  const lot = porteurs.flatMap(articles).filter((b) => b.presse);
  const reglages = z['fenetre.reglages'];
  const quitter = z['fenetre.gestes'].find((e): e is Bouton => e.type === 'bouton' && e.id.startsWith('fenetreFermer'));
  const repartition = reglages.filter((e) => e.id.startsWith('fenetreChoisir@marchand#repartition'));
  const services = reglages.filter((e) => !repartition.includes(e));
  const service = services.find((e) => e.id === choisi);
  const sujet = service ? undefined : [...rayons, ...porteurs].find((e) => e.id === choisi) ?? rayons[0] ?? porteurs[0];
  const vente = sujet?.id.startsWith('vente/');
  const choisir = (id: string, nom: string, compte = '') => {
    const actif = id === (service ?? sujet)?.id;
    return plaque(esc(nom), `data-commerce-choisi="${esc(id)}" aria-pressed="${actif}"`, {
      armee: actif, gauche: true, taille: 'petite', prix: compte,
    });
  };
  const section = (nom: string, es: Entite[]) => es.length ? rubrique({ texte: nom })
    + es.map((e) => choisir(e.id, e.nom, String(articles(e).length))).join('') : '';

  const rail = section('Acheter', rayons) + section('Vendre', porteurs)
    + (services.length ? rubrique({ texte: 'Négocier' }) + services.map((e) => choisir(e.id, nomDuService(e))).join('') : '');
  const centre = service ? dessinerLesElements([service], d)
    : sujet ? titre({ texte: esc(sujet.nom) })
      + (articles(sujet).map((b) => article(b, d, vente ? 'vente' : 'achat')).join('')
        || glose({ texte: 'Aucun objet à proposer.', variante: 'vide' }))
      : glose({ texte: 'Aucun article disponible.', variante: 'vide' });

  const conclure = (b: typeof payer) => b?.type === 'bouton'
    ? bouton(b, d) + (b.refus ? glose({ texte: esc(b.refus), variante: 'avertissement' }) : '') : '';
  const panierDAchat = rubrique({ texte: esc(panier?.nom ?? 'Panier') })
    + (achats.map((b) => article(b, d, 'retrait')).join('') || glose({ texte: 'Ajoutez un article de l’étal avec +.' }))
    + conclure(payer);
  const panierDeVente = rubrique({ texte: 'Lot à vendre' })
    + (lot.map((b) => article(b, d, 'retrait')).join('') || glose({ texte: 'Choisissez un objet chez son porteur avec +.' }))
    + conclure(vendre);
  const detail = (bourse?.type === 'puce' ? ligne({ libelle: esc(bourse.libelle), valeur: esc(bourse.valeur ?? ''), format: 'nombre' }) : '')
    + dessinerLesElements(repartition, d)
    + (vente ? panierDeVente + (achats.length ? filet({ losange: true }) + panierDAchat : '')
      : panierDAchat + (lot.length ? filet({ losange: true }) + panierDeVente : ''))
    + dessinerLesElements(z['fenetre.gestes'].filter((e) => e !== quitter), d);
  const nom = z['fenetre.titre'][0]?.texte || 'L’échoppe';
  return `<div class="echoppe">${ecran({ nom, classe: 'lieu', decor, cadres: [
    cartoucheAuTitre({ icone: d.icone('ressource/bourse'), nom: esc(nom), sous: esc((service && nomDuService(service)) ?? (vente ? 'Vendre les possessions' : 'Acheter à l’étal')) }),
    cadreA(CADRES['colonne-gauche'], rail, { ruban: 'Services', fond: 'bois', classe: 'services' }),
    cadreA(CADRES.hotes, centre, { fond: 'bois', classe: 'negociants' }),
    cadreA(CADRES.page, avis + dessinerLesElements(z['fenetre.etape'], d) + detail, { ruban: 'Le compte', classe: 'compte' }),
    quitter ? retour(esc(quitter.libelle), d.icone('interface/revenir'), `${place(CADRES.retour)} ${gesteDuBouton(quitter)}${quitter.refus ? ' disabled' : ''}`) : '',
    jet || bandeauDesHeros(z['groupe.heros'], d),
  ].join('') })}</div>`;
}
