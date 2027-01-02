/**
 * CE QU'UN HÔTE DU NOYAU FAIT D'UNE PARTIE (#2928), commun
 * aux affichages (`hotes/`) : l'erreur structurée d'un geste et sa catégorie,
 * les entrées d'une partie, son ouverture (la partie du noyau, le lancement, la tenue des jetons programmés, que
 * l'horloge virtuelle du noyau rejoue chez un hôte sans minuteur). Un hôte qui a ses minuteurs rend lui-même
 * chaque jeton ; le geste joué sur la partie vit dans `geste.ts` ; la partie d'un scénario de test du catalogue, dans
 * `partieDeTest.ts`, que ce module n'importe pas (#4836).
 */
import type { ReglagesDeCampagne } from '../data/schemas/defs-scenes/reglages';
import {
  ambitionsDeLaPartie,
  humanizeRefus,
  campaignStart,
  chargerLaSave,
  creerPartie,
  etatInitialDuJeu,
  preferenceChoisie,
  preferenceDef,
  refusDesSurcharges,
  valeurDEntree,
  cumulerLesRetraits,
  premierTour,
  refusDesCompagniesDeDepart,
  refusDuProfil,
  refusDuReglageDuTour,
  sansPilotageInconnu,
  sceneDuRegistre,
  type BuiltinCampaign,
  type Cadence,
  type EntreesDeLaPartie,
  type EtatDeJeu,
  type FabriqueDId,
  type LancementDeScenario,
  type IdDePreference,
  type Money,
  type PrefValue,
  type ProfilsDeCompagnie,
  type ReglageDuTour,
  type Jeton,
  type Partie,
  type Programme,
  type ResultatDeLAppel,
  type RuleValue,
  type SaveGame,
  type SujetDuJet,
  elaguerLePersiste,
  lireSousLeCatalogue,
  sansEntreeIllisible,
} from '../noyau/index';
import { composerLeJeu } from './catalogue';
import { redigerLEntree } from './journal';
import { retenir } from './memoireDesGestes';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { CompositionDeclaree, Livre, LivreVide } from '../data/schemas/catalogue/composition';
import { coeurSchema } from '../data/schemas/grammaire/valeurs/enums';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';

/** Les cœurs de règles qu'une partie admet (`coeurSchema`), pour l'hôte qui offre leur choix. MyEdO/game#7000 */
export const COEURS_DE_REGLES = coeurSchema.options;

/** Ce que le jeu déclare à chaque ouverture de sa partie (`ouvrirAuGroupe`) : le nombre de héros qu'engage son groupe,
 *  le format du contenu de son projet (`EtatDeJeu.formatDuContenu`), `null` sans contenu de projet, le critère de
 *  succession d'un patron mort (`EtatDeJeu.successionDuPatron`), `null` sans succession, s'il offre les pré-tirés (`EtatDeJeu.offreLesPretires`), la richesse de départ d'une compagnie (`EtatDeJeu.richesseDeDepartDeCompagnie`),
 *  `null` sans richesse, ses profils de compagnie (`EtatDeJeu.profilsDeCompagnie`), `{}` sans profil, le réglage de son
 *  tour de campagne (`EtatDeJeu.reglageDuTour`), `null` sans tour, et sa composition (`CompositionDeclaree`), dont la partie
 *  compose ses modifications et dont le livre `L` type les ids de ses profils (`IdDuJeu`) ; l'hôte, qui reçoit tout jeu,
 *  le prend sous `JeuOuvert<Livre>`. */
export interface JeuOuvert<out L extends Livre = LivreVide> {
  readonly tailleDuGroupe: number;
  readonly formatDuContenu: string | null;
  readonly successionDuPatron: SujetDuJet | null;
  readonly offreLesPretires: boolean;
  readonly richesseDeDepartDeCompagnie: Money | null;
  readonly profilsDeCompagnie: ProfilsDeCompagnie<L>;
  readonly reglageDuTour: ReglageDuTour | null;
  /** La cadence de ses jets pour le joueur qui n'en a choisi aucune (`preferenceChoisie`) ; absente : celle en vigueur. MyEdO/game#7875 */
  readonly cadence?: Cadence;
  readonly composition: CompositionDeclaree & { readonly livre?: L };
  /** Ses niveaux de difficulté : ce que chacun déclare à la place du jeu, et ce qu'il change à son tour (`auNiveau`). MyEdO/game#5215 */
  readonly niveaux?: Readonly<Record<string, Partial<Pick<JeuOuvert<L>, 'richesseDeDepartDeCompagnie' | 'profilsDeCompagnie'>> & { readonly tour?: TourDuNiveau }>>;
  /** Le joueur seul rejoue à d'autres dés un combat fini. MyEdO/game#8041 */
  readonly rejeu?: true;
  /** Les campagnes qu'il livre, absentes d'un jeu sans campagne. */
  readonly campagnes?: readonly BuiltinCampaign[];
}

