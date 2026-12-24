import { metaDesChamps, nommerChamps, nommerNoeud } from '../grammaire/meta';
/**
 * Schéma zod du bloc NARRATIF embarqué d'un projet (#765) — la DÉFINITION : ses types (`NarratifBlock`
 * et frères, en fin de module) en dérivent par `z.infer`.
 *
 * Frontière RÉFÉRENCE vs NARRATIF : le narratif est EMBARQUÉ dans le document de campagne et
 * RÉFÉRENCE la règle globale (`src/data`) PAR ID — jamais copiée, jamais réinjectée. L'invariant
 * est gardé ICI : aucun id narratif ne collisionne avec un id de la règle globale
 * (créature, possession, véhicule ou structure), et les registres (`REGISTRES_NARRATIFS`) n'ont aucun id en commun.
 *
 * #2427 ; fiche `user-doctrine-regle-5-campagne-repliques-et-narration-maison`.
 */
import { z } from 'zod';
import { maisonSchema, sourceRefSchema, entityAppearanceSchema } from '../grammaire/valeurs';
import { ambitionSchema, clotureSchema, etapeDAmbitionSchema, identiteSchema, ouvertureSchema } from '../grammaire/campagne';
import { couvreSchema, entreeDeFicheSchema } from './communs';
import { listeCle } from '../grammaire/collection-cle';
import { cibleDeRef, varianteAdmise, varianteDe, type CiblePsy } from '../../../engine/psych/ciblage';
import { affinerAvecCatalogues, ref, type LecturesDuRaffinement } from '../grammaire/ref';
import { champAdapteDe, proseNommee, META_ADAPTE_DE } from '../grammaire/prose';
import { entreePartielle as creatureEntreePartielle } from '../defs/creatures';
import { entreeEmbarquee as trappingEntree } from '../defs/trappings';
import { flowDeConsommableSchema } from '../grammaire/mecanique';
import { enjeuParle } from '../catalogue/enjeux';
import { entreeDe, type Catalogue } from '../catalogue/catalogue';
import { carriedFlows, walkFlow, type Condition } from '../../../engine/flowCore';
import type { CreatureData } from '../creatures.types';
import { REGISTRES_NARRATIFS } from './registres-narratifs';
import { exclusiviteAdapteDe, refuserSansProvenance } from '../grammaire/document';
import { fautesDeSites, sitesDuNarratif } from './refs-narratives';
import type { FormeDEtatKind } from './formes-d-etat';

export const CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE = ['variants', 'qualitesAuChoix', 'preparation', 'preparations'] as const;

/** Un stade RÉVÉLABLE d'un indice : la prose dévoilée à ce palier, le document qu'il croise
 *  (`narratif.documents`, #679), ou les deux — au moins l'un (`raffineNarratif`). */
export const indiceStadeSchema = proseNommee(nommerChamps(z.strictObject({
  /** id STABLE du stade, unique DANS l'indice. */
  id: z.string().min(1, 'id vide.'),
  documentId: z.string().min(1, 'id de document vide.').optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, documentId: { label: "document" , texte: { regime: "technique"} } }), 'narratif.indices[].stades[].prose');

/** #679 ; #2427. */
export const documentNarratifSchema = proseNommee(nommerChamps(z.strictObject({
  /** id STABLE, unique dans le narratif ET non-colluant avec un id global. */
  id: z.string().min(1, 'id vide.'),
  titre: z.string().min(1, 'titre vide.'),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, titre: { label: "titre" , texte: { regime: "designation"} } }), 'narratif.documents[].prose');

/** Un indice ou une rumeur d'une affaire — révélé par stades. */
export const indiceSchema = nommerChamps(z.strictObject({
  /** id STABLE, unique dans le narratif ET non-colluant avec un id global. */
  id: z.string().min(1, 'id vide.'),
  affaireId: z.string(),
  kind: z.enum(['indice', 'rumeur']),
  titre: z.string(),
  /** Stades révélables (au moins un — vérifié par `raffineNarratif`). */
  stades: listeCle(indiceStadeSchema, 'id'),
  /** Autres indices (ids) que celui-ci recoupe/débloque. */
  refs: z.array(z.string()).optional(),
  /** L'Ambition que cet indice révèle : elle ne se choisit pas tant qu'il est caché (`emplacementsDAmbition`). MyEdO/game#7312 */
  ambitionId: z.string().optional(),
  couvre: couvreSchema.optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, affaireId: { label: "affaire" , texte: { regime: "technique"} }, kind: { label: "type"  }, titre: { label: "titre" , texte: { regime: "designation"} }, stades: { label: "stades" }, refs: { label: "renvois" , texte: { regime: "technique"} }, ambitionId: { label: "Ambition révélée" , texte: { regime: "technique"} }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} } });

/** Une affaire (fil d'enquête) de la campagne. */
export const affaireSchema = nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  titre: z.string(),
  desc: z.string().optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, titre: { label: "titre" , texte: { regime: "designation"} }, desc: { label: "texte" , texte: { regime: "atelier",usage: "description de l’affaire réservée à l’atelier"} } });


