/**
 * La nouvelle partie (#4411, #5236) : composer le groupe et choisir la campagne, dans la salle commune d'une
 * auberge-relais, en zones de l'hôte (`zonesDeLaPartie`, `src/hote/groupe.ts` ; `zonesDeLaCreation`,
 * `src/hote/creation.ts` ; `herosDuGroupe`, `src/hote/ecran.ts` ; `zonesDuSalon`, `src/hote/salon.ts`)
 * (`../../accueil-et-systeme.md`, section `nouvelle-partie`). États : `pretires` ;
 * `roster`, les héros du roster, chacun « Recruter », « Supprimer », « Exporter » ; `coop`, chez l'hôte d'une session,
 * le siège de chaque héros, de la place libre et du pilotage du monde (`siegesOfferts`, `src/noyau/sieges.ts`).
 */
import { groupe } from './compagnie.ts';
import type { Compagnie, Ecran } from './maquette.ts';

type Zones = Compagnie['zones'];
type Bouton = Zones['groupe.import'][number];
type Entite = Zones['groupe.heros'][number];

const bouton = (id: string, libelle: string, jeu: Bouton['jeu'], presse = false): Bouton => ({ type: 'bouton', id, libelle, jeu, presse, focus: false, detail: null, touche: null, refus: null });
const ligne = (id: string, texte: string) => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null }) as const;
const jauge = (id: string, libelle: string, courant: number, max: number) => ({ type: 'jauge', id, ton: 'neutre', libelle, courant, max, texte: `${courant} / ${max}` }) as const;
const puce = (id: string, libelle: string, valeur: string) => ({ type: 'puce', id, ton: 'neutre', libelle, valeur, detail: null, jeu: null }) as const;
/** L'entité d'un héros que le groupe recrute : son nom, son espèce et sa carrière, puis ses boutons. */
const carte = (id: string, nom: string, espece: string, carriere: string, boutons: Bouton[]): Entite => ({ type: 'entite', id, ton: 'neutre', nom, elements: [ligne('fiche', `${espece} · ${carriere}`), ...boutons] });

const PRETIRES = ([
  ['wanda-weltschmertz', 'Wanda Weltschmertz', 'Humains (Reiklander)', 'Sorcière'],
  ['kirsten-krank', 'Kirsten Krank', 'Humains (Reiklander)', 'Voleuse'],
  ['harbull-piedvelu', 'Harbull Piedvelu', 'Halflings', 'Herboriste'],
  ['sigrid-sommerfeld', 'Sigrid Sommerfeld', 'Humains (Reiklander)', 'Hors-la-loi'],
  ['malmir-giluviel', 'Malmir Giluviel', 'Elfes sylvains', 'Saltimbanque'],
] as const).map(([id, nom, espece, carriere]) => carte(`pretire/${id}`, nom, espece, carriere, [bouton(`recruter/${id}`, 'Recruter', { type: 'recruterLeHeros', args: [{ pretire: id }] })]));

const ROSTER = ([
  ['astrid-holz', 'Astrid Holz', 'Humains (Reiklander)', 'Artiste'],
  ['odo-brandebouc', 'Odo Brandebouc', 'Halflings', 'Batelier'],
  ['greta-vogt', 'Greta Vogt', 'Humains (Reiklander)', 'Soldate'],
] as const).map(([id, nom, espece, carriere]) => carte(`roster/${id}`, nom, espece, carriere, [
  bouton(`recruter/${id}`, 'Recruter', { roster: { recruter: id } }),
  bouton(`retirer/${id}`, 'Supprimer', { roster: { retirer: id } }),
  bouton(`exporter/${id}`, 'Exporter', { roster: { exporter: id } }),
]));

const GROUPE = groupe().slice(0, 3);

