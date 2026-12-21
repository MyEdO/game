/** La halle, le port et l'échoppe sur la scène commune de lieu. MyEdO/game#4411, #5236, #6506 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import { halle } from './halle';
import { CADRES, cadreA, cartoucheAuTitre, ecran, fenetreAuRole, place } from './ecran';
import { carteDeLEntite, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { cadre, esc, retour } from './kit';
import { decorDuMarche } from './decorDuMarche';
import { pagesDuPort } from './port';
import { pagesDeLEchoppe } from './echoppe';
import { fenetreEnBandeau } from './tour';
import { marchandage } from './marchandage';
import { de } from './textes';

export const COMMERCE = {
  titre: 'cartouche', services: 'colonne-gauche', informations: 'note', offres: 'hotes', compte: 'page', sortie: 'retour',
} as const;

export type Commerce = 'marcheDeTerre' | 'marchand' | 'port';
export const commerce = (disposition: string | undefined): Commerce | undefined =>
  disposition === 'marcheDeTerre' || disposition === 'marchand' || disposition === 'port' ? disposition : undefined;

/** L'ordre de lecture est aussi l'ordre au clavier. Chaque décision garde le geste fourni par le moteur. */
export function lieuDeCommerce(type: Commerce, zones: ZonesDeLEcran, d: DessinsDeLHote, selection: string, avis: string, bas = '') {
  const gestes = zones['fenetre.gestes'];
  const quitter = gestes.find((e) => e.type === 'bouton' && e.id.startsWith('fenetreFermer'));
  const z = { ...zones, 'fenetre.gestes': gestes.filter((e) => e !== quitter) };
  const page = type === 'port' ? pagesDuPort : type === 'marchand' ? pagesDeLEchoppe : halle;
  const { titre, sous, rail, centre, detail, ruban } = page(z, d, selection);
  const titreDuLieu = cartoucheAuTitre({ icone: d.icone(type === 'port' ? 'scenario/port' : 'ressource/bourse'), nom: esc(titre), sous: esc(sous) });
  const services = cadreA(CADRES[COMMERCE.services], rail, { ruban: type === 'marcheDeTerre' && sous ? 'Marché ' + de(esc(sous)) : 'Services', fond: 'bois', classe: 'services' });
  const info = zones['fenetre.corps'].filter((e) => e.id === 'marche/production' || e.id === 'marche/demande');
  const note = info.length ? cadreA(CADRES[COMMERCE.informations], info.map((e) => e.type === 'puce' ? `<div><strong>${esc(e.libelle)}</strong> ${esc(e.valeur ?? '')}</div>` : '').join(''), { classe: 'rumeur' }) : '';
  const hotes = type === 'marcheDeTerre' || (type === 'port' && (ruban === 'Le lot' || ruban === 'Le chargement'))
    ? `<div class="place-cadre etals" ${place(CADRES.hotes)}>${centre}</div>`
    : cadreA(CADRES[COMMERCE.offres], centre, { fond: 'bois', classe: 'negociants' });
  const registre = cadreA(CADRES[COMMERCE.compte], avis + dessinerLesElements(z['fenetre.etape'], d) + detail, { ruban: esc(ruban), classe: 'compte' });
  const sortie = quitter?.type === 'bouton' ? retour(esc(quitter.libelle), d.icone('interface/revenir'),
    `${place(CADRES[COMMERCE.sortie])} ${gesteDuBouton(quitter)}${quitter.refus ? ' disabled' : ''}`) : '';
  const decor = `<div class="decor-du-marche">${decorDuMarche(type === 'port')}</div>`;
  const cadres = decor + titreDuLieu + services + hotes + registre + note
    + `<div data-zone="fenetre.gestes">${sortie}</div>` + bas;
  const cartes = zones['groupe.heros'].map((h) => carteDeLEntite(h, d));
  return `<div class="commerce" data-commerce="${type}">${ecran({ nom: titre, cadres, socle: bas ? undefined : { cartes } })}</div>`;
}

export function suiteDuCommerce(z: ZonesDeLEcran, d: DessinsDeLHote, disposition: string | undefined, precedente?: ZonesDeLEcran, choix = '') {
  const contexte = precedente ? contexteDuMarche(precedente, choix) : undefined;
  const duel = marchandage(z, d, contexte);
  if (duel) return duel;
  if (!precedente || !disposition?.startsWith('cascade')) return '';
  if (z['fenetre.corps'].some((e) => e.type === 'jet')) {
    return fenetreAuRole(fenetreEnBandeau(z, d), 'marchandage');
  }
  const titre = z['fenetre.titre'].map((l) => esc(l.texte)).join(' ');
  const contenu = (['fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] as const).map((id) =>
    `<div data-zone="${id}">${dessinerLesElements(z[id], d)}</div>`).join('');
  return `<div class="place-cadre marchandage decision-commerciale" ${place(CADRES.fenetre)}>${cadre(contenu, {
    ruban: titre, fond: 'parchemin', classe: 'pan',
  })}</div>`;
}

/** Le dernier devis affiché, conservé pendant les jets. Aucune estimation n’est recalculée par le dessin. */
export function contexteDuMarche(z: ZonesDeLEcran, choix: string) {
  const corps = z['fenetre.corps'];
  const vente = choix === 'vente' || choix.startsWith('lot/');
  const lot = corps.find((e) => e.type === 'entite' && (vente
    ? choix === 'vente' ? e.id.startsWith('lot/') : e.id === choix
    : e.id.startsWith('offre/') && e.elements.some((x) => x.id === 'acheter' && x.type === 'bouton' && x.presse)));
  if (lot?.type !== 'entite') return {};
  const devis = lot.elements.find((e) => e.id === 'estimation');
  return { lot: lot.nom, estimation: devis?.type === 'puce' && devis.valeur ? devis.libelle + ' ' + devis.valeur : undefined };
}

export function repriseDuMarche(bas: string) {
  const decor = `<div class="decor-du-marche">${decorDuMarche(false)}</div>`;
  return `<div class="commerce">${ecran({ nom: 'Marchandage', cadres: decor + bas })}</div>`;
}
