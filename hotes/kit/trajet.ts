/**
 * Le trajet au kit (MyEdO/game#7160, #4411) : une journée de route, de descente ou en mer. Au cartouche le ciel, le jour et
 * la météo, sous lui le récit ; à droite la carte du trajet, l'état du navire et la cadence, les écrans du bord ; la frise
 * au-dessus du socle ; ce qui arrête la route en carton, son choix ou sa somme ; au bas le groupe, ou la fenêtre qui tient
 * la main. Chaînes HTML que dessine `trajet.css`.
 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Bouton, Choix, Element, Entite, Jauge, Jet, Ligne, Puce } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { decisionDuGroupe, PAYSAGE_DU_SOIR } from './decision';
import { decorDeLArrivee, type Enceinte } from './decorDeLArrivee';
import { decorDuMarche } from './decorDuMarche';
import { ditDuHeros, partsDesBourses } from './commerce';
import { dessinDuTrajet, VIGNETTES, type EauDuTrajet } from './dessinsDuTrajet';
import { CADRES, auxPlaces, colonneAuxPlaces, ecran, fenetreAuRole, place } from './ecran';
import { bouton, dessinerLesElements, gesteDuBouton, type DessinsDeLHote } from './elements';
import { escale } from './escale';
import { bourse, cartouche } from './figures';
import type { Gabarit } from './gabarits';
import { apercuDuTest } from './jet';
import { cadre, esc, jauge, ouvrir, picto, plaque } from './kit';
import { auxSeparateurs, separateur } from './listes';
import { d10 } from './marques';
import { defile } from './pages';
import { calque } from './paysage';
import { recitDeLaScene } from './scene';
import { ligne, rubrique, sousTitre, titre } from './textes';
import { carteDeLaValeur, fenetreDeCombat } from './tour';

/** Le gabarit du trajet. */
export const TRAJET = {
  cadres: [
    { role: 'cartouche', ruban: '', zones: ['fenetre.corps'] },
    { role: 'recit', ruban: '', zones: ['fenetre.corps'] },
    { role: 'vignette', ruban: '', zones: ['fenetre.corps'] },
    { role: 'colonne-droite-basse', ruban: 'Le voyage', zones: ['fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
    { role: 'ouvrir-1', ruban: '', zones: ['exploration.gestes'] },
    { role: 'frise', ruban: '', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: 'La poursuite', zones: ['fenetre.corps', 'fenetre.reglages'] },
    { role: 'carton', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
    { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes'] },
  ],
  socle: ['groupe.heros'],
  classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au trajet. */
const MOTS = { journee: 'Dernière journée', avant: 'avant', postes: 'Postes de bord', enjeu: 'Ce que le Test décide', suite: 'Lancer la suite',
  distance: 'Distance', manche: 'Test de la manche', chacun: 'Chacun son Test', posteApresPoste: 'poste après poste', suiteDetail: 'Lancer les tests restants automatiquement et avancer jusqu’à la prochaine décision.' };

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;
type Corps = readonly Element[];

const de = <T extends Element['type']>(es: Corps, type: T) => es.filter((e): e is Extract<Element, { type: T }> => e.type === type);
const choixDe = (es: Corps): Choix[] => es.filter((e): e is Choix => e.type === 'choix');
const ligneDe = (es: Corps, id: string): Ligne | undefined => de(es, 'ligne').find((l) => l.id === id);
const texteDe = (es: Corps, id: string): string => ligneDe(es, id)?.texte ?? '';
const textesDe = (es: Corps = []): string => de(es, 'ligne').map((l) => l.texte).join(' ');

/** L'objet du temps au cartouche : le ciel du moment dans son arche (`scene/ciel`), le jour, la date et le jour de route,
 *  la météo et le moment ; hors d'une scène du monde, la poursuite et sa manche. */
export function tempsDuJour(z: Zones, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], jour = texteDe(corps, 'scene/jour'), course = courseDe(corps);
  if (!jour) {
    return course ? cartouche({ icone: d.icone('voyage/a-pied'), nom: esc(textesDe(z['fenetre.titre'])), sous: esc(course.libelle), taille: 'titre', cle: 'titre', attrs: `id="titre" data-piece="cartouche" ${place(CADRES.cartouche)}` }) : '';
  }
  const ciel = de(corps, 'paysage').find((e) => e.id === 'scene/ciel');
  const meteo = de(corps, 'icone').find((e) => e.id === 'scene/meteo');
  return cadre(`<div>${ciel ? calque(d.paysage(ciel.paysage)) : '<i></i>'}<div><div class="n gothique" data-texte="jour">${esc(jour)}</div>${sousTitre({ texte: auxSeparateurs(texteDe(corps, 'scene/date')) })}
    <div class="m">${meteo ? picto(d.icone(meteo.icone), 14, '#c9b995') : ''}<i>${esc(texteDe(corps, 'scene/moment'))}</i></div></div></div>`,
  { fond: 'bois', classe: 'de-titre temps', attrs: `id="titre" data-piece="cartouche" ${place(CADRES.cartouche)}` });
}

/** La poursuite que le corps raconte. */
const courseDe = (corps: Corps): Course | undefined => de(corps, 'jauge').find((j): j is Course => j.course !== undefined);

/** Le récit de la journée : le dernier événement raconté (`evenement/<i>`), son titre en rubrique et son texte ; sans lui,
 *  le temps et le vent de la dernière journée. */
export function recitDeLaJournee(corps: Corps, avis = ''): string {
  const lignes = de(corps, 'ligne');
  const textes = lignes.filter((l) => /^evenement\/\d+\/texte$/.test(l.id));
  const dernier = textes[textes.length - 1];
  const temps = lignes.filter((l) => l.id === 'mer/temps' || l.id.startsWith('fleuve/'));
  const [sur, dits] = dernier ? [ligneDe(corps, dernier.id.replace(/\/texte$/, '')), [dernier]] : [undefined, temps];
  return recitDeLaScene({ sur: sur?.evenement?.titre ?? sur?.texte ?? MOTS.journee, textes: dits.map((l) => l.texte), avis });
}

/** Les points de la frise du trajet (`voyage/frise`), chacun sa part de la route. */
const pointsDe = (corps: Corps) => de(corps, 'plan').find((e) => e.id === 'voyage/frise')?.points ?? [];
/** L'eau du trajet, par le relief de son paysage. */
const eauDe = (corps: Corps): EauDuTrajet => {
  const couches = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage ?? [];
  return couches.includes('relief-mer') ? 'mer' : couches.includes('relief-fleuve') ? 'fleuve-voie' : 'fleuve';
};

/** La carte du trajet à l'encre, sous le titre de sa route. */
export function carteDuTrajet(corps: Corps): string {
  const points = pointsDe(corps), nomme = (id: string) => points.find((p) => p.id === id);
  const [depart, arrivee, ici] = [nomme('depart'), nomme('arrivee'), nomme('ici')];
  if (!depart || !arrivee) return '';
  return cadre(dessinDuTrajet({ de: depart.nom, vers: arrivee.nom, part: ici?.x ?? 0, eau: eauDe(corps) }),
    { fond: 'parchemin', ruban: esc(texteDe(corps, 'voyage/titre')), attrs: `id="trajet" data-piece="vignette" ${place(CADRES.vignette)}` });
}

/** Une borne ou un repère de la frise, sur sa longueur. */
interface FriseDessinee { part: number; bornes: [string, string]; trace: string; danger?: boolean; repere?: { part: number; texte: string }; nuits?: readonly number[]; reste: string }
const LONGUEUR_DE_FRISE = 900;
/** La frise au-dessus du socle : la part faite tracée de `trace` depuis l'origine (`danger`, ce qu'on fuit), ses deux bornes,
 *  le repère d'un départ, les nuits en croissants, le pointeur ; ce qui reste, en un chiffre. */
export function frise({ part, bornes: [depuis, vers], trace, danger = false, repere, nuits = [], reste }: FriseDessinee): string {
  const x1 = LONGUEUR_DE_FRISE, xi = x1 * part;
  return `<div id="frise" data-piece="frise" ${place(CADRES.frise)}><svg width="920" height="44" viewBox="-10 -24 920 44"><path d="M0 0H${xi}" stroke="${trace}" stroke-width="3"/><path d="M${xi} 0H${x1}" stroke="#c9b995" stroke-width="1.500" opacity=".8"/>
      <circle cx="0" r="${danger ? 6 : 5}" fill="${danger ? '#b9412c' : '#f3dc93'}" stroke="#150d04" stroke-width="1.500"/><circle cx="${x1}" r="5" fill="#f3dc93" stroke="#150d04" stroke-width="1.500"/>
      ${repere ? `<circle cx="${x1 * repere.part}" r="3" fill="#c9b995"/>` : ''}${nuits.map((n) => `<circle cx="${x1 * n}" r="3" fill="#f3dc93"/><path d="M${x1 * n + 3} -21a7 7 0 1 0 6 10 5.500 5.500 0 0 1-6-10z" fill="#e9dcc0"/>`).join('')}<path d="M${xi - 5} -13h10l-5 7z" fill="#e9dcc0"/>
      <g font-family="Fell SC" font-size="11" letter-spacing="1.200" fill="#c9b995"><text x="-6" y="17">${esc(depuis)}</text>${repere ? `<text x="${x1 * repere.part}" y="17" text-anchor="middle">${esc(repere.texte)}</text>` : ''}<text x="${x1 + 6}" y="17" text-anchor="end">${esc(vers)}</text></g></svg>
      <div class="reste rubrique ombre">${reste}</div></div>`;
}
/** La frise du trajet : d'où, vers où, les nuits passées en route, ce qui reste (`voyage/reste`). */
export function friseDuTrajet(corps: Corps): string {
  const points = pointsDe(corps), depart = points.find((p) => p.id === 'depart'), arrivee = points.find((p) => p.id === 'arrivee');
  const reste = de(corps, 'puce').find((p) => p.id === 'voyage/reste');
  if (!depart || !arrivee) return '';
  return frise({
    part: points.find((p) => p.id === 'ici')?.x ?? 0, bornes: [depart.nom, arrivee.nom], trace: '#b9412c',
    nuits: points.filter((p) => p.id.startsWith('nuit/')).map((p) => p.x),
    reste: reste ? `<b class="gothique">${esc(reste.valeur ?? '')}</b> ${esc(reste.libelle)} ${MOTS.avant} ${esc(arrivee.nom)}` : '',
  });
}

/** La Distance d'une poursuite, sa jauge que dit `Jauge.course`. */
type Course = Jauge & { course: NonNullable<Jauge['course']> };
const issuesDeLaCourse = ({ course: { issues: [aZero, auMax] }, max }: Course): [string, string] => [`${aZero} à 0`, `${auMax} à ${max}`];
/** La frise de la Distance, de ce qui la clôt à zéro à ce qui la clôt au maximum. */
const friseDeLaCourse = (c: Course): string => frise({ part: c.courant / c.max, bornes: issuesDeLaCourse(c), trace: '#f3dc93', danger: true, reste: `${MOTS.distance} <b class="gothique">${c.courant}</b>` });

/** L'état du navire (`bord/navire`) : chaque puce en ligne, celle qui se mesure (`part`) sur sa jauge, en deux colonnes ;
 *  le jour et les marins se lisent au cartouche. */
export const etatDuNavire = (puces: readonly Puce[]): string => `<div class="etat-du-navire">${puces.filter((p) => p.id !== 'jour' && p.id !== 'marins').map((p) => ligne({
  libelle: esc(p.libelle), valeur: esc(p.valeur ?? ''), format: 'nombre',
  ...(p.part === undefined ? {} : { variante: 'mesure', dessous: jauge(p.part, { teinte: 'or', taille: 'forte' }) }),
})).join('')}</div>`;

/** Le panneau d'une poursuite : l'autre camp, la Distance sur sa jauge quand la frise ne la montre pas (`enFrise`), le
 *  Test que la manche joue, ce qui la clôt à zéro et au maximum. */
const etatDeLaCourse = (c: Course, test: string, enFrise: boolean): string => `${ligne({ libelle: esc(c.course.role), valeur: esc(c.course.nom) })}${enFrise ? '' : ligne({
  libelle: MOTS.distance, valeur: `${c.courant} / ${c.max}`, variante: 'mesure', format: 'nombre', dessous: jauge(c.courant / c.max, { teinte: 'or', taille: 'forte' }),
})}${test ? ligne({ libelle: MOTS.manche, valeur: esc(test) }) : ''}<div class="issues rubrique">${issuesDeLaCourse(c).map((i) => `<span>${esc(i)}</span>`).join(separateur())}</div>`;

/** La cadence du voyage, une plaque par valeur, la tenue armée. */
const cadenceDuVoyage = (c: Choix): string => `<div class="cadence"><span class="rubrique">${esc(c.libelle)}</span><div>${c.valeurs.map((v) =>
  plaque(esc(v.libelle), `${gesteDuBouton(v)} aria-pressed="${v.presse}"`, { armee: v.presse, fermee: v.refus !== null, titre: esc(v.refus ?? ''), taille: 'petite' })).join('')}</div></div>`;

/** Les ids que l'écran place ailleurs qu'à la suite du texte. */
const PLACES_AILLEURS = ['scene/', 'voyage/', 'evenement/', 'bord/', 'mer/temps', 'fleuve/', 'vignette/', 'relache/', 'cascade/enjeu', 'conseil/solde', 'recit/issue', 'recit/route', 'recit/duree', 'sorte', 'consequence/', 'poursuite/', 'heros/'];
/** Ce que le corps dit sans place à lui. */
const resteDuCorps = (corps: Corps): Element[] => corps.filter((e) => e.type !== 'jet' && !PLACES_AILLEURS.some((p) => (p.endsWith('/') ? e.id.startsWith(p) : e.id === p)));

/** Un arrêt de la route : son ruban, son titre, où il tombe, son jour de route, sa vignette, son texte et le dé qui l'a tiré ; `nomme`,
 *  l'étape le nomme et son texte dit l'enjeu : la fenêtre de son Test ne les redit pas. */
interface Arret { ruban: string; titre: string; ou: string; jour: string; vignette: string; texte: string; de?: string; nomme?: true }
/** Le ruban et la vignette de chaque arrêt, par l'élément qui l'annonce ; sans vignette, le dessin de l'élément. */
const ARRETS: readonly { id: string; ruban: string; vignette?: keyof typeof VIGNETTES }[] = [
  { id: 'voyage/peril', ruban: 'Péril du fleuve', vignette: 'barrage' },
  { id: 'voyage/fuite', ruban: 'Panne de vapeur', vignette: 'chaudiere' },
  { id: 'relache/port', ruban: 'Escale au port', vignette: 'port' },
  { id: 'conseil/', ruban: 'Conseil de bord', vignette: 'paie' },
  { id: 'recit/issue', ruban: 'Récit de voyage' },
];
const PERIPETIE = 'Péripétie de la route';
/** Le dessin d'un arrêt sans vignette. */
const ROUTE = 'scenario/voyage';

/** L'arrêt que le corps annonce : un péril, une panne, une relâche, un conseil, ou la péripétie dont le Test s'ouvre
 *  (`enTest`). */
function arretDe(z: Zones, enTest: boolean, d: DessinsDeLHote): Arret | null {
  const corps = z['fenetre.corps'] ?? [];
  const nomme = textesDe(z['fenetre.etape']) || textesDe(z['fenetre.titre']);
  const jourDeRoute = texteDe(corps, 'scene/date').split(' · ').slice(1).join(' · ');
  const navire = de(corps, 'entite').find((e) => e.id === 'bord/navire'), marins = navire && de(navire.elements, 'puce').find((p) => p.id === 'marins');
  const joints = (...textes: (string | undefined)[]) => textes.filter(Boolean).join(' · ');
  const arret = ARRETS.find((a) => corps.some((e) => (a.id.endsWith('/') ? e.id.startsWith(a.id) : e.id === a.id)));
  const illustre = (icone: string) => `<rect width="250" height="250" fill="#d8c493"/><g transform="translate(45 45)">${picto(d.icone(icone), 160, '#2a1d12')}</g>`;
  const sousEnjeu = texteDe(corps, 'voyage/enjeu') || texteDe(corps, 'cascade/enjeu');
  if (arret?.id === 'recit/issue') return { ruban: arret.ruban, titre: texteDe(corps, 'recit/issue'), ou: joints(texteDe(corps, 'recit/route'), texteDe(corps, 'recit/duree')), jour: '', vignette: illustre(ROUTE), texte: '', nomme: true };
  if (arret) {
    const ou = arret.id === 'relache/port' ? texteDe(corps, 'relache/port') : arret.id === 'conseil/' && navire ? joints(navire.nom, marins && `${marins.valeur} ${marins.libelle.toLowerCase()}`) : texteDe(corps, 'voyage/titre');
    return { ruban: arret.ruban, titre: nomme, ou: joints(ou, jourDeRoute), jour: jourDeRoute, vignette: arret.vignette ? VIGNETTES[arret.vignette] : illustre(ROUTE), texte: sousEnjeu, nomme: true };
  }
  const recits = de(corps, 'ligne').filter((l) => l.evenement);
  const dernier = recits[recits.length - 1];
  if (!enTest || !dernier?.evenement) return null;
  const vignette = de(corps, 'icone').find((e) => e.id.startsWith('vignette/'));
  const dessinee = vignette?.id.slice('vignette/'.length);
  return {
    ruban: PERIPETIE, titre: dernier.evenement.titre, ou: joints(texteDe(corps, 'voyage/titre'), jourDeRoute), jour: jourDeRoute, texte: texteDe(corps, `${dernier.id}/texte`),
    vignette: dessinee && dessinee in VIGNETTES ? VIGNETTES[dessinee as keyof typeof VIGNETTES] : illustre(vignette?.icone ?? ROUTE),
    ...(dernier.evenement.de ? { de: dernier.evenement.de } : {}),
  };
}

/** Le nombre de cartes que le carton tient sur une rangée. */
const CARTES_DU_CARTON = 3;
/** Le carton d'un arrêt, chaque part à sa place (`PLACES`, `carton/*`) : la vignette, le titre et où il tombe, le texte, le
 *  dé tiré ; les cartes du choix qu'il ouvre, deux par rangée au-delà de trois ou devant les parts qu'il règle
 *  (`part/<héros>`), et ses gestes. */
function cartonDeLArret(a: Arret, z: Zones, avis: string, enTest: boolean, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [];
  const offerts = enTest ? [] : [...(z['fenetre.reglages'] ?? []), ...(z['fenetre.gestes'] ?? [])];
  const choix = choixDe(offerts), autres = offerts.filter((e) => e.type !== 'choix');
  const valeurs = choix.flatMap((c) => c.valeurs.map((v) => carteDeLaValeur(v, d)));
  const parts = partsDesBourses(corps, d);
  const suite = resteDuCorps(corps).filter((e) => !e.id.startsWith('part/'));
  const solde = de(corps, 'puce').find((p) => p.id === 'conseil/solde');
  const paies = `<div class="choix${parts || valeurs.length > CARTES_DU_CARTON ? ' paies' : ''}">${valeurs.join('')}</div>`;
  const gestes = autres.map((e) => (e.type === 'bouton' ? bouton({ ...e, focus: e.focus || autres.length === 1 }, d) : dessinerLesElements([e], d))).join('');
  const texte = `${avis}${a.texte ? `<p data-texte="texte du livre">${esc(a.texte)}</p>` : ''}${solde ? `<p data-texte="solde">${esc(`${solde.libelle} : ${solde.valeur}`)}</p>` : ''}${enTest ? '' : dessinerLesElements(suite, d)}`;
  return cadre(`${auxPlaces('carton', {
    vignette: `<div class="vignette"><svg aria-hidden="true" viewBox="0 0 250 250">${a.vignette}</svg></div>`,
    tete: `<div class="tete">${titre({ texte: esc(a.titre), cle: "titre de l'événement" })}<span class="rubrique">${auxSeparateurs(a.ou)}</span></div>`,
    [valeurs.length ? 'texte-du-choix' : 'texte']: defile(texte),
    ...(valeurs.length ? { [parts ? 'paies' : 'choix']: paies } : {}),
    parts: parts && cadre(bourse(parts), { fond: 'bois', ferre: false }),
    [autres.length > 1 ? 'gestes' : 'geste']: gestes,
  }, 'cartonDeLArret')}${a.de ? `<span class="de">${d10(esc(a.de), 'grand')}</span>` : ''}`,
  { fond: 'parchemin', ruban: esc(a.ruban), attrs: `id="evenement" data-piece="carton" ${place(CADRES.carton)}` });
}

/** Un héros et le Test qu'il porte, avec les gestes de ce Test. */
interface Testeur { h: Entite | null; jet: Jet & { qui: string }; gestes: ZonesDeLEcran['fenetre.gestes'] }
const estUnGeste = (e: Element): e is ZonesDeLEcran['fenetre.gestes'][number] => (e.type === 'bouton' && !('fiche' in e.jeu)) || e.type === 'choix' || e.type === 'formulaire';
/** Ceux qui portent un Test : chaque héros, puis les jets du corps. */
const testeursDe = (z: Zones): Testeur[] => [
  ...(z['groupe.heros'] ?? []).flatMap((h) => de(h.elements, 'jet').map((jet) => ({ h, jet: { ...jet, qui: jet.qui ?? h.nom }, gestes: h.elements.filter(estUnGeste) }))),
  ...de(z['fenetre.corps'] ?? [], 'jet').map((jet) => ({ h: null, jet: { ...jet, qui: jet.qui ?? '' }, gestes: [] })),
];
/** Celui dont le Test se joue : le premier dont un geste s'offre, le premier sans dé, sinon le dernier. */
const courantDe = (ts: readonly Testeur[]): Testeur | undefined => ts.find((t) => t.gestes.some((e) => e.type !== 'bouton' || e.refus === null)) ?? ts.find((t) => t.jet.resultat === null) ?? ts[ts.length - 1];

/** La bande des Tests de `ts` au large de la fenêtre, celui de `t` en lumière : le Test qu'ils passent, une case par
 *  testeur, ce qu'il joue et ce qu'il décide. */
function bandeDesTests(t: Testeur, ts: readonly Testeur[], corps: Corps, phrase: string): Entite {
  const libelles = [...new Set(ts.map((x) => x.jet.libelle))], enjeux = t.jet.poste?.enjeux ?? [];
  const sous = ts.some((x) => x.jet.poste) ? MOTS.posteApresPoste : libelles.length === 1 ? libelles[0] : '';
  return { type: 'entite', id: 'bande', ton: 'neutre', nom: texteDe(corps, 'sorte') || MOTS.chacun, elements: [
    ...(sous ? [ligneDit('sous', sous)] : []),
    ...ts.map((x, k): Entite => ({ type: 'entite', id: `testeur/${k}`, ton: x === t ? 'alerte' : 'neutre', nom: x.jet.qui, elements: [x.jet, ...(x.h?.elements ?? []).filter((e) => e.type === 'bouton' && 'fiche' in e.jeu)] })),
    ...(enjeux.length ? enjeuxDuTest(enjeux) : phrase ? [ligneDit('phrase', phrase)] : []),
    ...corps.filter((e) => e.id.startsWith('consequence/')),
  ] };
}
const ligneDit = (id: string, texte: string): Ligne => ({ type: 'ligne', id, ton: 'neutre', texte, detail: null, touche: null });
const enjeuxDuTest = (enjeux: NonNullable<NonNullable<Jet['poste']>['enjeux']>): Puce[] =>
  enjeux.map((e, k) => ({ type: 'puce', id: `enjeu/${k}`, ton: 'neutre', libelle: e.titre ?? '', valeur: e.effet, detail: null, jeu: null }));

/** La fenêtre du Test de `t`, place par place (`fenetreDeCombat`) : ce qu'il joue, sur l'`arret` ou au poste tenu, et
 *  ce qu'il décide ; à plusieurs (`ts`), la bande au large. */
export function fenetreDuTest(t: Testeur, ts: readonly Testeur[], z: Zones, arret: Arret | null, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], { jet } = t, enBande = ts.length > 1;
  const enjeux = jet.poste?.enjeux ?? [];
  const phrase = arret?.nomme ? '' : texteDe(corps, 'voyage/enjeu') || texteDe(corps, 'cascade/enjeu');
  const sur = arret ? [arret.titre, arret.jour].filter(Boolean).join(' · ') : enjeux.length || phrase ? jet.poste?.nom ?? '' : '';
  const suivants = (z['fenetre.gestes'] ?? []).map((g) => (enBande && g.type === 'bouton' && g.id === 'jetLancer@cascade*' ? { ...g, libelle: MOTS.suite, detail: MOTS.suiteDetail } : g));
  return fenetreDeCombat({
    'fenetre.titre': [ligneDit('titre', (!arret?.nomme && textesDe(z['fenetre.etape'])) || (enBande && textesDe(z['fenetre.titre'])) || jet.libelle)],
    'fenetre.corps': enBande ? [{ ...jet, id: 'jet' }, bandeDesTests(t, ts, corps, phrase)] : [
      { ...jet, id: 'jet' },
      ...(sur ? [ligneDit('sujet', sur)] : []),
      ...(phrase && !enjeux.length ? [ligneDit(jet.verdict === null ? 'phrase' : 'issue', phrase)] : []),
      ...(enjeux.length ? [{ type: 'entite' as const, id: 'enjeu', ton: 'neutre' as const, nom: MOTS.enjeu, elements: enjeuxDuTest(enjeux) }] : []),
      ...corps.filter((e) => e.id === 'sorte' || e.id.startsWith('consequence/')),
    ],
    'fenetre.reglages': (z['fenetre.reglages'] ?? []).filter((e) => e.id !== ABANDON),
    'fenetre.gestes': [...t.gestes, ...suivants],
  }, d);
}

/** La fenêtre d'un choix de la compagnie hors de tout arrêt : qui le tranche à gauche (`heros/<id>`), une carte par valeur. */
const fenetreDuChoix = (z: Zones, d: DessinsDeLHote): string => {
  const corps = z['fenetre.corps'] ?? [], offerts = [...(z['fenetre.reglages'] ?? []), ...(z['fenetre.gestes'] ?? [])].filter((e) => e.id !== ABANDON);
  return fenetreDeCombat({
    'fenetre.titre': [ligneDit('titre', textesDe(z['fenetre.etape']) || textesDe(z['fenetre.titre']))],
    'fenetre.corps': corps.filter((e) => e.id.startsWith('heros/')),
    // La fenêtre nomme déjà son seul choix.
    'fenetre.reglages': choixDe(offerts).map((c, _, tous) => (tous.length === 1 ? { ...c, libelle: '' } : c)),
    'fenetre.gestes': offerts.filter((e) => e.type !== 'choix') as ZonesDeLEcran['fenetre.gestes'],
  }, d);
};

/** Les places des écrans à ouvrir, dans leur ordre. */
const ECRANS = ['ouvrir-1', 'ouvrir-2'] as const;

/** Ce que l'écran dit d'un héros au bandeau : ce que l'hôte en raconte (`voyage/compagnie`), sinon le poste qu'il tient à
 *  bord, sinon ce que son Test a valu, dont le détail se lit au survol. */
function ditDuTrajet(corps: Corps, h: Entite, d: DessinsDeLHote) {
  const compagnie = de(corps, 'entite').find((e) => e.id === 'voyage/compagnie');
  const [jet] = de(h.elements, 'jet');
  const tombe = jet?.resultat ? { apercu: apercuDuTest(jet, d) } : {};
  const raconte = compagnie ? ditDuHeros(compagnie, h, d) : {};
  if ('dit' in raconte) return { ...raconte, ...tombe };
  const poste = de(corps, 'entite').find((e) => e.id === `bord/${h.id}`)?.elements.find((e): e is Bouton => e.type === 'bouton' && e.presse && e.id.startsWith('poste/'));
  const texte = poste?.libelle ?? (jet ? [jet.poste?.nom ?? jet.libelle, jet.verdict, jet.dr].filter(Boolean).join(' · ') : '');
  return texte ? { dit: { texte: esc(texte), ...(poste?.dessin ? { icone: d.icone(poste.dessin) } : {}) }, ...tombe } : {};
}

/** Le geste qui clôt une poursuite, au pied de son panneau. */
const ABANDON = 'jetRegler@cascade#abandon';
/** Le fond d'un écran de la route que rien ne situe : la mer, ou le soir sur les collines. */
const FOND_SANS_SCENE = { mer: ['ciel-soir', 'relief-mer', 'voile-coins'], terre: PAYSAGE_DU_SOIR } as const;

/** L'écran du trajet sur ses zones `z` (`TRAJET`), l'`avis` de l'hôte au-dessus du récit ; `decor`, le dessin de la scène
 *  derrière lui ; `postes`, l'écran des postes de bord que l'hôte ouvre ; `sort`, la disposition de celui qu'un héros choisit. */
export function trajet(z: Zones, d: DessinsDeLHote, { avis = '', decor = '', postes = false, sort = '' }: { avis?: string; decor?: string; postes?: boolean; sort?: string } = {}): string {
  const corps = z['fenetre.corps'] ?? [], reglages = z['fenetre.reglages'] ?? [], commises = z['fenetre.gestes'] ?? [];
  const course = courseDe(corps);
  const testeurs = testeursDe(z), courant = courantDe(testeurs);
  const aJouer = !!courant && (commises.length > 0 || courant.gestes.length > 0);
  const arret = course ? null : arretDe(z, aJouer && !courant.jet.poste, d);
  const aChoisir = !arret && !aJouer && choixDe([...reglages, ...commises]).length > 0;
  const duSort = sort && !arret && !aJouer ? decisionDuGroupe({ 'fenetre.titre': [], 'fenetre.etape': [], 'fenetre.reglages': [], 'fenetre.gestes': [], ...z, 'fenetre.corps': resteDuCorps(corps) }, d, sort) : '';
  const enFenetre = aJouer || aChoisir || !!duSort;
  const navire = course ? undefined : de(corps, 'entite').find((e) => e.id === 'bord/navire');
  const cadence = choixDe(corps).find((c) => c.id === 'voyage/cadence');
  const deLieu = (z['exploration.gestes'] ?? []).filter((b) => b.place !== 'ecrans');
  const gestes = arret || enFenetre ? [...reglages, ...commises].filter((e) => e.id === ABANDON) : [...reglages, ...commises, ...(z['groupe.gestes'] ?? []), ...deLieu];
  const aChacun = arret || enFenetre ? '' : (z['groupe.heros'] ?? []).map((h) => {
    const siens = h.elements.filter(estUnGeste);
    return siens.length ? `<div data-zone="groupe.heros">${rubrique({ texte: esc(h.nom) })}${dessinerLesElements(siens, d)}</div>` : '';
  }).join('');
  const reste = arret || aJouer || duSort ? '' : dessinerLesElements(resteDuCorps(corps), d);
  const ouvrables = [
    ...(z['exploration.gestes'] ?? []).filter((b) => b.place === 'ecrans').map((b) => ({ nom: b.libelle, icone: b.icone ?? 'interface/oeil', attrs: gesteDuBouton(b) })),
    ...(postes ? [{ nom: MOTS.postes, icone: 'nautique/cordage', attrs: 'data-bord="postes"' }] : []),
  ];
  const cadenceEnPied = cadence ? cadenceDuVoyage(cadence) : '';
  const carte = carteDuTrajet(corps);
  const etat = (course ? etatDeLaCourse(course, aJouer ? texteDe(corps, 'sorte') || courant.jet.libelle : '', !enFenetre) : navire ? etatDuNavire(de(navire.elements, 'puce')) : '') + reste + aChacun;
  const aFaire = dessinerLesElements(gestes, d);
  const panneau = !arret && (etat || cadence || aFaire);
  const role = carte ? 'colonne-droite-basse' : 'colonne-droite';
  const mer = course ? course.id === 'poursuite/mer' : eauDe(corps) === 'mer' || corps.some((e) => e.id === 'bord/navire' || e.id === 'relache/port' || e.id.startsWith('conseil/'));
  const couches = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage ?? FOND_SANS_SCENE[mer ? 'mer' : 'terre'];
  const fond = couches.filter((c) => !c.startsWith('equipage-pied') && !c.startsWith('lanterne-pied'));
  return `<div class="trajet" data-voie="${mer ? 'mer' : eauDe(corps) === 'fleuve-voie' ? 'fleuve' : 'terre'}"${arret ? ' data-arret' : ''}>${ecran({
    nom: textesDe(z['fenetre.titre']), classe: TRAJET.classe, decor: decor || d.paysage(fond),
    cadres: [
      tempsDuJour(z, d),
      arret ? '' : recitDeLaJournee(corps, avis),
      carte,
      panneau ? cadre(colonneAuxPlaces(role, { corps: etat + (aFaire && cadenceEnPied), geste: aFaire || cadenceEnPied }), { fond: 'bois', ruban: course ? TRAJET.cadres[6].ruban : navire ? esc(navire.nom) : TRAJET.cadres[3].ruban, classe: 'bord', attrs: `id="navire" data-piece="${role}" ${place(CADRES[role])}` }) : '',
      ...ECRANS.map((r, k) => { const o = ouvrables[k]; return o ? ouvrir(esc(o.nom), d.icone(o.icone), `data-piece="${r}" ${place(CADRES[r])} ${o.attrs}`) : ''; }),
      arret || enFenetre ? '' : course ? friseDeLaCourse(course) : friseDuTrajet(corps),
      arret ? cartonDeLArret(arret, z, avis, aJouer, d) : '',
      aJouer ? fenetreDuTest(courant, testeurs, z, arret, d) : duSort ? fenetreAuRole(duSort, 'decision-en-scene') : aChoisir ? fenetreDuChoix(z, d) : bandeauDesHeros(z['groupe.heros'] ?? [], d, '', (h) => ditDuTrajet(corps, h, d)),
    ].join(''),
  })}</div>`;
}

/** Les fenêtres où un héros choisit son sort. */
const SORTS = ['destin', 'corruption'];
/** Les fenêtres que la scène d'un trajet porte : sa séquence, chaque étape qui s'y joue, le sort qu'elle fait choisir. */
const SEQUENCES_DE_LA_ROUTE = ['voyage', 'cascade', ...SORTS];
/** Les fenêtres que la route tient. */
const FENETRES_DE_LA_ROUTE = ['recitDeVoyage', 'conseil', 'relacheATerre'];
/** Le trajet que raconte le panneau `disposition` de l'hôte : la journée, l'arrêt, la poursuite, le récit, et à l'arrivée
 *  l'escale où il mène ; vide pour tout autre. */
export function trajetDuPanneau(z: Zones, d: DessinsDeLHote, disposition: string, avis: string): string {
  const corps = z['fenetre.corps'] ?? [];
  const arrivee = disposition === 'recitDeVoyage' ? de(corps, 'entite').find((e) => e.id.startsWith('arrivee/')) : undefined;
  if (arrivee) {
    const plan = de(corps, 'plan').find((e) => e.id === 'arrivee/plan'), bouts = plan?.points.filter((p) => p.nom) ?? [];
    const depart = bouts.length === 2 ? bouts.find((p) => p.nom !== arrivee.nom) : undefined;
    const jours = de(corps, 'entite').filter((e) => e.id.startsWith('recit/jour/'));
    const par = (voie: string) => jours.some((j) => j.elements.some((e) => e.id.startsWith(voie)));
    const eau = par('mer/') ? 'mer' : par('fleuve/') ? 'fleuve-voie' : 'fleuve';
    // Un événement raconté se dit de son titre ; son dé reste au journal.
    const racontes = jours.map((j) => ({ ...j, elements: j.elements.map((e) => (e.type === 'ligne' && e.evenement ? { ...e, texte: e.evenement.titre } : e)) }));
    return escale({ ...z, 'fenetre.corps': [...racontes, ...corps.filter((e) => e.id === 'recit/suite')] }, d, {
      avis, decor: eau === 'fleuve' ? decorDeLArrivee(arrivee.id.slice('arrivee/'.length) as Enceinte) : decorDuMarche(true),
      ...(plan ? { carte: { dessin: depart ? dessinDuTrajet({ de: depart.nom, vers: arrivee.nom, part: 1, eau }) : dessinerLesElements([plan], d), ruban: 'Trajet parcouru' } } : {}),
    });
  }
  const sequence = disposition.split('/')[0];
  const enRoute = SEQUENCES_DE_LA_ROUTE.includes(sequence) && corps.some((e) => e.id === 'scene/paysage');
  const incident = !!courseDe(corps) || corps.some((e) => e.id === 'voyage/peril' || e.id === 'voyage/fuite');
  if (!enRoute && !incident && !FENETRES_DE_LA_ROUTE.includes(disposition)) return '';
  return trajet(z, d, { avis, postes: corps.some((e) => e.id === 'bord/navire'), ...(SORTS.includes(sequence) ? { sort: disposition } : {}) });
}
