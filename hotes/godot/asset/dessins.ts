/**
 * LE CATALOGUE DES DESSINS (#3935) : par type d'élément dessiné (`icone`, `fond`, `paysage`, `src/hote/elements.ts`), le
 * cadre de ses dessins et chaque dessin de son registre par son id (`src/data/schemas/icons`, `src/data/schemas/fonds`,
 * `src/data/schemas/paysages`), les icônes en deux parts : leurs pièces peintes (`dessins`) et leurs tracés nus
 * (`traces`), avec la peinture et le trait par défaut dont `dessin.gd` peint un tracé (ceux de `picto`,
 * `hotes/kit/kit.ts`) ; les cadres de panneau (`src/data/schemas/cadres`), avec les tranches de chacun ; et les
 * motifs de carte (`src/data/schemas/motifs`, #5627), avec leurs teintes, les jetons `--carte-*` du kit
 * (`hotes/kit/jetons.css`, #5626), et les proportions des armes que la carte trace (`HERALDIQUE_DE_LA_CARTE`, #5985) ; et le décor de la carte (`decor`, #5630), au cadre de la carte (`CADRE`) et aux mêmes
 * teintes, sans dessin à lui : ses aplats et ses tracés sont les fragments que le noyau compose (`decorDuPlan`) ; et le
 * document SVG de chaque emblème de la garde-robe (`embleme`, #5638), complet, couleurs comprises. La construction le dépose une fois dans le projet (`construire.mjs`,
 * `res://art/dessins.json`) : une vue ne nomme un dessin que par son id, `projet/scripts/dessin.gd` le trace ; un style
 * du thème nomme son cadre, `projet/scripts/cadre.gd` le trace.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  CADRE,
  CADRE_DES_CADRES,
  CADRE_DES_FONDS,
  CADRE_DES_ICONES,
  CADRE_DES_MOTIFS,
  CADRE_DES_PAYSAGES,
  CADRES,
  COUCHES_DE_PAYSAGE,
  DESSINS_DES_MOTIFS,
  FONDS,
  ICON_DEFS,
  gardeRobe,
} from '../../../src/noyau/index';
import { PEINTURE_DU_PICTO, TRAIT_DU_PICTO } from '../../kit/kit';
import { HERALDIQUE_DE_LA_CARTE } from '../../../src/hote/projection';

export const JETONS_CSS = fileURLToPath(new URL('../../kit/jetons.css', import.meta.url));

const dessinsDe = (registre: Record<string, { id: string; svg: string }>) => Object.fromEntries(Object.values(registre).map((d) => [d.id, d.svg]));
/** Les icônes du registre en deux parts disjointes, par id : les pièces peintes (`dessins`) et les tracés nus (`traces`). */
const iconesDe = (registre: typeof ICON_DEFS) => {
  const icones = Object.values(registre);
  return {
    dessins: Object.fromEntries(icones.flatMap((d) => (d.svg === undefined ? [] : [[d.id, d.svg]]))),
    traces: Object.fromEntries(icones.flatMap((d) => (d.trace === undefined ? [] : [[d.id, d.trace]]))),
  };
};

/** Les jetons `--carte-*` du `:root` de `css` : nom sans ses tirets de tête → couleur hex ; une valeur non hex est refusée. */
export function teintesDuKit(css: string): Record<string, string> {
  const racine = /:root\s*\{([^}]*)\}/.exec(css);
  if (!racine) throw new Error('jetons.css : aucun bloc `:root`');
  return Object.fromEntries([...racine[1].matchAll(/--(carte-[a-z0-9-]+)\s*:\s*([^;]+);/g)].map(([, jeton, valeur]) => {
    const couleur = valeur.trim();
    if (!/^#(?:[0-9a-fA-F]{3}){1,2}$/.test(couleur)) throw new Error(`jetons.css : le jeton --${jeton} n'est pas une couleur hex (${couleur})`);
    return [jeton, couleur];
  }));
}

export const figerLesDessins = () => {
  const teintes = teintesDuKit(readFileSync(JETONS_CSS, 'utf8'));
  return {
    icone: { ...CADRE_DES_ICONES, peinture: PEINTURE_DU_PICTO, trait: TRAIT_DU_PICTO, ...iconesDe(ICON_DEFS) },
    fond: { ...CADRE_DES_FONDS, dessins: dessinsDe(FONDS) },
    paysage: { ...CADRE_DES_PAYSAGES, dessins: dessinsDe(COUCHES_DE_PAYSAGE) },
    cadre: { ...CADRE_DES_CADRES, dessins: dessinsDe(CADRES), tranches: Object.fromEntries(Object.values(CADRES).map((c) => [c.id, c.tranches])) },
    motif: { ...CADRE_DES_MOTIFS, teintes, dessins: DESSINS_DES_MOTIFS, heraldique: HERALDIQUE_DE_LA_CARTE },
    decor: { largeur: CADRE.w, hauteur: CADRE.h, teintes },
    embleme: { dessins: Object.fromEntries(gardeRobe.flatMap((e) => (e.kind === 'embleme' ? [[e.id, e.svg]] : []))) },
  };
};
