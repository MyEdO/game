/**
 * L'INTRIGUE JOUÉE EN PARTIE (Effet `intriguer`, `noyau/intrigueFlow.ts`) : en jeu, à l'interlude, démasquée, par une
 * seconde méthode, avec ses contrecoups, son chantage et ses rivaux. HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { formatImperial, minutesParSemaine } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { poserLesDes } from '../engine/desDesTests.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { RUMEUR } from '../engine/methodeDIntrigueDeTest.testkit';
import { fromBrass, toBrass } from '../engine/money';
import type { CharKey, Combatant } from '../engine/types';
import type { Coeur } from '../engine/modeleDeProgression';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineEtapes, parLaVoie } from './cascade.testkit';
import { carnetEnVue } from './campagne';
import { refusDuChoix } from './choixDeFenetre';
import { applyEffects, relireLesConditionsDEtat, runFlow } from './effets/effets';
import { reponsesDuNoeud } from './dialogue';
import { clore, confirmerLeTestDuFlow, pratiquer, tirerSansEffet, activiteOuverte } from './interlude.testkit';
import { emptyNarratif } from './monde/campaignNarratif';
import { flowFromEffects } from './monde/flow';
import { type Scene } from './monde/scene';
import type { CascadeStep } from './pendings/cascade';
import { garanti } from '../lib/garanti';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { idDuTest, testOuvert } from './testDeScene.testkit';
import { emptyScene } from './monde/sceneNeuve';

type Pose = Extract<Effect, { type: 'setObjective' }>;
type Intrigue = NonNullable<Pose['intrigue']>;

const [OBSERVER, PERSUADER, CALOMNIER, REDORER] = ['intrigue-observer', 'intrigue-persuader', 'calomnier', 'redorer-sa-reputation'];
const sousLeCoeur = (coeur: Coeur) => catalogueAvec({ 'methodes-d-intrigue.json': [RUMEUR] }, { coeur, regles: {} });
const CAT = sousLeCoeur('4e');
const HEURE = 60;
const [INTRIGANT, COMPAGNON] = ['intrigant', 'compagnon'];

const competence = (id: string, characteristic: CharKey, spec?: string) => ({ id, characteristic, advances: 30, ...(spec ? { spec } : {}) });
const heros = (id: string, savoirs: Combatant['skills'] = [], plus: Partial<Combatant> = {}): Combatant => withBourseMoney(combattantDeTest({ ...plus, id, label: id, camp: 'groupe', skills: savoirs, characteristics: { sociabilite: 50, initiative: 50, force: 50, intelligence: 50 } }), fromBrass(5000), idsDeTest);
const HABILE = [
  competence('charme', 'sociabilite'), competence('subornation', 'sociabilite'), competence('intimidation', 'force'), competence('ragot', 'sociabilite'),
  competence('intuition', 'initiative'), competence('perception', 'initiative'), competence('discretion', 'force', 'urbaine'),
];

let banc: Banc;
const s = () => banc.getState();

function scene(): Scene {
  const sc = emptyScene('cour', 6, 6, CAT);
  sc.entities = [{ id: 'depart', kind: 'heroStart', pos: { x: 2, y: 2 } }];
  const actes = ['observer', 'persuader', 'sonder', 'calomnier', 'repandre', 'ecouter'];
  sc.dialogues = [{ id: 'dlg', start: { id: 'n' }, nodes: [{ id: 'n', desc: '.', choix: actes.map((id) => ({ id, label: id, flow: flowFromEffects([{ type: 'intriguer', acte: { id } }]) })) }] }];
  return sc;
}

const poser = (id: string, intrigue: Partial<Intrigue> = {}, plus: Partial<Pose> = {}): void => {
  applyEffects(banc.getState, banc.setState, [{
    type: 'setObjective', id, titre: id, desc: id, when: { kind: 'intrigue', objectif: id, adhesion: { id: 'interet-passager' } }, auSolde: flowFromEffects([{ type: 'setFlag', flag: `${id}-adoptee`, value: true }]),
    intrigue: { methode: { id: 'intrigue' }, target: { presetId: 'dame' }, complexite: { id: 'mineure' }, leviers: [{ id: 'cherche-un-ami' }], ...intrigue }, ...plus,
  } as Pose]);
};

function ouvrir(catalogue = CAT, party = [heros(INTRIGANT, HABILE), heros(COMPAGNON)], cible = 'humain'): void {
  banc = ouvrirLeBanc({ catalogue, graine: 7489, desFixes: true });
  banc.setState({ party });
  s().chargerLeProjet({ scenes: [scene()], entryId: 'cour', worldMap: null, projet: null, narratif: { ...emptyNarratif(), presetsPnj: [{ id: 'dame', base: { id: cible }, profil: { label: 'Dame Elviel' } }] } });
}
beforeEach(() => ouvrir());

/** La relecture qui suit chaque verbe de premier niveau (`partie.ts`). */
const relire = (): void => relireLesConditionsDEtat(banc.getState, banc.setState);

