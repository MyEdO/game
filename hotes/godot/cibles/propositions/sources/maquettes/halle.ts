/**
 * La halle (#4411) : la page des services de Kemperbad ouverte sur son marché de cargaison. Les offres sont les
 * négociants de la halle, les porteurs du groupe attendent au premier plan ; la page de droite compose l'achat ou
 * traite le lot choisi (MSRC 13 l.26-180) (`../../commerce.md`, sections `halle-achat`, `halle-vente`). État
 * `la-main` : la halle vue du siège d'un invité, l'achat composé par l'hôte, ses gestes fermés ; chaque héros dit qui le
 * joue (`../../outils.md`, section `coop-la-main`).
 */
import type { Bouton, Element, Entite, JoueurDuSalon } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau, type Id } from './compagnie.ts';
import { bouton, choix, entite, ligne, puce } from './elements.ts';
import { achat, brouillon, cargaison, commerce, offre, parts, porteur, voie } from './negoce.ts';
import type { Commerce, Ecran } from './maquette.ts';

const REFUS = 'L’hôte seul engage la bourse et la cale du groupe.';
/** Les services de Kemperbad ; ce que le marché ouvert montre dans sa scène. */
const services = (scene: Entite[]): Entite[] => [['auberge', 'Auberge', 'repos/lit'], ['marche', 'Marché', 'marchand/panier'], ['forgeron', 'Forgeron', 'navigation/atelier'], ['temple', 'Temple', 'navigation/compendium'], ['port', 'Port', 'voyage/ancre']]
  .map(([id, nom, icone]) => ({ ...entite(id, nom, id === 'marche' ? scene : []), icone }));
/** Les parts du groupe sur le lot de laine, celle d'Aldric, que le joueur règle, à `aldric` ; `total`, leur somme. */
const lesParts = (aldric: string, total: string, ferme = false): Element[] => parts([['bjorn', 'Bjorn', '10/–', '14/–'], ['mira', 'Mira', '5/–', '9/– 4 sc'], ['aldric', 'Aldric', aldric, '2 CO 6/–'], ['greta', 'Greta Hartmann', '10/–', '1 CO 3/–']], total, ferme ? undefined : 'aldric');
/** L'offre de laine, son achat de 25 Enc sur la charrette composé à sa page ; `marchande`, le Marchandage gagné ; `ferme`,
 *  la main est à un autre siège. */
const laine = ({ marchande = false, ferme = false } = {}): Entite => ({
  ...offre('laine', 'Laine', 'marchand/ballot', 'Un négociant en laine', '350 Enc', '2/– / Enc', '2 CO 15/–', [bouton('acheter', 'Acheter', brouillon('offre', 'laine'), true, ferme ? REFUS : null)]),
  page: achat('Laine', ferme ? 'Composé par l’hôte' : 'Achat en composition', {
    porteurs: [cargaison('charrette', 'Charrette', 'voyage/charrette', 0, 25, 25, true), cargaison('mule', 'Mule', 'voyage/en-selle', 0, 14)],
    quantite: [25, 10, 25, 'Le négociant cède son lot entier, ou une part d’au moins 10 Enc.'],
    compte: [puce('base', 'Prix de base', '2 CO 10/–', '25 Enc à 2/–'), puce('partage', 'Lot partagé', '5/–', '+10 %'),
      ...(marchande ? [puce('marchandage', 'Marchandage gagné', '−5/– 6 sc', '−10 %'), puce('total', 'Prix marchandé', '2 CO 9/– 6 sc')] : [puce('total', 'Estimation', '2 CO 15/–')])],
    parts: marchande ? lesParts('1 CO 4/– 6 sc', '2 CO 9/– 6 sc') : lesParts('1 CO 10/–', '2 CO 15/–', ferme),
    refus: ferme ? REFUS : null,
  }),
});
const vin = (ferme = false): Entite => offre('vin', 'Vin', 'objet/tonneau', 'Un vigneron · qualité incertaine', '280 Enc', '6/– / Enc', '8 CO 5/–', [
  bouton('evaluer', 'Évaluer le vin', { type: 'evaluerLeVin', args: ['vin'] }, false, ferme ? REFUS : null), bouton('acheter', 'Acheter', brouillon('offre', 'vin'), false, ferme ? REFUS : null)]);
