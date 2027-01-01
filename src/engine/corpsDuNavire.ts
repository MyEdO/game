/** L'état qu'une coque de navire garde entre deux voyages, qu'elle soit le navire de campagne ou une possession à quai. MDG 54-81 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Formula } from './ops/formules';
import type { PieceGardee } from './possession';
import type { ActiveEffect, Combatant, NavalTraitRef } from './types';

/** Le corps d'un navire que la partie garde : son véhicule, sa coque et son armement. */
export interface CorpsDuNavire {
  vehicleId: string;
  /** #30 — Blessures de COQUE persistantes (absent = coque intacte). Synchronisées par le voyage
   *  maritime (`persistHullWounds`) et les réparations ; la coque de trajet en repart. */
  wounds?: { current: number; max: number };
  /** MDG 79 l.79 */
  usure?: number;
  /** Ses pièces telles que son dernier combat les a rendues (`rendreLesPieces`), la pièce perdue `destroyed` ; absent, celles
   *  de ses postes (`postesDeLaCoque`). L'avitaillement rend ce qui manque à l'armement de sa fiche. MyEdO/game#7464 ;
   *  MDG 57 l.45-59 ; MDG 70 l.111 ; AA 79 l.44-51 ; DPG 34 l.431 */
  pieces?: PieceGardee[];
  /** Améliorations d'INSTANCE posées au chantier (MDG 56 — Clinfoc, Blindage, Ancre…), recopiées
   *  sur la coque au départ (`voyageShip`). */
  upgrades?: NavalTraitRef[];
  /** Salissures (MDG 62 l.34-49) : niveau 0-5 + garde hebdomadaire du Test. */
  fouling?: { niveau: number; lastTestDay?: number };
  /** Ceux de ses États (`conditions`) qu'ôte son nettoyage à un lieu où elle s'amarre (`MapPlace.amarrage`). SYL 09 l.135 */
  etatsJusquAuNettoyage?: string[];
  /** Les jauges que le navire tient (`jauges.json`), nées avec lui (`jaugesNeuves`) ; absente, une jauge vaut sa base.
   *  MDG 74 l.11-13 ; MDG 79 l.7 */
  jauges: import('./jauges').JaugesPortees;
  /** MDG 78 l.15, l.19 */
  daysToEvent?: number;
  /** L'Humeur de Manann se calcule : posé quand un Miracle s'offre avant le dé, levé au dé (`calculerLHumeur`). MDG 50 l.55 */
  humeurACalculer?: true;
  /** SABOTAGE authoré sur cette coque (MDG 72 l.40-42) — clampé [-5,0] par `shipSaboteurDR`,
   *  recopié sur la coque de trajet (`voyageShip`) comme `upgrades`/`wounds`. */
  saboteurDR?: number;
  /** Les usages pris de son matériel de bord (`Combatant.materielUse`), rendus par l'avitaillement. EER 014 l.79 */
  materielUse?: Combatant['materielUse'];
  /** L'ouvrage entamé de ses Critiques (`Combatant.reparationsEnCours`). MDG 70 l.41 */
  reparationsEnCours?: Combatant['reparationsEnCours'];
  /** Celles de ses Blessures que rend une réparation de fortune, perdues de nouveau à la fin de l'aventure
   *  (`purgeAdventureEffects`). DPG 28 l.25 */
  blessuresRafistolees?: number;
  /** Les leçons que ses inscrits ont reçues, dans leur ordre : les Augmentations gagnées, et celles de l'instructeur
   *  (`plafond`), que le gain ne passe pas (`membreDuBord`). MDG 80 l.33-37 */
  formation?: { id: string; spec?: string; advances: number; plafond: number }[];
  /** MDG 70 l.41, l.58-66 */
  criticals?: string[];
  /** Les États persistants de sa coque (`EtatData.persistsAfterCombat`), écrits avec ses Blessures (`persistHullWounds`),
   *  recopiés sur la coque au départ (`voyageShip`). MDG 69 l.15, MDG 70 l.19-25 ; MSRC 29 l.29-61 */
  conditions?: Combatant['conditions'];
  /** Modificateurs de M et de Manœuvre posés par un événement (op `navireMod`). MDG 79 l.72, l.74 */
  modificateurs?: import('./seaVoyage').ModificateurDuNavire[];
  /** Les effets que la coque porte à l'horloge, un sort lancé sur elle : écrits par `ecrireLesEffetsDuNavire`, rechargés par
   *  `rechargerLesAvariesDuNavire`, purgés par `purgeSurAvanceDHorloge`. HEPG 46 l.137, l.175 */
  effets?: ActiveEffect[];
  /** Météos imposées par un événement (op `meteoImposee`), valables en mer comme au départ d'un port. MDG 79 l.167 */
  meteosImposees?: import('./seaVoyage').MeteoImposeeDuNavire[];
  /** Eau douce embarquée (litres — tonneau : 145 L, MDG 76 l.9). Absent = eau non suivie, l'accès
   *  à l'eau suit la règle `penurie-d-eau` (`entretien/faits.ts`, `eauDuPays`). */
  waterLitres?: number;
  /** Les tonneaux d'eau du bord, pleins et vides, notés quand on y boit (`boireLEauDuBord`) ; absent : ceux que `waterLitres` remplit.
   *  MDG 76 l.9 ; MDG 11 l.39 */
  tonneauxDEau?: number;
  /** Le tonneau d'eau qu'un malade a contaminé, source de contagion jusqu'à ce qu'il soit vide (`boireLEauDuBord`). MDG 75 l.8 */
  tonneauContamine?: import('./seaNavigation').TonneauContamine;
  /** VIVRES de bord embarqués, en lots datés de la cale (`LotDeVivres`), mangés en mer par l'équipage PNJ
   *  (`consumeCrewProvisions`, `voyageEnMer/coque.ts`) et par les héros (`runDailyUpkeep`), le périssable pourri purgé
   *  par `purgeSurAvanceDHorloge`. MDG 74 l.41, MDG 76 l.5, l.11-18. Absent = vivres de bord non suivis, les héros
   *  mangent leur sac. #245 ; #4058 ; #4453 */
  provisions?: import('./provisions').LotDeVivres[];
  /** Milles de la DERNIÈRE traversée accomplie — vente à un port PRODUCTEUR : « Si le bateau a
   *  parcouru plus de 100 milles » (MDG 81 l.59). Absent = navire à quai depuis sa mise à l'eau. */
  lastVoyageMilles?: number;
  /** L'équipage PNJ, un porteur de maladies collectif lu et écrit par `porteursABord`.
   *  LDB 20 l.123 ; MDG 74 l.42, MDG 75 l.7-8, l.29-31 */
  porteurDeLEquipage?: import('./disease').MaladiesDuPorteur;
  /** #216 — Équipage SALARIÉ embauché (barème `crew-roles.json`). Absent/vide = aucun équipage salarié
   *  = aucune paie prélevée à l'entretien hebdomadaire. */
  crew?: import('./crewMorale').CrewHire[];
  /** #216 — Solde hebdomadaire NON payée cumulée (sous de cuivre) : bourse insuffisante au tick →
   *  `pas-de-paie` et dette accumulée ici. Absent = aucune dette. */
  wagesOwed?: number;
  /** Recueillis à un rôle d'équipage qui servent SANS SOLDE (op `equipage`, `sansSolde`) : jusqu'au prochain port, où ils
   *  rejoignent `crew` (`accosterLeNavire`), ou jusqu'à la minute `jusqua` de `gameTime`, où ils le rejoignent
   *  (`purgeSurAvanceDHorloge`). MDG 79 l.81, l.85 */
  recueillisSansSolde?: import('./crewMorale').CrewHireATerme[];
  /** Colis à livrer (op `commission`) : le lieu de destination (`placeId`), le montant reçu à l'accostage dans ce
   *  lieu (sous de cuivre) et la source ; chaque commission tombe à sa livraison. MDG 79 l.179 */
  commissions?: { label: string; placeId: IdDeLieu; brass: number }[];
  /** Constructeur de navires de l'escale (op `constructeurDEscale`) : la Compétence de son Test de réparation et la
   *  durée en jours de chacun de ses travaux, tirée à chaque réparation ou Amélioration ; levé à l'appareillage.
   *  MDG 79 l.173 */
  constructeurDEscale?: { value: number; duration: Formula };
  /** Prix de la ration-jour de vivres frais à l'escale (op `rationsDEscale`), en sous de cuivre ; levé à l'appareillage.
   *  MDG 79 l.180 */
  rationsDEscale?: number;
  /** Enc de cargaison perdus au PROCHAIN déchargement dans le port de l'escale (op `cargaison`,
   *  `perteAuDechargement`) ; levé à l'accostage suivant. MDG 79 l.169 */
  perteAuDechargement?: number;
  /** INFESTATION de la cale (op `infestation`) jusqu'à son extermination : `progres` DR cumulés au Test
   *  étendu `crewTestType` ; `chaqueNuit` joue à chaque nuit en mer ; `assaillie`, posé par une étape à DR
   *  négatif, fait jouer `surDRNegatif` au soir. MDG 79 l.65, l.69 ; MDG 73 l.43-49 */
  infestation?: {
    label: string;
    crewTestType: string;
    difficulty: import('./types').Difficulty;
    drCible: number;
    progres: number;
    chaqueNuit: import('./flowCore').Flow;
    /** MDG 79 l.65, l.69 */
    surDRNegatif?: import('./flowCore').Flow;
    /** MDG 79 l.65, l.69 */
    assaillie?: true;
  };
}
