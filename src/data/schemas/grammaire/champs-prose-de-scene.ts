/** #2427 ; #2684. */
export const PROSES_NOMMEES = {
  'narratif.ouverture.pitch': { champ: 'pitch', label: 'texte', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'narratif.indices[].stades[].prose': { champ: 'prose', label: 'texte', regime: 'narration', presence: 'optionnel', porteur: 'folio' },
  'narratif.documents[].prose': { champ: 'prose', label: 'texte', regime: 'document', presence: 'requis', porteur: 'folio' },
  'narratif.recits[].prose': { champ: 'prose', label: 'récit', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'massBattle.terrain': { champ: 'terrain', label: 'terrain', regime: 'narration', presence: 'optionnel', porteur: 'folio' },
  'scenes[].startMessage.texte': { champ: 'texte', label: 'message d’introduction', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'acces.refus.texte': { champ: 'texte', label: 'raison du refus', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'worldMap.places[].prose': { champ: 'prose', label: 'description', regime: 'narration', presence: 'optionnel', porteur: 'folio' },
  'worldMap.places[].landMarket.hostLine': { champ: 'hostLine', label: 'ligne d’accueil', regime: 'narration', presence: 'optionnel', porteur: 'folio' },
  'worldMap.places[].services[].hostLine': { champ: 'hostLine', label: 'ligne d’accueil', regime: 'narration', presence: 'optionnel', porteur: 'folio' },
  'narratif.ouverture.sousTitre.texte': { champ: 'texte', label: 'sous-titre', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'narratif.clotures[].sousTitre.texte': { champ: 'texte', label: 'sous-titre', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'setObjective.desc': { champ: 'desc', label: 'objectif', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'narratif.ambitions[].desc': { champ: 'desc', label: 'ambition', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'narratif.ambitions[].etapes[].desc': { champ: 'desc', label: 'étape', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'narratif.origines[].desc': { champ: 'desc', label: 'récit', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'narratif.origines[].sousTitre.texte': { champ: 'texte', label: 'sous-titre', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'narratif.origines[].selonLePersonnage[].desc': { champ: 'desc', label: 'ce que le personnage y change', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'grantFavor.desc': { champ: 'desc', label: 'faveur', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'stake.authored': { champ: 'authored', label: 'enjeu rédigé', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'narrative.texte': { champ: 'texte', label: 'texte', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'flow.choice.invite': { champ: 'invite', label: 'invite', regime: 'narration', presence: 'requis', porteur: 'folio' },
  'dialogues[].nodes[].desc': { champ: 'desc', label: 'réplique', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'journal.desc': { champ: 'desc', label: 'texte', regime: 'narration', presence: 'requis', porteur: 'adresse' },
  'designerHeros.invite': { champ: 'invite', label: 'invite', regime: 'narration', presence: 'optionnel', porteur: 'folio' },
} as const;

export type CheminProseDeScene = keyof typeof PROSES_NOMMEES;
export type ProseNommee = (typeof PROSES_NOMMEES)[CheminProseDeScene];
export const CHAMPS_PROSE_DE_SCENE = Object.keys(PROSES_NOMMEES) as CheminProseDeScene[];

/** Les chemins de prose d'un document de projet, en notation `adresses.mjs`. */
export function champsProseDeScene(): readonly CheminProseDeScene[] {
  return CHAMPS_PROSE_DE_SCENE;
}
