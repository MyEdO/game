/**
 * Les options d'un nœud `choix` dont une source (`parmi`) propose les entrées : une option par entrée, lue au catalogue et
 * sur la cible, dont l'id porte l'entrée (`<option>/<entrée>`) et dont les effets la reçoivent (`avecLArgument`).
 */
import { t } from '../i18n';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { specLabel } from '../data/schemas/catalogue/libelles';
import { garanti } from '../lib/garanti';
import { armeAEnchanter } from './ops';
import type { SourceDOptions } from '../data/schemas/grammaire/mecanique';
import type { TraitPose } from '../data/schemas/grammaire/reference';
import { avecLArgument, type OptionDeChoix } from './flowCore';
import { weaponFromItem } from './items';
import { liveMorphRef } from './polymorph';
import { cleDuTrait, facultatifsOfferts } from './statEntry';
import { traitLisible } from './traits/dispatch';
import type { Combatant } from './types';

/** Une entrée proposée ; `trait` : le Trait posé qu'elle octroie. */
interface Entree { id: string; label: string; trait?: TraitPose }

/** Les ids des Défauts de l'arme que `cible` enchanterait. LDB 48 l.134 */
function defautsPortes(cible: Combatant | undefined, cat: Catalogue): ReadonlySet<string> {
  const objet = cible && armeAEnchanter(cible, { op: 'augmentWeapon' }, undefined, cat);
  if (!objet) return new Set();
  const arme = weaponFromItem(objet, undefined, undefined, undefined, cat);
  return new Set((arme.qualities ?? []).map((q) => q.id).filter((id) => !arme.removedQualities?.includes(id)));
}

/** Les entrées que propose `source` sur `cible`. */
function entreesDe(source: SourceDOptions, cible: Combatant | undefined, cat: Catalogue): readonly Entree[] {
  switch (source.de) {
    case 'atouts': return collectionDuCatalogue('qualities', cat).filter((q) => q.polarite === 'atout' && q.subType === source.subType);
    case 'defauts': {
      const portes = defautsPortes(cible, cat);
      return collectionDuCatalogue('qualities', cat).filter((q) => q.polarite === 'defaut' && q.subType === source.subType && portes.has(q.id));
    }
    case 'creatures': return collectionDuCatalogue('creatures', cat).filter((c) => c.descRef?.book === source.book && c.descRef.ch === source.ch);
    case 'competences': return collectionDuCatalogue('skills', cat).filter((s) => s.acces === 'base' || cible?.skills?.some((k) => k.id === s.id));
    case 'specialisations': {
      const talent = garanti(entreeDe('talents', source.talent.id, cat), source.talent.id, 'Talent à spécialisations');
      return poolDeSpecs(talent, cat).map((id) => ({ id, label: specLabel('talents', talent.id, id, cat) }));
    }
    case 'traitsFacultatifs': {
      const forme = cible && liveMorphRef(cible);
      const optionals = forme === undefined ? [] : garanti(entreeDe('creatures', forme, cat), forme, 'forme prise').optionals;
      return facultatifsOfferts(optionals, cible?.traits ?? []).map((trait) => ({ id: garanti(cleDuTrait(trait), trait.id, 'clé du Trait facultatif'), label: traitLisible(trait, undefined, cat), trait: structuredClone(trait) })); // #2097
    }
    case 'vents': return collectionDuCatalogue('domains', cat).filter((d) => d.wind && d.arcane);
  }
}

/** Les options de `options` sur `cible`, chaque source remplacée par ses entrées. */
export function deployerLesOptions<E>(options: readonly OptionDeChoix<E>[], cible: Combatant | undefined, cat: Catalogue): OptionDeChoix<E>[] {
  return options.flatMap((o) => {
    if (!o.parmi) return [o];
    const { parmi, ...reste } = o;
    return entreesDe(parmi, cible, cat).map(({ id, label, trait }) => ({
      ...reste, id: `${o.id}/${id}`, label: t('opt.parmi', { option: o.label, entree: label }), ...(o.flow ? { flow: avecLArgument(o.flow, { arg: id, trait }) } : {}),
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
