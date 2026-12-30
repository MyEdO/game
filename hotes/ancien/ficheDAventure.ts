/** La fiche à onglets et la progression d'un membre de compagnie. MyEdO/game#5236, #5805 */
import type { ApercuDAventure as Apercu } from './renduDAventure';
import { dessinDeLIcone as icone } from '../../src/hote/icones';
import { CADRES } from '../kit/ecran';
import { cadreA } from './ecran';
import { caseDeCarac, fiche, type CaseDeCarac, type Identite } from './fiche';
import { apercuDe, esc, picto, portrait, type DessinDIcone } from '../kit/kit';
import { caseObjet, medaillon, onglets, plaque } from './primitives';
import { ligneDeListe, puce } from '../kit/listes';
import { mention } from './primitives';
import { etiquette } from './primitives';
import { glose } from '../kit/textes';
import { attributsDAventure, confirmationDuRenvoi } from './piecesDAventure';

/** L'achat en PX partage le prix et le refus des autres achats de la compagnie. */
export interface OffreEnPX {
  verbe: string;
  prix: number;
  avoir: number;
  refus?: string | null;
  suite?: string;
  apercu?: Apercu;
  geste: { action: 'pas'; genre: 'carac' | 'competence'; cle: string; spec?: string }
    | { action: 'sort'; cle: string } | { action: 'talent'; indice: number } | { action: 'niveau' | 'plan' };
}

type Achat = (o: Pick<OffreEnPX, 'verbe' | 'prix' | 'avoir' | 'refus' | 'suite'> & { attrs: string; taille?: 'petite' }) => string;

export function achatEnPX(achat: Achat, id: string, { geste, apercu, ...offre }: OffreEnPX): string {
  return achat({ ...offre, ...gesteEnPX(id, { geste, apercu }) });
}

export function gesteEnPX(id: string, { geste, apercu }: Pick<OffreEnPX, 'geste' | 'apercu'>) {
  const champs: Record<string, string | number> = { id };
  if (geste.action === 'pas') {
    champs.g = geste.genre;
    champs.k = geste.cle;
    if (geste.spec) champs.s = geste.spec;
  } else if (geste.action === 'sort') champs.k = geste.cle;
  else if (geste.action === 'talent') champs.i = geste.indice;
  const attrs = attributsDAventure(geste.action, champs) + (apercu ? apercuDe(apercu) : '');
  return { attrs, taille: geste.action === 'niveau' || geste.action === 'plan' ? undefined : 'petite' as const };
}

export interface Augmentations { points: number; objectif?: number; pas: number; achat?: string }
export interface CaracDAventure extends Pick<CaseDeCarac, 'abr' | 'valeur'> { apercu?: Apercu; augmentations?: Augmentations }
export interface CompetenceDAventure {
  nom: string;
  apercu?: Apercu;
  carac?: { abr: string; apercu?: Apercu } | null;
  valeur: number;
  pourLeNiveau: boolean;
  augmentations: Augmentations;
}
interface Acquisition { nom: string; apercu?: Apercu; acquis: boolean; fois?: number; precision?: string; achat?: string }
export interface ConditionDuNiveau { fait: boolean; texte: string; compte?: string }
interface Progression {
  porteur: string;
  pxDisponibles: number;
  carriere: string;
  suivant: string | { titre: string; exigences: ConditionDuNiveau[]; achat: string };
  plan?: { apercu: Apercu; achat: string };
  caracs: CaracDAventure[];
  talents: Acquisition[];
  competences: CompetenceDAventure[];
  sorts?: { titre: string; liste: Acquisition[] | string };
}

const note = (texte: string) => glose({ texte: esc(texte) });
const fait = icone('interface/fait');
const quantite = (n: number) => `<em class="chiffres">×${n}</em>`;

function condition({ fait: coche, texte, compte }: ConditionDuNiveau): string {
  const marque = coche ? `<i class="trou plein">${picto(fait, 14)}</i>` : '<i class="trou"></i>';
  return `<div class="exige">${marque}<span>${esc(texte)}</span>${compte ? `<span class="cpt chiffres">${esc(compte)}</span>` : ''}</div>`;
}

