/** Les gestes de l'Atelier et les valeurs au moment du geste. MyEdO/game#5236 */
import { installerLesListesAChoisir } from '../kit/saisies';
import { combatOuvert } from './ecranDeCombat';

export interface SaisieDAtelier {
  valeur: string;
  rang: number;
  cochee: boolean;
  nombre: boolean;
  fichier?: File;
  i: number;
  k?: string;
  champ?: string;
  sorte?: string;
  cle?: string;
  ref?: string;
  id?: string;
  carriere?: string;
  rencontre?: string;
}

export interface SourceDeListe { carriere?: string; aide: boolean; codex?: string }

interface Gestes {
  saisir: (action: string, saisie: SaisieDAtelier) => void;
  fiche: (source: SourceDeListe, cle: string) => string;
  consulter: (categorie: string, id: string) => void;
  dialogueOuvert: () => boolean;
  options: (ouvert: boolean) => void;
  reserve: (liste: string, ouvert: boolean) => void;
  poser: () => void;
}

function lire(el: HTMLElement): SaisieDAtelier {
  const d = el.dataset;
  const ligne = el.closest<HTMLElement>('[data-rang]')?.dataset;
  const champ = el instanceof HTMLInputElement ? el : undefined;
  return {
    valeur: el instanceof HTMLButtonElement ? d.k ?? '' : (el as HTMLInputElement).value ?? '',
    cochee: champ?.checked ?? false, nombre: champ?.type === 'number', fichier: champ?.files?.[0],
    i: Number(d.i), rang: Number(ligne?.rang), sorte: ligne?.sorte ?? d.sorte,
    k: d.k, champ: d.champ, cle: d.cle, ref: d.ref, id: d.id, carriere: d.carriere, rencontre: d.rencontre,
  };
}

export function brancherLesGestesDAtelier(racine: HTMLElement, editeur: HTMLElement, g: Gestes): void {
  installerLesListesAChoisir({ fiche: (liste, cle) => {
    const lu = (nom: string) => new RegExp(`data-${nom}="([^"]*)"`).exec(liste.dataset.attrs!)?.[1];
    return g.fiche({ carriere: lu('carriere-du-niveau'), aide: lu('a') === 'aide', codex: lu('codex') }, cle);
  } });
  const consulter = (el: HTMLElement) => {
    const [categorie, id] = el.dataset.renvoi!.split(':');
    g.consulter(categorie, id);
  };
  editeur.addEventListener('click', (ev) => {
    if ((ev.target as Element).closest('.editeur-de-la-rencontre > .plateau')) g.poser();
  });
  racine.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    if (cible.closest('.editeur-de-la-rencontre, .plateaux-a-choisir')) return;
    if (cible.classList.contains('voile-du-dialogue')) return g.saisir('fermerDialogue', lire(cible));
    const terme = cible.closest<HTMLElement>('.terme[data-renvoi]');
    if (terme) return consulter(terme);
    const el = cible.closest<HTMLElement>('button[data-a]');
    el?.closest('details')?.removeAttribute('open');
    if (el) g.saisir(el.dataset.a!, lire(el));
  });
  racine.addEventListener('change', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.closest('.editeur-de-la-rencontre, .plateaux-a-choisir')) return;
    if (el.dataset.a && el.dataset.a !== 'recherche') g.saisir(el.dataset.a, lire(el));
  });
  racine.addEventListener('keydown', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    if (ev.key === 'Escape' && g.dialogueOuvert() && !cible.closest('.liste-a-choisir')) g.saisir('fermerDialogue', lire(cible));
    else if (ev.key === 'Enter' && cible.matches('.terme[data-renvoi]')) consulter(cible);
  });
  racine.addEventListener('toggle', (ev) => {
    const d = ev.target as HTMLDetailsElement;
    if (d.matches?.('details.descriptions-de-l-encadre')) g.options(d.open);
    if (d.matches?.('details.reserve')) g.reserve(d.dataset.liste!, d.open);
  }, true);
  racine.addEventListener('input', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.dataset.a === 'recherche') g.saisir('recherche', lire(el));
  });
}
