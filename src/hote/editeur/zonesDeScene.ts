import {
  entiteDeLaSelection,
  sceneEditee,
  QUALITES_DE_REPOS,
  corpsActif,
  selRect,
  effectZoneRect,
  isRoomZone,
  sameSel,
  sceneZoneTiles,
} from '../../noyau/index';
import type { GesteDEdition, PatchDeZone, RectDeCases, Scene, Sel, SessionDEdition } from '../../noyau/index';
import { t } from '../../i18n';
import { choix, ligne } from '../elements';
import type { Bouton, Choix, Formulaire, Ligne } from '../elements';
import { nomALEcran, entreeDeLaSelection } from './selection';
import type { SorteDeZone } from './zones';
import { formulaireDuNom, formulaireDeLIdentifiant, couverture } from './formulaires';
import { boutonDEdition, emprise, formulaireDuPorteur } from './champs';
import { choixDeLaCouche } from './pion';
import { inspecteurDuPorteur } from './logique';

/** La ligne de l'entité, de l'entrée ou de la zone sélectionnée de la session `s` : sa sorte, son nom, sa case (le
 *  rectangle d'une zone) et sa couche. */
export function ligneDeLaSelection(s: SessionDEdition): Ligne[] {
  const ent = entiteDeLaSelection(sceneEditee(s), s.sel);
  if (ent) return [ligne('entite', t('ecran.editeur.entite', { sorte: t(`ecran.editeur.entite.${ent.kind}`), nom: nomALEcran(s, ent), x: ent.pos.x, y: ent.pos.y, z: ent.z ?? 0 }))];
  const entree = entreeDeLaSelection(s);
  if (entree) return [ligne('entree', t('ecran.editeur.entree', entree))];
  const zone = [...zonesLues(sceneEditee(s)), ...ouvragesLus(s)].find((z) => sameSel(z.sel, s.sel));
  return zone ? [ligne('zone', t('ecran.editeur.zone.choisie', { sorte: t(`ecran.editeur.zone.sorte.${zone.sorte}`), nom: zone.nom, ...zone.rect, z: zone.z }))] : [];
}

/** Les lieux de repos qu'une scène ou une zone de repos offre. */
export const LIEUX = ['auberge', 'maison', 'camp'] as const;


/** Les cases du rectangle `r`, ligne à ligne. */
export const casesDuRect = (r: RectDeCases): { x: number; y: number }[] =>
  Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) }));

/** Une zone de la scène telle que l'éditeur la lit : sa sélection, sa sorte, son nom (l'id d'un déclencheur, le
 *  libellé d'une zone d'effet), son rectangle, sa couche et ses cases (`sceneZoneTiles` d'une zone d'effet). */
interface ZoneLue {
  sel: Sel;
  sorte: SorteDeZone;
  nom: string;
  rect: RectDeCases;
  z: number;
  cases: { x: number; y: number }[];
}

/** Les zones de la scène `scene` : ses déclencheurs, ses zones de repos, puis ses zones d'effet. */
export function zonesLues(scene: Scene): ZoneLue[] {
  return [
    ...scene.triggers.map((tr) => ({ sel: { type: 'trigger' as const, id: tr.id }, sorte: 'declencheur' as const, nom: tr.id, rect: tr.rect, z: tr.rect.z ?? 0, cases: casesDuRect(tr.rect) })),
    ...(scene.restZones ?? []).map((r, idx) => ({
      sel: { type: 'restZone' as const, idx }, sorte: 'repos' as const, nom: t('ecran.editeur.zone.sorte.repos'), rect: r.rect, z: r.rect.z ?? 0, cases: casesDuRect(r.rect),
    })),
    ...(scene.effectZones ?? []).map((ez) => ({
      sel: { type: 'effectZone' as const, id: ez.id }, sorte: isRoomZone(ez) ? 'piece' as const : 'zone' as const, nom: ez.label, rect: effectZoneRect(ez.area), z: ez.z ?? 0, cases: sceneZoneTiles(ez),
    })),
  ];
}

/** Les ouvrages du corps actif de la session `s` sur sa carte : les parties de chaque étage, puis ses masses de toiture
 *  posées à la main (une masse dérivée se règle sur le corps). */
export function ouvragesLus(s: SessionDEdition): ZoneLue[] {
  const corps = corpsActif(s);
  if (!corps) return [];
  return [
    ...corps.storeys.flatMap((e) => e.parts.map((p) => ({ sel: { type: 'architecturePart' as const, bodyId: corps.id, storeyId: e.id, id: p.id }, sorte: 'partie' as const, nom: p.id, rect: p.foot, z: e.z, cases: casesDuRect(p.foot) }))),
    ...corps.masses.filter((m) => !m.derived).map((m) => {
      const sel = { type: 'roofSection' as const, bodyId: corps.id, id: m.id };
      return { sel, sorte: 'masse' as const, nom: m.id, rect: selRect(sceneEditee(s), sel)!, z: m.z, cases: m.footprint.flatMap(casesDuRect) };
    }),
  ];
}

