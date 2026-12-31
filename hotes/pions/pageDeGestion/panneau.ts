/** Le panneau d'une étape, d'un lieu, d'une route ou d'une décision. */
import { memoParIdentite } from '../../../src/lib/memoParIdentite';
import type { CadrageDeLaCarte } from '../../kit/carteDuMondeDeScene';
import { decorDuCabinet } from '../../kit/decorDuCabinet';
import { monterLeGabarit } from '../../kit/gabarits';
import { courseDe } from '../../kit/epreuve';
import { fondPeint } from '../../kit/pleinEcranDeScene';
import { carteFigee, VUE_D_ENSEMBLE } from '../carte';
import { decorOuSoir, type Cadre } from './cadre';
import { annoncesDe, nouvellesAuLieu } from './nouvelles';
import { retenirLeDecor, type Gestion } from './tenue';
import { alEcranDuLieu, type Panneau } from './vue';

/** Le panneau `v` et ce que ses écrans en lisent. */
interface Lu { v: Panneau; disposition: string; tenues: Panneau['zones']; ici: NonNullable<Panneau['monde']>['lieux'][number] | undefined }

type Dessin = (g: Gestion, lu: Lu, c: Cadre) => boolean;

const auTableau: Dessin = (g, { v }, c) => {
  const annonces = g.tableau && annoncesDe(v.zones, g.tableau.service);
  if (!g.tableau || !annonces) return false;
  c.poserLaPage(monterLeGabarit('carnetDeScene', { zones: annonces, pressee: g.tableau.pressee, refus: v.refus }, g.dessins));
  return true;
};

const enRoute: Dessin = (g, { v, disposition }, c) => {
  const trajet = monterLeGabarit('enRoute', { zones: v.zones, disposition, bord: g.bord, bataille: g.scene, taverne: g.tableDeJeu, duJet: v.duJet, refus: v.refus }, g.dessins);
  if (trajet) c.poser(trajet, () => retenirLeDecor(g));
  return !!trajet;
};

const devantLaScene: Dessin = (g, { v, tenues }, c) => {
  if (!v.scene || !tenues['fenetre.titre'].length) return false;
  c.poser(monterLeGabarit('fenetreDeScene', { zones: tenues, ...v.scene, gravure: v.scene.gravure ?? undefined, refus: v.refus }, g.dessins));
  return true;
};

const unJetDevantLaScene: Dessin = (g, lu, c) => !!lu.v.duJet && devantLaScene(g, lu, c);

/** En scène, le jet d'une poursuite se joue comme tout jet, l'écart dessous. MyEdO/game#8024 */
const uneCourseDevantLaScene: Dessin = (g, lu, c) => {
  const course = courseDe(lu.v.zones['fenetre.corps']);
  return !!course && !!lu.v.duJet && devantLaScene(g, { ...lu, tenues: { ...lu.tenues, 'fenetre.corps': [...lu.tenues['fenetre.corps'].filter((e) => e !== course), course] } }, c);
};

const auCarnet: Dessin = (g, { v }, c) => {
  if (g.carnet.ouvert) c.poserLaPage(monterLeGabarit('carnetDeScene', { zones: v.zones, pressee: g.carnet.pressee, refus: v.refus }, g.dessins));
  return g.carnet.ouvert;
};

const surLaCarteDuMonde: Dessin = (g, { v, disposition, tenues }, c) => {
  if (disposition === 'carteDuMonde') g.surLeMonde = { vue: v, tenue: g.surLeMonde?.tenue ?? {} };
  if (!g.surLeMonde) return false;
  const { vue: { monde, zones }, tenue } = g.surLeMonde;
  const feuille = (cadrage: CadrageDeLaCarte, tus: ReadonlySet<string>) => (monde ? carteFigee(monde, { ...VUE_D_ENSEMBLE, ...cadrage }, { choisi: tenue.choisi ?? null, tus }) : '');
  // Sous le doigt, la carte garde son défilement d'un geste à l'autre ; ouverte, elle se défile sur le groupe.
  const sousLeDoigt = () => g.vue.querySelector<HTMLElement>('.gs-defile'), avant = sousLeDoigt(), defile = avant && { left: avant.scrollLeft, top: avant.scrollTop };
  c.poser(monterLeGabarit('carteDuMondeDeScene', { zones, tenue, feuille, refus: v.refus, ...(v === g.surLeMonde.vue ? {} : { fenetre: tenues }) }, g.dessins), () => {
    const carte = sousLeDoigt(), groupe = carte?.querySelector<HTMLElement>('.gs-etiquette.ici');
    if (carte && defile) carte.scrollTo(defile);
    else if (carte && groupe) carte.scrollTo(groupe.offsetLeft - carte.clientWidth / 2, groupe.offsetTop - carte.clientHeight / 2);
  });
  return true;
};

