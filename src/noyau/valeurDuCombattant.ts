/**
 * La VALEUR d'un combattant : la Puissance de son profil nu en PX, les PX investis au-delà de ce profil, et la valeur de
 * son équipement en couronnes, une couronne valant un PX. ADE II 08 l.34-46 ; MyEdO/game#5201 ; MyEdO/game#6552
 */
import type { Combatant } from '../engine/types';
import { CHAR_KEYS } from '../engine/types';
import type { PorteurDeFiche } from '../engine/statblock';
import type { FicheDeHerosEcrite } from '../data/schemas/grammaire/ficheDeHeros';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { speciesSize } from '../data/schemas/catalogue/porteurs';
import { memeSpecialisation } from '../data/schemas/grammaire/ref';
import { garanti } from '../lib/garanti';
import { estUnHeros } from '../engine/relations';
import { conditionLockCtx } from '../engine/actorView';
import { traitsDevantLEquipement } from '../engine/creatureEquip';
import { evalCondition } from '../engine/flowCore';
import { estimateMightFromAspects } from '../engine/massBattle';
import {
  caracteristiquesSansAugmentations,
  carrieresAtteintes,
  coutDuChangement,
  prixDeLAugmentation,
  prixDuTalent,
  type CibleDAugmentation,
} from '../engine/advancement';
import { modeleDe } from '../engine/modeleDeProgression';
import { prixDuSort } from '../engine/grimoire';
import { objetsAPrix, valeurDeLObjet } from '../engine/items';
import { PA_PER_CO } from '../engine/money';
import { facultatifsOfferts, isOptionalNote } from '../engine/statEntry';
import { spawnEnemy } from './monde/spawn';

/** La valeur de `c` en PX, `undefined` pour un véhicule, un engin ou un objet inanimé. */
export function valeurDuCombattant(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const porteur = porteurNu(c);
  if (!porteur) return undefined;
  const nu: Combatant = {
    ...spawnEnemy(porteur, c.id, undefined, { optionals: optionsPortees(c, cat) }, cat),
    characteristics: caracteristiquesSansAugmentations(c),
    size: porteur.heros ? speciesSize(garanti(entreeDe('species', porteur.heros.species.id, cat), porteur.heros.species.id, 'espèce'), cat) : c.size,
  };
  return puissanceDuProfil(c, nu, porteur, cat) + pxInvestis(c, nu, cat) + valeurDeLEquipement(c, cat);
}

/** Le porteur du profil nu de `c` : son porteur sans ce qui se paie en PX (le parcours d'une créature, tout l'acquis d'une
 *  fiche de héros), `undefined` sans profil chiffrable. Le profil nu garde les Caractéristiques de `c` sans ses
 *  Augmentations (`charAdvances`) et sa Taille, celle de son espèce pour un héros : tirage, notes et Facultatifs de
 *  l'auteur sont du profil, pas des PX. */
function porteurNu(c: Combatant): PorteurDeFiche | undefined {
  const p = c.porteurDeFiche;
  if (!p) return estUnHeros(c) ? { heros: ficheNue(c, undefined) } : undefined;
  if (p.vehicule !== undefined || p.engin !== undefined) return undefined;
  if (p.heros) return { heros: ficheNue(c, p.heros) };
  return p.ref !== undefined ? { ref: p.ref } : p;
}

/** La fiche de héros nue de `c` : son espèce, sa variante, ses Caractéristiques sans ses Augmentations, sa première
 *  carrière au Niveau 1, sans Compétence, Talent, sort ni possession. */
function ficheNue(c: Combatant, fiche: FicheDeHerosEcrite | undefined): FicheDeHerosEcrite {
  const premiere = garanti(Object.keys(fiche?.carrieres ?? carrieresAtteintes(c))[0], c.id, 'première carrière');
  return {
    species: fiche?.species ?? { id: garanti(c.species, c.id, 'espèce') as FicheDeHerosEcrite['species']['id'] },
    carrieres: { [premiere]: 1 },
    initiales: caracteristiquesSansAugmentations(c),
    charAdvances: {}, skills: [], talents: [], trappings: [], spells: [], fate: 0, resilience: 0,
    ...(fiche?.variante ? { variante: fiche.variante } : {}),
  };
}

/** Les options du profil de `c` qu'il porte (LDB 76 l.45) : les Facultatifs que `facultatifsOfferts` ne lui offre plus, et
 *  les notes « swap » dont il ne porte plus aucun des Traits retirés (ZI 02 l.138-140). */
