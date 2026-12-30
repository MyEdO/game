/**
 * Les sauvegardes (#4411) : les feuillets du carnet de route posés sur la table, l'automatique d'abord ; un feuillet dit
 * ce que la sauvegarde porte (`SaveGame`, `src/noyau/persistance/formeDeLaSave.ts`) (`../../accueil-et-systeme.md`, section
 * `sauvegardes`). États : `sauvegardes` ; `combat`, « Sauvegarder » fermé en plein combat, la raison au survol
 * (`MESSAGE_DU_REFUS`, `src/hote/sauvegardes.ts`).
 */
import type { Entite } from '../../../../../../src/hote/elements.ts';
import type { AnySlot } from '../../../../../../src/hote/sauvegardes.ts';
import { bouton, entite, ligne } from './elements.ts';
import type { Ecran, EtatDuKit, Instant } from './maquette.ts';
import { MAINTENANT, instantEnEntite } from './systeme.ts';

/** L'emplacement `slot` sous son nom (`zonesDesSauvegardes`, `src/hote/sauvegardes.ts`) : la sauvegarde qu'il porte en
 *  page (son instant de jeu, le moment réel `le`), ou sa ligne « vide » ; « Charger » s'il en porte une, joué à
 *  l'Entrée s'il est `vise` ; « Sauvegarder » sur un emplacement manuel, fermé de `refus`. */
const emplacement = (slot: Exclude<AnySlot, 'halte'>, nom: string, porte: { instant: Instant; le: string } | null, refus: string | null, vise = false): Entite => {
  const page = porte && instantEnEntite(`sauvegarde/${slot}`, porte.instant);
  return {
    ...entite(`emplacement/${slot}`, nom, [
      ligne('fiche', page && porte ? [page.nom, ...page.elements.map((l) => l.texte), porte.le].join(' · ') : '— vide —'),
      ...(porte ? [{ ...bouton(`charger/${slot}`, 'Charger', { charger: slot }), focus: vise }] : []),
      ...(slot === 'auto' ? [] : [bouton(`sauvegarder/${slot}`, 'Sauvegarder', { sauvegarder: slot }, false, refus)]),
    ]),
    ...(page && porte ? { page: { ...page, elements: [...page.elements, ligne('le', `Sauvegardée le ${porte.le}`)] } } : {}),
  };
};

/** L'état `nom` : les quatre emplacements, « Sauvegarder » fermé de `refus`, l'élément `survol` sous le curseur. */
const etat = (nom: string, refus: string | null = null, survol?: string): EtatDuKit<'sauvegardes', 'gestion'> => ({
  nom, gabarit: 'gestion', kit: 'sauvegardes', ...(survol ? { survol } : {}),
  zones: {
    'partie.menu': [{ ...entite('menu', 'Menu de la partie', [{ type: 'icone', id: 'icone', icone: 'interface/reglages' }]), page: instantEnEntite('instant', MAINTENANT) }],
    'sauvegardes.emplacements': [
      emplacement('auto', 'Emplacement automatique', { instant: { ...MAINTENANT, heure: '18:05' }, le: '16/11/2026 21:48' }, refus, true),
      emplacement(1, 'Emplacement 1', { instant: { lieu: 'La route de Weissbruck', jour: 12, mois: 'Pflugzeit', annee: 2512, heure: '15:40' }, le: '15/11/2026 23:12' }, refus),
      emplacement(2, 'Emplacement 2', { instant: { lieu: 'Auberge La Diligence', jour: 33, mois: 'Jahrdrung', annee: 2512, heure: '21:30' }, le: '13/11/2026 20:05' }, refus),
      emplacement(3, 'Emplacement 3', null, refus),
    ],
    'sauvegardes.avis': [ligne('retrait/3', 'Emplacement 3 : sauvegarde d’un autre format, retirée.', 'alerte')],
    'sauvegardes.gestes': [bouton('fermer', 'Fermer', { sauvegardes: false })],
  },
});

export default {
  etats: [etat('sauvegardes'), etat('combat', 'Impossible de sauvegarder en plein combat.', 'sauvegarder/1')],
} satisfies Ecran;