/** La créature globale que surcharge un preset : `ref('creature')`, sortie élargie (patron `couvertureSchema`,
 *  `./scene.ts`) : `PresetPnj` est lu par l'éditeur du narratif et par l'authoring TS des scénarios. */
const creatureDeBaseSchema: z.ZodType<{ id: string }, { id: string }> = ref('creature');

/** La surcharge d'un preset : une entrée de `creatures.json` partielle, sans son `id` (`entreePartielle`). */
export type ProfilDePreset = Partial<Omit<CreatureData, 'id'>>;

/** Un PNJ pré-composé : créature globale surchargée (`base`) ou profil ad hoc embarqué (`profil`,
 *  même forme qu'une entrée de `creatures.json`, partielle). Le nœud de l'entrée partielle est SCELLÉ
 *  (`z.infer` y vaut `unknown`) : sa vue TS est celle que le runtime consomme, `ProfilDePreset`
 *  (`noyau/monde/resolveursDuNarratif.ts`) ; sans `id`, l'identité du PNJ est celle du preset, même régime que `objets` ci-dessous. `source`|`adapteDe` : provenance du
 *  texte du profil et folio du PNJ ; arbitrages chiffrés : `profil.maison` (#2001, #2206). */
const presetPnjObjet = z.strictObject({
  id: z.string().min(1, 'id vide.'),
  base: creatureDeBaseSchema.optional(),
  profil: (creatureEntreePartielle as z.ZodType<ProfilDePreset>).optional(),
  apparence: entityAppearanceSchema.optional(),
  /** id d'illustration (registre d'art), affichage seul. */
  portrait: z.string().optional(),
  source: sourceRefSchema.optional(),
  couvre: couvreSchema.optional(),
  ...champAdapteDe(),
});
export const presetPnjSchema = nommerChamps(presetPnjObjet.superRefine(exclusiviteAdapteDe(presetPnjObjet)), { id: { label: "identifiant" , texte: { regime: "technique"} }, base: { label: "base" , texte: { regime: "technique"} }, profil: { label: "profil" }, apparence: { label: "apparence" }, portrait: { label: "portrait" , texte: { regime: "technique"} }, source: { label: "source" }, couvre: { label: "entrées couvertes" , texte: { regime: "technique"} }, ...META_ADAPTE_DE });

/** Une valeur d'un état ÉNUMÉRÉ : id STABLE (lu par la logique), libellé d'affichage. */
export const valeurDEtatSchema = nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  label: z.string().min(1, 'libellé vide.'),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} } });

/** Le schéma de chaque forme d'état (`./formes-d-etat.ts`) — table TOTALE : une forme sans schéma ne compile pas. */
const SCHEMA_DE_FORME = {
  heros: nommerChamps(z.strictObject({ kind: z.literal('heros'), identite: identiteSchema.optional() }), { kind: { label: "type"  }, identite: { label: "identité" } }),
  enum: nommerChamps(z.strictObject({
    kind: z.literal('enum'),
    valeurs: listeCle(valeurDEtatSchema, 'id', { min: { taille: 1, message: 'aucune valeur : un état énuméré en déclare au moins une.' } }),
  }), { kind: { label: "type"  }, valeurs: { label: "valeurs" } }),
} as const satisfies { readonly [K in FormeDEtatKind]: z.ZodType<{ kind: K }> };

type SchemaDeForme = (typeof SCHEMA_DE_FORME)[FormeDEtatKind];
export const formeDEtatSchema = z.discriminatedUnion('kind', Object.values(SCHEMA_DE_FORME) as [SchemaDeForme, ...SchemaDeForme[]]);

