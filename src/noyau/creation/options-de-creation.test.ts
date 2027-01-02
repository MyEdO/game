/**
 * Les options de création (#7492) sur un peuple de fixture : l'étape qui les offre, l'âge qui ne choisit pas la rangée, les
 * rangées qui se cumulent et leurs Augmentations, ce que la création coûte et donne. DPG 19 l.95-105 ; HEPG 19 l.13-38 ;
 * HEPG 20 l.5-30
 */
import { describe, expect, it } from 'vitest';
import { CARRIERE_DE_LA_RECRUE, ESPECE_DE_LA_RECRUE, LIVRE_D_UNE_RECRUE } from '../../hote/catalogue.testkit';
import {
  AGES, AUTRE_DON, catalogueAOptions, DON, DON_DE_REMISE, FOLIE, GROUPE, MOYEN, PEUPLE, PEUPLE_SANS_POINT, RECENT, SCEAU, TALENT_REMISE, VIEUX,
} from '../../hote/optionDeCreation.testkit';
import { fabriqueLocale } from '../../engine/fabriqueDId';
import { limitesDeMutation } from '../../engine/corruption';
import { coutDuTalent } from '../../engine/advancement';
import { actorStatus, statutTenu } from '../../engine/social';
import { totalDuDe } from '../../engine/dice';
import { heroDeFiche, refusDeLaFiche } from '../../engine/heroDeFiche';
import type { ReferenceDOption } from '../../engine/optionsDeCreation';
import type { Combatant } from '../../engine/types';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { partDeLaFiche } from '../../data/schemas/grammaire/ficheDeHeros';
import { ficheDeHerosDuBrouillon } from './ficheDuBrouillon';
import { brouillonAuxJets } from './remplir.testkit';
import { apresLeGeste } from './pagesDeLaCreation';
import { gestesOfferts, pagesDeCreation, rubriquesDeLaPage } from './vueDeLaCreation';
import {
  avecLaMutationDOption,
  avecLeJetDAcces,
  newDraft,
  optionsDuBrouillon,
  prisesDuBrouillon,
  withCareer,
  withSpecies,
  type CreatorDraft,
} from './tiragesDuBrouillon';
import {
  avecLeJetDeCarriereVecue,
  competencesVecues,
  rangeesVecuesDuBrouillon,
  withCarriereVecue,
  withGrantedTalentSpec,
  utilisationsOctroyees,
} from './brouillon';
import {
  avecLeJetDuPhysique,
  buildHero,
  desDuPhysique,
  physiqueATirer,
  repartition,
  stepIds,
  validateStep,
  withAge,
  withCompteur,
  withOption,
} from './choixDuBrouillon';

const cat = catalogueAOptions();
const donLibre = catalogueAOptions(true, true);
const fermees = catalogueAOptions(false);

const brouillon = (espece: string = PEUPLE, c: Catalogue = cat): CreatorDraft => withCareer(withSpecies(newDraft(4242, c), espece, c), CARRIERE_DE_LA_RECRUE);
/** `d`, chaque rangée vécue à sa Carrière et ses points posés sur les premières Compétences, au plus par chacune. */
function avecLesVecues(d: CreatorDraft, c: Catalogue = cat): CreatorDraft {
  let cur = d;
  for (const { option, rangee } of rangeesVecuesDuBrouillon(d, c)) {
    if (!rangeesVecuesDuBrouillon(cur, c).find((v) => v.rangee === rangee)!.carriere.careerId) cur = withCarriereVecue(cur, option.id, rangee.id, CARRIERE_DE_LA_RECRUE, c);
    const v = rangeesVecuesDuBrouillon(cur, c).find((x) => x.rangee === rangee)!;
    for (const [i, { cle }] of competencesVecues(v, c).entries()) cur = withCompteur(cur, { genre: 'vecue', option: option.id, rangee: rangee.id, cle }, Math.max(0, Math.min(v.parCompetence, v.quota - i * v.parCompetence)), c);
  }
  return cur;
}
const age = (rangee: string, espece?: string): CreatorDraft => withOption(brouillon(espece), AGES, rangee, cat);
const complet = (d: CreatorDraft, c: Catalogue = cat): CreatorDraft => brouillonAuxJets(d, 'presentation', c);
const heros = (d: CreatorDraft, c: Catalogue = cat): Combatant => buildHero(complet(d, c), fabriqueLocale('h'), 'h', c);
const reserves = (h: Combatant) => [h.fate, h.fortune, h.resilience, h.resolve];
const talents = (h: Combatant, id: string) => h.talents.filter((t) => t.talentId === id).map((t) => t.spec);
/** Les Compétences du premier Niveau de la Carrière de fixture, dans l'ordre de sa donnée. */
const COMPETENCES = LIVRE_D_UNE_RECRUE['careerLevels.json'][0].skills.map(({ id }) => id);
const points = (h: Combatant, d: Combatant) => COMPETENCES.map((id) => (h.skills.find((s) => s.id === id)?.advances ?? 0) - (d.skills.find((s) => s.id === id)?.advances ?? 0));

