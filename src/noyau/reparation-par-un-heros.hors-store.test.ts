/**
 * La réparation d'une armure par un héros (#7468) : son Métier, ses outils, l'atelier de la plate, ses heures, son Test
 * étendu d'une heure par Test et son Activité ; la même voie pour une arme. LDB 62 l.135 ; LDB 63 l.66 ; ADE3 24 l.5-30 ;
 * CRB 031 l.17, l.21 ; CRB 021 l.688
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc, type Banc } from './banc.testkit';
import { avecLaPosition } from './compagnies';
import { etatInitialDuJeu, type Jeu } from './etat';
import { reglageDuChoixDeFenetre } from './choixDeFenetre';
import { gestesDeLObjet } from './gestesDeLObjet';
import { pratiquer, tirerSansEffet, activiteOuverte, issueDActivite, idDeLActivite } from './interlude.testkit';
import { emptyScene } from './monde/scene';
import { intentAllowedFor } from './netOwnership';
import { refusDeLIntention } from './intentionsDeSiege';
import { refusDeReparerParLeMetier } from './reparationFlow';
import type { WorldMap } from './worldMap';
import { createHero } from '../engine/character';
import { dayIndex, MINUTES_PER_DAY } from '../engine/clock';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { remettreEnEtat } from '../engine/repair';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { sourcesDAvantage } from '../engine/conditions';
import { peutTenter } from '../engine/skills';
import { poserLeDataset } from '../data/datasetDeTest.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { nomDe } from '../engine/nom';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type { Possession } from '../engine/possession';
import type { Combatant, ItemInstance } from '../engine/types';

const HEURE = 60;
const SOIR = 3 * MINUTES_PER_DAY + 10 * HEURE;
const catADE3 = catalogueDuBanc({ 'armures-ade3': true });

const objet = (id: string, plus: Partial<ItemInstance> = {}): ItemInstance => ({ ...garanti(itemFromTrappingById(id, idsDeTest), id, 'objet de test'), uid: id, ...plus });

/** Un héros au seul Métier `metier` (aucun sans lui), qui porte `items`. */
function heros(label: string, items: ItemInstance[], metier?: string): Combatant {
  const h = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label, seed: 1 });
  h.skills = [...h.skills.filter((s) => s.id !== 'metier'), ...(metier ? [{ id: 'metier', spec: metier, characteristic: 'dexterite' as const, advances: 20 }] : [])];
  h.items = items;
  return h;
}

const carte = (forgeron: boolean): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [{
    id: lieuDeTest('bourg'), label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'place' }, taille: 4,
    services: forgeron ? [{ id: etablissementDeTest('forge'), kind: { id: 'forgeron' }, label: 'La Forge' }] : [],
  }],
});

/** Un banc à Bourg, le `forgeron` y tenant ou non sa forge. */
function aBourg(party: Combatant[], { forgeron = false, gameTime = SOIR, catalogue = catalogueDuBanc() } = {}): Banc {
  const banc = ouvrirLeBanc({ graine: 7, catalogue, etat: { party } });
  banc.actions.lancerLaScene(emptyScene('place', 2, 2));
  banc.setState((s) => ({ gameTime, lastUpkeepDay: dayIndex(gameTime), worldMap: carte(forgeron), ...avecLaPosition(s, { lieu: lieuDeTest('bourg') }) }));
  return banc;
}

const usureDe = (s: Jeu, uid: string) => s.party.flatMap((h) => h.items ?? []).find((i) => i.uid === uid)?.usure;
const refusDit = (banc: Banc) => banc.getState().refus?.raison;
const reparees = (s: Jeu) => s.journal.flatMap((e) => (e.sorte === 'fait' && e.fait.genre === 'objet' && e.fait.issue === 'reparee' ? [e.fait.pa] : []));

