/**
 * Résolution d'un Trait OCTROYÉ (`grantTrait`, `domeWard`), que `applyOps` et `attachMutation`
 * (`engine/corruption.ts`) partagent. Dans la composante fortement connexe d'`ops.ts` par `formule.ts` :
 * #3044.
 */
import type { Combatant, EffectSource } from './types';
import type { GameOp } from './ops';
import { indiceSurLeProfil, slBonus, type DrsDuCtx } from './formule';
import { traitsDuPorteur, type TraitInstance } from './statEntry';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { dataLabel } from '../data/schemas/dataLabel';
import type { TableDeCibles } from '../data/schemas/grammaire/mecanique';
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

/** Les tables de Cibles qu'un octroi tire, une par tirage. EDOC 12 l.217, l.241 */
export function tablesDuTirage(o: Pick<OctroiDeTrait, 'cible'>): TableDeCibles[] {
  const cible = o.cible;
  return cible ? Array.from({ length: cible.pick }, () => cible.table.id) : [];
}

export function resoudreLeChoixDuTrait(o: OctroiDeTrait, arg: string): OctroiDeTrait {
  const { choix: _choix, ...octroi } = o;
  return { ...octroi, trait: { ...o.trait, arg } };
}

/**
 * Les instances qu'accorde un Trait octroyé à `porteur`, chacune à la provenance `src` : l'Indice formulé se
 * lit sur le `lanceur` (LDB 47 l.441), plus `indicePerSL` au DR `sl` (LDB 47 l.420) ; chaque Cible déjà tirée
 * (`cibles`, une par table de `tablesDuTirage`) donne une instance (EDOC 12 l.217, l.241) ; `fourchette` rend
 * celle d'une pose pour le porteur (`traitsDuPorteur`). SEULE résolution d'un Trait octroyé.
 */
export function traitsOctroyes(
  o: Pick<OctroiDeTrait, 'trait' | 'cible' | 'indicePerSL' | 'choix'>,
  { lanceur, porteur, cibles, fourchette, src, ...drs }: { lanceur: Combatant; porteur: Combatant; cibles: readonly string[]; fourchette: Parameters<typeof traitsDuPorteur>[2]; src?: EffectSource } & DrsDuCtx,
  cat: Catalogue = catalogueDuProcessus(),
): TraitInstance[] {
  const { value, ...pose } = o.trait;
  if (o.choix) {
    const premier = choixDuTrait(o.trait.id, porteur, cat)[0];
    if (!premier) throw new Error(`Aucun choix pour le Trait « ${o.trait.id} ».`);
    pose.arg = premier.key;
  }
  const parDR = slBonus(drs, o.indicePerSL);
  const indice = value === undefined ? {} : { value: parDR ? { sum: [value, parDR] } : value };
  const poses = o.cible ? cibles.map((arg) => ({ ...pose, ...indice, arg })) : [{ ...pose, ...indice }];
  return traitsDuPorteur(poses, { id: porteur.id, indice: indiceSurLeProfil(lanceur, cat) }, fourchette, porteur.traits, { src });
}
