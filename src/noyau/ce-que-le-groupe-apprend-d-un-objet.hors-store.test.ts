/**
 * Ce que le groupe apprend d'un objet se dit par un fait `objet` sur l'objet désigné (#6859) : l'identification, la
 * recherche, la Détection d'artefact et l'Évaluation, sur le flux réel, sous un catalogue de fixtures. Un objet révélé
 * n'a qu'une forme, le champ `identified` absent (#4880). ADE II 04 l.43-52 ; ACE 12 l.29-42 ; LDB 10 l.336 ; LDB 59 l.41
 */
import { describe, it, expect } from 'vitest';
import { capterLesEntrees, ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueDeTest, MAINS_NUES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById, objetTenu } from '../engine/items/gabarit';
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
const RARE = 'rare-6859';
const EPEE = 'epee-6859';

const qualite = (id: string, label: string) => ({ id, type: 'qualities', label, polarite: 'defaut', subType: 'particularite', source }) as const;
const reussite = (palier: 'stupefiant' | 'impressionnant' | 'normal' | 'minime') => ({ on: 'reussite', palier, resolver: 'identifyByResearch' }) as const;

const LIVRE = {
  'books.json': [{ id: 'livre-de-base', type: 'books', label: 'Livre de base (fixture)', abbr: 'LDB', langue: null, folder: null }],
  'activities.json': [
    { id: IDENTIFICATION, type: 'activities', label: 'Identification (fixture)', icon: 'navigation/identifier', contexts: ['interlude'], source,
      tests: [{ skill: { id: 'savoir', spec: 'magie' }, difficulty: 'intermediaire' }], resolver: 'identify' },
    { id: RECHERCHE, type: 'activities', label: 'Recherche (fixture)', icon: 'navigation/identifier', contexts: ['interlude'], source,
      tests: [{ skill: { id: 'recherche' }, difficulty: 'complexe' }], resolver: 'identifyByResearch',
      issues: [reussite('stupefiant'), reussite('impressionnant'), reussite('normal'), reussite('minime')] },
  ],
  'qualities.json': [qualite(Q0, 'Q0 (fixture)'), qualite(Q1, 'Q1 (fixture)'), qualite(Q2, 'Q2 (fixture)'),
    { id: 'atout-d-arme-6859', type: 'qualities', label: 'Atout d’arme (fixture)', polarite: 'atout', subType: 'arme', source }],
  'apparences.json': [{ id: 'epee', type: 'apparences', label: 'Épée (fixture)' }, { id: 'hache', type: 'apparences', label: 'Hache (fixture)' }],
  'trappings.json': [
    MAINS_NUES_DE_TEST,
    { id: RARE, type: 'trappings', label: 'Rareté (fixture)', accord: 'feminin', categorie: 'trapping', subType: null,
      availability: 'rare', qualities: [], price: { gold: 1, silver: 0, brass: 0 }, source },
    { id: EPEE, type: 'trappings', label: 'Épée (fixture)', accord: 'feminin', categorie: 'melee', subType: null,
      availability: null, qualities: [], price: null, source, damage: { plusBF: true, flat: 4 } },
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
    { type: 'reglesOptionnelles', id: 'interlude-actif', label: 'Entre deux aventures', ref: 'LDB 21 l.108', group: 'Activités', kind: 'flag', default: true },
    { type: 'reglesOptionnelles', id: 'marche-evaluation-delai-jours', label: 'Délai de l’Évaluation (fixture)', ref: 'LDB 59 l.41', group: 'Marché', kind: 'param', default: 1, min: 0, max: 30 }],
} satisfies LivreDeTest;
const CAT = catalogueDeTest(LIVRE);

/** Alma, qui sait Savoir (Magie), Recherche, Évaluation et Intuition à 10 avances, Intelligence et Initiative 40 sauf
 *  surcharge, et porte `items`. */
