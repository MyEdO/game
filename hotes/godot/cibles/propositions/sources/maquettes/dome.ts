/**
 * LE COMBAT DU DÔME (#4411) : ce que les états de la famille combat partagent : les combattants de la cour, les tours
 * qui s'y jouent, les gestes d'un jet avant et après le dé, les réserves des deux héros (`../combat/socle.js`).
 */
import { bouton, choix, puce } from './elements.ts';
import type { Bouton, Choix, Puce } from '../../../../../../src/hote/elements.ts';
import type { Combat, Combattant, EntreeDuJournal, Geste, Reserve } from './maquette.ts';

/** Les combattants de la cour. */
export const COMBATTANTS: Record<string, Combattant> = {
  ilyanwe: { nom: 'Ilyanwe la Voilée', buste: 'ilyanwe', ennemi: false, blessures: 17, max: 17, etats: [] },
  berta: { nom: 'Berta', buste: 'berta', ennemi: false, blessures: 12, max: 12, etats: [] },
  orc: { nom: 'Orc', buste: 'orc', ennemi: true, blessures: 14, max: 14, etats: [] },
  gobelin: { nom: 'Tireur gobelin', buste: 'gobelin', ennemi: true, blessures: 11, max: 11, etats: [] },
  chamane: { nom: 'Chamane gobelin', buste: 'gobelin', ennemi: true, blessures: 11, max: 11, etats: [] },
};

/** Les lignes du journal que les tours du dôme répètent. */
export const DIT = {
  gobelin: 'Tireur gobelin maîtrise sa psychologie (Animosité).',
  orc: 'Orc maîtrise sa psychologie (Animosité).',
  charge: 'Ilyanwe la Voilée charge Orc (+1 Avantage).',
  tir: 'Tireur gobelin tire sur Berta et la manque.',
  defensive: 'Berta se met en Défensive.',
};

/** Un tour du premier round : le `rang`-ième des `sur` tours, l'ordre à jouer, l'actif en tête, le journal. */
const tour = (rang: number, sur: number, ordre: string[], journal: EntreeDuJournal[]): Combat => ({ round: 1, tour: { rang, sur }, ordre, suivant: ['ilyanwe', 'berta'], journal });

/** Le tour d'Ilyanwe, dont le journal dit `journal`. */
export const TOUR_D_ILYANWE = (journal: EntreeDuJournal[] = [DIT.gobelin, DIT.orc, DIT.charge]): Combat => tour(1, 4, ['ilyanwe', 'berta', 'gobelin', 'orc'], journal);
/** Le tour de Berta. */
export const TOUR_DE_BERTA = (journal: EntreeDuJournal[]): Combat => tour(2, 4, ['berta', 'gobelin', 'orc'], journal);
/** Le tour de l'Orc, le dernier du round. */
export const TOUR_DE_L_ORC = (journal: EntreeDuJournal[]): Combat => tour(4, 4, ['orc'], journal);
/** Le tour `rang` sur `sur` de l'ordre `ordre`. */
export const TOUR = tour;

/** Les raisons de fermeture des gestes d'un jet (`jet.ferme.*`, `src/i18n/messages/fr.ts`). */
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

/** Un geste d'un jet : son libellé, le verbe du noyau qu'il joue. */
type GesteDuJet = Geste & { verbe: string };

/** Un geste qui joue `verbe`, fermé de la raison `refus`, ouvert sans elle ; `survol`, la raison se lit. */
const ferme = (libelle: string, verbe: string, refus: string | null, survol: boolean): GesteDuJet => ({ libelle, verbe, ...(refus ? { refus } : {}), ...(survol ? { survol: true } : {}) });

/** Les gestes d'un jet avant le dé : « Lancer », « Résilience », « Annuler » quand le flux le permet (LDB 17 l.68). */
export const avantLeDe = (r: Reserves, { annuler = false } = {}): GesteDuJet[] => [
  { libelle: 'Lancer', verbe: 'jetLancer', principal: true },
  ferme('Résilience', 'jetForcerLaReussite', r.resilience > 0 ? null : FERME.sansResilience, false),
  ...(annuler ? [{ libelle: 'Annuler', verbe: 'jetAnnuler' }] : []),
];

/** Les gestes d'un jet après le dé : « Appliquer » (ou `valider`), « Relancer », « Chance : +1 DR », « Pacte »,
 *  « Résilience », fermés sur une réussite, un Test déjà relancé, une réserve vide (LDB 17 l.23-24, l.68) ou un jet figé par le
 *  Test opposé qui lui a répondu (`fige`, fiche `user-doctrine-declaration-avant-jets`) ; `survol`, le geste fermé dont la
 *  raison se lit. */
export const apresLeDe = (r: Reserves, { echec = false, relance = false, fige = false, survol = null as 'relancer' | null, valider = 'Appliquer' } = {}): GesteDuJet[] => [
  { libelle: valider, verbe: 'jetValider', principal: true },
  ferme('Relancer', 'jetRelancer', fige ? FERME.jetFige : relance ? FERME.dejaRelance : !echec ? FERME.jetReussi : r.chance > 0 ? null : FERME.sansChance, survol === 'relancer'),
  ferme('Chance : +1 DR', 'jetAjouterUnDR', fige ? FERME.jetFige : r.chance > 0 ? null : FERME.sansChance, false),
  fige ? ferme('Pacte', 'jetPactiser', FERME.jetFige, false) : { libelle: 'Pacte', verbe: 'jetPactiser' },
  ferme('Résilience', 'jetForcerLaReussite', fige ? FERME.jetFige : !echec ? FERME.jetReussi : r.resilience > 0 ? null : FERME.sansResilience, false),
];

/** Les gestes `gestes` d'un jet du flux `flux` en boutons de l'hôte : chacun joue son verbe, le principal en focus, fermé
 *  de sa raison. */
export const boutonsDuJet = (gestes: GesteDuJet[], flux: string): Bouton[] =>
  gestes.map((g) => ({ ...bouton(`${g.verbe}@${flux}`, g.libelle, { type: g.verbe, args: [flux] }, false, g.refus ?? null), focus: !!g.principal }));

/** Un réglage `reglage` d'un jet du flux `flux` (`jetRegler@<flux>#<reglage>`), ses valeurs, chacune l'argument qu'elle
 *  joue, pressée ou non, son détail. */
export const regler = (flux: string, reglage: string, libelle: string, valeurs: [string, string | number | boolean | null, { presse?: boolean; detail?: string }?][]): Choix => {
  const id = `jetRegler@${flux}#${reglage}`;
  return choix(id, libelle, valeurs.map(([nom, v, o = {}]): Bouton => ({
    ...bouton(`${id}/${JSON.stringify(v)}`, nom, { type: 'jetRegler', args: [flux, reglage, v] }, o.presse ?? false), detail: o.detail ?? null,
  })));
};
