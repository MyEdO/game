import { nommerChamps } from './meta';
/**
 * Grammaire du NARRATIF de campagne (`narratif`, `defs-scenes/narratif.ts`) : la Condition évaluée hors combat,
 * l'identité d'un état de campagne `heros`, le cadre du chapitre et les Effets qui écrivent un état ou remettent
 * une entrée du narratif ; les nœuds que les concepts du lexique des structures portent (`interne/poses.ts`,
 * #3012). #717 ; #2539 ; #679 ; EDO 02 l.91.
 */
import { z } from 'zod';
import { alternationDe } from '../../../lib/regex';
import { enumNomme, sexeSchema, sourceRefSchema, statutSchema } from './valeurs';
import { idDe, ref, refs } from './ref';
import { LIEUX_DU_PROJET } from './route';
import { structureDuDomaine } from './interne/domaine';
import { marquerProduit } from './interne/produits';
import { ciblePsyExecutee, conditionSchema } from './mecanique';
import { listeCle } from './collection-cle';
import { listeSansCle } from './liste-sans-cle';
import { champAdapteDe, proseNommee, refineAdapteDe, META_ADAPTE_DE } from './prose';
import type { Condition } from '../../../engine/flowCore';
import type { MiscastSeverity } from '../../../engine/miscast';
import type { ButDeCampagne } from '../../../engine/journal';

/**
 * Kinds de `Condition` réellement ÉVALUABLES avec le contexte de la CARTE (`condCtx`,
 * `src/noyau/bourseFlow.ts` : `flags`, `etats`, `gameTime`, `party`, `money`, `monde`). Les autres kinds lisent
 * `target`/`caster`/`sl`/`location`/état de combat — absents ici, et `evalCondition`
 * (`src/engine/flowCore.ts`) les rend alors FAUX : un lieu disparaîtrait de la carte, ou un trajet
 * se fermerait, EN SILENCE et sans qu'aucune donnée ne soit fautive. Le sous-ensemble se vérifie
 * kind par kind dans `evalCondition` ; tout kind non listé est REFUSÉ à l'authoring (fail-fast).
 * Exporté : les panneaux de carte du studio en DÉRIVENT l'offre de leur `ConditionEditor`
 * (prop `kinds`), au lieu d'une seconde liste recopiée dans l'UI.
 */
export const CONDITION_KINDS_CARTE: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>([
  'always', 'flag', 'etat', 'time', 'hasItem', 'money', 'partyDead',
  'skill', 'talent', 'sorts', 'career', 'classeDeCarriere', 'species', 'race', 'motivation', 'status', 'effetDurable', 'casier', 'contact', 'expertConnu', 'soutien', 'penitenceAFaire',
  'tenant', 'dirigeant', 'presente', 'attitude', 'position', 'etablissements', 'croissance', 'ravitaillement', 'contenanceAFlot', 'interlude', 'mecene', 'blocus', 'terreTenue', 'jungle', 'presenceDuGuet', 'agglomeration', 'lotsIllicites', 'grief', 'factionDuGroupe', 'lieuxTenus', 'membresVivants', 'abattu', 'faveurDue', 'gereUneEntreprise', 'intrigue', 'regle',
  'all', 'any', 'not',
]);

/** Kinds hors de l'ensemble `admis` rencontrés dans une `Condition` authored (récursif : `all`/`any`/`not`). */
function kindsHors(cond: unknown, admis: ReadonlySet<Condition['kind']>, out: Set<string> = new Set()): Set<string> {
  if (!cond || typeof cond !== 'object') return out;
  const c = cond as { kind?: unknown; of?: unknown };
  // La Condition arrive ICI encore NON VALIDÉE (`unknown`) : son `kind` est une chaîne quelconque.
  if (typeof c.kind === 'string' && !(admis as ReadonlySet<string>).has(c.kind)) out.add(c.kind);
  if (Array.isArray(c.of)) for (const sub of c.of) kindsHors(sub, admis, out);
  else if (c.of) kindsHors(c.of, admis, out);
  return out;
}

/** La `Condition` évaluée au contexte qui ne nourrit que les kinds `admis` : l'algèbre complète, tout autre kind REFUSÉ
 *  à l'authoring (`evalCondition` le rendrait FAUX en silence), son refus dit par `refus(kinds hors de l'ensemble)`. */
