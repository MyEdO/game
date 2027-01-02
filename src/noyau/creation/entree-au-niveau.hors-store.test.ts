/**
 * L'entrée d'un héros au niveau N de sa carrière (MyEdO/game#5303) : créé au niveau 1, il reçoit les PX de son plan
 * conseillé et les dépense, niveau après niveau ; sa Richesse de départ se tire au Statut du niveau atteint.
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { buildHero } from './choixDuBrouillon';
import { desDesDotations, draftStatus, draftWealth } from './brouillon';
import { draftLevel, newDraft, withCareer, withSpecies, type CreatorDraft } from './tiragesDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { buildAdvancementView } from '../monde/advancement';
import { HORS_COMBAT, planDe } from '../monde/planDuNiveau';
import {
  apercuDeLEngagement,
  auxDesDuPlan,
  carriereDeLEngagement,
  herosDeLEngagement,
  intentionDEngagement,
  niveauDeLEngagement,
  type HerosEngage,
  type RemplacantEngage,
} from './engagement';
import { prixDAchat } from '../etalDuMarchand';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import type { EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import { bourseOf } from '../../engine/bourse';
import { tirerLaBourse } from './vueDeLaCreation';
import { fromBrass, toBrass } from '../../engine/money';
import { gagesHebdo } from '../../engine/gages';
import type { CleDeProgression } from '../../engine/modeleDeProgression';
import type { Combatant } from '../../engine/types';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { initialNet } from '../etat';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { refusDeDecisionDeGroupe, withActingSeat } from '../netOwnership';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { statutTenu } from '../../engine/social';

const livre = livreDe(catalogueDuBanc());
let banc: Banc;
const catalogue = () => banc.getState().catalogue;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDeTest(livre) }); });

/** Un brouillon complet de la carrière `carriere`, humain du Reikland, selon la procédure `procedure`. */
const brouillon = (procedure: CleDeProgression, carriere: string): CreatorDraft =>
  brouillonAuxJets(withCareer(withSpecies({ ...newDraft(4242, catalogue()), procedure }, 'humains-reiklander'), carriere), 'presentation', catalogue());

/** Le héros recruté au niveau `niveau` du brouillon `d`, sous l’id `n3`, les dés de son plan levés. */
function recruter(d: CreatorDraft, niveau: number): Combatant {
  banc.getState().recruterLeHeros(auxDesDuPlan({ brouillon: d, id: 'n3', niveau }, 'n3', banc.getState().leverLeTirage, catalogue()));
  const h = banc.getState().party.find((x) => x.id === 'n3');
  if (!h) throw new Error(JSON.stringify(banc.getState().refus?.raison));
  return h;
}

/** Les niveaux de 1 à `niveau` - 1 que le modèle du héros tient pour validés (`buildAdvancementView(…).completed`). */
const niveauxValides = (h: Combatant, niveau: number): boolean[] =>
  Array.from({ length: niveau - 1 }, (_, i) => buildAdvancementView({ ...HORS_COMBAT, catalogue: catalogue() }, { ...h, careerLevel: i + 1 }).completed);

