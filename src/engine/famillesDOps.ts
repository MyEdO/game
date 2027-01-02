/** Les familles d'ops, par ce qui les joue : le navire, le monde, l'intermède, le combat. Chaque op déclare la sienne à ses
 *  constantes (`data/schemas/grammaire/mecanique/constantes/`). */

import { CONSTANTES_DES_OPS, type NomDOpAvec } from '../data/schemas/grammaire/mecanique/constantes/constantesDesOps';
import type { FamilleDOp } from '../data/schemas/grammaire/mecanique/constantes/constanteDOp';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { ARG_TEMPLATE } from './indiceDeLInstance';

/** Les familles du NAVIRE. #5663 */
export const FAMILLES_DU_NAVIRE = ['navire', 'critiqueDeCoque'] as const satisfies readonly FamilleDOp[];
/** Les familles de l'INTERMÈDE, jouées sur chaque héros visé ou posées une fois par rangée source (`jouerLOpDIntermede`,
 *  `noyau/opsDIntermede.ts`). LDB 22 */
const FAMILLES_D_INTERMEDE_DES_HEROS = ['intermede', 'denouement', 'periodeDeLEntreprise', 'reparation'] as const satisfies readonly FamilleDOp[];
/** Les familles des héros visés que le noyau joue seul. */
export const FAMILLES_DES_HEROS_AU_NOYAU = ['intermede', 'denouement', 'periodeDeLEntreprise', 'heros', 'bete', 'entreprise', 'justice', 'contacts', 'ambitions', 'trajetDesHeros'] as const satisfies readonly FamilleDOp[];
/** Les familles jouées sur les héros que vise la liste qui les porte (`ContexteDuMonde.heros`, `noyau/opsDuMonde.ts`) : une liste
 *  jouée une fois par héros n'admet qu'elles (régime `opsDesHerosVises`). #5676 */
export const FAMILLES_DES_HEROS_VISES = [...FAMILLES_DES_HEROS_AU_NOYAU, 'reparation'] as const satisfies readonly FamilleDOp[];
/** Les familles jouées une fois pour le groupe : régime `opsDuGroupe`. #5676 */
export const FAMILLES_DU_GROUPE = ['groupe', 'tenue', 'lieux', 'activitesDuGroupe', 'trajetDuGroupe'] as const satisfies readonly FamilleDOp[];
/** Les familles du MONDE, inertes dans `applyOps`. #5650 */
export const FAMILLES_DU_MONDE = [...FAMILLES_DES_HEROS_VISES, ...FAMILLES_DU_GROUPE] as const satisfies readonly FamilleDOp[];
/** Les familles du WALKER DE COMBAT. */
export const FAMILLES_DU_WALKER_DE_COMBAT = ['walker', 'walkerSeul', 'conduite'] as const satisfies readonly FamilleDOp[];
/** Les familles À CROCHET, inertes dans `applyOps` et jouées par un seul site chacune : un Flow qui en porte une op ne passe jamais
 *  par `runPureFlowLines`. #5676 */
const FAMILLES_A_CROCHET = ['differee', 'zone', 'attaqueGratuite', 'marqueur', ...FAMILLES_DU_WALKER_DE_COMBAT, 'oups', 'poussee', 'teleportation', 'rebond'] as const satisfies readonly FamilleDOp[];

/** Les familles que le noyau joue à leur seul site, et qu'`applyOps` passe. */
export const FAMILLES_DU_NOYAU = [
  ...FAMILLES_DES_HEROS_AU_NOYAU, ...FAMILLES_DU_GROUPE, ...FAMILLES_DU_NAVIRE,
  'marqueur', 'walkerSeul', 'conduite', 'attaqueSubie', 'differee', 'attaqueGratuite', 'rebond',
] as const satisfies readonly FamilleDOp[];

/** Le nom d'une op des familles `F`. */
export type NomDOpDeFamille<F extends FamilleDOp> = NomDOpAvec<{ readonly famille: F }>;
/** Une op des familles `F`. */
export type OpDeFamille<F extends FamilleDOp> = Extract<GameOp, { op: NomDOpDeFamille<F> }>;
/** `op` nomme-t-il une op de l'une de ces familles ? */
export const estNomDOpDeFamille = <F extends FamilleDOp>(op: string, ...familles: readonly F[]): op is NomDOpDeFamille<F> =>
  (familles as readonly (FamilleDOp | undefined)[]).includes((CONSTANTES_DES_OPS as Readonly<Record<string, { famille?: FamilleDOp }>>)[op]?.famille);
