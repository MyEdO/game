import { EMPTY_FLOW } from '../engine/flowCore';
import { joue } from '../engine/effetsDActivite';
import { describe, expect, it } from 'vitest';
import { modificateurDeDifficulte, type Combatant } from '../engine/types';
import { catalogueDeTest, livreDe, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { profilDeStatbloc } from './pnjPriant.testkit';
import { activityById } from '../engine/activities';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { effectiveChar } from '../engine/characteristics';
import { makeRNG } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { profilDeLaBete, type Possession } from '../engine/possession';
import { testValue } from '../engine/skills';
import { traitCapability } from '../engine/traits/dispatch';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from './banc.testkit';
import { battleRng } from './battleRng';
import { verserEnBourse } from './bourse.testkit';
import { ficheDuPorteur } from './ficheDuPorteur';
import { draineEtapes } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { clore, pratiquer, preJetPropose, tirerSansEffet, expertDeTest, activiteOuverte, idDeLActivite } from './interlude.testkit';
import { type Scene } from './monde/scene';
import { projeterLaBete } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { fireTriggers } from './declenchement';
import { stacks } from '../engine/pionsDEtat';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { withBourseMoney } from '../engine/bourse';
import { moralDeTest } from '../engine/moralDeTest.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { COND } from '../engine/etatsNommes';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

const SCENE = { ...emptyScene('altdorf-centre', 1, 1), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol'] }] };
const SOURCE = { book: 'livre-de-base', page: 1 } as const;
const ACTIVITE = 'dressage-de-test';
const DOUEES = 'betes-douees-de-test';
const BESTIAL = 'sauvage-de-test';
const FLAIR = 'flair-de-test';
/** Les disciplines de fixture : quatre communes, deux de chasse du molosse, une du rapace. */
const [APPRIVOISE, COMMUNE, GUERRE, HARMONIE] = ['apprivoise-de-test', 'commune-de-test', 'guerre-de-test', 'harmonie-de-test'];
const [PISTAGE, RABAT, TOURNOIE] = ['pistage-de-test', 'rabat-de-test', 'tournoie-de-test'];
const COMMUNES = [APPRIVOISE, COMMUNE, GUERRE, HARMONIE];
const DISCIPLINES = [...COMMUNES, PISTAGE, RABAT].sort();
const [MOLOSSE, LIMIER, RAPACE, DESTRIER, FELIN] = ['molosse-de-test', 'limier-de-test', 'rapace-de-test', 'destrier-de-test', 'felin-de-test'];
const MAQUIGNON = 'maquignon-de-test';

const trait = (id: string, champs: object = {}) => ({ id, type: 'traits', label: `Trait ${id}`, desc: 'Un Trait.', source: SOURCE, ...champs });
const discipline = (id: string, champs: object = {}) => trait(id, { disciplineDeDressage: true, ...champs });
const creature = (id: string, spec: string, champs: object = {}) => ({
  id, type: 'creatures', label: `Créature ${id}`, titre: null, folder: null, char: profilDeStatbloc(), traits: [{ id: BESTIAL }], optionals: [],
  skills: [], talents: [], trappings: [], spells: [], specialisationDeDressage: spec, source: SOURCE, ...champs,
});
const etal = { purchase: { price: { gold: 2, silver: 0, brass: 0 }, availability: 'commune' } };

/** Le livre des bêtes de fixture : leurs Traits, leurs fiches, leurs Spécialisations, leur Activité et leur marchand. */
const livreDesBetes = (): LivreDeTest => {
  const livre = livreDe(catalogueDuBanc());
  return {
    ...livre,
    'groups.json': [...livre['groups.json'] ?? [], { id: DOUEES, type: 'groups', label: 'Bêtes douées de test', source: SOURCE }],
    'skills.json': livre['skills.json']?.map((k) => (k.id === 'dressage' ? { ...k, specs: ['molosse', 'rapace', 'destrier', 'felin'].map((id) => ({ id, label: id })) } : k)),
    'traits.json': [
      ...(livre['traits.json'] ?? []).map((t) => ({ ...t, disciplineDeDressage: undefined })),
      trait(BESTIAL, { capabilities: { bestial: true } }),
      trait(FLAIR),
      discipline(APPRIVOISE, { bonusDeCaracteristiqueAppris: { sociabilite: { n: 2, sides: 10 } }, suppressesCapabilities: ['bestial'] }),
      discipline(COMMUNE),
      discipline(GUERRE, { passive: [{ op: 'charMod', characteristic: 'capacite-de-combat', mod: 10 }] }),
      discipline(HARMONIE, { harmonie: { groupe: { id: DOUEES }, prerequis: { id: APPRIVOISE }, duration: { semaines: 1 } } }),
      discipline(PISTAGE, { disciplineDeChasse: { specialisations: ['molosse'], difficulty: 'complexe' }, confereTrait: { id: FLAIR } }),
      discipline(RABAT, { disciplineDeChasse: { specialisations: ['molosse'], difficulty: 'complexe' } }),
      discipline(TOURNOIE, { disciplineDeChasse: { specialisations: ['rapace'], difficulty: 'difficile' } }),
    ],
    'creatures.json': [
      ...livre['creatures.json'] ?? [],
      creature(MOLOSSE, 'molosse', etal),
      creature(LIMIER, 'molosse', { traits: [{ id: BESTIAL }, { id: FLAIR }] }),
      creature(RAPACE, 'rapace'),
      creature(DESTRIER, 'destrier', { traits: [{ id: GUERRE }] }),
      creature(FELIN, 'felin', { grantGroups: [DOUEES], purchase: { ...etal.purchase, availability: 'exotique', dresse: [APPRIVOISE] } }),
    ],
    'merchants.json': [{ id: MAQUIGNON, type: 'merchants', label: 'Maquignon de test', categorie: { subTypes: ['animaux-et-vehicules'] }, resaleRate: 0.5, unitKinds: ['bete'] }],
    'activities.json': [
      ...(livre['activities.json'] ?? []).filter((a) => !joue('dresserLaBete')(a)),
      {
        id: ACTIVITE, type: 'activities', label: 'Dressage de test', icon: 'action/commander', contexts: ['interlude'], source: SOURCE, desc: 'Un dressage.',
        temps: { activites: 1 },
        flow: { kind: 'test', test: { aComposer: 'dressage', difficulty: 'accessible' }, reussite: { kind: 'effet', effet: { type: 'dresserLaBete',
          voiesParGroupe: [{ groupe: { id: DOUEES }, discipline: { id: APPRIVOISE }, skill: EMPRISE.skill, talent: { id: OFFICE }, mature: 'complexe' }],
        } }, echec: EMPTY_FLOW },
        stake: [{ genre: 'reussite', titre: 'Réussite', effet: 'ton animal apprend.' }], stakeForm: 'descripteur',
      },
    ],
  } as unknown as LivreDeTest; // ids de fixture hors de l’index des ids
};

type Bete = Extract<Possession, { nature: 'bete' }>;
type Coeur = '4e' | '5e';
const EMPRISE = { skill: { id: 'emprise-sur-les-animaux' } };
const OFFICE = 'affinite-avec-les-animaux';
const SORCIER = { talentId: 'magie-mineure', times: 1 };
const dressage = (spec: string) => ({ skill: { id: 'dressage', spec } });
const dresseurDe = (...specs: string[]): Combatant['skills'] => specs.map((spec) => ({ id: 'dressage', spec, characteristic: 'intelligence', advances: 1 }));

/** Un groupe de deux héros à l'interlude (`semaines`) ou en route, et la bête du premier. ADE3 68-70 */
function unMaitreEtSaBete({ talents = [], competences = [], jeune, ref = { id: FELIN }, appris, semaines, coeur = '4e', regles }: {
  talents?: string[]; competences?: Combatant['skills']; jeune?: true; ref?: Bete['ref']; appris?: string[]; semaines?: number; coeur?: Coeur; regles?: LivreDeTest['regles'];
}) {
  const heros = [1, 2].map((n) => combattantDeTest({
    id: `maitre-${n}`, label: `Maître ${n}`, camp: 'groupe', talents: talents.map((talentId) => ({ talentId, times: 1 })), skills: competences,
  }));
  const catalogue = catalogueDeTest({ ...livreDesBetes(), regles, coeur });
  const banc = ouvrirLeBanc({ catalogue, graine: 7, desFixes: true, etat: { party: heros, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) } });
  banc.actions.lancerLaScene(SCENE);
  const compagne: Bete = {
    uid: 'pos-bete', nature: 'bete', ownerId: heros[0].id, items: [], location: { kind: 'avec-son-proprietaire' },
    ref,
    ...(jeune ? { jeune } : {}), ...(appris ? { learnedTraits: appris } : {}),
  };
  banc.setState((s) => ({ possessions: [compagne], ...avecLaPosition(s, { lieu: lieuDeTest('altdorf') }) }));
  if (semaines) {
    banc.actions.ouvrirLInterlude(semaines);
    tirerSansEffet(banc.getState);
    expect(banc.getState().interlude?.phase).toBe('activities');
  }
  const bete = () => banc.getState().possessions.find((p): p is Bete => p.uid === compagne.uid)!;
  const passer = (jours: number) => { for (let j = 0; j < jours; j++) banc.actions.avancerLeTemps(MINUTES_PER_DAY); };
  return { banc, h: heros[0], autre: heros[1], bete, passer };
}
const unMolosse = (coeur?: Coeur) => unMaitreEtSaBete({ semaines: 3, coeur, ref: { id: MOLOSSE }, competences: dresseurDe('molosse') });

/** La partie de `banc` sauvée puis rechargée sous son catalogue, le groupe hors de toute carte. */
function recharger(banc: Banc) {
  banc.setState((s) => avecLaPosition(s, null));
  chargerSurLeBanc(banc, sauverLeBanc(banc), banc.getState().catalogue);
}

const dompter = { animalUid: 'pos-bete', disciplineId: APPRIVOISE };

/** L'Activité en cours réussie, ses dés tirés. */
function reussir({ getState, actions }: Banc) {
  actions.jetLancer('cascade', idDeLActivite(getState()));
  actions.jetImposerLeResultat('cascade', 1, idDeLActivite(getState()));
  actions.jetValider('cascade');
  draineEtapes(getState);
}

describe('Dressage d’un animal possédé (LDB 23 l.128 ; CRB 048 l.49)', () => {
  it.each(['4e', '5e'] as const)('cœur %s : applique et sauvegarde la discipline apprise', (coeur) => {
    const { banc, h, bete } = unMolosse(coeur);
    const chien = bete();
    const { getState, actions } = banc;
    const restantes = getState().interlude?.perHero[h.id].left ?? 0;
    const disciplines = () => reglageDuChoixDeFenetre(getState(), 'interlude', 'discipline', h.id).valeurs?.filter((v) => v.refus === null).map((v) => v.valeur).sort();
    const poses = () => getState().possessions.find((p) => p.uid === chien.uid);

    actions.fenetreChoisir('interlude', 'activite', ACTIVITE, h.id);
    expect(disciplines()).toEqual([]);
    actions.fenetreChoisir('interlude', 'animal', chien.uid, h.id);
    expect(disciplines()).toEqual(DISCIPLINES);

    const cibles = { animalUid: chien.uid, disciplineId: COMMUNE };
    expect(preJetPropose(getState(), h.id, activityById(ACTIVITE)!, cibles)).toMatchObject({
      test: dressage('molosse'), difficulty: 'accessible', value: testValue(h, dressage('molosse')),
    });
    expect(modificateurDeDifficulte('accessible', '4e')).toBe(20);
    pratiquer(getState, h.id, ACTIVITE, cibles);
    expect(activiteOuverte(getState())).toMatchObject({ teste: dressage('molosse'), difficulty: 'accessible', ...cibles });
    actions.jetLancer('cascade', idDeLActivite(getState()));
    actions.jetImposerLeResultat('cascade', 1, idDeLActivite(getState()));
    actions.jetValider('cascade');
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 1);
    expect(poses()).toMatchObject({ uid: chien.uid, learnedTraits: [COMMUNE] });

    recharger(banc);
    const sauve = poses();
    expect(sauve?.nature).toBe('bete');
    if (sauve?.nature !== 'bete') throw new Error('La sauvegarde a perdu le chien');
    expect(profilDeLaBete(sauve).traits).toContainEqual({ id: COMMUNE });
    expect(disciplines()).toEqual(DISCIPLINES.filter((d) => d !== cibles.disciplineId));
    pratiquer(getState, h.id, ACTIVITE, cibles);
    expect(activiteOuverte(getState())).toBeNull();
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 1);

    pratiquer(getState, h.id, ACTIVITE, { ...cibles, disciplineId: RABAT });
    expect(activiteOuverte(getState())).toMatchObject({ teste: dressage('molosse'), disciplineId: RABAT });
    actions.jetLancer('cascade', idDeLActivite(getState()));
    actions.jetImposerLeResultat('cascade', 100, idDeLActivite(getState()));
    expect(activiteOuverte(getState())).toMatchObject({ roll: 100, success: false });
    actions.jetValider('cascade');
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 2);
    expect(poses()).toMatchObject({ learnedTraits: [COMMUNE] });
  });

  it('refuse Dressage d’une autre Spécialisation et vérifie propriétaire, présence, vie et trait inné', () => {
    const { banc, h, bete } = unMolosse();
    const chien = bete();
    const { getState, actions, setState } = banc;
    const cibles = { animalUid: chien.uid, disciplineId: COMMUNE };
    const palefrenier = { ...h, skills: h.skills.map((s) => s.id === 'dressage' ? { ...s, spec: 'destrier' } : s) };
    setState({ party: [palefrenier] });
    actions.fenetreChoisir('interlude', 'activite', ACTIVITE, h.id);
    const animal = () => reglageDuChoixDeFenetre(getState(), 'interlude', 'animal', h.id).valeurs;
    expect(reglageDuChoixDeFenetre(getState(), 'interlude', 'animal', h.id).libelle).toBe('Animal');
    expect(animal()).toContainEqual(expect.objectContaining({ valeur: chien.uid, refus: expect.objectContaining({ motif: 'nonTentable', quoi: dressage('molosse') }) }));
    pratiquer(getState, h.id, ACTIVITE, cibles);
    expect(activiteOuverte(getState())).toBeNull();

    const etranger = { ...chien, uid: 'etranger', ownerId: 'autre' };
    const ailleurs = { ...chien, uid: 'ailleurs', location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ailleurs') } } } as const;
    const mort = { ...chien, uid: 'mort', destroyed: true };
    const inne: Extract<Possession, { nature: 'bete' }> = {
      ...chien, uid: 'inne',
      ref: { custom: { type: 'statblock', label: 'Chien', char: {}, specialisationDeDressage: 'molosse', traits: [{ id: COMMUNE }] } },
    };
    setState({ party: [h], possessions: [chien, etranger, ailleurs, mort, inne] });
    expect(animal()?.map((a) => a.valeur)).toEqual([chien.uid, inne.uid]);
    actions.fenetreChoisir('interlude', 'animal', inne.uid, h.id);
    expect(reglageDuChoixDeFenetre(getState(), 'interlude', 'discipline', h.id).valeurs?.map((d) => d.valeur))
      .not.toContain(cibles.disciplineId);
    pratiquer(getState, h.id, ACTIVITE, cibles);
    setState({ possessions: [chien, etranger, ailleurs, mort, inne].map((p) => ({ ...p, destroyed: true })) });
    actions.jetLancer('cascade', idDeLActivite(getState()));
    actions.jetImposerLeResultat('cascade', 1, idDeLActivite(getState()));
    actions.jetValider('cascade');
    expect(getState().interlude?.perHero[h.id].left).toBe(2);
    expect(getState().possessions.find((p) => p.uid === chien.uid)).not.toHaveProperty('learnedTraits');
  });

  /** LDB 85 l.106, l.110 ; CRB 115 l.338, l.354 */
  it('fige le 2d10 de Dompté et applique le profil de Guerre aux apparitions suivantes', () => {
    const { banc, h, bete } = unMolosse();
    const chien = bete();
    const { getState, actions } = banc;
    const projeter = () => projeterLaBete(bete(), { x: 0, y: 0 });
    const base = projeter();
    const dompte = { animalUid: chien.uid, disciplineId: APPRIVOISE };
    const dresser = (disciplineId: string, resultat: number) => {
      pratiquer(getState, h.id, ACTIVITE, { animalUid: chien.uid, disciplineId });
      expect(activiteOuverte(getState())).toMatchObject({ disciplineId });
      actions.jetLancer('cascade', idDeLActivite(getState()));
      actions.jetImposerLeResultat('cascade', resultat, idDeLActivite(getState()));
      const graine = battleRng().graine();
      actions.jetValider('cascade');
      expect(battleRng().graine()).toBe(graine);
    };

    dresser(dompte.disciplineId, 100);
    expect(getState().pendingCascade).toBeNull();
    expect(bete().learnedTraits).toBeUndefined();

    dresser(dompte.disciplineId, 1);
    expect(bete().learnedTraits).toBeUndefined();
    recharger(banc);
    const desAttendus = makeRNG(battleRng().graine());
    const bonus = desAttendus.int(1, 10) + desAttendus.int(1, 10);
    expect(draineEtapes(getState)).toMatchObject([{ kind: 'bonusDeDressage', de: { spec: { n: 2, sides: 10 } } }]);
    expect(battleRng().graine()).toBe(desAttendus.graine());
    expect(bete()).toMatchObject({ learnedTraits: [APPRIVOISE], valeursDesTraitsAppris: { [APPRIVOISE]: bonus } });

    const graineAvantRefus = battleRng().graine();
    pratiquer(getState, h.id, ACTIVITE, dompte);
    expect(activiteOuverte(getState())).toBeNull();
    expect(getState().pendingCascade).toBeNull();
    expect(battleRng().graine()).toBe(graineAvantRefus);

    dresser(GUERRE, 1);
    expect(getState().pendingCascade).toBeNull();
    recharger(banc);
    const apres = projeter();
    expect(traitCapability(base.traits, 'bestial')).toBe(true);
    expect(traitCapability(apres.traits, 'bestial')).toBe(false);
    expect(effectiveChar(apres, 'sociabilite')).toBe(effectiveChar(base, 'sociabilite') + bonus);
    expect(effectiveChar(apres, 'capacite-de-combat')).toBe(effectiveChar(base, 'capacite-de-combat') + 10);
    expect(effectiveChar(projeter(), 'sociabilite')).toBe(effectiveChar(apres, 'sociabilite'));
  });

  it('préserve la CC imprimée d’une monture qui porte déjà Guerre', () => {
    const p = unMaitreEtSaBete({ ref: { id: DESTRIER } }).bete();
    const natif = projeterLaBete(p, undefined);
    const double = projeterLaBete({ ...p, learnedTraits: [GUERRE] }, undefined);
    expect((natif.traits ?? []).filter((t) => t.id === GUERRE)).toHaveLength(1);
    expect((double.traits ?? []).filter((t) => t.id === GUERRE)).toHaveLength(1);
    expect(effectiveChar(double, 'capacite-de-combat')).toBe(effectiveChar(natif, 'capacite-de-combat'));
  });
});