describe('entrée d’un héros au niveau N', () => {
  it.each(['4e', '5e'] as const)('un chasseur entre au niveau 3 en %s : niveaux 1 et 2 validés, PX inchangés, Richesse au Statut du niveau 3, Argent 1 (LDB 08 l.3554)', (procedure) => {
    const d = brouillon(procedure, 'chasseur');
    const h = recruter(d, 3);
    expect(h.careerLevel).toBe(3);
    expect(niveauxValides(h, 3)).toEqual([true, true]);
    expect(h.xp).toBe(buildHero(d, fabriqueLocale('n1'), undefined, catalogue()).xp);
    expect(draftStatus(d, 3, catalogue())).toEqual({ tier: 'argent', standing: 1 });
    expect(toBrass(bourseOf(h))).toBe(toBrass(draftWealth(d, 3, catalogue())!.montant));
  });

  it('l’Alchimiste entre au niveau 3 (MyEdO/game#5119)', () => {
    const h = recruter(brouillon('5e', 'alchimiste'), 3);
    expect(h.careerLevel).toBe(3);
    expect(niveauxValides(h, 3)).toEqual([true, true]);
  });

  it('un dé de bourse qui manque au Statut du niveau 3 refuse l’engagement, sans consommer d’id ; levé, il l’admet (LDB 06 l.258-264 ; ZI 52 l.5-9)', () => {
    const d = brouillon('4e', 'soldat');
    expect(draftStatus(d, 3, catalogue())).toEqual({ tier: 'argent', standing: 5 });
    const avant = banc.getState().prochainId;
    banc.getState().recruterLeHeros({ brouillon: d, niveau: 3 });
    expect([banc.getState().party, banc.getState().prochainId, banc.getState().refus?.raison]).toEqual([[], avant, { motif: 'creationInachevee', reste: 'bourse' }]);
    const leve = banc.getState().leverLeTirage(d, tirerLaBourse(3));
    const h = recruter(leve, 3);
    expect(leve.facesDeLaBourse).toHaveLength(5);
    expect(toBrass(bourseOf(h))).toBe(toBrass({ gold: 0, silver: leve.facesDeLaBourse.reduce((a, f) => a + f, 0), brass: 0 }));
  });

  it.each([5, 0])('un niveau %i, absent de la carrière, se refuse sans consommer d’id', (niveau) => {
    const d = brouillon('4e', 'chasseur');
    expect(draftLevel(d, niveau, catalogue())).toBeUndefined();
    const avant = banc.getState().prochainId;
    banc.getState().recruterLeHeros({ brouillon: d, niveau });
    const s = banc.getState();
    expect(s.party).toEqual([]);
    expect(s.prochainId).toBe(avant);
    expect(s.refus?.raison).toEqual({ motif: 'niveauHorsCarriere', carriere: { id: 'chasseur' }, niveau });
  });

  it('un siège qui ne tient pas les décisions de groupe ne fait entrer qu’au niveau 1, sans consommer d’id', () => {
    banc.setState({ net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 0, 0, 1] } });
    const d = brouillon('4e', 'chasseur');
    const avant = banc.getState().prochainId;
    const refus = withActingSeat(1, () => refusDeDecisionDeGroupe(banc.getState()));
    expect(refus).not.toBeNull();
    appliquerLIntentionDUnSiege(banc.getState, 1, 'recruterLeHeros', [{ brouillon: d, id: 'g4', niveau: 4 }]);
    expect(banc.getState().party.some((h) => h.id === 'g4')).toBe(false);
    expect(banc.getState().prochainId).toBe(avant);
    appliquerLIntentionDUnSiege(banc.getState, 1, 'recruterLeHeros', [{ brouillon: d, id: 'g1', niveau: 1 }]);
    expect(banc.getState().party.find((h) => h.id === 'g1')?.careerLevel).toBe(1);
    let refusDuRemplacement: RaisonDuRefus | undefined;
    appliquerLIntentionDUnSiege(banc.getState, 1, 'remplacerLeHeros', ['g1', { brouillon: d, id: 'g1', niveau: 4 }], (texte) => { refusDuRemplacement = texte; });
    expect(refusDuRemplacement).toEqual(refus);
    expect(banc.getState().party.find((h) => h.id === 'g1')?.careerLevel).toBe(1);
  });
});

/** Un plan de test `id` de la carrière `carriere` : un seul objet, une hallebarde au niveau 1, que le plan par défaut du
 *  chasseur ne vise pas. */
const planDeTest = (id: string, carriere: string): EntreeDuDataset<'plansDeCarriere'> => ({
  id, type: 'plans-de-carriere', label: 'Plan de test', maison: 'Plan de test.', carriere: { id: carriere },
  talents: { 1: [{ id: 'trappeur' }], 2: [{ id: 'tir-precis' }] },
  skills: { 1: [{ id: 'perception' }], 2: [{ id: 'calme' }] },
  characteristics: { 1: ['agilite'], 2: ['capacite-de-tir'] },
  equipement: { 1: [{ id: 'hallebarde' }] },
} as EntreeDuDataset<'plansDeCarriere'>);
const VARIANTE = planDeTest('chasseur-variante', 'chasseur');
const PLAN = VARIANTE.id as never;
/** Un plan de test d'une autre carrière. */
const AUTRE = planDeTest('alchimiste-variante', 'alchimiste');