/** Un ÉTAT DE CAMPAGNE (#2539) : un choix ou une issue que le récit pose et qu'un chapitre ultérieur lit —
 *  provenance `source` OU `maison`, même forme que celle d'un billet (`routeBilletSchema`). */
export const etatNarratifSchema = nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  label: z.string().min(1, 'libellé vide.'),
  source: sourceRefSchema.optional(),
  maison: maisonSchema.optional(),
  forme: formeDEtatSchema,
})
  .superRefine((etat, ctx) => refuserSansProvenance(etat, ctx, 'de l’état')), { id: { label: "identifiant" , texte: { regime: "technique"} }, label: { label: "libellé" , texte: { regime: "designation"} }, source: { label: "source" }, maison: { label: "maison" , texte: { regime: "technique"} }, forme: { label: "forme" } });

/** Une entrée de fiche de dossier de chapitre ÉCARTÉE par l'adaptation (#2290), avec son motif. */
export const ecartSchema = nommerChamps(z.strictObject({
  entree: entreeDeFicheSchema,
  motif: z.string().regex(/\S/, 'motif vide.'),
}), { entree: { label: "entrée" , texte: { regime: "technique"} }, motif: { label: "motif" , texte: { regime: "atelier",usage: "motif d’écart du dossier de chapitre"} } });

/** Un id narratif COLLISIONNE avec la règle globale s'il résout déjà, sous `cat`, dans un catalogue que `creatureId`
 *  désigne : créature, possession, véhicule ou structure (#4234). */
export const collisionneAvecLeGlobal = (id: string, cat: Catalogue): boolean =>
  (['creatures', 'trappings', 'vehicles', 'structures'] as const).some((cle) => entreeDe(cle, id, cat) !== undefined);

/** Les Cibles dont `c` attend qu'elles soient abattues (`abattu`), hors de toute négation. DPG 22 l.53 */
const ciblesAbattues = (c: Condition): CiblePsy[] => (c.kind === 'abattu' ? [cibleDeRef(c.cible)] : c.kind === 'all' || c.kind === 'any' ? c.of.flatMap(ciblesAbattues) : []);

/**
 * Sémantique du bloc narratif — unicité des ids INTER-registres (l'unicité DANS un registre est la
 * clé de sa liste, `listeCle`) et anti-collision avec la règle globale, pour chaque registre de
 * `REGISTRES_NARRATIFS`, sous le catalogue jugé (`catalogueLu`) ; `indice.affaireId` croisé, stades non vides, stade à prose OU document
 * (`documentId` croisé), preset à `base` OU `profil` complet, Ambition à étapes non vides, d'ids uniques parmi toutes
 * les Ambitions (la clé de leur objectif, MyEdO/game#7019), à Cible si, et seulement si, sa sorte fait tenir un Trait tant qu'elle court,
 * de la variante que ce Trait admet ; les spécialisations du profil sont
 * jugées par les fabriques de `profil.skills` et `profil.talents` (`refusDeSpec`). Attachée à `narratifSchema`, elle porte donc le chemin complet (`narratif.indices.3.affaireId`) quand le projet la compose.
 */
