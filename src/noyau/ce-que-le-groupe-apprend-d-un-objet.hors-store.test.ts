/**
 * Ce que le groupe apprend d'un objet se dit par un fait `objet` sur l'objet désigné (#6859) : l'identification, la
 * recherche, la Détection d'artefact et l'Évaluation, sur le flux réel, sous un catalogue de fixtures. Un objet révélé
 * n'a qu'une forme, le champ `identified` absent (#4880) ; chaque palier dit les Qualités qu'il laisse tues (#7305). ADE II 21 l.43-52 ; ACE 93 l.29-42 ; LDB 10 l.334 ; LDB 59 l.41
 */
import type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
import type { EffetDInterlude } from '../data/schemas/defs-scenes/effetsDInterlude';
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
import { itemFromGive } from '../engine/items/don';
import { rendreInconnu } from '../engine/items/connaissance';
import { entreeDeFait, faitDeConnaissance, type ConnaissanceDObjet } from '../engine/faits';
import type { SourceDuFait } from '../engine/journal';
import type { Combatant, ItemInstance } from '../engine/types';
import { dayIndex } from '../engine/clock';
import { fromBrass } from '../engine/money';
import { fixtureText } from '../i18n/fixtureText';
import { pratiquer, activiteOuverte, idDeLActivite } from './interlude.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { gestesDeLObjet } from './gestesDeLObjet';
import { ficheDuCombattant } from './ficheDuPorteur';
import { applyEffects, applyEffectsLoot } from './effets/effets';
import { emptyNarratif } from './monde/campaignNarratif';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import type { LootGear } from './pendings/butin';
import { nomDe } from '../engine/nom';

const source = { book: 'livre-de-base', page: 1 } as const;
const IDENTIFICATION = 'identification-6859';
const RECHERCHE = 'recherche-6859';
const [Q0, Q1, Q2] = ['q0-6859', 'q1-6859', 'q2-6859'];
const [EVIDENTE, ACTIVATION, FABRICATION, AURA, TRANCHANT] = ['evidente-7305', 'activation-7305', 'fabrication-7305', 'aura-7305', 'tranchant-7305'];
const RELIQUE = 'relique-7305';
const RARE = 'rare-6859';
const EPEE = 'epee-6859';

const qualite = (id: string, label: string) => ({ id, type: 'qualities', label, polarite: 'defaut', subType: 'particularite', source }) as const;
type Apprentissage = Extract<EffetDInterlude, { type: 'identifierLObjet' }>['apprend'];
const apprend = (quoi: Apprentissage): FlowDeScene => ({ kind: 'effet', effet: { type: 'identifierLObjet', apprend: quoi } });
/** Au palier `value` ou mieux, `alors`, sinon `sinon`. */
const des = (value: 'impressionnant' | 'normal', alors: FlowDeScene, sinon: FlowDeScene): FlowDeScene => ({ kind: 'si', condition: { kind: 'slThreshold', op: '>=', value }, alors, sinon });
const seMeprend = (soupcons: number): FlowDeScene => ({ kind: 'effet', effet: { type: 'seMeprendre', soupcons } });
/** Au palier `value` ou pire, `alors`, sinon `sinon`. */
const auPire = (value: 'stupefiant' | 'impressionnant' | number, alors: FlowDeScene, sinon?: FlowDeScene): FlowDeScene => ({ kind: 'si', condition: { kind: 'slThreshold', op: '<=', value }, alors, ...(sinon ? { sinon } : {}) });