describe('sans la règle des armures d’ADE3 : à ses heures, sans Test (LDB 63 l.66)', () => {
  const plastron = () => objet('plastron', { usure: { corps: 1 } });
  const outils = () => objet('outils-professionnels');

  it('la plate se refuse sans atelier, et s’ouvre à la forge du lieu', () => {
    const banc = aBourg([heros('Forgeron', [plastron(), outils()], 'forgeron')]);
    banc.actions.reparerParLeMetier('plastron');
    expect(refusDit(banc)).toEqual({ motif: 'accesReserve', texte: entreeDe('weaponGroups', 'plate', catalogueDuBanc())!.reparation!.refus!.texte });
    expect(usureDe(banc.getState(), 'plastron')).toEqual({ corps: 1 });

    const forge = aBourg([heros('Forgeron', [plastron(), outils()], 'forgeron')], { forgeron: true });
    forge.actions.reparerParLeMetier('plastron');
    expect(usureDe(forge.getState(), 'plastron')).toBeUndefined();
    expect(forge.getState().gameTime - SOIR, '1 PA de plate : trois heures').toBe(3 * HEURE);
    expect(reparees(forge.getState())).toEqual([1]);
  });

  it('un atelier que porte la compagnie ouvre la plate ; détruit, il ne compte plus', () => {
    const s = (atelier: Partial<ItemInstance>) => aBourg([heros('Forgeron', [plastron(), outils(), objet('atelier', atelier)], 'forgeron')]).getState();
    expect(refusDeReparerParLeMetier(s({}), 'plastron')).toBeNull();
    expect(refusDeReparerParLeMetier(s({ destroyed: true }), 'plastron')).toMatchObject({ motif: 'accesReserve' });
  });

  it('le tailleur outillé répare le cuir d’un compagnon, les outils portés par un autre', () => {
    const veste = objet('veste-de-cuir', { usure: { corps: 1, brasG: 1 } });
    const banc = aBourg([heros('Porteur', [veste, outils()]), heros('Tailleur', [], 'tailleur')]);
    banc.actions.reparerParLeMetier('veste-de-cuir');
    expect(usureDe(banc.getState(), 'veste-de-cuir')).toBeUndefined();
    expect(banc.getState().gameTime - SOIR, 'une heure par PA de cuir').toBe(2 * HEURE);
  });

  /** Le caparaçon de blaireau (cuir bouilli) abîmé, que porte le poney d'`ownerId`, près du groupe. */
  const monture = (ownerId: string): Possession => ({
    uid: 'poney', ownerId, nature: 'bete', ref: { id: 'poney' }, location: { kind: 'avec-son-proprietaire' },
    items: [objet('caparacon-pour-blaireau', { equipped: true, usure: { corps: 1 } })],
  } as unknown as Possession);

  it('le tailleur répare la barde que porte la monture d’un compagnon', () => {
    const [porteur, tailleur] = [heros('Porteur', []), heros('Tailleur', [outils()], 'tailleur')];
    const banc = aBourg([porteur, tailleur]);
    banc.setState({ possessions: [monture(porteur.id)] });
    banc.actions.reparerParLeMetier('caparacon-pour-blaireau');
    const [barde] = banc.getState().possessions[0].items;
    expect([refusDit(banc), barde.usure, barde.equipped]).toEqual([undefined, undefined, true]);
    expect(reparees(banc.getState())).toEqual([1]);
  });

  it('en coop, la réparation est au siège du propriétaire de l’objet, porté ou sur sa monture', () => {
    const [hote, invitee] = [heros('Hôte', [objet('plastron', { usure: { corps: 1 } })]), heros('Invitée', [objet('veste-de-cuir', { usure: { corps: 1 } })])];
    const banc = aBourg([hote, invitee]);
    banc.setState((s) => ({ possessions: [monture(invitee.id)], net: { ...s.net, mode: 'hote', mySeat: 0, ownership: { [hote.id]: 0, [invitee.id]: 2 }, slots: [0, 2, 0, 0], seatNames: { 0: 'Hôte', 2: 'Invitée' } } }));
    const sieges = (uid: string) => [0, 1, 2].filter((x) => intentAllowedFor(banc.getState(), x, 'reparerParLeMetier', [uid]));
    expect(['plastron', 'veste-de-cuir', 'caparacon-pour-blaireau'].map(sieges)).toEqual([[0], [2], [2]]);
    expect(refusDeLIntention(banc.getState(), { type: 'reparerParLeMetier', args: ['veste-de-cuir'] })).toEqual({ motif: 'jetFerme', fermeture: 'horsSiege' });
  });

  it('chaque manque se dit : le Métier, puis les outils ; hors d’un combat', () => {
    const veste = () => objet('veste-de-cuir', { usure: { corps: 1 } });
    const sansMetier = aBourg([heros('Forgeron', [veste(), outils()], 'forgeron')]).getState();
    expect(refusDeReparerParLeMetier(sansMetier, 'veste-de-cuir')).toEqual({ motif: 'nonTentable', qui: null, quoi: { skill: { id: 'metier', spec: 'tailleur' } } });
    const sansOutils = aBourg([heros('Tailleur', [veste()], 'tailleur')]).getState();
    expect(refusDeReparerParLeMetier(sansOutils, 'veste-de-cuir')).toMatchObject({ motif: 'accesReserve' });
    const pret = aBourg([heros('Tailleur', [veste(), outils()], 'tailleur')]).getState();
    expect(refusDeReparerParLeMetier(pret, 'veste-de-cuir')).toBeNull();
    expect(refusDeReparerParLeMetier({ ...pret, battle: { combatants: [] } as unknown as Jeu['battle'] }, 'veste-de-cuir')).toEqual({ motif: 'inventoryLocked' });
  });

  it('les heures passent par l’entretien du jour, minuit franchi', () => {
    const tard = 4 * MINUTES_PER_DAY - HEURE;
    const banc = aBourg([heros('Forgeron', [plastron(), outils()], 'forgeron')], { forgeron: true, gameTime: tard });
    banc.actions.reparerParLeMetier('plastron');
    expect(banc.getState().gameTime - tard).toBe(3 * HEURE);
    expect(banc.getState().lastUpkeepDay).toBe(dayIndex(tard) + 1);
  });

  it('le geste s’offre à toute armure abîmée, jamais à l’intacte ni à l’Armure du Chaos', () => {
    const chaos = { ...plastron(), uid: 'chaos', subType: 'armure-du-chaos' };
    const h = heros('Forgeron', [plastron(), objet('heaume'), chaos, outils()], 'forgeron');
    const s = aBourg([h], { forgeron: true }).getState();
    const offre = (uid: string) => gestesDeLObjet(s, h.id, uid)!.reparer;
    expect([offre('plastron'), offre('heaume'), offre('chaos')]).toEqual([{ geste: { verbe: 'reparerParLeMetier', args: ['plastron'] }, refus: null }, null, null]);
  });
});

