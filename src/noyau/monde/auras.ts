/**
 * AURAS : les `passive` d'une aura (Trait, Talent, effet actif, passif, Qualité d'un objet porté ou posé au sol) projetés sur chaque
 * combattant à portée, géométrie de combat (`distanceDeCombat`, relief compris, #805). Sauf `porteurCompris`, le porteur
 * n'est pas touché ; l'émetteur, entité (`PassiveMod.src`, #2097) et combattant (`PassiveMod.de`), voyage avec chaque op projetée.
 * LDB 85 l.262 ; LRCC 23 l.411 ; ADE3 71 l.15 ; VDM 83 l.110 ; DPG 21 l.91, l.117 ; DPG 26 l.43 ; DPG 34 l.265, l.407
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { bonusDe } from '../../engine/characteristics';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { engagesDe, isEngagedWith } from '../../engine/engagement';
import { surFichesFigees } from '../../engine/fichesFigees';
import { valeurSansTirage } from '../../engine/formule';
import { groupesDe, groupMatch } from '../../engine/groups';
import type { OpPassive } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { PassiveMod } from '../../engine/ops/passifs';
import { cleDuDonDeQualite } from '../../engine/passifsDObjet';
import { lecteurDePassifsDeQualite } from '../../engine/lecteursDeQualites';
import { donsRetenus, qualitesQuiServent } from '../../engine/pieceDArmure';
import { estLieeAuMaitre, type Possession } from '../../engine/possession';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { passifsDeLaFiche, resolveQualities, sourceDeLaQualite, type ResolvedQuality } from '../../engine/qualities/dispatch';
import { campOf } from '../../engine/relations';
import { effetsAgissants, memeSource, traitSuspendu } from '../../engine/suspension';
import { effectiveTalents } from '../../engine/talentsPossedes';
import { traitAuras } from '../../engine/traits/dispatch';
import { opsDuPorteur, passiveMods } from '../../engine/trauma';
import { effectRef, type Combatant, type ItemInstance, type QualityInstance } from '../../engine/types';
import { vivante } from '../../engine/structures';
import { distanceDeCombat } from './lineOfSight';
import type { Pt } from './path';
import type { Scene } from './scene';
import { type BattleZone, poseurDeLaZone, zoneCovers, zoneSansEffetSur, zoneTargets } from './zones';
import { sceneMetresPerTile } from '../../geometry/grid';
import { tuSi } from '../../engine/ruleRefs';

type AuraPortee = NonNullable<NonNullable<Combatant['activeEffects']>[number]['aura']>;
type AuraEmise = Pick<PassiveMod, 'src' | 'kind' | 'de' | 'gravure'> & { aura: AuraPortee; rangeM: number; servants?: readonly string[] };

/** Un objet posé dans la scène, à la case de son décor. */
export interface ObjetPose { objet: ItemInstance; pos: Pt }

/** Les objets posés dans `scene` : ceux de `objetsAuSol`, et celui que montre le décor `props.json:objet`, sous l'id de
 *  son entité. DPG 26 l.43 */
export const objetsPoses = (scene: Scene | null, objetsAuSol: Readonly<Record<string, readonly ItemInstance[]>>, cat: Catalogue): ObjetPose[] =>
  (scene?.entities ?? []).flatMap((e) => {
    const montre = e.kind === 'prop' ? entreeDe('props', e.decor?.id, cat)?.objet : undefined;
    const objet = montre && itemFromTrappingById(montre.id, () => e.id, undefined, undefined, cat);
    return [...(objetsAuSol[e.id] ?? []), ...(objet ? [objet] : [])].map((o) => ({ objet: o, pos: { ...e.pos, ...(e.z ? { z: e.z } : {}) } }));
  });

/** La case de l'objet `uid` : celle de qui le porte, ou du décor où il est posé. PDTC 76 l.27 */
const caseDeLObjet = (uid: string, combatants: readonly Combatant[], poses: readonly ObjetPose[]): Pt | undefined =>
  (combatants.find((c) => c.items?.some((it) => it.uid === uid)) ?? poses.find(({ objet }) => objet.uid === uid))?.pos;

const PORTEE_D_UN_ACTEUR = (c: Combatant, { rangeChar, rangeM }: AuraPortee, cat: Catalogue): number =>
  (rangeM !== undefined ? valeurSansTirage(rangeM, c) : rangeChar ? bonusDe(c, rangeChar, undefined, cat) : 0);

/** Un passif d'aura au Niveau `n` de son Talent : son montant multiplié. DPG 21 l.117 */
const auNiveau = (op: OpPassive, n: number): OpPassive =>
  ('amount' in op && typeof op.amount === 'number' ? { ...op, amount: op.amount * n } as OpPassive : op);

