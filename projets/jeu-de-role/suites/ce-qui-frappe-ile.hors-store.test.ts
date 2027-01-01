/**
 * « Ce qui frappe » (CQF 09) sur le paquet RÉEL : l'île des pirates et les morts délivrés, par chacune de ses fins. #5922
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { imposerLesD100 } from '../../../src/noyau/battleRng.testkit';
import { heros, ouvrirLAventure } from '../../../src/noyau/aventureJouee.testkit';
import { ceQuiFrappeCampaign } from '../campagnes';
import * as jusqu from './ceQuiFrappe.testkit';

const { voitLesMorts } = jusqu;
let p: ReturnType<typeof ouvrirLAventure>;
/** Rouvre la partie, puis la marche par `etape`. */
const rouvrir = (etape: (q: jusqu.Marcheur, yevgeni?: boolean) => void) => (yevgeni?: boolean): void => {
  p = ouvrirLAventure(ceQuiFrappeCampaign, [heros('Un', 1, 'voleur'), heros('Deux', 2, 'soldat')]);
  etape(p, yevgeni);
};
const [auxSaules, surLIle] = [jusqu.auxSaules, jusqu.surLIle].map(rouvrir);

/** Par la falaise, jusqu'à l'autel, sans un bruit. */
function devantLeCrane(): void {
  surLIle();
  p.repondre('grimper');
  p.aller(33, 25);
  if (p.dialogue() === 'cqf-campement') p.repondre('fin');
  p.aller(32, 21);
  p.repondre('entrer');
  p.agir('cqf-autel', 'approcher');
  expect(p.dialogue()).toBe('cqf-crane');
}
function apresLaCavalerie(...fin: string[]): void {
  p.suivre('suite', 'attendre', ...fin);
  expect(p.dialogue()).toBe('cqf-adieux');
  p.suivre('suite', 'suite', 'ombre', 'fin', 'rendre', 'fin');
}
const fins = () => ['cqf-fin-delivres', 'cqf-fin-meinard', 'cqf-fin-crane'].filter(p.drapeau);

afterEach(() => { vi.restoreAllMocks(); });

describe('l’île (CQF 09)', () => {
  it('le crâne étouffé dans son velours ne réveille personne ; Meinard s’enfuit (CQF 09 l.101-103, l.178)', () => {
    devantLeCrane();
    p.repondre('envelopper');
    imposerLesD100(99);
    p.repondre('attendre');
    vi.restoreAllMocks();
    expect(p.dialogue()).toBe('cqf-sommeil');
    p.repondre('regarder');
    apresLaCavalerie('laisser', 'revenir');
    expect(p.get().party.some(voitLesMorts)).toBe(false);
    expect(fins()).toEqual(['cqf-fin-meinard']);
  });
  it('le crâne brisé sur place réveille le campement ; les morts arrivent aux Rounds 8 et 12 (CQF 09 l.107, l.146)', () => {
    devantLeCrane();
    p.suivre('ecraser', 'combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('cqf-cavalerie');
    p.suivre('suite', 'attendre');
    p.suivre('chercher', 'courir');
    if (p.get().battle) p.vaincre();
    expect([p.drapeau('cqf-meinard-mort'), p.dialogue()]).toEqual([true, 'cqf-adieux']);
    p.suivre('suite', 'suite', 'ombre', 'fin', 'garder', 'fin');
    expect(fins()).toEqual(['cqf-fin-delivres']);
  });
  it('des portes barrées hâtent les morts ; les pourparlers aussi (CQF 09 l.107)', () => {
    devantLeCrane();
    p.suivre('ecraser', 'barricader', 'tenir');
    p.vaincre();
    expect(p.dialogue()).toBe('cqf-cavalerie');
    devantLeCrane();
    p.suivre('ecraser', 'parler', 'conter', 'combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('cqf-cavalerie');
  });
  it('qui se rend est délivré par les morts (CQF 09 l.113)', () => {
    devantLeCrane();
    p.suivre('ecraser', 'rendre', 'attendre');
    expect(p.dialogue()).toBe('cqf-la-barre-se-leve');
    p.repondre('sortir');
    apresLaCavalerie('laisser', 'revenir');
  });
  it('jeté au fleuve, le crâne coule entier (CQF 09 l.101)', () => {
    devantLeCrane();
    p.repondre('emporter');
    p.aller(34, 36);
    p.agir('cqf-bord-sud', 'bord');
    p.suivre('jeter', 'ile', 'partir');
    apresLaCavalerie('laisser', 'revenir');
    expect(fins()).toEqual(['cqf-fin-crane']);
  });
  it('fuir jusqu’à la barge mène aux morts (CQF 09 l.136-140)', () => {
    devantLeCrane();
    p.suivre('ecraser', 'fuir');
    expect(p.get().battle).toBeNull();
    p.aller(33, 36);
    expect(p.dialogue()).toBe('cqf-cavalerie');
  });
  it('la mâchoire brisée, Meinard veille ; pris en otage, il retient ses hommes (CQF 09 l.11, l.72-74)', () => {
    surLIle();
    p.repondre('tour');
    p.repondre('accoster');
    p.aller(7, 22);
    p.agir('cqf-kaye', 'monter');
    p.suivre('cabine', 'briser');
    p.repondre('fin');
    p.aller(7, 22);
    p.agir('cqf-kaye', 'monter');
    p.repondre('amarres');
    p.aller(12, 21);
    if (p.dialogue() === 'cqf-insomniaque') p.repondre('cacher');
    p.aller(32, 21);
    expect(p.dialogue()).toBe('cqf-campement');
    p.repondre('fin');
    p.aller(31, 21);
    p.repondre('entrer');
    p.suivre('qui', 'morts', 'otage', 'briser', 'combattre');
    p.vaincre();
    p.suivre('suite', 'attendre', 'chercher', 'courir');
    expect(p.dialogue()).toBe('cqf-accule');
    p.repondre('combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('cqf-adieux');
  });
  it('un pirate réveillé se bat ; deux compagnons de chambrée (CQF 09 l.34)', () => {
    surLIle();
    p.repondre('grimper');
    p.aller(30, 20);
    expect(p.dialogue()).toBe('cqf-campement');
    p.repondre('fin');
    p.aller(30, 14, 0, 99);
    p.vaincre();
    expect(p.drapeau('cqf-case-1-morts')).toBe(true);
  });
  it('les prisonniers s’évadent par la barre de leur porte (CQF 09 l.40, l.113)', () => {
    auxSaules();
    p.suivre('garde', 'ignorer', 'echouer', 'suite', 'ignorer-encore', 'partir', 'rendre', 'fin');
    p.suivre('epaule', 'sortir');
    p.aller(44, 15);
    expect(p.drapeau('cqf-evades')).toBe(true);
  });
});
