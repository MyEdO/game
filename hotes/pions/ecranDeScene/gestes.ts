/** Les gestes de la scène : le clic du champ, le survol des noms, le glisser, la molette et les touches. */
import { garanti } from '../../../src/lib/garanti';
import { reconnaitreLesGestes } from '../../kit/gestes';
import { caseSousLePoint } from '../plateau';
import { gesteALaTouche, lacherALaSouris, nomDeLaTouche, repondAEntree } from '../touches';
import { auPlateau, glisserLaVue, recadrer, zoomerLaVue } from './cadrage';
import { dire, ditDAbord, idDe } from './noms';
import { marquerLesNoms } from './pose';
import type { SceneMontee, Seuil } from './scene';

const sortieDe = (cible: EventTarget | null) => (cible as Element | null)?.closest<HTMLElement>('.gs-sortie');

const porteurSous = (s: SceneMontee, cible: EventTarget | null) => s.porteurs.get((cible as Element | null)?.closest<HTMLElement>('.pion[data-id], .gs-nom[data-id]')?.dataset.id ?? '');

/** La chose que montre la case sous le point : un décor ne prend pas le pointeur, sa case si. */
const viseeA = (s: SceneMontee, ev: MouseEvent) => {
  const debout = porteurSous(s, ev.target);
  if (debout) return { case: debout.pos, id: debout.id };
  const vueA = (z: number) => caseSousLePoint(s.sol!, ...auPlateau(s, ev.clientX, ev.clientY), z);
  const poses = [...s.porteurs.values()].filter((p) => !p.personne), c = vueA(0);
  const vues = new Map([...new Set(poses.flatMap((p) => p.cases.map(({ z = 0 }) => z)))].map((z) => [z, vueA(z)] as const));
  const pose = poses.find((p) => p.cases.some(({ x, y, z = 0 }) => vues.get(z)?.x === x && vues.get(z)?.y === y));
  return pose ? { case: pose.pos, id: pose.id } : { case: { ...c, z: 0 }, id: undefined };
};

const seuilA = (s: SceneMontee, { x, y }: { x: number; y: number }): Seuil | undefined => s.seuils.find(({ pos }) => pos.x === x && pos.y === y);

function cliquerLeChamp(s: SceneMontee, ev: MouseEvent): void {
  if (!s.sol || s.parle || !s.meneur || (ev.target as Element).closest('.porte-du-tour, .pastilles-entite')) return;
  if (s.marche?.attendue) return s.marche.finir();
  const { case: c, id } = viseeA(s, ev);
  const seuil = id === undefined && seuilA(s, c);
  if (seuil) return seuil.bouton.click();
  if (id !== undefined && ditDAbord(s, s.etiquettes.find(({ el }) => el.dataset.id === id)?.el)) return;
  s.cliquer(c, id);
}

function survolerLeChamp(s: SceneMontee, ev: PointerEvent): void {
  if (!s.sol || !s.meneur || ev.pointerType === 'touch') return;
  const { id, case: c } = viseeA(s, ev);
  dire(s, id ?? seuilA(s, c)?.bouton.dataset.partir ?? '');
}

/** Vrai quand la touche `e` va à autre chose que la scène : un raccourci du navigateur, une saisie, une fenêtre ou la page posée devant elle. */
const vaAilleurs = (s: SceneMontee, e: KeyboardEvent): boolean => {
  const devant = e.key !== 'Escape' && s.racine.matches('.en-fond, .sous-fenetre') ? ', .vue:not(:empty)' : '';
  return e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || !!(e.target as Element | null)?.closest?.(`input, textarea, select, dialog, .pause${devant}`);
};

/** Le bouton que joue la touche nommée `touche`. */
function boutonALaTouche({ pose }: SceneMontee, touche: string): HTMLElement | null | undefined {
  const porte = gesteALaTouche(pose, touche);
  if (porte) return porte;
  if (touche === 'Échap') return document.querySelector<HTMLElement>('.en-scene .retour');
  if (touche !== 'Entrée') return null;
  const reponses = pose.querySelectorAll<HTMLElement>('[data-reponse]');
  return pose.querySelector<HTMLElement>('[data-entree]') ?? (reponses.length === 1 ? reponses[0] : null);
}