/** `c` subit-il un État ? Un corps étranger logé dans une plaie (`blessureRetenueParPion`) n'en est pas un. */
const subitUnEtat = (c: Combatant, cat: Catalogue): boolean =>
  (c.conditions ?? []).some(({ id, value }) => (value ?? 1) > 0 && !entreeDe('etats', id, cat)?.blessureRetenueParPion);

/** Les auras qu'émet `c` de lui-même : celles de ses Traits, de ses Talents effectifs, de ses effets actifs, puis de ses passifs, sans
 *  celles que ses États suspendent (`horsDesEtats`) ; celles de ses objets, `aurasDeLObjet`. */
export function aurasDeLActeur(c: Combatant, cat: Catalogue): AuraEmise[] {
  const de = (aura: AuraPortee, src: AuraEmise['src'], kind?: PassiveMod['kind']): AuraEmise => ({ aura, src, kind, de: c.id, rangeM: PORTEE_D_UN_ACTEUR(c, aura, cat) });
  const auras = [
    ...traitAuras(c.traits?.filter((t) => !traitSuspendu(c, t.id)), cat).map(({ traitId, aura }) => de(aura, { category: 'traits', id: traitId })),
    ...effectiveTalents(c, cat).flatMap(({ talentId, times }) => {
      const aura = entreeDe('talents', talentId, cat)?.aura;
      return aura ? [de({ ...aura, passive: aura.passive.map((op) => auNiveau(op, times ?? 1)) }, { category: 'talents', id: talentId })] : [];
    }),
    ...effetsAgissants(c).flatMap((e) => {
      const src = effectRef(e);
      const desPassifs = src?.category === 'qualities' ? (e.passive ?? []).flatMap((op) => (op.op === 'aura' ? [de(op, src)] : [])) : []; // VDM 78 l.95
      return [...(e.aura ? [de(e.aura, src)] : []), ...desPassifs];
    }),
    ...passiveMods(c, cat).flatMap(({ op, src }) => (op.op === 'aura' && src?.category !== 'qualities' ? [de(op, src, 'intrinseque')] : [])),
  ];
  return subitUnEtat(c, cat) ? auras.filter(({ aura }) => !aura.horsDesEtats) : auras;
}

/** Le rayon runique que la Qualité `q` tient de son genre sur l'objet `it`. DPG 25 l.114 ; DPG 34 l.265 */
function rayonDuGenre(q: ResolvedQuality, it: ItemInstance, cat: Catalogue): number {
  const rayons = (q.data?.artefacts ?? []).flatMap((id) => entreeDe('artefacts', id, cat)?.runique ?? [])
    .map((r) => (r.radiusM ?? 0) * (r.supportsAuRayonDouble?.some((id) => id === it.trappingId) ? 2 : 1));
  return Math.max(0, ...rayons);
}

/** Ce que l'aura d'une rune gravée dit de sa gravure. DPG 34 l.271 */
const gravureDe = ({ rune }: QualityInstance): Pick<AuraEmise, 'gravure'> =>
  (rune?.par === undefined ? {} : { gravure: { par: rune.par, ...(rune.phrase === undefined ? {} : { phrase: rune.phrase }) } });

/** Les auras des Qualités `qualites` de l'objet `it`, chacune avec ce qui la distingue d'une autre rune (`cleDuDonDeQualite`). */
const aurasDeLObjet = (it: ItemInstance, qualites: readonly ResolvedQuality[], porteur: Combatant | undefined, cat: Catalogue): (AuraEmise & { cle: unknown })[] =>
  qualites.flatMap((q) => q.passive.flatMap((op) => (op.op !== 'aura' ? [] : [{
    aura: op, src: effectRef({ source: sourceDeLaQualite(q) }), kind: 'intrinseque' as const, ...(porteur ? { de: porteur.id } : {}), ...gravureDe(q.instance), cle: cleDuDonDeQualite(q, op),
    rangeM: op.rayonRunique ? op.rayonRunique * rayonDuGenre(q, it, cat) : porteur ? PORTEE_D_UN_ACTEUR(porteur, op, cat) : 0,
  }])));

/** L'objet a-t-il une Qualité qui émet une aura ? */
const emetUneAura = lecteurDePassifsDeQualite((op) => op.op === 'aura');

/** Les auras que la fiche de l'objet posé `it` émet à son rayon (`rangeM`). DPG 26 l.43 */
const aurasDeLaFiche = (it: ItemInstance): (AuraEmise & { cle: unknown })[] =>
  passifsDeLaFiche(it).flatMap((op) => (op.op === 'aura' && typeof op.rangeM === 'number' && it.trappingId
    ? [{ aura: op, src: tuSi(it.nomTu !== undefined, { category: 'trappings' as const, id: it.trappingId }), kind: 'intrinseque' as const, cle: op, rangeM: op.rangeM }] : []));

