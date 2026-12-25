/**
 * LA CIBLE DÉSIGNÉE d'une Activité (`ActivityDef.designe`) : une personne, un lieu ou une faction que connaît la partie. Qui
 * peut l'être, comment elle se nomme, et si un Test la concerne. LDB 23 l.216-218, l.240-248 ; CRB 048 l.129-137, l.208-212
 */
import { effectiveChar } from '../engine/characteristics';
import { CHAR_KEYS } from '../engine/types';
import { entreeDeDonnee, type EntreeDuJournal, type FaitDeCible } from '../engine/journal';
import type { CodexTarget } from '../engine/ruleRefs';
import type { GameOp } from '../engine/ops';
import { ficheDuPnjDeScene } from './monde/sceneNpc';
import { cleDeLaCible } from '../engine/cibleDesignee';
import type { OffreDEtablissement } from '../data/schemas/grammaire/offre';
import { effetsAgissants } from '../engine/suspension';
import { conditionCtxDe } from './bourseFlow';
import type { IdDeLieu } from '../lib/idDeLieu';
import { libelleDAction } from './monde/usable';
import { TAVERN_SEQUENCE, type TavernPayload } from './tavernFlow';
import { nomDe } from '../engine/nom';
import type { CibleDesignee, CibleNommee, NatureDeCible } from '../data/schemas/grammaire/cibleDesignee';
import { factionsPresentes, tenantDe } from '../engine/factions';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import { hash32 } from '../lib/hash';
import type { PlayerText } from '../i18n/playerText';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { herosPlaces, membreParId } from './compagnies';
import type { EtatDeJeu, Jeu } from './etat';
import { sceneDuRegistre } from './monde/registreDesScenes';
import { nomDEntite } from './monde/sceneNpc';
import { presetDuNarratif } from './monde/resolveursDuNarratif';
import { sourceDeLaGraine } from './rollSeam';
import { t } from '../i18n';
import { type OffreOfferte, lieuDeLaScene, lieuDuHeros, nomDuLieu, placeById, visiblePlaces } from './worldMap';

type Personne = Extract<CibleDesignee, { personne: unknown }>['personne'];

/** Ce que lisent les cibles que la partie connaît. */
export type EtatDesCibles = Pick<EtatDeJeu, 'party' | 'compagnies' | 'detenus' | 'personnesVues' | 'worldMap'> & Partial<CatalogueDeLaPartie>;

const nomDeLaFaction = (s: Partial<CatalogueDeLaPartie>, id: string): PlayerText => dataLabel(garanti(entreeDe('factions', id, catalogueDu(s)), id, 'faction désignée').label);

const estHeros = (s: Pick<EtatDeJeu, 'party' | 'compagnies' | 'detenus'>, id: string): boolean => herosPlaces(s).some((h) => h.id === id);

/** Les personnes que la partie a déjà vues et nommées, scène par scène, hors des héros. */
const personnesDesignables = (s: Pick<EtatDeJeu, 'party' | 'compagnies' | 'detenus' | 'personnesVues'>): CibleNommee[] =>
  Object.entries(s.personnesVues).flatMap(([scene, vues]) => Object.entries(vues).flatMap(([entite, nom]): CibleNommee[] =>
    (estHeros(s, entite) || !sceneDuRegistre(scene)?.entities.some((e) => e.id === entite) ? [] : [{ designee: { personne: { scene: { id: scene }, entite: { id: entite } } }, nom }])));

const factionsDesignables = (s: EtatDesCibles, lieu: IdDeLieu): CibleNommee[] =>
  factionsPresentes(s, { lieu }).map((id) => ({ designee: { faction: { id } }, nom: nomDeLaFaction(s, id) }));

/** Les cibles des natures `natures` que peut désigner le héros `heroId` : les personnes déjà vues (`personnesDesignables`), les
 *  lieux connus de la carte (`visiblePlaces`), les factions présentes là où il se tient. LDB 23 l.216, l.240 */
