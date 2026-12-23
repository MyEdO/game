import { describe, expect, it } from 'vitest';
import { modificateurDeDifficulte, type Combatant } from '../engine/types';
import { activityById } from '../engine/activities';
import { createHero } from '../engine/character';
import { effectiveChar } from '../engine/characteristics';
import { makeRNG } from '../engine/dice';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { profilDeLaBete, type Possession } from '../engine/possession';
import { peutTenter, testValue } from '../engine/skills';
import { isBestial } from '../engine/traits/dispatch';
import { ouvrirLeBanc } from './banc.testkit';
import { battleRng } from './battleRng';
import { draineEtapes } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { clore, pratiquer, tirerSansEffet } from './interlude.testkit';
import { emptyScene } from './monde/scene';
import { projeterLaBete } from './monde/spawn';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { preJetDActivite } from './verdictsDInterlude';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { etatInitialDuJeu } from './etat';
import { avecLaPosition } from './compagnies';
import { fireTriggers } from './triggeredEffects';
import { stacks, COND } from '../engine/conditions';
import { joursParSemaine, MINUTES_PER_DAY } from '../engine/clock';
import { withBourseMoney } from '../engine/bourse';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';

const SCENE = { ...emptyScene('altdorf-centre', 1, 1), label: 'Altdorf', layers: [{ z: 0, tiles: ['sol'] }] };
const DISCIPLINES = [
  'dresse-divertir', 'dresse-dompte', 'dresse-garde', 'dresse-guerre', 'dresse-magie',
  'dresse-monture', 'dresse-rapporteur', 'dresse-revenir-a-la-maison', 'dresse-trait',
];
const CHIEN = { skill: { id: 'dressage', spec: 'chien' } };

function unRatier(careerId: string, progression: Combatant['progression']) {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, progression, label: 'Ratier', seed: 1 });
  expect(peutTenter(h, CHIEN)).toBe(true);
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: [h], ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) } });
  banc.actions.lancerLaScene(SCENE);
  const chien = banc.getState().possessions.find((p): p is Extract<Possession, { nature: 'bete' }> => p.nature === 'bete' && 'id' in p.ref && p.ref.id === 'chien' && p.ownerId === h.id);
  expect(chien, 'la dotation de la carrière crée le chien').toBeDefined();
  banc.actions.ouvrirLInterlude(3);
  tirerSansEffet(banc.getState);
  expect(banc.getState().interlude?.phase).toBe('activities');
  return { banc, h, chien: chien! };
}

