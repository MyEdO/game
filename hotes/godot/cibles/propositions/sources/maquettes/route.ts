/**
 * LA ROUTE EN MAQUETTE (#4411, #7160) : les fabriques d'une journée de voyage, aux formes que l'hôte lui donne (`voyage`,
 * `bord`, `src/hote/ecran.ts`) : le temps, la carte et la frise du trajet, le récit, l'état du navire, ce que fait chaque
 * héros, ce qui arrête la route.
 */
import type { Bouton, Choix, Element, Entite, Jet, Ligne, Paysage, Plan, Puce } from '../../../../../../src/hote/elements.ts';
import { combattants, groupeAuBandeau, RESERVES, type Id } from './compagnie.ts';
import { avantLeDe, boutonsDuJet, reservesDuJet, type GesteDuJet } from './dome.ts';
import { bouton, choix, entite, jauge, jet, ligne, portrait, puce } from './elements.ts';
import type { Combattant, Voyage } from './maquette.ts';

/** Un héros et ce que la journée dit de lui : son texte, son dessin. */
export type Dits = Partial<Record<Id, string | [texte: string, icone: string]>>;
/** Ce que fait chaque héros de la compagnie (`voyage/compagnie`). */
export const compagnie = (dits: Dits): Entite => entite('voyage/compagnie', 'La compagnie', Object.entries(dits).map(([id, dit]) => {
  const [texte, icone] = typeof dit === 'string' ? [dit] : dit;
  return { ...puce(id, texte, null), ...(icone ? { icone } : {}) };
}));

/** Le temps d'une journée : son jour, sa date et son jour de route, l'icône et le mot de sa météo, l'arche de son moment. */
export interface Temps { jour: string; date: string; meteo: string; moment: string; arche: Paysage['paysage'][number] }
/** Un trajet : son titre, ses deux bouts, la part faite, les nuits passées en route, ce qui reste et son unité. */
export interface Trajet { titre: string; de: string; vers: string; part: number; nuits?: number[]; reste?: [valeur: string, unite: string] }

const point = (id: string, nom: string, x: number): Plan['points'][number] => ({ type: 'point', id, nom, x, y: 0, ton: 'neutre', elements: [] });
/** La frise d'un trajet, en plan d'une seule ligne. */
const frise = (t: Trajet): Plan => ({
  type: 'plan', id: 'voyage/frise', cadre: null, emprise: { x: 0, y: 0, largeur: 1, hauteur: 1 }, noms: null, ecran: null, niveaux: [1], pions: [], symbole: 0.042, decor: { fragments: [], poses: [] }, esquisse: null, surligne: null, traits: [],
  points: [point('depart', t.de, 0), ...(t.nuits ?? []).map((x, k) => point(`nuit/${k}`, '', x)), point('ici', '', t.part), point('arrivee', t.vers, 1)],
});
/** Le relief et la voie de chaque décor. */
const PAYSAGES = {
  route: { paysage: ['relief-collines-ombre'], voie: 'route' }, fleuve: { paysage: ['relief-fleuve'], voie: 'fleuve' },
  traversee: { paysage: ['relief-mer'], voie: 'mer' }, mer: { paysage: ['relief-mer'], voie: 'mer' },
} satisfies Record<string, Pick<Paysage, 'paysage' | 'voie'>>;
/** La journée `temps` sur le trajet `t` : son paysage, son temps, sa carte et sa frise. */
export const journee = (decor: keyof typeof PAYSAGES, temps: Temps, t: Trajet): Element[] => [
  { type: 'paysage', id: 'scene/paysage', ...PAYSAGES[decor] }, { type: 'paysage', id: 'scene/ciel', paysage: [temps.arche] }, ligne('scene/jour', temps.jour), ligne('scene/date', temps.date),
  { type: 'icone', id: 'scene/meteo', icone: temps.meteo }, ligne('scene/moment', temps.moment),
  ligne('voyage/titre', t.titre), ...(t.reste ? [puce('voyage/reste', t.reste[1], t.reste[0])] : []), frise(t),
];
/** La cadence du voyage, celle que l'on tient pressée. */
export const cadence = (tenue: 'jourParJour' | 'commande') => choix('voyage/cadence', 'Cadence du voyage', ([['jourParJour', 'Jour par jour'], ['commande', 'Sous vos ordres']] as const)
  .map(([id, l]) => bouton(id, l, { type: 'fixerLaCadence', args: [id] }, id === tenue)));
/** L'événement `titre` de la journée, le dé qui l'a tiré, son texte. */
export const evenement = (titre: string, texte: string, de: string | null = null): Ligne[] => [{ ...ligne('evenement/0', titre), evenement: { titre, de } }, ligne('evenement/0/texte', texte)];
/** L'état du navire `nom` : ses marins, sa coque, le Moral, son eau et ses vivres. */
export const navire = (nom: string, puces: [id: string, libelle: string, valeur: string, part?: number][]): Entite =>
  entite('bord/navire', nom, puces.map(([id, l, v, part]) => ({ ...puce(id, l, v), ...(part === undefined ? {} : { part }) })));