export const conditionAuxKinds = (admis: ReadonlySet<Condition['kind']>, refus: (hors: readonly string[]) => string) =>
  conditionSchema.superRefine((cond, ctx) => {
    const hors = [...kindsHors(cond, admis)];
    if (hors.length) ctx.addIssue({ code: 'custom', message: refus(hors) });
  });

/** `Condition` d'un `when` évalué au contexte HORS COMBAT (`condCtx`) — l'algèbre complète,
 *  restreinte aux kinds évaluables là : le `when` d'un lieu/trajet de carte, et celui de la CLÔTURE
 *  d'un chapitre (#717), qui passe par le MÊME `condCtx`. */
export const conditionCondCtxSchema = conditionAuxKinds(CONDITION_KINDS_CARTE, (hors) =>
  `Condition : « ${hors.join(' », « ')} » n'est pas évaluable au contexte hors combat ` +
  `(drapeaux, états de campagne, horloge, groupe, bourse — « condCtx », src/noyau/bourseFlow.ts) : la Condition serait ` +
  `FAUSSE en silence. Kinds admis : ${[...CONDITION_KINDS_CARTE].join(', ')}.`);

/** `Condition` que tient un seul héros, hors combat : celle de la carte, et ce qui se lit sur lui (`who: 'caster'`). HEPG 35 l.37-43 */
export const conditionDuPorteurSchema = conditionAuxKinds(new Set([...CONDITION_KINDS_CARTE, 'compare', 'has']), (hors) =>
  `Condition : « ${hors.join(' », « ')} » ne se lit pas sur le seul héros qui la remplit : elle serait FAUSSE en silence.`);

/** Le Statut `statut` où le porteur d'une Carrière est tenu tant que `when` est vraie. HEPG 44 l.211 */
export const statutSousConditionSchema = structureDuDomaine(
  nommerChamps(z.strictObject({ when: conditionCondCtxSchema, statut: statutSchema }), { when: { label: 'Condition' }, statut: { label: 'Statut' } }),
  { raison: 'le Statut de carrière que change une condition : seule la carrière porte un Statut par niveau', ticket: 7492 },
);

/** La Condition hors combat, telle qu'un document la porte. */
export type ConditionCondCtx = z.output<typeof conditionCondCtxSchema>;

/** Les tables de son document qu'une table remplace (`tables`), quand sa Condition est vraie (`quand`), lu par
 *  `tableQuiRemplace` (`src/engine/flowCore.ts`) : chaque document pose sa liste et les Conditions que son lecteur nourrit.
 *  Lustria 87 l.7 ; Lustria 86 l.5 ; VDM 02 l.218, l.243 */
export const remplacementDeTableSchema = <T extends z.ZodType<readonly string[]>, C extends z.ZodType<Condition>>(tables: T, quand: C) =>
  structureDuDomaine(marquerProduit(nommerChamps(z.strictObject({ tables, quand }), { tables: { label: 'tables remplacées' }, quand: { label: 'quand' } }), 'remplacementDeTableSchema', 'remplacement', { tables, quand }), {
    raison: 'le remplacement d’une table par une autre, que seul le document des deux tables compose', ticket: 5480,
  });

/** La gravité d'un tirage. LDB 46 l.34, l.58 ; LDB 40 l.54 */
export const graviteSchema = enumNomme({ mineure: 'mineure', majeure: 'majeure', colere: 'Colère des dieux', complication: 'Complication magique' } satisfies Record<MiscastSeverity, string>);

/** La relance qu'une rangée prescrit : `fois` jets (1) sur la table de `gravite` (celle en cours), dont chaque dé effectif
 *  d'au moins `relancerDes` se relance ; `sansRemplacement`, la table qui relance n'en remplace plus aucune pour ces jets ni
 *  pour ceux qu'ils prescrivent. LDB 46 l.54-55 ; VDM 02 l.238-240 ; EERC 022 l.48-60 */
export const relanceSchema = structureDuDomaine(nommerChamps(z.strictObject({
  gravite: graviteSchema.optional(),
  fois: z.int().positive().optional(),
  relancerDes: z.int().positive().optional(),
  sansRemplacement: z.literal(true).optional(),
}), {
  gravite: { label: 'gravité' },
  fois: { label: 'nombre de jets' },
  relancerDes: { label: 'relancer dès' },
  sansRemplacement: { label: 'sans remplacement' },
}), {
  raison: 'la relance d’une rangée d’Incantation Imparfaite, que seul le document de ces tables compose', ticket: 7422,
});

