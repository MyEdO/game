/**
 * LES RÉGLAGES D'UN JET EN ATTENTE (#3368) : ce qu'une fenêtre de jet règle avant ou après son dé, sans le tirer —
 * l'arme, la localisation visée, la réaction, la surincantation… Un réglage se joue par un seul verbe,
 * `jetRegler(flux, reglage, valeur[, pid])` (`VerbeDeReglage`) : `ReglagesDuJet` déclare, par flux, chaque réglage et
 * la FORME de sa valeur (une valeur absolue, jamais un incrément ni une bascule), `REGLAGES_DU_JET` sa phase, sa
 * portée et, pour l'incantation, son offre (`offreDeLIncantation`). Le générateur des verbes
 * (`scripts/docs/lib/verbesDeLaPartie.mjs`) lit `ReglagesDuJet` comme `ActionsDuNoyau`, et les hôtes du noyau
 * contrôlent la valeur contre sa forme (`REGLAGES`, `src/hote/verbes.generated.ts`). Le corps de chaque réglage vit
 * chez son flux (`CorpsDesReglages`, `fabriquesDuNoyau.ts`).
 */
import { traitsPortes } from '../engine/talentsPossedes';
import { garanti } from '../lib/garanti';
import type { HitLocation } from '../engine/types';
import type { TestDeSoin } from '../engine/healing';
import type { ModeDeDefenseArmee } from '../engine/modeDeCombat';
import type { OvercastAxis } from '../engine/overcast';
import type { FermetureDuJet } from '../engine/raisonsDuRefus';
import type { FlowKey } from './flowVerbs';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { ReactionDeBouclier } from './pendings/test';
import type {
  IdDAtoutOptionnel,
  IdDeCapDePoussee,
  IdDeDomaineDuLancement,
  IdDActeDeSoin,
  IdDeChanson,
  IdDeChoixDeCibles,
  IdDOptionDuSort,
  IdDeCombattant,
  IdDeDefenseSubstituee,
  IdDeFormeConjuree,
  IdDeHerosPlace,
  IdDeRangee,
  IdDArme,
  IdDObjet,
  IdDOptionDeSurincantation,
  IdDOptionDEtape,
  IdDeVoie,
  IdDeLieuVisable,
} from './designations';
import { domainesEnAttente, offreDeLIncantation, type ReglageOffertDeLIncantation } from './reglagesDIncantation';
import { etapeDAttaqueCourante } from './etapeDAttaque';
import { etapeDIncantationCourante } from './etapeDIncantation';
import { sequenceAbandonOf } from './sequenceCore';
import { feinteDuCoupEnAttente, tirImposeEnAttente } from './combat/environnement';
import { localisationAuPalierEnAttente } from './combat/resolution';
import { manoeuvreOfferte, tourbillonOffert } from './combat/arme';
import { offreDeLEffort } from './combat/effort';
import { distanceAChoisir, manoeuvreCourante } from './combat/manoeuvreDuNavire';
import { candidatsDeLEtape, plusieursParticipants, rangeesAVoies } from './jetDeGroupe';
import { inBattleId } from './monde/combatants';
import { porteurDeLObjet } from './monde/carrier';
import { attaqueDeCle } from '../engine/creatureAttacks';
import { catalogueDu } from '../engine/catalogueDu';
import { chansonsDuChanteur } from './conseilDeBord';
import { soinDeLEtape } from './acteDeSoin';

/** Le verbe qui règle un jet (`ActionsDuNoyau.jetRegler`). */
export const VERBE_DE_REGLAGE = 'jetRegler' as const satisfies keyof VerbeDeReglage;

