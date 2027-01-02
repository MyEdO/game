/**
 * Les familiers créés en donnée : ce que chaque Domaine sait créer, leur Talent d'empreinte, leurs deux carrières et
 * ce que leurs interdits laissent à compléter. VDM 82 l.23-30, l.110, VDM 83 l.81, l.102-126, l.198-266 ; #7465
 */
import { describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { careerCompletionAdvances, isCareerLevelComplete } from '../engine/advancement';
import { availableChars, candidatsDuSlot, designateSlot, designationsFor, parseRefKey, skillSlots, talentSlots } from '../engine/careerSlots';
import type { Combatant } from '../engine/types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { careersForSpecies } from './schemas/catalogue/carrieresAleatoires';
import { bibliothequeDe, collectionDuCatalogue, composer, entreeDe } from './schemas/catalogue/catalogue';
import { findEffectTableById } from './schemas/catalogue/effectTables';
import { levelsForCareer } from './schemas/catalogue/porteurs';
import { tableTotale } from '../lib/tableTotale';
import { refCouvre } from './schemas/grammaire/ref';

const cat = catalogueDuProcessus();
const COMBAT = 'familier-de-combat';
const POUVOIR = 'familier-de-pouvoir';
const SORTS = 'familier-de-sorts';

/** Les huit Domaines de Collège et leur Vent. VDM 82 l.26, VDM 83 l.112-126 */
const COLLEGES = { feu: 'Aqshy', cieux: 'Azyr', metal: 'Chamon', bete: 'Ghur', vie: 'Ghyran', lumiere: 'Hysh', mort: 'Shyish', ombres: 'Ulgu' };
/** Le Tableau des Domaines et familiers. VDM 82 l.26-30 */
const TABLEAU: Record<string, string[]> = {
  ...tableTotale(Object.keys(COLLEGES), () => [COMBAT, POUVOIR, SORTS]),
  sorcellerie: [POUVOIR],
  'magie-naturelle': [POUVOIR],
  necromancie: [COMBAT, POUVOIR],
  demonologie: [COMBAT, POUVOIR, SORTS],
};
/** La carrière de chaque familier créé. VDM 82 l.110, VDM 83 l.33 */
const CARRIERES = { [COMBAT]: COMBAT, [SORTS]: SORTS, [POUVOIR]: SORTS };

describe('ce que chaque Domaine sait créer', () => {
  const domaines = collectionDuCatalogue('domains', cat);

  it('suit le Tableau ligne par ligne, et aucun autre Domaine n’en crée (VDM 82 l.23-30)', () => {
    expect(Object.fromEntries(domaines.flatMap((d) => (d.formesDeFamilier ? [[d.id, d.formesDeFamilier.map((f) => f.creature.id)]] : [])))).toEqual(TABLEAU);
  });

  it('donne à chacun son apparence, celle du Vent ou de la ligne du Tableau, et à chaque Vent sa table de personnalité (VDM 82 l.23-63, l.112-179)', () => {
    const formes = domaines.flatMap((d) => (d.formesDeFamilier ?? []).map((f) => ({ d: d.id, desc: f.desc, species: f.appearance.species })));
    expect(formes).toHaveLength(31);
    for (const f of formes) expect([!!f.desc, !!entreeDe('planDeBestiaire', f.species, cat)], `${f.d} ${f.species}`).toEqual([true, true]);
    expect(domaines.filter((d) => d.tables?.personnaliteDuFamilier).map((d) => d.id).sort()).toEqual(Object.keys(COLLEGES).sort());
    for (const d of domaines) if (d.tables?.personnaliteDuFamilier) expect(findEffectTableById(d.tables.personnaliteDuFamilier, cat).entries.map((r) => r.min), d.id).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
  });

  it('empreint le familier du Vent de son Domaine, et d’aucun sans Vent parmi les huit (VDM 83 l.27, l.112-126)', () => {
    const empreints = domaines.flatMap((d) => (d.empreinte ? [[d.id, d.ventDeMagie, entreeDe('talents', d.empreinte.id, cat)!.label]] : []));
    expect(empreints.map(([id, vent]) => [id, vent]).sort()).toEqual(Object.entries(COLLEGES).sort());
    for (const [id, vent, label] of empreints) expect(label, id).toMatch(new RegExp(`^Empreint (de |d')${vent}$`));
  });
});

describe.each(['4e', '5e'] as const)('les carrières des familiers créés, cœur %s', (coeur) => {
  const sous = composer(bibliothequeDe(cat), { regles: {}, coeur });

  it('chaque familier créé a la sienne et elle seule ; aucune autre espèce ne les reçoit, restrictions ignorées comprises', () => {
    const siennes: Record<string, string[]> = {};
    for (const e of [undefined, ...collectionDuCatalogue('species', sous)]) for (const ignorer of [false, true]) {
      const offertes = careersForSpecies(e, ignorer, sous).map((c) => c.id);
      if (e && e.refChar.id in CARRIERES) expect(offertes, e.id).toEqual([CARRIERES[e.refChar.id as keyof typeof CARRIERES]]);
      else expect(offertes.filter((id) => id === COMBAT || id === SORTS), e?.id).toEqual([]);
      if (e && e.refChar.id in CARRIERES) siennes[e.refChar.id] = offertes;
    }
    expect(Object.keys(siennes).sort()).toEqual(Object.keys(CARRIERES).sort());
  });
});

/** Le familier de l'espèce `espece` au Niveau `niveau`, tout ce que ses interdits lui laissent acquis. */
function comble(refChar: keyof typeof CARRIERES, niveau: number) {
  const espece = collectionDuCatalogue('species', cat).find((e) => e.refChar.id === refChar)!;
  const carriere = CARRIERES[refChar];
  const niveaux = levelsForCareer(carriere, cat);
  const permis = (quoi: 'skills' | 'talents', cle: string) => {
    return !(espece.interdits?.[quoi] ?? []).some((r) => refCouvre(r, parseRefKey(cle)));
  };
  const c: Combatant = combattantDeTest({ species: espece.id, career: carriere, careerLevel: niveau, skills: [], talents: [] });
  const avances = careerCompletionAdvances(niveau, cat);
  const chars = availableChars(niveaux, niveau);
  c.charAdvances = tableTotale(chars, () => avances);
  const competences = skillSlots(niveaux, niveau, cat);
  const talents = talentSlots(niveaux, niveau, cat);
  const pris = new Set<string>();
  const tenir = (slots: typeof competences, quoi: 'skills' | 'talents') => slots.flatMap((s) => {
    const cle = candidatsDuSlot(s, cat).find((k) => permis(quoi, k) && !pris.has(k));
    if (cle === undefined) return [];
    pris.add(cle);
    const { id, spec } = parseRefKey(cle);
    if (s.needsChoice) expect(designateSlot(c, carriere, s, id, spec, slots, cat)).toEqual({ ok: true });
    return [{ id, ...(spec ? { spec } : {}) }];
  });
  c.skills = tenir(competences, 'skills').map((r) => ({ ...r, characteristic: 'intelligence', advances: avances }));
  c.talents = tenir(talents, 'talents').map(({ id, spec }) => ({ talentId: id, ...(spec ? { spec } : {}), times: 1 }));
  const opts = { skillSlots: competences, talentSlots: talents, careerChars: chars, designations: designationsFor(c, carriere, cat) };
  return { competences: c.skills.length, talents: c.talents.length, complet: isCareerLevelComplete(c, niveau, opts, cat) };
}

describe('chaque Niveau se complète malgré les interdits (LDB 07 l.124 ; VDM 83 l.81, l.173 ; VDM 13 l.24)', () => {
  /** Par Niveau : les Compétences offertes au cumul, puis les Talents du Niveau. */
  it.each([
    [COMBAT, [[10, 4], [15, 4], [19, 4], [21, 4]]],
    [SORTS, [[10, 4], [16, 4], [20, 4], [22, 4]]],
    [POUVOIR, [[8, 4], [14, 3], [18, 4], [20, 4]]],
  ] as const)('%s', (refChar, attendus) => {
    expect([1, 2, 3, 4].map((n) => comble(refChar, n))).toEqual(attendus.map(([competences, talents]) => ({ competences, talents, complet: true })));
  });
});
