/**
 * La nuit au kit (MyEdO/game#7160, #4411, #6497) : la halte, l'auberge, le bord, et les jeux de sa salle. Au cartouche la
 * nuit et sa date ; à gauche la carte de la maison ou ses services ; ce qu'on fait de sa soirée, dans la scène ; à droite
 * qui dort où et la note, ou la page du jeu et sa mise ; ce que chacun mange, sur sa case du bandeau. Chaînes HTML que
 * dessinent `nuit.css` et `scene.css`.
 */
import type { ZonesDeLEcran, ZonesDeLaSuite } from '../../src/hote/ecran';
import type { Bouton, Choix, Element, Entite, Formulaire, Ligne, Puce, Saisie } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { ditDuHeros, partsDesBourses, railDesServices } from './commerce';
import { decorDeLaNuit } from './decorDeLaNuit';
import { CADRES, cartoucheAuTitre, colonneAuxPlaces, ecran, place } from './ecran';
import {
  bouton,
  dansLaCarte,
  designe,
  dessinerLesElements,
  gesteDuBouton,
  journalAuPied,
  plaqueDuFormulaire,
  saisie,
  saisieALaPlace,
  type DessinsDeLHote,
} from './elements';
import { bourse, cartouche } from './figures';
import type { Gabarit } from './gabarits';
import { cadre, esc, moinsPlus, picto, plaque, retour, rond } from './kit';
import { auxSeparateurs, filet } from './listes';
import { sceau } from './marques';
import { segments } from './saisies';
import { poste } from './scene';
import { glose, ligne, nom, rubrique, sousTitre, titre } from './textes';
import { friseDuTrajet } from './trajet';