const LIVRE = {
  'books.json': [{ id: 'livre-de-base', type: 'books', label: 'Livre de base (fixture)', abbr: 'LDB', langue: null, folder: null }],
  'activities.json': [
    { id: IDENTIFICATION, type: 'activities', label: 'Identification (fixture)', icon: 'navigation/identifier', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'test', test: { skill: { id: 'savoir', spec: 'magie' }, difficulty: 'intermediaire' }, reussite: des('impressionnant', apprend('tout'), des('normal', apprend('visible'), apprend('uneCachee'))), echec: { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'subirLEnergieEtudiee' } }, apprend('evident'), auPire('stupefiant', seMeprend(2), auPire('impressionnant', seMeprend(1), auPire(-2, seMeprend(0))))] } } },
    { id: RECHERCHE, type: 'activities', label: 'Recherche (fixture)', icon: 'navigation/identifier', contexts: ['interlude'], source, temps: { activites: 1 },
      flow: { kind: 'test', test: { skill: { id: 'recherche' }, difficulty: 'complexe' }, reussite: des('impressionnant', apprend('tout'), apprend('activation')), echec: { kind: 'effet', effet: { type: 'subirLEnergieEtudiee' } } } },
  ],
  'qualities.json': [qualite(Q0, 'Q0 (fixture)'), qualite(Q1, 'Q1 (fixture)'), qualite(Q2, 'Q2 (fixture)'),
    { ...qualite(EVIDENTE, 'Évidente (fixture)'), aspect: true },
    { ...qualite(ACTIVATION, 'Activation (fixture)'), magieSi: { kind: 'objetIdentifie' } },
    { id: FABRICATION, type: 'qualities', label: 'Fabrication (fixture)', polarite: 'atout', subType: 'objet', source },
    { id: AURA, type: 'qualities', label: 'Aura (fixture)', polarite: 'atout', subType: 'objet', artefacts: ['arme'], capabilities: { objetMagique: true }, source },
    { id: TRANCHANT, type: 'qualities', label: 'Tranchant (fixture)', polarite: 'atout', subType: 'arme', artefacts: ['arme'], capabilities: { objetMagique: true, repetable: true }, source },
    { id: 'atout-d-arme-6859', type: 'qualities', label: 'Atout d’arme (fixture)', polarite: 'atout', subType: 'arme', source }],
  'artefacts.json': [{ id: 'arme', type: 'artefacts', label: 'Arme magique (fixture)', accord: 'feminin', nomInconnu: 'Arme (fixture)', source }],
  'apparences.json': [{ id: 'epee', type: 'apparences', label: 'Épée (fixture)' }, { id: 'hache', type: 'apparences', label: 'Hache (fixture)' }],
  'trappings.json': [
    MAINS_NUES_DE_TEST,
    { id: RARE, type: 'trappings', label: 'Rareté (fixture)', accord: 'feminin', categorie: 'trapping', subType: null,
      availability: 'rare', qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source },
    { id: EPEE, type: 'trappings', label: 'Épée (fixture)', accord: 'feminin', categorie: 'melee', subType: null,
      availability: null, qualities: [], price: null, source, damage: { plusBF: true, flat: 4 } },
    { id: RELIQUE, type: 'trappings', label: 'Relique (fixture)', accord: 'feminin', categorie: 'melee', subType: null, artefact: { id: 'arme' },
      availability: 'exotique', qualities: [{ id: Q0 }] as never, price: null, source, damage: { plusBF: true, flat: 4 } },
    { id: 'arme-simple', type: 'trappings', label: 'Arme simple (fixture)', accord: 'feminin', categorie: 'melee', subType: null,
      availability: 'commune', qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source, damage: { plusBF: true, flat: 4 } },
  ],
  'talents.json': [{ id: 'detection-d-artefact', type: 'talents', label: 'Détection (fixture)', max: 1, test: null, specs: [], source }],
  'skills.json': [
    { id: 'savoir', type: 'skills', label: 'Savoir', characteristic: 'intelligence', acces: 'avancee', specs: [{ id: 'magie', label: 'Magie' }], source },
    { id: 'recherche', type: 'skills', label: 'Recherche', characteristic: 'intelligence', acces: 'avancee', specs: [], source },
    { id: 'evaluation', type: 'skills', label: 'Évaluation', characteristic: 'intelligence', acces: 'avancee', specs: [], source },
    { id: 'intuition', type: 'skills', label: 'Intuition', characteristic: 'initiative', acces: 'base', specs: [], source },
  ],
  'stakes.json': [
    { id: 'evaluation-evaluer', type: 'stakes', label: 'Évaluation (fixture)', cascade: 'flux', template: 'Enjeu de fixture.', form: 'descripteur', source },
    { id: 'evaluation-detecter', type: 'stakes', label: 'Détection (fixture)', cascade: 'flux', template: 'Enjeu de fixture.', form: 'descripteur', source },
  ],
  'encumbranceTiers.json': [{ id: 'tier-0', type: 'encumbranceTiers', label: 'Palier 0', tier: 0, movePenalty: 0, moveFloor: 0, agilityPenalty: 0,
    agilityFloor: null, travelFatigue: 0, extenueSupplementaire: 0, immobile: false, source }],
  'regles.json': [{ id: 'soutien', type: 'regles', label: 'Soutien (fixture)', desc: '', source, augmentationExigee: 'toujours' }],
  'calendarPhases.json': [{ id: 'aube', type: 'calendarPhases', seuil: 300, label: 'Aube', icon: 'temps/aube' }],
  'reglesOptionnelles.json': [...REGLES_DES_FLUX,
    { type: 'reglesOptionnelles', id: 'interlude-actif', label: 'Entre deux aventures', citation: 'LDB 21 l.108', group: 'Activités', kind: 'flag', default: true },
    { type: 'reglesOptionnelles', id: 'marche-evaluation-delai-jours', label: 'Délai de l’Évaluation (fixture)', citation: 'LDB 59 l.41', group: 'Marché', kind: 'param', default: 1, min: 0, max: 30 }],
} satisfies LivreDeTest;
const CAT = catalogueDeTest(LIVRE);

