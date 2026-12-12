/** La route et la traversée. Les lieux, les étapes et les décisions sont ceux
 * des fenêtres de voyage, y compris les gestes portés par un héros. MyEdO/game#5236, #6504. */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Element, Plan } from '../../src/hote/elements';
import { CADRES, cadreA, ecran, place } from './ecran';
import { carteDeLEntite, dessinerLesElements, type DessinsDeLHote } from './elements';
import { esc } from './kit';
import { nom, rubrique, sousTitre } from './textes';

type ZonesDuTrajet = Pick<ZonesDeLEcran,
  'fenetre.titre' | 'fenetre.etape' | 'fenetre.corps' | 'fenetre.reglages' | 'fenetre.gestes' |
  'groupe.heros' | 'groupe.gestes' | 'exploration.gestes'> & Partial<ZonesDeLaSuite>;

const calque = (dessin: string) =>
  `<svg aria-hidden="true" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">${dessin}</svg>`;

/** Cadrage sur les extrémités de l’étape, même pour les deux lieux voisins d'une grande carte. */
function vignette(plan: Plan, d: DessinsDeLHote) {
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

function frise(plan: Plan, d: DessinsDeLHote) {
  const jalons = plan.points.map((p) =>
    `<span data-repere="${esc(p.id)}" style="left:${100 * p.x}%">${esc(p.nom)}${dessinerLesElements(p.elements, d)}</span>`);
  return `<div class="jalons-route" ${place(CADRES.frise)}>${jalons.join('')}</div>`;
}

export function routeDeVoyage(z: ZonesDuTrajet, d: DessinsDeLHote, disposition: string, avis: string): string {
  const recit = disposition === 'recitDeVoyage';
  if (!recit && disposition !== 'voyage') return '';
  const corps = z['fenetre.corps'];
  const paysage = corps.find((e) => e.id === 'scene/paysage');
  if (!recit && paysage?.type !== 'paysage') return '';
  // Le récit n’a plus la projection de la journée. Son fond est un décor sans date ni météo.
  const navigation = corps.some((e) => e.type === 'entite' && e.elements.some((l) => l.id === 'mer/bord'));
  const couches = paysage?.type === 'paysage' ? paysage.paysage
    : ['ciel-soir', ...(navigation ? ['relief-mer'] : ['relief-montagnes-ombre', 'relief-collines-ombre', 'avant-foret-ombre']), 'voile-coins'];
  const mer = couches.includes('relief-mer');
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
  const autre = corps.filter((e) => !['scene/paysage', 'scene/ciel', 'scene/jour', 'scene/date', 'scene/moment',
    'scene/meteo', 'voyage/titre', 'voyage/carte', 'voyage/frise', 'voyage/reste', 'voyage/cadence'].includes(e.id));
  const gestes = zone('fenetre.gestes', z['fenetre.gestes']);
  const reglages = zone('fenetre.reglages', z['fenetre.reglages']);
  const decisions: string[] = [];
  const cartes = z['groupe.heros'].map((h) => {
    // Les décisions sont à côté de la fiche, jamais des boutons dans son bouton.
    const fixes: Element[] = [], choix: Element[] = [];
    for (const e of h.elements) {
      const fiche = e.type === 'bouton' && 'fiche' in e.jeu;
      if (fiche || e.type === 'portrait' || e.type === 'ligne' || e.type === 'jauge' || (e.type === 'puce' && !e.jeu)) fixes.push(e);
      else choix.push(e.type === 'jet' ? { ...e, combattant: null } : e);
    }
    if (choix.length) decisions.push(`<div class="poste-route">${rubrique({ texte: esc(h.nom) })}${dessinerLesElements(choix, d)}</div>`);
    return `<div data-zone="groupe.heros">${carteDeLEntite({ ...h, elements: fixes }, d)}</div>`;
  });
  const postes = `<div data-zone="groupe.heros">${decisions.join('')}</div>`;
  const suite = [zone('groupe.gestes', z['groupe.gestes']), zone('exploration.gestes', z['exploration.gestes']), zone('journal.lignes', z['journal.lignes'] ?? [])].join('');
  const etape = zone('fenetre.etape', z['fenetre.etape']);
  const fond = `<div class="paysage-route">${calque(d.paysage(couches))}</div>`;
  const date = cadreA(CADRES.cartouche, entete, { fond: 'bois', classe: 'temps-du-jour' });
  const progression = bande?.type === 'plan' ? frise(bande, d) : '';
  const details = zone('fenetre.corps', autre);
  let cadres = fond;
  if (recit) {
    cadres += cadreA(CADRES.carton, avis + etape + details + reglages + gestes + postes + suite,
      { ruban: esc(titre), classe: 'recit-route' });
  } else {
    cadres += date + (trace ? cadreA(CADRES.vignette, trace, { ruban: titreDuTrajet, classe: 'carte-route' }) : '')
      + cadreA(CADRES['colonne-droite-basse'], avis + etape + details + reglages + gestes + zone('route.cadence', trajet) + suite, { fond: 'bois', ruban: esc(titre), classe: 'ordres-route' })
      + (decisions.length ? cadreA(CADRES['colonne-gauche'], postes, { ruban: 'La compagnie', classe: 'postes-route' }) : '') + progression;
  }
  return `<div class="route-voyage" data-voie="${recit ? 'recit' : mer ? 'mer' : 'terre'}">${ecran({ nom: titre, cadres, socle: { cartes } })}</div>`;
}
