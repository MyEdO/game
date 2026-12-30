/**
 * Le dossier d'une possession (#4411, MyEdO/game#7160) : l'entité `dossier/<uid>` que l'hôte ouvre à la fiche
 * (`fiche.objet`, `dossierDeLaFiche` de `src/hote/fiche.ts`) en quatre cadres, l'identité, le profil, la figure et les
 * sections, le groupe au bandeau. Chaînes HTML que dessine `dossier.css`.
 */
import type { ZonesDeLEcran } from '../../src/hote/ecran/zones';
import type { Bouton, Choix, Element, Entite, Formulaire, Icone, Jauge, Ligne, Portrait, Puce, Saisie } from '../../src/hote/elements';
import { bandeauDesHeros } from './bandeau';
import { BUSTES } from './bustes';
import type { Rect } from '../pions/surfaceDEdition';
import { aLaPlace, auxPlaces, cadreA, ecran, place, CADRES } from './ecran';
import { dessinerLesElements, saisie } from './elements';
import { designe, elementDe, gesteDuBouton, gesteOuRefus, joue, saisieALaPlace, type DessinsDeLHote } from '../kit/elements';
import { mesureDe } from './fiche';
import { carte } from './figures';
import { apercuDe, esc, moinsPlus, picto, portrait, rond } from '../kit/kit';
import { cadre, croix, onglets, plaque } from './primitives';
import { filet } from './primitives';
import { separateur } from '../kit/listes';
import { disque } from './primitives';
import { defile, prose } from '../kit/pages';
import { pionDuDecor } from './personnages';
import { champ } from '../kit/saisies';
import { de } from './primitives';
import { nom, rubrique, sousTitre } from '../kit/textes';

/** Les silhouettes des possessions dans la niche de leur dossier : la cogue, la mule bâtée, la charrette. */
const figures = {
  navire: `<svg viewBox="-330 -450 680 520"><defs><linearGradient id="ombreDeLaVoileDuDossier" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".5" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></linearGradient></defs>    <path d="M-250 -60c20 50 60 76 110 80h250c60-4 110-40 140-96l-60 14h-380z" fill="#2a1d12"/>
    <path d="M-262 -110h120v52h-110z" fill="#2a1d12"/><path d="M-268 -110h132v-8h-132z" fill="#2a1d12"/>
    <path d="M150 -92h96l6 30-110 6z" fill="#2a1d12"/><path d="M144 -98h108v8H144z" fill="#2a1d12"/>
    <g stroke="#2a1d12" stroke-width="3"><path d="M-256 -110v-14M-236 -110v-14M-216 -110v-14M-196 -110v-14M-176 -110v-14M-156 -110v-14M158 -98v-12M178 -98v-12M198 -98v-12M218 -98v-12M238 -98v-12"/></g>
    <path d="M-10 -60v-330" stroke="#2a1d12" stroke-width="9"/><path d="M-150 -330h280" stroke="#2a1d12" stroke-width="6"/>
    <path d="M-144 -326c40 14 228 14 268 0 16 70 14 150-8 214-60 18-192 18-252 0-22-64-24-144-8-214z" fill="#7d2020"/>
    <path d="M-144 -326c40 14 228 14 268 0 16 70 14 150-8 214-60 18-192 18-252 0-22-64-24-144-8-214z" fill="url(#ombreDeLaVoileDuDossier)"/>
    <path d="M-26 -392h32v16h-32z" fill="#2a1d12"/><path d="M-10 -420v30" stroke="#2a1d12" stroke-width="3"/><path d="M-10 -420l44 9-44 9z" fill="#7d2020"/>
    <path d="M-10 -388L290 -76M-10 -388L-262 -116M-136 -112l-40 50M116 -112l50 40M-10 -388L196 -98" stroke="#2a1d12" stroke-width="1.4" fill="none"/>
    <path d="M246 -86l90 -34 2 5-88 36z" fill="#2a1d12"/>
    <path d="M-250 -42h390" stroke="#3b2a1c" stroke-width="2" opacity=".8"/>
<path d="M-300 26q60 -12 120 0t120 0 120 0 120 0 120 0" fill="none" stroke="#5f7a80" stroke-width="4"/></svg>`,
  mule: '<svg viewBox="0 0 240 520"><ellipse cx="120" cy="420" rx="92" ry="9" fill="#2a1d12" opacity=".3"/><g fill="#2a1d12"><path d="M52 300c0-34 20-50 56-52h44c22 0 36 10 40 30l4 30-12 2-6-20c-6 10-14 16-26 18H86c-10 0-18-4-22-10z"/><path d="M64 300h14v116H64zM92 318h13v98H92zM150 318h13v98h-13zM176 296h14v120h-14z"/><path d="M60 262l-16-44c-8 2-18 0-26-6l-10-24c-2-6 2-10 8-8l18 8 6-34 10 26 10-28 4 36c8 10 12 24 12 44z"/><path d="M196 290c10 14 12 34 6 60l-8-2c4-22 2-38-6-50z"/></g><path d="M96 250h56l6 40H90z" fill="#7d2020" stroke="#2a1d12" stroke-width="3"/><path d="M84 262h80" stroke="#2a1d12" stroke-width="5"/></svg>',
  charrette: '<svg viewBox="0 0 240 520"><ellipse cx="120" cy="420" rx="100" ry="9" fill="#2a1d12" opacity=".3"/><g fill="#2a1d12"><path d="M30 300h150l14 20v46H30z"/><path d="M190 334h44v8h-44z"/><path d="M36 300l-8-40h10l10 40zM172 300l8-40h-10l-10 40z"/></g><g fill="none" stroke="#2a1d12"><circle cx="96" cy="372" r="44" stroke-width="10"/><path d="M96 328v88M52 372h88M65 341l62 62M127 341l-62 62" stroke-width="5"/></g><circle cx="96" cy="372" r="9" fill="#2a1d12"/></svg>',
};

