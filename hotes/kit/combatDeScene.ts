/**
 * LE COMBAT EN SCÈNE (MyEdO/game#7801) : le champ en plein écran ; en tête l'ordre du tour, au pied la console de l'actif : son attaque,
 * ses six emplacements rapides, un seul bouton pour ses autres gestes, et la fin de son tour, en médaillons peints. Les zones sont celles du tour du
 * kit (`tour.ts`) ; chaînes HTML que dessine `combatDeScene.css`.
 */
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Entite, Jauge, Jeton, Ligne, Puce } from '../../src/hote/elements';
import { ecu } from './ecu';
import { designe, gesteDuBouton, texteSurvole, type DessinsDeLHote, texteDeLigne } from './elements';
import { apercuDe, bulle, esc } from './kit';
import { sceau } from './marques';
import {
  chevronsDeScene,
  gesteDuBoutonDeScene,
  jaugeDeScene,
  ligneDeScene,
  panneauDeScene,
  peinture,
  faitsDeScene,
  outilsDeScene,
  type GesteDeScene,
  auSurvol,
} from './piecesDeScene';
import { pluriel } from './textes';

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;
type Offre = Bouton | Choix;

/** Les mots du combat. */
export const MOTS_DU_COMBAT = {
  round: (n: number) => `Round ${n}`,
  cases: (n: number) => pluriel(n, 'case'),
  gestes: 'Gestes',
  changer: 'Appui long ou clic droit : changer',
  garnir: 'Choisir ce que porte cette case',
  libre: (n: number) => `Case ${n}, libre`,
  confirmer: 'Un second clic confirme.',
} as const;

/** L'id de la liste des autres gestes, ouverte comme celle d'une offre à plusieurs candidats. */
const AUTRES = 'autres-gestes';
/** Les places des offres que cette liste range, dans son ordre ; l'attaque a son médaillon. */
const PLACES_DES_AUTRES = ['action', 'champ', 'situation', 'gestes'] as const;
const ICONES = { attaque: 'action/attaquer', journal: 'navigation/journal', autres: 'interface/ajouter', fin: 'interface/fin-du-tour', poing: 'melee/poing' } as const;

/** Le choix des jeux d'armes de l'actif, contre son attaque. MyEdO/game#7778 */
const PANOPLIE = 'offre/panoplie';

const fermee = (o: Offre): boolean => o.refus !== null;
const armee = (o: Offre): boolean => ('valeurs' in o ? o.valeurs.some((b) => b.presse) : o.presse);
const attrsDe = (o: Offre): string => ('valeurs' in o ? `${designe(o.type, o.id)}${fermee(o) ? ' aria-disabled="true"' : ''}` : gesteDuBouton(o));
const visageDe = (e: Entite) => e.elements.find((x) => x.type === 'portrait');
const vieDe = (e: Entite) => e.elements.find((x) => x.type === 'jauge');

/** Ce que dessine une offre : son sort, sinon son action ; rien sans l'un ni l'autre. */
const dessinDe = (o: Offre, d: DessinsDeLHote): string => ('dessin' in o && o.dessin && d.objet?.(o.dessin)) || (o.icone ? peinture(o.icone, d) : '');

const motLePlusLong = (nom: string): number => Math.max(...nom.split(/[\s-]+/).map((m) => m.length));
/** Un geste en médaillon : son objet peint, son nom dessous ; ce que `dit` sa bulle au survol ou à l'appui long. */
const geste = (dessin: string, nom: string, attrs: string, { tenu = false, dit = null, cout }: { tenu?: boolean; dit?: string | null; cout?: string } = {}): string =>
  `<button type="button" class="gs-geste${tenu ? ' tenu' : ''}" aria-label="${esc(nom)}" aria-pressed="${tenu}"${dit === null ? '' : ` data-bulle="${esc(dit)}"`} ${attrs}><i class="gs-medaillon">${dessin}</i><span style="--lettres:${motLePlusLong(nom)}">${esc(nom)}</span>${cout ? `<small>${esc(cout)}</small>` : ''}</button>`;