/** Chaque cran représente un pas entier. Le dernier pas commencé garde sa part exacte. */
function marqueDesPoints({ points, objectif, pas }: Augmentations): string {
  if (objectif === undefined) return `<span class="points chiffres">+${points}</span>`;
  const crans = Array.from({ length: pas > 0 ? objectif / pas : 0 }, (_, i) => {
    const part = Math.max(0, Math.min(pas, points - i * pas)) / pas;
    return part >= 1 ? '<i class="plein"></i>' : part > 0 ? `<i style="--part:${part * 100}%"></i>` : '<i></i>';
  });
  return `<span class="crans" role="img" aria-label="+${points} sur +${objectif}">${crans.join('')}</span>`;
}

const caseDuProfil = ({ augmentations, ...caseDuKit }: CaracDAventure): CaseDeCarac =>
  augmentations ? { ...caseDuKit, marquee: true, sous: marqueDesPoints(augmentations) + (augmentations.achat ?? '') } : caseDuKit;

const competences = (liste: CompetenceDAventure[]) => liste.map((k) => ligneDeListe({
  marque: k.carac ? mention({ genre: 'caracteristique', nom: esc(k.carac.abr), apercu: k.carac.apercu }) : '', nom: esc(k.nom), apercu: k.apercu,
  fin: `${k.pourLeNiveau ? etiquette({ texte: 'pour le niveau', variante: 'pastille' }) : ''}${marqueDesPoints(k.augmentations)}<span class="val chiffres" data-bulle="Valeur de son Test">${k.valeur}</span>${k.augmentations.achat ?? ''}`,
})).join('');

const acquisitions = (liste: Acquisition[]) => liste.map(({ nom, apercu, acquis, fois = 0, precision = '', achat = '' }) =>
  ligneDeListe({ marque: puce(acquis ? fait : undefined), nom: esc(nom), precision: esc(precision), fin: (fois > 1 ? quantite(fois) : '') + achat, apercu })).join('');

/** L'onglet et la salle de formation partagent ce panneau. */
export function progressionDAventure(p: Progression): string {
  const { suivant, plan, sorts } = p;
  const bourse = `<div class="bourse-px"><div class="px laiton"><div class="chiffres">${p.pxDisponibles}</div></div><div><b>PX à dépenser</b>${note(p.carriere)}</div></div>`;
  const niveau = typeof suivant === 'string' ? note(suivant) : `<div class="rub">${esc(suivant.titre)}</div><div class="exigences">
      ${suivant.exigences.map(condition).join('\n      ')}</div>
    ${suivant.achat}`;
  const conseil = plan ? `<div class="plan"${apercuDe(plan.apercu)}>${plan.achat}</div>` : '';
  const voie = sorts ? `<div class="rub">${esc(sorts.titre)}</div><div class="deux-colonnes">${typeof sorts.liste === 'string' ? note(sorts.liste) : acquisitions(sorts.liste)}</div>` : '';
  return `<div class="progression"><div class="porteur">${p.porteur}${bourse}${niveau}${conseil}</div>
    <div class="colonne"><div class="rub">Caractéristiques</div><div class="caracs">${p.caracs.map(caseDuProfil).map(caseDeCarac).join('')}</div>
      <div class="rub">Talents ${note('ceux qui agissent en combat')}</div>${acquisitions(p.talents)}</div>
    <div class="colonne"><div class="rub">Compétences ${note('celles qui servent ici')}</div><div class="deux-colonnes">${competences(p.competences)}</div>${voie}</div></div>`;
}

interface IdentiteDAventure extends Omit<Identite, 'pied' | 'corps'> {
  marques: string[];
  conseil?: string;
  renvoi?: { confirmer: boolean; refus: string | null };
}
interface Halte {
  provisions: { icone: DessinDIcone; nom: string; apercu?: Apercu; nombre: number; refus?: string | null; cle: string }[];
  priere?: { nom: string; apercu?: Apercu; refus: string; blesses: { id: string; buste: string; nom: string; precision: string }[] };
  vide: string;
}

type Carnet = { talents: Acquisition[]; autres?: string; conseil?: string }
  | { sorts: Acquisition[]; voie?: { titre: string; conseil: string } }
  | {
    equipement: { icone?: DessinDIcone; nom: string; apercu: Apercu }[];
    essentiels: string[];
    encombrement: string;
    sac: string;
    vide: string;
    atelier?: { titre: string; destination: string };
  };

