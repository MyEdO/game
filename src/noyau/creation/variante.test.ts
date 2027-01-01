/**
 * La variante d'espèce à la création d'un héros (#6003) : l'étape `variante` offre les Facultatifs du profil standard de
 * l'espèce filtrés pour la création, et le héros assemblé porte la variante choisie (Trait porté en direct, Taille en
 * Talent), jusque dans l'aller-retour de sa fiche. Le tirage et la mutation passent par la porte des jets
 * (`variante.hors-store.test.ts`, #6048). LDB 76 l.45 ; LDB 77 l.109
 */
import { describe, expect, it } from 'vitest';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import { refKey } from '../../engine/careerSlots';
import { cleDuTrait } from '../../engine/statEntry';
import type { Combatant } from '../../engine/types';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE } from '../../hote/catalogue.testkit';
import {
  catalogueAVariantes, ESPECE, ESPECE_SANS_OFFRE, MUTATION, ORDINAIRE, PORTE, TAILLE, TAILLE_DU_TALENT, TALENT_DE_TAILLE,
} from '../../hote/varianteDEspece.testkit';
import { buildHero, stepIds, validateStep } from './choixDuBrouillon';
import { newDraft, variantesOffertes, withCareer, withSpecies, withVariante, type CreatorDraft } from './tiragesDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { ficheDeHerosDuBrouillon } from './ficheDuBrouillon';
import { pagesDeCreation } from './vueDeLaCreation';
import { careersForSpecies } from '../../data/schemas/catalogue/carrieresAleatoires';
import { especeDuModele } from '../../engine/modeleDeProgression';
import { variantesDeLEspece } from '../../engine/character';
import { catalogueDuJeu5e } from '../banc.testkit';

const cat = catalogueAVariantes(true);
const sansLaRegle = catalogueAVariantes(false);
const cle = (pose: object) => cleDuTrait(pose)!;

/** Le brouillon de l'espèce à variantes à la graine `graine`, à la carrière de la recrue. */
const brouillon = (graine: number, c = cat): CreatorDraft => withCareer(withSpecies(newDraft(graine, c), ESPECE), CARRIERE_DE_LA_RECRUE);
/** Le brouillon complet à la variante `facultatif`. */
const complet = (facultatif: string): CreatorDraft => brouillonAuxJets(withVariante(brouillon(4242), facultatif, cat), 'presentation', cat);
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

  it('les défauts tranchent la variante à aucune, sans rien tirer, et valident chaque étape (invariant de `remplirJusquAuTirage`)', () => {
    for (const d of [brouillon(7), withVariante(brouillon(7), cle({ id: MUTATION }), cat)]) {
      const rempli = brouillonAuxJets(d, 'presentation', cat);
      expect(rempli.variante, 'LDB 76 l.45 : un Facultatif s’ajoute, il ne se pose pas d’office').toBeNull();
      for (const id of stepIds(rempli, cat)) expect(validateStep(rempli, id, cat)).toBeNull();
    }
  });

  it('une variante à mutation choisie, sa mutation à tirer, refuse l’étape', () => {
    expect(validateStep(withVariante(brouillon(1), cle({ id: MUTATION }), cat), 'variante', cat)).not.toBeNull();
  });

  it('le héros assemblé porte la variante dans `traits` et `liveTraits`', () => {
    const h = buildHero(complet(cle({ id: ORDINAIRE })), fabriqueLocale('h'), undefined, cat);
    expect(h.traits!.map((t) => t.id)).toEqual([PORTE, ORDINAIRE]);
    expect(h.liveTraits!.map((t) => t.id)).toEqual([ORDINAIRE]);
  });

  it('une Taille devient son Talent, et la Taille du héros', () => {
    const h = buildHero(complet(cle({ id: TAILLE, arg: TAILLE_DU_TALENT })), fabriqueLocale('h'), undefined, cat);
    expect(h.talents.map((t) => t.talentId)).toContain(TALENT_DE_TAILLE);
    expect([h.size, h.traits!.map((t) => t.id)]).toEqual([TAILLE_DU_TALENT, [PORTE]]);
  });

  it('l’aller-retour fiche → héros rend le même héros, Talents et Traits compris, pour une Taille', () => {
    const d = complet(cle({ id: TAILLE, arg: TAILLE_DU_TALENT }));
    expect(mecanique(allerRetour(d))).toEqual(mecanique(buildHero(d, fabriqueLocale('b'), undefined, cat)));
  });

  it('règle désactivée : aucune étape `variante`, et la création ne la tranche pas', () => {
    const d = brouillon(7, sansLaRegle);
    expect(stepIds(d, sansLaRegle)).not.toContain('variante');
    expect(brouillonAuxJets(d, 'presentation', sansLaRegle).variante).toBeUndefined();
  });

  it('la fiche d’une variante est refusée sous une espèce à profil qui n’offre pas ses variantes', () => {
    const { variante: _variante, ...sansVariante } = ficheAVariante();
    expect(refusDeLaFiche({ ...sansVariante, speciesId: ESPECE_SANS_OFFRE }, cat)).toBeUndefined();
    expect(refusDeLaFiche({ ...ficheAVariante(), speciesId: ESPECE_SANS_OFFRE }, cat)).toEqual({ motif: 'ficheVarianteNonOfferte', variante: ficheAVariante().variante!.facultatif });
  });

  it('la fiche d’une mutation posée sur un Facultatif qui n’en porte pas est refusée', () => {
    expect(refusDeLaFiche({ ...ficheAVariante(), variante: { facultatif: cle({ id: ORDINAIRE }), mutation: 'une-mutation' } }, cat)).toEqual({ motif: 'ficheVarianteNonOfferte', variante: cle({ id: ORDINAIRE }) });
  });

  it('la fiche d’une variante est refusée sous un catalogue sans la règle', () => {
    expect(refusDeLaFiche(ficheAVariante(), cat)).toBeUndefined();
    expect(refusDeLaFiche(ficheAVariante(), sansLaRegle)).toEqual({ motif: 'ficheVarianteNonOfferte', variante: ficheAVariante().variante!.facultatif });
  });
});