/** Les auras de la pièce que `c` sert en chef, pour ceux qui la servent. DPG 34 l.407, l.413, l.419 */
const aurasDeLaPiece = (c: Combatant, cat: Catalogue): (AuraEmise & { cle: unknown })[][] =>
  (c.mannedPoste && c.mannedPoste.crewIds?.[0] === c.id && !isOutOfAction(c, cat)
    ? [aurasDeLObjet(c.mannedPoste.item, resolveQualities(c.mannedPoste.item, cat), c, cat).map((a) => ({ ...a, servants: c.mannedPoste!.crewIds }))] : []);

/** Les `passifsProjetes` de chaque combattant (par id), recalculés intégralement ; absent = aucune aura. Une aura au `maitre` ne
 *  touche que le propriétaire de la bête émettrice qui lui est liée (`estLieeAuMaitre`) ; sans case, hors rencontre, un
 *  propriétaire et ses bêtes liées sont ensemble ; l'op `porteeDuLien` du maître porte l'aura jusqu'à lui, sans son Assistance (HEPG 47 l.127). Une aura `sourceUnique` ne se reçoit que d'un porteur de sa source ; une rune que
 *  plusieurs objets à portée portent joue pour le seul qui en a le plus d'exemplaires (`donsRetenus`) ; un objet de `poses` émet
 *  pour le camp des héros. ADE3 70 l.27 ; ADE3 71 l.15 ; VDM 83 l.110 ; DPG 33 l.19 ; DPG 34 l.265 */
export const aurasDuCombat = (scene: Scene | null, combatants: readonly Combatant[], possessions: readonly Possession[], poses: readonly ObjetPose[] = [], cat: Catalogue = catalogueDuProcessus()): Map<string, PassiveMod[]> =>
  surFichesFigees(combatants, () => projeterLesAuras(scene, combatants, possessions, poses, cat));

/** Ce qui émet des auras : un corps ou un objet posé, à sa case, celles qu'il tient de lui-même et celles de chacun de ses objets. */
interface SourceDAuras { de: Pick<Combatant, 'pos' | 'camp' | 'size' | 'footprint'>; porteur?: Combatant; auras: AuraEmise[]; objets: (AuraEmise & { cle: unknown })[][] }

/** Les sources d'auras de `combatants` et des objets `poses`. */
export function sourcesDesAuras(combatants: readonly Combatant[], poses: readonly ObjetPose[], cat: Catalogue): SourceDAuras[] {
  return [
    ...combatants.flatMap((c) => {
      const auras = isOutOfAction(c, cat) ? [] : aurasDeLActeur(c, cat);
      return [
        {
          de: c, porteur: c, auras: auras.filter(({ aura }) => aura.objet === undefined),
          objets: [...(c.items ?? []).filter((it) => !it.destroyed && emetUneAura(it, cat)).map((it) => aurasDeLObjet(it, qualitesQuiServent(c, it, cat), c, cat)), ...aurasDeLaPiece(c, cat)],
        },
        ...auras.flatMap((a) => {
          const pos = a.aura.objet === undefined ? undefined : caseDeLObjet(a.aura.objet, combatants, poses);
          return pos ? [{ de: { pos, camp: c.camp, footprint: 1 as const }, porteur: c, auras: [a], objets: [] }] : [];
        }),
      ];
    }),
    ...poses.filter(({ objet }) => !objet.destroyed).map(({ objet, pos }) => ({ de: { pos, camp: 'groupe' as const, footprint: 1 }, auras: [], objets: [[...aurasDeLaFiche(objet), ...aurasDeLObjet(objet, resolveQualities(objet, cat), undefined, cat)]] })),
  ].filter((s) => s.auras.length || s.objets.some((o) => o.length));
}

