/**
 * La Focalisation (#4411) : Ilyanwe focalise la magie du Dôme en Test étendu, avant le dé, tombée, le Niveau
 * d'incantation atteint, puis sur un Critique (LDB 46 l.128-136), et ce que la Focalisation ouvre, sur la cour
 * (`../../combat-suite.md`, sections `focalisation`).
 */
import { apresLeDe, avantLeDe, boutonsDuJet, COMBATTANTS, DIT, RESERVES, reserves, reservesDuJet, TOUR_D_ILYANWE } from './dome.ts';
import { entite, jet, ligne, puce, zonesDeLaFenetre } from './elements.ts';
import type { Ecran, EtatDeCombat, EtatDeLaFenetre, JetTombe } from './maquette.ts';

/** Ce que la Focalisation ouvre (LDB 46 l.132, l.136). */
const OUVRE = [
  { issue: '7 DR cumulés', effet: 'NI 0 au prochain Round' },
  { issue: 'Critique', effet: 'lançable au prochain Round' },
  { issue: 'Incantation manquée', effet: 'magie perdue' },
];
const OUVRE_LE = 'Ce que la Focalisation ouvre';
const FOCALISE = 'Ilyanwe la Voilée focalise la magie du Dôme.';
/** La Focalisation avant le dé : le Sort et son Niveau d'incantation, le cumul de ses DR, ce qu'elle ouvre. */
const AVANT_LE_DE: EtatDeLaFenetre = {
  nom: 'focalisation-avant-le-de', gabarit: 'fenetreDeCombat', cour: { etat: 'incantation' }, combattants: COMBATTANTS, combat: TOUR_D_ILYANWE([DIT.orc, DIT.defensive, FOCALISE]),
  zones: zonesDeLaFenetre({
    'fenetre.titre': [ligne('titre', 'Focalisation')], 'fenetre.etape': [ligne('etape', 'Dôme')],
    'fenetre.corps': [
      ligne('ni', 'Niveau d’incantation 7'), ligne('sorte', 'Test étendu'),
      jet('jet', { qui: COMBATTANTS.ilyanwe.nom, combattant: 'ilyanwe', libelle: 'Focalisation', cible: '≤ 62', reserves: reservesDuJet(RESERVES.ilyanwe) }),
      { type: 'jauge', id: 'cumul', ton: 'neutre', libelle: 'Cumul', courant: 0, max: 7, texte: '0 DR sur 7' },
      ligne('phrase', 'Focalisation : 0/7 DR.'),
      entite('enjeu', OUVRE_LE, OUVRE.map((o, k) => puce(`issue/${k}`, o.issue, o.effet))),
    ],
    'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.ilyanwe, { annuler: true }), 'cascade'),
  }),
};
/** L'état `nom` : le jet tombé, le cumul, la phrase, la ligne atteinte, ce que dit le journal. */
const focaliser = (nom: string, jet: JetTombe, cumul: number, phrase: string, tombee: number | null, dit: string): EtatDeCombat => ({
  nom, gabarit: 'fenetre-du-bas', cour: { etat: 'incantation' }, combattants: COMBATTANTS, combat: TOUR_D_ILYANWE([DIT.orc, DIT.defensive, dit]),
  fenetre: {
    titre: 'Focalisation',
    heros: { role: 'testeur', qui: 'ilyanwe', test: 'Focalisation', seuil: 62, jet },
    centre: { role: 'issue', sorte: 'etendu', sur: 'Dôme · Niveau d’incantation 7', verdict: jet.critique ? 'critique' : jet.reussite ? 'reussite' : 'echec', dr: jet.dr, cumul: { dr: cumul, vise: 7 }, consequences: [], phrase, enjeu: { libelle: OUVRE_LE, issues: OUVRE, tombee } },
    gestes: apresLeDe(RESERVES.ilyanwe), reserves: reserves(RESERVES.ilyanwe),
  },
});

export default {
  etats: [
    AVANT_LE_DE,
    focaliser('focalisation', { des: [20, 4], dr: 4, reussite: true }, 4, 'Focalisation : 4/7 DR.', null, FOCALISE),
    focaliser('focalisation-atteinte', { des: [30, 1], dr: 3, reussite: true }, 7, 'Focalisation complète — le NI du Sort est atteint.', 0, 'Ilyanwe la Voilée a focalisé assez de magie pour lancer Dôme (NI 0).'),
    focaliser('focalisation-critique', { des: [30, 3], dr: 3, reussite: true, critique: true }, 3, 'Dôme est lançable au prochain Round (NI 0) !', 1, 'Ilyanwe la Voilée — Focalisation CRITIQUE : Dôme est lançable au prochain Round (NI 0) !'),
  ],
} satisfies Ecran;
