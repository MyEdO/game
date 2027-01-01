import { imposerAuSoin, lancerLeSoin, reglerLeSoin, soinTenu, validerLeSoin } from '../../noyau/soin.testkit';
import { expect, it, onTestFinished, vi } from 'vitest';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { avecSequelles, type SequelleNeuve } from '../../engine/trauma';
import type { ItemInstance } from '../../engine/types';
import { t } from '../../i18n';
import { ouvrirLeBanc, type Banc } from '../../noyau/banc.testkit';
import { draineCascade } from '../../noyau/cascade.testkit';
import { etapeCourante } from '../../noyau/cargaison.testkit';
import { applyEffects } from '../../noyau/effets/effets';
import { checkBattleOver } from '../../noyau/combat/finDeCombat';
import { poserLeCombat } from '../../noyau/combatOrParty.testkit';
import { appliquerLInstantane } from '../../noyau/coop';
import { type Jeu } from '../../noyau/etat';
import { appliquerLIntentionDUnSiege } from '../../noyau/intentionsDeSiege';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Ecrit } from '../../noyau/proprietaireDuJeu';
import { creerActionsDuReseau } from '../../noyau/reseau';
import { gesteDuVerbe, SANS_PISTE } from '../geste';
import { fenetreADessiner } from '../gestes';
import { parseMessage } from './protocol';
import { FakeSocket, portsDuTest, roomOuverte, stockageEnMap } from './relay.testkit';
import { creerLeSalon, type PortsDuSalon } from './salon';
import { composerLeJeu } from '../catalogue';
import type { RaisonDuRefus } from '../../engine/raisonsDuRefus';
import { humanizeRefus } from '../../noyau/codex/refus';
import { etatInitialDuJeu } from '../../noyau/etatInitial';

function salonDuBanc(socket: FakeSocket, abonner: PortsDuSalon['abonner'] = () => () => {}) {
  return creerLeSalon({
    ...portsDuTest(() => socket),
    relais: () => 'http://localhost:8787',
    fetch: roomOuverte,
    stockage: stockageEnMap().stockage,
    abonner,
  });
}

async function relierLesSalons(hote: Banc) {
  vi.useFakeTimers();
  let miroir: ReturnType<Banc['getState']> = {
    ...hote.getState(), ...etatInitialDuJeu(),
    fenetreChoisir: () => { throw new Error('L’invité applique localement le choix de fenêtre'); },
  };
  const getState = () => miroir;
  const setState = (ecrit: Ecrit) => {
    miroir = { ...miroir, ...(typeof ecrit === 'function' ? ecrit(miroir) : ecrit) };
  };
  setState(creerActionsDuReseau(getState, setState));
  const invite = { getState, setState };
  const wsHote = new FakeSocket('ws://localhost:8787');
  const wsInvite = new FakeSocket('ws://localhost:8787');
  const salonHote = salonDuBanc(wsHote, hote.subscribe);
  const salonInvite = salonDuBanc(wsInvite);
  onTestFinished(() => {
    salonInvite.quitter(invite.getState);
    salonHote.quitter(hote.getState);
    vi.useRealTimers();
  });
  const appliquer = vi.fn((action: string, args: unknown[], siege: number) => {
    let refus: RaisonDuRefus | undefined;
    appliquerLIntentionDUnSiege(hote.getState, siege, action, args, (raison) => { refus = raison; });
    return refus && humanizeRefus(refus);
  });
  const refusRecus: string[] = [];
  expect(await salonHote.heberger(hote.getState, appliquer, 'Hôte', () => {})).toBeNull();
  wsHote.open();
  const jonction = salonInvite.rejoindre(invite.getState,
    (donnees) => invite.setState(appliquerLInstantane(donnees, invite.getState()).etat),
    'ABC234', 'Invitée', () => {}, (texte) => { refusRecus.push(texte); });
  wsHote.onSend = (brut) => {
    if (JSON.parse(brut).to === 1) wsInvite.receive(brut);
  };
  wsInvite.onSend = (brut) => {
    wsHote.receive(JSON.stringify({ ...JSON.parse(brut), from: 1 }));
  };
  wsInvite.open();
  wsHote.receive(JSON.stringify({ evt: 'join', seat: 1, name: 'Invitée' }));
  wsInvite.receive(JSON.stringify({ evt: 'seated', seat: 1, token: 'INV' }));
  expect(await jonction).toBeNull();
  const destinatairesDesRefus = () => wsHote.sent.flatMap((brut) => {
    const { to, data } = JSON.parse(brut) as { to?: number; data?: string };
    return data !== undefined && parseMessage(data)?.kind === 'intent-refused' ? [to] : [];
  });
  return { invite, appliquer, refusRecus, destinatairesDesRefus };
}