/** Alma, qui sait Savoir (Magie), Recherche, Évaluation et Intuition à 10 avances, Intelligence et Initiative 40 sauf
 *  surcharge, et porte `items`. */
const alma = (items: ItemInstance[] = [], intelligence = 40): Combatant => combattantDeTest({
  id: 'a', label: 'Alma', camp: 'groupe', characteristics: { intelligence, initiative: 40 }, items,
  skills: [
    { id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 10 },
    { id: 'recherche', characteristic: 'intelligence', advances: 10 },
    { id: 'evaluation', characteristic: 'intelligence', advances: 10 },
    { id: 'intuition', characteristic: 'initiative', advances: 10 },
  ],
});
const A = { cible: 'a', camp: 'groupe' } as const;
const O = { id: 'art1', nom: fixtureText('Épée de fixture') };
const SI: SourceDuFait = { entite: { kind: 'activite', id: IDENTIFICATION } };
const SR: SourceDuFait = { entite: { kind: 'activite', id: RECHERCHE } };
/** L'objet non identifié aux qualités `qualities`. */
const art = (qualities: string[]): ItemInstance => {
  const it: ItemInstance = { uid: 'art1', label: 'Épée de fixture', kind: 'melee', qualities: qualities.map((id) => ({ id })), enc: 1, equipped: false };
  rendreInconnu(it, undefined, CAT);
  return it;
};
/** L'entrée du fait de ce qu'Alma apprend de l'artefact. */
const E = (h: Combatant, x: ConnaissanceDObjet, src?: SourceDuFait) => entreeDeFait(h, { genre: 'objet', ...A, objet: O, ...x }, src);

/** Le banc d'un intermède ouvert, trois Activités à Alma, qui porte `items`. */
function intermede(h: Combatant): Banc {
  const banc = ouvrirLeBanc({ desFixes: true, catalogue: CAT });
  banc.setState({ party: [h], battle: null, pendingCascade: null });
  banc.setState({ interlude: { semaines: 1, phase: 'activities', perHero: { [h.id]: { left: 3, granted: 3, revenueBrass: 0 } } } });
  return banc;
}
/** Les étapes de cascade de la dernière Activité jouée. */
let etapesJouees: ReturnType<typeof draineCascade> = [];
/** Alma pratique `activite` sur l'artefact : la valeur `cible` lue avant le dé, le d100 imposé, le jet validé. Rend les
 *  faits écrits. */
