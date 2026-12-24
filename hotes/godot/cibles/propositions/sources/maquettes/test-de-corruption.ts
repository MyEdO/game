/**
 * Le Test de Corruption (#4411) : Berta face à une Influence corruptrice modérée, hors combat (LDB 19 l.29, l.47-53),
 * la nature de l'Influence avant le dé, le jet tombé sans puis avec le Talent Résistance (Corruption)
 * (LDB 10 l.1016-1020), puis le résultat choisi par la Résilience (LDB 17 l.68), sur la cour vidée de ses adversaires
 * (`../../combat-suite.md`, sections `test-de-corruption`).
 */
import { apresLeDe, avantLeDe, boutonsDuJet, COMBATTANTS, consequence, jetTombe, regler, RESERVES, reservesDuJet, type Reserves } from './dome.ts';
import { bouton, entite, jauge, jet, ligne, portrait, puce, zonesDeLaFenetre } from './elements.ts';
import type { Cour, Ecran, EtatDeCombat } from './maquette.ts';
import type { Jet, Ton } from '../../../../../../src/hote/elements.ts';

/** Ce qu'une exposition modérée décide (LDB 19 l.47-53). */
const DECIDE = {
  libelle: 'Ce que le Test décide',
  issues: [{ issue: 'Échec', effet: '+2 Points' }, { issue: 'Succès Minime, 0 ou 1 DR', effet: '+1 Point' }, { issue: 'Succès, 2 DR et plus', effet: 'aucun' }],
};
const COUR: Cour = { etat: 'fin-victoire', videe: true };
const CORRUPTION = { points: 2, seuil: 6 };
/** Ce qu'elle décide, la ligne `tombee` désignée par le dé, de son ton. */
const decideAuDe = (tombee: number, ton: Ton) => entite('enjeu', DECIDE.libelle, DECIDE.issues.map((i, k) => puce(`issue/${k}`, i.issue, i.effet, null, k === tombee ? ton : 'neutre')));
/** Le jet tombé sous `test` (`de`), les Points gagnés, la phrase, la ligne tombée, les réserves de Berta ; la Résistance
 *  que le Talent ouvre ou non sur un échec (LDB 10 l.1016-1020), absente sans échec. */
const tombe = (nom: string, de: Jet, gain: number, issue: string, tombee: number, resistance: boolean | null, r: Reserves): EtatDeCombat<'fenetreDeCombat'> => ({
  nom, gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
  zones: zonesDeLaFenetre({
    'fenetre.titre': [ligne('titre', 'Corruption')],
    'fenetre.corps': [
      ligne('sujet', `Influence physique · Points de Corruption ${CORRUPTION.points} / ${CORRUPTION.seuil}`), { ...de, reserves: reservesDuJet(r) },
      ...(gain ? [consequence('corruption', 'Points de Corruption', `+${gain}`, 'echec', null)] : []), ligne('issue', issue), decideAuDe(tombee, de.ton),
    ],
    'fenetre.gestes': [
      ...boutonsDuJet(apresLeDe(r, { echec: de.ton === 'echec' }), 'corruption'),
      ...(resistance === null ? [] : [bouton('jetDeciderLIssue@corruption', 'Réussir d’office', { type: 'jetDeciderLIssue', args: ['corruption', 'reussite'] }, false, resistance ? null : 'Rien ne permet de décider l’issue de ce Test.')]),
    ],
  }),
});
/** Le jet de Résistance de Berta à l'exposition modérée, tombé sur un échec ; `talent`, sa Résistance (Corruption). */
const echec = (talent: boolean) => jetTombe('jet', 'berta', 'Résistance · Exposition modérée', 45, [70, 2], '−3', false, { modificateurs: talent ? [puce('resistance', 'Résistance (Corruption)', null)] : [] });
const CEDE = 'Berta cède à l’Influence corruptrice : 4 Points de Corruption sur 6.';

export default {
  etats: [
    {
      nom: 'test-de-corruption', gabarit: 'fenetreDeCombat', cour: COUR, combattants: COMBATTANTS, kit: 'fenetreDeCombat',
      zones: zonesDeLaFenetre({
        'fenetre.titre': [ligne('titre', 'Corruption')],
        'fenetre.corps': [
          jet('jet', {
            qui: COMBATTANTS.berta.nom, combattant: 'berta', libelle: 'Résistance · Exposition modérée', cible: '≤ 45', reserves: reservesDuJet(RESERVES.berta),
            page: entite('heros/berta', COMBATTANTS.berta.nom, [portrait('berta'), ligne('exposition', 'Exposition modérée'), jauge('corruption', 'Points de Corruption', CORRUPTION.points, CORRUPTION.seuil)]),
          }),
          ligne('nature', 'Nature de la Corruption'), ligne('sorte', 'Test simple'), decideAuDe(-1, 'neutre'),
        ],
        'fenetre.reglages': [regler('corruption', 'nature', 'Nature de la Corruption', [['Résistance', 'physique', { presse: true, detail: '≤ 45' }], ['Calme', 'spirituelle', { detail: '≤ 40' }]])],
        'fenetre.gestes': boutonsDuJet(avantLeDe(RESERVES.berta), 'corruption'),
      }),
    },
    tombe('test-de-corruption-tombe', echec(false), 2, CEDE, 0, false, RESERVES.berta),
    tombe('test-de-corruption-resistance', echec(true), 2, CEDE, 0, true, RESERVES.berta),
    tombe('test-de-corruption-resilience', jetTombe('jet', 'berta', 'Résistance · Je ne faillirai pas !', 45, [0, 1], '+4', true, {
      page: entite('resultat', 'Résultat imposé', [{ type: 'curseur', id: 'jetImposerLeResultat@corruption', ton: 'neutre', libelle: 'Résultat', valeur: 1, min: 1, max: 100, pas: 1, verbe: 'jetImposerLeResultat', arguments: ['corruption'], refus: null }]),
    }), 0, 'Berta choisit son résultat : l’Influence corruptrice ne la marque pas.', 2, null, { ...RESERVES.berta, resilience: RESERVES.berta.resilience - 1 }),
  ],
} satisfies Ecran;
