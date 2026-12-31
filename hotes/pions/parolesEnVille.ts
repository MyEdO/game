/** LES PAROLES EN VILLE (MyEdO/game#7262) : l'habitant que le visiteur aborde dit les siennes ; la conversation que tient la partie, avec lui ou sans personne,
 *  prend leur place. La rue vit derrière, le visiteur s'arrête. */
import type { EnScene, ReponseEnScene } from '../../src/hote/enScene';
import { t } from '../../src/i18n';
import type { AdresseDeVille, Habitant, ImmersionMontee } from '../immersion/immersion';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLEcran } from '../kit/pose';
import { dessinsSansPartie } from './page';
import { presserDevant } from './touches';

/** Ce que la partie prête à la rue : la conversation qu'elle tient, l'habitant qu'on y aborde à son adresse ou l'adresse que nul ne tient, si elle s'offre, la réponse choisie ; `suivre` : ce qu'elle rappelle dès qu'elle change. */
export interface GroupeQuiParle {
  conversation(): Omit<NonNullable<EnScene['conversation']>, 'replique'> & { replique: string | null } | null;
  aborder(habitant: string | undefined, adresse: AdresseDeVille | undefined): void;
  sOffre(adresse: AdresseDeVille): boolean;
  repondre(id: string): void;
  suivre(relire: () => void): void;
}

/** Les réponses qui rendent la rue au visiteur : la sienne, et celle de la partie. */
const CONGE = 'conge', SUITE = 'suite';
export const LAISSER = 'laisser';
const reponse = (id: string, texte: string): ReponseEnScene => ({ id, texte, marques: [], note: null, refus: null, jeu: { sujet: null } });

/** Tient les paroles de la ville montée dans `racine` ; rend ce qui ouvre celle d'un habitant, ou d'une adresse que nul ne tient. */
export function tenirLesParoles(racine: HTMLElement, immersion: Pick<ImmersionMontee, 'converser'>, groupe: GroupeQuiParle | undefined, signal: AbortSignal): (habitant: Habitant | undefined, adresse: AdresseDeVille | undefined) => void {
  const couche = document.createElement('div'), dessins = dessinsSansPartie();
  couche.className = 'paroles-en-ville en-scene';
  couche.hidden = true;
  racine.append(couche);
  signal.addEventListener('abort', () => couche.remove(), { once: true });
  let propos: { habitant?: Habitant; adresse?: AdresseDeVille; page: number } | null = null, tenue = false;

  function dessiner() {
    const c = groupe?.conversation() ?? null, ouverte = !couche.hidden;
    if (!c && (tenue || !propos?.habitant)) propos = null;
    tenue = !!c;
    couche.hidden = !c && !propos;
    immersion.converser(couche.hidden ? null : { avec: propos?.habitant?.id });
    if (couche.hidden) {
      couche.replaceChildren();
      if (ouverte) racine.querySelector('canvas')?.focus({ preventScroll: true });
      return;
    }
    const repliques = propos?.habitant?.repliques ?? [], aDire = c?.replique ?? repliques[propos?.page ?? 0] ?? '';
    const suite = propos && (c?.replique ?? null) === null && propos.page + 1 < repliques.length;
    poserLEcran(couche, monterLeGabarit('paroleDeVille', {
      nom: c?.orateur?.nom ?? propos?.habitant?.nom ?? propos?.adresse?.nom ?? c?.site,
      metier: !c?.orateur || c.orateur.id === propos?.habitant?.id ? propos?.habitant?.metier : undefined,
      replique: aDire,
      reponses: [...(suite ? [reponse(SUITE, t('ecran.visite.ecouter'))] : []), ...(c?.reponses ?? [reponse(CONGE, t('ecran.enScene.laisser'))])],
    }, dessins));
  }
  const deLaRue: Record<string, (() => void) | undefined> = { [SUITE]: () => { propos!.page++; }, [CONGE]: () => { propos = null; } };
  function repondre(id: string) {
    const geste = deLaRue[id];
    if (!geste) return groupe!.repondre(id);
    geste();
    dessiner();
  }
  const boutonDe = (id: string) => couche.querySelector<HTMLElement>(`[data-reponse="${id}"]:not([aria-disabled="true"])`);
  couche.addEventListener('click', ({ target }) => {
    const bouton = (target as Element).closest<HTMLElement>('button[data-reponse]:not([aria-disabled="true"])');
    if (bouton) repondre(bouton.dataset.reponse!);
  });
  window.addEventListener('keydown', (e) => {
    if (couche.hidden || racine.closest('[hidden]') || e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key !== 'Tab') e.stopImmediatePropagation();
    if (e.key !== 'Escape' || e.repeat) return void presserDevant(couche, e);
    e.preventDefault();
    (boutonDe(LAISSER) ?? boutonDe(CONGE))?.click();
  }, { capture: true, signal });
  groupe?.suivre(dessiner);
  dessiner();
  return (habitant, adresse) => {
    propos = { habitant, adresse, page: 0 };
    groupe?.aborder(habitant?.id, adresse);
    dessiner();
  };
}