describe('l’étape des options', () => {
  it('suit l’espèce : offerte au peuple que `when` nomme, absente d’un autre et sous la règle éteinte', () => {
    expect(optionsDuBrouillon(brouillon(), cat).map((o) => o.option.id)).toEqual([SCEAU, DON, AGES]);
    expect([stepIds(brouillon(), cat), stepIds(brouillon(ESPECE_DE_LA_RECRUE), cat), stepIds(brouillon(PEUPLE, fermees), fermees)].map((ids) => ids.includes('options'))).toEqual([true, false, false]);
    expect(pagesDeCreation(brouillon(PEUPLE, fermees), fermees)).not.toContain('options');
  });

  it('les défauts ne prennent aucune option : le héros est celui que la règle éteinte bâtit', () => {
    const d = complet(brouillon());
    expect(prisesDuBrouillon(d, cat)).toEqual([]);
    expect(heros(brouillon())).toEqual(heros(brouillon(PEUPLE, fermees), fermees));
  });

  it('changer d’espèce rend les rangées et l’âge qu’elles posaient ; le jet d’accès tombé reste', () => {
    const d = avecLeJetDAcces(withAge(age(MOYEN), 80, cat), DON, 3);
    const autre = withSpecies(d, ESPECE_DE_LA_RECRUE, cat);
    expect([prisesDuBrouillon(autre, cat), autre.age, autre.options?.[DON]?.jet]).toEqual([[], undefined, 3]);
    expect(prisesDuBrouillon(withSpecies(autre, PEUPLE, cat), cat)).toEqual([]);
  });

  it('la vue dit ce que donne chaque rangée : l’entrée octroyée s’ouvre de son nom, sa description suit la rangée', () => {
    const rubriques = rubriquesDeLaPage(withOption(brouillon(), SCEAU, RECENT, cat), 'options', undefined, cat);
    const donnee = (id: string) => rubriques.find((r) => r.id === id);
    expect(donnee(`option/${SCEAU}`)).toMatchObject({ options: [{ renvoi: null }, { choisie: true, renvoi: { id: SCEAU } }] });
    expect(donnee(`optionEnVue/${SCEAU}`)).toMatchObject({ donnee: { rangees: [{ choisie: true, desc: 'Trait de test.' }] } });
  });

  it('la vue offre le geste de chaque rangée, et le geste joué la prend', () => {
    const d = brouillon();
    const offert = gestesOfferts(d, cat).find((o) => o.geste.geste === 'option' && o.geste.args[0] === AGES && o.geste.args[1] === MOYEN)!;
    const pris = apresLeGeste(d, offert.geste, cat);
    expect(prisesDuBrouillon(pris, cat).map((p) => p.rangee.id)).toEqual([MOYEN]);
    expect(rubriquesDeLaPage(pris, 'options', undefined, cat).map((r) => r.id)).toEqual(expect.arrayContaining([
      `acces/${DON}`, `option/${AGES}`, `tirageVecu/${AGES}/${RECENT}`, `carriereVecue/${AGES}/${MOYEN}`,
    ]));
  });
});

/** `d` au don ouvert et pris, sa mutation tombée, son utilisation `spec` choisie. */
function auDon(spec: string, d = brouillon()): CreatorDraft {
  const p = avecLaMutationDOption(withOption(avecLeJetDAcces(d, DON, 1), DON, DON, cat), DON, FOLIE);
  return withGrantedTalentSpec(p, utilisationsOctroyees(p, cat)[0].adresse, spec);
}

