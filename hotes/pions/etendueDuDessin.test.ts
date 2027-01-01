import { describe, expect, it } from 'vitest';
import { pointsDuDessin } from './etendueDuDessin';

const boite = (svg: string) => { const p = pointsDuDessin(svg); return [0, 1].flatMap((axe) => [Math.min(...p.map((c) => c[axe])), Math.max(...p.map((c) => c[axe]))]).map((x) => Math.round(x * 10) / 10 + 0); };

describe('l’étendue d’un dessin', () => {
  it('suit les lignes, les courbes et les pas relatifs d’un chemin', () => {
    expect(boite('<path d="M0,0H10V-20L-5,3Z"/>')).toEqual([-5, 10, -20, 3]);
    expect(boite('<path d="M1,1l4,0l0,6"/>')).toEqual([1, 5, 1, 7]);
    expect(boite('<path d="M0,0C0,-8 6,-8 6,0"/>')).toEqual([0, 6, -8, 0]);
  });
  it('porte chaque forme sous les transformations qui la tiennent, et elles seules', () => {
    expect(boite('<g transform="translate(10,0) scale(2)"><path d="M0,0L3,4"/></g><path d="M0,0L1,1"/>')).toEqual([0, 16, 0, 8]);
    expect(boite('<path transform="rotate(90)" d="M0,0L0,-10"/>')).toEqual([0, 10, 0, 0]);
  });
});
