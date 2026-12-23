/**
 * Le chapitre (#4411), sur son carton : `ouverture`, l'auberge-relais à la nuit tombante, le texte du chapitre et la
 * compagnie ; `fin`, Altdorf au petit matin, ce que le chapitre laisse (`deriveChapterRecap`, `src/noyau/chapitreRecap.ts`) et la fin de
 * séance qu'il ouvre. Titres, texte, objectifs et lieux : `projets/jeu-de-role/campagnes/diligence/diligence-projet.json`
 * (`narratif`, `setObjective`, `worldMap.places`) (`hotes/godot/cibles/propositions/accueil-et-systeme.md`, sections `ouverture-de-chapitre` et
 * `fin-de-chapitre`).
 */
import { groupeAuBandeau } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/compagnie.ts';
import { fermer, valider } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/dome.ts';
import { entite, ligne } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/elements.ts';
import type { Ecran } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/maquette.ts';
import { SEANCE } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/systeme.ts';

/** Les lignes `chapitre/<cle>/<rang>` de `textes` (`textesDuChapitre`, `src/hote/chapitre.ts`). */
const lignes = (cle: string, textes: string[]) => textes.map((texte, k) => ligne(`chapitre/${cle}/${k}`, texte));

export default {
  etats: [
    {
      nom: 'ouverture', gabarit: 'ouverture', kit: 'chapitre', decor: 'relais',
      zones: {
        'fenetre.titre': [ligne('titre', 'Ouverture')],
        'fenetre.corps': [
          ligne('chapitre/surtitre', 'Une campagne pour Warhammer Fantasy Roleplay'), ligne('chapitre/numero', 'Chapitre 1 — On recherche : aventuriers courageux'),
          ligne('chapitre/titre', 'L’Ennemi Intérieur'), ligne('chapitre/sousTitre', 'Tome 1 — L’Ennemi dans l’Ombre'),
          ligne('chapitre/recit', `Nos héros forment un groupe hétéroclite que la soif d’aventures a conduit à prendre la direction d’Altdorf, tout comme de nombreux habitants des campagnes et des bourgades de l’Empire. Altdorf, l’immense et trépidante capitale, où les rues sont pavées d’or et où tout est possible.

Certains Personnages se connaissent peut-être déjà ; les autres se rencontreront pour la première fois lorsqu’ils approcheront de l’auberge-relais la plus proche, nommée La Diligence.`),
        ],
        'chapitre.campagne': [], 'seance.heros': [], 'seance.groupe': [],
        'groupe.heros': groupeAuBandeau(true),
        'fenetre.gestes': [valider('ouverture', 'Commencer')],
      },
    },
    {
      nom: 'fin', gabarit: 'ouverture', kit: 'chapitre', decor: 'altdorf',
      zones: {
        'fenetre.titre': [ligne('titre', 'Fin de chapitre')],
        'fenetre.corps': [
          ligne('chapitre/titre', 'Chapitre 1 — la route d’Altdorf'), ligne('chapitre/sousTitre', 'Le reste du trajet n’a rien de remarquable : la compagnie arrive à Altdorf.'),
          { ...ligne('chapitre/px', '140 PX'), gain: '+140' },
          ligne('chapitre/chronique', 'Ce que la route retiendra'), ...lignes('objectif', ['Trouver une place à bord d’une diligence pour Altdorf.', 'Examiner les lieux de l’embuscade.', 'Se rendre à Altdorf.']),
          ligne('chapitre/tombes', 'Tombés en chemin'), ligne('chapitre/sansPerte', 'Aucune perte : la compagnie est entière.'),
          ligne('chapitre/lieux', 'Lieux révélés'), ...lignes('lieu', ['Auberge La Diligence', 'La route principale', 'Auberge des Sept Rayons', 'Altdorf']),
        ],
        'chapitre.campagne': [entite('campagne', 'L’Ennemi Intérieur', [ligne('tome', 'Tome 1 — L’Ennemi dans l’Ombre')])],
        ...SEANCE,
        'groupe.heros': groupeAuBandeau(true),
        'fenetre.gestes': [valider('finDeChapitre', 'Clore le chapitre'), fermer('finDeChapitre', 'Plus tard')],
      },
    },
  ],
} satisfies Ecran;