function jouerLActivite(banc: Banc, activite: string, cible: number, d100: number, itemUid = 'art1') {
  const entrees = capterLesEntrees(banc);
  const get = banc.getState;
  pratiquer(get, 'a', activite, { itemUid });
  get().jetLancer('cascade', idDeLActivite(get()));
  expect(activiteOuverte(get())!.target, 'la valeur du Test avant le dé').toBe(cible);
  get().jetImposerLeResultat('cascade', d100, idDeLActivite(get()));
  get().jetValider('cascade');
  etapesJouees = draineCascade(get);
  return entrees.filter((e) => e.sorte === 'fait');
}
/** Ce que le groupe sait de `it` : son état, et ses Qualités tues, dans leur ordre. */
const savoir = ({ identified, particularitesTues, magicKnown, suspectedQualities, qualities }: ItemInstance) =>
  ({ identified, particularitesTues, magicKnown, suspectedQualities, tues: qualities.filter((q) => q.tue).map((q) => q.id) });
/** L'état appris de l'objet `uid` d'Alma. */
const etat = (banc: Banc, uid = 'art1') => savoir(banc.getState().party.find((h) => h.id === 'a')!.items!.find((i) => i.uid === uid)!);
/** Ce que sait le groupe d'un objet, sous les seules clés que `x` change d'un objet révélé. */
const S = (x: Partial<ReturnType<typeof savoir>> = {}) => ({ identified: undefined, particularitesTues: undefined, magicKnown: undefined, suspectedQualities: undefined, tues: [], ...x });