/** Ce qu'un niveau change au tour de son jeu. */
type TourDuNiveau = NonNullable<ReglagesDeCampagne['niveaux'][number]['tour']>;

/** Le jeu `jeu` tel que son niveau `niveau` le déclare, qui n'en a plus d'autre ; un niveau qu'il ne déclare pas, ou `null` : le jeu
 *  même. PUR. MyEdO/game#5215 */
export function auNiveau({ niveaux, ...jeu }: JeuOuvert<Livre>, niveau: string | null | undefined): JeuOuvert<Livre> {
  const { tour: change, ...propres } = (niveau && niveaux?.[niveau]) || {}, { reglageDuTour: tour } = jeu;
  return { ...jeu, ...propres, ...(change && tour && { reglageDuTour: { ...tour, ...change, ...(tour.lieutenants && { lieutenants: { ...tour.lieutenants, ...change.lieutenants } }) } as ReglageDuTour }) };
}

/** Les trois catégories d'erreur d'un geste (plan v3 de #2898, « L'issue d'un geste »). */
export type CategorieDErreur = 'validation' | 'permission' | 'regle';

/** Une erreur structurée : sa catégorie, ce qui la dit, et l'erreur d'origine (`cause`) d'un verbe qui lève. */
export class ErreurDeGeste extends Error {
  constructor(readonly categorie: CategorieDErreur, message: string, origine?: { cause: unknown }) {
    super(message, origine);
  }
}

/** Lève l'erreur de validation `message` si `condition` est fausse. */
export const valider = (condition: unknown, message: string): void => {
  if (!condition) throw new ErreurDeGeste('validation', message);
};

/** Les entrées d'une partie, hors de ce qu'elle lance (D8). */
export interface EntreesDeLEntete {
  graine: number;
  regles: Readonly<Record<string, RuleValue>>;
  cadence: Cadence;
  desFixes: boolean;
  /** Le cœur de règles sous lequel la partie s'ouvre (`compositionDeLaPartie`) ; absent : celui du jeu. #6167 */
  coeur?: CompositionDeclaree['coeur'];
  /** Les livres que la partie ne propose pas (`livreEcarte`) ; absent : ceux du jeu. #4919 */
  livresEcartes?: CompositionDeclaree['livresEcartes'];
  /** Le niveau de difficulté d'une partie neuve (`JeuOuvert.niveaux`) ; absent : le jeu tel quel. MyEdO/game#5215 */
  niveau?: string;
}

/** Les entrées d'une partie neuve, ou l'erreur de validation qui les refuse ; cadence et dés fixés sont jugés par la
 *  table des préférences (`valeurDEntree`), le cœur par `coeurSchema`. */
export function nouvellesEntrees(options: { graine?: number; cadence?: unknown; desFixes?: unknown; regles?: Record<string, unknown>; coeur?: unknown; livresEcartes?: EntreesDeLEntete['livresEcartes'] }, cat: Catalogue = catalogueDuProcessus()): EntreesDeLEntete {
  const graine = options.graine ?? 1;
  valider(Number.isInteger(graine), `graine non entière : ${graine}`);
  const regles = options.regles ?? {};
  const refus = refusDesSurcharges(regles);
  valider(refus.length === 0, `règles refusées : ${refus.map((r) => humanizeRefus(r.raison, cat)).join(' ; ')}`);
  const coeur = options.coeur === undefined ? undefined : coeurSchema.safeParse(options.coeur);
  valider(coeur === undefined || coeur.success, `cœur de règles non conforme : ${JSON.stringify(options.coeur)} (${coeurSchema.options.join(', ')})`);
  return {
    graine, regles: regles as Readonly<Record<string, RuleValue>>,
    cadence: preference('combat-cadence', options.cadence) as Cadence,
    desFixes: preference('des-fixes', options.desFixes) as boolean,
    ...(coeur?.success ? { coeur: coeur.data } : {}),
    ...(options.livresEcartes ? { livresEcartes: options.livresEcartes } : {}),
  };
}

