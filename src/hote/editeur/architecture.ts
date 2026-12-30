import { garanti } from '../../lib/garanti';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { matieresDuCatalogue } from '../../data/schemas/catalogue/matieres';
import {
  sceneEditee,
  apparencesCrenelables,
  PENTE_TOIT_DEG,
  PROFILS_DE_TOIT,
  COTES_D_EGOUT,
  toitureEffective,
  BORNES_D_OUVERTURE,
  buildingsMeta,
  corpsActif,
  DEFAUTS_D_OUVERTURE,
  FACADE_APPEARANCE_IDS,
  SORTES_D_OUVERTURE,
  apparencesDeLOuverture,
} from '../../noyau/index';
import type { GesteDEdition, Scene, SessionDEdition } from '../../noyau/index';
import { pluriel, t } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne } from '../elements';
import { boutonDEdition } from './champs';
import { formulaireDuNom } from './formulaires';
import { piecesDeLaCouche } from './zonesDeScene';

/** L'inspecteur de la sélection d'architecture de la session `s`, vide hors d'elle. D'un corps : son nom, son type de
 *  bâtiment, son nombre d'étages ; d'un étage : sa couche, les pièces qu'il révèle ; d'une partie, la poignée qui la
 *  redimensionne ; chacun se supprime, l'étage sauf le dernier du corps. */
export function inspecteurDArchitecture(s: SessionDEdition): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const sel = s.sel;
  const corps = corpsActif(s);
  const supprimer = (refus: string | null = null) => boutonDEdition('architecture/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' }, false, refus);
  if (sel?.type === 'architectureBody' && corps) {
    const styles = Object.values(buildingsMeta(s.catalogue));
    return [
      formulaireDuNom(corps.label, true),
      choix('corps/style', t('ecran.editeur.corps.style'), [
        boutonDEdition('corps/style/aucun', t('ecran.editeur.corps.style.aucun'), { geste: 'architecture', patch: { style: null } }, corps.style === undefined),
        ...styles.map((m) => boutonDEdition(`corps/style/${m.id}`, m.label, { geste: 'architecture', patch: { style: { id: m.id } } }, corps.style?.id === m.id)),
      ], 'liste'),
      ligne('corps/etages', t('ecran.editeur.corps.etages', { n: corps.storeys.length, s: pluriel(corps.storeys.length) })),
      ...toitureDuCorps(scene, corps, s.catalogue),
      supprimer(),
    ];
  }
  if (sel?.type === 'architectureStorey' && corps) {
    const etage = corps.storeys.find((e) => e.id === sel.id)!;
    const pieces = piecesDeLaCouche(scene, etage.z);
    const basculer = (id: string) => (etage.roomZoneIds.includes(id) ? etage.roomZoneIds.filter((p) => p !== id) : [...etage.roomZoneIds, id]);
    return [
      ligne('etage', t('ecran.editeur.etage', { id: etage.id, z: etage.z })),
      pieces.length
        ? choix('etage/pieces', t('ecran.editeur.pieces'), pieces.map((p) => boutonDEdition(`etage/pieces/${p.id}`, p.label, { geste: 'architecture', patch: { pieces: basculer(p.id) } }, etage.roomZoneIds.includes(p.id))))
        : ligne('etage/pieces', t('ecran.editeur.pieces.aucune')),
      supprimer(corps.storeys.length > 1 ? null : t('ecran.editeur.etage.dernier')),
    ];
  }
  if (sel?.type === 'facadeSection' && corps) return [...inspecteurDeFacade(scene, corps, corps.facades.find((f) => f.id === sel.id)!, s.catalogue), supprimer()];
  if (sel?.type === 'roofSection' && corps) return [ligne('architecture/poignee', t('ecran.editeur.zone.poignee')), ...reglagesDeLaMasse(corps, corps.masses.find((m) => m.id === sel.id)!, s.catalogue), supprimer()];
  if (sel?.type === 'architecturePart') return [ligne('architecture/poignee', t('ecran.editeur.zone.poignee')), supprimer()];
  return [];
}

/** Les pas des réglettes de la pente d'un toit, en degrés, du comble d'un corps et des niveaux d'une masse. */
export const PAS_DE_PENTE: Pas = { pas: 5, unite: '°', ...PENTE_TOIT_DEG };
export const PAS_D_ETAGE: Pas = { pas: 1, unite: '', min: 1, max: Infinity };

