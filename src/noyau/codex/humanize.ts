/**
 * REGISTRE JOUEUR — traduit les structures de LOGIQUE authorée (`Flow`/`Condition`/`GameOp`/`Formula`)
 * en phrases FRANÇAISES NATURELLES lisibles par un joueur qui ne connaît PAS le moteur. Pendant JOUEUR du
 * registre d'ATELIER (`flowSummary`/`condSummary`/`opSummary`, éditeur) : là où l'atelier crache la forme
 * technique (« si … → … », « NON( … ) », ids bruts), ce module rend « Les ennemis touchés s'embrasent,
 * sauf les lanceurs du Domaine du Feu ».
 *
 * Le vocabulaire est FINI : la phrase d'une op vit à sa clé `codex.op.<op>`, celle d'une condition à `codex.c.<genre>` et
 * `codex.c.<genre>.non`, tant que leurs champs en remplissent les trous ; les autres se rédigent dans une table totale
 * (`mots/ops/`) et un switch exhaustif (`mots/conditions.ts`), comme chaque nœud (`mots/flux.ts`) ; un genre neuf sans phrase ne compile pas. Les
 * références lisent leurs libellés sous le catalogue reçu, via `refLabel` ou le lecteur du domaine. Les vocabulaires fermés gardent
 * leurs libellés déclarés (`CHAR_LABELS`, `libelleDeValeur`).
 */
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpAppliquee, OpLevable } from '../../engine/faits';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { MOTS_DES_BLESSURES } from './mots/ops/blessures';
import { MOTS_DE_LA_SCENE } from './mots/ops/scene';
import { MOTS_DES_ETATS } from './mots/ops/etats';
import { MOTS_DE_L_ESPRIT } from './mots/ops/esprit';
import { MOTS_DE_LA_FICHE } from './mots/ops/fiche';
import { MOTS_DES_OBJETS } from './mots/ops/objets';
import { MOTS_DES_MALADIES } from './mots/ops/maladies';
import { MOTS_DES_TESTS } from './mots/ops/tests';
import { MOTS_DE_LA_DUREE } from './mots/ops/durees';
import { MOTS_DES_PASSIFS } from './mots/ops/passifs';
import { MOTS_DU_MONDE } from './mots/ops/monde';
import { MOTS_DU_COMBAT } from './mots/ops/combat';
import { MOTS_DE_L_INTERMEDE } from './mots/ops/intermede';
import { MOTS_DE_L_ENTREPRISE } from './mots/ops/entreprise';
import { MOTS_DU_VOYAGE } from './mots/ops/voyage';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type DitEnClair, t } from '../../i18n';
import { traitLisible } from '../../engine/traits/dispatch';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { effetDesigne, quoiDuTourPerdu } from './mots/noms';
import { assertNever } from './mots/nombres';

/** Une op d'un genre, telle que l'auteur l'écrit ou telle que le moteur l'a appliquée. */
export type OpDite<K extends GameOp['op']> = Extract<GameOp | OpAppliquee, { op: K }>;
/** Les ops que leur texte `codex.op.<op>` dit seul. */
type OpEnClair = DitEnClair<{ [K in GameOp['op']]: OpDite<K> }, 'op', 'codex.op.'>;
/** La phrase de chaque autre op. */
export type MotsDesOps = { readonly [K in Exclude<GameOp['op'], OpEnClair>]: (o: OpDite<K>, cat: Catalogue) => string };

const MOTS_DES_OPS: MotsDesOps = {
  ...MOTS_DES_BLESSURES,
  ...MOTS_DE_LA_SCENE,
  ...MOTS_DES_ETATS,
  ...MOTS_DE_L_ESPRIT,
  ...MOTS_DE_LA_FICHE,
  ...MOTS_DES_OBJETS,
  ...MOTS_DES_MALADIES,
  ...MOTS_DES_TESTS,
  ...MOTS_DE_LA_DUREE,
  ...MOTS_DES_PASSIFS,
  ...MOTS_DU_MONDE,
  ...MOTS_DU_COMBAT,
  ...MOTS_DE_L_INTERMEDE,
  ...MOTS_DE_L_ENTREPRISE,
  ...MOTS_DU_VOYAGE,
};
const estRedigee = (o: GameOp | OpAppliquee): o is OpDite<keyof MotsDesOps> => o.op in MOTS_DES_OPS;
const motsRediges = <K extends keyof MotsDesOps>(op: K, o: OpDite<K>, cat: Catalogue): string => MOTS_DES_OPS[op](o, cat);

/** Rendu joueur d'une opération : sa phrase rédigée, sinon le texte de sa clé, ses trous remplis par les champs de l'op. */
export function humanizeOp(o: GameOp | OpAppliquee, cat: Catalogue = catalogueDuProcessus()): string {
  return estRedigee(o) ? motsRediges(o.op, o, cat) : t(`codex.op.${o.op}`, o);
}

/** La levée de l'effet que l'op `o` a posé : un Trait accordé retiré, un effet durable levé, une Maladresse ignorée
 *  consommée, une commission livrée. */
export function humanizeLevee(o: OpLevable, cat: Catalogue = catalogueDuProcessus()): string {
  switch (o.op) {
    case 'grantTrait': return t('codex.op.retraitDeTrait', { trait: traitLisible(o.trait, undefined, cat) });
    case 'effetDurable': return o.objet ? t('codex.op.retraitDEffetDurable.objet', { effet: libelleDeValeur(effetDurableSchema, o.effet), objet: refLabel('trappings', o.objet, undefined, cat) }) : t('codex.op.retraitDEffetDurable', { effet: effetDesigne(o, cat) });
    case 'maladresseIgnoree': return t('codex.op.retraitDeMaladresseIgnoree');
    case 'premierCoupAmorti': return t('codex.op.retraitDePremierCoupAmorti');
    case 'reportDesBlessures': return t('codex.op.blessuresRendues');
    case 'loseTurn': return t('codex.op.tourRendu', { quoi: quoiDuTourPerdu(o) });
    case 'commission': return t('codex.op.retraitDeCommission');
  }
  return assertNever(o);
}
