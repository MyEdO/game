/**
 * Le carnet d'enquête (#4411, MyEdO/game#7160) : les zones `carnet.*` de l'hôte (`zonesDuCarnet` de
 * `src/hote/ecran/carnet.ts`) posées aux rôles du gabarit `carnet` : le cartouche, le rail des affaires et des documents remis,
 * la page de l'affaire ouverte, ses indices et leurs lectures, la dernière en tête ; les objectifs et les Ambitions du
 * groupe (`objectif/<id>`, `ambition/<id>`, `carnetEnVue` de `src/noyau/campagne.ts`) sous leur rubrique du rail, chacun
 * à son titre ; l'objectif ouvert en trois blocs, son récit, son contrat et son lieu, puis son intrigue s'il en porte une
 * (MyEdO/game#7489) ; l'Ambition ouverte, son avancement,
 * ses étapes en liste cochée et le geste qui la change (MyEdO/game#7024 ; MyEdO/game#7025) ; le choix d'une Ambition
 * (`choix/<emplacement>`), une carte par Ambition offerte (MyEdO/game#7315) ; les rumeurs entendues (`rumeur/<id>`) sous
 * leur rubrique (MyEdO/game#7128). Chaînes HTML que dessine `carnet.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Entite, Ligne, Puce } from '../../src/hote/elements';
import { CADRES, cartoucheAuTitre, ecran, place } from './ecran';
import { TEINTE, designe, gesteDuBouton, presse, type DessinsDeLHote } from './elements';
import type { Gabarit } from './gabarits';
import { cadre, croix, esc, plaque, ruban } from './kit';
import { auxSeparateurs, filet, ligneDeListe, puce } from './listes';
import { defile, prose } from './pages';
import { etiquette, glose, ligne, nom, pluriel, rubrique, sousTitre, titre } from './textes';

/** Le gabarit du carnet : le titre au cartouche, le rail des affaires et des documents remis, la page de l'affaire
 *  ouverte. */
export const CARNET = {
  titre: { icone: 'navigation/compendium', zone: 'carnet.titre' },
  cadres: [
    { role: 'colonne-gestion', ruban: 'En cours', zones: ['carnet.affaires', 'carnet.documents'] },
    { role: 'affaire', ruban: '', zones: ['carnet.affaires'] },
  ],
  socle: [],
} as const satisfies Gabarit;

/** Ce que le kit écrit lui-même au carnet. */
export const MOTS = {
  sous: 'Affaires, objectifs et ambitions',
  affaires: 'Affaires',
  epingles: 'Épinglés',
  documents: 'Documents remis',
  relire: 'Un document remis se relit ici',
  derniere: 'Dernière lecture',
  precedentes: 'Lectures précédentes',
  annonces: 'Annonces',
  objectifs: 'Objectifs',
  finis: 'Terminés',
  ambitions: 'Ambitions',
  jauges: 'Compagnie',
  rumeurs: 'Rumeurs',
  change: 'Ce que cela change',
  contrat: 'Contrat',
  leviers: 'Leviers',
  pese: 'Ce qui pèse',
  actes: 'Actes',
  franchies: 'franchies',
  aFranchir: 'À franchir',
  accomplie: 'Accomplie',
  changer: 'Changer',
};

/** Les indices de l'affaire `a` (`indice/<id>`). */
export const indicesDe = (a: Entite) => a.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('indice/'));
/** Le bouton `id` parmi les éléments de `e`. */
export const boutonDe = (e: Entite, id: string) => e.elements.find((x): x is Bouton => x.type === 'bouton' && x.id === id);
/** Le texte de la ligne `id` parmi les éléments de `e`. */
export const texteDe = (e: Entite, id: string) => e.elements.find((x): x is Ligne => x.type === 'ligne' && x.id === id)?.texte;

/** Les lectures d'un indice, la dernière en tête : par stade, le titre du document qu'il croise (`titre/<stade>`), sa prose
 *  (`lecture/<stade>`) et le texte de ce document, que porte sa `page`. */
