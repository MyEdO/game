import { groupsFor } from '../../engine/groups';
import { entreeDe, regle } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant, EffectSource } from '../../engine/types';
import { sourceDuCodex } from '../../engine/types';
import { garanti } from '../../lib/garanti';
import { passiveMods, sommeAttrMods } from '../../engine/trauma';
import { modeleDe } from '../../engine/modeleDeProgression';

// ---------------------------------------------------------------------------
// Les d100 d'ÉVÉNEMENT « Entre deux aventures » en étapes à TABLE (#942 L7) : l'événement régional une fois pour le
// groupe (CRB 044 l.21 ; CRB 046 l.5), puis un tirage PAR héros sur la table de son modèle (LDB 22 l.5 ; CRB 047 l.5),
// puis le dénouement de GROUPE (les bourses) une fois tous les dés tombés.
// ---------------------------------------------------------------------------

/** Les Activités d'un héros par semaine d'interlude, et leur plafond. LDB 23 l.5 ; CRB 048 l.5 */
export const rythmeDesActivites = (cat: Catalogue) => garanti(entreeDe('regles', 'activites-d-intermede', cat)?.rythmeDesActivites, 'activites-d-intermede', 'rythme des Activités');

/** Les Activités de plus que chaque passif de `h` lui donne à chaque interlude (`attrMod` d'Activités). DPG 34 l.243 */
export const activitesPassives = (h: Combatant, cat: Catalogue): { delta: number; entite: EffectSource | undefined }[] =>
  passiveMods(h, cat).flatMap((m) => {
    const delta = sommeAttrMods([m], 'activites', h, cat);
    return delta ? [{ delta, entite: m.src && sourceDuCodex(m.src) }] : [];
  });

/** Le plus bas plafond d'Activités des passifs de `h`, hors Activités dues ; aucun sans lui. HEPG 20 l.24 */
function plafondDesActivites(h: Combatant, cat: Catalogue): number | undefined {
  const plafonds = passiveMods(h, cat).flatMap(({ op }) => (op.op === 'plafondDActivites' ? [op.n] : []));
  return plafonds.length ? Math.min(...plafonds) : undefined;
}

/** Le budget d'Activités du héros `h` pour une période de `semaines` semaines : une par semaine, au plus le plafond
 *  (`rythmeDesActivites`), une de moins quand il doit le devoir elfique de son modèle de progression
 *  (`devoirElfique`), plus celles que donnent ses passifs (`activitesPassives`), au-delà du
 *  plafond. PUR. Sans aucune Activité qui lui soit permise (`permises`, `activitesHorsAccueil`), il n'en a
 *  pas. LDB 23 l.5, l.52-54 ; CRB 048 l.5, l.35-37 ; LSS 40 l.9 ; HEPG 20 l.24 ; DPG 34 l.243 */
export function budgetDActivites(h: Combatant, semaines: number, permises: readonly string[] | undefined, cat: Catalogue): { budget: number; devoirElfique: boolean; plafond?: number } {
  if (permises?.length === 0) return { budget: 0, devoirElfique: false };
  const { groupe, sousRegle, saufSousRegle, semainesMin = 0 } = modeleDe(h).intermede.devoirElfique;
  const devoirElfique = groupsFor({ speciesId: h.species }, cat).includes(groupe)
    && semaines >= semainesMin && (!sousRegle || !!regle(sousRegle, cat)) && !(saufSousRegle && regle(saufSousRegle, cat));
  const rythme = rythmeDesActivites(cat);
  const net = Math.min(rythme.plafond, rythme.parSemaine * semaines) - (devoirElfique ? 1 : 0)
    + activitesPassives(h, cat).reduce((s, { delta }) => s + delta, 0);
  const plafond = plafondDesActivites(h, cat);
  return { budget: Math.min(net, plafond ?? net), devoirElfique, ...(plafond !== undefined && { plafond }) };
}

/** La séquence des tirages est SA propre séquence (`purpose:'interlude'`, doctrine du slot #942 L1) :
 *  l'interlude ne s'ouvre jamais en combat, et aucun autre `purpose` hors-combat ne doit y fusionner. */
export const INTERLUDE_PURPOSE = 'interlude' as const;