/** Les réglages de chaque flux de jet qui en a, et la forme de leur valeur. */
export interface ReglagesDuJet {
  cascade: {
    /** La Localisation d'un corps, ou l'emplacement d'une coque ; `null` : au hasard. LDB 14 l.73 ; EDOC 047 l.5 */
    localisation: IdDeLieuVisable | null;
    /** LDB 17 l.68 */
    localisationDuCritique: HitLocation;
    /** `null` : l'arme par défaut du loadout actif. */
    arme: IdDArme | null;
    /** AA 48 l.57-65 */
    atoutOptionnel: IdDAtoutOptionnel;
    /** LDB 10 l.763-769 */
    deuxArmes: boolean;
    /** AA 45 l.37-39 */
    retenirSesCoups: boolean;
    /** CRB 021 l.262 */
    feinte: boolean;
    /** DPG 34 l.437 */
    imposerLeDe: boolean;
    /** ADE II 12 l.75 */
    sansLaCorde: boolean;
    /** LDB 14 l.157 */
    empoigner: boolean;
    /** DPG 21 l.203 */
    tourbillon: boolean;
    /** AA 85 l.9, l.28 */
    manoeuvre: boolean;
    /** AA 85 l.13 */
    localisationAuPalier: HitLocation;
    /** `renoncement` : aucune défense, où la règle l'offre (`defenseRenoncable`). LDB 13 l.123 ; LDB 09 l.105, l.207, l.287 ; CRB 036 l.187 */
    reaction: ModeDeDefenseArmee | IdDeDefenseSubstituee | 'renoncement';
    /** `null` : la main principale. */
    armeDeParade: IdDArme | null;
    /** AA 86 l.79 ; `null` : aucune. */
    porteBouclier: ReactionDeBouclier | null;
    /** LDB 10 l.1033 */
    riposte: boolean;
    /** L'abandon de la séquence en cours (`SequenceDef.abandon`). */
    abandon: true;
    /** La clé de l'option retenue à l'étape « choix » courante (`CascadeStep.options`). */
    choix: IdDOptionDEtape;
    /** Le nombre saisi à l'étape « quantité » courante, ramené à sa plage (`clampStepAmount`). */
    quantite: number;
    /** L'issue retenue à l'étape-jet courante jetée, hors de son défaut (`MonoSpec.issues`) : elle valide l'étape. */
    issue: IdDOptionDEtape;
    /** Les participants du Test de groupe de l'étape (`CascadeStep.candidats`), dont le lanceur et ceux qui l'assistent. LDB 12 l.187-200 ; ADE3 71 l.11 ; #6561 */
    participants: readonly IdDeCombattant[];
    /** La voie du Test de groupe à voies de l'étape (`CascadeStep.voies`). LDB 12 l.195 ; EDOC 050 l.9 */
    voie: IdDeVoie;
    /** L'Avantage dépensé par la manœuvre de l'étape (`meta.avantage`), au moins 1. LDB 85 l.290 */
    avantage: number;
    /** L'Avantage de groupe dépensé en Effort supplémentaire sur le Test de l'étape ; 0 : aucun. AA 84 l.35 */
    effort: number;
    /** Le Domaine où l'étape focalise son Sort (`meta.domaine`) ou le lance (`effectiveSpellOf`). HEPG 35 l.29 ; HEPG 37 l.11 */
    domaine: IdDeDomaineDuLancement;
    /** La chanson de marin que l'étape entonne (`meta.chanson`). MDG 39 l.32-40 */
    chanson: IdDeChanson;
    /** L'acte du soin que joue l'étape en combat (`meta.soin`). */
    acte: IdDActeDeSoin;
    /** LDB 74 l.41 */
    test: TestDeSoin;
    /** L'objet que le soin engage. LDB 74 l.41 ; LDB 67 l.13 ; `null` : sans objet. */
    fourniture: IdDObjet | null;
    /** Le héros qui soigne à l'infirmerie, soutenu par les autres (LDB 12). */
    soigneur: IdDeHerosPlace;
    /** LDB 46 l.26-32 */
    effetCritique: 'critique' | 'puissance' | 'ineluctable';
    /** LDB 47 */
    formeConjuree: IdDeFormeConjuree;
    /** VDM 57 l.109-117 */
    choixDeCibles: IdDeChoixDeCibles;
    /** La branche `oui` de l'effet racine `choix` du Sort (`effectiveSpellOf`). VDM 57 l.74 */
    effetAuChoix: IdDOptionDuSort;
    /** Le cap des poussées au choix du Sort, `loin` : à l'opposé du lanceur (`effectiveSpellOf`). VDM 39 l.186 */
    directionDePoussee: IdDeCapDePoussee;
    /** LDB 40 l.42 */
    discret: boolean;
    /** Les Blessures que le lanceur d'un Sort échoué perd, une par DR ajouté (op `blessuresContreDR`). ADE II 21 l.450 */
    blessuresContreDR: number;
    /** EDOC 103 l.15 */
    jetsDeTable: number;
    /** Les pas alloués à chaque axe de la Surincantation (`REGLAGE_DE_L_AXE`). LDB 47 l.15-17 ; LDB 41 l.21-27 ; VDM 10 l.201-215 */
    surincantationPortee: number;
    surincantationZone: number;
    surincantationDuree: number;
    surincantationCibles: number;
    surincantationDegats: number;
    /** En DR : un cran de l'option du Sort (`cransDOption`). LDB 47 l.17 ; CRB 070 l.77 */
    surincantationOption: number;
    /** Toutes les options à prix fixe prises. LDB 47 l.17 */
    optionsDeSurincantation: readonly IdDOptionDeSurincantation[];
    /** LDB 47 */
    ciblesSupplementaires: readonly IdDeCombattant[];
    /** Ce que la carte tient à la place de la fenêtre : la désignation des cibles supplémentaires (LDB 47), la pose de
     *  la zone ; `null` : la fenêtre. */
    carte: 'cibles' | 'zone' | null;
    /** Le virage de la manœuvre d'un navire, en crans d'octant, un des `viragesAdmis`. MDG 61 l.13-39 */
    virage: number;
    /** L'avance d'un aéronef, en mètres, de 0 à `distanceMaximaleEnVol`. DPG 28 l.19 ; DPG 29 l.54, l.58 */
    distance: number;
  };
  cascadeEnBande: {
    /** L'arme dont le héros de la rangée frappe la porte de l'étape (`meta.porte`) ; `null` : à mains nues. EDO 80 l.15 */
    arme: IdDArme | null;
    /** La voie du Test de la rangée, parmi celles que son porteur peut tenter (`BatchParticipant.voies`). LDB 12 l.195 ; EDOC 050 l.9 */
    voie: IdDeVoie;
  };
}

