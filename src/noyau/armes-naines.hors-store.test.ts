/** Les armes et munitions des Nains, Éonirs et Halflings (ADE I 41) et du Guide du joueur nain (DPG 25), par la donnée du
 *  dépôt : leurs Incidents de Tir, la munition qui se charge hors de ses armes, l'Atout payé en munitions. */
import { describe, expect, it } from 'vitest';
import { findTrappingById } from '../data';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { compatibleAmmo, selectedAmmo, weaponWithAmmo } from '../engine/items/munitions';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponFromItem } from '../engine/items/lots';
import { incidentDeTir } from '../engine/oups';
import { hasQuality, qualityIndice, resolveQualities } from '../engine/qualities/dispatch';
import { composerLeJeu } from '../hote/catalogue';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { attackerFumbled } from './combat/focalisation';
import { openAttackCascade } from './combat/attaque';
import { heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { fenetreDAttaque } from './fenetreDAttaque';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLInventaire } from '../engine/items/pose';
import { fixtureText } from '../i18n/fixtureText';

const jeu = (dpg: boolean) => composerLeJeu({ regles: { 'armement-nain-dpg': dpg } });
const objet = (id: string, cat = jeu(true)) => itemFromTrappingById(id, idsDeTest, undefined, undefined, cat)!;
const arme = (id: string, cat = jeu(true)) => weaponFromItem(objet(id, cat), 'main');

describe('Profils des armes naines (DPG 25 l.11, l.41)', () => {
  const tir = (dpg: boolean, id: string, munition: string) => {
    const cat = jeu(dpg);
    const w = weaponWithAmmo(arme(id, cat), objet(munition, cat), cat);
    return { degats: 'flat' in w.damage ? w.damage.flat : null, qualites: resolveQualities(w, cat).map((q) => q.id).sort(), recharge: w.reload };
  };
  it('la règle remplace le profil d’Archives de l’Empire par celui du guide, sa munition comprise', () => {
    expect(entreeDe('trappings', 'arquebuse-naine', jeu(false))).toMatchObject({ price: { gold: 9 }, range: 30, source: { book: 'archives-de-l-empire-1' } });
    expect(entreeDe('trappings', 'arquebuse-naine', jeu(true))).toMatchObject({ price: { gold: 6 }, range: 50, source: { book: 'guide-des-nains' } });
    expect(tir(true, 'arquebuse-naine', 'balle-et-poudre')).toEqual({ degats: 10, recharge: 3, qualites: ['a-poudre-noire', 'devastatrice', 'empaleuse', 'incident-sur-double-zero', 'perforante', 'recharge'] });
  });
  it('la torpille change le tir de l’arquebuse Drac de feu (DPG 25 l.56, l.64)', () => {
    expect(tir(true, 'arquebuse-drac-de-feu', 'feu-dragon')).toEqual({ degats: 12, recharge: 4, qualites: ['a-poudre-noire', 'dangereuse', 'devastatrice', 'inflige-en-flammes', 'perforante', 'recharge'] });
    expect(tir(true, 'arquebuse-drac-de-feu', 'torpille-marteau-de-troll')).toEqual({ degats: 14, recharge: 6, qualites: ['a-poudre-noire', 'dangereuse', 'inflige-en-flammes', 'percutante', 'recharge'] });
  });
});

describe('Incidents de Tir des armes naines', () => {
  const cat = jeu(true);
  it('l’arquebuse naine n’en cause que sur 00 (DPG 25 l.64)', () => {
    const jets = (id: string) => [44, 66, 99, 100].filter((jet) => incidentDeTir(arme(id), jet, cat) !== null);
    expect([jets('arquebuse-naine'), jets('arquebuse')]).toEqual([[100], [44, 66, 100]]);
  });
  it('la cartouche Drac de feu se charge dans toute arme à poudre, sur choix, et y explose à chaque tir (ADE I 41 l.99)', () => {
    const [arquebuse, drac] = [arme('arquebuse'), arme('pistolet-drac-de-feu')];
    const cartouches = objet('feu-dragon');
    const porteur = combattantDeTest({ weapons: [arquebuse, drac], items: [cartouches] });
    expect([arquebuse, drac].map((w) => compatibleAmmo(findTrappingById, porteur, w, cat).length)).toEqual([1, 1]);
    expect([arquebuse, drac].map((w) => selectedAmmo(findTrappingById, porteur, w, cat)?.trappingId)).toEqual([undefined, 'feu-dragon']);
    expect(compatibleAmmo(findTrappingById, porteur, arme('arc'), cat)).toEqual([]);
    const reussi = { hit: true, attackerDetail: { roll: 23, success: true } } as never;
    const explose = [arquebuse, drac].map((w) => weaponWithAmmo(w, cartouches, cat)).map((w) => attackerFumbled(reussi, w, porteur, cat) && incidentDeTir(w, 23, cat));
    expect(explose).toEqual([expect.objectContaining({ kind: 'misfire', explosion: { dr: 3 } }), false]);
  });
});

describe('Flèche Vif Frisson (ADE I 41 l.82)', () => {
  function tirer(choix: string | null) {
    const banc = ouvrirLeBanc();
    const { H, E } = heroFaceAUnEnnemi(banc, { ...testScene(), metresPerTile: 1 });
    const autres = banc.getState().battle!.combatants.filter((c) => c.camp === 'ennemis' && c.id !== E.id);
    E.pos = { x: 15, y: 10 }; E.engagedWith = [];
    const voisin = autres[0];
    voisin.dead = undefined; voisin.pos = { x: 16, y: 10 };
    const arc = arme('arc');
    H.weapons = [arc]; poserLInventaire(H, [objet('fleche-vif-frisson')]);
    H.characteristics = { ...H.characteristics, 'capacite-de-tir': 95 };
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Attaque'), 'action/attaquer');
    const options = fenetreDAttaque(banc.getState())?.choixDAtout?.options.map((o) => o.valeur);
    if (choix) banc.getState().jetRegler('cascade', 'atoutOptionnel', choix, idDeLAttaque(banc.getState()));
    seedBattleRng(3);
    lancerLAttaque(banc.getState());
    const lancee = attaqueEnCours(banc.getState())!.weapon!;
    banc.getState().jetValider('cascade');
    const moi = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    return { options, explosion: hasQuality(lancee, 'a-explosion') ? qualityIndice(lancee, 'a-explosion') : null, reste: moi.items!.find((i) => i.trappingId === 'fleche-vif-frisson')?.qty };
  }
  it('sans choix, la flèche part seule ; payée, elle explose et coûte une flèche de plus par cible', () => {
    expect(tirer(null)).toEqual({ options: ['aucun', 'a-explosion'], explosion: null, reste: 11 });
    expect(tirer('a-explosion')).toEqual({ options: ['aucun', 'a-explosion'], explosion: 1, reste: 10 });
  });
});