/** `o` est-elle une op de l'une de ces familles ? */
export const estOpDeFamille = <F extends FamilleDOp>(o: { readonly op: string }, ...familles: readonly F[]): o is OpDeFamille<F> => estNomDOpDeFamille(o.op, ...familles);
/** Les noms des ops de ces familles. */
export const nomsDOpDeFamille = <F extends FamilleDOp>(...familles: readonly F[]): NomDOpDeFamille<F>[] =>
  Object.keys(CONSTANTES_DES_OPS).filter((op) => estNomDOpDeFamille(op, ...familles));

/** Les ops qu'`appliquerAuNavire` (`noyau/navireOps.ts`) résout sur le navire : celles de NAVIRE, la météo, et l'op `jauge` d'une
 *  jauge que tient un navire, celle d'un personnage étant jouée par `applyOps`. */
const estNomDOpABord = (op: string): boolean => op === 'jauge' || estNomDOpDeFamille(op, 'meteo', ...FAMILLES_DU_NAVIRE);
/** Une op qui se joue à bord : celles du navire, la jauge et la météo imposée. */
export type OpABord = OpDeFamille<(typeof FAMILLES_DU_NAVIRE)[number] | 'meteo'> | Extract<GameOp, { op: 'jauge' }>;
/** `o` se joue-t-elle à bord (`OpABord`) ? */
export const estOpABord = (o: GameOp): o is OpABord => estNomDOpABord(o.op) && !estOpDeJaugeDeCampagne(o);

/** Une op dont se lisent les listes imbriquées (`opsJoueesEnPlace`) : celle du moteur comme celle de l'auteur. */
export type OpParcourue = { readonly op: string; readonly jauge?: { readonly id: string }; readonly groupe?: unknown; readonly table?: { readonly id: string } | string; readonly entries?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly seuils?: readonly { readonly ops: readonly OpParcourue[] }[]; readonly ops?: readonly OpParcourue[] };

/** Les ops qu'une feuille de scène à `on: 'navire'` joue EN PLACE, chacune à son chemin depuis `ops` : les siennes, les
 *  rangées en ligne d'un `rollTable` et les ops d'un `delayed`, récursivement. Lue par `appliquerAuNavire`
 *  (`noyau/navireOps.ts`), qui déplie et programme, et par la feuille de scène de la grammaire
 *  (`data/schemas/grammaire/mecanique/`), qui refuse une op de navire hors de `on: 'navire'`. #5663 */
export function opsJoueesEnPlace(ops: readonly OpParcourue[], chemin: readonly (string | number)[] = []): { o: OpParcourue; chemin: (string | number)[] }[] {
  return ops.flatMap((o, i) => {
    const ici = [...chemin, i];
    const imbriquees = o.op === 'rollTable' ? (o.entries ?? []).flatMap((r, j) => opsJoueesEnPlace(r.ops, [...ici, 'entries', j, 'ops']))
      : o.op === 'delayed' ? opsJoueesEnPlace(o.ops ?? [], [...ici, 'ops'])
        : [];
    return [{ o, chemin: ici }, ...imbriquees];
  });
}

/** Une table à rangées en ligne qui joue en place une op résolue À BORD (`estNomDOpABord`, `opsJoueesEnPlace`) : `appliquerAuNavire`
 *  (`noyau/navireOps.ts`) la tire à la portée du navire, où ses ops se résolvent et où le `delayed` de ses rangées se
 *  programme ; `applyOps` laisserait les unes et l'autre inertes. MDG 79 l.85, l.176 ; #5663 #5676 */
export const estTableDuNavire = <O extends OpParcourue>(o: O): o is O & { op: 'rollTable' } =>
  o.op === 'rollTable' && o.entries !== undefined && opsJoueesEnPlace([o]).some(({ o: jouee }) => estNomDOpABord(jouee.op));

/** Le chemin de chaque `delayed` d'une rangée en ligne qu'aucun exécuteur ne programme : seul `appliquerAuNavire` en
 *  programme un, dans une table du navire (`estTableDuNavire`) que déplie une feuille `on: 'navire'` (`auNavire`). #5676 */