export function lecturesDe(i: Entite): { titre: string | undefined; textes: (string | undefined)[] }[] {
  const lignes = i.elements.filter((e): e is Ligne => e.type === 'ligne' && /^(lecture|titre)\//.test(e.id));
  return [...new Set(lignes.map((l) => l.id.slice(l.id.indexOf('/') + 1)))].map((s) => {
    const [lue, doc] = ['lecture', 'titre'].map((p) => lignes.find((l) => l.id === `${p}/${s}`));
    return { titre: doc?.texte, textes: [lue?.texte, doc?.page && texteDe(doc.page, 'texte')] };
  });
}

/** Les lectures d'un indice (`lecturesDe`), chacune titrée par son document, lue en paragraphes (`prose`), les précédentes
 *  atténuées sous leur rubrique. */
function lectures(i: Entite): string {
  const lues = lecturesDe(i).map(({ titre: doc, textes }, k) =>
    `<div class="lu${k ? ' attenue' : ''}">${doc === undefined ? '' : `<div class="tete">${nom({ texte: esc(doc) })}</div>`}${prose(textes.map((x) => x ?? ''), 'lecture')}</div>`);
  if (!lues.length) return '';
  return defile(`<div class="lectures"><div>${rubrique({ texte: MOTS.derniere })}${lues[0]}</div>${lues.length > 1 ? `<div>${rubrique({ texte: MOTS.precedentes })}${lues.slice(1).join('')}</div>` : ''}</div>`, { liste: true });
}

/** Un indice de l'affaire ouverte : son nom, ses puces en étiquettes (à la teinte de leur ton, `nouveau` à la cire), le
 *  bouton qui l'épingle, puis ses lectures. */
function indice(i: Entite, d: DessinsDeLHote): string {
  const puces = i.elements.filter((e): e is Puce => e.type === 'puce').map((p) => etiquette({ texte: esc(p.valeur === null ? p.libelle : `${p.libelle} : ${p.valeur}`), teinte: p.id === 'nouveau' ? 'cire' : TEINTE[p.ton] })).join('');
  const epingle = boutonDe(i, 'epingle');
  return `<div class="indice" ${designe('entite', i.id, i.ton)}>${nom({ texte: esc(i.nom), taille: 'grand' })}${puces}${epingle ? plaque(esc(epingle.libelle), gesteDuBouton(epingle), { icone: d.icone('outil-de-carte/epingle'), armee: epingle.presse, taille: 'petite' }) : ''}</div>${lectures(i)}`;
}

/** Les puces `p` de l'entrée `e`. */
export const pucesDe = (e: Entite) => e.elements.filter((x): x is Puce => x.type === 'puce');

/** Les puces valuées `puces`, en lignes libellé-valeur. */
const enLignes = (puces: readonly Puce[]): string => puces.filter((p) => p.valeur !== null).map((p) => ligne({ libelle: esc(p.libelle), valeur: esc(p.valeur ?? ''), cle: p.id })).join('');

/** L'intrigue (`intrigue`) d'un objectif, sous son nom, en quatre blocs, chacun absent sans rien à dire : sa cible, où elle
 *  en est et la réponse attendue ; les leviers connus (`levier/<n>`), leur tactique et leur contrecoup dessous, leur DR au
 *  bout ; ce qui pèse, modificateurs (`modificateur/<n>`) et rivaux ; les actes (`acte/<id>`). Un levier sourd, un acte refusé
 *  pâlissent et disent leur raison sous leur nom. MyEdO/game#7489 */
function intrigue(i: Entite): string {
  const puces = pucesDe(i);
  const cible = puces.find((p) => p.id === 'cible');
  const pese = puces.filter((p) => p.id === 'rivaux' || p.id.startsWith('modificateur/'));
  const devinee = texteDe(i, 'devinee');
  const chiffres = (p: Puce) => `<em class="chiffres">${esc(p.valeur ?? '')}</em>`;
  const entites = (prefixe: string, refus: string) => i.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith(prefixe)).map((e) => {
    const raison = texteDe(e, refus);
    const siennes = pucesDe(e);
    const dr = siennes.find((p) => p.id === 'dr');
    const dessous = siennes.filter((p) => p !== dr).map((p) => (p.id === 'tactique' ? p.valeur : `${p.libelle} ${p.valeur}`)).concat(raison ?? []);
    return ligneDeListe({ marque: puce(), nom: esc(e.nom), precision: auxSeparateurs(dessous.join(' · ')), refus: raison, fin: dr ? chiffres(dr) : '', attrs: designe('entite', e.id, e.ton) });
  });
  const bloc = (texte: string, lignes: string[]) => (lignes.length ? `<section class="bloc">${rubrique({ texte })}${lignes.join('')}</section>` : '');
  return `<div class="intrigue">${nom({ texte: esc(i.nom), taille: 'grand' })}<div class="blocs">${[
    cible ? `<section class="bloc">${rubrique({ texte: esc(cible.libelle) })}${nom({ texte: esc(cible.valeur ?? ''), cle: 'cible' })}${enLignes(puces.filter((p) => p !== cible && !pese.includes(p)))}${devinee ? glose({ texte: esc(devinee) }) : ''}</section>` : '',
    bloc(MOTS.leviers, entites('levier/', 'sourd')),
    bloc(MOTS.pese, pese.map((p) => ligneDeListe({ marque: puce(), nom: auxSeparateurs(p.libelle), fin: chiffres(p), attrs: designe('puce', p.id, p.ton) }))),
    bloc(MOTS.actes, entites('acte/', 'refus')),
  ].join('')}</div></div>`;
}