const raffineNarratif = (lire: LecturesDuRaffinement) => {
  const cat = lire.catalogueLu('creature', 'trapping', 'vehicle', 'structure', 'sorteDAmbition', 'psychology');
  return (nb: z.infer<typeof formeNarratif>, ctx: z.RefinementCtx): void => {
    const faute = (path: (string | number)[], message: string): void => ctx.addIssue({ code: 'custom', path, message });

    /** Registre qui a déclaré chaque id, dans l'ordre de la table. */
    const registreDe = new Map<string, (typeof REGISTRES_NARRATIFS)[number]>();
    for (const reg of REGISTRES_NARRATIFS) {
      (nb[reg.cle] as readonly { id: string }[]).forEach(({ id }, i) => {
        const autre = registreDe.get(id);
        if (autre && autre !== reg) faute([reg.cle, i, 'id'], `l'id ${reg.de} « ${id} » collisionne avec un id ${autre.de}.`);
        if (collisionneAvecLeGlobal(id, cat())) faute([reg.cle, i, 'id'], `l'id ${reg.de} « ${id} » collisionne avec un id de la règle globale (créature, possession, véhicule ou structure).`);
        if (!autre) registreDe.set(id, reg);
      });
    }

    /** `affaireId` d'indice, `documentId` de stade : visiteur unique des références (`./refs-narratives.ts`). */
    for (const f of fautesDeSites(sitesDuNarratif(nb), nb)) faute([...f.chemin], f.message);

    const indiceIds = new Set(nb.indices.map((ind) => ind.id));
    nb.indices.forEach((ind, i) => {
      if (!ind.stades.length) faute(['indices', i, 'stades'], 'aucun stade : un indice en porte au moins un.');
      ind.stades.forEach((st, j) => {
        if (st.prose === undefined && st.documentId === undefined) faute(['indices', i, 'stades', j], 'ni prose ni document : un stade en porte au moins un.');
      });
      (ind.refs ?? []).forEach((r, j) => {
        if (!indiceIds.has(r)) faute(['indices', i, 'refs', j], `indice inconnu « ${r} ».`);
      });
    });

    nb.presetsPnj.forEach((p, i) => {
      if (p.base === undefined && p.profil === undefined) faute(['presetsPnj', i], "ni base ni profil (au moins l'un des deux est requis).");
      if (p.base === undefined && p.profil !== undefined) {
        if (!p.profil.char || typeof p.profil.char !== 'object') faute(['presetsPnj', i, 'profil', 'char'], '« char » absent d’un profil sans base.');
        if (!Array.isArray(p.profil.traits)) faute(['presetsPnj', i, 'profil', 'traits'], '« traits » absent d’un profil sans base.');
      }
    });

    const verifierEnjeux = (flow: z.output<typeof flowDeConsommableSchema>, chemin: (string | number)[]): void => {
      walkFlow(flow, (noeud, relatif) => {
        if (noeud.kind === 'test' && !enjeuParle(noeud.test.stake))
          faute([...chemin, ...relatif, 'test', 'stake'], 'Le Test d’un objet de campagne doit déclarer son enjeu.');
        if (noeud.kind === 'effet') {
          for (const porte of carriedFlows(noeud.effet))
            verifierEnjeux(porte.flow as z.output<typeof flowDeConsommableSchema>, [...chemin, ...relatif, 'effet', ...porte.chemin]); // `FLOW_D_OP` → `FlowAuteur` (`grammaire/mecanique.ts`)
        }
      });
    };

    nb.objets.forEach((objet, i) => {
      for (const champ of CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE) {
        if (objet[champ] !== undefined) faute(['objets', i, champ], 'Ce champ est réservé aux possessions du catalogue global.');
      }
      if (objet.consumable) verifierEnjeux(objet.consumable, ['objets', i, 'consumable']);
      objet.effects?.forEach((effet, rang) => verifierEnjeux(effet.flow as z.output<typeof flowDeConsommableSchema>, ['objets', i, 'effects', rang, 'flow']));
    });

    const ambitionDeLEtape = new Map<string, string>();
    nb.ambitions.forEach((ambition, i) => {
      if (!ambition.etapes.length) faute(['ambitions', i, 'etapes'], 'aucune étape : une Ambition en porte au moins une.');
      const traits = Object.values(entreeDe('sortesDAmbition', ambition.sorte.id, cat())?.coeurs ?? {}).flatMap((c) => c?.tantQuElleCourt?.trait.id ?? []);
      const { cible, heritiers = [] } = ambition;
      const nonVisee = (c: NonNullable<typeof cible>) => traits.some((trait) => !varianteAdmise(trait, varianteDe(cibleDeRef(c)), cat()));
      if (heritiers.length && !cible) faute(['ambitions', i, 'heritiers'], 'Un héritier succède à une Cible : elle manque.');
      if (cible && !traits.length) faute(['ambitions', i, 'cible'], 'Cible sans effet : sa sorte ne fait tenir aucun Trait.');
      const NON_VISEE = 'Le Trait de sa sorte ne vise pas cette sorte de Cible : voir ses « cibles » (psychology.json).';
      if (cible && nonVisee(cible)) faute(['ambitions', i, 'cible'], NON_VISEE);
      const abattues = new Set(ambition.etapes.flatMap((e) => ciblesAbattues(e.quand)));
      heritiers.forEach((h, j) => {
        if (nonVisee(h.cible)) faute(['ambitions', i, 'heritiers', j, 'cible'], NON_VISEE);
        if (cible && abattues.has(cibleDeRef(cible)) && !abattues.has(cibleDeRef(h.cible))) faute(['ambitions', i, 'heritiers', j, 'cible'], 'Aucune étape ne se franchit quand cet héritier est abattu, alors qu’une le fait pour la Cible.');
      });
      ambition.etapes.forEach((etape, j) => {
        const autre = ambitionDeLEtape.get(etape.id);
        if (autre !== undefined && autre !== ambition.id) faute(['ambitions', i, 'etapes', j, 'id'], `l'id d'étape « ${etape.id} » est déjà celui d'une étape de l'Ambition « ${autre} ».`);
        ambitionDeLEtape.set(etape.id, ambition.id);
      });
    });
  };
};