/** Le gabarit de la nuit. */
export const NUIT = {
  cadres: [
    { role: 'cartouche', ruban: '', zones: ['fenetre.titre', 'fenetre.corps'] },
    { role: 'colonne-gauche', ruban: 'La nuit et le repas', zones: ['fenetre.corps'] },
    { role: 'colonne-droite', ruban: 'La nuit', zones: ['fenetre.etape', 'fenetre.reglages', 'fenetre.corps', 'groupe.heros', 'groupe.gestes', 'fenetre.gestes'] },
    { role: 'page', ruban: 'La partie', zones: ['fenetre.corps', 'fenetre.gestes'] },
    { role: 'frise', ruban: '', zones: ['fenetre.corps'] },
  ],
  socle: ['groupe.heros'], geste: 'fenetre.gestes', classe: 'lieu',
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même de la nuit. */
const MOTS = { services: 'Services de la maison', dormeurs: 'Qui dort où', jouera: 'La nuit jouera', table: 'À la table', sur: 'sur' };

/** Ce que l'écran tient hors de la partie : la table de jeu ouverte, le formulaire de celui qui y joue. */
export interface TenueDeLaNuit { table?: string; joueur?: string }
type Zones = Partial<ZonesDeLEcran & ZonesDeLaSuite>;

type DuType<T extends Element['type']> = Extract<Element, { type: T }>;
const de = <T extends Element['type']>(es: readonly Element[], type: T) => es.filter((e): e is DuType<T> => e.type === type);
const ligneDe = (es: readonly Element[], id: string) => de(es, 'ligne').find((l) => l.id === id);
const estUnChoix = (e: Element): e is Choix => e.type === 'choix' || e.type === 'liste';
const portraitDe = (e: Entite) => de(e.elements, 'portrait')[0]?.combattant ?? '';
/** Les rubriques d'une ligne : son nom à gauche. */
const lab = (texte: string) => `<span class="lab rubrique">${esc(texte)}</span>`;

/* ───────── la maison ───────── */

/** La carte de la maison : qui reçoit, ce qu'il dit, ses offres et leur prix, la prise en or, ses avis ; rien sans offre. */
function maison(corps: readonly Element[], moment: Ligne | undefined, d: DessinsDeLHote): string {
  const offres = de(corps, 'puce').filter((p) => p.id.startsWith('repos/offre/'));
  if (!offres.length) return '';
  const hote = de(corps, 'ligne').find((l) => l.id.startsWith('repos/qualite/'));
  const risques = offres.filter((o) => o.ton === 'alerte' && o.detail).map((o) => `${o.libelle} : ${o.detail}`);
  const avis = [...de(corps, 'ligne').filter((l) => l.id.startsWith('repos/avis/')).map((l) => l.texte), ...risques];
  return cadre(colonneAuxPlaces('colonne-gauche', {
    ...(hote ? { tete: cartouche({ icone: d.icone('repos/chope'), nom: esc(hote.texte), sous: esc(hote.detail ?? '') }) } : {}),
    corps: `${moment ? `<p class="dit">${esc(moment.texte)}</p>` : ''}
    <div class="offres">${offres.map((o) => {
      const [libelle, ...precision] = o.libelle.split(' · ');
      return `<span class="l rubrique">${o.dessin ? picto(d.icone(o.dessin), 17) : ''}${esc(libelle)}</span><span class="q rubrique">${esc(precision.join(' · '))}</span><b class="prix-de-la-maison chiffres${o.prise ? ' prise' : ''}">${esc(o.valeur ?? '')}</b>`;
    }).join('')}</div>
    ${avis.map((a) => `<div class="avis">${picto(d.icone('etat/hemorragique'), 14)}<span class="rubrique">${esc(a)}</span></div>`).join('')}`,
  }), { fond: 'bois', ruban: NUIT.cadres[1].ruban, attrs: `id="maison" data-piece="colonne-gauche" ${place(CADRES['colonne-gauche'])}` });
}

/** Les places de la soirée dans la scène, leur centre et leur haut, dans l'ordre de ce qui s'y fait. */
const PLACES_DE_LA_SOIREE = {
  salle: [[470, 290], [660, 390], [800, 250], [640, 40], [490, 430]],
  table: [[470, 170], [690, 170], [690, 330], [690, 30], [530, 30], [480, 380]],
} as const;
/** Ce qu'on fait de sa soirée (`soiree/<id>`), chacun à sa place de la scène : ses tenants, son nom, ce qu'il demande. */
const soiree = (corps: readonly Element[], places: keyof typeof PLACES_DE_LA_SOIREE, d: DessinsDeLHote): string =>
  de(corps, 'entite').filter((e) => e.id.startsWith('soiree/')).map((e, k) => {
    const [x, y] = PLACES_DE_LA_SOIREE[places][k];
    return poste({
      nom: esc(e.nom), sous: auxSeparateurs(ligneDe(e.elements, 'sous')?.texte ?? ''), icone: d.icone(e.icone ?? 'navigation/repos'),
      tenants: de(e.elements, 'portrait').map((p) => d.portrait(p.combattant, 'moyen')), vise: de(e.elements, 'bouton').some((b) => b.presse),
      attrs: `data-piece="${esc(e.id)}" data-mobile style="left:${x}px;top:${y}px"`,
    });
  }).join('');

/* ───────── qui dort où ───────── */

/** Un réglage des dormeurs `cle` (le couchage, la pitance) : une rangée par valeur offerte, chaque héros qui peut la
 *  prendre en portrait, éteint s'il ne la tient pas ; combien elle en prend au bout. */
function rangees(heros: readonly Entite[], cle: string, d: DessinsDeLHote): string {
  const rangs = new Map<string, { h: Entite; v: Bouton }[]>();
  for (const h of heros) {
    for (const v of h.elements.filter(estUnChoix).filter((c) => c.id === cle).flatMap((c) => c.valeurs)) {
      const rang = v.detail ?? v.libelle;
      rangs.set(rang, [...(rangs.get(rang) ?? []), { h, v }]);
    }
  }
  return [...rangs].map(([rang, ici]) => {
    const jauge = ici.find(({ v }) => v.jauge)?.v.jauge;
    return `<div class="couche">${lab(rang)}<div class="places" data-zone="groupe.heros">${ici.map(({ h, v }) =>
      `<button type="button" class="dormeur" ${gesteDuBouton(v)} aria-label="${esc(`${h.nom} : ${v.libelle}`)}" aria-pressed="${v.presse}" data-bulle="${esc(`${h.nom} : ${v.refus ?? v.libelle}`)}"${v.refus !== null ? ' disabled' : ''}>${d.portrait(portraitDe(h), 'petit')}</button>`).join('')}</div>${jauge ? `<i>${esc(jauge.texte)}</i>` : ''}</div>`;
  }).join('');
}

/** Ce qui se règle pour la nuit entière (l'abri), en segments. */
const reglage = (c: Choix): string => `<div class="abri">${lab(c.libelle)}${segments(c.valeurs.map((v) => [v.id, esc(v.libelle), v.refus] as const), c.valeurs.find((v) => v.presse)?.id ?? '', (id) => {
  const v = c.valeurs.find((x) => x.id === id)!;
  return `${gesteDuBouton(v)}${v.refus === null && v.exige ? ` data-bulle="${esc(`${v.libelle} : ${v.exige}`)}"` : ''}`;
})}</div>`;

/** Les ids de `fenetre.corps` que l'écran dessine à leur place ; le reste se lit au pied des couchages. */
const PLACES_AILLEURS = ['scene/', 'voyage/', 'soiree/', 'maison/', 'repos/', 'taverne/', 'part/'];
/** Une case du bandeau garde ses réglages jusqu'à quatre héros ; au-delà, ils se lisent en rangées. */
const CASES = 4;

/** Ce que chaque héros règle sur sa case du bandeau : sa pitance. */
const surSaCase = (h: Entite, d: DessinsDeLHote): string => h.elements.filter((e) => !dansLaCarte(e) && e.type !== 'puce' && !(estUnChoix(e) && e.id === 'couchage')).map((e) => (estUnChoix(e)
  ? `<div class="pitance">${lab(e.libelle)}${e.valeurs.map((v) => bouton(v, d, 'petite')).join('')}</div>` : dessinerLesElements([e], d))).join('');

/** Le panneau de la nuit : ses réglages, qui dort où, le temps qu'il fera, ce que la nuit jouera, qui paie ; la note et le
 *  geste au pied. */
function dortoir(z: Zones, avis: string, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], heros = z['groupe.heros'] ?? [], reglages = z['fenetre.reglages'] ?? [];
  const lits = rangees(heros, 'couchage', d);
  const equipement = de(corps, 'entite').filter((e) => e.id.startsWith('repos/equipement/')).map((e) =>
    `<div class="couche">${lab(e.nom)}<div class="places">${de(e.elements, 'portrait').map((p) => d.portrait(p.combattant, 'petit')).join('')}</div><i>${esc(ligneDe(e.elements, 'effet')?.texte ?? '')}</i></div>`).join('');
  const temps = ligneDe(corps, 'repos/temps'), note = ligneDe(corps, 'repos/note');
  const jouera = de(corps, 'puce').filter((p) => p.id.startsWith('repos/jouera/')), parts = partsDesBourses(corps, d);
  const reste = corps.filter((e) => !PLACES_AILLEURS.some((p) => e.id.startsWith(p)));
  const gestes = (z['fenetre.gestes'] ?? []).filter((g) => !g.id.startsWith('fenetreFermer'));
  const [geste, ...autres] = gestes;
  return cadre(colonneAuxPlaces('colonne-droite', {
    corps: `${avis}${dessinerLesElements(z['fenetre.etape'] ?? [], d)}${reglages.map((e) => (estUnChoix(e) ? reglage(e) : dessinerLesElements([e], d))).join('')}
    ${lits ? rubrique({ texte: MOTS.dormeurs }) + lits : ''}${equipement}
    ${heros.length > CASES ? rubrique({ texte: esc(heros.flatMap((h) => h.elements.filter(estUnChoix)).find((c) => c.id === 'pitance')?.libelle ?? '') }) + rangees(heros, 'pitance', d) : ''}
    ${temps ? `<div class="temps-de-la-nuit">${sceau(d.icone(temps.ton === 'alerte' ? 'meteo/neige' : 'meteo/beau'))}<span>${esc(temps.texte)}</span></div>` : ''}
    ${lits ? filet({ fondu: true }) : ''}
    ${jouera.length ? `<div class="jouera">${lab(MOTS.jouera)}${jouera.map((p) => `<span class="jet" data-bulle="${esc(p.libelle)}">${rond(d.icone(p.icone ?? 'navigation/des'), esc(p.libelle), '', 'menu', { arme: true, marque: true })}${esc(p.valeur ?? '')}</span>`).join('')}</div>` : ''}
    ${parts ? bourse(parts) : ''}${dessinerLesElements([...reste, ...(z['groupe.gestes'] ?? [])], d)}${journalAuPied(z['journal.lignes'] ?? [], d)}${dessinerLesElements(autres, d)}
    ${note ? `<div class="note-de-la-nuit" ${designe('ligne', note.id, note.ton)}>${auxSeparateurs(note.texte)}</div>` : ''}`,
    ...(geste ? { geste: geste.type === 'bouton' ? plaque(esc(geste.libelle), gesteDuBouton(geste), { armee: geste.refus === null, fermee: geste.refus !== null, titre: esc(geste.refus ?? ''), icone: d.icone('temps/nuit') }) : dessinerLesElements([geste], d) } : {}),
  }), { fond: 'bois', ruban: NUIT.cadres[2].ruban, attrs: `id="dortoir" data-piece="colonne-droite" ${place(CADRES['colonne-droite'])}` });
}

