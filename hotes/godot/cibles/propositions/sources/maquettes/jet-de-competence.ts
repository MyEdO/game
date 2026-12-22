/**
 * Le Test de compétence (#4411) : la réponse de Mira demande un Test de Charme ; le jet tombé, les gestes qui le
 * suivent et les réserves qu'ils dépensent (LDB 17 l.23-24, l.68), l'aubergiste en face
 * (`../../exploration-et-recit.md`, section `jet-de-competence`).
 */
import { RESERVES } from './compagnie.ts';
import { apresLeDe, boutonsDuJet, reservesDuJet } from './dome.ts';
import { entite, jet, journalDuLieu, ligne, portrait } from './elements.ts';
import { scene } from './exploration.ts';
import type { Ecran } from './maquette.ts';

export default {
  etats: [scene('jet-de-competence', { lieu: 'salle', groupeEn: 'comptoir', survol: 'gustav' }, {
    'journal.lignes': journalDuLieu(null, ['Le groupe entre dans la salle commune.', 'Mira s’adresse à Gustav Fondleburger.', 'Mira tente de charmer Gustav Fondleburger.']),
    'fenetre.titre': [ligne('titre', 'Test de Charme')],
    'fenetre.corps': [
      jet('jet', { qui: 'Mira', combattant: 'mira', libelle: 'Charme', cible: '≤ 43', resultat: '27', dr: 'DR +2', verdict: 'Réussite', ton: 'reussite', reserves: reservesDuJet(RESERVES.mira) }),
      entite('autre/gustav', 'Gustav Fondleburger', [portrait('gustav'), ligne('comme', 'Interlocuteur'), ligne('replique', '« À quel prix cèdent-ils leurs places, entre nous ? »')]),
      ligne('sujet', 'Test de Charme · Intermédiaire (+0)'),
      ligne('issue', 'Gustav se laisse amadouer et baisse la voix.'),
    ],
    'fenetre.gestes': boutonsDuJet(apresLeDe(RESERVES.mira), 'dialogue'),
  })],
} satisfies Ecran;
