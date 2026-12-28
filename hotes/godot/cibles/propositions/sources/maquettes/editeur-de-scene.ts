/**
 * L'éditeur de scène (#4411) : un plan de travail, pas un lieu, en zones de l'éditeur (`zonesDeLEditeur`,
 * `src/hote/editeur/vues.ts`) (`../../outils.md`, sections `editeur-scene`, `editeur-outil-terrain`, `editeur-supprimer`).
 * États : `porte`, une porte choisie et son inspecteur ; `outil-terrain`, l'outil « Terrain » armé, ses options à la
 * place de l'inspecteur ; `supprimer`, un personnage choisi et son « Supprimer », « Retirer cette couche » fermée pour
 * le rez. Sous le plan, une esquisse (`decor`).
 */
import type { ZonesDeLEditeur } from '../../../../../../src/hote/editeur/zones.ts';
import type { Bouton, Choix } from '../../../../../../src/hote/elements.ts';
import { CADRE } from './editeur.ts';
import { bouton, choix, ligne } from './elements.ts';
import type { Ecran, EtatDEdition } from './maquette.ts';

/** Les outils de la scène, `arme` pressé. */
const OUTILS = (arme: string): Choix[] => [choix('outils', 'Outil', [
  bouton('outil/select', 'Sélection', { edition: { geste: 'outil', outil: { mode: 'selection' } } }),
  bouton('outil/tile', 'Terrain', { edition: { geste: 'outil', outil: { mode: 'terrain', terrain: 'pave' } } }),
  bouton('outil/height', 'Hauteur', { edition: { geste: 'outil', outil: { mode: 'hauteur', metres: 0 } } }),
  bouton('outil/wall', 'Murs', { edition: { geste: 'outil', outil: { mode: 'arete', paint: 'wall' } } }),
  bouton('outil/stair', 'Volée', { edition: { geste: 'outil', outil: { mode: 'escalier', toZ: 1 } } }),
  bouton('outil/crenellated', 'Crénelage', { edition: { geste: 'outil', outil: { mode: 'crenelage', apparence: 'mur-en-pierre' } } }),
  bouton('outil/prop', 'Décor', { edition: { geste: 'outil', outil: { mode: 'entite', kind: 'prop', ref: 'feu-camp' } } }),
  bouton('outil/personnage', 'Personnage', { edition: { geste: 'outil', outil: { mode: 'entite', kind: 'personnage', ref: 'citadin' } } }),
  bouton('outil/navire', 'Navire', { edition: { geste: 'outil', outil: { mode: 'navire', ref: 'barge-fluviale', cap: 'N' } } }),
  bouton('outil/emplacement', 'Emplacement de siège', { edition: { geste: 'outil', outil: { mode: 'emplacement', trappingId: 'baliste' } } }),
  bouton('outil/heroStart', 'Départ', { edition: { geste: 'outil', outil: { mode: 'entite', kind: 'heroStart' } } }),
  bouton('outil/entry', 'Entrée', { edition: { geste: 'outil', outil: { mode: 'entree' } } }),
  bouton('outil/architecture', 'Architecture', { edition: { geste: 'outil', outil: { mode: 'architecture', action: 'selection' } } }),
  bouton('outil/zone', 'Zone', { edition: { geste: 'outil', outil: { mode: 'zone', zone: 'room' } } }),
  bouton('outil/erase', 'Gomme', { edition: { geste: 'outil', outil: { mode: 'gomme' } } }),
].map((b): Bouton => ({ ...b, presse: b.id === arme })))];

/** Les terrains du système, chacun son id et son nom. */
const TERRAINS = [
  ['bois', 'Sous-bois'], ['boue', 'Boue'], ['cendre', 'Cendre'], ['coque-sous-pont', 'Coque sous les ponts'], ['dalle', 'Dallage'], ['eau', 'Eau'], ['fosse', 'Fosse'], ['herbe', 'Herbe'],
  ['lave', 'Lave'], ['marbre', 'Marbre'], ['mur', 'Mur'], ['neige', 'Neige'], ['ossuaire', 'Ossuaire'], ['pave', 'Pavés'], ['pierre', 'Pierre'],
  ['plancher', 'Plancher'], ['planches', 'Planches'], ['porte', 'Porte'], ['roche', 'Roche'], ['route', 'Chemin'], ['sable', 'Sable'],
  ['sang', 'Sol ensanglanté'], ['sol', 'Sol nu'], ['terre', 'Terre battue'], ['tourbe', 'Tourbe'], ['vide', 'Vide (étage)'],
] as const;

/** L'état `nom` de la scène La Diligence, au volet `volet`, l'outil `outil` armé : ses scènes, ses outils, ses couches,
 *  le presse-papier, les zones propres à l'état (`zones`), l'esquisse sous le plan (`decor`) ; au plan, le nord et la
 *  taille de la scène. */