/* ───────── la partie d'un jeu de la maison ───────── */

/** La pile de pièces d'une mise. */
const PILE = `<svg width="38" height="34" viewBox="0 0 38 34">${[28, 23, 18, 13].map((y) => `<ellipse cx="15" cy="${y}" rx="12" ry="4.200" fill="#c9a44c" stroke="#5d4313" stroke-width="1"/>`).join('')}<ellipse cx="28" cy="27" rx="8" ry="3" fill="#c9a44c" stroke="#5d4313" stroke-width="1"/></svg>`;
type Nombre = Extract<Saisie, { type: 'saisieNombre' }>;
/** Le nombre `s` réglé entre ses −/+ (`data-pas`), le chiffre dans son `unite` ; `mise`, la somme posée sur la table. */
function nombre(s: Nombre, d: DessinsDeLHote, mise: boolean): string {
  const chiffre = `<output${mise ? ' data-unite="sc"' : ''}>${s.valeur}${mise ? ' sc' : ''}</output>`, [moins, plus] = [d.icone('interface/retirer'), d.icone('interface/ajouter')];
  const [ouvreMoins, ouvrePlus] = [s.valeur > s.min, s.valeur < s.max], valeur = `<input type="hidden" value="${s.valeur}" min="${s.min}" max="${s.max}">`;
  return saisieALaPlace(s, mise
    ? `<div class="mise" data-bulle="${esc(s.libelle)}">${rond(moins, 'Moins', `data-pas="${-s.pas}"`, 'petit', { ferme: !ouvreMoins })}<div class="somme">${PILE}<b>${chiffre}</b></div>${rond(plus, 'Plus', `data-pas="${s.pas}"`, 'petit', { ferme: !ouvrePlus })}</div>${valeur}`
    : `<span class="rubrique">${esc(s.libelle)}</span>${moinsPlus(`<b class="chiffres">${chiffre}</b>`, { dessins: { moins, plus }, attrsMoins: `data-pas="${-s.pas}"`, attrsPlus: `data-pas="${s.pas}"`, moins: ouvreMoins, plus: ouvrePlus })}${valeur}`);
}

