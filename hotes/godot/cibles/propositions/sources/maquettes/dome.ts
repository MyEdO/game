/**
 * LE COMBAT DU DÔME (#4411) : ce que les états de la famille combat partagent : les combattants de la cour, les tours
 * qui s'y jouent, les gestes d'un jet avant et après le dé, les réserves des deux héros (`../combat/socle.js`).
 */
import { bouton, choix, entite, jauge, jet, ligne, portrait, puce, type ZonesDuKit } from './elements.ts';
import type { Bouton, Choix, Entite, Jet, Puce, Ton } from '../../../../../../src/hote/elements.ts';
import type { Combattant, Geste, Reserve } from './maquette.ts';

/** Les combattants de la cour. */
export const COMBATTANTS: Record<string, Combattant> = {
  ilyanwe: { nom: 'Ilyanwe la Voilée', buste: 'ilyanwe', ennemi: false, blessures: 17, max: 17, etats: [] },
  berta: { nom: 'Berta', buste: 'berta', ennemi: false, blessures: 12, max: 12, etats: [] },
  orc: { nom: 'Orc', buste: 'orc', ennemi: true, blessures: 14, max: 14, etats: [] },
  gobelin: { nom: 'Tireur gobelin', buste: 'gobelin', ennemi: true, blessures: 11, max: 11, etats: [] },
  chamane: { nom: 'Chamane gobelin', buste: 'gobelin', ennemi: true, blessures: 11, max: 11, etats: [] },
};

/** Une ligne du journal : une phrase, ou la borne d'un round ; `commence`, celle du premier. */
export type EntreeDuJournal = string | { round: number; commence?: true };

/** Le chrome du combat sous une fenêtre ou un tour, en zones de l'hôte (`CHROME`, `hotes/kit/tour.ts`) : le round et le
 *  tour, l'ordre du tour, le journal, la fin du tour. */
export type ChromeDuCombat = Pick<ZonesDuKit<'combat'>, 'combat.tour' | 'combat.ordre' | 'journal.titre' | 'journal.lignes' | 'combat.offres'>;

/** Les lignes du journal que les tours du dôme répètent. */
export const DIT = {
  gobelin: 'Tireur gobelin maîtrise sa psychologie (Animosité).',
  orc: 'Orc maîtrise sa psychologie (Animosité).',
  charge: 'Ilyanwe la Voilée charge Orc (+1 Avantage).',
  tir: 'Tireur gobelin tire sur Berta et la manque.',
  defensive: 'Berta se met en Défensive.',
};

/** Le rang `famille/<id>` du combattant `id` de `qui` dans l'ordre du tour (`ordreDuTour`, `src/hote/ecran.ts`) : son
 *  portrait, ses Blessures, le bouton qui ouvre sa fiche, pressé quand elle est ouverte (`lu`), ses États ; l'actif en
 *  `alerte`, un ennemi en `echec`. */
const rangDuTour = (famille: 'suite' | 'ordre', id: string, qui: Record<string, Combattant>, actif = false, lu = false): Entite => {
  const c = qui[id];
  return {
    ...entite(`${famille}/${id}`, c.nom, [
      portrait(id), jauge('blessures', 'Blessures', c.blessures, c.max),
      bouton(famille === 'ordre' ? `fiche/${id}` : `fiche/suite/${id}`, 'Fiche', { fiche: lu ? null : { porteur: id } }, lu),
    ], actif ? 'alerte' : c.ennemi ? 'echec' : 'neutre'),
    etats: c.etats.map((e) => ({ ...puce(`etat/${ETATS[e.etat].id}`, e.nom, String(e.n), null, 'alerte'), icone: ETATS[e.etat].icone })),
  };
};
/** L'id et le dessin de chaque État porté (`src/data/etats.json`, `etat/<id>` du registre des icônes). */
const ETATS = { aTerre: { id: 'a-terre', icone: 'etat/a-terre' }, hemorragique: { id: 'hemorragique', icone: 'etat/hemorragique' } } as const;

/** Le chrome du combat en zones (`ChromeDuCombat`) : le round `round`, le `rang`-ième des `sur` tours (`null` : le round
 *  débute), les combattants à jouer (l'actif en tête s'il y a un tour), le début de l'ordre du round suivant
 *  (`suivant`), le journal (une borne de round en `alerte`), la fin du tour fermée ; `qui`, les combattants ; `lu`, celui
 *  dont la fiche est ouverte. */