describe('Apprivoisement d’un animal doué (ADE3 70 l.5)', () => {
  it.each([
    { coeur: '4e', jeune: undefined, difficulty: 'complexe' },
    { coeur: '4e', jeune: true, difficulty: 'accessible' },
    { coeur: '5e', jeune: undefined, difficulty: 'complexe' },
    { coeur: '5e', jeune: true, difficulty: 'accessible' },
  ] as const)('cœur $coeur, jeune $jeune : Emprise sur les animaux à la Difficulté $difficulty', ({ coeur, jeune, difficulty }) => {
    const { banc, h, bete } = unMaitreEtSaBete({ semaines: 3, coeur, jeune });
    pratiquer(banc.getState, h.id, ACTIVITE, dompter);
    expect(activiteOuverte(banc.getState())).toMatchObject({ teste: EMPRISE, difficulty, ...dompter });
    reussir(banc);
    expect(bete().learnedTraits).toEqual([APPRIVOISE]);
    expect(traitCapability([...profilDeLaBete(bete()).traits], 'bestial')).toBe(false);
  });

  it('la bête mature durcit aussi la voie de Dressage, retenue quand elle est la meilleure', () => {
    const { banc, h } = unMaitreEtSaBete({ semaines: 3, competences: [{ id: 'dressage', spec: 'felin', characteristic: 'intelligence', advances: 60 }] });
    pratiquer(banc.getState, h.id, ACTIVITE, dompter);
    expect(activiteOuverte(banc.getState())).toMatchObject({ teste: dressage('felin'), difficulty: 'complexe' });
  });

  it.each<{ cas: string; options: { jeune?: true; appris?: string[] }; difficulty: string }>([
    { cas: 'adulte sauvage', options: {}, difficulty: 'complexe' },
    { cas: 'jeune sauvage', options: { jeune: true }, difficulty: 'accessible' },
    { cas: 'adulte domptée', options: { appris: [APPRIVOISE] }, difficulty: 'accessible' },
  ])('une autre discipline garde le seul Dressage, bête $cas : $difficulty', ({ options, difficulty }) => {
    const { banc, h } = unMaitreEtSaBete({ ...options, semaines: 3, competences: [{ id: 'dressage', spec: 'felin', characteristic: 'intelligence', advances: 1 }] });
    pratiquer(banc.getState, h.id, ACTIVITE, { ...dompter, disciplineId: COMMUNE });
    expect(activiteOuverte(banc.getState())).toMatchObject({ teste: dressage('felin'), difficulty });
  });

  it('sans Spécialisation de Dressage, la bête du groupe n’apprend que Dompté', () => {
    const { banc, h } = unMaitreEtSaBete({ semaines: 3, ref: { custom: { type: 'statblock', label: 'Lynx doué', char: {}, groupes: [DOUEES], traits: [{ id: BESTIAL }] } } });
    banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, h.id);
    banc.actions.fenetreChoisir('interlude', 'animal', 'pos-bete', h.id);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'discipline', h.id).valeurs).toEqual([expect.objectContaining({ valeur: APPRIVOISE, refus: null })]);
  });

  it('Affinité avec les animaux réussit sans dé de Test, l’Activité dépensée', () => {
    const { banc, h, bete } = unMaitreEtSaBete({ semaines: 3, talents: [OFFICE] });
    const restantes = banc.getState().interlude!.perHero[h.id].left;
    pratiquer(banc.getState, h.id, ACTIVITE, dompter);
    expect(activiteOuverte(banc.getState())).toBeNull();
    expect(draineEtapes(banc.getState)).toMatchObject([{ kind: 'bonusDeDressage', de: { spec: { n: 2, sides: 10 } } }]);
    expect(bete().learnedTraits).toEqual([APPRIVOISE]);
    expect(banc.getState().interlude!.perHero[h.id].left).toBe(restantes - 1);
  });
});