export function differeesDeRangeeInertes(ops: readonly OpParcourue[], auNavire: boolean, chemin: readonly (string | number)[] = []): (string | number)[][] {
  return ops.flatMap((o, i) => {
    if (o.op === 'delayed') return differeesDeRangeeInertes(o.ops ?? [], auNavire, [...chemin, i, 'ops']);
    if (o.op !== 'rollTable') return [];
    const depliee = auNavire && estTableDuNavire(o);
    return (o.entries ?? []).flatMap((r, j) => {
      const rangee = [...chemin, i, 'entries', j, 'ops'];
      return [
        ...r.ops.flatMap((x, k) => (x.op === 'delayed' && !depliee ? [[...rangee, k]] : [])),
        ...differeesDeRangeeInertes(r.ops, depliee, rangee),
      ];
    });
  });
}

/** Une op d'intermède, `activitesDuGroupe` comprise, qui dépense le budget du groupe à chaque jeu. LDB 22 */
export type OpDIntermede = OpDeFamille<(typeof FAMILLES_D_INTERMEDE_DES_HEROS)[number] | 'activitesDuGroupe'>;
/** `o` se joue-t-elle sur l'état de l'intermède en cours ? */
export const estOpDIntermede = (o: GameOp): o is OpDIntermede => estOpDeFamille(o, 'activitesDuGroupe', ...FAMILLES_D_INTERMEDE_DES_HEROS);
/** Une op du TRAJET en cours (`GESTES_DU_TRAJET`, `noyau/opsDuTrajet.ts`), jouée sans référent. */
export type OpDuTrajet = OpDeFamille<'trajetDesHeros' | 'trajetDuGroupe'>;
/** `o` est-elle une op du trajet en cours ? */
export const estOpDuTrajet = (o: GameOp): o is OpDuTrajet => estOpDeFamille(o, 'trajetDesHeros', 'trajetDuGroupe');
/** L'op du DÉPLACEMENT vers une destination nommée : jouée sur la position de la compagnie du groupe (`noyau/lieuFlow.ts`). #5474 */
export type OpDeDeplacement = Extract<GameOp, { op: 'deplacerCompagnie' }> & { vers: object | null };
/** `o` déplace-t-elle la compagnie vers une destination déjà nommée ? */
export const estOpDeDeplacement = (o: GameOp): o is OpDeDeplacement => o.op === 'deplacerCompagnie' && o.vers !== ARG_TEMPLATE;
/** Op de la BOURSE DU GROUPE (`money` à `groupe`) : résolue une fois par la feuille de scène qui la porte
 *  (Effet `ops`, `noyau/effets/`), inerte dans `applyOps`. */
export const estOpDeLaBourseDuGroupe = (o: GameOp): o is Extract<GameOp, { op: 'money' }> => o.op === 'money' && o.groupe !== undefined;
/** L'op de la JAUGE DE CAMPAGNE, `jauge` à `groupe` : celle que tient une compagnie (`noyau/jaugesDeCampagne.ts`) ; inerte dans `applyOps`. */
export const estOpDeJaugeDeCampagne = (o: GameOp): o is Extract<GameOp, { op: 'jauge'; groupe: true }> => o.op === 'jauge' && 'groupe' in o && o.groupe !== undefined;
/** `o` se joue-t-elle sur chaque héros visé ? */
export const seJoueSurLesHerosVises = (o: GameOp): boolean => estOpDeFamille(o, ...FAMILLES_DES_HEROS_VISES);
/** `o` est-elle une op du MONDE, de la bourse ou de la jauge du groupe ? */
export const estOpDuMonde = (o: GameOp): boolean => estOpDeFamille(o, ...FAMILLES_DU_MONDE) || estOpDeLaBourseDuGroupe(o) || estOpDeJaugeDeCampagne(o);
/** `o` forge-t-elle un objet ou une arme d'uid neuf (`OpsCtx.idNeuf`), ou en détache-t-elle un de son lot ? #5101 */
export const estOpQuiForge = (o: { readonly op?: unknown }): boolean =>
  typeof o.op === 'string' && 'forge' in ((CONSTANTES_DES_OPS as Readonly<Record<string, object>>)[o.op] ?? {});
/** `op` nomme-t-il une op À CROCHET (`FAMILLES_A_CROCHET`) ? */
export const estNomDOpACrochet = (op: string): boolean => estNomDOpDeFamille(op, ...FAMILLES_A_CROCHET);
