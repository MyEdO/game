/**
 * La nouvelle partie (#4411) : composer le groupe et choisir la campagne, dans la salle commune d'une auberge-relais
 * (`zonesDeLaPartie`, `src/hote/groupe.ts` ; `src/data/pregens.json`, `campagnes`, `projets/jeu-de-role/campagnes/index.ts`)
 * (`hotes/godot/cibles/propositions/accueil-et-systeme.md`, section `nouvelle-partie`). États : `pretires` ; `roster`,
 * l'onglet « Mes personnages », « Exporter » et « Supprimer » sous « Recruter » (`groupe.roster`, `src/hote/groupe.ts`) ; `coop`, le siège de la place libre (`siegesOfferts`, `src/noyau/sieges.ts`).
 */
import { groupe } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/compagnie.ts';
import type { Ecran, NouvellePartie, Voyageur } from '../../../../hotes/godot/cibles/propositions/sources/maquettes/maquette.ts';

const PRETIRES: Voyageur[] = [
  { id: 'wanda', nom: 'Wanda Weltschmertz', carriere: 'Sorcière' },
  { id: 'kirsten', nom: 'Kirsten Krank', carriere: 'Voleuse' },
  { id: 'harbull', nom: 'Harbull Piedvelu', carriere: 'Herboriste', vise: true },
  { id: 'sigrid', nom: 'Sigrid Sommerfeld', carriere: 'Prêtresse' },
  { id: 'malmir', nom: 'Malmir Giluviel', carriere: 'Saltimbanque' },
];
const MES_PERSONNAGES: Voyageur[] = [
  { id: 'kirsten', nom: 'Astrid Holz', carriere: 'Artiste' },
  { id: 'harbull', nom: 'Odo Brandebouc', carriere: 'Batelier', vise: true },
  { id: 'sigrid', nom: 'Greta Vogt', carriere: 'Soldate' },
];
const NOUVELLE_PARTIE: Omit<NouvellePartie, 'nom' | 'onglet' | 'salle' | 'libre'> = {
  gabarit: 'gestion', decor: 'compagnie', titre: { nom: 'La Compagnie', sous: 'Composer le groupe', places: { n: 3, sur: 4 } },
  campagne: {
    sur: 'On recherche : aventuriers courageux', nom: 'L’Ennemi Intérieur', chapitre: 'Chapitre 1 : la route d’Altdorf', genre: 'route',
    texte: 'Les Personnages se forment à l’auberge-relais La Diligence, à deux jours d’Altdorf, et cherchent une place à bord d’une diligence pour la capitale.',
  },
  campagnes: [
    { id: 'barge-du-sel', nom: 'La Barge du Sel', genre: 'fleuve' }, { id: 'loup-et-saumure', nom: 'Le Loup et la Saumure', genre: 'fleuve' },
    { id: 'arene', nom: 'L’Arène', genre: 'arene' },
  ],
  groupe: groupe().slice(0, 3),
};
const LIBRE = { nom: 'Place libre', sous: 'Un voyageur, ou personne' };

export default {
  etats: [
    { ...NOUVELLE_PARTIE, nom: 'pretires', onglet: 'pretires', salle: { voyageurs: PRETIRES, total: 15 }, libre: { ...LIBRE, dit: 'Le groupe peut partir à trois.' } },
    { ...NOUVELLE_PARTIE, nom: 'roster', onglet: 'roster', salle: { voyageurs: MES_PERSONNAGES, total: 3 }, libre: { ...LIBRE, dit: 'Le groupe peut partir à trois.' }, modifier: true },
    { ...NOUVELLE_PARTIE, nom: 'coeur', onglet: 'pretires', salle: { voyageurs: PRETIRES, total: 15 }, libre: { ...LIBRE, dit: 'Le groupe peut partir à trois.' }, coeur: { valeurs: ['4e', '5e'], tenue: 0 } },
    { ...NOUVELLE_PARTIE, nom: 'coop', onglet: 'pretires', salle: { voyageurs: PRETIRES, total: 15 }, libre: { ...LIBRE, siege: { valeurs: ['Vous', 'Lena', 'Otto'], tenue: 1 } }, modifier: true },
  ],
} satisfies Ecran;
