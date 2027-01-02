/**
 * Un engin qui se défend : la Conduite de qui tient son poste s'oppose à la mêlée, −10 DR sans conducteur ou contre qui l'aborde,
 * rien contre un tir ; sa Taille et sa Terreur, lues à sa coque. EW 19 l.112-126 ; EDOC 047 l.5 ; #7491
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { AttackResult } from '../engine/modeDeCombat';
import { fearSourceFor } from '../engine/psychology';
import type { Weapon } from '../engine/types';
import { zonesDeLEtat } from '../hote/ecran.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { draineCascade } from './cascade.testkit';
import { MELEE } from './combatDeTest.testkit';
import { previewAttack } from './combat/apercu';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { apaiser, corpsDuBanc, homme, lancerLEngin, tourDe, type Mise, poserLesEngins } from './enginQuiEperonne.testkit';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { jouerLeTourDeLIA } from './ouvertureDuTour.testkit';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';

poserLesEngins();

afterEach(() => { vi.restoreAllMocks(); });
const ARC: Weapon = { label: 'Arc', uid: 'arc', type: 'distance', range: 60, damage: { flat: 3, plusBF: false }, qualities: [] };
const g = (banc: Banc) => banc.getState();

/** `h0`, à pied contre l'engin ennemi, l'arme `arme` en main, sans Peur ; le pilote au poste qui le conduit. */
function faceALEngin(arme: Weapon = MELEE, mise: Mise = {}): Banc {
  const banc = lancerLEngin({ camp: 'ennemis', heros: [undefined], gens: [homme('pilote', 5, 10, 'locomotion')], ...mise });
  draineCascade(banc.getState);
  apaiser(banc);
  const h = corpsDuBanc(banc, 'h0');
  h.pos = { x: 4, y: 10 };
  h.weapons = [arme];
  tourDe(banc, 'h0');
  return banc;
}
/** L'attaque de `h0` sur `cible`, tous les d100 à `de`. */
function attaquer(banc: Banc, de: number, cible = 'char'): AttackResult | null | undefined {
  const g = banc.getState;
  let res: AttackResult | null | undefined;
  lesDesA(5, de, () => {
    for (let i = 0; i < 2; i++) cliquerSurLeCombattant(g, cible);
    if (attaqueEnCours(g())) { lancerLAttaque(g()); res = attaqueEnCours(g())?.result; g().jetValider('cascade'); }
    draineCascade(g);
  });
  return res;
}
const parts = (banc: Banc, id = 'h0') => {
  const { difficultyParts = [], mods, modsDR = [] } = previewAttack(banc.getState, corpsDuBanc(banc, id), corpsDuBanc(banc, 'char'));
  const taille = [...difficultyParts, ...mods].filter((m) => m.ref?.id.startsWith('taille')).reduce((n, m) => n + m.value, 0);
  return { taille, dr: modsDR.reduce((n, m) => n + m.dr, 0) };
};

describe('la Taille et la Terreur de la coque (EW 19 l.114, l.118)', () => {
  it.each([['belier-de-test', 'moyenne', 40, 10], ['belier-de-test', 'enorme', 40, 0], ['belier-de-test', 'petite', 40, 10], ['tortue-de-test', 'moyenne', 20, 10], ['charrette', 'moyenne', 20, 10]] as const)(
    '%s, attaquant %s : %i au tir, %i en mêlée', (type, size, tir, melee) => {
      expect([ARC, MELEE].map((arme) => {
        const banc = faceALEngin(arme, type === 'charrette' ? { type, gens: [] } : { type });
        corpsDuBanc(banc, 'h0').size = size;
        return parts(banc).taille;
      })).toEqual([tir, melee]);
    });
  it('Terreur 1 déclarée, et non 2 ; sans Trait, aucune Peur ; nulle pour les siens', () => {
    const peur = (type: string, de = 'h0') => { const b = faceALEngin(MELEE, { type }); return fearSourceFor(corpsDuBanc(b, de), { genre: 'combattant', c: corpsDuBanc(b, 'char') }, undefined, b.getState().catalogue); };
    expect([peur('belier-de-test'), peur('belier-de-test', 'pilote'), peur('tortue-de-test')]).toEqual([{ kind: 'terreur', indice: 1 }, null, null]);
  });
  it('ses Blessures restent celles de sa fiche', () => {
    const banc = faceALEngin();
    attaquer(banc, 99);
    expect(corpsDuBanc(banc, 'char').wounds).toMatchObject({ current: 80, max: 80 });
  });
});

