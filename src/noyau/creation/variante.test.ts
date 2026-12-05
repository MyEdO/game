/**
 * La variante d'espèce à la création d'un héros (#6003) : l'étape `variante` offre les Facultatifs du profil standard de
 * l'espèce filtrés pour la création, les tire à graine fixe, et le héros assemblé porte la variante choisie (Trait porté en
 * direct, mutation attachée, Taille en Talent), jusque dans l'aller-retour de sa fiche. LDB 76 l.45 ; LDB 77 l.110
 */
import { describe, expect, it } from 'vitest';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import { refKey } from '../../engine/careerSlots';
import { cleDuTrait } from '../../engine/statEntry';
import type { Combatant } from '../../engine/types';
import { bibliothequeDe } from '../../data/schemas/catalogue/catalogue';
import { composerLaComposition, texteDuRefus, type Livre } from '../../data/schemas/catalogue/composition';
import { idDeFixtureSousCatalogue } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE } from '../../hote/catalogue.testkit';
import { catalogueDuBanc } from '../banc.testkit';
import {
  buildHero, newDraft, stepIds, tirerUneVariante, validateStep, variantesOffertes, withCareer, withSpecies, withVariante, type CreatorDraft,
} from './brouillon';
import { fillDraftDefaults } from './defauts';
import { ficheDeHerosDuBrouillon } from './ficheDuBrouillon';
import { pagesDeCreation } from './vueDeLaCreation';

const SOURCE = { book: 'livre-de-base', page: 1 };
const ESPECE = 'espece-a-variantes-de-test';
const ESPECE_SANS_OFFRE = 'espece-sans-offre-de-test';
const PROFIL = 'profil-a-variantes-de-test';
const HORS_CREATION = 'trait-hors-creation-de-test';
const ORDINAIRE = 'trait-ordinaire-de-test';
const PORTE = 'trait-porte-de-test';
const TAILLE = 'trait-de-taille-de-test';
const MUTATION = 'trait-de-mutation-de-test';
const TALENT_DE_TAILLE = 'talent-de-taille-de-test';
const MUTATION_PHYSIQUE = 'mutation-physique-de-test';
/** La Taille du Talent de fixture : aucun Talent de la base ne la porte, `talentDeLaTaille` rend donc le sien. */
const TAILLE_DU_TALENT = 'enorme';
type Entree = Readonly<Record<string, unknown>> & { readonly id: string };
const trait = (id: string, champs: object = {}): Entree => ({ id, type: 'traits', label: id, desc: 'Trait de test.', source: SOURCE, ...champs });

const [especeDeLaRecrue] = LIVRE_D_UNE_RECRUE['species.json'];
const espece = (id: string, champs: object = {}): Entree => ({ ...especeDeLaRecrue, id, label: id, profilStandard: { id: PROFIL }, traits: [{ id: PORTE }], ...champs });
const livre: Livre = {
  ...LIVRE_D_UNE_RECRUE,
  'traits.json': [trait(HORS_CREATION, { horsDeLaCreation: true }), trait(ORDINAIRE), trait(PORTE),
    trait(TAILLE, { specsSource: 'sizes' }), trait(MUTATION, { capabilities: { mutationAtSpawn: 'physique' } })],
  'talents.json': [{ id: TALENT_DE_TAILLE, type: 'talents', label: 'Talent de taille de test', max: 1, test: null, size: TAILLE_DU_TALENT, source: SOURCE }],
  'mutations.json': [{ id: MUTATION_PHYSIQUE, type: 'mutations', label: 'Mutation de test', desc: 'Mutation de test.', kind: 'physique', source: SOURCE }],
  'creatures.json': [{
    id: PROFIL, type: 'creatures', label: 'Profil à variantes', source: SOURCE, title: null, folder: null, char: {}, traits: [], skills: [],
    talents: [], trappings: [], spells: [], appearance: { species: ESPECE_DE_LA_RECRUE },
    optionals: [{ id: HORS_CREATION }, { id: PORTE }, { id: ORDINAIRE }, { id: TAILLE, arg: TAILLE_DU_TALENT }, { id: TAILLE, arg: 'minuscule' }, { id: MUTATION }],
  }],
  'species.json': [especeDeLaRecrue, espece(ESPECE, { offreSesVariantes: true }), espece(ESPECE_SANS_OFFRE)],
};
const base = catalogueDuBanc();
const catalogue = (variantes: boolean) => {
  const c = composerLaComposition(bibliothequeDe(base), {
    regles: { ...base.composition.regles, 'facultatifs-a-la-creation': variantes },
    modifications: { mutationTables: { physique: { entries: [{ id: idDeFixtureSousCatalogue('mutation', MUTATION_PHYSIQUE, undefined, base), min: 1, max: 100 }] } } },
    livre,
  });
  if (!c.ok) throw new Error(c.refus.map(texteDuRefus).join('\n'));
  return c.catalogue;
};
const cat = catalogue(true);
const sansLaRegle = catalogue(false);
const cle = (pose: object) => cleDuTrait(pose)!;

