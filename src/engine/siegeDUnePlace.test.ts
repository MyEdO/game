/**
 * LE SIÈGE D'UNE PLACE, moteur pur (MyEdO/game#7708).
 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { CONDITIONS_DE_REDDITION, consent, mortsAuCamp, resistanceDe, tiendraJusquALaFaim, vivresApres } from './siegeDUnePlace';

const cat = catalogueDuProcessus();

describe('les vivres d’une place', () => {
  it('enfermée, chaque bouche mange une ration par jour, et chaque jour non couvert compte à la faim', () => {
    const siege = { rations: 40, enfermee: true } as const;
    expect(vivresApres(siege, { hommes: 10, bouches: 10, jours: 3, reserve: 28 })).toEqual({ rations: 10, enfermee: true });
    expect(vivresApres(siege, { hommes: 10, bouches: 10, jours: 4, reserve: 28 })).toEqual({ rations: 0, enfermee: true });
    expect(vivresApres(siege, { hommes: 10, bouches: 12, jours: 5, reserve: 28 })).toEqual({ rations: 0, enfermee: true, faim: 2 });
    expect(vivresApres({ ...siege, rations: 0, faim: 2 }, { hommes: 10, bouches: 10, jours: 1, reserve: 28 })?.faim).toBe(3);
  });

  it('libre, elle regagne ses vingt-huit jours, une ration par homme et par jour, et sa faim passe', () => {
    expect(vivresApres({ rations: 0, faim: 3, offre: 'pillage' }, { hommes: 10, bouches: 10, jours: 8, reserve: 28 })).toEqual({ rations: 80 });
    expect(vivresApres({ rations: 200 }, { hommes: 10, bouches: 10, jours: 8, reserve: 28 })).toBeUndefined();
    expect(vivresApres(undefined, { hommes: 10, bouches: 10, jours: 8, reserve: 28 })).toBeUndefined();
  });
});

describe('ce que tient une garnison', () => {
  const place = { hommes: 10, bouches: 10, reserve: 28, secours: false, intenable: false };
  const consenties = (resistance: number) => CONDITIONS_DE_REDDITION.filter((c) => consent(resistance, c, cat));

  it('ses jours de vivres, ou moins ceux de sa faim ; des secours l’affermissent, des murs intenables l’ébranlent', () => {
    expect(resistanceDe(undefined, place, cat)).toBe(28);
    expect(resistanceDe(undefined, { ...place, bouches: 20 }, cat)).toBe(14);
    expect(resistanceDe(undefined, { ...place, reserve: 56 }, cat), 'un grenier double ses jours').toBe(56);
    expect(resistanceDe({ rations: 0, faim: 3 }, place, cat)).toBe(-3);
    expect(resistanceDe({ rations: 0, faim: 3 }, { ...place, secours: true }, cat)).toBe(11);
    expect(resistanceDe(undefined, { ...place, intenable: true }, cat)).toBe(21);
  });

  it('elle consent aux conditions de plus en plus dures à mesure qu’elle faiblit', () => {
    expect([8, 7, 0, -4].map(consenties)).toEqual([[], ['libreSortie'], ['libreSortie', 'prisonniers'], ['libreSortie', 'prisonniers', 'pillage']]);
  });
});

describe('ce que coûte un camp', () => {
  it('la maladie prend un homme sur vingt par semaine, un sur dix en hiver', () => {
    expect([mortsAuCamp(100, 1, false, cat), mortsAuCamp(100, 1, true, cat), mortsAuCamp(100, 2, true, cat), mortsAuCamp(100, 0, true, cat)]).toEqual([5, 10, 19, 0]);
  });

  it('un camp trop juste ne tient pas jusqu’à la faim', () => {
    const siege = { defenseurs: 100, jours: 28, faimJours: 2, hiver: false, parSemaine: 8 };
    expect(tiendraJusquALaFaim({ ...siege, assiegeants: 100 }, cat)).toBe(false);
    expect(tiendraJusquALaFaim({ ...siege, assiegeants: 120 }, cat)).toBe(true);
    expect(tiendraJusquALaFaim({ ...siege, assiegeants: 120, hiver: true }, cat)).toBe(false);
  });
});
