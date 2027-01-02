/** L'entache d'un intrigant démasqué dure jusqu'à sa levée. HEPG 52 l.11-13 ; SWC 07 l.179-181 ; MyEdO/game#7489 */
import { describe, expect, it } from 'vitest';
import { methodesDIntrigue } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import { MINUTES_PER_DAY } from '../engine/clock';
import { drDesEffets } from '../engine/porteeDUnTest';
import { deFixe } from '../engine/dice.testkit';
import { applyOps } from '../engine/ops';
import { ouvrirLeBanc } from './banc.testkit';

const CAT = catalogueDuProcessus();

describe('l’intrigant démasqué (HEPG 52 l.11-13)', () => {
  it.each(methodesDIntrigue.map((m) => [m.id, m] as const))('« %s » : son malus passe un an et l’aventure, puis se lève', (_, { demasque }) => {
    const heros = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 1, id: 'A' });
    const ctx = { auteurId: null, idNeuf: idsDeTest, rng: deFixe(1), catalogue: CAT, now: 0 };
    applyOps(heros, demasque, ctx);
    const banc = ouvrirLeBanc({ graine: 11, desFixes: true, etat: { party: [heros], screen: 'interlude', bank: [] } });
    const enCours = () => banc.getState().party[0];
    const malus = (contexte?: 'intrigue') => drDesEffets(enCours(), { contexte }, CAT).map((l) => l.dr);
    expect([malus('intrigue'), malus()]).toEqual([[-1], []]);

    banc.actions.avancerLHorloge(365 * MINUTES_PER_DAY);
    banc.actions.ouvrirLInterlude(1);
    expect(malus('intrigue')).toEqual([-1]);

    const pose = demasque.flatMap((o) => (o.op === 'testMod' && o.effet ? [o.effet] : []));
    applyOps(enCours(), pose.map((effet) => ({ op: 'leverLEffetDurable' as const, effet })), ctx);
    expect(malus('intrigue')).toEqual([]);
  });
});
