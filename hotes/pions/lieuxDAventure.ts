/** Les cadres du lieu, sur un panorama ou sur le plateau du groupe. MyEdO/game#5236, #6789 */
import { dessinDeLIcone as icone } from '../../src/hote/icones';
import { CADRES, cadreA, cartoucheAuTitre, place } from '../kit/ecran';
import { actionDeCoin, caseObjet, esc, medaillon, plaque, rond, type Apercu } from '../kit/kit';
import { rangDePas } from '../kit/marques';
import { glose, nom } from '../kit/textes';
import type { EcranDAventure } from './ecranDAventure';
import { attributsDAventure } from './piecesDAventure';

interface Etape {
  quete: string;
  titre: string;
  consigne: string;
  destination?: { geste: string; id?: string };
}

interface Carnet {
  ressources: readonly string[];
  etape?: Etape;
}

const ressources = (valeurs: readonly string[]) =>
  `<div class="ressources">${valeurs.map((x) => `<span class="etiquette compte or">${esc(x)}</span>`).join('')}</div>`;

function noteDeQuete(q?: Etape): string {
  if (!q) return '';
  const d = q.destination;
  const geste = d ? attributsDAventure(d.geste, d.id === undefined ? {} : { id: d.id }) : '';
  const etape = `<div class="tete-quete">${nom({ texte: esc(q.titre) })}${geste ? plaque('Y aller', geste, { icone: icone('scenario/voyage'), taille: 'petite' }) : ''}</div><p class="consigne">${esc(q.consigne)}</p>`;
  return cadreA(CADRES.note, etape, { ruban: esc(q.quete), classe: 'note-quete' });
}

const coins = (haut: boolean) =>
  `<div class="coins${haut ? ' haut' : ''}" ${place(haut ? CADRES['coins-du-hameau'] : CADRES.coins)}>${rond(icone('navigation/journal'), 'Chronique', 'data-a="chronique"')}${rond(icone('interface/reglages'), 'Réglages', 'data-a="reglages"')}</div>`;

const titreDuLieu = (id: string, titre: string, sous: string) => cartoucheAuTitre({ icone: icone(id), nom: esc(titre), sous: esc(sous) });

interface Enseigne {
  x: number;
  y: number;
  id: string;
  icone: string;
  nom: string;
  role: string;
  ruine: boolean;
  etape?: string;
  peutBatir: boolean;
  soins: boolean;
}

/** Les ancres des enseignes sont exprimées dans le repère du dessin. */
interface Panorama {
  dessin: string;
  largeur: number;
  hauteur: number;
  enseignes: readonly Enseigne[];
  victoire?: string;
  scene: string;
}

export function hameau(o: Panorama): string {
  const enseigne = (b: Enseigne) =>
    `<button type="button" class="enseigne${b.ruine ? ' ruine' : ''}${b.etape !== undefined ? ' quete' : ''}"${b.etape !== undefined ? ` data-bulle="${esc(b.etape)}"` : ''} style="left:${(100 * b.x) / o.largeur}%;top:${(100 * b.y) / o.hauteur}%" ${attributsDAventure('batiment', { id: b.id })}>
    ${medaillon(icone(b.icone), { taille: 'petit', ferme: b.ruine })}<span><span class="nom gothique">${esc(b.nom)}</span><span class="sous">${b.ruine ? 'en ruine' : esc(b.role)}</span></span>${b.peutBatir ? '<i class="pastille-batir" data-bulle="Vous pouvez bâtir"></i>' : ''}${b.soins ? '<i class="pastille-soins" data-bulle="Des blessés à soigner"></i>' : ''}</button>`;
  return `<div class="ecran hameau">
    <div class="panorama"><div class="toile">${o.dessin}${o.enseignes.map(enseigne).join('')}</div></div>
    ${o.victoire ? `<div class="bandeau-victoire gothique">${esc(o.victoire)}</div>` : ''}
    ${o.scene}
  </div>`;
}

interface CarnetDuHameau extends Carnet {
  journal: string;
  objectif: { nom: string; bulle: string; pleins: number; total: number };
  action: { libelle: string; geste: string; icone: string; titre?: string; appel?: boolean };
}

function cadresDuHameau(titre: string, o: CarnetDuHameau): string {
  const { objectif: but, action: a } = o;
  const avancee = `<div class="but">${nom({ texte: esc(but.nom), taille: 'petit' })}<span data-bulle="${esc(but.bulle)}">${rangDePas({ pleins: but.pleins, total: but.total, taille: 'petit' })}</span></div>`;
  const geste = plaque(esc(a.libelle), attributsDAventure(a.geste), { icone: icone(a.icone), armee: true, titre: esc(a.titre ?? ''), taille: a.appel ? 'appel' : 'moyenne' });
  return `${titre}
      <div class="recit-lieu" ${place(CADRES['carnet-du-hameau'])}>${ressources(o.ressources)}${avancee}<p>${esc(o.journal)}</p></div>
      ${coins(true)}
      ${noteDeQuete(o.etape)}
      ${actionDeCoin(geste, place(CADRES['action-de-coin']))}`;
}

