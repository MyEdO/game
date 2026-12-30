/** Le panneau d'une étape, d'un lieu, d'une route ou d'une décision. */
import { memoParIdentite } from '../../../src/lib/memoParIdentite';
import { PAYSAGE_DU_SOIR } from '../../kit/decision';
import type { CadrageDeLaCarte } from '../../kit/carteDuMonde';
import { decorDuCabinet } from '../../kit/decorDuCabinet';
import { monterLeGabarit } from '../../kit/gabarits';
import { courseDe } from '../../kit/epreuve';
import { esc } from '../../kit/kit';
import { carteFigee, VUE_D_ENSEMBLE } from '../carte';
import { defilementDeLaPage, defilerLaPage, texteDeLaConsigne, type Cadre } from './cadre';
import { annoncesDe, noteDuCarnet } from './nouvelles';
import { retenirLeDecor, type Gestion } from './tenue';
import { alEcranDuLieu, type Panneau } from './vue';

/** Le panneau `v` et ce que ses écrans en lisent. */
interface Lu { v: Panneau; disposition: string; tenues: Panneau['zones']; ici: NonNullable<Panneau['monde']>['lieux'][number] | undefined }

type Dessin = (g: Gestion, lu: Lu, c: Cadre) => boolean;

const defileurDe = (g: Gestion, motif: string) => () => g.vue.querySelector<HTMLElement>(motif);

const auTableau: Dessin = (g, { v }, c) => {
  const annonces = g.tableau && annoncesDe(v.zones, g.tableau.service);
  if (!g.tableau || !annonces) return false;
  c.poser(monterLeGabarit('carnet', annonces, g.dessins, { dessus: c.message, fermer: true, pressee: g.tableau.pressee }));
  return true;
};

const enRoute: Dessin = (g, { v, disposition }, c) => {
  const trajet = monterLeGabarit('enRoute', { zones: v.zones, disposition, avis: c.message, bord: { ...g.bord }, bataille: { ouverte: g.scene }, nuit: g.tableDeJeu, duJet: v.duJet }, g.dessins);
  const avant = g.trajetMontre;
  g.trajetMontre = '';
  if (!trajet) return false;
  // L'écran et ses couchages gardent leur défilement d'un réglage à l'autre ; ce qui s'y ouvre ou y tombe se lit d'en haut.
  const jets = [...v.zones['fenetre.corps'], ...v.zones['groupe.heros'].flatMap((h) => h.elements)].flatMap((e) => (e.type === 'jet' ? [[e.id, e.resultat]] : []));
  g.trajetMontre = JSON.stringify([disposition, g.bord.station, g.bord.postes, v.zones['fenetre.titre'].map((l) => l.texte), v.zones['fenetre.etape'].map((l) => l.texte), jets]);
  const hauteur = g.trajetMontre === avant ? defilementDeLaPage(g) : 0;
  const couchages = defileurDe(g, '#dortoir [data-defile]');
  const haut = couchages()?.scrollTop ?? 0;
  c.poser(trajet, () => {
    retenirLeDecor(g);
    if (haut) couchages()?.scrollTo(0, haut);
    defilerLaPage(g, hauteur);
  });
  return true;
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
  const { pressee } = g.carnet;
  if (g.carnet.ouvert && v.auCarnet) c.poser(monterLeGabarit('carnetDeScene', { zones: v.zones, pressee, refus: v.refus }, g.dessins), undefined, { sansCoin: true });
  else if (g.carnet.ouvert) c.poser(monterLeGabarit('carnet', v.zones, g.dessins, { dessus: c.message, fermer: true, pressee }));
  return g.carnet.ouvert;
};

const surLaCarteDuMonde: Dessin = (g, { v, disposition }, c) => {
  if (disposition === 'carteDuMonde') g.surLeMonde = { vue: v, tenue: g.surLeMonde?.tenue ?? {} };
  if (!g.surLeMonde) return false;
  const { vue: { monde, zones: ouverte }, tenue } = g.surLeMonde;
  const feuille = (cadrage: CadrageDeLaCarte, tus: ReadonlySet<string>) => (monde ? carteFigee(monde, { ...VUE_D_ENSEMBLE, ...cadrage }, { choisi: tenue.choisi ?? null, tus }) : '');
  // Sur une colonne, la carte garde son défilement d'un geste à l'autre ; ouverte, elle se défile sur le groupe.
  const sousLeDoigt = defileurDe(g, '#monde > .fond');
  const avant = sousLeDoigt();
  const defile = avant && { left: avant.scrollLeft, top: avant.scrollTop };
  c.poser(monterLeGabarit('carteDuMonde', ouverte, g.dessins, { ...tenue, feuille, avis: c.message, ...(v === g.surLeMonde.vue ? {} : { fenetre: v.zones }) }), () => {
    const carte = sousLeDoigt(), groupe = carte?.querySelector<HTMLElement>('.lieu-de-la-carte.ici');
    if (carte && defile) carte.scrollTo(defile);
    else if (carte && groupe) carte.scrollTo(groupe.offsetLeft - carte.clientWidth / 2, groupe.offsetTop - carte.clientHeight / 2);
  });
  return true;
};

