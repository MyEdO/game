/** Les Traits du personnage. */
import { enTexte } from '../../src/lib/enTexte';
import { choixDeLArg, entreeDe, facultatifsOfferts, ficheEditee, type RNG, type SceneEntity, type TraitPose } from '../../src/noyau';
import { libelleDeDesignation } from './gabarits';
import { auCombat, catalogue, type Choix, libelleDe, NARRATIF, specialisationsDe } from './atelier';

/** Un Trait que l'auteur pose sur un profil du bestiaire (`combat.optionals`, LDB 76 l.45) : sa place dans la liste, son
 *  id et son nom, sa Précision et son Indice, s'il les a, et s'il en prend un. MyEdO/game#5815 */
export interface TraitDAuteur { rang: number; id: string; libelle: string; arg?: string; value?: string; aIndice: boolean }

/** Le libellé d'un Trait posé `t` : son nom, sa Précision, son Indice. */
const libelleDuTrait = (t: { id: string; arg?: string; value?: unknown }): string =>
  `${libelleDeDesignation('traits', { id: t.id, spec: t.arg })}${t.value !== undefined ? ` ${enTexte(t.value)}` : ''}`;

/** Les Traits que l'auteur pose sur `ent` (`combat.optionals`), hors notes du Bestiaire. MyEdO/game#5815 */
export const traitsDAuteur = (ent: SceneEntity): TraitDAuteur[] => (ent.combat?.optionals ?? []).flatMap((o, rang) =>
  ('note' in o ? [] : [{ rang, id: o.id, libelle: libelleDe('traits', o.id), ...(o.arg ? { arg: o.arg } : {}), ...(o.value !== undefined ? { value: enTexte(o.value) } : {}), aIndice: o.value !== undefined || !!entreeDe('traits', o.id, catalogue())?.indice }]));

/** `ent` aux options `optionals` (`combat.optionals`), retirées vides. */
const auxOptions = (ent: SceneEntity, optionals: NonNullable<NonNullable<SceneEntity['combat']>['optionals']>): SceneEntity =>
  auCombat(ent, 'optionals', optionals.length ? optionals : undefined);

/** `ent` où le Trait d'auteur de rang `rang` a `valeur` pour Précision (`arg`) ou Indice (`value`, chiffré s'il l'est),
 *  le champ retiré vide. MyEdO/game#5815 */
export function auTraitDAuteur(ent: SceneEntity, rang: number, champ: 'arg' | 'value', valeur: string): SceneEntity {
  const optionals = [...(ent.combat?.optionals ?? [])];
  const { [champ]: _v, ...reste } = optionals[rang] as Record<string, unknown>;
  const v = valeur.trim();
  optionals[rang] = (v === '' ? reste : { ...reste, [champ]: champ === 'value' && /^-?\d+$/.test(v) ? Number(v) : v }) as (typeof optionals)[number];
  return auxOptions(ent, optionals);
}

/** `ent` sans l'option de rang `rang`. MyEdO/game#5815 */
export const sansLOption = (ent: SceneEntity, rang: number): SceneEntity => auxOptions(ent, (ent.combat?.optionals ?? []).filter((_, i) => i !== rang));

/** `ent` qui porte de plus le Trait posé `pose`. MyEdO/game#5815 */
export const avecLeTrait = (ent: SceneEntity, pose: TraitPose): SceneEntity => auxOptions(ent, [...(ent.combat?.optionals ?? []), pose]);

/** Les Traits à proposer à `ent` en puces (LDB 76 l.11, l.35) : ceux dont son profil laisse le choix (`choixDeLArg`), à
 *  poser sans Précision, que l'auteur saisit ; ses Traits facultatifs, que son profil du bestiaire
 *  imprime, hors ceux que sa fiche porte à l'identique (`facultatifsOfferts`). MyEdO/game#5815 ; MyEdO/game#6006 */
export function traitsAProposer(ent: SceneEntity): { aPreciser: Choix[]; facultatifs: { pose: TraitPose; libelle: string }[] } {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  const facultatifs = facultatifsOfferts(entreeDe('creatures', ent.creature?.id, catalogue())?.optionals ?? [], c?.traits ?? []).map((pose) => ({ pose, libelle: libelleDuTrait(pose) }));
  const poses = (id: string) => traitsDAuteur(ent).filter((t) => t.id === id).length;
  const aPreciser = (c?.traits ?? []).filter((t) => poses(t.id) < choixDeLArg(t.arg)).map((t) => ({ id: t.id, label: libelleDuTrait(t) }));
  return { aPreciser, facultatifs };
}

/** `ent` où chaque Trait que son profil laisse au choix prend autant de précisions qu'il en laisse, de celles que son registre connaît,
 *  toutes différentes, tirées de `rng`. */
export function auxTraitsPrecises(ent: SceneEntity, rng: RNG): SceneEntity {
  const restantes = (e: SceneEntity) => traitsAProposer(e).aPreciser.flatMap(({ id }) => {
    const prises = (e.combat?.optionals ?? []).flatMap((o) => ('id' in o && o.id === id ? [o.arg] : []));
    const libres = (specialisationsDe('traits', id) ?? []).filter((s) => !prises.includes(s.id));
    return libres.length ? [{ id, libres }] : [];
  });
  let precise = ent;
  for (let [a] = restantes(precise); a; [a] = restantes(precise)) precise = avecLeTrait(precise, { id: a.id, arg: a.libres[rng.int(0, a.libres.length - 1)].id });
  return precise;
}
