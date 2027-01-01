/** Ce qui se pose par-dessus la carte du monde : ses deux panneaux, et au pied le groupe, où l'on est et ce qui s'y fait. */
import { teintesDesFactions } from '../../../src/hote/pionsDeLaCarte';
import { membresAuPied } from '../../kit/grandeScene';
import { esc } from '../../kit/kit';
import {
  appelDeScene,
  barreDeScene,
  outilDeScene,
  panneauDeScene,
  type GesteDeScene,
  type GroupeDeScene,
  type OutilDeScene,
} from '../../kit/piecesDeScene';
import { filtrerLeRegistre, registreDeScene, type PageDuRegistre } from '../../kit/registreDeScene';
import type { CarteOuverte } from './modele';
import { ficheDeLaCompagnie, ficheDuLieu, listeDesCompagnies, registreDe, sortieDeLaVille } from './panneaux';

export const panneauAGauche = (s: CarteOuverte) => s.m.panneaux.find((p) => p.aGauche);

export const compagnieChoisie = (s: CarteOuverte) => (s.choix && 'compagnie' in s.choix ? s.choix.compagnie : null);

const LACHER: GesteDeScene = { nom: 'Fermer', touche: 'Échap', attrs: 'data-lacher' };
/** Le panneau de la page `p`, `fermer` au bout de ses outils, dans la colonne `classe` ; `cle` garde son défilement. */
const colonne = (s: CarteOuverte, classe: string, { titre, sousTitre, corps, pied }: PageDuRegistre, cle: string, fermer: GesteDeScene): string =>
  `<div class="${classe}">${panneauDeScene({ titre, sousTitre, corps, cle, pied: pied + barreDeFermeture(fermer) }, s.dessins)}</div>`;
const barreDeFermeture = (g: GesteDeScene): string => `<nav class="gs-outils">${outilDeScene(g)}</nav>`;

/** La page que montre le choix du joueur, et sa clé ; `null` sans choix. */
const pageDuChoix = (s: CarteOuverte): { page: PageDuRegistre; cle: string } | null => {
  const { choix, m } = s;
  if (!choix) return null;
  const teinte = teintesDesFactions(m.monde);
  if ('lieu' in choix) return { page: ficheDuLieu(m, choix.lieu, teinte), cle: `lieu/${choix.lieu}` };
  if ('compagnie' in choix) return { page: ficheDeLaCompagnie(m, m.monde.compagnies.find((c) => c.id === choix.compagnie)!, teinte), cle: `compagnie/${choix.compagnie}` };
  const p = m.panneaux.find((x) => x.id === choix.panneau)!, r = registreDe(p), { lieu, etablissement } = choix.fiche ?? {};
  return {
    page: typeof p.contenu === 'string' ? { titre: p.nom, sousTitre: '', corps: p.contenu, pied: '' }
      : r ? registreDeScene({ ...r, carte: m.monde.lieux.some((l) => l.id === lieu) }, choix.fiche, choix.filtre) : listeDesCompagnies(m, teinte, choix.filtre),
    cle: [p.id, lieu, etablissement].filter(Boolean).join('/'),
  };
};

/** Le panneau de gauche ouvert : sa liste seule, des lieux du plan montré sans ses sorties. */
const aGauche = (s: CarteOuverte): string => {
  const p = panneauAGauche(s), r = p && registreDe(p);
  if (!p || !r || !s.gauche.ouvert) return '';
  const surLePlan = new Set(s.m.monde.lieux.flatMap((l) => (l.sortie ? [] : [l.id])));
  const page = registreDeScene({ ...r, domaines: r.domaines.filter((d) => surLePlan.has(d.id)) }, undefined, s.gauche.filtre);
  return colonne(s, 'panneau-a-gauche', page, p.id, { nom: 'Fermer', attrs: `data-panneau="${esc(p.id)}"` });
};

/** Chaque registre ouvert, filtré par sa recherche. */
export const filtrer = (s: CarteOuverte) => {
  const a = s.hud.querySelector<HTMLElement>('.panneau-a-gauche');
  const d = s.hud.querySelector<HTMLElement>('.panneau-de-la-carte');
  if (a) filtrerLeRegistre(a, s.gauche.filtre);
  if (d && s.choix && 'panneau' in s.choix) filtrerLeRegistre(d, s.choix.filtre ?? '');
};

