/** L’effet actif, l’aire qu’il couvre et le traumatisme. */
import type { CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import type { IdDeRegion } from '../lib/idDeLieu';
import type { HitLocation } from './localisations';
import type { Duration } from './duration';
import type { CritTestNode } from '../data/criticals';
import type { CodexTarget } from './ruleRefs';
import type { ParadeDeCorruption } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import type { CibleEtendue } from '../data/schemas/grammaire/valeurs/plages';
import type { GenreDeDeuxJets } from './combatFeatures/types';
import type { CharKey, ContexteDeTest, Difficulty, JetonDInversion } from './difficultes';
import type { ItemInstance, Main, Weapon } from './objetPossede';
import { CATEGORY_BY_SOURCE_KIND, type EffectSource } from './lignesDeModificateur';

/** Une Compétence d'un personnage, avec ses Avances. */
export interface SkillInstance {
  /** id STABLE de la Compétence (langue-indépendant) ; l'affichage résout en libellé via `skillInstanceLabel`. */
  id: string;
  spec?: string;
  characteristic: CharKey;
  advances: number;
}

/** id d'un État — slug d'`etats.json`. OUVERT (string) : les États sont de la DONNÉE éditable au Codex,
 *  on peut en CRÉER. Les 12 États canoniques (LDB 16) à comportement moteur sont référencés par le moteur
 *  via la constante `COND` (engine/conditions) — pas d'union fermée qui interdirait la création. Le libellé
 *  affiché se résout via `conditionLabel`/`findConditionById`. */
export type ConditionId = string;

/** Ce que la source d'un pion oppose à qui s'en libère (`recover.opposedBy`). LDB 16 l.66 ; CRB 042 l.77-79 */
export interface Entrave {
  /** Le combattant qui entrave : sa Force s'oppose, s'il est en état d'agir, à défaut de valeur figée. LDB 16 l.66 */
  sourceId?: string;
  /** Force figée à la pose (op `condition.escapeStrength`), opposée même source absente. LDB 16 l.66 */
  escapeStrength?: number;
  /** DR exigés d'un Test non opposé (op `condition.escapeThreshold`), prioritaires sur toute Force. ZI 13 l.51 */
  escapeThreshold?: number;
  /** L'échec ajoute un pion de la même entrave (op `condition.entangleOnFail`). ZI 13 l.51 */
  entangleOnFail?: boolean;
  /** Dégâts de toute tentative, valeur de donnée (op `condition.struggleDamage`). ZI 13 l.53 */
  struggleDamage?: number;
}

/** Un État porté, avec ses pions et ce qui les lie. */
export interface ConditionInstance {
  /** Le dernier saignement retient seul ce pion Inconscient. CRB 042 l.55+135 */
  reveilALArretDuSaignement?: true;
  /** Tous les critiques partageant ce pion non cumulable. CRB 038 l.202 */
  critiquesLies?: string[];
  /** Rangs des seuls pions natifs qui ont leur propre suite. CRB 038 l.111+114+117+132 */
  pionsLies?: (ConditionLocks & {
    rang: number; jusquA?: number; minutesADater?: number; roundsLeft?: number; main?: Main; critiqueId?: string; deverrouillerSeulement?: true;
    /** L'occurrence de la Blessure critique qui l'a posé (`OpsCtx.regenerable`) ; sans suite propre. */
    regenerable?: string;
    /** Uid de l'arme qui tient ce pion : elle ne frappe pas tant qu'il dure (`refusDeLArmeSansCible`). LDB 62 l.256 ; CRB 086 l.238 ; CRB 042 l.79 */
    armeQuiEntrave?: string;
    /** L'objet, le sort ou la Prière, avec son `lancer`, ou le symptôme, qui a posé ce pion, que son antidote ou `leverLEffetDurable` retire, ou la règle, dont la suspension tait ses
     *  pénalités aux Tests (`passiveMods`) ; sans suite propre. CRB 040 l.5-7 ; EDOC 104 l.52 ;
     *  Lustria 83 l.72 ; LSS 38 l.15 ; LDB 46 l.163 ; AU2 24 l.90 */
    source?: EffectSource;
    /** Ce qui a posé ce pion est magique : ses Dégâts blessent l'Éthéré (`pionsQuiBlessent`) ; sans suite propre. LDB 85 l.134 */
    magique?: true;
    /** Ce que la source de ce pion oppose à qui s'en libère ; sans suite propre. LDB 16 l.66 */
    entrave?: Entrave;
    /** Difficulté des Tests qui éliminent ce pion, dictée par sa pose (op `condition.difficulty`), lue par
     *  `difficulteDeLEtat` ; sans suite propre. LDB 16 l.70 ; MDG 88 l.56 */
    difficulty?: Difficulty;
    /** Ce pion inflige ses Dégâts au porteur que l'État ne blesse pas (`etatSansDegats`) : sa source est magique, hors du
     *  Domaine admis. VDM 83 l.151 */
    blesse?: true;
    /** La partie de la coque que ce pion touche. MDG 68 l.24 */
    emplacement?: string;
    /** L'id de qui tient ce pion par sa parole : le porteur ne fait que l'écouter, et le pion tombe quand il se tait (`taireLaParole`).
     *  LDB 10 l.95 */
    parole?: string;
  })[];
  /** id de l'État (slug d'etats.json) — ≠ libellé (résolu à l'affichage via `conditionLabel`). */
  id: ConditionId;
  value: number; // certains États s'empilent (ex. Hémorragique)
  /** Auteur de la dernière pose qui en nomme un (`sourceDeLEtat`) ; un État qui s'oppose à sa source le porte par pion
   *  (`Entrave.sourceId`). #5347 */
  sourceId?: string;
  /** DR déjà réunis du Test étendu qui retire l'État (`EtatData.recover.drCible`). MDG 67 l.27 */
  drCumule?: number;
  /** Le cavalier que cet État retient s'est accroché à sa monture (`corpsQuiForce`). AA 69 l.29 */
  tenuEnSelle?: true;
  /** Durée en Rounds d'un État non cumulable, décrémentée en fin de Round : l'État se dissipe à 0. Une pose de plus garde la
   *  durée la plus longue (`garderLaPlusLongue`) ; un État cumulable porte la sienne par pion (`pionsLies`). LDB 16 l.115 */
  roundsLeft?: number;
  /** Fins de Round écoulées depuis la pose, posé à 0 sur l'État dont un effet `onRoundEnd` porte une période (`tousLes`) et compté par
   *  `tickDurations` ; remis à 0 à la pose de l'État qu'exige la porte de cet effet ; lu par `sourcesDEtats`. LDB 16 l.74 ;
   *  CRB 042 l.73, l.103 */
  roundsDepuisLaPose?: number;
  /** Le prochain retrait de cet État ne joue pas : posé au gain chez un porteur dont un Trait le diffère
   *  (op `retraitDiffere`), consommé par la porte de retrait (`retirerLEtat`). CRB 115 l.62 */
  retraitDiffere?: true;
  /** Échéance d'HORLOGE (minute `gameTime`) d'un État non cumulable à durée en heures/minutes, posée par `poserLEtat` (op
   *  `condition.durationHours`), purgée par `purgeClockEffects`. Exclusif de `roundsLeft`. LDB 72 l.18 */
  untilTime?: number;
  /** Minutes d'horloge posées sans l'heure, comme sur un pion lié ; `daterLesDurees` les date. CRB 042 l.95 */
  minutesADater?: number;
  /** Durée de RENCONTRE : l'État tombe à la clôture du combat (`carryOverState`) ou à l'Aide médicale
   *  (`releaseConditionLocks`), et ne se retire pas autrement ; une pose sans durée l'efface. Exclusif de `roundsLeft`
   *  et `untilTime`. LDB 18 l.53 ; arbitrage #4948 */
  finDeRencontre?: true;
  /** VERROU conditionnel (LDB 18 : Blessures critiques) : un État posé par un Critique ne peut être RETIRÉ
   *  que lorsque cette Condition (algèbre flowCore) est VRAIE. Ex. « Aveuglé qui ne peut pas être retiré
   *  tant que tous les États Hémorragique n'ont pas été éliminés » (Tête 46-50) ⇒ `compare {etat:
   *  'hemorragique'} == 0`. Tant que le verrou tient, `retirerLEtat` (dont l'auto-dissipation) est INERTE
   *  sur cet État. Évalué par `isConditionLocked`. */
  lockedUntil?: import('./flowCore').Condition;
  /** VERROU d'ACTE de soin (LDB 18) : un État posé par un Critique « ne peut être retiré que par [acte] »
   *  (Aveuglé/Sonné/Inconscient « par Aide Médicale », Hémorragique « par Chirurgie »). Porté sur l'INSTANCE
   *  (aucun trauma porteur), levé par l'acte NOMMÉ via `releaseConditionLocks` (qui RETIRE alors l'État —
   *  l'acte est ce qui le « soigne »). Tant qu'il est posé, `retirerLEtat` (récupération naturelle,
   *  auto-dissipation) est INERTE sur cet État. Évalué par `isConditionLocked`. */
  unlockBy?: ConditionUnlock;
  /** MARQUAGE d'un État DÉRIVÉ d'un canal PASSIF (op `condition` dans `passive`/`passiveBySeverity` —
   *  LDB 20 l.164 Fièvre (Grave) → Inconscient, l.182 Malaise → Exténué) : combien des `value` pions de
   *  cette instance ont été posés par la réconciliation (`stacks`), et QUI les porte (`src`, l'entité
   *  émettrice en ids stables — elle NOMME la ligne de journal). Écrit et lu par `syncDerivedConditions`
   *  (engine/conditions), SEUL propriétaire : ces pions-là partent quand le fait source cesse, et une
   *  instance SANS ce champ (KO natif à 0 PB, Sonné d'un coup) n'est jamais touchée par la réconciliation. */
  derivedFrom?: { stacks: number; src?: CodexTarget; sansSuite?: true };
}

/** Les DEUX verrous de retrait d'un `ConditionInstance`, groupés — champ `pose` de `poserLEtat`
 *  (prédicat d'état `LDB 18`, acte de soin `LDB 18`). */
export interface ConditionLocks {
  lockedUntil?: import('./flowCore').Condition;
  unlockBy?: ConditionUnlock;
}

/** Acte de soin qui LÈVE un verrou d'État de Critique (LDB 18). `medicalAid` = une des 3 formes d'Aide
 *  Médicale (Guérison réussie / bandage-cataplasme / sort-prière de soin) ; `surgery` = acte de Chirurgie ;
 *  `magic` = soin magique (qui compte AUSSI comme Aide Médicale, LDB 18 l.309 → lève aussi `medicalAid`) ;
 *  `priere` = Test de Prière, que la donnée de l'effet joue (`removeCondition.verrouCompris`). CRB 065 l.46, l.56 ;
 *  `toilette` = se laver et se changer, au repos ou par un Sort (`faireLaToilette`). LDB 46 l.68 ; VDM 10 l.238 */
export type ConditionUnlock = 'medicalAid' | 'surgery' | 'magic' | 'priere' | 'toilette';

/** SENTINELLE de portée d'une `CastPenalty` RUNTIME : toute magie (Prière + Langue + Focalisation).
 *  C'est la projection de l'op `castPenalty` SANS référence de Compétence (`src/engine/ops/jets.ts`). */
export const ALL_MAGIC = 'all';

/** Renvoi Codex d'un effet actif : son entité SOURCE (`EffectSource`, table TOTALE
 *  `CATEGORY_BY_SOURCE_KIND` ci-dessus), sinon le sort qui l'a posé. Absent = effet dont le
 *  déclencheur n'a pas propagé la source (seul cas structurellement non liable, cf.
 *  `test-value-parts.test.ts`). COUTURE UNIQUE effet→fiche pour les `ModLine` : elle vit ICI, à côté
 *  de la table qu'elle indexe, pour être lisible des DEUX collecteurs (`conditions`, `trauma`) sans
 *  cycle d'import entre eux. */
export function effectRef(e: Pick<ActiveEffect, 'source' | 'sourceSpellId'>): CodexTarget | undefined {
  if (e.source) return { category: CATEGORY_BY_SOURCE_KIND[e.source.kind], id: e.source.id, ...(e.source.tue ? { tue: true } : {}) };
  return e.sourceSpellId ? { category: 'spells', id: e.sourceSpellId } : undefined;
}

/** Le Test que l'op `testDAgir` exige, son échec, et l'auteur contre qui (`contre`), que `reciproque` y soumet aussi. */
export interface TestDAgir {
  test: import('../data/schemas/grammaire/mecanique/tests').TestAuChoix;
  contre?: string;
  reciproque?: true;
  avantUnTest?: Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'testDAgir' }>['avantUnTest'];
  echec?: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[];
}