/** Les entrées d'une partie du jeu à la graine `graine` : les règles maison `regles`, le cœur de règles `coeur`
 *  (absent : celui du jeu), les livres qu'elle ne propose pas `livresEcartes` (absents : ceux du jeu), et la cadence et les dés fixés en vigueur aux préférences de l'hôte, que l'ouverture de la
 *  partie repose ; `cadence` : celle du jeu (`JeuOuvert.cadence`), pour le joueur qui n'en a choisi aucune. */
export function entreesDuJeu(graine: number, regles: Readonly<Record<string, RuleValue>>, coeur?: unknown, livresEcartes?: EntreesDeLEntete['livresEcartes'], cadence?: Cadence, cat: Catalogue = catalogueDuProcessus()): EntreesDeLEntete {
  return nouvellesEntrees({ graine, regles, coeur, livresEcartes, cadence: (!preferenceChoisie('combat-cadence') && cadence) || preferenceDef('combat-cadence')!.get(), desFixes: preferenceDef('des-fixes')!.get() }, cat);
}

/** La composition de la partie du jeu `jeu` : celle du jeu, sous les règles maison `regles` et, quand ils sont donnés, le
 *  cœur de règles `coeur` et les livres écartés `livresEcartes`, qui remplacent ceux du jeu. #6167 ; #4919 */
function compositionDeLaPartie(jeu: JeuOuvert<Livre>, { regles, coeur, livresEcartes }: Pick<EntreesDeLEntete, 'regles' | 'coeur' | 'livresEcartes'>): CompositionDeclaree {
  return { ...jeu.composition, regles, ...(coeur ? { coeur } : {}), ...(livresEcartes ? { livresEcartes } : {}) };
}

/** La valeur de la préférence `id` qu'une entrée `v` donne (`valeurDEntree`), ou l'erreur de validation qui la refuse. */
function preference(id: IdDePreference, v: unknown): PrefValue {
  const valeur = valeurDEntree(id, v);
  if (valeur === undefined) {
    const forme = preferenceDef(id);
    const options = forme?.kind === 'mode' ? forme.options : null;
    throw new ErreurDeGeste('validation', `${id} non conforme : ${JSON.stringify(v)}${options ? ` (${options.join(', ')})` : ''}`);
  }
  return valeur;
}

/** La tenue des jetons programmés d'une partie : chaque jeton qu'un résultat programme reçoit un numéro, dans l'ordre
 *  d'arrivée (`programmes`), à partir de `premier` ; `reprendre` rejoue celui d'un numéro, une fois ; `suivant` : le
 *  numéro que recevra le prochain, d'où un hôte qui ouvre une partie après l'autre fait partir la tenue de la suivante,
 *  aucun numéro ne désignant deux jetons. */
export function tenueDesJetons(partie: Pick<Partie, 'reprendre'>, premier = 0) {
  const tenus = new Map<number, Jeton>();
  let suivant = premier;
  return {
    programmes(resultat: ResultatDeLAppel): Programme[] {
      return resultat.evenements.flatMap((e) => {
        if (e.type !== 'programme') return [];
        const id = suivant++;
        tenus.set(id, e.jeton);
        const { delai, apresDeplacement } = e;
        return [{ id, delai, ...(apresDeplacement ? { apresDeplacement } : {}) }];
      });
    },
    reprendre(id: number): ResultatDeLAppel {
      const jeton = tenus.get(id);
      if (!jeton) throw new ErreurDeGeste('validation', `jeton inconnu : ${id}`);
      tenus.delete(id);
      return partie.reprendre(jeton);
    },
    suivant: (): number => suivant,
  };
}

/** La tenue des jetons d'une partie. */
export type TenueDesJetons = ReturnType<typeof tenueDesJetons>;

/** Une partie au groupe : la partie du noyau et la tenue de ses jetons. */
export interface PartieAuGroupe {
  partie: Partie;
  jetons: TenueDesJetons;
}

/** Une partie ouverte sur un lancement : la partie au groupe, et le résultat du lancement. */
export interface PartieOuverte extends PartieAuGroupe {
  lancement: ResultatDeLAppel;
}