/** Le brouillon de l'espèce à variantes à la graine `graine`, à la carrière de la recrue. */
const brouillon = (graine: number, c = cat): CreatorDraft => withCareer(withSpecies(newDraft(graine, c), ESPECE), CARRIERE_DE_LA_RECRUE);
/** Le brouillon complet à la variante `facultatif`. */
const complet = (facultatif: string): CreatorDraft => fillDraftDefaults(withVariante(brouillon(4242), facultatif, cat), 'presentation', cat);
/** La première graine dont le tirage rend une variante (`pose`) ou aucune. */
const graineQui = (pose: boolean): number => {
  for (let g = 1; ; g++) if ((tirerUneVariante(brouillon(g), cat).variante !== null) === pose) return g;
};
const mecanique = (c: Combatant) => ({
  talents: c.talents.map((t) => [refKey(t.talentId, t.spec), t.times]).sort(),
  traits: (c.traits ?? []).map((t) => cle(t)).sort(),
  liveTraits: (c.liveTraits ?? []).map((t) => cle(t)).sort(),
  mutations: (c.mutations ?? []).map((m) => m.id).sort(),
  size: c.size,
});
/** La part de la fiche du brouillon complet à la variante ordinaire. */
const ficheAVariante = () => partDeLaFiche(ficheDeHerosDuBrouillon(complet(cle({ id: ORDINAIRE })), undefined, cat));
const allerRetour = (d: CreatorDraft): Combatant => {
  const fiche = partDeLaFiche(ficheDeHerosDuBrouillon(d, undefined, cat));
  expect(refusDeLaFiche(fiche, cat)).toBeUndefined();
  return heroDeFiche({ ...fiche, id: 'fiche', label: 'Fiche' }, fabriqueLocale('fiche'), cat);
};

