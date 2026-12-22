/** La route et la traversée. Les lieux, les étapes et les décisions sont ceux
 * des fenêtres de voyage, y compris les gestes portés par un héros. MyEdO/game#5236, #6504. */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Element, Plan } from '../../src/hote/elements';
import { PAYSAGE_DU_SOIR } from './decision';
import { decorDeLArrivee, type Enceinte } from './decorDeLArrivee';
import { CADRES, cadreA, ecran, fenetreAuRole, place } from './ecran';
import { gesteDuBouton, carteDeLEntite, dansLaCarte, dessinerLesElements, journalAuPied, type DessinsDeLHote } from './elements';
import { escale } from './escale';
import { esc, plaque } from './kit';
import { calque } from './paysage';
import { nom, rubrique, sousTitre } from './textes';
import { fenetreEnBandeau } from './tour';

type ZonesDuTrajet = Pick<ZonesDeLEcran,
  'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes' |
  'groupe.heros' | 'groupe.gestes' | 'exploration.gestes'> & Partial<ZonesDeLaSuite & Pick<ZonesDeLEcran, 'exploration.lieu' | 'escale.services' | 'escale.departs'>>;

/** Cadrage sur les extrémités de l’étape, même pour les deux lieux voisins d'une grande carte. */
export function vignette(plan: Plan, d: DessinsDeLHote) {
  const lieux = plan.points.filter((p) => p.nom);
  if (lieux.length !== 2 || plan.points.some((p) => p.elements.length)) return dessinerLesElements([plan], d);
  const [a, b] = lieux;
  if (a.x === b.x && a.y === b.y) return dessinerLesElements([plan], d);
  const x = (n: number) => a.x === b.x ? 154 : 70 + 168 * (n - Math.min(a.x, b.x)) / Math.abs(a.x - b.x);
  const y = (n: number) => a.y === b.y ? 60 : 32 + 58 * (n - Math.min(a.y, b.y)) / Math.abs(a.y - b.y);
  const ici = plan.points.find((p) => p.id === 'ici');
  const trait = (vers: typeof a, classe: string) =>
    `<line class="${classe}" x1="${x(a.x)}" y1="${y(a.y)}" x2="${x(vers.x)}" y2="${y(vers.y)}"/>`;
  const repere = (p: typeof a) =>
    `<circle cx="${x(p.x)}" cy="${y(p.y)}" r="3.5"/><text x="${x(p.x)}" y="${y(p.y) + (y(p.y) > 60 ? 17 : -10)}">${esc(p.nom)}</text>`;
  return `<svg class="trace-route" role="img" aria-label="${esc(a.nom)} – ${esc(b.nom)}" viewBox="0 0 308 120">
    <g class="relief-route">
      <path d="M5 81 Q27 54 46 63T100 58T174 34 T248 22 M12 92Q46 60 69 70T131 68 M175 99Q182 81 208 87T269 67T304 70"/>
      <path d="M20 40l8 -13 8 13z M29 42l10 -16 10 16z M260 43l9 -12 9 12z M266 47l10 -9 10 9z"/>
    </g>
    <g class="rose-route" transform="translate(282 95)"><circle r="10"/><path d="M0 -16L3 -3L15 0L3 3L0 16L-3 3L-15 0L-3 -3Z"/><path d="M0 -15V15M-14 0H14"/></g>
    ${trait(b, 'reste')}${ici ? trait(ici, 'fait') : ''}${lieux.map(repere).join('')}
    ${ici ? `<circle class="ici" cx="${x(ici.x)}" cy="${y(ici.y)}" r="5"/>` : ''}</svg>`;
}

export function frise(plan: Plan, d: DessinsDeLHote) {
  const jalons = plan.points.map((p) =>
    `<span data-repere="${esc(p.id)}" style="left:${100 * p.x}%">${esc(p.nom)}${dessinerLesElements(p.elements, d)}</span>`);
  return `<div class="jalons-route" ${place(CADRES.frise)}>${jalons.join('')}</div>`;
}