/** Ouvre la partie des entrées `entrees` sur l'état `etat` (`creerPartie`) : l'état initial, au groupe, sans scène ni
 *  lancement, dont le groupe se compose par les verbes du noyau avant de se lancer (`Partie.lancer`). Une sauvegarde se
 *  rouvre par `rouvrirLaSauvegarde`, qui partage cette ouverture sous le catalogue qu'il a composé. La suite des
 *  brouillons part de la graine des entrées, celle d'une sauvegarde reprise telle qu'elle (#5717). Le jeu `jeu` déclare la taille de son groupe, un entier d'au moins 1, le
 *  format du contenu de son projet, la succession d'un patron mort, s'il tient une réserve, la richesse de départ d'une compagnie
 *  ses profils de compagnie, chacun admis par `refusDuProfil` sous le catalogue de la partie, branché par sa création,
 *  et le réglage de son tour, admis par `refusDuReglageDuTour` sur la carte, les profils, le catalogue et les scènes de la partie : un profil ou un
 *  réglage refusé ferme la partie. Une partie neuve (aucune compagnie remise par `etat`) pose le départ de sa carte
 *  (`poserLeDepart`) : le groupe au lieu de départ, et les compagnies de départ, chacune d'un profil que le jeu déclare
 *  (`refusDesCompagniesDeDepart`), sans quoi la partie se ferme ; les factions `humaines` y ont une compagnie sans profil,
 *  celle du groupe pour la première, à la place de celle de l'IA (MyEdO/game#5215). Une partie sans tour (`EtatDeJeu.tourDeCampagne`, celui d'une sauvegarde rouverte)
 *  d'un jeu qui déclare un réglage s'ouvre au tour 1 (`premierTour`). Son catalogue est la bibliothèque sous les règles
 *  des entrées, sous leur cœur de règles, les modifications et le livre de la composition du jeu (`compositionDeLaPartie`). Le héros est persisté par le service `persisterLeHeros` de l'hôte (`EntreesDeLaPartie`), ses jetons
 *  numérotés à partir de `premierJeton`. */
export function ouvrirAuGroupe(entrees: EntreesDeLEntete, jeu: JeuOuvert<Livre>, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'], premierJeton = 0, etat?: Partial<EtatDeJeu>, humaines?: readonly string[]): PartieAuGroupe {
  return ouvrirSousLeCatalogue(entrees, auNiveau(jeu, entrees.niveau), composerLeJeu(compositionDeLaPartie(jeu, entrees)), persisterLeHeros, premierJeton, etat, humaines);
}

/** Ouvre ce qu'ouvre `ouvrirAuGroupe`, sous le catalogue `catalogue` déjà composé. */
function ouvrirSousLeCatalogue(entrees: EntreesDeLEntete, jeu: JeuOuvert<Livre>, catalogue: Catalogue, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'], premierJeton: number, etat?: Partial<EtatDeJeu>, humaines?: readonly string[]): PartieAuGroupe {
  const { tailleDuGroupe, formatDuContenu, successionDuPatron, offreLesPretires, richesseDeDepartDeCompagnie, profilsDeCompagnie, reglageDuTour } = jeu;
  valider(Number.isInteger(tailleDuGroupe) && tailleDuGroupe >= 1, `taille du groupe non entière ou nulle : ${tailleDuGroupe}`);
  const initial = { ...etatInitialDuJeu(etat?.gameTime ?? campaignStart(catalogue), catalogue), suiteDesBrouillons: { graine: entrees.graine, rang: 0 }, niveau: entrees.niveau ?? null };
  const tourDeCampagne = etat?.tourDeCampagne ?? (reglageDuTour ? premierTour(initial.gameTime, entrees.graine) : null);
  const partie = retenir(creerPartie({
    ...initial, ...etat, tailleDuGroupe, formatDuContenu, successionDuPatron, offreLesPretires, richesseDeDepartDeCompagnie, profilsDeCompagnie, reglageDuTour, tourDeCampagne,
  }, {
    graine: entrees.graine,
    catalogue,
    cadence: entrees.cadence,
    desFixes: entrees.desFixes,
    persisterLeHeros,
  }), entrees, jeu.campagnes);
  for (const [id, profil] of Object.entries(profilsDeCompagnie)) {
    const refus = refusDuProfil(profil, catalogue, partie.etat().worldMap);
    if (refus === null) continue;
    partie.fermer();
    throw new ErreurDeGeste('validation', `profil de compagnie « ${id} » refusé : ${humanizeRefus(refus, catalogue)}`);
  }
  const refusDuReglage = reglageDuTour && refusDuReglageDuTour(reglageDuTour, partie.etat(), sceneDuRegistre);
  if (refusDuReglage) {
    partie.fermer();
    throw new ErreurDeGeste('validation', `réglage du tour refusé : ${humanizeRefus(refusDuReglage, catalogue)}`);
  }
  const { worldMap } = partie.etat();
  if (etat?.compagnies === undefined && worldMap) {
    const refus = refusDesCompagniesDeDepart(worldMap, profilsDeCompagnie, [...ambitionsDeLaPartie(partie.etat().campaignNarratif, catalogue).values()], catalogue, humaines);
    if (refus) {
      partie.fermer();
      throw new ErreurDeGeste('validation', `compagnies de départ refusées : ${humanizeRefus(refus, catalogue)}`);
    }
    partie.etat().poserLeDepart(undefined, humaines);
  }
  return { partie, jetons: tenueDesJetons(partie, premierJeton) };
}