const surfaceDe = memoParIdentite(({ v, ici }: Lu): string =>
  (v.monde ? carteFigee(v.monde, ici ? { niveau: 1, centre: ici } : VUE_D_ENSEMBLE, { choisi: ici?.id ?? null }) : ''));

const auDepart: Dessin = (g, { v }, c) => {
  if (!v.depart) return false;
  c.poserLaPage('recrutement' in v.depart ? monterLeGabarit('recrutementDeScene', { ...v.depart.recrutement, refus: v.refus }, g.dessins) : monterLeGabarit('departDeScene', { ...v.depart.depart, outils: [], refus: v.refus }, g.dessins));
  return true;
};

const auLieu: Dessin = (g, lu, c) => {
  const { v, disposition, ici } = lu;
  if (!alEcranDuLieu(v, disposition)) return false;
  c.poser(monterLeGabarit('lieuDeScene', {
    zones: v.zones, surface: surfaceDe(lu), nom: ici?.nom, volet: g.volet, refus: v.refus, sortie: v.auLieu?.sortie, appel: v.auLieu?.appel,
    nouvelles: [...nouvellesAuLieu(g.neuves), ...(v.etape ? [{ arrive: v.etape.objectif, dit: v.etape.aide }] : []), ...(v.auLieu?.nouvelles ?? [])],
  }, g.dessins), () => retenirLeDecor(g));
  return true;
};

const auChapitre: Dessin = (g, { v }, c) => {
  const chapitre = monterLeGabarit('chapitreDeScene', { zones: v.zones, refus: v.refus }, g.dessins);
  if (chapitre) c.poser(chapitre);
  return !!chapitre;
};

const auChevet: Dessin = (g, { v }, c) => {
  if (v.etape) return false;
  const fond = v.zones['soins.praticien']?.length ? fondPeint(decorDuCabinet()) : decorOuSoir(g);
  const chevet = monterLeGabarit('soinsDeScene', { zones: v.zones, duJet: v.duJet, fond, refus: v.refus }, g.dessins);
  if (chevet) c.poser(chevet);
  return !!chevet;
};

/** La fenêtre qui tient la main hors de tout écran, devant le décor du dernier lieu. */
const aLaFenetre: Dessin = (g, { v, tenues }, c) => {
  if (v.etape || !tenues['fenetre.titre'].length) return false;
  c.poser(monterLeGabarit('fenetreDeScene', { zones: tenues, rencontre: null, decor: decorOuSoir(g), refus: v.refus }, g.dessins));
  return true;
};

/** Les écrans d'un panneau : le premier qui se dessine l'emporte. */
const ECRANS: readonly Dessin[] = [
  auTableau, uneCourseDevantLaScene, enRoute, unJetDevantLaScene, auCarnet, surLaCarteDuMonde, auDepart, auLieu, auChapitre, auChevet, devantLaScene, aLaFenetre,
];

export function dessinerLePanneau(g: Gestion, v: Panneau, c: Cadre): void {
  const disposition = v.disposition ?? '';
  const lu: Lu = { v, disposition, tenues: { ...v.zones, ...v.duJet }, ici: v.monde?.lieux.find((l) => l.ici) };
  if (ECRANS.some((dessiner) => dessiner(g, lu, c))) return;
  const z = { 'journal.lignes': [], ...lu.tenues };
  if (!v.etape) throw new Error(`Aucun écran ne montre la disposition « ${disposition} »`);
  v.etape.dessiner(z, c);
}