export function ciblesDesignables(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string, natures: readonly NatureDeCible[]): CibleNommee[] {
  const ici = lieuDuHeros(s, heroId);
  return natures.flatMap((n): CibleNommee[] => {
    if (n === 'personne') return personnesDesignables(s);
    if (n === 'lieu') return s.worldMap ? visiblePlaces(s.worldMap, conditionCtxDe(s)).map((p) => nommerLaCible(s, { lieu: { id: p.id } })) : [];
    return ici ? factionsDesignables(s, ici.id) : [];
  });
}

/** La cible `designee` avec le nom que la partie lui donne. */
export function nommerLaCible(s: Jeu & Partial<CatalogueDeLaPartie>, designee: CibleDesignee): CibleNommee {
  if ('lieu' in designee) return { designee, nom: nomDuLieu(s.worldMap, designee.lieu.id) };
  if ('faction' in designee) return { designee, nom: nomDeLaFaction(s, designee.faction.id) };
  return { designee, nom: nomDeLaPersonne(s, designee.personne) };
}

/** `v` où chaque cible à désigner (`aDesigner`), à toute profondeur, est `cible`. Immuable. */
export function avecLaCible<T>(v: T, cible: CibleNommee): T {
  if (Array.isArray(v)) return v.map((x: unknown) => avecLaCible(x, cible)) as T;
  if (typeof v !== 'object' || v === null) return v;
  const { aDesigner, ...reste } = v as { aDesigner?: true };
  return { ...Object.fromEntries(Object.entries(reste).map(([k, x]) => [k, avecLaCible(x, cible)])), ...(aDesigner ? { cible } : {}) } as T;
}

/** Les offres que décline l'offre `offre` au lieu `lieu` (`OffreDEtablissement.parCible`), à prendre par chaque héros vivant du groupe
 *  qui porte son effet durable : une par cible contre qui il vaut, ou, sous `autres`, par personne déjà vue dans une scène du
 *  lieu et par faction présente, hors celles de l'effet ; aucune entre deux aventures. LDB 23 l.244-248 ; CRB 048 l.133-137 */
export function offresParCible(s: EtatDesCibles & Pick<EtatDeJeu, 'interlude'>, lieu: IdDeLieu, { parCible, ...offre }: OffreDEtablissement): OffreOfferte[] {
  if (!parCible || s.interlude) return [];
  const autresDuLieu = (n: 'personne' | 'faction'): CibleNommee[] => (n === 'faction' ? factionsDesignables(s, lieu)
    : personnesDesignables(s).filter(({ designee }) => 'personne' in designee && lieuDeLaScene(s.worldMap, designee.personne.scene.id)?.id === lieu));
  return s.party.filter((h) => !h.dead).flatMap((h) => {
    const portees = effetsAgissants(h).flatMap((e) => (e.effectId === parCible.effet && e.cible ? [e.cible] : []));
    const cles = portees.map((c) => cleDeLaCible(c.designee));
    const visees = !parCible.autres || !portees.length ? portees : parCible.autres.flatMap(autresDuLieu).filter((c) => !cles.includes(cleDeLaCible(c.designee)));
    return visees.map((c) => ({
      ...avecLaCible(offre, c), id: [offre.id, h.id, cleDeLaCible(c.designee)].join(':'), preneur: h.id,
      label: t('offre.parCible', { offre: libelleDAction(offre), cible: c.nom, heros: nomDe(h) }),
    }));
  });
}

const entiteDeLaPersonne = ({ scene, entite }: Personne) => sceneDuRegistre(scene.id)?.entities.find((e) => e.id === entite.id);

/** Le nom d'une personne : celui sous lequel la partie l'a vue, sinon celui de son entité. */
function nomDeLaPersonne(s: Jeu & Partial<CatalogueDeLaPartie>, p: Personne): PlayerText {
  const vu = s.personnesVues[p.scene.id]?.[p.entite.id];
  if (vu !== undefined) return vu;
  const nom = nomDEntite(garanti(entiteDeLaPersonne(p), p.entite.id, 'personne désignée'), presetDuNarratif(s.campaignNarratif), sourceDeLaGraine, catalogueDu(s));
  return dataLabel(garanti(nom, p.entite.id, 'nom de la personne désignée'));
}

/** Les ids de chaque partie des attentes à deux parties : la liste fermée des Tests qu'un adversaire, une cible ou une
 *  source concerne, hors de l'étape de la séquence (`partiesDeLEtape`). */
