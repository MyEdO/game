/**
 * Le Test de rechargement vise la Recharge de l'arme fusionnée avec la munition qu'on charge (`weaponWithAmmo`) : une
 * arme de banc à Recharge 2, chargée d'une munition qui majore la Recharge de 2, vise 4 DR. LDB 62 l.333 ; AA 62 l.65 ;
 * #4417
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { describe, it, expect, beforeEach, onTestFinished } from 'vitest';
import type { TrappingData } from '../data';
import { setDataset } from '../data/overrides';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { unitesDeLObjet } from '../engine/items/inventaire';
import { etapeDuGenre } from './cargaison.testkit';
import type { BattleState } from './etatDeBataille';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { reservesDuPorteur } from '../hote/enTeteDeLaFiche';
import { armesDuCombattant } from './equipementDessine';
import { iconeDeLObjet } from './ficheDuPorteur';
import { catalogueDu } from '../engine/catalogueDu';
import { t } from '../i18n';
import { chebyshev } from '../engine/grid';
import { actionGate } from './actionRegistry';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { emptyScene } from './monde/sceneNeuve';

const ARME = 'arme-de-banc';
const BALLE = 'balle-de-banc';
const CROCHET = 'crochet-de-banc';

/** Un objet de banc à distance `id`, de la catégorie `categorie`, sans Qualité. */
const objetDeBanc = (id: string, label: string, categorie: TrappingData['categorie']): TrappingData => ({
  id, label, categorie, subType: { id: 'poudre-noire' }, enc: 0, availability: null,
  range: 30, damage: { plusBF: false, flat: 2 }, qualities: [], price: null,
  source: { book: 'livre-de-base', page: 1 },
});

let banc: Banc;
beforeEach(() => {
  const original = [...collectionDuCatalogue('trappings', catalogueDuProcessus())];
  onTestFinished(() => setDataset('trappings', original));
  setDataset('trappings', [
    ...original,
    { ...objetDeBanc(ARME, 'Arme de banc', 'distance'), qualities: [{ id: 'recharge', value: 2 }], munitions: [BALLE, CROCHET] },
    { ...objetDeBanc(BALLE, 'Balle de banc', 'ammunition'), packSize: 12 },
    { ...objetDeBanc(CROCHET, 'Crochet de banc', 'ammunition'), qualities: [{ id: 'recharge', majoration: 2 }] },
  ]);
  banc = ouvrirLeBanc();
});

/** Un héros à l'arme de banc déchargée, avec une balle et un crochet de banc, seul actif du combat. */
function tireur() {
  const arme = itemFromTrappingById(ARME, idsDeTest)!;
  const balle = itemFromTrappingById(BALLE, idsDeTest)!;
  const crochet = itemFromTrappingById(CROCHET, idsDeTest)!;
  const H = combattantDeTest({ id: 'heros-1', label: 'Tireur', camp: 'groupe', pos: { x: 0, y: 0 }, skills: [{ id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 0 }], items: [arme, balle, crochet], loadouts: [{ id: 'm', main: arme.uid }] as never, activeLoadoutId: 'm' });
  recomputeLoadout(H);
  const E = combattantDeTest({ id: 'ennemi-1', label: 'Cible', camp: 'ennemis', pos: { x: 4, y: 0 } });
  const battle = {
    combatants: [H, E], order: [H.id, E.id], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8) });
  return { arme: arme.uid, balle: balle.uid, crochet: crochet.uid };
}

describe('Test de rechargement : Recharge de l’arme fusionnée avec la munition chargée (#4417)', () => {
  it.each([
    ['crochet', 4], // AA 62 l.65
    ['balle', 2],
  ] as const)('arme de banc + %s : le Test vise %d DR', (munition, attendu) => {
    const uids = tireur();
    banc.getState().approvisionnerLArme(uids[munition], uids.arme);
    banc.getState().rechargerLArme(uids.arme);
    expect(etapeDuGenre(banc.getState, 'recharge')).toMatchObject({ extendedDrTarget: attendu, meta: { arme: uids.arme } });
  });
});

