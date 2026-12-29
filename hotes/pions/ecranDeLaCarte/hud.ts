/** Ce qui se pose par-dessus la carte du monde : son cartouche, ses ronds, ses panneaux, sa mini-carte et son socle. */
import { dessinDeLIcone } from '../../../src/hote/icones';
import { teintesDesFactions } from '../../../src/hote/projection';
import { filtrerLesDomaines, nomDeLaFiche, registreDesDomaines } from '../../kit/domaines';
import { ajusterLaScene, cadreA, CADRES, ecran, place, PLACES_SUR_LA_SURFACE } from '../../kit/ecran';
import { carte, cartouche } from '../../kit/figures';
import { cadre, croix, esc, gesteEnRond, plaque, rond, rondsDuZoom } from '../../kit/kit';
import { defilerAuPied } from '../../kit/listes';
import { glose } from '../../kit/textes';
import { ecuDuPlan } from '../compagnies';
import type { CarteOuverte, PanneauDeLaCarte } from './modele';
import { apercuDeLaCompagnie, miniCarte, nomDuLieu, ouEst, panneauDeLaCompagnie, panneauDuLieu, sortieDeLaVille } from './panneaux';

export const panneauAGauche = (s: CarteOuverte) => s.m.panneaux.find((p) => p.aGauche);

export const compagnieChoisie = (s: CarteOuverte) => (s.choix && 'compagnie' in s.choix ? s.choix.compagnie : null);

const teinte = (s: CarteOuverte) => teintesDesFactions(s.m.monde);

const panneau = (s: CarteOuverte): string => {
  if (!s.choix) return '';
  const o = { classe: 'panneau-de-la-carte', tete: croix(s.m.icones.fermer, 'data-lacher', 'petit') };
  if ('panneau' in s.choix) {
    const p = s.m.panneaux.find((x) => x.id === (s.choix as { panneau: string }).panneau)!;
    const lieu = s.choix.fiche?.lieu;
    const contenu = typeof p.contenu === 'string' ? p.contenu : registreDesDomaines({ ...p.contenu, carte: s.m.monde.lieux.some((l) => l.id === lieu) }, s.choix.fiche, s.choix.filtre);
    return cadreA(PLACES_SUR_LA_SURFACE.panneau, contenu, { ...o, ruban: esc((typeof p.contenu === 'string' ? undefined : nomDeLaFiche(p.contenu, s.choix.fiche)) ?? p.nom) });
  }
  if ('lieu' in s.choix) return cadreA(PLACES_SUR_LA_SURFACE.panneau, panneauDuLieu(s.m, s.choix.lieu, teinte(s)), { ...o, ruban: esc(nomDuLieu(s.m.monde, s.choix.lieu)) });
  const c = s.m.monde.compagnies.find((x) => x.id === (s.choix as { compagnie: string }).compagnie)!;
  return cadreA(PLACES_SUR_LA_SURFACE.panneau, panneauDeLaCompagnie(s.m, c, teinte(s)(c.faction)), { ...o, ruban: 'Compagnie' });
};

/** La colonne de gauche : l'avertissement, puis le panneau de gauche ouvert, sa liste seule, des lieux du plan montré
 *  sans ses sorties. */
const colonneDeGauche = (s: CarteOuverte): string => {
  const p = panneauAGauche(s);
  const surLePlan = new Set(s.m.monde.lieux.flatMap((l) => (l.sortie ? [] : [l.id])));
  const avis = s.m.avertissement ? `<div class="avertissement-de-la-carte">${glose({ texte: esc(s.m.avertissement), variante: 'avertissement' })}</div>` : '';
  const ouvert = p && s.gauche.ouvert
    ? cadre(typeof p.contenu === 'string' ? p.contenu : registreDesDomaines({ ...p.contenu, domaines: p.contenu.domaines.filter((d) => surLePlan.has(d.id)) }, undefined, s.gauche.filtre), {
      fond: 'parchemin', ruban: esc(p.nom), classe: 'pan panneau-a-gauche', tete: croix(s.m.icones.fermer, `data-panneau="${esc(p.id)}"`, 'petit'),
    })
    : '';
  return avis || ouvert ? `<div class="place-cadre gauche-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.gauche)}>${avis}${ouvert}</div>` : '';
};

/** Chaque registre ouvert, filtré par sa recherche. */
export const filtrer = (s: CarteOuverte) => {
  const a = s.hud.querySelector<HTMLElement>('.panneau-a-gauche');
  const d = s.hud.querySelector<HTMLElement>('.panneau-de-la-carte');
  if (a) filtrerLesDomaines(a, s.gauche.filtre);
  if (d && s.choix && 'panneau' in s.choix) filtrerLesDomaines(d, s.choix.filtre ?? '');
};