describe('la fiche de héros du brouillon', () => {
  const fiche = (d: CreatorDraft) => partDeLaFiche(ficheDeHerosDuBrouillon(complet(d), undefined, cat));
  const mecanique = (h: Combatant) => ({
    reserves: reserves(h), traits: h.traits, liveTraits: h.liveTraits, mutations: h.mutations, corruption: h.corruption, jauges: h.jauges,
    talents: h.talents.map((t) => [t.talentId, t.spec, t.times]).sort(), characteristics: h.characteristics, wounds: h.wounds.max,
  });

  it.each([
    ['le sceau', () => withOption(brouillon(), SCEAU, RECENT, cat)],
    ['le sceau sans Destin', () => withOption(brouillon(PEUPLE_SANS_POINT), SCEAU, RECENT, cat)],
    ['le don et sa mutation', () => auDon(AUTRE_DON)],
    ['les âges cumulés', () => avecLesVecues(age(MOYEN))],
    ['l’âge au plafond', () => avecLesVecues(age(VIEUX))],
    ['le sceau et le don', () => auDon(AUTRE_DON, withOption(brouillon(), SCEAU, RECENT, cat))],
  ])('rend le héros que le brouillon bâtit : %s', (_nom, d) => {
    expect(mecanique(heroDeFiche({ ...fiche(d()), id: 'h', label: 'h' }, fabriqueLocale('h'), cat))).toEqual(mecanique(heros(d())));
  });

  it('refuse une option hors offre, à une rangée inconnue, sans la mutation qu’elle tire ou avec une autre', () => {
    const base = fiche(auDon(AUTRE_DON));
    const faute = (options: readonly ReferenceDOption[], c: Catalogue = cat) => refusDeLaFiche({ ...base, options }, c);
    const refusee = { motif: 'ficheOptionNonOfferte', option: DON };
    expect(faute(base.options!)).toBeUndefined();
    expect(faute(base.options!, fermees)).toEqual(refusee);
    expect([{ rangee: 'absente', mutation: FOLIE }, { rangee: DON }, { rangee: DON, mutation: 'absente' }].map((r) => faute([{ id: DON, ...r }]))).toEqual([refusee, refusee, refusee]);
    expect(faute([{ id: SCEAU, rangee: RECENT, mutation: FOLIE }])).toEqual({ ...refusee, option: SCEAU });
  });
});

describe('les âges qui se cumulent (HEPG 20 l.9-26)', () => {
  it.each([
    [RECENT, [RECENT], 1, 0, []],
    [MOYEN, [RECENT, MOYEN], 1, 5, []],
    [VIEUX, [RECENT, MOYEN, VIEUX], 0, 5, [0, 0, 0, 0]],
  ])('la rangée %s fait vivre les plus récentes et leurs fardeaux', (rangee, vecues, quota, corruption, plafonnees) => {
    const d = avecLesVecues(age(rangee));
    expect(rangeesVecuesDuBrouillon(d, cat).map((v) => v.rangee.id)).toEqual(vecues);
    expect(repartition(d, 'destin', cat).quota).toBe(quota);
    const h = heros(d);
    expect([h.corruption ?? 0, talents(h, AGES)]).toEqual([corruption, [rangee]]);
    if (plafonnees.length) expect(reserves(h)).toEqual(plafonnees);
  });

  it('chaque rangée vécue donne ses Augmentations, qui s’ajoutent sur une même Compétence', () => {
    const base = heros(brouillon());
    const h = heros(avecLesVecues(age(MOYEN)));
    expect(points(h, base)).toEqual([10, 10, 0, 0, 0, 0, 0, 0]);
  });

  it('une Carrière tirée vaut 15 points, choisie 10 ; l’étape attend chaque Carrière et chaque point', () => {
    const d = age(RECENT);
    expect(validateStep(d, 'options', cat)).toEqual({ motif: 'optionAChoisir', option: RECENT });
    const tiree = avecLeJetDeCarriereVecue(d, AGES, RECENT, 1, cat);
    expect([withCarriereVecue(d, AGES, RECENT, CARRIERE_DE_LA_RECRUE, cat), tiree].map((x) => rangeesVecuesDuBrouillon(x, cat)[0].quota)).toEqual([10, 15]);
    expect(validateStep(tiree, 'options', cat)).toMatchObject({ motif: 'augmentationsDeCarriere', actuel: 0 });
    expect(validateStep(avecLesVecues(tiree), 'options', cat)).toBeNull();
    const [{ cle }] = competencesVecues(rangeesVecuesDuBrouillon(tiree, cat)[0], cat);
    expect(rangeesVecuesDuBrouillon(withCompteur(tiree, { genre: 'vecue', option: AGES, rangee: RECENT, cle }, 6, cat), cat)[0].carriere.skillAdvances[cle] ?? 0).toBeLessThanOrEqual(5);
  });

  it('l’âge tiré garde la rangée choisie, au-delà même de sa plage ; l’âge saisi y reste', () => {
    const d = physiqueATirer(age(RECENT), cat);
    const { de } = desDuPhysique(d, cat).find((x) => x.trait === 'age')!;
    const tire = avecLeJetDuPhysique(d, 'age', 2, cat);
    expect([de, tire.age, prisesDuBrouillon(tire, cat)[0].rangee.id]).toEqual([{ n: 2, sides: 10, plus: 25 }, totalDuDe(de, 2), RECENT]);
    expect(tire.age).toBeLessThan(31);
    expect([30, 31, 60, 61].map((n) => withAge(age(RECENT), n, cat).age)).toEqual([undefined, 31, 60, undefined]);
  });

  it('une espèce sans Point supplémentaire rend un Point de Destin à la place', () => {
    expect([brouillon(PEUPLE_SANS_POINT), avecLesVecues(age(RECENT, PEUPLE_SANS_POINT))].map((d) => heros(d).fate)).toEqual([2, 1]);
  });
});

