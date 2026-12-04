// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { planche } from './planche';

/** Les modules du kit et leurs exports : tout module de `hotes/kit/` hors tests et outils de test, hors la planche et hors les outils de
 *  peinture (`peinture.ts`), qui ne rendent aucune pièce. */
const modules = import.meta.glob<Record<string, unknown>>(['./*.ts', '!./*.test.ts', '!./*.testkit.ts', '!./planche.ts', '!./peinture.ts'], { eager: true });
/** Les exports du kit qui ne rendent aucune pièce : l'échappement, « de » élidé, l'attribut d'aperçu, celui du relevé,
 *  les textures, les survols, la place d'un rectangle, l'échelle de la scène, le filtre des listes à choisir et la
 *  préférence de mouvement réduit. */
const OUTILS = new Set(['esc', 'de', 'apercuDe', 'releve', 'poserLesTextures', 'installerLesSurvols', 'gloserAvec', 'place', 'ajusterLaScene', 'installerLesListesAChoisir', 'mouvementReduit']);
const primitives = Object.values(modules).flatMap((m) => Object.entries(m).filter(([n, v]) => typeof v === 'function' && !OUTILS.has(n)).map(([n]) => n));

describe('la planche du kit', () => {
  const page = document.createElement('div');
  page.innerHTML = planche();

  it.each(primitives)('montre la primitive %s', (n) => {
    expect(page.querySelector(`[data-primitive="${n}"]`)).not.toBeNull();
  });

  it('nomme chaque primitive d’un nom que nulle autre ne porte', () => {
    expect(new Set(primitives).size).toBe(primitives.length);
  });
});