export interface ActionDuSac {
  icone: string;
  nom: string;
  apercu: Apercu;
  geste?: { action: string; id: string; cible?: string; choisi?: boolean };
  refus?: string | null;
}

function caseDuSac(a: ActionDuSac): string {
  const g = a.geste;
  const attrs = g ? `${attributsDAventure(g.action, { id: g.id, ...(g.cible === undefined ? {} : { k: g.cible }) })}${g.choisi ? ' aria-pressed="true"' : ''}` : undefined;
  return caseObjet({ nom: a.nom, icone: icone(a.icone), apercu: a.apercu, refus: a.refus, attrs });
}

interface Sac { porteur: string; objets: string; actions: readonly ActionDuSac[] }
const sacsDuGroupe = (sacs: readonly Sac[]) =>
  `<div class="sacs">${sacs.map((s) => `<div class="sac-heros">${s.porteur}<div class="cases-sac">${s.objets + s.actions.map(caseDuSac).join('') || glose({ texte: 'sac vide' })}</div></div>`).join('')}</div>`;

interface Salle { nom: string; icone: string; faite: boolean }
interface CarnetDeVoyage extends Carnet {
  salles: readonly Salle[];
  index: number;
  sacs: readonly Sac[];
  annonce: string;
  avertissement?: string;
  appel: string;
  refus?: string;
  relire: boolean;
}

export function cadresDuVoyage(titre: string, o: CarnetDeVoyage): string {
  const salle = o.salles[o.index];
  const carte = `${ressources(o.ressources)}<div class="nom-propre grand gothique">${esc(salle.nom)}</div><p class="glose consigne">${esc(o.annonce)}</p>
        ${o.avertissement ? glose({ texte: esc(o.avertissement), variante: 'avertissement' }) : ''}
        <div class="gestes colonne pied-salle">${plaque(esc(o.appel), 'data-a="avancer"', { icone: icone(salle.icone), armee: !o.refus, fermee: !!o.refus, taille: 'appel', titre: esc(o.refus ?? '') })}${plaque('Rentrer au hameau', 'data-a="rentrer"', { icone: icone('scenario/voyage') })}${o.relire ? plaque('Relire la dernière salle', 'data-a="relire"', { icone: icone('navigation/compendium') }) : ''}</div>`;
  return `${titre}
      ${cadreA(CADRES['colonne-gauche'], sacsDuGroupe(o.sacs), { ruban: 'Sacs', classe: 'colonne-sacs' })}
      ${cadreA(CADRES['colonne-droite'], carte, { classe: 'carte-salle' })}
      ${noteDeQuete(o.etape)}
      ${coins(false)}
      <ol class="frise-route" ${place(CADRES.frise)}>${o.salles.map((s, i) => `<li class="${s.faite ? 'faite' : ''}${i === o.index ? ' ici' : ''}" data-bulle="${esc(s.nom)}">${medaillon(icone(s.icone), { taille: 'petit', ferme: s.faite })}</li>`).join('')}</ol>`;
}

const expedition = (fond: string, scene: string) => `<div class="ecran expedition">${fond}${scene}</div>`;

type Lieu<M, V> = Pick<EcranDAventure<M, V>, 'nom' | 'socle' | 'vide'> & {
  sous: string;
  fiche: string;
  carte: string;
  service: { cadre: string } | null;
} & (
  | { type: 'hameau'; panorama: Omit<Panorama, 'scene'>; carnet: () => CarnetDuHameau }
  | { type: 'voyage'; fond: string; carnet: () => CarnetDeVoyage }
);

/** Une fiche remplace la scène. Un carton garde le titre et le socle, un service fournit son propre panneau.
 *  Le carnet ne se construit que si le lieu est découvert. MyEdO/game#5236 */
export function lieuDAventure<M, V>(ecran: (vue: EcranDAventure<M, V>) => string, o: Lieu<M, V>): string {
  const titre = titreDuLieu('scenario/' + o.type, o.nom, o.sous);
  const scene = o.fiche || ecran({
    nom: o.nom, classe: 'lieu', vide: o.vide, socle: o.socle,
    cadres: o.carte ? titre + o.carte : o.service ? o.service.cadre
      : o.type === 'hameau' ? cadresDuHameau(titre, o.carnet()) : cadresDuVoyage(titre, o.carnet()),
  });
  if (o.type === 'voyage') return expedition(o.fond, scene);
  return hameau({ ...o.panorama, scene, enseignes: o.fiche || o.carte || o.service ? [] : o.panorama.enseignes });
}