const comptee = ({ courant, max }: Jauge): string => `${courant} / ${max}`;

/** Un État porté, où la place manque à sa mention : son sceau et ses exemplaires, son nom au survol ; `attrs`, ceux du geste
 *  qu'il joue. */
export const etatEnSceau = (p: Puce, d: DessinsDeLHote, pressee: string | undefined, attrs = '') =>
  `<div class="etat-porte${p.id === pressee ? ' presse' : ''}" data-genre="etat" data-bulle="${esc(p.libelle)}"${attrs ? ` ${attrs}` : ''}>${p.icone ? sceau(d.icone(p.icone)) : ''}${Number(p.valeur) > 1 ? `<b>${esc(p.valeur ?? '')}</b>` : ''}</div>`;
/** Un rang de l'ordre du tour : son visage, sa vie et ses États ; son nom au survol, sa vie comptée sous l'actif. */
function rang(e: Entite, d: DessinsDeLHote, pressee: string | undefined): string {
  const visage = visageDe(e), vie = vieDe(e);
  const etats = (e.etats ?? []).map((p) => etatEnSceau(p, d, pressee)).join('');
  const actif = e.ton === 'alerte';
  return `<div ${designe('entite', e.id, e.ton)} data-entite data-bulle="${esc([e.nom, vie && comptee(vie)].filter(Boolean).join(' · '))}" class="rang${actif ? ' actif' : ''}">${visage ? `${d.portrait(visage.combattant, 'moyen', actif)}${chevronsDeScene(visage.combattant, d)}` : ''}${vie ? `${jaugeDeScene(vie.courant, vie.max)}${actif ? `<small>${esc(comptee(vie))}</small>` : ''}` : ''}${etats ? `<div class="gs-portes">${etats}</div>` : ''}</div>`;
}

/** La fin du tour, ou le geste qui en tient la place : pleine quand l'actif a joué, sous la bulle qui la demande encore (`combat.avis`). */
function fin(z: Zones, jouee: boolean, d: DessinsDeLHote): string {
  const b = z['combat.offres']?.flatMap((c) => c.valeurs).find((x) => x.place === 'fin');
  if (!b) return '';
  const avis = z['combat.avis']?.find((l) => l.id === 'finDeTourArmee');
  return `<div id="fin"${jouee ? ' class="pleine"' : ''}><button type="button" ${gesteDuBouton(b)}${b.refus ?? b.detail ? ` data-bulle="${esc(b.refus ?? b.detail)}"` : ''} data-touche="F"><i class="gs-medaillon">${peinture(ICONES.fin, d)}<kbd class="gs-touche">F</kbd></i><span>${esc(b.libelle)}</span></button>${avis ? bulle(esc(avis.texte)) : ''}</div>`;
}

/** Le journal ouvert : une rubrique par round, le dernier en bas ; sous chaque fait, son détail (ses dés, ce qui en découle). */
function journalEntier(titre: string, lignes: readonly Ligne[], d: DessinsDeLHote): string {
  const corps = lignes.map((l, k) => (l.ton === 'alerte' ? `<h3>${texteSurvole(l)}</h3>` : `<p data-texte="journal ${k}">${texteDeLigne(l)}${l.detail ? `<small>${esc(l.detail)}</small>` : ''}</p>`)).join('');
  return `<div class="gs-chronique" data-piece="journal-entier">${panneauDeScene({ titre, corps: `<div class="defile au-pied">${corps}</div>` }, d)}</div>`;
}

/** Une chose comptée : l'écu de qui la tient, sinon la pastille de son ton ; à la teinte de son camp (`camps.css`). */
const jetonDeBataille = ({ ton, sien, blason }: Jeton, d: DessinsDeLHote): string =>
  `<i class="${blason ? 'blason' : ton}${sien ? ` du-${sien}` : ''}">${blason ? ecu(blason, d) : ''}</i>`;

