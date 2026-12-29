/**
 * RITUEL DU LIEN SPIRITUEL, joué de bout en bout par l'Activité `accomplir-un-rituel` et par les verbes de magie : la bête
 * qu'il vise, son NI, la naissance du familier, son échec. ADE3 68 l.5-41 ; ADE3 70 l.5-23, l.47 ; VDM 12 l.3-35, VDM 13 l.13
 */
import { describe, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { createHero } from '../engine/character';
import { dureeEnJours } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { choixProposes } from '../engine/naissanceDuFamilier';
import type { SourceDExposition } from '../engine/ops/contexte';
import { estNeeEnPersonnage, partageLaCorruption, type Possession } from '../engine/possession';
import { refKey } from '../engine/careerSlots';
import type { Combatant, EffectSource } from '../engine/types';
import { gesteDuVerbe, SANS_PISTE } from '../hote/geste';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/test-fixture';
import { nourri } from '../engine/privation.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade, poseSansEffet, naitreDOffice } from './cascade.testkit';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { applyLeafOps } from './effets/ops';
import { avecLaPosition } from './compagnies';
import { harmoniserLesBetes } from './dressageDInterlude';
import { initialNet } from './etat';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { pratiquer } from './interlude.testkit';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { detruireLaPossession } from './possessionsFlow';
import { niModsDuRituel, refusDuRituel } from './rituelFlow';
import { corruptionsDues } from './corruptionDue.testkit';
import { idDeLIncantation, jeterLIncantation } from './incantation.testkit';
import { incantationEnCours } from './etapeDIncantation';

type Bete = Possession & { nature: 'bete' };

const RITUEL = 'lien-spirituel';
const ACTIVITE = 'accomplir-un-rituel';
const NI = 30;
/** Un d100 réussi, sans double, et le DR qu'il donne à la Focalisation du lanceur. */
const REUSSI = 5;
const DR = 7;
const MANQUE = 97;
/** Un double réussi : l'Incantation Critique. */
const CRITIQUE = 11;

const animal = (uid: string, ownerId: string, fiche = 'chat-doue', plus: Partial<Bete> = {}): Bete =>
  ({ uid, nature: 'bete', ownerId, location: { kind: 'avec-son-proprietaire' }, items: [], ref: { id: fiche }, learnedTraits: ['dresse-dompte'], ...plus });

/** Un sorcier du Domaine du Feu qui sait le Rituel, et ses bêtes, une semaine d'harmonie passée sauf `jours`. */
function ouvrir(o: { betes?: (id: string) => Bete[]; jours?: number; interlude?: number } = {}) {
  const heros = ['Mage', 'Autre'].map((label, i) => createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: i + 1 }));
  const [h] = heros;
  h.characteristics = { ...h.characteristics, intelligence: 60, 'force-mentale': 60 };
  h.skills = [
    ...h.skills.filter((s) => s.id !== 'focalisation' && s.id !== 'langue'),
    { id: 'focalisation', spec: 'feu', characteristic: 'force-mentale', advances: 35 },
    { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 35 },
  ];
  h.talents = [...h.talents, { talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }];
  h.spells = [RITUEL];
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: {
    party: heros.map(nourri),
  } });
  banc.actions.lancerLaScene(testScene());
  naitreDOffice(banc.getState);
  banc.setState((s) => ({ possessions: (o.betes ?? ((id) => [animal('pos-chat', id)]))(h.id), ...avecLaPosition(s, { lieu: lieuDeTest('altdorf') }) }));
  passer(banc, o.jours ?? semaine(banc));
  if (o.interlude) {
    banc.actions.ouvrirLInterlude(o.interlude);
    draineCascade(banc.getState, 200, poseSansEffet);
  }
  return { banc, id: h.id };
}

