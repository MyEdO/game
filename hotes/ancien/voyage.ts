/** Les deux gabarits d'une aventure, les lieux sur leur panorama et la route au-dessus du terrain. MyEdO/game#5236 */
import { CADRES } from '../kit/ecran';
import { cadreA, cartoucheAuTitre, place } from './ecran';
import { actionDeCoin, caseObjet, medaillon, plaque } from './primitives';
import { esc, rond, type Apercu, type DessinDIcone } from '../kit/kit';
import { rangDePas } from './primitives';
import { glose, nom } from '../kit/textes';

export interface DessinsDuVoyage {
  icone: (id: string) => DessinDIcone;
  geste: (verbe: string, donnees?: Readonly<Record<string, string | number>>) => string;
  scene: (cadres: string) => string;
}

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

export interface Enseigne {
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
}

interface CarnetDuHameau extends Carnet {
  journal: string;
  objectif: { nom: string; bulle: string; pleins: number; total: number };
  action: { libelle: string; geste: string; icone: string; titre?: string; appel?: boolean };
}

export interface ActionDuSac {
  icone: string;
  nom: string;
  apercu?: Apercu;
  geste?: { action: string; id: string; cible?: string; choisi?: boolean };
  refus?: string | null;
}

interface Sac { porteur: string; objets: string; actions: readonly ActionDuSac[] }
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

interface Vue {
  nom: string;
  sous: string;
  fiche: string;
  carte: string;
  service?: string;
}

export interface VuesDuVoyage {
  hameau: Vue & { panorama: Panorama; carnet?: CarnetDuHameau };
  voyage: Vue & { fond: string; carnet?: CarnetDeVoyage };
}

type Cadres<C> = readonly { role: keyof typeof CADRES; zones: readonly (keyof C)[]; ruban?: string }[];

/** Une zone de carnet par donnée, un rôle de la scène fixe par cadre. Le socle est celui de la compagnie. */
export const HAMEAU = {
  titre: { icone: 'scenario/hameau', zone: 'nom' },
  cadres: [
    { role: 'carnet-du-hameau', zones: ['ressources', 'objectif', 'journal'] },
    { role: 'coins-du-hameau', zones: [] },
    { role: 'note', zones: ['etape'] },
    { role: 'action-de-coin', zones: ['action'] },
  ] satisfies Cadres<CarnetDuHameau>,
  classe: 'lieu', socle: ['groupe.heros'],
} as const;

export const VOYAGE = {
  titre: { icone: 'scenario/voyage', zone: 'nom' },
  cadres: [
    { role: 'colonne-gauche', ruban: 'Sacs', zones: ['sacs'] },
    { role: 'colonne-droite', zones: ['ressources', 'salles', 'index', 'annonce', 'avertissement', 'appel', 'refus', 'relire'] },
    { role: 'note', zones: ['etape'] },
    { role: 'coins', zones: [] },
    { role: 'frise', zones: ['salles', 'index'] },
  ] satisfies Cadres<CarnetDeVoyage>,
  classe: 'lieu', socle: ['groupe.heros'],
} as const;

const ressources = (valeurs: readonly string[]) =>
  `<div class="ressources">${valeurs.map((x) => `<span class="etiquette compte or">${esc(x)}</span>`).join('')}</div>`;

function noteDeQuete(q: Etape | undefined, { icone, geste: attributsDAventure }: DessinsDuVoyage): string {
  if (!q) return '';
  const d = q.destination;
  const geste = d ? attributsDAventure(d.geste, d.id === undefined ? {} : { id: d.id }) : '';
  const etape = `<div class="tete-quete">${nom({ texte: esc(q.titre) })}${geste ? plaque('Y aller', geste, { icone: icone('scenario/voyage'), taille: 'petite' }) : ''}</div><p class="consigne">${esc(q.consigne)}</p>`;
  return cadreA(CADRES.note, etape, { ruban: esc(q.quete), classe: 'note-quete' });
}

const coins = (role: 'coins-du-hameau' | 'coins', { icone }: DessinsDuVoyage) =>
  `<div class="coins${role === 'coins-du-hameau' ? ' haut' : ''}" ${place(CADRES[role])}>${rond(icone('navigation/journal'), 'Chronique', 'data-a="chronique"')}${rond(icone('interface/reglages'), 'Réglages', 'data-a="reglages"')}</div>`;

function scene(vue: Vue, titre: typeof HAMEAU.titre | typeof VOYAGE.titre, d: DessinsDuVoyage, carnet: () => string): string {
  if (vue.fiche) return vue.fiche;
  if (!vue.carte && vue.service !== undefined) return d.scene(vue.service);
  const cartouche = cartoucheAuTitre({ icone: d.icone(titre.icone), nom: esc(vue[titre.zone]), sous: esc(vue.sous) });
  return d.scene(cartouche + (vue.carte || carnet()));
}