/** La halle de Kemperbad, `scene` à son marché. */
export const halle = (nom: string, scene: Entite[], o: { tenue?: Commerce['tenue']; zones?: Partial<Commerce['zones']> } = {}): Commerce => commerce(nom, 'halle', {
  'exploration.lieu': [{ ...entite('lieu', 'La halle', [ligne('sous', 'Marché de Kemperbad · printemps'), ligne('services', 'Services de Kemperbad'), ligne('pied', 'On passe de l’un à l’autre sans ressortir'), ...(o.zones?.['commerce.main'] ? [] : [{ ...puce('aldric', 'mènera le Marchandage', null), icone: 'interface/balance' }])]), icone: 'marchand/panier' }],
  'commerce.services': services(scene),
  'commerce.rumeur': [puce('rumeur', 'Rumeur au marché', 'Vivres, Bois se vendraient le double à Eilhart.')],
  ...o.zones,
}, 'Quitter la halle', o.tenue);
/** L'offre de laine composée, le Marchandage gagné ou non : ce que le jet du Marchandage laisse lire au-dessus de lui. */
export const LAINE = { avant: laine(), apres: laine({ marchande: true }) };

const vente: Bouton[] = [
  voie('vendre', 'Vendre', 'interface/balance', 'Acheteur ≤ 60, puis Marchandage', 'Un acheteur se trouve sur 60 ou moins au d100 ; sinon la moitié du lot se propose.', '2 CO 12/– 6 sc'),
  voie('brader', 'Brader', 'interface/partiel', 'Sans Test', 'Une place de commerce reprend tout lot à la moitié de son prix de base.', '1 CO 5/–'),
  voie('deplacer', 'Déplacer', 'ressource/mouvement', 'Vers la mule · 14 Enc libres', 'Le lot change de porteur, en tout ou en partie.'),
];
const LOT: Entite = {
  ...entite('lot/laine', 'Laine', [puce('quantite', 'Quantité', '25 Enc')]), icone: 'marchand/ballot',
  page: entite('page', 'Laine', [
    ligne('titre', 'Le lot'), ligne('sous', '25 Enc sur la charrette'), ligne('note', 'Refuser la mise à prix garde le lot sur la charrette.'),
    puce('base', 'Prix de base', '2 CO 10/–', '25 Enc à 2/–'), puce('mise', 'Mise à prix à Kemperbad', '2 CO 12/– 6 sc', '+5 %'), choix('voies', 'Le lot', vente),
  ]),
};
const JOUEURS: Record<Id, Partial<JoueurDuSalon>> = { bjorn: { nom: 'Karl', hote: true }, mira: { nom: 'Lena', vous: true }, aldric: { nom: 'Karl', hote: true }, greta: { nom: 'Otto', absent: true } };
const BOURSES: Record<Id, string> = { bjorn: '14/–', mira: '9/– 4 sc', aldric: '2 CO 6/–', greta: '1 CO 3/–' };

export default {
  etats: [
    halle('halle-achat', [laine(), vin(), porteur('charrette', 'Charrette', 'voyage/charrette', 0, 25), porteur('mule', 'Mule', 'voyage/en-selle', 0, 14)]),
    halle('halle-vente', [laine(), vin(), porteur('charrette', 'Charrette', 'voyage/charrette', 25, 25, [LOT]), porteur('mule', 'Mule', 'voyage/en-selle', 0, 14)], { tenue: { choisi: 'lot/laine' } }),
    halle('la-main', [laine({ ferme: true }), vin(true)], { zones: {
      'commerce.main': [entite('main', 'La main est à l’hôte', [ligne('sous', 'Karl compose l’achat · partie K7M2QX')])],
      'groupe.heros': groupeAuBandeau().map((h) => { const id = h.id.slice('heros/'.length) as Id, j = JOUEURS[id];
        return { ...h, elements: [...h.elements.map((x) => (x.type === 'bouton' ? { ...x, presse: id === 'aldric' } : x)), puce('bourse', 'Bourse', BOURSES[id]), { ...ligne('joueur', j.nom!), joueur: { nom: j.nom!, qualite: '', hote: !!j.hote, vous: !!j.vous, absent: !!j.absent, heros: [] } }] }; }),
    } }),
  ],
} satisfies Ecran;
