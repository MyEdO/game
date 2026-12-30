/** Le socle du tour manuel, posé par l'hôte sous le plateau vivant. MyEdO/game#5236, #5742, #5209 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Choix, Curseur, Element, Entite, Jauge, Jet, Ligne, Puce } from '../../src/hote/elements';
import { aLaPlace, auxPlaces, CADRES, fenetreDuBas, menuDeGestes, place, PLACES, rondDeFin, type AuxPlaces } from './ecran';
import {
  eprouve,
  quiJette,
  seuilDuJet,
  bouton,
  choixDeroule,
  designe,
  dessinerLesElements,
  elementsDeLaPlace,
  facesDuD100,
  gesteDuBouton,
  jetonsDesReserves,
  joue,
  texteSurvole,
  type DessinsDeLHote,
} from './elements';
import type { CadreDuGabarit, Gabarit } from './gabarits';
import {
  bascule,
  camp,
  campDuTesteur,
  consequences,
  LOCALISATIONS,
  options,
  reglage,
  sensDuJet,
  silhouette,
  testeurs,
  verdict,
  type CoteDuCamp,
  type Localisation,
  type Testeur,
} from './jet';
import {
  apercu,
  bulle,
  cadre,
  esc,
  jauge,
  apercuDe,
  moinsPlus,
  onglets as ongletsDuKit,
  outil,
  picto,
  plaque,
  portrait as portraitDuKit,
  rond,
  type Reglage,
} from './kit';
import { BUSTES } from './bustes';
import { carte, rang } from './figures';
import { clouer, d10, disque, rangDePas, reserves, sceau } from './marques';
import { etiquette, glose, ligne as regle, nom, plusLongMot, rubrique, sousTitre, titre as titreDuPanneau } from './textes';
import { filet, ligneDeListe, mention, separateur } from './listes';
import { cartesPaginees, defile, enLigne, tableDApercu } from './pages';


/** Les mots du gabarit de combat (au précédent de `MOTS`, `compendium.ts`), composés des champs décomposés de l'hôte
 *  (`Ligne.tour`), jamais de son texte. */
const MOTS = {
  round: (n: number) => `Round ${n}`,
  tour: (rang: number, sur: number) => `tour ${rang}<br>sur ${sur}`,
  debut: 'le round<br>débute',
  onglets: { action: 'Action', situation: 'Situation', gestes: 'Gestes' },
  etats: 'États',
  aucun: 'aucun',
  sort: 'Sort',
  coute: (cout: string) => `coûte ${cout}`,
  touche: (n: number) => `Touche ${n}`,
  armerLeSort: 'Un clic arme le sort, un second sur la cible le lance.',
  confirmer: 'Un second clic confirme.',
  enjeu: 'Ce que le Test décide',
  cible: 'Cible',
  attaque: 'Attaque',
  cases: (reste: number, sur: number) => `${reste} / ${sur} cases`,
  aLancer: 'à lancer',
  aVenir: 'à venir',
  garnir: 'Choisir ce que porte cette case',
  changer: 'Appui long ou clic droit : changer',
  libre: (n: number) => `Case ${n}, libre`,
} as const;

/** Le chrome du combat, partagé par le tour (`combat`) et la fenêtre qui l'interrompt (`fenetreDeCombat`) : le round et
 *  le tour, l'ordre du tour, le journal et la fin du tour. */
export const CHROME = { role: 'ordre', ruban: '', zones: ['combat.tour', 'combat.ordre', 'journal.titre', 'journal.lignes', 'combat.offres', 'combat.avis'] } as const satisfies CadreDuGabarit;

/** Le tour de l'actif (`tourDeCombat`) : la barre de l'actif et ce qui s'y pose, sur le chrome du combat. */
export const TOUR = {
  cadres: [{ role: 'socle', ruban: '', zones: ['combat.actif', 'combat.rapides', 'combat.offres', 'combat.apercu'] }, CHROME],
  socle: [],
} as const satisfies Gabarit;

/** Les zones que le chrome lit. */
type ZonesDuChrome = Partial<Pick<ZonesDeLEcran & ZonesDeLaSuite, (typeof CHROME.zones)[number]>>;

/** Le bouton de fin du tour parmi les offres : celui posé à sa place (`place` `fin`). */
const finDesOffres = (z: ZonesDuChrome): Bouton | undefined => z['combat.offres']?.flatMap((c) => c.valeurs).find((b) => b.place === 'fin');

/** Les dessins constants du chrome : l'Action sur son jeton, le rond du journal. */
const DESSINS_DU_CHROME = { action: 'objet/arme', journal: 'navigation/journal' } as const;

/** Un État porté, où la place manque à sa mention : son sceau et ses exemplaires, son nom au survol ; `attrs`, ceux du geste
 *  qu'il joue. */
const etatEnSceau = (p: Puce, d: DessinsDeLHote, pressee: string | undefined, attrs = '') =>
  `<div class="etat-porte${p.id === pressee ? ' presse' : ''}" data-genre="etat" data-bulle="${esc(p.libelle)}"${attrs ? ` ${attrs}` : ''}>${p.icone ? sceau(d.icone(p.icone), 'menu') : ''}${Number(p.valeur) > 1 ? `<b>${esc(p.valeur ?? '')}</b>` : ''}</div>`;
/** Un État de l'actif : sa mention où la place la tient (`nomme`), sinon son sceau. */
const etatDeLActif = (p: Puce, nomme: boolean, d: DessinsDeLHote, pressee: string | undefined, attrs?: string) =>
  (nomme ? mention({ genre: 'etat', nom: esc(p.libelle), rang: Number(p.valeur) > 1 ? Number(p.valeur) : null, choisie: p.id === pressee, attrs }) : etatEnSceau(p, d, pressee, attrs));

/** Un rang de l'ordre du tour : `actif` (au pied de l'ordre, son seul État en mention), `lu` (sa fiche ouverte), `fantome`
 *  et `fantome loin` (le round suivant, sans Blessures ni États), ou aucune ; l'État pressé (`pressee`) choisi. Il porte
 *  les lettres du plus long mot de son nom (`--lettres`), à quoi sa feuille mesure le corps qui le tient entier. */
function rangDuTour(e: Entite, classe: '' | 'actif' | 'lu' | 'fantome' | 'fantome loin', d: DessinsDeLHote, pressee: string | undefined): string {
  const visage = e.elements.find((x) => x.type === 'portrait');
  const pv = e.elements.find((x) => x.type === 'jauge');
  const actif = classe === 'actif', fantome = classe.startsWith('fantome');
  const portes = fantome ? [] : e.etats ?? [];
  const etats = portes.map((p) => (actif ? etatDeLActif(p, portes.length === 1, d, pressee) : etatEnSceau(p, d, pressee))).join('');
  const blessures = fantome || !pv ? '' : `<div class="ligne">${jauge(pv.courant / pv.max)}<span class="pv ombre">${pv.courant} / ${pv.max}</span></div>`;
  return `<div ${designe('entite', e.id, e.ton)} data-entite style="--lettres:${plusLongMot(e.nom)}">${rang({
    portrait: visage ? d.portrait(visage.combattant, actif ? 'grand' : fantome ? 'petit' : 'moyen', actif || classe === 'lu') : '',
    nom: esc(e.nom), cle: `rang ${esc(e.nom)}`, ennemi: e.ton === 'echec', classe, gothique: actif ? 'petit' : '',
    corps: `${blessures}${etats ? `<div class="etats">${etats}</div>` : ''}`,
  })}</div>`;
}

/** Le chrome du combat (`CHROME`), chaque pièce posée quand sa zone la porte : le round et le tour (`Ligne.tour`),
 *  l'état de l'objectif à leur droite, l'évènement survenu, sa phrase écrite le Round où il survient et en bulle ensuite,
 *  l'ordre du tour quand il a un rang, de haut en bas (le round suivant en fantômes au-delà de sa borne, sans borne sans
 *  eux, ceux qui restent à jouer, l'actif à sa place au pied ; ceux que sa place ne tient pas y défilent, `defile`), chaque rang désigné par son entité ; le journal (pressé, `pressee` vaut son id : il s'ouvre entier,
 *  une rubrique par round, et son coin se vide ; `cede`, le rect du journal pris par ce qui s'y pose), la fin du tour,
 *  fermée de son refus, sous la bulle qui la dit armée (`combat.avis`). Rien hors combat. */
export function chromeDuCombat(z: ZonesDuChrome, d: DessinsDeLHote, { pressee, cede = false }: { pressee?: string; cede?: boolean } = {}): string {
  const tour = z['combat.tour']?.[0]?.tour;
  const objectif = z['combat.tour']?.find((l) => l.id === 'objectif');
  const evenement = z['combat.tour']?.find((l) => l.id === 'evenement');
  const ordre = z['combat.ordre'] ?? [];
  const suites = ordre.filter((r) => r.id.startsWith('suite/'));
  let actif = '';
  const rangs = ordre.map((r, i) => {
    if (r.type === 'ligne') return tour && ordre.slice(0, i).some((x) => suites.includes(x)) ? `<div class="borne">${disque(tour.round + 1)}<span class="rubrique ombre">${MOTS.round(tour.round + 1)}</span>${filet({ fondu: true })}</div>` : '';
    if (r.ton === 'alerte') {
      actif = rangDuTour(r, 'actif', d, pressee);
      return '';
    }
    const lu = r.elements.some((x) => x.type === 'bouton' && x.presse);
    return rangDuTour(r, suites.includes(r) ? (r === suites[suites.length - 1] ? 'fantome' : 'fantome loin') : lu ? 'lu' : '', d, pressee);
  }).join('');
  const titre = z['journal.titre']?.[0];
  const ouvert = titre !== undefined && pressee === titre.id;
  const lignes = ouvert ? [] : z['journal.lignes'] ?? [];
  const entrees = lignes.map((l, k) => `<p class="${l.ton === 'alerte' ? 'borne-j ' : k === lignes.length - 1 ? '' : 'vieux '}ombre">${texteSurvole(l)}</p>`).join('');
  const journal = titre && !cede ? `<div id="journal" data-piece="journal" ${place(CADRES.journal)}>${rubrique({ texte: esc(titre.nom), fin: rond(d.icone(DESSINS_DU_CHROME.journal), esc(titre.nom), designe('entite', titre.id), 'petit', { arme: ouvert }) })}${defile(entrees, { classe: 'au-pied', liste: true })}</div>` : '';
  const rounds = (z['journal.lignes'] ?? []).reduce<Ligne[][]>((r, l) => (l.ton === 'alerte' ? [...r, [l]] : r.length ? [...r.slice(0, -1), [...r[r.length - 1], l]] : [[l]]), []);
  const entier = titre && ouvert ? cadre(`
      ${defile(rounds.map(([borne, ...suite], r) => `${filet()}${rubrique({ texte: texteSurvole(borne) })}${suite.map((l, k) => `<p data-texte="journal ${r + 1}.${k}">${esc(l.texte)}</p>`).join('')}`).join(''), { classe: 'au-pied', liste: true })}
    `, { fond: 'parchemin', ruban: esc(titre.nom), attrs: `id="journal-entier" data-piece="journal-entier" ${place(CADRES['journal-entier'])}` }) : '';
  const fin = finDesOffres(z);
  const aide = fin?.refus ?? fin?.detail;
  const armee = z['combat.avis']?.find((l) => l.id === 'finDeTourArmee');
  return [
    tour ? cadre(`${titreDuPanneau({ texte: MOTS.round(tour.round) })}${rubrique({ texte: tour.tour === null ? MOTS.debut : MOTS.tour(tour.tour, tour.tours) })}`, { fond: 'bois', attrs: `id="round" data-piece="round" ${place(CADRES.round)}` }) : '',
    objectif ? `<p id="objectif" class="ombre" data-piece="objectif"${objectif.detail ? ` data-bulle="${esc(objectif.detail)}"` : ''} ${place(CADRES.objectif)}>${esc(objectif.texte)}</p>` : '',
    evenement ? `<p id="evenement" class="ombre${evenement.ton === 'alerte' ? ' survient' : ''}" data-piece="evenement"${evenement.ton === 'alerte' ? '' : ` data-bulle="${esc(evenement.detail!)}"`}>${d.icone(evenement.icone!)}<b>${esc(evenement.texte)}</b>${evenement.ton === 'alerte' ? `<span>${esc(evenement.detail!)}</span>` : ''}</p>` : '',
    rangs || actif ? `<div id="ordre" data-piece="ordre" ${place(CADRES.ordre)}>${defile(`<div class="rangs">${rangs}</div>`, { classe: 'au-pied', liste: true })}${auxPlaces('ordre', { actif }, 'chromeDuCombat')}</div>` : '',
    journal,
    fin ? rondDeFin(d.icone(fin.icone ?? ''), esc(fin.libelle), { attrs: `${gesteDuBouton(fin)} data-touche="F"`, ferme: fin.refus !== null, bulle: armee ? '' : esc(aide ?? ''), avis: armee && bulle(esc(armee.texte)) }) : '',
    entier,
  ].join('');
}

