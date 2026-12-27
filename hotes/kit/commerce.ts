/**
 * Le commerce d'un lieu au kit (MyEdO/game#7160, #4411) : la halle, le port et ses services. Le rail des services à gauche,
 * ce qui se pose dans la scène du service ouvert (les offres, les porteurs du groupe et leurs lots, le navire, qui
 * accueille), la page de ce que l'on compose ou traite à droite, le groupe au socle ou le jet du Marchandage qui prend sa
 * place. Chaînes HTML que dessinent `commerce.css` et `scene.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Curseur, Element, Entite, Jauge, Puce } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { CADRES, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import { designe, dessinerLesElements, gesteDuBouton, joue, type DessinsDeLHote } from './elements';
import { rangeeDeBourses } from './figures';
import type { Gabarit } from './gabarits';
import { cadre, esc, jauge, medaillon, moinsPlus, picto, plaque, retour, rond, type Reglage } from './kit';
import { auxSeparateurs, filet, ligneDeListe, separateur } from './listes';
import { reglette, sceau } from './marques';
import { defile } from './pages';
import { hote } from './scene';
import { glose, ligne, nom, sousTitre, titre } from './textes';
import { fenetreDeCombat } from './tour';

/** Le gabarit du commerce. */
export const COMMERCE = {
  titre: { icone: 'marchand/panier', zone: 'exploration.lieu' },
  cadres: [
    { role: 'colonne-gauche', ruban: 'Services', zones: ['commerce.services'] },
    { role: 'note', ruban: '', zones: ['commerce.rumeur', 'commerce.main'] },
    { role: 'hotes', ruban: '', zones: ['commerce.services'] },
    { role: 'page', ruban: '', zones: ['commerce.services'] },
    { role: 'fenetre', ruban: '', zones: ['fenetre.titre', 'fenetre.etape', 'fenetre.corps', 'fenetre.reglages'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que l'écran tient hors de la partie : le service ouvert, ce qu'il montre (une offre, un lot), la voie prise. */
export interface TenueDuCommerce { service?: string; choisi?: string; voie?: string }
type Zones = Partial<ZonesDeLEcran>;

type DuType<T extends Element['type']> = Element extends infer E ? E extends { type: infer U } ? T extends U ? E : never : never : never;
const de = <T extends Element['type']>(es: readonly Element[], type: T) => es.filter((e): e is DuType<T> & Element => e.type === type);
const parmi = <T extends Element['type']>(es: readonly Element[], type: T, id: string) => de(es, type).find((e) => e.id === id);
const texte = (e: Entite | undefined, id: string) => esc(parmi(e?.elements ?? [], 'ligne', id)?.texte ?? '');
/** Les attributs d'une pièce qui ouvre `id` à la place `cle` de la tenue. */
const ouvre = (cle: keyof TenueDuCommerce, id: string) => `data-commerce-${cle}="${esc(id)}"`;
/** Ceux d'une pièce qui n'est pas un bouton et se presse. */
const auClavier = (attrs: string, presse: boolean) => `${attrs} role="button" tabindex="0" aria-pressed="${presse}"`;
const estOffre = (e: Entite) => e.id.startsWith('offre/');
const composee = (e: Entite) => de(e.elements, 'bouton').some((b) => b.presse);

/** Le −/+ du curseur `c` : son pas de part et d'autre, chaque bord atteint fermé. */
const reglage = (c: Curseur, d: DessinsDeLHote): Reglage => {
  const aller = (valeur: number) => joue({ type: c.verbe, args: [...c.arguments, valeur] });
  return {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') },
    attrsMoins: aller(Math.max(c.min, c.valeur - c.pas)), attrsPlus: aller(Math.min(c.max, c.valeur + c.pas)),
    moins: c.refus === null && c.valeur > c.min, plus: c.refus === null && c.valeur < c.max,
  };
};
const compter = (c: Curseur, d: DessinsDeLHote) => moinsPlus(`<b class="chiffres">${c.valeur}</b>`, reglage(c, d));

/** Une quantité réglée entre ses bornes : la réglette et ses −/+, sa lecture (`texte`) au bout. */
function quantite(c: Curseur, d: DessinsDeLHote): string {
  const r = reglage(c, d), lue = esc(c.texte ?? String(c.valeur));
  const prise = `min="${c.min}" max="${c.max}" step="${c.pas}" value="${c.valeur}" aria-label="${esc(c.libelle)}" aria-valuetext="${lue}"${c.refus === null ? '' : ' disabled'}`;
  return `<div class="r"${c.aide ? ` data-bulle="${esc(c.aide)}"` : ''}>${esc(c.libelle)}</div>
    <div class="quantite" ${designe('curseur', c.id, c.ton, c.refus)} data-curseur="${esc(JSON.stringify({ type: c.verbe, args: c.arguments }))}">${rond(r.dessins.moins, 'Moins', r.attrsMoins, 'petit', { ferme: !r.moins })}<div>${reglette((c.valeur - c.min) / Math.max(1, c.max - c.min), null, { prise })}<div class="bornes chiffres"><span>${c.min}</span><span>${c.max}</span></div></div>${rond(r.dessins.plus, 'Plus', r.attrsPlus, 'petit', { ferme: !r.plus })}<span class="val">${lue}</span></div>`;
}

/** Ce qu'un porteur tient, sur ce qu'il porte au plus ; la part que l'achat y ajoute, hachurée. */
const enCharge = (j: Jauge) => jauge(j.courant / Math.max(1, j.max), { teinte: 'or', taille: 'forte', ajout: (j.ajout ?? 0) / Math.max(1, j.max) });

/* ───────── la scène ───────── */

/** Une mesure d'un hôte : son libellé et sa valeur, sa jauge dessous. */
const mesure = (e: Jauge | Puce) => (e.type === 'puce'
  ? ligne({ libelle: auxSeparateurs(e.libelle), valeur: auxSeparateurs(e.valeur ?? ''), format: 'nombre' })
  : ligne({ libelle: esc(e.libelle), valeur: esc(e.texte), variante: 'mesure', format: 'nombre', dessous: e.ajout === undefined ? jauge(e.courant / Math.max(1, e.max)) : enCharge(e) }));

/** Une chose que tient un hôte (le lot d'un porteur, ce que pose le constructeur) : son dessin, son nom, ses mesures ; elle
 *  s'ouvre à la page. */
const tenu = (e: Entite, choisi: boolean, d: DessinsDeLHote) => ligneDeListe({
  marque: e.icone ? picto(d.icone(e.icone), 16) : '', nom: esc(e.nom), fin: `<em class="chiffres">${de(e.elements, 'puce').map((p) => esc(p.valeur ?? '')).join(separateur())}</em>`,
  choisie: choisi, refus: de(e.elements, 'bouton')[0]?.refus, attrs: auClavier(ouvre('choisi', e.id), choisi),
});

/** Une chose à choisir ou à régler d'une page : son nom, ce qu'elle est, son prix, ce qu'on en a ou en veut. */
function article(e: Entite, choisi: boolean, d: DessinsDeLHote): string {
  const [b] = de(e.elements, 'bouton'), [c] = de(e.elements, 'curseur'), prix = parmi(e.elements, 'puce', 'prix')?.valeur, n = parmi(e.elements, 'puce', 'nombre')?.valeur;
  return ligneDeListe({
    nom: nom({ texte: esc(e.nom), taille: 'petit' }), precision: texte(e, 'sous'), choisie: choisi, refus: b?.refus,
    fin: `<span class="px chiffres">${esc(prix ?? '')}</span>${c ? compter(c, d) : `<span class="nombre chiffres">${esc(n ?? '')}</span>`}`,
    ...(c?.aide ? { apercu: { nom: e.nom, texte: c.aide } } : {}), ...(c ? {} : { attrs: auClavier(ouvre('choisi', e.id), choisi) }),
  });
}

/** Un hôte de la scène : l'offre (`depliee`, ses mesures et ses gestes se lisent ; repliée, elle s'ouvre), qui accueille
 *  et ses gestes, celui qui tient une liste, le porteur ou le navire et leurs mesures ; `auJet`, le Marchandage se joue. */
function hoteDuCommerce(e: Entite, choisi: string | undefined, d: DessinsDeLHote, { depliee, auJet }: { depliee: boolean; auJet: boolean }): string {
  const gestes = de(e.elements, 'bouton'), articles = de(e.elements, 'entite'), accueil = texte(e, 'accueil');
  const icone = d.icone(e.icone ?? COMMERCE.titre.icone), base = { icone, nom: esc(e.nom), cle: esc(e.id), pointe: 40 };
  const auPied = (petites: boolean) => (gestes.length && !auJet ? `<div class="gestes">${gestes.map((b) => plaque(esc(b.libelle), `${gesteDuBouton(b)}${estOffre(e) ? ` ${ouvre('choisi', e.id)}` : ''} aria-pressed="${b.presse}"`,
    { taille: 'petite', armee: b.presse && b.refus === null, fermee: b.refus !== null, titre: esc(b.refus ?? b.detail ?? ''), ...(b.icone && !petites ? { icone: d.icone(b.icone) } : {}) })).join('')}</div>` : '');
  if (estOffre(e)) {
    const puces = de(e.elements, 'puce').filter((p) => p.id !== 'marque' && !(auJet && p.id === 'estimation')), marque = esc(parmi(e.elements, 'puce', 'marque')?.libelle ?? '');
    const enBref = ['dispo', 'prix'].map((id) => esc(parmi(puces, 'puce', id)?.valeur ?? '')).filter(Boolean).join(separateur());
    if (!depliee) return hote({ ...base, classe: 'offre enseigne', marque, sous: enBref, attrs: auClavier(`${gestes[0] ? gesteDuBouton(gestes[0]) : ''} ${ouvre('choisi', e.id)}`, false) });
    return hote({ ...base, classe: `offre${e.id === choisi && !auJet ? ' choisie' : ''}`, marque, sous: auxSeparateurs(parmi(e.elements, 'ligne', 'sous')?.texte ?? ''),
      corps: `<table>${puces.map((p) => ligne({ libelle: esc(p.libelle), valeur: esc(p.valeur ?? ''), variante: 'tabulaire', format: 'nombre' })).join('')}</table>`, pied: auPied(true) });
  }
  const sous = auxSeparateurs(parmi(e.elements, 'ligne', 'sous')?.texte ?? '');
  if (accueil) return hote({ ...base, classe: 'service', sous, corps: `<p>${accueil}</p>`, pied: auPied(false) });
  const mesures = e.elements.filter((x): x is Jauge | Puce => x.type === 'jauge' || x.type === 'puce');
  if (mesures.length) return hote({ ...base, classe: `offre charge${articles.some((l) => l.id === choisi) ? ' choisie' : ''}`, sous, corps: mesures.map(mesure).join('') + articles.map((l) => tenu(l, l.id === choisi, d)).join('') });
  if (articles.length) return hote({ ...base, classe: 'offre choisie', sous, liste: true, corps: articles.map((a) => tenu(a, a.id === choisi, d)).join('') });
  return hote({ ...base, classe: 'service enseigne', sous });
}

/** Un hôte du lieu `e` qui n'y vend rien : qui accueille, le navire du groupe, une enseigne. */
export const hoteDuLieu = (e: Entite, d: DessinsDeLHote) => hoteDuCommerce(e, undefined, d, { depliee: false, auJet: false });
/** Ce que fait au lieu `lieu` le héros `h` du bandeau : la puce à son id. */
export const ditDuHeros = (lieu: Entite, h: Entite, d: DessinsDeLHote) => {
  const p = de(lieu.elements, 'puce').find((x) => `heros/${x.id}` === h.id);
  return p ? { dit: { texte: esc(p.libelle), ...(p.icone ? { icone: d.icone(p.icone) } : {}), ...(p.ton === 'alerte' ? { mal: true as const } : {}) } } : {};
};

/* ───────── la page ───────── */

const PART = 'part/', TOTAL = 'total';
/** Une voie offerte sur la page : son dessin, son nom, son Test, son prix, ce qu'elle fait au survol. */
const voie = (b: Bouton, prise: boolean, d: DessinsDeLHote) => ligneDeListe({
  marque: picto(d.icone(b.dessin ?? COMMERCE.titre.icone), 19), nom: nom({ texte: esc(b.libelle), taille: 'petit' }), precision: esc(b.exige ?? ''), choisie: prise, refus: b.refus,
  fin: b.prix ? `<em class="chiffres">${esc(b.prix)}</em>` : '', ...(b.detail ? { apercu: { nom: b.libelle, texte: b.detail } } : {}),
  ...(b.refus === null ? { attrs: auClavier(ouvre('voie', b.id), prise) } : {}),
});
/** Un porteur à choisir pour le chargement : sa place libre, sa charge ; `auJet`, il se lit seulement. */
const porteur = (b: Bouton, d: DessinsDeLHote, auJet: boolean) => {
  const j = b.jauge;
  return `<div class="porteur${b.presse ? ' pris' : ''}${b.refus === null ? '' : ' ferme'}"${auJet ? '' : b.refus === null ? ` ${auClavier(gesteDuBouton(b), b.presse)}` : ` data-bulle="${esc(b.refus)}"`}><div class="l">${b.dessin ? picto(d.icone(b.dessin), 18, '#5a2a12') : ''}${nom({ texte: esc(b.libelle) })}</div>${j ? `<span class="chiffres">${esc(j.texte)}</span>${enCharge(j)}` : ''}</div>`;
};
/** Une ligne de compte : son libellé et son détail, sa valeur. */
const compte = (p: Puce) => ligne({ libelle: `${esc(p.libelle)}${p.detail ? `<span class="chiffres">${esc(p.detail)}</span>` : ''}`, valeur: esc(p.valeur ?? ''), variante: 'tabulaire', format: 'nombre', etat: p.id === TOTAL ? 'somme' : '' });

/** Les voies que la page montre pleines, ses choses, deux par rang, comptées avec elles ; au-delà, chacune tient sur une ligne et prend la place du pied. */
const VOIES_PLEINES = 4, RANGS_PLEINS = 5;
const estSerree = (e: Entite, voies: number): boolean => voies > VOIES_PLEINES || Math.ceil(de(e.elements, 'entite').length / 2) + voies > RANGS_PLEINS;

/** Les blocs de la page `e`, chacun sous un filet hormis le premier d'une liste et ce qui suit un nombre réglé ;
 *  `auJet`, la quantité est arrêtée : son réglage se retire, le compte la dit. */
function blocs(e: Entite, tenue: { choisi?: string; voie?: Bouton }, auJet: boolean, d: DessinsDeLHote): string {
  const rendus: { html: string; sansFilet?: true; soude?: true }[] = [];
  const articles = de(e.elements, 'entite');
  // Une page qui fait choisir part de sa première chose.
  const choisi = articles.some((a) => a.id === tenue.choisi) ? tenue.choisi : articles.find((a) => !de(a.elements, 'curseur').length)?.id;
  if (articles.length) rendus.push({ sansFilet: true, html: `<div class="lignes${articles.some((a) => de(a.elements, 'curseur').length) ? '' : ' deux'}">${articles.map((a) => article(a, a.id === choisi, d)).join('')}</div>` });
  const table = (classe: string, puces: readonly Puce[]) => { if (puces.length) rendus.push({ html: `<table class="${classe}">${puces.map(compte).join('')}</table>` }); };
  const puces = de(e.elements, 'puce').filter((p) => !p.id.startsWith(PART)), total = puces.some((p) => p.id === TOTAL);
  if (!total) table('faits', puces);
  for (const x of e.elements) {
    if (x.type === 'choix') {
      if (x.valeurs.some((b) => b.jauge)) rendus.push({ html: `<div class="porteurs">${x.valeurs.map((b) => porteur(b, d, auJet)).join('')}</div>` });
      else rendus.push({ html: `<div class="voies${estSerree(e, x.valeurs.length) ? ' serrees' : ''}">${x.valeurs.map((b) => voie(b, b === tenue.voie, d)).join('')}</div>` });
    } else if (x.type === 'curseur' && !x.id.startsWith(PART) && !auJet) {
      rendus.push(x.texte === undefined ? { soude: true, html: `<div class="combien"><span class="r">${esc(x.libelle)}</span>${compter(x, d)}</div>` } : { html: quantite(x, d) });
    } else if (x.type === 'formulaire') rendus.push({ html: dessinerLesElements([x], d) });
  }
  if (tenue.voie?.page?.elements.length) rendus.push({ html: dessinerLesElements(tenue.voie.page.elements, d) });
  if (total) table('compte', puces);
  return rendus.map((b, k) => (b.sansFilet || rendus[k - 1]?.soude ? '' : filet()) + b.html).join('');
}

/** Ce que chacun paie parmi `elements` (`part/<héros>`, `part/total`) : sa part, celle qui se règle entre ses −/+, sur ce
 *  que sa bourse contient ; leur total ; rien sans part. */
export function partsDesBourses(elements: readonly Element[], d: DessinsDeLHote) {
  const parts = elements.filter((x): x is Puce | Curseur => (x.type === 'puce' || x.type === 'curseur') && x.id.startsWith(PART));
  const total = parts.find((p) => p.id === PART + TOTAL);
  const lue = (p: Puce | Curseur) => esc((p.type === 'puce' ? p.valeur : p.texte) ?? '');
  return parts.length ? { icone: d.icone('ressource/bourse'), total: total ? lue(total) : '',
    parts: parts.filter((p) => p !== total).map((p) => ({ heros: p.id.slice(PART.length), nom: esc(p.libelle), part: lue(p), avoir: esc((p.type === 'puce' ? p.detail : p.aide) ?? ''), ...(p.type === 'curseur' && p.refus === null ? { reglage: reglage(p, d) } : {}) })) } : null;
}
/** Les bourses du groupe au pied de la page. */
function bourses(e: Entite, d: DessinsDeLHote): string {
  const qui = partsDesBourses(e.elements, d);
  return qui ? rangeeDeBourses({ ...qui, parts: qui.parts.map((p) => ({ ...p, portrait: d.portrait(p.heros, 'menu') })) }) : '';
}

/** La page `e` de ce que l'on compose ou traite : ses blocs, ses alertes et les bourses à son pied, ses gestes ; sa note,
 *  ou la raison qui les ferme ; `ailleurs`, un autre joueur tient la main. */
function page(e: Entite, tenue: TenueDuCommerce, { auJet, ailleurs, avis }: { auJet: boolean; ailleurs: boolean; avis: string }, d: DessinsDeLHote): string {
  const voies = de(e.elements, 'choix').filter((c) => !c.valeurs.some((b) => b.jauge)).flatMap((c) => c.valeurs);
  const prise = voies.find((b) => b.id === tenue.voie && b.refus === null) ?? voies.find((b) => b.presse) ?? voies.find((b) => b.refus === null);
  const gestes = auJet ? [] : [...(prise && !prise.page ? [prise] : []), ...de(e.elements, 'bouton')], [premier] = gestes;
  const refus = premier?.refus ?? null, note = texte(e, 'note');
  const geste = gestes.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { armee: b === premier && b.refus === null, fermee: b.refus !== null, titre: esc(b.refus ?? '') })).join('');
  const pied = de(e.elements, 'ligne').filter((l) => l.ton === 'alerte').map((l) => `<div>${glose({ texte: esc(l.texte), variante: 'avertissement' })}</div>`).join('') + bourses(e, d);
  return cadre(colonneAuxPlaces('page', {
    tete: `<div class="tete">${titre({ texte: esc(e.nom), cle: 'page' })}${sousTitre({ texte: texte(e, 'sous') })}</div>`,
    corps: avis + blocs(e, { choisi: tenue.choisi, voie: prise }, auJet, d),
    // Une page aux voies nombreuses, où rien ne se paie, leur donne aussi la place du pied.
    ...(pied || !estSerree(e, voies.length) ? { pied } : {}),
    geste: gestes.length > 1 ? `<div class="deux">${geste}</div>` : geste,
    note: refus !== null ? `<div class="note refus">${ailleurs ? sceau(d.icone('navigation/en-ligne'), 'menu') : ''}${glose({ texte: esc(refus), variante: 'avertissement', cle: 'refus' })}</div>` : note && !auJet ? `<div class="note">${glose({ texte: note })}</div>` : '',
  }), { fond: 'parchemin', ruban: texte(e, 'titre'), classe: 'page', attrs: `id="page" data-piece="page" ${place(CADRES.page)}` });
}

/* ───────── l'écran ───────── */

/** Le rail des services d'un lieu, à gauche sous son `ruban` : une plaque chacun, la `note` du lieu à son pied (HTML). */
export const railDesServices = (ruban: string, plaques: readonly string[], note: string): string =>
  cadre(colonneAuxPlaces('colonne-gauche', { corps: plaques.join(''), note: glose({ texte: note }) }),
    { fond: 'bois', ruban, classe: 'rail-des-services', attrs: `id="rail" data-piece="colonne-gauche" ${place(CADRES['colonne-gauche'])}` });

/** Les services de la maison où l'on se tient, au rail : ceux que le `corps` de sa fenêtre offre (`maison/services`), ce
 *  qu'il en dit au pied (`maison/pied`) ; vide sans eux. */
export const servicesDeLaMaison = (corps: readonly Element[], d: DessinsDeLHote): string => {
  const services = corps.find((e): e is Choix => e.type === 'choix' && e.id === 'maison/services');
  return services ? railDesServices(esc(services.libelle),
    services.valeurs.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { armee: b.presse, ...(b.icone ? { icone: d.icone(b.icone) } : {}) })), esc(parmi(corps, 'ligne', 'maison/pied')?.texte ?? '')) : '';
};

