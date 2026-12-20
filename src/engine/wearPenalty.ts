/**
 * Pénalités de port d'armure : celles de chaque pièce ÉQUIPÉE (`penalitesDePort`) et celles de son type d'armure
 * (`weaponGroups`), modulées par l'artisanat de la pièce (capacité `penalitesDePort` de ses Atouts et Défauts) ; un
 * pourcentage se lit en DR sous un cœur à l'échelle des DR. LDB 63 l.12, l.92 ; LDB 60 l.22, l.58 ; CRB 087 l.15, l.79,
 * l.85 ; CRB 084 l.27, l.51 ; CRB 116 l.19
 */
import { Combatant } from './types';
import type { OpPassive, PassiveMod } from './ops';
import type { CodexTarget } from './ruleRefs';
import { resolveQualities, qualitySocMods } from './qualities/dispatch';
import type { GabaritDObjet } from './items';
import { POLITIQUES_DU_COEUR, drDuPourcentage } from './politiqueDuCoeur';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

type PorteurDePieces = { items?: readonly GabaritDObjet[] };

type PenaliteDePort = NonNullable<GabaritDObjet['penalitesDePort']>[number];
/** Une pénalité de port en vigueur : sa Compétence, son montant (≤ 0) dans son unité, la pièce qui la nomme. */
export interface PenaliteEnVigueur { competence: PenaliteDePort['competence']; value: number; unite: 'pourcent' | 'dr'; label: string; src?: CodexTarget }

/** Les réductions d'abord, le doublement ensuite. LDB 60 l.22, l.58 ; CRB 084 l.27, l.51 */
const ORDRE_DES_MODULATIONS = ['reduitesDUnNiveau', 'doublees'] as const;

/** LDB 60 l.22, l.58 ; CRB 084 l.27, l.51 */
function sousLArtisanat(value: number, unite: PenaliteEnVigueur['unite'], modulations: readonly (typeof ORDRE_DES_MODULATIONS)[number][]): number {
  let v = value;
  for (const m of ORDRE_DES_MODULATIONS) for (const _ of modulations.filter((x) => x === m)) v = m === 'doublees' ? v * 2 : Math.min(0, v + (unite === 'dr' ? 1 : 10));
  return v;
}

/** Les pénalités du type d'armure de `piece` (`weaponGroups`), sauf pour une armure d'une pièce, qui dit les siennes
 *  entières. LDB 63 l.92, l.102-103 ; CRB 087 l.85, l.94-95 */
function penalitesDuType(piece: GabaritDObjet, cat: Catalogue): readonly PenaliteDePort[] {
  if (piece.trappingId && entreeDe('trappings', piece.trappingId, cat)?.remplace) return [];
  return (piece.subType && entreeDe('weaponGroups', piece.subType, cat)?.penalitesDePort) || [];
}

/** Les pénalités de port en vigueur des armures ÉQUIPÉES de `c`, sous le cœur de `cat` : celles de chaque pièce et celles
 *  de son type, modulées par l'artisanat de la pièce. SOURCE UNIQUE : le collecteur passif et l'affichage des pièces.
 *  LDB 63 l.12, l.92 ; CRB 087 l.15, l.85 ; CRB 116 l.19 */
export function penalitesEnVigueur(c: PorteurDePieces, cat: Catalogue = catalogueDuProcessus()): PenaliteEnVigueur[] {
  const enDR = POLITIQUES_DU_COEUR[coeurDeLaPartie(cat)].echelle === 'dr';
  const typesComptes = new Set<string>();
  const out: PenaliteEnVigueur[] = [];
  for (const piece of c.items ?? []) {
    if (!piece.equipped || piece.kind !== 'armor') continue;
    const modulations = resolveQualities(piece, cat).flatMap((r) => (r.caps?.penalitesDePort ? [r.caps.penalitesDePort] : []));
    const comptees = [...(piece.penalitesDePort ?? []), ...penalitesDuType(piece, cat)].filter((p) => {
      if (!p.parType) return true;
      const cle = `${piece.subType}|${p.competence.id}`;
      if (typesComptes.has(cle)) return false;
      typesComptes.add(cle);
      return true;
    });
    for (const p of comptees) {
      const unite = p.dr !== undefined || enDR ? 'dr' : 'pourcent';
      const brut = p.dr ?? (enDR ? drDuPourcentage(p.valeur!) : p.valeur!);
      const value = sousLArtisanat(brut, unite, modulations);
      // La pièce portée nomme la ligne du jet ; une pièce sans fiche se nomme par son libellé.
      if (value) out.push({ competence: p.competence, value, unite, label: piece.label, ...(piece.trappingId ? { src: { category: 'trappings', id: piece.trappingId } } : {}) });
    }
  }
  return out;
}

/** Pénalités de port → modificateurs passifs (kind `intrinseque`) pour le collecteur unifié : `skillMod` en pourcentage,
 *  `testMod` en DR, chacun attribué à la pièce qui le porte. */
export function qualityWearMods(c: PorteurDePieces, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return penalitesEnVigueur(c, cat).map((e) => {
    const op: OpPassive = e.unite === 'dr' ? { op: 'testMod', amount: e.value, unite: 'dr', skills: [e.competence] } : { op: 'skillMod', skill: e.competence, mod: e.value };
    return { op, kind: 'intrinseque', label: e.label, ...(e.src ? { src: e.src } : {}) };
  });
}

/** Modificateurs de Sociabilité (≤ 0) des objets ÉQUIPÉS de `c` (objet Laid), UN PAR QUALITÉ émettrice, dans l'unité de
 *  son passif : le `src` porte la qualité, que nomme le détail du jet. LDB 60 l.54 ; CRB 084 l.47 */
export function wornSocialMods(c: Combatant, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const out: PassiveMod[] = [];
  for (const piece of c.items ?? []) {
    if (!piece.equipped) continue;
    for (const q of qualitySocMods(piece, cat)) out.push({ op: { op: 'testMod', amount: q.amount, characteristic: 'sociabilite', ...(q.unite ? { unite: q.unite } : {}) }, kind: 'intrinseque', src: { category: 'qualities', id: q.id } });
  }
  return out;
}
