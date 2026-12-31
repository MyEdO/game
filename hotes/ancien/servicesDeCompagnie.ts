/** Établissements d'une compagnie. Les prix, disponibilités et effets viennent du projet. MyEdO/game#5236 */
import type { ApercuDAventure } from './renduDAventure';
import { avecSigne } from '../../src/lib/avecSigne';
import { dessinDeLIcone as icone } from '../../src/hote/icones';
import { apercuDe, esc, picto, type Apercu } from '../kit/kit';
import { croix, medaillon, plaque } from './primitives';
import { cartouche } from './figures';
import { ligneDeListe } from '../kit/listes';
import { mention } from './primitives';
import { rangDePas } from './primitives';
import { glose } from '../kit/textes';
import { CADRES } from '../kit/ecran';
import { cadreA } from './ecran';
import { attributsDAventure, confirmationDuRenvoi } from './piecesDAventure';

export type ActionDuService =
  | { action: 'recruter'; rang: number }
  | { action: 'arme' | 'armure' | 'provision' | 'hospice'; id: string; cle: string }
  | { action: 'larmes'; id: string }
  | { action: 'ameliorer'; id: string; paliers: Apercu };

const tailleDuGeste = (nombre: number) => nombre > 1 ? 'petite' : 'moyenne';

/** Liaison du geste d'achat à son destinataire, sa ligne de catalogue ou son offre de recrutement. */
export function gesteDuService(g: ActionDuService, nombre = 1): { attrs: string; taille?: 'petite' | 'moyenne' } {
  if ('rang' in g) return { attrs: attributsDAventure(g.action, { i: g.rang }) };
  if ('paliers' in g) return { attrs: attributsDAventure(g.action, { id: g.id }) + apercuDe(g.paliers) };
  return {
    attrs: attributsDAventure(g.action, 'cle' in g ? { id: g.id, k: g.cle } : { id: g.id }),
    taille: g.action === 'hospice' || g.action === 'larmes' ? tailleDuGeste(nombre) : 'petite',
  };
}

interface Palier {
  apports: readonly { icone: string; chiffre?: string; texte: string }[];
  prix: readonly { nombre: number; unite: string; icone: string; manque: boolean }[];
}

const niveaux = (n: number, max: number) => rangDePas({ pleins: n + 1, total: max, taille: 'petit' });

const apports = (p: Palier) => p.apports.map(({ icone: id, chiffre, texte }) => {
  const marque = chiffre ? esc(texte).replace(esc(chiffre), () => `<b class="chiffres">${esc(chiffre)}</b>`) : esc(texte);
  return `<span class="apport">${picto(icone(id), 20)}<span>${marque}</span></span>`;
}).join('');

const prixDuPalier = (p: Palier) => p.prix.map(({ nombre, icone: id, unite, manque }) =>
  `<td class="prix${manque ? ' manque' : ''}">${nombre ? `<span class="cout" aria-label="${nombre} ${esc(unite)}">${picto(icone(id), 20)}<b class="chiffres">${nombre}</b></span>` : ''}</td>`).join('');

/** La même planche de paliers sur l'enseigne et sur le bouton d'amélioration. */
export function apercuDesPaliers(nom: string, n: number, ruine: boolean, paliers: readonly Palier[]): Apercu {
  const lignes = paliers.map((p, i) => {
    const etat = i < n ? 'bati' : i === n ? 'ici' : i === n + 1 ? 'prochain' : 'loin';
    return `<tr class="${etat}"${i === n ? ' aria-current="true"' : ''}><th scope="row">${niveaux(i, paliers.length)}<span class="rub">${{ bati: i ? 'Bâti' : 'Départ', ici: 'Ici', prochain: 'Prochain', loin: '' }[etat]}</span></th>
      <td class="offre">${apports(p)}</td>
      ${i <= n ? `<td class="prix acquis" colspan="${p.prix.length}">${i ? picto(icone('interface/fait'), 20) : ''}</td>` : prixDuPalier(p)}</tr>`;
  }).join('');
  return {
    nom, nature: `Palier ${n + 1} sur ${paliers.length}${ruine ? ' · en ruine' : ''}`,
    planche: `<table class="paliers-apercu"><tbody>${lignes}</tbody></table>`,
  };
}

export function enseigneDeService(o: { icone: string; niveau: number; total: number; ruine: boolean; apercu: Apercu; effet: string; ameliorer?: string }) {
  const apercu = apercuDe(o.apercu);
  return `<div class="enseigne-service"${apercu}>${cartouche({ icone: icone(o.icone), nom: `Palier ${o.niveau + 1} sur ${o.total}`, sous: niveaux(o.niveau, o.total), ferme: o.ruine })}</div>
    <div class="paliers"><p class="effet-actuel"${apercu}>${esc(o.effet)}</p></div>
    ${o.ameliorer ?? '<span class="etiquette rectangle or">Achevé</span>'}`;
}