/** Les onglets de la barre de l'actif, dans leur ordre : chacun la place de ses offres (`Bouton.place`). */
const ONGLETS = ['action', 'situation', 'gestes'] as const;
/** Les signes au plus du libellé qu'une plaque de la rangée tient sur une ligne ; au-delà, la plaque prend la taille `geste`. MyEdO/game#7448 */
const SIGNES_D_UNE_LIGNE = 16;

/** Une offre de la barre : un bouton, ou le choix d'une offre par candidat, qui se dessine une fois à sa place. */
type OffreDeLaBarre = Bouton | Choix;

/** Les offres `offres` du champ, par l'entité qui les porte (`Bouton.sur`) : celle qui n'y a qu'un candidat le joue, celle
 *  qui en a plusieurs les ouvre en liste, les siens seuls. */
function offresDuChamp(offres: readonly OffreDeLaBarre[]): Map<string, OffreDeLaBarre[]> {
  const parEntite = new Map<string, OffreDeLaBarre[]>();
  const porter = (sur: string, o: OffreDeLaBarre) => parEntite.set(sur, [...parEntite.get(sur) ?? [], o]);
  for (const o of offres) {
    if (!('valeurs' in o)) {
      porter(o.sur!, o);
      continue;
    }
    for (const sur of new Set(o.valeurs.map((b) => b.sur!))) {
      const siens = o.valeurs.filter((b) => b.sur === sur);
      porter(sur, siens.length > 1 ? { ...o, id: `${o.id}/${sur}`, valeurs: siens } : { ...siens[0], libelle: o.libelle, icone: o.icone });
    }
  }
  return parEntite;
}

/** La mesure `libelle` de `courant` sur `max`, sa jauge dessous, à la teinte `teinte`. */
const mesure = (libelle: string, courant: number, max: number, teinte: 'cire' | 'or' = 'cire') =>
  regle({ libelle: esc(libelle), valeur: `${courant} / ${max}`, variante: 'mesure', format: 'nombre', dessous: jauge(courant / max, { teinte, taille: 'forte' }) });

/** Le corps d'un aperçu du tour (une cible, un sort), chaque part à sa place fixe : la ligne de jauge, vide sans elle,
 *  l'en-tête, la table, le pied. */
const corpsDuTour = ({ pv = '', titre, lignes, pied }: { pv?: string; titre: string; lignes: string; pied: string }) =>
  `<div class="pv">${pv}</div><div class="entete rubrique">${titre}</div>${tableDApercu(lignes)}<div class="pied">${glose({ texte: pied })}</div>`;

/** L'aperçu ouvert de ce que le curseur survole, qui suit ce qu'il désigne : `vers`, le bord dont la pointe le montre. */
const apercuDuTour = (a: Parameters<typeof apercu>[0], vers: 'gauche' | 'droite' | 'bas') => apercu(a, { vers, attrs: 'data-piece="apercu" data-mobile data-ancre="survol"' });

/** Une valeur qui se lit en nombre (signé ou non), alignée comme telle. */
const enNombre = (valeur: string) => (/^[+−-]?\d+$/.test(valeur) ? 'nombre' : 'texte');

/** La page `p` d'un Sort en aperçu : son nom, `nature`, son coût en tête (`fait/0`), ses autres faits en table, la
 *  consigne de son armement au pied. */
function apercuDuSort(p: Entite, nature: string, vers: 'droite' | 'bas'): string {
  const faits = p.elements.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('fait/'));
  const [cout, ...autres] = faits;
  return apercuDuTour({ nom: esc(p.nom), nature, corps: corpsDuTour({
    titre: `${MOTS.sort}${separateur()}${MOTS.coute(esc(cout?.valeur ?? ''))}`,
    lignes: autres.map((f) => regle({ libelle: esc(f.libelle), valeur: esc(f.valeur ?? ''), variante: 'tabulaire', format: enNombre(f.valeur ?? '') })).join(''),
    pied: MOTS.armerLeSort,
  }) }, vers);
}

/** L'aperçu de la cible survolée (`combat.apercu`) : son nom, ses Blessures en jauge, l'arme et le jet d'attaque qu'il
 *  prépare (son seuil, chacun de ses modificateurs), chaque autre fait en ligne, ce qu'il coûte à la foi de l'attaquant, sa note au pied. */
function apercuDeLaCible(p: Entite): string {
  const pv = p.elements.find((e) => e.type === 'jauge');
  const arme = p.elements.find((e) => e.type === 'ligne' && e.id === 'arme');
  const note = p.elements.find((e) => e.type === 'ligne' && e.id === 'note');
  const infraction = p.elements.find((e) => e.type === 'ligne' && e.id === 'infraction');
  const lignes = p.elements.map((e) => {
    if (e.type === 'jet') {
      return regle({ libelle: esc(e.libelle), valeur: esc(e.cible ?? ''), variante: 'tabulaire', etat: 'seuil' })
        + e.modificateurs.map((m) => regle({ libelle: esc(m.libelle), valeur: esc(m.valeur ?? ''), variante: 'tabulaire', format: enNombre(m.valeur ?? '') })).join('');
    }
    return e.type === 'puce' ? regle({ libelle: esc(e.libelle), valeur: esc(e.valeur ?? ''), variante: 'tabulaire', format: enNombre(e.valeur ?? '') }) : '';
  }).join('') + (infraction?.type === 'ligne' ? glose({ texte: esc(infraction.texte), variante: 'avertissement' }) : '');
  return `<div id="apercu-cible">${apercuDuTour({ nom: esc(p.nom), nature: MOTS.cible, corps: corpsDuTour({
    pv: pv?.type === 'jauge' ? `${jauge(pv.courant / pv.max, { taille: 'forte' })}<b>${pv.courant} / ${pv.max}</b>` : '',
    titre: `${MOTS.attaque}${arme?.type === 'ligne' ? `${separateur()}${esc(arme.texte)}` : ''}`, lignes, pied: note?.type === 'ligne' ? `${esc(note.texte)}. ${MOTS.confirmer}` : '',
  }) }, 'gauche')}</div>`;
}

/** Les valeurs de l'actif à gauche de la barre : ses Blessures (sous son portrait dans l'ordre du tour quand ses
 *  emplacements rapides sont en vue), son Mouvement en pas ou la charge de ce qu'il recharge, son Action, son Avantage,
 *  sa Détermination, ses États, chacun joué par l'offre qui s'y ancre (`surLesEtats`, place `etat`), au-delà d'un seul
 *  en sceaux près des emplacements rapides, où les losanges de ses pas ne se posent qu'au large (`.au-large`) ; l'adversaire qui joue, ses seules Blessures. */
function valeursDeLActif(actif: Entite, rapides: boolean, adverse: boolean, d: DessinsDeLHote, pressee: string | undefined, surLesEtats: ReadonlyMap<string, Bouton>): string {
  const pv = actif.elements.find((e) => e.type === 'jauge');
  const blessures = pv?.type === 'jauge' ? mesure(pv.libelle, pv.courant, pv.max) : '';
  if (adverse) return blessures;
  const pas = actif.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'mouvement');
  const jetons = pas?.elements.filter((e) => e.type === 'puce') ?? [];
  const pleins = jetons.filter((e) => e.ton === 'reussite').length;
  const reste = pas?.elements.find((e) => e.type === 'ligne' && e.id === 'reste') as Ligne | undefined;
  const rang = jetons.length ? rangDePas({ pleins, total: jetons.length }) : '';
  const charge = actif.charge;
  const mouvement = (dessous: boolean) => (charge ? mesure(charge.libelle, charge.courant, charge.max, 'or')
    : regle({ libelle: esc(pas?.nom ?? ''), valeur: jetons.length ? MOTS.cases(pleins, jetons.length) : esc(reste ? `${reste.texte}` : ''), variante: 'mesure', format: 'nombre', ...(dessous ? { dessous: rang } : {}) }));
  const puce = (id: string) => actif.elements.find((e): e is Puce => e.type === 'puce' && e.id === id);
  const action = puce('action'), avantage = puce('avantage');
  const jetonDeLAction = action ? `<div class="jeton"${action.ton === 'reussite' ? '' : ' data-jouee'}>${sceau(d.icone(DESSINS_DU_CHROME.action))}<div class="v"><span class="rubrique">${esc(action.libelle)}</span> <em>${esc(action.valeur ?? '')}</em></div></div>` : '';
  const jetonDeLAvantage = avantage ? `<div class="jeton avantage"${apercuDe(avantage.apercu)}${avantage.valeur === '0' ? ' data-vide' : ''}><div class="chiffre">${esc(avantage.valeur ?? '')}</div><div class="v"><span class="rubrique">${esc(avantage.libelle)}</span></div></div>` : '';
  const resolve = actif.reserves?.filter((p) => p.id === 'reserve/resolve') ?? [];
  const determination = resolve.length ? reserves(jetonsDesReserves(resolve, d)) : '';
  const puces = actif.elements.filter((e): e is Puce => e.type === 'puce' && e.id.startsWith('etat/'));
  const portes = puces.map((p) => {
    const offre = surLesEtats.get(p.id);
    return etatDeLActif(p, puces.length === 1 || !rapides, d, pressee, offre && gesteDuBouton(offre));
  }).join('');
  const etats = `<div class="portes"><span class="rubrique">${MOTS.etats}</span>${portes || `<em>${MOTS.aucun}</em>`}</div>`;
  if (rapides) return `<div class="tiers">${jetonDeLAction}${jetonDeLAvantage}${determination}</div><div class="tiers">${mouvement(false)}${charge ? '' : `<div class="au-large">${rang}</div>`}${etats}</div>`;
  return `${blessures}\n      ${mouvement(true)}\n      ${jetonDeLAction}\n      ${jetonDeLAvantage}\n      <div class="tiers">${determination}\n      ${etats}</div>`;
}

