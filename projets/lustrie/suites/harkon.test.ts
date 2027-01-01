/** Luthor Harkon : on le sert ou on l'arrête, les gens des ports le racontent, et Santa Magritta prise ferme jusqu'à ce qu'on la reprenne.
 *  Lustria 29 l.25-37 ; MyEdO/game#8124 */
import { describe, expect, it } from 'vitest';
import { evalCondition } from '../../../src/engine/conditionsDuFlux';
import { conditionCtxDe } from '../../../src/noyau/bourseFlow';
import { commerceDuLieu } from '../../../src/noyau/worldMap';
import { auLarge, lieu } from './grandLarge.testkit';
import { armee, auCran, AXLOTL, cran, CRANS, faction, HARKON, MAGRITTA, PILIERS, PLACE, promis, QUAI, tenir, VOLONTAIRES } from './harkon.testkit';

describe('Luthor Harkon', () => {
  it('chaque cran de sa politique se raconte dans les trois ports du sud', () => auLarge((x) => {
    for (const [scene, qui] of [[PLACE, 'nuno'], ['l-auberge-gravesend', 'diogo'], ['la-maison-des-etrangers', 'maud']]) {
      for (const c of CRANS) {
        auCran(x, c);
        x.parler(scene, qui);
        expect(x.reponses().filter((r) => CRANS.includes(r.slice(2))), `${qui}, ${c}`).toEqual([`r-${c}`]);
        x.repondre(`r-${c}`);
        expect(x.s().dialogue?.nodeId).toBe(`harkon-${c}`);
        x.clore();
      }
    }
  }), 60_000);

  it('Black Jens n’achète que quand l’empereur cherche ; une plaque vaut trois cent vingt couronnes d’or, et Harkon lève son armée', () => auLarge((x) => {
    x.recevoir('plaque-sacree');
    x.parler(QUAI, 'black-jens');
    expect(x.reponses()).not.toContain('r-cherche');
    x.clore();
    auCran(x, 'chercher');
    expect(x.gain(() => { x.parler(QUAI, 'black-jens', 'r-cherche', 'r1', 'r1'); x.clore(); })).toBe(320 * 240);
    expect([x.porte('plaque-sacree'), cran(x)]).toEqual([0, 'lever']);
  }), 60_000);

  it('Santa Magritta prise n’a plus ni marché ni toit, Nuno en emmène le groupe ; reprise, elle rouvre', () => auLarge((x) => {
    const auberge = lieu(MAGRITTA).services!.find((v) => v.id === 'l-auberge-du-phare')!;
    const ouverte = () => [commerceDuLieu(lieu(MAGRITTA), conditionCtxDe(x.s())), evalCondition(auberge.when!, conditionCtxDe(x.s()))];
    x.poser(MAGRITTA);
    expect(ouverte()).toEqual([true, true]);
    tenir(x, MAGRITTA, HARKON);
    expect(ouverte()).toEqual([false, false]);
    for (const qui of ['elcano', 'ines', 'renzo']) { x.parler(PLACE, qui); expect(x.s().dialogue?.nodeId, qui).toBe('prise'); x.clore(); }
    x.parler(PLACE, 'nuno', 'r1');
    expect(x.ici()).toBe('playa');
    tenir(x, MAGRITTA, MAGRITTA);
    expect(ouverte()).toEqual([true, true]);
    x.parler(PLACE, 'elcano');
    expect(x.s().dialogue?.nodeId).toBe('accueil');
  }), 60_000);

  it('une promesse faite avant que l’armée soit debout ne rapporte rien tant qu’elle n’est pas battue', () => auLarge((x) => {
    auCran(x, 'lever');
    x.recevoir('ration', 60);
    x.parler(PLACE, 'elcano', 'r-armee', 'r1');
    x.clore();
    expect([promis(x, 'tenir-axlotl'), faction(x)]).toEqual([true, null]);
    x.poser(AXLOTL);
    x.parler(PILIERS, 'edda', 'r-armee', 'r1', 'r1');
    x.clore();
    expect([armee(x), promis(x, 'tenir-axlotl'), faction(x), x.s().flags.harkon_battu ?? false]).toEqual([[], true, VOLONTAIRES, false]);
  }), 60_000);

  it('une promesse faite au gouverneur se retire chez lui, même sans s’être engagé auprès d’Edda ; qui sert déjà quelqu’un ne la fait pas', () => auLarge((x) => {
    auCran(x, 'lever');
    x.parler(PLACE, 'elcano', 'r-armee', 'r1');
    x.clore();
    auCran(x, 'rassembler');
    x.parler(PLACE, 'elcano', 'r-partir');
    x.clore();
    expect(promis(x, 'tenir-axlotl')).toBe(false);
    x.parler(PLACE, 'elcano');
    expect(x.reponses()).not.toContain('r-partir');
    x.clore();
    auCran(x, 'lever');
    x.jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'changerDeFaction', faction: { id: MAGRITTA } }] });
    x.parler(PLACE, 'elcano', 'r-armee');
    expect(x.reponses()).toEqual(['r-seigneur', 'r2']);
  }), 60_000);

  it('Santa Magritta prise, Diogo et Maud le disent ; ils ne l’annoncent plus', () => auLarge((x) => {
    auCran(x, 'regner');
    tenir(x, AXLOTL, HARKON);
    tenir(x, MAGRITTA, HARKON);
    for (const [scene, qui] of [['l-auberge-gravesend', 'diogo'], ['la-maison-des-etrangers', 'maud']]) {
      x.parler(scene, qui);
      expect(x.reponses().filter((r) => ['r-regner', 'r-suivante', 'r-prise'].includes(r)), qui).toEqual(['r-prise']);
      x.repondre('r-prise');
      x.clore();
    }
  }), 60_000);

  it('à terre à Axlotl, on se réveille à la Nouvelle-Bechafen, délié de sa promesse', () => auLarge((x) => {
    auCran(x, 'lever');
    x.poser(AXLOTL);
    x.parler(PILIERS, 'edda', 'r-armee', 'r1', 'r1');
    x.clore();
    expect(faction(x)).toBe(VOLONTAIRES);
    x.jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: x.s().party[0].wounds.current }, { op: 'condition', id: { id: 'inconscient' }, value: 1 }] });
    x.j.sansDecision(null);
    expect([x.ici(), promis(x, 'tenir-axlotl'), faction(x)]).toEqual(['nouvelle-bechafen', false, null]);
  }), 60_000);

  it('qui sert déjà quelqu’un ne s’engage pas', () => auLarge((x) => {
    auCran(x, 'lever');
    x.jouer({ type: 'ops', on: 'groupe', ops: [{ op: 'changerDeFaction', faction: { id: MAGRITTA } }] });
    x.parler(PILIERS, 'edda', 'r-armee');
    expect(x.reponses()).toEqual(['r-seigneur', 'r2']);
  }), 60_000);
});