/** Ce que le solde des Ambitions ajoute au dé d'une table (`tirageDuGroupeSchema`, `modDesAmbitions`). LSS 48 l.39 */
const modDesAmbitionsSchema = structureDuDomaine(nommerChamps(z.strictObject({
  sortes: refs('sorteDAmbition', { min: 1 }),
  borne: z.int().positive(),
}), { sortes: { label: 'sortes d’Ambition' }, borne: { label: 'au plus', hint: 'Ce que le solde des Ambitions ajoute ou retire au plus' } }), {
  raison: 'le modificateur des Ambitions au tirage d’une table par le groupe, que seul le document des tables compose', ticket: 7490,
});

/** Le tirage d'une table par le groupe (`tirageDuGroupe`). LSS 48 l.39-48 */
export const tirageDuGroupeSchema = structureDuDomaine(nommerChamps(z.strictObject({
  quand: conditionCondCtxSchema,
  modDesAmbitions: modDesAmbitionsSchema.optional(),
}), { quand: { label: 'quand' }, modDesAmbitions: { label: 'solde des Ambitions', hint: 'Une de plus par Ambition accomplie depuis le dernier intermède, une de moins par Ambition perdue' } }), {
  raison: 'le tirage d’une table d’intermède par le groupe, que seul le document des tables compose', ticket: 7490,
});

/** Ce qu'un acteur conduit fait d'une étape : le but de campagne qu'il y poursuit (`but`, `BUTS_DE_CAMPAGNE` hors `replier`)
 *  et le lieu de la carte qu'il vise (`lieu`, absent : tout lieu candidat du but), lus par l'ordre de l'IA (`ordreDeLIA`),
 *  qui, sans elle, la dérive de la Condition de l'objectif (`conduiteDuQuand`). MyEdO/game#7020 ; MyEdO/game#7113 */
export const conduiteSchema = nommerChamps(z.strictObject({
  but: enumNomme({
    conquerir: 'conquérir', defendre: 'défendre', chasser: 'chasser', explorer: 'explorer', commercer: 'commercer', servir: 'servir', sevir: 'sévir', detrousser: 'détrousser',
  } satisfies Record<Exclude<ButDeCampagne, 'replier'>, string>),
  lieu: ref(LIEUX_DU_PROJET).optional(),
}), { but: { label: 'but' }, lieu: { label: 'lieu visé', texte: { regime: 'technique' } } });

/** Une étape d'une Ambition (`ambitionSchema`) : son id, unique parmi les étapes de toutes les Ambitions de la partie
 *  (`raffineNarratif`), sa prose, la Condition qui la solde, relue au contexte de son porteur
 *  (`solderLesObjectifsAtteints`), ou la parole du joueur (`declaree`, `declarerLEtape`) ; sans l'une ni l'autre, un Effet
 *  seul la ferme ; et ce qu'en fait un acteur conduit (`conduite`). MyEdO/game#7019 ; MyEdO/game#7020 ; HEPG 18 l.11 */
export const etapeDAmbitionSchema = proseNommee(nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  quand: conditionCondCtxSchema.optional(),
  declaree: z.literal(true).optional(),
  conduite: conduiteSchema.optional(),
}).refine((e) => !e.declaree || e.quand === undefined, { path: ['declaree'], message: 'Une étape se solde par sa condition ou par la parole du joueur, jamais les deux.' }), { id: { label: "identifiant" , texte: { regime: "technique"} }, quand: { label: "condition de solde", hint: 'Absente, le joueur la déclare ou un effet la ferme' }, declaree: { label: 'déclarée par le joueur' }, conduite: { label: 'conduite' } }), 'narratif.ambitions[].etapes[].desc');

/** Celui qui répond d'une Ambition à la place de sa Cible (`ambitionSchema`, `cible`) dès que `quand` est vraie. DPG 22 l.53 */
const heritierDeLaCibleSchema = nommerChamps(z.strictObject({
  quand: conditionCondCtxSchema,
  cible: ciblePsyExecutee,
}), { quand: { label: 'Dès que' }, cible: { label: 'Cible' } });