/** Le dessin d'une forme de bien (`figure/<forme>` de l'hôte), sa silhouette (`figures`) et son buste (`BUSTES`). */
const DESSIN_DE_LA_FORME: Partial<Record<string, keyof typeof figures>> = { navire: 'navire', campagne: 'navire', bete: 'mule', vehicule: 'charrette' };

/** Les mots du chargement d'un bien que les éléments ne portent pas, par sa forme (`figure/<forme>`) : ceux du navire,
 *  sinon ceux de tout bien. */
const MOTS_DU_BIEN = { lots: 'Lots au chargement', porteurs: 'les porteurs qui sont là où est le bien' };
const MOTS_DU_NAVIRE = { lots: 'Lots en cale', porteurs: 'les porteurs qui sont là où est le navire' };
const MOTS_DE_LA_FORME: Partial<Record<string, typeof MOTS_DU_BIEN>> = { navire: MOTS_DU_NAVIRE, campagne: MOTS_DU_NAVIRE };

/** Les mots du dossier que les éléments ne portent pas. */
const MOTS = {
  enc: 'Enc', aBord: 'Enc à bord', seTrouve: 'Se trouve',
  sur: 'sur', place: 'de place', deplacer: 'Déplacer', deplacerVers: 'Déplacer vers', saCharge: 'et sa charge', annuler: 'Annuler',
};

interface MotsDesHotes { vers: string; note: string; prend?: boolean }
/** Les mots propres à la liste de porteurs que le bien rejoint, par son id : les navires, ou les véhicules qu'il tire, ou les postes où il se
 *  monte ; sans eux, son libellé. */
const MOTS_DES_HOTES: Partial<Record<string, MotsDesHotes>> = {
  embarquement: { vers: 'Embarquer sur', note: 'les navires du groupe qui ont la place', prend: true },
  attelage: { vers: 'Atteler à', note: 'les véhicules du groupe où elle a sa place' },
  armement: { vers: 'Remplacer', note: 'les postes des navires du groupe qui sont là' },
};

const puceDe = (els: readonly Element[], id: string) => elementDe(els, 'puce', id);

/** La rubrique et la valeur que `p` écrit : son `couple`, sinon les siennes. */
const ecrite = (p: Puce | undefined) => p?.couple ?? { rubrique: p?.libelle ?? '', valeur: p?.valeur ?? '' };