const PARTIES_DES_ATTENTES = {
  pendingAttack: (p) => [p.attackerId, p.targetId, p.victimId],
  pendingDefense: (p) => [p.attackerId, p.defenderId],
  pendingDisengage: (p) => [p.moverId, p.foeId],
  pendingCast: (p) => [p.casterId, p.targetId],
  pendingCastOpposition: (p, s) => [s.pendingCast?.casterId, ...p.participants.map((x) => x.id)],
  pendingHeal: (p) => [p.healerId, p.targetId],
  pendingSurgery: (p) => [p.healerId, p.targetId],
  pendingTest: (p) => [p.actorId, p.subi?.casterId],
  sequence: (p) => (p.definition === TAVERN_SEQUENCE ? [(p.chargeUtile as TavernPayload).challengerId, (p.chargeUtile as TavernPayload).opponentId] : []),
} satisfies { [K in keyof EtatDeJeu]?: (p: NonNullable<EtatDeJeu[K]>, s: EtatDeJeu) => readonly (string | undefined)[] };

/** Les clés libres de la charge d'une étape (`CascadeStepMeta`) qui y nomment l'autre partie. */
const CLES_DE_PARTIE = ['adversaire', 'cible', 'esquiveContreId', 'lanceurDuSort'] as const;

/** Les ids des deux parties de l'étape courante de la séquence : ceux qui la jettent, et ceux que sa charge nomme. */
function partiesDeLEtape({ pendingCascade: p }: Pick<EtatDeJeu, 'pendingCascade'>): (string | undefined)[] {
  const step = p?.participants[p.cursor];
  if (!step) return [];
  const { casterId, cibleDuSort, opposed, defenseDeManoeuvre, intimidation, psychologieDeCombat, psychologieDeRencontre } = { ...step.meta, ...step };
  return [
    step.actorId, ...(step.participants ?? []).map((r) => r.id), ...CLES_DE_PARTIE.map((k) => step.meta?.[k]).filter((id) => typeof id === 'string'), casterId, cibleDuSort,
    opposed?.attackerId, defenseDeManoeuvre?.attackerId, intimidation?.mover, ...(intimidation?.cibles ?? []), psychologieDeCombat?.sourceId, psychologieDeRencontre?.sourceId,
  ];
}

/** Les ids des autres parties du Test que jette `testeur` : ceux de chaque attente où il figure (`PARTIES_DES_ATTENTES`,
 *  `partiesDeLEtape`), l'interlocuteur du dialogue et le marchand de l'échoppe ouverte. */
export function autresPartiesDuTest(s: EtatDeJeu, testeur: string): Set<string> {
  const lues = (Object.keys(PARTIES_DES_ATTENTES) as (keyof typeof PARTIES_DES_ATTENTES)[]).map((cle) => {
    const p = s[cle];
    return p ? (PARTIES_DES_ATTENTES[cle] as (p: unknown, s: EtatDeJeu) => readonly (string | undefined)[])(p, s) : [];
  });
  const engagees = [...lues, partiesDeLEtape(s)].filter((parties) => parties.includes(testeur)).flat();
  return new Set([...engagees, s.dialogue?.speakerId, s.merchant?.entityId].filter((id): id is string => id !== undefined && id !== testeur));
}

/** `p` est-elle la personne `id` de la scène en cours : la même entité, ou le même individu posé dans une autre scène
 *  (`SceneEntity.presetId`). */
function estLaPersonne(s: Pick<EtatDeJeu, 'scene'>, p: Personne, id: string): boolean {
  if (s.scene?.id === p.scene.id && p.entite.id === id) return true;
  const preset = entiteDeLaPersonne(p)?.presetId;
  return !!preset && s.scene?.entities.find((e) => e.id === id)?.presetId === preset;
}

/** Le Test que jette `testeur` concerne-t-il la cible `c` : elle en est une autre partie (`autresPartiesDuTest`), ou le lieu où
 *  il se tient. LDB 23 l.218 ; CRB 048 l.212 */
