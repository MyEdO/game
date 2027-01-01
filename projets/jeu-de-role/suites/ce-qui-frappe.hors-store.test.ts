/**
 * « Ce qui frappe » (CQF 06 à CQF 08) sur le paquet RÉEL : l'épave, le hameau et la nuit aux saules. #5922
 */
import { describe, expect, it } from 'vitest';
import { hasCondition } from '../../../src/engine/conditions';
import { toBrass } from '../../../src/engine/money';
import { partyMoneyTotal } from '../../../src/noyau/bourseFlow';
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
const [auBanc, auHameau, auxSaules, devantLeDoigt] = [jusqu.auBanc, jusqu.auHameau, jusqu.auxSaules, jusqu.devantLeDoigt].map(rouvrir);
const scene = () => p.get().scene?.id;

const bourse = () => toBrass(partyMoneyTotal(p.get));

describe('l’épave et le hameau (CQF 07)', () => {
  it('la remorque d’un bateau de patrouille vaut cinq couronnes (CQF 07 l.41)', () => {
    auHameau();
    const avant = bourse();
    p.aller(29, 18);
    p.parler('cqf-intendant');
    p.suivre('bateau', 'lire', 'accepter');
    expect(bourse() - avant).toBe(5 * 240);
    expect(p.entite('cqf-yevgeni-taverne')).toBeUndefined();
  });
  it('la pieuvre au quart blessée lâche prise (CQF 07 l.45)', () => {
    auBanc();
    p.aller(24, 15);
    p.agir('cqf-epave', 'monter');
    p.suivre('partir', 'combattre');
    p.vaincre();
    expect(p.dialogue()).toBe('cqf-bete-chassee');
  });
});

describe('la nuit aux saules (CQF 08)', () => {
  it('le doigt des morts donne la Vision des morts à qui ne cille pas (CQF 08 l.169)', () => {
    devantLeDoigt();
    p.repondre('tendre');
    expect(p.get().party.map(voitLesMorts)).toEqual([true, true]);
  });
  it('tous cillent : Yevgeni regarde à leur place, à bord ou au hameau (CQF 08 l.169)', () => {
    devantLeDoigt();
    p.repondre('tendre', 99);
    expect(p.get().party.map((h) => hasCondition(h, 'panique'))).toEqual([true, true]);
    p.repondre('yevgeni');
    expect(p.dialogue()).toBe('cqf-yevgeni-voit');
    devantLeDoigt(false);
    p.repondre('tendre', 99);
    p.suivre('homme', 'hameau');
    p.aller(11, 19);
    p.parler('cqf-yevgeni-taverne');
    p.suivre('oeil', 'nuit', 'jour');
    expect(p.drapeau('cqf-vision')).toBe(true);
  });
  it('des coups ignorés crèvent une planche ; sans charpentier, la barge s’échoue (CQF 08 l.13-18)', () => {
    auxSaules();
    p.suivre('dormir', 'ignorer', 'reparer', 'encore', 'suite');
    expect([p.drapeau('cqf-planche-cedee'), p.drapeau('cqf-echouee'), p.dialogue()]).toEqual([true, true, 'cqf-coups']);
  });
  it('les morts chassés, les pirates abordent, et qui se rend finit dans leur prison (CQF 08 l.82)', () => {
    auxSaules();
    p.suivre('garde', 'parler', 'code', 'refuser');
    expect(p.dialogue()).toBe('cqf-refus');
    p.suivre('tenir', 'sentir', 'suite', 'lui', 'autour', 'eau', 'suite', 'frapper', 'chasser', 'partir', 'rendre', 'fin');
    expect([scene(), p.drapeau('cqf-pris')]).toEqual(['cqf-ile', true]);
  });
});