const vignette = (id: string, ferme = false) => `<div class="vignette-carte">${medaillon(icone(id), { taille: 'grand', ferme })}</div>`;
export const placard = (id: string, titre: string, sous = '') => `<div class="placard">${medaillon(icone(id), { taille: 'grand', ferme: true })}<div class="nom-propre grand gothique">${esc(titre)}</div>${sous ? glose({ texte: esc(sous) }) : ''}</div>`;

interface Offre {
  icone: string; nom: string; effet: string; duree?: string; clos?: boolean;
  gestes?: string[]; renvoi?: { id: string; confirmer: boolean; refus: string | null };
}
export function carteDeService(o: Offre) {
  const renvoi = o.renvoi && renvoiDuMembre(o.renvoi.id, o.renvoi.confirmer, o.renvoi.refus);
  const titre = `<div class="nom-propre moyen gothique">${esc(o.nom)}</div>`;
  const effet = `<p class="effet">${esc(o.effet)}</p>${o.duree ? `<span class="sous-titre">${esc(o.duree)}</span>` : ''}`;
  const corps = o.gestes ? `${titre}${effet}
      ${o.gestes.join('')}` : `${titre}
    ${effet}${renvoi ?? ''}`;
  return `<article class="carte-service soin${o.clos ? ' clos' : ''}">${vignette(o.icone, o.clos)}${corps}</article>`;
}

function renvoiDuMembre(id: string, confirmer: boolean, refus: string | null) {
  return confirmer
    ? confirmationDuRenvoi(id)
    : plaque('Renvoyer', attributsDAventure('congedier', { id }), { armee: !refus, fermee: !!refus, titre: esc(refus ?? '') });
}

interface Recrue {
  portrait: string; nom: string; carriere: string; espece: string; devise: string; blessures: number; engager: string;
  role?: { icone: string; nom: string };
  voie?: { signe: string; nom: string; apercu?: ApercuDAventure };
  talent?: { nom: string; apercu?: ApercuDAventure };
}
export function carteDeRecrue(c: Recrue) {
  const { voie, talent, role } = c;
  return `<article class="carte-service recrue">${c.portrait}
      <div class="nom-propre grand gothique">${esc(c.nom)}</div>
      <div class="sous-titre">${esc(c.carriere)} · ${esc(c.espece)}</div>
      ${role ? `<div class="role">${picto(icone(role.icone), 18)}${esc(role.nom)}</div>` : ''}<p class="effet">${esc(c.devise)}</p>
      <div class="traits">${voie ? mention({ genre: 'talent', nom: `${voie.signe}${esc(voie.nom)}`, apercu: voie.apercu }) : ''}${talent ? mention({ genre: 'talent', nom: esc(talent.nom), apercu: talent.apercu }) : ''}${mention({ genre: 'caracteristique', nom: 'Blessures', rang: c.blessures })}</div>
      ${c.engager}</article>`;
}

/** Une mesure se compare à l'objet déjà équipé. */
export interface Mesure { nom: string; valeur: string | number; ecart?: number; chiffre?: boolean; bulle?: string }
function mesuresDesObjets(mesures: readonly Mesure[]) {
  return mesures.map(({ nom, valeur, ecart, bulle, chiffre }) => {
    const tendance = ecart == null ? '' : ecart > 0 ? 'hausse' : ecart < 0 ? 'baisse' : 'egal';
    return `<div class="mesure${typeof valeur === 'string' ? ' mot' : ''} ${tendance}"${bulle ? ` data-bulle="${esc(bulle)}"` : ''}><span class="sous-titre">${esc(nom)}</span><b class="chiffres">${esc(valeur)}</b>${ecart ? `<i class="chiffres">${ecart > 0 ? '▲' : '▼'}${chiffre ? avecSigne(ecart) : ''}</i>` : ecart === 0 ? '<i class="chiffres">=</i>' : ''}</div>`;
  }).join('');
}

