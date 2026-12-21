/**
 * Le tour d'un combattant (#4411) : la barre de l'actif et ce qui s'y pose, sur la cour (`../../combat.md`, sections
 * `tour-adverse`, `journal-ouvert`, `fiche-au-clic`, `cible-survolee`, `meuble-*`, `cible-montee`, `visee-de-siege`).
 * Actions : ids de `src/data/actions.json` ; États : LDB 16 ; À Terre : LDB 15 l.45-49, LDB 16 l.35 ; Viser : LDB 14 ;
 * Recharger : LDB 62 ; pièce : LDB 13 l.106, MDG 09 l.44-46 ; cavalier ou monture : LDB 14 l.180 ; tir indirect :
 * AA 10 l.169, l.171.
 */
import {
  actifDuTour,
  auChamp,
  choixSansDe,
  COMBATTANTS,
  DIT,
  fermer,
  FIN,
  offre,
  offreParCandidat,
  offres,
  RESERVES,
  TOUR,
  TOUR_DE_BERTA,
  TOUR_DE_L_ORC,
  TOUR_D_ILYANWE,
  valeurDuChoix,
  valider,
  type ChromeDuCombat,
} from './dome.ts';
import { bouton, entite, jauge, jet, ligne, portrait, puce, zonesDeLaFenetre, zonesDuTour, type ZonesDuKit } from './elements.ts';
import { BERTA_AU_TOUR, PROFIL_D_ILYANWE } from './fiche-du-heros.ts';
import type { Bouton, Choix, Entite, Ligne } from '../../../../../../src/hote/elements.ts';
import type { Combattant, Ecran } from './maquette.ts';

/** Les actions qui coûtent l'Action ; `attaque`, armée par la cible survolée ; `course`, fermée de sa raison. */
const action = ({ armee = false, course = null as string | null, adverse = null as string | null } = {}): Bouton[] => [
  offre('attaque', 'Attaque', 'action', { presse: armee, refus: adverse }),
  offre('course', 'Course', 'action', { refus: course ?? adverse }),
  offre('defensive', 'Défensive', 'action', { refus: adverse }),
];
/** Les outils du tour, fermés tant que rien n'est à annuler ni à suspendre. */
const OUTILS = [offre('annulation-deplacement', 'Annuler le déplacement', 'outils', { refus: 'Rien à annuler.' }), offre('pause', 'Pause au prochain Round', 'outils', { refus: 'Rien à suspendre.' })];
const COMMUNS = [offre('avantage', 'Compétence', 'gestes'), offre('usage-objet', 'Objet', 'gestes'), offre('depot', 'Poser au sol', 'gestes'), offre('panoplie', 'Armes', 'gestes')];
/** Fléchette, en page de son aperçu (`ficheDuSort`, `src/hote/ecran.ts`) : son coût en tête, puis ses faits. */
const FLECHETTE: Entite = entite('sort/flechette', 'Fléchette', [
  puce('fait/0', 'Coût', 'l’Action'), puce('fait/1', 'Niveau d’incantation', '0'),
  puce('fait/2', 'Portée', `${PROFIL_D_ILYANWE.find((c) => c.carac === 'FM')!.valeur} mètres (Force Mentale)`), puce('fait/3', 'Cible', '1'), puce('fait/4', 'Durée', 'Instantanée'),
]);
/** Les Sorts d'Ilyanwe, en emplacements rapides : chacun sa case, Fléchette ouverte sur sa page, l'emplacement armé ; une case libre. */
const rapides = (sorts: (string | null)[], arme: number | null): (Bouton | Ligne)[] => sorts.map((n, k) => (n === null ? ligne(`rapide/${k + 1}`, 'Libre')
  : { ...bouton(`rapide/${k + 1}`, n, { suite: [] }, k === arme), icone: 'action/incanter', ...(n === 'Fléchette' ? { page: FLECHETTE } : {}) }));
const SORTS = ['Fléchette', 'Dôme', 'Bouclier', 'Lumière', null, null];
/** Les Sorts d'Ilyanwe que la liste de l'incantation offre, Fléchette armée. */
const LISTE_DES_SORTS = offreParCandidat('incantation', 'Sort', 'gestes', 'Lancer ce sort', ['Dôme', 'Bouclier anti-flèches', 'Fléchette', 'Lumière']
  .map((n) => ({ ...bouton(`incantation/${n}`, n, { suite: [] }, n === 'Fléchette'), ...(n === 'Fléchette' ? { page: FLECHETTE } : {}) })));