describe('l’identification d’un artefact, Savoir (Magie) Intermédiaire (ADE II 21 l.43-52)', () => {
  const TOUTES = [Q0, EVIDENTE, Q1, AURA];
  const joue = (d100: number, qualities = TOUTES, intelligence = 40) => {
    const h = alma([art(qualities)], intelligence);
    const banc = intermede(h);
    return { h, banc, faits: jouerLActivite(banc, IDENTIFICATION, intelligence + 10, d100) };
  };

  it('avant tout Test, tout est tu : l’objet non identifié ne dit aucune de ses Qualités', () => {
    expect(savoir(art(TOUTES))).toEqual(S({ identified: false, tues: TOUTES }));
  });

  it('C1 — Succès Stupéfiant (DR +6) : identifié, tout est su, magie connue', () => {
    const { h, banc, faits } = joue(5, TOUTES, 50);
    expect([faits, etat(banc)]).toEqual([[E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)], S({ magicKnown: true })]);
  });

  it('C2 — Succès Impressionnant (DR +4) : identifié, tout est su, magie connue', () => {
    const { h, banc, faits } = joue(15);
    expect([faits, etat(banc)]).toEqual([[E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)], S({ magicKnown: true })]);
  });

  it('C3 — Succès (DR +3) : identifié, l’évidente apprise, les cachées tues', () => {
    const { h, banc, faits } = joue(25);
    expect([faits, etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, apprises: [{ id: EVIDENTE }] }, SI)], S({ particularitesTues: true, tues: [Q0, Q1] })]);
  });

  it('C3b — l’épée ordinaire, révélée, rejoint l’épée neuve en un seul tas à la fiche (#4880) ; à demi connue, elle fait le sien', () => {
    const premiere = itemFromTrappingById(EPEE, idsDeTest, undefined, undefined, CAT)!;
    const seconde = itemFromTrappingById(EPEE, idsDeTest, undefined, undefined, CAT)!;
    rendreInconnu(seconde, undefined, CAT);
    const h = { ...alma([premiere, seconde]), loadouts: [{ id: 'deux-epees', main: premiere.uid, secondaire: seconde.uid }], activeLoadoutId: 'deux-epees' };
    const banc = intermede(h);
    const tas = () => ficheDuCombattant(banc.getState().party[0], () => undefined, CAT).possessions
      .filter((p) => p.uid === premiere.uid || p.uid === seconde.uid).map((p) => p.nombre);
    expect(tas(), 'témoin : l’épée non identifiée fait son propre tas').toEqual([1, 1]);
    jouerLActivite(banc, IDENTIFICATION, 50, 25, seconde.uid);
    expect(tas()).toEqual([1, 1]);
    jouerLActivite(banc, IDENTIFICATION, 50, 5, seconde.uid);
    expect(tas()).toEqual([2]);
  });

  it('C4 — Succès Minime (DR +1) : une seule Particularité cachée apprise, les soupçons gardés', () => {
    const objet = { ...art(TOUTES), suspectedQualities: [Q2] };
    const h = alma([objet]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 50, 45), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, apprises: [{ id: Q0 }, { id: EVIDENTE }] }, SI)],
      S({ particularitesTues: true, suspectedQualities: [Q2], tues: [Q1] })]);
  });

  it('C5 — Échec Minime (DR 0) : l’évidente reconnue, l’objet non identifié ; aucun fait sans elle', () => {
    const { h, banc, faits } = joue(56);
    expect([faits, etat(banc)]).toEqual([
      [E(h, { issue: 'reconnues', valeur: 1, apprises: [{ id: EVIDENTE }] }, SI)], S({ identified: false, tues: [Q0, Q1, AURA] })]);
    expect(joue(56, [Q0]).faits).toEqual([]);
  });

  it('C6 — Échec (DR −2) : l’évidente reconnue, puis la méprise, sans soupçon', () => {
    const { h, banc, faits } = joue(75);
    expect([faits, etat(banc)]).toEqual([
      [E(h, { issue: 'reconnues', valeur: 1, apprises: [{ id: EVIDENTE }] }, SI), E(h, { issue: 'meprise', valeur: 0 }, SI)],
      S({ identified: false, tues: [Q0, Q1, AURA] })]);
  });

  it('C7 — Échec Impressionnant (DR −4) : l’évidente reconnue, une Particularité cachée qu’il n’a pas soupçonnée, jamais une évidente', () => {
    const { h, banc, faits } = joue(95, [Q0, ACTIVATION, Q2]);
    expect([faits, etat(banc).suspectedQualities]).toEqual([[E(h, { issue: 'meprise', valeur: 0, soupcons: [{ id: Q1 }] }, SI)], [Q1]]);
    expect(etapesJouees, 'une seule candidate, aucun dé').toEqual([]);
  });

  it('C8 et C8b — Échec Stupéfiant (DR −6) : deux soupçons ; puis un Succès Impressionnant : révélé, les soupçons tombent', () => {
    const h = alma([art([Q0, ACTIVATION])], 30);
    const banc = intermede(h);
    const faits = jouerLActivite(banc, IDENTIFICATION, 40, 100);
    const soupcons = etat(banc).suspectedQualities!;
    expect([[...soupcons].sort(), faits]).toEqual([[Q1, Q2], [E(h, { issue: 'meprise', valeur: 0, soupcons: [{ id: soupcons[0] }, { id: soupcons[1] }] }, SI)]]);
    expect(etapesJouees, 'deux candidates, un dé ; la restante, aucun').toEqual(['qualiteDObjet']);
    expect([jouerLActivite(banc, IDENTIFICATION, 40, 5), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)], S({ magicKnown: true })]);
  });

  it('C9 — Échec Impressionnant, aucune candidate : méprise sans soupçon', () => {
    const { h, faits } = joue(95, [Q0, Q1, Q2, ACTIVATION]);
    expect(faits).toEqual([E(h, { issue: 'meprise', valeur: 0 }, SI)]);
  });

  it('un artefact du catalogue ne dit que son genre ; identifié, il se nomme', () => {
    const relique = itemFromGive({ trappingId: RELIQUE, identified: false }, idsDeTest, undefined, undefined, undefined, CAT)!;
    expect([relique.label, savoir(relique)]).toEqual(['Arme (fixture)', S({ identified: false, tues: [Q0] })]);
    const banc = intermede(alma([relique]));
    jouerLActivite(banc, IDENTIFICATION, 50, 25, relique.uid);
    expect([banc.getState().party[0].items![0].label, etat(banc, relique.uid)]).toEqual(['Relique (fixture)', S({ particularitesTues: true, tues: [Q0] })]);
  });

  it('C9a — sans Savoir (Magie), l’Activité se refuse (ADE II 21 l.41)', () => {
    const h = { ...alma([art([Q0])]), skills: [] };
    const banc = intermede(h);
    pratiquer(banc.getState, 'a', IDENTIFICATION, { itemUid: 'art1' });
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'nonTentable', qui: nomDe(h), quoi: { skill: { id: 'savoir', spec: 'magie' } } });
  });

  it('C9b — un Test de Savoir (Magie) Intermédiaire, l’Activité consommée (ADE II 21 l.41)', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    pratiquer(banc.getState, 'a', IDENTIFICATION, { itemUid: 'art1' });
    expect(activiteOuverte(banc.getState())).toMatchObject({ activityId: IDENTIFICATION, difficulty: 'intermediaire' });
    banc.getState().jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.getState().jetImposerLeResultat('cascade', 25, idDeLActivite(banc.getState()));
    banc.getState().jetValider('cascade');
    expect(banc.getState().interlude!.perHero.a.left).toBe(2);
  });
});

