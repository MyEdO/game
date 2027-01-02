import { nommerChamps } from './meta';
/**
 * SPÉCIAL d'un jeu de taverne (`tavernGames.json › specials[]`, `defs/lieux/tavernGames.ts`) : le nœud que le concept
 * du lexique des structures porte (`interne/poses.ts`, #3012). NADJ 60 l.19.
 */
import { z } from 'zod';
import { enumNomme } from './valeurs/enums';
import { sourceRefSchema } from './valeurs/source';
import { facilitationSchema } from './mecanique/tests';
import { jetSchema } from './mecanique/valeursDOp';

/** Le paramètre que chaque effet de Spécial exige — et lui seul. */
const PARAMETRE_DE_L_EFFET = { cran: 'steps', difficulte: 'difficulty', des: 'parNiveau', unites: 'ecart' } as const;
type Parametres = typeof PARAMETRE_DE_L_EFFET;

/** Les effets d'un Spécial, et leurs libellés. */
const EFFETS_DE_SPECIAL = {
  cran: 'Décalage de Difficulté (crans)', difficulte: 'Difficulté imposée',
  des: 'Dés de plus au tour, dont on garde ceux du jeu', unites: 'Écart au dé des unités',
} as const;

/** Les libellés des champs d'un Spécial — ceux de l'éditeur ET des refus du schéma. */
const META_DE_SPECIAL = {
  effet: { label: 'Effet' },
  hasTalent: { label: 'Talent' },
  steps: { label: 'Crans (plus facile si positif)' },
  difficulty: { label: 'Difficulté imposée' },
  parNiveau: { label: 'Dés de plus par niveau du Talent' },
  ecart: { label: 'Écart au dé des unités' },
  source: { label: 'Source' },
} as const;

const specialAPlat = z.strictObject({
  effet: enumNomme(EFFETS_DE_SPECIAL),
  ...facilitationSchema.pick({ hasTalent: true, steps: true }).shape,
  ...jetSchema.pick({ difficulty: true }).shape,
  /** NADJ 55 l.9 */
  parNiveau: z.number().int().positive().optional(),
  /** NADJ 62 l.9 */
  ecart: z.number().int().positive().optional(),
  source: sourceRefSchema,
});
type SpecialAPlat = z.output<typeof specialAPlat>;

/** Le Spécial tel que le parse le rend : le Talent posé, et le seul paramètre de son effet (`PARAMETRE_DE_L_EFFET`). */
type FormeDeSpecial = SpecialAPlat & { hasTalent: NonNullable<SpecialAPlat['hasTalent']> } & {
  [E in keyof Parametres]: { effet: E } & { [C in Parametres[E]]: NonNullable<SpecialAPlat[C]> }
}[keyof Parametres];

/** Le prédicat qui resserre la sortie du Spécial à sa forme (`FormeDeSpecial`), joué sur un Spécial sans faute, dont le
 *  `superRefine` a vérifié la forme. */
function estUneFormeDeSpecial(v: SpecialAPlat): v is FormeDeSpecial {
  return v.hasTalent !== undefined && v[PARAMETRE_DE_L_EFFET[v.effet]] !== undefined;
}

/** NADJ 60 l.19 ; le Talent et les crans sont ceux de la facilitation d'un jet (`facilitationSchema`),
 *  la Difficulté posée celle du jet (`jetSchema`). */
export const specialSchema = nommerChamps(specialAPlat.superRefine((v, ctx) => {
  const champ = (cle: keyof typeof META_DE_SPECIAL) => META_DE_SPECIAL[cle].label;
  const effet = (e: keyof typeof EFFETS_DE_SPECIAL) => EFFETS_DE_SPECIAL[e];
  if (v.hasTalent === undefined) ctx.addIssue({ code: 'custom', path: ['hasTalent'], message: `Spécial : « ${champ('hasTalent')} » est requis.` });
  if (v.effet === 'cran' && v.steps === 0) ctx.addIssue({ code: 'custom', path: ['steps'], message: `Spécial « ${effet('cran')} » : « ${champ('steps')} » à 0 ne décale rien.` });
  for (const [e, cle] of Object.entries(PARAMETRE_DE_L_EFFET) as [keyof typeof EFFETS_DE_SPECIAL, keyof typeof META_DE_SPECIAL][]) {
    const pose = v[cle] !== undefined;
    if (e === v.effet && !pose) {
      ctx.addIssue({ code: 'custom', path: [cle], message: `Spécial « ${effet(v.effet)} » : « ${champ(cle)} » est requis.` });
    }
    if (e !== v.effet && pose) {
      ctx.addIssue({ code: 'custom', path: [cle], message: `Spécial « ${effet(v.effet)} » : « ${champ(cle)} » appartient à l’effet « ${effet(e)} ».` });
    }
  }
}).refine(estUneFormeDeSpecial, { when: (p) => p.issues.length === 0 }), META_DE_SPECIAL);
