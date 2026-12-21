/**
 * La Focalisation (#4411) : Ilyanwe focalise la magie du Dôme en Test étendu, avant le dé, tombée, le Niveau
 * d'incantation atteint, puis sur un Critique (LDB 46 l.128-136), et ce que la Focalisation ouvre, sur la cour
 * (`../../combat-suite.md`, sections `focalisation`).
 */
import { apresLeDe, avantLeDe, boutonsDuJet, COMBATTANTS, DIT, jetTombe, RESERVES, reservesDuJet, TOUR_D_ILYANWE } from './dome.ts';
import { entite, jet, ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat } from './maquette.ts';

/** Ce que la Focalisation ouvre (LDB 46 l.132, l.136). */
const OUVRE = [
  { issue: '7 DR cumulés', effet: 'NI 0 au prochain Round' },
  { issue: 'Critique', effet: 'lançable au prochain Round' },
  { issue: 'Incantation manquée', effet: 'magie perdue' },
];
const OUVRE_LE = 'Ce que la Focalisation ouvre';
/** Ce que la Focalisation ouvre, la ligne `tombee` désignée par le dé. */
const ouvre = (tombee: number | null) => entite('enjeu', OUVRE_LE, OUVRE.map((o, k) => puce(`issue/${k}`, o.issue, o.effet, null, k === tombee ? 'reussite' : 'neutre')));
const FOCALISE = 'Ilyanwe la Voilée focalise la magie du Dôme.';
/** La Focalisation avant le dé : le Sort et son Niveau d'incantation, le cumul de ses DR, ce qu'elle ouvre. */
const AVANT_LE_DE: EtatDeCombat<'fenetreDeCombat'> = {
  nom: 'focalisation-avant-le-de', gabarit: 'fenetreDeCombat', cour: { etat: 'incantation' }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE([DIT.orc, DIT.defensive, FOCALISE]),
    'fenetre.titre': [ligne('titre', 'Focalisation')], 'fenetre.etape': [ligne('etape', 'Dôme')],
    'fenetre.corps': [
      ligne('ni', 'Niveau d’incantation 7'), ligne('sorte', 'Test étendu'),
      jet('jet', { qui: COMBATTANTS.ilyanwe.nom, combattant: 'ilyanwe', libelle: 'Focalisation', cible: '≤ 62', reserves: reservesDuJet(RESERVES.ilyanwe) }),
      { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: 0, max: 7, texte: '0 DR sur 7' },
      ligne('phrase', 'Focalisation : 0/7 DR.'),
      ouvre(null),
    ],
    'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.ilyanwe, { annuler: true }), 'cascade'),
  }),
};
/** L'état `nom` : le jet tombé sur `des` à `dr` DR, critique ou non, le cumul, la phrase, la ligne atteinte, ce que dit
 *  le journal. */
const focaliser = (nom: string, des: [number, number], dr: string, cumul: number, phrase: string, tombee: number | null, dit: string, critique = false): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: { etat: 'incantation' }, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    ...TOUR_D_ILYANWE([DIT.orc, DIT.defensive, dit]),
    'fenetre.titre': [ligne('titre', 'Focalisation')],
    'fenetre.corps': [
      ligne('sujet', 'Dôme · Niveau d’incantation 7'),
      jetTombe('jet', 'ilyanwe', 'Focalisation', 62, des, dr, true, { reserves: reservesDuJet(RESERVES.ilyanwe), ...(critique ? { critique: true, verdict: 'Critique' } : {}) }),
      { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: cumul, max: 7, texte: `${cumul} DR sur 7` },
      ligne('issue', phrase), ouvre(tombee),
    ],
    'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.ilyanwe), 'cascade'),
  }),
});
export default {
  etats: [
    AVANT_LE_DE,
    focaliser('focalisation', [20, 4], '+4', 4, 'Focalisation : 4/7 DR.', null, FOCALISE),
    focaliser('focalisation-atteinte', [30, 1], '+3', 7, 'Focalisation complète — le NI du Sort est atteint.', 0, 'Ilyanwe la Voilée a focalisé assez de magie pour lancer Dôme (NI 0).'),
    // LDB 46 l.136
    focaliser('focalisation-critique', [30, 3], '+3', 3, 'Dôme est lançable au prochain Round (NI 0) !', 1, 'Ilyanwe la Voilée — Focalisation CRITIQUE : Dôme est lançable au prochain Round (NI 0) !', true),
  ],
} satisfies Ecran;