/** Le héros que joue le formulaire `f` : la valeur fixe de `heroId`. */
const joueurDe = (f: Formulaire): string => String(f.champs.flatMap((c) => (c.type === 'fixe' && c.nom === 'heroId' ? [c.valeur] : []))[0] ?? '');

/** Le jeu ouvert à la salle : sa table, le formulaire de celui qui y joue. */
function jeuOuvert(corps: readonly Element[], tenue: TenueDeLaNuit): { tables: Entite[]; table?: Entite; formulaires: Formulaire[]; f?: Formulaire } {
  const tables = de(corps, 'entite').filter((e) => e.id.startsWith('taverne/jeu/'));
  const table = tables.find((t) => t.id === tenue.table) ?? tables.find((t) => t.elements.length) ?? tables[0];
  const formulaires = de(table?.elements ?? [], 'formulaire');
  return { tables, table, formulaires, f: formulaires.find((x) => x.id === tenue.joueur) ?? formulaires.find((x) => x.refus === null) ?? formulaires[0] };
}

/** La page du jeu ouvert : son nom et sa règle, les autres jeux, ceux qui sont à la table, le jeu réglé de celui qui y
 *  joue ; sa mise au pied, le geste qui l'assied. */
function partie(z: Zones, tenue: TenueDeLaNuit, avis: string, d: DessinsDeLHote): string {
  const corps = z['fenetre.corps'] ?? [], heros = z['groupe.heros'] ?? [], bilan = ligneDe(corps, 'taverne/bilan');
  const { tables, table, formulaires, f } = jeuOuvert(corps, tenue);
  const objet = f?.champs.find((c): c is Extract<Saisie, { type: 'saisieObjet' }> => c.type === 'saisieObjet');
  const nombres = objet?.champs.filter((c): c is Nombre => c.type === 'saisieNombre') ?? [], [mise, ...comptes] = nombres;
  const assis = de(table?.elements ?? [], 'entite');
  const siege = (qui: string, nomme: string, role: string, choisi: boolean, attrs = '') => `<${attrs ? 'button type="button"' : 'div'} class="siege"${attrs ? ` ${attrs} aria-pressed="${choisi}"` : ''}>${d.portrait(qui, 'moyen', choisi)}${nom({ texte: esc(nomme), taille: 'petit' })}${role ? `<span class="rubrique">${esc(role)}</span>` : ''}</${attrs ? 'button' : 'div'}>`;
  const joueurs = formulaires.flatMap((x) => {
    const id = joueurDe(x), h = heros.find((e) => portraitDe(e) === id);
    return [siege(id, h?.nom ?? '', ligneDe(assis.find((e) => portraitDe(e) === id)?.elements ?? [], 'role')?.texte ?? '', x === f, formulaires.length > 1 ? `data-nuit-joueur="${esc(x.id)}"` : '')];
  });
  const autour = assis.filter((e) => !formulaires.some((x) => joueurDe(x) === portraitDe(e))).map((e) => siege(portraitDe(e), e.nom, ligneDe(e.elements, 'role')?.texte ?? '', false));
  const puces = de(table?.elements ?? [], 'puce'), regle = table && ligneDe(table.elements, 'regle');
  const reglages = objet?.champs.filter((c) => c.type !== 'saisieNombre') ?? [];
  const page = colonneAuxPlaces('page', {
    tete: table ? `${titre({ texte: esc(table.nom), cle: 'jeu' })}${sousTitre({ texte: auxSeparateurs(ligneDe(table.elements, 'sous')?.texte ?? '') })}` : '',
    corps: `${avis}${bilan ? glose({ texte: esc(bilan.texte) }) : ''}${regle ? `<p>${esc(regle.texte)}</p>` : ''}
    ${tables.length > 1 ? `<div class="autres">${tables.map((t) => plaque(esc(t.nom), `data-nuit-table="${esc(t.id)}" aria-pressed="${t === table}"`, { armee: t === table, taille: 'petite', ...(t.icone ? { icone: d.icone(t.icone) } : {}) })).join('')}</div>` : ''}
    ${joueurs.length ? `${filet()}${rubrique({ texte: MOTS.table })}<div class="sieges">${joueurs.join('')}${autour.join('')}</div>` : ''}
    ${objet && objet.libelle ? `<div class="au-jeu rubrique">${auxSeparateurs(objet.libelle)}</div>` : ''}${reglages.map(saisie).join('')}${f?.refus ? glose({ texte: esc(f.refus), variante: 'avertissement' }) : ''}`,
    ...(mise ? { pied: `<div class="enjeu">${nombre(mise, d, true)}<div class="compte">${puces.length ? `<table>${puces.map((p) => ligne({ libelle: esc(p.libelle), valeur: esc(p.valeur ?? ''), variante: 'tabulaire', format: 'nombre' })).join('')}</table>` : ''}${comptes.map((c) => nombre(c, d, false)).join('')}</div></div>` } : {}),
    ...(f ? { geste: plaqueDuFormulaire(f, { armee: true, icone: d.icone('navigation/des') }) } : {}),
  });
  const contenu = f
    ? `<form ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${f.champs.filter((c) => c !== objet).map(saisie).join('')}${objet ? saisieALaPlace(objet, page) : page}</form>` : page;
  return cadre(contenu, { fond: 'parchemin', ruban: NUIT.cadres[3].ruban, classe: 'page', attrs: `id="partie" data-piece="page" ${place(CADRES.page)}` });
}

