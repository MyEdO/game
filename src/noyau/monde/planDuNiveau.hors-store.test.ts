/**
 * Le plan de carrière d'un archétype guide le plan conseillé d'un niveau (MyEdO/game#5600) : ses pas avant le
 * remplissage, son rang en départage, et ce que ses entrées et son exécuteur en font.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc } from '../banc.testkit';
import { buildHero, newDraft, withCareer, withSpecies } from '../creation/brouillon';
import { fillDraftDefaults } from '../creation/defauts';
import { buildAdvancementView } from './advancement';
import { offreDAchat, planDe, planDuNiveau, porterAuNiveau, porterParLeBudget, rangDansLePlan, suivreLePlan } from './planDuNiveau';
import { casesDuNiveau } from '../../engine/casesDeCarriere';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { modeleDe, type CleDeProgression } from '../../engine/modeleDeProgression';
import { brancherLeCatalogue } from '../../engine/policy';
import type { Combatant } from '../../engine/types';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import type { PlanDeCarriere } from '../../data/index';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Le plan de test d'une carrière de chasseur : un Talent offert au niveau 1 hors de l'ordre de la vue, un Talent par
 *  niveau jusqu'au 4, des Compétences et des Caractéristiques des niveaux 1 à 3 des deux éditions. */
const planDeTest = (carriere: string): PlanDeCarriere => ({
  id: carriere, type: 'plans-de-carriere', label: 'Chasseur de test', maison: 'Plan de test.', carriere: { id: carriere },
  talents: { 1: [{ id: 'trappeur' }], 2: [{ id: 'tir-precis' }], 3: [{ id: 'tir-mortel' }], 4: [{ id: 'tir-rapide' }] },
  competences: { 1: [{ id: 'perception' }, { id: 'escalade' }], 2: [{ id: 'calme' }, { id: 'perception' }], 3: [{ id: 'natation' }] },
  caracteristiques: { 1: ['endurance', 'agilite'], 2: ['capacite-de-tir'], 3: ['initiative'] },
} as PlanDeCarriere);

const CAT: Catalogue = catalogueAvec({ 'plans-de-carriere.json': [planDeTest('chasseur'), planDeTest('chasseur-5e')] });

/** Un chasseur humain du Reikland au niveau 1, créé selon `procedure`. */
const chasseur = (procedure: CleDeProgression): Combatant => buildHero(
  fillDraftDefaults(withCareer(withSpecies({ ...newDraft(4242), procedure }, 'humains-reiklander'), 'chasseur'), 'presentation'),
  fabriqueLocale('n1'),
);

const aLeTalent = (c: Combatant, id: string) => c.talents.some((t) => t.talentId === id);

describe('plan de carrière hors partie', () => {
  beforeEach(() => brancherLeCatalogue(() => CAT));
  afterEach(() => brancherLeCatalogue(null));

  it.each(['4e', '5e'] as const)('en %s, le Talent que le plan nomme au niveau 1 est pris par le plan du niveau et donné par porterAuNiveau', (procedure) => {
    const c = chasseur(procedure);
    expect(planDe(c)?.id).toBe(c.career);
    expect(aLeTalent(c, 'trappeur')).toBe(false);
    expect(planDuNiveau(c)).toContainEqual(expect.objectContaining({ genre: 'talent', ref: expect.objectContaining({ id: 'trappeur' }) }));
    expect(aLeTalent(porterAuNiveau(c, 2), 'trappeur')).toBe(true);
  });

  it.each(['4e', '5e'] as const)('en %s, porterAuNiveau 3 suit le plan : niveau atteint, PX exacts, cases au seuil, pas du plan sur des multiples de 5', (procedure) => {
    const c = chasseur(procedure);
    const porte = porterAuNiveau(c, 3);
    expect(porte.careerLevel).toBe(3);
    expect(porte.xp).toBe(c.xp);
    expect(['trappeur', 'tir-precis'].filter((id) => aLeTalent(porte, id))).toEqual(['trappeur', 'tir-precis']);
    const passage = modeleDe(porte).passage;
    if (passage.type === 'cases') {
      expect([1, 2].map((n) => casesDuNiveau(porte, porte.career ?? '', n))).toEqual(passage.seuils.slice(0, 2));
      expect(Object.values(porte.charAdvances ?? {}).filter((v) => v % 5 !== 0)).toEqual([]);
      expect(porte.skills.filter((s) => (s.advances ?? 0) % 5 !== 0)).toEqual([]);
    }
    const perception = porte.skills.find((s) => s.id === 'perception')?.advances ?? 0;
    expect(perception % 5).toBe(0);
    expect(perception).toBeGreaterThanOrEqual(10);
  });

  it('en 5e, le remplissage étale ses pas : aucune Compétence reprise au pas suivant tant qu’une offre retenue est moins avancée', () => {
    const c = chasseur('5e');
    const etapes = planDuNiveau(c);
    const cle = (x: (typeof etapes)[number]) => (x.genre === 'competence' ? `${x.ref.id}:${x.ref.spec ?? ''}` : x.genre === 'carac' ? x.id : x.genre);
    const reprises = etapes.filter((x, i) => x.genre === 'competence' && i > 0 && cle(etapes[i - 1]) === cle(x));
    expect(etapes.filter((x) => x.genre === 'competence').length).toBeGreaterThan(2);
    expect(reprises).toEqual([]);
  });

  it('en 5e, au niveau 4, sans seuil à remplir, porterParLeBudget prend le Talent que le plan nomme au niveau 4 (CRB 045 l.58)', () => {
    const c = porterAuNiveau(chasseur('5e'), 4);
    expect(aLeTalent(c, 'tir-rapide')).toBe(false);
    expect(aLeTalent(porterParLeBudget(c, 5000), 'tir-rapide')).toBe(true);
  });

  it.each(['4e', '5e'] as const)('en %s, porterParLeBudget garde un reliquat inférieur au coût de l’étape suivante du plan', (procedure) => {
    const c = chasseur(procedure);
    const porte = porterParLeBudget(c, 1500);
    const reliquat = porte.xp ?? 0;
    expect(reliquat).toBeGreaterThanOrEqual(0);
    const suivante = planDuNiveau(porte)[0];
    expect(suivante).toBeDefined();
    expect(reliquat).toBeLessThan(suivante.cout);
    expect((porte.careerLevel ?? 1) > 1 || porte.talents.length > c.talents.length).toBe(true);
  });
});