function victoire() {
  const banc = ouvrirLeBanc({ desFixes: true });
  const { hero: premier, ally, enemy } = poserLeCombat(banc.setState, {
    onVictory: flowFromEffects([
      { type: 'giveTrapping', objet: { id: 'dague' }, identified: false },
      { type: 'giveTrapping', objet: { id: 'bouclier' }, identified: false },
    ]),
  });
  const hero: typeof premier = {
    ...premier,
    characteristics: { ...premier.characteristics, intelligence: 80 },
    skills: [{ id: 'evaluation', characteristic: 'intelligence', advances: 5 }],
  };
  const bataille = banc.getState().battle!;
  banc.setState({ party: [hero, ally], battle: { ...bataille, combatants: [hero, ally, { ...enemy, dead: true }] } });
  expect(checkBattleOver(banc.getState, banc.setState)).toBe(true);
  const lignes = banc.getState().pendingVictory!.gear!;
  expect(lignes.map((ligne) => ligne.effect!.objet?.id)).toEqual(['dague', 'bouclier']);
  expect(new Set(lignes.map((ligne) => ligne.uid)).size).toBe(2);
  return { banc, hero, ally, lignes };
}

function lignesOffertes(etat: Jeu, verbe: string, parametre: string): string[] {
  const geste = fenetreADessiner(etat)!.gestes.find((g) => g.cle === verbe)!;
  expect(geste.ouvert).toBe(true);
  const argument = geste.arguments.find((a) => a.nom === parametre)!;
  expect(argument.saisie).toBe('choix');
  return argument.valeurs!.map(({ valeur, refus }) => {
    expect(refus).toBeNull();
    if (typeof valeur !== 'string') throw new Error('Une ligne de butin doit être désignée par son identifiant');
    return valeur;
  });
}

function choisirLaLigne(banc: Pick<Banc, 'getState'>, uid: string, heroId: string) {
  const etat = banc.getState();
  const geste = gesteDuVerbe(etat, { type: 'fenetreChoisir', args: ['victoire', 'ligne', uid, heroId] }, SANS_PISTE);
  Reflect.apply(etat.fenetreChoisir, undefined, geste.args);
}

const attribution = (etat: Jeu) => lignesOffertes(etat, 'fenetreChoisir@victoire#ligne', 'valeur');
const inventaires = (banc: Pick<Banc, 'getState'>) => banc.getState().party.map((h) => (h.items ?? []).map((o) => o.trappingId));

