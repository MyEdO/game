/**
 * L'INTRIGUE (`methodes-d-intrigue.json`) : ce qu'une méthode déclare, et le vocabulaire clos des effets que ses issues et
 * ses complications partagent. HEPG 51 ; HEPG 52 ; SWC 07 l.165-189 ; MyEdO/game#7489
 *
 * Structures du domaine (`structureDuDomaine`) : seule la méthode d'intrigue les compose.
 */
import { z } from 'zod';
import { listeCle } from './collection-cle';
import { structureDuDomaine } from './interne/domaine';
import { conditionCondCtxSchema } from './campagne';
import { executeesDe, mecaniqueDe } from './mecanique/opsRecursives';
import { rangeeDeMethodeSchema, sujetDuJetSchema } from './mecanique/valeursDOp';
import { REGIMES_DES_HEROS_VISES, REGIMES_DU_MONDE } from './mecanique/regimes';
import { metaDesChamps, nommerChamps, nommerNoeud, type MetaChamp } from './meta';
import { META_PROSE, proseAdressable } from './prose';
import { raffinementDeCatalogue, ref, refs, type PorteeLocale } from './ref';
import { listeSansCle } from './liste-sans-cle';
import { entreeDe } from '../catalogue/catalogue';
import { diceSpecSchema } from './valeurs/des';
import { difficultySchema } from './valeurs/difficulte';
import { enumNomme, idDIconeSchema, issueDuTestSchema } from './valeurs/enums';
import { maisonSchema } from './valeurs/source';
import { plageEntiereSchema } from './valeurs/plages';

const DE_L_INTRIGUE = { raison: 'une forme de la méthode d’intrigue, qu’elle seule compose', ticket: 7489 } as const;

/** Les complexités d'une méthode, dans l'ordre. HEPG 51 l.65-79 */
export const COMPLEXITES_D_INTRIGUE = { collection: 'complexites', catalogue: 'complexités de la méthode' } as const satisfies PorteeLocale;
/** Les adhésions d'une méthode, dans l'ordre. HEPG 51 l.57-63 */
export const ADHESIONS_D_INTRIGUE = { collection: 'adhesions', catalogue: 'adhésions de la méthode' } as const satisfies PorteeLocale;
/** Les tactiques d'une méthode. HEPG 51 l.81-95 */
export const TACTIQUES_D_INTRIGUE = { collection: 'tactiques', catalogue: 'tactiques de la méthode' } as const satisfies PorteeLocale;

const TECHNIQUE = { regime: 'technique' } as const;
const DESIGNATION = { regime: 'designation' } as const;
const ID = { label: 'identifiant', texte: TECHNIQUE } as const satisfies MetaChamp;
const LIBELLE = { label: 'Libellé', texte: DESIGNATION } as const satisfies MetaChamp;
const TACTIQUE = { label: 'Tactique', texte: TECHNIQUE } as const satisfies MetaChamp;
const MAISON = { label: 'Arbitrage maison' } as const satisfies MetaChamp;
const OPS_DE_L_INTRIGANT = { label: 'Opérations sur l’intrigant' } as const satisfies MetaChamp;

const drSigneSchema = z.number().int().refine((n) => n !== 0, 'un DR de zéro ne change rien.');
const nomDeRangee = { id: z.string().min(1), label: z.string().min(1) };
const META_DE_RANGEE = { id: ID, label: LIBELLE } as const;
const adressee = <S extends z.ZodRawShape>(champs: S) =>
  proseAdressable(z.strictObject({ ...champs, maison: maisonSchema.optional() }), { type: 'methodes-d-intrigue', exigeProse: false, porteurs: ['descRef'] });

/** Ce qui se joue sur l'intrigant. HEPG 52 l.11-13 ; SWC 07 l.177 */
export const opsDeLIntrigantSchema = executeesDe(mecaniqueDe(REGIMES_DES_HEROS_VISES).gameOp);

