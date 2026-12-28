/** Le lieu où le groupe se tient, hors interlude (`ecranDuLieu` de `src/hote/ecran/lieu.ts`), ou, sa fenêtre fermée, le groupe
 *  sur place et ses gestes, sur sa carte plein écran, aux
 *  places de la carte du monde (`PLACES_SUR_LA_SURFACE`) : ce qu'on y fait et d'où l'on part à droite, que son récit ou
 *  le journal remplacent, les ronds qui les ouvrent au-dessus. MyEdO/game#7025 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { ZonesDeLaSuite } from '../../src/hote/ecran/ensemble';
import type { Bouton, Element, Entite } from '../../src/hote/elements';
import type { Gabarit } from './gabarits';
import { offresDe } from './carnet';
import { CADRES, cadreA, ecran, place, PLACES_SUR_LA_SURFACE } from './ecran';
import { carteDeLEntite, dansLaCarte, designe, dessinerLesElements, gesteDuBouton, rangDeLEntite, texteSurvole, type DessinsDeLHote } from './elements';
import { cartouche, rang } from './figures';
import { cadre, esc, medaillon, plaque, retour, gesteEnRond, rond, type GesteEnRond } from './kit';
import { etiquette, glose, nom, rubrique } from './textes';

/** L'écran du lieu en table, aux places d'un écran à surface : son cartouche, ce qui vient d'arriver, les ronds qui
 *  ouvrent, le panneau et l'appel. */
