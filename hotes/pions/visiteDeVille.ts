import type { AdresseDeVille, ImmersionMontee, Panorama, PlaceDuVisiteur, VueDeLOeil } from '../immersion/immersion';
import type { DessinDeVille } from '../../src/hote/dessinDeVille';
import type { climatDeVisite } from './climatDeVisite';
import { esc, plaque } from '../kit/kit';
import { monterLeGuide } from './guideDeVille';
import type { Visite } from './immersion';
import { mancheDeLaMarche } from './mancheDeLaMarche';

interface VisiteDeVille {
  racine: HTMLElement;
  immersion: ImmersionMontee;
  trace: DessinDeVille;
  ville: string;
  vues: VueDeLOeil[];
  visite: Visite;
  ciel: ReturnType<typeof climatDeVisite>;
  signal: AbortSignal;
  planche: boolean;
  panoramas: Panorama[];
  /** Où le visiteur reprend sa marche. */
  reprise: PlaceDuVisiteur | null;
}

export function visiterLaVille({ racine, immersion, trace, ville, vues, visite, ciel, signal, planche, panoramas, reprise }: VisiteDeVille) {
  const { adresses } = immersion;
  let enSurvol = false;
  const barre = document.createElement('nav');
  barre.className = 'commandes-de-ville';
  barre.setAttribute('aria-label', 'Visite de la ville');
  barre.innerHTML = (planche ? vues.map((v) => plaque(esc(v.nom), `data-vue="${esc(v.nom)}"`, { taille: 'petite' })).join('') : '')
    + plaque('Panorama · V', 'data-basculer')
    + plaque('Heure', 'data-horloge title="Heure et météo" aria-expanded="false"')
    + plaque('H', 'data-masquer title="Masquer ou rétablir les commandes (H)" aria-label="Masquer les commandes"');
  const bascule = barre.querySelector<HTMLElement>('[data-basculer] span')!;
  racine.append(barre);
  ciel.monter(barre, signal);
  let derniereVue = panoramas.find((p) => p.id === visite.panorama) ?? panoramas[0];
  const adresseInitiale = adresses.find((a) => a.id === visite.adresse);

  function actualiserAdresse(fragment: string) {
    if (location.hash.slice(1) === fragment) return;
    history.replaceState(history.state, '', location.pathname + location.search + (fragment ? '#' + fragment : ''));
  }
  function marcher() {
    if (enSurvol) immersion.survoler(null);
    enSurvol = false;
    bascule.textContent = 'Panorama · V';
    if (panoramas.some((p) => '#' + p.id === location.hash)) actualiserAdresse('');
  }
  function rejoindre(adresse: AdresseDeVille) {
    marcher();
    immersion.poserAdresse(adresse.arrivee, undefined, vues.find((v) => v.nom === adresse.vue));
  }
  function survoler(vue: Panorama) {
    if (document.pointerLockElement) document.exitPointerLock();
    immersion.survoler(vue);
    enSurvol = true;
    bascule.textContent = 'À pied · V';
    derniereVue = vue;
    actualiserAdresse(vue.id);
  }
  function basculer() {
    if (!enSurvol) survoler(derniereVue);
    else marcher();
  }
  function masquer() {
    racine.classList.toggle('sans-commandes');
  }
  racine.addEventListener('pointerup', (e) => {
    if (e.pointerType === 'touch' && racine.classList.contains('sans-commandes')) masquer();
  }, { signal });
  barre.querySelector('[data-basculer]')!.addEventListener('click', basculer, { signal });
  barre.querySelector('[data-masquer]')!.addEventListener('click', masquer, { signal });
  barre.addEventListener('click', ({ target }) => {
    const nom = (target as Element).closest<HTMLElement>('[data-vue]')?.dataset.vue, cadrage = vues.find((v) => v.nom === nom);
    if (!cadrage) return;
    marcher();
    immersion.poser(cadrage);
  }, { signal });
  monterLeGuide({ racine, immersion, trace, ville, panoramas, carnet: visite.groupe?.carnet, nommer: visite.nommer, rejoindre, survoler, signal });
  mancheDeLaMarche(racine, immersion, signal);
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented || racine.closest('[hidden]')) return;
    if (e.target instanceof Element && e.target.closest('input, select, textarea, [contenteditable]')) return;
    if (e.code === 'KeyH') masquer();
    else if (e.code === 'KeyV') basculer();
    else return;
    e.preventDefault();
  }, { signal });
  window.addEventListener('hashchange', () => {
    if (racine.closest('[hidden]')) return;
    const vue = panoramas.find((p) => '#' + p.id === location.hash);
    if (vue) survoler(vue);
    else if (enSurvol) marcher();
  }, { signal });
  if (reprise) {
    immersion.reprendre(reprise);
    marcher();
  } else if (adresseInitiale) rejoindre(adresseInitiale);
  else if (panoramas.some((p) => p.id === visite.panorama)) survoler(derniereVue);
  else marcher();
}