it('en coop, l’invité destine une ligne de la victoire à son seul héros ; la ligne reste et son destinataire change', async () => {
  const { banc: hote, hero, ally, lignes } = victoire();
  const { invite, appliquer, refusRecus, destinatairesDesRefus } = await relierLesSalons(hote);
  hote.getState().affecterLeHerosAuSiege(ally.id, 1);
  await vi.advanceTimersToNextTimerAsync();
  expect(invite.getState().net).toMatchObject({ mode: 'invite', mySeat: 1, ownership: { [ally.id]: 1 } });
  const [premiere, seconde] = attribution(invite.getState());
  const repartis = hote.getState().pendingVictory!.destinataires;
  expect(Object.keys(repartis)).toEqual(expect.arrayContaining([premiere, seconde]));
  expect([premiere, seconde]).toEqual(lignes.map((ligne) => ligne.uid));

  choisirLaLigne(hote, premiere, hero.id);
  expect(hote.getState().pendingVictory?.destinataires).toEqual({ ...repartis, [premiere]: hero.id });

  Reflect.apply(invite.getState().fenetreChoisir, undefined, ['victoire', 'ligne', premiere, hero.id]);
  Reflect.apply(invite.getState().fenetreChoisir, undefined, ['victoire', 'ligne', 0, ally.id]);
  await vi.advanceTimersByTimeAsync(0);
  expect(refusRecus).toEqual([t('refus.jetFerme.horsSiege'), t('refus.jetFerme.horsSiege')]);
  expect(appliquer.mock.calls, 'le héros d’un autre siège : refusé par l’hôte').toEqual([['fenetreChoisir', ['victoire', 'ligne', premiere, hero.id], 1]]);
  expect(appliquer.mock.results.map((r) => r.value)).toEqual([expect.any(String)]);
  expect(hote.getState().pendingVictory?.destinataires).toEqual({ ...repartis, [premiere]: hero.id });

  choisirLaLigne(invite, premiere, ally.id);
  await vi.advanceTimersByTimeAsync(0);
  expect(appliquer.mock.calls.slice(1)).toEqual([['fenetreChoisir', ['victoire', 'ligne', premiere, ally.id], 1]]);
  expect(appliquer.mock.results[1].value).toBeUndefined();
  expect(hote.getState().pendingVictory?.destinataires).toEqual({ ...repartis, [premiere]: ally.id });
  expect(hote.getState().pendingVictory?.gear?.map((ligne) => ligne.uid)).toEqual([premiere, seconde]);
  expect(inventaires(hote)).toEqual([[], []]);
  expect(destinatairesDesRefus()).toEqual([1, 1]);
  expect(hote.getState().refus).toBeNull();

  await vi.advanceTimersToNextTimerAsync();
  expect(invite.getState().pendingVictory?.destinataires).toEqual({ ...repartis, [premiere]: ally.id });
});

it('l’évaluation de victoire offre la ligne destinée comme les autres ; la fermeture livre chacune, son identification gardée', () => {
  const { banc, hero, ally, lignes } = victoire();
  choisirLaLigne(banc, lignes[0].uid, ally.id);
  const etat = banc.getState();
  const options = lignesOffertes(etat, 'evaluerLObjet', 'aEvaluer');
  expect(options).toEqual(lignes.map((ligne) => ligne.uid));
  const geste = gesteDuVerbe(etat, { type: 'evaluerLObjet', args: [lignes[1].uid] }, SANS_PISTE);
  Reflect.apply(etat.evaluerLObjet, undefined, geste.args);
  const etape = etapeCourante(banc.getState);
  expect(etape).toMatchObject({ kind: 'marchand-evaluation', meta: { aEvaluer: lignes[1].uid } });

  banc.getState().jetLancer('cascade', etape.id);
  banc.getState().jetImposerLeResultat('cascade', 1, etape.id);
  expect(etapeCourante(banc.getState).result).toMatchObject({ roll: 1, success: true });
  banc.getState().jetValider('cascade');
  expect(banc.getState().pendingVictory!.gear!.map((ligne) => [ligne.uid, ligne.effect!.identified])).toEqual([[lignes[0].uid, false], [lignes[1].uid, undefined]]);

  banc.getState().fenetreFermer('victoire');
  const objets = (id: string) => banc.getState().party.find((h) => h.id === id)!.items!.map((o) => [o.trappingId, o.identified]);
  expect([objets(hero.id), objets(ally.id)]).toEqual([[['bouclier', undefined]], [['dague', false]]]);
});