const epee = (degats: number) => objet('epee', { damageTaken: degats });
const degatsDe = (banc: Banc) => banc.getState().party.flatMap((h) => h.items ?? []).find((i) => i.uid === 'epee')?.damageTaken;
/** Pose le Round courant à `dr` DR et le valide. */
function jouerLeRound(banc: Banc, dr: number): void {
  const p = banc.getState().pendingExtendedTest!;
  banc.setState({ pendingExtendedTest: { ...p, rounds: [...p.rounds.slice(0, -1), { ...p.rounds[p.rounds.length - 1], result: { target: 50, roll: 13, sl: drFixe(dr), success: verdictFixe(dr >= 0) } }] } });
  banc.actions.jetValider('testEtendu');
}

describe('une arme au cœur 4e : à ses heures, sans Test (LDB 62 l.135)', () => {
  const forgeron = (degats: number, plus: ItemInstance[] = [objet('outils-professionnels')]) => [heros('Forgeron', [epee(degats), ...plus], 'forgeron')];

  it('un point de Dégâts se répare sans atelier, en une heure', () => {
    const banc = aBourg(forgeron(1));
    banc.actions.reparerParLeMetier('epee');
    expect([refusDit(banc), degatsDe(banc), banc.getState().gameTime - SOIR]).toEqual([undefined, undefined, HEURE]);
    expect(reparees(banc.getState())).toEqual([1]);
  });

  it('au-delà d’un point, l’atelier ; sans outils ni Métier, rien ; l’arme improvisée ne se répare plus', () => {
    const textes = entreeDe('regles', 'reparer-une-arme-par-le-metier', catalogueDuBanc())!.reparation!;
    const refus = (party: Combatant[], forge = false) => refusDeReparerParLeMetier(aBourg(party, { forgeron: forge }).getState(), 'epee');
    expect(refus(forgeron(2))).toEqual({ motif: 'accesReserve', texte: textes.atelier!.refus!.texte });
    expect(refus(forgeron(2), true)).toBeNull();
    expect(refus(forgeron(2, []), true)).toEqual({ motif: 'accesReserve', texte: textes.refus!.texte });
    expect(refus([heros('Tailleur', [epee(1), objet('outils-professionnels')], 'tailleur')])).toMatchObject({ motif: 'nonTentable' });
    expect(refus(forgeron(4), true)).toMatchObject({ motif: 'irreparable' });
  });

  it('sous la règle des armures d’ADE3, l’arme garde ses heures sans Test', () => {
    const banc = aBourg(forgeron(2), { forgeron: true, catalogue: catADE3 });
    banc.actions.reparerParLeMetier('epee');
    expect([banc.getState().pendingExtendedTest, degatsDe(banc), banc.getState().gameTime - SOIR]).toEqual([null, undefined, 2 * HEURE]);
  });
});