/** Les `noms` côte à côte, chacun sans les premiers mots qu'un autre porte aussi, son dernier mot gardé :
 *  « Bénédiction de Courage » près de « Bénédiction de Vigueur » se lit « Courage ». */
const sansDebutCommun = (noms: readonly string[]) => noms.map((nom, i) => {
  const mots = nom.split(' ');
  const communs = noms.filter((_, k) => k !== i).map((autre) => {
    const siens = autre.split(' ');
    const ecart = mots.findIndex((m, n) => m !== siens[n]);
    return ecart < 0 ? 0 : ecart;
  });
  return mots.slice(Math.max(0, ...communs)).join(' ');
});

/** Deux noms voisins se touchent au-delà de ces lettres à eux deux (pas de 51 px, 6,5 px par lettre) : ils se coupent
 *  alors à leur case ; sinon le plus long déborde sur la place que l'autre laisse. */
const LETTRES_DE_DEUX_VOISINS = 15;
const serre = (noms: readonly string[], k: number) =>
  [k - 1, k + 1].some((v) => noms[v] !== undefined && noms[v].length + noms[k].length > LETTRES_DE_DEUX_VOISINS);

/** Des cases d'emplacements rapides, rang par rang : la plaque du rang (`plaqueDe`) et, dessous, son nom sans ce qu'il répète
 *  d'un autre (`sansDebutCommun`), vide pour une libre ; `attrs` : ceux de la case. */
const casesRapides = (libelles: readonly string[], plaqueDe: (k: number) => string, attrs: (k: number) => string = () => '') => {
  const noms = sansDebutCommun(libelles);
  return noms.map((nom, k) => `<div class="case-r${serre(noms, k) ? ' serre' : ''}"${attrs(k)}>${plaqueDe(k)}<span class="rubrique">${esc(nom)}</span></div>`).join('');
};

/** Les emplacements rapides, toujours en vue à gauche de la barre : la touche, le dessin de ce qui l'occupe,
 *  son nom dessous, rien pour une case libre, sans ce qu'il répète d'un autre (`sansDebutCommun`) ; l'armé pressé, le refusé fermé, son refus en bulle.
 *  La libre se presse pour se garnir, toutes au clic droit et à l'appui long (`data-menu`) ; celle qu'on garnit (`garnie`) en
 *  lumière, sans bulle. */
function rapidesDuTour(cases: readonly (Bouton | Ligne)[], garnie: string | undefined, d: DessinsDeLHote): string {
  return `<div id="rapides">${casesRapides(cases.map((e) => (e.type === 'bouton' ? e.libelle : '')), (k) => {
    const e = cases[k];
    const survol = e.id === garnie;
    return e.type === 'bouton'
      ? plaque('', gesteDuBouton(e), { icone: e.icone ? d.icone(e.icone) : undefined, numero: String(k + 1), armee: e.presse, fermee: e.refus !== null, survol, titre: survol ? '' : esc([e.refus ?? e.detail, MOTS.changer].filter(Boolean).join('\n')) })
      : plaque('', `${designe('ligne', e.id)} data-a="garnir" aria-label="${MOTS.libre(k + 1)}"`, { numero: String(k + 1), vide: true, survol, titre: survol ? '' : MOTS.garnir });
  }, (k) => ` data-menu="${esc(cases[k].id)}"`)}</div>`;
}

/** Les emplacements rapides d'un héros à sa fiche (`fiche.rapides`), les cases de la barre du tour (`rapidesDuTour`) :
 *  chacune se presse pour s'ouvrir au volet, l'ouverte en lumière ; la libre est celle sans dessin. */
export const rapidesDeLaFiche = (cases: readonly Bouton[], d: DessinsDeLHote): string =>
  casesRapides(cases.map((e) => (e.icone ? e.libelle : '')), (k) => {
    const e = cases[k];
    return plaque('', `${gesteDuBouton(e)} aria-pressed="${e.presse}" aria-label="${e.icone ? esc(e.libelle) : MOTS.libre(k + 1)}"`, {
      icone: e.icone ? d.icone(e.icone) : undefined, numero: String(k + 1), vide: !e.icone, survol: e.presse, titre: e.presse || e.apercu ? '' : esc(e.detail ?? MOTS.garnir),
    });
  });

/** Ce qu'on range dans un emplacement rapide (`g`, `garnitureDuRapide` de l'hôte), ouvert au-dessus de lui : ses lignes, ses
 *  gestes et ses groupes, qui défilent sous son nom et la croix qui le referme ; ce qui ne se joue pas à cet instant,
 *  éteint, se presse quand même. MyEdO/game#7778 */
const garnitureDuTour = (g: Entite, d: DessinsDeLHote): string => {
  const poser = (b: Bouton) => plaque(esc(b.libelle), gesteDuBouton({ ...b, refus: null }), { armee: b.presse, gauche: true, icone: b.icone ? d.icone(b.icone) : undefined, vide: b.refus !== null, titre: esc([b.refus, b.detail].filter(Boolean).join('\n')) });
  return cadre(`${rubrique({ texte: esc(g.nom), fin: rond(d.icone('interface/fermer'), 'Fermer', `data-a="garnir" data-id="${esc(g.id)}"`, 'petit') })}${defile(g.elements.map((e) => (e.type === 'bouton' ? poser(e)
    : e.type === 'choix' || e.type === 'liste' ? `${rubrique({ texte: esc(e.libelle) })}${e.valeurs.map(poser).join('')}`
      : e.type === 'ligne' ? glose({ texte: esc(e.texte) }) : '')).join(''), { liste: true })}`, { classe: 'garniture', attrs: 'id="liste" data-piece="liste" data-mobile data-ancre="ancre"' });
};

/** Le tour de l'actif (`combat`, MyEdO/game#7160) sur son chrome (`chromeDuCombat`) : la barre de l'actif (ses
 *  valeurs, ses emplacements rapides, ses offres rangées par place sous l'onglet ouvert, les outils du tour), son
 *  portrait et son nom ; la liste qu'une offre par candidat ouvre, l'aperçu de ce que le curseur survole (`survol` : un
 *  emplacement rapide, un candidat de la liste) ou de la cible visée, les pastilles du champ (`offresDuChamp`), réunies sur l'entité qui les porte. L'onglet
 *  ouvert, ou la `garniture` d'un emplacement rapide (`garnitureDuTour`) : celui du contrôle pressé (`pressee`), l'onglet que `pressee` nomme (`onglet/<place>`), sinon le premier qui
 *  a des offres ; `enScene` : sans onglet, les offres de l'action nommées et les autres en petit, celles du champ comprises, sur une même rangée. L'adversaire qui joue n'offre que la fin du tour : sa barre ne montre que ses Blessures. */
export function tourDeCombat(z: Partial<ZonesDeLEcran & ZonesDeLaSuite>, d: DessinsDeLHote, { pressee, survol, garniture, enScene }: { pressee?: string; survol?: string; garniture?: Entite; enScene?: boolean } = {}): string {
  const actif = z['combat.actif']?.[0];
  const fin = finDesOffres(z);
  const offres: OffreDeLaBarre[] = (z['combat.offres'] ?? []).flatMap((c): OffreDeLaBarre[] => (c.place ? [c] : c.valeurs.filter((b) => b !== fin)));
  const adverse = !offres.length;
  const cases = z['combat.rapides'] ?? [];
  const tenue = pressee === undefined ? undefined : offres.find((o) => o.id === pressee || ('valeurs' in o && o.valeurs.some((b) => b.id === pressee)));
  const ouverte = ONGLETS.find((p) => p === tenue?.place) ?? ONGLETS.find((p) => `onglet/${p}` === pressee) ?? ONGLETS.find((p) => offres.some((o) => o.place === p));
  const aLaPlaceDe = (p: string) => offres.filter((o) => o.place === p);
  const armee = (o: OffreDeLaBarre) => ('valeurs' in o ? o.valeurs.some((b) => b.presse) : o.presse);
  const attrs = (o: OffreDeLaBarre) => ('valeurs' in o ? designe(o.type, o.id) : gesteDuBouton(o));
  // La rangée de l'onglet ouvert : chaque offre à sa place, ce que la rangée ne tient pas défile dans elle (`defile`).
  const rangee = PLACES['socle/gestes'];
  const enRangee = (nom: 'plaque' | 'geste', contenus: string[]) => {
    const html = auxPlaces('socle', Object.fromEntries(contenus.map((c, k) => [`${nom}-${k + 1}`, c])), 'tourDeCombat', rangee);
    const deborde = contenus.some((_, k) => PLACES[`socle/${nom}-${k + 1}`][1] + PLACES[`socle/${nom}-${k + 1}`][3] > rangee[1] + rangee[3]);
    return deborde ? defile(html) : html;
  };
  const plaques = (p: string) => enRangee('plaque', aLaPlaceDe(p).map((o) => plaque(esc(o.libelle), `${attrs(o)} aria-pressed="${armee(o)}"`, { icone: o.icone ? d.icone(o.icone) : undefined, armee: armee(o), fermee: o.refus !== null, titre: esc(o.refus ?? ''), taille: o.libelle.length > SIGNES_D_UNE_LIGNE ? 'geste' : 'moyenne' })));
  const gestes = (p: string) => enRangee('geste', aLaPlaceDe(p).map((o) => outil(d.icone(o.icone ?? ''), esc(o.libelle), attrs(o), { ouvert: o.id === pressee, ferme: o.refus !== null })));
  const dOffice = (o: OffreDeLaBarre, petite: boolean) => plaque(petite ? '' : esc(o.libelle), `${attrs(o)} aria-label="${esc(o.libelle)}" aria-pressed="${armee(o) || o.id === pressee}"`, {
    icone: d.icone(o.icone ?? ''), armee: armee(o) || o.id === pressee, fermee: o.refus !== null, titre: esc([petite && !('apercu' in o && o.apercu) ? o.libelle : '', o.refus ?? ''].filter(Boolean).join('\n')),
  });
  const surUneRangee = () => `${aLaPlaceDe('action').map((o) => dOffice(o, false)).join('')}<div class="petits">${[...aLaPlaceDe('champ'), ...aLaPlaceDe('situation'), ...aLaPlaceDe('gestes')].map((o) => dOffice(o, true)).join('')}</div>`;
  const famille = enScene ? surUneRangee() : ouverte === undefined ? '' : ouverte === 'gestes' ? gestes(ouverte) : plaques(ouverte);
  const presents = ONGLETS.filter((p) => aLaPlaceDe(p).length);
  const onglets = enScene || ouverte === undefined ? '' : ongletsDuKit(presents.map((p) => [p, MOTS.onglets[p]]), ouverte, { place: (id) => aLaPlace('socle', `onglet-${ONGLETS.indexOf(id as (typeof ONGLETS)[number]) + 1}`, 'tourDeCombat') });
  const surLesEtats = new Map(aLaPlaceDe('etat').flatMap((o) => ('valeurs' in o ? o.valeurs : [o]).map((b) => [`etat/${b.sur}`, b] as const)));
  const outils = aLaPlaceDe('outils').map((o) => rond(d.icone(o.icone ?? ''), esc(o.libelle), attrs(o), 'petit', { ferme: o.refus !== null })).join('');
  const visage = actif?.elements.find((e) => e.type === 'portrait');
  const barre = actif ? [
    cadre(`<div id="etat" class="${cases.length ? 'avec-rapides' : ''}">${valeursDeLActif(actif, cases.length > 0, adverse, d, pressee, surLesEtats)}</div>${cases.length ? rapidesDuTour(cases, garniture?.id, d) : ''}<div id="gestes" class="${ouverte ?? ''}" ${aLaPlace('socle', 'gestes', 'tourDeCombat')}>${famille}</div>`, {
      classe: `${adverse ? 'adverse' : ''}${aLaPlaceDe('situation').length ? ' etendu' : ''}`, tete: `${onglets}<div id="tour-outils">${outils}</div>${clouer()}`, attrs: `id="barre" data-piece="socle" ${place(CADRES.socle)}`,
    }),
    `<div id="actif-portrait" data-mobile data-ancre="ancre">${visage?.type === 'portrait' ? d.portrait(visage.combattant, 'maitre') : ''}</div>`,
    `<div id="actif-nom" data-mobile data-ancre="ancre" style="--lettres:${actif.nom.length}">${nom({ texte: esc(actif.nom), cle: "nom de l'actif" })}<div class="a rubrique" data-bulle="${(actif.arme ?? []).map((p) => esc(p.valeur ?? '')).join(', ')}">${(actif.arme ?? []).map((p) => esc(p.valeur ?? '')).join(separateur())}</div></div>`,
  ].join('') : '';
  const pastilles = enScene ? new Map<string, OffreDeLaBarre[]>() : offresDuChamp(aLaPlaceDe('champ'));
  const liste = [...offres, ...[...pastilles.values()].flat()].find((o): o is Choix => 'valeurs' in o && o.id === pressee);
  const candidat = liste?.valeurs.find((b) => b.id === survol);
  const rapide = cases.findIndex((e) => e.id === survol);
  const survole = cases[rapide];
  const sort = survole?.type === 'bouton' && survole.page ? `<div id="apercu-sort" class="rapide">${apercuDuSort(survole.page, MOTS.touche(rapide + 1), 'bas')}</div>`
    : candidat?.page ? `<div id="apercu-sort" class="liste">${apercuDuSort(candidat.page, MOTS.sort, 'droite')}</div>` : '';
  const cible = z['combat.apercu']?.[0]?.page;
  return [
    chromeDuCombat(z, d, { pressee, cede: cible !== undefined }),
    barre,
    liste ? cadre(`${rubrique({ texte: esc(liste.page?.nom ?? liste.libelle) })}${liste.valeurs.map((b) => {
      const stock = b.page?.elements.find((e) => e.type === 'puce' && e.id === 'nombre');
      return plaque(esc(b.libelle), gesteDuBouton(b), { armee: b.presse, gauche: true, ...(stock?.type === 'puce' ? { prix: esc(stock.libelle) } : {}) });
    }).join('')}`, { attrs: 'id="liste" data-piece="liste" data-mobile data-ancre="ancre"' }) : '',
    garniture ? garnitureDuTour(garniture, d) : '',
    sort,
    cible ? apercuDeLaCible(cible) : '',
    ...[...pastilles].map(([sur, siennes]) => `<div class="pastilles-entite" data-piece="pastille ${siennes.map((o) => esc(o.libelle)).join(' ')}" data-mobile data-ancre="scene" data-sur="${esc(sur)}">${siennes.map((o) =>
      `<div class="pastille-entite">${rond(d.icone(o.icone ?? ''), esc(o.libelle), attrs(o), 'petit', { ferme: o.refus !== null, arme: armee(o) || o.id === pressee, ...(o.refus === null ? {} : { bulle: esc(o.refus) }) })}<span class="rubrique ombre">${esc(o.libelle)}</span></div>`).join('')}</div>`),
  ].join('');
}

