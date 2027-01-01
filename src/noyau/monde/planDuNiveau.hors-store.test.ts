/**
 * Le plan de carrière d'un archétype guide le plan conseillé d'un niveau (MyEdO/game#5600) : ses pas avant le
 * remplissage, son rang en départage, et ce que ses entrées et son exécuteur en font.
 */
import type { PlanDeCarriere } from '../../data/collections';
import { careersForSpecies } from '../../data/schemas/catalogue/carrieresAleatoires';
import { afterEach, beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { ouvrirLeBanc } from '../banc.testkit';
import { buildHero } from '../creation/choixDuBrouillon';
import { careerTalentOptions, withCareerTalent } from '../creation/brouillon';
import { newDraft, withCareer, withSpecies } from '../creation/tiragesDuBrouillon';
import { brouillonAuxJets } from '../creation/remplir.testkit';
import { buildAdvancementView } from './advancement';
import {
  HORS_COMBAT, equipementDuPlan, equipementManquant, estUnTalentDePriere, offreDAchat, pasDuPlan, planDe, planDuNiveau, pointsDe, porterAuNiveau, porterParLeBudget, rangDansLePlan, suivreLePlan,
  type AchatAuNoyau, type AchatDObjet, type SelectionDuJeu,
} from './planDuNiveau';
import { herosDeLEngagement } from '../creation/engagement';
import { remettreEtPorter } from '../remiseDObjets';
import { bourseOf } from '../../engine/bourse';
import { casesDuNiveau } from '../../engine/casesDeCarriere';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { chargeLArme, libelleMunitionRequise } from '../../engine/items/munitions';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { fromBrass, toBrass, type Money } from '../../engine/money';
import { prixDAchat } from '../etalDuMarchand';
import { canalDuNoyau } from '../delegationDuPlan';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { modeleDe, type CleDeProgression } from '../../engine/modeleDeProgression';
import { brancherLeCatalogue, resetRule, setRule } from '../../engine/policy';
import type { Combatant } from '../../engine/types';
import { niveauAcheve } from '../../engine/advancement';
import { refKey, talentMaxReached } from '../../engine/careerSlots';
import { catalogueAvec } from '../../data/catalogueAvec.testkit';
import { findTrappingById, plansDeCarriere, species } from '../../data/index';
import { refCouvre, type RefDesignee } from '../../data/schemas/grammaire/ref';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { casterTalents, learnableSpells, spellCost, talentOuvre } from '../../engine/grimoire';
import { effectiveChar } from '../../engine/characteristics';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { corruptionThreshold } from '../../engine/corruption';
import { nomDe } from '../../engine/nom';
import { simulerAchatsDeProgression, type GesteDAchatDeProgression } from '../progressionDuHeros';
import { sourceDeLaGraine } from '../rollSeam';

/** Le plan de test d'une carrière de chasseur : un Talent offert au niveau 1 hors de l'ordre de la vue, un Talent par
 *  niveau jusqu'au 4, des Compétences et des Caractéristiques des niveaux 1 à 3 des deux éditions. */
const planDeTest = (carriere: string): PlanDeCarriere => ({
  id: carriere, type: 'plans-de-carriere', label: 'Chasseur de test', maison: 'Plan de test.', carriere: { id: carriere },
  talents: { 1: [{ id: 'trappeur' }], 2: [{ id: 'tir-precis' }], 3: [{ id: 'tir-mortel' }], 4: [{ id: 'tir-rapide' }] },
  skills: { 1: [{ id: 'perception' }, { id: 'escalade' }], 2: [{ id: 'calme' }, { id: 'perception' }], 3: [{ id: 'natation' }] },
  characteristics: { 1: ['endurance', 'agilite'], 2: ['capacite-de-tir'], 3: ['initiative'] },
  equipement: {},
} as PlanDeCarriere);

const CAT: Catalogue = catalogueAvec({ 'plans-de-carriere.json': [planDeTest('chasseur'), planDeTest('chasseur-5e')] });

/** Un chasseur humain du Reikland au niveau 1, créé selon `procedure`. */
const chasseur = (procedure: CleDeProgression): Combatant => buildHero(
  brouillonAuxJets(withCareer(withSpecies({ ...newDraft(4242), procedure }, 'humains-reiklander'), 'chasseur'), 'presentation'),
  fabriqueLocale('n1'),
);

const aLeTalent = (c: Combatant, id: string) => c.talents.some((t) => t.talentId === id);

/** La fabrique des ids des objets remis hors partie. */
const IDS = fabriqueLocale('p');
const SANS_ARGENT: Money = { gold: 0, silver: 0, brass: 0 };
const coutDu = (etapes: ReturnType<typeof planDuNiveau>) => etapes.reduce((s, x) => s + x.cout, 0);

describe('plan de carrière hors partie', () => {
  beforeEach(() => brancherLeCatalogue(() => CAT));
  afterEach(() => brancherLeCatalogue(null));

  it.each(['4e', '5e'] as const)('en %s, le Talent que le plan nomme au niveau 1 est pris par le plan du niveau et donné par porterAuNiveau', (procedure) => {
    const c = chasseur(procedure);
    expect(planDe(c)?.id).toBe(c.career);
    expect(aLeTalent(c, 'trappeur')).toBe(false);
    expect(planDuNiveau(c, sourceDeLaGraine)).toContainEqual(expect.objectContaining({ genre: 'talent', ref: expect.objectContaining({ id: 'trappeur' }) }));
    expect(aLeTalent(porterAuNiveau(c, 2, IDS, sourceDeLaGraine), 'trappeur')).toBe(true);
  });

  it.each(['4e', '5e'] as const)('en %s, porterAuNiveau 3 suit le plan : niveau atteint, PX exacts, cases au seuil, pas du plan sur des multiples de 5', (procedure) => {
    const c = chasseur(procedure);
    const porte = porterAuNiveau(c, 3, IDS, sourceDeLaGraine);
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
    const etapes = planDuNiveau(c, sourceDeLaGraine);
    const cle = (x: (typeof etapes)[number]) => (x.genre === 'competence' ? `${x.ref.id}:${x.ref.spec ?? ''}` : x.genre === 'carac' ? x.id : x.genre);
    const reprises = etapes.filter((x, i) => x.genre === 'competence' && i > 0 && cle(etapes[i - 1]) === cle(x));
    expect(etapes.filter((x) => x.genre === 'competence').length).toBeGreaterThan(2);
    expect(reprises).toEqual([]);
  });

  it('en 5e, au niveau 4, sans seuil à remplir, porterParLeBudget prend le Talent que le plan nomme au niveau 4 (CRB 045 l.58)', () => {
    const c = porterAuNiveau(chasseur('5e'), 4, IDS, sourceDeLaGraine);
    expect(aLeTalent(c, 'tir-rapide')).toBe(false);
    expect(aLeTalent(porterParLeBudget(c, { px: 5000, argent: SANS_ARGENT }, IDS, sourceDeLaGraine), 'tir-rapide')).toBe(true);
  });

  it.each(['4e', '5e'] as const)('en %s, porterParLeBudget garde un reliquat inférieur au coût de l’étape suivante du plan', (procedure) => {
    const c = chasseur(procedure);
    const porte = porterParLeBudget(c, { px: 1500, argent: SANS_ARGENT }, IDS, sourceDeLaGraine);
    const reliquat = porte.xp ?? 0;
    expect(reliquat).toBeGreaterThanOrEqual(0);
    const suivante = planDuNiveau(porte, sourceDeLaGraine)[0];
    expect(suivante).toBeDefined();
    expect(reliquat).toBeLessThan(suivante.cout);
    expect((porte.careerLevel ?? 1) > 1 || porte.talents.length > c.talents.length).toBe(true);
  });
});

describe('rangDansLePlan', () => {
  it('un pas sans spécialisation nomme toute spécialisation, un pas spécialisé la sienne seule', () => {
    const plan = { ...planDeTest('chasseur'), skills: { 1: [{ id: 'projectiles' }, { id: 'savoir', spec: 'betes-sauvages' }] } } as PlanDeCarriere;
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
    const plan = planDuNiveau(c, sourceDeLaGraine);
    expect(plan[plan.length - 1]?.genre).toBe('niveau');
    const r = suivreLePlan({
      etat: banc.getState,
      acheter: (a) => {
        if (a.genre === 'niveau' || a.genre === 'objet') return `${a.genre} refusé.`;
        const offre = offreDAchat(banc.getState(), c.id, a);
        if (!offre || offre.refus) return offre?.refus ?? 'Non offert.';
        (banc.getState()[offre.geste.verbe] as (...args: unknown[]) => void)(...offre.geste.args);
        return null;
      },
    }, c.id, (jet) => jet.graine);
    expect(r.refus).toBe('niveau refusé.');
    expect(r.achats).toEqual(plan.slice(0, -1));
    const membre = banc.getState().party.find((h) => h.id === c.id)!;
    expect(membre.careerLevel).toBe(1);
    expect(membre.xp).toBe(5000 - r.cout);
  });
});

describe('au dernier niveau, son plan achevé, le héros progresse encore dans sa carrière (MyEdO/game#7875 ; LDB 07 l.133 ; CRB 045 l.25)', () => {
  beforeEach(() => brancherLeCatalogue(() => CAT));
  afterEach(() => brancherLeCatalogue(null));

  const PLAN = planDeTest('chasseur');
  const budget = (c: Combatant, px: number, selection?: SelectionDuJeu) => porterParLeBudget(c, { px, argent: SANS_ARGENT }, IDS, sourceDeLaGraine, undefined, selection);
  /** Un chasseur au niveau 4, les étapes de son plan conseillé achetées, sans PX. */
  const auSommet = (procedure: CleDeProgression): Combatant => {
    const c = porterAuNiveau({ ...chasseur(procedure), xp: 0 }, 4, IDS, sourceDeLaGraine);
    return budget(c, coutDu(planDuNiveau(c, sourceDeLaGraine)));
  };
  const nomme = (a: Parameters<SelectionDuJeu>[0]) => a.genre !== 'objet' && rangDansLePlan(PLAN, a) !== undefined;

  it.each(['4e', '5e'] as const)('en %s, son plan est d’une étape, la moins chère de celles que nomme son plan de carrière, puis hors de lui la moins chère de sa carrière', (procedure) => {
    const h = auSommet(procedure);
    expect(h.xp).toBe(0);
    const [etape, ...reste] = planDuNiveau(h, sourceDeLaGraine);
    expect(reste).toEqual([]);
    expect(etape.genre !== 'niveau' && nomme(etape)).toBe(true);
    const seule = (selection: SelectionDuJeu) => pasDuPlan(PLAN).flatMap(({ achat }) => planDuNiveau(h, sourceDeLaGraine, (a) => selection(a) && a.genre === achat.genre
      && (a.genre === 'carac' || a.genre === 'sort' ? 'id' in achat && a.id === achat.id : 'ref' in achat && a.ref.id === achat.ref.id))).map((x) => x.cout);
    expect(etape.cout).toBe(Math.min(...seule(() => true)));
    const [horsDuPlan] = planDuNiveau(h, sourceDeLaGraine, (a) => !nomme(a));
    expect(horsDuPlan.genre !== 'niveau' && nomme(horsDuPlan)).toBe(false);
    expect(horsDuPlan.cout).toBe(Math.min(...(['talent', 'competence', 'carac'] as const).flatMap((genre) => planDuNiveau(h, sourceDeLaGraine, (a) => !nomme(a) && a.genre === genre)).map((x) => x.cout)));
  });

  it.each(['4e', '5e'] as const)('en %s, porterParLeBudget dépense jusqu’à la première étape trop chère', (procedure) => {
    const porte = budget(auSommet(procedure), 4000);
    expect(porte.xp).toBeLessThan(planDuNiveau(porte, sourceDeLaGraine)[0].cout);
    expect(porte.xp).toBeLessThan(2000);
  });

  it.each(['4e', '5e'] as const)('en %s, suivreLePlan dépense plusieurs étapes puis rend le refus de PX de la suivante', (procedure) => {
    const banc = ouvrirLeBanc({ catalogue: CAT });
    const c = { ...auSommet(procedure), xp: 4000 };
    banc.setState({ party: [c] });
    const r = suivreLePlan(canalDuNoyau(banc.getState(), banc.getState, c.id), c.id, (jet) => jet.graine, (a) => a.genre !== 'objet');
    const [apres] = banc.getState().party;
    expect(r.achats.length).toBeGreaterThan(1);
    expect(apres.xp).toBe(4000 - r.cout);
    expect(apres.xp).toBeLessThan(planDuNiveau(apres, sourceDeLaGraine)[0].cout);
    expect(r.refus).toMatchObject({ motif: 'pxInsuffisantsDuHeros' });
  });

  it('en 4e, porterAuNiveau achève le dernier niveau sans une étape de plus : la dernière étape du plan est celle qui l’achève', () => {
    const c = porterAuNiveau({ ...chasseur('4e'), xp: 0 }, 4, IDS, sourceDeLaGraine);
    const acheve = (h: Combatant) => niveauAcheve(h, 'chasseur', 4);
    const plan = planDuNiveau(c, sourceDeLaGraine);
    expect([plan.slice(0, -1), plan].map((etapes) => acheve(budget(c, coutDu(etapes))))).toEqual([false, true]);
    const porte = porterAuNiveau(c, 4, IDS, sourceDeLaGraine, undefined, undefined, true);
    const { charAdvances, skills, talents } = auSommet('4e');
    expect(porte).toMatchObject({ xp: 0, charAdvances, skills, talents });
  });

  it.each(['4e', '5e'] as const)('en %s, un Talent se reprend jusqu’à son maximum, puis ne revient pas', (procedure) => {
    const ref = { id: 'robuste' };
    const seul: SelectionDuJeu = (a) => a.genre === 'talent' && a.ref.id === ref.id;
    const h = auSommet(procedure);
    expect(talentMaxReached(h, ref.id), 'prémisse : sous son maximum').toBe(false);
    expect(planDuNiveau(h, sourceDeLaGraine, seul)).toMatchObject([{ genre: 'talent', ref, fois: 1 }]);
    const porte = budget(h, 50_000, seul);
    expect(talentMaxReached(porte, ref.id)).toBe(true);
    expect(planDuNiveau(porte, sourceDeLaGraine, seul)).toEqual([]);
  });

  it('une Caractéristique que le noyau refuse cède à la suivante', () => {
    const h = auSommet('5e');
    const comble: Combatant = { ...h, charAdvances: { ...h.charAdvances, endurance: 500 } };
    expect(buildAdvancementView({ ...HORS_COMBAT, catalogue: CAT }, comble).chars.find((r) => r.key === 'endurance')?.nextCost, 'prémisse : table épuisée').toBeNull();
    expect(planDuNiveau(comble, sourceDeLaGraine, (a) => a.genre === 'carac' && (a.id === 'endurance' || a.id === 'initiative'))).toMatchObject([{ genre: 'carac', id: 'initiative' }]);
  });
});

describe('plans de carrière livrés', () => {
  const lanceur = (id: string) => entreeDe('talents', id, catalogueDuProcessus())?.combat?.castingKind !== undefined;
  /** Un héros de niveau 1 de la carrière que `plan` vise, d'une espèce qui y accède, créé selon `procedure`, d'id `id` ;
   *  son Talent de carrière : `talent`, celui que la création pose (`'défaut'`), ou le premier que ni le plan ni un
   *  lanceur ne nomme (`'hors du plan'`). MyEdO/game#6622 */
  const recrue = (plan: PlanDeCarriere, procedure: CleDeProgression, talent: 'défaut' | 'hors du plan' | RefDesignee = 'défaut', id?: string): Combatant => {
    const espece = species.find((s) => careersForSpecies(s, false, catalogueDuProcessus()).some((k) => k.id === plan.carriere.id));
    if (!espece) throw new Error(`${plan.id} : aucune espèce n'accède à la carrière ${plan.carriere.id}`);
    const d = withCareer(withSpecies({ ...newDraft(4242), procedure }, espece.id), plan.carriere.id);
    const nommes = pasDuPlan(plan).flatMap((p) => (p.achat.genre === 'talent' ? [p.achat.ref] : []));
    const horsDuPlan = () => careerTalentOptions(d).flatMap((o) => o.choices ?? (o.selected ? [o.selected] : []))
      .find((o) => !lanceur(o.id) && !nommes.some((n) => refCouvre(n, o)));
    const c = buildHero(brouillonAuxJets(talent === 'défaut' ? d : withCareerTalent(d, talent === 'hors du plan' ? horsDuPlan() : talent), 'presentation'), fabriqueLocale('n1'));
    return id === undefined ? c : { ...c, id };
  };
  const possede = (c: Combatant, ref: { id: string; spec?: string }) => c.talents.some((t) => refCouvre(ref, { id: t.talentId, spec: t.spec }));
  /** Le pas `p` du plan est-il atteint chez `c` ? */
  const atteint = (c: Combatant, { achat, cible }: ReturnType<typeof pasDuPlan>[number]): boolean => {
    switch (achat.genre) {
      case 'talent': return c.talents.filter((t) => refCouvre(achat.ref, { id: t.talentId, spec: t.spec })).reduce((n, t) => n + t.times, 0) >= cible;
      case 'sort': return (c.spells ?? []).includes(achat.id);
      case 'competence': return c.skills.some((s) => refCouvre(achat.ref, s) && s.advances >= cible);
      case 'carac': return pointsDe(c, { genre: 'carac', id: achat.id }) >= cible;
    }
  };
  const nommeUnDieuSansSpec = (plan: PlanDeCarriere) => pasDuPlan(plan).some((p) => p.achat.genre === 'talent' && !p.achat.ref.spec && estUnTalentDePriere(p.achat.ref.id));
  const prenantMagieMineure = (plan: PlanDeCarriere) => pasDuPlan(plan, 1).flatMap((p) => (p.achat.genre === 'talent' && entreeDe('talents', p.achat.ref.id, catalogueDuProcessus())?.combat?.castingKind === 'mineure' ? [p.achat.ref.id] : []))[0];

  it.each(plansDeCarriere.flatMap((plan) => (['4e', '5e'] as const).flatMap((procedure) => (['défaut', 'hors du plan'] as const).map((talent) => [plan.id, procedure, talent, plan] as const))))(
    '%s en %s, Talent de carrière %s : le Talent que le plan nomme au niveau n est pris par le plan du niveau et possédé au niveau suivant ; porté par le budget de son plan au niveau 4, chaque pas du plan est atteint et chaque Talent de lanceur connaît un sort qu’il ouvre (MyEdO/game#6622)',
    (_id, procedure, talent, plan) => {
      let h = recrue(plan, procedure, talent);
      expect(planDe(h)?.id).toBe(plan.id);
      const ecarts: string[] = [];
      for (let n = 1; n <= 4; n++) {
        const etapes = planDuNiveau(h, sourceDeLaGraine);
        const pris = etapes.flatMap((e) => (e.genre === 'talent' ? [e.ref] : []));
        const apres = n < 4 ? porterAuNiveau(h, n + 1, IDS, sourceDeLaGraine) : porterParLeBudget(h, { px: coutDu(etapes), argent: SANS_ARGENT }, IDS, sourceDeLaGraine);
        for (const vise of plan.talents[String(n) as keyof PlanDeCarriere['talents']] ?? []) {
          const nom = `niveau ${n}, ${refKey(vise.id, vise.spec)}`;
          if (!possede(h, vise) && !pris.some((r) => refCouvre(vise, r))) ecarts.push(`${nom} absent du plan du niveau`);
          if (!possede(apres, vise)) ecarts.push(`${nom} non possédé au niveau suivant`);
        }
        h = apres;
      }
      expect(h.careerLevel).toBe(4);
      ecarts.push(...pasDuPlan(plan).filter((p) => !atteint(h, p)).map((p) => `niveau ${p.niveau}, ${JSON.stringify(p.achat)} (cible ${p.cible}) non atteint`));
      for (const t of casterTalents(h)) {
        if (!(h.spells ?? []).some((id) => talentOuvre(t, entreeDe('spells', id, catalogueDuProcessus())!))) ecarts.push(`${refKey(t.talentId, t.spec)} sans sort inclus`);
      }
      expect(ecarts).toEqual([]);
    },
  );

  it.each(plansDeCarriere.filter(nommeUnDieuSansSpec).map((plan) => [plan.id, plan] as const))(
    '%s : l’Invocation suit le dieu du Béni, un Miracle de ce dieu est connu au niveau 3, et plusieurs héros tirent plus d’un dieu (LDB 10 l.109, l.623)',
    (_id, plan) => {
      const dieux = new Set<string>();
      const ecarts: string[] = [];
      for (let k = 0; k < 8; k++) {
        const porte = porterAuNiveau(recrue(plan, '4e', 'hors du plan', `heros-${k}`), 3, IDS, sourceDeLaGraine);
        const specDe = (id: string) => porte.talents.find((t) => t.talentId === id)?.spec;
        const dieu = specDe('beni');
        if (!dieu || specDe('invocation') !== dieu) ecarts.push(`heros-${k} : Béni ${dieu}, Invocation ${specDe('invocation')}`);
        if (!(porte.spells ?? []).some((id) => (entreeDe('gods', dieu ?? '', catalogueDuProcessus())?.miracles as readonly string[] | undefined)?.includes(id))) ecarts.push(`heros-${k} : aucun Miracle de ${dieu}`);
        if (dieu) dieux.add(dieu);
      }
      expect(ecarts).toEqual([]);
      expect(dieux.size).toBeGreaterThan(1);
    },
  );

  describe.each(plansDeCarriere.filter((plan) => prenantMagieMineure(plan)).map((plan) => [plan.id, plan] as const))('%s : Magie mineure au plan du niveau 1 (LDB 10 l.711)', (_id, plan) => {
    const magie = prenantMagieMineure(plan)!;
    const sortsMineursGratuits = (etapes: ReturnType<typeof planDuNiveau>) =>
      etapes.filter((x) => x.genre === 'sort' && x.cout === 0 && entreeDe('spells', x.id, catalogueDuProcessus())?.famille === 'mineure');

    it('le plan du niveau 1 l’achète, suivie d’autant de sorts mineurs à 0 PX que le Bonus de Force Mentale', () => {
      const c = recrue(plan, '4e', 'hors du plan');
      const etapes = planDuNiveau(c, sourceDeLaGraine);
      const i = etapes.findIndex((x) => x.genre === 'talent' && x.ref.id === magie);
      expect(i).toBeGreaterThanOrEqual(0);
      const bfm = Math.max(1, Math.floor(effectiveChar(c, 'force-mentale') / 10));
      const suivants = etapes.slice(i + 1, i + 1 + bfm);
      expect(suivants.map((x) => [x.genre, x.cout])).toEqual(Array.from({ length: bfm }, () => ['sort', 0]));
      expect(sortsMineursGratuits(etapes)).toHaveLength(bfm);
    });

    it('un héros qui la tient de sa création ne rachète ni elle ni un sort gratuit', () => {
      const c = recrue(plan, '4e', { id: magie });
      expect(c.talents.some((t) => t.talentId === magie)).toBe(true);
      const etapes = planDuNiveau(c, sourceDeLaGraine);
      expect(etapes.some((x) => x.genre === 'talent' && x.ref.id === magie)).toBe(false);
      expect(sortsMineursGratuits(etapes)).toEqual([]);
    });

    it('la Force Mentale relevée après son achat n’ouvre aucun sort gratuit neuf, ni à l’achat ni au plan (LDB 10 l.711)', () => {
      const porte = porterAuNiveau(recrue(plan, '4e', 'hors du plan'), 2, IDS, sourceDeLaGraine);
      const releve: Combatant = { ...porte, characteristics: { ...porte.characteristics, 'force-mentale': porte.characteristics['force-mentale'] + 20 } };
      expect(learnableSpells(releve).some((x) => x.cost === 0 && x.spell.famille === 'mineure')).toBe(false);
      expect(sortsMineursGratuits(planDuNiveau(releve, sourceDeLaGraine))).toEqual([]);
    });
  });

  it.each(plansDeCarriere.map((plan) => [plan.id, plan] as const))(
    '%s : chaque objet de l’équipement est au catalogue et a un prix ; une arme de tir a sa munition au même niveau ou avant',
    (_id, plan) => {
      const ecarts: string[] = [];
      for (const { niveau, ref } of equipementDuPlan(plan)) {
        const fiche = findTrappingById(ref.id);
        const prix = prixDAchat(ref.id);
        if (!fiche || !prix || toBrass(prix) === 0) ecarts.push(`niveau ${niveau}, ${ref.id} sans fiche ou sans prix`);
        const arme = itemFromTrappingById(ref.id, idsDeTest);
        if (fiche?.categorie !== 'distance' || !arme || libelleMunitionRequise(findTrappingById, arme) === undefined) continue;
        const chargee = equipementDuPlan(plan, niveau).some((o) => {
          const munition = itemFromTrappingById(o.ref.id, idsDeTest);
          return munition?.kind === 'ammo' && chargeLArme(findTrappingById, munition, arme);
        });
        if (!chargee) ecarts.push(`niveau ${niveau}, ${ref.id} sans munition au plan`);
      }
      expect(ecarts).toEqual([]);
    },
  );
});

describe('équipement du plan (MyEdO/game#5601)', () => {
  /** Branche le catalogue de test où le plan du chasseur vise l'équipement `equipement`, et le rend. */
  const brancher = (equipement: PlanDeCarriere['equipement']): Catalogue => {
    const cat = catalogueAvec({ 'plans-de-carriere.json': [{ ...planDeTest('chasseur'), equipement }] });
    brancherLeCatalogue(() => cat);
    return cat;
  };
  afterEach(() => brancherLeCatalogue(null));

  const objets = (c: Combatant, id: string) => (c.items ?? []).filter((i) => i.trappingId === id);
  const ids = (refs: readonly { ref: { id: string } }[]) => refs.map((o) => o.ref.id);
  const trappings = (c: Combatant) => (c.items ?? []).map((i) => i.trappingId).sort();

  it('l’objet que le dieu du héros réprouve n’est ni attendu ni remis, le reste du plan l’est (LDB 40 l.25-31)', () => {
    brancher({ 1: [{ id: 'arme-simple' }, { id: 'plastron' }, { id: 'veste-de-cuir' }] });
    const fidele = (spec: string): Combatant => ({ ...chasseur('4e'), items: [], talents: [{ talentId: 'beni', spec, times: 1 }] });
    const manquent = (spec: string) => ids(equipementManquant(fidele(spec)));
    expect([manquent('sigmar'), manquent('shallya'), manquent('taal')]).toEqual([
      ['arme-simple', 'plastron', 'veste-de-cuir'], ['plastron', 'veste-de-cuir'], ['arme-simple', 'veste-de-cuir'],
    ]);
    expect(trappings(porterAuNiveau(fidele('shallya'), 2, IDS, sourceDeLaGraine))).toEqual(['plastron', 'veste-de-cuir']);
  });

  it('porterAuNiveau 2 donne l’arme du niveau 2 et porte la seule armure attendue ; un second appel ne donne rien', () => {
    brancher({ 1: [{ id: 'plastron-de-cuir' }], 2: [{ id: 'plastron' }, { id: 'hallebarde' }] });
    const c = chasseur('4e');
    expect(ids(equipementManquant({ ...c, careerLevel: 2 }))).toEqual(['plastron', 'hallebarde']);
    expect(ids(equipementManquant(c))).toEqual(['plastron-de-cuir']);
    const porte = porterAuNiveau(c, 2, IDS, sourceDeLaGraine);
    expect(trappings(porte)).toEqual([...trappings(c), 'hallebarde', 'plastron'].sort());
    expect(objets(porte, 'plastron').map((i) => i.equipped)).toEqual([true]);
    expect(equipementManquant(porte)).toEqual([]);
    expect(porterAuNiveau(porte, 2, IDS, sourceDeLaGraine).items).toEqual(porte.items);
  });

  it('une arme abîmée compte encore pour le plan ; réduite à l’état improvisé, le plan en attend une autre (LDB 62 l.133)', () => {
    brancher({ 1: [{ id: 'hallebarde' }] });
    const porteur = (damageTaken: number): Combatant => {
      const arme = { ...itemFromTrappingById('hallebarde', IDS)!, damageTaken };
      return { ...chasseur('4e'), items: [arme] };
    };
    expect(ids(equipementManquant(porteur(1)))).toEqual([]);
    expect(ids(equipementManquant(porteur(99)))).toEqual(['hallebarde']);
  });

  const prix = (id: string) => toBrass(prixDAchat(id)!);

  it('porterParLeBudget achète dans l’ordre du plan et garde le reliquat en Bourse ; il s’arrête au premier objet trop cher', () => {
    brancher({ 1: [{ id: 'plastron-de-cuir' }, { id: 'hallebarde' }, { id: 'lance' }], 2: [{ id: 'arc' }] });
    const c = chasseur('4e');
    const tout = prix('plastron-de-cuir') + prix('hallebarde') + prix('lance');

    const riche = porterParLeBudget(c, { px: 0, argent: fromBrass(tout + prix('arc') + 5) }, IDS, sourceDeLaGraine);
    expect(riche.careerLevel).toBe(1);
    expect(['plastron-de-cuir', 'hallebarde', 'lance', 'arc'].map((id) => objets(riche, id).length)).toEqual([1, 1, 1, 0]);
    expect(toBrass(bourseOf(riche))).toBe(toBrass(bourseOf(c)) + prix('arc') + 5);

    const monte = porterParLeBudget(c, { px: 5000, argent: fromBrass(tout + prix('arc') + 5) }, IDS, sourceDeLaGraine);
    expect(monte.careerLevel).toBeGreaterThanOrEqual(2);
    expect(['plastron-de-cuir', 'hallebarde', 'lance', 'arc'].map((id) => objets(monte, id).length)).toEqual([1, 1, 1, 1]);
    expect(toBrass(bourseOf(monte))).toBe(toBrass(bourseOf(c)) + 5);

    const argent = prix('plastron-de-cuir') + prix('lance');
    expect(argent - prix('plastron-de-cuir')).toBeLessThan(prix('hallebarde'));
    const pauvre = porterParLeBudget(c, { px: 0, argent: fromBrass(argent) }, IDS, sourceDeLaGraine);
    expect(['plastron-de-cuir', 'hallebarde', 'lance'].map((id) => objets(pauvre, id).length)).toEqual([1, 0, 0]);
    expect(toBrass(bourseOf(pauvre))).toBe(toBrass(bourseOf(c)) + prix('lance'));
  });

  it('porterParLeBudget relit ce qui manque après chaque objet payé : l’objet que couvre l’achat précédent n’est pas payé (LDB 63 l.93-101)', () => {
    setRule('armure-regles-rapides', true);
    onTestFinished(() => resetRule('armure-regles-rapides'));
    brancher({ 1: [{ id: 'plastron' }, { id: 'heaume' }] });
    const c = chasseur('4e');
    const porte = porterParLeBudget(c, { px: 0, argent: fromBrass(prix('plastron') + prix('heaume')) }, IDS, sourceDeLaGraine);
    expect(objets(porte, 'armure-lourde')).toHaveLength(1);
    expect(objets(porte, 'heaume')).toEqual([]);
    expect(toBrass(bourseOf(porte)) - toBrass(bourseOf(c))).toBe(720);
  });

  /** Un canal de test : un objet remis par `remettreEtPorter` tel que le traduit `remis` (ou refusé par
   *  `refusDObjet`), le niveau refusé, le reste acheté par le geste de son offre ; `appels` : les achats demandés, dans
   *  l'ordre. */
  const canalDeTest = (banc: ReturnType<typeof ouvrirLeBanc>, heroId: string, refusDObjet: string | null = null, remis = (ref: AchatDObjet['ref']): AchatDObjet['ref'] => ref) => {
    const appels: AchatAuNoyau[] = [];
    const canal = {
      etat: banc.getState,
      acheter: (a: AchatAuNoyau) => {
        appels.push(a);
        if (a.genre === 'niveau') return 'niveau refusé.';
        if (a.genre === 'objet') {
          if (refusDObjet) return refusDObjet;
          const h = banc.getState().party.find((x) => x.id === heroId)!;
          banc.setState({ party: [remettreEtPorter(h, [{ ref: remis(a.ref) }], banc.getState().forgerUnId)] });
          return null;
        }
        const offre = offreDAchat(banc.getState(), heroId, a);
        if (!offre || offre.refus) return offre?.refus ?? 'Non offert.';
        (banc.getState()[offre.geste.verbe] as (...args: unknown[]) => void)(...offre.geste.args);
        return null;
      },
    };
    return { canal, appels };
  };

  it('suivreLePlan achète l’objet manquant avant les PX, saute l’objet hors sélection, s’arrête au refus du canal et ne rachète rien au deuxième appel', () => {
    const cat = brancher({ 1: [{ id: 'plastron-de-cuir' }, { id: 'hallebarde' }], 2: [{ id: 'lance' }] });
    const banc = ouvrirLeBanc({ catalogue: cat });
    const c = { ...chasseur('4e'), xp: 5000 };
    banc.setState({ party: [c] });
    const selection = (a: Parameters<SelectionDuJeu>[0]) => a.genre !== 'objet' || a.ref.id !== 'hallebarde';
    const { canal, appels } = canalDeTest(banc, c.id);
    const r = suivreLePlan(canal, c.id, (jet) => jet.graine, selection);
    expect(appels[0]).toEqual({ genre: 'objet', ref: { id: 'plastron-de-cuir' } });
    expect(appels.filter((a) => a.genre === 'objet')).toHaveLength(1);
    expect(r.achats[0]).toMatchObject({ genre: 'objet', ref: { id: 'plastron-de-cuir' }, cout: 0 });
    expect(r.achats.length).toBeGreaterThan(1);
    expect(r.refus).toBe('niveau refusé.');
    const lu = () => banc.getState().party.find((h) => h.id === c.id)!;
    expect(objets(lu(), 'plastron-de-cuir')).toHaveLength(1);

    appels.length = 0;
    const encore = suivreLePlan(canal, c.id, (jet) => jet.graine, selection);
    expect(appels.filter((a) => a.genre === 'objet')).toEqual([]);
    expect(encore.achats.filter((a) => a.genre === 'objet')).toEqual([]);
    expect(objets(lu(), 'plastron-de-cuir')).toHaveLength(1);
    expect(objets(lu(), 'lance')).toEqual([]);

    banc.setState({ party: [{ ...lu(), careerLevel: 2 }] });
    appels.length = 0;
    suivreLePlan(canal, c.id, (jet) => jet.graine, selection);
    expect(appels.filter((a) => a.genre === 'objet')).toEqual([{ genre: 'objet', ref: { id: 'lance' } }]);
    expect(objets(lu(), 'lance')).toHaveLength(1);
  });

  it('suivreLePlan relit ce qui manque après chaque achat : l’objet que couvre l’achat précédent n’est plus demandé (LDB 63 l.93-101)', () => {
    setRule('armure-regles-rapides', true);
    onTestFinished(() => resetRule('armure-regles-rapides'));
    const cat = brancher({ 1: [{ id: 'plastron' }, { id: 'heaume' }] });
    const banc = ouvrirLeBanc({ catalogue: cat });
    const c = { ...chasseur('4e'), xp: 0 };
    banc.setState({ party: [c] });
    const { canal, appels } = canalDeTest(banc, c.id, null, (ref) => (ref.id === 'plastron' ? { id: 'armure-lourde' } : ref));
    const r = suivreLePlan(canal, c.id, (jet) => jet.graine);
    expect(appels.filter((a) => a.genre === 'objet')).toEqual([{ genre: 'objet', ref: { id: 'plastron' } }]);
    expect(r.achats.filter((a) => a.genre === 'objet').map((a) => a.genre === 'objet' && a.ref.id)).toEqual(['plastron']);
    expect(objets(banc.getState().party[0], 'heaume')).toEqual([]);
  });

  it('une armure d’une pièce couvre l’objet du plan dont la bande, ou l’armure d’une pièce elle-même, a des PA au plus égaux aux siens (LDB 63 l.93-101)', () => {
    setRule('armure-regles-rapides', true);
    onTestFinished(() => resetRule('armure-regles-rapides'));
    brancher({ 1: [{ id: 'veste-de-cuir' }, { id: 'plastron' }, { id: 'armure-moyenne' }] });
    const portant = (armure: 'armure-legere' | 'armure-lourde') => remettreEtPorter(chasseur('4e'), [{ ref: { id: armure } }], IDS);
    expect(ids(equipementManquant(portant('armure-lourde')))).toEqual([]);
    expect(ids(equipementManquant(portant('armure-legere')))).toEqual(['plastron', 'armure-moyenne']);
  });

  it('suivreLePlan, au refus d’un objet par le canal, ne demande plus d’objet mais poursuit les PX, et rend le refus de l’objet', () => {
    const cat = brancher({ 1: [{ id: 'plastron-de-cuir' }, { id: 'hallebarde' }] });
    const banc = ouvrirLeBanc({ catalogue: cat });
    const c = { ...chasseur('4e'), xp: 5000 };
    banc.setState({ party: [c] });
    const { canal, appels } = canalDeTest(banc, c.id, 'Bourse vide.');
    const r = suivreLePlan(canal, c.id, (jet) => jet.graine);
    expect(appels.filter((a) => a.genre === 'objet')).toEqual([{ genre: 'objet', ref: { id: 'plastron-de-cuir' } }]);
    expect(r.refusDObjet).toBe('Bourse vide.');
    expect(r.refus).toBe('niveau refusé.');
    expect(r.achats.length).toBeGreaterThan(0);
    expect(r.achats.every((a) => a.genre !== 'objet')).toBe(true);
    expect(banc.getState().party[0].xp).toBe(5000 - r.cout);
    expect(r.cout).toBeGreaterThan(0);
  });

  const brouillonDuChasseur = () => brouillonAuxJets(withCareer(withSpecies({ ...newDraft(4242), procedure: '4e' }, 'humains-reiklander'), 'chasseur'), 'presentation');

  it('engagée au niveau 1, une recrue ne reçoit que les objets de sa création, aucun de son plan (LDB 06 l.256 ; CRB 018 l.77)', () => {
    brancher({ 1: [{ id: 'hallebarde' }, { id: 'plastron' }] });
    const hero = herosDeLEngagement({ brouillon: brouillonDuChasseur() }, fabriqueLocale('e'));
    expect(trappings(hero)).toEqual(trappings(buildHero(brouillonDuChasseur(), fabriqueLocale('b'))));
    expect(ids(equipementManquant(hero))).toEqual(['hallebarde', 'plastron']);
  });

  it('engagée au niveau 2, une recrue dont la dotation d’initialisation est aussi au plan reçoit l’équipement que le plan attend au niveau 2, sans l’objet en double', () => {
    brancher({ 1: [{ id: 'hallebarde' }, { id: 'plastron-de-cuir' }], 2: [{ id: 'plastron' }] });
    const hero = herosDeLEngagement({ brouillon: brouillonDuChasseur(), niveau: 2, initialisation: { designations: [], dotations: [{ ref: { id: 'hallebarde' } }] } }, fabriqueLocale('e'));
    expect(hero.careerLevel).toBe(2);
    expect(trappings(hero)).toEqual([...trappings(buildHero(brouillonDuChasseur(), fabriqueLocale('b'))), 'hallebarde', 'plastron'].sort());
  });

  it('en 5e, l’objet du plan qui couvre une dotation du niveau suivant coche sa case au niveau où il est remis (CRB 018 l.25 ; CRB 048 l.45)', () => {
    brancher({ 2: [{ id: 'tente' }] });
    const c = chasseur('5e');
    const porte = porterAuNiveau(c, 2, IDS, sourceDeLaGraine);
    expect(porte.careerLevel).toBe(2);
    expect(porte.xp).toBe(c.xp);
    expect(porte.casesDeCarriere?.[porte.career ?? '']?.[2]?.dotations).toHaveLength(1);
    const passage = modeleDe(porte).passage;
    expect(passage.type === 'cases' && casesDuNiveau(porte, porte.career ?? '', 1) === passage.seuils[0]).toBe(true);
  });
});

describe('les sorts d’un plan de carrière (MyEdO/game#6002)', () => {
  const sort = (id: string, famille: 'mineure' | 'chaos') => ({
    id, type: 'spells', label: `Sort de test ${id}`, ecole: famille === 'mineure' ? 'Magie mineure' : 'Magie du Chaos', subType: null, cn: 0,
    range: { kind: 'self' }, target: { kind: 'self' }, duration: { kind: 'instant' }, desc: 'Sort de test.',
    effects: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'narrative', texte: 'Sort de test.' }] } }] },
    source: { book: 'livre-de-base', page: 240 }, famille,
  });
  const [MINEUR_A, MINEUR_B, CHAOS] = ['sort-mineur-de-test-a', 'sort-mineur-de-test-b', 'sort-du-chaos-de-test'];
  const PLAN = 'plan-du-lanceur-de-test';
  const planAuxSorts = (spells: string[]): PlanDeCarriere => ({ ...planDeTest('chasseur'), id: PLAN, spells: { 1: spells.map((id) => ({ id })) } } as unknown as PlanDeCarriere);
  const catalogueAuxSorts = (sorts: string[]) => catalogueAvec({
    'spells.json': [sort(MINEUR_A, 'mineure'), sort(MINEUR_B, 'mineure'), sort(CHAOS, 'chaos')],
    'plans-de-carriere.json': [planAuxSorts(sorts)],
  } as never);
  /** Un chasseur au plan de la suite, au Talent de lanceur `talentId`, sans sort, de Bonus de Force Mentale 1. */
  const lanceur = (talentId: 'magie-mineure' | 'magie-du-chaos' | null): Combatant => {
    const c = chasseur('4e');
    c.planDeCarriere = PLAN;
    c.spells = [];
    c.corruption = 0;
    c.characteristics['force-mentale'] = 10;
    c.charAdvances = { ...c.charAdvances, 'force-mentale': 0 };
    if (talentId) c.talents.push({ talentId, times: 1 });
    return c;
  };
  const etat = (cat: Catalogue) => ({ ...HORS_COMBAT, catalogue: cat });
  const geste = (c: Combatant, id: string): GesteDAchatDeProgression => ({ verbe: 'acheterLeSort', args: [c.id, id] });
  const sortDe = (cat: Catalogue, id: string) => entreeDe('spells', id, cat)!;
  afterEach(() => brancherLeCatalogue(null));

  it('les sorts du plan suivent ses Talents, coûtent leur `spellCost`, et porterAuNiveau les apprend (LDB 46 l.20)', () => {
    const cat = catalogueAuxSorts([MINEUR_A, MINEUR_B]);
    brancherLeCatalogue(() => cat);
    const c = lanceur('magie-mineure');
    const couts = [spellCost(c, sortDe(cat, MINEUR_A), cat), spellCost({ ...c, spells: [MINEUR_A] }, sortDe(cat, MINEUR_B), cat)];
    expect(couts[1], 'prémisse : le second sort est payant').toBeGreaterThan(0);
    expect(pasDuPlan(planAuxSorts([MINEUR_A, MINEUR_B]), 1).map((p) => p.achat.genre)).toEqual(['talent', 'sort', 'sort', 'competence', 'competence', 'carac', 'carac']);
    const etapes = planDuNiveau(c, sourceDeLaGraine, undefined, cat);
    expect(etapes.filter((x) => x.genre === 'sort').map((x) => [x.genre === 'sort' && x.id, x.cout])).toEqual([[MINEUR_A, couts[0]], [MINEUR_B, couts[1]]]);
    const porte = porterAuNiveau(c, 2, IDS, sourceDeLaGraine, cat);
    expect(porte.spells).toEqual(expect.arrayContaining([MINEUR_A, MINEUR_B]));
    expect(porte.xp).toBe(c.xp);
  });

  it('un sort du Chaos ajoute 1 Point de Corruption, par la simulation comme par le verbe (LDB 10 l.705)', () => {
    const cat = catalogueAuxSorts([CHAOS]);
    brancherLeCatalogue(() => cat);
    const c = { ...lanceur('magie-du-chaos'), xp: 500 };
    const simule = simulerAchatsDeProgression(etat(cat), c, [geste(c, CHAOS)]);
    expect([simule.refus, simule.heros.spells, simule.heros.corruption]).toEqual([null, [CHAOS], 1]);
    const banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({ party: [c] });
    banc.getState().acheterLeSort(c.id, CHAOS);
    const joue = banc.getState().party[0];
    expect([joue.spells, joue.corruption, joue.xp]).toEqual([simule.heros.spells, 1, simule.heros.xp]);
  });

  it('la simulation refuse le sort du Chaos qui ferait franchir le seuil de Corruption, et le plan le saute (LDB 19 l.70)', () => {
    const cat = catalogueAuxSorts([CHAOS]);
    brancherLeCatalogue(() => cat);
    const sain = lanceur('magie-du-chaos');
    const c = { ...sain, corruption: corruptionThreshold(sain, cat) };
    expect(simulerAchatsDeProgression(etat(cat), c, [geste(c, CHAOS)]).refus).toEqual({ motif: 'seuilDeCorruption', qui: nomDe(c) });
    expect(planDuNiveau(sain, sourceDeLaGraine, undefined, cat).some((x) => x.genre === 'sort')).toBe(true);
    expect(planDuNiveau(c, sourceDeLaGraine, undefined, cat).some((x) => x.genre === 'sort')).toBe(false);
  });

  it('sans Talent qui l’ouvre, le sort est refusé par son nom, et le plan le saute (LDB 46 l.14)', () => {
    const cat = catalogueAuxSorts([MINEUR_A]);
    brancherLeCatalogue(() => cat);
    const c = lanceur(null);
    const refus = { motif: 'sortInapprenable', qui: 'Erlemann Hophafener', sort: { id: 'sort-mineur-de-test-a' } };
    expect(simulerAchatsDeProgression(etat(cat), c, [geste(c, MINEUR_A)]).refus).toEqual(refus);
    expect(planDuNiveau(c, sourceDeLaGraine, undefined, cat).some((x) => x.genre === 'sort')).toBe(false);
  });

  it('le héros qui délègue son plan apprend le sort inclus au Talent, à 0 PX, puis poursuit son plan (MyEdO/game#5601)', () => {
    const cat = catalogueAuxSorts([MINEUR_A]);
    brancherLeCatalogue(() => cat);
    const c = { ...lanceur('magie-mineure'), xp: 5000 };
    expect(spellCost(c, sortDe(cat, MINEUR_A), cat), 'prémisse : le sort est inclus au Talent').toBe(0);
    const banc = ouvrirLeBanc({ catalogue: cat });
    banc.setState({ party: [c] });
    const perception = (h: Combatant) => h.skills.find((s) => s.id === 'perception')?.advances ?? 0;
    banc.getState().suivreLePlanDuHeros(c.id);
    const apres = banc.getState().party[0];
    expect(apres.spells).toEqual([MINEUR_A]);
    expect(perception(apres)).toBeGreaterThan(perception(c));
  });
});