/** FORME du bloc narratif. #4171 */
const formeNarratif = nommerChamps(z.strictObject({
  affaires: listeCle(affaireSchema, 'id'),
  indices: listeCle(indiceSchema, 'id'),
  presetsPnj: listeCle(presetPnjSchema, 'id'),
  objets: listeCle(trappingEntree, 'id'),
  documents: listeCle(documentNarratifSchema, 'id'),
  etats: listeCle(etatNarratifSchema, 'id'),
  ambitions: listeCle(ambitionSchema, 'id'),
  clotures: listeCle(clotureSchema, 'id'),
  ouverture: ouvertureSchema.optional(),
  ecartes: listeCle(ecartSchema, 'entree').optional(),
}), { affaires: { label: "affaires" }, indices: { label: "indices" }, presetsPnj: { label: "PNJ précomposés" }, objets: { label: "objets" , texte: { regime: "atelier",usage: "objets embarqués au profil fixe"} }, documents: { label: "documents" }, etats: { label: "états de campagne" }, ambitions: { label: "Ambitions" }, clotures: { label: "fins de la campagne" }, ouverture: { label: "ouverture" }, ecartes: { label: "écarts" } });

export const metaNarratif = metaDesChamps(formeNarratif, { exigees: true });

type FormeNarrative = z.infer<typeof formeNarratif>;
type ChampReserveAuCatalogue = (typeof CHAMPS_DE_POSSESSION_RESERVES_AU_CATALOGUE)[number];
export type NarratifBlock = Omit<FormeNarrative, 'objets'> & {
  objets: Omit<FormeNarrative['objets'][number], ChampReserveAuCatalogue>[];
};

/** L'entrée de possession reste partagée. La sortie reflète le profil fixe vérifié par `raffineNarratif`. */
export const narratifSchema: z.ZodType<NarratifBlock> & Pick<typeof formeNarratif, 'shape'> =
  affinerAvecCatalogues(formeNarratif, raffineNarratif);

nommerNoeud(indiceSchema, { element: 'indice' });
nommerNoeud(indiceStadeSchema, { element: 'stade' });
nommerNoeud(presetPnjSchema, { element: 'PNJ' });
nommerNoeud(documentNarratifSchema, { element: 'document' });
nommerNoeud(etatNarratifSchema, { element: 'état' });
nommerNoeud(valeurDEtatSchema, { element: 'valeur' });
nommerNoeud(ambitionSchema, { element: 'Ambition' });
nommerNoeud(etapeDAmbitionSchema, { element: 'étape' });
nommerNoeud(clotureSchema, { element: 'fin' });

export type IndiceStade = z.infer<typeof indiceStadeSchema>;
export type DocumentNarratif = z.infer<typeof documentNarratifSchema>;
export type Indice = z.infer<typeof indiceSchema>;
export type Affaire = z.infer<typeof affaireSchema>;
export type PresetPnj = z.infer<typeof presetPnjSchema>;
export type EtatNarratif = z.infer<typeof etatNarratifSchema>;
export type Ambition = z.infer<typeof ambitionSchema>;
/** Entrée de fiche de dossier de chapitre écartée par l'adaptation, avec son motif (#2290). */
export type EcartDeFiche = z.infer<typeof ecartSchema>;
export type OuvertureBlock = z.infer<typeof ouvertureSchema>;
/** AMBIANCE d'un cadre de campagne (#717) — strate de matière lue par les tokens `--amb-*`
 *  (`styles/base.css`), portée en `data-ambiance` par la coquille d'écran. */
export type AmbianceCadre = NonNullable<OuvertureBlock['ambiance']>;
export type ClotureBlock = z.infer<typeof clotureSchema>;