describe('rangDansLePlan', () => {
  it('un pas sans spécialisation nomme toute spécialisation, un pas spécialisé la sienne seule', () => {
    const plan = { ...planDeTest('chasseur'), competences: { 1: [{ id: 'projectiles' }, { id: 'savoir', spec: 'betes-sauvages' }] } } as PlanDeCarriere;
    expect(rangDansLePlan(plan, { genre: 'competence', ref: { id: 'projectiles', spec: 'fronde' } })).toBe(1);
    expect(rangDansLePlan(plan, { genre: 'competence', ref: { id: 'savoir', spec: 'betes-sauvages' } })).toBe(2);
    expect(rangDansLePlan(plan, { genre: 'competence', ref: { id: 'savoir', spec: 'loi' } })).toBeUndefined();
    expect(rangDansLePlan(plan, { genre: 'carac', id: 'agilite' })).toBe(4);
  });
});

describe('offreDAchat', () => {
  beforeEach(() => brancherLeCatalogue(() => CAT));
  afterEach(() => brancherLeCatalogue(null));

  it('offre l’Augmentation d’une Caractéristique de la carrière, aucune hors carrière', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    const c = { ...chasseur('4e'), xp: 5000 };
    banc.setState({ party: [c] });
    const { chars } = buildAdvancementView(banc.getState(), c);
    const [dedans, dehors] = [true, false].map((enCarriere) => chars.find((r) => r.inCareer === enCarriere)!.key);
    expect(offreDAchat(banc.getState(), c.id, { genre: 'carac', id: dedans })?.geste).toEqual({ verbe: 'acheterLaCaracteristique', args: [c.id, dedans] });
    expect(offreDAchat(banc.getState(), c.id, { genre: 'carac', id: dehors })).toBeNull();
  });
});

describe('suivreLePlan', () => {
  it('s’arrête au refus du niveau par le canal et le rend, les achats d’avant faits', () => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    const c = { ...chasseur('4e'), xp: 5000 };
    banc.setState({ party: [c] });
    const plan = planDuNiveau(c);
    expect(plan[plan.length - 1]?.genre).toBe('niveau');
    const r = suivreLePlan({
      etat: banc.getState,
      acheter: (a) => {
        if (a.genre === 'niveau') return 'Niveau refusé.';
        const offre = offreDAchat(banc.getState(), c.id, a);
        if (!offre || offre.refus) return offre?.refus ?? 'Non offert.';
        (banc.getState()[offre.geste.verbe] as (...args: unknown[]) => void)(...offre.geste.args);
        return null;
      },
    }, c.id);
    expect(r.refus).toBe('Niveau refusé.');
    expect(r.achats).toEqual(plan.slice(0, -1));
    const membre = banc.getState().party.find((h) => h.id === c.id)!;
    expect(membre.careerLevel).toBe(1);
    expect(membre.xp).toBe(5000 - r.cout);
  });
});