describe('Disciplines de chasse (DSLF 126 l.45 ; DSLF 127 l.33)', () => {
  /** Les disciplines que la fenêtre offre à la bête `ref`, dans leur ordre. */
  const offertes = (ref: Bete['ref'], coeur: Coeur) => {
    const { banc, h } = unMaitreEtSaBete({ semaines: 3, ref, coeur, competences: dresseurDe('molosse', 'rapace', 'destrier', 'felin') });
    banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, h.id);
    banc.actions.fenetreChoisir('interlude', 'animal', 'pos-bete', h.id);
    return (reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'discipline', h.id).valeurs ?? []).map((v) => { expect(v.refus).toBeNull(); return v.valeur; });
  };

  it.each(['4e', '5e'] as const)('cœur %s : chaque discipline de chasse à ses seules bêtes, dans l’ordre du livre', (coeur) => {
    expect(offertes({ id: MOLOSSE }, coeur)).toEqual([...COMMUNES, PISTAGE, RABAT]);
    expect(offertes({ id: RAPACE }, coeur)).toEqual([...COMMUNES, TOURNOIE]);
    expect(offertes({ id: DESTRIER }, coeur)).toEqual(COMMUNES.filter((d) => d !== GUERRE));
    expect(offertes({ id: FELIN }, coeur)).toEqual(COMMUNES);
  });

  it.each((['4e', '5e'] as const).flatMap((coeur) => [
    { coeur, ref: MOLOSSE, spec: 'molosse', disciplineId: PISTAGE, difficulty: 'complexe' },
    { coeur, ref: MOLOSSE, spec: 'molosse', disciplineId: COMMUNE, difficulty: 'accessible' },
    { coeur, ref: RAPACE, spec: 'rapace', disciplineId: TOURNOIE, difficulty: 'difficile' },
    { coeur, ref: RAPACE, spec: 'rapace', disciplineId: APPRIVOISE, difficulty: 'accessible' },
  ] as const))('cœur $coeur : $disciplineId s’apprend à la Difficulté $difficulty que montre le jet', ({ coeur, ref, spec, disciplineId, difficulty }) => {
    const { banc, h, bete } = unMaitreEtSaBete({ semaines: 3, coeur, ref: { id: ref }, competences: dresseurDe(spec) });
    pratiquer(banc.getState, h.id, ACTIVITE, { ...dompter, disciplineId });
    const jet = activiteOuverte(banc.getState());
    const valeur = testValue(h, dressage(spec));
    expect(jet).toMatchObject({ roll: null, teste: dressage(spec), difficulty, target: coeur === '5e' ? valeur : valeur + modificateurDeDifficulte(difficulty, '4e') });
    reussir(banc);
    expect(bete().learnedTraits).toEqual([disciplineId]);
  });

  it('une bête sauvage d’un Groupe passe la plus dure des deux Difficultés', () => {
    const doue = (specialisationDeDressage: string): Bete['ref'] => ({ custom: { type: 'statblock', label: 'Bête douée', char: {}, groupes: [DOUEES], specialisationDeDressage, traits: [{ id: BESTIAL }] } });
    const difficulte = (spec: string, disciplineId: string, jeune?: true) => {
      const { banc, h } = unMaitreEtSaBete({ semaines: 3, ref: doue(spec), jeune, competences: dresseurDe(spec) });
      pratiquer(banc.getState, h.id, ACTIVITE, { ...dompter, disciplineId });
      return activiteOuverte(banc.getState())?.difficulty;
    };
    expect(difficulte('rapace', TOURNOIE)).toBe('difficile');
    expect(difficulte('molosse', PISTAGE)).toBe('complexe');
    expect(difficulte('rapace', COMMUNE)).toBe('complexe');
    expect(difficulte('rapace', TOURNOIE, true)).toBe('difficile');
  });

  // DSLF 126 l.59
  it.each([MOLOSSE, LIMIER])('%s apprend une discipline qui confère un Trait et le porte une seule fois, sur sa fiche comme au combat', (ref) => {
    const { banc, h, bete } = unMaitreEtSaBete({ semaines: 3, ref: { id: ref }, competences: dresseurDe('molosse') });
    pratiquer(banc.getState, h.id, ACTIVITE, { ...dompter, disciplineId: PISTAGE });
    reussir(banc);
    expect(bete().learnedTraits).toEqual([PISTAGE]);
    const nombre = (traits: readonly { id: string }[] | undefined) => traits?.filter((t) => t.id === FLAIR).length;
    expect(nombre(profilDeLaBete(bete()).traits)).toBe(1);
    expect(nombre(projeterLaBete(bete(), undefined).traits)).toBe(1);
  });

  it('un Test raté n’apprend rien et l’Activité est dépensée', () => {
    const { banc, h, bete } = unMaitreEtSaBete({ semaines: 3, ref: { id: RAPACE }, competences: dresseurDe('rapace') });
    const restantes = banc.getState().interlude!.perHero[h.id].left;
    pratiquer(banc.getState, h.id, ACTIVITE, { ...dompter, disciplineId: TOURNOIE });
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.actions.jetImposerLeResultat('cascade', 100, idDeLActivite(banc.getState()));
    banc.actions.jetValider('cascade');
    expect(bete().learnedTraits).toBeUndefined();
    expect(banc.getState().interlude!.perHero[h.id].left).toBe(restantes - 1);
  });

  it('un chien acheté au maquignon se dresse à l’interlude, et sa fiche dit la discipline', () => {
    const { banc, h } = unMaitreEtSaBete({ competences: dresseurDe('molosse'), regles: { 'marche-mode': 'sans-disponibilite' } });
    const { getState, actions } = banc;
    const etale: Scene = { ...SCENE, entities: [{ id: 'pnj', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 0, y: 0 }, merchant: { merchantArchetype: { id: MAQUIGNON as never }, settlement: 'cite' } }] };
    banc.setState({ possessions: [], scene: etale });
    verserEnBourse(getState, banc.setState, h.id, { gold: 50, silver: 0, brass: 0 });
    actions.ouvrirLeMarchand('pnj');
    actions.fenetreChoisir('marchand', 'ajouterAuPanier', MOLOSSE);
    actions.fenetreChoisir('marchand', 'payer', true);
    actions.fenetreChoisir('marchand', 'repartition', getState().merchant!.pendingDistribution![0].uid, h.id);
    actions.fenetreValider('marchand');
    const chien = () => getState().possessions.find((p): p is Bete => p.nature === 'bete' && p.ownerId === h.id)!;
    expect(chien().ref).toEqual({ id: MOLOSSE });
    actions.fenetreFermer('marchand');
    banc.setState({ scene: SCENE });

    actions.ouvrirLInterlude(3);
    tirerSansEffet(getState);
    pratiquer(getState, h.id, ACTIVITE, { animalUid: chien().uid, disciplineId: RABAT });
    reussir(banc);
    expect(chien().learnedTraits).toEqual([RABAT]);
    expect(ficheDuPorteur(getState(), chien().uid)?.traits.map((t) => t.renvoi?.id)).toContain(RABAT);
  });
});

