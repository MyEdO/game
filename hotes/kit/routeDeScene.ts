/**
 * LA ROUTE EN SCÈNE (MyEdO/game#7801) : le pays que le groupe traverse, à terre, sur l'eau ou en l'air, en plein écran. En haut où il va, le temps
 * qu'il fait, sa route ou la Distance d'une poursuite sur une frise, ce qui vient de lui arriver ; au pied, la fenêtre qui tient la main
 * (`fenetreDeScene.ts`). L'arrivée montre le lieu au soir. Chaînes HTML que dessinent `routeDeScene.css` et `devantLaScene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Element, Entite, Jauge, Puce } from '../../src/hote/elements';
import { decorDeLArrivee, type Enceinte } from './decorDeLArrivee';
import { decorDuMarche } from './decorDuMarche';
import { designe, joue, type DessinsDeLHote } from './elements';
import { gesteDe } from './elementsDeScene';
import { choixDe, de, ligneDe, texteDe } from './epreuve';
import { fenetreDeScene } from './fenetreDeScene';
import { apercuDe, esc } from './kit';
import { enLigne } from './pages';
import { PAYSAGE_DU_SOIR } from './paysage';
import { gravureDeScene, jaugeDeScene, mesureDeScene, modesDeScene, outilsDeScene, pucesDeScene } from './piecesDeScene';
import { fondPeint, pleinEcranDeScene } from './pleinEcranDeScene';

type Corps = readonly Element[];
type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;
/** `duJet` : les zones du jet qui tient la main, aux places de l'hôte (`fenetreDuCombat`). */
export interface VueDeLaRoute { zones: Zones; duJet?: Zones | null; disposition: string; refus: string | null }

/** Ce que le kit écrit lui-même à la route. */
const MOTS = { avant: 'avant', postes: 'Postes de bord', distance: 'Distance' };

/** Le navire du groupe : ce qui se mesure sur sa jauge, le reste en bulle de son nom, ce qui l'immobilise en tête. */
export function navireDeScene({ nom, elements }: Pick<Entite, 'nom' | 'elements'>): string {
  const mesures = de(elements, 'puce'), aBord = mesures.filter((p) => p.part === undefined);
  return `<div class="gs-navire"><b${aBord.length ? ` data-bulle="${esc(aBord.map((p) => `${p.libelle} : ${p.valeur ?? ''}`).join('\n'))}"` : ''}>${esc(nom)}</b>${
    mesures.flatMap((p) => (p.part === undefined ? [] : [mesureDeScene({ nom: p.libelle, valeur: p.valeur ?? '', barre: jaugeDeScene(p.part, 1) })])).join('')}${
    pucesDeScene(de(elements, 'ligne').map((l) => ({ nom: l.texte, mal: true })))}</div>`;
}

/** Une frise : la `part` faite, ses deux bornes, les `nuits` qui la jalonnent, ce qui `reste` ; `danger` : la première borne est ce qu'on fuit. */
interface Frise { part: number; bornes: readonly [string, string]; nuits?: readonly number[]; reste: string; danger?: boolean }
const enPart = (x: number): string => `${Math.round(1000 * Math.min(1, Math.max(0, x))) / 10}%`;
const frise = ({ part, bornes: [depuis, vers], nuits = [], reste, danger }: Frise): string =>
  `<div class="gs-frise${danger ? ' danger' : ''}" style="--part:${enPart(part)}"><i>${nuits.map((n) => `<u style="left:${enPart(n)}"></u>`).join('')}</i><b>${esc(depuis)}</b><span>${esc(reste)}</span><b>${esc(vers)}</b></div>`;

const friseDe = (corps: Corps) => de(corps, 'plan').find((e) => e.id === 'voyage/frise');
/** Le trajet du corps sur sa frise. */
export function friseDuTrajet(corps: Corps): string {
  const points = friseDe(corps)?.points ?? [], nomme = (id: string) => points.find((p) => p.id === id);
  const [depart, ici, arrivee] = [nomme('depart'), nomme('ici'), nomme('arrivee')], reste = de(corps, 'puce').find((p) => p.id === 'voyage/reste');
  return depart && arrivee ? frise({
    part: ici?.x ?? 0, bornes: [depart.nom, arrivee.nom], nuits: points.filter((p) => p.id.startsWith('nuit/')).map((p) => p.x),
    reste: reste ? `${reste.valeur} ${reste.libelle} ${MOTS.avant} ${arrivee.nom}` : '',
  }) : '';
}