/** Ce que le banc joue d'un acte : la tactique (sa voie), le DR visé de chaque Test, les dés de table et nus, les choix. */
interface Partie { voie?: string; dr?: Partial<Record<string, number>>; des?: Partial<Record<string, number>>; choix?: Partial<Record<string, string>> }

/** Le d100 qui donne `dr` avant les lignes de DR, sur la cible de l'étape. LDB 12 l.160 */
const dePour = (etape: CascadeStep, dr: number): number => Math.max(1, Math.min(100, (Math.floor(etape.target! / 10) - dr) * 10 + (etape.target! % 10)));

/** Joue la séquence ouverte ; rend le genre de chaque étape. */
function jouerLaSuite({ voie, dr = {}, des = {}, choix = {} }: Partie = {}): string[] {
  const jouees = draineEtapes(banc.getState, 40, (e) => (e.target === undefined ? des[e.kind] : dePour(e, dr[e.kind] ?? 0)), (e) => parLaVoie(voie)(e) ?? choix[e.kind]);
  relire();
  return jouees.map((e) => e.kind);
}
/** L'acte choisi au dialogue, joué. */
function jouer(acte: string, partie: Partie = {}): string[] {
  applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'dlg' } }]);
  s().fenetreChoisir('dialogue', 'reponse', acte);
  return jouerLaSuite(partie);
}
const passer = (heures: number): void => { banc.actions.avancerLHorloge(heures * HEURE); relire(); };
const objectif = (id = 'pacte') => [...s().objectives, ...s().objectifsSoldes].find((o) => o.id === id);
/** Où en est l'objectif au carnet. */
const etatDe = (id = 'pacte') => carnetEnVue(s()).objectifs.flatMap((o) => (o.nature === 'objectif' && o.objectif.id === id ? [o.etat] : []))[0];
const intrigue = (id = 'pacte') => objectif(id)?.intrigue;
const narrations = (): string[] => s().journal.flatMap((e) => (e.sorte === 'narration' ? [String(e.texte)] : []));
/** Le refus que le dialogue ouvert dit de l'acte. */
const refus = (acte: string) => reponsesDuNoeud(s()).find((r) => r.id === acte)?.refus;
const entache = (id: string) => garanti(s().party.find((h) => h.id === id), id, 'héros du banc').activeEffects?.filter((e) => e.effectId === 'reputation-entachee').length ?? 0;
const enVue = (id = 'pacte') => carnetEnVue(s()).objectifs.flatMap((o) => (o.nature === 'objectif' && o.objectif.id === id ? [o.intrigue] : []))[0];

/** `pacte` posé, son levier observé par l'intrigant au DR `dr`. HEPG 51 l.151-160 */
function observer(dr: number): void {
  poser('pacte');
  jouer('observer', { dr: { acteDIntrigue: dr }, choix: { choixDIntrigant: INTRIGANT } });
}
const PAR_CHARME: Partie = { voie: 'charme', des: { contrecoupDIntrigue: 100, complicationDIntrigue: 1 } };
const persuader = (dr: number, partie: Partie = {}): string[] => jouer('persuader', { ...PAR_CHARME, ...partie, des: { ...PAR_CHARME.des, ...partie.des }, dr: { acteDIntrigue: dr } });
const denouement = (des: Partie['des'] = {}, choix: Partie['choix'] = {}): string[] => {
  passer(48);
  return jouerLaSuite({ des: { complicationDIntrigue: 1, ...des }, choix });
};