/** Un compte de la bataille : son dessin, qui il concerne seul, puis ses jetons ou le nombre qui reste ; en toutes lettres au survol. */
const compteDeBataille = ({ texte, icone, de, jetons = [], reste, ton }: Ligne, d: DessinsDeLHote): string =>
  `<li class="${ton}" data-bulle="${esc(texte)}" aria-label="${esc(texte)}">${icone ? peinture(icone, d) : ''}${[...(de ? [de] : []), ...jetons].map((j) => jetonDeBataille(j, d)).join('')}${reste === undefined ? '' : `<b>${reste}</b>`}</li>`;

/** Ce que la bataille demande : son scénario et ce qui la gagne, en une phrase ; où en sont ses buts, chacun à son compte ; et
 *  l'événement survenu, dont l'effet se lit au survol. */
function feuilleDeRoute(deLaBataille: readonly Ligne[], d: DessinsDeLHote): string {
  const de = (id: string) => deLaBataille.find((l) => l.id === id);
  const objectif = de('objectif'), evenement = de('evenement'), comptes = deLaBataille.filter((l) => l.jetons || l.reste !== undefined);
  if (!objectif && !evenement && !comptes.length) return '';
  return `<div class="gs-objectif" data-piece="objectif">${objectif ? `<h3${auSurvol(objectif.detail)}>${esc(objectif.texte)}</h3>${objectif.detail ? `<p>${esc(objectif.detail)}</p>` : ''}` : ''}${
    comptes.length ? `<ul class="gs-compteurs">${comptes.map((l) => compteDeBataille(l, d)).join('')}</ul>` : ''}${
    evenement ? `<p class="evenement${evenement.ton === 'alerte' ? ' neuf' : ''}"${evenement.detail ? ` data-bulle="${esc(evenement.detail)}"` : ''}>${evenement.icone ? peinture(evenement.icone, d) : ''}${esc(evenement.texte)}</p>` : ''}</div>`;
}

/** La tête du combat : le round et sa feuille de route, l'ordre du tour de l'actif au dernier, les deux dernières lignes du journal, qui
 *  s'ouvre entier (`pressee` vaut son id). */
export function teteDeScene(z: Zones, d: DessinsDeLHote, { pressee }: { pressee?: string } = {}): string {
  const deLaBataille = z['combat.tour'] ?? [], tour = deLaBataille[0]?.tour;
  const rangs = (z['combat.ordre'] ?? []).filter((r): r is Entite => r.type === 'entite' && !r.id.startsWith('suite/')).reverse();
  const titre = z['journal.titre']?.[0], lignes = z['journal.lignes'] ?? [], ouvert = titre !== undefined && pressee === titre.id;
  return `<div class="gs-chrome gs-combat">
    <div class="gs-tete-du-combat">${tour ? `<h2 id="round">${esc(MOTS_DU_COMBAT.round(tour.round))}</h2>` : ''}${rangs.length ? `<div class="gs-ordre" data-piece="ordre">${rangs.map((r) => rang(r, d, pressee)).join('')}</div>` : ''}</div>
    ${feuilleDeRoute(deLaBataille, d)}
    ${titre ? `<div class="gs-journal" data-piece="journal"><button type="button" class="gs-icone" ${designe('entite', titre.id)} aria-label="${esc(titre.nom)}" aria-pressed="${ouvert}" data-bulle="${esc(titre.nom)}">${peinture(ICONES.journal, d)}</button>${ouvert ? '' : lignes.map((l) => `<p>${texteSurvole(l)}</p>`).join('')}</div>` : ''}
    ${fin(z, false, d)}${ouvert ? journalEntier(titre.nom, lignes, d) : ''}</div>`;
}