describe('le sceau à la création (DPG 19 l.95-105)', () => {
  const au = (fate: number) => ({ ...withOption(brouillon(), SCEAU, RECENT, cat), fateSplit: { fate, resilience: 2 - fate } });

  it('l’âge part de 120 ans et se saisit au-delà, jamais en deçà', () => {
    const d = withOption(brouillon(), SCEAU, RECENT, cat);
    expect([d.age, ...[119, 120, 121].map((n) => withAge(d, n, cat).age)]).toEqual([120, 120, 120, 121]);
    expect(desDuPhysique(physiqueATirer(d, cat), cat).map((x) => x.trait)).not.toContain('age');
  });

  it('coûte un Point de Destin et un de Chance ; à 0 Destin, un de Résilience et un de Détermination', () => {
    const base = { ...brouillon(), fateSplit: { fate: 1, resilience: 1 } };
    expect([reserves(heros(base)), reserves(heros(au(1)))]).toEqual([[1, 1, 1, 1], [0, 0, 1, 1]]);
    expect(reserves(heros(au(0)))).toEqual([0, 0, 1, 1]);
    expect(heros(au(1)).traits!.map((t) => t.id)).toContain(SCEAU);
  });

  it('change le Statut devant son peuple seul, jamais celui des Revenus', () => {
    const [h, sans] = [heros(au(1)), heros(brouillon())];
    const statuts = (c: Combatant) => [actorStatus(c, cat, [GROUPE]), actorStatus(c, cat, ['humain']), statutTenu(c, cat)];
    const { tier, standing } = statutTenu(sans, cat);
    expect(statuts(sans)).toEqual([{ tier, standing }, { tier, standing }, { tier, standing }]);
    expect(statuts(h)).toEqual([{ tier: 'or', standing: 1 }, { tier, standing }, { tier, standing }]);
  });
});

describe('le don qui se tire (HEPG 19 l.13-38)', () => {
  const seuil = (d: CreatorDraft, c: Catalogue = cat) => optionsDuBrouillon(d, c).find((o) => String(o.option.id) === DON)!.seuil;
  const pris = (jet: number, d = brouillon()) => withOption(avecLeJetDAcces(d, DON, jet), DON, DON, cat);

  it('son seuil suit la carrière, et disparaît sous la règle qui le laisse au choix', () => {
    expect([seuil(brouillon()), seuil({ ...brouillon(), careerId: '' }), seuil(brouillon(PEUPLE, donLibre), donLibre)]).toEqual([5, 1, null]);
  });

  it('un jet sous le seuil ouvre la rangée, au-dessus ou absent non', () => {
    expect([5, 6].map((n) => prisesDuBrouillon(pris(n), cat).length)).toEqual([1, 0]);
    expect(prisesDuBrouillon(withOption(brouillon(), DON, DON, cat), cat)).toEqual([]);
  });

  it('l’étape attend la mutation, puis l’utilisation du Talent', () => {
    expect(validateStep(pris(1), 'options', cat)).toEqual({ motif: 'creationInachevee', reste: 'mutation' });
    expect(validateStep(avecLaMutationDOption(pris(1), DON, FOLIE), 'options', cat)).toEqual({ motif: 'utilisationDuTalent', talent: { id: DON } });
    expect(validateStep(auDon(AUTRE_DON), 'options', cat)).toBeNull();
  });

  it('donne un Point de Destin et une mutation hors des limites ; sans elle, la même compte', () => {
    const h = heros(auDon(AUTRE_DON));
    const base = heros(brouillon());
    expect([h.fate! - base.fate!, h.mutations?.map((m) => [m.id, m.horsCompte])]).toEqual([1, [[FOLIE, true]]]);
    const compte = { ...h, mutations: h.mutations!.map(({ horsCompte: _h, ...m }) => m) };
    expect([limitesDeMutation(h, cat).ment, limitesDeMutation(compte, cat).ment]).toEqual([0, 1]);
  });

  it('son Destin s’ajoute après le plafond d’une rangée à 0', () => {
    expect(heros(avecLesVecues(withOption(auDon(AUTRE_DON), AGES, VIEUX, cat))).fate).toBe(1);
  });

  it('sa spécialisation de remise fait payer moitié le Talent qu’elle nomme, plein prix les autres', () => {
    const [remise, autre] = [DON_DE_REMISE, AUTRE_DON].map((spec) => heros(auDon(spec)));
    const cout = (h: Combatant, id: string) => coutDuTalent(h, id, undefined, cat);
    expect([cout(remise, TALENT_REMISE), cout(remise, 'chanceux')]).toEqual([cout(autre, TALENT_REMISE) / 2, cout(autre, 'chanceux')]);
  });
});
