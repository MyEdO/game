/**
 * LE PROPRIÉTAIRE DE L'ÉTAT DU JEU hors du web (#2817 D7, D8, #3058) : l'état et les actions du noyau
 * (`creerActionsDuNoyau`), le catalogue de la partie (`CatalogueDeLaPartie`), l'écriture de zustand suivie de la transition du jeu (`transitionDuJeu`) et du tick
 * automatique (`planifierLeTickAuto`), l'abonnement, le branchement (`brancherLeJeu`), les entrées de D8 et une
 * plateforme dont l'appel différé rend un jeton, signalé à `surProgramme` et rejoué par `reprendre`. La partie
 * (`partie.ts`) et le banc de test (`banc.testkit.ts`) le composent. Le catalogue de la partie est celui de ses entrées
 * (`EntreesDeLaPartie.catalogue`), remplacé par `recomposer` ; tant qu'il est branché, le propriétaire en branche le
 * lecteur au moteur (`brancherLeCatalogue`) et en signale les règles (`signalerLesRegles`). Plusieurs peuvent être
 * ouverts dans un contexte JS, un seul branché (`branchement.ts`, #4862) : l'ouverture et `brancher` suspendent celui
 * qui l'est, qui garde ses singletons de module (RNG de combat, cadence, dés fixés, registre des scènes, plateforme,
 * écoutes) et les repose à son propre `brancher`. La cadence et les dés fixés d'avant son ouverture reviennent
 * à sa fermeture.
 */
import type { ActionsDuNoyau } from './actionsDuNoyau';
import type { JeuDuNoyau, MachinerieDuNoyau } from './machinerieDuNoyau';
import type { EtatDeJeu, Jeu } from './etat';
import type { Get, SetDesClesReservees } from './flowTypes';
import type { EntreesDeLaPartie } from './partie';
import { creerActionsDuNoyau } from './fabriquesDuNoyau';
import { brancherLeJeu, debrancherLeJeu, jeuBranche, suspendreLeJeuBranche, type Branchement } from './branchement';
import { tablesDuJeu } from './tablesDuJeu';
import { jetonNeuf, poserLaPlateforme, retirerLaPlateforme, type Jeton, type Plateforme } from './plateforme';
import { transitionDuJeu } from './transitionDuJeu';
import { journaliser } from './combatLog';
import type { EntreeDuJournal } from '../engine/journal';
import { stabiliserLesPlaiesDuPatient } from './acteDeSoin';
import { ENTREES_DES_DOSSIERS, nouveauxDossiersDeDestinee, ouvrirLesInstructionsDeDestinee } from './instructionDeDestinee';
import { patchAvecIdsNeufs } from './idsDuMonde';
import { planifierLeTickAuto } from './combatAuto';
import { battleRng, poserBattleRng, seedBattleRng } from './battleRng';
import { brancherLeCatalogue, signalerLesRegles, surchargesHorsPartie } from '../engine/policy';
import { setCadence } from '../engine/cadence';
import { setDesFixes } from '../engine/fixedDie';
import { preferenceDef, retenirLeChoix, type IdDePreference, type PrefValue } from './preferences';
import type { RNGAGraine } from '../engine/dice';
import { patchDeLEquipement } from './monde/carrier';
import { narratifDuPaquet, poserLeRegistre, reposerPaquetDeCampagne, retirerLeRegistre, type SceneDuRegistre } from './monde/registreDesScenes';
import { reposerLaSceneDuBord } from './voyageEnMer/bord';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Un écrit de zustand : un objet, ou une fonction de l'état, fusionné au premier niveau. */
export type Ecrit = Partial<JeuDuNoyau> | ((s: JeuDuNoyau) => Partial<JeuDuNoyau>);

export interface ProprietaireDuJeu {
  get: Get;
  /** Le `set` brut : il écrit aussi les clés réservées, pour leurs seuls écrivains. */
  set: SetDesClesReservees;
  actions: ActionsDuNoyau & MachinerieDuNoyau;
  /** Abonne `fn`, appelée après chaque écriture (avant sa transition) avec l'état et le précédent ; rend le désabonnement. */
  abonner: (fn: (etat: Jeu, prev: Jeu) => void) => () => void;
  /** Rejoue le jeton en attente `jeton`, une fois ; faux s'il n'est pas en attente. */
  reprendre: (jeton: Jeton) => boolean;
  /** Abandonne tous les jetons en attente, sans les rejouer. */
  abandonner: () => void;
  /** Remplace le catalogue de la partie par `catalogue` (`CatalogueDeLaPartie`). */
  recomposer: (catalogue: Catalogue) => void;
  /** Branche ce propriétaire, s'il ne l'est pas : suspend le branché, puis repose ce que celui-ci avait gardé. */
  brancher: () => void;
  /** Suspend ce propriétaire, s'il est branché, et rend au joueur les préférences d'avant son ouverture, jusqu'à ce qu'il se
   *  rebranche. MyEdO/game#7945 */
  suspendre: () => void;
  /** Pose les écoutes que `poser` ouvre tant que ce propriétaire est branché ; `poser` rend leur coupure. */
  ecouterBranche: (poser: () => () => void) => void;
  fermer: () => void;
}

