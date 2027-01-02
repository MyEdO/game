import { nommerPorteur, type couverturesDuProjet } from './couvertures';

/** Les fautes RÉFÉRENTIELLES d'un paquet, une phrase chacune : un `couvre` ou un `ecartes[].entree` qui ne
 *  résout à aucune entrée de `entreesConnues`, une entrée à la fois couverte et écartée. Une entrée NON
 *  couverte n'est jamais une faute. PUR. */
export function fautesDeReference(paquet: string, lu: ReturnType<typeof couverturesDuProjet>, entreesConnues: ReadonlySet<string>): string[] {
  const couvertes = new Set(lu.couvertures.map((c) => c.entree));
  return [
    ...lu.couvertures.filter((c) => !entreesConnues.has(c.entree)).map((c) => `${paquet} : ${nommerPorteur(c.porteur)} couvre « ${c.entree} », absente des fiches commitées`),
    ...lu.ecartes.filter((e) => !entreesConnues.has(e.entree)).map((e) => `${paquet} : écart « ${e.entree} », absente des fiches commitées`),
    ...lu.ecartes.filter((e) => couvertes.has(e.entree)).map((e) => `${paquet} : « ${e.entree} » à la fois couverte et écartée`),
  ];
}