describe('la recherche sur un artefact, Recherche Complexe (ACE 93 l.29-42)', () => {
  it('C10 — DR +4 : identifié, tout est su, magie connue', () => {
    const h = alma([art([Q0, ACTIVATION])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, RECHERCHE, 40, 5), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, magie: true }, SR)], S({ magicKnown: true })]);
  });

  it('C11 — DR +1 : la fonction principale et comment l’activer ; les autres Particularités restent tues', () => {
    const h = alma([art([Q0, ACTIVATION, AURA])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, RECHERCHE, 40, 35), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, apprises: [{ id: ACTIVATION }] }, SR)], S({ particularitesTues: true, magicKnown: true, tues: [Q0] })]);
  });

  it('l’échec n’apprend rien', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, RECHERCHE, 40, 75), etat(banc)]).toEqual([[], S({ identified: false, tues: [Q0] })]);
  });
});

/** Le banc du marché : Alma, et Bruno qui porte `itemsDeB`. */
function marche(itemsDeA: ItemInstance[], itemsDeB: ItemInstance[] = []): { banc: Banc; a: Combatant } {
  const banc = ouvrirLeBanc({ desFixes: true, catalogue: CAT });
  const a = { ...alma(itemsDeA), talents: [{ talentId: 'detection-d-artefact', times: 1 }] };
  const b = combattantDeTest({ id: 'b', label: 'Bruno', camp: 'groupe', items: itemsDeB });
  banc.setState({ party: [a, b], battle: null });
  return { banc, a };
}
/** L'Évaluation (ou la Détection) de `uid`, d100 `d100` : les faits écrits. */
function evaluer(banc: Banc, uid: string, d100: number, mode?: 'detection') {
  const entrees = capterLesEntrees(banc);
  banc.getState().evaluerLObjet(uid, mode);
  lesDesA(1, d100, () => banc.getState().jetLancer('cascade'));
  banc.getState().jetValider('cascade');
  return entrees.filter((e) => e.sorte === 'fait');
}
/** L'objet `uid` de Bruno. */
const deB = (banc: Banc, uid = 'art1') => banc.getState().party.find((h) => h.id === 'b')!.items!.find((i) => i.uid === uid)!;
/** Une ligne de butin hors victoire. */
const ligneDeButin = (g: Omit<LootGear, 'uid'>): LootGear => ({ uid: 'L0', ...g }) as LootGear;