describe('engagement par plan et par budget (MyEdO/game#5601)', () => {
  beforeEach(() => banc.recomposer(catalogueDeTest({ ...livre, 'plans-de-carriere.json': [VARIANTE, AUTRE] })));

  /** Le budget de test : 5000 PX, et l'argent d'une hallebarde plus `reliquat` sous de cuivre. */
  const budget = (reliquat: number) => ({ px: 5000, argent: fromBrass(toBrass(prixDAchat('hallebarde', undefined, catalogue())!) + reliquat) });

  it('le plan engagé se pose sur le héros et son plan le suit', () => {
    banc.getState().recruterLeHeros({ brouillon: brouillon('4e', 'chasseur'), id: 'n3', plan: PLAN, budget: budget(0) });
    const h = banc.getState().party.find((x) => x.id === 'n3')!;
    expect(h.planDeCarriere).toBe(VARIANTE.id);
    expect(planDe(h, catalogue())?.id).toBe(VARIANTE.id);
    expect((h.items ?? []).filter((i) => i.trappingId === 'hallebarde')).toHaveLength(1);
  });

  it.each([
    { plan: AUTRE.id, refus: { motif: 'planHorsCarriere', plan: { id: AUTRE.id }, carriere: { id: 'chasseur' } } },
    { plan: 'plan-inconnu', refus: { motif: 'planInconnu' } },
  ] as const)('un plan qui ne vise pas la carrière du brouillon ($plan) se refuse sans consommer d’id', ({ plan, refus }) => {
    const d = brouillon('4e', 'chasseur');
    const avant = banc.getState().prochainId;
    banc.getState().recruterLeHeros({ brouillon: d, plan: plan as never });
    const s = banc.getState();
    expect(s.party).toEqual([]);
    expect(s.prochainId).toBe(avant);
    expect(s.refus?.raison).toEqual(refus);
  });

  it('un budget relève de la décision de groupe', () => {
    banc.setState({ net: { ...initialNet(), mode: 'hote', seatNames: { 0: 'Hôte', 1: 'Invité' }, slots: [0, 0, 0, 1] } });
    const avant = banc.getState().prochainId;
    let refus: RaisonDuRefus | undefined;
    appliquerLIntentionDUnSiege(banc.getState, 1, 'recruterLeHeros', [{ brouillon: brouillon('4e', 'chasseur'), id: 'g1', budget: budget(0) }], (texte) => { refus = texte; });
    expect(refus).toEqual(withActingSeat(1, () => refusDeDecisionDeGroupe(banc.getState())));
    expect(banc.getState().party).toEqual([]);
    expect(banc.getState().prochainId).toBe(avant);
  });

  it('un budget exclut un niveau : posés ensemble, ils se refusent sans consommer d’id', () => {
    const avant = banc.getState().prochainId;
    banc.getState().recruterLeHeros({ brouillon: brouillon('4e', 'chasseur'), niveau: 2, budget: budget(0) });
    const s = banc.getState();
    expect(s.party).toEqual([]);
    expect(s.prochainId).toBe(avant);
    expect(s.refus?.raison).toEqual({ motif: 'niveauEtBudget' });
  });

  it.each([
    ['PX fractionnaires', { px: 300.5, argent: { gold: 0, silver: 0, brass: 0 } }],
    ['PX négatifs', { px: -1, argent: { gold: 0, silver: 0, brass: 0 } }],
    ['or fractionnaire', { px: 0, argent: { gold: 0.5, silver: 0, brass: 0 } }],
    ['cuivre négatif', { px: 0, argent: { gold: 0, silver: 0, brass: -2 } }],
  ])('un budget aux %s se refuse sans consommer d’id', (_cas, b) => {
    const avant = banc.getState().prochainId;
    banc.getState().recruterLeHeros({ brouillon: brouillon('4e', 'chasseur'), budget: b });
    const s = banc.getState();
    expect([s.party, s.prochainId, s.refus?.raison])
      .toEqual([[], avant, { motif: 'budgetInvalide', ...b }]);
  });

  it('une recrue au budget paie ses gages au Statut du niveau atteint, lu sans consommer d’id ; elle reçoit la Richesse de ce niveau plus le reliquat de son argent (LDB 06 l.258-264)', () => {
    const d = brouillon('4e', 'chasseur');
    const engage: HerosEngage = { brouillon: d, id: 'n3', plan: PLAN, budget: budget(5) };
    const niveau = niveauDeLEngagement(engage, catalogue());
    expect(niveau).toBeGreaterThan(1);
    expect(draftStatus(d, niveau, catalogue())).not.toEqual(draftStatus(d, 1, catalogue()));
    const cout = gagesHebdo(statutTenu({ career: 'chasseur', careerLevel: niveau }, catalogue()), catalogue());
    expect(gagesHebdo(statutTenu(carriereDeLEngagement(engage, catalogue()), catalogue()), catalogue())).toEqual(cout);

    const avant = banc.getState().prochainId;
    banc.getState().recruterLeHeros(engage, undefined, { aGages: true });
    expect(banc.getState().prochainId).toBe(avant);
    expect(banc.getState().refus?.raison).toEqual({ motif: 'bourseInsuffisante', cout });

    banc.getState().recruterLeHeros(engage);
    const h = banc.getState().party.find((x) => x.id === 'n3')!;
    expect(h.careerLevel).toBe(niveau);
    expect(toBrass(bourseOf(h))).toBe(toBrass(draftWealth(d, niveau, catalogue())!.montant) + 5);
  });

  it('un remplaçant au budget garde la Bourse du remplacé plus le reliquat de son argent', () => {
    banc.getState().recruterLeHeros({ brouillon: brouillon('4e', 'chasseur'), id: 'a' });
    const bourseDeA = toBrass(bourseOf(banc.getState().party[0]));
    expect(bourseDeA).toBeGreaterThan(0);
    banc.getState().remplacerLeHeros('a', { brouillon: brouillon('4e', 'chasseur'), id: 'z', plan: PLAN, budget: budget(5) });
    const z = banc.getState().party.find((h) => h.id === 'z')!;
    expect((z.items ?? []).filter((i) => i.trappingId === 'hallebarde')).toHaveLength(1);
    expect(toBrass(bourseOf(z))).toBe(bourseDeA + 5);
  });
});