const SCENE = (nom: string, volet: string, outil: string, zones: Partial<ZonesDeLEditeur>, decor: EtatDEdition['decor']): EtatDEdition => ({
  nom, gabarit: 'edition', kit: 'edition', decor,
  zones: {
    ...CADRE('scene', 'La Diligence'),
    'editeur.scenes': [
      choix('scenes', '4 scène(s) au projet', ([['la-diligence', 'La Diligence'], ['altdorf-porte-du-loup', 'Altdorf — la porte du Loup'], ['route-principale-virage', 'La route principale — le virage'], ['auberge-des-sept-rayons', 'Auberge des Sept Rayons']] as const)
        .map(([id, libelle]) => bouton(`scenes/${id}`, libelle, { edition: { geste: 'scenes', quoi: 'aller', id } }, id === 'la-diligence')), 'liste'),
      bouton('scenes/ajouter', 'Nouvelle scène', { edition: { geste: 'scenes', quoi: 'ajouter' } }),
      bouton('scenes/dupliquer', 'Dupliquer la scène', { edition: { geste: 'scenes', quoi: 'dupliquer' } }),
      bouton('scenes/retirer', 'Retirer la scène', { edition: { geste: 'scenes', quoi: 'retirer' } }),
    ],
    'editeur.outils': OUTILS(outil),
    'editeur.couches': [
      choix('couches', 'Couche', [bouton('couche/0', 'Couche 0', { edition: { geste: 'couche', z: 0 } }, true), bouton('couche/1', 'Couche 1', { edition: { geste: 'couche', z: 1 } })]),
      bouton('couche/ajouter', 'Ajouter une couche', { edition: { geste: 'ajouterCouche' } }),
      bouton('couche/retirer', 'Retirer cette couche', { edition: { geste: 'retirerCouche' } }, false, 'Le rez ne se retire pas'),
    ],
    'editeur.presse': [
      bouton('copier', 'Copier', { edition: { geste: 'copier' } }),
      bouton('coller', 'Coller', { edition: { geste: 'coller' } }, false, 'Rien de copié'),
      bouton('dupliquer', 'Dupliquer', { edition: { geste: 'dupliquer' } }),
    ],
    'editeur.logique': [
      ligne('logique/declencheur', 'Déclencheurs (1)'),
      choix('logique/declencheur/liste', 'Déclencheur', [bouton('logique/declencheur/edo-ch1-arrivee-relais', 'edo-ch1-arrivee-relais', { edition: { geste: 'selectionner', porteur: { sorte: 'declencheur', id: 'edo-ch1-arrivee-relais' } } })], 'liste'),
      ligne('logique/dialogue', 'Dialogues (0)'),
      bouton('logique/dialogue/ajouter', 'Ajouter un dialogue', { edition: { geste: 'ajouter', sorte: 'dialogue' } }),
      ligne('logique/rencontre', 'Rencontres (0)'),
      bouton('logique/rencontre/ajouter', 'Ajouter une rencontre', { edition: { geste: 'ajouter', sorte: 'rencontre' } }),
    ],
    ...zones,
  },
  tenue: { plan: { volet, nord: 0, taille: '32 × 38 cases · 22 entités' } },
});