describe('en cours de jeu', () => {
  it.each([[true, 'Affaire privée'], [undefined, 'pacte']] as const)('secret %s, son objectif titre la fenêtre « %s »', (secret, titre) => {
    runFlow(banc.getState, banc.setState, flowFromEffects([{ type: 'setObjective', id: 'pacte', titre: 'pacte', desc: 'pacte', ...(secret ? { secret } : {}),
      intrigue: { methode: { id: 'intrigue' }, target: { presetId: 'dame' }, complexite: { id: 'mineure' }, leviers: [{ id: 'cherche-un-ami' }] } } as Pose]), 'Pose', { heroId: INTRIGANT });
    applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'dlg' } }]);
    s().fenetreChoisir('dialogue', 'reponse', 'observer');
    expect(s().pendingCascade?.title).toBe(titre);
  });

  it('le choix entre deux intrigues tait le titre du secret', () => {
    poser('pacte');
    poser('autre', {}, { secret: true });
    applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'dlg' } }]);
    s().fenetreChoisir('dialogue', 'reponse', 'observer');
    expect(s().pendingCascade?.participants[0].options?.map((o) => o.label)).toEqual(['pacte', 'Affaire privée']);
  });

  it('persuader se joue face à la cible, ses Groupes au jet ; observer, non', () => {
    const humain = garanti(catalogueDuProcessus('bibliotheque')['creatures.json']?.find((c) => c.id === 'humain'), 'humain', 'profil');
    const adepte = { ...humain, id: 'adepte-de-fixture', grantGroups: ['humain', 'ulricain-militant'] };
    ouvrir(catalogueAvec({ 'methodes-d-intrigue.json': [RUMEUR], 'creatures.json': [adepte] } as never, { coeur: '4e', regles: {} }), undefined, 'adepte-de-fixture');
    const enFace = (acte: string) => {
      applyEffects(banc.getState, banc.setState, [{ type: 'startDialogue', dialogue: { id: 'dlg' } }]);
      s().fenetreChoisir('dialogue', 'reponse', acte);
      while (s().pendingCascade && testDeLActe() === undefined) draineEtapes(banc.getState, 1, undefined, () => INTRIGANT);
      return testDeLActe()?.vsGroups;
    };
    const testDeLActe = () => s().pendingCascade?.participants.find((e) => e.kind === 'acteDIntrigue');
    poser('pacte');
    expect(enFace('observer')).toBeUndefined();
    jouerLaSuite({ dr: { acteDIntrigue: 4 } });
    expect(enFace('persuader')).toContain('ulricain-militant');
  });

  it('observer révèle, persuader attend quarante-huit heures, puis la complication ; reprise, l’idée est adoptée et l’objectif se solde', () => {
    observer(4);
    expect(intrigue()?.connus).toEqual({ 'cherche-un-ami': { precision: 'degre', contrecoup: 5 } });
    expect(persuader(-1)).toEqual(['acteDIntrigue', 'contrecoupDIntrigue']);
    expect(intrigue()?.reponse, 'le DR du levier compte').toMatchObject({ acte: { id: 'persuader' }, dr: 1, heros: INTRIGANT, tactique: { id: 'charme' } });
    passer(47);
    expect([s().pendingCascade, intrigue()?.adhesion]).toEqual([null, undefined]);
    passer(1);
    expect([intrigue()?.adhesion, intrigue()?.reponse]).toEqual([{ id: 'sympathie' }, undefined]);
    expect(jouerLaSuite({ des: { complicationDIntrigue: 45 } })).toEqual(['complicationDIntrigue']);
    expect(intrigue()?.sourdes, 'Retour de fortune').toEqual(['subornation']);
    expect(s().flags['pacte-adoptee']).toBeUndefined();
    persuader(1);
    expect(denouement(), 'conclue, aucune complication').toEqual([]);
    expect([etatDe(), s().flags['pacte-adoptee'], intrigue()?.adhesion]).toEqual(['rempli', true, { id: 'interet-passager' }]);
  });

  it('sonder à fond dit l’issue sans la dénouer, puis n’a plus rien à lire ; de peu, l’humeur seule', () => {
    observer(4);
    persuader(1);
    /** Le `de` de l'intrigant sur sa cible de 80, lancé puis posé ; la cible, sans siège, jette seule 35 contre 30 : DR 0. */
    const sonder = (de: number) => {
      const jets = poserLesDes({ intuition: [de, de, 35] });
      jouer('sonder');
      expect(jets).toHaveLength(3);
    };
    sonder(70);
    expect([intrigue()?.reponse?.devinee, narrations().slice(-1)]).toEqual(['humeur', ['Dame Elviel semble bien disposée.']]);
    sonder(30);
    expect([intrigue()?.reponse?.devinee, intrigue()?.adhesion]).toEqual(['tout', undefined]);
    expect(narrations().slice(-1)[0]).toContain('La cible adopte l’idée, par intérêt passager.');
    jouer('sonder');
    expect(refus('sonder')).toEqual({ motif: 'intrigueRienASonder' });
  });

  it('chargée avec une réponse en attente, l’intrigue se dénoue à la même minute', () => {
    observer(4);
    persuader(1);
    const avant = structuredClone(intrigue());
    chargerSurLeBanc(banc, sauverLeBanc(banc));
    banc.recomposer(CAT);
    expect(intrigue()).toEqual(avant);
    passer(47);
    expect(etatDe()).toBe('en-cours');
    denouement();
    expect(etatDe()).toBe('rempli');
  });

  it.each([[1, 'tout'], [99, undefined]] as const)('sous les Vapeurs, l’intrigant passe un Calme au dé %i, sa cible aucun : il lit « %s » (VDM 75 l.211)', (calme, devinee) => {
    observer(4);
    persuader(1);
    const vapeurs = { op: 'testDAgir', test: { skill: { id: 'calme' }, difficulty: 'accessible' }, avantUnTest: { sauf: ['calme'] } } as never;
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', on: 'heros', heroId: INTRIGANT, ops: [vapeurs] }], undefined, undefined, { heroId: INTRIGANT });
    const jets = poserLesDes({ intuition: [1, 1, 35], calme });
    jouer('sonder');
    expect([[...new Set(jets)], jets.filter((j) => j === 'intuition').length, intrigue()?.reponse?.devinee], 'l’intrigant lance puis pose son dé, la cible lance le sien').toEqual([['intuition', 'calme'], 3, devinee]);
  });

  it('la fiche de la cible naît à la porte des dés au premier acte opposé, et garde ses faces', () => {
    ouvrir(CAT, undefined, 'bourgmestre');
    observer(4);
    persuader(1);
    expect(intrigue()?.target.faces, 'aucun acte opposé encore').toBeUndefined();
    const genres = jouer('sonder', { dr: { acteDIntrigue: -9 } });
    expect([genres[0], genres.slice(-1)[0]]).toEqual(['naissance', 'acteDIntrigue']);
    const faces = intrigue()?.target.faces;
    expect(Object.keys(faces ?? {})).toHaveLength(genres.filter((k) => k === 'naissance').length);
    expect(jouer('sonder', { dr: { acteDIntrigue: -9 } }), 'née, elle ne renaît pas').not.toContain('naissance');
    expect(intrigue()?.target.faces).toEqual(faces);
  });

  it('deux intrigues ouvertes : le joueur choisit celle que l’acte mène', () => {
    poser('pacte');
    poser('ligue');
    expect(persuader(0, { choix: { choixDIntrigue: 'ligue' } }).slice(0, 2)).toEqual(['choixDIntrigue', 'acteDIntrigue']);
    expect([intrigue('pacte')?.reponse, intrigue('ligue')?.reponse?.acte.id]).toEqual([undefined, 'persuader']);
  });
});