/** Referme le groupe ouvert de la barre, sauf quand `cible` est son bouton ou un geste fermé, dont la raison se lit ; vrai s'il y en avait un. */
function refermerLaBarre({ pose }: SceneMontee, cible: Element | null): boolean {
  const ouvert = pose.querySelector<HTMLDetailsElement>('.gs-tiroir[open]');
  if (!ouvert || (cible && ouvert.contains(cible) && !cible.closest('button:not([aria-disabled="true"])'))) return false;
  ouvert.open = false;
  return true;
}

function presserUneTouche(s: SceneMontee, e: KeyboardEvent): void {
  if (s.racine.hidden || !s.racine.isConnected) return;
  if (s.marche?.attendue) return void (e.preventDefault(), s.marche.finir());
  if (vaAilleurs(s, e)) return;
  const touche = nomDeLaTouche(e);
  if (touche === 'Entrée' && repondAEntree(s.pose)) return;
  const bouton = boutonALaTouche(s, touche);
  if (touche === 'Échap' && refermerLaBarre(s, null)) return e.preventDefault();
  if (!bouton || bouton.closest('[aria-disabled="true"], :disabled')) return;
  e.preventDefault();
  bouton.click();
}

function brancherLesNoms(s: SceneMontee): void {
  const { sorties, pose, racine } = s;
  sorties.addEventListener('click', (ev) => { if (ditDAbord(s, sortieDe(ev.target))) ev.stopImmediatePropagation(); }, true);
  sorties.addEventListener('pointerover', (ev) => {
    const el = sortieDe(ev.target);
    if (el && ev.pointerType !== 'touch') dire(s, garanti(idDe(el), el.className, 'nom de la scène'));
  });
  sorties.addEventListener('pointerout', (ev) => { if (ev.pointerType !== 'touch' && !sortieDe(ev.relatedTarget)) dire(s, ''); });
  lacherALaSouris(pose);
  racine.addEventListener('click', (ev) => { refermerLaBarre(s, ev.target as Element); });
  pose.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('[data-plier]')) return;
    racine.classList.toggle('fiche-pliee');
    s.fondDeLaCite.recadrer();
  });
  // Le lieu que l'on choisit sur la carte ouvre sa fiche.
  racine.addEventListener('click', (ev) => { if ((ev.target as Element).closest('.gs-quartier')) racine.classList.remove('fiche-pliee'); }, true);
  pose.addEventListener('click', (ev) => {
    if (!(ev.target as Element).closest('[data-noms]')) return;
    racine.classList.toggle('noms');
    marquerLesNoms(s);
    recadrer(s);
  });
}

/** Branche les gestes de la scène, dont les écoutes de la fenêtre, la marche et le dessin en attente finissent avec `vie`. */
export function brancherLaScene(s: SceneMontee, vie: AbortSignal): void {
  addEventListener('pointerdown', (ev) => { s.auDoigt = ev.pointerType === 'touch'; }, { capture: true, signal: vie });
  brancherLesNoms(s);
  addEventListener('resize', () => {
    if (s.racine.hidden) return;
    if (s.racine.matches('.en-cite')) s.fondDeLaCite.mesurer();
    else recadrer(s);
  }, { signal: vie });
  addEventListener('keydown', (e) => presserUneTouche(s, e), { signal: vie });
  reconnaitreLesGestes(s.champ, { glisser: (dx, dy) => glisserLaVue(s, dx, dy), zoomer: (pas) => zoomerLaVue(s, pas) });
  vie.addEventListener('abort', () => { clearTimeout(s.nette); s.marche?.arreter(); }, { once: true });
  s.champ.addEventListener('click', (ev) => cliquerLeChamp(s, ev));
  s.champ.addEventListener('pointermove', (ev) => survolerLeChamp(s, ev));
}
