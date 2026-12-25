// Ce que le jeu ajoute aux livres reste dans le jeu. La clé `maison` d'une entrée en dit la raison ; quand cette raison pose une valeur, elle
// le dit d'une de ces façons : « Encombrement posé sur… », « Disponibilité que le livre n'imprime pas », « sans prix », « non imprimée ».

/** Le mot par lequel une raison nomme chaque fait qu'un livre peut taire. */
const NOMS = {
  Enc: 'Enc(?:ombrement)?', Prix: '[Pp]rix', Disponibilité: '[Dd]isponibilité', Longueur: '[Ll]ongueur', Allonge: 'Portée', Classe: 'Classe', 'Compétences associées': 'Compétences associées',
}
const SUITE = '[^.;:]*'
const NON_IMPRIMES = Object.entries(NOMS).map(([fait, nom]) => [fait, new RegExp([
  `(?<!\\p{L})${nom}(?!\\p{L})${SUITE}(?<!\\p{L})(?:posée?s?(?!\\p{L})|non (?:imprimé|compté)|que (?:le|nul) livre n['’]imprime|« déterminées par le MJ)`,
  `(?<!\\p{L})(?:n['’]imprim(?:e|ant)|ne dit pas|sans)(?!\\p{L})${SUITE}(?<!\\p{L})${nom}(?!\\p{L})`,
].join('|'), 'u')])

/** Une entrée que nul livre ne donne : elle n'en cite aucun, ou sa raison dit que le sien ne la chiffre pas. */
const horsDesLivres = (e) => !e.source?.book || /sans statbloc propre/.test(e.maison)

/** Une entrée sans les faits que son livre n'imprime pas. */
function selonSonLivre(e) {
  const tus = new Set(NON_IMPRIMES.filter(([, dit]) => dit.test(e.maison)).map(([fait]) => fait))
  if (!tus.size) return e
  return {
    ...e, meta: e.meta?.filter((m) => !tus.has(m.label)), sections: e.sections?.filter((s) => !tus.has(s.title)),
    ...(tus.has('Classe') ? { sub: undefined, group: undefined } : {}),
  }
}

/** Une fiche sans les sections qui portent leur propre raison maison, héritée d'une autre entrée. */
const sansSectionMaison = (e) => (e.sections?.some((s) => s.maison) ? { ...e, sections: e.sections.filter((s) => !s.maison) } : e)

/** Le Compendium tel que les livres l'écrivent, sans les entrées ni les valeurs maison. PURE. */
export const sansMaison = (compendium) => Object.fromEntries(Object.entries(compendium).map(([edition, categories]) => [edition,
  Object.fromEntries(Object.entries(categories).map(([categorie, entrees]) => [categorie, entrees.flatMap((e) => (e.maison === undefined ? [e] : horsDesLivres(e) ? [] : [selonSonLivre(e)]).map(sansSectionMaison))]))]))
