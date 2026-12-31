/**
 * Chapitre 2 (EDO 13 à EDO 19) sur le paquet RÉEL, joué du virage aux Sept Rayons : les deux combats, le retour de Hultz, la
 * patrouille et ce que le Doktor en sait. Aucune donnée de fixture : la campagne committée est le sujet. #686
 */
import { campagneDuJeu } from '../../../src/noyau/campagneLivree.testkit';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { hasCondition } from '../../../src/engine/conditions';
import { campOf } from '../../../src/engine/relations';
import type { Combatant, Weapon } from '../../../src/engine/types';
import { garanti } from '../../../src/lib/garanti';
import { documentDAuteur, ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { MELEE } from '../../../src/noyau/combatDeTest.testkit';
import { frapper } from '../../../src/noyau/coupHorsBataille.testkit';
import { reponsesDuNoeud } from '../../../src/noyau/dialogue';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { createHero, idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { diligenceCampaign } from '../campagnes';

const paquet = paquetDuJeu(diligenceCampaign);
const VIRAGE = 'route-principale-virage';
const RAYONS = 'auberge-des-sept-rayons';

let banc: Banc;
const get = () => banc.getState();
const heros = (label: string, seed: number, careerId: string) => ({ ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed }), id: `h-${seed}` });
/** Un groupe dont la première carrière est `carriere` ; le voleur et l'éclaireur savent tirer ou non selon elle. */
function arriver(carriere = 'voleur'): void {
  banc = ouvrirLeBanc({ desFixes: false });
  get().fixerLeGroupe([heros('Un', 1, carriere), heros('Deux', 2, 'soldat')]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(diligenceCampaign), paquet.scenes[0].id)).toBeNull();
  get().fenetreValider('ouverture');
  get().quitterLaScene(VIRAGE);
  aller(9, 20);
}

const aller = (x: number, y: number) => {
  expect(poserLeGroupe(banc.getState, banc.setState, { x, y }), `case ${x},${y}`).toBe(true);
};
const dialogue = () => get().dialogue?.dialogue.id;
const offertes = () => reponsesDuNoeud(get()).map((r) => r.id as string);
/** Choisit la réponse `id`, puis solde ce qu'elle ouvre : un Test, à l'issue voulue par son dé. */
function repondre(id: string, de = 1): void {
  expect(offertes(), `« ${dialogue()} »`).toContain(id);
  get().fenetreChoisir('dialogue', 'reponse', id);
  for (let i = 0; i < 20 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => de);
}
function lireLesDocuments(): void {
  for (let i = 0; i < 3 && get().document; i++) get().fenetreFermer('document');
  expect(get().document).toBeNull();
}
const entite = (id: string) => get().scene!.entities.find((e) => e.id === id);
const combattant = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const objectifs = () => get().objectives.map((o) => o.id);
const agir = (id: string, action: string) => { get().jouerAction(id, action); expect(get().refus, `${id} › ${action}`).toBeFalsy(); };
const px = () => get().party.map((h) => h.xp ?? 0);

/** Un coup mortel sur chacun de `ids`, puis les Rounds passent jusqu'à la victoire, dont l'écran se ferme. */
const MASSUE: Weapon = { ...MELEE, damage: { plusBF: false, flat: 60 } };
function abattre(...ids: string[]): void {
  naitreDOffice(banc.getState);
  lancerLeRoundDu(banc);
  for (const id of ids) { frapper(banc, combattant(get().party[1].id), combattant(id), [1, 99], MASSUE); draineCascade(banc.getState); vi.restoreAllMocks(); }
  for (let round = 0; round < 15 && !get().battle!.over; round++) { franchirLeRound(banc, []); lancerLeRoundDu(banc); }
  expect(get().battle!.over?.groupe).toBe('victoire');
  get().fenetreFermer('victoire');
}

