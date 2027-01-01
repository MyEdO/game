/**
 * « Ce sont tes funérailles » (CSTF 05 à CSTF 11) sur le paquet RÉEL : l'après-midi du Jardin de Morr, par chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { ceSontTesFuneraillesCampaign } from '../campagnes';

let p: ReturnType<typeof ouvrirLAventure>;
/** Le groupe devant la grille, sa raison d'être là choisie. */
function aLaGrille(accroche = 'passage'): void {
  p = ouvrirLAventure(ceSontTesFuneraillesCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  p.aller(28, 42);
  p.suivre(accroche, 'fin');
}
/** Où l'on se tient pour toucher chaque chose. */
const DEVANT = { 'cst-banc': [25, 29], 'cst-porte-humble': [29, 5], 'cst-tas': [41, 35], 'cst-plaque-ledermann': [37, 13] } as const;
const toucher = (id: keyof typeof DEVANT, action: string): void => { p.aller(...(DEVANT[id] as readonly [number, number])); p.agir(id, action); };
const attendre = (moment: string): void => { toucher('cst-banc', 'attendre'); p.repondre(moment); };
/** 13 h 15 : la foule, puis les cortèges à 13 h 45. */
function auxCorteges(): void {
  attendre('m2');
  p.repondre('fin');
  attendre('m3');
  p.repondre('suite');
  expect(p.dialogue()).toBe('cst-corteges');
}
const fins = () => ['cst-fin-convenable', 'cst-fin-reveil', 'cst-fin-liche'].filter(p.drapeau);
const gain = (geste: () => void): number => { const avant = p.px()[0]; geste(); return p.px()[0] - avant; };

afterEach(() => { vi.restoreAllMocks(); });

describe('à midi (CSTF 09 l.9-13)', () => {
  it('Küster dit qu’il n’a pas d’ouvriers ; les trois hommes du fond s’en vont, et laissent un inconnu', () => {
    aLaGrille();
    p.parler('cst-kuster');
    p.suivre('aider', 'fin');
    toucher('cst-porte-humble', 'frapper');
    p.repondre('fin');
    p.parler('cst-kuster');
    p.suivre('ouvriers', 'fin');
    toucher('cst-porte-humble', 'frapper');
    p.suivre('faux', 'peur', 'fin', 'fin');
    expect([p.drapeau('cst-pilleurs-finis'), p.drapeau('cst-trois'), p.entite('cst-morri')]).toEqual([true, true, undefined]);
  });

  it('poussés à bout, ils se battent (CSTF 11 l.223)', () => {
    aLaGrille();
    toucher('cst-porte-humble', 'frapper');
    p.suivre('entrer', 'forcer');
    p.vaincre();
    expect(p.dialogue()).toBe('cst-cercueil-c');
  });
});

describe('avant le service (CSTF 09 l.15-61)', () => {
  it('Ute range son mouchoir, et sa « fille » est une tueuse que l’on rattrape', () => {
    aLaGrille('couturiere');
    attendre('m2');
    p.repondre('fin');
    p.parler('cst-ute');
    expect(gain(() => p.suivre('jeu', 'fin', 'payee', 'charme', 'fin'))).toBe(15);
    p.parler('cst-ute');
    p.suivre('petite', 'fin');
    p.parler('cst-willa');
    p.suivre('nom', 'prendre');
    expect(gain(() => p.vaincre())).toBe(30);
    expect([p.drapeau('cst-willa-prise'), p.drapeau('cst-ute-partie')]).toEqual([true, false]);
  });

  it('les contrebandiers suivis montrent le cercueil ; Weil et le prêtre l’endorment pour de bon', () => {
    aLaGrille('lettre');
    p.parler('cst-erwin');
    p.suivre('lettre', 'fin');
    auxCorteges();
    p.suivre('caveaux', 'regarder', 'laisser', 'fin');
    expect(p.drapeau('cst-m4')).toBe(true);
    toucher('cst-tas', 'regarder');
    p.suivre('chercher', 'regarder', 'suite', 'erwin', 'croit');
    expect(gain(() => p.repondre('fin'))).toBe(20);
    expect(p.drapeau('cst-doktor-regle')).toBe(true);
  });
});

describe('du service à cinq heures (CSTF 09 l.57-115)', () => {
  /** Rien n'est empêché jusqu'à l'éloge : le père Erwin est piqué, Christof aussi. */
  function toutLaisserFaire(): void {
    auxCorteges();
    p.suivre('rester');
    p.repondre('charme', 99);
    p.repondre('fin');
    attendre('m5');
    p.suivre('suite');
    p.repondre('honte', 99);
    p.suivre('suite', 'ute', 'ute');
    p.repondre('soigner', 99);
    p.suivre('suite', 'laisser', 'suite', 'suite', 'fin', 'suite', 'fin');
    expect(p.dialogue()).toBe('cst-seize-heures');
    expect([p.drapeau('cst-erwin-mal'), p.drapeau('cst-christof-mort'), p.drapeau('cst-willa-partie')]).toEqual([true, true, true]);
  }

  it('tout arrive comme prévu : Küster officie, un pilleur est pris au caveau, le Doktor se lève', () => {
    aLaGrille();
    toutLaisserFaire();
    p.suivre('caveau', 'attendre', 'fin');
    toucher('cst-plaque-ledermann', 'regarder');
    p.suivre('ouvrir', 'soulever', 'fin');
    expect(p.drapeau('cst-etranger-vu')).toBe(true);
    attendre('m8');
    p.suivre('pilleur', 'prendre');
    p.vaincre();
    p.repondre('bourse2');
    p.suivre('voir', 'chasser');
    p.vaincre();
    p.suivre('anneau', 'rendre', 'partir', 'bruit');
    expect(fins()).toEqual(['cst-fin-reveil']);
  });

  it('les contrebandiers pris, le Doktor reste sur l’autel ; la nuit tombe sur ses porteurs', () => {
    aLaGrille();
    auxCorteges();
    p.suivre('caveaux', 'frapper');
    p.vaincre();
    expect([p.drapeau('cst-b-saisi'), p.entite('cst-cercueil-a')?.pos]).toEqual([true, { x: 45, y: 48 }]);
    attendre('m5');
    p.suivre('suite', 'main', 'suite', 'ute', 'foule', 'main', 'courir');
    p.vaincre();
    p.suivre('suite', 'fin', 'fin', 'caveau', 'attendre2', 'rattraper');
    p.vaincre();
    expect([p.drapeau('cst-pilleurs-finis'), p.drapeau('cst-christof-pris'), p.drapeau('cst-corps-livre')]).toEqual([true, true, false]);
    p.repondre('fin');
    toucher('cst-plaque-ledermann', 'regarder');
    p.suivre('ouvrir', 'soulever', 'erwin', 'parole', 'fin');
    attendre('m8');
    p.suivre('calme', 'suite', 'bourse2', 'suite', 'greta', 'suite', 'partir', 'paix');
    expect(fins()).toEqual(['cst-fin-convenable']);
  });

  it('Christof reçoit son maître : quelqu’un ouvre les yeux sous une maison bien tenue (CSTF 10 l.15)', () => {
    aLaGrille('saumure');
    auxCorteges();
    p.suivre('pousser');
    toucher('cst-tas', 'regarder');
    p.suivre('chercher', 'fin');
    p.parler('cst-ute');
    p.suivre('jeu', 'fin', 'payee', 'charme', 'fin');
    p.parler('cst-ute');
    p.suivre('petite', 'fin');
    p.parler('cst-willa');
    p.suivre('nom', 'partir', 'fin');
    attendre('m5');
    p.suivre('suite', 'garde', 'suite', 'paix2', 'place', 'fin', 'fin');
    p.suivre('caveau', 'parler', 'livrer', 'aider');
    expect(p.drapeau('cst-corps-livre')).toBe(true);
    attendre('m8');
    p.suivre('calme', 'suite', 'faveur', 'suite');
    expect(fins()).toEqual(['cst-fin-liche']);
  });
});