/** La forme du dessin de `els` : la clé de sa silhouette et de son buste, par son icône `figure/<forme>`. */
const formeDe = (els: readonly Element[]) => els.find((e): e is Icone => e.type === 'icone' && e.id.startsWith('figure/'));

/** Un cadre du kit posé à son rectangle de la scène fixe, sans le pan des cadres à places (`cadreA`). */
const auRect = (rect: Rect, contenu: string) => `<div class="place-cadre" ${place(rect)} data-primitive="dossier">${contenu}</div>`;

/** Le porteur que l'hôte sait dessiner parmi `els` (leur élément `portrait`) ; aucun pour un véhicule, un navire ou une
 *  bête hors de vue. MyEdO/game#7465 */
const porteurDe = (els: readonly Element[]) => els.find((e): e is Portrait => e.type === 'portrait')?.combattant;

/** Le portrait du porteur de `els` (`porteurDe`) à sa `taille`, sinon le buste de leur forme (`figure/<forme>`), ou le
 *  dessin de son modèle. */
const busteDe = (els: readonly Element[], d: DessinsDeLHote, taille: 'affiche' | 'petit') => {
  const porteur = porteurDe(els);
  if (porteur) return d.portrait(porteur, taille);
  const icone = formeDe(els);
  const cle = icone && DESSIN_DE_LA_FORME[icone.id.slice('figure/'.length)];
  return portrait(cle ? BUSTES[cle] : icone ? picto(d.icone(icone.icone), 26) : '', 'groupe', { taille });
};

/** Le formulaire `f` en saisie de texte, sa saisie de texte au nom, ses autres saisies à leur place : il se joue à la
 *  validation (`data-a="ecrit"`). */
const enSaisie = (f: Formulaire) => {
  const s = f.champs.find((c): c is Extract<Saisie, { valeur: string }> => c.type === 'saisieTexte');
  return `<form ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}" data-a="ecrit">${f.champs.map((c) => (c === s ? saisieALaPlace(s, champ('', '', { valeur: s.valeur, enSaisie: true })) : saisie(c))).join('')}</form>`;
};

/** Le modèle du bien nommé `nom`, vide quand un porteur (`porteurDe`) y répéterait son nom. */
const modeleDuBien = (els: readonly Element[], nom: string) => {
  const modele = puceDe(els, 'modele')?.valeur ?? '';
  return porteurDe(els) && modele === nom ? '' : modele;
};

/** L'identité du bien : son dessin (`busteDe`), son nom (en saisie quand son formulaire
 *  `renommer` est pressé ou tient le focus), son modèle (`modeleDuBien`), sa nature et son
 *  propriétaire, sa longueur et son prix, le rond qui le renomme ; ses deux premières jauges en mesures ; ses compteurs
 *  nommés (`Entite.compteurs`) sous le filet. */
function identite(bien: Entite, infos: Entite, renommer: Formulaire | undefined, pressee: string, d: DessinsDeLHote): string {
  const els = infos.elements;
  const saisie = !!renommer && (renommer.focus || pressee === renommer.id);
  const proprietaire = puceDe(els, 'proprietaire');
  const modele = modeleDuBien(els, bien.nom);
  const lignes = [
    ...(modele ? [esc(modele)] : []),
    `${esc(ecrite(puceDe(els, 'nature')).rubrique)}${proprietaire?.valeur ? ` ${de(esc(proprietaire.valeur))}` : ''}`,
    [puceDe(els, 'longueur')?.libelle, puceDe(els, 'prix')?.valeur].filter(Boolean).map(esc).join(separateur()),
    ...(renommer ? [`<div class="renommer${saisie ? ' en-saisie' : ''}">${rond(d.icone('interface/editer'), esc(renommer.libelle), `${designe('formulaire', renommer.id)} data-a="presse" aria-pressed="${saisie}"`, 'menu', { arme: saisie })}<span class="rubrique">${esc(renommer.libelle)}</span></div>`] : []),
  ];
  const tete = `<div class="tete">${busteDe(els, d, 'affiche')}<div class="q">${nom({ texte: saisie && renommer ? enSaisie(renommer) : esc(bien.nom), taille: 'grand', cle: 'nom' })}${lignes.map((l) => `<div class="l">${l}</div>`).join('')}</div></div>`;
  const compteurs = (infos.compteurs ?? []).map((c) => `<div class="reserve">${disque(esc(c.valeur ?? ''), { taille: 'grand' })}${rubrique({ texte: esc(c.libelle) })}</div>`).join('');
  return cadreA(CADRES.identite, auxPlaces('identite', {
    tete, mesures: els.filter((e): e is Jauge => e.type === 'jauge').slice(0, 2).map(mesureDe).join(''),
    reserves: `${filet({ fondu: true, losange: true })}<div class="reserves">${compteurs}</div>`,
  }, 'dossier'), { classe: 'ident', attrs: 'id="identite" data-piece="identite"' });
}