describe('remplacement : la Bourse du remplacé et la dotation d’un autre héros ; en édition, celle du brouillon', () => {
  it('un remplaçant Marchand au niveau 1 garde la Bourse du remplacé plus la dotation d’argent de sa carrière', () => {
    banc.getState().recruterLeHeros({ brouillon: brouillon('4e', 'chasseur'), id: 'a' });
    const bourseDeA = toBrass(bourseOf(banc.getState().party[0]));
    const marchand = brouillon('4e', 'marchand');
    const jetsDesDotations = Object.fromEntries(desDesDotations(marchand, catalogue()).map(({ adresse, de }) => [adresse, de.n]));
    const engage: HerosEngage = { brouillon: { ...marchand, jetsDesDotations }, id: 'z' };
    const dotation = toBrass(bourseOf(herosDeLEngagement(engage, fabriqueLocale('essai'), catalogue())));
    expect(bourseDeA).toBeGreaterThan(0);
    expect(dotation).toBeGreaterThan(0);
    banc.getState().remplacerLeHeros('a', engage);
    const z = banc.getState().party.find((h) => h.id === 'z')!;
    expect(toBrass(bourseOf(z))).toBe(bourseDeA + dotation);
  });

  it('chasseur édité en marchand : la Bourse du marchand recruté, sans rien garder de l’ancienne, une édition ou deux (LDB 06 l.258)', () => {
    const marchand = brouillon('4e', 'marchand');
    banc.getState().recruterLeHeros({ brouillon: marchand, id: 'temoin' });
    banc.getState().recruterLeHeros({ brouillon: brouillon('4e', 'chasseur'), id: 'a' });
    const bourseDe = (id: string) => toBrass(bourseOf(banc.getState().party.find((h) => h.id === id)!));
    expect(bourseDe('a'), 'témoin : les deux Bourses diffèrent').not.toBe(bourseDe('temoin'));
    const i = intentionDEngagement(marchand, { idDeLEntree: 'a' as never, heroId: 'a' });
    for (const fois of ['une', 'deux']) {
      banc.getState().remplacerLeHeros(...(i.args as [string, RemplacantEngage]));
      expect(bourseDe('a'), fois).toBe(bourseDe('temoin'));
    }
  });
});

it('la même recrue relevée à la même graine ne se bâtit qu’une fois par catalogue, un autre nom a la sienne (MyEdO/game#5041)', () => {
  const cat = catalogue(), d = brouillon('5e', 'chasseur');
  const apercu = (brouillonEngage: CreatorDraft, sous = cat) => apercuDeLEngagement({ brouillon: brouillonEngage, niveau: 3 }, { catalogue: sous, prochainId: 0 });
  const premier = apercu(d);
  expect(apercu(structuredClone(d))).toBe(premier);
  expect(apercu({ ...d, label: 'Autre nom' }).label).toBe('Autre nom');
  expect(apercu(d, catalogueDeTest(livre))).not.toBe(premier);
});
