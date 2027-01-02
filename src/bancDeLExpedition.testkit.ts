/**
 * LE BANC DE L'EXPÉDITION D'UNE COMPAGNIE DE L'IA (MyEdO/game#7014, MyEdO/game#7015), qui pilote l'hôte : la table des
 * sites de fixture (`src/noyau/sites.testkit.ts`) et sa carte (`carteAuSite`), la bibliothèque des factions et de la
 * bataille de masse de fixture, ses explorateurs, la partie lancée sur sa carte, le tour résolu par la porte des gestes,
 * le héros détaché, la partie rouverte par sa sauvegarde.
 * Lustria 84 l.9-51 ; Lustria 85 l.27.
 */
import { afterAll, beforeAll, expect, onTestFinished } from 'vitest';
import { poserLeDataset } from './data/datasetDeTest.testkit';
import { BIBLIOTHEQUE } from './data/_racines-vivantes.generated';
import { livreAugmente } from './data/schemas/catalogue/catalogue';
import type { FaitDuTour } from './engine/journal';
import type { Combatant } from './engine/types';
import { FACTIONS_DU_BANC, GUILDE } from './engine/factionsDeTest.testkit';
import { ouvrirLeLancement, rouvrirLaSauvegarde, type JeuOuvert, type PartieAuGroupe } from './hote/partie';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './hote/catalogue';
import type { CascadeApplier } from './noyau/cascade';
import type { Jeu } from './noyau/etat';
import { avecLesTables } from './noyau/noyau.testkit';
import { tablesDuJeu } from './noyau/tablesDuJeu';
import { lancementDuProjet } from './noyau/lancementDeScenario';
import { emptyNarratif } from './noyau/monde/campaignNarratif';
import { lireSave, snapshotSave } from './noyau/persistance/save';
import { type SaveGame } from './noyau/persistance/formeDeLaSave';
import { placesOffertes } from './noyau/creation/engagement';
import { engage, metierDeLEngage } from './noyau/creation/engagement.testkit';
import { COMPTOIR, FOUILLES, RANGEES, poserLaTableDesSites, poserLesRangees } from './noyau/sites.testkit';
import { ALEAS_DE_FIXTURE, CONQUERANTS, ENTREES, REGLAGE, REGLES, jeu, poserSous, sceneDu } from './noyau/tourDeCampagne.testkit';
import { draineLeTour, resoudreAuSiege } from './tourAuSiege.testkit';
import type { ProfilDeCompagnie } from './noyau/profilsDeCompagnie';
import type { ReglageDuTour } from './noyau/tourDeCampagne/etat';
import type { WorldMap } from './noyau/worldMap';
import type { Scene } from './noyau/monde/scene';
import type { Ambition, ClotureBlock } from './data/schemas/defs-scenes/narratif';

const source = { book: 'archives-de-l-empire-2', page: 82 };
/** ADE II 27 l.14-20 : la force égale, et la supérieure à deux contre un, que le Round ne décide pas d'avance (l.33). */
const BATAILLE = {
  id: 'mass-battle', type: 'mass-battle', label: 'Puissances de fixture',
  puissanceDeBase: 50, provenanceDeLaBase: { source },
  powerEstimate: [
    { id: 'egale', label: 'Égale', allie: 50, ennemi: 50, seuil: 100, example: '', source },
    { id: 'superieure', label: 'Supérieure', allie: 50, ennemi: 10, seuil: 200, example: '', source },
  ],
  mightModifiers: [], warMachines: [], structures: [], travaux: [],
  hazards: ALEAS_DE_FIXTURE,
};

/** Pose, pour les tests du fichier ou du bloc, la table des sites de fixture, gardes comprises si `gardes`, la rangée
 *  profanée sans défense, la rangée ensevelie gardée par la défense, la fouille sans Test d'un jour, et la bibliothèque des
 *  factions de fixture, de la bataille de masse de fixture, et chaque liste du livre `livre` après les entrées vivantes de
 *  son document, ses documents enfin passés à `changer`. MyEdO/game#7014 ; MyEdO/game#7015 ; MyEdO/game#7022 ;
 *  MyEdO/game#7127 */