/** Les pièces de la couche `z` qu'un étage ou une façade révèle (`roomZoneIds`). */
export const piecesDeLaCouche = (scene: Scene, z: number) => (scene.effectZones ?? []).filter((zone) => isRoomZone(zone) && (zone.z ?? 0) === z);

/** L'inspecteur de la zone sélectionnée `zone` de la session `s` : la poignée qui la redimensionne ; d'un déclencheur,
 *  son nom ; d'une zone d'effet, son nom, son identifiant, sa nature, sa forme, son emprise au pinceau et toute son aire
 *  rendue, si elle coupe la ligne de vue, si elle barre le passage, les entrées de fiche qu'elle couvre, et le formulaire
 *  tiré du schéma de son Test de traversée et de ses effets à la traversée et à chaque Round (`formulaireDe`) ; sa couche ;
 *  d'un déclencheur, s'il ne joue qu'une fois, les entrées de fiche qu'il couvre et le formulaire tiré du schéma de sa
 *  condition d'entrée et de son flux ; d'une zone de repos, ses lieux et
 *  sa qualité ; la supprimer. */
export function inspecteurDeZone(s: SessionDEdition, zone: ZoneLue, branches?: readonly string[]): (Choix | Ligne | Bouton | Formulaire)[] {
  const scene = sceneEditee(s);
  const sur = (patch: PatchDeZone): GesteDEdition => ({ geste: 'zone', patch });
  const sel = zone.sel;
  const propre: (Choix | Ligne | Bouton | Formulaire)[] = [];
  if (sel?.type === 'effectZone') {
    const ez = scene.effectZones!.find((z) => z.id === sel.id)!;
    propre.push(
      formulaireDuNom(ez.label, false),
      formulaireDeLIdentifiant(ez.id),
      choix('zone/nature', t('ecran.editeur.zone.nature'), ([null, 'interior', 'exterior'] as const).map((n) =>
        boutonDEdition(`zone/nature/${n ?? 'aucune'}`, t(`ecran.editeur.zone.nature.${n ?? 'aucune'}`), sur({ presentation: n }), (ez.presentation ?? null) === n))),
      choix('zone/forme', t('ecran.editeur.zone.forme'), (['rect', 'disc'] as const).map((f) =>
        boutonDEdition(`zone/forme/${f}`, t(`ecran.editeur.zone.forme.${f}`), sur({ forme: f }), ez.area.kind === f))),
      ...emprise(ez.id, s.outil),
      boutonDEdition('zone/pleine', t('ecran.editeur.zone.emprise.pleine'), sur({ pleine: true }), false, ez.tiles ? null : t('ecran.editeur.zone.emprise.dejaPleine')),
      boutonDEdition('zone/blocksLoS', t('ecran.editeur.zone.blocksLoS'), sur({ blocksLoS: !ez.blocksLoS }), !!ez.blocksLoS),
      boutonDEdition('zone/barriere', t('ecran.editeur.zone.barriere'), sur({ barriere: !ez.barriere }), !!ez.barriere),
      ...couverture(s, 'zone/couvre', ez.couvre, (couvre) => sur({ couvre })),
      ...formulaireDuPorteur(s, { sorte: 'zone', id: ez.id }, ez, branches),
    );
  }
  propre.push(choixDeLaCouche(s, 'zone/couche', zone.z, (z) => sur({ z })));
  if (sel?.type === 'trigger') {
    const declencheur = scene.triggers.find((tr) => tr.id === sel.id)!;
    return [ligne('zone/poignee', t('ecran.editeur.zone.poignee')), ...inspecteurDuPorteur(s, 'zone', { sorte: 'declencheur', id: declencheur.id }, [
      ...propre,
      boutonDEdition('zone/uneFois', t('ecran.editeur.zone.uneFois'), sur({ once: !declencheur.once }), !!declencheur.once),
      ...couverture(s, 'zone/couvre', declencheur.couvre, (couvre) => sur({ couvre })),
    ], true, branches)];
  }
  if (sel?.type === 'restZone') {
    const repos = scene.restZones![sel.idx];
    propre.push(
      choix('zone/lieux', t('ecran.editeur.zone.lieux'), LIEUX.map((l) => boutonDEdition(`zone/lieux/${l}`, t(`ecran.editeur.zone.lieu.${l}`), sur({ lieux: { [l]: !repos.places[l] } }), !!repos.places[l]))),
      choix('zone/qualite', t('ecran.editeur.zone.qualite'), QUALITES_DE_REPOS.map(([q, libelle]) => boutonDEdition(`zone/qualite/${q}`, libelle, sur({ qualite: q }), (repos.qualiteDuRepos ?? 'normale') === q))),
    );
  }
  return [ligne('zone/poignee', t('ecran.editeur.zone.poignee')), ...propre, boutonDEdition('zone/supprimer', t('ecran.editeur.inspecteur.supprimer'), { geste: 'supprimer' })];
}