type Corps = NonNullable<ReturnType<typeof corpsActif>>;
type Toiture = NonNullable<Extract<GesteDEdition, { geste: 'architecture' }>['patch']['toiture']>;
type ReglageDeMasse = NonNullable<Extract<GesteDEdition, { geste: 'architecture' }>['patch']['masse']>;

/** Le pas d'une réglette, l'unité qu'affichent ses boutons (le pas multiplié par `facteur`), et ses bornes. */
export interface Pas { pas: number; unite: string; facteur?: number; min: number; max: number }

/** Une réglette `id` : sa ligne `texte`, moins et plus au pas `p` depuis `v` (au centième), chacun jouant `jeu` de la
 *  valeur visée, refusés à la borne, et, si `defaut` est donné, son bouton `libelle`, qui joue `jeu`, pressé quand la
 *  valeur est le défaut. */
export function reglette(id: string, texte: string, v: number, p: Pas, jeu: (v: number) => GesteDEdition, defaut?: { libelle: string; jeu: GesteDEdition; presse: boolean }): (Ligne | Bouton)[] {
  const vers = (sens: number) => Math.min(p.max, Math.max(p.min, Math.round((v + sens * p.pas) * 100) / 100));
  const affiche = { pas: Math.round(p.pas * (p.facteur ?? 1) * 100) / 100, unite: p.unite };
  return [
    ligne(id, texte),
    boutonDEdition(`${id}/moins`, t('ecran.editeur.reglette.moins', affiche), jeu(vers(-1)), false, v <= p.min ? t('ecran.editeur.reglette.auMinimum') : null),
    boutonDEdition(`${id}/plus`, t('ecran.editeur.reglette.plus', affiche), jeu(vers(1)), false, v >= p.max ? t('ecran.editeur.reglette.auMaximum') : null),
    ...(defaut ? [boutonDEdition(`${id}/defaut`, defaut.libelle, defaut.jeu, defaut.presse)] : []),
  ];
}

/** Le choix du côté d'égout bas d'un appentis : à déclarer (`null`), ou chacun des côtés du schéma (`eaveSideSchema`). */
const choixDEgout = (id: string, cote: string | undefined, jeu: (c: (typeof COTES_D_EGOUT)[number] | null) => GesteDEdition): Choix =>
  choix(id, t('ecran.editeur.toiture.egout'), [null, ...COTES_D_EGOUT].map((c) => boutonDEdition(`${id}/${c ?? 'aucun'}`, t(`ecran.editeur.toiture.egout.${c ?? 'aucun'}`), jeu(c), (cote ?? null) === c)));

/** La couverture `material` : le bouton qui la fait suivre, s'il est donné (pressé sans couverture), puis chaque matière
 *  couvrante. */
export const choixDeCouverture = (id: string, material: { id: string } | undefined, jeu: (m: { id: string }) => GesteDEdition, suit: GesteDEdition | null, cat: Catalogue): Choix =>
  choix(id, t('ecran.editeur.toiture.couverture'), [
    ...(suit ? [boutonDEdition(`${id}/suit`, t('ecran.editeur.toiture.suit'), suit, material === undefined)] : []),
    ...matieresDuCatalogue('roof', cat).filter((m) => m.couverture).map((m) => boutonDEdition(`${id}/${m.id}`, m.label, jeu({ id: m.id }), material?.id === m.id)),
  ], 'liste');

/** La toiture du corps `corps` : celle qui s'applique, puis chaque champ de son intention, profil, côté d'égout d'un
 *  appentis, pente, comble et couverture, chacun réglé ou suivant (`toitureEffective`) ; ses exclusions, chacune à
 *  retirer. */