const MUTANTS = ['terenz', 'mikael', 'johann', 'erik', 'knud-cratinx'];
function vaincreRolf(): void {
  repondre('descendre');
  lireLesDocuments();
  repondre('combattre');
  abattre('rolf-hurtsis');
}
function vaincreLesMutants(): void {
  aller(23, 12);
  repondre('attaquer');
  abattre(...MUTANTS);
}
/** Du virage au corps de Kastor fouillé ; Hultz vit. */
function jusquAKastor(defigurer = false): void {
  arriver();
  vaincreRolf();
  repondre('retenir');
  repondre('fin');
  vaincreLesMutants();
  repondre('fin');
  aller(36, 3);
  agir('cadavre-kastor-lieberung', 'fouiller');
  get().fenetreChoisir('designationHeros', 'heros', get().party[0].id);
  lireLesDocuments();
  repondre(defigurer ? 'defigurer' : 'laisser');
  if (defigurer) repondre('fin');
}
/** La patrouille se laisse convaincre, la voiture se redresse, le convoi atteint les Sept Rayons. */
function auxSeptRayons(): void {
  if (dialogue() === 'edo-ch2-ordres') repondre('pousser');
  repondre('suite');
  if (dialogue()) repondre('fin');
  aller(3, 18);
  agir('diligence-du-rochet', 'remonter-a-bord');
}

describe('du sang sur la route (EDO 14 l.5-19)', () => {
  beforeEach(() => arriver());

  it('au premier pas, le cocher mort et ce qui le mange ; un Roublard reconnaît Rolf (l.25)', () => {
    expect(dialogue()).toBe('edo-ch2-sang');
    repondre('descendre');
    expect(documentDAuteur(get())?.documentId).toBe('edo-document-2-rolf-hurtsis');
    get().fenetreFermer('document');
    expect(dialogue()).toBe('edo-ch2-chevaux-emballes');
    expect(entite('diligence-cheval-1')!.pos).toMatchObject({ x: 3, y: 8 });
  });

  it('un soldat ne connaît pas Rolf : aucun document', () => {
    arriver('soldat');
    repondre('descendre');
    expect(get().document).toBeNull();
    expect(dialogue()).toBe('edo-ch2-chevaux-emballes');
  });

  it('Gunnar est Surpris face à Rolf jusqu’au prochain Round (l.27), et la victoire vaut 10 PX (l.201)', () => {
    repondre('descendre');
    get().fenetreFermer('document');
    repondre('combattre');
    naitreDOffice(banc.getState);
    expect(campOf(combattant('gunnar'))).not.toBe('ennemis');
    expect([hasCondition(combattant('gunnar'), 'surpris'), hasCondition(combattant('rolf-hurtsis'), 'surpris')]).toEqual([true, false]);
    const avant = px();
    abattre('rolf-hurtsis');
    expect(px()).toEqual(avant.map((n) => n + 10));
    expect(objectifs()).toEqual(expect.arrayContaining(['edo-ch2-cris', 'edo-ch2-chevaux']));
  });
});

describe('hurlements dans le vent', () => {
  it('Hultz qu’on épargne revient à la diligence, puis Dame Isolde envoie le groupe voir', () => {
    arriver();
    vaincreRolf();
    expect(dialogue()).toBe('edo-ch2-hurlements');
    repondre('retenir');
    expect(entite('hultz')!.pos).toMatchObject({ x: 9, y: 18 });
    expect(dialogue()).toBe('edo-ch2-ordre-d-isolde');
  });

  it('un tir qui touche le tue, et l’auberge le pleure (l.73)', () => {
    arriver('chasseur');
    vaincreRolf();
    repondre('tirer');
    expect([entite('hultz'), get().flags['edo-ch2-hultz-mort'], dialogue()]).toEqual([undefined, true, 'edo-ch2-hultz-abattu']);
    banc.setState({ dialogue: null });
    get().quitterLaScene(RAYONS);
    aller(16, 3);
    expect(entite('hultz-aux-sept-rayons')).toBeUndefined();
    repondre('entrer');
  });

  it('les chevaux se ramènent soi-même, ou par le cocher (l.75, l.168)', () => {
    arriver();
    vaincreRolf();
    repondre('retenir');
    repondre('fin');
    aller(3, 9);
    agir('diligence-cheval-1', 'attraper-les-chevaux');
    draineCascade(banc.getState, 50, () => 1);
    expect(dialogue()).toBe('edo-ch2-chevaux-repris');
    expect([get().flags['edo-ch2-chevaux-repris'], objectifs().includes('edo-ch2-chevaux')]).toEqual([true, false]);
  });
});