type Course = Jauge & { course: NonNullable<Jauge['course']> };
/** La poursuite que le corps raconte. */
const courseDe = (corps: Corps): Course | undefined => de(corps, 'jauge').find((j): j is Course => j.course !== undefined);

/** Ce que l'en-tête de la route dit déjà, que la fenêtre tait. */
const A_L_EN_TETE = /^(scene|voyage|evenement|bord|mer|fleuve|air|vignette|poursuite)\/(?!enjeu$)/;
/** Le corps `corps` sans ce que dit l'en-tête. */
const horsDeLEnTete = (corps: Corps): Element[] => corps.filter((e) => !A_L_EN_TETE.test(e.id));

/** Le jour, la date et le temps qu'il fait, chacun à son aperçu ; le vent et la mer en bulle. */
export function quandEnRoute(corps: Corps): string {
  const dits = ['scene/jour', 'scene/date', 'scene/moment'].flatMap((id) => ligneDe(corps, id) ?? []);
  const temps = de(corps, 'ligne').filter((l) => l.id === 'mer/temps' || /^(fleuve|air)\//.test(l.id)).map((l) => l.texte).join('\n');
  return dits.length ? `<p>${dits.map((l) => `<span${apercuDe(l.apercu)}${l.id === 'scene/moment' && temps ? ` data-bulle="${esc(temps)}"` : ''}>${esc(l.texte)}</span>`).join(' · ')}</p>` : '';
}

/** Le dernier événement de la route, son dé au survol ; son texte sans le titre en gras qui l'ouvre. */
function evenement(corps: Corps): string {
  const dernier = de(corps, 'ligne').filter((l) => l.evenement).pop();
  if (!dernier?.evenement) return '';
  const { titre, de: tire } = dernier.evenement, texte = texteDe(corps, `${dernier.id}/texte`);
  return `<div class="gs-evenement"><h2${tire ? ` data-bulle="${esc(dernier.texte)}"` : ''}>${esc(titre)}</h2>${texte ? `<p>${enLigne(texte.replace(/^\*\*(.+?)\.?\*\*\s*/, (tete, gras: string) => (gras === titre ? '' : tete)))}</p>` : ''}</div>`;
}

/** L'en-tête de la route : où l'on va, quand, la frise, le navire, la cadence et ce que le groupe ouvre du trajet. */
function enTete(z: Zones): EnTete {
  const corps = z['fenetre.corps'] ?? [], course = courseDe(corps);
  const navire = course ? undefined : de(corps, 'entite').find((e) => e.id === 'bord/navire') ?? friseDe(corps)?.navire;
  const cadence = choixDe(corps).find((c) => c.id === 'voyage/cadence');
  const outils = [...(z['exploration.gestes'] ?? []).map((b) => gesteDe(b)), ...(corps.some((e) => e.id === 'bord/navire') ? [{ nom: MOTS.postes, attrs: 'data-bord="postes"' }] : [])];
  const titre = course ? course.course.nom : texteDe(corps, 'voyage/titre');
  return {
    titre, sous: course ? `<p>${esc([course.course.role, course.libelle].filter((x) => x !== course.course.nom).join(' · '))}</p>` : quandEnRoute(corps), suite: course ? '' : evenement(corps),
    milieu: course ? frise({ part: course.courant / Math.max(1, course.max), bornes: course.course.issues, reste: `${MOTS.distance} ${course.courant} sur ${course.max}`, danger: true }) : friseDuTrajet(corps),
    droite: (navire ? navireDeScene(navire) : '') + outilsDeScene(outils) + (cadence
      ? `<div aria-label="${esc(cadence.libelle)}" role="group">${modesDeScene(cadence.valeurs.map((v) => ({ nom: v.libelle, attrs: `${designe('bouton', v.id)} ${joue(v.jeu)}`, tenue: v.presse })))}</div>` : ''),
  };
}

type EnTete = Omit<Parameters<typeof pleinEcranDeScene>[0], 'fond' | 'pied'>;
/** L'écran : son fond, son en-tête, puis la fenêtre des zones `z`. */
const ecran = (fond: string, tete: EnTete, z: Zones, refus: string | null, d: DessinsDeLHote): string =>
  pleinEcranDeScene({ ...tete, fond, pied: fenetreDeScene({ zones: z, rencontre: null, refus }, d) });

/** Le fond d'une route que rien ne situe : la mer, ou le soir sur les collines. */
const SANS_PAYSAGE = { mer: ['ciel-soir', 'relief-mer', 'voile-coins'], terre: PAYSAGE_DU_SOIR } as const;
/** Ce que le pied de l'écran couvrirait des paysages de l'hôte. */
const SOUS_LA_FENETRE = /^(equipage|lanterne)-pied/;
const enMer = (corps: Corps): boolean => corps.some((e) => e.id === 'poursuite/mer' || e.id === 'relache/port' || e.id.startsWith('conseil/'));

/** Un voyage fini : ce qui l'a clos, le lieu où il mène, qui l'y attend et où l'on repart, puis ce que ses journées ont donné. */
function arrivee(corps: Corps, { zones, refus }: VueDeLaRoute, d: DessinsDeLHote): string {
  const lieu = de(corps, 'entite').find((e) => e.id.startsWith('arrivee/')), jours = de(corps, 'entite').filter((e) => e.id.startsWith('recit/jour/'));
  const surLEau = jours.some((j) => j.elements.some((e) => /^(mer|fleuve)\//.test(e.id)));
  const fond = lieu ? fondPeint(surLEau ? decorDuMarche(true) : decorDeLArrivee(lieu.id.slice('arrivee/'.length) as Enceinte)) : gravureDeScene(PAYSAGE_DU_SOIR, d);
  const services = lieu ? de(lieu.elements, 'entite') : [], departs = lieu ? de(lieu.elements, 'puce') : [];
  const route = [texteDe(corps, 'recit/route'), texteDe(corps, 'recit/duree')].filter(Boolean).join(' · ');
  const dits = lieu ? de(lieu.elements, 'ligne') : de(corps, 'ligne').filter((l) => l.id === 'recit/suite');
  const surPlace: Puce[] = [...services.map((s): Puce => ({ type: 'puce', id: s.id, ton: 'neutre', libelle: s.nom, valeur: null, detail: null, jeu: null })), ...departs];
  return ecran(fond, { classe: lieu ? 'gs-arrivee' : '', titre: lieu?.nom ?? texteDe(corps, 'recit/issue'), sous: `<p>${esc(route)}</p>` },
    { ...zones, 'groupe.heros': [], 'fenetre.titre': (zones['fenetre.titre'] ?? []), 'fenetre.corps': [...dits, ...surPlace, ...jours] }, refus, d);
}

/** Les fenêtres que la scène d'un trajet porte : sa séquence, chaque étape qui s'y joue, le sort qu'un héros y choisit. */
const SEQUENCES = ['voyage', 'cascade', 'destin', 'corruption'];
/** La route que raconte le panneau `disposition` de l'hôte ; vide pour tout autre. */
export function routeDeScene(v: VueDeLaRoute, d: DessinsDeLHote): string {
  const { zones, duJet, disposition, refus } = v, corps = zones['fenetre.corps'] ?? [];
  if (disposition === 'recitDeVoyage') return arrivee(corps, v, d);
  const paysage = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage;
  const enChemin = SEQUENCES.includes(disposition.split('/')[0]) && paysage !== undefined;
  if (!enChemin && !courseDe(corps) && disposition !== 'conseil' && disposition !== 'relacheATerre' && !corps.some((e) => e.id === 'voyage/peril')) return '';
  const couches = (paysage ?? SANS_PAYSAGE[enMer(corps) ? 'mer' : 'terre']).filter((c) => !SOUS_LA_FENETRE.test(c)), tenues = { ...zones, ...duJet };
  return ecran(gravureDeScene(couches, d), enTete(zones), { ...tenues, 'fenetre.corps': horsDeLEnTete(tenues['fenetre.corps'] ?? []) }, refus, d);
}
