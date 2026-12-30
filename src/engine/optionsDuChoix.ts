/**
 * Les options d'un nœud `choix` dont une source (`parmi`) propose les entrées : une option par entrée, lue au catalogue et
 * sur la cible, dont l'id porte l'entrée (`<option>/<entrée>`) et dont les effets la reçoivent (`avecLArgument`).
 */
import { t } from '../i18n';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { specLabel } from '../data/schemas/catalogue/libelles';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import { trappingsInstanciables } from '../data/schemas/catalogue/trappingsInstanciables';
import type { TrappingData } from '../data/schemas/trappings.types';
import { garanti } from '../lib/garanti';
import { armeAEnchanter } from './ops/sansObjet';
import type { SourceDOptions } from '../data/schemas/grammaire/mecanique/fabrique';
import { avecLArgument, conditionRemplie, type OptionDeChoix } from './flowCore';
import type { RangeeDeTirage } from './faitsDOp';
import { slBonus } from './formule';
import { groupMatch, groupsFor } from './groups';
import { itemLabel } from './items/don';
import { weaponFromItem } from './items/lots';
import { deLaNatureVisee } from './items/usure';
import { estMagique, hasQuality, isUnbreakable } from './qualities/dispatch';
import type { Combatant } from './types';
import { groupeAPoudre } from './weaponGroup';
import { enMetal } from './items/inventaire';

/** Une entrée proposée. */
export interface Entree { id: string; label: string }
/** Les entrées d'une source lue sur le monde (`faitsDuLieu.entreesDuMonde`). VDM 07 l.395, l.455 ; VDM 08 l.534 ; HEPG 42 l.231 */
export type EntreesDuMonde = (source: Extract<SourceDOptions, { de: 'objetsPerdus' | 'objetsPoses' | 'navireDuGroupe' | 'personnesConnues' | 'lieuxAuPhenomene' | 'creatures' }>) => readonly Entree[];

/** Les ids des Défauts de l'arme, de la `matiere` dite, que `cible` enchanterait. LDB 48 l.134, l.446 */
function defautsPortes(cible: Combatant | undefined, { matiere }: Pick<Extract<SourceDOptions, { de: 'defauts' }>, 'matiere'>, cat: Catalogue): ReadonlySet<string> {
  const objet = cible && armeAEnchanter(cible, { op: 'augmentWeapon', ...(matiere ? { matiere } : {}) }, undefined, cat);
  if (!objet) return new Set();
  const arme = weaponFromItem(objet, undefined, undefined, undefined, cat);
  return new Set((arme.qualities ?? []).map((q) => q.id).filter((id) => !arme.removedQualities?.includes(id)));
}

/** `cible` peut-elle tenter un Test de la Compétence `id` ? */
const pratique = (cible: Combatant | undefined, id: string, cat: Catalogue): boolean => entreeDe('skills', id, cat)?.acces === 'base' || !!cible?.skills?.some((k) => k.id === id);

/** L'objet de la fiche `f` se reproduit-il, hors des Groupes `sauf` ? VDM 05 l.515-521 */
function imitable(f: TrappingData, sauf: readonly string[], cat: Catalogue): boolean {
  const groupe = entreeDe('weaponGroups', f.subType?.id, cat);
  return !f.qualities.some((q) => estMagique({ qualities: [q] }, cat)) && !(f.subType && sauf.includes(f.subType.id))
    && !(groupe?.kind === 'ammo' && groupeAPoudre(groupe.id, cat)) && !f.consumable && !f.aliment && !f.unarmed && f.niPerGram === undefined && !f.capabilities?.isSpellComponent;
}

/** Les rangées de la table dont `cible` porte l'effet (`portees`), sans modificateur contraire, ou celles dont elle ne le porte pas, la
 *  table entière quand elle les porte toutes ; d'abord celles qui servent le plus de ses Compétences. VDM 03 l.480-497 */
function rangeesProposees({ table, portees }: Extract<SourceDOptions, { de: 'rangees' }>, cible: Combatant | undefined, cat: Catalogue): readonly Entree[] {
  const effetsDe = (r: RangeeDeTirage) => r.ops.flatMap((o) => (o.op === 'effetDurable' ? [o] : []));
  const portes = (r: RangeeDeTirage) => (cible?.activeEffects ?? []).filter((e) => effetsDe(r).some((o) => o.effet === e.effectId));
  const servies = (r: RangeeDeTirage): number => effetsDe(r).flatMap((o) => o.passive ?? []).flatMap((p) => (p.op === 'testMod' ? p.skills ?? [] : [])).filter((s) => pratique(cible, s.id, cat)).length;
  const { entries } = findEffectTableById(table.id, cat);
  const libres = entries.filter((r) => !portes(r).length);
  const offertes = portees ? entries.filter((r) => portes(r).some((e) => !e.passive?.some((p) => p.op === 'testMod' && typeof p.amount === 'number' && p.amount < 0))) : libres.length ? libres : entries;
  return offertes.map((r) => ({ id: garanti(r.id, table.id, 'rangée identifiée'), label: r.label ?? r.id!, n: servies(r) })).sort((a, b) => b.n - a.n).map(({ id, label }) => ({ id, label }));
}