describe('la Détection d’artefact, Intuition 50 (LDB 10 l.334)', () => {
  it('C12 — DR +5, trois règles : révélé, magie connue', () => {
    const { banc, a } = marche([], [art([AURA, TRANCHANT, Q0])]);
    expect([evaluer(banc, 'art1', 5, 'detection'), savoir(deB(banc)), deB(banc).detectTriedBy]).toEqual([
      [E(a, { issue: 'identifiee', valeur: 1, magie: true })], S({ magicKnown: true }), ['a']]);
  });

  it('C13 — DR 0 : la magie sentie, aucune règle spéciale', () => {
    const { banc, a } = marche([], [art([AURA, TRANCHANT, Q0])]);
    expect([evaluer(banc, 'art1', 50, 'detection'), savoir(deB(banc))]).toEqual([
      [E(a, { issue: 'magique', valeur: 1, apprises: [{ id: AURA }] })], S({ identified: false, magicKnown: true, tues: [TRANCHANT, Q0] })]);
  });

  it('C13b — DR +1, deux règles : une seule apprise', () => {
    const { banc, a } = marche([], [art([TRANCHANT, Q0])]);
    expect([evaluer(banc, 'art1', 45, 'detection'), savoir(deB(banc))]).toEqual([
      [E(a, { issue: 'magique', valeur: 1, apprises: [{ id: TRANCHANT }] })], S({ identified: false, magicKnown: true, tues: [Q0] })]);
  });

  /** MUTATION : `isMagic` forcé vrai ; ou désignation par l'uid de ligne — rouge. */
  it('C14 — une ligne de butin sans magie : aucune aura, l’objet désigné par sa fiche', () => {
    const { banc, a } = marche([]);
    banc.setState({ pendingLoot: { title: fixtureText('Butin (fixture)'), gear: [ligneDeButin({ label: 'Rareté (fixture)', effect: { type: 'giveTrapping', objet: { id: RARE }, identified: false } })] } });
    expect(evaluer(banc, 'L0', 5, 'detection')).toEqual([
      entreeDeFait(a, { genre: 'objet', ...A, objet: { id: RARE, nom: fixtureText('Rareté (fixture)') }, issue: 'sansAura', valeur: 0 })]);
  });

  /** MUTATION : émettre un fait sur l'échec ; ou `detecteur` non posé — rouge. */
  it('C15 — d100 95, DR −4 : aucun fait ; la tentative consommée se dit au geste', () => {
    const { banc } = marche([], [art([AURA])]);
    const faits = evaluer(banc, 'art1', 95, 'detection');
    expect([faits, deB(banc).detectTriedBy, gestesDeLObjet(banc.getState(), 'b', 'art1')!.detecter!.refus]).toEqual([
      [], ['a'], { motif: 'detectionDejaTentee', objet: 'Épée de fixture' }]);
  });
});

