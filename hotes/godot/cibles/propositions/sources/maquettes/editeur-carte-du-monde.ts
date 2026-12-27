/**
 * L'éditeur de la carte du monde (#4411) : le même plan de travail, document « Carte du monde », en zones de l'éditeur
 * (`zonesDeLEditeur`, `src/hote/editeur/vues.ts`) ; les lieux, les routes et leurs outils ; la carte « La route d'Altdorf »,
 * ses lieux à leur place du projet ; l'inspecteur du lieu choisi
 * (`projets/jeu-de-role/campagnes/diligence/diligence-projet.json`, `worldMap`) (`../../outils.md`, section `editeur-carte-du-monde`).
 */
import { CADRE } from './editeur.ts';
import { bouton, choix, ligne } from './elements.ts';
import type { Ecran } from './maquette.ts';

const MODES = ['pied', 'diligence'];
/** La place de chaque lieu de la carte, en fractions du plan : celle de son point, et les bouts du tracé de ses routes. */
const POINTS: Record<string, { x: number; y: number }> = {
  'la-diligence': { x: 0.26, y: 0.68 }, 'route-principale': { x: 0.36, y: 0.59 }, 'auberge-des-sept-rayons': { x: 0.44, y: 0.51 }, altdorf: { x: 0.72, y: 0.26 },
};

