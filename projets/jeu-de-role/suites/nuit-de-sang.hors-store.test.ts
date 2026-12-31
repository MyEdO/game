/**
 * « Nuit de Sang » (NDS 03 à NDS 09) sur le paquet RÉEL : la route sous l'orage, l'auberge tenue par les mutants, la nuit, le
 * sanctuaire et l'aube, par chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { hasCondition } from '../../../src/engine/conditions';
import { toBrass } from '../../../src/engine/money';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { frapper } from '../../../src/noyau/coupHorsBataille.testkit';
import { lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { nuitDeSangCampaign } from '../campagnes';
import { heros, MASSUE, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';

let p: ReturnType<typeof ouvrirLAventure>;
const bourse = () => toBrass(partyMoneyTotal(p.get));

function surLaRoute(): void {
  p = ouvrirLAventure(nuitDeSangCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  p.aller(15, 7);
}
function aLAuberge(): void {
  surLaRoute();
  p.suivre('avancer', 'mener', 'continuer', 'approcher');
  expect([p.get().scene?.id, p.lieu()]).toEqual(['nds-auberge', 'homme-a-la-capuche']);
}
/** Par la petite porte du bac, jusqu'à la table de Hans. */
function aTable(): void {
  aLAuberge();
  p.aller(11, 18);
  p.suivre('frapper', 'entrer', 'voir', 'laisser', 'insister', 'boire');
  expect(p.dialogue()).toBe('nds-hans');
}
/** La soupe vidée sous la table, la chambre commune, les chants. */
function aLEtage(repas: 'semblant' | 'manger' = 'semblant'): void {
  aTable();
  p.suivre('voyageurs', 'personne', 'comptoir', 'asseoir');
  p.repondre(repas, 90);
  p.suivre('monter', 'entrer', 'taire', 'ecouter', 'fin');
}
const attendreEnHaut = () => { p.aller(8, 14, 1); p.agir('nds-paillasse-1', 'attendre'); };
function laCeremonie(): void {
  aLEtage();
  attendreEnHaut();
  p.suivre('regarder', 'ecouter', 'bouger', 'dormeurs', 'fin');
  expect(p.drapeau('nds-ceremonie')).toBe(true);
}
function auSanctuaire(): void {
  p.aller(16, 9);
  p.agir('nds-trappe', 'descendre');
  expect(p.get().scene?.id).toBe('nds-cave');
  p.aller(7, 7);
  if (!p.drapeau('nds-dalle-vue')) p.agir('nds-trainee-2', 'suivre');
  p.repondre('fin');
  p.aller(10, 7);
  p.agir('nds-dalle', 'descendre');
  expect(p.get().scene?.id).toBe('nds-sanctuaire');
  p.aller(3, 7);
}
const attendreLAube = () => { p.get().quitterLaScene('nds-auberge'); p.aller(8, 13); p.agir('nds-cheminee', 'attendre'); expect(p.dialogue()).toBe('nds-aube'); };

afterEach(() => { vi.restoreAllMocks(); });

describe('la route sous l’orage (NDS 03 à 05)', () => {
  it('qui ne s’arrête pas voit l’auberge à l’éclair, à 20 h 30', () => {
    aLAuberge();
    expect(p.entite('nds-hans')).toBeDefined();
  });
  it('qui s’arrête entend la chasse, et fuit par un Test (NDS 04 l.9)', () => {
    surLaRoute();
    p.suivre('abri', 'attendre', 'rester', 'fuir');
    expect(p.dialogue()).toBe('nds-fuite');
  });
  it('une fuite ratée ouvre le combat ; les deux meneurs tombés, les mutants testent leur Calme (NDS 04 l.11)', () => {
    surLaRoute();
    p.suivre('abri', 'attendre', 'rester');
    p.repondre('fuir', 99);
    p.repondre('combattre');
    naitreDOffice(p.banc.getState);
    lancerLeRoundDu(p.banc);
    const brises = () => [1, 2, 3, 4].map((i) => hasCondition(p.combattant(`nds-mutant-${i}`), 'brise'));
    const abattre = (id: string) => { frapper(p.banc, p.combattant(p.get().party[1].id), p.combattant(id), [1, ...Array<number>(60).fill(99)], MASSUE); draineCascade(p.banc.getState); vi.restoreAllMocks(); };
    abattre('nds-cornu');
    expect(brises()).toEqual([false, false, false, false]);
    abattre('nds-canide');
    expect(brises()).toEqual([true, true, true, true]);
  });
  it('un accident met le groupe à pied et retarde l’arrivée (NDS 05 l.5)', () => {
    surLaRoute();
    p.repondre('avancer');
    p.repondre('mener', 99);
    expect(p.drapeau('nds-accident')).toBe(true);
    p.suivre('marcher', 'approcher');
    expect(p.get().scene?.id).toBe('nds-auberge');
  });
});

describe('l’enceinte (NDS 06 l.7-73)', () => {
  it('la palissade s’escalade, et la bourse du passeur vaut 186 sous', () => {
    aLAuberge();
    const avant = bourse();
    p.aller(33, 21);
    p.agir('nds-bourse', 'fouiller');
    p.get().fenetreFermer('butin');
    expect(bourse() - avant).toBe(186);
    p.aller(4, 21);
    p.agir('nds-tas-de-bois', 'escalader');
    expect(p.get().partyPos).toMatchObject({ x: 6, y: 20 });
  });
  it('les chevaux s’enfuient ; le fenil, son mort, et Grat sur le toit', () => {
    aLAuberge();
    p.aller(23, 22);
    p.repondre('ecarter');
    expect(p.drapeau('nds-chevaux-enfuis')).toBe(true);
    p.repondre('fin');
    p.aller(24, 22);
    p.agir('nds-echelle', 'monter');
    p.aller(27, 24, 1);
    p.agir('nds-palefrenier', 'regarder');
    p.suivre('trappe', 'monter', 'combattre');
    p.vaincre();
    expect(p.drapeau('nds-grat-mort')).toBe(true);
  });
});

