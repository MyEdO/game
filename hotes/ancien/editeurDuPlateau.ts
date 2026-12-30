/** L'éditeur 2D sur le gabarit d'édition. MyEdO/game#6789 */
import { calqueAffiche } from '../../src/hote/editeur/calques';
import { jouerDansLEdition } from '../../src/hote/editeur/gestes';
import { reperesDuPlan, zonesDeLEditeur } from '../../src/hote/editeur/vues';
import { ligne } from '../../src/hote/elements';
import { ErreurDeGeste } from '../../src/hote/partie';
import { ajusterLaScene } from '../kit/ecran';
import { brancherLesElements, type DessinsDeLHote } from '../kit/elements';
import { monterEnPanneaux } from './gabarits';
import { esc } from '../kit/kit';
import { onglets } from './primitives';
import { filtrerLeVolet } from './voletsDEdition';
import { calquesDEdition } from './calquesDEdition';
import { monterLaCarteDEdition } from './carteDEdition';
import { monterLaSceneDEdition } from '../pions/sceneDEdition';

type Session = Parameters<typeof jouerDansLEdition>[0];

export interface OptionsDeLEditeurDuPlateau {
  dessins: DessinsDeLHote;
  quandEdite: (s: Session) => void;
  fermer?: () => void;
  calques?: ReturnType<typeof calquesDEdition>;
  /** Joue la scène de la session ; rend pourquoi elle ne se joue pas, `null` si elle se joue. */
  tester?: (s: Session) => Promise<string | null>;
  /** Écrit au dépôt le projet de la session ; rend pourquoi il ne s'écrit pas, `null` s'il s'écrit. */
  enregistrer?: (s: Session) => Promise<string | null>;
  chapitre?: (book: string, ch: string) => Promise<string | null>;
}

const montages = new WeakMap<HTMLElement, () => void>();