it('en coop, l’objet au sol ramassé en plein combat va au combattant dont c’est le tour ; le siège de l’autre est refusé (MyEdO/game#5215)', async () => {
  const hote = ouvrirLeBanc({ desFixes: true });
  const { hero, ally } = poserLeCombat(hote.setState);
  const lot = (uid: string): ItemInstance => ({ ...itemFromTrappingById('dague', idsDeTest)!, uid });
  const sol = (id: string) => ({ id, kind: 'prop' as const, decor: { id: 'bourse' }, pos: { x: 6, y: 5 } });
  hote.setState((s) => ({
    scene: { ...s.scene!, entities: [...s.scene!.entities, sol('sol-1'), sol('sol-2')] },
    objetsAuSol: { 'sol-1': [lot('dague-1')], 'sol-2': [lot('dague-2')] },
  }));
  const { invite, refusRecus } = await relierLesSalons(hote);
  hote.getState().affecterLeHerosAuSiege(ally.id, 1);
  await vi.advanceTimersToNextTimerAsync();
  const portes = () => [hero.id, ally.id].map((id) => hote.getState().battle!.combatants.find((c) => c.id === id)!.items?.map((i) => i.uid) ?? []);
  const auSol = () => Object.keys(hote.getState().objetsAuSol);

  invite.getState().ramasserLObjet('sol-1', 'dague-1');
  invite.getState().ramasserLObjet('sol-1', 'dague-1', ally.id);
  await vi.advanceTimersByTimeAsync(0);
  expect([portes(), auSol(), refusRecus.length], 'au tour du héros de l’hôte').toEqual([[[], []], ['sol-1', 'sol-2'], 2]);
  hote.getState().ramasserLObjet('sol-1', 'dague-1');
  expect([portes(), auSol()]).toEqual([[['dague-1'], []], ['sol-2']]);

  hote.setState((s) => ({ battle: { ...s.battle!, turn: 1, acted: false } }));
  await vi.advanceTimersToNextTimerAsync();
  hote.getState().ramasserLObjet('sol-2', 'dague-2');
  hote.getState().ramasserLObjet('sol-2', 'dague-2', hero.id);
  expect([portes(), auSol()], 'au tour du héros de l’invitée').toEqual([[['dague-1'], []], ['sol-2']]);
  invite.getState().ramasserLObjet('sol-2', 'dague-2');
  await vi.advanceTimersByTimeAsync(0);
  expect([portes(), auSol(), refusRecus.length]).toEqual([[['dague-1'], ['dague-2']], [], 2]);
});

function patient(id: string, localisations: [SequelleNeuve['location'], SequelleNeuve['location']]) {
  const traumas = avecSequelles([], localisations.map((location, index) => ({
    label: `Plaie ${id}${index + 1}`,
    location,
    needsSurgery: true,
  })));
  return { ...combattantDeTest({ id, camp: 'groupe', label: id }), traumas };
}

function laSecondePlaie(etat: Jeu, premierePlaie: string, secondePlaie: string) {
  const choix = fenetreADessiner(etat)!.gestes.find((g) => g.cle === 'fenetreChoisir@infirmerie#plaie')!;
  expect(choix.ouvert).toBe(true);
  const [premiere, seconde] = choix.arguments.find((a) => a.nom === 'valeur')!.valeurs!;
  expect(premiere.libelle).toContain(premierePlaie);
  expect(seconde.libelle).toContain(secondePlaie);
  const geste = gesteDuVerbe(etat, { type: choix.verbe, args: ['infirmerie', 'plaie', seconde.valeur] }, SANS_PISTE);
  return geste.args;
}

function soignant() {
  return combattantDeTest({
    id: 'soignant', label: 'Soignant', camp: 'groupe',
    characteristics: { intelligence: 95 },
    skills: [{ id: 'guerison', advances: 30, characteristic: 'intelligence' }],
    talents: [{ talentId: 'chirurgie', times: 1 }],
  });
}

const traumasDuPatient = (etat: Jeu, id: string) => etat.party.find((h) => h.id === id)!.traumas!;