function toitureDuCorps(scene: Scene, corps: Corps, cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const effective = toitureEffective(scene, corps, cat);
  const rd = corps.roofDefaults;
  const sur = (toiture: Toiture): GesteDEdition => ({ geste: 'architecture', patch: { toiture } });
  const couverture = garanti(matieresDuCatalogue('roof', cat).find((m) => m.couverture && m.id === effective.material.id), effective.material.id, 'matière de couverture').label;
  return [
    ligne('toiture', t('ecran.editeur.toiture', { couverture, pente: effective.penteReference, comble: effective.riseMaxStoreys })),
    choix('toiture/profil', t('ecran.editeur.toiture.profil'), [
      boutonDEdition('toiture/profil/suit', t('ecran.editeur.toiture.suitLaPortee'), sur({ profilDuToit: null }), rd?.profilDuToit === undefined),
      ...PROFILS_DE_TOIT.map(([p, libelle]) => boutonDEdition(`toiture/profil/${p}`, libelle, sur({ profilDuToit: p }), rd?.profilDuToit === p)),
    ], 'liste'),
    ...(effective.profile === 'shed' ? [choixDEgout('toiture/egout', rd?.eaveSide, (c) => sur({ eaveSide: c }))] : []),
    ...reglette('toiture/pente', t('ecran.editeur.toiture.pente', { v: rd?.pitchDeg ?? effective.penteReference }), rd?.pitchDeg ?? effective.penteReference, PAS_DE_PENTE,
      (v) => sur({ pitchDeg: v }), { libelle: t('ecran.editeur.toiture.suit'), jeu: sur({ pitchDeg: null }), presse: rd?.pitchDeg === undefined }),
    ...reglette('toiture/comble', t('ecran.editeur.toiture.comble', { v: effective.riseMaxStoreys }), effective.riseMaxStoreys, PAS_D_ETAGE,
      (v) => sur({ riseMaxStoreys: v }), { libelle: t('ecran.editeur.toiture.suit'), jeu: sur({ riseMaxStoreys: null }), presse: rd?.riseMaxStoreys === undefined }),
    choixDeCouverture('toiture/couverture', rd?.material, (m) => sur({ material: m }), sur({ material: null }), cat),
    ...(corps.roofExclusions ?? []).flatMap((ex, i) => [
      ligne(`toiture/exclusion/${i}`, t('ecran.editeur.toiture.exclusion', { ...ex.rect, z: ex.z })),
      boutonDEdition(`toiture/exclusion/${i}/retirer`, t('ecran.editeur.toiture.exclusion.retirer'), { geste: 'architecture', patch: { retirerExclusion: i } }),
    ]),
  ];
}

/** Les réglages de la masse de toiture `masse` du corps `corps` : son étage sommet, ses niveaux, son profil, l'axe de
 *  son faîtage, le côté d'égout d'un appentis, sa pente et sa couverture. */
function reglagesDeLaMasse(corps: Corps, masse: Corps['masses'][number], cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const sur = (m: ReglageDeMasse): GesteDEdition => ({ geste: 'architecture', patch: { masse: m } });
  return [
    choix('masse/couche', t('ecran.editeur.masse.sommet'), corps.storeys.map((e) => e.z).sort((a, b) => a - b)
      .map((z) => boutonDEdition(`masse/couche/${z}`, t('ecran.editeur.couche', { z }), { geste: 'architecture', patch: { z } }, masse.z === z))),
    ...reglette('masse/niveaux', t('ecran.editeur.masse.niveaux', { v: masse.niveaux }), masse.niveaux, PAS_D_ETAGE, (v) => sur({ niveaux: v })),
    choix('masse/profil', t('ecran.editeur.toiture.profil'), PROFILS_DE_TOIT.map(([p, libelle]) => boutonDEdition(`masse/profil/${p}`, libelle, sur({ profilDuToit: p }), masse.profilDuToit === p)), 'liste'),
    choix('masse/faitage', t('ecran.editeur.masse.faitage'), ([null, 'x', 'y'] as const).map((a) => boutonDEdition(`masse/faitage/${a ?? 'auto'}`, t(`ecran.editeur.masse.faitage.${a ?? 'auto'}`), sur({ ridge: a }), (masse.ridge ?? null) === a))),
    ...(masse.profilDuToit === 'shed' ? [choixDEgout('masse/egout', masse.eaveSide, (c) => sur({ eaveSide: c }))] : []),
    ...reglette('masse/pente', t('ecran.editeur.toiture.pente', { v: masse.pitchDeg }), masse.pitchDeg, PAS_DE_PENTE, (v) => sur({ pitchDeg: v })),
    choixDeCouverture('masse/couverture', masse.material, (m) => sur({ material: m }), null, cat),
  ];
}

/** Le pas des réglettes de position et de largeur d'une ouverture, en fraction de l'arête, affiché en pourcents. */
const PAS_D_OUVERTURE = 0.05;