describe('l’Évaluation, Évaluation 50 (LDB 59 l.41 ; LDB 12 l.94)', () => {
  const rare = (...qualities: string[]): ItemInstance => itemFromGive({ trappingId: RARE, qualities, identified: false }, idsDeTest, undefined, undefined, undefined, CAT)!;
  const deA = (banc: Banc, uid: string) => banc.getState().party.find((h) => h.id === 'a')!.items!.find((i) => i.uid === uid)!;

  /** MUTATION : `estimation: { min: base, max: base }` ; ou `revele` non passé — rouge. */
  it('C16 — un objet Rare de 240 sous, d100 05 : évalué, estimé à ±10 %', () => {
    const objet = rare();
    const { banc, a } = marche([objet]);
    expect([evaluer(banc, objet.uid, 5), deA(banc, objet.uid).identified]).toEqual([
      [entreeDeFait(a, faitDeConnaissance(a, objetTenu(objet), { issue: 'evaluee', valeur: 1, estimation: { min: 216, max: 264 } }))], undefined]);
  });

  it('la Fabrication se juge ; la magie et les Particularités restent tues, et l’objet non identifié', () => {
    const objet = rare(FABRICATION, AURA, Q0);
    const { banc, a } = marche([objet]);
    expect([evaluer(banc, objet.uid, 5), savoir(deA(banc, objet.uid)), deA(banc, objet.uid).appraiseTriedDay]).toEqual([
      [entreeDeFait(a, faitDeConnaissance(a, objetTenu(objet), { issue: 'evaluee', valeur: 1, inconnu: true }))],
      S({ identified: false, tues: [AURA, Q0] }), dayIndex(banc.getState().gameTime)]);
  });

  /** MUTATION : `estimation: { min: 0, max: 0 }` — rouge. */
  it('C17 — la ligne d’un objet personnalisé, sans prix de catalogue : évalué sans estimation, désigné par sa ligne', () => {
    const { banc, a } = marche([]);
    banc.setState({ pendingLoot: { title: fixtureText('Butin (fixture)'), gear: [ligneDeButin({ label: 'Babiole de fixture', effect: { type: 'giveTrapping', custom: 'Babiole de fixture', identified: false } })] } });
    const faits = evaluer(banc, 'L0', 5);
    expect([faits, banc.getState().pendingLoot!.gear[0].effect!.identified]).toEqual([
      [entreeDeFait(a, faitDeConnaissance(a, { id: 'L0', nom: fixtureText('Babiole de fixture') }, { issue: 'evaluee', valeur: 1 }))], undefined]);
  });

  /** MUTATION : émettre un fait sur l'échec ; ou `appraiseTriedDay` non posé — rouge. */
  it('C18 — d100 95, DR −4 : aucun fait ; le délai se dit au geste', () => {
    const objet = rare();
    const { banc } = marche([objet]);
    const faits = evaluer(banc, objet.uid, 95);
    expect([faits, deA(banc, objet.uid).appraiseTriedDay, gestesDeLObjet(banc.getState(), 'a', objet.uid)!.evaluer!.refus]).toEqual([
      [], dayIndex(banc.getState().gameTime), { motif: 'evaluationARetenter', objet: objet.label, jours: 1 }]);
  });

  describe('un objet de campagne s’évalue sur sa fiche de campagne, porté comme en ligne de butin (#2967)', () => {
    const lame = objetDeCampagne({ id: 'lame-6859', label: 'Lame du relais (fixture)', availability: 'commune', price: fromBrass(480) }, CAT);
    const attendu = (a: Combatant) => [entreeDeFait(a, faitDeConnaissance(a, { id: 'lame-6859', nom: fixtureText('Lame du relais (fixture)') }, { issue: 'evaluee', valeur: 1, estimation: { min: 480, max: 480 } }))];
    const campagne = () => {
      const m = marche([]);
      m.banc.setState({ campaignNarratif: { ...emptyNarratif(), objets: [lame] } });
      return m;
    };

    /** MUTATION : fiche du catalogue lue au lieu de la fiche de campagne — rouge. */
    it('C22 — portée, d100 01', () => {
      const { banc, a } = campagne();
      applyEffects(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'lame-6859' }, heroId: 'a' }]);
      const { uid } = banc.getState().party[0].items!.find((i) => i.trappingId === 'lame-6859')!;
      expect(evaluer(banc, uid, 1)).toEqual(attendu(a));
    });

    /** MUTATION : désignation par l'uid de la ligne — rouge. */
    it('C23 — en ligne de butin, d100 01 : la même entrée', () => {
      const { banc, a } = campagne();
      applyEffectsLoot(banc.getState, banc.setState, [{ type: 'giveTrapping', objet: { id: 'lame-6859' }, identified: false }], fixtureText('Coffre (fixture)'));
      expect(evaluer(banc, banc.getState().pendingLoot!.gear[0].uid, 1)).toEqual(attendu(a));
    });
  });
});
