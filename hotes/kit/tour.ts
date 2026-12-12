/** Le socle du tour manuel, posé par l'hôte sous le plateau vivant. MyEdO/game#5236, #5742, #5209 */
import type { ZonesDeLEcran } from '../../src/hote/ecran';
import type { Bouton, Choix, Element, Entite, Jet, Ligne } from '../../src/hote/elements';
import { fenetreDuBas, rondDeFin } from './ecran';
import { campDuJet, bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, caseObjet, esc, type DessinDIcone } from './kit';
import { rangDePas } from './marques';
import { mesureDesBlessures } from './fiche';
import { segments } from './saisies';
import { nom } from './textes';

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

function portraitDuTour(portrait: string, nom: string, pv?: { courant: number; max: number }) {
  const blessures = pv && pv.max > 0 ? mesureDesBlessures(pv.courant, pv.max) : '';
  return `<div data-zone="combat.actif">${portrait}<div><b class="gothique">${esc(nom)}</b>${blessures}</div></div>`;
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
  const portrait = dessinerLesElements(elements.filter((e) => e.type === 'portrait'), d);
  // Les raccourcis remplacent la jauge dans combat.actif. Le rang visible de ce même
  // personnage conserve ses blessures, sans lire les fiches des adversaires.
  const courant = z['combat.ordre']?.find((r) => r.type === 'entite' && r.ton === 'alerte');
  const pv = elements.find((e) => e.type === 'jauge')
    ?? (courant?.type === 'entite' ? courant.elements.find((e) => e.type === 'jauge') : undefined);
  const compte = elements.map((e) => {
    if (e.type === 'entite' && e.id === 'mouvement') return mouvement(e);
    return e.type === 'portrait' || e.type === 'jauge' ? '' : dessinerLesElements([e], d);
  }).join('');
  const emplacements = z[cases] ?? [];
  const raccourcis = emplacements.some((e) => e.type === 'bouton') ? emplacements.map((e, i) => rapide(e, i, d)).join('') : '';
  const menu = autres.length ? `<details class="gestes-du-tour"><summary>${esc(socle.ruban)}</summary>${cadre(dessinerLesElements(autres, d), { fond: 'parchemin' })}</details>` : '';
  const principal = action?.valeurs.filter((b) => b !== fin).map((b) => bouton(b, d, 'petite')).join('') ?? '';
  const actions = `<div class="actions-du-tour">${menu}<b class="rubrique">${esc(action?.libelle ?? '')}</b><div>${principal}</div></div>`;
  const infos = [avis, apercu].map((zone) => `<div data-zone="${zone}">${dessinerLesElements(z[zone] ?? [], d)}</div>`).join('');
  const panneau = cadre(`<div class="etat-du-tour">${compte}<div data-zone="${cases}">${raccourcis}</div></div>
    ${portraitDuTour(portrait, actif?.nom ?? '', pv)}${actions}`, { classe: 'socle-du-tour' });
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


const CORPS = ['tete', 'corps', 'brasD', 'brasG', 'jambeD', 'jambeG'];

/** Une localisation est un choix de la fenêtre d’attaque. Chaque partie de la silhouette reste
 * un bouton du noyau, y compris au clavier. Une autre anatomie garde ses libellés en toutes lettres. */
function visee(c: Choix, d: DessinsDeLHote): string | null {
  const critique = c.id === 'jetRegler@attaque#localisationDuCritique';
  if (!critique && c.id !== 'jetRegler@attaque#localisation') return null;
  const positions = c.valeurs.map(({ jeu }) => 'args' in jeu ? jeu.args[2] : undefined);
  if (!CORPS.every((p) => positions.includes(p)) || positions.some((p) =>
    p !== null && (typeof p !== 'string' || !CORPS.includes(p)))) return null;
  const hasard = c.valeurs.find((_, i) => positions[i] === null);
  const cible = c.valeurs.find((b) => b.presse);
  const parties = c.valeurs.map((b, i) => positions[i] === null ? '' :
    `<button type="button" ${gesteDuBouton(b)} data-partie="${positions[i]}" aria-label="${esc(b.libelle)}" aria-pressed="${b.presse}"
      data-bulle="${esc(b.refus ?? b.detail ?? b.libelle)}"${b.refus !== null ? ' disabled' : ''}></button>`).join('');
  return `<div class="visee-du-jet" data-element="${c.type}" data-id="${esc(c.id)}">
    <div class="silhouette-du-jet" role="group" aria-label="${esc(c.libelle)}">${parties}</div>
    <div class="zone-visee">${esc(c.libelle)}${cible && cible !== hasard ? ` <b>${esc(cible.libelle)}</b>` : ''}
      ${hasard ? bouton(hasard, d, 'petite') : ''}</div>
    ${c.refus ? esc(c.refus) : ''}</div>`;
}

/** Arme, postures, prise, harpon, parade et choix de magie partagent les mêmes segments.
 * Les listes, formulaires et décisions complexes conservent leur interprète commun. */
function reglagesDuJet(els: ZonesDeLEcran['fenetre.reglages'], d: DessinsDeLHote): string {
  return els.map((e) => {
    if (e.type !== 'choix' && e.type !== 'liste') return dessinerLesElements([e], d);
    const corps = visee(e, d);
    if (corps) return corps;
    if (e.type === 'liste' || e.valeurs.length > 4 || !e.valeurs.length || e.refus || e.icone) return dessinerLesElements([e], d);
    const options = segments(e.valeurs.map((v, i) => [String(i), esc(v.libelle), v.refus ? esc(v.refus) : null]),
      String(e.valeurs.findIndex((v) => v.presse)), (cle) => {
        const b = e.valeurs[Number(cle)];
        return gesteDuBouton(b) + (b.detail && !b.refus ? ` data-bulle="${esc(b.detail)}"` : '');
      });
    return `<div class="reglage-du-jet" data-element="choix" data-id="${esc(e.id)}">${esc(e.libelle)}${options}</div>`;
  }).join('');
}

/* Le contexte fournit les enjeux et gestes. La place des dés et du verdict est commune. */
export function bandeauDeJet(d: DessinsDeLHote, config: {
  titre: string; premier: Jet; suite: Jet[]; centre: string; gestes: string;
  droite?: string; attaque?: boolean; marchand?: boolean;
}) {
  const { titre, premier, suite, attaque, marchand, centre, gestes, droite } = config;
  const seul = !suite.length && !attaque;
  const issue = [premier.verdict, premier.dr].filter(Boolean).join(' · ');
  const verdict = seul && issue ? `<strong class="verdict-jet" data-ton="${esc(premier.ton)}">${esc(issue)}</strong>` : '';
  const enjeux = premier.poste?.enjeux?.map(({ genre, titre, effet }) =>
    `<div class="enjeu-du-jet" data-genre="${esc(genre)}">${titre ? `<strong>${esc(titre)}</strong> ` : ''}${esc(effet)}</div>`).join('') ?? '';
  const camp = (html: string) => `<div data-zone="fenetre.corps">${html}</div>`;
  return fenetreDuBas(titre || esc(premier.libelle), {
    gauche: camp(campDuJet(seul ? { ...premier, verdict: null, dr: null } : premier, d)),
    centre: (premier.poste ? `<div class="motif-jet">${esc(premier.poste.nom)}</div>` : '') + verdict + centre + (suite.length ? enjeux : ''),
    droite: suite.length ? camp(suite.map((j) => campDuJet(j, d, marchand)).join('')) : enjeux + (droite ?? ''),
  }, [gestes], { classe: attaque ? 'duel attaque' : seul ? 'duel simple' : 'duel oppose' });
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
  // Un choix sans dé (début de round, batterie, destin…) laisse le plateau visible.
  if (!jets.length && titre && z[gestes]?.length && (contenu.length || z[etape]?.length || z['combat.actif']?.length)) {
    const actif = z['combat.actif']?.[0];
    const visage = actif?.elements.find((e) => e.type === 'portrait');
    const acteur = visage && actif ? d.portrait(visage.combattant) + nom({ texte: esc(actif.nom) }) : '';
    const contexte = acteur + partie(etape);
    const choix = partie(reglages);
    const decision = fenetreDuBas(titre, {
      gauche: contexte, centre: partie(corps), droite: choix,
    }, [partie(gestes)], { classe: 'duel arbitrage' });
    return `<div class="barre-du-tour fenetre-du-tour">${tour.zones.map((cle) => partie(cle)).join('')}${decision}</div>`;
  }
  if (!jets.length) {
    const panneau = (html: string, ruban = '') => html || ruban ? cadre(html, { ruban, fond: 'parchemin' }) : '';
    // Au début du round, l'hôte ne propose que la fin de tour fermée. Il n'y a pas encore de tour à jouer.
    const offres = z['combat.offres']?.flatMap((c) => c.valeurs) ?? [];
    const ferme = offres.length === 1 && offres[0].touche === 'fin_de_tour' && offres[0].refus !== null;
    return panneau(fenetre.zones.map((cle) => partie(cle)).join(''), titre)
      + panneau(tour.zones.map((cle) => ferme && cle === 'combat.offres' ? '' : partie(cle)).join(''));
  }
  const [premier, ...suite] = jets;
  const attaque = contenu.some((e) => e.id === 'arme');
  // Un tir sans jet de défense a une cible mais aucun opposant à inventer.
  const vise = (e: Element) => attaque && suite.length === 0 && e.id === 'cible';
  const contexte = partie(etape) + partie(corps, contenu.filter((e) => e.type !== 'jet' && !vise(e)));
  const options = zone(reglages, reglagesDuJet(z[reglages] ?? [], d));
  const [avis, apercu, offres, rapides] = tour.zones;
  const fin = z[offres]?.flatMap((c) => c.valeurs).find((b) => b.touche === 'fin_de_tour');
  const autres = (z[offres] ?? []).flatMap((c) => {
    const valeurs = c.valeurs.filter((b) => b !== fin);
    return valeurs.length ? [{ ...c, valeurs }] : [];
  });
  const panneau = bandeauDeJet(d, {
    titre, premier, suite, attaque, gestes: partie(gestes),
    centre: contexte + (suite.length || attaque ? options : ''),
    droite: attaque ? partie(corps, contenu.filter(vise)) : options,
  });
  const infos = partie(avis) + partie(apercu) + partie(offres, autres) + partie(rapides);
  return `<div class="barre-du-tour fenetre-du-tour">${infos}${panneau}${zone(offres, finDuTour(fin, d))}</div>`;
}

/** Le pas se joue sans main. Le personnage vient du pas courant, même si la partie a déjà avancé. */
export function attenteDuTour(a: { nom: string; portrait: string; pv: number; max: number; annonce: string; fin: string; attente: DessinDIcone }): string {
  const panneau = cadre(`${portraitDuTour(a.portrait, a.nom, { courant: a.pv, max: a.max })}
    <div class="actions-du-tour">${esc(a.annonce)}</div>`, { classe: 'socle-du-tour' });
  return `<div class="barre-du-tour"><div data-zone="combat.offres">${panneau}${rondDeFin(a.attente, esc(a.fin), { ferme: true })}</div></div>`;
}
