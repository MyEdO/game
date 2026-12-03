/** Ce qu'un motif de carte est sur le plan : un symbole que la carte SÈME dans une zone ou pose seul (`seme`), un
 *  SYMBOLE posé seul (`symbole`), un APLAT découpé par le contour d'une zone (`aplat`), ou un TRACÉ le long de ses
 *  points (`trace`). */
export type NatureDeMotif = MotifDeCarte['nature'];

/** Motif de carte : `famille/nom` en kebab-case (`vegetation/sapin`, `eau/lac`) et son libellé ; un symbole, semé ou
 *  posé, en variantes figées que l'hôte trace aux teintes du thème, un motif semé avec sa taille et le fond de sa zone ;
 *  un aplat ou un tracé, en attributs SVG. Jetons
 *  `var(--carte-…)` seuls, jamais de couleur en dur. */
export type MotifDeCarte =
  | {
    id: string;
    label: string;
    nature: 'seme';
    /** Contenus INTERNES d'un viewBox `CADRE_DES_MOTIFS`, tirés d'une graine. */
    variantes: string[];
    /** La largeur d'une pose semée, en largeurs du symbole d'un lieu (`LARGEUR_DU_SYMBOLE`). */
    taille: number;
    /** Les attributs SVG du `<path>` de l'aplat qu'une zone de ce motif peint sous son semis, au cadre de la carte
     *  (`CADRE`). */
    fond: string;
  }
  | {
    id: string;
    label: string;
    nature: 'symbole';
    /** Contenus INTERNES d'un viewBox `CADRE_DES_MOTIFS`, tirés d'une graine. */
    variantes: string[];
  }
  | {
    id: string;
    label: string;
    nature: 'aplat' | 'trace';
    /** Les attributs SVG du `<path>` de l'aplat ou du tracé, au cadre de la carte (`CADRE`) ; la largeur d'un tracé
     *  est la sienne (`Trace.largeur`). */
    style: string;
  };

/** Un fichier defs/ = une famille de motifs (la végétation, le relief…). */
export type FamilleDeMotifs = MotifDeCarte[];