describe('le massacre (EDO 16 l.5-11)', () => {
  beforeEach(() => { arriver(); vaincreRolf(); repondre('retenir'); repondre('fin'); aller(23, 12); });

  it('les mutants ouvrent le combat blessés et Surpris (l.83, l.247-251)', () => {
    expect(dialogue()).toBe('edo-ch2-massacre');
    repondre('attaquer');
    naitreDOffice(banc.getState);
    lancerLeRoundDu(banc);
    expect(MUTANTS.map((id) => combattant(id).wounds.current)).toEqual([3, 1, 4, 2, 12]);
    expect(MUTANTS.map((id) => hasCondition(combattant(id), 'surpris'))).toEqual(MUTANTS.map(() => true));
  });

  it('approcher sans bruit laisse la main ; aller jusqu’à eux ouvre le combat', () => {
    repondre('approcher');
    expect(get().battle).toBeNull();
    aller(28, 9);
    expect(get().battle?.combatants.filter((c) => campOf(c) === 'ennemis').map((c) => c.id)).toEqual(MUTANTS);
  });

  it('Knud abattu rend sa bourse, l’anneau et le médaillon (l.85)', () => {
    repondre('attaquer');
    naitreDOffice(banc.getState);
    lancerLeRoundDu(banc);
    const avant = px();
    for (const id of ['knud-cratinx', 'terenz']) { frapper(banc, combattant(get().party[1].id), combattant(id), [1, 99], MASSUE); draineCascade(banc.getState); vi.restoreAllMocks(); }
    for (let round = 0; round < 15 && !get().battle!.over; round++) { franchirLeRound(banc, []); lancerLeRoundDu(banc); }
    const butin = (get().pendingVictory?.gear ?? []).flatMap((g) => g.transfert?.lot.map((i) => i.trappingId) ?? []);
    expect(butin).toEqual(expect.arrayContaining(['arbalete', 'anneau-de-knud', 'medaillon-de-knud']));
    get().fenetreFermer('victoire');
    expect(px()).toEqual(avant.map((n) => n + 20));
    expect(dialogue()).toBe('edo-ch2-apres-les-mutants');
    expect(offertes(), 'les autres ont fui : leur piste se suit').toEqual(['piste', 'fin']);
  });

  it('les deux cochers portent encore leur chemise de mailles, le second son tromblon et dix charges', () => {
    repondre('attaquer');
    abattre(...MUTANTS);
    repondre('fin');
    aller(36, 6);
    agir('cadavre-deuxieme-cocher', 'fouiller');
    repondre('mailles');
    get().fenetreFermer('butin');
    agir('cadavre-deuxieme-cocher', 'fouiller');
    repondre('tromblon');
    get().fenetreFermer('butin');
    agir('cadavre-deuxieme-cocher', 'fouiller');
    expect(offertes()).toEqual(['fin']);
    const objets = get().party.flatMap((h) => (h.items ?? []).map((i) => [i.trappingId, i.qty ?? 1] as const));
    expect(objets).toEqual(expect.arrayContaining([['chemise-de-mailles', 1], ['tromblon', 1], ['balle-et-poudre', 10]]));
  });
});