/** Ce qui reste à l'actif : son Action, ses pas ou ce qu'il recharge, son Avantage, sa Détermination, ses États, que joue l'offre qui s'y ancre. */
function reste(actif: Entite, surLesEtats: ReadonlyMap<string, Bouton>, d: DessinsDeLHote, pressee: string | undefined): string {
  const puce = (id: string) => actif.elements.find((e): e is Puce => e.type === 'puce' && e.id === id);
  const pas = actif.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'mouvement');
  const jetons = pas?.elements.filter((e) => e.type === 'puce') ?? [], pleins = jetons.filter((e) => e.ton === 'reussite').length;
  const libre = pas?.elements.find((e): e is Ligne => e.type === 'ligne' && e.id === 'reste');
  const action = puce('action'), avantage = puce('avantage'), { charge } = actif;
  const jeton = (nom: string, valeur: string, attrs = '') => `<span class="jeton"${attrs}>${esc(nom)}${valeur ? ` <b>${esc(valeur)}</b>` : ''}</span>`;
  return [
    action ? jeton(`${action.libelle} ${action.valeur ?? ''}`, '', action.ton === 'reussite' ? '' : ' data-jouee') : '',
    charge ? jeton(charge.libelle, comptee(charge)) : jetons.length ? jeton('', MOTS_DU_COMBAT.cases(pleins)) : libre ? jeton('', libre.texte) : '',
    avantage && avantage.valeur !== '0' ? jeton(avantage.libelle, avantage.valeur ?? '', apercuDe(avantage.apercu)) : '',
    ...(actif.reserves ?? []).filter((p) => p.id === 'reserve/resolve' && p.valeur !== '0').map((p) => jeton(p.libelle, p.valeur ?? '')),
    ...actif.elements.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('etat/')).map((p) => etatEnSceau(p, d, pressee, surLesEtats.has(p.id) ? gesteDuBouton(surLesEtats.get(p.id)!) : '')),
  ].join('');
}

/** Les jeux d'armes `z` de `combattant`, un onglet chacun à l'image de son arme, celui qu'il a en main allumé ; son nom, et ce qui le retient, dans la bulle. */
const jeuxDArmes = (z: Choix, combattant: string | undefined, d: DessinsDeLHote): string => `<div class="gs-jeux" role="group" aria-label="${esc(z.libelle)}">${z.valeurs.map((b) =>
  `<button type="button"${b.presse ? ' class="tenu"' : ''} aria-label="${esc(b.libelle)}" aria-pressed="${b.presse}" data-bulle="${esc([b.libelle, b.refus].filter(Boolean).join('\n'))}" ${gesteDuBouton(b)}>${(combattant && d.arme?.(combattant, b.sur)) || peinture(ICONES.poing, d)}</button>`).join('')}</div>`;

/** Un emplacement rapide : son dessin, sa touche et son nom, ce qu'il fait au survol ou à l'appui long ; vide, une alvéole creuse qui s'ouvre pour se garnir. */
const rapide = (e: Bouton | Ligne, k: number, garnie: string | undefined, d: DessinsDeLHote): string => {
  const touche = `<kbd class="gs-touche">${k + 1}</kbd>`, ouverte = e.id === garnie;
  const dedans = e.type === 'bouton'
    ? geste(`${dessinDe(e, d)}${touche}`, e.libelle, e.ouvre && !e.refus ? designe('choix', e.ouvre) : gesteDuBouton(e), { tenu: e.presse || ouverte, cout: e.cout, dit: [e.refus ?? (e.detail === e.libelle ? null : e.detail), MOTS_DU_COMBAT.changer].filter(Boolean).join('\n') })
    : `<button type="button" class="gs-medaillon vide${ouverte ? ' tenu' : ''}" ${designe('ligne', e.id)} data-a="garnir" aria-label="${esc(MOTS_DU_COMBAT.libre(k + 1))}" data-bulle="${esc(MOTS_DU_COMBAT.garnir)}"></button>`;
  return `<div class="case-r" data-menu="${esc(e.id)}">${dedans}</div>`;
};