const surfaceDe = memoParIdentite(({ v, ici }: Lu): string =>
  (v.monde ? carteFigee(v.monde, ici ? { niveau: 1, centre: ici } : VUE_D_ENSEMBLE, { choisi: ici?.id ?? null }) : ''));

const auDepart: Dessin = (g, lu, c) => {
  const { v, ici } = lu;
  const depart = monterLeGabarit('preparatifs', v.zones, g.dessins, { surface: surfaceDe(lu), nom: ici?.nom, avis: c.message, roles: v.rolesDeRoute });
  if (!depart) return false;
  const demandes = defileurDe(g, '.preparer-le-depart .demandes');
  const haut = demandes()?.scrollTop ?? 0;
  c.poser(depart, () => demandes()?.scrollTo(0, haut));
  return true;
};

const auLieu: Dessin = (g, lu, c) => {
  const { v, disposition, ici } = lu;
  if (!alEcranDuLieu(v, disposition)) return false;
  const avant = g.panneauDuLieu;
  g.panneauDuLieu = JSON.stringify([ici?.id, v.zones['fenetre.titre'][0]?.texte, g.volet]);
  const relu = g.panneauDuLieu === avant;
  const surPlace = defileurDe(g, '.sur-place > .fond');
  const haut = relu ? surPlace()?.scrollTop ?? 0 : 0, page = relu ? defilementDeLaPage(g) : 0;
  c.poser(monterLeGabarit('lieuOuvert', { 'journal.lignes': [], ...v.zones }, g.dessins, {
    surface: surfaceDe(lu), ...v.auLieu, gestes: v.auLieu?.gestes ?? '', nom: ici?.nom, volet: g.volet,
    avis: c.message + noteDuCarnet(g.neuves, g.dessins) + (v.etape ? texteDeLaConsigne(v.etape) : '') + (v.auLieu?.avis ?? ''),
  }), () => {
    retenirLeDecor(g);
    const fond = surPlace();
    if (fond) fond.scrollTop = haut;
    defilerLaPage(g, page);
  });
  return true;
};

const auChapitre: Dessin = (g, { v }, c) => {
  const chapitre = monterLeGabarit('chapitre', v.zones, g.dessins, { avis: c.message, decor: g.dessins.paysage(PAYSAGE_DU_SOIR) });
  if (chapitre) c.poser(chapitre);
  return !!chapitre;
};

const auChevet: Dessin = (g, { v }, c) => {
  if (v.etape) return false;
  const decor = v.zones['soins.praticien']?.length ? decorDuCabinet() : g.decorDuLieu?.() || g.dessins.paysage(PAYSAGE_DU_SOIR);
  const chevet = monterLeGabarit('soins', v.zones, g.dessins, { avis: c.message, decor, duJet: v.duJet });
  if (chevet) c.poser(chevet);
  return !!chevet;
};

const aLaDecision: Dessin = (g, { v, disposition, tenues }, c) => {
  if (v.etape) return false;
  const derriere = !!g.repit;
  const decision = monterLeGabarit('decision', tenues, g.dessins, { disposition, avis: v.refus ? esc(v.refus) : '', surLaCarte: v.surLaCarte, decor: g.decorDuLieu?.(), repit: g.repit });
  if (!decision) return false;
  c.poser(decision, () => {
    if (derriere) g.vue.querySelectorAll<HTMLElement>('.interlude .scene-fixe > :not(.fenetre-au-role, [data-piece="fenetre"], .avis-de-la-scene)').forEach((el) => { el.inert = true; });
  });
  return true;
};

/** Les écrans d'un panneau : le premier qui se dessine l'emporte. */
const ECRANS: readonly Dessin[] = [
  auTableau, uneCourseDevantLaScene, enRoute, unJetDevantLaScene, auCarnet, surLaCarteDuMonde, auDepart, auLieu, auChapitre, auChevet, devantLaScene, aLaDecision,
];

export function dessinerLePanneau(g: Gestion, v: Panneau, c: Cadre): void {
  const disposition = v.disposition ?? '';
  const lu: Lu = { v, disposition, tenues: { ...v.zones, ...v.duJet }, ici: v.monde?.lieux.find((l) => l.ici) };
  if (ECRANS.some((dessiner) => dessiner(g, lu, c))) return;
  const z = { 'journal.lignes': [], ...lu.tenues };
  c.poser(v.etape ? monterLeGabarit('etape', z, g.dessins, { etape: v.etape, disposition, dessus: c.message })
    : monterLeGabarit('panneaux', z, g.dessins, { disposition, dessus: c.coin + c.message }), undefined, { sansCoin: true });
}