/** Le profil : une case par puce `profil/<ab>`, son abréviation, sa valeur ou « – » quand elle n'en a pas, son nom au survol. */
const profil = (p: Entite) => auRect(CADRES.profil, cadre(p.elements.filter((e): e is Puce => e.type === 'puce').map((c) =>
  `<div class="c"${apercuDe(c.apercu ?? (c.detail ? { nom: esc(c.detail) } : undefined))}><span class="ab">${esc(c.libelle)}</span><span class="v">${esc(c.valeur ?? '–')}</span></div>`).join(''),
{ fond: 'parchemin', ruban: esc(p.nom), classe: 'bande', attrs: 'id="bande" data-piece="profil"' }));

/** La figure dans sa niche : le porteur de `els` (`porteurDe`) en pied, un serviteur en pied, sinon la silhouette de la
 *  forme ou le dessin du modèle. */
function figure(els: readonly Element[], d: DessinsDeLHote): string {
  const porteur = porteurDe(els);
  const icone = formeDe(els);
  const cle = icone && DESSIN_DE_LA_FORME[icone.id.slice('figure/'.length)];
  const pion = porteur || icone?.id === 'figure/serviteur' ? pionDuDecor(d, 120, 420, 290, 'artisan', porteur) : '';
  const dessin = pion ? `<svg viewBox="0 0 240 520">${pion}</svg>` : cle ? figures[cle] : picto(d.icone(icone?.icone ?? 'ressource/bourse'), 96);
  return cadreA(CADRES.figure, `<div class="niche laiton"><div>${dessin}</div></div>`, { fond: 'bois', classe: 'figure', attrs: 'id="figure" data-piece="figure"' });
}

/** Un trait du bien (`trait/<k>`) : son pictogramme (`Entite.icone`) dans sa vignette, son nom, son texte (`prose`). */
const trait = (t: Entite, d: DessinsDeLHote) => {
  const texte = elementDe(t.elements, 'ligne', 'texte')?.texte ?? '';
  return `<div class="arme trait"><div class="vignette laiton"><div>${t.icone ? picto(d.icone(t.icone), 100, 'var(--or)', 1.3) : ''}</div></div><div class="texte">${nom({ texte: esc(t.nom), taille: 'grand' })}${prose([texte], `trait ${esc(t.nom)}`, { table: d.table })}</div></div>`;
};

/** Une carte d'un porteur (`page` d'un geste : son dessin, son modèle ou son propriétaire, sa charge), `sous` composé de
 *  ce qu'il porte ; `attrs` : son geste. */
const carteDuPorteur = (page: Entite, sous: (p: Entite) => string, attrs: string, armee: boolean, d: DessinsDeLHote, fermee = false) =>
  carte({ nom: esc(page.nom), sous: sous(page), attrs, armee, fermee, portrait: busteDe(page.elements, d, 'petit') });
const chargeDe = (p: Entite) => elementDe(p.elements, 'jauge', 'charge');

/** Un lot de la charge (`lot/<k>`) : sa carte, pressée quand un de ses transferts l'est, fermée sans transfert (la
 *  raison de sa ligne `refus` en bulle). */