interface Emplacement {
  cle: string; titre: string; ouvert: boolean; nom: string; icone?: string; mesures: Mesure[]; resume: string;
  qualites?: string; munitions?: { label: string; nombre: number };
}
export function tuileDEquipement(o: Emplacement): string {
  const { ouvert, munitions: reste } = o;
  const traits = o.qualites || reste ? `<span class="traits">${o.qualites ?? ''}${reste ? mention({ genre: 'objet', nom: esc(reste.label), rang: `× ${reste.nombre}`, malus: !reste.nombre }) : ''}</span>` : '';
  return `<button type="button" class="emplacement${ouvert ? ' choisi' : ''}" ${attributsDAventure('emplacement', { k: o.cle })}><span class="boite-objet${o.icone ? '' : ' sans-objet'}">${o.icone ? picto(icone(o.icone), ouvert ? 26 : 22) : ''}</span>
      <span class="t"><span class="sous-titre">${esc(o.titre)}</span><span class="nom-objet">${esc(o.nom)}</span>${ouvert ? `${o.mesures.length ? `<span class="mesures">${mesuresDesObjets(o.mesures)}</span>` : ''}${traits}` : o.resume ? `<span class="resume chiffres">${esc(o.resume)}</span>` : ''}</span></button>`;
}

interface Article {
  icone: string; nom: string; mesures: Mesure[]; qualites: string; acheter: string;
  surcharge?: string; deuxMains?: boolean; secondaire?: string; maitrise?: { mot: string; bulle: string };
}
export function carteDArticle(o: Article) {
  const { secondaire, maitrise } = o;
  const mains = o.deuxMains ? mention({ genre: 'trait', nom: 'Deux mains', malus: true, apercu: secondaire ? { nom: 'Deux mains', texte: `${secondaire} quitte sa main.` } : undefined }) : '';
  const defaut = maitrise ? mention({ genre: 'trait', nom: esc(maitrise.mot), malus: true, apercu: { nom: maitrise.mot, texte: maitrise.bulle } }) : '';
  const poids = o.surcharge ? mention({ genre: 'trait', nom: 'Trop lourd', malus: true, apercu: { nom: 'Trop lourd', texte: o.surcharge } }) : '';
  return `<article class="carte-service article"><header><span class="boite-objet">${picto(icone(o.icone), 26)}</span><span class="nom-propre petit gothique">${esc(o.nom)}</span></header><div class="mesures">${mesuresDesObjets(o.mesures)}</div><div class="traits">${mains}${defaut}${o.qualites}${poids}</div>${o.acheter}</article>`;
}

interface Provision { nom: string; icone: string; apercu?: ApercuDAventure; prix: string; porteur: string; cle: string; refus?: string | null }
/** Le comptoir : la ligne s'achète d'un clic, son prix au bout ; refusée, elle dit pourquoi au survol et ne se presse pas. */
export function provisionsEnVente(vente: Provision[]) {
  return vente.length ? `<div class="provisions defile">${vente.map((a) => ligneDeListe({
    marque: picto(icone(a.icone), 20), nom: esc(a.nom), apercu: a.apercu, refus: a.refus ?? undefined,
    attrs: a.refus ? '' : gesteDuService({ action: 'provision', id: a.porteur, cle: a.cle }).attrs,
    fin: `<em class="chiffres">${esc(a.prix)}</em>`,
  })).join('')}</div>` : '';
}

export const offreFermee = (verbe: string, refus: string, nombre: number) =>
  plaque(esc(verbe), '', { fermee: true, taille: tailleDuGeste(nombre), titre: esc(refus) });

export function carteDeRoute(o: { id: string; nom: string; recit: string; salles: number; maitres: string; purgee: boolean; refus?: string }) {
  const close = !!o.refus;
  return `<article class="carte-service route${close ? ' clos' : ''}">${vignette('scenario/voyage', close)}<div class="nom-propre moyen gothique">${esc(o.nom)}</div>
        <p class="effet">${esc(o.recit)}</p><span class="sous-titre">${o.salles} salles · maître : ${esc(o.maitres)}</span>
        ${o.purgee ? '<span class="etiquette rectangle or">Purgée</span>' : ''}
        ${plaque('Préparer', close ? '' : attributsDAventure('preparer', { id: o.id }), { icone: icone('scenario/voyage'), armee: !close, fermee: close, titre: esc(o.refus ?? '') })}</article>`;
}

interface Choix { cle: string; nom: string; actif: boolean; bulle: string }
interface Membre {
  id: string; tete: string; rangs: Choix[]; consignes: Choix[]; sac: string; provisions: string;
}
function carteDuDepart(h: Membre) {
  const boutons = (action: 'rang' | 'consigne', liste: Choix[]) => liste.map((c) =>
    plaque(esc(c.nom), attributsDAventure(action, { id: h.id, k: c.cle }), { taille: 'petite', armee: c.actif, titre: esc(c.bulle) })).join('');
  return `<section class="carte-service emporte">${h.tete}<div class="au-combat"><div class="choix-au-combat"><span class="rub">Au combat</span>${boutons('rang', h.rangs)}</div><div class="choix-au-combat">${boutons('consigne', h.consignes)}</div></div>
    <div class="cases-sac">${h.sac || glose({ texte: 'sac vide' })}</div>${h.provisions}</section>`;
}

