/**
 * LE REGISTRE EN SCÈNE (MyEdO/game#5236, MyEdO/game#7875) : les lieux, les colonies et les entreprises, la liste où chercher, puis la
 * fiche d'un lieu ou d'un établissement.
 */
import type { DomaineEnVue } from '../../src/hote/domaines';
import { esc } from './kit';
import { appelDeScene, faitsDeScene, ligneDeScene, outilsDeScene, rechercheDeScene, type GesteDeScene } from './piecesDeScene';
import { motsDuFiltre, pourLeFiltre } from './saisies';

export type Registre = { domaines: readonly DomaineEnVue[]; entree: 'lieux' | 'etablissements'; carte?: boolean; joueur?: boolean; lieuxAExplorer?: Pick<ReadonlySet<string>, 'has'> };
export interface Consultation { lieu: string; etablissement?: string }
/** Ce que montre un panneau du registre (`panneauDeScene`) : son corps et son pied en HTML. */
export interface PageDuRegistre { titre: string; sousTitre: string; corps: string; pied: string }

/** Les noms de services ne sont uniques qu'au sein d'un lieu. */
const rang = (nom: string, precision: string, lieu: string, etablissement?: string): string => ligneDeScene({
  nom, precision, attrs: `data-domaine="${esc(lieu)}"${etablissement ? ` data-etablissement="${esc(etablissement)}"` : ''}`,
});
const service = (lieu: DomaineEnVue, e: DomaineEnVue['etablissements'][number]): string =>
  rang(e.nom, [e.entreprise ? 'Entreprise' : '', e.sorte === e.nom ? '' : e.sorte, lieu.nom].filter(Boolean).join(' · '), lieu.id, e.id);
const compte = (n: number, un: string, plusieurs = `${un}s`): string => `${n} ${n > 1 ? plusieurs : un}`;

/** Le pied d'une fiche : ses outils `outils`, et l'appel qui y joue la partie du groupe quand `joueur`. MyEdO/game#7541 */
export const piedDuLieu = (lieu: Pick<DomaineEnVue, 'nom' | 'id'>, joueur: boolean | undefined, outils: readonly GesteDeScene[]): string =>
  outilsDeScene(outils) + (joueur ? appelDeScene({ nom: 'Jouer d’ici', attrs: `data-jouer-ici="${esc(lieu.id)}" data-nom-depart="${esc(lieu.nom)}"` }) : '');
/** Le geste qui visite le lieu `id` en trois dimensions, s'il est bâti. */
export const allerVisiter = (id: string, lieux: Registre['lieuxAExplorer']): GesteDeScene[] =>
  (lieux?.has(id) ? [{ nom: 'Explorer en 3D', attrs: `data-explorer="${esc(id)}"` }] : []);

function fiche(d: DomaineEnVue, { joueur, lieuxAExplorer, carte = true }: Registre, choix: Consultation): PageDuRegistre {
  const e = d.etablissements.find((x) => x.id === choix.etablissement);
  const pied = piedDuLieu(d, joueur, [
    { nom: 'Liste', attrs: 'data-registre' },
    ...(carte ? [{ nom: 'Sur la carte', attrs: `data-choisir-lieu="${esc(d.id)}"` }] : []),
    ...allerVisiter(e ? `${d.id}/${e.id}` : d.id, lieuxAExplorer),
  ]);
  const genre = d.colonie ? 'Colonie' : 'Lieu';
  return e
    ? { titre: e.nom, sousTitre: e.entreprise ? `Entreprise · ${e.sorte}` : e.sorte, corps: faitsDeScene(e.faits) + rang(d.nom, genre, d.id), pied }
    : { titre: d.nom, sousTitre: genre, corps: faitsDeScene(d.faits) + (d.etablissements.length ? `<h3>Établissements</h3>${d.etablissements.map((x) => service(d, x)).join('')}` : ''), pied };
}

/** Les `lignes` d'une liste, sous le champ `nom` où la filtrer, à la valeur `filtre` (`filtrerLeRegistre`). */
export const listeFiltree = (nom: string, filtre: string, lignes: readonly string[]): string =>
  `${rechercheDeScene({ nom, valeur: filtre, attrs: 'data-recherche-domaine' })}<div data-resultats>${lignes.join('')}</div><p role="status" data-aucun-domaine hidden>Aucun résultat.</p>`;

/** Le registre `r` à la fiche que nomme `choix`, à sa liste sans elle, le champ où la filtrer à la valeur `filtre`. */
export function registreDeScene(r: Registre, choix?: Consultation, filtre = ''): PageDuRegistre {
  const { domaines } = r, lieux = r.entree === 'lieux';
  const d = domaines.find((x) => x.id === choix?.lieu);
  if (d) return fiche(d, r, choix!);
  const services = domaines.flatMap((l) => l.etablissements);
  const lignes = lieux
    ? domaines.map((l) => rang(l.nom, [l.colonie ? 'Colonie' : '', l.ici ? 'Ici' : '', compte(l.etablissements.length, 'établissement')].filter(Boolean).join(' · '), l.id))
    : domaines.flatMap((l) => l.etablissements.map((e) => service(l, e)));
  const actifs = lieux ? domaines.filter((l) => l.colonie).length : services.filter((e) => e.entreprise).length;
  return {
    titre: lieux ? 'Lieux' : 'Établissements',
    sousTitre: [compte(lignes.length, lieux ? 'lieu' : 'établissement', lieux ? 'lieux' : undefined), actifs ? compte(actifs, lieux ? 'colonie' : 'entreprise') : ''].filter(Boolean).join(' · '),
    corps: listeFiltree(lieux ? 'Rechercher un lieu' : 'Nom, activité ou lieu', filtre, lignes),
    pied: '',
  };
}

/** Ne garde de la liste montrée sous `racine` que ce qui porte chaque mot de `filtre`. */
export function filtrerLeRegistre(racine: HTMLElement, filtre: string): void {
  const resultats = racine.querySelector<HTMLElement>('[data-resultats]');
  if (!resultats) return;
  const mots = motsDuFiltre(filtre);
  let visible = false;
  for (const r of Array.from(resultats.children) as HTMLElement[]) {
    const texte = pourLeFiltre(r.textContent ?? '');
    r.hidden = !mots.every((mot) => texte.includes(mot));
    if (!r.hidden) visible = true;
  }
  racine.querySelector<HTMLElement>('[data-aucun-domaine]')!.hidden = visible;
}