const carteDuLot = (lot: Entite, pressee: string) => {
  const transferts = lot.elements.filter((e): e is Formulaire => e.type === 'formulaire');
  const premier = transferts[0];
  const refus = elementDe(lot.elements, 'ligne', 'refus');
  return carte({ nom: esc(lot.nom), sous: `${esc(puceDe(lot.elements, 'enc')?.valeur ?? '')} ${MOTS.enc}`, attrs: premier ? `${designe('formulaire', premier.id)} data-a="presse"` : '', courte: true,
    armee: transferts.some((f) => f.id === pressee), fermee: !premier, titre: refus ? esc(refus.texte) : '' });
};

/** Le transfert pressé `f` du lot `lot` : ses destinations (la `page` de chaque transfert du lot), la quantité réglée
 *  par ses ronds dans les bornes de sa saisie (`reglerLeNombre`), ce que le lot porte et la place de la destination, le geste qui le joue. */
function transfert(lot: Entite, f: Formulaire, mots: typeof MOTS_DU_BIEN, d: DessinsDeLHote): string {
  const destinations = lot.elements.filter((e): e is Formulaire => e.type === 'formulaire' && !!e.page);
  const q = f.champs.find((c): c is Extract<Saisie, { type: 'saisieNombre' }> => c.type === 'saisieNombre');
  const charge = f.page && chargeDe(f.page);
  const cartes = destinations.map((x) => carteDuPorteur(x.page!, (p) => {
    const de_ = puceDe(p.elements, 'proprietaire')?.valeur;
    return `${de_ ? de(esc(de_)) : ''}${separateur()}${esc(chargeDe(p)?.texte ?? '')} ${MOTS.enc}`;
  }, `${designe('formulaire', x.id)} data-a="presse"`, x === f, d)).join('');
  const quantite = q ? saisieALaPlace(q, `${moinsPlus(`<b class="chiffres"><output data-unite="${MOTS.enc}">${q.valeur} ${MOTS.enc}</output></b>`, {
    dessins: { moins: d.icone('interface/retirer'), plus: d.icone('interface/ajouter') }, attrsMoins: `data-pas="${-q.pas}"`, attrsPlus: `data-pas="${q.pas}"`, moins: q.valeur > q.min, plus: q.valeur < q.max,
  })}<input type="hidden" value="${q.valeur}" min="${q.min}" max="${q.max}">`) : '';
  // la place restante de la destination : la même jauge `charge` que le total à bord (plan du lot 2 de MyEdO/game#7160, V7)
  const bornes = [`${MOTS.sur} ${esc(puceDe(lot.elements, 'enc')?.valeur ?? '')}`, ...(charge ? [`${charge.max - charge.courant} ${MOTS.place}`] : [])].join(separateur());
  return `${filet()}${rubrique({ texte: MOTS.deplacerVers, note: mots.porteurs })}<div class="cartes">${cartes}
      <form class="quantite" ${designe('formulaire', f.id)} data-verbe="${esc(f.verbe)}">${f.champs.map((c) => (c === q ? quantite : saisie(c))).join('')}<span class="rubrique">${bornes}</span>${plaque(MOTS.deplacer, 'data-a="formulaire"', { armee: true, fermee: !!f.refus })}</form></div>`;
}

/** La rangée d'un bien que le bien ouvert porte ou que ses bêtes tirent : son dessin (`busteDe`), son nom, `sous`, et son geste. */
const rangee = (b: Entite, sous: string, d: DessinsDeLHote) => {
  const geste = b.elements.find((e): e is Bouton => e.type === 'bouton');
  return `<div class="embarquee">${busteDe(b.elements, d, 'petit')}<div class="qui">${nom({ texte: esc(b.nom), taille: 'grand' })}${sousTitre({ texte: sous })}</div>${geste ? plaque(esc(geste.libelle), gesteOuRefus(geste), { fermee: !!geste.refus }) : ''}</div>`;
};
/** Le modèle de `b` et son propriétaire. */
const origineDe = (b: Entite) => {
  const proprietaire = puceDe(b.elements, 'proprietaire')?.valeur;
  return [esc(modeleDuBien(b.elements, b.nom)), proprietaire ? de(esc(proprietaire)) : ''].filter(Boolean).join(' ');
};