const ZONES: Zones = {
  'groupe.titre': [{ type: 'entite', id: 'compagnie', ton: 'neutre', nom: 'La Compagnie', elements: [ligne('sous', 'Composer le groupe'), jauge('places', 'Places', GROUPE.length, 4), puce('bourse', 'Bourse', '7 CO 4/6')] }],
  'groupe.candidats': [],
  'groupe.pretires': PRETIRES,
  'groupe.roster': [],
  'groupe.import': [bouton('importer', 'Importer un personnage…', { roster: { importer: true } })],
  'groupe.gestes': [bouton('creation', 'Nouveau héros', { creation: { geste: 'ouvrir', args: [] } })],
  'groupe.campagnes': [
    { type: 'entite', id: 'campagne/arene', ton: 'neutre', nom: 'L’Arène', elements: [bouton('lancer/arene', 'Lancer', { lancer: 'arene' })] },
    { type: 'entite', id: 'campagne/loup-et-saumure', ton: 'neutre', nom: 'Le Loup et la Saumure', elements: [bouton('lancer/loup-et-saumure', 'Lancer', { lancer: 'loup-et-saumure' })] },
    { type: 'entite', id: 'campagne/barge-du-sel', ton: 'neutre', nom: 'La Barge du Sel', elements: [bouton('lancer/barge-du-sel', 'Lancer', { lancer: 'barge-du-sel' })] },
    { type: 'entite', id: 'campagne/la-diligence', ton: 'neutre', nom: 'L’Ennemi Intérieur', elements: [
      ligne('desc', 'Les Personnages se forment à l’auberge-relais La Diligence, à deux jours d’Altdorf, et cherchent une place à bord d’une diligence pour la capitale.'),
      bouton('lancer/la-diligence', 'Lancer', { lancer: 'la-diligence' }),
    ] },
  ],
  'groupe.heros': GROUPE.map((h): Entite => ({
    type: 'entite', id: `heros/${h.id}`, ton: 'neutre', nom: h.nom,
    elements: [
      { type: 'portrait', id: 'portrait', combattant: h.id },
      ligne('carriere', h.carriere),
      jauge('blessures', 'Blessures', h.blessures ?? 0, h.max ?? 0),
      bouton(`fiche/${h.id}`, 'Fiche', { fiche: { porteur: h.id } }),
      bouton(`renvoyer/${h.id}`, 'Renvoyer', { type: 'renvoyerLeHeros', args: [h.id] }),
    ],
  })),
  'salon.sieges': [],
};

/** Les sièges de la table de la session : l'hôte, puis deux joueurs. */
const SIEGES = ['Anna', 'Lena', 'Otto'];
/** Le choix du siège qui tient `id` : les valeurs `avant`, puis une valeur par siège de la table, pressée sur le siège
 *  `tenu`. */
const choixDuSiege = (id: string, libelle: string, tenu: number, jeu: (siege: number) => Bouton['jeu'], avant: Bouton[] = []): Zones['salon.sieges'][number] => ({
  type: 'choix', id, ton: 'neutre', libelle, focus: false, refus: null,
  valeurs: [...avant, ...SIEGES.map((nom, siege) => bouton(`${id}/${siege}`, nom, jeu(siege), siege === tenu))],
});

export default {
  etats: [
    { nom: 'pretires', gabarit: 'gestion', decor: 'compagnie', zones: ZONES },
    { nom: 'roster', gabarit: 'gestion', decor: 'compagnie', zones: { ...ZONES, 'groupe.roster': ROSTER } },
    { nom: 'coop', gabarit: 'gestion', decor: 'compagnie', zones: { ...ZONES, 'salon.sieges': [
      ...GROUPE.map((h) => choixDuSiege(`heros/${h.id}`, h.nom, 0, (siege) => ({ type: 'affecterLeHerosAuSiege', args: [h.id, siege] }))),
      choixDuSiege('emplacement/3', 'Aventurier 4', 1, (siege) => ({ type: 'affecterLEmplacementAuSiege', args: [3, siege] })),
      choixDuSiege('mj', 'Pilotage du monde', -1, (siege) => ({ type: 'affecterLeSiegeMJ', args: [siege] }), [bouton('mj/ia', 'Automatique', { type: 'affecterLeSiegeMJ', args: [null] }, true)]),
    ] } },
  ],
} satisfies Ecran;
