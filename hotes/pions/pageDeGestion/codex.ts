/** Le Compendium d'une page de gestion. */
import type { ZonesDeLEcran } from '../../../src/hote/ecran/zones';
import { termeCherche } from '../../kit/compendiumDeScene';
import { monterLeGabarit } from '../../kit/gabarits';
import { surUneColonne, type Cadre } from './cadre';
import type { Gestion } from './tenue';
import type { Vue } from './vue';

/** Montre le Compendium des zones `z` de la vue `v` ; sur une colonne, l'entrée qui vient de s'ouvrir vient en vue ; une recherche neuve referme l'Index. */
export function dessinerLeCodex(g: Gestion, v: Vue, z: Partial<ZonesDeLEcran>, c: Cadre): void {
  const lue = JSON.stringify(z['compendium.fiche']?.[0] ?? null);
  const neuve = !!g.codex && g.codex.lue !== lue;
  const cherchee = termeCherche(z), tenue = g.codex?.tenue ?? {};
  if (cherchee && cherchee !== g.codex?.cherchee) tenue.index = false;
  g.codex = { vue: v, tenue, lue, cherchee };
  c.poser(monterLeGabarit('compendiumDeScene', { zones: z, tenue }, g.dessins), () => {
    if (neuve && surUneColonne()) g.vue.querySelector('.gs-lue > :last-child')?.scrollIntoView({ block: 'start' });
  }, { sansCoin: true, garder: true });
}