/** Ce que le geste armé ferait à la cible `p` : sa vie, l'arme et le jet qu'il prépare, chaque modificateur, ce qu'il coûte à la foi de l'attaquant ; sa note, et le clic qui confirme. */
export function cibleDeScene(p: Entite, d: DessinsDeLHote): string {
  const vie = vieDe(p), ligne = (id: string) => p.elements.find((e): e is Ligne => e.type === 'ligne' && e.id === id)?.texte;
  const faits = p.elements.flatMap((e) => (e.type === 'jet' ? [{ libelle: e.libelle, valeur: e.chances ? `${e.chances.pourcent} %` : e.cible ?? '' }, ...e.modificateurs.map((m) => ({ libelle: m.libelle, valeur: m.valeur ?? '' }))]
    : e.type === 'puce' ? [{ libelle: e.libelle, valeur: e.valeur ?? '' }] : []));
  const infraction = ligne('infraction'), note = ligne('note');
  return `<div id="apercu-cible">${panneauDeScene({ titre: p.nom, sousTitre: ligne('arme'), corps: `${vie ? `<div class="gs-vie-visee">${jaugeDeScene(vie.courant, vie.max)}<small>${esc(comptee(vie))}</small></div>` : ''}${faitsDeScene(faits)}${
    infraction ? `<p class="gs-refus">${esc(infraction)}</p>` : ''}${note === undefined ? '' : `<p>${esc(note)}. ${MOTS_DU_COMBAT.confirmer}</p>`}` }, d)}</div>`;
}

/** La liste ouverte au-dessus de la console, et ce qui la referme (`fermer`). */
const liste = (titre: string, corps: string, fermer: string, d: DessinsDeLHote): string =>
  `<div class="gs-liste" data-piece="liste">${panneauDeScene({ titre, corps, pied: outilsDeScene([{ nom: 'Fermer', attrs: fermer } satisfies GesteDeScene]) }, d)}</div>`;

/** Ce qu'on range dans un emplacement rapide ; ce qui ne se joue pas à cet instant s'y range quand même. MyEdO/game#7778 */
const garnitureDeScene = (g: Entite, d: DessinsDeLHote): string => {
  const poser = (b: Bouton) => ligneDeScene({ ...gesteDuBoutonDeScene({ ...b, refus: null }), tete: dessinDe(b, d), tenue: b.presse, dit: [b.refus, b.detail].filter(Boolean).join('\n') || null });
  return liste(g.nom, g.elements.map((e) => (e.type === 'bouton' ? poser(e)
    : e.type === 'choix' || e.type === 'liste' ? `<h3>${esc(e.libelle)}</h3>${e.valeurs.map(poser).join('')}`
      : e.type === 'ligne' ? `<p>${esc(e.texte)}</p>` : '')).join(''), `data-a="garnir" data-id="${esc(g.id)}"`, d);
};

/** Le tour de l'actif : la console au pied, la liste que `pressee` ouvre ou la `garniture` d'un emplacement au-dessus d'elle, l'aperçu
 *  de la cible visée, et le `refus` du dernier geste, la `consigne` de celui qui attend ou le nom de celui que l'actif tient. Qui n'a rien à offrir, l'adversaire, ne montre que son nom et sa vie. */