/** La surface n'est remplacée qu'au changement de document. Les cadres sont reconstruits à chaque geste. */
export function monterLEditeurDuPlateau(racine: HTMLElement, depart: Session, o: OptionsDeLEditeurDuPlateau) {
  if (depart.tester && !o.tester) throw new Error('Cet éditeur doit fournir l’essai de la scène.');
  if (depart.depot && !o.enregistrer) throw new Error('Cet éditeur doit fournir l’enregistrement au dépôt.');
  montages.get(racine)?.();
  racine.innerHTML = '<div class="ecran-a-surface edition"><div class="surface-de-l-ecran"></div><div class="hud"></div></div>';
  const surface = racine.querySelector<HTMLElement>('.surface-de-l-ecran')!;
  const hud = racine.querySelector<HTMLElement>('.hud')!;
  const calques = o.calques ?? calquesDEdition();
  let scene: ReturnType<typeof monterLaSceneDEdition> | undefined;
  let carte: ReturnType<typeof monterLaCarteDEdition> | undefined;
  let s = depart;
  let refus = '';
  let ferme = false;
  const filtres = new Map<string, string>();
  const voletParDocument = new Map<Session['document'], string>();
  const ajuster = () => {
    // Retiré, l'éditeur laisse son échelle à l'écran qui le remplace.
    if (!racine.isConnected) return;
    ajusterLaScene(720);
    const plan = hud.querySelector<HTMLElement>('.tour-du-plan > .fond');
    if (!plan || window.innerWidth < 900) {
      Object.assign(surface.style, { left: '', top: '', width: '', height: '' });
      return;
    }
    const { x, y, width, height } = plan.getBoundingClientRect();
    Object.assign(surface.style, { left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px` });
  };

  function fermer(): void {
    if (ferme) return;
    ferme = true;
    window.removeEventListener('resize', ajuster);
    scene?.fermer();
    carte?.fermer();
    calques.fermer();
    racine.replaceChildren();
    montages.delete(racine);
  }

  function rendre(): void {
    if (ferme) return;
    const zones = zonesDeLEditeur(s);
    const avis = refus || calques.avertissement();
    if (avis) zones['editeur.pointee'] = [...zones['editeur.pointee'], ligne('refus', avis, 'echec')];
    const plan = { ...reperesDuPlan(s), volet: voletParDocument.get(s.document) };
    const sections = new Set([...hud.querySelectorAll<HTMLDetailsElement>('details[data-section][open]')].map((e) => e.dataset.section));
    const defilements = [...hud.querySelectorAll('.fond, .defile')].map((e) => [e.scrollLeft, e.scrollTop]);
    hud.innerHTML = monterEnPanneaux('edition', zones, o.dessins, { fermer: o.fermer ? true : undefined, plan });
    for (const champ of hud.querySelectorAll<HTMLInputElement>('[data-filtre-volet]')) {
      const valeur = filtres.get(champ.dataset.filtreVolet!);
      if (valeur) {
        champ.value = valeur;
        filtrerLeVolet(champ);
      }
    }
    hud.querySelectorAll<HTMLDetailsElement>('details[data-section]').forEach((el) => { if (sections.has(el.dataset.section)) el.open = true; });
    ajuster();
    hud.querySelectorAll('.fond, .defile').forEach((el, i) => {
      if (defilements[i]) [el.scrollLeft, el.scrollTop] = defilements[i];
    });
    if (s.document !== 'scene') { scene?.fermer(); scene = undefined; }
    if (s.document !== 'carte') { carte?.fermer(); carte = undefined; }
    if (s.document === 'scene') {
      scene ??= monterLaSceneDEdition(surface, o.dessins, jouer);
      scene.rendre(s, calques.url(s));
    } else if (s.document === 'carte') {
      carte ??= monterLaCarteDEdition(surface, o.dessins, jouer);
      carte.rendre(zones['editeur.carte'], calqueAffiche(s), calques.url(s), { titre: plan.titre, routes: plan.routes });
    }
  }

  /** Dit pourquoi l'hôte n'a pas fait ce que la session lui demande ; rien s'il l'a fait. */
  function refuser(raison: string | null): void {
    if (raison === null) return;
    refus = raison;
    rendre();
  }

  function effets(avant: Session | null): void {
    calques.actualiser(avant, s, jouer);
    if (s.depot?.enCours && !avant?.depot?.enCours && o.enregistrer) {
      void o.enregistrer(s).then((raison) => {
        jouer({ edition: { geste: 'enregistrement', reussi: raison === null } });
        refuser(raison);
      });
    }
    const demande = s.source.chapitreEnAttente;
    if (demande && demande !== avant?.source.chapitreEnAttente) {
      const { book, ch } = demande;
      const recevoir = (texte: string | null) => {
        if (s.source.chapitreEnAttente === demande) jouer({ edition: { geste: 'chapitre', book, ch, texte } });
      };
      void (o.chapitre?.(book, ch) ?? Promise.resolve(null)).then(recevoir, () => recevoir(null));
    }
  }

  function jouer(jeu: object): void {
    if (ferme) return;
    const avant = s;
    refus = '';
    try {
      s = jouerDansLEdition(avant, jeu);
    } catch (e) {
      if (!(e instanceof ErreurDeGeste) || e.categorie === 'permission') throw e;
      if (e.categorie === 'regle') refus = e.message;
      rendre();
      return;
    }
    effets(avant);
    o.quandEdite(s);
    if ('edition' in jeu && jeu.edition && typeof jeu.edition === 'object' && 'geste' in jeu.edition && jeu.edition.geste === 'tester') void o.tester?.(s).then(refuser);
    rendre();
  }

  montages.set(racine, fermer);
  window.addEventListener('resize', ajuster);
  brancherLesElements(hud, jouer);
  hud.addEventListener('input', (ev) => {
    const champ = ev.target;
    if (!(champ instanceof HTMLInputElement) || !champ.dataset.filtreVolet) return;
    filtres.set(champ.dataset.filtreVolet, champ.value);
    filtrerLeVolet(champ);
  });
  hud.addEventListener('keydown', (ev) => {
    const champ = ev.target;
    if (!(champ instanceof HTMLInputElement) || !champ.dataset.filtreVolet || ev.isComposing) return;
    if (ev.key === 'Escape' && champ.value) {
      ev.stopPropagation();
      champ.value = '';
      champ.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      filtrerLeVolet(champ)?.focus();
    }
  });
  hud.addEventListener('click', (ev) => {
    const cible = ev.target as HTMLElement;
    const volet = cible.closest<HTMLElement>('.volets-d-edition [data-a="onglet"]')?.dataset.k;
    if (volet) {
      // Garder les saisies de l’inspecteur et le défilement de chaque volet.
      voletParDocument.set(s.document, volet);
      const cadre = cible.closest<HTMLElement>('.volets-d-edition')!;
      const pages = [...cadre.querySelectorAll<HTMLElement>('[data-volet]')];
      for (const page of pages) page.hidden = page.dataset.volet !== volet;
      cadre.querySelector('.onglets')!.outerHTML = onglets(pages.map((page) => [page.dataset.volet!, esc(page.getAttribute('aria-label')!)]), volet);
      cadre.querySelector<HTMLElement>('[data-volet]:not([hidden]) button:enabled')?.focus({ preventScroll: true });
      return;
    }
    if (cible.closest('[data-a="fermer-panneau"]')) o.fermer?.();
  });
  effets(null);
  o.quandEdite(s);
  rendre();
  return { jouer, rendre, fermer };
}