describe('la fiche d’un héros 5e se relit sous son modèle (#6129)', () => {
  const crb = catalogueDuJeu5e({ 'creation-peuples-du-bestiaire': true, 'facultatifs-a-la-creation': true });
  const GOBELIN = 'gobelins';
  const VENIN = cle({ id: 'venin' });
  const gobelin = brouillonAuxJets(withVariante(withCareer(withSpecies(newDraft(4242, crb), GOBELIN), careersForSpecies(especeDuModele('5e', GOBELIN, crb)!, false, crb)[0].id), VENIN, crb), 'presentation', crb);
  const fiche = partDeLaFiche(ficheDeHerosDuBrouillon(gobelin, undefined, crb));

  it('prémisse : seul le profil du CRB offre la variante', () => {
    const offertes = (modele: '4e' | '5e') => variantesDeLEspece(especeDuModele(modele, GOBELIN, crb)!, crb).map((p) => cle(p));
    expect([offertes('4e').includes(VENIN), offertes('5e').includes(VENIN)]).toEqual([false, true]);
  });

  it('la fiche écrite du brouillon est admise et rend le même héros, à la même variante', () => {
    expect(refusDeLaFiche(fiche, crb)).toBeUndefined();
    const relu = heroDeFiche({ ...fiche, id: 'fiche', label: 'Fiche' }, fabriqueLocale('fiche'), crb);
    const bati = buildHero(gobelin, fabriqueLocale('b'), undefined, crb);
    const lu = (h: Combatant) => ({ ...mecanique(h), progression: h.progression, movement: h.movement, characteristics: h.characteristics, fate: h.fate });
    expect(lu(relu)).toEqual(lu(bati));
    expect([relu.progression, relu.liveTraits!.map(cle)]).toEqual(['5e', [VENIN]]);
  });

  it('la même fiche sans son modèle est lue sous le LDB, et refusée', () => {
    const { progression: _progression, ...ldb } = fiche;
    expect(refusDeLaFiche(ldb, crb)).toEqual({ motif: 'ficheVarianteNonOfferte', variante: VENIN });
  });
});
