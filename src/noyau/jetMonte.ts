/** La LIGNE d'un jet : ce qu'il demande, sa base et ses modificateurs montés, le Test qu'il rend. */
import { contexteDuSujet } from '../engine/skills';
import type { ContexteDuJet } from '../engine/tests';
import type { PlayerText } from '../i18n/playerText';
import type { Difficulty, ContexteDeTest, LigneDeDR } from '../engine/types';
import type { PairedSense } from '../engine/ops/contexte';
import type { CascadeStep, BatchParticipant, CascadeAggregate } from './pendings/cascade';
import { rollLine, type RollLineDecl, type RollLineParts, type RollLineSpec } from './ligneDeJet';
import type { ModLine } from '../engine/combat';
import { type RefusNonTentable } from '../engine/raisonsDuRefus';
import { defautInterne } from '../lib/defautInterne';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { cibleMesuree, ligneSansJet, type CibleMesuree, type EchecSansJet } from '../engine/tests';
import type { MenaceId } from '../engine/menace';

/** Agrégation d'un jet multi (porte/contresort/équipage) — SEULE variation de la famille multi.
 *  Canonique dans `pendings/cascade.ts` (`CascadeAggregate`, ré-exportée ici pour compat des call-sites du
 *  seam) : `CascadeStep.participants` (Décision 4 cran 1) porte la MÊME union. */
export type RollAggregate = CascadeAggregate;

/** DESCRIPTION déclarative d'un jet. Le call-site remplit ceci et RIEN d'autre. */
export interface RollRequest {
  /** Le côté qui teste : un acteur DÉJÀ désigné (héros/PNJ) ou des participants (batch). Le Test du groupe se
   *  déclare par `openPartyTest` ; le siège MONDE par `monoStep` (porteur `monde`) ou `worldStep`. */
  side:
    | { actorId: string }
    | { participants: BatchParticipant[] };
  /** Le NOM DE L'ACTION SEUL (« Forcer le rythme », « Prière », « Désertion »…) — CHAMP STRUCTURÉ
   *  DISTINCT de `test` (#352 : un libellé texte-libre dans `test` se confondrait avec la
   *  compétence). Rendu UNIQUEMENT en position de TITRE — jamais recomposé avec
   *  le nom de l'acteur/la compétence/la difficulté au call-site. */
  actionLabel: PlayerText;
  /** Le TEST déclaré — SEULE source des ids compétence/carac (réf structurée, passe telle quelle à
   *  `testValue`). AUCUN champ de texte ici : le libellé de compétence affiché est TOUJOURS DÉRIVÉ de
   *  `skill`/`spec`/`characteristic` par `testSkillLabel` (`data`) — insurchargeable,
   *  un call-site n'injecte aucun texte en position de compétence. */
  test: SujetDuJet & { sense?: PairedSense; menace?: MenaceId; contexte?: ContexteDeTest };
  difficulty: Difficulty;
  /** Requis pour un côté `participants` ; défaut `summed-dr` (Test d'équipage, MDG 71-77). */
  aggregate?: RollAggregate;
  /** ENJEU du jet (#1117) — RÉFÉRENCE de donnée produite par une porte d'enjeu (`combatStakeRef`,
   *  `nightStakeRef`, `voyageStakeRef`…), jamais un texte : la porte du seam la POSE telle quelle sur
   *  l'étape qu'elle construit (mono comme batch). C'est ici que le flux appelant dit ce qu'il met en
   *  jeu — `buildMonoStep` est générique et n'a aucun moyen de le deviner. */
  stake: StakeRef;
}
export type StakeRef = NonNullable<CascadeStep['stake']>;

/** Ligne de jet ÉTALÉE en champs d'étape — la forme que rend `rollStep`, et la seule par laquelle une
 *  ligne déjà montée entre dans un mint (`MonoSpec.montee`). Type STRUCTUREL : il dit la FORME, pas la
 *  provenance — ce qu'elle vaut est tenu par le cliquet, cf. le JSDoc de `MonoSpec`. */
export type LigneMontee = { base: number; mods?: ModLine[]; modsDR?: LigneDeDR[]; refus?: RefusNonTentable; result?: EchecSansJet} & ContexteDuJet & Partial<Pick<RollLineParts, 'difficulty' | 'difficultyCombined' | 'difficultyParts'>> & Omit<CibleMesuree, 'forcee' | 'drDAvantage'>;
/** La Difficulté d'une ligne montée en mode plafonné, telle que ses circonstances la composent. LDB 14 l.89-94 */
const difficulteComposee = ({ difficulty, difficultyCombined, difficultyParts }: Pick<RollLineParts, 'difficulty' | 'difficultyCombined' | 'difficultyParts'>) =>
  ({ difficulty, ...(difficultyCombined != null ? { difficultyCombined } : {}), ...(difficultyParts ? { difficultyParts } : {}) });

/** Étale une ligne montée en CHAMPS d'étape (`CascadeStep`/`BatchParticipant`) : `mods` et `clamped`
 *  ne sont posés que s'ils existent — un monteur local ne réécrit jamais cet étalement à la main.
 *  Le mode plafonné étale aussi la Difficulté que les circonstances composent. LDB 14 l.89-94 */