export function routeDeVoyage(z: ZonesDuTrajet, d: DessinsDeLHote, disposition: string, avis: string): string {
  const recit = disposition === 'recitDeVoyage';
  const quai = disposition === 'conseil' || disposition === 'relacheATerre';
  const corps = z['fenetre.corps'];
  const arrive = recit && corps.find((e) => e.id.startsWith('arrivee/') && e.type === 'entite');
  if (arrive) {
    const plan = corps.find((e) => e.id === 'arrivee/plan');
    return escale({ ...z, 'fenetre.corps': corps.filter((e) => e.id.startsWith('recit/jour/') || e.id === 'recit/suite') }, d, {
      avis, decor: decorDeLArrivee(arrive.id.slice('arrivee/'.length) as Enceinte), ...(plan?.type === 'plan' ? { carte: { dessin: vignette(plan, d), ruban: 'Trajet parcouru' } } : {}),
    });
  }
  const paysage = corps.find((e) => e.id === 'scene/paysage');
  const course = corps.find((e) => e.type === 'jauge' && e.id.startsWith('poursuite/'));
  const incident = course ?? corps.find((e) => e.id === 'voyage/peril' || e.id === 'voyage/fuite');
  const enRoute = disposition === 'voyage' || !!incident;
  if (!recit && !quai && (!enRoute || (!course && paysage?.type !== 'paysage'))) return '';
  // Le récit n’a plus la projection de la journée. Son fond est un décor sans date ni météo.
  const navigation = course?.id === 'poursuite/mer' || quai || corps.some((e) => e.type === 'entite' && e.elements.some((l) => l.id === 'mer/bord'));
  const couches = paysage?.type === 'paysage' ? paysage.paysage
    : navigation ? ['ciel-soir', 'relief-mer', 'voile-coins'] : PAYSAGE_DU_SOIR;
  const mer = couches.includes('relief-mer');
  const fleuve = couches.includes('relief-fleuve');
  const titre = z['fenetre.titre'].map((l) => l.texte).join(' · ');
  const zone = (cle: string, elements: readonly Element[]) =>
    `<div data-zone="${cle}">${dessinerLesElements(elements, d)}</div>`;
  const lire = (id: string) => {
    const l = corps.find((e) => e.id === id);
    return l?.type === 'ligne' ? esc(l.texte) : '';
  };
  const ciel = corps.find((e) => e.id === 'scene/ciel');
  const arche = ciel?.type === 'paysage' ? calque(d.paysage(ciel.paysage)) : '';
  const meteo = dessinerLesElements(corps.filter((e) => e.id === 'scene/meteo'), d);
  const jour = lire('scene/jour') || esc(titre);
  const entete = `<div class="jour-route">${arche}<div>${nom({ texte: jour, taille: 'grand' })}${sousTitre({ texte: lire('scene/date') })}
    <div class="temps-route">${meteo}${lire('scene/moment')}</div></div></div>`;
  const carte = corps.find((e) => e.id === 'voyage/carte');
  const trace = carte?.type === 'plan' ? vignette(carte, d) : '';
  const bande = corps.find((e) => e.id === 'voyage/frise');
  const titreDuTrajet = lire('voyage/titre');
  const trajet = corps.filter((e) => e.id === 'voyage/reste' || e.id === 'voyage/cadence');
  const navire = corps.find((e) => e.id === 'bord/navire');
  const vent = corps.filter((e) => e.id === 'mer/temps' || e.id.startsWith('fleuve/'));
  const bord = (navire?.type === 'entite'
    ? `<div class="navire-route">${rubrique({ texte: esc(navire.nom) })}${zone('bord.navire', navire.elements)}${plaque('Postes de bord', 'data-bord="postes"')}</div>` : '')
    + (vent.length ? rubrique({ texte: 'Dernière journée' }) + zone('route.vent', vent) : '');
  const autre = corps.filter((e) => !(course && e.type === 'jet') && !e.id.startsWith('bord/') && !vent.includes(e) && !['scene/paysage', 'scene/ciel', 'scene/jour', 'scene/date', 'scene/moment',
    'scene/meteo', 'voyage/titre', 'voyage/carte', 'voyage/frise', 'voyage/reste', 'voyage/cadence'].includes(e.id));
  const enBande = !incident && !recit && !quai && z['groupe.heros'].some((h) => h.elements.some((e) => e.type === 'jet'));
  const communs = z['fenetre.gestes'].map((g) => {
    if (enBande && g.type === 'bouton' && g.id === 'jetLancer@cascade*') {
      return { ...g, libelle: 'Lancer la suite', detail: 'Lancer les tests restants automatiquement et avancer jusqu’à la prochaine décision.' };
    }
    if (g.type !== 'choix' || g.id !== 'fenetreChoisir@relacheATerre#accorder') return g;
    return { ...g, libelle: 'Accorder la relâche à l’équipage ?', valeurs: g.valeurs.map((v) =>
      'args' in v.jeu ? { ...v, libelle: v.jeu.args[2] ? 'Accorder la relâche' : 'Refuser la relâche' } : v) };
  });
  const gestes = zone('fenetre.gestes', communs);
  const reglages = zone('fenetre.reglages', z['fenetre.reglages']);
  const jets = incident ? [
    ...(course ? corps.filter((e) => e.type === 'jet') : []),
    ...z['groupe.heros'].flatMap((h) => h.elements.flatMap((e) =>
    e.type === 'jet' ? [{ ...e, qui: e.qui ?? h.nom }] : [])),
  ] : [];
  const decisions: string[] = [];
  const participants = z['groupe.heros'].flatMap((h) => {
    const jet = h.elements.find((e) => e.type === 'jet');
    const actions = h.elements.filter((e): e is ZonesDuTrajet['fenetre.gestes'][number] => (e.type === 'bouton' && !('fiche' in e.jeu)) || e.type === 'choix' || e.type === 'formulaire');
    return jet ? [{ h, jet, actions }] : [];
  });
  const courant = participants.find((p) => p.actions.some((e) => e.type !== 'bouton' || e.refus === null))
    ?? participants.find((p) => p.jet.resultat === null) ?? participants[participants.length - 1];
  const cartes = z['groupe.heros'].map((h) => {
    // Les décisions sont à côté de la fiche, jamais des boutons dans son bouton.
    const fixes: Element[] = [], choix: Element[] = [];
    for (const e of h.elements) {
      if (dansLaCarte(e)) fixes.push(e);
      else if (e.type !== 'jet' || !jets.length) choix.push(e.type === 'jet' ? { ...e, combattant: null } : e);
    }
    if (enBande) {
      const participant = participants.find((p) => p.h === h);
      const actif = participant === courant;
      const ouvrir = fixes.find((e) => e.type === 'bouton');
      const portrait = fixes.find((e) => e.type === 'portrait');
      const identite = (portrait ? d.portrait(portrait.combattant) : '') + `<b>${esc(h.nom)}</b>`;
      const fiche = ouvrir ? `<button type="button" class="fiche-etape" ${gesteDuBouton(ouvrir)}${ouvrir.refus ? ' disabled' : ''}>${identite}</button>`
        : `<div class="fiche-etape">${identite}</div>`;
      const bilan = choix.map((e) => {
        if (e.type !== 'jet') return participant?.actions.some((a) => a === e) && actif ? '' : dessinerLesElements([e], d);
        const etat = [e.verdict, e.dr].filter(Boolean).join(' ') || (actif ? 'À jouer' : 'En attente');
        const detail = [e.libelle, e.cible, e.resultat && 'Dé ' + e.resultat, e.detail].filter(Boolean).join(' · ');
        return `<span class="poste-etape">${esc(e.poste?.nom ?? e.libelle)}</span><span class="issue-etape" data-ton="${esc(e.ton)}" data-bulle="${esc(detail)}">${esc(etat)}</span>`;
      }).join('');
      return `<div class="participant-etape${actif ? ' actif' : ''}" data-zone="groupe.heros">${fiche}<div>${bilan}</div></div>`;
    }
    if (choix.length) decisions.push(`<div class="poste-route">${rubrique({ texte: esc(h.nom) })}${dessinerLesElements(choix, d)}</div>`);
    if (jets.length) return zone('groupe.heros', fixes.flatMap((e) => e.type === 'bouton' ? [{ ...e, libelle: h.nom }] : []));
    return `<div data-zone="groupe.heros">${carteDeLEntite({ ...h, elements: fixes }, d)}</div>`;
  });
  const postes = `<div data-zone="groupe.heros">${decisions.join('')}</div>`;
  const suite = [zone('groupe.gestes', z['groupe.gestes']), zone('exploration.gestes', z['exploration.gestes']), journalAuPied(z['journal.lignes'] ?? [], d)].join('');
  const etape = zone('fenetre.etape', z['fenetre.etape']);
  const decor = couches.filter((c) => !['equipage-pied', 'lanterne-pied', 'equipage-monture', 'lanterne-monture'].includes(c));
  const fond = `<div class="paysage-route">${calque(d.paysage(decor))}</div>`;
  const date = cadreA(CADRES.cartouche, entete, { fond: 'bois', classe: 'temps-du-jour' });
  const progression = bande?.type === 'plan' ? frise(bande, d) : '';
  const details = zone('fenetre.corps', autre);
  const entetes = (arche || lire('scene/jour') ? date : '')
    + (trace ? cadreA(CADRES.vignette, trace, { ruban: titreDuTrajet, classe: 'carte-route' }) : '');
  const interruption = quai ? disposition : incident?.id;
  let cadres = fond;
  if (recit) {
    cadres += cadreA(CADRES.carton, avis + etape + details + reglages + gestes + postes + suite,
      { ruban: esc(titre), classe: 'recit-route' });
  } else if (interruption) {
    const sujet = course ? titre || 'Poursuite' : incident?.id === 'voyage/peril' ? 'Péril sur le fleuve' : disposition === 'conseil' ? 'Conseil de bord' : titre;
    const choix = jets.length ? `<div class="fiches-route">${cartes.join('')}</div>` : reglages + gestes;
    const fin = zone('route.cadence', trajet) + suite;
    const jet = jets.length ? fenetreAuRole(fenetreEnBandeau({
      'fenetre.titre': z['fenetre.etape'], 'fenetre.corps': jets,
      'fenetre.reglages': z['fenetre.reglages'], 'fenetre.gestes': z['fenetre.gestes'],
    }, d), 'jet-route') : '';
    cadres += entetes + cadreA(CADRES.carton, avis + (jet ? '' : etape) + details + choix + postes + bord + fin, { ruban: esc(sujet), classe: 'incident-route' }) + (jet || progression);
  } else if (enBande && courant) {
    const { h, jet, actions } = courant;
    const reste = trajet.find((e) => e.type === 'puce');
    const distance = reste?.type === 'puce' ? esc(`${reste.valeur} ${reste.libelle} restants`) : '';
    const cadence = trajet.filter((e) => e !== reste);
    const options = cadence.length ? `<details class="allure-etape"><summary>Cadence du voyage</summary>${zone('route.cadence', cadence)}</details>` : '';
    const panneau = fenetreEnBandeau({
      'fenetre.titre': [],
      'fenetre.etape': jet.poste ? [] : z['fenetre.etape'],
      'fenetre.corps': [{ ...jet, qui: jet.qui ?? h.nom }],
      'fenetre.reglages': z['fenetre.reglages'], 'fenetre.gestes': [...actions, ...communs],
    }, d);
    cadres += entetes
      + (bord ? cadreA([884, 258, 372, 190], bord, { ruban: 'Navigation', classe: 'postes-route' }) : '')
      + `<div class="options-etape" ${place([896, 210, 360, 140])}>${options}</div>`
      + `<div class="conduite-etape" ${place([356, 396, 500, 48])}>${avis}${details}${suite}${distance}</div>`
      + progression
      + `<div class="bande-etape participants-etape" ${place([16, 136, 288, 354])}>${cartes.join('')}</div>`
      + fenetreAuRole(panneau, 'jet-route');
  } else {
    cadres += entetes
      + cadreA(CADRES['colonne-droite-basse'], avis + etape + details + reglages + gestes + zone('route.cadence', trajet) + suite, { fond: 'bois', ruban: esc(titre), classe: 'ordres-route' })
      + (decisions.length || bord ? cadreA(CADRES['colonne-gauche'], bord + postes, { ruban: bord ? 'Navigation' : 'La compagnie', classe: 'postes-route' }) : '') + progression;
  }
  return `<div class="route-voyage" data-voie="${recit ? 'recit' : mer ? 'mer' : fleuve ? 'fleuve' : 'terre'}" data-incident="${interruption ?? ''}"${enBande ? ' data-tests-etape' : ''}>${ecran({ nom: titre, cadres, ...(jets.length || enBande ? {} : { socle: { cartes } }) })}</div>`;
}