/** L'attelage (`attelage`) : chaque bête, son origine (`origineDe`), sa charge sur ce qu'elle porte, son palier de Surcharge, le
 *  geste qui la dételle. #6875 */
const attelage = (e: Entite, d: DessinsDeLHote) => `${filet()}${rubrique({ texte: esc(e.nom) })}${e.elements.filter((x): x is Entite => x.type === 'entite').map((b) => {
  const palier = puceDe(b.elements, 'palier');
  return rangee(b, [origineDe(b), `${esc(chargeDe(b)?.texte ?? '')} ${MOTS.enc}`, ...(palier ? [`${esc(palier.libelle)} ${esc(palier.valeur ?? '')}`] : [])].join(separateur()), d);
}).join('')}`;

/** Les biens à bord (`abord`) : leur total sur la capacité de la cale (le `max` de la jauge `charge` de l'identité), puis
 *  chacun (`rangee`), son origine (`origineDe`), sa place, le geste qui le débarque. */
function aBord(abord: Entite, cale: Jauge | undefined, d: DessinsDeLHote): string {
  const biens = abord.elements.filter((e): e is Entite => e.type === 'entite');
  const total = biens.reduce((n, b) => n + Number(puceDe(b.elements, 'place')?.valeur ?? 0), 0);
  return `${filet()}${rubrique({ texte: esc(abord.nom), fin: `<b class="chiffres">${total}${cale ? ` / ${cale.max}` : ''} ${MOTS.enc}</b>` })}${biens.map((b) => rangee(b, `${origineDe(b)}${separateur()}${esc(puceDe(b.elements, 'place')?.valeur ?? '')} ${MOTS.aBord}`, d)).join('')}`;
}

/** Où se trouve le bien (sa puce `lieu` ou `abord`, sinon la ligne `groupe`) et ses gestes en plaques : chaque bouton,
 *  principal quand il est pressé ; chaque liste (`MOTS_DES_HOTES`), principale quand elle est ouverte. */
function lieu(infos: readonly Element[], gestes: readonly Element[], pressee: string): string {
  const ou = puceDe(infos, 'lieu')?.valeur ?? puceDe(infos, 'abord')?.valeur ?? elementDe(infos, 'ligne', 'groupe')?.texte ?? '';
  const plaques = gestes.flatMap((g) => (g.type === 'bouton' ? [plaque(esc(g.libelle), gesteOuRefus(g), { armee: g.presse, fermee: !!g.refus })]
    : g.type === 'liste' ? [plaque(esc(g.libelle), `${designe('liste', g.id)} data-a="presse" aria-pressed="${pressee === g.id}"${g.refus ? ` data-bulle="${esc(g.refus)}"` : ''}`, { armee: pressee === g.id, fermee: !!g.refus })] : []));
  return `<div class="ou"><div class="l"><span class="rubrique">${MOTS.seTrouve}</span><b>${esc(ou)}</b></div><div class="plaques">${plaques.join('')}</div></div>`;
}

/** Le modèle du porteur `p` et ce qu'il porte, chacun quand sa page le dit. */
const modeleEtCharge = (p: Entite): string => [esc(puceDe(p.elements, 'modele')?.valeur ?? ''), ...[chargeDe(p)].flatMap((c) => (c ? [`${esc(c.texte)} ${MOTS.aBord}`] : []))].filter(Boolean).join(separateur());

/** La liste `l` ouverte (`MOTS_DES_HOTES`) : un porteur par choix (la `page` de son bouton), le choix pressé ou le premier ouvert
 *  en lumière ; la place que le bien y prend, le geste qui l'y met. */
