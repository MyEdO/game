/** La fiche d'un héros, le parcours de sa création et le Compendium. */
import type { ZonesDeLEcran } from '../../../src/hote/ecran/zones';
import { monterLeGabarit } from '../../kit/gabarits';
import { tracerLaFrise } from '../../kit/etapes';
import { bulle, esc } from '../../kit/kit';
import { deALancer } from '../../kit/pieces';
import { defilementDeLaPage, defilerLaPage, surUneColonne, type Cadre } from './cadre';
import type { Gestion } from './tenue';
import type { Panneau, Vue } from './vue';

const fiches = { fiche: '[data-piece="fiche-du-compendium"]', liste: '[data-piece="liste-du-compendium"]' };

/** Montre le Compendium des zones `z` de la vue `v`, et rend à la liste et à la fiche leur défilement. */
export function dessinerLeCodex(g: Gestion, v: Vue, z: Partial<ZonesDeLEcran>, c: Cadre): void {
  const lue = JSON.stringify(z['compendium.fiche']?.[0] ?? null);
  const liste = (z['compendium.liste'] ?? []).flatMap((e) => [e.id, ...e.valeurs.map((b) => b.id)]).join();
  const [relue, memeListe, ouvert] = [g.codex?.lue === lue, g.codex?.liste === liste, !!g.codex];
  g.codex = { vue: v, tenue: g.codex?.tenue ?? {}, lue, liste };
  // La liste garde son défilement tant qu'elle montre les mêmes entrées, le corps de la fiche tant que la même est lue.
  const defiles = () => [...(memeListe ? [`${fiches.liste} [data-defile]`] : []), ...(relue ? [`${fiches.fiche} .gauche > [data-defile]`] : [])]
    .map((s) => g.vue.querySelector<HTMLElement>(s));
  const hauts = defiles().map((e) => e?.scrollTop ?? 0);
  c.poser(monterLeGabarit('compendium', z, g.dessins, g.codex.tenue), () => {
    defiles().forEach((e, k) => { if (e) e.scrollTop = hauts[k]; });
    // Sur une colonne, ce que le geste vient de changer vient en vue : l'entrée lue, sinon la liste.
    if (ouvert && surUneColonne() && !(relue && memeListe)) g.vue.querySelector(fiches[relue ? 'liste' : 'fiche'])?.scrollIntoView({ block: 'start' });
  }, { sansCoin: true });
}

/** Tient la fiche que montre le panneau `v` ; rend ce qui la dessine, `null` sans fiche. */
function tenirLaFiche(g: Gestion, v: Panneau, c: Cadre): (() => void) | null {
  const porteur = v.zones['fiche.porteur'][0]?.id;
  const ouverteAvant = g.fiche?.ouverte;
  const avant = g.fiche?.porteur === porteur ? g.fiche : undefined;
  g.fiche = undefined;
  if (!porteur) return null;
  const auDossier = v.zones['fiche.objet'].some((e) => e.id.startsWith('dossier/'));
  const ouverte = v.zones['fiche.objet'][0]?.id;
  const [pressee, presseeAuDossier] = [avant?.pressee ?? '', auDossier ? avant?.presseeAuDossier ?? '' : ''];
  g.fiche = { vue: v, porteur, pressee, ouverte, presseeAuDossier };
  const haut = avant ? defilementDeLaPage(g) : 0;
  return () => c.poser(monterLeGabarit('fiche', v.zones, g.dessins, { pressee: auDossier ? presseeAuDossier : pressee, avis: c.message, coin: c.coin }), () => {
    // Sur une colonne, la fiche garde son défilement ; la chose qui vient de s'y ouvrir vient en vue.
    if (surUneColonne()) {
      defilerLaPage(g, haut);
      if (ouverte && ouverte !== ouverteAvant) g.vue.querySelector('.chose-ouverte')?.scrollIntoView({ block: 'nearest' });
    }
    tracerLaFrise(g.vue);
  }, { sansCoin: true });
}

const desDuParcours = (g: Gestion): Element[] => [...g.vue.querySelectorAll('.parcours-par-etapes [data-piece="choix"] .des-tires')];

/** Tient le parcours de création que montre le panneau `v` ; rend ce qui le dessine, `null` sans parcours. */
function tenirLeParcours(g: Gestion, v: Panneau, c: Cadre): (() => void) | null {
  const etape = v.zones['creation.titre'].flatMap((l) => l.etapes ?? []).find((b) => b.presse)?.id;
  const avant = g.parcours?.etape === etape ? g.parcours : undefined;
  g.parcours = undefined;
  if (!etape) return null;
  const { pressee, tire } = avant ?? { pressee: '', tire: '' };
  g.parcours = { vue: v, etape, pressee, tire };
  const tires = avant && desDuParcours(g).map((e) => e.textContent);
  const zones = { ...v.zones, ...(deALancer(v.zones['fenetre.corps'], v.zones['fenetre.gestes']) ? {} : v.duJet) };
  const avis = v.refus ? bulle(`<span class="refus" role="alert">${esc(v.refus)}</span>`) : '';
  return () => c.poser(monterLeGabarit('parcours', zones, g.dessins, { pressee, tire, avis, coin: c.coin, disposition: v.disposition, garde: v.garde }), () => {
    tracerLaFrise(g.vue);
    // Un dé qui vient de tomber roule à sa place.
    const tombes = tires ? desDuParcours(g).filter((e, k) => e.textContent && e.textContent !== tires[k]) : [];
    for (const e of tombes) e.classList.add('tombe');
    if (tombes.length) g.vue.querySelector('[data-piece="choix"]')!.classList.add('de-tombe');
  }, { sansCoin: true, garder: !!avant });
}

/** Tient la fiche ou le parcours de la vue `v`, et rend ce qui les dessine. Ils se ferment à leur croix : leur coin est
 *  le seul menu, sans les pages de l'hôte. */
export function ficheOuParcours(g: Gestion, v: Vue, c: Cadre): (() => void) | null {
  const fiche = v.type === 'panneau' ? tenirLaFiche(g, v, c) : (g.fiche = undefined, null);
  if (v.type === 'panneau' && !fiche) return tenirLeParcours(g, v, c);
  g.parcours = undefined;
  return fiche;
}
