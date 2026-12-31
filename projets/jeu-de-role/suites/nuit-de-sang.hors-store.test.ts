/**
 * « Nuit de Sang » (NDS 03 à NDS 09) sur le paquet RÉEL : la route sous l'orage, l'auberge tenue par les mutants, la nuit, le
 * sanctuaire et l'aube, par chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { blessuresPosees } from '../../../src/engine/characteristics';
import { hasCondition } from '../../../src/engine/conditions';
import { withBourseMoney } from '../../../src/engine/bourse';
import { toBrass } from '../../../src/engine/money';
import type { Combatant, Weapon } from '../../../src/engine/types';
import { garanti } from '../../../src/lib/garanti';
import { ouvrirLeBanc, type Banc } from '../../../src/noyau/banc.testkit';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
import { poserLaCampagne } from '../../../src/noyau/campagne.testkit';
import { campagneDuJeu, paquetDuJeu } from '../../../src/noyau/campagneLivree';
import { avanceEtapeCascade, draineCascade, naitreDOffice } from '../../../src/noyau/cascade.testkit';
import { MELEE } from '../../../src/noyau/combatDeTest.testkit';
import { frapper } from '../../../src/noyau/coupHorsBataille.testkit';
import { reponsesDuNoeud } from '../../../src/noyau/dialogue';
import { poserLeGroupe } from '../../../src/noyau/marcheDuGroupe';
import { createHero, idsDeTest } from '../../../src/noyau/moteur.testkit';
import { franchirLeRound, lancerLeRoundDu } from '../../../src/noyau/ouvertureDuTour.testkit';
import { nuitDeSangCampaign } from '../campagnes';

const paquet = paquetDuJeu(nuitDeSangCampaign);
const MASSUE: Weapon = { ...MELEE, damage: { plusBF: false, flat: 60 } };
let banc: Banc;
const get = () => banc.getState();
/** Un héros que la suite ne perd pas : ses dés de combat sont tirés. */
const heros = (label: string, seed: number, careerId: string): Combatant => {
  const ne = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId, label, seed });
  return withBourseMoney({ ...ne, id: `h-${seed}`, wounds: blessuresPosees(ne, 500, 500) }, { gold: 1, silver: 0, brass: 0 }, idsDeTest);
};
const dialogue = () => get().dialogue?.dialogue.id;
const offertes = () => reponsesDuNoeud(get()).map((r) => r.id as string);
const jouerLesDes = (de: number) => { for (let i = 0; i < 40 && get().pendingCascade; i++) avanceEtapeCascade(banc.getState, () => de); };
/** Choisit la réponse `id` ; chaque Test qu'elle ouvre reçoit `de`. */
function repondre(id: string, de = 1): void {
  expect(offertes(), `« ${dialogue()} »`).toContain(id);
  get().fenetreChoisir('dialogue', 'reponse', id);
  jouerLesDes(de);
}
const suivre = (...ids: string[]) => ids.forEach((id) => repondre(id));
const aller = (x: number, y: number, z?: number, de = 1) => { expect(poserLeGroupe(banc.getState, banc.setState, { x, y, ...(z ? { z } : {}) }), `case ${x},${y},${z ?? 0}`).toBe(true); jouerLesDes(de); };
const agir = (id: string, action: string, de = 1) => { get().jouerAction(id, action); expect(get().refus, `${id} › ${action} ; ouvert : ${Object.entries(get()).filter(([k, v]) => /^(pending|dialogue$|fenetre|revel|journalOuvert|butin)/.test(k) && v != null && typeof v !== 'function').map(([k, v]) => k + JSON.stringify(v).slice(0, 200)).join(' | ')}`).toBeFalsy(); jouerLesDes(de); };
const entite = (id: string) => get().scene!.entities.find((e) => e.id === id);
const drapeau = (f: string) => get().flags[f] === true;
const combattant = (id: string): Combatant => garanti(get().battle!.combatants.find((c) => c.id === id), id, 'combattant');
const px = () => get().party.map((h) => h.xp ?? 0);
const bourse = () => toBrass(partyMoneyTotal(banc.getState));

/** Un coup mortel sur chacun des adversaires debout, puis les Rounds passent jusqu'à la victoire. */
function vaincre(): void {
  naitreDOffice(banc.getState);
  lancerLeRoundDu(banc);
  for (let tour = 0; tour < 20 && !get().battle!.over; tour++) {
    for (const c of get().battle!.combatants.filter((x) => x.camp !== 'groupe' && !x.dead && (x.wounds?.current ?? 0) > 0)) {
      if (get().battle!.over) break;
      frapper(banc, combattant(get().party[1].id), combattant(c.id), [1, 99], MASSUE);
      draineCascade(banc.getState);
      vi.restoreAllMocks();
    }
    franchirLeRound(banc, []);
    lancerLeRoundDu(banc);
  }
  expect(get().battle!.over?.groupe).toBe('victoire');
  get().fenetreFermer('victoire');
}