describe('au cœur 5e : un Test étendu Accessible de Métier (Forgeron), 5 DR par point, une heure par Test (CRB 031 l.17, l.21)', () => {
  const a5e = (items: ItemInstance[], { metier = 'forgeron', forgeron = true } = {}) => aBourg([heros('Artisan', [...items, objet('outils-professionnels')], metier)], { forgeron, catalogue: catalogueDuJeu5e() });

  it('l’arme : arrêté à 6 DR sur 10, il en répare un point et compte ses heures', () => {
    const banc = a5e([epee(2)]);
    banc.actions.reparerParLeMetier('epee');
    expect(banc.getState().pendingExtendedTest).toMatchObject({ drCible: 10, drComptes: 2, skill: { id: 'metier', spec: 'forgeron' } });
    jouerLeRound(banc, 3);
    jouerLeRound(banc, 3);
    banc.actions.jetAnnuler('testEtendu');
    expect([degatsDe(banc), banc.getState().gameTime - SOIR]).toEqual([1, 2 * HEURE]);
    expect(reparees(banc.getState())).toEqual([1]);
  });

  it('l’atelier au-delà d’un point de Dégâts d’une arme, et pour la plate', () => {
    const refus = (item: ItemInstance, options = {}) => refusDeReparerParLeMetier(a5e([item], options).getState(), item.uid);
    const sansForge = { forgeron: false };
    const [plate, mailles] = ['plastron', 'cotte-de-mailles'].map((id) => objet(id, { usure: { corps: 1 } }));
    expect([epee(1), epee(2), mailles, plate].map((item) => refus(item, sansForge)?.motif ?? null)).toEqual([null, 'accesReserve', null, 'accesReserve']);
    expect([epee(2), plate].map((item) => refus(item))).toEqual([null, null]);
  });

  it('l’armure, de cuir comprise, au Métier (Forgeron) : 5 DR par PA', () => {
    const veste = () => objet('veste-de-cuir', { usure: { corps: 1, brasG: 1 } });
    expect(refusDeReparerParLeMetier(a5e([veste()], { metier: 'tailleur' }).getState(), 'veste-de-cuir')).toMatchObject({ motif: 'nonTentable' });
    const banc = a5e([veste()]);
    banc.actions.reparerParLeMetier('veste-de-cuir');
    expect(banc.getState().pendingExtendedTest).toMatchObject({ drCible: 10, drComptes: 2 });
    jouerLeRound(banc, 10);
    expect([banc.getState().pendingExtendedTest, usureDe(banc.getState(), 'veste-de-cuir'), banc.getState().gameTime - SOIR]).toEqual([null, undefined, HEURE]);
  });
});