export const LIEU_OUVERT = {
  cadres: [
    { role: 'titre', ruban: '', zones: ['fenetre.titre', 'fenetre.corps'] },
    { role: 'gauche', ruban: '', zones: [] },
    { role: 'ronds', ruban: '', zones: ['fenetre.corps', 'journal.lignes', 'carnet.titre'] },
    { role: 'panneau', ruban: 'Sur place', zones: ['fenetre.corps', 'journal.lignes', 'exploration.gestes', 'groupe.gestes'] },
    { role: 'appelLong', ruban: '', zones: [] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au lieu. */
const MOTS = { surPlace: LIEU_OUVERT.cadres[3].ruban, recit: 'Le lieu', partir: 'Partir', compagnies: 'Compagnies au lieu', parler: 'À qui parler', journal: 'Journal', roles: 'Rôles de marche', changer: 'Changer', rien: 'Aucun service en ce lieu.' };

type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

/** Les attributs du bouton `b`, fermé par sa raison. */
const attributs = (b: Bouton) => gesteDuBouton(b) + (b.refus === null ? '' : ` disabled data-bulle="${esc(b.refus)}"`);

/** Un service du lieu : son icône et son nom, l'accueil de son hôte, chacune de ses offres (`offresDe`) au bouton qui
 *  ouvre son annonce (`data-tableau`, `data-annonce`), puis ses autres gestes. */
function service(e: Entite, d: DessinsDeLHote): string {
  const offres = offresDe(e);
  const icone = e.elements.find((x) => x.type === 'icone');
  const annonces = offres.map((o) => plaque(esc(o.nom), `data-tableau="${esc(e.id)}" data-annonce="${esc(o.id)}"`, { icone: d.icone('fichier/document'), armee: true, gauche: true }));
  const autres = e.elements.filter((x) => x !== icone && !offres.some((o) => o === x));
  return `<div class="service" ${designe('entite', e.id, e.ton)}><div class="tete">${icone ? medaillon(d.icone(icone.icone), { taille: 'petit', inerte: true }) : ''}${nom({ texte: esc(e.nom), taille: 'moyen' })}</div>${annonces.join('')}${dessinerLesElements(autres, d)}</div>`;
}

/** Les trajets `ts` au départ du lieu : chacun sa destination, sa distance et ses modes ; tous fermés de la même raison,
 *  elle seule se dit, la carte montrant où mènent les routes. */
function departs(ts: readonly Entite[], d: DessinsDeLHote): string {
  const choix = (t: Entite) => t.elements.flatMap((x) => (x.type === 'choix' ? [x] : []));
  const [raison, ...autres] = new Set(ts.flatMap(choix).flatMap((c) => c.valeurs.map((v) => v.refus)));
  if (raison && !autres.length) return glose({ texte: esc(raison) });
  return ts.map((t) => `<div ${designe('entite', t.id, t.ton)} data-entite>${rang({
    portrait: '', nom: esc(t.nom), gothique: 'petit', sous: choix(t).map((c) => esc(c.libelle)).join(' · '), fin: `<div class="modes">${choix(t).map((c) => dessinerLesElements(c.valeurs, d)).join('')}</div>`,
  })}</div>`).join('');
}

/** À qui le groupe peut parler au lieu (`es`) : son nom, ce qu'il fait ou pour qui il parle, son premier geste au bout de la
 *  rangée s'il n'engage rien (`note`), puis ce qu'il dit et ses autres gestes. MyEdO/game#7024 ; MyEdO/game#7128 ; MyEdO/game#7712 */
const interlocuteurs = (es: readonly Entite[], d: DessinsDeLHote): string => es.map((e) => {
  const premier = e.elements.findIndex((x) => x.type === 'bouton');
  const [sous, ...dit] = premier < 0 ? e.elements : e.elements.slice(0, premier);
  const gestes = premier < 0 ? [] : e.elements.slice(premier);
  const auBout = gestes.length > 0 && dit.length === 0 && gestes[1]?.type !== 'ligne';
  const dessous = auBout ? gestes.slice(1) : gestes;
  return `<div ${designe('entite', e.id, e.ton)}>${rang({
    portrait: '', nom: esc(e.nom), gothique: 'petit', sous: sous?.type === 'ligne' ? esc(sous.texte) : '', fin: auBout ? dessinerLesElements(gestes.slice(0, 1), d) : '',
  })}${dit.map((x) => (x.type === 'ligne' ? glose({ texte: esc(x.texte) }) : '')).join('')}${dessous.length ? `<div class="gestes">${dessinerLesElements(dessous, d)}</div>` : ''}</div>`;
}).join('');

/** Le rôle de marche de chaque membre `ms` (`marche/`) : le sien, que presser déplie sur ceux qui s'offrent à lui, puis
 *  sous leur titre les Compétences qu'il peut y pratiquer. MyEdO/game#7024 */
const marcheurs = (ms: readonly Entite[], d: DessinsDeLHote): string => ms.map((m) => {
  const [sien, ...autres] = m.elements.flatMap((x) => (x.type === 'choix' || x.type === 'liste' ? [x] : []));
  if (!sien) return '';
  return `<details ${designe('entite', m.id, m.ton)}><summary>${rang({ portrait: '', nom: esc(m.nom), gothique: 'petit', sous: esc(sien.libelle), fin: etiquette({ texte: MOTS.changer }) })}</summary>${
    dessinerLesElements(sien.valeurs, d)}${autres.map((x) => rubrique({ texte: esc(x.libelle) }) + dessinerLesElements(x.valeurs, d)).join('')}</details>`;
}).join('');

/** Ce que montre le panneau : ce qu'on fait sur place et d'où l'on part, le récit du lieu, ou le journal. */
export type VoletDuLieu = 'surPlace' | 'recit' | 'journal';
/** Ce que la page pose à l'écran du lieu : `sortie`, le geste qui le quitte, au bout des ronds, à la place de celui du
 *  lieu qui ouvre la carte ; `gestes`, les siens, en tête de ce qu'on fait sur place ; `appel`, celui au-dessus du coin du socle ; `avis`, ce qui vient d'arriver au groupe, ce qu'un geste a
 *  refusé, la consigne du moment ; le `volet` ouvert ; `nom`, celui du lieu, sa fenêtre fermée ; `surface`, la carte
 *  où il se tient, qui prend tout l'écran. */
export interface PagesDuLieu { sortie?: GesteEnRond; gestes?: string; appel?: string; avis?: string; volet?: VoletDuLieu; nom?: string; surface?: string }

/** Les cartes des héros `hs` au socle d'un écran sur la carte. */
export const cartesDesHeros = (hs: readonly Entite[], d: DessinsDeLHote): string[] => hs.map((h) => carteDeLEntite({ ...h, elements: h.elements.filter(dansLaCarte) }, d));

/** L'écran du lieu sur ses zones `z`, et ce que la page y pose (`o`). */
export function lieuOuvert(z: Zones, d: DessinsDeLHote, o: PagesDuLieu = {}): string {
  const corps = z['fenetre.corps'] ?? [], fenetre = z['fenetre.titre'] ?? [];
  const deType = <T extends Element['type']>(type: T, id: string) => corps.find((e): e is Extract<Element, { type: T }> => e.type === type && e.id === id);
  const famille = (prefixe: string) => corps.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe));
  const titre = fenetre.map((l) => l.texte).join(' · ') || (o.nom ?? '');
  const ouverte = fenetre.length > 0;
  const date = deType('ligne', 'lieu/date');
  const gestes = [...corps.filter((e): e is Bouton => e.type === 'bouton' && e.id !== 'lieu/carte'), ...(ouverte ? [] : [...(z['exploration.gestes'] ?? []), ...(z['groupe.gestes'] ?? [])])];
  const recit = deType('ligne', 'lieu/description');
  const ouvrirLaCarte = o.sortie ? undefined : deType('bouton', 'lieu/carte');
  const trajets = famille('trajet/');
  const roles = famille('marche/');
  const lignes = z['journal.lignes'] ?? [];
  const auLieu = famille('compagnie/');
  const parlent = famille('porteParole/');
  const quiParle = (es: readonly Entite[]) => (es.length ? rubrique({ texte: MOTS.parler }) + interlocuteurs(es, d) : '');
  const site = deType('entite', 'site');
  const services = famille('service/').map((e) => service(e, d)).join('') + (site ? service(site, d) : '') + famille('poi/').map((e) => rangDeLEntite(e, d)).join('') + dessinerLesElements(famille('domaine/'), d);
  const volets: Partial<Record<VoletDuLieu, { nom: string; zone: string; icone: string; contenu: string }>> = {
    ...(recit && { recit: { nom: MOTS.recit, zone: 'fenetre.corps', icone: 'fichier/document', contenu: glose({ texte: esc(recit.texte) }) } }),
    ...(lignes.length && { journal: { nom: MOTS.journal, zone: 'journal.lignes', icone: 'navigation/journal', contenu: dessinerLesElements(lignes, d) } }),
  };
  const montre = volets[o.volet ?? 'surPlace'];
  const contenu = montre?.contenu ?? quiParle(parlent.filter((e) => e.ton === 'alerte')) + (o.gestes ? `<div class="gestes">${o.gestes}</div>` : '') + (services || (date && !parlent.length ? glose({ texte: MOTS.rien, variante: 'vide' }) : '')) + (gestes.length ? `<div class="gestes">${dessinerLesElements(gestes, d)}</div>` : '') + quiParle(parlent.filter((e) => e.ton !== 'alerte')) + (auLieu.length ? rubrique({ texte: MOTS.compagnies }) + interlocuteurs(auLieu, d) : '') + (trajets.length ? rubrique({ texte: MOTS.partir }) + departs(trajets, d) : '') + (roles.length ? rubrique({ texte: MOTS.roles }) + marcheurs(roles, d) : '');
  const ronds = Object.entries(volets).map(([id, v]) => rond(d.icone(v.icone), v.nom, `data-volet="${id}" aria-pressed="${v === montre}"`, 'grand', { arme: v === montre }))
    .concat(ouvrirLaCarte ? rond(d.icone('expedition/cartographie'), esc(ouvrirLaCarte.libelle), gesteDuBouton(ouvrirLaCarte), 'grand', { ferme: ouvrirLaCarte.refus !== null }) : '')
    .concat((z['carnet.titre'] ?? []).map((c) => rond(d.icone(c.elements.find((x) => x.type === 'icone')?.icone ?? 'navigation/carnet'), esc(c.nom), 'data-a="carnet"', 'grand')))
    .concat(o.sortie ? gesteEnRond(o.sortie) : '');
  const cadres = [
    `<div class="place-cadre" ${place(PLACES_SUR_LA_SURFACE.titre)}>${cartouche({ icone: d.icone('scenario/ville'), nom: esc(titre), sous: date ? texteSurvole(date) : '', taille: 'titre' })}</div>`,
    o.avis ? `<div class="place-cadre nouvelles" ${place(PLACES_SUR_LA_SURFACE.gauche)}>${cadre(o.avis, { fond: 'bois', classe: 'pan' })}</div>` : '',
    `<div class="ronds-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.ronds)}>${ronds.join('')}</div>`,
    contenu && cadreA(PLACES_SUR_LA_SURFACE.panneau, contenu, { fond: 'bois', ruban: montre?.nom ?? MOTS.surPlace, classe: 'sur-place', attrs: `data-zone="${montre?.zone ?? 'fenetre.corps'}"` }),
    o.appel ? `<div class="appel-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.appelLong)}>${o.appel}</div>` : '',
    ...(z['fenetre.gestes'] ?? []).map((g) => (g.type === 'bouton' ? retour(esc(g.libelle), d.icone('voyage/boussole'), `${place(CADRES.retour)} ${attributs(g)}`) : dessinerLesElements([g], d))),
  ].join('');
  return `<div class="ecran-a-surface lieu-ouvert"><div class="surface-de-l-ecran">${o.surface ?? ''}</div>${ecran({ nom: titre, classe: LIEU_OUVERT.classe, cadres, socle: { cartes: cartesDesHeros(z['groupe.heros'] ?? [], d) } })}</div>`;
}