function surLaRoute(): void {
  banc = ouvrirLeBanc({ desFixes: false });
  get().fixerLeGroupe([heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  expect(poserLaCampagne(banc.getState, campagneDuJeu(nuitDeSangCampaign), paquet.scenes[0].id)).toBeNull();
  get().fenetreValider('ouverture');
  aller(15, 7);
}
function aLAuberge(): void {
  surLaRoute();
  suivre('avancer', 'mener', 'continuer', 'approcher');
  expect(get().scene?.id).toBe('nds-auberge');
}
/** Par la petite porte du bac, jusqu'à la table de Hans. */
function aTable(): void {
  aLAuberge();
  aller(11, 18);
  suivre('frapper', 'entrer', 'voir', 'laisser', 'insister', 'boire');
  expect(dialogue()).toBe('nds-hans');
}
/** La soupe vidée sous la table, la chambre commune, les chants. */
function aLEtage(repas: 'semblant' | 'manger' = 'semblant'): void {
  aTable();
  suivre('voyageurs', 'personne', 'comptoir', 'asseoir');
  repondre(repas, 90);
  suivre('monter', 'entrer', 'taire', 'ecouter', 'fin');
}
const attendreEnHaut = () => { aller(8, 14, 1); agir('nds-paillasse-1', 'attendre'); };
function laCeremonie(): void {
  aLEtage();
  attendreEnHaut();
  suivre('regarder', 'ecouter', 'bouger', 'dormeurs', 'fin');
  expect(drapeau('nds-ceremonie')).toBe(true);
}
function auSanctuaire(): void {
  aller(16, 9);
  agir('nds-trappe', 'descendre');
  expect(get().scene?.id).toBe('nds-cave');
  aller(7, 7);
  if (!drapeau('nds-dalle-vue')) agir('nds-trainee-2', 'suivre');
  repondre('fin');
  aller(10, 7);
  agir('nds-dalle', 'descendre');
  expect(get().scene?.id).toBe('nds-sanctuaire');
  aller(3, 7);
}
const attendreLAube = () => { get().quitterLaScene('nds-auberge'); aller(8, 13); agir('nds-cheminee', 'attendre'); expect(dialogue()).toBe('nds-aube'); };

afterEach(() => { vi.restoreAllMocks(); });

describe('la route sous l’orage (NDS 03 à 05)', () => {
  it('qui ne s’arrête pas voit l’auberge à l’éclair, à 20 h 30', () => {
    aLAuberge();
    expect(entite('nds-hans')).toBeDefined();
  });
  it('qui s’arrête entend la chasse, et fuit par un Test (NDS 04 l.9)', () => {
    surLaRoute();
    suivre('abri', 'attendre', 'rester', 'fuir');
    expect(dialogue()).toBe('nds-fuite');
  });
  it('une fuite ratée ouvre le combat ; les deux meneurs tombés, les mutants testent leur Calme (NDS 04 l.11)', () => {
    surLaRoute();
    suivre('abri', 'attendre', 'rester');
    repondre('fuir', 99);
    repondre('combattre');
    naitreDOffice(banc.getState);
    lancerLeRoundDu(banc);
    const brises = () => [1, 2, 3, 4].map((i) => hasCondition(combattant(`nds-mutant-${i}`), 'brise'));
    const abattre = (id: string) => { frapper(banc, combattant(get().party[1].id), combattant(id), [1, ...Array<number>(60).fill(99)], MASSUE); draineCascade(banc.getState); vi.restoreAllMocks(); };
    abattre('nds-cornu');
    expect(brises()).toEqual([false, false, false, false]);
    abattre('nds-canide');
    expect(brises()).toEqual([true, true, true, true]);
  });
  it('un accident met le groupe à pied et retarde l’arrivée (NDS 05 l.5)', () => {
    surLaRoute();
    repondre('avancer');
    repondre('mener', 99);
    expect(drapeau('nds-accident')).toBe(true);
    suivre('marcher', 'approcher');
    expect(get().scene?.id).toBe('nds-auberge');
  });
});

describe('l’enceinte (NDS 06 l.7-73)', () => {
  it('la palissade s’escalade, et la bourse du passeur vaut 186 sous', () => {
    aLAuberge();
    const avant = bourse();
    aller(33, 21);
    agir('nds-bourse', 'fouiller');
    get().fenetreFermer('butin');
    expect(bourse() - avant).toBe(186);
    aller(4, 21);
    agir('nds-tas-de-bois', 'escalader');
    expect(get().partyPos).toMatchObject({ x: 6, y: 20 });
  });
  it('les chevaux s’enfuient ; le fenil, son mort, et Grat sur le toit', () => {
    aLAuberge();
    aller(23, 22);
    repondre('ecarter');
    expect(drapeau('nds-chevaux-enfuis')).toBe(true);
    repondre('fin');
    aller(24, 22);
    agir('nds-echelle', 'monter');
    aller(27, 24, 1);
    agir('nds-palefrenier', 'regarder');
    suivre('trappe', 'monter', 'combattre');
    vaincre();
    expect(drapeau('nds-grat-mort')).toBe(true);
  });
});

describe('la salle de bar (NDS 06 l.77-109)', () => {
  it('la tache de Hans, puis la conversation de la cuisine : le groupe peut frapper le premier', () => {
    aTable();
    suivre('voyageurs', 'observer', 'dire', 'suite', 'comptoir', 'degainer');
    vaincre();
    expect([drapeau('nds-hans-mort'), drapeau('nds-fagor-mort'), dialogue()]).toEqual([true, true, 'nds-apres-la-salle']);
  });
  it('deux doses endorment qui mange, le délai passé (NDS 06 l.103-105)', () => {
    aLEtage('manger');
    expect(get().party.map((h) => hasCondition(h, 'inconscient'))).toEqual([false, false]);
    attendreEnHaut();
    expect(get().party.map((h) => hasCondition(h, 'inconscient'))).toEqual([true, true]);
  });
  it('le goût étrange se nomme (NDS 06 l.99)', () => {
    aTable();
    suivre('voyageurs', 'personne', 'rester', 'gouter', 'nommer');
    expect(['nds-kurts', 'nds-sans-nom']).toContain(dialogue());
    expect(drapeau('nds-drogue-vue')).toBe(true);
  });
});

describe('la cérémonie (NDS 06 l.127-135, NDS 07)', () => {
  it('interrompue, les captifs saufs et l’idole brisée : l’aube innocente le groupe (NDS 09)', () => {
    laCeremonie();
    auSanctuaire();
    expect(dialogue()).toBe('nds-ceremonie');
    repondre('attaquer');
    expect(get().battle!.combatants.filter((c) => c.camp !== 'groupe' && !c.id.startsWith('structure-')).map((c) => c.id).sort()).toEqual(['nds-fagor-officiant', 'nds-grat-officiant', 'nds-hans-officiant', 'nds-otto-officiant', 'nds-wilhem']);
    vaincre();
    repondre('fin');
    aller(12, 3);
    agir('nds-tenancier', 'delier');
    repondre('fin');
    aller(9, 7);
    agir('nds-idole', 'briser');
    if (dialogue() === 'nds-gardien') { repondre('combattre'); vaincre(); repondre('fin'); agir('nds-idole', 'briser'); }
    expect(drapeau('nds-statue-brisee')).toBe(true);
    repondre('fin');
    const avant = px();
    attendreLAube();
    suivre('captifs', 'suivre');
    expect(px().map((n, i) => n - avant[i])).toEqual([180, 180]);
    expect(drapeau('nds-fin-innocents')).toBe(true);
  });
  it('regardée jusqu’au bout, le démon tue le culte puis se tourne vers le groupe', () => {
    laCeremonie();
    auSanctuaire();
    suivre('regarder', 'combattre');
    expect(get().battle!.combatants.some((c) => c.id === 'nds-demon-gardien')).toBe(true);
    expect([entite('nds-hans-officiant'), entite('nds-servante')]).toEqual([undefined, undefined]);
    vaincre();
    expect([drapeau('nds-demon-abattu'), dialogue()]).toEqual([true, 'nds-gardien-tombe']);
  });
  it('laissée à elle-même, le démon vient chercher le groupe avant l’aube', () => {
    laCeremonie();
    attendreEnHaut();
    expect([dialogue(), drapeau('nds-demon')]).toEqual(['nds-hurlements', true]);
    repondre('cacher');
    attendreEnHaut();
    repondre('combattre');
    vaincre();
    repondre('fin');
    attendreEnHaut();
    suivre('sanctuaire', 'suivre');
    expect(drapeau('nds-fin-innocents')).toBe(true);
  });
  it('avant la nuit, Wilhem garde l’idole ; une fois l’idole touchée, le culte monte chercher le groupe', () => {
    aLAuberge();
    auSanctuaire();
    suivre('suite', 'combattre');
    vaincre();
    aller(12, 3);
    agir('nds-tenancier', 'delier');
    repondre('fin');
    get().quitterLaScene('nds-auberge');
    aller(25, 25);
    agir('nds-foin', 'attendre');
    suivre('combattre');
    vaincre();
    expect(drapeau('nds-hans-mort')).toBe(true);
  });
});

describe('l’aube (NDS 08)', () => {
  it('sans preuve, la patrouille accuse', () => {
    aLAuberge();
    banc.setState({ flags: { ...get().flags, 'nds-ceremonie': true, 'nds-statue-brisee': true } });
    aller(25, 25);
    agir('nds-foin', 'attendre');
    suivre('raconter', 'rendre');
    expect(drapeau('nds-fin-accuses')).toBe(true);
  });
});
