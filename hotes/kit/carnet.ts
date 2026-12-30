/**
 * CE QUE LE CARNET LIT (#4411, MyEdO/game#7160) : les zones `carnet.*` de l'hôte (`zonesDuCarnet` de `src/hote/ecran/carnet.ts`), affaires,
 * objectifs, Ambitions, rumeurs et jauges, et le tableau d'annonces d'un service du lieu, aux mêmes zones. `carnetDeScene.ts` le dessine.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Entite, Ligne, Puce } from '../../src/hote/elements';

/** Ce que le kit écrit lui-même au carnet. */
export const MOTS = {
  sous: 'Affaires, objectifs et ambitions',
  affaires: 'Affaires',
  documents: 'Documents remis',
  annonces: 'Annonces',
  objectifs: 'Objectifs',
  finis: 'Terminés',
  ambitions: 'Ambitions',
  jauges: 'Compagnie',
  rumeurs: 'Rumeurs',
  change: 'Ce que cela change',
  leviers: 'Leviers',
  pese: 'Ce qui pèse',
  actes: 'Actes',
  franchies: 'franchies',
  aFranchir: 'À franchir',
  accomplie: 'Accomplie',
  changer: 'Changer',
};

/** Les indices de l'affaire `a` (`indice/<id>`). */
export const indicesDe = (a: Entite) => a.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('indice/'));
/** Le bouton `id` parmi les éléments de `e`. */
export const boutonDe = (e: Entite, id: string) => e.elements.find((x): x is Bouton => x.type === 'bouton' && x.id === id);
/** Le texte de la ligne `id` parmi les éléments de `e`. */
export const texteDe = (e: Entite, id: string) => e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id)?.texte;

/** Les lectures d'un indice, la dernière en tête : par stade, le titre du document qu'il croise (`titre/<stade>`), sa prose
 *  (`lecture/<stade>`) et le texte de ce document, que porte sa `page`. */
export function lecturesDe(i: Entite): { titre: string | undefined; textes: (string | undefined)[] }[] {
  const lignes = i.elements.filter((e): e is Ligne => e.type === 'ligne' && /^(lecture|titre)\//.test(e.id));
  return [...new Set(lignes.map((l) => l.id.slice(l.id.indexOf('/') + 1)))].map((s) => {
    const [lue, doc] = ['lecture', 'titre'].map((p) => lignes.find((l) => l.id === `${p}/${s}`));
    return { titre: doc?.texte, textes: [lue?.texte, doc?.page && texteDe(doc.page, 'texte')] };
  });
}

/** Les puces `p` de l'entrée `e`. */
export const pucesDe = (e: Entite) => e.elements.filter((x): x is Puce => x.type === 'puce');

/** Les étapes (`etape/<id>`) d'une Ambition. */
export const etapesDe = (a: Entite) => a.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('etape/'));
/** La puce qui dit une étape franchie. */
export const franchie = (e: Entite) => pucesDe(e).find((p) => p.id === 'franchie');
/** L'Ambition `a` est accomplie. */
export const accomplie = (a: Entite) => pucesDe(a).some((p) => p.id === 'accomplie');

/** Le choix (`choix/<emplacement>`) que porte une Ambition tenue qui se change. */
export const choixDe = (a: Entite) => a.elements.find((e): e is Entite => e.type === 'entite' && e.id.startsWith('choix/'));

/** L'entrée que tient `pressee`, son id ou celui du choix qu'elle porte ; sans elle, la première. */
export const entreeOuverte = (entrees: readonly Entite[], pressee: string | undefined): Entite | undefined =>
  entrees.find((a) => [a, choixDe(a)].some((e) => e?.id === pressee)) ?? entrees[0];

/** Les entrées réussies, les manquées (`etat`) et celles qui courent encore. */
export function issuesDe(entrees: readonly Entite[]): Record<'enCours' | 'reussis' | 'manques', Entite[]> {
  const issue = (ton: Entite['ton']) => entrees.filter((a) => pucesDe(a).some((p) => p.id === 'etat' && p.ton === ton));
  const [reussis, manques] = [issue('reussite'), issue('echec')];
  return { enCours: entrees.filter((a) => !reussis.includes(a) && !manques.includes(a)), reussis, manques };
}

/** Les offres (`offre/<id>`) d'un service du lieu (`service/<id>`, `ecranDuLieu` de `src/hote/ecran/lieu.ts`). */
export const offresDe = (service: Entite) => service.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('offre/'));

/** Le tableau d'annonces d'un service du lieu aux zones du carnet : son nom au cartouche, le lieu `ici` sous lui, ses
 *  offres (`offresDe`) au rail ; `undefined` sans offre. MyEdO/game#7025 */
export function annoncesDuService(service: Entite, ici: string): Pick<ZonesDeLEcran, 'carnet.titre' | 'carnet.affaires' | 'carnet.documents'> | undefined {
  const offres = offresDe(service);
  if (!offres.length) return undefined;
  const sous: Ligne = { type: 'ligne', id: 'sous', ton: 'neutre', texte: ici, detail: null, touche: null };
  return { 'carnet.titre': [{ type: 'entite', id: 'carnet', ton: 'neutre', nom: service.nom, elements: [sous] }], 'carnet.affaires': offres, 'carnet.documents': [] };
}