describe('Dressage d’un animal possédé (LDB 23 l.130 ; CRB 048 l.49)', () => {
  it.each([
    { career: 'ratier', progression: undefined, activite: 'dressage' },
    { career: 'ratier-5e', progression: '5e', activite: 'dressage-5e' },
  ] as const)('applique et sauvegarde la discipline du $career', ({ career, progression, activite }) => {
    const { banc, h, chien } = unRatier(career, progression);
    const { getState, actions } = banc;
    const restantes = getState().interlude?.perHero[h.id].left ?? 0;
    const disciplines = () => reglageDuChoixDeFenetre(getState(), 'interlude', 'discipline', h.id).valeurs?.filter((v) => v.refus === null).map((v) => v.valeur).sort();
    const poses = () => getState().possessions.find((p) => p.uid === chien.uid);

    actions.fenetreChoisir('interlude', 'activite', activite, h.id);
    expect(disciplines()).toEqual([]);
    actions.fenetreChoisir('interlude', 'animal', chien.uid, h.id);
    expect(disciplines()).toEqual(DISCIPLINES);

    const cibles = { animalUid: chien.uid, disciplineId: 'dresse-garde' };
    expect(preJetDActivite(getState(), h.id, activityById(activite)!, cibles)).toMatchObject({
      test: CHIEN, difficulty: 'accessible', value: testValue(h, CHIEN),
    });
    expect(modificateurDeDifficulte('accessible', '4e')).toBe(20);
    pratiquer(getState, h.id, activite, cibles);
    expect(getState().pendingActivity).toMatchObject({ teste: CHIEN, difficulty: 'accessible', dressage: cibles });
    actions.jetLancer('activite');
    actions.jetImposerLeResultat('activite', 1);
    actions.jetValider('activite');
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 1);
    expect(poses()).toMatchObject({ uid: chien.uid, learnedTraits: ['dresse-garde'] });

    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const sauve = poses();
    expect(sauve?.nature).toBe('bete');
    if (sauve?.nature !== 'bete') throw new Error('La sauvegarde a perdu le chien');
    expect(profilDeLaBete(sauve).traits).toContainEqual({ id: 'dresse-garde' });
    expect(disciplines()).toEqual(DISCIPLINES.filter((d) => d !== cibles.disciplineId));
    pratiquer(getState, h.id, activite, cibles);
    expect(getState().pendingActivity).toBeNull();
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 1);

    pratiquer(getState, h.id, activite, { ...cibles, disciplineId: 'dresse-rapporteur' });
    expect(getState().pendingActivity).toMatchObject({ teste: CHIEN, dressage: { disciplineId: 'dresse-rapporteur' } });
    actions.jetLancer('activite');
    actions.jetImposerLeResultat('activite', 100);
    expect(getState().pendingActivity).toMatchObject({ roll: 100, success: false });
    actions.jetValider('activite');
    expect(getState().interlude?.perHero[h.id].left).toBe(restantes - 2);
    expect(poses()).toMatchObject({ learnedTraits: ['dresse-garde'] });
  });

  it('refuse Dressage (Cheval) sur le chien et vérifie propriétaire, présence, vie et trait inné', () => {
    const { banc, h, chien } = unRatier('ratier', undefined);
    const { getState, actions, setState } = banc;
    const cibles = { animalUid: chien.uid, disciplineId: 'dresse-garde' };
    const cheval = { ...h, skills: h.skills.map((s) => s.id === 'dressage' ? { ...s, spec: 'cheval' } : s) };
    setState({ party: [cheval] });
    actions.fenetreChoisir('interlude', 'activite', 'dressage', h.id);
    const animal = () => reglageDuChoixDeFenetre(getState(), 'interlude', 'animal', h.id).valeurs;
    expect(reglageDuChoixDeFenetre(getState(), 'interlude', 'animal', h.id).libelle).toBe('Animal');
    expect(animal()).toContainEqual(expect.objectContaining({ valeur: chien.uid, refus: expect.objectContaining({ motif: 'nonTentable', quoi: { skill: { id: 'dressage', spec: 'chien' } } }) }));
    pratiquer(getState, h.id, 'dressage', cibles);
    expect(getState().pendingActivity).toBeNull();

    const etranger = { ...chien, uid: 'etranger', ownerId: 'autre' };
    const ailleurs = { ...chien, uid: 'ailleurs', location: { kind: 'au-lieu', ref: { lieu: lieuDeTest('ailleurs') } } } as const;
    const mort = { ...chien, uid: 'mort', destroyed: true };
    const inne: Extract<Possession, { nature: 'bete' }> = {
      ...chien, uid: 'inne',
      ref: { custom: { type: 'statblock', label: 'Chien', char: {}, specialisationDeDressage: 'chien', traits: [{ id: 'dresse-garde' }] } },
    };
    setState({ party: [h], possessions: [chien, etranger, ailleurs, mort, inne] });
    expect(animal()?.map((a) => a.valeur)).toEqual([chien.uid, inne.uid]);
    actions.fenetreChoisir('interlude', 'animal', inne.uid, h.id);
    expect(reglageDuChoixDeFenetre(getState(), 'interlude', 'discipline', h.id).valeurs?.map((d) => d.valeur))
      .not.toContain(cibles.disciplineId);
    pratiquer(getState, h.id, 'dressage', cibles);
    setState({ possessions: [chien, etranger, ailleurs, mort, inne].map((p) => ({ ...p, destroyed: true })) });
    actions.jetLancer('activite');
    actions.jetImposerLeResultat('activite', 1);
    actions.jetValider('activite');
    expect(getState().interlude?.perHero[h.id].left).toBe(3);
    expect(getState().possessions.find((p) => p.uid === chien.uid)).not.toHaveProperty('learnedTraits');
  });

  /** LDB 85 l.106, l.110 ; CRB 115 l.338, l.354 */
  it('fige le 2d10 de Dompté et applique le profil de Guerre aux apparitions suivantes', () => {
    const { banc, h, chien } = unRatier('ratier', undefined);
    const { getState, actions } = banc;
    const pose = () => {
      const bete = getState().possessions.find((p) => p.uid === chien.uid);
      if (bete?.nature !== 'bete') throw new Error('Le chien n’est plus au registre');
      return bete;
    };
    const projeter = () => projeterLaBete(pose(), { x: 0, y: 0 });
    const base = projeter();
    const dompte = { animalUid: chien.uid, disciplineId: 'dresse-dompte' };
    const dresser = (disciplineId: string, resultat: number) => {
      pratiquer(getState, h.id, 'dressage', { animalUid: chien.uid, disciplineId });
      expect(getState().pendingActivity).toMatchObject({ dressage: { disciplineId } });
      actions.jetLancer('activite');
      actions.jetImposerLeResultat('activite', resultat);
      const graine = battleRng().graine();
      actions.jetValider('activite');
      expect(battleRng().graine()).toBe(graine);
    };

    dresser(dompte.disciplineId, 100);
    expect(getState().pendingCascade).toBeNull();
    expect(pose().learnedTraits).toBeUndefined();

    dresser(dompte.disciplineId, 1);
    expect(pose().learnedTraits).toBeUndefined();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const desAttendus = makeRNG(battleRng().graine());
    const bonus = desAttendus.int(1, 10) + desAttendus.int(1, 10);
    expect(draineEtapes(getState)).toMatchObject([{ kind: 'bonusDeDressage', de: { spec: { n: 2, sides: 10 } } }]);
    expect(battleRng().graine()).toBe(desAttendus.graine());
    expect(pose()).toMatchObject({ learnedTraits: ['dresse-dompte'], valeursDesTraitsAppris: { 'dresse-dompte': bonus } });

    const graineAvantRefus = battleRng().graine();
    pratiquer(getState, h.id, 'dressage', dompte);
    expect(getState().pendingActivity).toBeNull();
    expect(getState().pendingCascade).toBeNull();
    expect(battleRng().graine()).toBe(graineAvantRefus);

    dresser('dresse-guerre', 1);
    expect(getState().pendingCascade).toBeNull();
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    const apres = projeter();
    expect(isBestial(base.traits)).toBe(true);
    expect(isBestial(apres.traits)).toBe(false);
    expect(effectiveChar(apres, 'sociabilite')).toBe(effectiveChar(base, 'sociabilite') + bonus);
    expect(effectiveChar(apres, 'capacite-de-combat')).toBe(effectiveChar(base, 'capacite-de-combat') + 10);
    expect(effectiveChar(projeter(), 'sociabilite')).toBe(effectiveChar(apres, 'sociabilite'));
  });

  it('préserve la CC imprimée d’une monture qui porte déjà Guerre', () => {
    const { chien } = unRatier('ratier', undefined);
    const p = { ...chien, ref: { id: 'cheval-de-guerre-leger' } };
    const natif = projeterLaBete(p, undefined);
    const double = projeterLaBete({ ...p, learnedTraits: ['dresse-guerre'] }, undefined);
    expect((natif.traits ?? []).filter((t) => t.id === 'dresse-guerre')).toHaveLength(1);
    expect((double.traits ?? []).filter((t) => t.id === 'dresse-guerre')).toHaveLength(1);
    expect(effectiveChar(double, 'capacite-de-combat')).toBe(effectiveChar(natif, 'capacite-de-combat'));
  });
});