/** Ce qu'on sait d'un levier. HEPG 51 l.151-160 */
const revelationSchema = structureDuDomaine(nommerChamps(z.strictObject({
  precision: enumNomme({ indice: 'Un indice', raison: 'La raison', degre: 'La raison et son degré' }),
  contrecoup: z.number().int().min(0).max(100),
}), { precision: { label: 'Précision' }, contrecoup: { label: 'Contrecoup (%)', hint: 'La chance que le levier se retourne' } }), DE_L_INTRIGUE);

/** Ce que l'intrigant lit d'une réponse attendue. HEPG 51 l.210-219 */
const divinationSchema = enumNomme({ humeur: 'L’humeur de la cible', tout: 'La réponse entière' });

/** Les effets d'une issue ou d'une complication sur l'intrigue. HEPG 51 l.151-219 ; HEPG 52 l.21-41 */
const effetsDIntrigueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  complexite: z.union([
    ref(COMPLEXITES_D_INTRIGUE),
    structureDuDomaine(nommerChamps(z.strictObject({ crans: drSigneSchema }), { crans: { label: 'Crans' } }, { label: 'De tant de crans' }), DE_L_INTRIGUE),
  ]).optional(),
  adhesion: ref(ADHESIONS_D_INTRIGUE).optional(),
  conclut: z.literal(true).optional(),
  demasque: z.literal(true).optional(),
  modificateur: structureDuDomaine(nommerChamps(z.strictObject({
    dr: drSigneSchema,
    tactique: ref(TACTIQUES_D_INTRIGUE).optional(),
    lAuteur: z.literal(true).optional(),
    label: z.string().min(1),
  }), {
    dr: { label: 'DR' },
    tactique: { ...TACTIQUE, hint: 'La seule qu’il touche ; vide, toutes' },
    lAuteur: { label: 'Pour l’intrigant seul' },
    label: { label: 'Libellé', hint: 'Le nom de sa ligne au jet', texte: DESIGNATION },
  }), DE_L_INTRIGUE).optional(),
  tactiqueSourde: ref(TACTIQUES_D_INTRIGUE).optional(),
  revele: revelationSchema.optional(),
  levierNeuf: z.literal(true).optional(),
  devine: divinationSchema.optional(),
  rival: structureDuDomaine(nommerChamps(z.strictObject({ tests: z.union([
    nommerNoeud(z.number().int().min(1), { label: 'Un nombre' }), nommerNoeud(diceSpecSchema, { label: 'Un jet de dés' }),
  ]) }), { tests: { label: 'Tests du rival' } }), DE_L_INTRIGUE).optional(),
  sansRival: z.literal(true).optional(),
}).refine((e) => Object.keys(e).length > 0, 'aucun effet : le champ s’omet.'), {
  complexite: { label: 'Complexité', hint: 'Celle où passe l’intrigue, ou les crans dont elle varie' },
  adhesion: { label: 'Adhésion' },
  conclut: { label: 'Conclut l’intrigue' },
  demasque: { label: 'Démasque l’intrigant' },
  modificateur: { label: 'Modificateur', hint: 'Pour les Tests de persuasion suivants' },
  tactiqueSourde: { label: 'Tactique sourde', hint: 'Ses leviers ne donnent plus de bonus', texte: TECHNIQUE },
  revele: { label: 'Révèle les leviers' },
  levierNeuf: { label: 'Levier neuf', hint: 'Tiré sur la table des leviers, inconnu' },
  devine: { label: 'Devine', hint: 'Ce que l’intrigant lit de la réponse attendue' },
  rival: { label: 'Rival' },
  sansRival: { label: 'Écarte le rival' },
}), DE_L_INTRIGUE);
export type EffetsDIntrigue = z.output<typeof effetsDIntrigueSchema>;

