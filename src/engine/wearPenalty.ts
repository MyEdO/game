/**
 * Pénalités de port d'armure : celles de chaque pièce ÉQUIPÉE (`penalitesDePort`) et celles de son type d'armure
 * (`weaponGroups`), modulées par l'artisanat de la pièce (capacité `penalitesDePort` de ses Atouts et Défauts) ; un
 * pourcentage se lit en DR sous un cœur à l'échelle des DR. LDB 63 l.12, l.90 ; LDB 60 l.22, l.58 ; CRB 087 l.15, l.79,
 * l.85 ; CRB 084 l.27, l.51 ; CRB 116 l.19
 */
import { Combatant } from './types';
import type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from './ops/passifs';
import { tuSi, type CodexTarget } from './ruleRefs';
import { passifsDeLaFiche, resolveQualities } from './qualities/dispatch';
import { isWearable } from './items/port';
import { visiereEstOuverte } from './items/mecanisme';
import { type GabaritDObjet } from './items/gabarit';
import { ligneDeRegle, refDeRegle } from './reglesChiffrees';
import { possessionASaTaille } from './size';
import { isHeld } from './weaponLoad';
import { POLITIQUES_DU_COEUR, drDuPourcentage } from './politiqueDuCoeur';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

type PorteurDePieces = { items?: readonly GabaritDObjet[] };
type ModDeTest = Extract<OpPassive, { op: 'testMod' }>;

type PenaliteDePort = NonNullable<GabaritDObjet['penalitesDePort']>[number];
/** Une pénalité de port en vigueur : sa Compétence, son montant (≤ 0) dans son unité, la pièce qui la nomme. */
export interface PenaliteEnVigueur { competence: PenaliteDePort['skill']; value: number; unite: 'pourcent' | 'dr'; label: string; src?: CodexTarget }

/** Les réductions d'abord, le doublement ensuite. LDB 60 l.22, l.58 ; CRB 084 l.27, l.51 */
const ORDRE_DES_MODULATIONS = ['reduitesDUnNiveau', 'doublees'] as const;

/** LDB 60 l.22, l.58 ; CRB 084 l.27, l.51 */
function sousLArtisanat(value: number, unite: PenaliteEnVigueur['unite'], modulations: readonly (typeof ORDRE_DES_MODULATIONS)[number][]): number {
  let v = value;
  for (const m of ORDRE_DES_MODULATIONS) for (const _ of modulations.filter((x) => x === m)) v = m === 'doublees' ? v * 2 : Math.min(0, v + (unite === 'dr' ? 1 : 10));
  return v;
}

/** Les pénalités du type d'armure de `piece` (`weaponGroups`), sauf pour une armure d'une pièce, qui dit les siennes
 *  entières. LDB 63 l.90, l.100-101 ; CRB 087 l.85, l.94-95 */
function penalitesDuType(piece: GabaritDObjet, cat: Catalogue): readonly PenaliteDePort[] {
  if (piece.trappingId && entreeDe('trappings', piece.trappingId, cat)?.remplace) return [];
  return (piece.subType && entreeDe('weaponGroups', piece.subType, cat)?.penalitesDePort) || [];
}

/** Les pénalités propres à `piece` : visière ouverte, celles que sa capacité `visiere` nomme remplacent les siennes pour les
 *  mêmes Compétences. LDB 63 l.12 ; CRB 087 l.15 ; ADE3 25 l.34 */
function penalitesDeLaPiece(piece: GabaritDObjet, cat: Catalogue): readonly PenaliteDePort[] {
  const propres = piece.penalitesDePort ?? [];
  const ouvertes = visiereEstOuverte(piece, cat) ? resolveQualities(piece, cat).flatMap((r) => r.caps?.visiere?.penalitesDePort ?? []) : [];
  return [...propres.filter((p) => !ouvertes.some((o) => o.skill.id === p.skill.id)), ...ouvertes];
}

/** Les pénalités de port en vigueur des armures ÉQUIPÉES de `c`, sous le cœur de `cat` : celles de chaque pièce, et une
 *  fois celles de chaque type porté, au plus lourd de ses pièces ; l'artisanat de la pièce les module. SOURCE UNIQUE : le
 *  collecteur passif et l'affichage des pièces. LDB 63 l.12, l.90 ; ADE3 23 l.16 ; CRB 087 l.15, l.85 ; CRB 116 l.19 */
