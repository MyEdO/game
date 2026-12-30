/**
 * Le combat naval (#4411) : la grille sur l'eau, les navires en pièces du champ ; la Manœuvre et le Tir de batterie en
 * Test d'équipage, la Chanson de marin, le tour d'un héros qui sert une pièce du bord (`../../voyage.md`, sections
 * `combat-naval*`, `meuble-piece-de-bord`). Manœuvre : MDG 62 l.9, en Test d'équipage MDG 73 l.19-21, Mousse
 * MDG 72 l.11, Peu maniable MDG 54-58 ; Tir de batterie : MDG 73 l.71-75 ; pièce servie et munition : LDB 13 l.106, MDG 54-58 ;
 * Chanson de marin : MDG 39 l.32-40 ; `ouvrirLaBordee`,
 * `chanterLaChanson`, `servirLePoste`, `quitterLePoste` (`src/noyau/combat/gestes/equipage.ts`), les étapes `manoeuvreDuNavire`
 * (`src/noyau/combat/manoeuvreDuNavire.ts`) et `tirDeBatterie` (`src/noyau/combat/bordee.ts`).
 */
import { actifDuTour, avantLeDe, boutonsDuJet, offre, offreParCandidat, offres, regler, reservesDuJet, TOUR, type EntreeDuJournal } from './dome.ts';
import { combattants, RESERVES } from './compagnie.ts';
import { bouton, entite, jet, ligne, puce, zonesDeLaFenetre, zonesDuTour } from './elements.ts';
import type { Case, Ecran, EtatDeCombat, MerDuCombat } from './maquette.ts';
import type { Choix, Element, Jet } from '../../../../../../src/hote/elements.ts';

const COMBATTANTS = combattants({
  cogue: { nom: 'Cogue pirate', buste: 'navire', ennemi: true, blessures: 50, max: 50, etats: [] },
  pirate: { nom: 'Pirate', buste: 'bjorn', ennemi: true, blessures: 12, max: 12, etats: [] },
});
const JOURNAL: EntreeDuJournal[] = [{ round: 1, commence: true }, 'Aldric relève le cap de la Cogue pirate.', 'La bordée de la Cogue pirate manque la Cogue des aventuriers.'];
/** La cogue des héros cap à l'est, la Cogue pirate en travers ; où la cogue peut porter, où porte la batterie adverse. */
const MER: MerDuCombat = {
  navires: [{ case: [9.5, 5], cap: 1 }, { case: [8.5, 11], cap: -1, ennemi: true }],
  avance: [[12, 5], [13, 5], [14, 5], [15, 5]],
  batterie: [7, 8, 9, 10].flatMap((i): Case[] => [[i, 8], [i, 9]]),
};
/** Le tour de Mira, le deuxième des six du round. */
const TOUR_DE_MIRA = TOUR(2, 6, ['mira', 'cogue', 'pirate', 'bjorn', 'greta'], JOURNAL, { suivant: ['aldric'], qui: COMBATTANTS });
type Heros = keyof typeof RESERVES;
/** Le jet de `qui` à son poste, avant le dé, ses réserves sur son jet ; `id`, sa place dans la fenêtre. */
const aSonPoste = (id: string, qui: Heros, poste: string, libelle: string, seuil: number, parties: Partial<Jet> = {}): Jet =>
  jet(id, { qui: COMBATTANTS[qui].nom, combattant: qui, poste: { nom: poste }, libelle, cible: `≤ ${seuil}`, reserves: reservesDuJet(RESERVES[qui]), ...parties });
const ROLE_ESSENTIEL = [puce('roleEssentiel', 'Rôle essentiel', '×2')];
/** Les autres rôles du Test d'équipage, chacun lancé à son tour. */
const rangees = (...rangs: [Heros, string, string, number][]): Element[] =>
  [ligne('rangees', 'Chacun lance son jet, les DR s’additionnent'), ...rangs.map(([qui, poste, competence, seuil]) => aSonPoste(`rangee/${qui}`, qui, poste, competence, seuil))];
/** L'état `nom` du Test de `testeur`, son corps et ses réglages. */
const fenetre = (nom: string, titre: string, testeur: Heros, corps: Element[], reglages: Choix[]): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', kit: 'fenetreDeCombat', cour: MER, combattants: COMBATTANTS,
  zones: zonesDeLaFenetre({
    ...TOUR_DE_MIRA,
    'fenetre.titre': [ligne('titre', titre)], 'fenetre.corps': corps, 'fenetre.reglages': reglages,
    'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES[testeur]), 'cascade'),
  }),
});

