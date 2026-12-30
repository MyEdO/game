import { nommerChamps, metaDesChamps } from '../../grammaire/meta';
import { META_PROSE, proseAdressable } from '../../grammaire/prose';
/** ADE II 26-29. */
import { z } from 'zod';
import { document, tableTiree } from '../../grammaire/document';
import { maisonSchema, sourceRefSchema } from '../../grammaire/valeurs/source';
import { palierSchema, plageSchema } from '../../grammaire/valeurs/plages';
import { conditionSurLaVue, partyWhoSchema } from '../../grammaire/mecanique/conditions';
import { mecaniqueDe } from '../../grammaire/mecanique/declarationsRecursives';
import { REGIMES_DE_SCENE } from '../../grammaire/mecanique/regimes';
import { occupantSchema } from '../../grammaire/passage';
import { bandeDeFacteurSchema, finDeFacteurSchema, testDeLaTroupeSchema } from '../../grammaire/facteurDeBataille';
import { travailDeDefenseSchema } from '../../grammaire/travail';
import { ref, refs } from '../../grammaire/ref';
import { listeCle } from '../../grammaire/collection-cle';
import { provenanceDeValeurSchema } from '../../grammaire/route';

export const file = 'mass-battle.json';
export const famille = 'config';

/** `seuil` : rapport des effectifs du camp FORT sur le FAIBLE, en pourcentage, porté par les rangées où `allie ≥ ennemi` ;
 *  le camp faible lit la même rangée en miroir (`puissancesDeDepart`, `engine/massBattle.ts`). */
const powerEstimateRowSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  allie: z.number(),
  ennemi: z.number(),
  ...palierSchema.partial().shape,
  example: z.string(),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
}), {
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  allie: { label: 'alliés' },
  ennemi: { label: 'ennemis' },
  ...metaDesChamps(palierSchema, { exigees: true }),
  example: { label: 'exemple' },
  source: { label: 'source' },
  maison: { label: 'arbitrage maison' },
});

/** `when` se juge sur la vue de CHAQUE membre (`target = caster = vue`, comme `conditionLockCtx`) : un sujet que cette
 *  vue ne porte pas serait évalué FAUX en silence, il est refusé au parse. `who` quantifie sur les membres ; `part`, sous
 *  `any`, dit en pour cent la part du camp qui y fait une unité. */
const mightModifierRowSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  mod: z.number(),
  when: conditionSurLaVue('Modificateur de Puissance'),
  who: partyWhoSchema,
  part: z.int().min(1).max(100).optional(),
  example: z.string(),
  source: sourceRefSchema,
  maison: maisonSchema.optional(),
}), {
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  mod: { label: 'modificateur' },
  when: { label: 'condition', hint: 'Jugée sur chaque membre du camp' },
  who: { label: 'quantificateur', hint: 'Un membre au moins, ou tous les membres' },
  part: { label: 'part du camp (%)', hint: 'Part du camp au-dessous de laquelle ces membres ne font pas une unité' },
  example: { label: 'exemple' },
  source: { label: 'source' },
  maison: { label: 'arbitrage maison' },
});


const structureRowSchema = nommerChamps(z.strictObject({
  id: z.string(),
  label: z.string(),
  be: z.number(),
  blessures: z.number(),
  traits: z.string(),
  source: sourceRefSchema,
}), {
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  be: { label: 'Bonus d’Endurance' },
  blessures: { label: 'Blessures' },
  traits: { label: 'Traits' },
  source: { label: 'source' },
});

/** Ce que fait un facteur environnemental de la bataille où il pèse. ADE II 29 l.202-213 */
const effetsDuFacteur = {
  occupants: z.array(occupantSchema).min(1).optional(),
  bande: bandeDeFacteurSchema.optional(),
  visibilite: ref('visibilite').optional(),
  puissance: z.number().int().optional(),
  releve: z.literal(true).optional(),
  finDeRound: mecaniqueDe(REGIMES_DE_SCENE).flow.optional(),
  troupe: testDeLaTroupeSchema.optional(),
  fin: finDeFacteurSchema.optional(),
  maison: maisonSchema.optional(),
};

const hazardRowSchema = nommerChamps(proseAdressable(z.strictObject({
  ...plageSchema.shape,
  id: z.string(),
  label: z.string(),
  source: sourceRefSchema,
  ...effetsDuFacteur,
}), { type: 'mass-battle', exigeProse: true }), {
  ...metaDesChamps(plageSchema, { exigees: true }),
  id: { label: 'identifiant' },
  label: { label: 'libellé' },
  source: { label: 'source' },
  occupants: { label: 'Combattants touchés', hint: 'Ce que subit chaque combattant des deux camps, ou celui qui se tient sur la bande' },
  bande: { label: 'Bande de terrain', hint: 'Absente : tout le champ' },
  visibilite: { label: 'Visibilité', texte: { regime: 'technique' } },
  puissance: { label: 'Tests de Puissance alliés' },
  releve: { label: 'Relève les morts', hint: 'Chaque point de Puissance que perd l’armée alliée va à l’armée ennemie' },
  finDeRound: { label: 'Fin de Round de bataille', hint: 'Joué par chaque héros vivant', texte: { regime: 'technique' } },
  troupe: { label: 'Test des troupes alliées' },
  fin: { label: 'Fin du facteur', hint: 'Absente : il dure toute la bataille' },
  maison: { label: 'arbitrage maison' },
  ...META_PROSE,
});

const doc = document(
  'mass-battle',
  famille,
  {
    /** ADE II 27 l.20 */
    puissanceDeBase: z.number(),
    provenanceDeLaBase: provenanceDeValeurSchema,
    powerEstimate: listeCle(powerEstimateRowSchema, 'id'),
    mightModifiers: listeCle(mightModifierRowSchema, 'id'),
    warMachines: refs('engin'),
    structures: listeCle(structureRowSchema, 'id'),
    travaux: listeCle(travailDeDefenseSchema, 'id', { espace: {} }),
    /** ADE II 29 l.202 */
    hazards: tableTiree(hazardRowSchema),
  },
  {
    puissanceDeBase: { label: 'Puissance de base', hint: 'Puissance de départ de chaque armée, avant sa force relative et ses aspects' },
    provenanceDeLaBase: { label: 'Provenance de la Puissance de base' },
    powerEstimate: { label: 'Estimation de Puissance', hint: "Table d'exemples de composition d'armée par valeur de Puissance" },
    mightModifiers: { label: 'Modificateurs de Force', hint: 'Modificateurs de Force militaire par facteur tactique' },
    warMachines: { label: 'Machines de guerre', hint: 'Engins utilisables en bataille de masse, dans l’ordre du tableau' },
    structures: { label: 'Structures', hint: 'Catalogue des structures assiégeables (BE, Blessures, Traits)' },
    travaux: { label: 'Travaux de défense', hint: 'Ce que les hommes d’un lieu clos peuvent y bâtir ou y abattre avant un siège' },
    hazards: { label: 'Aléas de bataille', hint: "Table de tirage d'incidents de la bataille de masse" },
  },
  {
    codex: { vues: ['massBattleWarMachines'] },
    edit: { niche: { categories: { massBattlePowerEstimate: 'powerEstimate', massBattleMightModifiers: 'mightModifiers', massBattleStructures: 'structures', massBattleTravaux: 'travaux', massBattleHazards: 'hazards.entries' } } },
  },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