const champsDAmbition = {
  id: z.string().min(1, 'id vide.'),
  titre: z.string().min(1, 'titre vide.'),
  cible: ciblePsyExecutee.optional(),
  heritiers: listeSansCle(z.array(heritierDeLaCibleSchema).min(1)).optional(),
  etapes: listeCle(etapeDAmbitionSchema, 'id'),
};
const metaDAmbition = {
  id: { label: "identifiant", texte: { regime: "technique" } }, titre: { label: "titre", texte: { regime: "designation" } },
  cible: { label: 'Cible', hint: 'Envers qui sa sorte fait tenir un Trait psychologique tant qu’elle court ; absente, un inconnu ou une chose, et aucun Trait' },
  heritiers: { label: 'Héritiers de la Cible', hint: 'Chacun prend sa place dès que sa condition est vraie ; le dernier l’emporte' },
  etapes: { label: "étapes" },
} as const;

/** Une Ambition du paquet : son titre, sa prose, sa sorte (`sortesDAmbition.json`), qui dit qui la porte et ce qu'elle
 *  rapporte, la Cible envers qui sa sorte fait tenir un Trait tant qu'elle court, s'il la connaît (`raffineNarratif`), ceux qui héritent tour à tour de ce qu'elle lui
 *  reproche (`heritiers`, `cibleEnCours`), et la suite de ses étapes,
 *  que l'Effet `poserAmbition` pose toutes à son porteur. Le jeu en constate le progrès à la fin de séance (`terminerLaSeance`), l'accomplissement au solde de sa dernière étape (`franchirLesEtapes`).
 *  CRB 017 l.23, l.25, l.68 ; LDB 05 l.795-841 ; MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7315 ;
 *  MyEdO/game#7318 ; DPG 22 l.13, l.49, l.53 */
export const ambitionSchema = structureDuDomaine(proseNommee(nommerChamps(z.strictObject({
  ...champsDAmbition,
  sorte: ref('sorteDAmbition'),
}), { ...metaDAmbition, sorte: { label: 'sorte' } }), 'narratif.ambitions[].desc'), {
  raison: 'l’Ambition en étapes, personnelle ou de groupe, que seul le narratif du paquet compose', ticket: 7019,
});

/** Une Ambition toute faite d'une sorte (`sortesDAmbition.json`, `exemples`) : celle d'un paquet, sans sa sorte.
 *  HEPG 17 l.23-36 ; HEPG 18 l.19-28 */
export const exempleDAmbitionSchema = structureDuDomaine(proseNommee(nommerChamps(z.strictObject(champsDAmbition), metaDAmbition), 'narratif.ambitions[].desc'), {
  raison: 'l’Ambition toute faite d’une sorte, que seul leur catalogue compose', ticket: 7492,
});

/** Le récit que la campagne donne à une rangée de table tirée, par l'id stable de la rangée (`rangeesNommees`), unique dans la
 *  liste : l'hôte le dit quand le dé y tombe. MyEdO/game#7827 */
export const recitDeRangeeSchema = structureDuDomaine(proseNommee(nommerChamps(z.strictObject({
  rangee: z.string().min(1, 'rangée vide.'),
}), { rangee: { label: 'rangée', texte: { regime: 'technique' } } }), 'narratif.recits[].prose'), {
  raison: 'le récit d’une rangée tirée, que seul le narratif du paquet compose', ticket: 7827,
});

/** Métacaractères Markdown refusés dans un texte d'identité : il est substitué dans une prose AVANT son parse. */
const METACARACTERES_MARKDOWN = /[\\`*_[\]<>#|~]/;
const sansMarkdown = (sujet: string) => z.string().regex(/\S/, `${sujet} vide.`).refine((t) => !METACARACTERES_MARKDOWN.test(t), `${sujet} : métacaractère Markdown refusé (\\ \` * _ [ ] < > # | ~).`);

/** Les `fragments` comme mots entiers (bornes Unicode), le plus long d'abord (`alternationDe`) : `nommer`
 *  (`src/noyau/monde/identites.ts`) et le contrôle d'ancre la partagent. */
export function motifEnMot(fragments: readonly string[], drapeaux = 'u'): RegExp {
  return new RegExp(`(?<!\\p{L})(?:${alternationDe(fragments)})(?!\\p{L})`, drapeaux);
}

/** Un REPÈRE d'identité : un fragment VERBATIM du paquet, à l'id STABLE que désigne chaque valeur (`repere`). */
export const repereDIdentiteSchema = nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  fragment: sansMarkdown('fragment du repère'),
}), { id: { label: "identifiant", texte: { regime: "technique" } }, fragment: { label: "fragment du repère", texte: { regime: "technique", usage: "fragment verbatim du paquet remplacé à l’affichage" } } });