export function poserLeBancDeLExpedition(
  livre: Readonly<Record<string, readonly unknown[]>> = {},
  { gardes = true, factions = [], changer = (documents) => documents }: { gardes?: boolean; factions?: readonly unknown[]; changer?: (documents: Record<string, unknown>) => Record<string, unknown> } = {},
): void {
  poserLaTableDesSites(gardes);
  poserLesRangees((rangees) => rangees.map((r) => {
    if (r.id === RANGEES.profanee) return { ...r, fouilles: r.fouilles.filter((f: string) => f !== FOUILLES.defense) };
    return r.id === RANGEES.ensevelie ? { ...r, fouilles: [FOUILLES.defense, ...r.fouilles] } : r;
  }));
  poserLeDataset('activities', (activites) => activites.map((a) => ((a.id as string) === FOUILLES.sansTest ? { ...a, jours: 1 } : a)));
  let bibliotheque: ReturnType<typeof bibliothequeDeLHote>;
  beforeAll(() => {
    bibliotheque = bibliothequeDeLHote();
    remplacerLaBibliotheque(changer({ ...BIBLIOTHEQUE, 'factions.json': [...FACTIONS_DU_BANC, ...factions], 'mass-battle.json': BATAILLE, ...livreAugmente(BIBLIOTHEQUE, livre) }));
  });
  afterAll(() => remplacerLaBibliotheque(bibliotheque));
}

/** Les explorateurs : les conquérants au seul but `explorer`. */
const EXPLORATEURS: ProfilDeCompagnie = { ...CONQUERANTS, ordres: { buts: { explorer: 1 }, portee: 10 } };
/** Le profil `p` à deux hommes du métier `carriere`, celui de `engage` par défaut : il en manque un à qui n'en compte qu'un. */
export const enManque = (p: ProfilDeCompagnie, carriere: string = metierDeLEngage()): ProfilDeCompagnie =>
  ({ ...p, effectif: 2, recrues: [1, 2].map(() => ({ ...CONQUERANTS.recrues[0], carriere })) as unknown as ProfilDeCompagnie['recrues'] });
/** Le jeu du tour sous le réglage `reglage`, ses explorateurs. */
export const jeuDeLExpedition = (reglage: ReglageDuTour = REGLAGE): JeuOuvert => ({ ...jeu(reglage), profilsDeCompagnie: { explorateurs: EXPLORATEURS } } as JeuOuvert);

/** Le jeu de l'expédition sous le réglage `reglage`, dont les explorateurs cherchent un des leurs hors de leurs rangs (`sansGarnison`). */
export const jeuAccompagne = (reglage: ReglageDuTour = REGLAGE): JeuOuvert => ({ ...jeu(reglage), profilsDeCompagnie: { explorateurs: enManque(EXPLORATEURS) } } as JeuOuvert);

/** La carte `c`, son comptoir sans un homme à donner à ses compagnies. */
export const sansGarnison = (c: WorldMap): WorldMap => ({ ...c, places: c.places.map((p) => (p.id === COMPTOIR ? { ...p, effectif: { garnison: [] } } : p)) });

/** Le héros `r1` recruté au groupe, mis en réserve, puis détaché auprès de la compagnie en partance par la place qu'elle
 *  lui offre (`placesOffertes`), par la porte des intentions. */
export function detacher(o: PartieAuGroupe): void {
  o.partie.etat().recruterLeHeros(engage('r1'));
  o.partie.etat().mettreEnReserve('r1');
  const [place] = placesOffertes(o.partie.etat());
  expect(o.partie.envoyer(place!.engagement).issue, 'r1 détaché').toBe('appliquee');
}

/** Les Défricheurs (`d1`), explorateurs de la guilde au comptoir, et `r1` détaché auprès d'eux si `detache`. */
export function defricheurs(o: PartieAuGroupe, detache = true): string {
  const c = poserSous(o, 'Défricheurs', ['d1'], COMPTOIR, GUILDE, 'explorateurs');
  if (detache) detacher(o);
  return c;
}

/** La partie lancée sur `carteDonnee`, le comptoir d'un jeu accompagné sans garnison (`sansGarnison`), sous le jeu `jeuOuvert` et les règles maison `regles`, le groupe vide, son narratif
 *  portant les Ambitions `ambitions` et les fins `clotures`, ses dés à la graine `graine`, chaque lieu à sa scène (`sceneDu`) sauf ceux que `scenes` donne. */