/** Les fiches du bestiaire du Groupe `groupe`. VDM 02 l.620 */
export const fichesDuGroupe = (groupe: string, cat: Catalogue): EntreeDuDataset<'creatures'>[] =>
  collectionDuCatalogue('creatures', cat).filter((creature) => groupMatch(groupe, groupsFor({ creature }, cat), cat));

/** Les entrées que propose `source` sur `cible`. */
function entreesDe(source: SourceDOptions, cible: Combatant | undefined, cat: Catalogue, drDOption: number, duMonde: EntreesDuMonde): readonly Entree[] {
  switch (source.de) {
    case 'objets': {
      const max = source.enc + slBonus({ drDOption }, source.encParDR);
      return trappingsInstanciables(cat).filter((f) => typeof f.enc === 'number' && f.enc <= max && imitable(f, source.sauf, cat));
    }
    case 'objetsDeLaCible': {
      const max = source.enc + slBonus({ drDOption }, source.encParDR);
      return (cible?.items ?? []).filter((i) => !i.destroyed && !i.conjured && !i.unarmed && i.money === undefined && i.enc <= max && (source.enEtat ? i.etat?.id === source.enEtat.id : !estMagique(i, cat)) && !isUnbreakable(i, cat) && (!source.nature || deLaNatureVisee(i, source.nature, cat)) && (source.metal === undefined || enMetal(i, cat) === source.metal)
        && (!source.avec || hasQuality(i, source.avec.id, cat)) && (!source.sans || !hasQuality(i, source.sans.id, cat)))
        .map((i) => ({ id: i.uid, label: itemLabel(i, cat) }));
    }
    case 'atouts': return collectionDuCatalogue('qualities', cat).filter((q) => q.polarite === 'atout' && q.subType === source.subType);
    case 'defauts': {
      const portes = defautsPortes(cible, source, cat);
      return collectionDuCatalogue('qualities', cat).filter((q) => q.polarite === 'defaut' && q.subType === source.subType && portes.has(q.id));
    }
    case 'competences': return collectionDuCatalogue('skills', cat).filter((s) => pratique(cible, s.id, cat));
    case 'rangees': return rangeesProposees(source, cible, cat);
    case 'specialisations': {
      const talent = garanti(entreeDe('talents', source.talent.id, cat), source.talent.id, 'Talent à spécialisations');
      return poolDeSpecs(talent, cat).map((id) => ({ id, label: specLabel('talents', talent.id, id, cat) }));
    }
    case 'objetsPerdus': case 'objetsPoses': case 'navireDuGroupe': case 'personnesConnues': case 'lieuxAuPhenomene': return duMonde(source);
    case 'creatures': return source.presentes ? duMonde(source) : fichesDuGroupe(source.groupe.id, cat);
    case 'vents': return collectionDuCatalogue('domains', cat).filter((d) => d.windModifiers);
  }
}

/** Les options de `options` sur `cible`, chaque source remplacée par ses entrées ; `drDOption`, les DR de l'échelle du sort ; `duMonde`, les
 *  objets que le groupe a perdus et les personnes qu'il connaît (`faitsDuLieu.entreesDuMonde`). */
export function deployerLesOptions<E>(options: readonly OptionDeChoix<E>[], cible: Combatant | undefined, cat: Catalogue, drDOption = 0, duMonde: EntreesDuMonde = () => []): OptionDeChoix<E>[] {
  return options.flatMap((o) => {
    if (!o.parmi) return [o];
    const { parmi, ...reste } = o;
    return entreesDe(parmi, cible, cat, drDOption, duMonde).map(({ id, label }) => ({
      ...reste, id: `${o.id}/${id}`, label: t('opt.parmi', { option: o.label, entree: label }), ...(o.when ? { when: conditionRemplie(o.when, id) } : {}), ...(o.flow ? { flow: avecLArgument(o.flow, { arg: id }) } : {}),
    }));
  });
}

/** L'option de `options` que désigne l'id `id` d'une option déployée, ses effets remplis ; `undefined` sans telle option. */
export function optionDesignee<E>(options: readonly OptionDeChoix<E>[], id: string | undefined): OptionDeChoix<E> | undefined {
  for (const o of options) {
    if (!o.parmi && o.id === id) return o;
    if (o.parmi && id?.startsWith(`${o.id}/`)) return { ...o, ...(o.flow ? { flow: avecLArgument(o.flow, { arg: id.slice(o.id.length + 1) }) } : {}) };
  }
  return undefined;
}