/** Une complexité. HEPG 51 l.65-79 */
export const complexitesDIntrigueSchema = listeCle(structureDuDomaine(nommerChamps(adressee(nomDeRangee), { ...META_DE_RANGEE, ...META_PROSE, maison: MAISON }), DE_L_INTRIGUE), 'id', { min: { taille: 1, message: 'une méthode a au moins une complexité.' } });
/** Une adhésion. HEPG 51 l.57-63 */
export const adhesionsDIntrigueSchema = listeCle(structureDuDomaine(nommerChamps(adressee(nomDeRangee), { ...META_DE_RANGEE, ...META_PROSE, maison: MAISON }), DE_L_INTRIGUE), 'id', { min: { taille: 1, message: 'une méthode a au moins une adhésion.' } });

/** Une tactique : ses Tests au choix, et son DR tant qu'aucun levier n'est connu. HEPG 51 l.81-99 */
export const tactiquesDIntrigueSchema = listeCle(structureDuDomaine(nommerChamps(adressee({
  ...nomDeRangee,
  tests: z.array(sujetDuJetSchema).min(1),
  sansLevier: drSigneSchema.optional(),
}), {
  ...META_DE_RANGEE, ...META_PROSE, maison: MAISON,
  tests: { label: 'Tests au choix' },
  sansLevier: { label: 'DR sans levier', hint: 'Tant qu’aucun levier n’est connu' },
}), DE_L_INTRIGUE), 'id', { min: { taille: 1, message: 'une méthode a au moins une tactique.' } });

/** Une rangée de la table des leviers. HEPG 51 l.107-135 */
export const leviersDIntrigueSchema = listeCle(structureDuDomaine(nommerChamps(adressee({
  ...plageEntiereSchema.shape, ...nomDeRangee,
  tactique: ref(TACTIQUES_D_INTRIGUE),
  dr: z.number().int().min(1),
}), {
  ...metaDesChamps(plageEntiereSchema, { exigees: true }), ...META_DE_RANGEE, ...META_PROSE, maison: MAISON,
  tactique: TACTIQUE, dr: { label: 'DR' },
}), DE_L_INTRIGUE), 'id');

/** Un rival : son Test, sa valeur, et ce que sa réussite fait à l'intrigue. HEPG 52 l.40-41 ; SWC 07 l.211 */
export const rivalDIntrigueSchema = structureDuDomaine(nommerChamps(z.strictObject({
  test: sujetDuJetSchema, value: z.number().int().min(1), effects: effetsDIntrigueSchema,
}), { test: { label: 'Test' }, value: { label: 'Valeur du Test' }, effects: { label: 'Effets de sa réussite' } }), DE_L_INTRIGUE);

const TACTIQUES_REQUISES = { label: 'Tactiques', hint: 'Celles qui l’ouvrent ; vide, toutes', texte: TECHNIQUE } as const satisfies MetaChamp;

/** Une issue d'un acte, lue au DR final. HEPG 51 l.151-160, l.197-219 */
const issueDActeSchema = structureDuDomaine(nommerChamps(adressee({
  on: issueDuTestSchema.optional(),
  drMin: z.number().int().optional(),
  drMax: z.number().int().optional(),
  complexite: ref(COMPLEXITES_D_INTRIGUE).optional(),
  tactiques: refs(TACTIQUES_D_INTRIGUE).min(1).optional(),
  label: z.string().min(1),
  effects: effetsDIntrigueSchema.optional(),
  ops: opsDeLIntrigantSchema.optional(),
}), {
  ...META_PROSE, maison: MAISON,
  on: { label: 'Issue du Test', hint: 'Départage le +0 du −0' }, drMin: { label: 'DR minimum' }, drMax: { label: 'DR maximum' },
  complexite: { label: 'Complexité', hint: 'Celle qui l’ouvre ; vide, toutes', texte: TECHNIQUE },
  tactiques: TACTIQUES_REQUISES,
  label: LIBELLE,
  effects: { label: 'Effets sur l’intrigue' },
  ops: OPS_DE_L_INTRIGANT,
}), DE_L_INTRIGUE);

