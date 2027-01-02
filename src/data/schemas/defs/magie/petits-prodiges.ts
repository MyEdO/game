/**
 * Schéma de `petits-prodiges.json` : les petits prodiges qu'un sorcier paie des DR de sa réserve de Focalisation, appris avec les Sorts de
 * leur Domaine. Chacun est un `geste` de son Tour, au prix de `dr`, ou des `effects` déclenchés dont le choix prend sa réserve
 * (`cout.en: 'focalisation'`), ou une `reponse` à la Blessure critique qu'il reçoit. ADE3 79 l.7-15 ; ADE3 84 l.11
 */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { conditionSchema } from '../../grammaire/mecanique/conditions';
import { REGIMES_DU_WALKER } from '../../grammaire/mecanique/familles';
import { REGIMES_DES_EFFETS_DECLENCHES } from '../../grammaire/mecanique/regimes';
import { coutDuGesteOffertSchema } from '../../grammaire/mecanique/valeursDOp';
import { nommerChamps } from '../../grammaire/meta';
import { ref } from '../../grammaire/ref';
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';

export const file = 'petits-prodiges.json';
export const famille = 'entite';

const gesteDeProdigeSchema = nommerChamps(z.strictObject({
  dr: z.number().int().positive(), cout: coutDuGesteOffertSchema.optional(),
  viseUnAdversaire: z.literal(true).optional(), viseUnEtre: z.literal(true).optional(), auContact: z.literal(true).optional(),
  viseUnFeu: z.literal(true).optional(), parmi: conditionSchema.optional(), flow: mecaniqueDe(REGIMES_DU_WALKER).flow,
}).refine((g) => [g.viseUnAdversaire, g.viseUnEtre, g.viseUnFeu].filter(Boolean).length <= 1 && (!(g.parmi || g.auContact) || !!(g.viseUnAdversaire || g.viseUnEtre)), { path: ['parmi'], message: 'Un petit prodige vise un adversaire, un être en vue ou un feu ; « parmi » et « au contact » retiennent les êtres visés.' }), {
  dr: { label: 'Prix en DR', hint: 'Les DR pris à la réserve de Focalisation' }, cout: { label: 'Coût', hint: 'Ce que le geste prend du Tour ; vide : l’Action' },
  viseUnAdversaire: { label: 'Vise un adversaire' }, viseUnEtre: { label: 'Vise un être en vue', hint: 'De l’un ou l’autre camp' }, auContact: { label: 'Au contact', hint: 'L’être visé se touche' },
  viseUnFeu: { label: 'Vise un feu en vue', hint: 'À sa Force Mentale en mètres' }, parmi: { label: 'Seulement si', hint: 'Jugée sur chaque être en vue' }, flow: { label: 'Déroulé' },
});

const doc = document(
  'petits-prodiges',
  famille,
  {
    domain: ref('domain'),
    geste: gesteDeProdigeSchema.optional(),
    effects: z.array(mecaniqueDe(REGIMES_DES_EFFETS_DECLENCHES).triggeredEffect).min(1).optional(),
    reponse: z.number().int().positive().optional(),
  },
  {
    domain: { label: 'Domaine', hint: 'Celui dont les Sorts l’ouvrent et dont le Vent le paie' },
    geste: { label: 'Geste', hint: 'Ce que le sorcier fait à son Tour, à ce prix' },
    effects: { label: 'Effets déclenchés', hint: 'Ce qui s’offre au sorcier quand l’événement survient, au prix du choix' },
    reponse: { label: 'Réponse à une Blessure critique', hint: 'À ce prix en DR, pris à la réserve de Focalisation, l’assaillant jette deux fois la sévérité et garde le moindre résultat' },
  },
  {
    codex: { keys: ['petitsProdiges'] },
    edit: { dataset: 'petitsProdiges' },
  },
  {
    exiges: ['source'],
    affinerEntree: (entree) => entree.refine((p) => [p.geste, p.effects, p.reponse].filter((x) => x !== undefined).length === 1, { path: ['geste'], message: 'Un petit prodige est un geste, des effets déclenchés ou une réponse, l’un des trois.' }),
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
