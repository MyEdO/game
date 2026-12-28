/**
 * SOURCE UNIQUE du câblage des flux de jet différé — table de DONNÉES PURE (aucun import runtime).
 *
 * Elle vit à part de `rollFlowSpecs.ts` parce que ses consommateurs ne veulent PAS le graphe du store :
 * `noyau/intentionsDeSiege.ts` et `netOwnership` en DÉRIVENT la surface d'intents invité et sa possession, et
 * `rollFlowSpecs` (donc `FLOWS`, donc le store) n'est pas importable depuis là sans cycle d'initialisation.
 *
 * `FLOW_VERBS` porte, par flux, à qui appartient la rangée visée (`pidIsActor`) et le SOUS-ENSEMBLE des verbes de jet qu'il accepte — MAIS PAS
 * le handler : le handler `FLOWS.x` référence `Get`/`Set` → `Jeu`, donc l'inclure dans la source du TYPE créerait un
 * CYCLE (`FLOWS` deviendrait `any`). `FLOWS` (rollFlowSpecs) porte le handler de chaque flux, sous sa clé, pour le
 * seul RUNTIME, avec exhaustivité garantie. Un geste de jet est UN verbe du noyau par verbe de `VERBES_DE_JET` (`jet<Verbe>`), le flux
 * en premier argument (`NOM_DU_VERBE_DE_JET`, `VerbesDeJet`) : la table dit quels flux il accepte (`FluxDuVerbe`).
 */

/** Les verbes du cycle de jet différé (cf. `RollFlowHandlers`). `deciderLIssue` = l'usage de séance qui pose
 *  la réussite ou l'échec d'un Test (`issuesOffertes`) — exposé par les seuls flux à `caps.deciderLIssue`.
 *  `annuler` = « Annuler » unifié (cascade-aware + `onCancel` métier) — exposé par les flux annulables ;
 *  sans `pid` (annuler ferme la modale/cascade entière, pas un slot). `gagnerUnAvantage` = la Chance dépensée avant le jet,
 *  offerte au cœur qui la déclare (CRB 025 l.9) ; `jouerSansMalus` = l'usage de séance d'un Talent, avant le jet (CRB 021 l.652) ;
 *  `jouerLeModificateur` = le bonus qu'un effet laisse au choix de son porteur, avant le jet (PDTC 27 l.363) ;
 *  `imposerLaRelance` = la relance que le lanceur d'un Sort impose au Test de son porteur, au prix de sa Chance (LDB 48 l.197). */
export const VERBES_DE_JET = ['lancer', 'gagnerUnAvantage', 'jouerSansMalus', 'jouerLeModificateur', 'relancer', 'imposerLaRelance', 'ajouterUnDR', 'pactiser', 'forcerLaReussite', 'imposerLeResultat', 'deciderLIssue', 'annuler', 'inverser', 'valider'] as const;
export type RollVerb = (typeof VERBES_DE_JET)[number];

export interface FlowVerbs {
  verbs: readonly RollVerb[];
  /** À QUI appartient la rangée que vise un geste de jet (`pid`) — `true` = l'id du COMBATTANT du slot (la possession du
   *  jet suit son propriétaire, `netOwnership`), `false` = un id de slot SANS acteur propre (Round, étape) → la possession
   *  retombe sur le owner de la modale. */
  pidIsActor: boolean;
}

export const FLOW_VERBS = {
  // `pid` = id d'ÉTAPE (`CascadeStep.id`), pas un combattant : la possession d'un geste de cascade
  // vient du owner de la modale (`modalArbiter` : acteur de l'étape courante / '*' / siège MONDE).
  // `deciderLIssue`, `inverser`, `jouerSansMalus` et `jouerLeModificateur` font exception : ils DÉPENSENT la ressource de l'acteur de l'étape (talent, effet,
  // jeton d'inversion), donc ils sont routés sur LUI (`netOwnership`, `acteurDEtape`),
  // jamais sur la fenêtre — une étape de GROUPE ('*') laissait sinon n'importe quel siège brûler la
  // ressource d'autrui. `valider` valide l'étape courante, quelle que soit son interaction.
  cascade:      { pidIsActor: false, verbs: ['lancer', 'gagnerUnAvantage', 'jouerSansMalus', 'jouerLeModificateur', 'relancer', 'imposerLaRelance', 'ajouterUnDR', 'pactiser', 'forcerLaReussite', 'imposerLeResultat', 'deciderLIssue', 'inverser', 'annuler', 'valider'] },
  manoeuvreDuNavire: { pidIsActor: true, verbs: ['lancer', 'gagnerUnAvantage', 'jouerSansMalus', 'jouerLeModificateur', 'relancer', 'imposerLaRelance', 'ajouterUnDR', 'forcerLaReussite', 'imposerLeResultat', 'pactiser', 'annuler', 'valider'] },
  tirDeBatterie: { pidIsActor: true, verbs: ['lancer', 'gagnerUnAvantage', 'jouerSansMalus', 'jouerLeModificateur', 'relancer', 'imposerLaRelance', 'ajouterUnDR', 'forcerLaReussite', 'imposerLeResultat', 'pactiser', 'annuler', 'valider'] },
  // Étape « batch » DANS une cascade : aucune action de clôture propre — la cascade valide l'étape (`jetValider('cascade')`).
  // PARITÉ de verbes avec l'étape MONO `cascade` : une bande met en jeu les MÊMES règles qu'une étape
  // seule — `deciderLIssue` s'y joue PAR RANGÉE, routé par le porteur du participant
  // (`pidIsActor:true`), jamais sur la fenêtre partagée.
  cascadeEnBande: { pidIsActor: true, verbs: ['lancer', 'gagnerUnAvantage', 'jouerSansMalus', 'jouerLeModificateur', 'relancer', 'imposerLaRelance', 'ajouterUnDR', 'forcerLaReussite', 'imposerLeResultat', 'pactiser', 'deciderLIssue', 'inverser'] },
  // Dé d'une étape de cascade, sur une table ou nu (#942, #1508) : un tirage, pas un Test — ni influence ni clôture
  // propre, la cascade valide l'étape. `pid` = id d'ÉTAPE.
  cascadeTirage: { pidIsActor: false, verbs: ['lancer', 'imposerLeResultat'] },
  // Les dés du monde d'une étape (#1426), déjà tombés : chacun se pose, rien ne s'y lance ni ne s'y influence. `pid` = id de DÉ.
  lotDeDes: { pidIsActor: false, verbs: ['imposerLeResultat'] },
} as const satisfies Record<string, FlowVerbs>;

