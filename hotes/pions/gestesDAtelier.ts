/** Les gestes de l'Atelier et les valeurs au moment du geste. MyEdO/game#5236 */
import { cliquerAuClavier } from '../kit/elements';
import { installerLesListesAChoisir } from '../kit/saisies';
import { ficheDuCatalogue, type FicheDuCatalogue } from './ficheDePnj';
import { combatOuvert } from './ecranDeCombat';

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
  rencontre?: string;
}

export interface SourceDeListe { carriere?: string; aide: boolean; codex?: string }

interface Gestes {
  saisir: (action: string, saisie: SaisieDAtelier) => void;
  fiche: (source: SourceDeListe, cle: string) => FicheDuCatalogue | undefined;
  consulter: (categorie: string, id: string) => void;
  dialogueOuvert: () => boolean;
  options: (ouvert: boolean) => void;
  reserve: (liste: string, ouvert: boolean) => void;
  poser: () => void;
  importer: (texte: string) => void;
  convertir: (texte: string) => void;
  erreur: (texte: string) => void;
}

function lire(el: HTMLElement): SaisieDAtelier {
  const d = el.dataset;
  const ligne = el.closest<HTMLElement>('[data-rang]')?.dataset;
  const champ = el instanceof HTMLInputElement ? el : undefined;
  return {
    valeur: el instanceof HTMLButtonElement ? d.k ?? '' : (el as HTMLInputElement).value ?? '',
    cochee: champ?.checked ?? false, nombre: champ?.type === 'number',
    montants: d.a === 'bourse' ? Object.fromEntries([...el.closest('.atelier-corps')!.querySelectorAll<HTMLInputElement>('[data-a="bourse"]')].map((x) => [x.dataset.k!, x.value])) : undefined,
    i: Number(d.i), rang: Number(ligne?.rang), sorte: ligne?.sorte ?? d.sorte,
    k: d.k, champ: d.champ, cle: d.cle, ref: d.ref, id: d.id, carriere: d.carriere, rencontre: d.rencontre,
  };
}

export function brancherLesGestesDAtelier(racine: HTMLElement, editeur: HTMLElement, g: Gestes): void {
  installerLesListesAChoisir({ fiche: (liste, cle) => {
    const lu = (nom: string) => new RegExp(`data-${nom}="([^"]*)"`).exec(liste.dataset.attrs!)?.[1];
    const fiche = g.fiche({ carriere: lu('carriere-du-niveau'), aide: lu('a') === 'aide', codex: lu('codex') }, cle);
    return fiche ? ficheDuCatalogue(fiche) : '';
  } });
  const consulter = (el: HTMLElement) => {
    const [categorie, id] = el.dataset.renvoi!.split(':');
    g.consulter(categorie, id);
  };
  editeur.addEventListener('click', (ev) => {
    if ((ev.target as Element).closest('.editeur-de-la-rencontre .plateau')) g.poser();
  });
  racine.addEventListener('click', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    if (cible.closest('.editeur-de-la-rencontre, .plateaux-a-choisir')) return;
    if (cible.classList.contains('voile-du-dialogue')) return g.saisir('fermerDialogue', lire(cible));
    const terme = cible.closest<HTMLElement>('[data-renvoi]');
    if (terme) return consulter(terme);
    const el = cible.closest<HTMLElement>('button[data-a], [role="button"][data-a]');
    for (const menu of racine.querySelectorAll('.autres-gestes[open]')) if (el || !menu.contains(cible)) menu.removeAttribute('open');
    if (el?.dataset.a === 'importerFichier' || el?.dataset.a === 'convertirFichier') {
      const action = el.dataset.a === 'importerFichier' ? 'importer' : 'convertir';
      return racine.querySelector<HTMLInputElement>(`[data-a="${action}"]`)!.click();
    }
    if (el) g.saisir(el.dataset.a!, lire(el));
  });
  racine.addEventListener('change', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.closest('.editeur-de-la-rencontre, .plateaux-a-choisir')) return;
    if (el instanceof HTMLInputElement && (el.dataset.a === 'importer' || el.dataset.a === 'convertir')) {
      const lireLeFichier = el.dataset.a === 'importer' ? g.importer : g.convertir;
      const fichier = el.files?.[0];
      if (fichier) void fichier.text().then(lireLeFichier, () => g.erreur('La lecture du fichier a échoué.'));
      return;
    }
    if (el.dataset.a && el.dataset.a !== 'recherche') g.saisir(el.dataset.a, lire(el));
  });
  racine.addEventListener('keydown', (ev) => {
    if (combatOuvert()) return;
    const cible = ev.target as HTMLElement;
    const menu = cible.closest<HTMLElement>('.autres-gestes[open]');
    if (ev.key === 'Escape' && menu) {
      menu.removeAttribute('open');
      return menu.querySelector('summary')!.focus();
    }
    if (ev.key === 'Escape' && g.dialogueOuvert() && !cible.matches('[data-filtre][aria-expanded="true"]')) g.saisir('fermerDialogue', lire(cible));
  });
  cliquerAuClavier(racine);
  racine.addEventListener('toggle', (ev) => {
    const d = ev.target as HTMLDetailsElement;
    if (d.matches?.('details.options-de-la-fiche')) g.options(d.open);
    if (d.matches?.('details.reserve')) g.reserve(d.dataset.liste!, d.open);
  }, true);
  racine.addEventListener('input', (ev) => {
    const el = ev.target as HTMLElement;
    if (el.dataset.a === 'recherche') g.saisir('recherche', lire(el));
  });
}