describe('la variante d’espèce à la création (#6003)', () => {
  it('l’étape offre exactement les Facultatifs posables : ni marqué hors de la création, ni Taille sans Talent, ni Trait déjà porté', () => {
    expect(variantesOffertes(brouillon(1), cat).map(cle)).toEqual([{ id: ORDINAIRE }, { id: TAILLE, arg: TAILLE_DU_TALENT }, { id: MUTATION }].map(cle));
  });

  it('l’étape suit l’espèce : présente sous la règle, refusée tant que la variante n’est pas tranchée, effacée au changement d’espèce', () => {
    const d = brouillon(1);
    expect(stepIds(d, cat)).toContain('variante');
    expect(pagesDeCreation(d, cat)).toContain('variante');
    expect(validateStep(d, 'variante', cat)).not.toBeNull();
    expect(validateStep(withVariante(d, null, cat), 'variante', cat)).toBeNull();
    expect(withSpecies(withVariante(d, cle({ id: ORDINAIRE }), cat), ESPECE_DE_LA_RECRUE).variante).toBeUndefined();
  });

  it('le tirage est stable à graine fixe et suit la loi : une graine rend aucune variante, une autre une variante offerte', () => {
    const aucune = graineQui(false);
    const pose = graineQui(true);
    expect(tirerUneVariante(brouillon(aucune), cat).variante).toBeNull();
    const tiree = tirerUneVariante(brouillon(pose), cat).variante;
    expect(tirerUneVariante(brouillon(pose), cat).variante).toEqual(tiree);
    expect(variantesOffertes(brouillon(pose), cat).map(cle)).toContain(tiree!.facultatif);
  });

  it('les défauts tranchent la variante et valident chaque étape (invariant de `fillDraftDefaults`)', () => {
    const d = fillDraftDefaults(brouillon(7), 'presentation', cat);
    expect(d.variante).not.toBeUndefined();
    for (const id of stepIds(d, cat)) expect(validateStep(d, id, cat)).toBeNull();
  });

  it('le héros assemblé porte la variante dans `traits` et `liveTraits`', () => {
    const h = buildHero(complet(cle({ id: ORDINAIRE })), fabriqueLocale('h'), undefined, cat);
    expect(h.traits!.map((t) => t.id)).toEqual([PORTE, ORDINAIRE]);
    expect(h.liveTraits!.map((t) => t.id)).toEqual([ORDINAIRE]);
  });

  it('une mutation tirée au brouillon est attachée au héros', () => {
    const d = complet(cle({ id: MUTATION }));
    expect(d.variante!.mutation).toBe(MUTATION_PHYSIQUE);
    expect(buildHero(d, fabriqueLocale('h'), undefined, cat).mutations!.map((m) => m.id)).toEqual([MUTATION_PHYSIQUE]);
  });

  it('une Taille devient son Talent, et la Taille du héros', () => {
    const h = buildHero(complet(cle({ id: TAILLE, arg: TAILLE_DU_TALENT })), fabriqueLocale('h'), undefined, cat);
    expect(h.talents.map((t) => t.talentId)).toContain(TALENT_DE_TAILLE);
    expect([h.size, h.traits!.map((t) => t.id)]).toEqual([TAILLE_DU_TALENT, [PORTE]]);
  });

  it('l’aller-retour fiche → héros rend le même héros, Talents et Traits compris, pour une Taille comme pour une mutation', () => {
    for (const facultatif of [cle({ id: TAILLE, arg: TAILLE_DU_TALENT }), cle({ id: MUTATION })]) {
      const d = complet(facultatif);
      expect(mecanique(allerRetour(d))).toEqual(mecanique(buildHero(d, fabriqueLocale('b'), undefined, cat)));
    }
  });

  it('règle désactivée : aucune étape `variante`, et la création ne la tranche pas', () => {
    const d = brouillon(7, sansLaRegle);
    expect(stepIds(d, sansLaRegle)).not.toContain('variante');
    expect(fillDraftDefaults(d, 'presentation', sansLaRegle).variante).toBeUndefined();
  });

  it('la fiche d’une variante est refusée sous une espèce à profil qui n’offre pas ses variantes', () => {
    const { variante: _variante, ...sansVariante } = ficheAVariante();
    expect(refusDeLaFiche({ ...sansVariante, speciesId: ESPECE_SANS_OFFRE }, cat)).toBeUndefined();
    expect(refusDeLaFiche({ ...ficheAVariante(), speciesId: ESPECE_SANS_OFFRE }, cat)).toContain('variante');
  });

  it('la fiche d’une variante est refusée sous un catalogue sans la règle', () => {
    expect(refusDeLaFiche(ficheAVariante(), cat)).toBeUndefined();
    expect(refusDeLaFiche(ficheAVariante(), sansLaRegle)).toContain('variante');
  });
});
