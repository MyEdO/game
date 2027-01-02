/** LE GUIDE TENU PENDANT LA MARCHE (MyEdO/game#7261) : la petite carte glisse sous le visiteur et montre le cap de ce qu'il a repéré ; le guide s'ouvre par-dessus la rue,
 *  cherche, montre une fiche, y mène, et se ferme où l'on était. */
import type { CarnetDeVisite } from '../../src/hote/carnetDeVisite';
import type { CadreDuPlan, DessinDeVille } from '../../src/hote/dessinDeVille';
import type { AdresseDeVille, ImmersionMontee, Panorama } from '../immersion/immersion';
import { PX_PAR_M, traceDeLaVille } from '../kit/guideDeVille';
import { monterLeGabarit } from '../kit/gabarits';
import { poserLeDessin, poserLesCouches, poserLEcran } from '../kit/pose';
import { bilanDuCarnet, choisieAuGuide, nomDeLEndroit, pointsDuPlan, rubriquesDuGuide, type OngletDuGuide, type VilleDuGuide } from './ficheDeVille';
import { dessinsSansPartie } from './page';
import { presserDevant } from './touches';

export interface GuideAMonter {
  racine: HTMLElement;
  immersion: ImmersionMontee;
  trace: DessinDeVille;
  ville: string;
  panoramas: readonly Panorama[];
  carnet?: () => CarnetDeVisite;
  nommer?: VilleDuGuide['nommer'];
  rejoindre: (adresse: AdresseDeVille) => void;
  survoler: (vue: Panorama) => void;
  signal: AbortSignal;
}

/** À quel intervalle (ms) la petite carte suit le visiteur. */
const SUIVI_MS = 100;
/** Les parts de la ville que montre le plan du guide, de près en loin. */
const LOUPES = [0.12, 0.25, 0.5, 1];
/** Ce que la petite carte montre (m) autour du visiteur. */
const PORTEE_M = 62;
const ONGLETS: readonly (readonly [OngletDuGuide, string])[] = [['adresses', 'Adresses'], ['habitants', 'Habitants'], ['vues', 'Vues']];
const VIDES: Record<OngletDuGuide, string> = { adresses: 'Aucune adresse ne porte ce nom.', habitants: 'Parlez aux habitants : vous les retrouverez ici.', vues: 'Aucun point de vue ne porte ce nom.' };