const semaine = (b: Banc) => dureeEnJours(entreeDe('traits', 'dresse-magie', b.getState().catalogue)!.harmonie!.duration, b.getState().catalogue);
/** `jours` jours de vie commune, par la porte que l'entretien quotidien appelle (`upkeep.ts`), sans l'épuisement de nuits sans repos. */
const passer = (b: Banc, jours: number) => { for (let j = 0; j < jours; j++) harmoniserLesBetes(b.getState, b.setState); };
const mage = (b: Banc) => b.getState().party[0];
const bete = (b: Banc, uid = 'pos-chat') => garanti(b.getState().possessions.find((p): p is Bete => p.uid === uid), uid, 'bête');
const etape = (b: Banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const sort = (b: Banc) => entreeDe('spells', RITUEL, b.getState().catalogue)!;
const refus = (b: Banc, uid?: string) => refusDuRituel(b.getState(), mage(b), sort(b), uid);
const natures = (b: Banc) => b.getState().journal.flatMap((e) => ('detail' in e && e.detail && typeof e.detail === 'object' && 'nature' in e.detail ? [e.detail] : []));

const jouer = (b: Banc, choix?: string, de = REUSSI) => avanceEtapeCascade(b.getState, (e) => (e.target != null ? de : undefined), () => choix);
const surLeTour = (b: Banc) => expect(etape(b)?.kind).toBe('tourDuRituel');
const focaliser = (b: Banc, ni: number) => {
  for (let i = 0; i < Math.ceil(ni / DR); i++) {
    surLeTour(b);
    jouer(b, 'focaliser');
    expect(etape(b)?.kind).toBe('focalisation');
    jouer(b);
  }
};
const incanter = (b: Banc, de = REUSSI) => {
  surLeTour(b);
  jouer(b, 'incanter');
  expect(incantationEnCours(b.getState())?.spellId).toBe(RITUEL);
  jeterLIncantation(b.getState());
  b.actions.jetImposerLeResultat('cascade', de, idDeLIncantation(b.getState()));
  b.actions.jetValider('cascade');
};
/** Le NI que dit le tour ouvert. */
const niDit = (b: Banc) => { surLeTour(b); return garanti(b.getState().pendingCascade, RITUEL, 'séquence').participants.slice(-1)[0].meta!.rituel!.niMods; };
const lie = (b: Banc, uid = 'pos-chat') => partageLaCorruption(bete(b, uid), b.getState().catalogue);

describe('le Rituel s’apprend comme les autres (ADE3 70 l.11)', () => {
  it.each(['feu', 'necromancie'])('un sorcier du Domaine %s le paie 150 PX', (domaine) => {
    const { banc, id } = ouvrir();
    Object.assign(mage(banc), { spells: [], xp: 200, talents: [{ talentId: 'magie-des-arcanes', spec: domaine, times: 1 }] });
    banc.actions.acheterLeSort(id, RITUEL);
    expect([mage(banc).spells, mage(banc).xp]).toEqual([[RITUEL], 50]);
  });
});

describe('le lien, réussi (ADE3 70 l.11-23)', () => {
  it.each([true, false])('Activité %s : la bête préélue naît en Personnage aux choix proposés, et se lie', (interlude) => {
    const { banc, id } = ouvrir(interlude ? { interlude: 3 } : {});
    const attendus = choixProposes(bete(banc), banc.getState().catalogue);
    if (interlude) {
      const { getState } = banc;
      banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, id);
      banc.actions.fenetreChoisir('interlude', 'sort', RITUEL, id);
      expect(reglageDuChoixDeFenetre(getState(), 'interlude', 'animal', id)?.courant).toBe('pos-chat');
      banc.actions.fenetreChoisir('interlude', 'pratiquer', true, id);
    } else banc.actions.incanterLeSort(id, RITUEL, 'pos-chat');
    focaliser(banc, interlude ? NI / 2 : NI);
    incanter(banc);
    expect(etape(banc)).toMatchObject({ kind: 'naissanceDuFamilier', actorId: id });
    expect(estNeeEnPersonnage(bete(banc))).toBe(false);
    jouer(banc, 'garder');
    draineCascade(banc.getState);
    const nee = bete(banc);
    expect(estNeeEnPersonnage(nee)).toBe(true);
    expect(nee.learnedTraits).toEqual(['dresse-dompte', 'dresse-magie', 'familier-lie']);
    expect(nee.corps!.talents!.map((x) => refKey(x.talentId, x.spec))).toEqual(attendus.talents.map((x) => refKey(x.id, x.spec)));
    expect(lie(banc)).toBe(true);
    expect(natures(banc)).toContainEqual(expect.objectContaining({ nature: 'beteLiee', caracteristiques: nee.charsRolled }));
    expect(incantationEnCours(banc.getState())).toBeNull();
  });

  it('« Choisir » pose un choix par emplacement, retire les options prises, et la naissance les suit', () => {
    const { banc, id } = ouvrir({ betes: (h) => [animal('pos-chat', h, 'renard-doue')] });
    banc.actions.incanterLeSort(id, RITUEL);
    focaliser(banc, NI);
    incanter(banc);
    jouer(banc, 'choisir');
    const pris: string[] = [];
    while (etape(banc)?.kind === 'choixDeNaissance') {
      const cles = etape(banc)!.options!.map((x) => x.key);
      expect(cles).toContain(etape(banc)!.defaultChoice);
      expect(cles.filter((k) => pris.includes(k))).toEqual([]);
      const derniere = cles[cles.length - 1];
      pris.push(derniere);
      jouer(banc, derniere);
    }
    draineCascade(banc.getState);
    expect(pris).toHaveLength(7);
    const { skills, talents, size } = bete(banc).corps!;
    const avances = new Map(skills!.map((s) => [refKey(s.id, s.spec), s.advances]));
    expect(pris.slice(0, 4).map((k) => avances.get(k))).toEqual([5, 5, 3, 3]);
    expect(talents!.map((x) => refKey(x.talentId, x.spec))).toEqual(pris.slice(4, 6));
    expect(size).toBe(pris[6]);
    expect(lie(banc)).toBe(true);
  });

  it.each<[string, (b: Banc) => void]>([
    ['la bête', (b) => detruireLaPossession(b.getState, b.setState, 'pos-chat', undefined, { genre: 'agonie' })],
    ['le maître', (b) => { mage(b).dead = true; b.setState((s) => ({ party: [...s.party] })); }],
  ])('%s meurt avant la réponse à sa naissance : elle ne lie plus rien, et le contrecoup de l’Incantation Critique se joue', (_cas, tuer) => {
    const { banc, id } = ouvrir();
    banc.actions.incanterLeSort(id, RITUEL, 'pos-chat');
    focaliser(banc, NI);
    jouer(banc, 'incanter');
    jeterLIncantation(banc.getState());
    banc.actions.jetImposerLeResultat('cascade', CRITIQUE, idDeLIncantation(banc.getState()));
    banc.actions.jetRegler('cascade', 'effetCritique', 'ineluctable', idDeLIncantation(banc.getState()));
    banc.actions.jetValider('cascade');
    expect(etape(banc)?.kind).toBe('naissanceDuFamilier');
    tuer(banc);
    draineCascade(banc.getState);
    expect(bete(banc).learnedTraits).toEqual(['dresse-dompte', 'dresse-magie']);
    expect(estNeeEnPersonnage(bete(banc))).toBe(false);
    expect(etape(banc)).toBeUndefined();
  });

  it('un choix de naissance passe la sauvegarde', () => {
    const { banc, id } = ouvrir();
    banc.setState((x) => avecLaPosition(x, null));
    banc.actions.incanterLeSort(id, RITUEL, 'pos-chat');
    focaliser(banc, NI);
    incanter(banc);
    jouer(banc, 'choisir');
    jouer(banc);
    const avant = etape(banc);
    expect(avant?.meta?.naissance?.pris).toHaveLength(1);
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    expect([etape(banc)?.kind, etape(banc)?.meta]).toEqual([avant?.kind, avant?.meta]);
    draineCascade(banc.getState);
    expect(lie(banc)).toBe(true);
  });

  it('un maître sans joueur garde les choix proposés, ses seuls dés au siège du monde', () => {
    const { banc, id } = ouvrir();
    mage(banc).aiControlled = true;
    applyLeafOps(banc.getState, banc.setState, garantiBete(banc), { type: 'ops', on: 'target', ops: [{ op: 'lierLaBete', trait: { id: 'familier-lie' } }] },
      { idNeuf: idsDeTest, auteurId: id });
    expect(banc.getState().pendingCascade!.participants.every((x) => x.kind === 'naissance' && x.worldOwner)).toBe(true);
    naitreDOffice(banc.getState);
    expect(lie(banc)).toBe(true);
  });

  it('une Exposition du maître en ouvre une à la bête (ADE3 70 l.47)', () => {
    const { banc, id } = ouvrir();
    const exposer = () => {
      const source = { kind: 'objet', id: 'malepierre-brute' } as EffectSource;
      const niveau: SourceDExposition['niveau'] = 'moderee';
      applyLeafOps(banc.getState, banc.setState, mage(banc), { type: 'ops', on: 'target', ops: [{ op: 'corruptionExposure', niveau: niveau, nature: 'spirituelle', difficulty: 'difficile' }] },
        { idNeuf: idsDeTest, auteurId: null, source });
      const s = banc.getState();
      const qui = corruptionsDues(s).map((p) => p.heroId).sort();
      banc.setState({ pendingCascade: null, suspendedCascades: [] });
      return qui;
    };
    expect(exposer()).toEqual([id]);
    banc.setState((s) => ({ gameTime: s.gameTime + 1 }));
    lier(banc, id);
    expect(exposer()).toEqual([id, 'pos-chat'].sort());
  });
});