const alma = (items: ItemInstance[] = [], intelligence = 40): Combatant => combattantDeTest({
  id: 'a', label: 'Alma', kind: 'heros', characteristics: { intelligence, initiative: 40 }, items,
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
/** L'artefact non identifié aux qualités `qualities`. */
const art = (qualities: string[]): ItemInstance =>
  ({ uid: 'art1', label: 'Épée de fixture', kind: 'melee', qualities: qualities.map((id) => ({ id })), enc: 1, equipped: false, identified: false });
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
/** L'état appris de l'objet `uid` d'Alma. */
const etat = (banc: Banc, uid = 'art1') => {
  const it = banc.getState().party.find((h) => h.id === 'a')!.items!.find((i) => i.uid === uid)!;
  return { identified: it.identified, magicKnown: it.magicKnown, suspectedQualities: it.suspectedQualities };
};

describe('l’identification d’un artefact, Savoir (Magie) Intermédiaire (ADE II 04 l.43-52)', () => {
  /** MUTATION : `magie` retirée de la branche réunie (`interlude/`) — rouge. */
  it('C1 — Savoir 60, d100 05, DR +6 : identifié, magie connue', () => {
    const h = alma([art([Q0])], 50);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 60, 5), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)], { identified: undefined, magicKnown: true, suspectedQualities: undefined }]);
  });

  /** MUTATION : `identified = true` au lieu de `revelerLObjet` (I6) — rouge. */
  it('C2 — Savoir 50, d100 15, DR +4 : identifié, magie connue', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 50, 15), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)], { identified: undefined, magicKnown: true, suspectedQualities: undefined }]);
  });

  /** MUTATION : `magie: true` sur la branche Succès — rouge. */
  it('C3 — Savoir 50, d100 25, DR +3 : identifié, sans magie', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 50, 25), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1 }, SI)], { identified: undefined, magicKnown: undefined, suspectedQualities: undefined }]);
  });

  /** MUTATION : `identified = true` au lieu de `delete` sur le Succès — deux tas, rouge. */
  it('C3b — l’épée identifiée rejoint l’épée neuve en un seul tas à la fiche (#4880)', () => {
    const premiere = itemFromTrappingById(EPEE, idsDeTest, undefined, undefined, CAT)!;
    const seconde: ItemInstance = { ...itemFromTrappingById(EPEE, idsDeTest, undefined, undefined, CAT)!, identified: false };
    const h = { ...alma([premiere, seconde]), loadouts: [] };
    const banc = intermede(h);
    const tas = () => ficheDuCombattant(banc.getState().party[0], () => undefined, CAT)!.possessions
      .filter((p) => p.uid === premiere.uid || p.uid === seconde.uid).map((p) => p.nombre);
    expect(tas(), 'témoin : l’épée non identifiée fait son propre tas').toEqual([1, 1]);
    jouerLActivite(banc, IDENTIFICATION, 50, 25, seconde.uid);
    expect(tas()).toEqual([2]);
  });

  /** MUTATION : branche Minime ramenée sur la branche Succès — rouge. */
  it('C4 — Savoir 50, d100 45, DR +1 (Succès Minime) : identifié, magie connue', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    expect(jouerLActivite(banc, IDENTIFICATION, 50, 45)).toEqual([E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)]);
  });

  /** MUTATION : émettre `meprise` sur l'Échec Minime — rouge. */
  it('C5 — Savoir 50, d100 56, DR 0 (Échec Minime) : aucun fait, rien d’appris', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 50, 56), etat(banc)]).toEqual([
      [], { identified: false, magicKnown: undefined, suspectedQualities: undefined }]);
  });

  /** MUTATION : branche `sl <= -2` retirée — rouge. */
  it('C6 — Savoir 50, d100 75, DR −2 (Échec) : méprise, sans soupçon', () => {
    const h = alma([art([Q0])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 50, 75), etat(banc).suspectedQualities]).toEqual([
      [E(h, { issue: 'meprise', valeur: 0 }, SI)], undefined]);
  });

  /** MUTATION : `particularitesASoupconner` rend les libellés — rouge. */
  it('C7 — Savoir 50, d100 95, DR −4 (Échec Impressionnant) : méprise, la seule Particularité candidate soupçonnée', () => {
    const h = alma([art([Q0, Q2])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, IDENTIFICATION, 50, 95), etat(banc).suspectedQualities]).toEqual([
      [E(h, { issue: 'meprise', valeur: 0, soupcons: [{ id: Q1 }] }, SI)], [Q1]]);
    expect(etapesJouees, 'une seule candidate, aucun dé').toEqual([]);
  });

  /** MUTATION : `nombre` 1 au lieu de 2 sur l'Échec Stupéfiant — rouge. */
  it('C8 et C8b — Savoir 40, d100 100, DR −6 : deux soupçons ; puis d100 05, DR +4 : révélé, les soupçons tombent', () => {
    const h = alma([art([Q0])], 30);
    const banc = intermede(h);
    const faits = jouerLActivite(banc, IDENTIFICATION, 40, 100);
    const S = etat(banc).suspectedQualities!;
    expect([[...S].sort(), faits]).toEqual([[Q1, Q2], [E(h, { issue: 'meprise', valeur: 0, soupcons: [{ id: S[0] }, { id: S[1] }] }, SI)]]);
    expect(etapesJouees, 'deux candidates, un dé ; la restante, aucun').toEqual(['qualiteDObjet']);
    /** MUTATION (C8b) : `revelerLObjet` remplacé par `delete it.identified` — rouge. */
    expect([jouerLActivite(banc, IDENTIFICATION, 40, 5), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, magie: true }, SI)], { identified: undefined, magicKnown: true, suspectedQualities: undefined }]);
  });

  /** MUTATION : `soupcons: []` émis (par un cast) — rouge. */
  it('C9 — Savoir 50, d100 95, DR −4, aucune candidate : méprise sans soupçon', () => {
    const h = alma([art([Q0, Q1, Q2])]);
    const banc = intermede(h);
    expect(jouerLActivite(banc, IDENTIFICATION, 50, 95)).toEqual([E(h, { issue: 'meprise', valeur: 0 }, SI)]);
  });

  it('C9a — sans Savoir (Magie), l’Activité se refuse (ADE II 04 l.41)', () => {
    const h = { ...alma([art([Q0])]), skills: [] };
    const banc = intermede(h);
    pratiquer(banc.getState, 'a', IDENTIFICATION, { itemUid: 'art1' });
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'noSavoirMagie', qui: nomDe(h) });
  });

  it('C9b — un Test de Savoir (Magie) Intermédiaire, l’Activité consommée (ADE II 04 l.41)', () => {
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

describe('la recherche sur un artefact, Recherche Complexe (ACE 12 l.29-42)', () => {
  /** MUTATION : seuil `paliers.normal` au lieu d'`impressionnant` — rouge (C11). */
  it('C10 — Recherche 40, d100 05, DR +4 : identifié, magie connue', () => {
    const h = alma([art([])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, RECHERCHE, 40, 5), etat(banc)]).toEqual([
      [E(h, { issue: 'identifiee', valeur: 1, magie: true }, SR)], { identified: undefined, magicKnown: true, suspectedQualities: undefined }]);
  });

  /** MUTATION : `identifiee` émise sur la branche principale — rouge. */
  it('C11 — Recherche 40, d100 35, DR +1 : magie connue, l’objet reste non identifié', () => {
    const h = alma([art([])]);
    const banc = intermede(h);
    expect([jouerLActivite(banc, RECHERCHE, 40, 35), etat(banc)]).toEqual([
      [E(h, { issue: 'magique', valeur: 1 }, SR)], { identified: false, magicKnown: true, suspectedQualities: undefined }]);
  });
});

/** Le banc du marché : Alma, et Bruno qui porte `itemsDeB`. */
function marche(itemsDeA: ItemInstance[], itemsDeB: ItemInstance[] = []): { banc: Banc; a: Combatant } {
  const banc = ouvrirLeBanc({ desFixes: true, catalogue: CAT });
  const a = { ...alma(itemsDeA), talents: [{ talentId: 'detection-d-artefact', times: 1 }] };
  const b = combattantDeTest({ id: 'b', label: 'Bruno', kind: 'heros', items: itemsDeB });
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

describe('la Détection d’artefact, Intuition 50 (LDB 10 l.336)', () => {
  /** MUTATION : `cible` = le porteur `b` ; ou `revele` non passé — rouge. */
  it('C12 — d100 05, DR +5 ≥ 1 règle : identifié, magie connue', () => {
    const { banc, a } = marche([], [art([])]);
    const faits = evaluer(banc, 'art1', 5, 'detection');
    const { identified, magicKnown, detectTriedBy } = deB(banc);
    expect([faits, { identified, magicKnown, detectTriedBy }]).toEqual([
      [E(a, { issue: 'identifiee', valeur: 1, magie: true })], { identified: undefined, magicKnown: true, detectTriedBy: ['a'] }]);
  });

  /** MUTATION : `allKnown = true` — rouge. */
  it('C13 — d100 50, DR 0 < 1 règle : magie connue, l’objet reste non identifié', () => {
    const { banc, a } = marche([], [art([])]);
    const faits = evaluer(banc, 'art1', 50, 'detection');
    const { identified, magicKnown } = deB(banc);
    expect([faits, { identified, magicKnown }]).toEqual([[E(a, { issue: 'magique', valeur: 1 })], { identified: false, magicKnown: true }]);
  });

  /** MUTATION : `isMagic` forcé vrai ; ou désignation par l'uid de ligne — rouge. */
  it('C14 — une ligne de butin sans magie : aucune aura, l’objet désigné par sa fiche', () => {
    const { banc, a } = marche([]);
    banc.setState({ pendingLoot: { title: fixtureText('Butin (fixture)'), gear: [ligneDeButin({ label: 'Dague de fixture', magic: false, effect: { type: 'giveTrapping', objet: { id: RARE }, identified: false } })] } });
    expect(evaluer(banc, 'L0', 5, 'detection')).toEqual([
      entreeDeFait(a, { genre: 'objet', ...A, objet: { id: RARE, nom: fixtureText('Dague de fixture') }, issue: 'sansAura', valeur: 0 })]);
  });

  /** MUTATION : émettre un fait sur l'échec ; ou `detecteur` non posé — rouge. */
  it('C15 — d100 95, DR −4 : aucun fait ; la tentative consommée se dit au geste', () => {
    const { banc } = marche([], [art([])]);
    const faits = evaluer(banc, 'art1', 95, 'detection');
    expect([faits, deB(banc).detectTriedBy, gestesDeLObjet(banc.getState(), 'b', 'art1')!.detecter!.refus]).toEqual([
      [], ['a'], { motif: 'detectionDejaTentee', objet: 'Épée de fixture' }]);
  });
});

describe('l’Évaluation, Évaluation 50 (LDB 59 l.41 ; LDB 12 l.94)', () => {
  const rare = (): ItemInstance => ({ ...itemFromTrappingById(RARE, idsDeTest, undefined, undefined, CAT)!, identified: false });
  const deA = (banc: Banc, uid: string) => banc.getState().party.find((h) => h.id === 'a')!.items!.find((i) => i.uid === uid)!;

  /** MUTATION : `estimation: { min: base, max: base }` ; ou `revele` non passé — rouge. */
  it('C16 — un objet Rare de 240 sous, d100 05 : évalué, estimé à ±10 %', () => {
    const objet = rare();
    const { banc, a } = marche([objet]);
    expect([evaluer(banc, objet.uid, 5), deA(banc, objet.uid).identified]).toEqual([
      [entreeDeFait(a, faitDeConnaissance(a, objetTenu(objet), { issue: 'evaluee', valeur: 1, estimation: { min: 216, max: 264 } }))], undefined]);
  });

  /** MUTATION : `estimation: { min: 0, max: 0 }` — rouge. */
  it('C17 — la ligne d’un objet personnalisé, sans prix de catalogue : évalué sans estimation, désigné par sa ligne', () => {
    const { banc, a } = marche([]);
    banc.setState({ pendingLoot: { title: fixtureText('Butin (fixture)'), gear: [ligneDeButin({ label: 'Babiole de fixture', magic: true, effect: { type: 'giveTrapping', custom: 'Babiole', identified: false } })] } });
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
