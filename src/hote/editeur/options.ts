import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { libelleDAuteur } from '../../data/schemas/catalogue/libelles';
import {
  fichesDePersonnage,
  HAUTEURS,
  PINCEAUX,
  planDeLaVolee,
  sceneEditee,
  apparencesCrenelables,
  structuresDeLArete,
  ZONE_VARIANTS,
  CAPS_DES_PONTS,
  typesDeNavire,
  MOTIFS_DES_OUTILS,
  estOutilDuDecor,
  choixDuNoeud,
} from '../../noyau/index';
import type { Scene, SessionDEdition, WallPaint, OutilDuDecor } from '../../noyau/index';
import { pluriel, t } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Ligne } from '../elements';
import { couchesDeLaVue } from './pion';
import { boutonDEdition, emprise } from './champs';
import { optionsDArchitecture } from './selection';
import { refusDuNavire } from './formulaires';

/** Les sortes d'arête que pose l'outil murs. */
const PEINTURES: readonly WallPaint[] = ['wall', 'door', 'diagBack', 'diagFwd'];

/** Les options de la volée de la session `s` : l'étage qu'elle rejoint, son tracé, ses cotes si son plan tient, sinon,
 *  une case tracée, la raison du plan, en clair ; la poser (refusée avec cette raison) et effacer son tracé. */
function optionsDeLaVolee(s: SessionDEdition, toZ: number): (Choix | Ligne | Bouton)[] {
  const plan = planDeLaVolee(s)!;
  const etages = couchesDeLaVue(s)
    .map((z) => boutonDEdition(`etage/${z}`, t('ecran.editeur.couche', { z }), { geste: 'outil', outil: { mode: 'escalier', toZ: z } }, toZ === z));
  const arrondi = (m: number) => Math.round(m * 100) / 100;
  return [
    choix('etages', t('ecran.editeur.volee.etage'), etages),
    ligne('trace', t('ecran.editeur.volee.trace', { n: s.volee.length, s: pluriel(s.volee.length) })),
    ...(plan.ok ? [ligne('plan', t('ecran.editeur.volee.cotes', { de: arrondi(plan.from), a: arrondi(plan.to), cotes: plan.steps.map((p) => arrondi(p.height)).join(' · ') }))]
      : s.volee.length ? [ligne('plan', plan.reason)] : []),
    boutonDEdition('volee/poser', t('ecran.editeur.volee.poser'), { geste: 'poserVolee' }, false, plan.ok ? null : plan.reason),
    boutonDEdition('volee/effacer', t('ecran.editeur.volee.effacer'), { geste: 'effacerVolee' }, false, s.volee.length ? null : t('ecran.editeur.volee.vide')),
  ];
}

/** Les options de la zone jouable de `scene` : son rectangle, s'il est posé, et le bouton qui la retire (« Toute la
 *  carte », `PatchDeScene.zoneJouable`), pressé quand toute la carte se joue ; puis la lisière semée au-delà
 *  (`PatchDeScene.lisiere`) : aucune, ou chacune du catalogue. MyEdO/game#6459 */
function optionsDeLaZoneJouable(scene: Scene, cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const zone = scene.zoneJouable;
  return [
    ...(zone ? [ligne('zone/jouable', t('ecran.editeur.zone.jouable.rect', { ...zone }))] : []),
    boutonDEdition('zone/jouable/toute', t('ecran.editeur.zone.jouable.toute'), { geste: 'scene', patch: { zoneJouable: null } }, !zone),
    choix('lisiere', t('ecran.editeur.lisiere'), [
      boutonDEdition('lisiere/aucune', t('ecran.editeur.lisiere.aucune'), { geste: 'scene', patch: { lisiere: null } }, !scene.lisiere),
      ...collectionDuCatalogue('lisieres', cat).map((l) => boutonDEdition(`lisiere/${l.id}`, libelleDAuteur(l, cat), { geste: 'scene', patch: { lisiere: l.id } }, scene.lisiere?.id === l.id)),
    ], 'liste'),
  ];
}

/** Les options de l'outil actif : la taille du pinceau (et le rectangle du terrain), puis les terrains, les hauteurs ou
 *  l'apparence à parapet du crénelage ; la sorte et le matériau d'une arête ; la volée ; la sorte de
 *  zone à tracer, et pour la zone jouable ses options (`optionsDeLaZoneJouable`) ; le sens du pinceau d'emprise et sa
 *  fin ; le type et le cap du navire à poser ; le motif d'un outil du décor de la carte (`MOTIFS_DES_OUTILS`). La gomme n'en a aucune : elle efface la chose de la case. */