describe('sous la règle des armures d’ADE3 : un Test étendu, une heure par Test (ADE3 24 l.17-24)', () => {
  /** Le forgeron à sa forge devant un plastron qui a perdu `pa` PA. */
  function etabli(pa: number): Banc {
    const banc = aBourg([heros('Forgeron', [objet('plastron', { usure: { corps: pa } }), objet('outils-professionnels')], 'forgeron')], { forgeron: true, catalogue: catADE3 });
    banc.actions.reparerParLeMetier('plastron');
    return banc;
  }
  /** Pose le Round courant à `dr` DR. */
  function jeter(banc: Banc, dr: number): void {
    const p = banc.getState().pendingExtendedTest!;
    const courant = p.rounds[p.rounds.length - 1];
    banc.setState({ pendingExtendedTest: { ...p, rounds: [...p.rounds.slice(0, -1), { ...courant, result: { target: 50, roll: 13, sl: drFixe(dr), success: verdictFixe(dr >= 0) } }] } });
  }
  const round = (banc: Banc, dr: number): void => { jeter(banc, dr); banc.actions.jetValider('testEtendu'); };

  it('1 PA de plate : 15 DR au Test Intermédiaire du Métier, rendu à l’achèvement', () => {
    const banc = etabli(1);
    expect(banc.getState().pendingExtendedTest).toMatchObject({ drCible: 15, skill: { id: 'metier', spec: 'forgeron' } });
    round(banc, 8);
    expect(banc.getState().gameTime, 'les heures se comptent à la clôture').toBe(SOIR);
    round(banc, 7);
    expect(banc.getState().pendingExtendedTest).toBeNull();
    expect(usureDe(banc.getState(), 'plastron')).toBeUndefined();
    expect(banc.getState().gameTime - SOIR).toBe(2 * HEURE);
  });

  it('arrêté à 20 DR sur 30, il rend 1 PA et compte ses heures', () => {
    const banc = etabli(2);
    expect(banc.getState().pendingExtendedTest).toMatchObject({ drCible: 30 });
    round(banc, 10);
    round(banc, 10);
    banc.actions.jetAnnuler('testEtendu');
    expect([banc.getState().pendingExtendedTest, banc.getState().pendingCascade]).toEqual([null, null]);
    expect(usureDe(banc.getState(), 'plastron')).toEqual({ corps: 1 });
    expect(banc.getState().gameTime - SOIR).toBe(2 * HEURE);
    expect(reparees(banc.getState())).toEqual([1]);
  });

  it('un Round jeté compte à l’arrêt ; arrêté avant tout jet, rien ne passe', () => {
    const rate = etabli(2);
    round(rate, 16);
    jeter(rate, -3);
    rate.actions.jetAnnuler('testEtendu');
    expect([usureDe(rate.getState(), 'plastron'), rate.getState().gameTime - SOIR]).toEqual([{ corps: 2 }, 2 * HEURE]);

    const renonce = etabli(2);
    renonce.actions.jetAnnuler('testEtendu');
    expect([renonce.getState().pendingExtendedTest, usureDe(renonce.getState(), 'plastron'), renonce.getState().gameTime]).toEqual([null, { corps: 2 }, SOIR]);
  });

  it('un Test étendu sans temps par Round garde son arrêt sans issue', () => {
    const banc = aBourg([heros('Voleur', [])]);
    const h = banc.getState().party[0];
    banc.getState().ouvrirLeTestEtendu({ actorId: h.id, label: 'Crocheter', skillLabel: 'Crochetage', characteristic: 'dexterite', target: 50, drCible: 5, flag: 'serrure' });
    round(banc, 2);
    const journal = banc.getState().journal.length;
    banc.actions.jetAnnuler('testEtendu');
    expect([banc.getState().pendingExtendedTest, banc.getState().gameTime, banc.getState().journal.length]).toEqual([null, SOIR, journal]);
  });
});

