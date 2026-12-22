/**
 * Résolution d'un Trait OCTROYÉ (`grantTrait`, `domeWard`), que `applyOps` et `attachMutation`
 * (`engine/corruption.ts`) partagent. Dans la composante fortement connexe d'`ops.ts` par `formule.ts` :
 * #3044.
 */
import type { Combatant, EffectSource } from './types';
import type { GameOp } from './ops';
import { indiceSurLeProfil, slBonus, type DrsDuCtx } from './formule';
import { traitsDuPorteur, traitsSansTirage, type TraitInstance } from './statEntry';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TableDeCibles } from '../data/schemas/grammaire/mecanique';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import type { PlayerText } from '../i18n/playerText';
import { groupMatch, groupesDe } from './groups';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;

export interface ChoixDuTrait {
  key: string;
  label: PlayerText;
}

/** EDOC 13 l.245 ; LDB 85 l.207 ; LDB 47 l.5-11 ; LDB 51 l.5 ; ADE II 02 l.776. */
export function choixDuTrait(id: string, porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): ChoixDuTrait[] {
  const trait = entreeDe('traits', id, cat);
  if (!trait?.capabilities?.spellcaster) return [];
  const groupes = groupesDe(porteur, cat);
  const arcanes = poolDeSpecs(trait, cat).flatMap((key) => {
    const domaine = entreeDe('domains', key, cat);
    return domaine && (!domaine.onlyGroups || domaine.onlyGroups.some((g) => groupMatch(g, groupes, cat)))
      ? [{ key, label: dataLabel(domaine.label) }]
      : [];
  });
  const chaos = collectionDuCatalogue('gods', cat).filter((dieu) => dieu.chaosSpells?.length)
    .map((dieu) => ({ key: dieu.id, label: dataLabel(dieu.label) }));
  return [...arcanes, ...chaos];
}

/** Les tables de Cibles qu'un octroi de Trait ou une pose de Qualité tire, une par tirage. EDOC 12 l.217, l.241 ; ADE II 04 l.118-133 */
export function tablesDuTirage(o: Pick<OctroiDeTrait, 'cible'>): TableDeCibles[] {
  const cible = o.cible;
  return cible ? Array.from({ length: cible.pick }, () => cible.table.id) : [];
}

export function resoudreLeChoixDuTrait(o: OctroiDeTrait, arg: string): OctroiDeTrait {
  const { choix: _choix, ...octroi } = o;
  return { ...octroi, trait: { ...o.trait, arg } };
}

type OctroiPose = Pick<OctroiDeTrait, 'trait' | 'cible' | 'indicePerSL' | 'choix'>;

/** Les Traits que pose un octroi à `porteur` : `indicePerSL` au DR (LDB 47 l.420) ajouté à l'Indice, le premier choix d'un
 *  Trait à choisir, une pose par Cible de `cibles` (EDOC 12 l.217, l.241). */
function posesOctroyees(o: OctroiPose, porteur: Combatant, cibles: readonly string[], drs: DrsDuCtx, cat: Catalogue): TraitPose[] {
  const { value, ...pose } = o.trait;
  if (o.choix) {
    const premier = choixDuTrait(o.trait.id, porteur, cat)[0];
    if (!premier) throw new Error(`Aucun choix pour le Trait « ${o.trait.id} ».`);
    pose.arg = premier.key;
  }
  const parDR = slBonus(drs, o.indicePerSL);
  const indice = value === undefined ? {} : { value: parDR ? { sum: [value, parDR] } : value };
  return o.cible ? cibles.map((arg) => ({ ...pose, ...indice, arg })) : [{ ...pose, ...indice }];
}

/**
 * Les instances qu'accorde un Trait octroyé à `porteur`, chacune à la provenance `src` : l'Indice formulé se
 * lit sur le `lanceur` (LDB 47 l.441), plus `indicePerSL` au DR `sl` (LDB 47 l.420) ; chaque Cible déjà tirée
 * (`cibles`, une par table de `tablesDuTirage`) donne une instance (EDOC 12 l.217, l.241) ; une fourchette se tire
 * pour le porteur (`traitsDuPorteur`).
 */
export function traitsOctroyes(
  o: OctroiPose,
  { lanceur, porteur, cibles, src, ...drs }: { lanceur: Combatant; porteur: Combatant; cibles: readonly string[]; src?: EffectSource } & DrsDuCtx,
  cat: Catalogue = catalogueDuProcessus(),
): TraitInstance[] {
  return traitsDuPorteur(posesOctroyees(o, porteur, cibles, drs, cat), { id: porteur.id, indice: indiceSurLeProfil(lanceur, cat) }, porteur.traits, { src });
}

/** Les instances qu'un passif `src` de `porteur` lui confère, sans dé : ni table de Cibles, ni fourchette
 *  (`traitsSansTirage`). ADE II 04 l.482 */
export function traitsConferes(o: OctroiPose, porteur: Combatant, src: EffectSource, cat: Catalogue): TraitInstance[] {
  if (o.cible) throw new Error(`« ${src.id} » : le Trait d'un passif ne tire pas sa Cible.`);
  return traitsSansTirage(posesOctroyees(o, porteur, [], {}, cat), { id: porteur.id, indice: indiceSurLeProfil(porteur, cat) }, src, cat);
}