type Bete = Extract<Possession, { nature: 'bete' }>;
const EMPRISE = { skill: { id: 'emprise-sur-les-animaux' } };
const CHAT = { skill: { id: 'dressage', spec: 'chat' } };
const SORCIER = { talentId: 'magie-mineure', times: 1 };

/** Un groupe de deux héros à l'interlude (`semaines`) ou en route, et le chat doué du premier. ADE3 68-70 */
function unChatDoue({ talents = [], competences = [], jeune, ref = { id: 'chat-doue' }, appris, semaines, progression }: {
  talents?: string[]; competences?: Combatant['skills']; jeune?: true; ref?: Bete['ref']; appris?: string[]; semaines?: number; progression?: Combatant['progression'];
}) {
  const heros = [1, 2].map((seed) => {
    const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: progression ? 'ratier-5e' : 'ratier', progression, label: `Maître ${seed}`, seed });
    return { ...h, talents: [...h.talents, ...talents.map((talentId) => ({ talentId, times: 1 }))], skills: [...h.skills.filter((k) => k.id !== 'dressage'), ...competences] };
  });
  const banc = ouvrirLeBanc({ graine: 7, desFixes: true, etat: { party: heros, ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('altdorf') }) } });
  banc.actions.lancerLaScene(SCENE);
  const chat: Bete = {
    uid: 'pos-chat', nature: 'bete', ownerId: heros[0].id, items: [], location: { kind: 'avec-son-proprietaire' },
    ref,
    ...(jeune ? { jeune } : {}), ...(appris ? { learnedTraits: appris } : {}),
  };
  banc.setState((s) => ({ possessions: [chat], ...avecLaPosition(s, { lieu: lieuDeTest('altdorf') }) }));
  if (semaines) {
    banc.actions.ouvrirLInterlude(semaines);
    tirerSansEffet(banc.getState);
  }
  const bete = () => banc.getState().possessions.find((p): p is Bete => p.uid === chat.uid)!;
  const passer = (jours: number) => { for (let j = 0; j < jours; j++) banc.actions.avancerLeTemps(MINUTES_PER_DAY); };
  return { banc, h: heros[0], autre: heros[1], bete, passer };
}

