/** Le socle du tour manuel, posé par l'hôte sous le plateau vivant. MyEdO/game#5236, #5742, #5209 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Entite, Ligne } from '../../src/hote/elements';
import { rondDeFin } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, caseObjet, esc } from './kit';
import { rangDePas } from './marques';

export const TOUR = {
  cadres: [{ role: 'socle', ruban: 'Gestes', zones: ['combat.actif', 'combat.rapides', 'combat.offres', 'combat.avis', 'combat.apercu'] }],
  socle: [],
} as const satisfies Gabarit;

/** Une case garde son rang même vide, et son refus si le geste est indisponible. */
function rapide(e: Bouton | Ligne, i: number, d: DessinsDeLHote): string {
  const nom = e.type === 'bouton' ? e.libelle : e.texte;
  const geste = e.type === 'bouton' ? {
    attrs: `${gesteDuBouton(e)} aria-label="${esc(nom)}" aria-pressed="${e.presse}"`,
    refus: e.refus, icone: e.icone ? d.icone(e.icone) : undefined,
  } : {};
  return `<div class="raccourci"><span class="chiffres">${i + 1}</span>${caseObjet({ nom, apercu: { nom, texte: e.detail ?? '' }, ...geste })}</div>`;
}

function mouvement(e: Entite): string {
  const pas = e.elements.filter((p) => p.type === 'puce');
  const reste = e.elements.find((p) => p.type === 'ligne');
  return `<div class="pas-du-tour">${esc(e.nom)} ${esc(reste?.texte ?? '')} ${rangDePas({ pleins: pas.filter((p) => p.ton === 'reussite').length, total: pas.length, taille: 'petit' })}</div>`;
}

/** Toutes les offres restent jouables. Le geste de fin sort du menu et reste dans sa zone d'origine. */
export function barreDuTour(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote): string {
  const [socle] = TOUR.cadres;
  const [qui, cases, offres, avis, apercu] = socle.zones;
  const actif = z[qui]?.[0];
  const parts = z[offres] ?? [];
  const fin = parts.flatMap((c) => c.valeurs).find((b) => b.touche === 'fin_de_tour');
  const action = parts.find((c) => c.id === 'economie/action');
  const autres = parts.flatMap((c) => {
    const valeurs = c.valeurs.filter((b) => b !== fin);
    return c === action || !valeurs.length ? [] : [{ ...c, valeurs }];
  });
  const elements = actif?.elements ?? [];
  const portrait = dessinerLesElements(elements.filter((e) => e.type === 'portrait' || e.type === 'jauge'), d);
  const compte = elements.map((e) => {
    if (e.type === 'entite' && e.id === 'mouvement') return mouvement(e);
    return e.type === 'portrait' || e.type === 'jauge' ? '' : dessinerLesElements([e], d);
  }).join('');
  const raccourcis = (z[cases] ?? []).map((e, i) => rapide(e, i, d)).join('');
  const menu = autres.length ? `<details class="gestes-du-tour"><summary>${esc(socle.ruban)}</summary>${cadre(dessinerLesElements(autres, d), { fond: 'parchemin' })}</details>` : '';
  const principal = action?.valeurs.filter((b) => b !== fin).map((b) => bouton(b, d, 'petite')).join('') ?? '';
  const actions = `<div class="actions-du-tour">${menu}<b class="rubrique">${esc(action?.libelle ?? '')}</b><div>${principal}</div></div>`;
  const infos = [avis, apercu].map((zone) => `<div data-zone="${zone}">${dessinerLesElements(z[zone] ?? [], d)}</div>`).join('');
  const panneau = cadre(`<div class="etat-du-tour">${compte}<div data-zone="${cases}">${raccourcis}</div></div>
    <div data-zone="${qui}">${portrait}<b class="gothique">${esc(actif?.nom ?? '')}</b></div>${actions}`, { classe: 'socle-du-tour' });
  const fermer = fin ? rondDeFin(d.icone('interface/attendre'), esc(fin.libelle), { attrs: gesteDuBouton(fin), ferme: fin.refus !== null }) : '';
  return `<div class="barre-du-tour"><div class="avis-du-tour">${infos}</div><div data-zone="${offres}">${panneau}${fermer}</div></div>`;
}