export const TOUR = (rang: number | null, sur: number, ordre: string[], journal: EntreeDuJournal[], { round = 1, suivant = ['ilyanwe', 'berta'], qui = COMBATTANTS, lu = '' } = {}): ChromeDuCombat => ({
  'combat.tour': [{ ...ligne('tour', rang === null ? `Round ${round}` : `Round ${round}, tour ${rang} sur ${sur}`), tour: { round, tour: rang, tours: sur } }],
  'combat.ordre': [
    ...suivant.map((id) => rangDuTour('suite', id, qui)).reverse(), ligne('round', `Round ${round + 1}`),
    ...ordre.map((id, k) => rangDuTour('ordre', id, qui, rang !== null && k === 0, id === lu)).reverse(),
  ],
  'journal.titre': [{ ...entite('journal', 'Journal', []), elements: [{ type: 'icone', id: 'icone', icone: 'navigation/journal' }] }],
  'journal.lignes': journal.map((e, k) => (typeof e === 'string' ? ligne(`journal/${k}`, e) : ligne(`journal/${k}`, e.commence ? `Le combat commence ! (Round ${e.round})` : `Round ${e.round}`, 'alerte'))),
  'combat.offres': [{ ...choix('economie/aucun', 'Le tour', [{ ...bouton('fin-de-tour', 'Fin du tour', { suite: [] }, false, 'Une fenêtre tient la main.'), place: 'fin', touche: 'fin_de_tour', icone: 'interface/fin-du-tour' }]) }],
});

/** Le dessin de chaque action de la barre que la maquette dessine (`src/data/actions.json`, registre des icônes). */
const DESSIN_DE_L_OFFRE: Partial<Record<string, string>> = {
  attaque: 'action/attaquer', course: 'voyage/a-pied', defensive: 'drapeau/posture-defensive', incantation: 'action/incanter', focalisation: 'drapeau/focalisation',
  avantage: 'action/tester', 'usage-objet': 'objet/divers', depot: 'action/poser', panoplie: 'action/changer-d-arme', munition: 'objet/munition',
  'abandon-poste': 'interface/sortir', 'mise-en-selle': 'action/monter-en-selle', 'service-poste': 'action/servir-l-engin', poussee: 'melee/pousser',
  'annulation-deplacement': 'interface/revenir', pause: 'interface/pause', 'manoeuvre-du-navire': 'action/tenir-la-barre', bordee: 'objet/canon',
};

/** L'offre de l'action `id` (`src/data/actions.json`) sous `libelle`, à sa `place` de la barre (`Bouton.place`), à son
 *  dessin : pressée quand elle est armée, refusée de sa raison. */
export const offre = (id: string, libelle: string, place: NonNullable<Bouton['place']>, { presse = false, refus = null as string | null } = {}): Bouton => {
  const dessin = DESSIN_DE_L_OFFRE[id];
  return { ...bouton(id, libelle, { suite: [] }, presse, refus), place, ...(dessin ? { icone: dessin } : {}) };
};

/** L'offre de l'action `id` d'une pastille du champ (`offresDuCombat`, `src/hote/ecran.ts`) sous `libelle`, son
 *  candidat porté par l'entité `sur` du champ. */
export const auChamp = (id: string, libelle: string, sur: string): Choix =>
  ({ ...choix(`offre/${id}`, libelle, [{ ...bouton(`${id}/${sur}`, libelle, { suite: [] }), sur }]), place: 'champ', ...(DESSIN_DE_L_OFFRE[id] ? { icone: DESSIN_DE_L_OFFRE[id] } : {}) });

/** L'offre de l'action `id` par candidat (`liste`), sous `libelle`, à sa `place`, ses candidats ; `titre`, ce que la
 *  liste ouverte demande (sa page). */
export const offreParCandidat = (id: string, libelle: string, place: NonNullable<Bouton['place']>, titre: string, candidats: Bouton[]): Choix =>
  ({ ...choix(id, libelle, candidats, 'liste'), place, page: entite(id, titre, []), ...(DESSIN_DE_L_OFFRE[id] ? { icone: DESSIN_DE_L_OFFRE[id] } : {}) });

