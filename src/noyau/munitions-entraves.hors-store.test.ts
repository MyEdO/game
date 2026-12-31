import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { beforeEach, describe, expect, it, onTestFinished } from 'vitest';
import { findTrappingById, type TrappingData } from '../data';
import { setDataset } from '../data/overrides';
import { combattantDeTest, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { compatibleAmmo, loadedAmmo, loadWeapon } from '../engine/items/munitions';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { loadRegister, weaponLoaded } from '../engine/weaponLoad';
import { objetDeCampagne } from '../scenes/fixtures/objetDeCampagne.testkit';
import { testScene } from '../scenes/scene.testkit';
import { applyEffects } from './effets/effets';
import { emptyNarratif } from './monde/campaignNarratif';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { appliquerLInstantane, instantaneDeLaCoop } from './coop';
import { parseProject } from './documentDeProjet';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { firedAttackBlock } from './combat/environnement';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import type { BattleState } from './etatDeBataille';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { emptyScene } from './monde/sceneNeuve';

const LIEN = 'lien-de-banc';
const PROPULSEUR = 'propulseur-de-banc';
const CARREAU = 'carreau-de-banc';
const PLOMB = 'plomb-de-banc';
const MECANISME = 'mecanisme-de-banc';
const LABEL_CARREAU = 'Carreau de banc';

function objetDeBanc(id: string, label: string, categorie: TrappingData['categorie'], groupe: string): TrappingData {
  return {
    id, label, categorie, subType: { id: groupe }, enc: 0, availability: null,
    range: 10, damage: { plusBF: false, flat: 4 }, qualities: [], price: null,
    source: { book: 'livre-de-base', page: 1 },
  };
}

beforeEach(() => {
  const original = [...collectionDuCatalogue('trappings', catalogueDuProcessus())];
  onTestFinished(() => setDataset('trappings', original));
  setDataset('trappings', [
    ...original,
    objetDeBanc(LIEN, 'Lien de banc', 'distance', 'entraves'),
    {
      ...objetDeBanc(PROPULSEUR, 'Propulseur de banc', 'distance', 'entraves'),
      qualities: [{ id: 'recharge', value: 2 }],
      munitions: [CARREAU],
    },
    objetDeBanc(MECANISME, 'Mécanisme de banc', 'distance', 'arbalete'),
    { ...objetDeBanc(CARREAU, LABEL_CARREAU, 'ammunition', 'arbalete'), packSize: 2 },
    { ...objetDeBanc(PLOMB, 'Plomb de banc', 'ammunition', 'entraves'), packSize: 2 },
  ]);
});

function ouvrirLeCombat(armeId: string, munitionId?: string, { ancienneSauvegarde = false } = {}) {
  const objet = itemFromTrappingById(armeId, idsDeTest)!;
  if (ancienneSauvegarde) delete objet.defaultAmmo;
  const munition = munitionId ? itemFromTrappingById(munitionId, idsDeTest)! : undefined;
  const heros = combattantDeTest({
    id: 'tireur', camp: 'groupe', pos: { x: 2, y: 2 },
    characteristics: { 'capacite-de-tir': 60, force: 40 },
    skills: [{ id: 'projectiles', spec: 'entraves', characteristic: 'capacite-de-tir', advances: 0 }],
    items: munition ? [objet, munition] : [objet],
    loadouts: [{ id: 'tir', main: objet.uid }], activeLoadoutId: 'tir',
  });
  recomputeLoadout(heros);
  const arme = heros.weapons.find((w) => w.uid === objet.uid)!;
  loadWeapon(findTrappingById, heros, arme);
  const cible = combattantDeTest({ id: 'cible', camp: 'ennemis', pos: { x: 5, y: 2 } });
  const battle: BattleState = {
    combatants: [heros, cible], order: [heros.id, cible.id], turn: 0, round: 1,
    action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  };
  const banc = ouvrirLeBanc({
    graine: 2,
    etat: { battle, mode: 'battle', party: [heros], scene: { ...emptyScene('essai-entraves'), metresPerTile: 1 } },
  });
  const tireur = () => banc.getState().battle!.combatants.find((c) => c.id === heros.id)!;
  const cliquerLaCible = () => cliquerSurLeCombattant(banc.getState, cible.id, { confirm: true });
  const resoudreLAttaque = () => {
    expect(attaqueEnCours(banc.getState())).toMatchObject({ attackerId: heros.id, targetId: cible.id });
    lancerLAttaque(banc.getState());
    banc.actions.jetValider('cascade');
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(banc.getState().battle!.acted).toBe(true);
  };
  return { banc, arme, cible, tireur, munition, cliquerLaCible, resoudreLAttaque };
}

describe('Entraves sans projectile (LDB 62 l.74-76, l.101 ; ADE II 12 l.85 ; ZI 13 l.51)', () => {
  it('attaque sans munition', () => {
    const { cliquerLaCible, resoudreLAttaque } = ouvrirLeCombat(LIEN);
    cliquerLaCible();
    resoudreLAttaque();
  });

  it('attaque sans charger ni consommer le projectile du même groupe en inventaire', () => {
    const { arme, tireur, munition, cliquerLaCible, resoudreLAttaque } = ouvrirLeCombat(LIEN, PLOMB);
    const quantite = munition!.qty;
    expect(compatibleAmmo(findTrappingById, tireur(), arme)).toEqual([]);
    expect(loadedAmmo(findTrappingById, tireur(), arme)).toBeUndefined();
    cliquerLaCible();
    resoudreLAttaque();
    expect(tireur().items!.find((i) => i.uid === munition!.uid)?.qty).toBe(quantite);
  });
});

describe('Arme qui nomme un projectile (ADE II 12 l.41-42, l.75)', () => {
  it('PNJ allié dont la fiche ne note aucune munition : il tire (LDB 85 l.9 ; MyEdO/game#7417)', () => {
    const { banc, arme, cible, tireur } = ouvrirLeCombat(PROPULSEUR, undefined, { ancienneSauvegarde: false });
    tireur().porteurDeFiche = FICHE_DE_TEST;
    expect(firedAttackBlock(banc.getState, tireur(), cible, arme.uid)).toBeNull();
  });

  it('PNJ dont la fiche note la munition : il l’épuise, puis se voit refuser le tir (#5052)', () => {
    const { banc, arme, cible, tireur, munition, cliquerLaCible, resoudreLAttaque } = ouvrirLeCombat(PROPULSEUR, CARREAU);
    tireur().porteurDeFiche = { statblock: { ...FICHE_DE_TEST.statblock!, trappings: [{ id: CARREAU }] as never } };
    munition!.qty = 1;
    cliquerLaCible();
    resoudreLAttaque();
    expect(tireur().items!.some((i) => i.uid === munition!.uid), 'la dernière est partie').toBe(false);
    loadWeapon(findTrappingById, tireur(), tireur().weapons.find((w) => w.uid === arme.uid)!);
    expect(firedAttackBlock(banc.getState, tireur(), cible, arme.uid)).toEqual({ motif: 'sansMunition', arme: arme.label, munition: LABEL_CARREAU });
  });

  it.each([
    { stock: 'vide', munitionId: undefined, ancienneSauvegarde: false },
    { stock: 'du même groupe mais incompatible', munitionId: PLOMB, ancienneSauvegarde: false },
    { stock: 'vide dans une sauvegarde antérieure', munitionId: undefined, ancienneSauvegarde: true },
  ])('refuse le tir si le stock est $stock', ({ munitionId, ancienneSauvegarde }) => {
    const { banc, arme, cible, tireur, cliquerLaCible } = ouvrirLeCombat(PROPULSEUR, munitionId, { ancienneSauvegarde });
    expect(weaponLoaded(tireur(), arme)).toBe(true);
    expect(firedAttackBlock(banc.getState, tireur(), cible, arme.uid)).toEqual({ motif: 'sansMunition', arme: arme.label, munition: LABEL_CARREAU });
    cliquerLaCible();
    expect(attaqueEnCours(banc.getState())).toBeNull();
    expect(banc.getState().battle!.acted).toBe(false);
  });

  it('charge le projectile nommé et en consomme un au tir', () => {
    const { arme, tireur, munition, cliquerLaCible, resoudreLAttaque } = ouvrirLeCombat(PROPULSEUR, CARREAU);
    const quantite = munition!.qty!;
    expect(loadedAmmo(findTrappingById, tireur(), arme)?.uid).toBe(munition!.uid);
    cliquerLaCible();
    resoudreLAttaque();
    expect(tireur().items!.find((i) => i.uid === munition!.uid)?.qty).toBe(quantite - 1);
    expect(weaponLoaded(tireur(), arme)).toBe(false);
  });

  it('une arme de la famille du projectile ne charge pas un projectile réservé ailleurs', () => {
    const { arme, tireur } = ouvrirLeCombat(MECANISME, CARREAU);
    expect(compatibleAmmo(findTrappingById, tireur(), arme)).toEqual([]);
  });
});

describe('Arme de campagne qui nomme son projectile (#2967 ; #4360)', () => {
  function ouvrirArbaleteDeCampagne() {
    const arbalete = objetDeCampagne({
      ...findTrappingById('arbalete')!,
      id: 'arbalete-de-la-campagne',
      label: 'Arbalète de la campagne',
      munitions: [CARREAU],
    }, catalogueDuBanc());
    const scene = testScene();
    const projet = parseProject({
      type: 'projet', id: 'munitions-du-projet', label: 'Munitions du projet', versionContenu: 1, maison: 'Objet du test',
      scenes: [scene], narratif: { ...emptyNarratif(), objets: [arbalete] },
    });
    const banc = ouvrirLeBanc({ graine: 2 });
    const hero = combattantDeTest({
      id: 'tireur', camp: 'groupe', characteristics: { 'capacite-de-tir': 60, force: 40, initiative: 90 },
    });
    banc.setState({ party: [hero] });
    banc.actions.chargerLeProjet({ scenes: projet.scenes, entryId: scene.id, narratif: projet.narratif, projet });
    const donner = (...ids: string[]) => applyEffects(banc.getState, banc.setState, ids.map((trappingId) => ({
      type: 'giveTrapping' as const, objet: { id: trappingId }, heroId: hero.id,
    })));
    donner(arbalete.id, 'carreau');
    const inst = banc.getState().party[0].items!.find((objet) => objet.trappingId === arbalete.id)!;
    const heros = banc.getState().party[0];
    heros.loadouts = [{ id: 'tir', main: inst.uid }];
    heros.activeLoadoutId = 'tir';
    recomputeLoadout(heros);
    banc.actions.lancerLeCombat('enc-mutants', undefined, { noSurprise: true });
    banc.actions.fenetreValider('debutDuRound');

    const combat = () => banc.getState().battle!;
    const tireur = () => combat().combatants.find((c) => c.id === hero.id)!;
    const cible = () => combat().combatants.find((c) => c.id !== hero.id)!;
    const arme = () => tireur().weapons.find((w) => w.uid === inst.uid)!;
    const munitionsNommees = () => tireur().items!.filter((objet) => objet.trappingId === CARREAU);
    const generique = () => tireur().items!.find((objet) => objet.trappingId === 'carreau')!;
    expect(combat().order[combat().turn]).toBe(hero.id);
    expect(arme().label).toBe(arbalete.label);
    const tirer = () => {
      cliquerSurLeCombattant(banc.getState, cible().id, { confirm: true });
      expect(attaqueEnCours(banc.getState())?.attackerId).toBe(hero.id);
      lancerLAttaque(banc.getState());
      banc.actions.jetValider('cascade');
    };
    const recharger = () => {
      banc.actions.rechargerLArme(arme().uid);
      expect(etapeDuGenre(banc.getState, 'recharge')?.meta?.arme).toBe(arme().uid);
      avanceEtapeCascade(banc.getState, () => 14);
    };
    return { banc, combat, tireur, cible, arme, munitionsNommees, generique, donner, tirer, recharger };
  }

  it('refuse le projectile générique, puis tire le projectile nommé chargé', () => {
    const { banc, combat, tireur, cible, arme, munitionsNommees, generique, donner, tirer, recharger } = ouvrirArbaleteDeCampagne();
    expect(firedAttackBlock(banc.getState, tireur(), cible(), arme().uid)).toEqual({ motif: 'sansMunition', arme: arme().label, munition: LABEL_CARREAU });

    donner(CARREAU, CARREAU);
    const [reserve, projectile] = munitionsNommees();
    const quantiteReserve = reserve.qty;
    const quantiteNommee = projectile.qty!;
    banc.actions.approvisionnerLArme(projectile.uid, arme().uid);
    recharger();
    expect(loadRegister(tireur(), arme()).loadedAmmoUid).toBe(projectile.uid);

    banc.setState({ battle: { ...combat(), acted: false } });
    loadRegister(tireur(), arme()).ammoUid = reserve.uid;
    const quantiteGenerique = generique().qty;
    tirer();
    expect(munitionsNommees().find((objet) => objet.uid === projectile.uid)?.qty).toBe(quantiteNommee - 1);
    expect(munitionsNommees().find((objet) => objet.uid === reserve.uid)?.qty).toBe(quantiteReserve);
    expect(generique().qty).toBe(quantiteGenerique);
  });

  it('tire la munition déjà capturée à la reprise puis recharge avec la réserve compatible', () => {
    const { banc, combat, tireur, arme, munitionsNommees, generique, donner, tirer, recharger } = ouvrirArbaleteDeCampagne();
    const capture = generique();
    const quantiteCapture = capture.qty!;
    loadWeapon(findTrappingById, tireur(), arme());
    expect(loadRegister(tireur(), arme()).loadedAmmoUid).toBe(capture.uid);
    donner(CARREAU);
    const [reserve] = munitionsNommees();
    const quantiteReserve = reserve.qty;

    const etat = banc.getState();
    const reprise = appliquerLInstantane(JSON.parse(JSON.stringify(instantaneDeLaCoop(etat))), etat).etat;
    banc.setState({ ...reprise, net: etat.net });
    const resoudre = objetDuNarratif(banc.getState().campaignNarratif);
    expect(compatibleAmmo(resoudre, tireur(), arme()).map((munition) => munition.uid)).toEqual([reserve.uid]);
    expect(loadRegister(tireur(), arme()).loadedAmmoUid).toBe(capture.uid);
    tirer();
    expect(generique().qty).toBe(quantiteCapture - 1);
    expect(munitionsNommees()[0].qty).toBe(quantiteReserve);

    banc.setState({ battle: { ...combat(), acted: false } });
    recharger();
    expect(loadRegister(tireur(), arme()).loadedAmmoUid).toBe(reserve.uid);
  });
});