describe('l’Activité « Réparer une armure » (ADE3 24 l.26-30)', () => {
  it('s’offre au cœur 4e, jamais au 5e', () => {
    const offerte = (edition: '4e' | '5e') => {
      const h: Combatant = { ...heros('Artisan', [objet('plastron', { usure: { corps: 1 } })], 'forgeron'), ...(edition === '5e' ? { progression: edition } : {}) };
      const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue: edition === '5e' ? catalogueDuJeu5e() : catADE3, etat: { party: [h], worldMap: carte(true), ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('bourg') }) } });
      banc.actions.ouvrirLInterlude(1);
      tirerSansEffet(banc.getState);
      banc.actions.fenetreValider('interlude');
      const valeurs = reglageDuChoixDeFenetre(banc.getState(), 'interlude', 'activite', h.id).valeurs!.map((v) => v.valeur);
      expect(valeurs.length, 'témoin : l’interlude offre des Activités').toBeGreaterThan(1);
      return valeurs.includes(ACTIVITE);
    };
    expect([offerte('4e'), offerte('5e')]).toEqual([true, false]);
  });

  const ACTIVITE = 'reparer-une-armure';
  function interlude(items: ItemInstance[], metier: string | undefined, catalogue = catADE3) {
    const h = heros('Artisan', items, metier);
    const banc = ouvrirLeBanc({ graine: 7, desFixes: true, catalogue, etat: { party: [h], worldMap: carte(true), ...avecLaPosition(etatInitialDuJeu(), { lieu: lieuDeTest('bourg') }) } });
    banc.actions.ouvrirLInterlude(1);
    tirerSansEffet(banc.getState);
    banc.actions.fenetreValider('interlude');
    expect(banc.getState().interlude?.phase).toBe('activities');
    return { banc, h };
  }

  it('un Test Accessible du Métier de la pièce, 1 PA par DR, le plus abîmé d’abord', () => {
    const { banc, h } = interlude([objet('cotte-de-mailles', { usure: { corps: 2, brasG: 1, brasD: 1 } }), objet('outils-professionnels-forgeron')], 'forgeron');
    pratiquer(banc.getState, h.id, ACTIVITE, { itemUid: 'cotte-de-mailles' });
    expect(activiteOuverte(banc.getState())).toMatchObject({ teste: { skill: { id: 'metier', spec: 'forgeron' } }, difficulty: 'accessible' });
    banc.actions.jetLancer('cascade', idDeLActivite(banc.getState()));
    banc.setState((s) => issueDActivite(s, { roll: 12, success: verdictFixe(true), sl: drFixe(3) }));
    banc.actions.jetValider('cascade');
    expect(Object.values(usureDe(banc.getState(), 'cotte-de-mailles')!)).toEqual([1]);
    expect(reparees(banc.getState())).toEqual([3]);
  });

  it('se ferme sans la règle, sans armure abîmée et sans le Métier', () => {
    const refus = (items: ItemInstance[], metier?: string, cat = catADE3) => {
      const { banc, h } = interlude(items, metier, cat);
      pratiquer(banc.getState, h.id, ACTIVITE, { itemUid: 'veste-de-cuir' });
      expect(activiteOuverte(banc.getState())).toBeNull();
      return { refus: refusDit(banc), h };
    };
    const veste = () => objet('veste-de-cuir', { usure: { corps: 1 } });
    expect(refus([veste(), objet('outils-professionnels')], 'tailleur', catalogueDuBanc()).refus).toMatchObject({ motif: 'accesReserve' });
    const intacte = refus([objet('veste-de-cuir')], 'tailleur');
    expect(intacte.refus).toEqual({ motif: 'noArmourToRepair', qui: nomDe(intacte.h) });
    expect(refus([veste(), objet('outils-professionnels')]).refus).toMatchObject({ motif: 'nonTentable' });
    expect(refus([veste()], 'tailleur').refus).toMatchObject({ motif: 'accesReserve' });
  });
});

it('des PA se rendent un à un, à l’Emplacement alors le plus abîmé', () => {
  const it = objet('cotte-de-mailles', { usure: { corps: 1, brasG: 3 } });
  remettreEnEtat(it, catADE3, 2);
  expect(it.usure).toEqual({ corps: 1, brasG: 1 });
  remettreEnEtat(it, catADE3, 5);
  expect(it.usure).toBeUndefined();
});

