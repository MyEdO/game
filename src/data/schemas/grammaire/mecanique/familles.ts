import { z } from 'zod';
import { estObjet } from '../../../../lib/objet.mjs';
import { OBJETS_DU_PROJET } from '../valeurs/objets';
import { restreindreSousPortee } from '../collection-cle';
import type { Formula } from '../../../../engine/ops/formules';
import type { genreDArmeSchema } from '../valeurs/enums';
import type { FormuleAuPeche } from '../valeurs/formules';
import type { FamilleMecanique } from './fabrique';
import { FAMILLES } from './fabrique';
import { CIBLES_DU_SORT, JETEUR_DU_TEST, DUREE_DE_LA_SOURCE, PAR_ADVERSAIRE_ENGAGE, REPETITIONS } from './regimes';
import type { Regimes } from './regimes';
import type {
  ChargesHorsDesPassifs,
  ChargePassiveDesBlessures,
  ModDeMouvementPassif,
  InversionPassive,
  SuspensionDeTalentsPassive,
  AQuantiteFigee,
  EffetDeclencheAuPeche,
} from './typesDesOps';

/** Les familles construites, en lecture seule — racines de la garde du masquage (`parse-de-mesure.test.ts`). @internal */
export function famillesConstruites(): readonly FamilleMecanique[] {
  return [...FAMILLES.values()];
}
/** Le Flow d'une op que joue le walker de combat, sur les cibles du Sort qui offre un geste comprises (`viseLesCiblesDuSort`), au Test
 *  jeté par son auteur aussi, à chacun de ceux que nomme `pourChaque`, répété (`repeter`), et la zone qui porte sa durée (`crochetDeZone`). LDB 49 l.43 ; LDB 43 l.289 ; HEPG 47 l.87 ; PDT 73 l.21 */
export const REGIMES_DU_WALKER = { zones: 'admis', opsDuWalkerDeCombat: 'admis', poussees: 'admis', [CIBLES_DU_SORT]: 'admis', [JETEUR_DU_TEST]: 'admis', [PAR_ADVERSAIRE_ENGAGE]: 'admis', [REPETITIONS]: 'admis' } as const satisfies Regimes;

type ContexteDEffetDArme = { genre?: z.output<typeof genreDArmeSchema>; refus?: string };

/** Les références locales d'un effet d'arme exigent un événement qui reçoit l'arme du coup. */
export function effetsDArmeDe<E extends z.ZodType>(effet: E, contexte: (porteur: unknown) => ContexteDEffetDArme = () => ({})): z.ZodArray<E> {
  return restreindreSousPortee(z.array(effet), OBJETS_DU_PROJET, (branche, site) => {
    const { genre, refus } = contexte(branche.parent?.valeur);
    if (refus) return refus;
    const rang = site.chemin[branche.chemin.length];
    const effet = Array.isArray(branche.valeur) && typeof rang === 'number' ? branche.valeur[rang] : undefined;
    if (!estObjet(effet)) return;
    if (effet.trigger !== 'onHit' && effet.trigger !== 'onCrit' && effet.trigger !== 'onAttackResolved' && effet.trigger !== 'onAttaquePerdue')
      return 'Ce déclencheur ne reçoit pas l’arme du coup et ne peut pas résoudre une référence de campagne à la touche.';
    if (genre && typeof effet.attackType === 'string' && effet.attackType !== genre)
      return 'Le type d’attaque demandé par cet effet est incompatible avec son arme.';
  });
}

/** Liste passive d'un porteur, lue par un collecteur de passifs (`passiveMods`, `weaponPassiveOps`, `navalPassiveOps`,
 *  passifs de maladie) : le marquage `auTotal` d'un `attrMod` de Blessures ne vit que sur le canal exécuté (`applyOps`,
 *  #3060), il est donc refusé ici. */
export type FormePassive<O> = O extends ChargesHorsDesPassifs ? never : O extends { op: 'attrMod'; attr: 'wounds' } ? ChargePassiveDesBlessures : O extends { op: 'moveMod' } ? ModDeMouvementPassif : O extends { op: 'grantReverseToken' } ? InversionPassive : O extends { op: 'suppressTalents' } ? SuspensionDeTalentsPassive : AQuantiteFigee<O>;

/** Ce qu'une op passive ne peut tenir faute d'un effet qui le garde : toute révélation autre que celle d'un rayon (ISS 12 l.41 ; EDOC 104 l.153 ; VDM 45 l.118),
 *  la hauteur d'un lanceur, le Test étendu d'un geste et son compte par Round (VDM 39 l.150), une attaque gratuite qui n'est pas
 *  « proposée » (`sourcesDesGratuitesDArme`, `noyau/refusDuTour.ts`, #5676). */
export function refuserCeQuUnPassifNeGardePas(ops: readonly { op: string; quoi?: unknown; comme?: unknown; cumul?: unknown; cout?: unknown; when?: unknown }[], ctx: z.RefinementCtx): void {
  ops.forEach((o, i) => {
    if (o.op === 'reveler' && o.quoi !== 'presences' && o.quoi !== 'objets' && o.quoi !== 'passages') ctx.addIssue({ code: 'custom', path: [i, 'quoi'], message: 'reveler : en passif, `presences`, `objets` ou `passages` seulement.' });
    if (o.op === 'altitude' && o.comme !== undefined) ctx.addIssue({ code: 'custom', path: [i, 'comme'], message: 'altitude : en passif, une hauteur « m » ; « comme » se lit à la pose.' });
    if (o.op === 'gesteOffert' && (o.cumul !== undefined || o.cout === 'gratuit')) ctx.addIssue({ code: 'custom', path: [i, 'cout'], message: 'gesteOffert : en passif, une Action ou un Mouvement, sans Test étendu, que garde un effet posé.' });
    if (o.op === 'grantFreeAttack' && o.when !== 'available') ctx.addIssue({ code: 'custom', path: [i, 'when'], message: 'grantFreeAttack : en passif, l’attaque gratuite ne se joue que « proposée ».' });
  });
}

/** Un champ `T` de payload au régime `formule: 'peche'` : une `Formula` (facultative ou non), à l'identique, devient `FormuleAuPeche`, comme
 *  `feuilleAuPeche` la substitue au schéma. */
type FeuilleAuPeche<T> = (<X>() => X extends Exclude<T, undefined> ? 1 : 2) extends (<X>() => X extends Formula ? 1 : 2)
  ? FormuleAuPeche | Extract<T, undefined>
  : T;

/** Une op `O` au régime `formule: 'peche'` : chacun de ses champs de premier niveau passe par `FeuilleAuPeche`, les effets
 *  d'`effetsDeclenches` par `EffetDeclencheAuPeche`. */
export type AuPeche<O> = O extends { op: 'effetsDeclenches' } ? Omit<O, 'effects'> & { effects: EffetDeclencheAuPeche[] }
  : O extends unknown ? { [K in keyof O]: FeuilleAuPeche<O[K]> } : never;

/** Les régimes d'une rangée de contrecoup : le dénouement joue l'invocation, la poussée et la zone (`finishMiscast`,
 *  `noyau/combat/contrecoupDuSort.ts`), et la cible y choisit son Trait psychologique. CRB 070 l.192, l.202 ; TOS 27 l.46 ; LDB 40 l.80 */
export const REGIMES_DU_CONTRECOUP = { 'grantPsychTrait.auChoix': 'admis', opsDuWalkerDeCombat: 'admis', poussees: 'admis', zones: 'admis', 'grantPsychTrait.envers': 'admis', [DUREE_DE_LA_SOURCE]: 'admis' } as const satisfies Regimes;
