import type { AdresseDeVille, ImmersionMontee, Panorama, VueDeLOeil } from '../immersion/immersion';
import type { climatDeVisite } from './climatDeVisite';
import { esc } from '../kit/kit';
import { outilDeScene } from '../kit/piecesDeScene';
import type { Visite } from './immersion';

interface VisiteDeVille {
  racine: HTMLElement;
  immersion: ImmersionMontee;
  vues: VueDeLOeil[];
  visite: Visite;
  ciel: ReturnType<typeof climatDeVisite>;
  signal: AbortSignal;
  planche: boolean;
  panoramas: Panorama[];
}

const option = (valeur: string, nom: string) => `<option value="${esc(valeur)}">${esc(nom)}</option>`;
const groupe = (nom: string, options: string[]) => options.length ? `<optgroup label="${esc(nom)}">${options.join('')}</optgroup>` : '';

export function visiterLaVille({ racine, immersion, vues, visite, ciel, signal, planche, panoramas }: VisiteDeVille) {
  const { adresses } = immersion;
  let enSurvol = false;
  const barre = document.createElement('nav');
  const numerotees: string[] = [], reperes: string[] = [];
  for (const { id, numero, nom } of adresses) {
    if (numero === undefined) reperes.push(option('adresse/' + id, nom));
    else numerotees.push(option('adresse/' + id, numero + ' · ' + nom));
  }
  barre.className = 'commandes-de-ville en-scene gs-commandes';
  barre.setAttribute('aria-label', 'Visite de la ville');
  barre.innerHTML = `<select aria-label="Choisir une vue ou une adresse">
    ${option('pied', 'À pied')}
    ${groupe('Panoramas', panoramas.map((p) => option('ciel/' + p.id, p.nom)))}
    ${groupe('Adresses', numerotees)}
    ${groupe('Repères', reperes)}
    ${planche ? groupe('Cadrages de la rue', vues.map((v) => option('vue/' + v.nom, v.nom))) : ''}
  </select>`
    + outilDeScene({ nom: 'Panorama', touche: 'V', attrs: 'data-basculer' })
    + outilDeScene({ nom: 'Heure', attrs: 'data-horloge title="Heure et météo" aria-expanded="false"' })
    + outilDeScene({ nom: 'Masquer', touche: 'H', attrs: 'data-masquer title="Masquer ou rétablir les commandes (H)"' });
  const choix = barre.querySelector('select')!;
  const bascule = barre.querySelector('[data-basculer]')!.lastChild!;
  racine.append(barre);
  ciel.monter(barre, signal);
  let derniereVue = panoramas.find((p) => p.id === visite.panorama) ?? panoramas[0];
  let destination = planche ? 'vue/' + (vues.find((v) => v.nom === visite.vue) ?? vues[0]).nom : 'pied';
  const adresseInitiale = adresses.find((a) => a.id === visite.adresse);

  function actualiserAdresse(fragment: string) {
    if (location.hash.slice(1) === fragment) return;
    history.replaceState(history.state, '', location.pathname + location.search + (fragment ? '#' + fragment : ''));
  }
  function marcher() {
    if (enSurvol) immersion.survoler(null);
    enSurvol = false;
    bascule.textContent = 'Panorama';
    choix.value = destination;
    if (panoramas.some((p) => '#' + p.id === location.hash)) actualiserAdresse('');
  }
  function rejoindre(adresse: AdresseDeVille) {
    destination = 'adresse/' + adresse.id;
    marcher();
    immersion.poserAdresse(adresse.arrivee, undefined, vues.find((v) => v.nom === adresse.vue));
  }
  function survoler(vue: Panorama) {
    if (document.pointerLockElement) document.exitPointerLock();
    immersion.survoler(vue);
    enSurvol = true;
    choix.value = 'ciel/' + vue.id;
    bascule.textContent = 'À pied';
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
  choix.addEventListener('change', () => {
    choix.blur();
    const cle = choix.value;
    const vue = panoramas.find((p) => 'ciel/' + p.id === cle);
    if (vue) return survoler(vue);
    const adresse = adresses.find((a) => 'adresse/' + a.id === cle);
    if (adresse) return rejoindre(adresse);
    const cadrage = vues.find((v) => 'vue/' + v.nom === cle);
    if (cadrage) destination = cle;
    marcher();
    if (cadrage) immersion.poser(cadrage);
  }, { signal });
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
  if (adresseInitiale) rejoindre(adresseInitiale);
  else if (panoramas.some((p) => p.id === visite.panorama)) survoler(derniereVue);
  else marcher();
}