export default {
  etats: [
    fenetre('combat-naval', 'Manœuvre', 'mira', [
      ligne('fait', 'la cogue'), ligne('sorte', 'Test d’équipage'),
      aSonPoste('jet', 'mira', 'Timonier', 'Voile', 41, { modificateurs: ROLE_ESSENTIEL }),
      puce('modificateur/man', 'Man de la cogue', '−1 DR'), puce('modificateur/peuManiable', 'Peu maniable', '−1 DR'),
      ...rangees(['greta', 'Capitaine', 'Commandement', 44], ['aldric', 'Navigateur', 'Orientation', 52], ['bjorn', 'Mousse', 'Voile ou Ramer', 31]),
    ], [regler('cascade', 'virage', 'Virage', [['Bâbord 45°', -1], ['Cap tenu', 0], ['Tribord 45°', 1, { presse: true }]])]),
    fenetre('combat-naval-bordee', 'Tir de batterie', 'bjorn', [
      ligne('fait', 'bordée de bâbord'), ligne('cible', `Cible : ${COMBATTANTS.cogue.nom}`), ligne('sorte', 'Test d’équipage'),
      aSonPoste('jet', 'bjorn', 'Artilleur', 'Projectiles (Poudre noire)', 47, { modificateurs: ROLE_ESSENTIEL }),
      puce('modificateur/pieces', '2 pièces à bâbord', null), puce('modificateur/unDR', 'Un DR pour toutes', null),
      ...rangees(['greta', 'Capitaine', 'Commandement', 44], ['mira', 'Timonier', 'Voile', 41]),
    ], [regler('cascade', 'munition', 'Munition des pièces qui portent', [['Boulet et poudre', 'boulet', { presse: true }], ['Mitraille et poudre', 'mitraille']])]),
    fenetre('combat-naval-chanson', 'Chanson de marin', 'aldric', [
      ligne('sujet', 'La Sterne · une seule chanson par quart'), ligne('sorte', 'Test simple'),
      aSonPoste('jet', 'aldric', 'Chansonnier', 'Divertissement (Chant)', 43),
      ligne('phrase', 'L’effet dure trois minutes plus un nombre de minutes égal au DR.'),
    ], [regler('cascade', 'chanson', 'Chanson', [
      ['Naviguons tous ensemble, ho hisse, ho hisse…', 'naviguons', { presse: true, detail: '+10 sur les Tests individuels d’un Test d’équipage' }],
      ['Jacques Bret a rencontré notre acier sur les mers !', 'jacquesBret', { detail: '+1 DR sur tout Test de Corps à corps réussi' }],
    ])]),
    {
      nom: 'meuble-piece-de-bord', gabarit: 'combat', kit: 'combat', cour: MER, combattants: COMBATTANTS,
      zones: zonesDuTour({
        ...TOUR(4, 6, ['bjorn', 'greta'], JOURNAL, { suivant: ['aldric', 'mira', 'cogue', 'pirate'], qui: COMBATTANTS }),
        'combat.actif': [actifDuTour('bjorn', 'Canon (petit) de bâbord', { charge: [1, 1], determination: RESERVES.bjorn.determination, rapides: false, qui: COMBATTANTS })],
        'combat.offres': offres([
          offre('manoeuvre-du-navire', 'Manœuvrer', 'action'), offre('bordee', 'Bordée', 'action'), offre('attaque', 'Attaque', 'action'),
          offre('rechargement-piece', 'Recharger', 'situation', { refus: 'La pièce est chargée.' }), offre('direction-equipe', 'Diriger l’équipe', 'situation'), offre('chanson-de-marin', 'Chanson de marin', 'situation'), offre('abandon-poste', 'Quitter la pièce', 'situation'),
          offreParCandidat('munition', 'Munition', 'gestes', 'Choisir la munition', [['boulet', 'Boulet et poudre', 6], ['mitraille', 'Mitraille et poudre', 4]]
            .map(([id, nom, n], k) => ({ ...bouton(`munition/${id}`, String(nom), { suite: [] }, k === 0), page: entite(`munition/${id}`, String(nom), [puce('nombre', `${n} en soute`, null)]) }))),
          offre('avantage', 'Compétence', 'gestes'), offre('usage-objet', 'Objet', 'gestes'), offre('panoplie', 'Armes', 'gestes'),
        ]),
      }),
      tenue: { pressee: 'munition' },
    },
  ],
} satisfies Ecran;