/** La Distance `courant` d'une poursuite qui se clôt à `max` : l'autre camp, ses issues à zéro et au maximum. */
export const poursuite = (voie: 'mer' | 'terre', libelle: string, [courant, max]: [number, number], nom: string, issues: [string, string]): Element =>
  ({ ...jauge(`poursuite/${voie}`, libelle, courant, max), course: { role: 'Poursuivant', nom, issues } });

/** Ce que porte la carte de chaque héros : le Test qu'il a jeté, que sa case du bandeau montre au survol, ou celui qu'il
 *  joue dans une bande et ses gestes. */
export type Portes = Partial<Record<Id, Element[]>>;
/** Une valeur d'un choix de l'arrêt, en carte : son nom, ses lignes. */
export const carte = (axe: string, id: string, nom: string, lignes: (string | Puce)[], o: { presse?: boolean; refus?: string } = {}): Bouton => ({
  ...bouton(id, nom, { type: 'fenetreChoisir', args: [axe, id] }, !!o.presse, o.refus ?? null),
  page: entite(id, nom, lignes.map((l, k) => (typeof l === 'string' ? ligne(`ligne/${k}`, l) : l))),
});
/** Le geste qui commet l'arrêt. */
export const commettre = (libelle: string): Bouton => ({ ...bouton('commettre', libelle, { type: 'fenetreValider', args: ['cascade'] }), focus: true });

/** Un état du voyage au kit : son corps, sa fenêtre et ses écrans, le groupe et ses Tests ; `survol`, l'élément survolé. */
export const voyage = (nom: string, decor: Voyage['decor'], corps: Element[], o: { zones?: Partial<Voyage['zones']>; portes?: Portes; combattants?: Record<string, Combattant>; survol?: string; vapeur?: true; barrage?: true } = {}): Voyage => ({
  nom, gabarit: 'lieu-et-voyage', decor, kit: 'trajet', ...(o.vapeur ? { vapeur: true } : {}), ...(o.barrage ? { barrage: true } : {}), ...(o.survol ? { survol: o.survol } : {}), ...(o.combattants ? { combattants: combattants(o.combattants) } : {}),
  zones: {
    'fenetre.titre': [ligne('titre', 'Voyage')], 'fenetre.etape': [], 'fenetre.corps': corps, 'fenetre.reglages': [], 'fenetre.gestes': [], 'exploration.gestes': [],
    'groupe.heros': groupeAuBandeau().map((h) => ({ ...h, elements: [...h.elements, ...(o.portes?.[h.id.slice('heros/'.length) as Id] ?? [])] })), ...o.zones,
  },
});
/** Qui de la compagnie passe le Test de l'arrêt : `qui`, pressé, ou un autre. */
export const testeur = (qui: Id): Choix => choix('jetRegler@cascade#participants', 'Testeur', ([['bjorn', 'Bjorn'], ['mira', 'Mira'], ['aldric', 'Aldric'], ['greta', 'Greta Hartmann']] as const).map(([id, nom]) => ({
  ...bouton(`participants/${id}`, nom, { type: 'jetRegler', args: ['cascade', 'participants', id] }, id === qui), page: entite(id, nom, [portrait(id)]),
})));
/** Le Test `libelle` de `qui`, à lancer, qui tient la fenêtre d'un arrêt : son jet et ses gestes. */
export const testDeLaRoute = (qui: Id, nom: string, libelle: string, cible: number, parties: Partial<Jet> = {}): { corps: Element[]; gestes: Bouton[] } => ({
  corps: [ligne('sorte', 'Test simple'), jet('jet', { qui: nom, combattant: qui, libelle, cible: `≤ ${cible}`, reserves: reservesDuJet(RESERVES[qui]), ...parties })],
  gestes: boutonsDuJet(avantLeDe(RESERVES[qui]), 'cascade'),
});
/** Un héros d'une bande de Tests : son poste, son Test, son seuil, ce qu'il a jeté (son dé, ses DR), ses réserves et ses
 *  gestes quand c'est à lui. */
export const enBande = (qui: Id, libelle: string, cible: number, o: { poste?: string; tombe?: [de: number, dr: string]; gestes?: GesteDuJet[] } = {}): Element[] => [
  jet('jet', { combattant: qui, libelle, cible: `≤ ${cible}`, ...(o.poste ? { poste: { nom: o.poste } } : {}), ...(o.gestes ? { reserves: reservesDuJet(RESERVES[qui]) } : {}),
    ...(o.tombe ? { resultat: String(o.tombe[0]), dr: o.tombe[1], verdict: o.tombe[0] <= cible ? 'Réussite' : 'Échec', ton: o.tombe[0] <= cible ? 'reussite' as const : 'echec' as const } : {}) }),
  ...boutonsDuJet(o.gestes ?? [], 'cascadeEnBande'),
];
/** Le choix de la compagnie que `qui` tranche. */
export const decideur = (qui: Id, nom: string, sous: string): Entite => entite(`heros/${qui}`, nom, [portrait(qui), ligne('sous', sous)]);