export function lancer(
  carteDonnee: WorldMap, jeuOuvert: JeuOuvert, regles: Record<string, unknown> = {},
  { scenes = [], ambitions = [], clotures = [], graine = ENTREES.graine }: { scenes?: readonly Scene[]; ambitions?: readonly Ambition[]; clotures?: readonly ClotureBlock[]; graine?: number } = {},
): PartieAuGroupe {
  const carteDuTour = (jeuOuvert.profilsDeCompagnie.explorateurs?.effectif ?? 0) > EXPLORATEURS.effectif ? sansGarnison(carteDonnee) : carteDonnee;
  const toutes = [...carteDuTour.places.map((p) => p.id), 'route'].map((l) => scenes.find((x) => x.id === `scene-${l}`) ?? sceneDu(l));
  return ouvrirLeLancement({ ...ENTREES, graine, regles: { ...REGLES, ...regles } } as unknown as typeof ENTREES, jeuOuvert, () => lancementDuProjet({ scenes: toutes, worldMap: carteDuTour, narratif: { ...emptyNarratif(), ambitions: [...ambitions], clotures: [...clotures] } }, [], toutes[0].id, null), () => {});
}

/** Le siège de l'hôte résout le tour par la porte des gestes, puis la séquence ouverte se draine. */
export function resoudreLeTour(o: PartieAuGroupe): void {
  resoudreAuSiege(o);
  draineLeTour(o);
}

/** Les faits du tour archivés de genre `genre`, à leur rang (`EtatDeJeu.faitsDuTour`). */
export const leFait = (o: PartieAuGroupe, genre: FaitDuTour['genre']) => o.partie.etat().faitsDuTour.filter(({ fait }) => fait.genre === genre);
/** Les trappings des objets du héros `h`. */
export const objets = (h: Combatant) => (h.items ?? []).map((i) => i.trappingId);

/** La partie `o` rouverte par sa sauvegarde, ses données changées par `changer` ; `o` fermée. */
export function rouverte(o: PartieAuGroupe, jeuOuvert: JeuOuvert, changer: (data: SaveGame['data']) => SaveGame['data']): PartieAuGroupe {
  let lue: ReturnType<typeof lireSave>;
  try {
    const save = snapshotSave(o.partie.etat(), '2026-12-16T00:00:00.000Z');
    lue = lireSave(JSON.stringify({ ...save, data: changer(save.data) }), null);
  } finally {
    o.partie.fermer();
  }
  if (typeof lue === 'string') throw new Error(`save refusée : ${lue}`);
  return rouvrirLaSauvegarde(lue, jeuOuvert, () => {});
}

/** Une étape appliquée que relève `espionnerLesEtapes` : son genre, la minute du monde, son `meta`, son acteur et ses
 *  participants, puis, après son application, les genres des faits du tour archivés, le nombre d'affaires en attente du
 *  tour et ce qu'en relève `releve`. */
export interface EtapeRelevee<R> {
  kind: string;
  minute: number;
  meta: Readonly<Record<string, unknown>>;
  actorId: string | undefined;
  participants: readonly string[];
  faits: readonly FaitDuTour['genre'][];
  affaires: number;
  releve: R;
}

/** Les étapes que la partie `o` applique d'ici la fin du test courant, relevées dans leur ordre par la table des appliers
 *  du jeu (`avecLesTables`) ; `o` fermée à la fin du test, après la restauration des tables. MyEdO/game#7127 */
export function espionnerLesEtapes<R = undefined>(o: PartieAuGroupe, releve: (s: Jeu) => R = () => undefined as R): EtapeRelevee<R>[] {
  onTestFinished(() => o.partie.fermer());
  const relevees: EtapeRelevee<R>[] = [];
  const jeu = tablesDuJeu().appliers;
  const espion = (kind: string, applier: CascadeApplier): CascadeApplier => (get, set, step, ...reste) => {
    const sortie = applier(get, set, step, ...reste);
    const s = get();
    relevees.push({
      kind, minute: s.gameTime, meta: { ...step.meta }, actorId: step.actorId, participants: (step.participants ?? []).map((p) => p.id),
      faits: o.partie.etat().faitsDuTour.map(({ fait }) => fait.genre), affaires: s.tourDeCampagne?.rencontres.length ?? 0, releve: releve(s),
    });
    return sortie;
  };
  avecLesTables({ appliers: Object.fromEntries(Object.entries(jeu).map(([kind, applier]) => [kind, applier && espion(kind, applier)])) as typeof jeu });
  return relevees;
}