/** Des préférences de la partie, tenues hors de leurs singletons. */
type PreferencesTenues = Map<IdDePreference, PrefValue>;

/** Ce qu'un propriétaire suspendu garde des singletons de module qu'il pose hors du branchement. */
interface Garde {
  rng: RNGAGraine;
  preferences: PreferencesTenues;
  scenes: Record<string, SceneDuRegistre>;
}

/** Les préférences que chaque partie tient à elle. */
const PREFERENCES_DE_LA_PARTIE = ['combat-cadence', 'des-fixes'] as const satisfies readonly IdDePreference[];

/** Ce que gardent les propriétaires suspendus. */
const gardes = new Set<Garde>();
/** Les préférences d'avant l'ouverture de chaque propriétaire ouvert, dans l'ordre des ouvertures. */
const avantChaque: PreferencesTenues[] = [];

const preferencesCourantes = (): PreferencesTenues => new Map(PREFERENCES_DE_LA_PARTIE.map((id) => [id, preferenceDef(id)!.get()]));

function reposerLesPreferences(preferences: PreferencesTenues): void {
  for (const [id, valeur] of preferences) preferenceDef(id)!.set(valeur);
}

/** Rend les préférences `avant` d'un propriétaire qui se ferme : à celui ouvert à sa suite, qui les rendra à son tour, et
 *  au joueur quand aucun n'est branché. */
function rendreLesPreferences(avant: PreferencesTenues): void {
  const rang = avantChaque.indexOf(avant);
  if (rang < 0) return;
  avantChaque.splice(rang, 1);
  if (rang < avantChaque.length) for (const [id, valeur] of avant) avantChaque[rang].set(id, valeur);
  if (!jeuBranche()) reposerLesPreferences(avant);
}

/** Règle la préférence `id` à `valeur`, choisie par le joueur : elle vaut pour la partie branchée, pour toute partie suspendue et après leur fermeture. */
export function choisirLaPreference(id: IdDePreference, valeur: PrefValue): void {
  preferenceDef(id)!.set(valeur);
  retenirLeChoix(id);
  for (const preferences of [...avantChaque, ...[...gardes].map((g) => g.preferences)]) if (preferences.has(id)) preferences.set(id, valeur);
}

/** Ouvre le propriétaire sur `etatInitial`, sa couche narrative re-dérivée de son paquet (`narratifDuPaquet`), et les
 *  entrées `entrees` ; chaque jeton programmé est signalé à `surProgramme`. MyEdO/game#7020 */