export function testConcerneLaCible(s: EtatDeJeu, testeur: string, c: CibleDesignee): boolean {
  if ('lieu' in c) return lieuDuHeros(s, testeur)?.id === c.lieu.id;
  return 'personne' in c && [...autresPartiesDuTest(s, testeur)].some((id) => estLaPersonne(s, c.personne, id));
}

const CATEGORIE_DU_FAIT = { metier: 'careers', nature: 'creatures', force: 'characteristics', faiblesse: 'characteristics', etablissement: 'lieuxServices', faction: 'factions', tenant: 'factions' } as const satisfies Record<FaitDeCible, CodexTarget['category']>;

/** Les faits de la cible `c` que nomme `revele`, chacun la donnée qu'il désigne : d'une personne, son métier, ou sa nature sans lui, sa
 *  meilleure Caractéristique, la plus basse ; d'un lieu, ses établissements, les factions présentes, qui le tient. `faux` : la
 *  Caractéristique opposée, une faction absente ou étrangère, une sorte d'établissement que le lieu n'a pas. */
function faitsDeLaCible(s: Jeu & Partial<CatalogueDeLaPartie>, c: CibleDesignee, revele: 'identite' | 'force' | 'faiblesse', faux: boolean): { fait: FaitDeCible; id: string }[] {
  const cat = catalogueDu(s);
  const hors = (tous: readonly { id: string }[], vrais: readonly string[]): string[] => {
    const autres = tous.filter((x) => !vrais.includes(x.id));
    return autres.length ? [autres[hash32(cleDeLaCible(c), revele) % autres.length].id] : [];
  };
  if ('personne' in c) {
    const { scene, entite } = c.personne;
    const fiche = garanti(ficheDuPnjDeScene({ ...s, scene: sceneDuRegistre(scene.id) ?? null }, entite.id, null), entite.id, 'fiche de la personne désignée');
    if (revele === 'identite') {
      const metier = faux ? hors(collectionDuCatalogue('careers', cat), fiche.career ? [fiche.career] : [])[0] : fiche.career;
      return metier !== undefined ? [{ fait: 'metier', id: metier }] : fiche.creatureId !== undefined ? [{ fait: 'nature', id: fiche.creatureId }] : [];
    }
    const rangees = [...CHAR_KEYS].sort((a, b) => effectiveChar(fiche, b, cat) - effectiveChar(fiche, a, cat));
    return [{ fait: revele, id: rangees[(revele === 'force') === faux ? rangees.length - 1 : 0] }];
  }
  if ('faction' in c) return [];
  const { lieu } = c;
  if (revele === 'identite') {
    const sortes = [...new Set(((s.worldMap && placeById(s.worldMap, lieu.id)?.services) ?? []).map((x) => x.kind.id))];
    return (faux ? hors(collectionDuCatalogue('lieuxServices', cat), sortes) : sortes).map((id) => ({ fait: 'etablissement', id }));
  }
  const tenant = tenantDe(s, { lieu: lieu.id });
  const vraies: string[] = revele === 'force' ? [...factionsPresentes(s, { lieu: lieu.id })] : tenant && 'faction' in tenant ? [tenant.faction.id] : [];
  return (faux ? hors(collectionDuCatalogue('factions', cat), vraies) : vraies).map((id) => ({ fait: revele === 'force' ? 'faction' : 'tenant', id }));
}

/** Ce que le héros `heroId` apprend de la cible de l'op `o` (`faitsDeLaCible`), une entrée par fait. LDB 23 l.218 ; CRB 048 l.212 */
export function renseignerSurLaCible(s: Jeu & Partial<CatalogueDeLaPartie>, o: Extract<GameOp, { op: 'renseignerSurLaCible' }>, heroId: string): EntreeDuJournal[] {
  const cible = garanti(o.cible, o.op, 'cible posée par la composition (`flowDeLActivite`)');
  const nom = nomDe(garanti(membreParId(s, heroId), heroId, 'héros renseigné'));
  return faitsDeLaCible(s, cible.designee, o.revele, !!o.faux)
    .map(({ fait, id }) => entreeDeDonnee({ category: CATEGORIE_DU_FAIT[fait], id }, { nature: 'renseignement', nom, cible: dataLabel(cible.nom), fait }));
}