export default {
  etats: [
    SCENE('porte', 'scenes', 'outil/select', {
      'editeur.pointee': [ligne('arete', 'Arête 14, 8 E · couche 0 · porte · Mur à ossature en bois')],
      'editeur.inspecteur': [
        choix('arete/sorte', 'Type', [
          bouton('arete/cloison', 'Cloison', { edition: { geste: 'arete', patch: { door: null, closed: null } } }),
          bouton('arete/porte', 'Porte', { edition: { geste: 'arete', patch: { door: true } } }, true),
        ]),
        bouton('arete/fermee', 'Fermée au départ', { edition: { geste: 'arete', patch: { closed: false } } }, true),
        bouton('arete/secrete', 'Porte secrète', { edition: { geste: 'arete', brouillon: { secret: {} } } }),
        choix('arete/structure', 'Matériau', [
          bouton('arete/structure/defaut', 'Par défaut', { edition: { geste: 'arete', patch: { structure: null } } }),
          bouton('arete/structure/mur-a-ossature-en-bois', 'Mur à ossature en bois', { edition: { geste: 'arete', patch: { structure: 'mur-a-ossature-en-bois' } } }, true),
        ], 'liste'),
        choix('arete/apparence', 'Apparence', [
          bouton('arete/apparence/derivee', 'Dérivée de la structure', { edition: { geste: 'arete', patch: { appearance: null } } }, true),
          bouton('arete/apparence/mur-a-ossature-en-bois', 'Mur à ossature en bois', { edition: { geste: 'arete', patch: { appearance: 'mur-a-ossature-en-bois' } } }),
        ], 'liste'),
        choix('arete/escalade', 'Escaladable', [
          bouton('arete/escalade/non', 'Non', { edition: { geste: 'arete', patch: { climb: null } } }, true),
          bouton('arete/escalade/echelle', 'Échelle', { edition: { geste: 'arete', patch: { climb: { kind: 'ladder' } } } }),
          bouton('arete/escalade/paroi', 'Paroi', { edition: { geste: 'arete', patch: { climb: { kind: 'surface' } } } }),
        ]),
        bouton('arete/supprimer', 'Supprimer', { edition: { geste: 'supprimer' } }),
      ],
    }, { porte: true }),
    SCENE('outil-terrain', 'outil', 'outil/tile', {
      'editeur.pointee': [ligne('pointee', 'Case 10, 16 · couche 0 · Terre battue · 0 m')],
      'editeur.options': [
        choix('pinceau', 'Pinceau', [
          bouton('pinceau/1', '1×1', { edition: { geste: 'pinceau', taille: 1 } }),
          bouton('pinceau/3', '3×3', { edition: { geste: 'pinceau', taille: 3 } }, true),
          bouton('pinceau/5', '5×5', { edition: { geste: 'pinceau', taille: 5 } }),
          bouton('pinceau/rectangle', 'Rectangle', { edition: { geste: 'rectangle', actif: true } }),
        ]),
        choix('terrains', 'Terrains', TERRAINS.map(([id, libelle]) => bouton(`terrain/${id}`, libelle, { edition: { geste: 'outil', outil: { mode: 'terrain', terrain: id } } }, id === 'pave')), 'liste'),
      ],
    }, { pinceau: 3 }),
    SCENE('supprimer', 'scenes', 'outil/select', {
      'editeur.pointee': [ligne('entite', 'Personnage « Gustav » · case 12, 8 · couche 0')],
      'editeur.inspecteur': [
        { type: 'formulaire', id: 'nommer', libelle: 'Renommer', verbe: 'nommer', focus: false, refus: null, champs: [{ type: 'saisieTexte', id: 'nommer/nom', ton: 'neutre', nom: 'nom', optionnel: true, libelle: 'Nom', valeur: 'Gustav' }] },
        choix('entite/type', 'Fiche', [
          bouton('entite/type/humain', 'Humain', { edition: { geste: 'entite', patch: { ref: 'humain' } } }),
          bouton('entite/type/citadin', 'Citadin', { edition: { geste: 'entite', patch: { ref: 'citadin' } } }, true),
        ], 'liste'),
        choix('entite/cap', 'Orientation', ([['N', 'Nord'], ['NE', 'Nord-Est'], ['E', 'Est'], ['SE', 'Sud-Est'], ['S', 'Sud'], ['SO', 'Sud-Ouest'], ['O', 'Ouest'], ['NO', 'Nord-Ouest']] as const)
          .map(([cap, libelle]) => bouton(`entite/cap/${cap}`, libelle, { edition: { geste: 'entite', patch: { facing: cap } } }, cap === 'S'))),
        choix('entite/couche', 'Couche', [bouton('entite/couche/0', 'Couche 0', { edition: { geste: 'entite', patch: { z: 0 } } }, true), bouton('entite/couche/1', 'Couche 1', { edition: { geste: 'entite', patch: { z: 1 } } })]),
        ligne('inventaire', 'Aucun objet dans l’inventaire.'),
        choix('inventaire/ajouter', 'Ajouter un objet à l’inventaire', [bouton('inventaire/ajouter/baton-de-combat', 'Bâton de combat', { edition: { geste: 'entite', patch: { objet: { ajouter: 'baton-de-combat' } } } })], 'liste'),
        choix('carriere/ajouter', 'Ajouter une carrière', [bouton('carriere/ajouter/bourgeois', 'Bourgeois', { edition: { geste: 'entite', patch: { parcours: { carrieres: { bourgeois: 1 } } } } })], 'liste'),
        bouton('rencontre/neuve', 'Enrôler dans une nouvelle rencontre', { edition: { geste: 'membre', patch: { rencontre: null, enrole: true } } }),
        { type: 'formulaire', id: 'troupe', libelle: 'Poser une troupe', verbe: 'troupe', focus: false, refus: null, champs: [{ type: 'saisieNombre', id: 'troupe/nombre', ton: 'neutre', nom: 'nombre', optionnel: false, libelle: 'Copies', valeur: 3, min: 2, max: 30, pas: 1 }] },
        ligne('entite/couvre', 'Aucune entrée de fiche couverte.'),
        bouton('entite/supprimer', 'Supprimer', { edition: { geste: 'supprimer' } }),
      ],
    }, { personnage: 'Gustav' }),
  ],
} satisfies Ecran;
