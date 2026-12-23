/** Le registre des lieux, des colonies et des entreprises sur la carte de campagne. MyEdO/game#5236, #5993, #6503 */
import type { DomaineEnVue } from '../../src/hote/domaines';
import { panoramaDeLaColonie } from './cote';
import { esc, plaque } from './kit';
import { ligneDeListe, puce } from './listes';
import { champ, pourLeFiltre } from './saisies';
import { glose, ligne, rubrique } from './textes';

export type Registre = { domaines: readonly DomaineEnVue[]; entree: 'lieux' | 'etablissements'; carte?: boolean; joueur?: boolean; lieuxAExplorer?: Pick<ReadonlySet<string>, 'has'> };
export interface Consultation { lieu: string; etablissement?: string }

/** Les noms de services ne sont uniques qu'au sein d'un lieu. */
const ouvrir = (lieu: string, etablissement?: string) =>
  `data-domaine="${esc(lieu)}"${etablissement ? ` data-etablissement="${esc(etablissement)}"` : ''}`;
const faits = (liste: DomaineEnVue['faits']) => liste.map(({ libelle, valeur }) =>
  ligne({ libelle: esc(libelle), valeur: esc(valeur) })).join('');

function rang(nom: string, precision: string, cible: string) {
  return ligneDeListe({ marque: puce(), nom: esc(nom), precision: esc(precision),
    fin: plaque('Ouvrir', `${cible} aria-label="Ouvrir ${esc(nom)} · ${esc(precision)}"`, { taille: 'petite' }) });
}

/** Le nom de la fiche qu'ouvre `choix` au registre : l'établissement, sinon le lieu ; `undefined` sans fiche ouverte. */
export const nomDeLaFiche = ({ domaines }: Pick<Registre, 'domaines'>, choix?: Consultation): string | undefined => {
  const d = domaines.find((x) => x.id === choix?.lieu);
  return d?.etablissements.find((e) => e.id === choix?.etablissement)?.nom ?? d?.nom;
};

/** L'accès à la partie distincte est le même depuis le plan et depuis le registre. */
export const accesDuJoueur = (lieu: Pick<DomaineEnVue, 'nom' | 'id'>) =>
  plaque('Partie joueur', `data-jouer-ici="${esc(lieu.id)}" data-nom-depart="${esc(lieu.nom)}"`, { taille: 'petite' });

export const accesALaVisite = (id: string, lieux: Registre['lieuxAExplorer']) =>
  lieux?.has(id) ? plaque('Explorer en 3D', `data-explorer="${esc(id)}"`, { taille: 'petite' }) : '';

export function registreDesDomaines({ domaines, entree, joueur, lieuxAExplorer, carte: avecCarte = true }: Registre, choix?: Consultation, filtre = ''): string {
  const d = domaines.find((x) => x.id === choix?.lieu);
  const service = (lieu: DomaineEnVue, e: DomaineEnVue['etablissements'][number]) =>
    rang(e.nom, [e.entreprise ? 'Entreprise' : '', e.sorte, lieu.nom].filter(Boolean).join(' · '), ouvrir(lieu.id, e.id));
  if (d) {
    const e = d.etablissements.find((x) => x.id === choix?.etablissement);
    const retour = plaque('Liste', 'data-registre', { taille: 'petite' });
    const carte = !avecCarte ? '' : plaque('Sur la carte', `data-choisir-lieu="${esc(d.id)}"`, { taille: 'petite' });
    const explorer = accesALaVisite(e ? `${d.id}/${e.id}` : d.id, lieuxAExplorer);
    const jouer = joueur ? accesDuJoueur(d) : '';
    const detail = e
      ? rubrique({ texte: esc(e.entreprise ? 'Entreprise · ' + e.sorte : e.sorte) })
        + faits(e.faits) + rang(d.nom, d.colonie ? 'Colonie' : 'Lieu', ouvrir(d.id))
      : rubrique({ texte: d.colonie ? 'Colonie' : 'Lieu' }) + faits(d.faits)
        + (d.colonie ? panoramaDeLaColonie(d, undefined, ouvrir) : '')
        + rubrique({ texte: 'Établissements', note: String(d.etablissements.length) })
        + d.etablissements.map((x) => service(d, x)).join('');
    return `<section class="fiche-de-la-carte" data-primitive="registreDesDomaines" data-fiche-domaine><div class="gestes">${retour}${carte}${explorer}${jouer}</div>${detail}</section>`;
  }
  const lieux = entree === 'lieux';
  const actifs = domaines.reduce((n, lieu) => n + (lieux ? Number(lieu.colonie) : lieu.etablissements.filter((e) => e.entreprise).length), 0);
  const titre = lieux ? 'Lieux' : 'Établissements';
  const lignes = domaines.flatMap((lieu) => lieux
    ? [rang(lieu.nom, [lieu.colonie ? 'Colonie' : 'Lieu', lieu.ici ? 'Ici' : '', lieu.etablissements.length + (lieu.etablissements.length === 1 ? ' établissement' : ' établissements')].filter(Boolean).join(' · '), ouvrir(lieu.id))]
    : lieu.etablissements.map((e) => service(lieu, e)));
  return `<section data-primitive="registreDesDomaines" data-registre-domaines>${champ('', 'data-recherche-domaine aria-label="Rechercher dans le registre"', {
    valeur: filtre, attente: lieux ? 'Rechercher un lieu' : 'Nom, activité ou lieu',
  })}${rubrique({ texte: titre, note: [lignes.length, ' · ', lieux ? 'Colonies ' : 'Entreprises ', actifs].join('') })}<div data-resultats>${lignes.join('')}</div>
    <div role="status" data-aucun-domaine hidden>${glose({ texte: 'Aucun résultat.', variante: 'vide' })}</div></section>`;
}

export function filtrerLesDomaines(racine: HTMLElement, filtre: string): void {
  const registre = racine.querySelector<HTMLElement>('[data-registre-domaines]');
  if (!registre) return;
  const mots = pourLeFiltre(filtre).trim().split(/\s+/);
  let visible = false;
  for (const rang of Array.from(registre.querySelectorAll<HTMLElement>('[data-resultats] > *'))) {
    const texte = pourLeFiltre(rang.querySelector('.n')!.textContent ?? '');
    rang.hidden = !mots.every((mot) => texte.includes(mot));
    if (!rang.hidden) visible = true;
  }
  registre.querySelector<HTMLElement>('[data-aucun-domaine]')!.hidden = visible;
}