/** La page d'un objectif ouvert, d'une rumeur (`rumeur/<id>`, son bloc sans rubrique) ou d'une annonce d'un tableau (`offre/<id>`) : son titre et, pour l'annonce, le geste
 *  qui la prend (`prendre`, fermé par sa raison), pour l'objectif celui qui le suit (`suivre`), puis trois blocs, chacun absent sans rien à dire : son récit (`recit`) ; son
 *  contrat, chaque puce valuée en ligne libellé-valeur, son état en étiquette ; le lieu que vise sa condition de solde
 *  (`lieu`) ; l'intrigue qu'il porte (`intrigue`) dessous, le tout défilé. */
function objectif(o: Entite): string {
  const prendre = boutonDe(o, 'prendre') ?? boutonDe(o, 'suivre');
  const recit = texteDe(o, 'recit');
  const puces = pucesDe(o);
  const lieu = puces.find((p) => p.id === 'lieu');
  const etat = puces.find((p) => p.id === 'etat');
  const termes = puces.filter((p) => p !== lieu && p.valeur !== null);
  const menee = o.elements.find((e): e is Entite => e.type === 'entite' && e.id === 'intrigue');
  const geste = prendre ? plaque(esc(prendre.libelle), gesteDuBouton(prendre), { taille: 'petite', armee: !prendre.refus && !prendre.presse, fermee: prendre.refus !== null, titre: esc(prendre.refus ?? '') }) : '';
  const blocs = `<div class="blocs">${[
    recit ? `<section class="bloc recit">${prose([recit], 'récit de l’objectif')}</section>` : '',
    termes.length || etat ? `<section class="bloc contrat">${etat || (termes.length > 1 && !o.id.startsWith('rumeur/')) ? rubrique({ texte: MOTS.contrat, fin: etat ? etiquette({ texte: esc(etat.libelle), teinte: TEINTE[etat.ton] }) : '' }) : ''}${enLignes(termes)}</section>` : '',
    lieu ? `<section class="bloc lieu">${rubrique({ texte: esc(lieu.libelle) })}${nom({ texte: esc(lieu.valeur ?? ''), cle: 'lieu' })}</section>` : '',
  ].join('')}</div>`;
  return `<div class="entree"><div class="tete">${titre({ texte: esc(o.nom), cle: 'affaire' })}${geste}</div>${filet()}${prendre?.refus ? glose({ texte: esc(prendre.refus) }) : ''}${menee ? defile(blocs + intrigue(menee), { liste: true }) : blocs}</div>`;
}