/**
 * Effet magique actif et temporisé (Bénédiction, Sort de bonus…).
 * LDB 46 l.122, LDB 40 l.19, LDB 14 l.93.
 */
export interface ActiveEffect {
  /** Le côté est résolu lors de la pose. CRB 038 l.130+135+160 */
  membreInutilisable?: { main: Main; partie: 'main' | 'bras' };
  critiqueId?: string;
  /** L'occurrence de la Blessure critique qui l'a posé (`OpsCtx.regenerable`). */
  regenerable?: string;
  label: string;
  /** Entité SOURCE de cet effet (sort, talent, trait, objet, maladie…) — ancrage de règle GÉNÉRAL,
   *  au-delà du seul cas des sorts (`sourceSpellId`). Absent = source non propagée par le déclencheur :
   *  la pastille s'affiche alors nue (cf. `chipCodex`), régime RÉSIDUEL gardé par
   *  `src/engine/effect-rule-anchor.test.ts`. */
  source?: EffectSource;
  /** id STABLE de l'effet (langue-indépendant) pour les effets que le moteur reconnaît par identité
   *  (« Exposition (froid) » → 'exposition-froid') plutôt que par libellé. Le `label` reste l'affichage. */
  effectId?: string;
  /** L'id du Sort que l'effet durable désigne (op `effetDurable.surLeSort`). HEPG 47 l.59 */
  surLeSort?: string;
  /** La Localisation que l'effet durable désigne (op `effetDurable.localisation`). CRB 072 l.114-120 */
  localisation?: HitLocation;
  /** Le Groupe que l'effet durable désigne (op `effetDurable.groupe`). ADE II 08 l.168 */
  groupe?: string;
  auteurId?: string; // l'auteur pour qui l'effet vaut (op `effetDurable.parLAuteur`). AA 84 l.34
  /** La cible contre qui vaut l'effet durable `effectId`. LDB 23 l.242 ; CRB 048 l.133 */
  cible?: CibleNommee;
  /** L'effet échu en Rounds reste porté, Round après Round, tant que dure l'une de ces causes (`causeDure`) : une séquelle
   *  encore à soigner (`Trauma.uid`), ou le Test de Main ensanglantée de la main `mainGatee` (`handGates`). AA 55 l.15 */
  tantQue?: { sequelles: readonly string[] } | { mainGatee: Main };
  /** La morsure de `par` ne se sent pas : l'effet ne compte pas ses Rounds tant que le porteur est Empoigné par lui, et sa fin
   *  réveille le dormeur (`reveiller`). MSRC 52 l.45 */
  morsureIndolore?: { par: string };
  /** L'effet ne sort pas de la rencontre : la fin du combat le retire (`carryOverState`). CRB 021 l.63 ; CRB 021 l.199 */
  finDeRencontre?: true;
  /** L'effet ne sort pas de la scène : la quitter le retire (`horsDeLaScene`). HEPG 44 l.195 */
  finDeScene?: true;
  /** Caractéristique modifiée, le cas échéant. */
  characteristic?: CharKey;
  /** Posé par un `charMod` dont la liste d'ops porte un `attrMod` de Blessures `auTotal` (#3060) : `characteristic`
   *  compte partout, sauf dans le recalcul des Blessures max (`effectiveMaxWounds`). */
  blessuresAuTotal?: true;
  /** Valeur du bonus (ex. +10). */
  bonus: number;
  /** Durée de l'effet (échelle Rounds, horloge `gameTime`, ou permanent) — représentation UNIQUE
   *  (cf. `engine/duration.ts`), sans compteur ni sentinelle parallèles : un buff en Rounds =
   *  `{scale:'rounds'}`, en heures = `{scale:'clock'}` (purgé
   *  par l'horloge), sans durée = `{scale:'permanent'}`. */
  duration: Duration;
  /** POLITIQUE DE DURÉE déclarée à la pose : chaque Test de la cause fixe l'ÉCHÉANCE d'horloge de cet effet et de
   *  ses pareils sur le porteur (pénalités d'Exposition, `fixerLEcheanceDExposition`, qui lit la règle éditable
   *  `exposition-dissipation-heures`). Absent = l'effet ne connaît pas cette dissipation. */
  expiresOnRespite?: true;
  /** SORT ou PRIÈRE SOURCE de cet effet actif (posé à l'incantation via `OpsCtx.sourceSpell`) : son identité, son lanceur,
   *  le NI à atteindre pour le dissiper, qu'une Prière n'a pas, et le Domaine où il fut lancé (`domaineDuLancement`).
   *  LDB 46 l.122, l.161-165 ; LDB 40 l.16-19 ; HEPG 35 l.29 */
  spell?: { spellId: string; ni?: number; casterId: string; label: string; domaine?: string };
  /** id STABLE du sort ou de la Prière dont le Flow a posé cet effet actif (`OpsCtx.sourceSpellId`), sans son lanceur. */
  sourceSpellId?: string;
  /** Identité du LANCER qui a posé cet effet (`OpsCtx.lancement`), lue par `parLancement`. LDB 47 l.17 */
  lancement?: string;
  /** GELÉ en attente de l'offre de prolongation : posé à l'échéance par `echoirLesEffets` (décompte en Rounds ou
   *  purge d'horloge) pour un effet dont le SORT source porte `plus:true`, levé par `resolvePlusExtension`. Absent =
   *  pas d'offre en cours. LDB 47 l.309 ; LRCC 23 l.107 */
  awaitingExtension?: true;
  /** L'op d'un Sort l'a posé pour une durée à elle : le « + » du Sort ne le prolonge pas. LRCC 23 l.495 ; LDB 47 l.309 */
  dureePropre?: true;
  /** CRANS d'atténuation d'Influence corruptrice conférés par cet effet (op `corruptionExposure`
   *  `easeSteps` — VDM 33 Bouclier en acier doré : « réduit de 2 crans une Influence corruptrice »).
   *  Sommés par `corruptionEaseSteps`, consommés à la POSE de toute exposition. */
  corruptionEase?: number;
  /** La parade des gains de Corruption (op `corruptionExposure.parade`), lue par `paradeDeLaCorruption`. HEPG 48 l.33 */
  corruptionParade?: ParadeDeCorruption;
  /** Les décors que CET effet contient et la Difficulté du Test qu'engendre leur exposition (op `corruptionExposure.contenue`). VDM 27 l.254 */
  corruptionContenue?: { cibles: readonly string[]; difficulty: Difficulty };
  /** Ops RÉCURRENTES re-jouées à CHAQUE fin de Round tant que l'effet dure (op `perRound` — sorts
   *  multi-Rounds : 1 État X par Round, 1 Ration par Round de « Récolte de Rhya », etc.). `endOfRound`
   *  les ré-applique via `applyOps`, sans le lanceur, avec l'`origineDuCoup` et le `drDIncantation` de l'effet. La durée (donc le nombre de répétitions) suit `duration`, qui
   *  intègre la Surincantation de Durée (LDB 47). */
  opsPerRound?: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[];
  /** Origine des ops différées portée jusqu'à leur exécution. CRB 038 l.92 */
  origineDuCoup?: 'attaque' | 'critique';
  /** DR du Test d'Incantation qui a posé l'effet, lu par ses `opsPerRound` et ses `effects`. VDM 63 l.267 */
  drDIncantation?: import('./formule').DrsDuCtx['drDIncantation'];
  /** Flow joué sur le porteur quand CET effet s'achève (op `atExpiry`) : fin de Rounds (`tickDurations`), purge
   *  d'horloge (`purgeClockEffects`), Dissipation (`dissipateSpell`) ou levée (`leverLEffetDurable`). LDB 71 l.20 ; VDM 27 l.88 ; LDB 46 l.163 */
  flowAtExpiry?: import('./flowCore').Flow;
  /** L'objet en jeu à la pose, que le `flowAtExpiry` retrouve (`OpsCtx.objet`) et que rejoint qui en est tenté (`tourImpose`). ISS 10 l.35 ;
   *  PDTC 27 l.15 */
  objetUid?: string;
  /** Fins de Round écoulées depuis la pose, d'un effet dont un effet déclenché à `onRoundEnd` porte une période (`tousLes`), comptées par
   *  `tickDurations` et lues par `sourcesDesEffetsActifs`. LDB 48 l.294 */
  roundsDepuisLaPose?: number;
  /** Les cases du Sort à la pose, que retrouvent ses `effects` qui agissent sur elles (`OpsCtx.casesDeZone`). LDB 48 l.294 */
  casesDeZone?: import('./ops/contexte').OpsCtx['casesDeZone'];
  /** Le `flowAtExpiry` ne se joue qu'à la Dissipation du Sort. LDB 48 l.647 */
  surDissipation?: true;
  /** Le geste que CET effet offre à son porteur tant qu'il dure (op `gesteOffert`, verbe `jouerLeGesteOffert`) ; `rouvre` : la
   *  minute de jeu avant laquelle, résolu, il ne se rejoue pas ; `joueAuRound` : le Round où il s'est joué gratuitement ;
   *  `prix` : les DR que celui d'un petit prodige prend à la réserve de Focalisation (`payerLeProdige`, ADE3 79 l.7) ;
   *  `cumul` : son Test étendu, sa cible tirée et le DR déjà cumulé. MSRC 10 l.113 ; ZI 49 l.109 ; LDB 13 l.106 ; RM 48 l.83 */
  gesteOffert?: Omit<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'gesteOffert' }>, 'op' | 'sansEcheance' | 'cumul'>
    & { prix?: number; rouvre?: number; joueAuRound?: number; cibles?: readonly string[]; cumul?: { cible: number; total: number; atteint: import('./flowCore').Flow } };
  /** CET effet tient son porteur hors du jeu tant qu'il dure (op `retirerDuJeu`), jusqu'à l'incantation suivante du même Sort
   *  (`prochaineIncantation`), la mort du lanceur jouant alors `siLanceurMort`. VDM 45 l.25 ; VDM 57 l.148-154 */
  retireDuJeu?: { prochaineIncantation?: true; siLanceurMort?: import('./flowCore').Flow };
  /** La manœuvre que le porteur joue une fois sans dépenser d'Avantage, et le Flow qui la suit (op `manoeuvreOfferte`), lus
   *  par `freeAttackCost` et `jouerLaManoeuvre`. ZI 47 l.175 */
  manoeuvreOfferte?: { manoeuvre: string; flow: import('./flowCore').Flow };
  /** Le Test que le porteur passe avant tout geste qui trahit un commandement de `dieu` (op `gardeDesCommandements`), lu par
   *  `gardesDesCommandements`. LDB 41 l.76 ; CRB 066 l.77 */
  gardeDesCommandements?: { dieu: string; flow: import('./flowCore').Flow };
  /** Effets déclenchés que le porteur porte tant que CET effet dure (op `effetsDeclenches`), énumérés par `effectSourcesOf`
   *  comme ceux d'un Trait. LRCC 23 l.245 */
  effects?: import('./flowCore').TriggeredEffect[];
  /** La minute d'où se comptent ses `effects` `onHorloge` à période en minutes, posée au premier pas d'horloge qui le voit
   *  (`releverLesCadences`, `noyau/clockHooks.ts`). */
  cadenceDepuis?: number;
  /** Ops PASSIVES PORTÉES par cet effet, émises par `passiveMods` tant qu'il dure (#1695) — une op
   *  `condition` y devient un pion DÉRIVÉ (`derivedFrom`, réconcilié par `syncDerivedConditions`) :
   *  LDB 48 l.493, « qui persistent tous pour la durée du Sort ». L'effet EST la durée et le verrou du
   *  pion ; il part avec lui (expiration, Dissipation, purge). Canal UNIQUE des passifs d'effet : tout
   *  ce qu'un effet émet passe par ici, avec sa source (`effectRef`) et son libellé. */
  passive?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Ids des observateurs qui ont repéré le porteur sous CET effet (op `inapercu`), lus par `apercoit`. VDM 75 l.447 */
  repereePar?: string[];
  /** La minute jusqu'où cet effet, qui suspend le temps du porteur (op `tempsSuspendu`), a repoussé ses autres échéances
   *  (`suivreLaSuspension`). ADE3 47 l.57 */
  suspenduJusqua?: number;
  /** PA temporisés à TOUTES les localisations (Armure Aethyrique : « +1 PA à toutes les
   *  Localisations ») — lus par effectiveArmourAt à la mitigation des Dégâts. */
  apAll?: number;
  /** PA temporisés à une Localisation précise (op `ap` avec `loc`) — lus par effectiveArmourAt. */
  apAt?: Partial<Record<HitLocation, number>>;
  /** Les PA `apAll`/`apAt` de cet effet ne valent que contre une arme de ce type et de cette matière (op `ap`). LDB 48 l.134 ; CRB 071 l.229 */
  apContre?: Partial<Pick<Weapon, 'type' | 'matiere'>>;
  /** Ces PA ne s'ajoutent pas à ceux portés : le plus haut des deux vaut à chaque Localisation. HEPG 42 l.49 */
  apNonCumules?: true;
  /** Ce que le porteur doit encore, en sous de cuivre (op `dette`), réclamé à la clôture de chaque intermède (`devisDeCloture`). DSLF 040 l.19 */
  dette?: number;
  /** Le prêt du porteur (op `dette` à `pret`), dont l'intérêt se réclame à chaque échéance. ADE3 07 l.13-29 */
  pret?: import('./dettes').Pret;
  /** L'identité d'emprunt du porteur (op `identiteDEmprunt`) : son Statut, et la région où elle s'est établie, lus par
   *  `identitesDEmprunt` (engine/social.ts). DSLF 040 l.29 ; LDB 10 l.566-568 */
  identite?: { statut: import('./money').Status; region?: IdDeRegion };
  /** Échelons de Statut perdus (négatif), le Standing gardé, jusqu'au plus bas. CRB 048 l.206 */
  echelonMod?: number;
  /** Jeton d'INVERSION de Test CONSOMMABLE « pour votre prochaine aventure » (op `grantReverseToken` —
   *  LDB 23 l.207 « Entraînement au Combat »/l.216 « Observer une cible ») : une UTILISATION, retirée à
   *  la consommation (`applyReverse`) — sinon expire à l'interlude suivant comme `statusMod`
   *  (MÊME canal `duration:{scale:'adventure'}`, `purgeAdventureEffects`). `skill` absent = tout Test. `contexte`
   *  présent : le jeton ne vaut que sur un Test de ce contexte (ADE II 34 l.11) ; `cible` présente, que sur un Test qui la
   *  concerne (LDB 23 l.216). */
  reverseToken?: JetonDInversion;
  /** Ce PA (apAll/apAt) ne peut pas servir à la Déviation Critique (op ap avec noDeviation — LDB 63 l.30 + EDO 82 l.27). Le PA de sort (couche magique) n'entre de toute façon pas dans le PA déviatable. */
  noDeviation?: boolean;
  /** Trait de créature ACCORDÉ par cet effet (op `grantTrait` — Envol, Effrayant…) : le
   *  `TraitInstance` exact posé dans `c.traits`, retiré (une instance) à l'expiration (engine/grantedTraits). */
  grantedTrait?: import('./statEntry').TraitInstance;
  /** Les autres instances du Trait accordé se taisent (op `grantTrait.remplace`, `traitTu`). TT 11 l.176 */
  traitRemplace?: true;
  /** Indice du Trait `trait` changé par cet effet (op `indiceMod`) : le montant tiré à la pose, ses bornes, et l'écart que
   *  chaque instance portée a reçu, rendu par `surLesIndicesPropres` (engine/grantedTraits). LDB 85 l.98 */
  indiceMod?: { trait: string; amount: number; max?: number; min?: number; ecarts?: { instance: import('./statEntry').TraitInstance; ecart: number }[] };
  /** Trait PSYCHOLOGIQUE accordé par cet effet (op `grantPsychTrait` à durée, VDM 63 l.78-81) : l'instance
   *  exacte posée dans `c.psychTraits`, retirée à l'expiration (`dropExpiredGrantedPsych`). */
  grantedPsychTrait?: import('./psychology').PsychTrait;
  /** Mutation TEMPORISÉE accordée par cet effet (op `rollMutation` à durée — Allure démoniaque,
   *  EDOC 103 l.15) : la `Mutation` exacte posée dans `c.mutations`, DÉTACHÉE à l'expiration
   *  (`dropExpiredGrantedMutations`, engine/corruption). Une mutation de CORRUPTION (permanente) n'a pas
   *  d'effet porteur — elle vit seule dans `c.mutations`, jamais détachée. */
  grantedMutation?: import('./corruption').Mutation;
  /** Les séquelles (`Trauma.uid`) que l'effet porte, retirées avec lui (`leverLesSequellesPassageres`). RM 48 l.405 ; CRB 070 l.198 */
  sequelles?: string[];
  /** Le combattant `de` que le porteur n'attaque plus (op `detourneDeLAuteur`), et celui `vers` qui il s'est reporté quand
   *  l'op prend fin avec lui (`jusquALaChute`), `averti` : l'avertissement donné, `manoeuvre` : la seule dont il ne le vise plus. Lu par `detourneDe`. LDB 09 l.219 ; RM 48 l.257-259, l.373 ; ZI 47 l.217 */
  detournement?: { de: string; vers?: string; averti?: true; manoeuvre?: string; permises?: number };
  /** L'adversaire que l'invocateur désigne au porteur (op `tourImpose` `designee`). LDB 49 l.85 */
  cibleDesignee?: string;
  /** L'allégeance que cet effet impose au porteur (op `allegeance`, `effectId` `allegeance`) : le camp du lanceur, figé à la
   *  pose (`bandeDe`), son `bloc` quand il porte un autre nom (`projeterLesBlocs`), et l'id de celui qui conduit le porteur, absent quand il agit de lui-même (`aiDriven`, `siegeDe`).
   *  La dernière posée est en tête de `activeEffects`. `portage` : l'Encombrement que porte une bête emmenée (`encDePortage`) ; `contre` : le porteur attaque le lanceur. ADE3 34 l.29 ; VDM 12 l.360 */
  allegeance?: { camp: import('./relations').Camp; bloc?: import('./relations').Camp; conducteur?: string; prudent?: 'danger' | 'blessure'; portage?: number; contre?: true };
  /** Forme de REMPLACEMENT le temps de l'effet (op `polymorph`/`transform`) : id de créature, lu par
   *  `liveMorphRef` ; auto-restitué à l'expiration (effet retiré → plus de morphRef). */
  morphRef?: string;
  /** La forme remplace le profil entier (op `polymorph` à `entiere`) : ses Compétences tiennent lieu de celles du porteur
   *  (`competencesTenues`), dont les Talents propres sont suspendus (`effectiveTalents`). VDM 69 l.221 */
  formeEntiere?: { competences: SkillInstance[] };
  /** La prochaine Blessure critique subie est la rangée du « 00 » (op `critiqueFatal`), consommée par elle. VDM 45 l.133 */
  critiqueFatal?: boolean;
  /** Les mètres dont le porteur est tenu au-dessus du sol (op `soulever`). VDM 27 l.65 */
  souleveDe?: number;
  /** Le porteur est attiré au début du Round suivant (`attirerLesSuspendus`), puis tenu à `metres` au-dessus du combattant `parId`, qu'il suit
   *  (`corpsEntraines`). VDM 27 l.65 */
  suspendu?: { parId: string; metres: number; attire?: true };
  /** L'effet s'achève quand son porteur n'a plus cet État : à sa sortie, ou par `acheverLesEffetsSansEtat` s'il a une fin à jouer
   *  (`flowAtExpiry`). VDM 27 l.65 ; CRB 070 l.448 */
  tantQueEtat?: Id<'etat'>;
  /** L'effet s'achève quand cet état psychologique n'emporte plus son porteur (`acheverLesEffetsSansEtat`). EDOC 084 l.84 */
  tantQuePsych?: Id<'psychology'>;
  /** Arme INVOQUÉE temporaire (op `grantWeapon` — Arme aethyrique, Faux de Shyish, Épée ardente) :
   *  l'objet `conjured` est posé dans un SET d'armes DÉDIÉ (réutilise le système de loadouts) rendu
   *  actif. À l'expiration, `dropExpiredGrantedWeapons` retire l'objet ET le set, et réactive le set
   *  d'origine (`restoreLoadoutId`). Pas d'arme synthétique ni d'injection parallèle. */
  conjuredSet?: { itemUid: string; loadoutId: string; restoreLoadoutId?: string };
  /** Arme NATURELLE accordée par un Sort (Dent et griffe : Morsure/Arme ; Incarnation de Wyssan) —
   *  attaque ADDITIONNELLE injectée dans `c.weapons` par recomputeLoadout (même patron que Tentacule/
   *  Cornes), retirée à l'expiration. Dégâts SB-relatifs (« +BF+N ») et Atouts portés par l'arme. */
  naturalWeapon?: Weapon;
  /** Talent ACCORDÉ TEMPORAIREMENT par cet effet (op `grantTalent` à durée — Flambeau de Vertu : Sans
   *  peur…) : réf par `talentId` STABLE (+ `spec` éventuel), lu tant que l'effet dure par la porte de
   *  POSSESSION `effectiveTalents` (via `effectGrantedTalents`). JAMAIS posé dans `c.talents` :
   *  l'acquisition et l'avancement restent hors de portée d'un octroi qui expire. Un octroi SANS
   *  échéance ne passe pas par ici — il est structurel (`engine/ops/fiche.ts`, op `grantTalent`) —, sauf `enPlus`, les
   *  niveaux gagnés, et `contexte`, le seul où il sert, sans échéance ou non. LDB 42 l.136 ; LSS 50 l.47 ; VDM 31 l.27. Rendu à
   *  l'affichage par `talentConcrete`. */
  grantedTalent?: { talentId: string; spec?: string; enPlus?: number; contexte?: ContexteDeTest };
  /** Instance de symptôme OCTROYÉE sans maladie par cet effet (op `grantSymptom` sans `disease`), lue tant que l'effet
   *  dure par la porte des symptômes actifs `activeSymptoms`, comme `grantedTalent` par `effectiveTalents`. CRB 040 l.7 ;
   *  CRB 031 l.92-94 */
  grantedSymptom?: import('../data/schemas/defs/sante/maladies').DiseaseSymptom;
  /** DURÉE d'un enchantement d'arme (op `augmentWeapon`) : l'enchant vit sur l'OBJET
   *  (`ItemInstance.enchants`, replié dans l'arme par `recomputeLoadout`) ; cet effet ne porte que sa
   *  durée + la réf de l'enchant à retirer à l'expiration (`dropExpiredGrantedWeapons`). Calqué sur
   *  `conjuredSet`. (L'arme invoquée n'en a pas : son objet est retiré en bloc.) */
  enchantRef?: { itemUid: string; enchantId: string };
  /** Relance gratuite, consommée à l'usage au point de relance des flux de jet (engine/activeFlags).
   *  LDB 41 ; CRB 048 l.76, l.96 */
  freeReroll?: boolean;
  /** La relance gratuite (`freeReroll`) ne vaut que pour un Test de ces Compétences (ids). CRB 048 l.76, l.96 */
  competencesDeRelance?: string[];
  /** Ce que chaque Round ajoute aux Blessures de ses `effects`. HEPG 42 l.111 */
  degatsParRound?: number;
  /** La relance s'offre à qui attaque le porteur à distance et le manque, sans se consommer. HEPG 42 l.65 */
  relanceContreLui?: 'distance';
  /** La relance gratuite (`freeReroll`) ne vaut que pour un jet du lancer d'un Sort de ces Domaines (ids). HEPG 40 */
  domainesDeRelance?: string[];
  /** L'effet tombe quand son porteur se pose hors de portée de bras de cette case (`placeCombatant`). HEPG 40 */
  aPorteeDeBras?: { x: number; y: number; z?: number };
  /** La relance gratuite (`freeReroll`) ne vaut qu'après un échec. LDB 41 l.64 ; CRB 066 l.101 */
  relanceSurEchecSeulement?: true;
  /** La relance gratuite (`freeReroll`) ne vaut qu'au Test qui résiste à l'un de ces Traits Psychologiques (ids). HEPG 09 l.156 */
  psychologiesDeRelance?: string[];
  /** La relance gratuite (`freeReroll`) garde le pire de deux dés, sans que rien ne le montre. LDB 23 l.116 ; CRB 048 l.90 */
  relanceTrompeuse?: true;
  /** Ce qui borne la relance gratuite (`freeReroll`) aux attaques, la rouvre au lieu de l'éteindre et la fait payer ; `tables` : elle vaut
   *  pour ces tirages (`relanceDeTable`), DSLF 022 l.11 ; `restantes` : celles de sa réserve, DSLF 079 l.69, DSLF 115 l.32 ;
   *  `jouee` : elle l'est à ce Round, jusqu'à sa frontière (`tickDurations`). PDTC 35 l.13 ; EDOC 104 l.90 */
  regimeDeRelance?: Pick<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'freeReroll' }>, 'attaque' | 'cadence' | 'cout' | 'tables' | 'enVoyage'> & { jouee?: true; restantes?: number };
  /** Les dés que le porteur lance deux fois pour garder l'un tant que l'effet dure (op `critTwice`), lus par
   *  `effetDeDeuxJets`. LDB 41 l.170 */
  deuxJets?: GenreDeDeuxJets[];
  /** Les `deuxJets` ne valent qu'à la prochaine Blessure critique que le porteur inflige, dont le tirage les consomme
   *  (`combat/critique.pushDeviationStep`). CRB 066 l.175 */
  deuxJetsUneFois?: true;
  /** « Ne subit aucune pénalité causée par les États » (Endurance de l'anachorète, LDB 42) —
   *  lu par combatTestPenalty/testStatePenalty. */
  ignoreStatePenalties?: boolean;
  /** Aucun État ni aucune Maladie n'agit sur le porteur (op `ignoreStatePenalties.toutEffet`). TT 11 l.310 */
  sansEffetDEtat?: true;
  /** N'ignore que les N PIRES pénalités d'État (op `ignoreStatePenalties{count}` — « Les dames de
   *  L'Anguille » : « peut ignorer un État », MDG 41 l.97). Lu par combatTestPenalty/testStatePenalty. */
  ignoreStatesCount?: number;
  /** +DR temporisés (ops `skillDRBonus`/`charDRBonus` exécutées — chansons de marin, MDG 39-47) : par
   *  Compétence (`skill`, Spécialisation comprise) OU par Caractéristique (`characteristic`), `bonus` déjà résolu numérique.
   *  Lus par `skillDRBonusLines`/`charDRBonusOf` (engine/ops), `surReussite` sur un Test réussi ; `testBrut` par
   *  `drDesTestsBruts`. MDG 41 l.81, l.85 ; CRB 038 l.159 */
  drBonus?: ({ skill?: RefDesignee; domaine?: string; chaosMagic?: true; milieux?: readonly string[]; contexte?: ContexteDeTest; bonus: number; surReussite?: true } | { characteristic: CharKey; bonus: number; testBrut?: true; surReussite?: true })[];
  /** Aucun point de Chance (`toute`), ou aucun aux Tests de cette Caractéristique, sa Compétence comprise (op
   *  `chanceInterdite`). Lu par `chanceInterdite` (engine/skills). Lustria 83 l.126 ; CRB 047 l.77 */
  chanceInterdite?: CharKey | 'toute';
  /** Au plus `plafond` points de Chance regagnés à la fois (op `regainDeFortune`), lu par `varierLaReserve` et
   *  `restoreFortune` ; levé par la trahison (`leverParLaTrahison`, noyau/combat/coup) ou consommé au regain, selon `jusqua`. Sans
   *  plafond, une tentation : la première trahison rend tous les points (`rendTout`, alors effacé), et chaque Point de Destin que le
   *  porteur fait perdre à un autre Personnage lui en vaut un (`destinDeLaTrahison`). CRB 070 l.206 ; CRB 065 l.67 ; LDB 46 l.79 */
  regainDeFortune?: { plafond?: number; jusqua: 'intermedeOuTrahison' | 'prochainRegain'; rendTout?: true };
  /** Chaque point de Chance que dépense le porteur lui donne 1 Point de Corruption (op `fortuneCorruptrice`), ceux de
   *  `grantedFortune` seuls quand l'effet en accorde ; lu par `corrompreParLaChance` (noyau/corruptionFlow), levé en fin de
   *  séance. CRB 070 l.203 ; LDB 46 l.75 */
  fortuneCorruptrice?: true;
  /** L'aire hors de laquelle l'effet prend fin (op marquée `dansLAire`). CRB 070 l.173 */
  aire?: AireDEffet;
  /** La première Maladresse du porteur est ignorée, et l'effet consommé (op `maladresseIgnoree`). Consommé à la
   *  Maladresse d'arme et à l'Incantation imparfaite mineure (`maladresseIgnoree`, noyau/combat/passive). CRB 047 l.21 */
  maladresseIgnoree?: true;
  /** Le premier coup qui touche le porteur compte deux fois son Bonus d'Endurance, et l'effet est consommé (op
   *  `premierCoupAmorti`). LSS 42 l.65 */
  premierCoupAmorti?: true;
  /** Sort (id) que le porteur lance sans le Talent de sa famille (op `sortOuvert`), lu par `sortsDisponibles` et
   *  `prayerTalentMissing` ; `mod` à ses Tests de lancement s'il le connaît hors de cet effet (`castPenaltyMod`) ; `dieu`,
   *  la divinité sous laquelle il le prie (`diviniteDeLaPriere`) ; `canal`, un Vent de plus pour le focaliser
   *  (`canauxOuverts`) ; `sansTest`, ce que son lancement coûte au lieu d'un Test (`sortSansTest`). Lustria 86 l.82 ; #6733 ; EDOC 104 l.25 ;
   *  EDOC 084 l.36 */
  sortOuvert?: { spell: string; mod?: number; dieu?: string; canal?: string; sansTest?: { fortune: number; imparfaite: 'mineure' } };
  /** Sort (id) que le porteur a perdu jusqu'au terme (op `oublierLeSort` à durée), lu par `sortsConnus`, `sortsDisponibles` et
   *  la lecture au grimoire. EDOC 104 l.116 */
  sortOublie?: string;
  /** État (id) dont une dépense de Détermination retire tous les pions (op `retraitParDetermination`), lu par
   *  `retireEtatParDetermination` (noyau/combat/determination). Lustria 86 l.90 */
  retraitParDetermination?: string;
  /** Le porteur ne prononce aucun mot (op `sansVoix`), lu par `sansVoix` (engine/voix). ZI 49 l.43 */
  sansVoix?: true;
  /** État (id) dont aucun pion ne se retire tant que CET effet dure (op `etatRetenu`), lu par `raisonVerrouEtat`. ZI 47 l.185, ZI 49 l.109 */
  etatRetenu?: string;
  /** Instance NATIVE d'un État qu'une dépense de réserve a retirée (`EtatData.revientSiSaCauseTient`), reposée telle
   *  quelle à l'échéance de l'effet si son verrou tient encore (`raisonVerrouEtat`, `removeActiveEffects`) ; un acte de
   *  soin la voit (`releaseConditionLocks`). CRB 042 l.137 */
  etatMisDeCote?: ConditionInstance;
  /** Le groupe du porteur se nourrit et s'abreuve sans entamer ses vivres (op `vivresAssures`), lu par l'entretien
   *  quotidien (`noyau/upkeep.ts`) ; `etapes` : celles qu'ils couvrent encore en expédition (`entamerLesVivresAssures`).
   *  Lustria 88 l.68 */
  vivresAssures?: { etapes?: number };
  /** Le groupe du porteur s'abreuve (op `vivresAssures`, `eauSeule`), lu par l'entretien quotidien (`noyau/upkeep.ts`).
   *  LSS 36 l.15 */
  eauAssuree?: true;
  /** Une ligne de Statut négative d'un Test du porteur tombe à 0 (op `penalitesDeStatutIgnorees`), lue par `modificateursDeStatut`
   *  (engine/skills). ADE3 17 l.33 */
  penalitesDeStatutIgnorees?: true;
  /** Modificateur aux Tests INDIVIDUELS d'un Test d'équipage (op `crewTestMod` — « Naviguons tous
   *  ensemble », MDG 41 l.77 : +10). Lu par `crewRoleValue` (engine/crewMorale). */
  crewTestMod?: number;
  /** Détermination (LDB 17 l.59) : immunité PSYCHOLOGIQUE temporaire (la source est IGNORÉE, pas vaincue).
   *  Durée portée par `duration` (Rounds) → décrémentée/expirée par le système de Durée unifié. */
  psychImmune?: boolean;
  /** Détermination (LDB 17 l.60) : ignore les modificateurs de Blessure critique (traumatismes), 1 Round.
   *  Durée portée par `duration` → expirée par le système de Durée unifié (jamais un flag round-scopé). */
  ignoreCritMods?: boolean;
  /** Traits psychologiques SUSPENDUS par l'effet (Baume pour un esprit blessé, LDB 43 l.70 : « Tous les
   *  Traits Psychologiques sont retirés pour la durée ») — restitués à l'expiration (rounds OU horloge). */
  suppressedPsych?: import('./psychology').PsychTrait[];
  /** Aura anti-Sort (op `castWard`, LDB 43 l.145) : tout SORT (Langue (Magick)) ciblant quelqu'un à
   *  `radiusM` du porteur subit `mod` au Test d'incantation ; `sorts` : ceux-là seuls. HEPG 37 l.71 */
  castWard?: { radiusM: number; mod: number; sorts?: readonly string[] };
  /** Ce que l'op `phenomene` pose ou neutralise, lu par `magieDuLieu`. HEPG 42 l.51-53, l.71, l.81 */
  phenomene?: { pose?: NonNullable<import('./magicEnvironment').MagicEnvironment['poses']>[number]; neutralise?: readonly string[]; fluxSansMaitre?: true; circonstance?: import('./domainAttributes').CirconstanceDuVent; auLieu?: true };
  /** Aura de combat posée par l'op `aura` (LRCC 23 l.409), projetée par `aurasDuCombat` comme celle d'un Trait. */
  aura?: Omit<Extract<import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp, { op: 'aura' }>, 'op'>;
  /** Le porteur SUFFOQUE (Noyade et Suffocation, LDB 18 l.344 — Ombres étrangleuses,
   *  Transmutation de Chamon) : −1 PB/Round, 0 PB → Inconscient, mort après BE Rounds. */
  suffocates?: boolean;
  /** « N'a pas besoin de respirer et ignore les règles de suffocation » (B. de Souffle, LDB 41). */
  noBreath?: boolean;
  /** « N'a pas besoin de manger ou de boire » (Graisse de la terre, LDB 48) : exempte de la Faim —
   *  `dailyFoodUpkeep` saute la consommation de ration et l'aggravation tant que l'effet dure. */
  noHunger?: boolean;
  /** « Vous êtes mon meilleur ami ! » (Ivresse 3-4, LDB 09 l.478) : ignore Préjugés et Animosités
   *  existants tant que l'effet dure ; une liste nomme d'autres psychologies. HEPG 09 l.152-158 */
  ignoreAnimosity?: true | string[];
  /** L'effet d'ivresse (`effectId` `ivresse`, op `intoxicate`) : les Tests d'alcool ratés (`echecs`, LDB 09 l.473) et la
   *  rangée du Tableau d'Ivresse tirée (`rangee`), dont les ops vivent sous la même échéance ; les échecs qu'une boisson à
   *  particularité compte en plus ou en moins à une Caractéristique (`ecarts`), et les Qualités de ces boissons bues
   *  (`boissons`). CRB 028 l.212-214 ; LSS 42 l.52-73 */
  ivre?: { echecs: number; rangee?: string; ecarts?: Partial<Record<CharKey, number>>; boissons?: Id<'quality'>[] };
  /** Le tour du porteur n'admet qu'un Mouvement ou une Action (op `mouvementOuAction`), lu par `resolveActGates`.
   *  LDB 09 l.479 ; CRB 028 l.222 */
  mouvementOuAction?: true;
  /** Modificateur GLOBAL à TOUS les Tests du porteur (Malédiction de malchance : −10 ; bénédictions
   *  futures : +N) — STACKE par-dessus la pénalité d'État (≠ État, donc non soumis au non-cumul ni à
   *  `ignoreStatePenalties`). Lu par `combatTestPenalty`/`testStatePenalty` (engine/conditions). */
  testMod?: number;
  /** Le pendant de DR de `testMod`, sous les mêmes restrictions (`testModChar`, `testModHand`, `testModMovementOnly`) :
   *  compté au DR du Test (`activeCharTestDRParts`). CRB 024 l.58-75 */
  testModDR?: number;
  /** QUALIFIE `testMod` par Caractéristique (op `testMod{characteristic}` exécutée — Mystracine « +10 aux Tests
   *  d'Endurance et de FM, −10 Ag/I/Int », LDB 71 l.33) : le mod ne s'applique qu'aux Tests de cette
   *  carac, lu par `testValue` (engine/skills) ; EXCLU des `testMod` GLOBAUX (`effectGlobalTestMod`). */
  testModChar?: CharKey;
  /** RESTREINT un `testModChar:'capacite-de-combat'` à l'arme tenue dans CETTE main (op `testMod.weaponHand`, #193 —
   *  Épaule luxée « Tests effectués avec ce bras », LDB 18/AA) : lu par `combatValue`/`defenseValue`
   *  (parade), jamais l'autre main. Absent = les deux mains (comportement historique). */
  testModHand?: Main;
  /** RESTREINT `testMod`/`testModChar` aux Tests classés « déplacement » (op `testMod.movementOnly`,
   *  #193 — Genou démis « Tests impliquant cette jambe », LDB 18/AA) — MÊME catégorie `SkillData.movement`
   *  que l'État À Terre/Empêtré (engine/conditions `isMovementSkill`). Lu par `testValue`/`defenseValue`
   *  (Esquive). Absent = tous les Tests de la carac visée. */
  testModMovementOnly?: boolean;
  /** RESTREINT `testMod`/`testModDR` aux Tests de ces Compétences (op `testMod.skills`, `porteeDuTestMod`). HEPG 30 l.57 ;
   *  TOS 29 l.21, l.49 */
  testModSkills?: readonly RefDesignee[];
  /** La case où l'effet agit, celle où il fut posé (op `effetDurable.surPlace`) : ailleurs, il ne donne rien. DPG 26 l.31 */
  surPlace?: { x: number; y: number; z?: number };
  /** RESTREINT `testMod` aux Tests de ce contexte (op `testMod.contexte`), lu par `lignesGlobalesDeTest` contre le contexte
   *  du Test (`EtatTestCtx.contexte`). LDB 09 l.126 */
  testModContexte?: ContexteDeTest;
  /** RESTREINT un `testModContexte:'psych'` aux Tests contre ces Traits Psychologiques (op `testMod.psych`), lu par
   *  `lignesGlobalesDeTest` et `drDesEffets`. CRB 028 l.220 */
  testModPsych?: readonly string[];
  /** RESTREINT `testMod`/`testModDR` aux Tests envers un membre de l'un de ces Groupes (op `testMod.groupes`,
   *  `porteeDuTestMod`). DSLF 060 l.49 ; GMB 23 l.23 */
  testModGroupes?: readonly string[];
  /** RESTREINT `testMod`/`testModDR` aux Tests qui résistent à cette menace (op `testMod.menace`). MSRC 10 l.35 ; RM 48 l.183 */
  testModMenace?: import('./menace').MenaceId;
  /** RESTREINT un `testModContexte:'incantation'` aux lancements dans l'un de ces Domaines (op `testMod.domains`). HEPG 16 l.42 */
  testModDomains?: readonly string[];
  /** EXCLUT de `testMod`/`testModDR` les Tests de ce contexte (op `testMod.saufContexte`). HEPG 16 l.42 */
  testModSaufContexte?: ContexteDeTest;
  /** Le `testMod` ne joue que contre un Sort qui vise le porteur (`drContreLeSortQuiVise`). VDM 33 l.39 */
  testModSiVise?: true;
  /** Modif. d'ATTRIBUT SECONDAIRE posé par l'op `attrMod` exécutée (Bonnet de fou « +4 Blessures »,
   *  LDB 71 l.20) — résolu numérique à l'application. `wounds` lu par `effectiveMaxWounds` ;
   *  `fortune`/`resolve` par `fortuneMax`/`resolveMax` (talentEffects). */
  attrMods?: Partial<Record<'wounds' | 'fortune' | 'resolve', number>>;
  /** Bonus aux Tests LIÉS À UNE MALADIE (op `diseaseTestMod` — Fleur de lune +30 vs Peste noire,
   *  Tonique digestif +20…) : sommé par `activeDiseaseTestMod` (engine/disease) aux Tests de
   *  contraction/cycle quotidien/fin de maladie. `diseases` absent = toutes ; `transmise` : celle qu'une créature de ce
   *  Groupe, portant ce Trait, a transmise. MSRC 10 l.127 */
  diseaseTestMod?: { diseases?: string[]; transmise?: { groupe?: { id: string }; trait?: { id: string } }; amount: number };
  /** SOURCE passive SUSPENDUE (identité Codex) : tout ce qu'elle émet est ignoré tant que l'effet dure
   *  — mécanisme général `engine/suspension.ts` (`sourceSuspended`/`suspendSource`), lu par le
   *  collecteur `passiveMods`, par les cycles de maladie (`symptomSuppressed`) et, pour un Talent, par la
   *  porte de possession `effectiveTalents`. Porteurs : ops `suppressSymptom` (Racine de terre,
   *  LDB 72 l.28) et `suppressTalents` (LDB 40 l.77, l.79), fenêtre de Détermination (LDB 17 l.61). Sans `id`, toutes les
   *  sources de la catégorie (`suppressTalents` de `tous`, LDB 51 l.49). */
  suppressedSource?: Omit<CodexTarget, 'id'> & Partial<Pick<CodexTarget, 'id'>>;
  /** Les objets que retient l'effet (op `confisquer`), rendus un par un à chaque Pénitence achevée, tous quand l'op
   *  `leverLEffetDurable` le lève. LDB 40 l.78 */
  objetsRetenus?: ItemInstance[];
  /** RESTREINT la suspension ci-dessus au SEUL État nommé (#1695) : « Retirez un État » (LDB 17 l.61)
   *  n'écarte qu'UN pion, même quand la source en porte plusieurs (Transmutation de Chamon : Aveuglé,
   *  Assourdi, Sonné). Absent = la source entière est suspendue (Racine de terre, LDB 72 l.28). */
  suppressedCondition?: string;
  /** Le porteur n'use ni de ses Talents ni de ses Augmentations de Compétence (`acquisSuspendus`). AA 85 l.30 */
  acquisSuspendus?: true;
  /** Symptôme ATTÉNUÉ d'un échelon (op `attenuateSymptom` — LDB 20 l.153, « pendant une journée ») :
   *  sa sévérité EFFECTIVE redescend tant que l'effet dure (`severiteEffective`), l'instance de
   *  symptôme n'est jamais mutée. Miroir de `suppressedSource`, nommé par instance de MALADIE. */
  attenuatedSymptom?: { disease: string; symptom: string };
  /** Le Test qui ouvre au porteur son tour (`resolveActGates`), ou avec `contre` son acte hostile (`testAvantLHostilite`), op
   *  `testDAgir`. LDB 71 l.35 ; TOS 28 l.13, l.89, l.190 */
  testDAgir?: TestDAgir;
  /** Le porteur doit effectuer des Tests de Prière pour son Action (op `prayerForAction`, lu par
   *  `prayerForActionBy`). LDB 40 l.71 */
  prayerForAction?: true;

  /** Divinité (id de `gods.json`) dont les Bénédictions et Miracles échouent sur le porteur (op `deityBan`,
   *  lu par `prayerBannedOn`). LDB 40 l.64 */
  deityBan?: string;
  /** Immunité à l'EXPOSITION météo (froid/pluie/neige/tempête — Peau de loup d'hiver d'Ulric,
   *  Protection contre la pluie) : aucun Test d'Exposition tant que l'effet dure (`isWeatherWarded`). */
  weatherImmune?: boolean;
  /** Le volet de l'Exposition qui menace de mort. L'abri lève cette échéance, indépendamment des pénalités. CRB 037 l.57-59 */
  perilDExposition?: import('./exposure').ExposureKind;
  /** Mort suspendue (op `deathWard`, drapeau `mortSuspendue` de `activeFlags`). ISS 14 l.31 */
  mortSuspendue?: true;
  /** La Disponibilité décalée au Troc du porteur (op `disponibiliteAuTroc`) ; `article` : celui qu'elle vise, inscrit au premier
   *  Troc qui l'emploie. ADE3 34 l.47 */
  disponibiliteAuTroc?: { crans: -1 | 1; article?: string };
  /** Par id d'adversaire, les Blessures que le prochain coup du porteur qui le blesse lui rend (op `reportDesBlessures`,
   *  `engine/reportDesBlessures.ts`). DSLF 024 l.11 */
  reportDesBlessures?: Record<string, number>;
  /** Frappe en dernier, ses adversaires se défendant à `drAdverse` DR de plus, tant qu'il porte l'État `tantQueEtat` (op
   *  `frappeEnDernier`). CRB 070 l.448 ; CRB 115 l.46 */
  frappeEnDernier?: { drAdverse: number };
  /** Bouclier anti-flèches (LDB 47 — L11) : les projectiles ORGANIQUES (flèches, carreaux,
   *  javelots) entrant dans la zone de `radiusM` autour du porteur sont détruits. */
  arrowWard?: { radiusM: number; saufGroupes?: string[] };
  /** Dôme (LDB 47 l.408) : quiconque dans la zone gagne le TRAIT `ward` contre les attaques magiques
   *  ou à distance provenant de l'EXTÉRIEUR du dôme. Le Trait et son Indice viennent de la DONNÉE du
   *  sort (op `domeWard`) — aucun seuil n'est écrit dans le code. */
  domeWard?: { radiusM: number; ward: import('./statEntry').TraitInstance };
  /** L'id du prêtre qui reçoit les Dégâts à la place du porteur, et ce qu'il ajoute à son Bonus d'Endurance contre eux.
   *  LDB 43 l.107 ; CRB 067 l.288 */
  martyrGuard?: { pretre: string; ajoutAuBE: import('./ops/formules').Formula };
  /** Ce que le prêtre ajoute à son Bonus d'Endurance pour ces Dégâts ; absent, il le double. CRB 067 l.288 */
  martyrBE?: number;
  /** Points de Chance ACCORDÉS temporairement par un Sort (op `gainResource` — Signes d'Amul,
   *  Maître du Destin) : les points NON dépensés sont retirés à l'expiration de l'effet (rounds OU
   *  horloge), via `dropExpiredGrantedResources` (engine/grantedResources). */
  grantedFortune?: number;
  /** Points de Destin ACCORDÉS temporairement par un Sort (op `gainResource` — Troisième Signe d'Amul) :
   *  retirés à l'expiration s'ils n'ont pas été dépensés (cf. `grantedFortune`). */
  grantedFate?: number;
  /** Points de Détermination accordés de même. HEPG 49 l.45 */
  grantedDetermination?: number;
  /** Lumière émise par un SORT pendant sa durée (op `light` — Lumière, LDB 241) : `radiusM` = le rayon
   *  en MÈTRES, recopié de l'op, lu par `combatantLights` (vision) au MÊME point que la lumière d'un
   *  objet porté — c'est là qu'il devient des cases (`rayonEnCases`). `tone` (#1245, L4) : id
   *  d'un `lightTones`, APPARENCE seule, recopié de l'op et résolu au bord du rendu ; absent = `flamme`. `feu` : ISS 12 l.10-28 ;
   *  `perceLesTenebres` : VDM 45 l.106-119. */
  light?: { radiusM: number; tone?: string; feu?: true; perceLesTenebres?: true };
}