/** La forme d'un repère (`repere`, id d'un repère de la même identité) pour une espèce et un sexe : copie
 *  (`source`) ou adaptation (`adapteDe`) d'un passage. */
export const valeurDIdentiteSchema = nommerChamps(z.strictObject({
  repere: z.string().min(1, 'repère vide.'),
  valeur: sansMarkdown('valeur'),
  source: sourceRefSchema.optional(),
  ...champAdapteDe(),
})
  .superRefine(refineAdapteDe)
  .superRefine((v, ctx) => {
    if (v.source === undefined && v.adapteDe === undefined) ctx.addIssue({ code: 'custom', path: ['source'], message: 'provenance manquante : la page copiée (source) ou le passage adapté (adapté de).' });
  }), { repere: { label: "repère", texte: { regime: "technique" } }, valeur: { label: "valeur", texte: { regime: "designation" } }, source: { label: "source" }, ...META_ADAPTE_DE });

/** Une ligne d'identité : la valeur de chaque repère pour une race et un sexe. */
export const ligneDIdentiteSchema = nommerChamps(z.strictObject({
  espece: idDe('race', undefined, { nue: true }),
  sexe: sexeSchema,
  valeurs: listeCle(valeurDIdentiteSchema, 'repere'),
}), { espece: { label: "espèce" }, sexe: { label: "sexe" }, valeurs: { label: "valeurs" } });

/** IDENTITÉ d'un état `heros` (EDO 02 l.112-127) : les repères du paquet et leur forme par espèce et sexe du héros désigné. */
export const identiteSchema = nommerChamps(z.strictObject({
  ancres: z.array(sansMarkdown('ancre')).min(1, 'aucune ancre : une identité en déclare au moins une.'),
  reperes: listeCle(repereDIdentiteSchema, 'id', { min: { taille: 1, message: 'aucun repère : une identité en déclare au moins un.' } }),
  lignes: listeCle(ligneDIdentiteSchema, { nom: 'espèce et sexe', de: (l) => (l.espece && l.sexe ? `${l.espece} ${l.sexe}` : undefined) }),
})
  .superRefine((id, ctx) => {
    const ancres = motifEnMot(id.ancres);
    id.reperes.forEach((r, i) => {
      if (!ancres.test(r.fragment)) ctx.addIssue({ code: 'custom', path: ['reperes', i, 'fragment'], message: `repère « ${r.fragment} » sans ancre : il contient au moins l’une de « ${id.ancres.join(' », « ')} ».` });
    });
    const reperes = new Set(id.reperes.map((r) => r.id));
    id.lignes.forEach((l, j) => {
      const couverts = new Set(l.valeurs.map((v) => v.repere));
      for (const r of reperes) if (!couverts.has(r)) ctx.addIssue({ code: 'custom', path: ['lignes', j, 'valeurs'], message: `repère « ${r} » sans valeur : une ligne couvre tous les repères.` });
      l.valeurs.forEach((v, k) => {
        if (!reperes.has(v.repere)) ctx.addIssue({ code: 'custom', path: ['lignes', j, 'valeurs', k, 'repere'], message: `repère inconnu « ${v.repere} ».` });
      });
    });
  }), { ancres: { label: "ancres", texte: { regime: "technique", usage: "noms du paquet que portent les repères" } }, reperes: { label: "repères" }, lignes: { label: "lignes" } });

/** Ouverture CÉRÉMONIELLE du chapitre (#717, `OuvertureBlock`). Rendu par `<Prose>` : titre et
 *  pitch non vides sont la seule exigence. */