/** La page d'une jauge de campagne (`jauge/<id>`) : son titre, son palier en étiquette, et ce qu'il change (`effet/<n>`) en liste. MyEdO/game#7486 */
function jauge(j: Entite): string {
  const effets = j.elements.filter((e): e is Ligne => e.type === 'ligne' && e.id.startsWith('effet/'));
  const palier = pucesDe(j).map((p) => etiquette({ texte: esc(p.libelle), teinte: 'or' })).join('');
  return `<div class="entree"><div class="tete">${titre({ texte: esc(j.nom), cle: 'affaire' })}${palier}</div>${filet()}${defile(`<section class="bloc">${rubrique({ texte: MOTS.change })}${effets.map((e) => ligneDeListe({ marque: puce(), nom: esc(e.texte), attrs: designe('ligne', e.id, e.ton) })).join('')}</section>`, { liste: true })}</div>`;
}

/** Les étapes (`etape/<id>`) d'une Ambition. */
export const etapesDe = (a: Entite) => a.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('etape/'));
/** La puce qui dit une étape franchie. */
export const franchie = (e: Entite) => pucesDe(e).find((p) => p.id === 'franchie');
/** L'Ambition `a` est accomplie. */
export const accomplie = (a: Entite) => pucesDe(a).some((p) => p.id === 'accomplie');
/** Les étapes d'une Ambition en liste cochée, la franchie à la coche (`interface/fait`), l'autre au losange, ou au
 *  geste qui la déclare (`declarer`) ; sans `etat`, l'étape seule. */
const listeDesEtapes = (a: Entite, d: DessinsDeLHote, etat = true): string => `<div class="etapes">${etapesDe(a).map((e) => {
  const f = franchie(e);
  const declarer = boutonDe(e, 'declarer');
  const dit = declarer ? plaque(esc(declarer.libelle), gesteDuBouton(declarer), { taille: 'petite', armee: true }) : etiquette({ texte: f ? esc(f.libelle) : MOTS.aFranchir, teinte: f ? 'or' : '' });
  return ligneDeListe({ marque: puce(f ? d.icone('interface/fait') : undefined), nom: esc(e.nom), fin: etat ? dit : '', attrs: `${designe('entite', e.id, e.ton)}${f ? ' data-franchie' : ''}` });
}).join('')}</div>`;
/** Les puces d'une Ambition ou d'un choix, en lignes libellé-valeur. */
const termesDe = (e: Entite): string => enLignes(pucesDe(e));
/** Le choix (`choix/<emplacement>`) que porte une Ambition tenue qui se change. */
export const choixDe = (a: Entite) => a.elements.find((e): e is Entite => e.type === 'entite' && e.id.startsWith('choix/'));

/** La page d'une Ambition ouverte : son titre, son avancement (étapes franchies sur toutes, ou `accomplie`), la
 *  plaque qui ouvre le choix qu'elle porte (`choixDe`), fermée par sa raison (`refus`) sous le filet, son porteur et ce qu'elle rapporte, puis ses étapes
 *  (`listeDesEtapes`). */
function ambition(a: Entite, d: DessinsDeLHote): string {
  const etapes = etapesDe(a);
  const choix = choixDe(a);
  const refus = texteDe(a, 'refus');
  const changer = choix || refus ? plaque(MOTS.changer, choix ? presse(choix, false) : '', { taille: 'petite', fermee: !choix, titre: esc(refus ?? '') }) : '';
  return `<div class="entree"><div class="tete">${titre({ texte: esc(a.nom), cle: 'affaire' })}${accomplie(a) ? etiquette({ texte: MOTS.accomplie, teinte: 'or' }) : sousTitre({ texte: `${etapes.filter(franchie).length}/${etapes.length} ${MOTS.franchies}`, cle: 'avancement' })}${changer}</div>${filet()}${refus ? glose({ texte: esc(refus) }) : ''}${termesDe(a)}${listeDesEtapes(a, d)}</div>`;
}

/** La page du choix d'une Ambition (`choix/<emplacement>`) : son titre, ce que rapportent les offertes, puis chaque Ambition offerte
 *  (`ambition/<id>`) en bloc, son titre, ce qu'elle rapporte si les autres en diffèrent, d'où elle vient (`recit`), ses étapes et les gestes qui la choisissent (`choisir`, `choisir/<sorte>`). MyEdO/game#7315 */
