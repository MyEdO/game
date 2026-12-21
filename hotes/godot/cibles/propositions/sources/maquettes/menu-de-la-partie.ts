/**
 * Le menu de la partie (#4411) : la pause, par-dessus le jeu assombri, la colonne de l'accueil
 * (`zonesDeLaPartie`, `src/hote/groupe.ts`, et `zonesDeLaPause`, `src/hote/sauvegardes.ts` ; la fin de séance s'ouvre par
 * le scénario, #5295) (`../../accueil-et-systeme.md`, section `menu-de-la-partie`).
 */
import { bouton, entite, ligne } from './elements.ts';
import type { Ecran, EtatDuKit } from './maquette.ts';
import { MAINTENANT, instantEnEntite } from './systeme.ts';

export default {
  etats: [
    {
      nom: 'menu-de-la-partie', gabarit: 'ouverture', kit: 'menu',
      zones: {
        'partie.menu': [{ ...entite('menu', 'Menu de la partie', [{ type: 'icone', id: 'icone', icone: 'interface/reglages' }]), page: instantEnEntite('instant', MAINTENANT) }],
        'partie.gestes': [
          { ...bouton('sauvegardes', 'Sauvegardes', { sauvegardes: true }), icone: 'fichier/enregistrer' },
          { ...bouton('reglages', 'Options', { reglages: true }), icone: 'interface/reglages' },
          { ...bouton('salon', 'Jouer en ligne', { salon: true }), icone: 'navigation/en-ligne' },
          { ...bouton('quitter', 'Quitter la partie', { quitter: true }), icone: 'interface/sortir' },
        ],
        'partie.pause': [ligne('sur', 'Partie en pause'), ligne('auto', 'Dernière sauvegarde automatique à 18:05.')],
      },
      tenue: { geste: { id: 'reprendre', libelle: 'Reprendre', refus: null, icone: 'interface/jouer' } },
    } satisfies EtatDuKit<'menu', 'ouverture'>,
  ],
} satisfies Ecran;
