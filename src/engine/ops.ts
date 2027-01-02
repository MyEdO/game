/**
 * L'exécution des ops, le vocabulaire d'effets partagé par toute la mécanique (Sorts, Traits, Talents, États, tables) :
 * chaque op a son joueur, rangé par famille sous `ops/`, et `applyOps` joue une liste sur un Combatant.
 */
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { type ApplicationDOps, type JoueurDOp, type OpDe, ouvrirLApplication } from './ops/application';
import { OPS_DE_BLESSURES } from './ops/blessures';
import { OPS_DES_ETATS } from './ops/etats';
import { OPS_DE_L_ESPRIT } from './ops/esprit';
import { OPS_DES_MALADIES } from './ops/maladies';
import { OPS_DE_LA_FICHE } from './ops/fiche';
import { OPS_DES_TESTS } from './ops/jets';
import { OPS_DES_OBJETS } from './ops/objets';
import { OPS_DE_LA_DUREE } from './ops/durees';
import { OPS_DE_LA_SCENE } from './ops/monde';
import type { Combatant } from './types';
import { type OpsCtx, attribuerLesEffetsPoses } from './ops/contexte';
import type { Applique } from './faits';
import { FAMILLES_DU_NOYAU, nomsDOpDeFamille, type NomDOpDeFamille } from './famillesDOps';
import type { FamilleDOp } from '../data/schemas/grammaire/mecanique/constantes/constanteDOp';
import { opSansObjet } from './ops/sansObjet';
import { lierLaRetenue } from './items/retenue';
import { reconcilierLesBlessures, syncDerivedConditions } from './conditions';

/** Les familles sans joueur ici : le noyau joue leurs ops, ou leur collecteur les lit. */
const FAMILLES_SANS_JOUEUR = [...FAMILLES_DU_NOYAU, 'lue'] as const satisfies readonly FamilleDOp[];
type OpJouee = Exclude<GameOp['op'], NomDOpDeFamille<(typeof FAMILLES_SANS_JOUEUR)[number]>>;
const SANS_JOUEUR: ReadonlySet<string> = new Set(nomsDOpDeFamille(...FAMILLES_SANS_JOUEUR));
const aSonJoueur = (o: GameOp): o is OpDe<OpJouee> => !SANS_JOUEUR.has(o.op);

/** Le joueur de chaque op que le moteur joue. */
export const JOUEURS: { readonly [K in OpJouee]: JoueurDOp<K> } = {
  ...OPS_DE_BLESSURES,
  ...OPS_DES_ETATS,
  ...OPS_DE_L_ESPRIT,
  ...OPS_DES_MALADIES,
  ...OPS_DE_LA_FICHE,
  ...OPS_DES_TESTS,
  ...OPS_DES_OBJETS,
  ...OPS_DE_LA_DUREE,
  ...OPS_DE_LA_SCENE,
};
const jouerLOp = <K extends OpJouee>(op: K, o: OpDe<K>, a: ApplicationDOps, rang: number) => JOUEURS[op](o, a, rang);

/**
 * Exécute une liste d'ops sur `target`, sans dé ou aux dés tombés à la porte (`ctx.des`, #7587). Renvoie les lignes de journal et les faits appliqués (#4574) : une op posée
 * sur la cible rend un fait `effet` qui porte l'op APPLIQUÉE (`OpAppliquee`) et sa durée.
 */
export function applyOps(target: Combatant, opsRecues: GameOp[], ctx: OpsCtx): Applique {
  const a = ouvrirLApplication(target, opsRecues, ctx, applyOps);
  const { cat, sortie, preEffects } = a;
  for (const [rang, o] of a.ops.entries()) {
    if (o.op !== 'giveTrapping') a.lot = [];
    if (opSansObjet(target, o, { ...ctx, objet: a.uidsEnJeu() }) || !aSonJoueur(o)) continue;
    if (jouerLOp(o.op, o, a, rang) === 'finDuLot') break;
  }
  if (preEffects) attribuerLesEffetsPoses(target, preEffects, ctx);
  if (ctx.causeDeRetenue) lierLaRetenue(target, preEffects!, ctx.causeDeRetenue, cat);
  // Toute op qui bouge un fait SOURCE d'État dérivé passe par ici (`aggravateSymptom`/`attenuateSymptom`/
  // `grantSymptom`/`contractDisease`/`suppressSymptom`…) : la réconciliation clôt l'application, une fois,
  // au lieu d'être recopiée sur chaque case. IDEMPOTENTE — les descentes imbriquées n'écrivent rien de plus.
  a.absorber(syncDerivedConditions(target, cat, ctx.now));
  reconcilierLesBlessures(target, sortie, cat);
  return sortie;
}