const garantiBete = (b: Banc): Combatant => ({ ...mage(b), id: 'pos-chat' });

/** Le Rituel réussi hors Activité, aux choix proposés. */
function lier(b: Banc, id: string, uid = 'pos-chat', ni = NI): void {
  b.actions.incanterLeSort(id, RITUEL, uid);
  focaliser(b, ni);
  incanter(b);
  jouer(b, 'garder');
  draineCascade(b.getState);
  expect(lie(b, uid)).toBe(true);
}

describe('ce qui manque refuse le Rituel avant toute dépense (ADE3 70 l.7, l.15)', () => {
  const autreHeros = (b: Banc) => b.getState().party[1].id;
  it.each<[string, Parameters<typeof ouvrir>[0], ((b: Banc) => void) | null, string | undefined, string]>([
    ['aucune bête du Groupe', { betes: (h) => [animal('pos-chien', h, 'chien')] }, null, undefined, 'rituelSansBete'],
    ['une bête du Groupe d’un autre', {}, (b) => b.setState((s) => ({ possessions: s.possessions.map((p) => ({ ...p, ownerId: autreHeros(b) })) })), undefined, 'rituelSansBete'],
    ['une cible qui n’est pas sa bête', {}, null, 'pos-absente', 'cibleAbsente'],
    ['une bête non domptée', { betes: (h) => [animal('pos-chat', h, 'chat-doue', { learnedTraits: [] })] }, null, 'pos-chat', 'rituelBeteSansTrait'],
    ['une semaine inachevée', { jours: 7 }, null, 'pos-chat', 'rituelBeteSansTrait'],
    ['une harmonie avec un autre', {}, (b) => b.setState((s) => ({ possessions: s.possessions.map((p) => (p.nature === 'bete' ? { ...p, harmonie: { avec: autreHeros(b), jours: 8 } } : p)) })), 'pos-chat', 'rituelBeteSansHarmonie'],
    ['deux bêtes possibles, aucune choisie', { betes: (h) => [animal('pos-chat', h), animal('pos-hibou', h, 'hibou-doue')] }, null, undefined, 'choixAFaire'],
  ])('%s', (_cas, options, poser, uid, motif) => {
    const { banc, id } = ouvrir({ ...options, interlude: 3 });
    poser?.(banc);
    expect(refus(banc, uid)?.motif).toBe(motif);
    const reste = banc.getState().interlude!.perHero[id]!.left;
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL, ...(uid ? { animalUid: uid } : {}) });
    banc.actions.incanterLeSort(id, RITUEL, uid);
    expect(banc.getState().interlude!.perHero[id]!.left).toBe(reste);
    expect(etape(banc)).toBeUndefined();
  });

  it('une bête déjà liée', () => {
    const { banc, id } = ouvrir();
    lier(banc, id);
    expect(refus(banc, 'pos-chat')).toMatchObject({ motif: 'rituelBeteDejaLiee', trait: { id: 'familier-lie' } });
  });

  it('l’Activité offre les bêtes du Groupe, chacune avec son refus', () => {
    const { banc, id } = ouvrir({ interlude: 3, betes: (h) => [animal('pos-chat', h), animal('pos-chien', h, 'chien'), animal('pos-hibou', h, 'hibou-doue', { learnedTraits: [] })] });
    banc.actions.fenetreChoisir('interlude', 'activite', ACTIVITE, id);
    banc.actions.fenetreChoisir('interlude', 'sort', RITUEL, id);
    const lu = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'animal', id);
    const offres = JSON.parse(JSON.stringify(lu)) as { valeurs: { valeur: string; refus?: { motif: string } | null }[] };
    expect(offres.valeurs.map((v) => [v.valeur, v.refus?.motif ?? null])).toEqual([['pos-chat', null], ['pos-hibou', 'rituelBeteSansTrait']]);
  });
});