export const sousTitreOuvertureSchema = proseNommee(nommerChamps(z.strictObject({}), {}), 'narratif.ouverture.sousTitre.texte');
export const sousTitreClotureSchema = proseNommee(nommerChamps(z.strictObject({}), {}), 'narratif.clotures[].sousTitre.texte');
export const ouvertureSchema = proseNommee(nommerChamps(z.strictObject({
  surtitre: z.string().optional(),
  titre: z.string().min(1, 'titre vide.'),
  sousTitre: sousTitreOuvertureSchema.optional(),
  chapitre: z.string().optional(),
}), { surtitre: { label: "surtitre" , texte: { regime: "designation"} }, titre: { label: "titre" , texte: { regime: "designation"} }, sousTitre: { label: "sous-titre" }, chapitre: { label: "chapitre" , texte: { regime: "designation"} } }), 'narratif.ouverture.pitch');

/** Une FIN de la campagne (#717, `ClotureBlock`), la première atteinte dans l'ordre de `narratif.clotures` fermant le
 *  chapitre (`termeDUneBande`) ; `pendantJours`, la tenue de `when` avant elle (`Jeu.finsTenues`) ; `perdue`, la bande qui
 *  l'atteint quitte seule la partie que d'autres joueurs continuent (MyEdO/game#5325). `when` évalué au contexte HORS COMBAT (`condCtx`),
 *  d'où le MÊME schéma borné que le `when` d'un lieu de carte (un kind non évaluable serait FAUX
 *  en silence : le chapitre ne se fermerait jamais, sans qu'aucune donnée ne soit fautive). */
export const clotureSchema = structureDuDomaine(nommerChamps(z.strictObject({
  id: z.string().min(1, 'id vide.'),
  when: conditionCondCtxSchema,
  pendantJours: z.number().positive().optional(),
  perdue: z.literal(true).optional(),
  titre: z.string().min(1, 'titre vide.'),
  sousTitre: sousTitreClotureSchema.optional(),
}), { id: { label: "identifiant" , texte: { regime: "technique"} }, when: { label: "condition" }, pendantJours: { label: "jours à tenir" }, perdue: { label: "fin perdue" }, titre: { label: "titre" , texte: { regime: "designation"} }, sousTitre: { label: "sous-titre" } }), {
  raison: 'une fin de la campagne, que seul le narratif du paquet compose', ticket: 7432,
});

/** Pose la VALEUR `valeur` (id déclaré) de l'état de campagne ÉNUMÉRÉ `etat` (`narratif.etats`, #2539) —
 *  EDO 01 l.241. Forme et valeur contrôlées au chargement (`fautesDUsageDEtat`). */
export const poserEtatSchema = nommerChamps(z.strictObject({ type: z.literal('poserEtat'), etat: z.string(), valeur: z.string() }), { type: { label: "type"  }, etat: { label: "état de campagne" , texte: { regime: "technique"} }, valeur: { label: "valeur" , texte: { regime: "technique"} } });

/** Ouvre la DÉSIGNATION d'un héros vivant pour l'état de campagne `etat` de forme `heros` — choix du
 *  joueur, non annulable (EDO 02 l.91) ; `invite` = la prose que la modale affiche. */
export const designerHerosSchema = proseNommee(nommerChamps(z.strictObject({ type: z.literal('designerHeros'), etat: z.string() }), { type: { label: "type"  }, etat: { label: "état de campagne" , texte: { regime: "technique"} } }), 'designerHeros.invite');

/** Remet au joueur un document du narratif (#679) : `documentId` → `narratif.documents`, résolu au parse
 *  du projet (`refsNarrativesPendantes`, `./refs-narratives.ts`). */
export const documentSchema = nommerChamps(z.strictObject({ type: z.literal('document'), documentId: z.string() }), { type: { label: "type"  }, documentId: { label: "document" , texte: { regime: "technique"} } });

/** Mécanique MAISON du carnet d'enquête (#670, aucune règle RAW) : révèle/avance un `Indice` de
 *  `campaignNarratif`. `stade` omis → `revealClue` (`noyau/monde/clues.ts`). */
export const revealClueSchema = nommerChamps(z.strictObject({
  type: z.literal('revealClue'),
  indiceId: z.string(),
  stade: z.string().optional(),
}), { type: { label: "type"  }, indiceId: { label: "indice" , texte: { regime: "technique"} }, stade: { label: "stade" , texte: { regime: "technique"} } });
