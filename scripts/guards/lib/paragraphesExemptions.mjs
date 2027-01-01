// #5395 — exemptions AU SITE de la famille `paragraphe-coupe` (`scripts/raw/check-source-format.mjs`). Une entrée
// `{ fichier, ancre: RegExp, jetons, raison, date }` couvre, sur la 1re moitié que son ancre désigne, ses `jetons` sites
// exactement (`scripts/guards/lib/exemptionsAuSite.mjs`) : deux lignes que le livre imprime séparées. `raison` commence par
// `PDF p.<N> : ` (N 1-based du lecteur PDF), ou par `VO sans PDF : `.

export const EXEMPTIONS_PARAGRAPHE = [
  { fichier: "Source/Warhammer v4 - Aldorf la Couronne de l'Empire/41 - Sudkuste.md", ancre: /^« \*Trompez tous les sorciers/, jetons: 1, raison: 'PDF p.115 : la coupure de journal déborde du bas de la page, la fin de la colonne manque au livre', date: '2026-12-31' },
  { fichier: "Source/Warhammer v4 - Aventures a Ubersreik II/07 - Le Retour du Freux-pecheur.md", ancre: /^LES AVENTURES DU FREUX-PÊCHEUR CHAPITRE 4/, jetons: 1, raison: 'PDF p.16 : page du roman, ouverte au milieu d’une phrase sous son titre courant', date: '2026-12-31' },
  { fichier: "Source/Warhammer v4 - 2.0 Mort sur le Reik/88 - Le ranconneur.md", ancre: /^\*\*Mort sur le Reik :\*\* Aide de jeux 18/, jetons: 1, raison: 'PDF p.151 : légendes des aides de jeu, puis une lettre déchirée qui reprend au milieu d’une phrase', date: '2026-12-31' },
  { fichier: "Source/High Elf Player's Guide/28 - Swordmaster.md", ancre: /^High Elf$/, jetons: 1, raison: 'VO sans PDF : l’espèce, puis une devise dont la lettrine est perdue', date: '2026-12-31' },
]
