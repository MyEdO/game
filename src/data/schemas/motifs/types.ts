/** Motif de carte : un symbole que la carte sème ou pose, en variantes figées, que l'hôte trace aux teintes du thème. */
export interface MotifDeCarte {
  /** `famille/nom` en kebab-case (`vegetation/sapin`, `lieu/grande-ville`). */
  id: string;
  label: string;
  /** Contenus INTERNES d'un viewBox `CADRE_DES_MOTIFS`, tirés d'une graine ; jetons `var(--carte-…)` seuls, jamais de
   *  couleur en dur. */
  variantes: string[];
}

/** Un fichier defs/ = une famille de motifs (la végétation, le relief…). */
export type FamilleDeMotifs = MotifDeCarte[];