/** Un flux de jet qui a des réglages. */
export type FluxRegle = keyof ReglagesDuJet;
/** Un réglage du flux `F`. */
export type ReglageDu<F extends FluxRegle> = keyof ReglagesDuJet[F] & string;
/** Un réglage de n'importe quel flux. */
export type ReglageDuJet = { [F in FluxRegle]: ReglageDu<F> }[FluxRegle];

/** Quand un réglage se joue : avant le dé du jet (`avantLeJet`), une fois le dé tombé (`apresLeJet`), ou tant que la
 *  fenêtre est ouverte, le dé n'y changeant rien (`horsDuJet`). */
export type PhaseDuReglage = 'avantLeJet' | 'apresLeJet' | 'horsDuJet';

/** Ce qu'un réglage règle : la fenêtre entière, ou une rangée d'un flux à plusieurs jets, désignée par le `pid`. */
export type PorteeDuReglage = 'fenetre' | 'rangee';

/** Ce que fait un choix, réglage de jet (`jetRegler`) ou choix de fenêtre (`fenetreChoisir`) : sa valeur se change
 *  jusqu'à la clôture de la fenêtre (`reprenable`), elle se pose sans retour sur sa rangée ou sur la fenêtre, qui reste
 *  ouverte (`fige`), ou le choix applique l'issue et ferme la fenêtre (`clot`). Un choix qui ne clôt pas est une option de la fenêtre, pas un pas de sa
 *  séquence (`GesteDeLaFenetre.reglage`, `src/hote/gestes.ts`). */
export type EffetDuChoix = 'reprenable' | 'fige' | 'clot';

/** La déclaration d'un réglage : sa phase, sa portée, son effet, le siège qui le joue quand ce n'est pas le porteur du
 *  jet (`qui` : le siège du monde ; `porteurDeLaValeur` : le combattant lu sur la valeur, `netOwnership`), et ce qui le ferme
 *  dans sa phase là où il ne change rien au jet (`offre`, `null` : il s'offre ; un réglage de rangée, sur la rangée `pid`, sur
 *  l'une d'elles sans `pid`). */