/** Un disque de `rayon` cases autour d'un point de la scène. */
export interface AireDEffet { x: number; y: number; z?: number; altitude?: number; rayon: number }

/** Traumatisme (LDB 18-Traumatisme) — conséquence persistante d'une Blessure critique ou d'une
 *  Maladresse. Seuls les effets EN-COMBAT quantifiés sont modélisés (movementHalved, charPenalty) ;
 *  le reste (−10 Tests de Localisation, membre inutilisable, amputation, guérison) est journalisé
 *  dans `note` (→ Jalon 5). Persisté entre combats (cf. engine/persistence.ts). */
export interface Trauma {
  /** Jambe inutilisable jusqu’à réduction. CRB 038 l.192 */
  membreInutilisable?: 'jambe';
  /** Perte permanente déjà réglée sur la base avant les Avances. CRB 038 l.210 */
  perteDejaSubie?: number;
  /** Les points que `perteDejaSubie` a pris à chaque Caractéristique, rendus au membre qui repousse. CRB 115 l.202 */
  pertesDeBase?: Partial<Record<CharKey, number>>;
  /** Régime de la blessure à la pose, y compris si le livre change pendant la convalescence. CRB 038 l.218-246 */
  crb?: true;
  atteinte?: import('zod').z.input<typeof import('../data/schemas/grammaire/traumatisme').atteinteSchema>;
  fractureMalRessoudee?: 'mineur' | 'majeur';
  /** Une main perdue laisse le bras disponible pour une sangle. CRB 038 l.146-147+260+280 */
  partieDuBras?: 'main' | 'bras';
  /** Identité STABLE de la séquelle portée, posée par son porteur (`avecSequelles`, `engine/trauma.ts`) : c'est elle
   *  qu'un verbe désigne, jamais son rang dans `Combatant.traumas`. */
  uid: string;
  critiqueId?: string;
  label: string;
  /** id STABLE d'une séquelle SYNTHÉTIQUE agrégée que le moteur reconnaît par identité
   *  (Dents perdues → 'dents-perdues', Cécité → 'cecite', Surdité → 'surdite') — ≠ libellé d'affichage.
   *  Posé par `consolidateAmputations` pour la déduplication langue-indépendante. */
  traumaId?: string;
  /** Le feu l'a causée : elle ne se régénère pas. LDB 85 l.298 ; CRB 115 l.202 */
  deFeu?: true;
  /** L'occurrence de la Blessure critique d'où elle vient, que le feu n'a pas causée (`OpsCtx.regenerable`). */
  regenerable?: string;
  /** Les pertes que réunit une séquelle cumulative, ou celle que le cumul de la fiche `cumulDe` a posée, chacune à l'occurrence
   *  qui la rend (`regenerable`). LDB 18 l.249 ; CRB 038 l.144, l.272 */
  parts?: { unites: number; regenerable?: string }[];
  /** La fiche cumulative dont le seuil a posé cette séquelle. LDB 18 l.249 */
  cumulDe?: string;
  location: HitLocation;
  /** Effets PASSIFS de la séquelle — vocabulaire PARTAGÉ `GameOp`. Lus EN DIRECT par les helpers de
   *  trauma (`traumaCharPenalties`/`skillModParts`/`echelleDeMouvement`/
   *  `cannotWieldTwoHanded`) avec annulation par prothèse : `charMod` (carac), `skillMod` (Esquive,
   *  Langue/Chevaucher/Perception…), `moveScale` (Mouvement), `maxWeaponHands` (mains d'arme),
   *  `senseLoss` (sens perdu). Éditables dans le Codex (GameOpEditor). */
  ops?: import('../data/schemas/grammaire/mecanique/typesDesOps').OpPassive[];
  /** Texte canon LDB 18 VERBATIM (DISPLAY-ONLY) — jamais parsé pour de la mécanique (≠ `ops`). Provient
   *  de la fiche `traumas.json` ou d'une séquelle synthétique (fracture mal ressoudée). */
  desc?: string;
  /** Jours de convalescence restants (LDB 18 : déchirure 30−BE, fracture 30+1d10…). Décompté au repos ;
   *  à 0 le trauma (et ses pénalités) disparaît. Absent = trauma permanent (pas de décompte). */
  recoveryDays?: number;
  /** Le dé de jours que la porte doit à la séquelle, et l'échéance qu'il écrit (`echeanceTombee`) : sa convalescence, ou la
   *  perte de son membre. LDB 18 l.180, l.200 */
  joursDus?: { echeance: 'convalescence' | 'perteDuMembre'; de: import('./dice').DiceSpec };
  /** Durée totale de convalescence (à la création) — seuils : mi-durée d'une déchirure majeure (downgrade
   *  −20→−10, l.229), fenêtre de pose d'une semaine d'une fracture (l.202). */
  recoveryTotal?: number;
  /** Type / sévérité, pour la convalescence à étapes (déchirure : Guérison accélère ; fracture : Test de fin). */
  kind?: 'dechirure' | 'fracture';
  severity?: 'mineur' | 'majeur';
  /** La Compétence Guérison a déjà été EMPLOYÉE sur ce trauma — succès (l.220 : −1 j −1/DR, une
   *  seule fois) comme échec : le jet est consommé, on ne relance pas jusqu'au succès. */
  healAccelerated?: boolean;
  /** Séquelle que porte un effet actif (`ActiveEffect.sequelles`) : elle part avec lui. RM 48 l.405 */
  passagere?: true;
  /** Fracture dont un Sort a déjà abrégé la convalescence. RM 48 l.35 */
  abregee?: boolean;
  /** Fracture « réduite » : bandée par un Test de Guérison dans la semaine (l.204) → pas de Test de Résistance de fin. */
  fractureSet?: boolean;
  /** Trauma exigeant de la CHIRURGIE pour guérir (amputation, fracture majeure « fort peu probable qu'il se soigne correctement sans
   *  intervention médicale », LDB 18 l.206/237) — traité par le Talent Chirurgie, pas par le simple repos. */
  needsSurgery?: boolean;
  /** Prothèses (LDB 73) qui annulent la séquelle permanente d'une amputation TANT QUE l'objet est porté
   *  (dans `items`). Réf par `id` STABLE (`crochet`/`fausse-jambe`/`merveille-d-ingenierie`/
   *  `nez-dore`/`cache-oeil`/`oeil-de-verre`/`dents-en-bois`) — matchée contre `ItemInstance.trappingId`.
   *  `cancels: 'all'` annule toute la pénalité (Merveille d'ingénierie : « ignorer complètement la
   *  perte… d'une jambe » ; Nez doré ; Œil de verre…) ; `'movement'` rétablit le déplacement seul
   *  (Fausse jambe : « ignorer 1 Point de Mouvement perdu ») ; `'deuxMains'` l'usage des deux mains seul, la pénalité
   *  rachetée (Crochet). L'Esquive se réapprend SÉPARÉMENT pour 200 PX
   *  (LDB 73) : `ItemInstance.prosthesisTrained` (posé par `entrainerLaProthese`, noyau/partyFlow.ts) élève l'effet
   *  de CETTE prothèse à `'all'` pour `prosthesisCancels` (trauma.ts), sans changer `cancels` en donnée. */
  prosthesis?: import('zod').z.input<typeof import('../data/schemas/defs/combat/traumas').protheseSchema>[];
  /** Nombre d'éléments perdus pour une séquelle CUMULATIVE par comptage (LDB 18) : doigts (−5/doigt, 4+ →
   *  règle de la main, l.249/261) ou dents (−1 Soc/paire, l.245). Fusionné à chaque nouvelle perte. */
  count?: number;
  /** En attente d'Aide Médicale (LDB 18 l.305-310 : Guérison réussie / bandage-cataplasme / sort-prière de
   *  soin) — levé par le PREMIER acte de soin des 3 formes (`receiveMedicalAid`). Tant qu'il est posé, la
   *  séquelle S'AGGRAVE : escalade « 1 doigt de plus par Round » de « Main ouverte » (AA 46 l.59 / LDB). */
  awaitingMedicalAid?: boolean;
  /** Escalade PÉRIODIQUE de la plaie (« Main ouverte », AA 46 l.59 / LDB) : à chaque fin de Round de combat
   *  SANS Aide Médicale (`awaitingMedicalAid`), `unites` unité(s) de la séquelle `versTraumaId` sont ajoutées
   *  (`tickTraumaEscalation`). Elle s'éteint quand le cumul de cette séquelle a franchi SON seuil d'escalade. */
  perRound?: { versTraumaId: string; unites?: number; aPartirDuRoundSuivant?: true; testAuCumul?: CritTestNode };
  /** Épreuve due une fois, à la transition vers la séquelle cumulée. CRB 038 l.144 */
  epreuveDuCumul?: CritTestNode;
  /** « Pied écrasé » (AA 46 l.110 / LDB) : jours restants avant la perte définitive du membre (`amputateSequel`)
   *  si la Chirurgie de la plaie (`needsSurgery`) n'intervient pas à temps (1d10 jours). Décompté à l'entretien
   *  (`tickTraumaRecovery`) ; l'opération réussie retire la plaie AVANT l'échéance → membre sauvé. */
  amputateAfterDays?: number;
  /** id STABLE de la fiche de séquelle (`traumas.json`) posée si `amputateAfterDays` expire sans Chirurgie. */
  amputateSequel?: string;
  /** CRB 038 l.276+284 */
  partieDeJambe?: 'pied' | 'jambe';
  /** « Épaule luxée » (AA 46 l.57 / LDB 18 l.120) / « Genou démis » (AA 46 l.109 / LDB 18 l.179) : membre DÉSACTIVÉ
   *  (les `ops` passives — bras `maxWeaponHands:1` / jambe `moveScale` — tiennent tant que la séquelle vit).
   *  Après Aide Médicale (`awaitingMedicalAid` levé), un Test ÉTENDU de Guérison de
   *  `drCible` DR (acte « Guérison » de l'Infirmerie, `medicFlow`) rend l'usage : la séquelle est retirée et
   *  `recoveryPenalty` posé à la cible (durée d'horloge partagée = 1d10 jours). */
  drCible?: CibleEtendue['drCible'];
  /** Ops posées à la cible quand `drCible` est atteint (charMod −10 / `moveScale` jambe) — appliquées avec
   *  une durée d'horloge partagée (1d10 jours) par l'acte « Guérison » (`medicFlow`). */
  recoveryPenalty?: import('../data/schemas/grammaire/mecanique/typesDesOps').GameOp[];
  /** « Réouverture » (LDB 18 l.114/118/143/145/148/175 ; AA 46 l.51/78/80/83/105) : plaie non recousue.
   *  Chaque nouveau Dégât à la MÊME `location` octroie `bleedOnReinjury` État Hémorragique (`reinjuryBleed`,
   *  au point d'application des Dégâts localisés). Séquelle chirurgicale (`needsSurgery`) : la Chirurgie la retire. */
  bleedOnReinjury?: number;
  /** CRB 038 l.163+166+169+190 */
  reouvertureSur?: 'blessures' | 'degats';
  /** Déclencheur d'escalade posé par un critique (« Commotion cérébrale », LDB 18 l.74) : tant que le
   *  personnage porte l'État `whileCondition`, tout critique SUBSÉQUENT à `location` (ou toute Localisation si
   *  absente) impose le nœud `test` de sauvegarde (la branche empruntée porte ses ops). Stampé par
   *  `stampCriticalEscalation`, lu par `fireCritTriggers` au point unique de résolution des critiques. */
  critTrigger?: { location?: HitLocation; whileCondition: string; test: CritTestNode };
  /** Rangs rachetés sur la perte anatomique de la main principale. LDB 18 l.261 ; CRB 038 l.280 */
  reeducationMainSecondaire?: 1 | 2 | 3 | 4;
  /** Séquelle POST-guérison (LDB 18 l.61/72 : « Une fois que la blessure est guérie… ») : marqueur de la
   *  Blessure critique EN COURS DE GUÉRISON. Le critique est GUÉRI quand tous les États `whenClear` sont
   *  retirés (LDB 18 « Guérir les Blessures critiques » : « pas guéries tant que tous les États associés
   *  n'ont pas été retirés ») → `settleHealedCriticals` retire ce marqueur, décompte la Blessure critique et
   *  octroie la cicatrice `scar` (fiche `traumas.json`). Stampé par `stampCriticalEscalation`. */
  onHealGrant?: { scar: string; whenClear: string[] };
  /** Séquelle COSMÉTIQUE (cicatrice) : sequelle permanente qui n'EST PAS une Blessure critique comptée — la
   *  Blessure d'origine est déjà guérie (`criticalWounds` décompté à l'octroi). La Chirurgie qui la retire
   *  (`needsSurgery`, nez cassé LDB 18 l.72) ne re-décompte donc AUCUNE Blessure critique. */
  cosmetic?: boolean;
  /** Surcharge du `kind` passif de la séquelle (défaut : dérivé du type d'op par `traumaOpKind`). Une cicatrice
   *  est un TRAIT DE CORPS permanent (`intrinseque` : non annulable), sommé par `skillModSum` (LDB 14 l.93). */
  passiveKind?: import('./ops/passifs').PassiveKind;
}