function optionsPortees(c: Combatant, cat: Catalogue) {
  const p = c.porteurDeFiche;
  const optionals = (p?.presetCreature ?? (p?.ref !== undefined ? entreeDe('creatures', p.ref, cat) : undefined))?.optionals ?? [];
  const offerts = new Set(facultatifsOfferts(optionals, c.traits ?? []));
  const porte = (id: string) => (c.traits ?? []).some((t) => t.id === id);
  return optionals.filter((o) => (isOptionalNote(o) ? o.note === 'swap' && o.remove.length > 0 && !o.remove.some(porte) : !offerts.has(o)));
}

/** La Puissance du profil nu en PX : la Puissance des aspects dont il remplit la Condition (`si`), ses Traits devant
 *  l'équipement que `c` porte (`traitsDevantLEquipement`), au prix de la règle `valeur-px-par-point-de-puissance`, plus
 *  l'`ajustement` de son profil du bestiaire. ADE II 08 l.34 ; LDB 85 l.31, l.39 */
function puissanceDuProfil(c: Combatant, nu: Combatant, porteur: PorteurDeFiche, cat: Catalogue): number {
  const ctx = conditionLockCtx({ ...nu, traits: traitsDevantLEquipement(nu.traits ?? [], c.items ?? [], undefined, cat) }, cat);
  const aspects = collectionDuCatalogue('massBattleMightModifiers', cat).filter((a) => evalCondition(a.si, ctx, cat)).map((a) => a.id);
  const profil = porteur.presetCreature ?? (porteur.ref !== undefined ? entreeDe('creatures', porteur.ref, cat) : undefined);
  return regle('valeur-px-par-point-de-puissance', cat) * estimateMightFromAspects(aspects, [], {}, cat) + (profil?.ajustement ?? 0);
}

/** Les PX que `c` a investis au-delà de `nu`, au prix en carrière de son modèle : Augmentations de Caractéristique
 *  (`charAdvances`) et de Compétence, prises de Talents, sorts dans leur ordre d'achat, passages de Niveau et changements
 *  de carrière. */
function pxInvestis(c: Combatant, nu: Combatant, cat: Catalogue): number {
  const pas = modeleDe(c).pas;
  const augmentations = (kind: CibleDAugmentation['kind'], depuis: number, jusqua: number): number => {
    let px = 0;
    for (let rang = Math.floor(depuis / pas); rang < Math.floor(jusqua / pas); rang++) px += prixDeLAugmentation(c, kind, rang, cat) ?? 0;
    return px;
  };
  let px = 0;
  for (const k of CHAR_KEYS) px += augmentations('caracteristique', 0, c.charAdvances?.[k] ?? 0);
  for (const s of c.skills) px += augmentations('competence', nu.skills.find((n) => n.id === s.id && memeSpecialisation(n.spec, s.spec))?.advances ?? 0, s.advances);
  for (const t of c.talents) {
    const prises = nu.talents.find((n) => n.talentId === t.talentId && memeSpecialisation(n.spec, t.spec))?.times ?? 0;
    for (let n = prises; n < (t.times ?? 1); n++) px += prixDuTalent(c, n);
  }
  const connus = (c.spells ?? []).filter((id) => nu.spells?.includes(id));
  for (const id of c.spells ?? []) {
    const sort = entreeDe('spells', id, cat);
    if (connus.includes(id) || !sort) continue;
    px += prixDuSort(c, sort, connus, cat) ?? 0;
    connus.push(id);
  }
  return px + pxDesCarrieres(c, c, cat) - pxDesCarrieres(nu, c, cat);
}

/** Les PX des carrières de `h` au modèle de `prix` : chaque passage de Niveau, et chaque entrée après la première, au
 *  changement d'un Niveau validé. LDB 07 l.118, l.137, l.144 ; CRB 048 l.45, l.72 */
function pxDesCarrieres(h: Combatant, prix: Combatant, cat: Catalogue): number {
  const etapes = Object.entries(carrieresAtteintes(h));
  const classe = (id: string) => entreeDe('careers', id, cat)?.class.id;
  return etapes.reduce((px, [id, niveau], i) =>
    px + (niveau - 1) * modeleDe(prix).passage.cout + (i === 0 ? 0 : coutDuChangement(prix, true, classe(id) === classe(etapes[i - 1][0]))), 0);
}

/** La valeur de l'équipement de `c` en couronnes (`objetsAPrix`, `valeurDeLObjet`). */
const valeurDeLEquipement = (c: Combatant, cat: Catalogue): number =>
  objetsAPrix(c, cat).reduce((sc, i) => sc + valeurDeLObjet(i, cat), 0) / PA_PER_CO;