export function rollStep(spec: RollLineSpec, cat: Catalogue = catalogueDuProcessus()): LigneMontee {
  const line = rollLine(spec, cat);
  return {
    base: line.base,
    ...(line.mods.length ? { mods: line.mods } : {}),
    ...(line.modsDR ? { modsDR: line.modsDR } : {}),
    ...cibleMesuree(line),
    ...(spec.plafond ? difficulteComposee(line) : {}),
    ...(spec.refus != null ? ligneSansJet(spec.refus) : {}),
    ...(spec.test ? contexteDuSujet(spec.test, cat) : {}),
  };
}

/** Refus de la porte pour un jet qui ne nomme pas ce qu'il teste (#4848) : aucun jet ouvert. */
export function refusSansSujet(ou: string): undefined {
  refusePorte(`${ou} : le Test ne nomme ni Compétence ni Caractéristique — son jet ne dirait pas ce qu'il teste. Aucun jet ouvert.`);
  return undefined;
}

/* ─────────────────────────────────────────────────────────────────────────────────────────────────
 * LA FAMILLE D'OUVERTURES (#1262) — une porte TYPÉE PAR FORME de jet, qui ÉTEND les trois ouvertures
 * ci-dessus (`openRoll`/`openPartyTest`/`openWorldTest`) :
 *   - MONO   : `openRoll` (+ ses deux formes stéréotypées) — un jet, un porteur ;
 *   - BANDE  : `openBand` — une situation (une entrée de règle), N porteurs, UNE fenêtre ;
 *   - CHOIX  : `openChoice` — une décision, zéro dé.
 * `groupOwner` et `actorId` ne sont JAMAIS des champs de déclaration : le socle les pose (`bandStep`) ;
 * `interactive` vit seulement au niveau RANGÉE, où `surfaceRow` le pose. Les étapes rendues portent la
 * marque `BuiltCascadeStep`.
 *
 * DEUX DIVERGENCES ASSUMÉES avec les trois ouvertures MONO :
 *  1. SIGNATURE — les trois portent `kind` et `meta` en paramètres POSITIONNELS (`(get, set, req,
 *     kind, meta?)`) ; la famille les met DANS la déclaration (`(get, set, spec)`). C'est le sens même
 *     de la porte : une seule chose à remplir, et un champ de plus s'ajoute au type sans toucher aux
 *     appelants — là où un 6ᵉ positionnel les réécrirait tous.
 *  2. SURFACE I — la CADENCE déférée route `openRoll` vers l'inline (aucune fenêtre) mais laisse à
 *     `openBand`/`openSequence` la leur : une bande est UNE entrée de règle mise en jeu face à N
 *     porteurs, et son bilan par rangée se lit — le pilote d'auto-cadence la DÉROULE (`combatAuto`)
 *     au lieu de l'effacer. La TENUE, elle, tranche pareil des deux côtés (#1479) : une bande
 *     qu'AUCUN siège humain ne tient se résout d'office. Le choix est ici, pas dans l'oubli d'un `if`.
 * ───────────────────────────────────────────────────────────────────────────────────────────────── */

/** Politique de garde de la porte, calque de `rollLine` : en DEV la violation THROW
 *  (elle se voit au premier passage), en PROD elle se journalise — l'appelant de la garde décide
 *  alors de la DÉGRADATION (fenêtre ouverte diminuée, rangée écartée), jamais du silence.
 *
 *  EXPORTÉ pour les fabriques qui montent PAR les mints sans être des mints (`nightBands` : elle
 *  regroupe des déclarations et appelle `bandStep`) et les dés sans fenêtre (`testSansFenetre.ts`) — elles refusent par le MÊME canal, jamais par un
 *  `console.warn` local qui ne casserait rien en DEV. */
export function refusePorte(msg: string): void {
  defautInterne(`[seam] ${msg}`);
}

/** Déclaration de LIGNE d'un porteur de bande : celle du monteur canonique, l'ACTEUR et la DIFFICULTÉ
 *  exceptés (fournis autour). L'omission est DISTRIBUTIVE : chaque régime de valeur de `RollLineDecl`
 *  garde son exclusivité (un `soutien` sans `valeur` reste inexprimable). */
export type BandLigne = RollLineDecl extends infer U ? (U extends unknown ? Omit<U, 'actor'> : never) : never;

/** Ligne qui NOMME ce qu'elle teste (`test`) : le jet dit sa Compétence ou sa Caractéristique (#4848). */
export type LigneNommee = BandLigne & { test: SujetDuJet };

/** Le nom d'un porteur MONDE, que rien d'autre ne porte faute de fiche : un navire, une armée, l'équipage (`CascadeStep.porteurDuMonde`). */
export type PorteurDuMonde = string;

/** LIGNE d'un porteur MONDE (`MonoSpec.monde`) : la valeur est POSÉE, il n'existe aucun acteur dont la
 *  dériver ; elle nomme son `test` (#4848). Sans acteur, la décomposition est exacte par construction (`engine/skills.ts`
 *  `testValueSplit`) : ni `valeurEtrangere` à déclarer, ni Soutien à fondre. */
export type LigneMonde = Omit<Extract<BandLigne, { valeur: number }>, 'valeurEtrangere' | 'soutien'> & { test: SujetDuJet };
