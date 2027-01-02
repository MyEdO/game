/**
 * Fabrique PARTAGÉE de lanceurs (Hautes Sorcières + Prêtres complets + prêtre-guerrier frénétique)
 * pour les scénarios de test de l'IA — source UNIQUE consommée par 06-magie, 27-duel-lanceurs et
 * 28-etats-controle. Pas de duplication : tout caster d'un scénario IA passe par ces helpers.
 *
 * « Complet » = roster DATA-DRIVEN entier de la donnée (toutes les Bénédictions ET Miracles d'un culte,
 * tous les Sorts des Domaines arcaniques) → l'IA refondue joue tout l'arsenal, pas un sous-ensemble.
 */
import type { FabriqueDId } from '../../engine/fabriqueDId';
import { HEROS_DE_SCENARIO, herosDeScenario } from './_heros';
import { heroDeFiche } from '../../engine/heroDeFiche';
import { coeurDeLaPartie, collectionDuCatalogue, entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { refusDeSpec } from '../../data/schemas/catalogue/ids';
import { especeDApparence } from '../../engine/authoringAppearance';
import { refCouvre, memeSpecialisation, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { acquerirTalent } from '../../engine/careerSlots';
import { sortDeLEdition } from '../../engine/grimoire';
import { contexteDeNaissanceDObjet } from '../../engine/items/naissance';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { recomputeLoadout } from '../../engine/items/armesDuPorteur';
import { CHAR_KEYS, type Combatant, type CharKey, type SkillInstance, type ItemInstance } from '../../engine/types';
import { blessuresPosees, poserLesBlessures } from '../../engine/characteristics';
import { poserLInventaire } from '../../engine/items/pose';

/** La référence `ref` à une entrée de `def` (`quoi` la nomme), vérifiée sous `cat` : l'id désigne une entrée, la
 *  spécialisation est admise par la porte des spécialisations (`refusDeSpec`). Un scénario s'écrit en ids : une faute de
 *  frappe lève au lieu d'inventer une entrée. */
function verifiee(quoi: string, type: 'skill' | 'talent', def: object | undefined, ref: RefDesignee, cat: Catalogue): RefDesignee {
  if (!def) throw new Error(`${quoi} : « ${ref.id} » n'est l'id d'aucune entrée`);
  const refus = ref.spec === undefined ? null : refusDeSpec(type, ref.id, ref.spec, cat);
  if (refus) throw new Error(`${quoi} : « ${ref.spec} » refusée pour « ${ref.id} » (${refus})`);
  return ref;
}

/** Monte (ou ajoute) la Compétence `ref` (ids) à un niveau d'avances donné. */
export function boostSkill(c: Combatant, ref: RefDesignee, characteristic: CharKey, advances: number, cat: Catalogue): void {
  const { id: skillId, spec } = verifiee('boostSkill', 'skill', entreeDe('skills', ref.id, cat), ref, cat);
  const s = c.skills.find((x) => refCouvre({ id: skillId, spec }, x));
  if (s) s.advances = Math.max(s.advances, advances);
  else c.skills.push({ id: skillId, spec, characteristic, advances } as SkillInstance);
}

export const setChars = (c: Combatant, over: Partial<Record<CharKey, number>>): void => {
  for (const k of CHAR_KEYS) { const v = over[k]; if (v !== undefined) c.characteristics[k] = v; }
};

/** Ajoute les Talents `refs` (ids) sans doublon. */
export function addTalents(c: Combatant, refs: RefDesignee[], cat: Catalogue): void {
  for (const ref of refs) {
    const { id, spec } = verifiee('addTalents', 'talent', entreeDe('talents', ref.id, cat), ref, cat);
    if (!c.talents.some((t) => t.id === id && memeSpecialisation(t.spec, spec))) acquerirTalent(c, { id, spec }, cat);
  }
}

/** IDS des sorts d'une famille (`famille`), et, pour l'Arcane, de ses Domaines (`domain`, `null` : les sorts sans
 *  Domaine) — `c.spells` = ids (console → findSpellById). */
export const spellsOf = (cat: Catalogue, famille: string, domaines?: (string | null)[]): string[] =>
  collectionDuCatalogue('spells', cat).filter((s) => s.famille === famille && sortDeLEdition(s, cat) && (!domaines || domaines.includes(s.domain?.id ?? null))).map((s) => s.id);

/** Prêtre COMPLET d'un culte, bâti sur un pré-tiré prêtre neuf (ses objets aux ids de `idNeuf`) : Prière +
 *  Béni/Invocation (Culte) + TOUTES ses Bénédictions ET Miracles. */
export function makePriest(idNeuf: FabriqueDId, id: string, name: string, cult: string, chars: Partial<Record<CharKey, number>>, cat: Catalogue): Combatant {
  const p = herosDeScenario(idNeuf, 'pretre', cat);
  p.id = id; p.label = name;
  setChars(p, chars);
  p.fate = 3; p.fortune = 3;
  boostSkill(p, { id: 'priere' }, 'sociabilite', 50, cat);
  addTalents(p, [{ id: 'beni', spec: cult }, { id: 'invocation', spec: cult }], cat);
  const culte = entreeDe('gods', cult, cat);
  p.spells = [...(culte?.blessings ?? []), ...(culte?.miracles ?? [])]; // roster COMPLET du culte (data-driven)
  return p;
}

/** Domaines arcaniques d'une Haute Sorcière elfe, en ids de `domains.json`. */
const ARC_DOMAINS = ['feu', 'mort', 'cieux', 'bete', 'vie'];

/**
 * Haute Sorcière elfe MULTI-DOMAINE + Nécromancie (invocations) — arsenal arcane COMPLET (Magie mineure,
 * Arcanes communs, ses Domaines et la Nécromancie, chacun son talent Magie des Arcanes). Self-contained (tire son
 * propre pré-tiré sorcier).
 */
export function makeSorceress(idNeuf: FabriqueDId, id: string, name: string, pos: { x: number; y: number }, cat: Catalogue): Combatant {
  const sorc = herosDeScenario(idNeuf, 'sorcier', cat);
  sorc.id = id;
  sorc.label = name;
  setChars(sorc, { intelligence: 75, 'force-mentale': 70, agilite: 58, dexterite: 52, initiative: 62, endurance: 45 });
  poserLesBlessures(sorc, blessuresPosees(sorc, undefined, undefined, cat));
  sorc.fate = 4; sorc.fortune = 4; sorc.resilience = 3; sorc.resolve = 3;
  boostSkill(sorc, { id: 'langue', spec: 'magick' }, 'intelligence', 55, cat);
  for (const dom of ARC_DOMAINS) boostSkill(sorc, { id: 'focalisation', spec: dom }, 'force-mentale', 40, cat);
  addTalents(sorc, [{ id: 'magie-mineure' }, ...[...ARC_DOMAINS, 'necromancie'].map((spec) => ({ id: 'magie-des-arcanes', spec }))], cat);
  sorc.spells = [
    ...spellsOf(cat, 'mineure'),
    ...spellsOf(cat, 'arcane', [null, ...ARC_DOMAINS, 'necromancie']),
  ];
  sorc.appearance = { species: especeDApparence('hauts-elfes'), sex: 'F' };
  sorc.species = 'hauts-elfes';
  sorc.pos = { ...pos };
  return sorc;
}

/**
 * Prêtre-guerrier FRÉNÉTIQUE (flagellant) : prêtre complet d'un culte + Frénésie + grande hache à deux
 * mains + Caractéristiques de combat — teste l'arbitrage IA invoquer/enchanter PUIS charger en Frénésie.
 */
export function makeFlagellant(idNeuf: FabriqueDId, id: string, name: string, cult: string, chars: Partial<Record<CharKey, number>>, pos: { x: number; y: number }, cat: Catalogue): Combatant {
  const f = makePriest(idNeuf, id, name, cult, chars, cat);
  addTalents(f, [{ id: 'frenesie' }], cat);
  boostSkill(f, { id: 'corps-a-corps', spec: 'armes-d-hast' }, 'capacite-de-combat', 45, cat);
  const axe = itemFromTrappingById('hache-d-armes', idNeuf, undefined, contexteDeNaissanceDObjet(f, cat), cat);
  if (axe) {
    poserLInventaire(f, [...(f.items ?? []), axe] as ItemInstance[]);
    recomputeLoadout(f, cat);
  }
  f.pos = { ...pos };
  return f;
}

/** Une sorcière du Domaine `domaine` qui connaît `sorts` et accomplit un Rituel en deux ou trois Focalisations. */
export function lanceuse(idNeuf: FabriqueDId, id: string, label: string, domaine: string, sorts: string[], cat: Catalogue): Combatant {
  const { skills, ...sorciere } = HEROS_DE_SCENARIO.sorcier;
  const h = heroDeFiche({ ...sorciere, id, label, skills: skills.map((s) => (s.id === 'focalisation' ? { ...s, spec: domaine } : s)) }, idNeuf, cat);
  Object.assign(h, { spells: [...(h.spells ?? []), ...sorts], fate: 4, resilience: 3, ...(coeurDeLaPartie(cat) === '5e' && { progression: '5e' }) });
  h.xp = 2000;
  setChars(h, { intelligence: 80, 'force-mentale': 80, initiative: 50, endurance: 45 });
  poserLesBlessures(h, blessuresPosees(h, undefined, undefined, cat));
  boostSkill(h, { id: 'focalisation', spec: domaine }, 'force-mentale', 80, cat);
  boostSkill(h, { id: 'langue', spec: 'magick' }, 'intelligence', 40, cat);
  addTalents(h, [{ id: 'magie-des-arcanes', spec: domaine }], cat);
  // Cinq fois Harmonisation aethyrique, son maximum : deux ou trois Focalisations suffisent à un Rituel.
  for (let n = 0; n < 5; n++) acquerirTalent(h, { id: 'harmonisation-aethyrique' }, cat);
  return h;
}