/** La fin du tour, ouverte. */
export const FIN: Bouton = { ...offre('fin-de-tour', 'Fin du tour', 'fin'), touche: 'fin_de_tour', icone: 'interface/fin-du-tour' };
/** Les offres de l'actif en choix de l'hôte, dans leur ordre : chaque bouton sous sa part, chaque offre par candidat,
 *  puis la fin du tour. */
export const offres = (entrees: (Bouton | Choix)[], fin: Bouton = FIN): Choix[] => [
  ...entrees.map((e, k): Choix => ('valeurs' in e ? e : choix(`economie/${k}`, 'Action', [e]))),
  choix('economie/aucun', 'Le tour', [fin]),
];

/** L'actif `id` de `qui` dans la barre (`actifDuCombat`, `src/hote/ecran.ts`) : son portrait, ses Blessures quand ses
 *  emplacements rapides ne sont pas en vue, ses pas restants sur ses pas, son Avantage, son Action disponible ou
 *  dépensée, ses États ; son arme, sa Détermination, la charge de ce qu'il recharge. */
export const actifDuTour = (id: string, arme: string, { pas = null as [number, number] | null, charge = null as [number, number] | null, action = true, avantage = 0, determination = null as number | null, rapides = true, qui = COMBATTANTS } = {}): Entite => {
  const c = qui[id];
  return {
    ...entite(id, c.nom, [
      portrait(id), ...(rapides ? [] : [jauge('blessures', 'Blessures', c.blessures, c.max)]),
      ...(pas ? [entite('mouvement', 'Mouvement', [...Array.from({ length: pas[1] }, (_, k) => puce(`jeton/${k + 1}`, 'Pas', null, null, k < pas[0] ? 'reussite' : 'neutre')), ligne('reste', `${pas[0]} / ${pas[1]}`)])] : []),
      puce('avantage', 'Avantage', String(avantage)),
      puce('action', 'Action', action ? 'disponible' : 'dépensée', null, action ? 'reussite' : 'neutre'),
      ...c.etats.map((e) => puce(`etat/${ETATS[e.etat].id}`, e.nom, String(e.n), null, 'alerte')),
    ]),
    arme: [puce('main', 'Main', arme)],
    reserves: determination === null ? [] : [{ ...puce('reserve/resolve', 'Détermination', String(determination)), icone: 'melee/poing' }],
    ...(charge ? { charge: jauge('charge', 'Chargé', charge[0], charge[1]) } : {}),
  };
};

/** Le tour d'Ilyanwe, dont le journal dit `journal`, aux combattants `qui`. */
export const TOUR_D_ILYANWE = (journal: EntreeDuJournal[] = [DIT.gobelin, DIT.orc, DIT.charge], qui = COMBATTANTS): ChromeDuCombat => TOUR(1, 4, ['ilyanwe', 'berta', 'gobelin', 'orc'], journal, { qui });
/** Le tour de Berta. */
export const TOUR_DE_BERTA = (journal: EntreeDuJournal[], qui = COMBATTANTS): ChromeDuCombat => TOUR(2, 4, ['berta', 'gobelin', 'orc'], journal, { qui });
/** Le tour de l'Orc, le dernier du round. */
export const TOUR_DE_L_ORC = (journal: EntreeDuJournal[], qui = COMBATTANTS): ChromeDuCombat => TOUR(4, 4, ['orc'], journal, { qui });

/** Les raisons de fermeture des gestes d'un jet (`refus.jetFerme.*`, `src/i18n/messages/fr.ts`). */
const FERME = { jetReussi: 'Le jet est réussi.', dejaRelance: 'Ce Test a déjà été relancé.', sansChance: 'Plus de Point de Chance.', sansResilience: 'Plus de Point de Résilience.', jetFige: 'Le jet est figé par le Contre-sort.' };

/** Les réserves d'un héros. */
export interface Reserves {
  chance: number;
  resilience: number;
  determination: number;
}
/** Les réserves des deux héros de la cour ; Ilyanwe : l'image proposée de la fiche (`../../../maquettes/fiche-du-heros.jpg`). */
export const RESERVES: Record<'ilyanwe' | 'berta', Reserves> = { ilyanwe: { chance: 4, resilience: 3, determination: 3 }, berta: { chance: 2, resilience: 1, determination: 1 } };

