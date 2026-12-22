/**
 * Le dialogue (#4411) : Mira au comptoir de La Diligence, les réponses qu'elle peut faire à gauche, l'aubergiste et sa
 * réplique à droite ; une réponse demande un Test, une autre coûte (`../../exploration-et-recit.md`, section `dialogue`).
 */
import type { Bouton, Puce } from '../../../../../../src/hote/elements.ts';
import { bouton, entite, ligne, portrait, puce } from './elements.ts';
import { scene, soiree } from './exploration.ts';
import type { Ecran } from './maquette.ts';

/** La réponse `id` : ce qu'elle dit, le Test qu'elle demande ou ce qu'elle coûte. */
const reponse = (id: string, texte: string, ...faits: Puce[]): Bouton => ({ ...bouton(`reponse/${id}`, texte, { type: 'choisirUneReponse', args: [id] }), page: entite(id, texte, faits) });

export default {
  etats: [scene('dialogue', { lieu: 'salle', groupeEn: 'comptoir', survol: 'gustav' }, {
    'journal.lignes': soiree('Mira s’adresse à Gustav Fondleburger.'),
    'dialogue.heros': [entite('heros/mira', 'Mira', [portrait('mira'), ligne('mise', 'Portera le Test')])],
    'dialogue.orateur': [{ ...ligne('orateur', 'Gustav Fondleburger'), page: entite('gustav', 'Gustav Fondleburger', [portrait('gustav'), ligne('comme', 'Propriétaire de La Diligence')]) }],
    'dialogue.replique': [ligne('replique', '« La diligence d’Altdorf ? Elle repart demain à l’aube, si ses cochers tiennent debout d’ici là. Voyez ça avec eux, moi je ne vends que la bière et les lits. »')],
    'dialogue.reponses': [
      reponse('avis', 'Et cet avis placardé au mur, ce prince qui recrute ?'),
      reponse('prix', 'À quel prix cèdent-ils leurs places, entre nous ?', puce('test', 'Charme', 'Intermédiaire')),
      reponse('chopes', 'Servez-nous quatre chopes, et parlons.', puce('prix', 'Prix', '4 sc')),
      reponse('adieu', 'Nous verrons cela avec eux. Bonsoir.'),
    ],
  }, { survol: 'reponse/prix' })],
} satisfies Ecran;
