/** L'état qu'une coque de navire garde entre deux voyages, qu'elle soit le navire de campagne ou une possession à quai. MDG 12-15 */
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Formula } from './ops/formules';
import type { PieceGardee } from './possession';
import type { ActiveEffect, Combatant, NavalTraitRef } from './types';

/** La coque, l'usure, les pièces et les effets qu'un navire à quai garde. MDG 12-15 */
export interface CorpsDuNavire {
  vehicleId: string;
  /** #30 — Blessures de COQUE persistantes (absent = coque intacte). Synchronisées par le voyage
   *  maritime (`persistHullWounds`) et les réparations ; la coque de trajet en repart. */
  wounds?: { current: number; max: number };
  /** MDG 15 l.158 */
  usure?: number;
  /** Ses pièces telles que son dernier combat les a rendues (`rendreLesPieces`), la pièce perdue `destroyed` ; absent, celles
   *  de ses postes (`postesDeLaCoque`). L'avitaillement rend ce qui manque à l'armement de sa fiche. MyEdO/game#7464 ;
   *  MDG 12 l.412-426 ; MDG 13 l.763 ; AA 10 l.270-277 ; DPG 34 l.431 */
  pieces?: PieceGardee[];
  /** Améliorations d'INSTANCE posées au chantier (MDG 12 — Clinfoc, Blindage, Ancre…), recopiées
   *  sur la coque au départ (`voyageShip`). */
  upgrades?: NavalTraitRef[];
  /** Salissures (MDG 13 l.144-159) : niveau 0-5 + garde hebdomadaire du Test. */
  fouling?: { niveau: number; lastTestDay?: number };
  /** Ceux de ses États (`conditions`) qu'ôte son nettoyage à un lieu où elle s'amarre (`MapPlace.amarrage`). SYL 09 l.137 */
  etatsJusquAuNettoyage?: string[];
  /** Les jauges que le navire tient (`jauges.json`), nées avec lui (`jaugesNeuves`) ; absente, une jauge vaut sa base.
   *  MDG 14 l.141-143 ; MDG 15 l.85 */
  jauges: import('./jauges').JaugesPortees;
  /** MDG 15 l.15, l.19 */
  daysToEvent?: number;
  /** L'Humeur de Manann se calcule : posé quand un Miracle s'offre avant le dé, levé au dé (`calculerLHumeur`). MDG 10 l.284 */
  humeurACalculer?: true;
  /** SABOTAGE authoré sur cette coque (MDG 14 l.45-47) — clampé [-5,0] par `shipSaboteurDR`,
   *  recopié sur la coque de trajet (`voyageShip`) comme `upgrades`/`wounds`. */
  saboteurDR?: number;
  /** Les usages pris de son matériel de bord (`Combatant.materielUse`), rendus par l'avitaillement. EER 014 l.79 */
  materielUse?: Combatant['materielUse'];
  /** L'ouvrage entamé de ses Critiques (`Combatant.reparationsEnCours`). MDG 13 l.690 */
  reparationsEnCours?: Combatant['reparationsEnCours'];
  /** Celles de ses Blessures que rend une réparation de fortune, perdues de nouveau à la fin de l'aventure
   *  (`purgeAdventureEffects`). DPG 28 l.25 */
  blessuresRafistolees?: number;
  /** Les leçons que ses inscrits ont reçues, dans leur ordre : les Augmentations gagnées, et celles de l'instructeur
   *  (`plafond`), que le gain ne passe pas (`membreDuBord`). MDG 15 l.295-299 */
  formation?: { id: string; spec?: string; advances: number; plafond: number }[];
  /** MDG 13 l.690, l.708-716 */
  criticals?: string[];
  /** Les États persistants de sa coque (`EtatData.persistsAfterCombat`), écrits avec ses Blessures (`persistHullWounds`),
   *  recopiés sur la coque au départ (`voyageShip`). MDG 13 l.649, l.668-674 ; MSRC 07 l.72-105 */
  conditions?: Combatant['conditions'];
  /** Modificateurs de M et de Manœuvre posés par un événement (op `navireMod`). MDG 15 l.151, l.153 */
  modificateurs?: import('./seaVoyage').ModificateurDuNavire[];
  /** Les effets que la coque porte à l'horloge, un sort lancé sur elle : écrits par `ecrireLesEffetsDuNavire`, rechargés par
   *  `rechargerLesAvariesDuNavire`, purgés par `purgeSurAvanceDHorloge`. HEPG 46 l.137, l.175 */
  effets?: ActiveEffect[];
  /** Météos imposées par un événement (op `meteoImposee`), valables en mer comme au départ d'un port. MDG 15 l.247 */
  meteosImposees?: import('./seaVoyage').MeteoImposeeDuNavire[];
  /** Eau douce embarquée (litres — tonneau : 145 L, MDG 14 l.242). Absent = eau non suivie, l'accès
   *  à l'eau suit la règle `penurie-d-eau` (`entretien/faits.ts`, `eauDuPays`). */
  waterLitres?: number;
  /** Les tonneaux d'eau du bord, pleins et vides, notés quand on y boit (`boireLEauDuBord`) ; absent : ceux que `waterLitres` remplit.
   *  MDG 14 l.242 ; MDG 02 l.212 */
  tonneauxDEau?: number;
  /** Le tonneau d'eau qu'un malade a contaminé, source de contagion jusqu'à ce qu'il soit vide (`boireLEauDuBord`). MDG 14 l.209 */
  tonneauContamine?: import('./provisions').TonneauContamine;
  /** VIVRES de bord embarqués, en lots datés de la cale (`LotDeVivres`), mangés en mer par l'équipage PNJ
   *  (`consumeCrewProvisions`, `voyageEnMer/coque.ts`) et par les héros (`runDailyUpkeep`), le périssable pourri purgé
   *  par `purgeSurAvanceDHorloge`. MDG 14 l.171, l.238, l.245-252. Absent = vivres de bord non suivis, les héros
   *  mangent leur sac. #245 ; #4058 ; #4453 */
  provisions?: import('./provisions').LotDeVivres[];
  /** Milles de la DERNIÈRE traversée accomplie — vente à un port PRODUCTEUR : « Si le bateau a
   *  parcouru plus de 100 milles » (MDG 15 l.365). Absent = navire à quai depuis sa mise à l'eau. */
  lastVoyageMilles?: number;
  /** L'équipage PNJ, un porteur de maladies collectif lu et écrit par `porteursABord`.
   *  LDB 20 l.127-129 ; MDG 14 l.172, l.208-209, l.230-232 */
  porteurDeLEquipage?: import('./disease').MaladiesDuPorteur;
  /** #216 — Équipage SALARIÉ embauché (barème `crew-roles.json`). Absent/vide = aucun équipage salarié
   *  = aucune paie prélevée à l'entretien hebdomadaire. */
  crew?: import('./crewMorale').CrewHire[];
  /** #216 — Solde hebdomadaire NON payée cumulée (sous de cuivre) : bourse insuffisante au tick →
   *  `pas-de-paie` et dette accumulée ici. Absent = aucune dette. */
  wagesOwed?: number;
  /** Recueillis à un rôle d'équipage qui servent SANS SOLDE (op `equipage`, `sansSolde`) : jusqu'au prochain port, où ils
   *  rejoignent `crew` (`accosterLeNavire`), ou jusqu'à la minute `jusqua` de `gameTime`, où ils le rejoignent
   *  (`purgeSurAvanceDHorloge`). MDG 15 l.160, l.164 */
  recueillisSansSolde?: import('./crewMorale').CrewHireATerme[];
  /** Colis à livrer (op `commission`) : le lieu de destination (`placeId`), le montant reçu à l'accostage dans ce
   *  lieu (sous de cuivre) et la source ; chaque commission tombe à sa livraison. MDG 15 l.259 */
  commissions?: { label: string; placeId: IdDeLieu; brass: number }[];
  /** Constructeur de navires de l'escale (op `constructeurDEscale`) : la Compétence de son Test de réparation et la
   *  durée en jours de chacun de ses travaux, tirée à chaque réparation ou Amélioration ; levé à l'appareillage.
   *  MDG 15 l.253 */
  constructeurDEscale?: { value: number; duration: Formula };
  /** Prix de la ration-jour de vivres frais à l'escale (op `rationsDEscale`), en sous de cuivre ; levé à l'appareillage.
   *  MDG 15 l.260 */
  rationsDEscale?: number;
  /** Enc de cargaison perdus au PROCHAIN déchargement dans le port de l'escale (op `cargaison`,
   *  `perteAuDechargement`) ; levé à l'accostage suivant. MDG 15 l.249 */
  perteAuDechargement?: number;
  /** INFESTATION de la cale (op `infestation`) jusqu'à son extermination : `progres` DR cumulés au Test
   *  étendu `crewTestType` ; `chaqueNuit` joue à chaque nuit en mer ; `assaillie`, posé par une étape à DR
   *  négatif, fait jouer `surDRNegatif` au soir. MDG 15 l.144, l.148 ; MDG 14 l.98-104 */
  infestation?: {
    label: string;
    crewTestType: string;
    difficulty: import('./types').Difficulty;
    drCible: number;
    progres: number;
    chaqueNuit: import('./flowCore').Flow;
    /** MDG 15 l.144, l.148 */
    surDRNegatif?: import('./flowCore').Flow;
    /** MDG 15 l.144, l.148 */
    assaillie?: true;
  };
}