describe('démasqué', () => {
  it('l’objectif échoue, le Flow de l’auteur joue, puis la réputation de l’intrigant est entachée', () => {
    poser('pacte', { demasque: flowFromEffects([{ type: 'setFlag', flag: 'pacte-demasque', value: true }]) } as Partial<Intrigue>);
    jouer('observer', { dr: { acteDIntrigue: -4 }, choix: { choixDIntrigant: INTRIGANT } });
    expect([etatDe(), s().flags['pacte-demasque'], s().flags['pacte-adoptee']]).toEqual(['echoue', true, undefined]);
    expect([entache(INTRIGANT), entache(COMPAGNON)]).toEqual([1, 0]);
  });
});

describe('les contrecoups, les complications et les rivaux', () => {
  it.each([[15, 0, 'se retourne'], [16, 4, 'aucun contrecoup']])('d100 %i contre 15 : le DR final est %i', (de, sl, dit) => {
    observer(0);
    persuader(2, { des: { contrecoupDIntrigue: de } });
    expect(intrigue()?.reponse?.dr).toBe(sl);
    expect(narrations().some((n) => n.includes(dit))).toBe(true);
  });

  it.each([['oui', 1200, 0], ['non', 0, 1]])('le chantage, « %s » : %i sous payés, réputation entachée %i fois', (reponse, paye, entachees) => {
    poser('pacte');
    persuader(1, { voie: 'subornation' });
    const avant = toBrass(bourseOf(s().party[0]));
    denouement({ complicationDIntrigue: 27 }, { choixDeFlux: reponse });
    expect([avant - toBrass(bourseOf(s().party[0])), entache(INTRIGANT)]).toEqual([paye, entachees]);
  });

  it('une complication d’une autre tactique ne touche pas celle qui fut jouée', () => {
    observer(4);
    persuader(-1);
    denouement({ complicationDIntrigue: 27 });
    expect(narrations().slice(-1)[0]).toBe('Complication : Chantage. Elle ne touche pas la tactique jouée.');
  });

  it('conclue, l’intrigue ne se complique plus, même quand l’objectif attend encore autre chose', () => {
    poser('pacte', {}, { when: { kind: 'flag', expr: 'jamais-pose' } });
    persuader(4);
    expect(denouement()).toEqual([]);
    expect([etatDe(), intrigue()?.adhesion?.id]).toEqual(['en-cours', 'engagement-solide']);
  });

  it('un levier de plus se tire à la porte et reste à découvrir', () => {
    observer(4);
    persuader(-1);
    expect(denouement({ complicationDIntrigue: 35, levierDIntrigue: 1 })).toEqual(['complicationDIntrigue', 'levierDIntrigue']);
    expect([intrigue()?.leviers.map((l) => l.id), Object.keys(intrigue()?.connus ?? {})]).toEqual([['cherche-un-ami', 'dettes'], ['cherche-un-ami']]);
  });

  it('un rival joue un Test par semaine échue avant l’acte suivant, puis disparaît à bout de Tests', () => {
    observer(4);
    persuader(-1);
    expect(denouement({ complicationDIntrigue: 99, testsDuRival: 2 })).toEqual(['complicationDIntrigue', 'testsDuRival']);
    expect(intrigue()?.rivaux).toEqual([{ tests: 3, prochain: s().gameTime }]);
    passer(minutesParSemaine(CAT) / HEURE);
    const genres = jouer('persuader', { ...PAR_CHARME, dr: { testDuRival: 1, acteDIntrigue: 0 } });
    expect(genres.slice(0, 4)).toEqual(['testDuRival', 'testDuRival', 'acteDIntrigue', 'contrecoupDIntrigue']);
    expect([intrigue()?.complexite, intrigue()?.rivaux.map((r) => r.tests)]).toEqual([{ id: 'majeure' }, [1]]);
  });
});