/** Les trois réserves d'un héros, à gauche des gestes qui les dépensent. */
export const reserves = ({ chance, resilience, determination }: Reserves): Reserve[] => [
  { id: 'chance', nom: 'Chance', valeur: chance },
  { id: 'resilience', nom: 'Résilience', valeur: resilience },
  { id: 'determination', nom: 'Détermination', valeur: determination },
];

/** Les trois réserves d'un héros sur son jet (`Jet.reserves`), chacune par le champ qu'elle écrit, à son icône. */
export const reservesDuJet = ({ chance, resilience, determination }: Reserves): Puce[] => [
  { ...puce('reserve/fortune', 'Chance', String(chance)), icone: 'interface/etoile' },
  { ...puce('reserve/resilience', 'Résilience', String(resilience)), icone: 'ressource/resilience' },
  { ...puce('reserve/resolve', 'Détermination', String(determination)), icone: 'melee/poing' },
];

/** Le jet `id` de `qui` à son Test `libelle` sous `seuil`, tombé sur la dizaine et l'unité `des` à `dr` DR, signé tel qu'il se lit, réussi ou
 *  non ; `parties`, ce qu'il dit de plus. */
export const jetTombe = (id: string, qui: string, libelle: string, seuil: number, [dizaine, unite]: [number, number], dr: string, reussite: boolean, parties: Partial<Jet> = {}): Jet => jet(id, {
  qui: COMBATTANTS[qui].nom, combattant: qui, libelle, cible: `≤ ${seuil}`, resultat: String((dizaine + unite) % 100).padStart(2, '0'),
  dr: `DR ${dr}`, verdict: reussite ? 'Réussite' : 'Échec', ton: reussite ? 'reussite' : 'echec', ...parties,
});

/** Une conséquence d'un jet tombé (`consequence/<genre>`) : son nom, sa valeur, son ton pour celui qui agit, l'id de son
 *  dessin (`null` : son nom s'écrit), ce qu'elle tait. */
export const consequence = (genre: string, nom: string, valeur: string | null, ton: Ton, icone: string | null, detail: string | null = null): Puce =>
  ({ ...puce(`consequence/${genre}`, nom, valeur, detail, ton), ...(icone ? { icone } : {}) });

/** Un geste d'un jet : son libellé, le verbe du noyau qu'il joue. */
export type GesteDuJet = Geste & { verbe: string };

/** Un geste qui joue `verbe`, fermé de la raison `refus`, ouvert sans elle. */
const ferme = (libelle: string, verbe: string, refus: string | null): GesteDuJet => ({ libelle, verbe, ...(refus ? { refus } : {}) });

/** Les gestes d'un jet avant le dé : « Lancer », « Résilience », « Annuler » quand le flux le permet (LDB 17 l.68). */
export const avantLeDe = (r: Reserves, { annuler = false } = {}): GesteDuJet[] => [
  { libelle: 'Lancer', verbe: 'jetLancer', principal: true },
  ferme('Résilience', 'jetForcerLaReussite', r.resilience > 0 ? null : FERME.sansResilience),
  ...(annuler ? [{ libelle: 'Annuler', verbe: 'jetAnnuler' }] : []),
];

/** Les gestes d'un jet après le dé : « Appliquer » (ou `valider`), « Relancer », « Chance : +1 DR », « Pacte »,
 *  « Résilience », fermés sur une réussite, un Test déjà relancé, une réserve vide (LDB 17 l.23-24, l.68) ou un jet figé par le
 *  Test opposé qui lui a répondu (`fige`, fiche `user-doctrine-declaration-avant-jets`). */
