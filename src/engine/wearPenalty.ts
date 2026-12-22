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
import { isWearable, visiereEstOuverte, type GabaritDObjet } from './items';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import { possessionASaTaille } from './size';
import { isHeld } from './weaponLoad';
import { POLITIQUES_DU_COEUR, drDuPourcentage } from './politiqueDuCoeur';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

type PorteurDePieces = { items?: readonly GabaritDObjet[] };
type CompetenceVisee = NonNullable<Extract<OpPassive, { op: 'testMod' }>['skills']>[number];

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

/** Les pénalités propres à `piece` : visière ouverte, celles que sa capacité `visiere` nomme remplacent les siennes pour les
 *  mêmes Compétences. LDB 63 l.12 ; CRB 087 l.15 ; ADE3 25 l.34 */
function penalitesDeLaPiece(piece: GabaritDObjet, cat: Catalogue): readonly PenaliteDePort[] {
  const propres = piece.penalitesDePort ?? [];
  const ouvertes = visiereEstOuverte(piece, cat) ? resolveQualities(piece, cat).flatMap((r) => r.caps?.visiere?.penalitesDePort ?? []) : [];
  return [...propres.filter((p) => !ouvertes.some((o) => o.competence.id === p.competence.id)), ...ouvertes];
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
    const comptees = [...penalitesDeLaPiece(piece, cat), ...penalitesDuType(piece, cat)].filter((p) => {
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

/** `c` porte-t-il une pièce qui n'est pas faite pour sa Taille ? ADE II 02 l.753 */
export const porteHorsDeSaTaille = (c: Pick<Combatant, 'items' | 'size'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  (c.items ?? []).some((i) => i.equipped && !i.inside && isWearable(i, cat) && !possessionASaTaille(i.sizeFor, c.size));

/** Les Compétences que servent les outils tenus par `c` hors de sa Taille : celles que leur passif modifie. */
function competencesDesOutilsHorsDeSaTaille(c: Pick<Combatant, 'items' | 'size' | 'weapons'>, cat: Catalogue): CompetenceVisee[] {
  const ids = (c.items ?? []).filter((i) => isHeld(c, i) && !possessionASaTaille(i.sizeFor, c.size))
    .flatMap((i) => (i.passive ?? []).flatMap((op) => ((op.op === 'skillMod' || op.op === 'skillDRBonus') && 'skill' in op && op.skill ? [op.skill.id] : [])));
  return [...new Set(ids)].flatMap((id) => { const s = entreeDe('skills', id, cat); return s ? [{ id: s.id }] : []; });
}

/** La pénalité de qui utilise des possessions hors de sa Taille, dans l'unité de sa rangée en vigueur : à tous les Tests,
 *  une seule quel que soit le nombre de pièces, quand il en porte une ; sinon aux Tests des Compétences que servent les
 *  outils qu'il tient ainsi. ADE II 02 l.753 */
export function horsDeSaTailleMods(c: Pick<Combatant, 'items' | 'size' | 'weapons'>, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const portee = porteHorsDeSaTaille(c, cat);
  const competences = portee ? [] : competencesDesOutilsHorsDeSaTaille(c, cat);
  const ligne = portee || competences.length ? ligneDeRegle('possession-pas-a-sa-taille', 'possession-pas-a-sa-taille', undefined, cat) : null;
  if (!ligne) return [];
  const mod = { kind: 'intrinseque' as const, label: ligne.label, src: refDeRegle('possession-pas-a-sa-taille') };
  const valeur = 'value' in ligne ? ligne.value : 0;
  if (portee) return [{ op: 'dr' in ligne ? { op: 'testMod', amount: ligne.dr, unite: 'dr' } : { op: 'testMod', amount: valeur }, ...mod }];
  return competences.map((skill): PassiveMod => {
    const op: OpPassive = 'dr' in ligne ? { op: 'testMod', amount: ligne.dr, unite: 'dr', skills: [skill] } : { op: 'skillMod', skill, mod: valeur };
    return { op, ...mod };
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