/** Un réglage d'un jet du flux `flux`, par l'id de son geste (`jetRegler@<flux>#<réglage>`). */
const REGLAGE = (flux: 'attaque' | 'cascade' | 'cascadeEnBande' | 'defense' | 'incantation') => (reglage: string) => `jetRegler@${flux}#${reglage}`;
/** Les ids des réglages `reglages` d'une attaque ou d'une incantation, qu'une maquette (`flux`) ou la partie (`cascade`) les pose. */
const reglagesDuJet = (flux: 'attaque' | 'incantation') => (...reglages: string[]) => reglages.flatMap((r) => [REGLAGE(flux)(r), REGLAGE('cascade')(r)]);
const reglagesDAttaque = reglagesDuJet('attaque');
const reglagesDIncantation = reglagesDuJet('incantation');
const REGLAGE_DE_DEFENSE = REGLAGE('defense');

/** Les choix d'une fenêtre, chacun en cartes : l'issue du Destin, la cible d'un cavalier,
 *  qui agit en premier et la visée préemptée au début du round, l'alternative qu'une étape pose, l'usage de la Détermination, la voie du désengagement, du
 *  Contre-sort, le Sort à dissiper, l'effet d'une Incantation Critique. */
const CHOIX_EN_CARTES = [
  'fenetreChoisir@destin#issue', 'fenetreChoisir@cibleDeMonture#cible', 'fenetreChoisir@debutDuRound#promouvoir',
  'fenetreChoisir@debutDuRound#viser', 'fenetreChoisir@determination#usage', 'fenetreChoisir@desengagement#voie', 'fenetreChoisir@contreSort#voie',
  'fenetreChoisir@dissipation#sort', ...reglagesDIncantation('effetCritique'), 'jetRegler@cascade#choix',
];

/** La fenêtre qui interrompt le tour, et les offres du tour pendant la décision ; puis la fenêtre place par place
 *  (`PLACES`, `fenetre/<place>`) : à gauche le héros ou son jet, à droite (`A_DROITE`) l'autre camp ou le jet qui lui
 *  répond, les autres rôles d'un Test d'équipage, les cibles d'un Sort, ce que le Test décide, au centre la consigne ou le Critique, au large la table qu'un jet impose ; le
 *  réglage d'un jet au centre (`reglage`) : son étape et ce qu'il porte (`sous`), la sorte de son Test ou son Sort, la silhouette
 *  de sa localisation (`figure`), ses cartes, ses lignes (`LIGNES_DU_REGLAGE`), le cumul d'un Test étendu et sa phrase,
 *  ses modificateurs compris ; ou la Surincantation d'un Sort tombé (`pas`, `axes`) ; ou, sans réglage, le verdict d'un
 *  jet tombé (`issue`) : ce qu'il porte et le dé que la relance a ignoré (`relance`), ses conséquences, son DR net, son
 *  cumul ; chacun par son id. */
export const FENETRE_DE_COMBAT = {
  titre: { zone: 'fenetre.titre', icone: '' },
  cadres: [
    { role: 'fenetre', ruban: '', zones: ['fenetre.etape', 'fenetre.corps', 'fenetre.reglages', 'fenetre.gestes', 'combat.actif'] },
    { role: 'socle', ruban: '', zones: ['combat.apercu', 'combat.offres', 'combat.rapides'] },
    {
      role: 'fenetre', ruban: '', places: {
        gauche: { zone: 'fenetre.corps', ids: ['heros/', 'jet', 'defense/jet', 'annonce'], rang: 0 },
        droite: { zone: 'fenetre.corps', ids: ['autre/', 'defense', 'attaque'], rang: 0 },
        centre: { zone: 'fenetre.corps', ids: ['consigne', 'consigne/', 'critique'] },
        large: { zone: 'fenetre.corps', ids: ['table', 'tirage', 'bande'] },
        etape: { zone: 'fenetre.etape', ids: ['etape'] },
        sous: { zone: 'fenetre.corps', ids: ['fait', 'sujet', 'arme', 'degats', 'cible', 'nature', 'ni'] },
        sort: { zone: 'fenetre.corps', ids: ['sort'] },
        consigneDuSort: { zone: 'fenetre.corps', ids: ['cibles'] },
        pas: { zone: 'fenetre.corps', ids: ['surincantation'] },
        axes: { zone: 'fenetre.reglages', ids: reglagesDIncantation('surincantationCibles', 'surincantationPortee', 'surincantationZone', 'surincantationDuree', 'surincantationDegats', 'surincantationOption') },
        ciblesDuSort: { zone: 'fenetre.corps', ids: ['cible/'] },
        sorte: { zone: 'fenetre.corps', ids: ['sorte'] },
        figure: { zone: 'fenetre.reglages', ids: reglagesDAttaque('localisation', 'localisationDuCritique', 'localisationAuPalier') },
        termes: { zone: 'fenetre.corps', ids: ['terme/'] },
        cartes: { zone: 'fenetre.reglages', ids: [REGLAGE_DE_DEFENSE('reaction'), REGLAGE('cascade')('reaction')] },
        cartesAuSurvol: { zone: 'fenetre.reglages', ids: [REGLAGE('cascade')('chanson')] },
        equipage: { zone: 'fenetre.reglages', ids: [REGLAGE('cascade')('virage'), REGLAGE('cascade')('distance'), REGLAGE('cascade')('munition')] },
        reglages: { zone: 'fenetre.reglages', ids: [...reglagesDAttaque('arme', 'atoutOptionnel'), REGLAGE('cascade')('voie'), `${REGLAGE('cascadeEnBande')('voie')}/`, REGLAGE('cascade')('effort')] },
        testeurs: { zone: 'fenetre.reglages', ids: [REGLAGE('cascade')('participants')] },
        parade: { zone: 'fenetre.reglages', ids: [REGLAGE_DE_DEFENSE('armeDeParade'), REGLAGE('cascade')('armeDeParade')] },
        reponse: { zone: 'fenetre.reglages', ids: [REGLAGE_DE_DEFENSE('porteBouclier'), REGLAGE('cascade')('porteBouclier'), REGLAGE_DE_DEFENSE('riposte'), REGLAGE('cascade')('riposte')] },
        sociale: { zone: 'fenetre.corps', ids: ['sociale'] },
        cumul: { zone: 'fenetre.corps', ids: ['cumul'] },
        phrase: { zone: 'fenetre.corps', ids: ['phrase', 'modificateur/'] },
        rangees: { zone: 'fenetre.corps', ids: ['rangees', 'rangee/'] },
        enjeu: { zone: 'fenetre.corps', ids: ['enjeu'] },
        notes: { zone: 'fenetre.corps', ids: ['note', 'sansEquipe', 'sansEffet', 'tirDansLeTas', 'tirImmobile', 'bloque', 'drNet', 'issue', 'attente'] },
        relance: { zone: 'fenetre.corps', ids: ['relance'] },
        consequences: { zone: 'fenetre.corps', ids: ['consequence/'] },
        drNet: { zone: 'fenetre.corps', ids: ['drNet'] },
        verdict: { zone: 'fenetre.corps', ids: ['verdict'] },
        issue: { zone: 'fenetre.corps', ids: ['issue'] },
        choix: { zone: 'fenetre.reglages', ids: CHOIX_EN_CARTES },
        localisation: { zone: 'fenetre.reglages', ids: reglagesDAttaque('localisation', 'localisationDuCritique', 'localisationAuPalier') },
        bascules: { zone: 'fenetre.reglages', ids: reglagesDAttaque('deuxArmes', 'retenirSesCoups', 'feinte', 'imposerLeDe', 'empoigner', 'tourbillon', 'manoeuvre', 'sansLaCorde') },
      },
    },

    CHROME,
  ],
  socle: [],
} as const satisfies Gabarit;

/** Les places de chaque ligne du réglage d'un jet au centre (`reglage`), dans leur ordre ; ses notes ouvrent la première,
 *  ou suivent la sorte du Test quand un choix y tient. */
const LIGNES_DU_REGLAGE = [['reglages', 'equipage'], ['localisation', 'parade'], ['bascules', 'reponse', 'sociale']] as const;
/** Les places à droite de la fenêtre, dans leur ordre. */
const A_DROITE = ['droite', 'rangees', 'ciblesDuSort', 'enjeu'] as const;