describe('la salle de bar (NDS 06 l.77-109)', () => {
  it('la tache de Hans, puis la conversation de la cuisine : le groupe peut frapper le premier', () => {
    aTable();
    p.suivre('voyageurs', 'observer', 'dire', 'suite', 'comptoir', 'degainer');
    p.vaincre();
    expect([p.drapeau('nds-hans-mort'), p.drapeau('nds-fagor-mort'), p.dialogue()]).toEqual([true, true, 'nds-apres-la-salle']);
  });
  it('deux doses endorment qui mange, le délai passé (NDS 06 l.103-105)', () => {
    aLEtage('manger');
    expect(p.get().party.map((h) => hasCondition(h, 'inconscient'))).toEqual([false, false]);
    attendreEnHaut();
    expect(p.get().party.map((h) => hasCondition(h, 'inconscient'))).toEqual([true, true]);
  });
  it('le goût étrange se nomme (NDS 06 l.99)', () => {
    aTable();
    p.suivre('voyageurs', 'personne', 'rester', 'gouter', 'nommer');
    expect(['nds-kurts', 'nds-sans-nom']).toContain(p.dialogue());
    expect(p.drapeau('nds-drogue-vue')).toBe(true);
  });
});

describe('la cérémonie (NDS 06 l.127-135, NDS 07)', () => {
  it('interrompue, les captifs saufs et l’idole brisée : l’aube innocente le groupe (NDS 09)', () => {
    laCeremonie();
    auSanctuaire();
    expect(p.dialogue()).toBe('nds-ceremonie');
    p.repondre('attaquer');
    expect(p.get().battle!.combatants.filter((c) => c.camp !== 'groupe' && !c.id.startsWith('structure-')).map((c) => c.id).sort()).toEqual(['nds-fagor-officiant', 'nds-grat-officiant', 'nds-hans-officiant', 'nds-otto-officiant', 'nds-wilhem']);
    p.vaincre();
    p.repondre('fin');
    p.aller(12, 3);
    p.agir('nds-tenancier', 'delier');
    p.repondre('fin');
    p.aller(9, 7);
    p.agir('nds-idole', 'briser');
    if (p.dialogue() === 'nds-gardien') { p.repondre('combattre'); p.vaincre(); p.repondre('fin'); p.agir('nds-idole', 'briser'); }
    expect(p.drapeau('nds-statue-brisee')).toBe(true);
    p.repondre('fin');
    const avant = p.px();
    attendreLAube();
    p.suivre('captifs', 'suivre');
    expect(p.px().map((n, i) => n - avant[i])).toEqual([180, 180]);
    expect(p.drapeau('nds-fin-innocents')).toBe(true);
  });
  it('regardée jusqu’au bout, le démon tue le culte puis se tourne vers le groupe', () => {
    laCeremonie();
    auSanctuaire();
    p.suivre('regarder', 'combattre');
    expect(p.get().battle!.combatants.some((c) => c.id === 'nds-demon-gardien')).toBe(true);
    expect([p.entite('nds-hans-officiant'), p.entite('nds-servante')]).toEqual([undefined, undefined]);
    p.vaincre();
    expect([p.drapeau('nds-demon-abattu'), p.dialogue()]).toEqual([true, 'nds-gardien-tombe']);
  });
  it('laissée à elle-même, le démon vient chercher le groupe avant l’aube', () => {
    laCeremonie();
    attendreEnHaut();
    expect([p.dialogue(), p.drapeau('nds-demon')]).toEqual(['nds-hurlements', true]);
    p.repondre('cacher');
    attendreEnHaut();
    p.repondre('combattre');
    p.vaincre();
    p.repondre('fin');
    attendreEnHaut();
    p.suivre('sanctuaire', 'suivre');
    expect(p.drapeau('nds-fin-innocents')).toBe(true);
  });
  it('avant la nuit, Wilhem garde l’idole ; une fois l’idole touchée, le culte monte chercher le groupe', () => {
    aLAuberge();
    auSanctuaire();
    p.suivre('suite', 'combattre');
    p.vaincre();
    p.aller(12, 3);
    p.agir('nds-tenancier', 'delier');
    p.repondre('fin');
    p.get().quitterLaScene('nds-auberge');
    p.aller(25, 25);
    p.agir('nds-foin', 'attendre');
    p.suivre('combattre');
    p.vaincre();
    expect(p.drapeau('nds-hans-mort')).toBe(true);
  });
});

describe('l’aube (NDS 08)', () => {
  it('sans preuve, la patrouille accuse', () => {
    aLAuberge();
    p.banc.setState({ flags: { ...p.get().flags, 'nds-ceremonie': true, 'nds-statue-brisee': true } });
    p.aller(25, 25);
    p.agir('nds-foin', 'attendre');
    p.suivre('raconter', 'rendre');
    expect(p.drapeau('nds-fin-accuses')).toBe(true);
  });
});