describe('Recharge sans munition : rien à encocher (LDB 62 l.99, l.333 ; #5042)', () => {
  const viderLeCarquois = () => {
    const uids = tireur();
    const H = banc.getState().battle!.combatants[0];
    poserLInventaire(H, H.items!.filter((i) => i.uid === uids.arme));
    return { uids, H };
  };

  it('le joueur : l’offre dit la munition qui manque et le verbe n’ouvre aucun Test', () => {
    const { uids, H } = viderLeCarquois();
    const s = banc.getState();
    expect(actionGate('rechargement', { scene: s.scene, active: H, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).reason).toMatchObject({ motif: 'sansMunition', arme: 'Arme de banc' });
    s.rechargerLArme(uids.arme);
    expect(etapeDuGenre(banc.getState, 'recharge')).toBeUndefined();
  });

  it.each([
    ['à distance, le carquois vide, elle avance', false, { x: 6, y: 0 }, { recharge: false, enJoue: false, avance: true }],
    ['au contact, le carquois vide', false, { x: 1, y: 0 }, { recharge: false, enJoue: false, avance: false }],
    ['à distance, une balle en poche, elle recharge', true, { x: 6, y: 0 }, { recharge: true, enJoue: false, avance: false }],
  ] as const)('l’IA : %s', (_cas, pourvue, foe, attendu) => {
    if (pourvue) tireur();
    else viderLeCarquois();
    const [H, E] = banc.getState().battle!.combatants;
    H.aiControlled = true;
    E.pos = { ...foe };
    jouerLeTourDeLIA(banc, E.id, H.id);
    const { log, combatants } = banc.getState().battle!;
    expect({
      recharge: log.some(({ entree }) => entree.sorte === 'etendu'),
      enJoue: log.some(({ entite }) => entite?.id === 'visee'),
      avance: chebyshev(combatants[0].pos!, foe) < foe.x,
    }).toEqual(attendu);
  });
});

describe('l’actif à l’écran : ses armes, ses réserves, sa recharge et ses munitions (`combat.actif`, `combat.offres`, #7160)', () => {
  it('la jauge de recharge vise le seuil du Test sur l’arme fusionnée avec sa munition ; chaque munition offerte ouvre sa page à son stock', () => {
    const uids = tireur();
    banc.getState().approvisionnerLArme(uids.crochet, uids.arme);
    const H = banc.getState().battle!.combatants[0];
    const zones = zonesDeLEtat(banc.getState());
    const [actif] = zones['combat.actif'];
    expect(actif.arme?.map((p) => [p.id, p.valeur, p.icone]), 'l’arme qu’il tient, à sa main et à son dessin')
      .toEqual(armesDuCombattant(H).tenues.map(({ arme, hand }) => [hand, arme.label, iconeDeLObjet(arme, catalogueDu(banc.getState()))]));
    expect(actif.reserves, 'ses réserves sur un Test').toEqual(reservesDuPorteur(H, 'test'));
    const jauge = actif.charge;
    const munitions = zones['combat.offres'].find((c) => c.id === 'offre/munition');
    expect(munitions?.valeurs.length, 'témoin : les munitions offertes').toBe(2);
    const stocks = munitions?.valeurs.map((b) => unitesDeLObjet(H.items!.find((i) => i.uid === b.id.split('/')[1])!));
    expect(stocks?.some((n) => n > 1), 'témoin : une munition en plusieurs exemplaires').toBe(true);
    expect(munitions?.valeurs.map((b) => b.page?.elements.find((e) => e.id === 'nombre')), 'chaque munition à son stock, en exemplaires comme un objet du héros')
      .toEqual(stocks?.map((n) => (n > 1 ? expect.objectContaining({ libelle: t('ecran.fiche.nombre', { nombre: n }), valeur: null }) : undefined)));
    banc.getState().rechargerLArme(uids.arme);
    expect(jauge, 'la jauge : le cumul, sur le seuil que vise le Test').toMatchObject({ courant: 0, max: etapeDuGenre(banc.getState, 'recharge')!.extendedDrTarget });
  });
});