/** Pose le focus en tête du registre ouvert à droite. */
export const viserLeRegistre = (s: CarteOuverte) => s.hud.querySelector<HTMLElement>('.panneau-de-la-carte :is([data-registre], [data-recherche-domaine])')?.focus();

/** Les ronds du zoom, à leur place, chacun fermé au cran de sa borne. */
export const zoom = (s: CarteOuverte) => rondsDuZoom(s.m.icones, { rapprocher: s.vue.niveau < s.m.monde.niveaux.length - 1, eloigner: s.vue.niveau > 0 }, place(PLACES_SUR_LA_SURFACE.zoom));

/** Les autres vues de la carte, en pile à côté du zoom : celles de la page, et la région d'où sort le plan d'une ville ;
 *  sur un écran étroit, le geste hors du jeu, qui quitte alors les ronds. */
const vues = (s: CarteOuverte) => {
  const sortie = sortieDeLaVille(s.m.monde);
  const gestes = [...(s.m.vues ?? []), ...(sortie ? [{ ...sortie, icone: dessinDeLIcone('expedition/cartographie') }] : []), ...(s.m.aide ? [s.m.aide] : [])];
  return gestes.length ? `<div class="vues-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.vues)}>${gestes.map((g) => gesteEnRond(g, 'moyen')).join('')}</div>` : '';
};

export const poserLeHud = (s: CarteOuverte) => {
  const t = teinte(s);
  const liste = () => s.hud.querySelector<HTMLElement>('.panneau-a-gauche > .fond');
  const haut = liste()?.scrollTop ?? 0;
  const ouvert = s.choix && 'panneau' in s.choix ? s.choix.panneau : null;
  const arme = (p: PanneauDeLaCarte) => (p.aGauche ? s.gauche.ouvert : p.id === ouvert);
  const cartes = s.m.socle ?? s.m.monde.compagnies.map((c) => carte({
    nom: esc(c.nom), sous: esc('lieu' in c.ou ? ouEst(s.m.monde, c) : `Vers ${nomDuLieu(s.m.monde, c.ou.marche.vers)}`),
    attrs: `data-choisir-compagnie="${esc(c.id)}"`, apercu: apercuDeLaCompagnie(s.m.monde, c),
    portrait: `<div class="portrait-de-compagnie">${ecuDuPlan(c, t(c.faction), 44, s.m.motifs.emblemes)}</div>`,
    choisie: c.id === compagnieChoisie(s),
  }));
  const neuf = ecran({
    nom: s.m.titre.nom, classe: 'lieu',
    cadres: `<div class="place-cadre" ${place(CADRES.cartouche)}>${cartouche({ icone: s.m.titre.icone, nom: esc(s.m.titre.nom), sous: esc(s.m.titre.sous), ...(s.m.titre.marque ? { marque: esc(s.m.titre.marque) } : {}), taille: 'titre' })}</div>`
      + colonneDeGauche(s)
      + `<div class="ronds-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.ronds)}>${s.m.panneaux.map((p) => rond(p.icone, esc(p.nom), `data-panneau="${esc(p.id)}" aria-pressed="${arme(p)}"`, 'grand', { arme: arme(p) })).join('')}${[s.m.aide, s.m.sortie].flatMap((g) => (g ? [gesteEnRond(g)] : [])).join('')}</div>`
      + panneau(s)
      + cadreA(PLACES_SUR_LA_SURFACE.miniCarte, miniCarte(s.m, s.vue, t), { fond: 'bois', classe: 'mini-carte' })
      + zoom(s)
      + vues(s)
      + (s.m.legende ? `<p class="legende-de-la-carte">${esc(s.m.legende)}</p>` : '')
      + (s.m.appel ? `<div class="appel-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.appel)}>${plaque(esc(s.m.appel.libelle), s.m.appel.attrs, { icone: s.m.appel.icone, armee: !s.m.appel.fermee, fermee: s.m.appel.fermee, taille: 'appel' })}</div>` : ''),
    socle: { cartes, vide: 'Aucune compagnie sur la carte.' },
  });
  if (neuf === s.pose) return filtrer(s);
  s.hud.innerHTML = s.pose = neuf;
  filtrer(s);
  const relue = liste();
  if (relue) relue.scrollTop = haut;
  ajusterLaScene(720);
  defilerAuPied(s.hud);
};