describe('hors Activité, le geste de l’hôte désigne la bête (ADE3 70 l.17)', () => {
  const deux = (h: string) => [animal('pos-chat', h), animal('pos-hibou', h, 'hibou-doue')];
  const geste = (b: Banc, ...args: unknown[]) => gesteDuVerbe(b.getState(), { type: 'incanterLeSort', args }, SANS_PISTE).args;

  it('deux bêtes prêtes : l’une ou l’autre passe, une inconnue se refuse', () => {
    const { banc, id } = ouvrir({ betes: deux });
    expect(refus(banc)?.motif).toBe('choixAFaire');
    for (const uid of ['pos-chat', 'pos-hibou']) expect(geste(banc, id, RITUEL, uid)).toEqual([id, RITUEL, uid]);
    expect(() => geste(banc, id, RITUEL, 'pos-absente')).toThrow(/n’est pas un id de cible de sort/);
    const [lanceur, rituel, uid] = geste(banc, id, RITUEL, 'pos-hibou') as string[];
    banc.actions.incanterLeSort(lanceur, rituel, uid);
    expect(etape(banc)?.meta?.rituel?.cibleId).toBe('pos-hibou');
  });

  it('un invité ne désigne pas la bête d’un autre, et la sienne seulement', () => {
    const { banc, id } = ouvrir({ betes: (h) => [...deux(h), animal('pos-renard', 'autre', 'renard-doue')] });
    const autre = banc.getState().party[1].id;
    banc.setState((s) => ({
      possessions: s.possessions.map((p) => (p.uid === 'pos-renard' ? { ...p, ownerId: autre } : p)),
      net: { ...initialNet(), mode: 'hote', mySeat: 0, roomCode: 'A', seatNames: { 0: 'H', 1: 'A' }, connection: 'connecte', ownership: { [id]: 1 }, slots: [1, 0, 0, 0] },
    }));
    const envoyer = (qui: string, uid: string) => appliquerLIntentionDUnSiege(banc.getState, 1, 'incanterLeSort', geste(banc, qui, RITUEL, uid));
    envoyer(id, 'pos-renard');
    expect(etape(banc)).toBeUndefined();
    expect(envoyer(autre, 'pos-renard')).toBe('refusee');
    expect(etape(banc)).toBeUndefined();
    expect(envoyer(id, 'pos-hibou')).toBe('appliquee');
    expect(etape(banc)?.meta?.rituel?.cibleId).toBe('pos-hibou');
  });
});