function choixDAmbition(c: Entite, d: DessinsDeLHote): string {
  const offertes = c.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('ambition/'));
  return `<div class="entree"><div class="tete">${titre({ texte: esc(c.nom), cle: 'affaire' })}</div>${filet()}${termesDe(c)}${defile(`<div class="offertes">${offertes.map((a) => {
    const recit = texteDe(a, 'recit');
    const choisir = a.elements.filter((e): e is Bouton => e.type === 'bouton' && (e.id === 'choisir' || e.id.startsWith('choisir/')));
    return `<section class="bloc" ${designe('entite', a.id, a.ton)}><div class="tete">${nom({ texte: esc(a.nom), taille: 'grand' })}${choisir.map((b) => plaque(esc(b.libelle), gesteDuBouton(b), { taille: 'petite', armee: true })).join('')}</div>${termesDe(a)}${recit ? glose({ texte: esc(recit) }) : ''}${listeDesEtapes(a, d, false)}</section>`;
  }).join('')}</div>`, { liste: true })}</div>`;
}

/** L'entrée que tient `pressee`, son id ou celui du choix qu'elle porte ; sans elle, la première. */
export const entreeOuverte = (entrees: readonly Entite[], pressee: string | undefined): Entite | undefined =>
  entrees.find((a) => [a, choixDe(a)].some((e) => e?.id === pressee)) ?? entrees[0];

/** Les entrées réussies, les manquées (`etat`) et celles qui courent encore. */
export function issuesDe(entrees: readonly Entite[]): Record<'enCours' | 'reussis' | 'manques', Entite[]> {
  const issue = (ton: Entite['ton']) => entrees.filter((a) => pucesDe(a).some((p) => p.id === 'etat' && p.ton === ton));
  const [reussis, manques] = [issue('reussite'), issue('echec')];
  return { enCours: entrees.filter((a) => !reussis.includes(a) && !manques.includes(a)), reussis, manques };
}

/** Une rubrique du rail et ses plaques, absente sans plaque ; sans `texte`, les plaques seules. */
const sousRubrique = (texte: string, plaques: string[]) => (plaques.length ? `<div class="rubrique-du-rail">${texte ? rubrique({ texte }) : ''}${plaques.join('')}</div>` : '');

/** Les offres (`offre/<id>`) d'un service du lieu (`service/<id>`, `ecranDuLieu` de `src/hote/ecran/lieu.ts`). */
export const offresDe = (service: Entite) => service.elements.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('offre/'));

/** Le tableau d'annonces d'un service du lieu aux zones du carnet : son nom au cartouche, le lieu `ici` sous lui, ses
 *  offres (`offresDe`) au rail ; `undefined` sans offre. MyEdO/game#7025 */
export function annoncesDuService(service: Entite, ici: string): Pick<ZonesDeLEcran, 'carnet.titre' | 'carnet.affaires' | 'carnet.documents'> | undefined {
  const offres = offresDe(service);
  if (!offres.length) return undefined;
  const sous: Ligne = { type: 'ligne', id: 'sous', ton: 'neutre', texte: ici, detail: null, touche: null };
  return { 'carnet.titre': [{ type: 'entite', id: 'carnet', ton: 'neutre', nom: service.nom, elements: [sous] }], 'carnet.affaires': offres, 'carnet.documents': [] };
}

/** Le carnet d'enquête sur les zones `carnet.*`, vide sans affaire ni objectif : le cartouche de son titre ; le rail, sous
 *  leur rubrique, les affaires (la ligne des indices épinglés et leur compte, une ligne par affaire et son nombre
 *  d'indices), les objectifs, les Ambitions, les jauges de campagne et les rumeurs, chacun à son titre, l'ouvert armé, puis les documents remis, s'il y en a,
 *  le tout défilé d'un bloc ; un tableau d'annonces (que des `offre/<id>`) sous le ruban des annonces, sa ligne `sous`
 *  au cartouche (MyEdO/game#7025) ; la page de l'entrée ouverte (`pressee`, son id ou celui du choix qu'elle porte, la première sans elle) : pour une affaire son nom, son compte
 *  d'indices, le geste qui les marque lus, ses indices ; un objectif ou une annonce (`objectif`) ; une Ambition (`ambition`) ; la croix si
 *  l'appelant a de quoi le fermer (`fermer`). */
