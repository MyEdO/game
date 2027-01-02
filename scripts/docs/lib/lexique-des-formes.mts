// LEXIQUE des formes partagées (#1463) : à quoi se reconnaît, dans un littéral d'objet zod, un concept que la grammaire
// déclare déjà (`redeclarations.mts`). Un concept se reconnaît à son NOYAU de clés, au CHAMP qui le porte, ou à l'une de
// ses GRAPHIES ; l'ordre décide, du plus discriminant au plus général.
import type { conceptDe } from '../../../src/data/schemas/grammaire/concepts';

/** Signature canonique d'un objet : ses clés triées, jointes par des virgules. */
export const signature = (cles: readonly string[]): string => [...cles].sort().join(',');

export type IdConceptPose = NonNullable<ReturnType<typeof conceptDe>>;

type Concept = {
  readonly id: string;
  /** Les clés dont la présence, `noyauMin` d'entre elles au moins (toutes par défaut), classe un objet. */
  readonly noyau?: readonly string[];
  readonly noyauMin?: number;
  /** Les clés dont une au moins est exigée en plus du noyau. */
  readonly coPresence?: readonly string[];
  /** Le champ dont le nom suffit à classer ce qu'il porte. */
  readonly champ?: string;
  /** Les signatures exactes qui classent un objet. */
  readonly graphies?: readonly string[];
  /** Un objet qui désigne une entité (`designeUneEntite`) n'est pas ce concept. */
  readonly horsDesignation?: true;
};

const CONCEPTS: readonly Concept[] = [
  { id: 'monnaie', noyau: ['brass', 'gold', 'silver'], noyauMin: 1 },
  { id: 'prix', champ: 'price' },
  { id: 'de', noyau: ['n', 'sides'] },
  // Un fragment porte `sum`, que `formule` prendrait ; une adresse porte `book`, que `source` prendrait.
  { id: 'adresse', noyau: ['book', 'ch', 'parts'] },
  { id: 'fragment', noyau: ['sec', 'secOcc', 'sum'] },
  { id: 'formule', noyau: ['sum', 'sinPoints', 'minimum', 'parTranche'], noyauMin: 1 },
  { id: 'source', noyau: ['book'] },
  // Le domaine d'un réglage a le noyau d'une plage de tirage : sa valeur par défaut ou son pas l'en distingue.
  { id: 'bornes', noyau: ['min', 'max'], coPresence: ['default', 'step'] },
  { id: 'plage', noyau: ['min', 'max'] },
  { id: 'quantite', noyau: ['fixed'] },
  { id: 'palier', noyau: ['seuil'] },
  { id: 'identite-de-heros', noyau: ['ancres', 'lignes', 'reperes'] },
  { id: 'ligne-d-identite', noyau: ['race', 'sex', 'valeurs'] },
  { id: 'valeur-d-identite', noyau: ['repere', 'value'] },
  // `plusBF` sans `flat` est une clé qu'une op étale : ce n'est pas un Dégât d'arme.
  { id: 'degats-arme', noyau: ['plusBF', 'literal'], noyauMin: 1, coPresence: ['flat', 'literal'] },
  // Un Test nomme son sujet ; une rangée de table qui porte la Difficulté de sa ligne reste une plage.
  { id: 'test', noyau: ['difficulty'], coPresence: ['skill', 'characteristic', 'crewTestType', 'aComposer'], horsDesignation: true },
  { id: 'ouverture', noyau: ['titre', 'pitch'] },
  { id: 'cloture', noyau: ['id', 'titre', 'when'] },
  { id: 'narratif', noyau: ['affaires', 'documents', 'etats', 'indices', 'objets', 'presetsPnj'] },
  { id: 'condition', noyau: ['expr', 'kind'] },
  { id: 'effet-d-etat', noyau: ['etat', 'type'], coPresence: ['invite', 'valeur'] },
  { id: 'effet-narratif', noyau: ['documentId', 'indiceId'], noyauMin: 1, coPresence: ['type'] },
  {
    id: 'reference',
    graphies: [
      'id', 'id,spec', 'id,qualityChoice', 'id,qualityChoice,spec', 'wildcard', 'groupe,wildcard', 'qualityChoice,wildcard',
      'choix,id', 'id,type', 'count,id,type', 'of,pick', 'pick,table', 'id,value', 'id,spec,value', 'arg,id', 'arg,id,value',
      'count,id', 'count,texte', 'id,times', 'ref', 'specOptions,wildcard', 'skillId', 'skillId,spec', 'skill,spec',
      'talentId', 'trappingId', 'career', 'random', 'texte',
    ],
  },
];