/** Un acte de l'intrigant. HEPG 51 l.137, l.174-219 ; SWC 07 l.169-177 */
export const actesDIntrigueSchema = listeCle(structureDuDomaine(nommerChamps(adressee({
  ...nomDeRangee,
  icon: idDIconeSchema.optional(),
  contextes: z.array(enumNomme({ jeu: 'En cours de jeu', interlude: 'Entre deux aventures' })).min(1),
  test: structureDuDomaine(nommerChamps(z.strictObject({ ...sujetDuJetSchema.shape, second: sujetDuJetSchema.optional() }), {
    ...metaDesChamps(sujetDuJetSchema, { exigees: true }), second: { label: 'Second Test combiné' },
  }), DE_L_INTRIGUE).optional(),
  parTactique: z.literal(true).optional(),
  difficulty: difficultySchema,
  opposition: sujetDuJetSchema.optional(),
  delai: z.number().int().min(1).optional(),
  parInterlude: z.number().int().min(1).optional(),
  repond: z.literal(true).optional(),
  attendUneReponse: z.literal(true).optional(),
  complique: z.literal(true).optional(),
  issues: z.array(issueDActeSchema).min(1),
}).refine((a) => (a.test === undefined) !== (a.parTactique === undefined), { path: ['test'], message: 'un acte a son Test, ou celui de la tactique choisie, jamais les deux.' }), {
  ...META_DE_RANGEE, ...META_PROSE, maison: MAISON,
  icon: { label: 'Icône' },
  contextes: { label: 'Contextes' },
  test: { label: 'Test' },
  parTactique: { label: 'Test de la tactique choisie' },
  difficulty: { label: 'Difficulté' },
  opposition: { label: 'Test opposé de la cible' },
  delai: { label: 'Délai (heures)', hint: 'Avant de le refaire, en cours de jeu' },
  parInterlude: { label: 'Fois par interlude' },
  repond: { label: 'Appelle une réponse', hint: 'Son issue tombe à la fin du délai' },
  attendUneReponse: { label: 'Sonde une réponse', hint: 'Ne se joue que si une réponse est attendue' },
  complique: { label: 'Appelle une complication', hint: 'Tirée si l’intrigue continue' },
  issues: { label: 'Issues' },
}), DE_L_INTRIGUE), 'id', { min: { taille: 1, message: 'une méthode a au moins un acte.' } });

/** Une rangée de la table des complications. HEPG 52 l.17-41 */
export const complicationsDIntrigueSchema = listeCle(structureDuDomaine(nommerChamps(adressee({
  ...plageEntiereSchema.shape, ...nomDeRangee,
  tactiques: refs(TACTIQUES_D_INTRIGUE).min(1).optional(),
  effects: effetsDIntrigueSchema.optional(),
  consequence: mecaniqueDe(REGIMES_DU_MONDE).flow.optional(),
}), {
  ...metaDesChamps(plageEntiereSchema, { exigees: true }), ...META_DE_RANGEE, ...META_PROSE, maison: MAISON,
  tactiques: TACTIQUES_REQUISES,
  effects: { label: 'Effets sur l’intrigue' },
  consequence: { label: 'Conséquence pour l’intrigant' },
}), DE_L_INTRIGUE), 'id');

/** Ce que l'auteur pose d'une intrigue. HEPG 51 l.15-35, l.139-168 */
export const champsDeLIntrigue = {
  methode: ref('methodeDIntrigue'),
  target: nommerChamps(z.strictObject({ presetId: z.string() }), { presetId: { label: 'Personnage (preset PNJ)', texte: TECHNIQUE } }),
  complexite: rangeeDeMethodeSchema,
  /** `inverse` : HEPG 51 l.143 */
  leviers: listeCle(nommerChamps(z.strictObject({ id: z.string().min(1), inverse: z.literal(true).optional() }), {
    id: { label: 'Rangée de la table des leviers', texte: TECHNIQUE }, inverse: { label: 'Agace la cible', hint: 'Son DR se retranche' },
  }), { nom: 'levier', de: (l) => l.id }),
  cadres: listeSansCle(z.array(nommerChamps(z.strictObject({
    when: conditionCondCtxSchema, dr: drSigneSchema, tactiques: z.array(z.string()).min(1).optional(), label: z.string().min(1),
  }), { when: { label: 'Condition' }, dr: { label: 'DR' }, tactiques: { ...TACTIQUES_REQUISES, hint: 'Celles qu’il touche ; vide, toutes' }, label: { label: 'Libellé', hint: 'Le nom de sa ligne au jet', texte: DESIGNATION } })).min(1)).optional(),
};
export const META_DE_L_INTRIGUE = {
  methode: { label: 'Méthode' }, target: { label: 'Cible' }, complexite: { label: 'Complexité' }, leviers: { label: 'Leviers' }, cadres: { label: 'Cadres' },
} as const;