export type PageDeService =
  | { type: 'cartes'; cartes: string[] }
  | { type: 'equipement'; porteur: string; emplacements: string[]; offres: string[]; vide: string }
  | { type: 'soins'; porteur: string; sejours?: string; soins: string[]; remedes: string }
  | { type: 'progression'; progression: string }
  | { type: 'chronique'; journal: readonly string[] }
  | { type: 'depart'; groupe: Membre[]; places: number; choisis: number };

function corpsDeService(page: PageDeService): { classe: string; corps: string; pied?: string } {
  switch (page.type) {
    case 'cartes': return { classe: 'rangee', corps: page.cartes.join('') };
    case 'progression': return { classe: 'salle', corps: page.progression };
    case 'chronique': return { classe: 'annales', corps: `<ol class="chronique">${page.journal.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>` };
    case 'equipement': {
      const ample = page.offres.length <= 4;
      return {
        classe: 'forge',
        corps: `<div class="porteur">${page.porteur}
    ${page.emplacements.join('\n    ')}</div><div class="etal${ample ? ' ample' : ''}" style="--colonnes:${ample ? 4 : 5}">${page.offres.join('') || page.vide}</div>`,
      };
    }
    case 'soins': {
      const remedes = page.remedes ? `<article class="carte-service remedes"><div class="nom-propre moyen gothique">Potions et remèdes</div>${page.remedes}</article>` : '';
      return {
        classe: 'chapelle',
        corps: `<div class="porteur">${page.porteur}${page.sejours != null ? `<div class="rub">À l’hospice</div><div class="sejours">${page.sejours}</div>` : ''}</div>
      <div class="etal ample" style="--colonnes:4">
      ${page.soins.join('\n      ')}
      ${remedes}</div>`,
      };
    }
    case 'depart': {
      const libres = Array.from({ length: Math.max(0, page.places - page.groupe.length) }, () => '<section class="carte-service emporte libre"><span class="portrait-vide"></span><span class="place-libre">Place libre</span><span class="sous-titre">un héros du socle</span></section>');
      return {
        classe: 'rangee', corps: [...page.groupe.map(carteDuDepart), ...libres].join(''),
        pied: plaque(`Partir avec ${page.choisis} héros`, 'data-a="partir"', { icone: icone('scenario/voyage'), armee: page.choisis > 0, fermee: !page.choisis, taille: 'appel', titre: page.choisis ? '' : 'Choisissez au moins un héros au socle.' }),
      };
    }
  }
}

export function enseigneDeRoute(salles: number, maitres: string, recit: string) {
  return `<div class="enseigne-service">${cartouche({ icone: icone('scenario/voyage'), nom: `${salles} salles`, sous: `maître : ${esc(maitres)}` })}</div>
      <div class="paliers"><p class="effet">${esc(recit)}</p></div>${plaque('Autre route', 'data-a="batiment" data-id="cartographe"', { icone: icone('expedition/cartographie') })}`;
}

export const enseigneDuJournal = (jour: number) =>
  `<div class="enseigne-service">${cartouche({ icone: icone('navigation/journal'), nom: `Jour ${jour}`, sous: 'ce que la compagnie a vécu' })}</div><div class="paliers"></div>`;

interface Etablissement { id?: string; nom: string; icone: string; actif: boolean; indication?: string }
function railDesEtablissements(rail: Etablissement[]) {
  return `<nav class="rail-etablissements">${rail.map((b) => plaque(esc(b.nom), b.id ? attributsDAventure('batiment', { id: b.id }) : 'data-a="chronique"', { icone: icone(b.icone), armee: b.actif, taille: 'petite', titre: esc(b.indication ?? '') })).join('')}</nav>`;
}

export function cadreDeService(o: { titre: string; tete: string; bourse: string; trophees: string; rail?: Etablissement[]; page: PageDeService }) {
  const page = corpsDeService(o.page);
  return cadreA(CADRES.batiment, `<div class="tete-service">${o.tete}<div class="ressources bourse-service"><span class="etiquette compte or">${esc(o.bourse)}</span><span class="etiquette compte or">${esc(o.trophees)}</span></div>
      ${croix(icone('interface/fermer'), 'data-a="fermer-panneau"', 'petit')}</div>
      ${o.rail ? railDesEtablissements(o.rail) : ''}<div class="corps-service ${page.classe}">${page.corps}</div>${page.pied ? `<div class="pied-service">${page.pied}</div>` : ''}`, { ruban: esc(o.titre), classe: 'page-service', etire: true });
}