it('en coop, le choix d’une plaie reste attaché au patient affiché', async () => {
  const a = patient('A', ['jambeG', 'brasD']);
  const b = patient('B', ['brasG', 'tete']);
  expect(a.traumas[1].uid).toBe(b.traumas[1].uid);
  const hote = ouvrirLeBanc({ etat: { party: [soignant(), a, b] } });
  const { invite, appliquer, refusRecus, destinatairesDesRefus } = await relierLesSalons(hote);
  hote.getState().ouvrirLeMedecin(a.id);
  await vi.advanceTimersToNextTimerAsync();
  expect(soinTenu(invite.getState())?.targetId).toBe(a.id);
  const choixPourA = laSecondePlaie(invite.getState(), 'Plaie A1', 'Plaie A2');

  hote.getState().fenetreChoisir('infirmerie', 'patient', b.id);
  const [bras, tete] = traumasDuPatient(hote.getState(), b.id);
  expect(soinTenu(hote.getState())).toMatchObject({ targetId: b.id, plaie: bras.uid });
  expect(soinTenu(invite.getState())?.targetId).toBe(a.id);
  Reflect.apply(invite.getState().fenetreChoisir, undefined, choixPourA);
  await vi.advanceTimersByTimeAsync(0);
  expect(soinTenu(hote.getState())).toMatchObject({ targetId: b.id, plaie: bras.uid });
  expect(appliquer).not.toHaveBeenCalled();
  expect(refusRecus).toEqual([t('refus.jetFerme.horsSiege')]);
  expect(hote.getState().refus).toBeNull();
  expect(destinatairesDesRefus()).toEqual([1]);

  await vi.advanceTimersToNextTimerAsync();
  expect(soinTenu(invite.getState())?.targetId).toBe(b.id);
  const choixPourB = laSecondePlaie(invite.getState(), 'Plaie B1', 'Plaie B2');
  Reflect.apply(invite.getState().fenetreChoisir, undefined, choixPourB);
  await vi.advanceTimersByTimeAsync(0);
  expect(appliquer.mock.calls).toEqual([['fenetreChoisir', choixPourB, 1]]);
  expect(soinTenu(hote.getState())).toMatchObject({ targetId: b.id, plaie: tete.uid });
  expect(refusRecus).toEqual([t('refus.jetFerme.horsSiege')]);
});

it('en coop, la plaie qui remplace une plaie opérée ne reçoit pas le geste périmé', async () => {
  const a = patient('A', ['jambeG', 'brasD']);
  const hote = ouvrirLeBanc({
    desFixes: true, catalogue: composerLeJeu({ regles: { 'chirurgie-dr-cible': 5 } }),
    etat: { party: [soignant(), a] },
  });
  const { invite, appliquer, refusRecus, destinatairesDesRefus } = await relierLesSalons(hote);
  hote.getState().ouvrirLeMedecin(a.id);
  await vi.advanceTimersToNextTimerAsync();
  const anciennePlaie = laSecondePlaie(invite.getState(), 'Plaie A1', 'Plaie A2');

  const operation = laSecondePlaie(hote.getState(), 'Plaie A1', 'Plaie A2');
  Reflect.apply(hote.getState().fenetreChoisir, undefined, operation);
  lancerLeSoin(hote);
  imposerAuSoin(hote, 1);
  expect(soinTenu(hote.getState())).toMatchObject({ roll: 1, success: true });
  validerLeSoin(hote);
  draineCascade(hote.getState);
  expect(traumasDuPatient(hote.getState(), a.id).map((p) => p.location)).toEqual(['jambeG']);

  applyEffects(hote.getState, hote.setState, [
    { type: 'inflictTrauma', trauma: { id: 'fracture-tete-majeure' }, localisation: 'tete', heroId: a.id },
  ]);
  draineCascade(hote.getState);
  reglerLeSoin(hote, 'acte', 'chirurgie');
  const [jambe, tete] = traumasDuPatient(hote.getState(), a.id);
  expect([jambe.location, tete.location]).toEqual(['jambeG', 'tete']);
  expect(soinTenu(hote.getState())).toMatchObject({ targetId: a.id, plaie: jambe.uid });

  Reflect.apply(invite.getState().fenetreChoisir, undefined, anciennePlaie);
  await vi.advanceTimersByTimeAsync(0);
  expect(soinTenu(hote.getState())).toMatchObject({ targetId: a.id, plaie: jambe.uid });
  expect(appliquer).not.toHaveBeenCalled();
  expect(refusRecus).toEqual([t('refus.jetFerme.horsSiege')]);
  expect(destinatairesDesRefus()).toEqual([1]);

  await vi.advanceTimersToNextTimerAsync();
  const nouvellePlaie = laSecondePlaie(invite.getState(), jambe.label, tete.label);
  Reflect.apply(invite.getState().fenetreChoisir, undefined, nouvellePlaie);
  await vi.advanceTimersByTimeAsync(0);
  expect(appliquer.mock.calls).toEqual([['fenetreChoisir', nouvellePlaie, 1]]);
  expect(soinTenu(hote.getState())).toMatchObject({ targetId: a.id, plaie: tete.uid });
});