/** Les références de l'intrigue `v` que sa méthode ne porte pas, dites à leur chemin. */
export const controleDeLaMethode = raffinementDeCatalogue<z.output<z.ZodObject<typeof champsDeLIntrigue>>>((lire) => {
  const cat = lire.catalogueLu('methodeDIntrigue');
  return (v, ctx) => {
    const methode = entreeDe('methodesDIntrigue', v.methode.id, cat());
    if (!methode) return;
    const exiger = (collection: readonly { readonly id: string }[], id: string, path: (string | number)[], quoi: string): void => {
      if (!collection.some((x) => x.id === id)) ctx.addIssue({ code: 'custom', path, message: `« ${id} » n’est ${quoi} de la méthode « ${methode.id} »` });
    };
    exiger(methode.complexites, v.complexite.id, ['complexite'], 'aucune complexité');
    v.leviers.forEach(({ id }, i) => exiger(methode.leviers, id, ['leviers', i, 'id'], 'aucun levier'));
    v.cadres?.forEach((c, i) => c.tactiques?.forEach((id, j) => exiger(methode.tactiques, id, ['cadres', i, 'tactiques', j], 'aucune tactique')));
  };
});

export type DefinitionDIntrigue = z.output<z.ZodObject<typeof champsDeLIntrigue>>;

/** Une intrigue menée : sa définition, et ce que les actes y ont changé. */
export const champsDeLEtatDIntrigue = {
  ...champsDeLIntrigue,
  /** `faces` : les dés tombés de sa fiche. #7589 */
  target: z.strictObject({ presetId: z.string(), faces: z.record(z.string(), z.number().int()).optional() }),
  adhesion: rangeeDeMethodeSchema.optional(),
  /** Les leviers connus, par id. HEPG 51 l.151-160 */
  connus: z.record(z.string(), revelationSchema),
  sourdes: z.array(z.string()),
  /** `heros` : pour les Tests de ce héros seul. */
  modificateurs: z.array(z.strictObject({ dr: drSigneSchema, tactique: rangeeDeMethodeSchema.optional(), heros: z.string().optional(), label: z.string() })),
  /** La minute du dernier passage de chaque acte joué en cours de jeu. */
  faits: z.record(z.string(), z.number()),
  /** Les passages de chaque acte à l'interlude ouvert. */
  faitsALInterlude: z.record(z.string(), z.number().int()).optional(),
  /** `issue` : le rang de l'issue dans l'acte ; `heros` : qui l'a provoquée. HEPG 51 l.210 */
  reponse: z.strictObject({
    acte: rangeeDeMethodeSchema, issue: z.number().int().min(0), dr: z.number().int(), heros: z.string(), tactique: rangeeDeMethodeSchema.optional(), devinee: divinationSchema.optional(),
  }).optional(),
  /** `prochain` : la minute du prochain Test. HEPG 52 l.40-41 */
  rivaux: z.array(z.strictObject({ tests: z.number().int().min(1), prochain: z.number() })),
  /** La cible a démasqué l'intrigant `heros`. HEPG 52 l.11-15 */
  demasquee: z.strictObject({ heros: z.string() }).optional(),
};
export type EtatDIntrigue = z.output<z.ZodObject<typeof champsDeLEtatDIntrigue>>;
