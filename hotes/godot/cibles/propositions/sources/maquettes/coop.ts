/**
 * La coop (#4411) : la tablée de l'auberge, un siège par joueur, l'hôte et jusqu'à trois invités (`../../outils.md`,
 * sections `coop-ouvrir` et `coop-salon`). États : `ouvrir`, aucune partie ouverte, rejoindre par le code ou héberger ;
 * `salon`, l'hôte en session partage le code et attribue les héros et le rôle de Maître du Jeu aux sièges.
 */
import type { Choix, Formulaire, JoueurDuSalon, Ligne } from '../../../../../../src/hote/elements.ts';
import { bouton, choix, ligne } from './elements.ts';
import type { Ecran } from './maquette.ts';

const CODE = 'K7M2QX';
/** Les joueurs, chacun à son siège, et les héros qu'ils tiennent. */
const JOUEURS: JoueurDuSalon[] = [
  { nom: 'Karl', qualite: 'Hôte · vous', hote: true, vous: true, absent: false, heros: [{ id: 'bjorn', carriere: 'Chasseur' }, { id: 'aldric', carriere: 'Érudit' }] },
  { nom: 'Lena', qualite: 'Invitée', hote: false, vous: false, absent: false, heros: [{ id: 'mira', carriere: 'Éclaireuse' }] },
  { nom: 'Otto', qualite: 'Reconnexion…', hote: false, vous: false, absent: true, heros: [{ id: 'greta', carriere: 'Soldate' }] },
];
const NOMS = { bjorn: 'Bjorn', mira: 'Mira', aldric: 'Aldric', greta: 'Greta Hartmann' };

/** Le formulaire `verbe` du salon, une saisie de texte par champ (`formulaire`, `src/hote/salon.ts`). */
const formulaire = (verbe: string, libelle: string, refus: string | null, champs: [nom: string, libelle: string, valeur: string][]): Formulaire => ({
  type: 'formulaire', id: verbe, libelle, verbe, focus: false, refus,
  champs: champs.map(([nom, l, valeur]) => ({ type: 'saisieTexte', id: `${verbe}/${nom}`, ton: 'neutre', nom, optionnel: false, libelle: l, valeur })),
});
/** Le siège `seat` de la table (`salon.etat`). */
const siege = (j: JoueurDuSalon, seat: number): Ligne => ({ ...ligne(`siege/${seat}`, `${j.nom}${j.vous ? ' (vous)' : ''}${j.absent ? ' — reconnexion…' : ''}`, j.absent ? 'alerte' : 'neutre'), joueur: j });
/** L'offre `id` : un siège par joueur, celui que `tient` désigne pressé (`salon.sieges`). */
const offre = (id: string, nom: string, tient: (j: JoueurDuSalon) => boolean): Choix =>
  choix(id, nom, JOUEURS.map((j, seat) => bouton(`${id}/${seat}`, j.nom, { type: 'affecterLeHerosAuSiege', args: [id, seat] }, tient(j))));
const maitre = offre('mj', 'Maître du Jeu', () => false);
const fermer = bouton('fermer', 'Fermer', { salon: false });

export default {
  etats: [
    {
      nom: 'ouvrir', gabarit: 'gestion', kit: 'salon', tenue: { enSaisie: true },
      zones: {
        'salon.etat': [],
        'salon.gestes': [
          formulaire('heberger', 'Héberger', 'Ouvrez une partie pour l’héberger.', [['nom', 'Votre nom', '']]),
          formulaire('rejoindre', 'Rejoindre', null, [['code', 'Code de la partie', CODE], ['nom', 'Votre nom', 'Lena']]),
          fermer,
        ],
        'salon.sieges': [],
      },
    },
    {
      nom: 'salon', gabarit: 'gestion', kit: 'salon',
      zones: {
        'salon.etat': [{ ...ligne('code', `Partie ${CODE}`), code: CODE }, ...JOUEURS.map(siege)],
        'salon.gestes': [bouton('quitter', 'Quitter le salon', { salon: 'quitter' }), fermer],
        'salon.sieges': [
          ...Object.entries(NOMS).map(([id, nom]) => offre(`heros/${id}`, nom, (j) => j.heros.some((h) => h.id === id))),
          { ...maitre, valeurs: [bouton('mj/ia', 'IA (aucun meneur de jeu)', { type: 'affecterLeSiegeMJ', args: [null] }, true), ...maitre.valeurs] },
        ],
      },
    },
  ],
} satisfies Ecran;