export function options(s: SessionDEdition): (Choix | Ligne | Bouton)[] {
  const outil = s.outil;
  if (outil.mode === 'selection' || outil.mode === 'gomme' || outil.mode === 'entree' || outil.mode === 'lieu' || outil.mode === 'chemin' || outil.mode === 'epingler' || outil.mode === 'region' || (outil.mode === 'entite' && outil.kind === 'heroStart')) return [];
  if (estOutilDuDecor(outil)) {
    return [choix('motifs', t('ecran.editeur.motifs'), choixDuNoeud(MOTIFS_DES_OUTILS[outil.mode], s.catalogue)!.map(({ valeur, libelle }) =>
      boutonDEdition(`motif/${String(valeur)}`, libelle, { geste: 'outil', outil: { mode: outil.mode, motif: valeur } as OutilDuDecor }, outil.motif === valeur)), 'liste')];
  }
  if (outil.mode === 'escalier') return optionsDeLaVolee(s, outil.toZ);
  if (outil.mode === 'zone') {
    const zones = choix('zones', t('ecran.editeur.zones'),
      ZONE_VARIANTS.map((zone) => boutonDEdition(`zone/${zone}`, t(`ecran.editeur.zone.${zone}`), { geste: 'outil', outil: { mode: 'zone', zone } }, outil.zone === zone)));
    return outil.zone === 'jouable' ? [zones, ...optionsDeLaZoneJouable(sceneEditee(s), s.catalogue)] : [zones];
  }
  if (outil.mode === 'architecture') return optionsDArchitecture(s, outil.action);
  if (outil.mode === 'crenelage') {
    return [choix('parapets', t('ecran.editeur.crenelage'), apparencesCrenelables(s.catalogue).map((st) =>
      boutonDEdition(`crenelage/${st.id}`, st.label, { geste: 'outil', outil: { mode: 'crenelage', apparence: st.id } }, outil.apparence === st.id)), 'liste')];
  }
  if (outil.mode === 'casesDeZone') return [...emprise(outil.zoneId, outil), boutonDEdition('emprise/finir', t('ecran.editeur.zone.emprise.finir'), { geste: 'outil', outil: { mode: 'selection' } })];
  if (outil.mode === 'emplacement') {
    return [choix('engins', t('ecran.editeur.engins'),
      collectionDuCatalogue('siegeEngines', s.catalogue).map((e) => boutonDEdition(`engin/${e.id}`, libelleDAuteur(e, s.catalogue), { geste: 'outil', outil: { mode: 'emplacement', trappingId: e.id } }, outil.trappingId === e.id)), 'liste')];
  }
  if (outil.mode === 'navire') {
    const scene = sceneEditee(s);
    return [
      choix('navires', t('ecran.editeur.navires'), typesDeNavire(s.catalogue).map(({ id, label }) =>
        boutonDEdition(`navire/${id}`, label, { geste: 'outil', outil: { ...outil, ref: id } }, outil.ref === id, refusDuNavire(scene))), 'liste'),
      choix('navire/cap', t('ecran.editeur.entite.cap'), CAPS_DES_PONTS.map((cap) =>
        boutonDEdition(`navire/cap/${cap}`, t(`ecran.editeur.cap.${cap}`), { geste: 'outil', outil: { ...outil, cap } }, outil.cap === cap))),
    ];
  }
  if (outil.mode === 'entite') {
    const kind = outil.kind;
    const offerts = kind === 'prop' ? collectionDuCatalogue('props', s.catalogue) : fichesDePersonnage(s.catalogue);
    return [choix(kind === 'prop' ? 'decors' : 'fiches', t(kind === 'prop' ? 'ecran.editeur.decors' : 'ecran.editeur.fiches'),
      offerts.map((o) => boutonDEdition(`${kind}/${o.id}`, o.label, { geste: 'outil', outil: { mode: 'entite', kind, ref: o.id } }, outil.ref === o.id)), 'liste')];
  }
  const pinceaux = PINCEAUX.map((n) => boutonDEdition(`pinceau/${n}`, t('ecran.editeur.pinceau.taille', { n }), { geste: 'pinceau', taille: n }, s.pinceau === n && !s.rectangle));
  if (outil.mode === 'terrain') {
    const rectangle = boutonDEdition('pinceau/rectangle', t('ecran.editeur.pinceau.rectangle'), { geste: 'rectangle', actif: !s.rectangle }, s.rectangle);
    const terrains = collectionDuCatalogue('terrains', s.catalogue).map(({ id, label }) => boutonDEdition(`terrain/${id}`, label, { geste: 'outil', outil: { mode: 'terrain', terrain: id } }, outil.terrain === id));
    return [choix('pinceau', t('ecran.editeur.pinceau'), [...pinceaux, rectangle]), choix('terrains', t('ecran.editeur.terrains'), terrains, 'liste')];
  }
  if (outil.mode === 'arete') {
    const peintures = PEINTURES.map((paint) => boutonDEdition(`arete/${paint}`, t(`ecran.editeur.arete.${paint}`), { geste: 'outil', outil: { mode: 'arete', paint } }, outil.paint === paint));
    const posables = structuresDeLArete(outil.paint, s.catalogue);
    if (!posables.length) return [choix('aretes', t('ecran.editeur.aretes'), peintures)];
    const structuresDeLOutil = [
      boutonDEdition('structure/defaut', t('ecran.editeur.structure.defaut'), { geste: 'outil', outil: { mode: 'arete', paint: outil.paint } }, outil.structure === undefined),
      ...posables.map((st) => boutonDEdition(`structure/${st.id}`, st.label, { geste: 'outil', outil: { mode: 'arete', paint: outil.paint, structure: st.id } }, outil.structure === st.id)),
    ];
    return [choix('aretes', t('ecran.editeur.aretes'), peintures), choix('structures', t('ecran.editeur.structures'), structuresDeLOutil, 'liste')];
  }
  const hauteurs = HAUTEURS.map((h) => boutonDEdition(`hauteur/${h.cle}`, `${t(`ecran.editeur.hauteur.${h.cle}`)} (${h.metres} m)`, { geste: 'outil', outil: { mode: 'hauteur', metres: h.metres } }, outil.metres === h.metres));
  return [choix('pinceau', t('ecran.editeur.pinceau'), pinceaux), choix('hauteurs', t('ecran.editeur.hauteurs'), hauteurs)];
}