describe('le Talent qui répare tout (CRB 021 l.688)', () => {
  const REPARE_TOUT = {
    id: idDeFixture('talent', 'talent-repare-tout-de-test'), type: 'talents', label: 'repare-tout', source: { book: 'core-rulebook-5e', page: 1 }, max: 1,
    test: { raw: 'repair', matches: [{ skill: { id: 'metier' }, contexte: 'reparation', siAugmentee: true, donne: 'avantage' }] },
    combat: { reparationPlusRapide: 2 },
    passive: [{ op: 'competenceDeBase', skill: { id: 'metier' }, contexte: 'reparation' }],
  };
  poserLeDataset('talents', (livre) => [...livre, REPARE_TOUT as unknown as (typeof livre)[number]]);
  const doue = (h: Combatant): Combatant => ({ ...h, talents: [{ talentId: REPARE_TOUT.id, times: 1 }] });
  const abime = () => [objet('veste-de-cuir', { usure: { corps: 1, brasG: 1 } }), objet('outils-professionnels')];
  const skill = { id: 'metier', spec: 'tailleur' } as const;

  it('tout Métier est de Base pour réparer, et pour cela seul', () => {
    const [sans, avec] = [heros('Sans', abime()), doue(heros('Avec', abime()))];
    expect([sans, avec].map((h) => peutTenter(h, { skill, contexte: 'reparation' }, catalogueDuBanc()))).toEqual([false, true]);
    expect(peutTenter(avec, { skill }, catalogueDuBanc())).toBe(false);
    expect(refusDeReparerParLeMetier(aBourg([sans]).getState(), 'veste-de-cuir')).toMatchObject({ motif: 'nonTentable' });
    expect(refusDeReparerParLeMetier(aBourg([avec]).getState(), 'veste-de-cuir')).toBeNull();
  });

  it('l’Avantage, avec une Augmentation du Métier et pour réparer seulement', () => {
    const avantages = (h: Combatant, contexte?: 'reparation') => sourcesDAvantage(h, { skill, ...(contexte ? { contexte } : {}) }, () => true, catalogueDuBanc()).length;
    const [novice, tailleur] = [doue(heros('Novice', [])), doue(heros('Tailleur', [], 'tailleur'))];
    expect([avantages(novice, 'reparation'), avantages(tailleur, 'reparation'), avantages(tailleur)]).toEqual([0, 1, 0]);
  });

  it('un Test étendu d’une heure par Test en prend la moitié', () => {
    const duree = (h: Combatant) => {
      const banc = aBourg([h], { catalogue: catalogueDuBanc({ 'armures-ade3': true }) });
      banc.actions.reparerParLeMetier('veste-de-cuir');
      const p = banc.getState().pendingExtendedTest!;
      banc.setState({ pendingExtendedTest: { ...p, rounds: [{ ...p.rounds[0], result: { target: 50, roll: 13, sl: drFixe(p.drCible), success: verdictFixe(true) } }] } });
      banc.actions.jetValider('testEtendu');
      expect(banc.getState().pendingExtendedTest).toBeNull();
      return banc.getState().gameTime - SOIR;
    };
    expect([duree(heros('Tailleur', abime(), 'tailleur')), duree(doue(heros('Doué', abime(), 'tailleur')))]).toEqual([HEURE, HEURE / 2]);
  });

  it('la moitié du temps, avec une Augmentation du Métier seulement', () => {
    const duree = (h: Combatant) => {
      const banc = aBourg([h]);
      banc.actions.reparerParLeMetier('veste-de-cuir');
      expect(usureDe(banc.getState(), 'veste-de-cuir')).toBeUndefined();
      return banc.getState().gameTime - SOIR;
    };
    expect([duree(heros('Tailleur', abime(), 'tailleur')), duree(doue(heros('Doué', abime(), 'tailleur'))), duree(doue(heros('Novice', abime())))]).toEqual([2 * HEURE, HEURE, 2 * HEURE]);
  });
});
