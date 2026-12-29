/** Les gestes de l'Atelier et les valeurs au moment du geste. MyEdO/game#5236 */
import type { Jeu } from '../../src/hote/elements';
import { cliquerAuClavier, jeuDuClic } from '../kit/elements';
import { avancerLeNombre } from '../kit/personnageDeScene';
import { installerLesListesAChoisir } from '../kit/saisies';
import { ficheDuCatalogue, type FicheDuCatalogue } from './ficheDePnj';
import { combatOuvert } from './combatALEcran';
import { VIE_DE_LA_PAGE } from './page';

export interface SaisieDAtelier {
  valeur: string;
  rang: number;
  cochee: boolean;
  nombre: boolean;
  montants?: Record<string, string>;
  i: number;
  k?: string;
  champ?: string;
  sorte?: string;
  cle?: string;
  ref?: string;
  id?: string;
  carriere?: string;
}

export interface SourceDeListe { carriere?: string; aide: boolean; codex?: string }

interface Gestes {
  saisir: (action: string, saisie: SaisieDAtelier) => void;
  fiche: (source: SourceDeListe, cle: string) => FicheDuCatalogue | undefined;
  dialogueOuvert: () => boolean;
  /** Une chose pressée sur la fiche en scène, sa page tournée, et ce qui la quitte au clavier. */
  regarder: (jeu: Jeu) => void;
  tourner: (onglet: string) => void;
  revenir: () => void;
  reserve: (liste: string, ouvert: boolean) => void;
  importer: (texte: string) => void;
  erreur: (texte: string) => void;
}

function lire(el: HTMLElement): SaisieDAtelier {
  const d = el.dataset;
  const ligne = el.closest<HTMLElement>('[data-rang]')?.dataset;
  const champ = el instanceof HTMLInputElement ? el : undefined;
  return {
    valeur: el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement ? el.value : d.k ?? '',
    cochee: champ?.checked ?? false, nombre: champ?.type === 'number',
    montants: d.a === 'bourse' ? Object.fromEntries([...el.closest('.bloc')!.querySelectorAll<HTMLInputElement>('[data-a="bourse"]')].map((x) => [x.dataset.k!, x.value])) : undefined,
    i: Number(d.i), rang: Number(ligne?.rang), sorte: ligne?.sorte ?? d.sorte,
    k: d.k, champ: d.champ, cle: d.cle, ref: d.ref, id: d.id, carriere: d.carriere,
  };
}

export function brancherLesGestesDAtelier(racine: HTMLElement, g: Gestes): void {
  installerLesListesAChoisir({ fiche: (liste, cle) => {
    const lu = (nom: string) => new RegExp(`data-${nom}="([^"]*)"`).exec(liste.dataset.attrs!)?.[1];
    const fiche = g.fiche({ carriere: lu('carriere-du-niveau'), aide: lu('a') === 'aide', codex: lu('codex') }, cle);
    return fiche ? ficheDuCatalogue(fiche) : '';
  } });
  racine.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    if (cible.closest('.placement')) return;
    if (cible.classList.contains('voile-du-dialogue')) return g.saisir('fermerDialogue', lire(cible));
    const onglet = cible.closest<HTMLElement>('[data-onglet-de-fiche]');
    if (onglet) return g.tourner(onglet.dataset.ongletDeFiche!);
    const pas = cible.closest<HTMLElement>('button[data-pas]:enabled');
    if (pas) {
      // La page se redessine : le rond pressé reprend le focus.
      const ronds = () => [...racine.querySelectorAll<HTMLElement>('button[data-pas]')];
      const rang = ronds().indexOf(pas);
      avancerLeNombre(pas);
      return ronds()[rang]?.focus({ preventScroll: true });
    }
    const jeu = jeuDuClic(cible);
    if (jeu) return g.regarder(jeu);
    const el = cible.closest<HTMLElement>('button[data-a], [role="button"][data-a]');
    if (el?.dataset.a === 'importerFichier') return racine.querySelector<HTMLInputElement>('[data-a="importer"]')!.click();
    if (el) g.saisir(el.dataset.a!, lire(el));
  });
  racine.addEventListener('change', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.closest('.placement')) return;
    if (el instanceof HTMLInputElement && el.dataset.a === 'importer') {
      const fichier = el.files?.[0];
      // Le même fichier se choisit de nouveau.
      el.value = '';
      if (fichier) void fichier.text().then(g.importer, () => g.erreur('La lecture du fichier a échoué.'));
      return;
    }
    if (el.dataset.a && el.dataset.a !== 'recherche') g.saisir(el.dataset.a, lire(el));
  });
  // Au document : le navigateur, son impression finie, rend le focus à la page et non au dialogue.
  document.addEventListener('keydown', (ev) => {
    if (combatOuvert() || !racine.isConnected) return;
    const cible = ev.target as HTMLElement;
    if (ev.key !== 'Escape' || cible.matches('[data-filtre][aria-expanded="true"]')) return;
    if (g.dialogueOuvert()) g.saisir('fermerDialogue', lire(cible));
    else g.revenir();
  }, { signal: VIE_DE_LA_PAGE });
  cliquerAuClavier(racine);
  racine.addEventListener('toggle', (ev) => {
    const d = ev.target as HTMLDetailsElement;
    if (d.matches?.('details.reserve')) g.reserve(d.dataset.liste!, d.open);
  }, true);
  racine.addEventListener('input', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.dataset.a === 'recherche') g.saisir('recherche', lire(el));
  });
}