const dompter = { animalUid: 'pos-chat', disciplineId: 'dresse-dompte' };

/** L'Activité en cours réussie, ses dés tirés. */
function reussir({ getState, actions }: ReturnType<typeof ouvrirLeBanc>) {
  actions.jetLancer('activite');
  actions.jetImposerLeResultat('activite', 1);
  actions.jetValider('activite');
  draineEtapes(getState);
}

describe('Apprivoisement d’un animal doué (ADE3 70 l.5)', () => {

  it.each([
    { activite: 'dressage', progression: undefined, jeune: undefined, difficulty: 'complexe' },
    { activite: 'dressage', progression: undefined, jeune: true, difficulty: 'accessible' },
    { activite: 'dressage-5e', progression: '5e', jeune: undefined, difficulty: 'complexe' },
    { activite: 'dressage-5e', progression: '5e', jeune: true, difficulty: 'accessible' },
  ] as const)('$activite, jeune $jeune : Emprise sur les animaux à la Difficulté $difficulty', ({ activite, progression, jeune, difficulty }) => {
    const { banc, h, bete } = unChatDoue({ semaines: 3, progression, jeune });
    pratiquer(banc.getState, h.id, activite, dompter);
    expect(banc.getState().pendingActivity).toMatchObject({ teste: EMPRISE, difficulty, dressage: dompter });
    reussir(banc);
    expect(bete().learnedTraits).toEqual(['dresse-dompte']);
    expect(isBestial([...profilDeLaBete(bete()).traits])).toBe(false);
  });

  it('la bête mature durcit aussi la voie de Dressage, retenue quand elle est la meilleure', () => {
    const { banc, h } = unChatDoue({ semaines: 3, competences: [{ id: 'dressage', spec: 'chat', characteristic: 'intelligence', advances: 60 }] });
    pratiquer(banc.getState, h.id, 'dressage', dompter);
    expect(banc.getState().pendingActivity).toMatchObject({ teste: CHAT, difficulty: 'complexe' });
  });

  it.each<{ cas: string; options: { jeune?: true; appris?: string[] }; difficulty: string }>([
    { cas: 'adulte sauvage', options: {}, difficulty: 'complexe' },
    { cas: 'jeune sauvage', options: { jeune: true }, difficulty: 'accessible' },
    { cas: 'adulte domptée', options: { appris: ['dresse-dompte'] }, difficulty: 'accessible' },
  ])('une autre discipline garde le seul Dressage, bête $cas : $difficulty', ({ options, difficulty }) => {
    const { banc, h } = unChatDoue({ ...options, semaines: 3, competences: [{ id: 'dressage', spec: 'chat', characteristic: 'intelligence', advances: 1 }] });
    pratiquer(banc.getState, h.id, 'dressage', { ...dompter, disciplineId: 'dresse-garde' });
    expect(banc.getState().pendingActivity).toMatchObject({ teste: CHAT, difficulty });
  });

  it('sans Spécialisation de Dressage, la bête du groupe n’apprend que Dompté', () => {
    const { banc, h } = unChatDoue({ semaines: 3, ref: { custom: { type: 'statblock', label: 'Lynx doué', char: {}, groups: ['animal-doue'], traits: [{ id: 'bestial' }] } } });
    banc.actions.fenetreChoisir('interlude', 'activite', 'dressage', h.id);
    banc.actions.fenetreChoisir('interlude', 'animal', 'pos-chat', h.id);
    expect(reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'discipline', h.id).valeurs).toEqual([expect.objectContaining({ valeur: 'dresse-dompte', refus: null })]);
  });

  it('Affinité avec les animaux réussit sans dé de Test, l’Activité dépensée', () => {
    const { banc, h, bete } = unChatDoue({ semaines: 3, talents: ['affinite-avec-les-animaux'] });
    const restantes = banc.getState().interlude!.perHero[h.id].left;
    pratiquer(banc.getState, h.id, 'dressage', dompter);
    expect(banc.getState().pendingActivity).toBeNull();
    expect(draineEtapes(banc.getState)).toMatchObject([{ kind: 'bonusDeDressage', de: { spec: { n: 2, sides: 10 } } }]);
    expect(bete().learnedTraits).toEqual(['dresse-dompte']);
    expect(banc.getState().interlude!.perHero[h.id].left).toBe(restantes - 1);
  });
});