describe('le Rituel échoue : la bête perd Dressé (Magie), une semaine nouvelle l’y ramène (ADE3 70 l.19)', () => {
  it.each<[string, (b: Banc) => void]>([
    ['manqué', (b) => { focaliser(b, DR); incanter(b, MANQUE); }],
    ['renoncé', (b) => { focaliser(b, DR); jouer(b, 'renoncer'); }],
    ['interrompu', (b) => { surLeTour(b); mage(b).dead = true; jouer(b, 'focaliser'); mage(b).dead = false; }],
  ])('%s', (_cas, finir) => {
    const { banc, id } = ouvrir();
    banc.actions.incanterLeSort(id, RITUEL, 'pos-chat');
    finir(banc);
    draineCascade(banc.getState);
    expect(bete(banc).learnedTraits).toEqual(['dresse-dompte']);
    expect(bete(banc)).not.toHaveProperty('harmonie');
    expect(natures(banc)).toContainEqual(expect.objectContaining({ nature: 'disciplinePerdue' }));
    expect(refus(banc, 'pos-chat')?.motif).toBe('rituelBeteSansTrait');
    passer(banc, semaine(banc) - 1);
    expect(refus(banc, 'pos-chat')?.motif).toBe('rituelBeteSansTrait');
    passer(banc, 1);
    expect(refus(banc, 'pos-chat')).toBeNull();
    lier(banc, id);
  });
});

