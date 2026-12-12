/** Le socle du tour manuel, posé par l'hôte sous le plateau vivant. MyEdO/game#5236, #5742, #5209 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Element, Entite, Jet, Ligne } from '../../src/hote/elements';
import { fenetreDuBas, rondDeFin } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, caseObjet, esc, type DessinDIcone } from './kit';
import { d10, rangDePas, sceau } from './marques';
import { mesureDesBlessures } from './fiche';
import { nom, rubrique } from './textes';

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

function finDuTour(fin: Bouton | undefined, d: DessinsDeLHote): string {
  if (!fin) return '';
  const aide = fin.refus ?? fin.detail;
  const attrs = gesteDuBouton(fin) + (aide ? ` title="${esc(aide)}"` : '');
  return rondDeFin(d.icone('interface/attendre'), esc(fin.libelle), { attrs, ferme: fin.refus !== null });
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
  return `<div class="barre-du-tour"><div class="avis-du-tour">${infos}</div><div data-zone="${offres}">${panneau}${finDuTour(fin, d)}</div></div>`;
}

/** La fenêtre qui interrompt le tour, et les offres du tour pendant la décision. */
export const FENETRE_DE_COMBAT = {
  titre: { zone: 'fenetre.titre', icone: '' },
  cadres: [
    { role: 'fenetre', ruban: '', zones: ['fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
    { role: 'socle', ruban: '', zones: ['combat.avis', 'combat.apercu', 'combat.offres', 'combat.rapides'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** À gauche le premier testeur, à droite son opposant. Le dé masqué, les tables et les dés autres que
 *  le d100 gardent la lecture que sert la projection. */
function campDuJet(j: Jet, d: DessinsDeLHote): string {
  const de = j.resultat;
  const resultat = de !== null && j.cible !== null && /^(?:\d{1,2}|100)$/.test(de)
    ? de.padStart(2, '0').slice(-2).split('').map(d10).join('') + sceau(esc(de), 'moyen', { etat: j.ton === 'reussite' ? 'reussite' : '' })
    : esc(de ?? '');
  const qui = j.qui ? nom({ texte: esc(j.qui), taille: 'petit' }) : '';
  return `<div class="camp-du-jet" data-element="jet" data-id="${esc(j.id)}" data-ton="${esc(j.ton)}"${j.detail ? ` data-bulle="${esc(j.detail)}"` : ''}>
    ${j.combattant ? d.portrait(j.combattant) : ''}
    <div class="lecture-du-jet">${qui}${rubrique({ texte: esc(j.libelle) })}
      <div class="des-du-jet chiffres">${esc(j.cible ?? '')}${resultat}</div></div>
    <div class="issue-du-jet">${esc([j.verdict, j.dr].filter(Boolean).join(' · '))}${dessinerLesElements(j.modificateurs, d)}</div>
  </div>`;
}

/** Chaque jet garde sa zone, chaque décision garde son Jeu. Les décisions sans dé (par exemple l'ordre
 *  du round) tiennent les deux panneaux de côté, au départ du combat. */
export function fenetreDeCombat(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote): string {
  const [fenetre, tour] = FENETRE_DE_COMBAT.cadres;
  const [etape, corps, reglages, gestes] = fenetre.zones;
  const titre = z[FENETRE_DE_COMBAT.titre.zone]?.map((l) => esc(l.texte)).join('') ?? '';
  const zone = (cle: string, html: string) => html ? `<div data-zone="${cle}">${html}</div>` : '';
  const partie = (cle: typeof fenetre.zones[number] | typeof tour.zones[number], els: readonly Element[] = z[cle] ?? []) =>
    zone(cle, dessinerLesElements(els, d));
  const contenu = z[corps] ?? [];
  const jets = contenu.filter((e) => e.type === 'jet');
  if (!jets.length) {
    const panneau = (html: string, ruban = '') => html || ruban ? cadre(html, { ruban, fond: 'parchemin' }) : '';
    return panneau(fenetre.zones.map((cle) => partie(cle)).join(''), titre)
      + panneau(tour.zones.map((cle) => partie(cle)).join(''));
  }
  const [premier, ...suite] = jets;
  const contexte = partie(etape) + partie(corps, contenu.filter((e) => e.type !== 'jet'));
  const [avis, apercu, offres, rapides] = tour.zones;
  const fin = z[offres]?.flatMap((c) => c.valeurs).find((b) => b.touche === 'fin_de_tour');
  const autres = (z[offres] ?? []).flatMap((c) => {
    const valeurs = c.valeurs.filter((b) => b !== fin);
    return valeurs.length ? [{ ...c, valeurs }] : [];
  });
  const aDroite = suite.map((j) => campDuJet(j, d)).join('');
  const places = {
    gauche: zone(corps, campDuJet(premier, d)),
    centre: contexte + (aDroite ? partie(reglages) : ''),
    droite: zone(corps, aDroite) || partie(reglages),
  };
  const panneau = fenetreDuBas(titre, places, [partie(gestes)], { classe: 'duel' });
  const infos = partie(avis) + partie(apercu) + partie(offres, autres) + partie(rapides);
  return `<div class="barre-du-tour fenetre-du-tour">${infos}${panneau}${zone(offres, finDuTour(fin, d))}</div>`;
}

/** Le pas se joue sans main. Le personnage vient du pas courant, même si la partie a déjà avancé. */
export function attenteDuTour(a: { nom: string; portrait: string; pv: number; max: number; annonce: string; fin: string; attente: DessinDIcone }): string {
  const panneau = cadre(`<div class="etat-du-tour">${mesureDesBlessures(a.pv, a.max)}</div>
    <div data-zone="combat.actif">${a.portrait}<b class="gothique">${esc(a.nom)}</b></div>
    <div class="actions-du-tour">${esc(a.annonce)}</div>`, { classe: 'socle-du-tour' });
  return `<div class="barre-du-tour"><div data-zone="combat.offres">${panneau}${rondDeFin(a.attente, esc(a.fin), { ferme: true })}</div></div>`;
}