/** Pose le focus en tête du registre ouvert à droite. */
export const viserLeRegistre = (s: CarteOuverte) => s.hud.querySelector<HTMLElement>('.panneau-de-la-carte :is([data-registre], [data-recherche-domaine])')?.focus();

/** Vrai quand le pas `pas` mène à un cran du plan. */
const mene = (s: CarteOuverte, pas: number): boolean => s.m.monde.niveaux[s.vue.niveau + pas] !== undefined;
const cran = (s: CarteOuverte, pas: 1 | -1): OutilDeScene => ({
  ...(pas > 0 ? { nom: 'Rapprocher', touche: '+', icone: 'interface/zoom-avant' } : { nom: 'Éloigner', touche: '-', icone: 'interface/zoom-arriere' }),
  designe: `data-zoom="${pas}"`, attrs: '', fermee: mene(s, pas) ? null : '',
});
/** Ferme ou rouvre les gestes du zoom au cran de la vue, sans redessiner la barre dont l'un tient le focus. */
export const poserLesCrans = (s: CarteOuverte) => {
  for (const b of s.hud.querySelectorAll<HTMLElement>('[data-zoom]')) {
    if (mene(s, Number(b.dataset.zoom))) b.removeAttribute('aria-disabled');
    else b.setAttribute('aria-disabled', 'true');
  }
};

/** La barre : chaque panneau, le geste qui sort du plan de la ville, le zoom, puis les gestes de la page, sous « Menu » s'ils sont plusieurs. */
const barre = (s: CarteOuverte): (OutilDeScene | GroupeDeScene)[] => {
  const { choix, m } = s, sortie = sortieDeLaVille(m.monde);
  const tient = (id: string, gauche?: true) => (gauche ? s.gauche.ouvert : !!choix && 'panneau' in choix && choix.panneau === id);
  return [
    ...m.panneaux.map((p) => ({ nom: p.nom, touche: p.touche, icone: p.icone, attrs: `data-panneau="${esc(p.id)}" aria-pressed="${tient(p.id, p.aGauche)}"` })),
    ...(sortie ? [{ ...sortie, touche: '', icone: 'expedition/cartographie' }] : []),
    cran(s, 1), cran(s, -1),
    ...(m.gestes.length > 1 ? [{ nom: 'Menu', icone: 'interface/reglages', rubriques: [{ gestes: m.gestes }] }] : m.gestes),
  ];
};

export const poserLeHud = (s: CarteOuverte) => {
  const { titre, avertissement, appel, equipe } = s.m;
  const choisi = pageDuChoix(s);
  const neuf = `<div class="gs-chrome gs-carte-vive">${aGauche(s)}${choisi ? colonne(s, 'panneau-de-la-carte', choisi.page, choisi.cle, LACHER) : ''}
    <div class="gs-au-pied">
      <div class="gs-nouvelles">${avertissement ? `<p class="gs-refus" role="alert">${esc(avertissement)}</p>` : ''}</div>
      ${equipe ? membresAuPied(equipe, s.dessins) : ''}
      <div class="gs-lieu${equipe ? '' : ' seul'}"><h1>${esc(titre.nom)}</h1><p>${titre.marque ? `<b>${esc(titre.marque)}</b> · ` : ''}<span>${esc(titre.sous)}</span></p>${appel ? appelDeScene(appel) : ''}${barreDeScene(barre(s), s.dessins)}</div>
    </div>
  </div>`;
  if (neuf === s.pose) return filtrer(s);
  const lus = new Map([...s.hud.querySelectorAll<HTMLElement>('.gs-corps[data-cle]')].map((c) => [c.dataset.cle!, c.scrollTop]));
  s.hud.innerHTML = s.pose = neuf;
  filtrer(s);
  for (const c of s.hud.querySelectorAll<HTMLElement>('.gs-corps[data-cle]')) {
    c.scrollTop = s.m.panneaux.some((p) => p.auPied && p.id === c.dataset.cle) ? c.scrollHeight : lus.get(c.dataset.cle!) ?? 0;
  }
};