/** La barre d'Ilyanwe : son actif, ses emplacements rapides (`arme`, l'emplacement armé), ses offres ; `armee`, l'Attaque armée. */
const barreDIlyanwe = ({ armee = false, arme = null as number | null } = {}): Partial<ZonesDuKit<'combat'>> => ({
  'combat.actif': [actifDuTour('ilyanwe', 'Bâton de combat', { pas: [4, 4] })],
  'combat.rapides': rapides(SORTS, arme),
  'combat.offres': offres([...action({ armee }), LISTE_DES_SORTS, offre('focalisation', 'Focaliser', 'gestes'), offre('avantage', 'Compétence', 'gestes'), offre('depot', 'Poser au sol', 'gestes'), offre('panoplie', 'Armes', 'gestes'), ...OUTILS]),
});
/** La barre de Berta, ses combattants `qui`, son arme, ses pas, ses offres, ses emplacements tous libres. */
const barreDeBerta = (arme: string, pas: number, boutons: (Bouton | Choix)[], qui: Record<string, Combattant> = COMBATTANTS): Partial<ZonesDuKit<'combat'>> => ({
  'combat.actif': [actifDuTour('berta', arme, { pas: [pas, pas], determination: RESERVES.berta.determination, qui })],
  'combat.rapides': rapides(Array(6).fill(null), null),
  'combat.offres': offres([...boutons, ...OUTILS]),
});

const ILYANWE = TOUR_D_ILYANWE([{ round: 1, commence: true }, DIT.gobelin, DIT.orc]);
/** Berta À Terre au contact de l'Orc, qui saigne. */
const AU_SOL: Record<string, Combattant> = {
  ...COMBATTANTS,
  berta: { ...COMBATTANTS.berta, blessures: 9, etats: [{ etat: 'aTerre', nom: 'À Terre', n: 1 }] },
  orc: { ...COMBATTANTS.orc, etats: [{ etat: 'hemorragique', nom: 'Hémorragique', n: 2 }] },
};
const SE_DEFEND = 'Ilyanwe la Voilée se met en Défensive.';
/** Le tour de Berta à la pièce, dont le journal finit par `fin`. */
const A_LA_PIECE = (fin: string): ChromeDuCombat => TOUR_DE_BERTA([DIT.orc, SE_DEFEND, fin]);
/** L'aperçu de l'Orc, cible survolée : ses Blessures, l'arme et le jet d'attaque qu'il prépare, ses Dégâts ; la
 *  Compétence qu'il oppose et la note de la Charge, que l'hôte ne porte pas encore. */
const CIBLE_ORC = { ...ligne('apercu', 'Orc'), page: entite('orc', 'Orc', [
  jauge('blessures', 'Blessures', COMBATTANTS.orc.blessures, COMBATTANTS.orc.max), ligne('arme', 'Bâton de combat'),
  jet('jet', { libelle: 'Corps à corps (Armes d’hast)', cible: '≤ 48', modificateurs: [puce('avantage', 'dont Avantage', '+10')] }),
  puce('degats', 'Dégâts', '+6'), puce('oppose', 'Orc oppose', 'Parade'), ligne('note', 'Charge : +1 Avantage'),
]) };