export default {
  etats: [
    {
      nom: 'editeur-carte-du-monde', gabarit: 'edition', kit: 'edition',
      zones: {
        ...CADRE('carte', 'La route d’Altdorf'),
        'editeur.outils': [choix('outils', 'Outil', [
          bouton('outil/select', 'Sélection', { edition: { geste: 'outil', outil: { mode: 'selection' } } }, true),
          bouton('outil/lieu', 'Lieu', { edition: { geste: 'outil', outil: { mode: 'lieu' } } }),
          bouton('outil/chemin', 'Route', { edition: { geste: 'outil', outil: { mode: 'chemin' } } }),
          bouton('outil/epingler', 'Point d’intérêt', { edition: { geste: 'outil', outil: { mode: 'epingler' } } }),
        ])],
        'editeur.logique': [
          ligne('logique/lieu', 'Lieux (4)'),
          choix('logique/lieu/liste', 'Lieu', ['la-diligence', 'route-principale', 'auberge-des-sept-rayons', 'altdorf']
            .map((id) => bouton(`logique/lieu/${id}`, id, { edition: { geste: 'selectionner', porteur: { sorte: 'lieu', id } } }, id === 'la-diligence')), 'liste'),
          bouton('logique/lieu/ajouter', 'Ajouter un lieu', { edition: { geste: 'ajouter', sorte: 'lieu' } }),
          ligne('logique/route', 'Routes (3)'),
          choix('logique/route/liste', 'Route', ['route-la-diligence-route-principale', 'route-route-principale-sept-rayons', 'route-sept-rayons-altdorf']
            .map((id) => bouton(`logique/route/${id}`, id, { edition: { geste: 'selectionner', porteur: { sorte: 'route', id } } })), 'liste'),
          choix('logique/route/ajouter', 'Relier à', ['route-principale', 'auberge-des-sept-rayons', 'altdorf']
            .map((avec) => bouton(`logique/route/ajouter/${avec}`, `Relier à ${avec}`, { edition: { geste: 'ajouter', sorte: 'route', avec } })), 'liste'),
          ligne('logique/pose', 'Poses (0)'),
          ligne('logique/etendue', 'Zones du décor (0)'),
          ligne('logique/trace', 'Tracés (0)'),
          ligne('logique/region', 'Régions (0)'),
          bouton('logique/region/ajouter', 'Ajouter une région', { edition: { geste: 'ajouter', sorte: 'region' } }),
        ],
        'editeur.inspecteur': [
          bouton('lieu/plan', 'Plan du lieu', { edition: { geste: 'planDuLieu', lieu: 'la-diligence' } }),
          ligne('lieu/etablissements', 'Établissements (0)'),
          choix('lieu/etablissement/ajouter', 'Ajouter un établissement', [bouton('lieu/etablissement/ajouter/auberge', 'Auberge', { edition: { geste: 'ajouterEtablissement', kind: 'auberge' } })], 'liste'),
          {
            type: 'formulaire', id: 'valeur/label', libelle: 'Écrire', verbe: 'valeur', focus: false, refus: null, champs: [
              { type: 'fixe', id: 'valeur/label/porteur', nom: 'porteur', optionnel: false, valeur: { sorte: 'lieu', id: 'la-diligence' } },
              { type: 'fixe', id: 'valeur/label/chemin', nom: 'chemin', optionnel: false, valeur: ['label'] },
              { type: 'saisieTexte', id: 'valeur/label/valeur', ton: 'neutre', nom: 'valeur', optionnel: false, libelle: 'libellé', valeur: 'Auberge La Diligence' },
            ],
          },
          choix('valeur/scene/id', 'identifiant', [bouton('valeur/scene/id/"la-diligence"', 'La Diligence', { type: 'valeur', args: [{ sorte: 'lieu', id: 'la-diligence' }, ['scene', 'id'], 'la-diligence'] }, true)], 'liste'),
          choix('valeur/motif', 'symbole', ([['lieu/hameau', 'Hameau'], ['lieu/village', 'Village'], ['lieu/auberge', 'Auberge']] as const)
            .map(([motif, nom]) => bouton(`valeur/motif/"${motif}"`, nom, { type: 'valeur', args: [{ sorte: 'lieu', id: 'la-diligence' }, ['motif'], motif] }, motif === 'lieu/auberge')), 'liste'),
          bouton('valeur/motif/aucune', 'Aucune', { edition: { geste: 'valeur', porteur: { sorte: 'lieu', id: 'la-diligence' }, chemin: ['motif'] } }),
          bouton('lieu/supprimer', 'Supprimer', { edition: { geste: 'supprimer' } }),
        ],
        'editeur.carte': [{
          type: 'plan', id: 'carte/plan', unites: 100, cadre: { w: 100, h: 64 }, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 }, noms: null, ecran: null, niveaux: [1], pions: [],
          symbole: 0.042, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null,
          points: [
            { type: 'point', id: 'la-diligence', nom: 'Auberge La Diligence', ...POINTS['la-diligence'], ton: 'alerte', elements: [], symbole: 'lieu/auberge/1' },
            { type: 'point', id: 'route-principale', nom: 'La route principale', ...POINTS['route-principale'], ton: 'neutre', elements: [] },
            { type: 'point', id: 'auberge-des-sept-rayons', nom: 'Auberge des Sept Rayons', ...POINTS['auberge-des-sept-rayons'], ton: 'neutre', elements: [], symbole: 'lieu/auberge/1' },
            { type: 'point', id: 'altdorf', nom: 'Altdorf', ...POINTS.altdorf, ton: 'neutre', elements: [], symbole: 'lieu/capitale/1', bandeau: 'capitale' },
          ],
          traits: [['route-la-diligence-route-principale', 'la-diligence', 'route-principale'], ['route-route-principale-sept-rayons', 'route-principale', 'auberge-des-sept-rayons'], ['route-sept-rayons-altdorf', 'auberge-des-sept-rayons', 'altdorf']]
            .map(([id, de, vers]) => ({ id, de, vers, trace: [de, vers].map((n) => POINTS[n]), ton: 'neutre' })),
        }],
      },
      tenue: {
        plan: {
          volet: 'lieu', taille: '4 lieux · 3 routes',
          routes: [
            { id: 'route-la-diligence-route-principale', km: 40, from: { id: 'la-diligence' }, modes: MODES },
            { id: 'route-route-principale-sept-rayons', km: 35, from: { id: 'route-principale' }, modes: MODES },
            { id: 'route-sept-rayons-altdorf', km: 115, from: { id: 'auberge-des-sept-rayons' }, modes: MODES },
          ],
        },
      },
    },
  ],
} satisfies Ecran;