function rejoindre(l: Choix, bien: Entite, infos: readonly Element[], d: DessinsDeLHote): string {
  const { vers = l.libelle, note, prend }: Partial<MotsDesHotes> = MOTS_DES_HOTES[l.id] ?? {};
  const choisi = l.valeurs.find((v) => v.presse) ?? l.valeurs.find((v) => !v.refus);
  const cartes = l.valeurs.flatMap((v) => (v.page ? [carteDuPorteur(v.page, modeleEtCharge, gesteOuRefus(v), v === choisi, d, !!v.refus)] : [])).join('');
  return `${filet()}${rubrique({ texte: esc(vers), note })}<div class="cartes">${cartes}
        <div class="quantite"><span class="rubrique">${esc(bien.nom)}${prend ? ` ${MOTS.saCharge}${separateur()}${esc(puceDe(infos, 'place')?.valeur ?? '')} ${MOTS.enc}` : ''}</span>${choisi ? plaque(`${esc(vers)} ${esc(choisi.page?.nom ?? choisi.libelle)}`, gesteDuBouton(choisi), { armee: true }) : ''}</div></div>`;
}

/** L'abandon ouvert (le contenu dont la `page` est le volet qu'il laisse lire) : son titre, ce qu'il coûte, le geste qui le confirme ; `annuler` rouvre l'état du bien. */
const abandon = (a: Entite, annuler: Bouton | undefined) => {
  const confirmer = a.elements.find((e): e is Bouton => e.type === 'bouton');
  const lignes = a.elements.filter((e): e is Ligne => e.type === 'ligne').map((l) => `<p class="prose livre">${esc(l.texte)}</p>`).join('');
  return `${filet()}${rubrique({ texte: esc(a.nom) })}${lignes}<div class="plaques">${confirmer ? plaque(esc(confirmer.libelle), gesteDuBouton(confirmer), { armee: true, fermee: !!confirmer.refus }) : ''}${plaque(MOTS.annuler, annuler ? joue(annuler.jeu) : '')}</div>`;
};

/** Le contenu du volet ouvert : le texte du livre, les séquelles, les traits, les puces en états, la mesure de la cale, les lots et le
 *  transfert pressé, les biens à bord ; les autres éléments par `dessinerLesElements`. */
function contenu(els: readonly Element[], cale: Jauge | undefined, mots: typeof MOTS_DU_BIEN, pressee: string, d: DessinsDeLHote): string {
  const blocs: string[] = [];
  const puces: Puce[] = [];
  const etats = () => { if (puces.length) blocs.push(`<div class="etats">${puces.splice(0).map(ecrite).map((p) => `<div class="etat-n"><span class="rubrique">${esc(p.rubrique)}</span><b class="chiffres">${esc(p.valeur)}</b></div>`).join('')}</div>`); };
  const lots = els.filter((e): e is Entite => e.type === 'entite' && e.id.startsWith('lot/'));
  for (const e of els) {
    if (e.type === 'puce') { puces.push(e); continue; }
    etats();
    if (e.type === 'ligne' && e.id === 'livre') blocs.push(prose([e.texte], 'texte du livre', { classe: 'livre', table: d.table }));
    else if (e.type === 'entite' && (e.id === 'sequelles' || e.id === 'traits')) blocs.push(e.elements.filter((t): t is Entite => t.type === 'entite').map((t) => trait(t, d)).join(''));
    else if (e.type === 'entite' && e.id.startsWith('trait/')) blocs.push(trait(e, d));
    else if (e.type === 'entite' && e.id === 'abord') blocs.push(aBord(e, cale, d));
    else if (e.type === 'entite' && e.id === 'attelage') blocs.push(attelage(e, d));
    else if (e === lots[0]) {
      blocs.push(`${filet()}${rubrique({ texte: mots.lots })}<div class="cartes">${lots.map((l) => carteDuLot(l, pressee)).join('')}</div>`);
      const lot = lots.find((l) => l.elements.some((f) => f.type === 'formulaire' && f.id === pressee));
      const f = lot?.elements.find((x): x is Formulaire => x.type === 'formulaire' && x.id === pressee);
      if (lot && f) blocs.push(transfert(lot, f, mots, d));
    } else if (!lots.includes(e as Entite)) blocs.push(dessinerLesElements([e], d));
  }
  etats();
  return blocs.join('');
}