const entrer = (semaines = 3) => {
  banc.setState({ screen: 'interlude' });
  banc.actions.ouvrirLInterlude(semaines);
  tirerSansEffet(banc.getState);
};

describe('à l’interlude', () => {
  it('l’Activité mène l’acte du seul héros qui la prend, sa réponse tombe aussitôt', () => {
    poser('pacte');
    entrer();
    pratiquer(banc.getState, INTRIGANT, PERSUADER);
    expect(s().pendingCascade?.participants[0].actorId).toBe(INTRIGANT);
    jouerLaSuite({ ...PAR_CHARME, dr: { acteDIntrigue: 2 } });
    expect([intrigue()?.reponse, intrigue()?.adhesion, etatDe()]).toEqual([undefined, { id: 'interet-passager' }, 'rempli']);
  });

  it('une réponse qui attendait se dénoue avant l’acte, sa complication comprise', () => {
    observer(4);
    persuader(-1);
    entrer();
    pratiquer(banc.getState, INTRIGANT, PERSUADER);
    expect(intrigue()?.adhesion).toEqual({ id: 'sympathie' });
    expect(jouerLaSuite({ ...PAR_CHARME, dr: { acteDIntrigue: 0 } })).toEqual(['complicationDIntrigue', 'acteDIntrigue', 'contrecoupDIntrigue']);
    expect(etatDe()).toBe('rempli');
  });

  it('la calomnie se joue une fois par interlude, et s’oublie avec lui', () => {
    poser('pacte');
    entrer();
    pratiquer(banc.getState, INTRIGANT, CALOMNIER);
    jouerLaSuite({ dr: { acteDIntrigue: 1 } });
    expect(intrigue()?.modificateurs).toEqual([{ dr: 1, label: 'La cible est calomniée' }]);
    expect(refusDuChoix(s(), 'interlude', 'activite', CALOMNIER, INTRIGANT)).toEqual({ motif: 'intrigueDejaALInterlude' });
    clore(banc);
    expect([s().interlude, intrigue()?.faitsALInterlude]).toEqual([null, undefined]);
  });
});