/** Le commerce sur ses zones `z` ; la fenêtre qui tient la main (`fenetre.titre`) prend la place du groupe ; sans service, elle
 *  seule sur le décor (le prix d'un billet), vide sans elle. */
export function commerce(z: Zones, d: DessinsDeLHote, { avis = '', decor = '', ...tenue }: TenueDuCommerce & { avis?: string; decor?: string } = {}): string {
  const services = z['commerce.services'] ?? [], [lieu] = z['exploration.lieu'] ?? [], rumeurs = z['commerce.rumeur'] ?? [], [main] = z['commerce.main'] ?? [];
  const ouvert = services.find((s) => s.id === tenue.service) ?? services.find((s) => s.elements.length);
  const [titreDuJet] = z['fenetre.titre'] ?? [], auJet = !!titreDuJet;
  if (!lieu || !ouvert) return auJet ? `<div class="commerce">${ecran({ nom: titreDuJet.texte, classe: COMMERCE.classe, decor, cadres: fenetreDeCombat(z, d) })}</div>` : '';
  const scene = de(ouvert.elements, 'entite'), offres = scene.filter(estOffre);
  // Ce qui s'ouvre à la page : le choix tenu, l'achat composé, le premier qui en ouvre une ; sinon la page du service.
  const ouvrables = [...offres, ...scene.filter((e) => !estOffre(e)).flatMap((e) => de(e.elements, 'entite'))].filter((e) => e.page);
  const objet = ouvrables.find((e) => e.id === tenue.choisi) ?? offres.find(composee) ?? ouvrables[0];
  const choisi = ouvert.page ? tenue.choisi ?? objet?.id : objet?.id;
  const feuille = objet?.page ?? ouvert.page;

  // À l'achat, un porteur ne se montre que chargé, et les offres se déplient ; à la vente, elles se replient sous eux ; au
  // Marchandage, seul ce dont on traite reste.
  const auLot = !!objet && !estOffre(objet), porte = (e: Entite) => !estOffre(e) && !!parmi(e.elements, 'jauge', 'charge');
  const charges = scene.filter((e) => porte(e) && de(e.elements, 'entite').length);
  const montres = auJet ? scene.filter((e) => e === objet || de(e.elements, 'entite').some((l) => l === objet)) : scene.filter((e) => !offres.length || auLot || !porte(e) || charges.includes(e));
  const depliee = (e: Entite) => auJet || (!auLot && (!charges.length || e === objet));
  const hotes = montres.map((e) => hoteDuCommerce(e, choisi, d, { depliee: depliee(e), auJet })).join('');

  const rail = services.length > 1 ? railDesServices(texte(lieu, 'services') || COMMERCE.cadres[0].ruban,
    services.map((s) => plaque(esc(s.nom), s === ouvert ? 'aria-pressed="true"' : `${s.elements.length || s.page ? ouvre('service', s.id) : ''} aria-pressed="false"`, { ...(s.icone ? { icone: d.icone(s.icone) } : {}), armee: s === ouvert })), texte(lieu, 'pied')) : '';
  const nouvelle = rumeurs.length && !main && !auJet ? `<div id="rumeur" class="parchemin" data-piece="note" ${place(CADRES.note)}><i class="clou"></i>${rumeurs.map((r) => `<div class="r">${esc(r.libelle)}</div><p data-texte="rumeur">${esc(r.valeur ?? '')}</p>`).join('')}</div>` : '';
  const tenant = main ? cadre(`${medaillon(d.icone('navigation/en-ligne'), { taille: 'moyen' })}<div>${nom({ texte: esc(main.nom), taille: 'grand', cle: 'main' })}<span class="rubrique">${auxSeparateurs(parmi(main.elements, 'ligne', 'sous')?.texte ?? '')}</span></div>`, { fond: 'bois', attrs: `id="main" data-piece="note" ${place(CADRES.note)}` }) : '';
  const fermer = de(z['fenetre.gestes'] ?? [], 'bouton').find((b) => b.id.startsWith('fenetreFermer'));
  return `<div class="commerce">${ecran({
    nom: lieu.nom, classe: COMMERCE.classe, decor,
    cadres: [
      cartoucheAuTitre({ icone: d.icone(lieu.icone ?? COMMERCE.titre.icone), nom: esc(lieu.nom), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"', sous: texte(lieu, 'sous') }),
      rail, nouvelle,
      `<div id="scene-du-commerce" data-piece="hotes" ${place(CADRES.hotes)}>${defile(hotes, { liste: true })}</div>`,
      feuille ? page(feuille, { ...tenue, choisi }, { auJet, ailleurs: !!main, avis }, d) : '',
      tenant, auJet ? fenetreDeCombat(z, d) : bandeauDesHeros(z['groupe.heros'] ?? [], d, '', (h) => ditDuHeros(lieu, h, d)),
      fermer && !auJet ? retour(esc(fermer.libelle), d.icone(fermer.icone ?? 'interface/sortir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(fermer)}`) : '',
    ].join(''),
  })}</div>`;
}