describe('Harmonie d’un animal doué (ADE3 70 l.7)', () => {
  const SEMAINE = joursParSemaine();
  const DOMPTE = { talents: [SORCIER.talentId], appris: ['dresse-dompte'] };

  it('une semaine auprès de son propriétaire lanceur de Sorts lui apprend Dressé (Magie)', () => {
    const { banc, h, bete, passer } = unChatDoue(DOMPTE);
    passer(SEMAINE - 1);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE - 1 }, learnedTraits: ['dresse-dompte'] });
    passer(1);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE }, learnedTraits: ['dresse-dompte', 'dresse-magie'] });
    const apprises = () => banc.getState().journal.filter((l) => JSON.stringify(l).includes('disciplineApprise')).length;
    expect(apprises()).toBe(1);
    banc.actions.remiserLaPossession('pos-chat');
    expect(bete().location.kind).toBe('au-lieu');
    passer(2);
    expect(bete().harmonie, 'l’harmonie acquise tient').toEqual({ avec: h.id, jours: SEMAINE });
    expect(apprises()).toBe(1);
  });

  it('une séparation remet le compte à zéro', () => {
    const { banc, h, bete, passer } = unChatDoue(DOMPTE);
    passer(3);
    banc.actions.remiserLaPossession('pos-chat');
    expect(bete().location.kind).toBe('au-lieu');
    passer(1);
    expect(bete().harmonie).toBeUndefined();
    banc.actions.recupererLaPossession('pos-chat');
    passer(1);
    expect(bete().harmonie).toEqual({ avec: h.id, jours: 1 });
  });

  it('un autre propriétaire recommence l’harmonie, la bête garde Dressé (Magie)', () => {
    const { banc, autre, bete, passer } = unChatDoue(DOMPTE);
    passer(SEMAINE);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, ownerId: autre.id })) }));
    passer(1);
    expect(bete()).toMatchObject({ harmonie: { avec: autre.id, jours: 1 }, learnedTraits: ['dresse-dompte', 'dresse-magie'] });
    passer(SEMAINE - 1);
    expect(bete().harmonie).toEqual({ avec: autre.id, jours: SEMAINE });
    expect(bete().learnedTraits).toEqual(['dresse-dompte', 'dresse-magie']);
  });

  it.each([
    ['un propriétaire sans Talent de lanceur', { appris: ['dresse-dompte'] }],
    ['un propriétaire qui ne lance que des Prières', { talents: ['beni'], appris: ['dresse-dompte'] }],
    ['une bête non domptée', { talents: [SORCIER.talentId] }],
  ])('%s ne crée aucune harmonie', (_cas, options) => {
    const { bete, passer } = unChatDoue(options);
    passer(SEMAINE + 1);
    expect(bete()).not.toHaveProperty('harmonie');
    expect(bete().learnedTraits ?? []).not.toContain('dresse-magie');
  });

  it('une semaine d’interlude compte ses jours', () => {
    const { banc, h, bete } = unChatDoue({ ...DOMPTE, semaines: 1 });
    clore(banc);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE }, learnedTraits: ['dresse-dompte', 'dresse-magie'] });
  });

  it.each([
    { voie: 'Test', talents: [SORCIER.talentId], semaines: 1, jours: 0, appris: ['dresse-dompte'] },
    { voie: 'Test', talents: [SORCIER.talentId], semaines: 2, jours: SEMAINE, appris: ['dresse-dompte', 'dresse-magie'] },
    { voie: 'Affinité', talents: [SORCIER.talentId, 'affinite-avec-les-animaux'], semaines: 1, jours: 0, appris: ['dresse-dompte'] },
  ])('domptée par $voie dans un interlude de $semaines semaine(s) : la semaine du dressage ne compte pas, $jours jour(s)', ({ talents, semaines, jours, appris }) => {
    const { banc, h, bete } = unChatDoue({ talents, semaines });
    pratiquer(banc.getState, h.id, 'dressage', dompter);
    if (banc.getState().pendingActivity) reussir(banc);
    else draineEtapes(banc.getState);
    clore(banc);
    expect(bete()).toMatchObject({ harmonie: { avec: h.id, jours }, learnedTraits: appris });
  });

  it('la semaine du dressage passe aussi bête séparée, puis la séparation remet le compte à zéro', () => {
    const { banc, h, bete, passer } = unChatDoue({ talents: [SORCIER.talentId], semaines: 1 });
    pratiquer(banc.getState, h.id, 'dressage', dompter);
    reussir(banc);
    banc.setState({ interlude: null });
    banc.actions.remiserLaPossession('pos-chat');
    expect(bete().location.kind).toBe('au-lieu');
    passer(SEMAINE);
    expect(bete().harmonie).toEqual({ avec: h.id, jours: 0 });
    passer(1);
    expect(bete().harmonie).toBeUndefined();
  });

  it('une bête achetée domptée ne doit aucune semaine de dressage (ADE3 69 l.13)', () => {
    const { banc, h } = unChatDoue({ talents: [SORCIER.talentId], semaines: 1 });
    banc.setState((s) => ({ possessions: [], party: s.party.map((x) => (x.id === h.id ? withBourseMoney(x, { gold: 500, silver: 0, brass: 0 }, idsDeTest) : x)) }));
    banc.actions.commanderLObjet(h.id, 'chat-doue');
    clore(banc);
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    const livree = () => banc.getState().possessions.find((p): p is Bete => p.nature === 'bete')!;
    expect(livree().learnedTraits).toEqual(['dresse-dompte']);
    expect(livree()).not.toHaveProperty('harmonie');
    clore(banc);
    expect(livree()).toMatchObject({ harmonie: { avec: h.id, jours: SEMAINE }, learnedTraits: ['dresse-dompte', 'dresse-magie'] });
  });

  it('une bête embarquée suit son hôte : remisé, il la sépare ; repris, elle recommence', () => {
    const { banc, h, bete, passer } = unChatDoue(DOMPTE);
    const barque: Possession = {
      uid: 'pos-barque', nature: 'navire', vehicleId: 'barque-fluviale', naval: { morale: { score: 0, lastMoraleWeek: 0, factors: [] } }, ownerId: h.id, items: [], location: { kind: 'avec-son-proprietaire' },
    };
    banc.setState((s) => ({ possessions: [...s.possessions, barque] }));
    banc.actions.embarquer('pos-chat', barque.uid);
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
    const { bete } = unChatDoue({ appris: ['dresse-dompte', 'dresse-magie'] });
    const brise = (p: Bete, startleCause: 'noise' | 'magic') => {
      const c = projeterLaBete(p, { x: 0, y: 0 }, catalogue);
      fireTriggers(ouvrirLeBanc({ graine: 7, catalogue }).getState, c, 'onStartled', { rng: makeRNG(1), startleCause });
      return stacks(c, COND.brise);
    };
    const cheval: Bete = { ...bete(), ref: { id: 'cheval' } };
    expect([brise(bete(), 'noise'), brise(bete(), 'magic')]).toEqual([0, 0]);
    expect([brise(cheval, 'noise'), brise(cheval, 'magic')]).toEqual([3, 0]);
    expect(brise({ ...bete(), learnedTraits: ['dresse-dompte'] }, 'noise')).toBe(3);
  });
});