export function carnet(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: { pressee?: string; fermer?: true } = {}): string {
  const tete = z['carnet.titre']?.[0];
  const entrees = z['carnet.affaires'] ?? [];
  const ouverte = entreeOuverte(entrees, o.pressee);
  if (!tete || !ouverte) return '';
  const affaires = entrees.filter((a) => a.id.startsWith('affaire/'));
  const annonces = entrees.every((a) => a.id.startsWith('offre/'));
  const epingles = affaires.flatMap(indicesDe).filter((i) => boutonDe(i, 'epingle')?.presse).length;
  const engagements = (prefixe: string, icone: string, parmi = entrees) => parmi.filter((a) => a.id.startsWith(prefixe))
    .map((a) => plaque(esc(a.nom), presse(a, a === ouverte), { icone: d.icone(accomplie(a) ? 'interface/fait' : icone), armee: a === ouverte, gauche: true }));
  const { enCours, reussis, manques } = issuesDe(entrees);
  const rail = [
    sousRubrique(MOTS.affaires, affaires.length ? [
      plaque(MOTS.epingles, '', { icone: d.icone('outil-de-carte/epingle'), prix: String(epingles) }),
      ...affaires.map((a) => plaque(esc(a.nom), presse(a, a === ouverte), { icone: d.icone('interface/oeil'), armee: a === ouverte, prix: String(indicesDe(a).length) })),
    ] : []),
    sousRubrique(MOTS.objectifs, engagements('objectif/', 'fichier/document', enCours)),
    sousRubrique(MOTS.ambitions, [...engagements('ambition/', 'interface/etoile'), ...engagements('choix/', 'interface/ajouter')]),
    sousRubrique(MOTS.jauges, engagements('jauge/', 'interface/etoile')),
    sousRubrique(MOTS.rumeurs, engagements('rumeur/', 'journal/dialogue')),
    sousRubrique('', engagements('offre/', 'fichier/document')),
    sousRubrique(MOTS.finis, [...engagements('objectif/', 'interface/fait', reussis), ...engagements('objectif/', 'interface/fermer', manques)]),
  ].join('');
  const documents = (z['carnet.documents'] ?? []).map((doc) => plaque(esc(doc.nom), designe('entite', doc.id), { icone: d.icone('fichier/lettre') })).join('');
  const lire = boutonDe(ouverte, 'lecture');
  const indices = indicesDe(ouverte);
  const choix = ouverte.id.startsWith('choix/') ? ouverte : choixDe(ouverte);
  const page = /^(objectif|offre|rumeur)\//.test(ouverte.id) ? objectif(ouverte)
    : choix && (choix === ouverte || choix.id === o.pressee) ? choixDAmbition(choix, d)
    : ouverte.id.startsWith('ambition/') ? ambition(ouverte, d)
    : ouverte.id.startsWith('jauge/') ? jauge(ouverte)
      : `<div class="tete">${titre({ texte: esc(ouverte.nom), cle: 'affaire' })}${sousTitre({ texte: pluriel(indices.length, 'indice') })}${lire ? plaque(esc(lire.libelle), gesteDuBouton(lire), { taille: 'petite' }) : ''}</div>${filet()}${indices.map((i) => indice(i, d)).join('')}`;
  const cadres = [
    cartoucheAuTitre({ icone: d.icone(CARNET.titre.icone), nom: esc(tete.nom), sous: esc(texteDe(tete, 'sous') ?? MOTS.sous), cle: 'titre', attrs: 'id="titre" data-piece="cartouche"' }),
    cadre(defile(rail + (documents && `<div class="documents">${rubrique({ texte: MOTS.documents })}${documents}${glose({ texte: MOTS.relire })}</div>`), { liste: true }),
      { fond: 'bois', tete: ruban(annonces ? MOTS.annonces : CARNET.cadres[0].ruban), attrs: `id="rail" data-piece="colonne-gestion" ${place(CADRES['colonne-gestion'])}` }),
    cadre(page, { fond: 'parchemin', classe: 'page', attrs: `id="affaire" data-piece="affaire" ${place(CADRES.affaire)}` }),
    o.fermer ? croix(d.icone('interface/fermer'), 'data-piece="fermer" data-a="fermer-panneau"') : '',
  ].join('');
  return ecran({ nom: tete.nom, cadres });
}