export interface DeclarationDuReglage {
  phase: PhaseDuReglage;
  portee: PorteeDuReglage;
  effet: EffetDuChoix;
  qui?: 'monde';
  porteurDeLaValeur?: (s: Pick<Jeu, 'pendingCascade' | 'battle' | 'party' | 'compagnies' | 'detenus' | 'possessions'>, valeur: unknown) => string | undefined;
  offre?: (s: Jeu, pid?: string) => FermetureDuJet | null;
}

/** Un réglage que l'interaction de l'étape ne joue pas dit où il s'offre : la fenêtre ne le nomme que là. */
type ReglageOffert = DeclarationDuReglage & Required<Pick<DeclarationDuReglage, 'offre'>>;

const avant = { phase: 'avantLeJet', portee: 'fenetre', effet: 'reprenable' } as const;
const apres = { phase: 'apresLeJet', portee: 'fenetre', effet: 'reprenable' } as const;
const horsDuJet = { phase: 'horsDuJet', portee: 'fenetre', effet: 'reprenable' } as const;
/** Les participants ne se règlent que là où l'étape courante en offre plus d'un parmi les candidats de sa voie retenue
 *  (`candidatsDeLEtape`, `plusieursParticipants`). #6561 */
const offreDesParticipants = (s: Jeu): FermetureDuJet | null => {
  const pc = s.pendingCascade;
  const candidats = candidatsDeLEtape(pc?.participants[pc.cursor]);
  return candidats && plusieursParticipants(candidats) ? null : 'nonOffert';
};

/** La voie ne se règle que là où l'étape courante porte plusieurs voies que le groupe peut tenter (`CascadeStep.voies`).
 *  LDB 12 l.195 */
const offreDeLaVoie = (s: Jeu): FermetureDuJet | null => {
  const pc = s.pendingCascade;
  return pc?.participants[pc.cursor]?.voies ? null : 'nonOffert';
};

/** Le Domaine ne se règle que sur une incantation (`offreDeLIncantation`) ou une Focalisation qui en admet plusieurs. HEPG 35 l.29 ;
 *  HEPG 37 l.11 */
const offreDuDomaine = (s: Jeu): FermetureDuJet | null => (etapeDIncantationCourante(s) ? offreDeLIncantation(s, 'domaine') : domainesEnAttente(s).length < 2 ? 'nonOffert' : null);

/** L'Avantage dépensé ne se règle qu'avant le dé de l'étape courante d'une manœuvre à Avantage variable. LDB 85 l.290 */
const offreDeLAvantage = (s: Jeu & Partial<CatalogueDeLaPartie>): FermetureDuJet | null => {
  const pc = s.pendingCascade;
  const e = pc?.participants[pc.cursor];
  const attaquant = e?.kind === 'manoeuvre' ? inBattleId(s.battle, e.actorId) : undefined;
  return e && attaquant && attaqueDeCle(traitsPortes(attaquant, catalogueDu(s)), garanti(e.meta?.attaque, e.id, 'manœuvre'), catalogueDu(s), attaquant)?.modeDAvantage === 'variable' ? null : 'nonOffert';
};

/** L'arme d'une rangée ne se règle que sur l'étape courante qui frappe une porte (`meta.porte`). EDO 80 l.15 */
const offreDeLArmeDEnfoncement = ({ pendingCascade: pc }: Jeu): FermetureDuJet | null => (pc?.participants[pc.cursor]?.meta?.porte ? null : 'nonOffert');

/** La voie d'une rangée ne se règle que là où elle en porte plusieurs, avant son dé. LDB 12 l.195 */
const offreDeLaVoieDeRangee = (s: Jeu, pid?: string): FermetureDuJet | null => (rangeesAVoies(s).some((r) => pid === undefined || r.id === pid) ? null : 'nonOffert');

/** Une issue ne se retient que sur l'étape courante jetée qui en porte une hors de son défaut (`MonoSpec.issues`). */
const offreDesIssues = (s: Jeu): FermetureDuJet | null => {
  const pc = s.pendingCascade;
  const e = pc?.participants[pc.cursor];
  return e?.result && e.options?.some((o) => o.key !== e.defaultChoice) ? null : 'nonOffert';
};

/** Le soin ne se règle que sur l'étape courante qui le joue, avant son dé (`soinDeLEtape`). */
const offreDuSoin = (s: Pick<Jeu, 'pendingCascade'>): FermetureDuJet | null => (soinDeLEtape(s) ? null : 'nonOffert');