export const apresLeDe = (r: Reserves, { echec = false, relance = false, fige = false, valider = 'Appliquer' } = {}): GesteDuJet[] => [
  { libelle: valider, verbe: 'jetValider', principal: true },
  ferme('Relancer', 'jetRelancer', fige ? FERME.jetFige : relance ? FERME.dejaRelance : !echec ? FERME.jetReussi : r.chance > 0 ? null : FERME.sansChance),
  ferme('Chance : +1 DR', 'jetAjouterUnDR', fige ? FERME.jetFige : r.chance > 0 ? null : FERME.sansChance),
  fige ? ferme('Pacte', 'jetPactiser', FERME.jetFige) : { libelle: 'Pacte', verbe: 'jetPactiser' },
  ferme('Résilience', 'jetForcerLaReussite', fige ? FERME.jetFige : !echec ? FERME.jetReussi : r.resilience > 0 ? null : FERME.sansResilience),
];

/** Les gestes `gestes` d'un jet du flux `flux` en boutons de l'hôte : chacun joue son verbe, le principal en focus, fermé
 *  de sa raison. */
export const boutonsDuJet = (gestes: GesteDuJet[], flux: string): Bouton[] =>
  gestes.map((g) => ({ ...bouton(`${g.verbe}@${flux}`, g.libelle, { type: g.verbe, args: [flux] }, false, g.refus ?? null), focus: !!g.principal }));

/** La valeur `valeur` du choix sans dé `axe` de la fenêtre `fenetre` (`fenetreChoisir@<fenetre>#<axe>`), en carte : son nom,
 *  ce qu'elle désigne ouvert (`page`) : le portrait du combattant `qui` qu'elle nomme, ses `lignes` (un texte, ou une puce),
 *  sa `marque` (son libellé, sa valeur) ; pressée, refusée, `funeste`. */
export const valeurDuChoix = (fenetre: string, axe: string, valeur: string, nom: string, lignes: (string | Puce)[], { presse = false, refus = null as string | null, funeste = false, qui = null as string | null, marque = null as [string, string | null] | null } = {}): Bouton => ({
  ...bouton(`fenetreChoisir@${fenetre}#${axe}/${valeur}`, nom, { type: 'fenetreChoisir', args: [fenetre, axe, valeur] }, presse, refus),
  page: entite(valeur, nom, [
    ...(qui ? [portrait(qui)] : []), ...lignes.map((l, k) => (typeof l === 'string' ? ligne(`ligne/${k}`, l) : l)), ...(marque ? [puce('marque', marque[0], marque[1])] : []),
  ], funeste ? 'alerte' : 'neutre'),
});

/** Le choix sans dé `axe` de la fenêtre `fenetre`, sous `libelle`, ses `valeurs` ; `depense`, le porteur et les réserves
 *  que le choix dépense (`page`). */
export const choixSansDe = (fenetre: string, axe: string, libelle: string, valeurs: Bouton[], depense: Entite | null = null): Choix =>
  ({ ...choix(`fenetreChoisir@${fenetre}#${axe}`, libelle, valeurs), ...(depense ? { page: depense } : {}) });

/** Le geste qui valide la fenêtre `fenetre`, sous `libelle`. */
export const valider = (fenetre: string, libelle: string): Bouton => ({ ...bouton(`fenetreValider@${fenetre}`, libelle, { type: 'fenetreValider', args: [fenetre] }), focus: true });

/** Le geste qui ferme la fenêtre `fenetre`, sous `libelle`. */
export const fermer = (fenetre: string, libelle: string): Bouton => bouton(`fenetreFermer@${fenetre}`, libelle, { type: 'fenetreFermer', args: [fenetre] });

/** Un réglage `reglage` d'un jet du flux `flux` (`jetRegler@<flux>#<reglage>`), ses valeurs, chacune l'argument qu'elle
 *  joue, pressée ou non, son détail, ce qu'elle désigne ligne à ligne (`lignes`, sa page). */
export const regler = (flux: string, reglage: string, libelle: string, valeurs: [string, string | number | boolean | null, { presse?: boolean; detail?: string; lignes?: string[] }?][]): Choix => {
  const id = `jetRegler@${flux}#${reglage}`;
  return choix(id, libelle, valeurs.map(([nom, v, o = {}]): Bouton => ({
    ...bouton(`${id}/${JSON.stringify(v)}`, nom, { type: 'jetRegler', args: [flux, reglage, v] }, o.presse ?? false), detail: o.detail ?? null,
    ...(o.lignes ? { page: entite(String(v), nom, o.lignes.map((l, k) => ligne(`ligne/${k}`, l))) } : {}),
  })));
};