/** `difficile` : ce que la Difficulté de l'observation retire au DR. CRB 116 l.17-31 */
describe.each([['4e', 'emissaire', 'soldat', 'revenus', 0], ['5e', 'emissaire-5e', 'soldat-5e', 'revenus-5e', 2]] as const)('d’interlude en interlude, en %s', (coeur, courtisan, soldat, revenus, difficile) => {
  const progression = coeur === '5e' ? { progression: coeur } : {};
  const [EVENTEE, CAMP] = ['Une intrigue éventée', 'Une troupe rôde'];
  beforeEach(() => ouvrir(sousLeCoeur(coeur), [heros(INTRIGANT, HABILE, { career: courtisan, careerLevel: 1, ...progression }), heros(COMPAGNON, HABILE, { career: soldat, careerLevel: 1, ...progression })]));

  const mener = (id: string, activite: string, partie: Partie): string[] => {
    pratiquer(banc.getState, id, activite);
    expect(s().pendingCascade?.participants.flatMap((e) => (e.actorId ? [e.actorId] : [])), 'seul celui qui la prend y joue').toEqual([id]);
    return jouerLaSuite(partie);
  };
  const reste = (id: string) => s().interlude?.perHero[id]?.left;
  const fermee = (activite: string, id = INTRIGANT) => refusDuChoix(s(), 'interlude', 'activite', activite, id);
  /** Ce qui ferme les Revenus à `id` : le début de la raison dite. */
  const revenusFermes = (id: string) => {
    const r = fermee(revenus, id);
    return r?.motif === 'accesReserve' ? [EVENTEE, CAMP].find((x) => String(r.texte).startsWith(x)) : r;
  };
  const redorer = (reussi: boolean): void => {
    pratiquer(banc.getState, INTRIGANT, REDORER);
    confirmerLeTestDuFlow(banc, reussi, reussi ? 1 : -1);
  };

  it('observer puis persuader, une Activité chacun : la réponse tombe aussitôt et se complique ; l’interlude suivant conclut', () => {
    poser('pacte');
    entrer();
    const avant = garanti(reste(INTRIGANT), INTRIGANT, 'Activités');
    mener(INTRIGANT, OBSERVER, { dr: { acteDIntrigue: 4 + difficile } });
    expect(intrigue()?.connus).toEqual({ 'cherche-un-ami': { precision: 'degre', contrecoup: 5 } });
    expect(mener(INTRIGANT, PERSUADER, { ...PAR_CHARME, des: { ...PAR_CHARME.des, complicationDIntrigue: 45 }, dr: { acteDIntrigue: -1 } })).toEqual(['acteDIntrigue', 'contrecoupDIntrigue', 'complicationDIntrigue']);
    expect([intrigue()?.reponse, intrigue()?.adhesion, intrigue()?.sourdes, etatDe()]).toEqual([undefined, { id: 'sympathie' }, ['subornation'], 'en-cours']);
    expect([avant - reste(INTRIGANT)!, reste(COMPAGNON)]).toEqual([2, avant]);
    clore(banc);
    entrer();
    mener(INTRIGANT, PERSUADER, { ...PAR_CHARME, dr: { acteDIntrigue: 1 } });
    expect([etatDe(), s().flags['pacte-adoptee'], fermee(PERSUADER)]).toEqual(['rempli', true, { motif: 'sansIntrigue' }]);
  });

  it('démasqué, le Courtisan perd ses Revenus, le Soldat non ; redorer sa réputation, manqué puis réussi, les lui rend', () => {
    poser('pacte');
    poser('ligue');
    entrer();
    expect([revenusFermes(INTRIGANT), fermee(REDORER)?.motif]).toEqual([null, 'accesReserve']);
    pratiquer(banc.getState, INTRIGANT, OBSERVER);
    jouerLaSuite({ dr: { acteDIntrigue: -4 }, choix: { choixDIntrigue: 'pacte' } });
    mener(COMPAGNON, OBSERVER, { dr: { acteDIntrigue: -4 } });
    expect([etatDe('pacte'), etatDe('ligue'), entache(INTRIGANT), entache(COMPAGNON)]).toEqual(['echoue', 'echoue', 1, 1]);
    expect([revenusFermes(INTRIGANT), revenusFermes(COMPAGNON)]).toEqual([EVENTEE, null]);
    redorer(false);
    expect([entache(INTRIGANT), fermee(REDORER)]).toEqual([1, null]);
    redorer(true);
    expect([entache(INTRIGANT), entache(COMPAGNON), reste(INTRIGANT)]).toEqual([0, 1, 0]);
    clore(banc);
    entrer();
    expect([revenusFermes(INTRIGANT), fermee(REDORER)?.motif]).toEqual([null, 'accesReserve']);
    pratiquer(banc.getState, INTRIGANT, revenus);
    expect(activiteOuverte(s())?.heroId).toBe(INTRIGANT);
  });

  it('redorée une fois, une réputation entachée de nouveau ne se redore qu’à l’interlude suivant', () => {
    poser('pacte');
    jouer('observer', { dr: { acteDIntrigue: -4 }, choix: { choixDIntrigant: INTRIGANT } });
    poser('ligue');
    entrer();
    redorer(true);
    mener(INTRIGANT, OBSERVER, { dr: { acteDIntrigue: -4 } });
    expect([entache(INTRIGANT), reste(INTRIGANT)]).toEqual([1, 1]);
    expect(fermee(REDORER)).toMatchObject({ motif: 'accesReserve', texte: expect.stringMatching(/^Vous avez déjà redoré/) });
    clore(banc);
    entrer();
    expect(fermee(REDORER)).toBeNull();
    redorer(true);
    expect([entache(INTRIGANT), revenusFermes(INTRIGANT)]).toEqual([0, null]);
  });

  it('un camp menacé ferme les Revenus à tous, et dit sa propre raison', () => {
    applyEffects(banc.getState, banc.setState, [INTRIGANT, COMPAGNON].map((heroId): Effect => ({ type: 'ops', on: 'heros', heroId, ops: [{ op: 'effetDurable', effet: 'camp-menace' }] })));
    entrer();
    expect([revenusFermes(INTRIGANT), revenusFermes(COMPAGNON)]).toEqual([CAMP, CAMP]);
  });

  it.each(['intimidation', 'commandement', 'subornation'])('redorer sa réputation se tente aussi par %s', (voie) => {
    poser('pacte');
    entrer();
    mener(INTRIGANT, OBSERVER, { dr: { acteDIntrigue: -4 } });
    pratiquer(banc.getState, INTRIGANT, REDORER);
    s().jetRegler('cascade', 'voie', voie, idDuTest(s()));
    expect(testOuvert(s())?.sujet).toMatchObject({ skill: { id: voie } });
    confirmerLeTestDuFlow(banc, true, 1);
    expect(entache(INTRIGANT)).toBe(0);
  });
});