/** L'issue d'une rangée, ligne à ligne : en rouge celle qui alerte. */
const issueDeLaRangee = (els: readonly Element[]): string =>
  `<div class="issue">${els.map((e) => (e.type !== 'ligne' ? '' : e.ton === 'alerte' ? `<b>${esc(e.texte)}</b>` : `<span>${esc(e.texte)}</span>`)).join('')}</div>`;

/** Le −/+ de chaque d10 d'un résultat qu'un curseur `c` impose (sa valeur, de 1 à 100, `00` valant 100), la dizaine puis
 *  l'unité, chacun tournant sur ses dix faces. */
function reglagesDuD100(c: Curseur, d: DessinsDeLHote): Reglage[] {
  const [dizaine, unite] = [Math.floor((c.valeur % 100) / 10), c.valeur % 10];
  const jeu = (dz: number, u: number) => joue({ type: c.verbe, args: [...c.arguments, (((dz + 10) % 10) * 10 + ((u + 10) % 10)) || 100] });
  const dessins = { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') };
  return [
    { dessins, attrsMoins: jeu(dizaine - 1, unite), attrsPlus: jeu(dizaine + 1, unite) },
    { dessins, attrsMoins: jeu(dizaine, unite - 1), attrsPlus: jeu(dizaine, unite + 1) },
  ];
}

/** Le testeur d'un jet à seuil (`campDuTesteur`), à gauche ou en miroir à droite (`cote`) : son portrait, son nom, son
 *  poste et son Test, son seuil, ses deux d10, réglables quand sa page porte le curseur du résultat qu'il impose ;
 *  tombé, le sceau de son d100, son verdict et ses DR. */
const testeur = (j: Jet, d: DessinsDeLHote, cote: CoteDuCamp = ''): string => {
  const des = facesDuD100(j.resultat);
  const impose = j.page?.elements.find((e) => e.type === 'curseur');
  return campDuTesteur({
    cote, portrait: j.combattant ? d.portrait(j.combattant, 'grand') : j.qui && !j.porteur ? portraitDuKit(BUSTES.drapier, 'pnj', { taille: 'grand' }) : '', nom: esc(quiJette(j)),
    ligne: eprouve(j).map(esc).join(separateur()), seuil: seuilDuJet(j),
    des: cote ? des.reverse() : des, reglages: impose?.type === 'curseur' ? reglagesDuD100(impose, d) : undefined, total: j.verdict === null ? null : esc(j.resultat ?? ''),
    sens: sensDuJet(j), mot: esc(j.verdict ?? ''), dr: esc(j.dr ?? ''), attrs: designe('jet', j.id, null, j.detail),
  });
};

/** `texte` est déjà parmi `dits`, au dé près qu'ils nomment (« Désertion (4d100) »). */
const redit = (dits: readonly string[], texte: string): boolean => dits.some((x) => x === texte || x.startsWith(`${texte} (`));

/** Le héros qui choisit ou subit sans seuil, dans l'ordre de ses éléments : son portrait ; son nom suivi de ses puces,
 *  ses lignes dessous, ce que son choix coûte (`cout`) en étiquette, chaque jauge en mesure sur son seuil ; puis son jet, ses deux d10, ou le dé qu'il tire (`tirage`), le sceau de chaque puce
 *  qui le suit, vide avant le dé, et les lignes de son issue. Menacé (`alerte`), il se lit en rouge. */
export function heros(e: Entite, d: DessinsDeLHote): string {
  const k = e.elements.findIndex((x) => x.type === 'jet' || x.id === 'tirage');
  const jet = e.elements[k]?.type === 'jet' ? e.elements[k] : undefined;
  const [avant, apres] = k < 0 ? [e.elements, []] : [e.elements.slice(0, k), e.elements.slice(jet ? k + 1 : k)];
  const visage = e.elements.find((x) => x.type === 'portrait');
  const marques = avant.map((x) => (x.type === 'puce' ? ` ${etiquette({ texte: esc(x.libelle) })}` : '')).join('');
  const sous = avant.flatMap((x) => (x.type === 'ligne' && x.id !== 'cout' && !redit([e.nom], x.texte) ? [esc(x.texte)] : [])).join(separateur());
  const cout = avant.map((x) => (x.type === 'ligne' && x.id === 'cout' ? etiquette({ texte: esc(x.texte) }) : '')).join('');
  const mesures = avant.map((x) => (x.type === 'jauge'
    ? `<div class="points">${regle({ libelle: esc(x.libelle), valeur: esc(x.texte), variante: 'mesure', format: 'nombre', dessous: rangDePas({ pleins: x.courant, total: x.max, taille: 'petit', teinte: 'cire' }) })}</div>`
    : '')).join('');
  const rangee = k < 0 ? ''
    : `<div class="des">${jet ? facesDuD100(jet.resultat).map((f) => d10(f)).join('') : ''}${apres.map((x) => (x.type === 'puce' ? sceau(esc(x.valeur ?? ''), 'grand', x.valeur === null ? { etat: 'vide' } : {}) : '')).join('')}${issueDeLaRangee(apres)}</div>`;
  return `<div class="camp${e.ton === 'alerte' ? ' touche lanceur' : ''}">${visage?.type === 'portrait' ? d.portrait(visage.combattant, 'grand') : ''}<div>${nom({ texte: esc(e.nom) + marques })}${sousTitre({ texte: sous })}${cout}${mesures}${rangee}</div></div>`;
}

/** Ce qui ouvre un choix sans dé, à la place du héros : son nom en titre (le round qui débute, le Sort incanté), ses
 *  lignes dessous. */
const annonce = (e: Entite): string =>
  `<div class="annonce">${titreDuPanneau({ texte: esc(e.nom) })}${sousTitre({ texte: e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(separateur()) })}</div>`;

/** L'autre camp, en miroir (`camp`), dans l'ordre de ses éléments : son portrait, son nom, sa première ligne dessous ;
 *  puis la silhouette de la puce dont l'id est une localisation (`LOCALISATIONS`), le sceau de chaque autre puce, les
 *  lignes suivantes en issue, ou sa `replique`, qui défile. Atteint (`alerte`), il se lit touché ; visé, sa vie en jauge et sur son maximum ; `cote`,
 *  à droite, ou à la place de ce qu'un choix vise. */
export function autre(e: Entite, d: DessinsDeLHote, cote: CoteDuCamp = 'droite'): string {
  const visage = e.elements.find((x) => x.type === 'portrait');
  const lignes = e.elements.filter((x) => x.type === 'ligne');
  const vie = e.elements.find((x) => x.type === 'jauge');
  const replique = lignes.find((x) => x.id === 'replique');
  const marques = e.elements.map((x) => {
    if (x.type !== 'puce') return '';
    const partie = LOCALISATIONS.find((p) => p === x.id);
    return partie ? silhouette(50, { [partie]: 'touchee' }) : sceau(esc(x.valeur ?? ''), 'grand');
  }).join('');
  return camp({
    cote, classe: replique ? 'parle' : e.ton === 'alerte' ? 'touche' : vie ? 'visee' : '', portrait: visage?.type === 'portrait' ? d.portrait(visage.combattant, 'grand') : '',
    nom: esc(e.nom), ligne: esc(lignes[0]?.texte ?? ''),
    rangee: replique ? `<p class="defile" data-defile data-texte="réplique">${esc(replique.texte)}</p>` : vie?.type === 'jauge'
      ? `<div class="pv">${jauge(vie.courant / vie.max, { taille: 'forte' })}<b class="rubrique">${vie.courant} / ${vie.max}</b></div>`
      : `<div class="des">${marques}${issueDeLaRangee(lignes.slice(1))}</div>`,
  });
}

/** Le Critique : son nom en titre, ses lignes, son effet, dessous, qui défilent. */
const critique = (e: Entite): string =>
  `<div id="critique">${titreDuPanneau({ texte: esc(e.nom) })}${defile(`<p data-texte="texte du critique">${e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(' ')}</p>`)}</div>`;

/** Un dé nu qui ne vise aucun seuil : le dé, vide avant le jet, ce qu'il lit (`lu`) et ce que l'étape en dit. */
function deSeul(e: Entite): string {
  const de = e.elements.find((x) => x.type === 'puce');
  const dits = e.elements.flatMap((x) => (x.type !== 'ligne' ? [] : [x.id === 'lu' ? nom({ texte: esc(x.texte) }) : glose({ texte: esc(x.texte) })]));
  return `<div class="de-seul">${d10(esc(de?.valeur ?? ''), 'grand')}${dits.length ? `<div class="defile-au-besoin">${dits.join('')}</div>` : ''}</div>`;
}

/** La table qu'un jet impose : son nom en titre ; le jet qui la tire, son dé (vide avant le jet), son libellé et les
 *  lignes qui le suivent, l'une sous l'autre ; sa dernière ligne, le texte, qui défile. */
function table(e: Entite): string {
  const lignes = e.elements.filter((x) => x.type === 'ligne');
  const tirage = e.elements.find((x) => x.type === 'jet');
  const nomme = e.nom && titreDuPanneau({ texte: esc(e.nom) });
  const texte = defile(`<p data-texte="texte de la table">${esc(lignes[lignes.length - 1].texte)}</p>`);
  if (tirage?.type !== 'jet') return `<div id="critique">${nomme}${texte}</div>`;
  const dit = [tirage.libelle, ...lignes.slice(0, -1).map((l) => l.texte)].filter(Boolean).map(esc).join('<br>');
  return `<div id="critique"><div class="tete-c">${nomme}<div class="tirage">${d10(esc(tirage.resultat ?? ''))}<span class="rubrique">${dit}</span></div></div>${texte}</div>`;
}

/** Le choix d'une localisation (`LOCALISATIONS`) : sa partie et le jeu de chaque valeur, celle du hasard (sans partie) à
 *  part, la choisie ; `null` pour une autre anatomie, que ses libellés disent. */
function choixDeLocalisation(c: Choix) {
  const positions = c.valeurs.map(({ jeu }) => ('args' in jeu ? jeu.args[2] : undefined));
  const estPartie = (p: unknown): p is Localisation => typeof p === 'string' && (LOCALISATIONS as readonly string[]).includes(p);
  if (!LOCALISATIONS.every((p) => positions.includes(p)) || positions.some((p) => p !== null && !estPartie(p))) return null;
  const parties = c.valeurs.flatMap((b, i) => { const p = positions[i]; return estPartie(p) ? [[p, b] as const] : []; });
  return { parties, hasard: c.valeurs.find((_, i) => positions[i] === null), choisie: c.valeurs.find((b) => b.presse) };
}

/** La silhouette d'une localisation à choisir, haute de 86 : sa partie choisie, chaque partie un bouton du noyau, y
 *  compris au clavier (`brancherLesElements`) ; une autre anatomie, ses valeurs comme ailleurs. */
function figure(c: Choix, d: DessinsDeLHote): string {
  const l = choixDeLocalisation(c);
  if (!l) return dessinerLesElements([c], d);
  const etats: Partial<Record<Localisation, string>> = {};
  const attrs: Partial<Record<Localisation, string>> = {};
  for (const [p, b] of l.parties) {
    if (b.presse) etats[p] = 'choisie';
    attrs[p] = `${gesteDuBouton(b)}${b.refus === null ? ' tabindex="0"' : ''} role="button" data-partie="${p}" aria-label="${esc(b.libelle)}" aria-pressed="${b.presse}" data-bulle="${esc(b.refus ?? b.detail ?? b.libelle)}"`;
  }
  return silhouette(86, etats, attrs);
}

/** La ligne d'une localisation : son libellé, la partie choisie en grand et ce qu'elle coûte (`detail`), le rond du
 *  hasard s'il est offert, armé quand il est choisi. */
function ligneDeLocalisation(c: Choix, d: DessinsDeLHote): string {
  const l = choixDeLocalisation(c);
  if (!l) return '';
  const choisie = l.choisie !== l.hasard ? l.choisie : undefined;
  const partie = choisie ? `${nom({ texte: esc(choisie.libelle), taille: 'grand' })}${choisie.detail ? etiquette({ texte: esc(choisie.detail) }) : ''}` : '';
  const hasard = l.hasard ? rond(d.icone('navigation/des'), esc(l.hasard.libelle), gesteDuBouton(l.hasard), 'menu', { arme: l.hasard.presse }) : '';
  return regle({ libelle: esc(c.libelle), valeur: `${partie}${hasard}` });
}

/** Un choix court en options côte à côte sous son libellé (empilées : en dessous), la valeur pressée armée. */
const optionsDuChoix = (variante?: 'empilee') => (c: Choix): string => regle({
  libelle: esc(c.libelle), variante,
  valeur: options(c.valeurs.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { taille: 'petite', armee: b.presse, fermee: b.refus !== null, titre: esc(b.refus ?? b.detail ?? b.libelle) }))),
});

