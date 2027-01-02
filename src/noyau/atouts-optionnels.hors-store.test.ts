import { findTrappingById } from '../data';
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { appliquerAtoutOptionnel } from '../engine/atoutsOptionnels';
import { backstabWeapon } from '../engine/combat';
import { resolveMelee } from '../engine/toucheResolue';
import { deSelonLaPlage, desDe } from '../engine/dice.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { loadRegister } from '../engine/weaponLoad';
import { hydratePoste } from '../engine/items/postes';
import { itemFromTrappingRef } from '../engine/items/gabarit';
import { loadWeapon, spendChamberedRound } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { weaponFromItem } from '../engine/items/lots';
import { hasQuality, magazineSize } from '../engine/qualities/dispatch';
import { effectiveWeaponDamage } from '../engine/weaponDamage';
import type { Weapon } from '../engine/types';
import { gesteDuVerbe, SANS_PISTE } from '../hote/geste';
import { fenetreADessiner } from '../hote/gestes';
import { testScene } from '../scenes/scene.testkit';
import { seedBattleRng } from './battleRng';
import { ouvrirLeBanc } from './banc.testkit';
import { draineEtapes } from './cascade.testkit';
import { attackWeaponOf, firedWeapon } from './combat/arme';
import { openAttackCascade } from './combat/attaque';
import { combatReduit, heroDuDuel, heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { fenetreDAttaque } from './fenetreDAttaque';
import { composerLeJeu } from '../hote/catalogue';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { fixtureText } from '../i18n/fixtureText';

const hallebarde = (tailleAttachee = false) => weaponFromItem(itemFromTrappingRef({
  id: 'hallebarde', ...(tailleAttachee ? { qualities: [{ id: 'taille' }] } : {}),
}, idsDeTest)!, 'main');
const profil = (arme: Weapon) => (['defensive', 'taille', 'empaleuse'] as const).filter((id) => hasQuality(arme, id));

function ouvrirLattaque(aa: boolean, usee = false) {
  const banc = ouvrirLeBanc({ catalogue: composerLeJeu({ regles: { 'combat-aa-armement': aa } }) });
  const { H, E } = heroFaceAUnEnnemi(banc, testScene());
  const arme = hallebarde();
  if (usee) arme.damageTaken = 4;
  H.weapons = [arme];
  H.skills = [...H.skills, { id: 'corps-a-corps', spec: 'armes-d-hast', characteristic: 'capacite-de-combat', advances: 0 }];
  openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
  const armeDuCoup = () => {
    const s = banc.getState();
    return attackWeaponOf(findTrappingById, s.scene, s.battle!, H, E, attaqueEnCours(s)!);
  };
  return { banc, H, E, arme, armeDuCoup };
}

describe('Atouts optionnels (AA 48 l.57-65, AA 57 l.34)', () => {
  it('profil LDB (LDB 62 l.24) : Taille et Empaleuse restent simultanés, sans réglage', () => {
    const { banc, armeDuCoup } = ouvrirLattaque(false);
    expect(profil(armeDuCoup())).toEqual(['defensive', 'taille', 'empaleuse']);
    expect(fenetreDAttaque(banc.getState())?.choixDAtout).toBeNull();
  });

  it('le choix porté par l’hôte change l’arme du Test et reste figé au jet et à la relance', () => {
    const { banc, arme, armeDuCoup } = ouvrirLattaque(true);
    const etat = banc.getState;
    expect(profil(armeDuCoup())).toEqual(['defensive', 'taille']);
    const geste = fenetreADessiner(etat())?.gestes.find((g) => g.cle === 'jetRegler@cascade#atoutOptionnel');
    expect(geste).toMatchObject({ ouvert: true, arguments: expect.arrayContaining([
      expect.objectContaining({ valeur: 'taille', valeurs: [{ valeur: 'taille', libelle: 'Taille', refus: null }, { valeur: 'empaleuse', libelle: 'Empaleuse', refus: null }] }),
    ]) });
    const lire = (id: string) => gesteDuVerbe(etat(), { type: 'jetRegler', args: ['cascade', 'atoutOptionnel', id, idDeLAttaque(etat())] }, SANS_PISTE);
    expect(() => lire('precise')).toThrow(/precise/);
    etat().jetRegler('cascade', 'atoutOptionnel', 'precise', idDeLAttaque(etat()));
    expect(attaqueEnCours(etat())?.atoutChoisi).toBeUndefined();
    const args = lire('empaleuse').args as ['cascade', 'atoutOptionnel', string, string];
    etat().jetRegler(...args);
    expect(profil(armeDuCoup())).toEqual(['defensive', 'empaleuse']);
    const apercu = fenetreDAttaque(etat())?.jet;
    expect(apercu).toHaveProperty('pending');
    seedBattleRng(3);
    lancerLAttaque(etat());
    const tombe = attaqueEnCours(etat())!;
    expect(tombe.weapon).toMatchObject({ uid: arme.uid, atoutOptionnel: 'empaleuse' });
    expect(profil(tombe.weapon!)).toEqual(['defensive', 'empaleuse']);
    expect(tombe.result?.attackerDetail?.target).toBe(apercu && 'pending' in apercu ? apercu.pending.target : undefined);
    expect(fenetreDAttaque(etat())?.choixDAtout).toBeNull();
    etat().jetRegler('cascade', 'atoutOptionnel', 'taille', idDeLAttaque(etat()));
    expect(attaqueEnCours(etat())?.atoutChoisi).toEqual({ weaponUid: arme.uid, id: 'empaleuse' });
    etat().jetRelancer('cascade', idDeLAttaque(etat()));
    expect(attaqueEnCours(etat())?.rerolled).toBe(true);
    expect(attaqueEnCours(etat())?.weapon).toEqual(tombe.weapon);
  });

  it('sur le tirage 10, la voie directe prend Taille par défaut et Empaleuse quand l’arme est déjà réglée', () => {
    const { H, E, arme, banc } = ouvrirLattaque(true);
    const attaquant = combattantDeTest({ characteristics: { 'capacite-de-combat': 65 } });
    const defenseur = combattantDeTest({ bodyShape: 'humanoide' });
    const roll = (w: Weapon) => resolveMelee(attaquant, defenseur, w, desDe(deSelonLaPlage((min, max) => max === 100 ? 10 : min)), { defense: 'aucune' });
    expect(roll(arme)).toMatchObject({ hit: true, attackerRoll: 10, critical: false });
    expect(roll(appliquerAtoutOptionnel(arme, 'empaleuse'))).toMatchObject({ hit: true, attackerRoll: 10, critical: true });
    expect(profil(firedWeapon(findTrappingById, banc.getState().scene, H, E))).toEqual(['defensive', 'taille']);
  });

  it('la Taille attachée à la dotation survit au retrait de son occurrence imprimée', () => {
    ouvrirLattaque(true);
    const arme = hallebarde(true);
    const retenue = appliquerAtoutOptionnel(arme, 'empaleuse');
    expect(retenue.qualities.filter((q) => q.id === 'taille')).toHaveLength(1);
    expect(profil(retenue)).toEqual(['defensive', 'taille', 'empaleuse']);
    expect(appliquerAtoutOptionnel(retenue)).toBe(retenue);
  });

  it('le coup dans le dos pendant la Fuite utilise le profil improvisé de la Hallebarde usée', () => {
    const { H, arme } = ouvrirLattaque(true, true);
    const frappe = backstabWeapon(H);
    expect(frappe).toMatchObject({ uid: arme.uid, trappingId: 'hallebarde' });
    expect(profil(frappe)).toEqual([]);
    expect(frappe.qualities.map((q) => q.id)).toEqual(['desequilibree', 'inoffensive']);
  });

  it('quand l’usure oblige à improviser, le flux ne présente ni ne remet un Atout du profil initial', () => {
    const { banc, armeDuCoup } = ouvrirLattaque(true, true);
    expect(fenetreDAttaque(banc.getState())?.choixDAtout).toBeNull();
    expect(profil(armeDuCoup())).toEqual([]);
    banc.getState().jetRegler('cascade', 'atoutOptionnel', 'empaleuse', idDeLAttaque(banc.getState()));
    expect(attaqueEnCours(banc.getState())?.atoutChoisi).toBeUndefined();
    lancerLAttaque(banc.getState());
    const arme = attaqueEnCours(banc.getState())?.weapon;
    expect(arme).toBeDefined();
    expect(profil(arme!)).toEqual([]);
  });
});

/** Un héros et son servant arment la Baliste Serre d'Aigle, huit carreaux au coffre, face à un ennemi à huit cases. */
function ouvrirLaBaliste() {
  const banc = ouvrirLeBanc();
  const servir = { skills: [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir' as const, advances: 60 }] };
  const { H: [H, servant], E: [E] } = combatReduit(banc, testScene(), [{ ...heroDuDuel(), ...servir }, { ...heroDuDuel(), id: 'servant', label: 'Servant', ...servir }], 1);
  E.pos = { x: H.pos!.x + 8, y: H.pos!.y };
  poserLesBlessures(E, blessuresDeBase(200));
  const poste = hydratePoste({ engin: { id: 'serre-d-aigle' }, munitions: { 'carreau-de-baliste': 8 } }, 'baliste-de-test');
  poste.crewIds = [H.id, servant.id];
  poste.item.loaded = true;
  H.mannedPoste = poste;
  recomputeLoadout(H);
  const tirer = (atout?: 'precise' | 'volee', avant?: () => void) => {
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null, weaponUid: poste.item.uid }, fixtureText('Attaque'), 'action/attaquer');
    avant?.();
    if (atout) banc.getState().jetRegler('cascade', 'atoutOptionnel', atout, idDeLAttaque(banc.getState()));
    const s = banc.getState();
    const arme = attackWeaponOf(findTrappingById, s.scene, s.battle!, H, E, attaqueEnCours(s)!);
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    const tombe = attaqueEnCours(banc.getState())!;
    const salve = (tombe.result?.attackerDetail?.mods ?? []).filter((m) => m.ref?.id === 'volee' || m.ref?.id === 'salve');
    banc.getState().jetValider('cascade');
    draineEtapes(banc.getState);
    return { arme, salve, consommee: banc.getState().battle!.acted };
  };
  return { banc, H, poste, tirer };
}

describe('Précise ou Volée 6 (Lustria 38 l.13, l.31)', () => {
  it('sans choix, la Baliste tire un coup Précis à +13 et l’Action est dépensée', () => {
    const { tirer } = ouvrirLaBaliste();
    const { arme, consommee } = tirer();
    expect([hasQuality(arme, 'precise'), magazineSize(arme), effectiveWeaponDamage(arme, { bf: 3, passif: 0 })]).toEqual([true, undefined, 13]);
    expect(consommee).toBe(true);
  });

  it('en Volée, chaque tir a son Test sans malus de tir suivant, à +9, et l’Action tient jusqu’au sixième', () => {
    const { tirer } = ouvrirLaBaliste();
    const tirs = Array.from({ length: 6 }, () => tirer('volee'));
    expect(tirs.map(({ arme }) => [hasQuality(arme, 'precise'), magazineSize(arme), effectiveWeaponDamage(arme, { bf: 3, passif: 0 })]))
      .toEqual(Array.from({ length: 6 }, () => [false, 6, 9]));
    expect(tirs.map((t) => t.salve)).toEqual(Array.from({ length: 6 }, () => []));
    expect(tirs.map((t) => t.consommee)).toEqual([false, false, false, false, false, true]);
  });

  it('la Volée entamée garde son Atout jusqu’au rechargement (Lustria 38 l.23)', () => {
    const { banc, H, poste, tirer } = ouvrirLaBaliste();
    tirer('volee');
    const suivant = tirer('precise', () => {
      expect(fenetreDAttaque(banc.getState())?.choixDAtout ?? null).toBeNull();
    });
    expect([hasQuality(suivant.arme, 'precise'), magazineSize(suivant.arme), suivant.consommee]).toEqual([false, 6, false]);
    loadWeapon(findTrappingById, H, H.weapons.find((w) => w.uid === poste.item.uid), poste);
    expect(hasQuality(tirer('precise').arme, 'precise')).toBe(true);
  });

  it('un tir Précis ne lie pas le suivant, et une arme portée garde aussi son Atout entamé', () => {
    const { H } = ouvrirLaBaliste();
    const arme: Weapon = { label: 'Arbalète de fixture', type: 'distance', uid: 'arb', reload: 2, damage: { plusBF: false, flat: 9 }, qualities: [{ id: 'volee', value: 3 }] };
    H.weapons.push(arme);
    loadWeapon(findTrappingById, H, arme);
    const entames = ['volee', undefined].map((atoutOptionnel) => { spendChamberedRound(H, { ...arme, atoutOptionnel }); return loadRegister(H, arme).atoutEntame; });
    expect(entames).toEqual(['volee', undefined]);
    spendChamberedRound(H, { ...arme, atoutOptionnel: 'volee' });
    expect(loadRegister(H, arme).atoutEntame, 'le chargeur vide ne lie plus').toBeUndefined();
  });
});