describe('une seconde méthode, par la seule donnée', () => {
  const rumeur = (complexite: string) => poser('pacte', { methode: { id: RUMEUR.id }, complexite: { id: complexite }, leviers: [] } as Partial<Intrigue>, { when: { kind: 'intrigue', objectif: 'pacte', adhesion: { id: 'vive' } } });

  it('ses tactiques, ses bandes et ses délais : l’une abaisse la complexité, l’autre conclut', () => {
    rumeur('palais');
    jouer('repandre', { voie: 'force', dr: { acteDIntrigue: 1 } });
    passer(6);
    expect([intrigue()?.complexite, intrigue()?.adhesion]).toEqual([{ id: 'rue' }, undefined]);
    jouer('repandre', { voie: 'discretion', dr: { acteDIntrigue: 3 } });
    expect(intrigue()?.reponse, 'sans levier connu, −2 DR').toMatchObject({ dr: 1, tactique: { id: 'murmure' } });
    passer(6);
    expect([intrigue()?.adhesion, etatDe()]).toEqual([{ id: 'vive' }, 'rempli']);
  });
});

describe('les refus dits et le carnet', () => {
  it.each([
    ['aucune intrigue', () => {}, 'persuader', { motif: 'sansIntrigue' }],
    ['un acte d’interlude', () => poser('pacte'), 'calomnier', { motif: 'intrigueHorsContexte' }],
    ['une réponse attendue', () => { poser('pacte'); persuader(0); }, 'persuader', { motif: 'intrigueReponseAttendue' }],
    ['aucune réponse', () => poser('pacte'), 'sonder', { motif: 'intrigueRienASonder' }],
    ['trop tôt', () => observer(-1), 'observer', { motif: 'intrigueTropTot', fait: 'observer' }],
  ] as const)('%s', (_cas, preparer, acte, attendu) => {
    preparer();
    const { fait, ...motif } = { fait: undefined, ...attendu };
    jouer(acte);
    expect(refus(acte)).toEqual(fait ? { ...motif, a: intrigue()!.faits[fait] + 24 * HEURE } : motif);
  });

  it('le carnet ne dit d’un levier que ce que sa précision laisse voir', () => {
    poser('pacte');
    expect(enVue()?.leviers).toEqual([]);
    jouer('observer', { dr: { acteDIntrigue: 0 }, choix: { choixDIntrigant: INTRIGANT } });
    expect(enVue()).toMatchObject({ cible: 'Dame Elviel', complexite: 'Mineure', leviers: [{ nom: 'Levier pressenti', tactique: 'Charme', sourd: false, contrecoup: 15 }] });
    expect(enVue()?.leviers[0]).not.toHaveProperty('dr');
    passer(24);
    jouer('observer', { dr: { acteDIntrigue: 4 }, choix: { choixDIntrigant: INTRIGANT } });
    expect(enVue()?.leviers).toEqual([{ nom: 'La cible cherche un ami', tactique: 'Charme', sourd: false, dr: 2, contrecoup: 5 }]);
    persuader(1);
    const vue = enVue()!;
    expect(vue.reponse).toEqual({ date: formatImperial(intrigue()!.faits.persuader + 48 * HEURE, CAT) });
    expect(vue.actes.map((a) => [a.acte.id, a.refus?.motif ?? null])).toEqual([['persuader', 'intrigueReponseAttendue'], ['observer', 'intrigueTropTot'], ['se-renseigner', null], ['sonder', null]]);
  });
});