interface FicheDAventure {
  id: string;
  noms: [string, string][];
  actif: string;
  vue: { progression: string } | {
    identite: IdentiteDAventure;
    bande: CaracDAventure[];
    gauche: { ruban: string; contenu: Halte | CompetenceDAventure[] | string };
    droite: Carnet;
  };
}

function identiteDuMembre(id: string, { renvoi, marques, conseil, ...identite }: IdentiteDAventure): Identite {
  const pied = !renvoi ? '' : renvoi.confirmer
    ? confirmationDuRenvoi(id)
    : `<button type="button" class="lien" ${attributsDAventure('congedier', { id })}${renvoi.refus ? ` disabled data-bulle="${esc(renvoi.refus)}"` : ''}>Renvoyer de la compagnie</button>`;
  return { ...identite, corps: marques.join('') + (conseil ? note(conseil) : ''), pied };
}

function halte(id: string, { provisions, priere, vide }: Halte): string {
  const reserve = provisions.map((q) => ligneDeListe({
    marque: medaillon(q.icone, { taille: 'petit', ferme: !!q.refus }), nom: esc(q.nom), apercu: q.apercu,
    fin: quantite(q.nombre) + plaque('Utiliser', attributsDAventure('utiliser', { id, k: q.cle }), { taille: 'petite', fermee: !!q.refus, armee: !q.refus, titre: esc(q.refus ?? '') }),
  })).join('');
  const soins = !priere ? '' : `<div class="rub">${esc(priere.nom)} ${note('une fois par expédition')}</div>${priere.refus ? note(priere.refus) : priere.blesses.map((x) => ligneDeListe({
    marque: portrait(x.buste, 'groupe', { taille: 'menu' }), nom: esc(x.nom), precision: esc(x.precision), apercu: priere.apercu,
    fin: plaque('Prier', attributsDAventure('prier', { id, k: x.id }), { taille: 'petite', armee: true }),
  })).join('')}`;
  return `<div class="rub">Provisions ${note('utilisables entre deux salles')}</div>${reserve || note(vide)}${soins}`;
}

function carnet(id: string, c: Carnet): string {
  if ('talents' in c) return `<div class="rub">Acquis ${note('ceux qui agissent en combat')}</div>${acquisitions(c.talents)}${c.autres ? note(c.autres) : ''}
    ${c.conseil ? note(c.conseil) : ''}`;
  if ('sorts' in c) return `<div class="rub">Connus ${note('lancés seuls en combat')}</div>${acquisitions(c.sorts) || note('aucun')}${c.voie ? `<div class="rub">${esc(c.voie.titre)}</div>${note(c.voie.conseil)}` : ''}`;
  return `<div class="rub">Porté ${note('le détail au survol')}</div>
    <div class="cases-equipement">${c.equipement.map((piece) => caseObjet({ ...piece, taille: 'grande' })).join('\n      ')}</div>
    <div class="essentiels">${c.essentiels.map((texte) => `<span>${esc(texte)}</span>`).join('')}</div>
    ${c.encombrement}
    <div class="rub">Sac</div><div class="cases-sac">${c.sac || note(c.vide)}</div>
    ${c.atelier ? `<div class="pied-equipement">${plaque(esc(c.atelier.titre), attributsDAventure('batiment', { id: c.atelier.destination, client: id }), { icone: icone('navigation/atelier'), taille: 'petite', armee: true })}</div>` : ''}`;
}

export function ficheDAventure({ id, noms, actif, vue }: FicheDAventure): string {
  const tete = onglets(noms, actif);
  if ('progression' in vue) return cadreA(CADRES.batiment, vue.progression, { classe: 'progresser', tete, etire: true });
  const { ruban, contenu } = vue.gauche;
  return fiche({
    identite: identiteDuMembre(id, vue.identite), bande: vue.bande.map(caseDuProfil),
    gauche: { ruban, contenu: typeof contenu === 'string' ? note(contenu) : Array.isArray(contenu) ? `<div class="defile">${competences(contenu)}</div>` : halte(id, contenu) },
    droite: { contenu: carnet(id, vue.droite), onglets: tete },
  });
}