/** `aurasDuCombat` sur des fiches figées. */
function projeterLesAuras(scene: Scene | null, combatants: readonly Combatant[], possessions: readonly Possession[], poses: readonly ObjetPose[], cat: Catalogue): Map<string, PassiveMod[]> {
  const mpt = sceneMetresPerTile(scene);
  const sources = sourcesDesAuras(combatants, poses, cat);
  const maitres = new Map(possessions.filter((p) => estLieeAuMaitre(p, cat)).map((p) => [p.uid, p.ownerId]));
  const maitreOuSoi = (c: Combatant): string => maitres.get(c.id) ?? c.id;
  const out = new Map<string, PassiveMod[]>();
  for (const c of sources.length ? combatants : []) {
    if (isOutOfAction(c, cat)) continue;
    const touche = ({ de, porteur }: (typeof sources)[number]) => {
      const ensemble = !!porteur && !porteur.pos && !c.pos && maitreOuSoi(c) === maitreOuSoi(porteur);
      let distance: number | undefined;
      return ({ aura, rangeM: porteeM, servants }: AuraEmise): boolean => {
        if (aura.affects === 'servants' ? !servants?.includes(c.id) : porteur?.id === c.id ? !aura.porteurCompris : aura.affects === 'ennemis' || aura.affects === 'engages' ? campOf(c) === campOf(de) : aura.affects === 'allies' && campOf(c) !== campOf(de)) return false;
        if (aura.affects === 'maitre' && !(porteur && maitres.get(porteur.id) === c.id)) return false;
        if (aura.affects === 'cavalier' && porteur?.riderId !== c.id) return false; // LDB 48 l.603
        if (aura.affects === 'engages' && !(porteur && isEngagedWith(porteur, c, cat))) return false; // LDB 48 l.528
        if (aura.cibleVivante && !vivante(c, cat)) return false; // CRB 115 l.96
        if (aura.groupes && !aura.groupes.some((g) => groupMatch(g, groupesDe(c, cat), cat))) return false;
        if (aura.siEngage && !(porteur && engagesDe(porteur, combatants, cat).length)) return false;
        return aura.affects === 'servants' || ensemble || (!!de.pos && !!c.pos && (distance ??= distanceDeCombat(scene, de, c, cat) * mpt) <= porteeM);
      };
    };
    const lien = Math.max(0, ...opsDuPorteur(c, 'porteeDuLien', cat).map((o) => valeurSansTirage(o.metres, c, cat)));
    const auLien = (s: (typeof sources)[number]): AuraEmise[] => s.auras.flatMap((a) => (a.aura.affects !== 'maitre' || a.rangeM >= lien || touche(s)(a) ? []
      : [{ ...a, rangeM: lien, aura: { ...a.aura, passive: a.aura.passive.filter((op) => op.op !== 'assistance') } }])).filter(touche(s));
    const desActeurs = sources.flatMap((s) => [...s.auras.filter(touche(s)), ...(lien ? auLien(s) : [])]);
    const recues = [
      ...desActeurs.filter((a, i) => !a.aura.sourceUnique || !desActeurs.slice(0, i).some((b) => memeSource(b.src, a.src))),
      ...donsRetenus(sources.flatMap((s) => s.objets.map((o) => o.filter(touche(s)))), ({ cle }) => cle).flat(),
    ];
    if (recues.length) out.set(c.id, recues.flatMap(({ aura, src, kind, de, gravure }) => structuredClone(aura.passive).map((op): PassiveMod => ({ op, ...(src ? { src } : {}), ...(kind ? { kind } : {}), ...(de === undefined ? {} : { de }), ...(gravure ? { gravure } : {}) }))));
  }
  return out;
}

/** Les passifs que les `zones` donnent à ceux qu'elles couvrent et concernent (`zoneTargets`), et à ceux d'entre eux qu'elles ont pris
 *  (`BattleZone.pris`, LDB 49 l.31), par id : une seule fois chaque passif d'un même
 *  Sort, sans cumul. VDM 11 l.86 ; LDB 46 l.122 */
export function passifsDesZones(scene: Scene | null, combatants: readonly Combatant[], zones: readonly BattleZone[] = [], cat: Catalogue = catalogueDuProcessus()): Map<string, PassiveMod[]> {
  const out = new Map<string, PassiveMod[]>();
  for (const zone of zones) {
    if (!zone.passive && !zone.passiveDesPris) continue;
    const src = zone.source && effectRef({ source: zone.source });
    const caster = poseurDeLaZone(zone, combatants);
    for (const c of combatants) {
      if (isOutOfAction(c, cat) || !zoneCovers(zone, c, scene, cat) || !zoneTargets(zone, c, caster, cat) || zoneSansEffetSur(zone, c, cat)) continue;
      const recus = out.get(c.id) ?? [];
      const neufs = [...(zone.passive ?? []), ...(zone.pris?.includes(c.id) ? zone.passiveDesPris ?? [] : [])].filter((op) => !recus.some((m) => memeSource(m.src, src) && JSON.stringify(m.op) === JSON.stringify(op)));
      out.set(c.id, [...recus, ...structuredClone(neufs).map((op) => ({ op, kind: 'magique' as const, label: zone.label, duration: { ...zone.duration }, ...(src ? { src } : {}), ...(zone.casterId ? { de: zone.casterId } : {}) }))]);
    }
  }
  return out;
}