export function hameauDuKit(vue: VuesDuVoyage['hameau'], d: DessinsDuVoyage): string {
  const { icone, geste: attributsDAventure } = d;
  const o = vue.panorama;
  const enseignes = vue.fiche || vue.carte || vue.service !== undefined ? [] : o.enseignes;
  const enseigne = (b: Enseigne) =>
    `<button type="button" class="enseigne${b.ruine ? ' ruine' : ''}${b.etape !== undefined ? ' quete' : ''}"${b.etape !== undefined ? ` data-bulle="${esc(b.etape)}"` : ''} style="left:${(100 * b.x) / o.largeur}%;top:${(100 * b.y) / o.hauteur}%" ${attributsDAventure('batiment', { id: b.id })}>
    ${medaillon(icone(b.icone), { taille: 'petit', ferme: b.ruine })}<span><span class="nom gothique">${esc(b.nom)}</span><span class="sous">${b.ruine ? 'en ruine' : esc(b.role)}</span></span>${b.peutBatir ? '<i class="pastille-batir" data-bulle="Vous pouvez bâtir"></i>' : ''}${b.soins ? '<i class="pastille-soins" data-bulle="Des blessés à soigner"></i>' : ''}</button>`;
  return `<div class="ecran hameau">
    <div class="panorama"><div class="toile">${o.dessin}${enseignes.map(enseigne).join('')}</div></div>
    ${o.victoire ? `<div class="bandeau-victoire gothique">${esc(o.victoire)}</div>` : ''}
    ${scene(vue, HAMEAU.titre, d, () => vue.carnet ? cadresDuHameau(vue.carnet, d) : '')}
  </div>`;
}

function cadresDuHameau(o: CarnetDuHameau, d: DessinsDuVoyage): string {
  const { icone, geste: attributsDAventure } = d;
  const { objectif: but, action: a } = o;
  const avancee = `<div class="but">${nom({ texte: esc(but.nom), taille: 'petit' })}<span data-bulle="${esc(but.bulle)}">${rangDePas({ pleins: but.pleins, total: but.total, taille: 'petit' })}</span></div>`;
  const geste = plaque(esc(a.libelle), attributsDAventure(a.geste), { icone: icone(a.icone), armee: true, titre: esc(a.titre ?? ''), taille: a.appel ? 'appel' : 'moyenne' });
  return HAMEAU.cadres.map(({ role }) => {
    switch (role) {
      case 'carnet-du-hameau': return `<div class="recit-lieu" ${place(CADRES[role])}>${ressources(o.ressources)}${avancee}<p>${esc(o.journal)}</p></div>`;
      case 'coins-du-hameau': return coins(role, d);
      case 'note': return noteDeQuete(o.etape, d);
      case 'action-de-coin': return actionDeCoin(geste, place(CADRES[role]));
    }
  }).join('');
}

function caseDuSac(a: ActionDuSac, { icone, geste: attributsDAventure }: DessinsDuVoyage): string {
  const g = a.geste;
  const attrs = g ? `${attributsDAventure(g.action, { id: g.id, ...(g.cible === undefined ? {} : { k: g.cible }) })}${g.choisi ? ' aria-pressed="true"' : ''}` : undefined;
  return caseObjet({ nom: a.nom, icone: icone(a.icone), apercu: a.apercu, refus: a.refus, attrs });
}

const sacsDuGroupe = (sacs: readonly Sac[], d: DessinsDuVoyage) =>
  `<div class="sacs">${sacs.map((s) => `<div class="sac-heros">${s.porteur}<div class="cases-sac">${s.objets + s.actions.map((a) => caseDuSac(a, d)).join('') || glose({ texte: 'sac vide' })}</div></div>`).join('')}</div>`;

function cadresDuVoyage(o: CarnetDeVoyage, d: DessinsDuVoyage): string {
  const { icone } = d;
  const salle = o.salles[o.index];
  const carte = `${ressources(o.ressources)}<div class="nom-propre grand gothique">${esc(salle.nom)}</div><p class="glose consigne">${esc(o.annonce)}</p>
        ${o.avertissement ? glose({ texte: esc(o.avertissement), variante: 'avertissement' }) : ''}
        <div class="gestes colonne pied-salle">${plaque(esc(o.appel), 'data-a="avancer"', { icone: icone(salle.icone), armee: !o.refus, fermee: !!o.refus, taille: 'appel', titre: esc(o.refus ?? '') })}${plaque('Rentrer au hameau', 'data-a="rentrer"', { icone: icone('scenario/voyage') })}${o.relire ? plaque('Relire la dernière salle', 'data-a="relire"', { icone: icone('navigation/compendium') }) : ''}</div>`;
  return VOYAGE.cadres.map((cadre) => {
    const rect = CADRES[cadre.role];
    switch (cadre.role) {
      case 'colonne-gauche': return cadreA(rect, sacsDuGroupe(o.sacs, d), { ruban: cadre.ruban, classe: 'colonne-sacs' });
      case 'colonne-droite': return cadreA(rect, carte, { classe: 'carte-salle' });
      case 'note': return noteDeQuete(o.etape, d);
      case 'coins': return coins(cadre.role, d);
      case 'frise': return `<ol class="frise-route" ${place(rect)}>${o.salles.map((s, i) => `<li class="${s.faite ? 'faite' : ''}${i === o.index ? ' ici' : ''}" data-bulle="${esc(s.nom)}">${medaillon(icone(s.icone), { taille: 'petit', ferme: s.faite })}</li>`).join('')}</ol>`;
    }
  }).join('');
}

export function voyageDuKit(vue: VuesDuVoyage['voyage'], d: DessinsDuVoyage): string {
  const ecran = scene(vue, VOYAGE.titre, d, () => vue.carnet ? cadresDuVoyage(vue.carnet, d) : '');
  return `<div class="ecran expedition">${vue.fond}${ecran}</div>`;
}