/** Rouvre sur ce que le jeu `declare` déclare au niveau de la partie (`auNiveau`, `ouvrirAuGroupe`) la partie de la sauvegarde `save` (`chargerLaSave`), sur
 *  ses règles maison, son cœur de règles et ses livres écartés, ses dés repris à la graine que la save a gardée (`graine`). La composition de
 *  la partie sous les règles, le cœur et les livres écartés de la save (`compositionDeLaPartie`), composée une fois, est le catalogue du chargement et de la partie (MyEdO/game#5081) ; une compagnie sauvegardée y perd le
 *  pilotage d'un profil que le jeu ne déclare pas (`sansPilotageInconnu`). Le journal du groupe et celui
 *  des compagnies perdent les entrées qui citent une donnée disparue (`sansEntreeIllisible`). `retraits` : ce que cette version du jeu ne
 *  connaît plus et que le chargement a retiré, ces profils et ces entrées compris. MyEdO/game#5214 ; MyEdO/game#3065 */
export function rouvrirLaSauvegarde(
  save: SaveGame,
  declare: JeuOuvert<Livre>,
  persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'],
  premierJeton = 0,
  pilotage?: Pick<EntreesDeLEntete, 'cadence' | 'desFixes'>, cat: Catalogue = catalogueDuProcessus()
): PartieAuGroupe & Pick<ReturnType<typeof chargerLaSave>, 'retraits'> {
  const jeu = auNiveau(declare, save.data.niveau);
  const reglesRetenues = elaguerLePersiste({ regles: save.rules }, cat).regles;
  const catalogue = composerLeJeu(compositionDeLaPartie(jeu, { regles: reglesRetenues, coeur: save.coeur, livresEcartes: save.livresEcartes }));
  const { etat, regles, graine, retraits } = chargerLaSave(save, catalogue);
  const { compagnies, profils } = sansPilotageInconnu(etat.compagnies, jeu.profilsDeCompagnie);
  const lisible = <M extends Parameters<typeof sansEntreeIllisible>[0]>(memoire: M) => lireSousLeCatalogue(catalogue, () => sansEntreeIllisible(memoire, (e) => redigerLEntree(e, catalogue)));
  const duGroupe = lisible(etat);
  const desAutres = compagnies.map((c) => (c.memoire ? lisible(c.memoire) : null));
  const journal = [...new Set([...duGroupe.cites, ...desAutres.flatMap((m) => m?.cites ?? [])])];
  const entrees = pilotage ? nouvellesEntrees({ graine, regles, coeur: save.coeur, livresEcartes: save.livresEcartes, ...pilotage }, catalogue) : entreesDuJeu(graine, regles, save.coeur, save.livresEcartes, jeu.cadence, catalogue);
  return {
    ...ouvrirSousLeCatalogue(entrees, jeu, catalogue, persisterLeHeros, premierJeton, {
      ...duGroupe.memoire, compagnies: compagnies.map((c, i) => (desAutres[i]?.cites.length ? { ...c, memoire: desAutres[i].memoire } : c)),
    }),
    retraits: profils.length || journal.length ? cumulerLesRetraits(retraits, { regles: [], etats: [], groupes: [], entrees: {}, profils, journal }) : retraits,
  };
}

/** Ouvre la partie des entrées `entrees` sur ce que le jeu `jeu` déclare (`ouvrirAuGroupe`), puis lance ce que
 *  `lancement` construit aux ids de la partie (`forgerUnId`) sous son catalogue. Un lancement qui lève ferme la partie. */
export function ouvrirLeLancement(entrees: EntreesDeLEntete, jeu: JeuOuvert<Livre>, lancement: (idNeuf: FabriqueDId, cat: Catalogue) => LancementDeScenario, persisterLeHeros: EntreesDeLaPartie['persisterLeHeros'], premierJeton = 0): PartieOuverte {
  const o = ouvrirAuGroupe(entrees, jeu, persisterLeHeros, premierJeton);
  try {
    return { ...o, lancement: o.partie.lancer(lancement(o.partie.etat().forgerUnId, o.partie.etat().catalogue)) };
  } catch (erreur) {
    o.partie.fermer();
    throw erreur;
  }
}