export function ouvrirLeProprietaire(
  etatInitial: EtatDeJeu,
  entrees: EntreesDeLaPartie,
  surProgramme: (jeton: Jeton, delai: number, apresDeplacement?: readonly string[]) => void,
): ProprietaireDuJeu {
  suspendreLeJeuBranche();
  const avant = preferencesCourantes();
  avantChaque.push(avant);
  const enVol = new Map<Jeton, () => void>();
  const abonnes = new Set<(etat: Jeu, prev: Jeu) => void>();
  const get: Get = () => etat;
  const stabiliserAvantPublication = (s: JeuDuNoyau): JeuDuNoyau => {
    if (!s.medic || s.net.mode === 'invite') return s;
    return { ...s, ...patchAvecIdsNeufs(s, (idNeuf) => stabiliserLesPlaiesDuPatient(s, idNeuf)) };
  };
  const preparerLaPublication = (prev: JeuDuNoyau, s: JeuDuNoyau) => {
    const stabilise = stabiliserAvantPublication(s);
    const dossiers = ENTREES_DES_DOSSIERS.every((k) => stabilise[k] === prev[k]) ? {} : nouveauxDossiersDeDestinee(stabilise);
    const etat = Object.keys(dossiers).length
      ? { ...stabilise, dossiersDeDestinee: { ...stabilise.dossiersDeDestinee, ...dossiers } }
      : stabilise;
    return { etat, dossiers };
  };
  const poserAvantPublication = (partiel: Ecrit): void => {
    const patch = typeof partiel === 'function' ? partiel(etat) : partiel;
    etat = { ...etat, ...patch };
  };
  const ecrire = (partiel: Ecrit): void => {
    const patch = typeof partiel === 'function' ? partiel(etat) : partiel;
    // Le patch de l'updater se fusionne sur l'état courant, lu après lui (zustand).
    const prev = etat;
    if (Object.is(patch, prev)) return;
    const publication = preparerLaPublication(prev, { ...prev, ...patch });
    etat = publication.etat;
    ouvrirLesInstructionsDeDestinee(etat, poserAvantPublication, publication.dossiers);
    if (etat.catalogue !== prev.catalogue && jeuBranche() === branchement) signalerLesRegles(etat.catalogue.composition.regles);
    for (const fn of abonnes) fn(etat, prev);
    const dits: EntreeDuJournal[] = [];
    const transition = transitionDuJeu(prev, etat, dits);
    if (transition) ecrire(transition);
    journaliser(get, set, dits);
    planifierLeTickAuto(get, set);
  };
  const set = ecrire as SetDesClesReservees;
  const actions = creerActionsDuNoyau(get, set);
  let etat: JeuDuNoyau = { ...etatInitial, ...narratifDuPaquet(etatInitial.campaignDoc), ...actions, catalogue: entrees.catalogue };
  /** Branche au moteur le lecteur du catalogue de la partie et en signale les règles. */
  const brancherSonCatalogue = (): void => {
    brancherLeCatalogue(() => etat.catalogue);
    signalerLesRegles(etat.catalogue.composition.regles);
  };
  // L'équipement se projette sous les règles des entrées (`armuresSousLesRegles`).
  brancherSonCatalogue();
  etat = stabiliserAvantPublication({ ...etat, ...patchDeLEquipement(etatInitial, etat.catalogue) });

  const plateforme: Plateforme = {
    programmer: (suite, delai, apresDeplacement) => {
      const jeton = jetonNeuf();
      enVol.set(jeton, suite);
      surProgramme(jeton, delai, apresDeplacement);
      return jeton;
    },
    enAttente: (jeton) => enVol.has(jeton),
    persisterLeHeros: entrees.persisterLeHeros,
  };
  /** Les écoutes posées tant que le propriétaire est branché, et leurs coupures quand elles le sont. */
  const ecoutes: (() => () => void)[] = [];
  let coupures: (() => void)[] = [];
  const couper = (): void => {
    for (const c of coupures) c();
    coupures = [];
  };
  /** Retire du moteur le lecteur du catalogue de la partie et signale les règles posées hors partie. */
  const debrancherSonCatalogue = (): void => {
    brancherLeCatalogue(null);
    signalerLesRegles(surchargesHorsPartie());
  };
  /** Ce que le propriétaire a gardé à sa suspension ; `null` tant qu'il est branché. */
  let garde: Garde | null = null;
  const branchement: Branchement = {
    get,
    set,
    suspendre: () => {
      garde = { rng: battleRng(), preferences: preferencesCourantes(), scenes: retirerLeRegistre() };
      gardes.add(garde);
      debrancherSonCatalogue();
      retirerLaPlateforme();
      couper();
    },
  };
  const poser = (): void => {
    poserLaPlateforme(plateforme);
    coupures = ecoutes.map((e) => e());
    brancherLeJeu(branchement, tablesDuJeu());
    brancherSonCatalogue();
  };
  seedBattleRng(entrees.graine);
  setCadence(entrees.cadence);
  setDesFixes(entrees.desFixes);
  poser();
  reposerPaquetDeCampagne(etatInitial.campaignDoc, etat.catalogue);
  reposerLaSceneDuBord(etat, etat.catalogue);
  // Une save ne porte pas les auras reçues (`snapshotSave`) : l'état ouvert les projette de ses possessions.
  etat = { ...etat, ...transitionDuJeu({ ...etat, possessions: [] }, etat) };

  return {
    get,
    set,
    actions,
    abonner: (fn) => {
      abonnes.add(fn);
      return () => { abonnes.delete(fn); };
    },
    reprendre: (jeton) => {
      const suite = enVol.get(jeton);
      if (!suite) return false;
      enVol.delete(jeton);
      suite();
      return true;
    },
    abandonner: () => enVol.clear(),
    recomposer: (catalogue) => ecrire({ catalogue }),
    brancher: () => {
      if (jeuBranche() === branchement) return;
      if (!garde) throw new Error('[noyau] propriétaire débranché sans suspension : il ne se rebranche pas');
      const g = garde;
      suspendreLeJeuBranche();
      gardes.delete(g);
      garde = null;
      poserBattleRng(g.rng);
      reposerLesPreferences(g.preferences);
      poserLeRegistre(g.scenes);
      poser();
    },
    suspendre: () => {
      if (jeuBranche() !== branchement) return;
      suspendreLeJeuBranche();
      reposerLesPreferences(avant);
    },
    ecouterBranche: (poserLEcoute) => {
      ecoutes.push(poserLEcoute);
      if (jeuBranche() === branchement) coupures.push(poserLEcoute());
    },
    fermer: () => {
      if (jeuBranche() === branchement) {
        debrancherSonCatalogue();
        retirerLaPlateforme();
        debrancherLeJeu();
        couper();
      }
      rendreLesPreferences(avant);
      if (garde) gardes.delete(garde);
      garde = null;
      ecoutes.length = 0;
      enVol.clear();
      abonnes.clear();
    },
  };
}