/** La défense ne se règle que sur l'étape courante qui l'oppose à un coup. LDB 13 l.123 */
const offreDeLaDefense = ({ pendingCascade: pc }: Jeu): FermetureDuJet | null => {
  const due = pc?.participants[pc.cursor]?.meta?.defense;
  return due && !due.sansOpposition ? null : 'nonOffert';
};

/** Un réglage de l'attaque ne se joue que sur l'étape courante qui la joue (`etapeDAttaqueCourante`), là où `offert` l'y admet. */
const offreDeLAttaque = (offert: (s: Jeu) => unknown = () => true) => (s: Jeu): FermetureDuJet | null =>
  (etapeDAttaqueCourante(s) && offert(s) ? null : 'nonOffert');

/** Les réglages de l'étape d'attaque (`meta.coup`), chacun avec sa phase et ce qui l'y offre (`offreDeLAttaque`). */
const DE_L_ATTAQUE = {
  localisation: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  localisationDuCritique: { ...apres, portee: 'rangee', offre: offreDeLAttaque() },
  arme: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  atoutOptionnel: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  deuxArmes: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  retenirSesCoups: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  feinte: { ...avant, portee: 'rangee', offre: offreDeLAttaque(feinteDuCoupEnAttente) },
  imposerLeDe: { ...avant, portee: 'rangee', offre: offreDeLAttaque(tirImposeEnAttente) },
  sansLaCorde: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  empoigner: { ...avant, portee: 'rangee', offre: offreDeLAttaque() },
  tourbillon: { ...avant, portee: 'rangee', offre: offreDeLAttaque((s) => tourbillonOffert(s) !== undefined) },
  manoeuvre: { ...avant, portee: 'rangee', offre: offreDeLAttaque(manoeuvreOfferte) },
  localisationAuPalier: { ...apres, portee: 'rangee', offre: offreDeLAttaque(localisationAuPalierEnAttente) },
} as const satisfies { [K in ReglageDu<'cascade'>]?: DeclarationDuReglage };

/** Les réglages de l'étape d'attaque, que sa fenêtre règle (`fenetreDAttaque`). */
export const REGLAGES_DE_L_ATTAQUE = Object.keys(DE_L_ATTAQUE) as (keyof typeof DE_L_ATTAQUE)[];

/** Un réglage de l'incantation, offert là où il change le Sort. */
const offreDuSort = (reglage: ReglageOffertDeLIncantation) => (s: Jeu): FermetureDuJet | null => offreDeLIncantation(s, reglage);

/** Un réglage de l'incantation ne se joue que sur l'étape courante qui la joue (`etapeDIncantationCourante`). */
const offreDeLEtapeDIncantation = (s: Jeu): FermetureDuJet | null => (etapeDIncantationCourante(s) ? null : 'nonOffert');

/** Les réglages de l'étape d'incantation (`meta.incantation`), chacun avec sa phase et ce qui l'y offre ; son Domaine et ses
 *  participants sont ceux de toute étape. */
const DE_L_INCANTATION = {
  effetCritique: { ...apres, portee: 'rangee', offre: offreDuSort('effetCritique') },
  formeConjuree: { ...horsDuJet, portee: 'rangee', offre: offreDuSort('formeConjuree') },
  choixDeCibles: { ...avant, portee: 'rangee', offre: offreDuSort('choixDeCibles') },
  effetAuChoix: { ...avant, portee: 'rangee', offre: offreDuSort('effetAuChoix') },
  directionDePoussee: { ...avant, portee: 'rangee', offre: offreDuSort('directionDePoussee') },
  discret: { ...avant, portee: 'rangee', offre: offreDuSort('discret') },
  jetsDeTable: { ...apres, portee: 'rangee', offre: offreDuSort('jetsDeTable') },
  blessuresContreDR: { ...apres, portee: 'rangee', offre: offreDuSort('blessuresContreDR') },
  surincantationPortee: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  surincantationZone: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  surincantationDuree: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  surincantationCibles: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  surincantationDegats: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  surincantationOption: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  optionsDeSurincantation: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  ciblesSupplementaires: { ...apres, portee: 'rangee', offre: offreDeLEtapeDIncantation },
  carte: { ...horsDuJet, portee: 'rangee', offre: offreDeLEtapeDIncantation },
} as const satisfies { [K in ReglageDu<'cascade'>]?: DeclarationDuReglage };