/** Le héros que la valeur `b` met au Test ou en retire : son portrait (à sa `page`, son nom sinon), son nom et la raison
 *  qui le ferme au survol. */
function heroDuTest(b: Bouton, d: DessinsDeLHote): Testeur {
  const visage = b.page?.elements.find((e) => e.type === 'portrait');
  return {
    portrait: visage?.type === 'portrait' ? d.portrait(visage.combattant, 'menu', b.presse) : esc(b.libelle), choisi: b.presse,
    attrs: `${b.refus === null ? `${gesteDuBouton(b)} role="button" tabindex="0" aria-pressed="${b.presse}" ` : ''}aria-label="${esc(b.libelle)}" data-bulle="${[b.libelle, b.refus].flatMap((x) => (x ? [esc(x)] : [])).join(' · ')}"`,
  };
}

/** Une bascule d'un choix à deux valeurs, allumée quand la valeur pressée l'allume (`true`) ; un clic joue l'autre. */
function basculeDuChoix(c: Choix): string {
  const pressee = c.valeurs.find((b) => b.presse);
  const allumee = pressee !== undefined && 'args' in pressee.jeu && pressee.jeu.args[pressee.jeu.args.length - 1] === true;
  const autre = c.valeurs.find((b) => b !== pressee);
  return bascule(esc(c.libelle), allumee, autre && autre.refus === null ? `${gesteDuBouton(autre)} role="button" aria-pressed="${allumee}"` : '');
}

/** Une valeur d'un choix en carte courte, armée quand elle est retenue : son nom, son détail écrit dessous quand il
 *  décide du choix (un seuil), au survol sinon. */
const carteDuChoix = (detail: 'sous' | 'titre') => (b: Bouton): string =>
  carte({ nom: esc(b.libelle), sous: '', [detail]: esc(b.detail ?? ''), attrs: gesteDuBouton(b), courte: true, armee: b.presse, fermee: b.refus !== null });

/** Un jet parmi d'autres, en ligne de liste : son portrait, qui jette, son poste et son Test (que rien ne porte, son Test seul), son
 *  seuil, son résultat. */
const jetEnLigne = (e: Jet, d: DessinsDeLHote): string => ligneDeListe({
  marque: e.combattant ? d.portrait(e.combattant, 'menu') : '', nom: nom({ texte: esc(quiJette(e) || e.libelle), taille: 'petit' }), apercu: e.apercu,
  precision: eprouve(e).filter((t) => quiJette(e) || t !== e.libelle).map(esc).join(separateur()),
  fin: `${e.cible === null ? '' : `<span class="seuil">${esc(e.cible)}</span>`}${e.resultat === null ? '' : e.cible === null ? d10(esc(e.resultat)) : sceau(esc(e.resultat), 'menu', { etat: e.ton === 'reussite' ? 'reussite' : '' })}`,
});

/** Le nom de ce qu'une case joue, ce qui suit ses deux-points à part (`suite`). */
const nomEtSuite = (dit: string): string => dit.replace(/ : .*/, (suite) => `<span class="suite">${suite}</span>`);

/** Une bande de Tests au large : son nom et ce qui la joue (`sous`), une case par lanceur (une entité : son jet, sa fiche au
 *  clic), celui qui joue (`alerte`) en lumière : son portrait ou, sans visage, son nom, son seuil, ses DR ou ce qu'il attend, ce que joue son Test (`objet`, sinon son poste et lui) quand la bande en mêle plusieurs ; qui, son poste, son
 *  Test et son dé au survol. Sous elles, les choix qui s'y font, ce que ses lignes disent et ce que décide chaque issue (`enjeu/<k>`). */
const bande = (e: Entite, d: DessinsDeLHote): string => {
  const sous = e.elements.find((x) => x.type === 'ligne' && x.id === 'sous');
  const jetDe = (l: Element) => (l.type === 'entite' ? l.elements.find((x) => x.type === 'jet') : undefined);
  const teste = (j: Jet) => (j.objet ? [j.objet] : eprouve(j)).map(esc).join(separateur());
  const divers = new Set(e.elements.flatMap((l) => { const j = jetDe(l); return j ? [teste(j)] : []; })).size > 1;
  const cases = e.elements.flatMap((l) => {
    const j = jetDe(l);
    if (l.type !== 'entite' || !j) return [];
    const fiche = l.elements.find((x): x is Bouton => x.type === 'bouton' && 'fiche' in x.jeu);
    const courant = l.ton === 'alerte', balise = fiche ? 'button' : 'div';
    const attend = j.dr ?? (j.resultat === null ? (courant ? MOTS.aLancer : MOTS.aVenir) : j.verdict ?? j.resultat);
    const visage = j.combattant ? d.portrait(j.combattant, 'menu') : l.nom && !j.porteur ? portraitDuKit(BUSTES.drapier, 'pnj', { taille: 'menu' }) : '';
    const seuil = `<b class="gothique">${esc(j.cible ?? '')}</b>`;
    const dits = [l.nom, j.objet, [eprouve(j).join(' · '), j.cible].filter(Boolean).join(' '), j.resultat && `dé ${j.resultat}`, j.verdict].flatMap((x) => (x ? [esc(x)] : [])).join(' · ');
    return [`<${balise}${fiche ? ` type="button" ${gesteDuBouton(fiche)}` : ''} class="lanceur${courant ? ' courant' : ''}" data-ton="${j.ton}" data-bulle="${dits}">${visage}<span>${j.combattant && !divers ? `${seuil}<i>${esc(attend)}</i>` : `<span>${seuil} <i>${esc(attend)}</i></span><i>${nomEtSuite(j.combattant ? teste(j) : esc([l.nom, ...(j.porteur || !l.nom ? eprouve(j) : [])].filter(Boolean).join(' · ')))}</i>`}</span></${balise}>`];
  });
  const lignes = e.elements.map((x) => (x.type === 'ligne' && x !== sous ? regle({ libelle: esc(x.texte), valeur: '', variante: 'tabulaire' })
    : x.type === 'puce' ? regle({ libelle: esc(x.libelle), valeur: esc(x.valeur ?? ''), variante: 'tabulaire' }) : ''));
  return `<div id="verdict" class="tests"><div class="tete">${titreDuPanneau({ texte: esc(e.nom) })}${sous?.type === 'ligne' ? sousTitre({ texte: esc(sous.texte) }) : ''}</div>${defile(`<div class="lanceurs${divers ? ' divers' : ''}">${cases.join('')}</div>${e.elements.map((x) => (x.type === 'choix' ? optionsDuChoix()(x) : '')).join('')}<table>${lignes.join('')}</table>`)}</div>`;
};

/** Les autres rôles d'un Test d'équipage, chacun lancé à son tour : la règle qui les additionne en rubrique, puis
 *  chaque jet en ligne de liste. */
const rangees = (els: readonly Element[], d: DessinsDeLHote): string => `<div class="rangees">${els.map((e) => (
  e.type === 'ligne' ? rubrique({ texte: esc(e.texte) }) : e.type === 'jet' ? jetEnLigne(e, d) : dessinerLesElements([e], d))).join('')}</div>`;

/** Un axe de la Surincantation : son nom, sans la rubrique qui l'ouvre déjà (`pas`) ; sans objet, sa raison ; sinon ses
 *  pas alloués sur ce qu'il en reçoit, l'effet de la valeur pressée (`detail`), son −/+ qui joue la valeur voisine. */
function axe(c: Choix, d: DessinsDeLHote): string {
  const intitule = `<span class="rubrique">${esc(c.libelle.replace(/^.* : /, ''))}</span>`;
  if (c.refus !== null) return `<div class="axe ferme">${intitule}<em>${esc(c.refus)}</em></div>`;
  const k = c.valeurs.findIndex((b) => b.presse);
  const [avant, apres] = [c.valeurs[k - 1], c.valeurs[k + 1]];
  return `<div class="axe">${intitule}${rangDePas({ pleins: k, total: c.valeurs.length - 1, taille: 'petit' })}<b>${esc(c.valeurs[k].detail ?? '')}</b>${moinsPlus('', {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') },
    attrsMoins: avant ? gesteDuBouton(avant) : '', attrsPlus: apres ? gesteDuBouton(apres) : '', moins: !!avant, plus: !!apres,
  })}</div>`;
}

/** La Surincantation d'un Sort tombé, au centre : ce que le Sort est (`sous`), son nom, la consigne de ses cibles ; ses
 *  pas à répartir, puis chaque axe ; à la place large quand rien n'occupe la droite. */
const surincantation = ({ sous, sort, consigne, pas, axes }: Record<'sous' | 'sort' | 'consigne' | 'pas' | 'axes', string>): string =>
  `<div id="verdict" class="surinc"><div class="sort">${sousTitre({ texte: sous })}${sort}${consigne}</div><div class="axes">${pas}${axes}</div></div>`;

/** Les cibles d'un Sort : chacune son portrait, son nom, ce qu'elle est pour le Sort. */
const ciblesDuSort = (els: readonly Element[], d: DessinsDeLHote): string => `<div class="cibles-du-sort">${els.map((e) => {
  if (e.type !== 'entite') return dessinerLesElements([e], d);
  const visage = e.elements.find((x) => x.type === 'portrait');
  const comme = e.elements.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : [])).join(separateur());
  return `<div class="c-s">${visage?.type === 'portrait' ? d.portrait(visage.combattant, 'petit') : ''}<div>${nom({ texte: esc(e.nom), taille: 'petit' })}${sousTitre({ texte: comme })}</div></div>`;
}).join('')}</div>`;

/** Le cumul d'un Test étendu : ses DR en pas sur ce qu'il vise, son texte. */
const cumul = (j: Jauge): string =>
  `<div class="dr-du-jet rubrique">${rangDePas({ pleins: j.courant, total: j.max, taille: 'petit' })}<b data-texte="cumul">${esc(j.texte)}</b></div>`;

/** Ce qu'un Test décide : son nom en rubrique (sans nom, `MOTS.enjeu`), chaque issue (`libelle`) et son effet (`valeur`), celle que le dé désigne
 *  marquée de son ton. */