describe('le Rituel échoue entre deux aventures : la semaine de l’Activité passe avant celle de l’harmonie (ADE3 70 l.19)', () => {
  it.each([[1, 0, 'rituelBeteSansTrait'], [2, 1, null]])('interlude de %i semaine(s) : %i d’harmonie', (semaines, dHarmonie, motif) => {
    const { banc, id } = ouvrir({ interlude: semaines });
    pratiquer(banc.getState, id, ACTIVITE, { spellId: RITUEL });
    surLeTour(banc);
    jouer(banc, 'renoncer');
    draineCascade(banc.getState);
    expect(bete(banc).harmonie).toEqual({ avec: id, jours: -semaine(banc) });
    banc.actions.fenetreValider('interlude');
    draineCascade(banc.getState, 400, poseSansEffet);
    expect(banc.getState().interlude).toBeNull();
    expect(bete(banc).harmonie).toEqual({ avec: id, jours: dHarmonie * semaine(banc) });
    expect(refus(banc, 'pos-chat')?.motif ?? null).toBe(motif);
  });
});

describe('le NI double par familier vivant (ADE3 70 l.23)', () => {
  const trois = (h: string) => [animal('pos-chat', h), animal('pos-hibou', h, 'hibou-doue'), animal('pos-renard', h, 'renard-doue')];
  const ni = (b: Banc, activite: boolean) => niModsDuRituel(b.getState(), mage(b), sort(b), activite)
    .reduce((n, m) => (m.divide ? Math.ceil(n / m.divide) : n * (m.multiply ?? 1)), NI);

  it('30, 60, 120, moitié en Activité ; un familier mort ne compte plus ; un familier remisé compte', () => {
    const { banc, id } = ouvrir({ betes: trois });
    expect([ni(banc, false), ni(banc, true)]).toEqual([30, 15]);
    lier(banc, id, 'pos-chat');
    expect([ni(banc, false), ni(banc, true)]).toEqual([60, 30]);
    banc.actions.incanterLeSort(id, RITUEL, 'pos-hibou');
    expect(niDit(banc)).toEqual(niModsDuRituel(banc.getState(), mage(banc), sort(banc)));
    focaliser(banc, 60);
    incanter(banc);
    jouer(banc, 'garder');
    draineCascade(banc.getState);
    expect(lie(banc, 'pos-hibou')).toBe(true);
    expect([ni(banc, false), ni(banc, true)]).toEqual([120, 60]);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => (p.uid === 'pos-chat' ? { ...p, location: { kind: 'au-lieu', ref: { lieu: 'ailleurs' } } as Bete['location'] } : p)) }));
    expect(ni(banc, false)).toBe(120);
    banc.setState((s) => ({ possessions: s.possessions.map((p) => (p.uid === 'pos-chat' ? { ...p, destroyed: true } : p)) }));
    expect(ni(banc, false)).toBe(60);
  });

  it('une bête liée ne compte plus de jours d’harmonie', () => {
    const { banc, id } = ouvrir();
    lier(banc, id);
    passer(banc, 2);
    expect(bete(banc)).not.toHaveProperty('harmonie');
  });
});
