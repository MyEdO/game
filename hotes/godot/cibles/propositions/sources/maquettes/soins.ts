/**
 * Les soins (#4411) : la page des services du quartier ouverte sur le médecin. Le docteur de la guilde dans son
 * cabinet, le patient choisi au bandeau, les actes et leur prix, la bourse du patient (LDB 09 l.256-269, LDB 75 l.19)
 * (`../../lieux-et-nuit.md`, section `soins`) ; entre héros, la même page posée sur la salle de La Diligence, sans
 * prix, le soigneur choisi au bandeau du jet (`../../exploration-et-recit.md`, section `soins-entre-heros`).
 */
import type { Bouton, Choix, Element, Entite } from '../../../../../../src/hote/elements.ts';
import { groupeAuBandeau } from './compagnie.ts';
import { bouton, choix, entite, jauge, ligne, puce } from './elements.ts';
import type { Ecran, Soins } from './maquette.ts';

/** Un acte de soin : son dessin, son nom, le Test qu'il demande, son prix, la raison qui le ferme. */
interface Acte { id: string; nom: string; dessin: string; test: string; prix?: string; refus?: string }
const acte = (a: Acte, pris: boolean): Bouton => ({
  ...bouton(`jetRegler@soins#mode/${a.id}`, a.nom, { type: 'jetRegler', args: ['soins', 'mode', a.id] }, pris, a.refus ?? null),
  dessin: a.dessin, exige: a.test, ...(a.prix ? { prix: a.prix } : {}),
});
/** Le choix de Greta pour patiente, parmi le groupe. */
const patiente = choix('fenetreChoisir@infirmerie#patient', 'Patiente', groupeAuBandeau().map((h) => {
  const id = h.id.slice('heros/'.length);
  return bouton(`patient/${id}`, h.nom, { type: 'fenetreChoisir', args: ['infirmerie', 'patient', id] }, id === 'greta');
}));
/** La page ouverte sur Greta : son lieu, le premier des `actes` choisi, le geste qui la ferme, ce que `zones` ajoute. */
const zones = (lieu: Entite, attentes: Element[], actes: Acte[], fermer: { libelle: string; icone: string }, reglages: Choix[] = []): Soins['zones'] => ({
  'exploration.lieu': [lieu], 'soins.praticien': [], 'soins.compte': [],
  'soins.patient': [entite('greta', 'Greta Hartmann', [jauge('blessures', 'Blessures', 8, 14), ...attentes])],
  'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.corps': [],
  'fenetre.reglages': [patiente, choix('jetRegler@soins#mode', 'Acte', actes.map((a, k) => acte(a, k === 0)), 'liste'), ...reglages],
  'fenetre.gestes': [{ ...bouton('fenetreFermer@infirmerie', fermer.libelle, { type: 'fenetreFermer', args: ['infirmerie'] }), icone: fermer.icone }],
  'groupe.heros': groupeAuBandeau(),
});

export default {
  etats: [{
    nom: 'services-du-lieu-medecin', gabarit: 'lieu-et-voyage', decor: 'cabinet', kit: 'soins',
    zones: {
      ...zones(
        entite('lieu', 'Guilde des Médecins', [ligne('sous', 'Teuerberg, Bögenhafen')]),
        [ligne('plaie/cuisse', 'Cuisse lacérée, jambe gauche : la plaie attend d’être recousue.', 'neutre', 'Cuisse lacérée, à recoudre')],
        [{ id: 'blessures', nom: 'Panser les Blessures', dessin: 'journal/soin', test: 'Guérison', prix: '5/–' }, { id: 'chirurgie', nom: 'Recoudre la cuisse lacérée', dessin: 'medical/scalpel', test: 'Chirurgie', prix: '15/–' }],
        { libelle: 'Retour au quartier', icone: 'interface/sortir' },
      ),
      'fenetre.corps': [
        choix('maison/services', 'Services de Teuerberg', ([['auberge', 'La Fin du Voyage', 'repos/lit'], ['taverne', 'Les Piques croisées', 'repos/chope'], ['joailliers', 'Guilde des Joailliers', 'interface/balance'], ['medecins', 'Guilde des Médecins', 'journal/soin'], ['guet', 'Caserne du Guet', 'objet/bouclier']] as const)
          .map(([id, nom, icone]) => ({ ...bouton(id, nom, { type: 'frequenterLeService', args: ['quartier', id] }, id === 'medecins'), icone }))),
        ligne('maison/pied', 'On passe de l’un à l’autre sans ressortir'),
      ],
      'soins.praticien': [entite('praticien', 'Le docteur de la guilde', [
        ligne('soins', 'Les soins du docteur'), ligne('sous', 'Docteur en médecine · Guérison 62'), ligne('accueil', 'Asseyez-vous sous la fenêtre et montrez-moi cela. Et ne bougez plus.'),
      ])],
      'soins.compte': [puce('aPayer', 'À payer', '5/–'), puce('bourse', 'Bourse de Greta', '1 CO 3/–')],
    },
  }, {
    nom: 'soins-entre-heros', gabarit: 'lieu-et-voyage', decor: 'salle', kit: 'soins',
    zones: zones(
      { ...entite('lieu', 'La Diligence', [ligne('sous', 'Auberge-relais · salle commune')]), icone: 'repos/lit' }, [],
      [{ id: 'blessures', nom: 'Panser les Blessures', dessin: 'journal/soin', test: 'Guérison' }, { id: 'hemorragie', nom: 'Arrêter l’Hémorragie', dessin: 'etat/hemorragique', test: 'Guérison', refus: 'Greta ne saigne pas.' }],
      { libelle: 'Explorer', icone: 'scenario/voyage' },
      [
        choix('jetRegler@soins#test', 'Test', [bouton('jetRegler@soins#test/guerison', 'Guérison', { type: 'jetRegler', args: ['soins', 'test', 'guerison'] }, true)]),
        choix('jetRegler@soins#soigneur', 'Soigneur', [bouton('jetRegler@soins#soigneur/aldric', 'Aldric', { type: 'jetRegler', args: ['soins', 'soigneur', 'aldric'] }, true)]),
      ],
    ),
  }],
} satisfies Ecran;