const enjeu = (e: Entite): string =>
  `<div class="enjeu">${rubrique({ texte: esc(e.nom || MOTS.enjeu) })}<table>${e.elements.map((x) => (x.type === 'puce' ? regle({ libelle: esc(x.libelle), valeur: esc(x.valeur ?? ''), variante: 'tabulaire', etat: x.ton === 'neutre' ? '' : 'tombee' }) : '')).join('')}</table></div>`;

/** Le sens d'une conséquence pour celui qui agit, par le ton de sa puce. */
const SENS_DE_LA_CONSEQUENCE: Partial<Record<Puce['ton'], string>> = { reussite: 'gain', echec: 'perte' };

/** Les conséquences d'un jet tombé : chaque puce son pictogramme (son nom écrit sans lui), sa valeur, ce qu'elle change
 *  (l'ancien barré, le nouveau), son sens. */
const consequencesDuJet = (els: readonly Element[], d: DessinsDeLHote): string => consequences(els.flatMap((e) => (e.type === 'puce'
  ? [{ icone: e.icone ? picto(d.icone(e.icone), 17, '', 1.8) : null, nom: esc(e.libelle), valeur: esc(e.valeur ?? '') + (e.prix ? ` <s>${esc(e.prix.de)}</s> ${esc(e.prix.vers)}` : ''), ton: SENS_DE_LA_CONSEQUENCE[e.ton] ?? '', bulle: '', attrs: designe('puce', e.id, null, e.detail ?? e.libelle) }]
  : [])));

/** Une note du réglage : une ligne en texte, une puce en étiquette. */
const note = (e: Element, d: DessinsDeLHote): string =>
  e.type === 'ligne' ? `<p data-texte="note">${esc(e.texte)}</p>` : e.type === 'puce' ? etiquette({ texte: esc([e.libelle, e.valeur].filter(Boolean).join(' ')) }) : dessinerLesElements([e], d);

/** Une valeur d'un choix sans dé en carte, armée quand elle est retenue ou prend le focus, fermée de son refus : son nom, ce qu'elle
 *  désigne ouvert (`page`) : le portrait du combattant qu'elle nomme, ses lignes l'une sous l'autre (une puce, son
 *  libellé et sa valeur), sa `marque` ; son détail entier en bulle, sauf quand la carte le montre tout (`entiere`) ; funeste quand ce qu'elle désigne alerte. */
export function carteDeLaValeur(b: Bouton, d: DessinsDeLHote, entiere = false): string {
  const els = b.page?.elements ?? [];
  const visage = els.find((x) => x.type === 'portrait');
  const marque = els.find((x) => x.type === 'puce' && x.id === 'marque');
  const lignes = els.flatMap((x) => (x.type === 'ligne' ? [esc(x.texte)] : x.type === 'puce' && x !== marque ? [`${esc(x.libelle)}${separateur()}${esc(x.valeur ?? '')}`] : []));
  return carte({
    nom: esc(b.libelle), sous: lignes.join(`${separateur()}<br>`) || enLigne(b.detail ?? ''), titre: entiere && !lignes.length ? '' : esc(b.detail ?? ''), attrs: gesteDuBouton(b),
    portrait: visage?.type === 'portrait' ? d.portrait(visage.combattant, 'moyen') : '', marque: marque?.type === 'puce' ? esc([marque.valeur, marque.libelle].filter(Boolean).join(' ')) : '',
    armee: b.presse, recommandee: b.focus, fermee: b.refus !== null, funeste: b.page?.ton === 'alerte',
  });
}

/** Chaque choix d'une place dessiné par `piece`, un autre élément comme ailleurs (`dessinerLesElements`). */
const parChoix = (piece: (c: Choix, d: DessinsDeLHote) => string) => (els: readonly Element[], d: DessinsDeLHote): string[] =>
  els.map((e) => (e.type === 'choix' ? piece(e, d) : dessinerLesElements([e], d)));

/** Ce qu'une place dit en texte : ses lignes, et ses puces par leur libellé et leur valeur, joints par `entre`. */
const textes = (entre: string) => (els: readonly Element[]): string[] => {
  const dits = els.flatMap((e) => (e.type === 'ligne' ? [esc(e.texte)] : e.type === 'puce' ? [esc([e.libelle, e.valeur].filter(Boolean).join(' '))] : []));
  return dits.length ? [dits.join(entre)] : [];
};

/** Les pièces de chaque place de la fenêtre, selon la forme de ses éléments : à gauche le testeur d'un jet à seuil ou le
 *  héros, à droite l'autre camp ou le testeur en miroir, au centre une ligne en consigne ou le Critique, au large la
 *  table ; au réglage d'un jet, son étape et ce qu'il porte, sa sorte, sa silhouette, ses réactions en cartes et ses
 *  choix en cartes au survol, ses réglages en options (empilées pour un Test d'équipage), ses notes, sa localisation,
 *  ses bascules, ce qui permet une réaction sociale, son cumul, sa phrase et ses modificateurs en étiquettes ; à droite
 *  après l'autre camp, les autres rôles d'un Test d'équipage, les cibles d'un Sort et ce que le Test décide ; à la
 *  Surincantation, le nom du Sort, la consigne de ses cibles, ses pas et ses axes ; au verdict, le dé que la relance a
 *  ignoré barré, les conséquences, le DR net et la phrase de l'issue ; un autre élément comme ailleurs
 *  (`dessinerLesElements`). */
const PIECES_DE_LA_FENETRE: Record<keyof typeof FENETRE_DE_COMBAT.cadres[2]['places'], (els: readonly Element[], d: DessinsDeLHote) => string[]> = {
  gauche: (els, d) => els.map((e) => (e.type === 'jet' && e.resultat === null && e.page ? heros(e.page, d) : e.type === 'jet' && e.cible !== null ? testeur(e, d) : e.type === 'entite' ? (e.id === 'annonce' ? annonce(e) : heros(e, d)) : dessinerLesElements([e], d))),
  droite: (els, d) => els.map((e) => (e.type === 'jet' ? testeur(e, d, 'droite') : e.type === 'entite' ? autre(e, d) : dessinerLesElements([e], d))),
  centre: (els, d) => els.map((e) => (e.type === 'ligne' ? glose({ texte: esc(e.texte), variante: 'consigne', cle: 'consigne' }) : e.type === 'entite' ? critique(e) : dessinerLesElements([e], d))),
  large: (els, d) => els.map((e) => (e.type === 'entite' ? (e.id === 'tirage' ? deSeul(e) : e.id === 'bande' ? bande(e, d) : table(e)) : dessinerLesElements([e], d))),
  etape: textes(separateur()),
  sous: textes(separateur()),
  sorte: textes(''),
  figure: parChoix(figure),
  termes: (els, d) => els.map((e) => (e.type === 'puce' ? carte({ nom: esc(e.libelle), sous: esc(e.valeur ?? ''), attrs: '', courte: true }) : dessinerLesElements([e], d))),
  cartes: (els, d) => els.flatMap((e) => (e.type === 'choix' ? e.valeurs.map(carteDuChoix('sous')) : [dessinerLesElements([e], d)])),
  cartesAuSurvol: (els, d) => els.flatMap((e) => (e.type === 'choix' ? e.valeurs.map(carteDuChoix('titre')) : [dessinerLesElements([e], d)])),
  equipage: parChoix(optionsDuChoix('empilee')),
  reglages: parChoix(optionsDuChoix()),
  testeurs: parChoix((c, d) => testeurs(esc(c.libelle), c.valeurs.map((b) => heroDuTest(b, d)))),
  parade: parChoix(optionsDuChoix()),
  reponse: parChoix(optionsDuChoix()),
  sociale: (els, d) => els.map((e) => (e.type === 'puce' ? regle({ libelle: esc(e.libelle), valeur: etiquette({ texte: esc(e.valeur ?? '') }) }) : dessinerLesElements([e], d))),
  notes: (els, d) => els.map((e) => note(e, d)),
  localisation: parChoix(ligneDeLocalisation),
  bascules: (els, d) => (els.length ? [`<div class="bascules">${parChoix(basculeDuChoix)(els, d).join('')}</div>`] : []),
  cumul: (els, d) => els.map((e) => (e.type === 'jauge' ? cumul(e) : dessinerLesElements([e], d))),
  phrase: (els, d) => {
    const dits = els.map((e) => (e.type === 'ligne' ? esc(e.texte) : e.type === 'puce' ? etiquette({ texte: esc([e.libelle, e.valeur].filter(Boolean).join(' ')) }) : dessinerLesElements([e], d)));
    return dits.length ? [dits.join(' ')] : [];
  },
  rangees: (els, d) => (els.length ? [rangees(els, d)] : []),
  sort: (els, d) => els.map((e) => (e.type === 'ligne' ? titreDuPanneau({ texte: esc(e.texte) }) : dessinerLesElements([e], d))),
  consigneDuSort: (els, d) => els.map((e) => (e.type === 'ligne' ? `<p data-texte="consigne">${esc(e.texte)}</p>` : dessinerLesElements([e], d))),
  pas: (els, d) => els.map((e) => (e.type === 'puce' ? `<div class="t"><span class="rubrique">${esc(e.libelle)}</span>${nom({ texte: esc(e.valeur ?? ''), cle: 'pas' })}</div>` : dessinerLesElements([e], d))),
  axes: parChoix(axe),
  ciblesDuSort: (els, d) => (els.length ? [ciblesDuSort(els, d)] : []),
  enjeu: (els, d) => els.map((e) => (e.type === 'entite' ? enjeu(e) : dessinerLesElements([e], d))),
  relance: (els, d) => els.map((e) => (e.type === 'puce' ? `<span class="relance">${esc(e.libelle)}, <s>${esc(e.valeur ?? '')}</s></span>` : dessinerLesElements([e], d))),
  consequences: (els, d) => (els.length ? [consequencesDuJet(els, d)] : []),
  drNet: textes(''),
  verdict: textes(''),
  issue: textes(' '),
  choix: (els, d) => els.flatMap((e) => (e.type === 'choix' ? e.valeurs.map((b) => carteDeLaValeur(b, d)) : [dessinerLesElements([e], d)])),
};

/** Le verdict du jet tombé `j` du testeur, au centre (`verdict`) : sur quoi il porte et le dé que la relance a ignoré
 *  (`sous`), l'issue du Test opposé qui le contredit (`tranche`) ou son verdict, de la couleur de son ton, ses conséquences, son DR (net, d'un Test opposé) et le cumul d'un Test
 *  étendu en pas, la phrase de son issue. */
function issueDuJet(j: Element | undefined, { sous, tranche, consequences: suites, drNet, cumul: c, phrase }: { sous: string; tranche: Element | undefined; consequences: string; drNet: string; cumul: Element | undefined; phrase: string }) {
  const tombe = j?.type === 'jet' ? j : null;
  const cumule = c?.type === 'jauge' ? `${separateur()}${rangDePas({ pleins: c.courant, total: c.max, taille: 'petit' })}<b data-texte="cumul">${esc(c.texte)}</b>` : '';
  return verdict({
    sous, consequences: suites,
    ...(tranche?.type === 'ligne' ? { mot: esc(tranche.texte), sens: tranche.ton === 'echec' || tranche.ton === 'reussite' ? tranche.ton : '' } : { mot: esc(tombe?.verdict ?? ''), sens: tombe ? sensDuJet(tombe) : 'echec' }),
    dr: `${drNet || esc(tombe?.dr ?? '')}${cumule}`, phrase,
  });
}