describe('Harmonie d’un animal doué (ADE3 70 l.7)', () => {
  const SEMAINE = joursParSemaine();
  const DOMPTE = { talents: [SORCIER.talentId], appris: [APPRIVOISE] };

  it('une semaine auprès de son propriétaire lanceur de Sorts lui apprend Dressé (Magie)', () => {
    const { banc, h, bete, passer } = unMaitreEtSaBete(DOMPTE);
    passer(SEMAINE - 1);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE - 1 }, learnedTraits: [APPRIVOISE] });
    passer(1);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE }, learnedTraits: [APPRIVOISE, HARMONIE] });
    const apprises = () => banc.getState().journal.filter((l) => JSON.stringify(l).includes('disciplineApprise')).length;
    expect(apprises()).toBe(1);
    banc.actions.remiserLaPossession('pos-bete');
    expect(bete().location.kind).toBe('au-lieu');
    passer(2);
    expect(bete().harmonie, 'l’harmonie acquise tient').toEqual({ avec: h.id, jours: SEMAINE });
    expect(apprises()).toBe(1);
  });

  it('une séparation remet le compte à zéro', () => {
    const { banc, h, bete, passer } = unMaitreEtSaBete(DOMPTE);
    passer(3);
    banc.actions.remiserLaPossession('pos-bete');
    expect(bete().location.kind).toBe('au-lieu');
    passer(1);
    expect(bete().harmonie).toBeUndefined();
    banc.actions.recupererLaPossession('pos-bete');
    passer(1);
    expect(bete().harmonie).toEqual({ avec: h.id, jours: 1 });
  });

  it('un autre propriétaire recommence l’harmonie, la bête garde Dressé (Magie)', () => {
    const { banc, autre, bete, passer } = unMaitreEtSaBete(DOMPTE);
    passer(SEMAINE);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, ownerId: autre.id })) }));
    passer(1);
    expect(bete()).toMatchObject({ harmonie: { avec: autre.id, jours: 1 }, learnedTraits: [APPRIVOISE, HARMONIE] });
    passer(SEMAINE - 1);
    expect(bete().harmonie).toEqual({ avec: autre.id, jours: SEMAINE });
    expect(bete().learnedTraits).toEqual([APPRIVOISE, HARMONIE]);
  });

  it.each([
    ['un propriétaire sans Talent de lanceur', { appris: [APPRIVOISE] }],
    ['un propriétaire qui ne lance que des Prières', { talents: ['beni'], appris: [APPRIVOISE] }],
    ['une bête non domptée', { talents: [SORCIER.talentId] }],
  ])('%s ne crée aucune harmonie', (_cas, options) => {
    const { bete, passer } = unMaitreEtSaBete(options);
    passer(SEMAINE + 1);
    expect(bete()).not.toHaveProperty('harmonie');
    expect(bete().learnedTraits ?? []).not.toContain(HARMONIE);
  });

  it('une semaine d’interlude compte ses jours', () => {
    const { banc, h, bete } = unMaitreEtSaBete({ ...DOMPTE, semaines: 1 });
    clore(banc);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE }, learnedTraits: [APPRIVOISE, HARMONIE] });
  });

  it.each([
    { voie: 'Test', talents: [SORCIER.talentId], semaines: 1, jours: 0, appris: [APPRIVOISE] },
    { voie: 'Test', talents: [SORCIER.talentId], semaines: 2, jours: SEMAINE, appris: [APPRIVOISE, HARMONIE] },
    { voie: 'Affinité', talents: [SORCIER.talentId, OFFICE], semaines: 1, jours: 0, appris: [APPRIVOISE] },
  ])('domptée par $voie dans un interlude de $semaines semaine(s) : la semaine du dressage ne compte pas, $jours jour(s)', ({ talents, semaines, jours, appris }) => {
    const { banc, h, bete } = unMaitreEtSaBete({ talents, semaines });
    // Sans vivres, le groupe survit à la Faim des deux semaines. LDB 18 l.15
    banc.setState((s) => ({ party: s.party.map((c) => ({ ...c, wounds: blessuresDeBase(200) })) }));
    pratiquer(banc.getState, h.id, ACTIVITE, dompter);
    if (activiteOuverte(banc.getState())) reussir(banc);
    else draineEtapes(banc.getState);
    clore(banc);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours }, learnedTraits: appris });
  });

  it('la semaine du dressage passe aussi bête séparée, puis la séparation remet le compte à zéro', () => {
    const { banc, h, bete, passer } = unMaitreEtSaBete({ talents: [SORCIER.talentId], semaines: 1 });
    pratiquer(banc.getState, h.id, ACTIVITE, dompter);
    reussir(banc);
    banc.setState({ interlude: null });
    banc.actions.remiserLaPossession('pos-bete');
    expect(bete().location.kind).toBe('au-lieu');
    passer(SEMAINE);
    expect(bete().harmonie).toEqual({ avec: h.id, jours: 0 });
    passer(1);
    expect(bete().harmonie).toBeUndefined();
  });

  it('une bête achetée domptée ne doit aucune semaine de dressage (ADE3 69 l.13)', () => {
    const { banc, h } = unMaitreEtSaBete({ talents: [SORCIER.talentId], semaines: 1 });
    banc.setState((s) => ({ possessions: [], party: s.party.map((x) => (x.id === h.id ? withBourseMoney({ ...x, expertConnu: expertDeTest() }, { gold: 500, silver: 0, brass: 0 }, idsDeTest) : x)) }));
    banc.actions.commanderLObjet(h.id, FELIN);
    clore(banc);
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    const livree = () => banc.getState().possessions.find((p): p is Bete => p.nature === 'bete')!;
    expect(livree().learnedTraits).toEqual([APPRIVOISE]);
    expect(livree()).not.toHaveProperty('harmonie');
    clore(banc);
    expect(livree()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE }, learnedTraits: [APPRIVOISE, HARMONIE] });
  });

  it('une bête embarquée suit son hôte : remisé, il la sépare ; repris, elle recommence', () => {
    const { banc, h, bete, passer } = unMaitreEtSaBete(DOMPTE);
    const barque: Possession = {
      uid: 'pos-barque', nature: 'navire', vehicleId: 'barque-fluviale', jauges: moralDeTest({ score: 0 }), ownerId: h.id, items: [], location: { kind: 'avec-son-proprietaire' },
    };
    banc.setState((s) => ({ possessions: [...s.possessions, barque] }));
    banc.actions.embarquer('pos-bete', barque.uid);
    expect(bete().location).toEqual({ kind: 'embarquee', hostUid: barque.uid });
    passer(2);
    expect(bete().harmonie).toEqual({ avec: h.id, jours: 2 });
    banc.actions.remiserLaPossession(barque.uid);
    passer(1);
    expect(bete().harmonie).toBeUndefined();
    banc.actions.recupererLaPossession(barque.uid);
    passer(1);
    expect(bete().harmonie).toEqual({ avec: h.id, jours: 1 });
  });

  it.each(['4e', '5e'] as const)('cœur %s : Dressé (Magie) annule Nerveux de l’animal doué, celui du cheval garde le bruit (LDB 85 l.110 ; CRB 115 l.350)', (coeur) => {
    const catalogue = composer(BIBLIOTHEQUE, { regles: {}, coeur });
    const douee: Bete = { uid: 'pos-bete', nature: 'bete', ownerId: 'maitre', items: [], location: { kind: 'avec-son-proprietaire' }, ref: { id: 'chat-doue' }, learnedTraits: ['dresse-dompte', 'dresse-magie'] };
    const brise = (p: Bete, startleCause: 'noise' | 'magic') => {
      const c = projeterLaBete(p, { x: 0, y: 0 }, catalogue);
      fireTriggers(ouvrirLeBanc({ graine: 7, catalogue }).getState, c, 'onStartled', { startleCause });
      return stacks(c, COND.brise);
    };
    const cheval: Bete = { ...douee, ref: { id: 'cheval' } };
    expect([brise(douee, 'noise'), brise(douee, 'magic')]).toEqual([0, 0]);
    expect([brise(cheval, 'noise'), brise(cheval, 'magic')]).toEqual([3, 0]);
    expect(brise({ ...douee, learnedTraits: ['dresse-dompte'] }, 'noise')).toBe(3);
  });
});
