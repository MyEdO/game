/**
 * Résolution d'un Trait OCTROYÉ (`grantTrait`, `domeWard`), que `applyOps` et `attachMutation`
 * (`engine/corruption.ts`) partagent. Dans la composante fortement connexe d'`ops.ts` par `formule.ts` :
 * #3044.
 */
import type { Combatant, EffectSource } from './types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { indiceSurLeProfil, slBonus, type DrsDuCtx } from './formule';
import { traitsSansTirage, type TraitInstance } from './statEntry';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TableDeCibles } from '../data/schemas/grammaire/valeurs/enums';
import type { ChoixDOp } from './opAChoix';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import { domaineOuvertAuxGroupes, groupesDe } from './groups';

type OctroiDeTrait = Extract<GameOp, { op: 'grantTrait' }>;

/** EDOC 100 l.20 ; LDB 85 l.207 ; LDB 47 l.5-11 ; LDB 51 l.5 ; ADE II 13 l.20. */
export function choixDuTrait(id: string, porteur: Combatant, cat: Catalogue = catalogueDuProcessus()): ChoixDOp[] {
  const trait = entreeDe('traits', id, cat);
  if (!trait?.capabilities?.spellcaster) return [];
  const groupes = groupesDe(porteur, cat);
  const arcanes = poolDeSpecs(trait, cat).flatMap((key) => {
    const domaine = entreeDe('domains', key, cat);
    return domaine && domaineOuvertAuxGroupes(key, groupes, cat)
      ? [{ key, label: dataLabel(domaine.label) }]
      : [];
  });
  const chaos = collectionDuCatalogue('gods', cat).filter((dieu) => dieu.chaosSpells?.length)
    .map((dieu) => ({ key: dieu.id, label: dataLabel(dieu.label) }));
  return [...arcanes, ...chaos];
}

/** Les tables de Cibles qu'un octroi de Trait ou une pose de Qualité tire, une par tirage. EDOC 084 l.166, l.183 ; ADE II 21 l.118-133 */
export function tablesDuTirage(o: Pick<OctroiDeTrait, 'target'>): TableDeCibles[] {
  const cible = o.target;
  return cible ? Array.from({ length: cible.pick }, () => cible.table.id) : [];
}

type OctroiPose = Pick<OctroiDeTrait, 'trait' | 'target' | 'indiceParDR' | 'choix' | 'sAjoute'>;

/** Les Traits que pose un octroi à `porteur` : `indiceParDR` au DR (LDB 47 l.420) ajouté à l'Indice, le premier choix d'un
 *  Trait à choisir, une pose par Cible de `cibles` (EDOC 084 l.166, l.183). */
export function posesOctroyees(o: OctroiPose, porteur: Combatant, cibles: readonly string[], drs: DrsDuCtx, cat: Catalogue): TraitPose[] {
  const { value, ...pose } = o.trait;
  if (o.choix) {
    const premier = choixDuTrait(o.trait.id, porteur, cat)[0];
    if (!premier) throw new Error(`Aucun choix pour le Trait « ${o.trait.id} ».`);
    pose.arg = premier.key;
  }
  const parDR = slBonus(drs, o.indiceParDR);
  const indice = value === undefined ? {} : { value: parDR ? { sum: [value, parDR] } : value };
  return o.target ? cibles.map((arg) => ({ ...pose, ...indice, arg })) : [{ ...pose, ...indice }];
}

/**
 * Les instances qu'accorde un Trait octroyé à `porteur`, chacune à la provenance `src` : l'Indice formulé se
 * lit sur le `lanceur` (LDB 47 l.441), plus `indiceParDR` au DR `sl` (LDB 47 l.420) ; chaque Cible déjà tirée
 * (`cibles`, une par table de `tablesDuTirage`) donne une instance (EDOC 084 l.166, l.183), aucun dé ne se tirant ici
 * (`traitsSansTirage`). SEULE résolution d'un Trait octroyé.
 */
export function traitsOctroyes(
  o: OctroiPose,
  { lanceur, porteur, cibles, src, ...drs }: { lanceur: Combatant; porteur: Combatant; cibles: readonly string[]; src?: EffectSource } & DrsDuCtx,
  cat: Catalogue = catalogueDuProcessus(),
): TraitInstance[] {
  return traitsSansTirage(posesOctroyees(o, porteur, cibles, drs, cat), { id: porteur.id, indice: indiceSurLeProfil(lanceur, cat) }, cat, { src, dejaPortes: porteur.traits });
}

/** Les instances qu'un passif confère à `porteur`, à la provenance `src`, sans dé : ni table de Cibles, ni fourchette
 *  (`traitsSansTirage`). ADE II 21 l.480 */
export function traitsConferes(o: OctroiPose, porteur: Combatant, src: EffectSource | undefined, cat: Catalogue): TraitInstance[] {
  if (o.target) throw new Error(`« ${src?.id ?? o.trait.id} » : le Trait d'un passif ne tire pas sa Cible.`);
  return traitsSansTirage(posesOctroyees(o, porteur, [], {}, cat), { id: porteur.id, indice: indiceSurLeProfil(porteur, cat) }, cat, { src })
    .map((t) => (o.sAjoute ? { ...t, sAjoute: true } : t));
}