/** Les réglages de l'étape d'incantation, que sa fenêtre règle (`fenetreDIncantation`). */
export const REGLAGES_DE_L_INCANTATION = ['domaine', 'participants', ...(Object.keys(DE_L_INCANTATION) as (keyof typeof DE_L_INCANTATION)[])] as const;

/** La déclaration de chaque réglage, table TOTALE sur `ReglagesDuJet`. */
export const REGLAGES_DU_JET = {
  cascade: {
    abandon: { ...horsDuJet, effet: 'clot', qui: 'monde', offre: (s) => (sequenceAbandonOf(() => s) ? null : 'nonOffert') },
    choix: { ...horsDuJet, portee: 'rangee' },
    quantite: { ...horsDuJet, portee: 'rangee' },
    issue: { phase: 'apresLeJet', portee: 'rangee', effet: 'clot', offre: offreDesIssues },
    participants: { ...avant, portee: 'rangee', offre: offreDesParticipants },
    voie: { ...avant, portee: 'rangee', offre: offreDeLaVoie },
    avantage: { ...avant, portee: 'rangee', offre: offreDeLAvantage },
    effort: { ...avant, portee: 'rangee', offre: (s) => offreDeLEffort(s) },
    domaine: { ...avant, portee: 'rangee', offre: offreDuDomaine },
    chanson: { ...avant, portee: 'rangee', offre: (s) => (chansonsDuChanteur(s).length < 2 ? 'nonOffert' : null) },
    acte: { ...avant, portee: 'rangee', offre: (s) => (s.battle ? offreDuSoin(s) : 'nonOffert') },
    test: { ...avant, portee: 'rangee', offre: offreDuSoin },
    // LDB 74 l.41 ; `user-arbitrage-coop-inventaire-par-proprietaire-bg3`
    fourniture: { ...avant, portee: 'rangee', offre: offreDuSoin, porteurDeLaValeur: (s, valeur) => porteurDeLObjet(s, typeof valeur === 'string' ? valeur : soinDeLEtape(s)?.soin.fourniture ?? '') },
    soigneur: { ...avant, portee: 'rangee', offre: (s) => (s.battle ? 'nonOffert' : offreDuSoin(s)) },
    ...DE_L_ATTAQUE,
    ...DE_L_INCANTATION,
    reaction: { ...avant, portee: 'rangee', offre: offreDeLaDefense },
    armeDeParade: { ...avant, portee: 'rangee', offre: offreDeLaDefense },
    porteBouclier: { ...avant, portee: 'rangee', offre: offreDeLaDefense },
    riposte: { ...avant, portee: 'rangee', offre: offreDeLaDefense },
    // L'actif tient la barre, sur la bande de tout l'équipage. MDG 72 l.5
    virage: { ...horsDuJet, portee: 'rangee', offre: (s) => (manoeuvreCourante(s) ? null : 'nonOffert'), porteurDeLaValeur: ({ battle }) => battle?.order[battle.turn] },
    distance: { ...avant, portee: 'rangee', offre: (s) => (distanceAChoisir(s) ? null : 'nonOffert') },
  },
  cascadeEnBande: {
    arme: { ...avant, portee: 'rangee', offre: offreDeLArmeDEnfoncement },
    voie: { ...avant, portee: 'rangee', offre: offreDeLaVoieDeRangee },
  },
} as const satisfies { [F in FluxRegle]: { [K in ReglageDu<F>]: K extends 'choix' | 'quantite' ? DeclarationDuReglage : ReglageOffert } };

/** Le réglage de la Surincantation de chaque axe. */
export const REGLAGE_DE_L_AXE = {
  range: 'surincantationPortee', zone: 'surincantationZone', duration: 'surincantationDuree', targets: 'surincantationCibles', damage: 'surincantationDegats', option: 'surincantationOption',
} as const satisfies Record<OvercastAxis, ReglageDu<'cascade'>>;