export function tourDeScene(z: Zones, d: DessinsDeLHote, { pressee, garniture, refus, consigne }: { pressee?: string; garniture?: Entite; refus?: string | null; consigne?: string | null } = {}): string {
  const actif = z['combat.actif']?.[0];
  const offres = (z['combat.offres'] ?? []).flatMap((c): Offre[] => (c.place ? [c] : c.valeurs.filter((b) => b.place !== 'fin')));
  const aLaPlace = (p: string) => offres.filter((o) => o.place === p);
  const attaque = aLaPlace('action').find((o) => o.icone === ICONES.attaque);
  const panoplie = offres.find((o): o is Choix => 'valeurs' in o && o.id === PANOPLIE);
  const autres = PLACES_DES_AUTRES.flatMap(aLaPlace).filter((o) => o !== attaque && o !== panoplie).sort((a, b) => Number(fermee(a)) - Number(fermee(b)));
  const surLesEtats = new Map(aLaPlace('etat').flatMap((o) => ('valeurs' in o ? o.valeurs : [o]).map((b) => [`etat/${b.sur}`, b] as const)));
  const jouee = actif?.elements.some((e) => e.type === 'puce' && e.id === 'action' && e.ton !== 'reussite') ?? false;
  const cases = z['combat.rapides'] ?? [], vie = actif && vieDe(actif), cible = z['combat.apercu']?.[0]?.page, visage = actif && visageDe(actif);
  const enMedaillon = (o: Offre, dessin = dessinDe(o, d)) => geste(dessin, o.libelle, attrsDe(o), { tenu: armee(o) || o.id === pressee, cout: o.cout, dit: o.refus });
  const aCote = [
    ...(autres.length ? [geste(peinture(ICONES.autres, d), MOTS_DU_COMBAT.gestes, designe('choix', AUTRES), { tenu: pressee === AUTRES || (autres.some(armee) && !cases.some((e) => e.type === 'bouton' && e.presse)) })] : []),
    ...aLaPlace('outils').filter((o) => !fermee(o)).map((o) => enMedaillon(o)),
  ].join('');
  const ouverte = offres.find((o): o is Choix => 'valeurs' in o && o.id === pressee);
  const tenue = [...cases, ...offres.filter((o) => o !== panoplie).flatMap((o) => ('valeurs' in o ? o.valeurs : [o]))].find((b) => b.type === 'bouton' && b.presse);
  const dit = refus ? `<p class="gs-refus" role="alert">${esc(refus)}</p>` : consigne || tenue ? `<p class="gs-dit" role="status">${esc(consigne || (tenue as Bouton).libelle)}</p>` : '';
  const pied = actif ? `<div data-piece="socle" class="gs-console${offres.length ? '' : ' adverse'}">${dit}
    <div class="gs-actif"><h2${actif.ton === 'echec' ? ' class="ennemi"' : ''}>${esc(actif.nom)}</h2><div class="gs-reste">${offres.length ? reste(actif, surLesEtats, d, pressee) : vie ? `<span class="jeton">${esc(comptee(vie))}</span>` : ''}</div></div>
    ${attaque ? `<div class="gs-attaque">${enMedaillon(attaque, (visage && d.arme?.(visage.combattant)) ?? dessinDe(attaque, d))}${panoplie ? jeuxDArmes(panoplie, visage?.combattant, d) : ''}</div>` : ''}${cases.length ? `<div class="gs-rapides">${cases.map((e, k) => rapide(e, k, garniture?.id, d)).join('')}</div>` : ''}${aCote ? `<nav class="gs-gestes-du-tour">${aCote}</nav>` : ''}${fin(z, jouee, d)}</div>` : fin(z, false, d);
  return `<div class="gs-chrome gs-combat">${cible ? cibleDeScene(cible, d) : ''}${actif ? '' : dit}${garniture ? garnitureDeScene(garniture, d)
    : pressee === AUTRES ? liste(MOTS_DU_COMBAT.gestes, `<div class="gs-autres">${autres.map((o) => enMedaillon(o)).join('')}</div>`, designe('choix', AUTRES), d)
      : ouverte ? liste(ouverte.page?.nom ?? ouverte.libelle, ouverte.valeurs.map((b) => {
        const stock = b.page?.elements.find((e): e is Puce => e.type === 'puce' && e.id === 'nombre');
        return ligneDeScene({ ...gesteDuBoutonDeScene(b), tete: dessinDe(b, d), dit: b.detail, tenue: b.presse, marques: stock ? `<em>${esc(stock.libelle)}</em>` : undefined });
      }).join(''), designe(ouverte.type, ouverte.id), d) : ''}${pied}</div>`;
}