/** L'objet désigne une entité : il porte une clé d'identité, ou une clé dont le nom annonce une référence. */
const designeUneEntite = (cles: readonly string[]): boolean => cles.some((k) => ['id', 'key', 'nom'].includes(k) || /(Id|Ids|Ref)$/.test(k));

/** Le concept d'un littéral de clés `cles`, porté par le champ `champ` ; `undefined` s'il n'en redit aucun. */
export function conceptDuLitteral(cles: readonly string[], champ: string): string | undefined {
  const a = (k: string) => cles.includes(k);
  return CONCEPTS.find((c) => {
    if (c.graphies) return c.graphies.includes(signature(cles));
    if (c.champ !== undefined) return c.champ === champ;
    if (c.coPresence && !c.coPresence.some(a)) return false;
    if (c.horsDesignation && designeUneEntite(cles)) return false;
    return c.noyau!.filter(a).length >= (c.noyauMin ?? c.noyau!.length);
  })?.id;
}

/** Le concept de chaque pose de la grammaire : celui du lexique, ou le sien quand ses clés seules ne le disent pas. */
export const CONCEPT_DE_LA_POSE: Readonly<Record<IdConceptPose, string>> = {
  'palette-d-objet': 'palette-d-objet',
  'test-au-choix': 'test',
  'test-combinable': 'test',
  'sujet-au-choix': 'test',
  monnaie: 'monnaie',
  'monnaie-partielle': 'monnaie',
  'profil-de-propulsion': 'profil-de-propulsion',
  de: 'de',
  adresse: 'adresse',
  'fragment-blocs': 'fragment',
  'fragment-cellule': 'fragment',
  'formule-somme': 'formule',
  'formule-minimum': 'formule',
  'formule-tranche': 'formule',
  'formule-peche': 'formule',
  source: 'source',
  'source-secondaire': 'source',
  plage: 'plage',
  'plage-ouverte': 'plage',
  quantite: 'quantite',
  'degats-arme': 'degats-arme',
  'condition-flag': 'condition',
  'prose-nommee': 'prose-nommee',
  reference: 'reference',
  'reference-typee': 'reference',
  dotation: 'reference',
  'reference-a-specialisation': 'reference',
  'reference-chiffree': 'reference',
  'tirage-parmi': 'reference',
  'tirage-sur-table': 'reference',
  'trait-pose': 'reference',
  'prix-saisonnier': 'prix',
  'palier-de-billet': 'palier',
  'billet-de-route': 'billet-de-route',
  'offre-d-auberge': 'offre-d-auberge',
  'marchandage-de-billet': 'marchandage-de-billet',
  'provenance-de-valeur': 'provenance-de-valeur',
  'provenances-de-route': 'provenances-de-route',
  'identite-de-heros': 'identite-de-heros',
  'ligne-d-identite': 'ligne-d-identite',
  'valeur-d-identite': 'valeur-d-identite',
  ouverture: 'ouverture',
  cloture: 'cloture',
  'effet-d-etat-poser': 'effet-d-etat',
  'effet-d-etat-designer': 'effet-d-etat',
  'effet-narratif-document': 'effet-narratif',
  'effet-narratif-indice': 'effet-narratif',
  'special-de-jeu': 'special-de-jeu',
  test: 'test',
  'test-etendu': 'test',
  'test-de-reperage': 'test',
  'test-fixe-d-equipage': 'test',
};