/** L'inspecteur de la façade `facade` du corps `corps` : son apparence en liste, son étage parmi ceux du corps, chacune
 *  de ses ouvertures (sa sorte ; sa position et sa largeur à la réglette, ou le défaut du rendu ; son apparence en
 *  liste, le défaut du rendu ou l'une de celles que sa sorte nomme, `apparencesDeLOuverture` ; la retirer), en ajouter
 *  une (refusé sans arête), les pièces de son étage qu'elle révèle. */
function inspecteurDeFacade(scene: Scene, corps: NonNullable<ReturnType<typeof corpsActif>>, facade: NonNullable<ReturnType<typeof corpsActif>>['facades'][number], cat: Catalogue): (Choix | Ligne | Bouton)[] {
  const sur = (patch: Extract<GesteDEdition, { geste: 'architecture' }>['patch']): GesteDEdition => ({ geste: 'architecture', patch });
  const pieces = piecesDeLaCouche(scene, facade.z);
  const revelees = facade.roomZoneIds ?? [];
  const basculer = (id: string) => (revelees.includes(id) ? revelees.filter((p) => p !== id) : [...revelees, id]);
  const ouvertures = (facade.features ?? []).flatMap((o) => {
    const id = `baie/${o.id}`;
    const jeu = (patch: Extract<GesteDEdition, { geste: 'baie' }>['patch']): GesteDEdition => ({ geste: 'baie', id: o.id, patch });
    const regler = (cle: 'offset' | 'width', champ: 'position' | 'largeur') => {
      const v = o[cle] ?? DEFAUTS_D_OUVERTURE[cle];
      const texte = t(`ecran.editeur.baie.${champ}`, { v: Math.round(v * 100) }) + (o[cle] === undefined ? ` ${t('ecran.editeur.baie.defaut')}` : '');
      return reglette(`${id}/${champ}`, texte, v, { pas: PAS_D_OUVERTURE, unite: ' %', facteur: 100, ...BORNES_D_OUVERTURE[cle] }, (x) => jeu({ [champ]: x }),
        { libelle: t('ecran.editeur.baie.auDefaut'), jeu: jeu({ [champ]: null }), presse: o[cle] === undefined });
    };
    return [
      choix(`${id}/sorte`, t('ecran.editeur.baie', { id: o.id }), SORTES_D_OUVERTURE.map(([k, libelle]) => boutonDEdition(`${id}/sorte/${k}`, libelle, jeu({ sorte: k }), o.kind === k)), 'liste'),
      ...regler('offset', 'position'),
      ...regler('width', 'largeur'),
      choix(`${id}/apparence`, t('ecran.editeur.baie.apparence'), [
        boutonDEdition(`${id}/apparence/defaut`, t('ecran.editeur.baie.auDefaut'), jeu({ apparence: null }), o.appearance === undefined),
        ...apparencesDeLOuverture(o.kind, cat).map((a) => boutonDEdition(`${id}/apparence/${a.id}`, a.label, jeu({ apparence: a.id }), o.appearance === a.id)),
      ], 'liste'),
      boutonDEdition(`${id}/retirer`, t('ecran.editeur.baie.retirer'), jeu(null)),
    ];
  });
  return [
    choix('facade/apparence', t('ecran.editeur.facade.apparence'), [
      ...FACADE_APPEARANCE_IDS.map((a) => boutonDEdition(`facade/apparence/${a}`, a, sur({ apparence: a }), facade.appearance === a)),
      ...apparencesCrenelables(cat).map((a) => boutonDEdition(`facade/apparence/${a.id}`, a.label, sur({ apparence: a.id }), facade.appearance === a.id)),
    ], 'liste'),
    choix('facade/couche', t('ecran.editeur.entite.couche'), corps.storeys.map((e) => e.z).sort((a, b) => a - b).map((z) => boutonDEdition(`facade/couche/${z}`, t('ecran.editeur.couche', { z }), sur({ z }), facade.z === z))),
    ...ouvertures,
    boutonDEdition('baie/ajouter', t('ecran.editeur.baie.ajouter'), { geste: 'baie', id: null, patch: null }, false, facade.edges[0] ? null : t('ecran.editeur.baie.sansArete')),
    pieces.length
      ? choix('facade/pieces', t('ecran.editeur.pieces'), pieces.map((p) => boutonDEdition(`facade/pieces/${p.id}`, p.label, sur({ pieces: basculer(p.id) }), revelees.includes(p.id))))
      : ligne('facade/pieces', t('ecran.editeur.pieces.aucune')),
  ];
}
