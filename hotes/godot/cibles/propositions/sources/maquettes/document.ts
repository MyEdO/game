/**
 * Le document (#4411) : l'avis placardé à La Diligence, remis à Mira et lu en carton au-dessus du bandeau ; consigné au
 * carnet, il s'y relit, et « Replier » ramène d'où l'on vient (`../../exploration-et-recit.md`, sections `document`,
 * `document-relu`).
 */
import type { Ligne } from '../../../../../../src/hote/elements.ts';
import { fermer } from './dome.ts';
import { entite, ligne, puce } from './elements.ts';
import { MIRA_MENE, scene } from './exploration.ts';
import type { Ecran, Exploration } from './maquette.ts';

/** L'avis, qui se relit à `consigne`, au dessin `icone`. */
const avis = (consigne: string, icone: string): Ligne => ({
  ...ligne('lecture', [
    'Son Excellence le Prince Héritier Hergard von Tasseninck de la Grande Principauté d’Ostland, fait savoir par la présente qu’il réside actuellement à Altdorf et souhaite s’attacher les services d’un groupe d’aventuriers chevronnés. L’engagement prendra effet dès que possible, pour une période indéterminée.',
    'Que les postulants soient avisés qu’il leur sera demandé d’entreprendre une mission des plus périlleuses dans les régions inexplorées des Montagnes Grises. L’objet de la mission est très délicat et la plus haute discrétion est impérative en ce qui concerne sa nature précise.',
    'La rémunération est négociable et dépendra de l’expérience des candidats, mais un minimum de 8 Couronnes par personne et par jour est assuré. De plus, une prime généreuse sera accordée une fois la mission accomplie. Couards, traînards et nains s’abstenir.',
  ].join('\n\n')),
  page: entite('avis', 'On recherche !', [
    ligne('provenance', 'Avis placardé à La Diligence'), ligne('provenance/lecteur', 'lu par Mira'), ligne('signature', 'Signé\nScribe personnel du Prince Héritier Hergard'),
    { ...puce('consigne', consigne, 'Carnet'), icone }, { ...puce('sceau', 'Sceau', null), icone: 'objet/bouclier' },
  ]),
});

/** L'avis `lecture` devant le panneau, dans la salle qui recule. */
const lu = (nom: string, lecture: Ligne): Exploration => scene(nom, { lieu: 'salle', groupeEn: 'avis', avis: true, recule: true }, {
  'fenetre.titre': [ligne('titre', 'On recherche !'), ligne('sous-titre', 'Aventuriers courageux !')],
  'fenetre.corps': [lecture], 'fenetre.gestes': [fermer('document', 'Replier')].map((b) => ({ ...b, focus: true })), 'groupe.heros': MIRA_MENE,
});

export default {
  etats: [
    lu('document', avis('Consigné au carnet : il se relit quand on veut.', 'navigation/journal')),
    lu('document-relu', avis('Relu depuis le carnet : « Replier » y ramène.', 'navigation/compendium')),
  ],
} satisfies Ecran;