/** Le flux `flux` (une donnée de frontière) a-t-il des réglages ? */
export const estFluxRegle = (flux: unknown): flux is FluxRegle => typeof flux === 'string' && Object.prototype.hasOwnProperty.call(REGLAGES_DU_JET, flux);

/** Le réglage `reglage` (une donnée de frontière) est-il déclaré par un flux ? */
const estReglageDuJet = (reglage: unknown): reglage is ReglageDuJet =>
  typeof reglage === 'string' && Object.values(REGLAGES_DU_JET).some((table) => Object.prototype.hasOwnProperty.call(table, reglage));

/** La déclaration du réglage `reglage` du flux `flux` ; `null` : le flux ne le déclare pas. */
export function declarationDuReglageNomme(flux: FlowKey, reglage: ReglageDuJet): DeclarationDuReglage | null {
  if (!estFluxRegle(flux)) return null;
  const table: Readonly<Record<string, DeclarationDuReglage>> = REGLAGES_DU_JET[flux];
  return Object.prototype.hasOwnProperty.call(table, reglage) ? table[reglage] : null;
}

/** La déclaration du réglage `reglage` du flux `flux`, deux données de frontière (`declarationDuReglageNomme`) ;
 *  `null` : le flux ne le déclare pas. */
export const declarationDuReglage = (flux: unknown, reglage: unknown): DeclarationDuReglage | null =>
  (estFluxRegle(flux) && estReglageDuJet(reglage) ? declarationDuReglageNomme(flux, reglage) : null);

/** Les réglages du flux `flux`, dans leur ordre de déclaration ; aucun pour un flux qui n'en a pas. */
export const reglagesDuFlux = (flux: string): readonly ReglageDuJet[] => (estFluxRegle(flux) ? Object.keys(REGLAGES_DU_JET[flux]) as ReglageDuJet[] : []);

/** Ce qui ferme maintenant un réglage de phase `phase`, d'après ce qui ferme le lancer de son jet (`lancer`, `null` :
 *  le dé reste à lancer) : un flux sans jet, ou qui attend d'autres étapes (`etapesDues`), ferme toutes
 *  les phases ; `null` : il se joue. */
export function fermetureDeLaPhase(phase: PhaseDuReglage, roll: FermetureDuJet | null): FermetureDuJet | null {
  if (roll === 'sansJet' || roll === 'etapesDues') return roll;
  // L’acte sans dé (CRB 042 l.57) se règle jusqu’à sa validation.
  if (phase === 'avantLeJet') return roll === 'nonOffert' ? null : roll;
  if (phase === 'apresLeJet') return roll === 'jetLance' ? null : 'jetNonLance';
  return null;
}

/** Le verbe qui règle un jet : le réglage `reglage` du flux `flux` prend la valeur `valeur`, sur la rangée `pid` d'un
 *  réglage de rangée. */
export interface VerbeDeReglage {
  jetRegler: (...args: ArgumentsDuReglage) => void;
}

/** Les arguments du verbe, union corrélée sur chaque réglage : la valeur suit son réglage jusque dans une intention
 *  (`Parameters<ActionsDuNoyau['jetRegler']>`). */
export type ArgumentsDuReglage = {
  [F in FluxRegle]: { [K in ReglageDu<F>]: [flux: F, reglage: K, valeur: ReglagesDuJet[F][K], pid?: IdDeRangee] }[ReglageDu<F>];
}[FluxRegle];

/** Le corps de chaque réglage, table TOTALE sur `ReglagesDuJet` : il reçoit la valeur, et la rangée d'un réglage de
 *  rangée. Le verbe ne l'appelle que dans sa phase (`fermetureDeLaPhase`). */
export type CorpsDesReglages = { readonly [F in FluxRegle]: { readonly [K in ReglageDu<F>]: (valeur: ReglagesDuJet[F][K], pid?: string) => void } };

/** Les cibles supplémentaires `courantes`, `id` retirée si elle y est, ajoutée sinon : la liste que règle un clic de
 *  désignation (la carte, la fenêtre hors combat). */
export const ciblesBasculees = (courantes: readonly string[] | undefined, id: string): string[] =>
  ((courantes ?? []).includes(id) ? (courantes ?? []).filter((x) => x !== id) : [...(courantes ?? []), id]);