/** Un choix sans dé, aux places de la fenêtre : ce qui l'ouvre, le héros ou la question posée à gauche (`gauche`), ce qu'il vise à la place
 *  de la troisième carte, chaque valeur de ses choix une carte (`cartes`, dans leur ordre), le libellé de chaque choix en
 *  rubrique au-dessus de sa première. Dès qu'une valeur dit plus qu'une carte ne tient (`LETTRES_DE_LA_CARTE`), toutes
 *  passent l'une sous l'autre dans la place `large`, chacune de la hauteur de son texte. */
function choixEnCartes(gauche: string, droite: readonly Element[], choisis: readonly Element[], cartes: readonly string[], large: 'large' | 'pleine-large', d: DessinsDeLHote): AuxPlaces {
  const vise = droite.find((e) => e.type === 'entite');
  const premieres = choisis.flatMap((c) => (c.type === 'choix' ? c.valeurs.map((_, k) => (k ? '' : c.libelle)) : ['']));
  const longue = choisis.some((c) => c.type === 'choix' && c.valeurs.some((v) => !v.page && (v.detail ?? '').length > LETTRES_DE_LA_CARTE));
  if (longue && vise?.type !== 'entite') {
    const entieres = choisis.flatMap((c) => (c.type === 'choix' ? c.valeurs.map((v) => carteDeLaValeur(v, d, true)) : []));
    return { gauche, [large]: defile(`<div class="cartes liste longues">${entieres.map((html, k) => (premieres[k] ? rubrique({ texte: esc(premieres[k]) }) : '') + html).join('')}</div>`) };
  }
  return {
    gauche, ...(vise?.type === 'entite' ? { cible: autre(vise, d, 'cible') } : {}),
    ...Object.fromEntries(cartes.flatMap((html, k) => [...(premieres[k] ? [[`rubrique-${k + 1}`, rubrique({ texte: esc(premieres[k]) })]] : []), [`carte-${k + 1}`, html]])),
  };
}

/** Le texte qu'une carte de la fenêtre tient sous son nom, en lettres : quatre lignes. */
const LETTRES_DE_LA_CARTE = 90;

/** Le texte que la place du centre tient, en lettres : cinq lignes. */
const LETTRES_DU_CENTRE = 160;

/** Le nom du menu où se replient, sous un jet, les réglages que la fenêtre ne place pas. */
const AUTRES_MOYENS = 'Autres moyens';

/** Le nombre de cartes de choix que la fenêtre place (`fenetre/carte-<k>`). */
const CARTES_DE_LA_FENETRE = 3;

/** Les zones `z` d'une fenêtre sans ce que son ruban ou le rang du testeur dit déjà : une ligne qui répète le titre, le poste ou
 *  le Test, au dé près qu'il nomme (« Désertion (4d100) »), le nom de l'enjeu qui les répète, le poste qui répète le titre. */
function sansRedite(z: Partial<ZonesDeLEcran & ZonesDeLaSuite>): Partial<ZonesDeLEcran & ZonesDeLaSuite> {
  const titre = (z['fenetre.titre'] ?? []).map((l) => l.texte).join(''), corps = z['fenetre.corps'] ?? [];
  const dits = [titre, ...corps.flatMap((e) => (e.type === 'jet' ? [...eprouve(e), ...[titre, e.poste?.nom].flatMap((nom) => [`${nom} (${e.libelle})`, `${quiJette(e)} — ${nom} (${e.libelle})`])] : []))].filter(Boolean);
  const dit = (texte: string) => redit(dits, texte);
  const redite = (e: Element) => e.type === 'ligne' && dit(e.texte);
  const allege = (e: Element): Element => (e.type === 'entite' && e.id === 'enjeu' && dit(e.nom) ? { ...e, nom: '' } : e.type === 'jet' && e.poste?.nom === titre ? { ...e, poste: { ...e.poste, nom: '' } } : e);
  return {
    ...z, ...(z['fenetre.etape'] ? { 'fenetre.etape': z['fenetre.etape'].filter((e) => !redite(e)) } : {}),
    'fenetre.corps': corps.filter((e) => !redite(e)).map(allege),
  };
}

/** La fenêtre qui interrompt le tour, place par place (`FENETRE_DE_COMBAT`, `PIECES_DE_LA_FENETRE`) sur le chrome du combat, ses
 *  gestes en plaques : un choix sans dé en cartes, une valeur par carte tant qu'elles tiennent, au-delà en liste paginée ; ce que la table ne nomme
 *  pas se dessine à droite, à la suite de ce qui y est placé. Sans titre, le chrome seul. */
export function fenetreDeCombat(zones: Partial<ZonesDeLEcran & ZonesDeLaSuite>, d: DessinsDeLHote, o: { pressee?: string } = {}): string {
  const z = sansRedite(zones);
  const [{ zones: [etape, corps, reglages, gestes] }, , aPlaces] = FENETRE_DE_COMBAT.cadres;
  const titre = z[FENETRE_DE_COMBAT.titre.zone]?.map((l) => esc(l.texte)).join('') ?? '';
  const chrome = chromeDuCombat(z, d, o);
  if (!titre) return chrome;
  const placees = Object.entries(aPlaces.places).map(([p, x]) => [p as keyof typeof aPlaces.places, elementsDeLaPlace(x, z)] as const);
  const prises = new Set(placees.flatMap(([, els]) => els));
  const pieces = Object.fromEntries(placees.map(([p, els]) => [p, PIECES_DE_LA_FENETRE[p](els, d)])) as Record<typeof placees[number][0], string[]>;
  const html = (p: typeof placees[number][0]) => pieces[p].join('');
  const de = (p: typeof placees[number][0]) => placees.find(([q]) => q === p)?.[1] ?? [];
  const sous = [html('etape'), html('sous')].filter(Boolean).join(separateur());
  // Une table sans personne à ses côtés prend toute la fenêtre, sa consigne au-dessus d'elle.
  const seulAuLarge = !!html('large') && !de('gauche').length && !de('droite').length;
  const testeurALaPlace = de('gauche').find((e) => e.type === 'jet');
  const horsTable = [etape, corps, reglages].flatMap((cle): readonly Element[] => z[cle] ?? []).filter((e) => !prises.has(e));
  // Un choix que la table ne nomme pas s'offre en cartes comme les autres, tant qu'aucun jet ne tient la fenêtre.
  const offerts = [...de('choix'), ...(testeurALaPlace ? [] : horsTable.filter((e) => e.type === 'choix'))];
  const enCartes = offerts.flatMap((e) => (e.type === 'choix' ? e.valeurs : [])).length <= CARTES_DE_LA_FENETRE;
  // Au-delà, un seul choix, que rien ne vise, tient au large en liste paginée.
  const [pagine] = !enCartes && offerts.length === 1 && !de('droite').length ? offerts : [];
  const choisis = enCartes ? offerts : pagine ? [pagine] : [];
  const horsPlace = [...new Set([...offerts, ...horsTable])].filter((e) => !choisis.includes(e));
  // Sous un jet, ce qui se règle à côté du dé se replie : la fenêtre reste à son Test.
  const replies = testeurALaPlace ? horsPlace.filter((e) => (z[reglages] ?? []).some((r) => r === e)) : [];
  const restes = dessinerLesElements(horsPlace.filter((e) => !replies.includes(e)), d)
    + (replies.length ? menuDeGestes(AUTRES_MOYENS, dessinerLesElements(replies, d)) : '');
  const tombe = testeurALaPlace?.type === 'jet' && testeurALaPlace.verdict !== null;
  const droite = A_DROITE.map(html).join('') + restes;
  const sort = de('sort').flatMap((e) => (e.type === 'ligne' ? [esc(e.texte)] : [])).join(separateur());
  const places = pagine?.type === 'choix' ? {
    gauche: html('gauche') + restes,
    large: cartesPaginees(PIECES_DE_LA_FENETRE.choix([pagine], d), pagine.valeurs.findIndex((v) => v.presse), CARTES_DE_LA_FENETRE, { precedent: d.icone('interface/precedent'), suivant: d.icone('interface/suivant') }),
  } : choisis.length ? choixEnCartes(html('gauche') + restes || html('centre'), de('droite'), choisis, PIECES_DE_LA_FENETRE.choix(choisis, d), z[gestes]?.length ? 'large' : 'pleine-large', d) : {
    gauche: html('gauche'), droite, large: seulAuLarge ? '' : html('large'), testeurs: html('testeurs'),
    ...(html('pas')
      ? { [droite ? 'centre' : 'large']: surincantation({ sous, sort: html('sort'), consigne: html('consigneDuSort'), pas: html('pas'), axes: html('axes') }) }
      : (html('issue') || html('verdict') || (tombe && !html('large'))) && !z[reglages]?.length
      ? issueDuJet(testeurALaPlace, {
        sous: [sort, sous, html('relance')].filter(Boolean).join(separateur()), tranche: de('verdict')[0], consequences: html('consequences'), drNet: html('drNet'), cumul: de('cumul')[0], phrase: html('issue'),
      })
      : sous || sort || html('figure') || html('sorte') || html('phrase')
      ? reglage({
        sous, mot: html('sorte') || sort, notes: html('reglages') && html('notes'), figure: html('figure'), cartes: [...pieces.termes, ...pieces.cartes, ...pieces.cartesAuSurvol],
        lignes: LIGNES_DU_REGLAGE.map((l, k) => l.map(html).join('') + (k || html('reglages') ? '' : html('notes'))),
        cumul: html('cumul'), phrase: html('phrase'),
      })
      : { [html('gauche') || droite || de('centre').reduce((n, e) => n + (e.type === 'ligne' ? e.texte.length : 0), 0) <= LETTRES_DU_CENTRE ? 'centre' : 'toute']: html('centre'), ...(seulAuLarge ? { centre: '', toute: html('centre') + html('large') } : {}) }),
  };
  const plaques = (z[gestes] ?? []).filter((b) => b.type !== 'formulaire').map((b) => (b.type === 'bouton' ? bouton(b, d, 'geste') : b.type === 'liste' ? choixDeroule(b, d, { libelle: esc(b.libelle) }) : dessinerLesElements([b], d)));
  // Une pause que rien n'occupe (le round qui débute sans choix) tient en son seul geste et laisse le plateau visible.
  if (prises.size === de('gauche').length && de('gauche').every((e) => e.id === 'annonce') && !choisis.length && !restes) {
    return `${chrome}<div class="fenetre-nue" ${place(CADRES.fenetre)}>${cadre(`<div data-zone="${gestes}">${plaques.join('')}</div>`, { ruban: titre, fond: 'parchemin' })}</div>`;
  }
  // Les réserves du seul testeur placé à gauche : chaque autre jet d'une bande porte les siennes, dépensées à son tour ;
  // sans dé, celles que le choix dépense, que sa page ouvre.
  const jetons = [
    ...de('gauche').flatMap((e) => (e.type === 'jet' ? e.reserves ?? [] : [])),
    ...choisis.flatMap((e) => (e.type === 'choix' ? e.page?.elements.flatMap((x) => (x.type === 'puce' && x.id.startsWith('reserve/') ? [x] : [])) ?? [] : [])),
  ];
  return `${chrome}${fenetreDuBas(titre, places, plaques, {
    reserve: jetons.length ? reserves(jetonsDesReserves(jetons, d)) : '',
    saisie: dessinerLesElements((z[gestes] ?? []).filter((b) => b.type === 'formulaire'), d),
  })}`;
}
