import { describe, it, expect } from 'vitest';
import { ICON_FAMILIES } from './_registry.generated';
import { ICON_DEFS } from './index';

const ALL = ICON_FAMILIES.flat();
/** Le dessin d'une icône, tracé nu ou pièce peinte. */
const dessin = (d: (typeof ALL)[number]) => d.trace ?? d.svg;

describe('registre d’icônes (src/data/schemas/icons/defs)', () => {
  it('a des ids uniques', () => {
    const seen = new Set<string>();
    for (const d of ALL) {
      expect(seen.has(d.id), `id en double : ${d.id}`).toBe(false);
      seen.add(d.id);
    }
    expect(Object.keys(ICON_DEFS).length).toBe(ALL.length);
  });

  it('nomme chaque icône `famille/nom` en kebab-case', () => {
    const kebab = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)*\/[a-z][a-z0-9]*(?:-[a-z0-9]+)*$/;
    for (const d of ALL) expect(d.id, d.id).toMatch(kebab);
  });

  it('a un label FR non vide pour chaque def', () => {
    for (const d of ALL) expect(d.label.trim().length, d.id).toBeGreaterThan(0);
  });

  it('ne contient AUCUNE couleur en dur : `fill`, `stroke` et `stop-color` nomment `currentColor`, `none` ou un jeton `var(--…)`', () => {
    const couleur = /^(?:currentColor|none|var\(--[a-z0-9-]+\))$/;
    for (const d of ALL) {
      expect(dessin(d), `${d.id} : couleur hex interdite`).not.toMatch(/#[0-9a-fA-F]{3,8}/);
      for (const m of dessin(d).matchAll(/(?:fill|stroke|stop-color)="([^"]+)"/g)) expect(m[1], `${d.id} : ${m[0]}`).toMatch(couleur);
    }
  });

  it('a un fragment svg non vide (paths dans le viewBox 24×24)', () => {
    for (const d of ALL) expect(dessin(d), d.id).toMatch(/<(path|circle|ellipse|rect|line|polyline|polygon|g)[\s>]/);
  });

  it('laisse nu chaque tracé (`trace`) : ni peinture, ni bouts, ni style, que la primitive qui l’affiche pose', () => {
    for (const d of ALL) if (d.trace !== undefined) expect(d.trace, d.id).not.toMatch(/\s(?:fill|stroke|stroke-linecap|stroke-linejoin|style|opacity)=/);
  });
});
