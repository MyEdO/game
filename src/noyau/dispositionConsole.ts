/**
 * LES EMPLACEMENTS RAPIDES DU PORTEUR (spec HUD `docs/plans/2026-08-16-spec-hud-combat.md` zone 6 : « la barre est
 * ENTIÈREMENT ÉDITABLE […] la déduction ne fait que PRÉ-REMPLIR », zone 8 : « la touche suit la CASE »).
 *
 * UNE ENTRÉE = (`actionId` du registre `src/data/actions.json`, `cle` de la case) : sans la clé, « Boule de feu » et
 * « Lumière » seraient la MÊME entrée (toutes deux `incantation`). C'est une identité de MODÈLE : jamais un uid
 * d'INSTANCE, jamais un libellé. L'`actionId` est typé par les ids du registre (`ActionId`) : un id hors registre ne
 * compile pas, et une save qui en porterait un autre est d'un autre `FORMAT_SAVE`, refusée au chargement (#2404).
 */
import { isConsumable } from '../engine/consumables';
import { modeleSu } from '../engine/items/connaissance';
import { parcheminsSus } from '../engine/lecture';
import type { TrappingResolver } from '../data/schemas/trappings.types';
import type { Combatant, DispositionConsole, EntreeBarre, RangRapide } from '../engine/types';

/** Les rangs des emplacements rapides, dans leur ordre (variante B de #3935, 2026-11-15). */
export const RANGS_RAPIDES: readonly RangRapide[] = [0, 1, 2, 3, 4, 5];

const BARRE_VIERGE: DispositionConsole = { rangs: {}, connues: [] };

/** L'IDENTITÉ d'une entrée, en une clé comparable : c'est elle qui distingue deux cases de la MÊME
 *  action (deux sorts, deux objets). */
export function cleEntree(e: EntreeBarre): string {
  return `${e.actionId} ${e.cle}`;
}

/** Pose `entree` au rang `rang` du porteur, ou vide la case (`null`), que la déduction ne reprend pas : rend un porteur
 *  NEUF. Une entrée déjà posée à un autre rang ÉCHANGE sa case avec celle qu'elle prend. */
export function poserDansBarre(c: Combatant, rang: RangRapide, entree: EntreeBarre | null): Combatant {
  const { rangs, connues } = c.barre ?? BARRE_VIERGE;
  const cle = entree && cleEntree(entree);
  const quitte = RANGS_RAPIDES.find((r) => r !== rang && rangs[r] && cleEntree(rangs[r]) === cle);
  return {
    ...c,
    barre: {
      rangs: { ...rangs, ...(quitte === undefined ? {} : { [quitte]: rangs[rang] ?? null }), [rang]: entree },
      connues: cle === null || connues.includes(cle) ? connues : [...connues, cle],
    },
  };
}

/** Les préfixes de clé d'un sort, d'un modèle d'objet, d'un modèle de parchemin, d'une Compétence, d'une attaque de
 *  trait et d'une manœuvre sur soi (`EntreeBarre.cle`). */
export const CLE_DE_SORT = 'sort-';
export const CLE_D_OBJET = 'q-objet-';
export const CLE_DE_PARCHEMIN = 'q-parchemin-';
export const CLE_DE_COMPETENCE = 'avantage-';
export const CLE_D_ATTAQUE = 'attaque-';
export const CLE_DE_MANOEUVRE = 'soi-';
/** La case de « Sur la défensive » : l'id de son action (`actions.json`), quelle que soit la Compétence. */
export const CLE_DE_LA_GARDE = 'defensive';

/** Le modèle d'un parchemin : son objet du catalogue et le Sort qu'il porte, en une clé (`modeleDeParchemin`) et de la
 *  clé (`parcheminDuModele`). */
export const modeleDeParchemin = (trappingId: string, sort: string): string => `${trappingId}/${sort}`;
export function parcheminDuModele(modele: string): { trappingId: string; sort: string } {
  const [trappingId, sort] = modele.split('/');
  return { trappingId, sort };
}

/** Ce que le porteur POSSÈDE de quoi garnir ses emplacements rapides, dans l'ordre : ses sorts (`Combatant.spells`),
 *  puis un modèle de consommable par objet du catalogue que le groupe y reconnaît (`modeleSu`), puis un modèle de parchemin,
 *  dans l'ordre de ses `items`. */
export function entreesPossedees(c: Combatant, resolveTrapping: TrappingResolver): EntreeBarre[] {
  const sorts = (c.spells ?? []).map((id): EntreeBarre => ({ actionId: 'incantation', cle: `${CLE_DE_SORT}${id}` }));
  const modeles = [...new Set((c.items ?? []).filter((item) => isConsumable(item, resolveTrapping)).flatMap((i) => modeleSu(i) ?? []))];
  const parchemins = [...new Set(parcheminsSus(c, resolveTrapping).flatMap(({ item, sort }) => (item.trappingId ? [modeleDeParchemin(item.trappingId, sort)] : [])))];
  return [
    ...sorts,
    ...modeles.map((id): EntreeBarre => ({ actionId: 'usage-objet', cle: `${CLE_D_OBJET}${id}` })),
    ...parchemins.map((modele): EntreeBarre => ({ actionId: 'lecture-de-parchemin', cle: `${CLE_DE_PARCHEMIN}${modele}` })),
  ];
}

/** MATÉRIALISE la barre (fiche `user-arbitrage-barre-materialisee-et-sans-pages`) : chaque entrée possédée jamais posée
 *  (`DispositionConsole.connues`) s'écrit au premier rang LIBRE (absent), par `poserDansBarre` ;
 *  une case posée ou vidée (`null`) n'est jamais réécrite, et sans rang libre, rien ne s'écrit. Rend le porteur tel
 *  quel quand rien ne s'écrit. */
export function materialiserLaBarre(c: Combatant, resolveTrapping: TrappingResolver): Combatant {
  let porteur = c;
  for (const e of entreesPossedees(c, resolveTrapping)) {
    const { rangs, connues } = porteur.barre ?? BARRE_VIERGE;
    if (connues.includes(cleEntree(e))) continue;
    const libre = RANGS_RAPIDES.find((r) => rangs[r] === undefined);
    if (libre === undefined) break;
    porteur = poserDansBarre(porteur, libre, e);
  }
  return porteur;
}