/* ───────── l'écran ───────── */

/** L'écran de la nuit sur ses zones `z` (`NUIT`), sur le `decor` que l'hôte peint ; `jeux`, la salle ouvre ses tables. */
export function nuit(z: Zones, d: DessinsDeLHote, { avis = '', decor = '', jeux = false, ...tenue }: TenueDeLaNuit & { avis?: string; decor?: string; jeux?: boolean } = {}): string {
  const corps = z['fenetre.corps'] ?? [], couches = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage ?? [];
  const nomme = (z['fenetre.titre'] ?? []).map((l) => l.texte).join(' · '), moment = ligneDe(corps, 'scene/moment');
  const date = ['scene/jour', 'scene/date'].flatMap((id) => ligneDe(corps, id)?.texte ?? []).join(' · '), ciel = de(corps, 'puce').find((p) => p.id === 'scene/ciel');
  const aTable = jeux || corps.some((e) => e.id.startsWith('taverne/jeu/'));
  const services = corps.filter(estUnChoix).find((c) => c.id === 'maison/services');
  const gauche = services
    ? railDesServices(services.libelle || MOTS.services, services.valeurs.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { armee: b.presse, ...(b.icone ? { icone: d.icone(b.icone) } : {}) })), esc(ligneDe(corps, 'maison/pied')?.texte ?? ''))
    : maison(corps, moment, d);
  const fermer = de(z['fenetre.gestes'] ?? [], 'bouton').find((b) => b.id.startsWith('fenetreFermer'));
  const lieu: Entite = { type: 'entite', id: 'nuit', nom: nomme, ton: 'neutre', elements: de(corps, 'puce').filter((p): p is Puce => p.id.startsWith('maison/dit/')).map((p) => ({ ...p, id: p.id.slice('maison/dit/'.length) })) };
  const heros = z['groupe.heros'] ?? [], { f } = jeuOuvert(corps, tenue), joueur = f && joueurDe(f);
  return `<div class="nuit" data-salle="${aTable ? 'table' : 'nuit'}">${ecran({
    nom: nomme, classe: NUIT.classe, decor: decor || d.paysage(couches),
    cadres: [
      cartoucheAuTitre({ icone: d.icone(couches.includes('halte-feu') ? 'temps/nuit' : 'repos/lit'), nom: esc(nomme), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"',
        sous: [auxSeparateurs(date), ...(ciel ? [`${ciel.icone ? picto(d.icone(ciel.icone), 13, '#c9b995') : ''} ${esc(ciel.libelle)}`] : [])] }),
      moment && !gauche ? `<div id="recit" data-piece="recit" ${place(CADRES.recit)}>${moment.detail ? rubrique({ texte: auxSeparateurs(moment.detail) }) : ''}<p class="ombre" data-texte="recit">${esc(moment.texte)}</p></div>` : '',
      gauche, soiree(corps, aTable ? 'table' : 'salle', d), friseDuTrajet(corps),
      aTable ? partie(z, tenue, avis, d) : dortoir(z, avis, d),
      bandeauDesHeros(heros, d, '', (h) => ({ ...ditDuHeros(lieu, h, d), ...(joueur ? { choisi: portraitDe(h) === joueur } : {}), ...(heros.length > CASES ? {} : { suite: surSaCase(h, d) }) })),
      fermer ? retour(esc(fermer.libelle), d.icone(fermer.icone ?? 'interface/sortir'), `data-piece="retour" ${place(CADRES.retour)} ${gesteDuBouton(fermer)}${fermer.refus !== null ? ` disabled data-bulle="${esc(fermer.refus)}"` : ''}`) : '',
    ].join(''),
  })}</div>`;
}

/** Le décor de la nuit que disent les zones : la taverne, le campement, la salle selon sa qualité ; vide en mer, dont la
 *  scène porte son paysage. */
function decorDuPanneau(corps: readonly Element[], jeux: boolean): string {
  if (jeux) return decorDeLaNuit('taverne');
  const couches = de(corps, 'paysage').find((e) => e.id === 'scene/paysage')?.paysage ?? [];
  if (couches.includes('halte-feu')) return decorDeLaNuit('bivouac');
  if (!couches.includes('halte-toit')) return '';
  return decorDeLaNuit(corps.some((e) => e.id === 'repos/qualite/pietre') ? 'pietre' : corps.some((e) => e.id === 'repos/qualite/grande') ? 'grande' : 'normale');
}

/** La nuit que tient le panneau `disposition` de l'hôte ; vide pour tout autre. */
export function nuitDuPanneau(z: Zones, d: DessinsDeLHote, disposition: string | undefined, avis: string, tenue: TenueDeLaNuit = {}): string {
  const jeux = disposition === 'jeuxDeTaverne';
  if (!jeux && disposition !== 'repos') return '';
  return nuit(z, d, { ...tenue, avis, jeux, decor: decorDuPanneau(z['fenetre.corps'] ?? [], jeux) });
}