export default {
  etats: [
    {
      nom: 'combat-rapides', gabarit: 'combat', cour: { etat: 'combat-rapides' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({ ...ILYANWE, ...barreDIlyanwe({ arme: 0 }) }), survol: 'rapide/1',
    },
    {
      nom: 'combat-liste', gabarit: 'combat', cour: { etat: 'combat-liste' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({ ...ILYANWE, ...barreDIlyanwe() }), tenue: { pressee: 'incantation' }, survol: 'incantation/Fléchette',
    },
    {
      nom: 'cible-survolee', gabarit: 'combat', cour: { etat: 'cible-survolee' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({ ...ILYANWE, ...barreDIlyanwe({ armee: true }), 'combat.apercu': [CIBLE_ORC] }),
    },
    {
      nom: 'tour-adverse', gabarit: 'combat', cour: { etat: 'tour-adverse' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({
        ...TOUR_DE_L_ORC([DIT.defensive, DIT.tir, 'Orc s’avance vers Ilyanwe la Voilée.']),
        'combat.actif': [actifDuTour('orc', 'Hache', { rapides: false })],
        'combat.offres': offres([], { ...FIN, refus: 'Tour adverse.' }),
      }),
    },
    {
      nom: 'journal-ouvert', gabarit: 'combat', cour: { etat: 'journal-ouvert' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({
        ...TOUR(1, 4, ['ilyanwe', 'berta', 'gobelin', 'orc'], [
          { round: 1 }, 'Le combat commence !', DIT.gobelin, DIT.orc, 'Ilyanwe la Voilée rate son incantation (Fléchette).', DIT.defensive, DIT.tir, 'Orc s’avance dans la cour.',
          { round: 2 }, DIT.gobelin, DIT.orc,
        ], { round: 2 }),
        ...barreDIlyanwe(),
      }),
      tenue: { pressee: 'journal' },
    },
    {
      nom: 'fiche-au-clic', gabarit: 'combat', cour: { etat: 'fiche-au-clic' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({ ...TOUR(1, 4, ['ilyanwe', 'berta', 'gobelin', 'orc'], [{ round: 1, commence: true }, DIT.gobelin, DIT.orc], { lu: 'berta' }), ...barreDIlyanwe() }),
      fiche: { kit: 'fiche', zones: BERTA_AU_TOUR, tenue: { pressee: 'section/attaques' } },
    },
    {
      nom: 'meuble-engage-a-terre', gabarit: 'combat', cour: { etat: 'meuble-engage-a-terre' }, combattants: AU_SOL, kit: 'combat',
      zones: zonesDuTour({ ...TOUR_DE_BERTA([DIT.gobelin, DIT.orc, 'Berta est À Terre.'], AU_SOL), ...barreDeBerta('Épée', 2, [
        ...action({ course: 'ne peut que ramper : se relever d’abord' }),
        ...[['desengagement', 'Se désengager'], ['relevement', 'Se relever'], ['battement', 'Battement'], ['distraire', 'Distraire'], ['frenesie', 'Frénésie']].map(([id, libelle]) => offre(id, libelle, 'situation')),
        ...COMMUNS,
      ], AU_SOL) }),
      survol: 'course',
    },
    {
      nom: 'meuble-tireur', gabarit: 'combat', cour: { etat: 'meuble-tireur' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({ ...TOUR_DE_BERTA([DIT.gobelin, DIT.orc, SE_DEFEND]), ...barreDeBerta('Arbalète', 4, [
        ...action(), offre('visee', 'Viser', 'situation'), offre('rechargement', 'Recharger', 'situation', { refus: 'L’arbalète est chargée.' }),
        offre('munition', 'Munition', 'gestes'), ...COMMUNS,
        auChamp('mise-en-selle', 'Monter', 'monture'), auChamp('service-poste', 'Servir', 'piece'),
      ]) }),
      tenue: { pressee: 'onglet/situation' },
    },
    {
      nom: 'meuble-chef-de-piece', gabarit: 'combat', cour: { etat: 'meuble-chef-de-piece' }, combattants: COMBATTANTS, kit: 'combat',
      zones: zonesDuTour({ ...A_LA_PIECE('Berta sert la Baliste.'), ...barreDeBerta('Baliste', 4, [
        ...action(), offre('rechargement-piece', 'Recharger', 'situation'), offre('direction-equipe', 'Diriger l’équipe', 'situation'), offre('abandon-poste', 'Quitter la pièce', 'situation'),
        ...COMMUNS, auChamp('poussee', 'Pousser', 'piece'),
      ]) }),
      tenue: { pressee: 'onglet/situation' },
    },
    {
      nom: 'cible-montee', gabarit: 'fenetreDeCombat', cour: { etat: 'cible-montee' },
      combattants: { ...COMBATTANTS, cheval: { nom: 'Cheval', buste: 'cheval', ennemi: true, blessures: 22, max: 22, etats: [] } },
      kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...TOUR_DE_BERTA([DIT.gobelin, DIT.orc, SE_DEFEND]),
        'fenetre.titre': [ligne('titre', 'Combat monté')],
        'fenetre.corps': [entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), ligne('arme', 'Épée')])],
        'fenetre.reglages': [choixSansDe('cibleDeMonture', 'cible', '', [
          valeurDuChoix('cibleDeMonture', 'cible', 'gobelin', COMBATTANTS.gobelin.nom, ['Cavalier'], { qui: 'gobelin', marque: ['au Test', '−10'], presse: true }),
          valeurDuChoix('cibleDeMonture', 'cible', 'cheval', 'Cheval', ['Monture'], { qui: 'cheval' }),
        ])],
        'fenetre.gestes': [valider('cibleDeMonture', 'Cibler'), fermer('cibleDeMonture', 'Annuler')],
      }),
    },
    {
      nom: 'visee-de-siege', gabarit: 'fenetreDeCombat', cour: { etat: 'visee-de-siege' }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        ...A_LA_PIECE('Berta sert le Mortier.'),
        'fenetre.titre': [ligne('titre', 'Viser')],
        'fenetre.corps': [
          entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), puce('pilonnage', 'Pilonnage', null), ligne('arme', 'Mortier')]),
          ligne('consigne', 'Cliquez la case où poser la zone.'),
        ],
        'fenetre.gestes': [bouton('annuler', 'Annuler', { type: 'fenetreFermer', args: [] })],
      }),
    },
  ],
} satisfies Ecran;