export type FlowKey = keyof typeof FLOW_VERBS;

/** Les actions des verbes de jet, `jet<Action>…` (#3371 §3.1) : celles de `NOM_DU_VERBE_DE_JET`, et `regler` (`VerbeDeReglage`). */
export type ActionDeJet = 'lancer' | 'gagner' | 'jouer' | 'relancer' | 'ajouter' | 'pactiser' | 'forcer' | 'imposer' | 'decider'
  | 'annuler' | 'inverser' | 'valider' | 'regler';

/** Le verbe du noyau de chaque verbe de jet, le flux en premier argument (`VerbesDeJet`) : la seule source de son nom. */
export const NOM_DU_VERBE_DE_JET = {
  lancer: 'jetLancer', gagnerUnAvantage: 'jetGagnerUnAvantage', jouerSansMalus: 'jetJouerSansMalus', jouerLeModificateur: 'jetJouerLeModificateur', relancer: 'jetRelancer', imposerLaRelance: 'jetImposerLaRelance', ajouterUnDR: 'jetAjouterUnDR', pactiser: 'jetPactiser', forcerLaReussite: 'jetForcerLaReussite',
  imposerLeResultat: 'jetImposerLeResultat', deciderLIssue: 'jetDeciderLIssue', annuler: 'jetAnnuler',
  inverser: 'jetInverser', valider: 'jetValider',
} as const satisfies { [V in RollVerb]: `jet${Capitalize<ActionDeJet>}${string}` };
export type NomDeVerbeDeJet = (typeof NOM_DU_VERBE_DE_JET)[RollVerb];

/** Le verbe de jet que nomme le verbe du noyau `nom`, `null` hors des verbes de jet. */
export const verbeDeJetDe = (nom: string): RollVerb | null => VERBES_DE_JET.find((v) => NOM_DU_VERBE_DE_JET[v] === nom) ?? null;

/** Les flux qui acceptent le verbe de jet `V`. */
export type FluxDuVerbe<V extends RollVerb> = { [K in FlowKey]: V extends (typeof FLOW_VERBS)[K]['verbs'][number] ? K : never }[FlowKey];

/** Le flux `flux` (une donnée de frontière : JSON d'un hôte, intention d'un siège) accepte-t-il le verbe `verbe` ? */
export function fluxAccepte<V extends RollVerb>(flux: unknown, verbe: V): flux is FluxDuVerbe<V> {
  return typeof flux === 'string' && Object.prototype.hasOwnProperty.call(FLOW_VERBS, flux) && (FLOW_VERBS[flux as FlowKey].verbs as readonly RollVerb[]).includes(verbe);
}

/** Les verbes de jet qui agissent sur la fenêtre entière, jamais sur une rangée : l'annulation et la clôture. */
export const estVerbeDeFenetre = (verbe: RollVerb): boolean => verbe === 'annuler' || verbe === 'valider';

/** Le geste de jet `verbe` vise-t-il une rangée (`pid`) ? Toujours, sauf un verbe de fenêtre (`estVerbeDeFenetre`). */
export const viseUneRangee = (verbe: RollVerb): boolean => !estVerbeDeFenetre(verbe);

/** Le geste de jet `verbe` se joue-t-il aussi sans rangée ? Le lancer : sans `pid`, chaque rangée que le siège qui le joue
 *  doit lancer (« Tout lancer »). */
export const rangeeFacultative = (verbe: RollVerb): boolean => verbe === 'lancer';

/**
 * Surface d'intents invité DÉRIVÉE de la table — aucun flux n'a de ligne à écrire dans
 * `noyau/intentionsDeSiege.ts` : les verbes de jet (`NOM_DU_VERBE_DE_JET`), clôture comprise. Le porteur d'un jet peut
 * être le héros d'un autre siège ; la surface ne décide donc rien, elle suit la POSSESSION (`netOwnership.intentAllowedFor`,
 * route de chaque verbe de jet par son flux).
 */
export function coopFlowIntents(): string[] {
  return Object.values(NOM_DU_VERBE_DE_JET);
}