describe('l’arrivée de la loi (EDO 16 l.23-102)', () => {
  it('poli, on est cru : 5 PX (l.101, l.204) ; le mort non défiguré passe pour un jumeau (l.178)', () => {
    jusquAKastor();
    aller(33, 8);
    expect(dialogue()).toBe('edo-ch2-pflaster');
    expect(entite('magnus-pflaster')!.pos).toMatchObject({ x: 37, y: 6 });
    const avant = px();
    repondre('mutants');
    expect(px()).toEqual(avant.map((n) => n + 5));
    repondre('suite');
    expect(dialogue()).toBe('edo-ch2-jumeau');
    repondre('suite');
    expect(dialogue()).toBe('edo-ch2-ordres');
  });

  it('défiguré, le mort n’éveille rien ; insultés, les patrouilleurs arrêtent le groupe et l’interrogent (l.101)', () => {
    jusquAKastor(true);
    aller(33, 8);
    const avant = px();
    repondre('insulte');
    repondre('suite');
    expect(dialogue()).toBe('edo-ch2-ordres');
    auxSeptRayons();
    expect(dialogue()).toBe('edo-ch2-interrogatoire');
    repondre('endurer');
    expect(get().party.map((h) => hasCondition(h, 'extenue'))).toEqual([true, true]);
    repondre('partir');
    expect(get().flags['edo-ch2-convoi']).toBe(true);
    expect(px()).toEqual(avant);
  });

  it('la voiture redressée, les morts chargés, les chevaux ramenés par Willirun s’ils couraient encore (l.103, l.168)', () => {
    jusquAKastor();
    aller(33, 8);
    for (const r of ['mutants', 'suite', 'suite', 'pousser']) repondre(r);
    expect(entite('voiture-des-quatre-saisons')!.pos).toMatchObject({ x: 32, y: 6 });
    expect(get().scene!.entities.filter((e) => e.id.startsWith('cadavre-') || e.id === 'cheval-mourant')).toEqual([]);
    repondre('suite');
    expect(dialogue()).toBe('edo-ch2-chevaux-de-willirun');
    expect(entite('diligence-cheval-1')!.pos).toMatchObject({ x: 6, y: 19 });
  });

  it.each([[1, 'frere-parti', 'ravie', ['remise']], [100, 'frere', 'frere', ['soigner', 'frere']]] as const)('le sergent cherche sa sœur ; le mensonge au dé %i, et Anida répond (l.272, l.309-315)', (de, reponse, noeud, soins) => {
    jusquAKastor();
    aller(33, 8);
    for (const r of ['mutants', 'suite', 'suite', 'soeur']) repondre(r);
    repondre('mentir', de);
    repondre('suite');
    auxSeptRayons();
    expect(dialogue()).toBe('edo-ch2-deposition');
    repondre('partir');
    get().fenetreFermer('carteDuMonde');
    get().quitterLaScene(RAYONS);
    aller(16, 3);
    repondre('entrer');
    aller(13, 13);
    get().interagirAvecLEntite('anida-pflaster');
    repondre('doktor');
    repondre(reponse);
    expect(get().dialogue?.nodeId).toBe(noeud);
    repondre('suite');
    expect(offertes()).toEqual([...soins, 'fin']);
  });

  it('le soir, personne n’attelle ; au matin la voiture part, et la place retenue par Dame Isolde se paie au départ (l.184-186)', () => {
    jusquAKastor();
    aller(33, 8);
    for (const r of ['mutants', 'suite', 'suite']) repondre(r);
    auxSeptRayons();
    repondre('partir');
    get().fenetreFermer('carteDuMonde');
    get().quitterLaScene(RAYONS);
    aller(16, 3);
    repondre('entrer');
    aller(15, 25);
    get().jouerAction('sept-rayons-diligence-du-rochet', 'monter-a-bord');
    expect([get().refus?.raison, dialogue()]).toMatchObject([{ motif: 'accesReserve', texte: expect.stringContaining('demain matin') }, undefined]);
    const bourses = () => JSON.stringify(partyMoneyTotal(get)), avant = bourses();
    aller(11, 20);
    get().interagirAvecLEntite('dame-isolde-aux-sept-rayons');
    repondre('suivre');
    expect(bourses()).toBe(avant);
    repondre('fin');
    get().avancerLeTemps(24 * 60);
    draineCascade(banc.getState);
    aller(15, 25);
    get().jouerAction('sept-rayons-diligence-du-rochet', 'monter-a-bord');
    expect(dialogue()).toBe('edo-ch2-depart-des-quatre-saisons');
    expect(objectifs()).toContain('edo-ch2-sept-rayons');
    repondre('partir');
    expect([get().worldMapOpen, objectifs().includes('edo-ch2-sept-rayons')].map(Boolean)).toEqual([true, false]);
  });
});