/** Le dossier de la possession ouverte à la fiche (l'entité `dossier/<uid>` de `fiche.objet`), vide sans elle : son
 *  identité, son profil, sa figure ; ses sections, l'onglet de chaque volet à sa place (`sections/onglet-<k>`), le volet
 *  ouvert, puis, sur l'état du bien, où il se trouve et ses gestes, la liste ouverte (`rejoindre`) et l'abandon ; la
 *  troisième jauge de l'identité (la cale d'un navire) en tête de la charge ; le groupe au bandeau, aucune case allumée,
 *  la croix du retour.
 *  `pressee` : l'élément que la page tient pressé (un transfert, la liste ouverte, le formulaire qui renomme). */
export function dossier(z: Partial<ZonesDeLEcran>, d: DessinsDeLHote, o: { pressee?: string; avis?: string } = {}): string {
  const bien = z['fiche.objet']?.find((e) => e.id.startsWith('dossier/'));
  if (!bien) return '';
  const pressee = o.pressee ?? '';
  const partie = (id: string) => elementDe(bien.elements, 'entite', id);
  const infos = partie('identite') ?? { type: 'entite', id: 'identite', ton: 'neutre', nom: bien.nom, elements: [] };
  const gestes = partie('gestes')?.elements ?? [];
  const volets = (partie('volets')?.elements ?? []).filter((e): e is Bouton => e.type === 'bouton');
  const lu = partie('contenu'), abandonne = lu?.page ? lu : undefined;
  const ouvert = volets.find((v) => v.presse) ?? (abandonne && volets.find((v) => v.id === `volet/${abandonne.page!.id}`));
  const ouverts = (lu?.page ?? lu)?.elements ?? [];
  const jauges = infos.elements.filter((e): e is Jauge => e.type === 'jauge');
  const cale = jauges.find((j) => j.id === 'charge');
  const enTete = ouvert?.id === 'volet/charge' ? jauges.slice(2).map(mesureDe).join('') : '';
  const surLEtat = ouvert?.id === 'volet/etat';
  const plaques = gestes.filter((g) => g.type === 'bouton' || g.type === 'liste');
  const liste = gestes.find((g): g is Choix => g.type === 'liste' && g.id === pressee);
  const mots = MOTS_DE_LA_FORME[formeDe(infos.elements)?.id.slice('figure/'.length) ?? ''] ?? MOTS_DU_BIEN;
  const blocs = enTete + contenu(ouverts, cale, mots, pressee, d)
    + (surLEtat && plaques.length ? lieu(infos.elements, gestes, pressee) : '')
    + (liste ? rejoindre(liste, bien, infos.elements, d) : '')
    + (abandonne ? abandon(abandonne, volets.find((v) => v.id === 'volet/etat')) : '');
  const tetes = onglets(volets.map((v, k) => [`onglet-${k + 1}`, esc(v.libelle)]), `onglet-${volets.indexOf(ouvert!) + 1}`,
    { place: (id) => `${aLaPlace('sections', id, 'dossier')} ${joue(volets[Number(id.slice('onglet-'.length)) - 1]!.jeu)}` });
  const retour = elementDe(bien.elements, 'bouton', 'retour');
  const heros = z['groupe.heros'] ?? [];
  const cadres = [
    identite(bien, infos, gestes.find((g): g is Formulaire => g.type === 'formulaire' && g.id === 'renommer'), pressee, d),
    profil(partie('profil') ?? { ...infos, elements: [] }),
    figure(infos.elements, d),
    auRect(CADRES.sections, cadre(defile(blocs, { liste: true }), { fond: 'parchemin', classe: 'dossier', tete: tetes, attrs: 'id="f-sections" data-piece="sections"' })),
    heros.length ? bandeauDesHeros(heros.map((e) => ({ ...e, elements: e.elements.map((x) => (x.type === 'bouton' ? { ...x, presse: false } : x)) })), d) : '',
    retour ? croix(d.icone('interface/fermer'), `data-piece="fermer" ${gesteDuBouton(retour)}`) : '',
    o.avis ?? '',
  ].join('');
  return `<div data-zone="fiche.objet" data-id="${esc(bien.id)}">${ecran({ nom: bien.nom, cadres })}</div>`;
}
