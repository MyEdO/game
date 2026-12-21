/**
 * L'accueil (#4411) : l'écran titre, la compagnie sur la crête au couchant ; les entrées de jeu, la dernière sauvegarde
 * que « Continuer » charge, les outils (`zonesDeLEcranTitre` et `zonesDeLAccueil`, `src/hote/accueil.ts`)
 * (`../../accueil-et-systeme.md`, section `accueil`).
 */
import { bouton, entite, ligne } from './elements.ts';
import type { Ecran, EtatDuKit } from './maquette.ts';
import { MAINTENANT, instantEnEntite } from './systeme.ts';

export default {
  etats: [
    {
      nom: 'accueil', gabarit: 'ouverture', kit: 'accueil',
      zones: {
        'accueil.titre': [entite('titre', 'Warhammer Fantasy', [ligne('sur', 'Jeu de rôle dans le Vieux Monde'), ligne('campagne', 'L’Ennemi Intérieur')])],
        'accueil.reprise': [{ ...bouton('continuer', 'Continuer', { charger: 'auto' }), icone: 'interface/jouer', page: instantEnEntite('reprise', MAINTENANT) }],
        'accueil.gestes': [
          { ...bouton('jouer', 'Jouer', { accueil: 'jouer' }), icone: 'scenario/voyage' },
          { ...bouton('salon', 'Jouer en ligne', { accueil: 'salon' }), icone: 'navigation/en-ligne' },
          { ...bouton('combat', 'Combat', { accueil: 'combat' }), icone: 'objet/arme', place: 'outils' },
          { ...bouton('atelier', 'Atelier', { accueil: 'atelier' }), icone: 'navigation/atelier', place: 'outils' },
          { ...bouton('editeur', 'Éditeur', { accueil: 'editeur' }), icone: 'interface/editer', place: 'outils' },
          { ...bouton('compendium', 'Compendium', { accueil: 'compendium' }), icone: 'navigation/compendium', place: 'outils' },
          { ...bouton('reglages', 'Options', { reglages: true }), icone: 'interface/reglages', place: 'outils' },
        ],
        'partie.gestes': [],
      },
    } satisfies EtatDuKit<'accueil', 'ouverture'>,
  ],
} satisfies Ecran;