describe('la mêlée (EW 19 l.116)', () => {
  it('le conducteur oppose sa Conduite ; à l’arrêt, l’engin n’est pas touché d’office', () => {
    const banc = faceALEngin();
    expect(parts(banc).dr).toBe(0);
    expect(attaquer(banc, 95)).toMatchObject({ hit: false, defenderDetail: { competenceSubstituee: { id: 'conduite-d-attelage' }, target: 50, roll: 95 } });
    expect(corpsDuBanc(banc, 'char').wounds.current).toBe(80);
  });
  it.each<[string, Mise]>([['personne au poste', { gens: [homme('pilote', 5, 10, 'chaudiere')] }], ['un conducteur hors de combat', {}]])('%s : −10 DR à la défense, sans jet', (_quoi, mise) => {
    const banc = faceALEngin(MELEE, mise);
    const pilote = corpsDuBanc(banc, 'pilote');
    if (pilote.station === 'locomotion') pilote.dead = true;
    expect(parts(banc).dr).toBe(10);
    const res = attaquer(banc, 60)!;
    expect([res.hit, res.netSL, res.defenderDetail]).toEqual([true, 9, undefined]);
  });
  it('l’assaillant monté à bord : −10 DR, le conducteur en place', () => {
    const banc = faceALEngin();
    g(banc).prendreLaStation('char', 'toit');
    lesDesA(5, 5, () => { draineCascade(banc.getState); });
    expect([corpsDuBanc(banc, 'h0').station, parts(banc).dr]).toEqual(['toit', 10]);
    tourDe(banc, 'h0');
    expect(attaquer(banc, 60)).toMatchObject({ hit: true, netSL: 9 });
  });
  it('personne au poste, un coup trop mal porté manque encore', () => {
    const banc = faceALEngin(MELEE, { type: 'tortue-de-test' });
    corpsDuBanc(banc, 'h0').skills = [];
    corpsDuBanc(banc, 'h0').characteristics['capacite-de-combat'] = 1;
    expect(parts(banc).dr).toBe(6);
    expect(attaquer(banc, 99)!.hit).toBe(false);
  });
  it('un tir ne se défend pas, même à bout portant', () => {
    const banc = faceALEngin(ARC);
    expect(attaquer(banc, 35)!.defenderDetail).toBeUndefined();
    expect(corpsDuBanc(banc, 'char').wounds.current).toBeLessThan(80);
  });
  it('la charrette à l’arrêt reste touchée d’office', () => {
    expect(attaquer(faceALEngin(MELEE, { type: 'charrette', gens: [] }), 95)).toMatchObject({ hit: true, attackerDetail: { success: false } });
  });
  it('un second engin : sa station, sa Compétence et ses chiffres, sans code', () => {
    const banc = faceALEngin(MELEE, { type: 'tortue-de-test' });
    expect(parts(banc).dr, 'personne au poste de tir').toBe(6);
    corpsDuBanc(banc, 'pilote').station = 'tir';
    expect([parts(banc).dr, attaquer(banc, 95)?.defenderDetail]).toMatchObject([0, { competenceSubstituee: { id: 'chevaucher' } }]);
  });
});

describe('la fenêtre du conducteur', () => {
  /** `p1` frappe l'engin que mène `h0` : la fenêtre de défense s'ouvre. */
  function defendre(): Banc {
    const banc = lancerLEngin({ gens: [homme('p1', 4, 10)] });
    draineCascade(banc.getState);
    apaiser(banc);
    corpsDuBanc(banc, 'p1').weapons = [MELEE];
    corpsDuBanc(banc, 'p1').skills = [];
    corpsDuBanc(banc, 'p1').characteristics.agilite = 1;
    corpsDuBanc(banc, 'p1').traits = [{ id: 'bestial' }]; // sans langage, il ne dicte rien à qui le craint. LDB 85 l.57
    corpsDuBanc(banc, 'h0').psychState = [{ type: 'peur', sourceId: 'p1', calmeDR: 0 }]; // déjà sous sa Peur : reste la frappe
    lesDesA(5, 35, () => { jouerLeTourDeLIA(banc, 'h0', 'p1'); });
    return banc;
  }
  it('sa Conduite est la seule défense offerte, et l’écran la nomme', () => {
    const banc = defendre();
    expect(defenseEnCours(banc.getState())).toMatchObject({ defenderId: 'h0', cibleId: 'char', mode: 'substituee', competenceSubstituee: { id: 'conduite-d-attelage' } });
    expect(JSON.stringify(zonesDeLEtat(banc.getState()))).toContain('Conduite d\'attelage');
  });
  it('la fenêtre d’attaque dit la défense de l’engin avant le dé', () => {
    const banc = faceALEngin();
    for (let i = 0; i < 2; i++) cliquerSurLeCombattant(banc.getState, 'char');
    expect(attaqueEnCours(banc.getState())).toBeTruthy();
    expect(JSON.stringify(zonesDeLEtat(banc.getState()))).toContain('Conduite d\'attelage');
  });
  it('relue avant la défense, la partie finit à l’identique', () => {
    const banc = defendre(), relu = ouvrirLeBanc({ catalogue: banc.getState().catalogue });
    chargerSurLeBanc(relu, sauverLeBanc(banc));
    const fin = (b: Banc) => {
      lesDesA(5, 90, () => { b.getState().jetLancer('cascade', idDeLaDefense(b.getState())); });
      const res = defenseEnCours(b.getState())?.result;
      lesDesA(5, 90, () => { b.getState().jetValider('cascade'); draineCascade(b.getState); });
      return [res?.netSL, corpsDuBanc(b, 'char').wounds.current];
    };
    const attendu = fin(banc);
    expect(attendu[1]).toBeLessThan(80);
    expect(fin(relu)).toEqual(attendu);
  });
  it('le siège du conducteur se défend, et lui seul', () => {
    const banc = defendre();
    banc.setState((s) => ({ net: { ...s.net, mode: 'hote', mySeat: 0, seats: [0, 1, 2].map((id) => ({ id, label: `S${id}`, connected: true })), heroSeat: { h0: 1 }, ownership: { h0: 1 } } }));
    expect([2, 1].map((siege) => appliquerLIntentionDUnSiege(banc.getState, siege, 'jetLancer', ['cascade', idDeLaDefense(banc.getState())]))).toEqual(['refusee', 'appliquee']);
  });
});