export function penalitesEnVigueur(c: PorteurDePieces, cat: Catalogue = catalogueDuProcessus()): PenaliteEnVigueur[] {
  const enDR = POLITIQUES_DU_COEUR[coeurDeLaPartie(cat)].echelle === 'dr';
  const out: PenaliteEnVigueur[] = [];
  const duType = new Map<string, PenaliteEnVigueur>();
  for (const piece of c.items ?? []) {
    if (!piece.equipped || piece.kind !== 'armor') continue;
    const [propres, duGroupe] = [penalitesDeLaPiece(piece, cat), penalitesDuType(piece, cat)];
    if (!propres.length && !duGroupe.length) continue;
    const caps = resolveQualities(piece, cat).flatMap((r) => r.caps ?? []);
    const modulations = caps.flatMap((c) => c.penalitesDePort ?? []);
    const levees = new Set<string>(caps.flatMap((c) => c.penalitesDePortLevees ?? []));
    const enVigueur = (penalites: readonly PenaliteDePort[]): PenaliteEnVigueur[] => penalites.flatMap((p) => {
      if (levees.has(p.skill.id)) return []; // ADE II 21 l.143
      const unite = p.dr !== undefined || enDR ? 'dr' : 'pourcent';
      const value = sousLArtisanat(p.dr ?? (enDR ? drDuPourcentage(p.value!) : p.value!), unite, modulations);
      // La pièce portée nomme la ligne du jet ; une pièce sans fiche se nomme par son libellé.
      return value ? [{ competence: p.skill, value, unite, label: piece.label, ...(piece.trappingId ? { src: tuSi(piece.nomTu !== undefined, { category: 'trappings', id: piece.trappingId }) } : {}) }] : [];
    });
    out.push(...enVigueur(propres));
    for (const p of enVigueur(duGroupe)) {
      const cle = `${piece.subType}|${p.competence.id}`;
      if (p.value < (duType.get(cle)?.value ?? 0)) duType.set(cle, p);
    }
  }
  return [...out, ...duType.values()];
}

/** Pénalités de port → modificateurs passifs (kind `intrinseque`) pour le collecteur unifié : `skillMod` en pourcentage,
 *  `testMod` en DR, chacun attribué à la pièce qui le porte. */
export function qualityWearMods(c: PorteurDePieces, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  return penalitesEnVigueur(c, cat).map((e) => {
    const op: OpPassive = e.unite === 'dr' ? { op: 'testMod', amount: e.value, unite: 'dr', skills: [e.competence] } : { op: 'skillMod', skill: e.competence, mod: e.value };
    return { op, kind: 'intrinseque', label: e.label, ...(e.src ? { src: e.src } : {}) };
  });
}

/** `c` porte-t-il une pièce qui n'est pas faite pour sa Taille ? ADE II 12 l.108 */
export const porteHorsDeSaTaille = (c: Pick<Combatant, 'items' | 'size'>, cat: Catalogue = catalogueDuProcessus()): boolean =>
  (c.items ?? []).some((i) => i.equipped && !i.inside && isWearable(i, cat) && !possessionASaTaille(i.sizeFor, c.size));

/** Les Tests que servent les outils tenus par `c` hors de sa Taille : la Compétence, et le contexte s'il y en a un, que
 *  leur passif modifie. */
function testsDesOutilsHorsDeSaTaille(c: Pick<Combatant, 'items' | 'size' | 'weapons'>, cat: Catalogue): Pick<ModDeTest, 'skills' | 'contexte'>[] {
  const tests = (c.items ?? []).filter((i) => !possessionASaTaille(i.sizeFor, c.size) && isHeld(c, i))
    .flatMap((i) => passifsDeLaFiche(i).flatMap((op): Pick<ModDeTest, 'skills' | 'contexte'>[] => {
      if (op.op === 'testMod') return (op.skills ?? []).map((skill) => ({ skills: [skill], ...(op.contexte ? { contexte: op.contexte } : {}) }));
      const skill = (op.op === 'skillMod' || op.op === 'skillDRBonus') && 'skill' in op ? entreeDe('skills', op.skill?.id, cat) : undefined;
      return skill ? [{ skills: [{ id: skill.id }] }] : [];
    }));
  return [...new Map(tests.map((t) => [JSON.stringify(t), t])).values()];
}

/** La pénalité de qui utilise des possessions hors de sa Taille, dans l'unité de sa rangée en vigueur : à tous les Tests,
 *  une seule quel que soit le nombre de pièces, quand il en porte une ; sinon aux Tests que servent les outils qu'il
 *  tient ainsi. ADE II 12 l.108 */
export function horsDeSaTailleMods(c: Pick<Combatant, 'items' | 'size' | 'weapons'>, cat: Catalogue = catalogueDuProcessus()): PassiveMod[] {
  const tests = porteHorsDeSaTaille(c, cat) ? [{}] : testsDesOutilsHorsDeSaTaille(c, cat);
  const ligne = tests.length ? ligneDeRegle('possession-pas-a-sa-taille', 'possession-pas-a-sa-taille', undefined, cat) : null;
  if (!ligne) return [];
  const penalite: ModDeTest = 'dr' in ligne ? { op: 'testMod', amount: ligne.dr, unite: 'dr' } : { op: 'testMod', amount: 'value' in ligne ? ligne.value : 0 };
  return tests.map((t): PassiveMod => ({ op: { ...penalite, ...t }, kind: 'intrinseque', label: ligne.label, src: refDeRegle('possession-pas-a-sa-taille') }));
}