export function monterLeGuide({ racine, immersion, trace: dessin, ville: nom, panoramas, carnet, nommer = () => undefined, rejoindre, survoler, signal }: GuideAMonter) {
  const couche = document.createElement('div');
  racine.append(couche);
  signal.addEventListener('abort', () => couche.remove(), { once: true });
  couche.className = 'guide-de-la-ville en-scene';
  const { trace, carte, guide } = poserLesCouches(couche, { trace: { classes: '' }, carte: { classes: 'petite-carte' }, guide: { classes: '', cachee: true } });
  const { cadre } = dessin, dessins = dessinsSansPartie();
  poserLeDessin(trace, traceDeLaVille(dessin));
  let ici = immersion.place(), onglet: OngletDuGuide = 'adresses', cherche = '', choisi: string | null = null, repere: string | null = null;
  let loupe = LOUPES.length - 2, centre = { x: cadre.x + cadre.largeur / 2, z: cadre.z + cadre.hauteur / 2 };

  function lue(): VilleDuGuide {
    const habitants = immersion.habitants(), tenu = carnet?.() ?? null, nommes = new Set(habitants.map(({ fiche }) => fiche.id));
    return { adresses: immersion.adresses, habitants, inconnus: tenu?.habitants.flatMap((id) => (nommes.has(id) ? [] : immersion.habitant(id) ?? [])) ?? [], evenements: immersion.evenements(), panoramas, carnet: tenu, nommer, ici };
  }
  const estRepere = (cle: string) => cle === repere;
  const part = (): CadreDuPlan => {
    const largeur = cadre.largeur * LOUPES[loupe], hauteur = cadre.hauteur * LOUPES[loupe];
    const borner = (v: number, min: number, etendue: number, montre: number) => Math.min(min + etendue - montre, Math.max(min, v - montre / 2));
    return { x: borner(centre.x, cadre.x, cadre.largeur, largeur), z: borner(centre.z, cadre.z, cadre.hauteur, hauteur), largeur, hauteur };
  };

  let posee = '';
  /** Glisse la petite carte sous le visiteur, et pose ce qu'il a repéré à sa place, au bord s'il est plus loin. */
  function suivre() {
    if (!guide.hidden || racine.closest('[hidden]')) return;
    ici = immersion.place() ?? ici;
    if (!ici) return;
    const v = lue(), vers = choisieAuGuide(v, repere)?.place, endroit = nomDeLEndroit(v, ici), etat = endroit + (v.carnet?.adresses.length ?? '');
    if (posee !== etat) poserLEcran(carte, monterLeGabarit('petiteCarte', { cadre, points: pointsDuPlan(v, () => false), ici: endroit }, dessins));
    posee = etat;
    const poser = (classe: string, transform: string) => { carte.querySelector<HTMLElement | SVGElement>(classe)!.style.transform = transform; };
    poser('.sous-le-visiteur', `translate(${((cadre.x - ici.x) * PX_PAR_M).toFixed(1)}px, ${((cadre.z - ici.z) * PX_PAR_M).toFixed(1)}px)`);
    poser('.visiteur', `rotate(${ici.lacet.toFixed(1)}deg)`);
    carte.querySelector('.repere-de-ville')!.toggleAttribute('hidden', !vers);
    if (vers) poser('.repere-de-ville', `rotate(${(Math.atan2(vers.x - ici.x, ici.z - vers.z) * 180 / Math.PI).toFixed(1)}deg) translateY(${(-Math.min(PORTEE_M, Math.hypot(vers.x - ici.x, vers.z - ici.z)) * PX_PAR_M).toFixed(1)}px)`);
  }

  function dessiner() {
    const v = lue(), ouverte = choisieAuGuide(v, choisi);
    poserLEcran(guide, monterLeGabarit('guideDeVille', {
      ville: nom, bilan: bilanDuCarnet(v), cherche, rubriques: rubriquesDuGuide(v, onglet, cherche), vide: VIDES[onglet],
      onglets: ONGLETS.map(([cle, libelle]) => ({ nom: libelle, attrs: `data-onglet="${cle}"`, tenue: cle === onglet })),
      fiche: ouverte && {
        cle: choisi!, ...ouverte.fiche,
        aller: ouverte.adresse || ouverte.panorama ? { nom: ouverte.adresse ? 'S’y rendre' : 'Voir la ville d’ici', attrs: 'data-aller' } : null,
        gestes: ouverte.place ? [{ nom: estRepere(choisi!) ? 'Ne plus indiquer' : 'Indiquer sur la carte', attrs: `data-reperer aria-pressed="${estRepere(choisi!)}"` }] : [],
      },
      plan: { cadre, part: part(), points: pointsDuPlan(v, () => true), visiteur: ici ?? { ...centre, lacet: 0 }, repere },
    }, dessins));
  }
  function fermer() {
    if (guide.hidden) return;
    guide.hidden = true;
    immersion.attendre(false);
    racine.focus({ preventScroll: true });
    suivre();
  }
  function ouvrir() {
    if (!guide.hidden) return fermer();
    if (document.pointerLockElement) document.exitPointerLock();
    ici = immersion.place() ?? ici;
    if (ici) centre = ici;
    immersion.attendre(true);
    guide.hidden = false;
    dessiner();
    guide.querySelector<HTMLElement>('[data-chercher]')!.focus({ preventScroll: true });
  }
  function choisir(cle: string) {
    choisi = cle;
    const place = choisieAuGuide(lue(), cle)?.place;
    if (place) centre = place;
  }
  const GESTES: Record<string, (valeur: string) => void> = {
    guide: ouvrir, fermerLeGuide: fermer, choisir,
    onglet: (cle) => { onglet = cle as OngletDuGuide; },
    loupe: (pas) => { loupe = Math.min(LOUPES.length - 1, Math.max(0, loupe - Number(pas))); },
    meSituer: () => { if (ici) centre = ici; loupe = 1; },
    reperer: () => { repere = estRepere(choisi!) ? null : choisi; },
    aller() {
      const { adresse, panorama } = choisieAuGuide(lue(), choisi)!;
      fermer();
      if (adresse) rejoindre(adresse);
      else survoler(panorama!);
    },
  };
  couche.addEventListener('click', ({ target }) => {
    for (let el = target as HTMLElement | SVGElement | null; el && el !== couche; el = el.parentElement) {
      const geste = Object.keys(GESTES).find((cle) => el!.dataset[cle] !== undefined);
      if (!geste) continue;
      GESTES[geste](el.dataset[geste]!);
      if (!guide.hidden) dessiner();
      return;
    }
  });
  couche.addEventListener('input', ({ target }) => {
    cherche = (target as HTMLInputElement).value;
    dessiner();
  });
  /** Le plan se tire à la souris ou au doigt, et s'approche à la molette. */
  let prise: { x: number; y: number; depart: typeof centre; tire: boolean } | null = null;
  const echelle = () => part().largeur / Math.max(1, guide.querySelector('[data-plan]')!.clientWidth);
  guide.addEventListener('pointerdown', (e) => {
    if ((e.target as Element).closest('[data-plan]')) prise = { x: e.clientX, y: e.clientY, depart: { x: part().x + part().largeur / 2, z: part().z + part().hauteur / 2 }, tire: false };
  });
  guide.addEventListener('pointermove', (e) => {
    if (!prise || !(prise.tire ||= Math.hypot(e.clientX - prise.x, e.clientY - prise.y) > 4)) return;
    const k = echelle();
    centre = { x: prise.depart.x - (e.clientX - prise.x) * k, z: prise.depart.z - (e.clientY - prise.y) * k };
    const { x, z, largeur, hauteur } = part();
    guide.querySelector('[data-plan]')!.setAttribute('viewBox', `${x} ${z} ${largeur} ${hauteur}`);
  });
  guide.addEventListener('click', (e) => {
    if (prise?.tire) e.stopPropagation();
    prise = null;
  }, { capture: true });
  guide.addEventListener('wheel', (e) => {
    if (!(e.target as Element).closest('[data-plan]')) return;
    e.preventDefault();
    GESTES.loupe(e.deltaY < 0 ? '1' : '-1');
    dessiner();
  }, { passive: false });
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey || racine.closest('[hidden]')) return;
    const enSaisie = e.target instanceof Element && !!e.target.closest('input, select, textarea, [contenteditable]');
    if (!guide.hidden) {
      if (e.key === 'Escape' || (e.code === 'KeyM' && !enSaisie)) {
        e.preventDefault();
        fermer();
      } else presserDevant(couche, e);
      e.stopImmediatePropagation();
    } else if (e.code === 'KeyM' && !enSaisie) {
      e.preventDefault();
      ouvrir();
    }
  }, { capture: true, signal });
  const horloge = setInterval(suivre, SUIVI_MS);
  signal.addEventListener('abort', () => clearInterval(horloge), { once: true });
  suivre();
  return { ouvrir };
}
