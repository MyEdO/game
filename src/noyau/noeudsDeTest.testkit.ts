import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { lierLesTirages, tiragesDuFlow } from '../engine/tiragesDeFlow';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { auxDes, maladieAuxDes, tickDisease } from '../engine/maladie.testkit';
/**
 * TOUS les nœuds Flow `kind:'test'` de la base app-owned (`src/data/*.json`), scannés sur la DONNÉE
 * RÉELLE — jamais une liste recopiée, jamais un cardinal écrit à la main.
 *
 * Deux bancs le consomment et n'en gardent aucune copie : la garde de complétude de l'enjeu dérivé
 * (`flowtest-derived-stake.hors-store.test.ts`) lit le `FlowTest`, la garde de CLASSE du Test SUBI
 * (`test-subi-classe.hors-store.test.ts`) rejoue le NŒUD ENTIER par sa porte — d'où `node` et `chemin` à
 * côté de `ft` : une garde qui ne voit que la spec de jet ne peut pas rejouer ses branches.
 *
 * Le DÉCOR des deux bancs de Test SUBI (#1874) vit ici pour la même raison : un groupe de QUATRE où
 * le sujet n'est jamais `party[0]` est ce qui distingue « la conséquence tombe sur le sujet » de
 * « elle tombe sur le premier venu ». Aucun état de jeu n'est ouvert ici — les deux bancs posent le décor
 * eux-mêmes, ce kit ne fait que le CONSTRUIRE (type seul, effacé à la compilation).
 *
 * La PORTE MALADIE (`rendreMalade` → `nuitDuMalade`) y vit aussi : un nœud de cycle (`onTick.test` d'un
 * symptôme, `dailyTest.test` d'une maladie) se joue par l'ENTRETIEN réel de la nuit (étape `maladie-test-quotidien`,
 * `engine/disease.ts` `journeeDesMaladies` → applier de `noyau/restFlow.ts`), jamais par `routeTriggeredTest`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { listerDossier } from '../../scripts/guards/lib/lister.mjs';
import { createHero } from '../engine/character';
import type { Combatant, EffectSource, EffectSourceKind } from '../engine/types';
import { dayIndex, dureeEnJours, MINUTES_PER_DAY } from '../engine/clock';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { isFlowNode, type FlowTest } from '../engine/flowCore';
import type { Get } from './flowTypes';
import type { Jeu } from './etat';
import { avecLaPosition } from './compagnies';
import type { WorldMap } from './worldMap';
import type { CascadeStep } from './pendings/cascade';
import { battleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import { sceneLieu } from './lieuDuRepos';
import { type Scene } from './monde/scene';
import { maladies } from '../data';
import type { ActivityDef } from '../engine/equipageDEtape';
import { flowDeLActivite, type ChoixDuFlow } from './verdictsDInterlude/cibles';
import { emptyScene } from './monde/sceneNeuve';

const DATA = join(fileURLToPath(new URL('..', import.meta.url)), 'data');

export type NoeudTest = Extract<Flow, { kind: 'test' }>;

/** NATURE de source de chaque famille de données qui porte des `FlowTest` (`EffectSourceKind`, table
 *  TOTALE côté Codex : `CATEGORY_BY_SOURCE_KIND`). Un fichier absent d'ici et porteur d'un `test`
 *  fait rougir la garde d'enjeu — c'est le point d'accrochage d'une famille NEUVE. Les familles dont
 *  le foyer est la RANGÉE et non le document (Critiques) n'y sont pas : leur producteur les nomme
 *  (cf. `ENJEU_AU_PRODUCTEUR`, `flowtest-derived-stake.hors-store.test.ts`). */
export const KIND_PAR_FICHIER: Record<string, EffectSourceKind> = {
  'spells.json': 'sort',
  'trappings.json': 'objet',
  'etats.json': 'etat',
  'talents.json': 'talent',
  'traits.json': 'trait',
  'maneuvers.json': 'manoeuvre',
  'qualities.json': 'qualite',
  'symptoms.json': 'symptome',
  'maladies.json': 'maladie',
  'mutations.json': 'mutation',
  'regles.json': 'regle',
  'gods.json': 'dieu',
  'jauges.json': 'jauge',
  'reglesOptionnelles.json': 'regleOptionnelle',
  'voies-de-deplacement.json': 'voieDeDeplacement',
  'petits-prodiges.json': 'petitProdige',
  'skills.json': 'competence',
};

/** NATURE de source des familles dont chaque RANGÉE est l'entité porteuse de ses `FlowTest`. */
const KIND_DE_RANGEE_PAR_FICHIER: Record<string, EffectSourceKind> = { 'mass-battle.json': 'aleaDeBataille', 'arcane-phenomena.json': 'phenomene' };

export interface Noeud {
  /** Fichier de `src/data` qui porte l'entrée (nom nu, ex. `symptoms.json`). */
  fichier: string;
  /** Id STABLE de l'entrée porteuse (jamais son libellé). */
  entryId: string;
  /** Id de la RANGÉE la plus proche qui porte le nœud (id et libellé) ; sans rangée, celui de l'entrée. Une option de Flow n'en est pas une. */
  rangeeId: string;
  /** Spec de jet du nœud. */
  ft: FlowTest;
  /** Le nœud `test` ENTIER (spec + branches `success`/`fail`) — rejouable par une porte. */
  node: NoeudTest;
  /** Chemin JSON du nœud dans son entrée (ex. `.onTick.test`) — NOMME le site en cas de rouge. */
  chemin: string;
  /** L'ENTRÉE porteuse, jouée (`entreeJouee`) : ce que le nœud EST se lit au `chemin` dans elle. */
  entree: unknown;
  /** ENTITÉ PORTEUSE du nœud, quand sa famille en a une (`KIND_PAR_FICHIER`) : tout producteur réel
   *  la passe à la porte (`OpsCtx.source`), et c'est d'elle que le nœud dérive son enjeu. */
  source?: EffectSource;
}

/** La voie que le kit donne au Test à composer d'une Activité. */
export const VOIES_DU_KIT: NonNullable<ChoixDuFlow['voies']> = { voies: [{ test: { characteristic: 'intelligence' } }] };

/** Ce que la composition d'une Activité reçoit du kit : l'objet à composer, l'établissement à rejoindre, la voie de son Test. */
const COMPOSITION: ChoixDuFlow = { objet: { id: 'arme-simple', atouts: [], prix: 1 }, rejoint: { lieu: lieuDeTest('lieu-du-kit'), etablissement: etablissementDeTest('etablissement-du-kit') }, voies: VOIES_DU_KIT };

/** L'entrée telle que son producteur la joue : le Flow d'une Activité passe par sa composition (`flowDeLActivite`). */
function entreeJouee(fichier: string, entree: unknown): unknown {
  const { flow, ...def } = entree as ActivityDef;
  return fichier === 'activities.json' && flow ? { ...def, flow: flowDeLActivite({ ...def, flow }, undefined, undefined, COMPOSITION) } : entree;
}

/** Tous les nœuds `kind:'test'` de la base app-owned, avec l'ENTRÉE qui les porte (id STABLE), jouée (`entreeJouee`). Un Flow qui tire des
 *  valeurs liées les lie d'abord, comme `runFlow` au départ (`lierLesTirages`, chaque tirage à 1) : un nœud n'est
 *  jouable que dans la portée du Flow qui les tire. */
export function noeudsDeTest(): Noeud[] {
  const out: Noeud[] = [];
  for (const fichier of listerDossier(DATA).filter((f) => f.endsWith('.json'))) {
    let json: unknown;
    try { json = JSON.parse(readFileSync(join(DATA, fichier), 'utf8')); } catch { continue; }
    const entrees = Array.isArray(json) ? json : [json];
    for (const lue of entrees) {
      const id = (lue as { id?: string })?.id;
      if (!id) continue;
      const entree = entreeJouee(fichier, lue);
      const walk = (n: unknown, chemin: string, porteur: string, dansUnFlow = false): void => {
        if (Array.isArray(n)) { n.forEach((v, i) => walk(v, `${chemin}[${i}]`, porteur, dansUnFlow)); return; }
        if (!n || typeof n !== 'object') return;
        const brut = n as Record<string, unknown>;
        const duFlow = dansUnFlow || isFlowNode(brut);
        const rangee = !duFlow && typeof brut.id === 'string' && 'label' in brut ? brut.id : porteur;
        const o = isFlowNode(brut) && tiragesDuFlow(brut).definitions.size
          ? lierLesTirages(brut, () => 1) as unknown as Record<string, unknown>
          : brut;
        if (o.kind === 'test' && o.test) {
          const kind = KIND_PAR_FICHIER[fichier] ?? KIND_DE_RANGEE_PAR_FICHIER[fichier];
          out.push({ fichier, entryId: id, rangeeId: rangee, ft: o.test as FlowTest, node: o as unknown as NoeudTest, chemin, entree, ...(kind ? { source: { kind, id: KIND_PAR_FICHIER[fichier] ? id : rangee } } : {}) });
        }
        for (const [k, v] of Object.entries(o)) walk(v, `${chemin}.${k}`, rangee, duFlow);
      };
      walk(entree, '', id);
    }
  }
  return out;
}

/** Le GROUPE des bancs de Test SUBI : quatre héros réels, ids `h1`…`h4`. Le SUJET est `party[2]`
 *  (`h3`) — ni le premier du groupe (défaut de `effectTargets(s, 'heros')`), ni le meilleur au jet
 *  (proposé de la porte du Test de groupe) : une conséquence qui tombe sur h3 y est tombée par ROUTAGE. */
export function groupeDeQuatre(): Combatant[] {
  return [1, 2, 3, 4].map((i) => createHero({ idNeuf: idsDeTest,
    speciesId: 'humains-reiklander', careerId: 'soldat', label: `H${i}`, seed: i, id: `h${i}`,
  }));
}

/** Le lieu où le groupe se tient hors combat — une nuit de repos s'y passe (`sceneLieu`). */
function lieuDuDecor(): Scene {
  const s = emptyScene('scene-test', 5, 5);
  s.id = 'decor-hors-combat';
  s.label = 'Campement';
  return s;
}

/** Le lieu de `CARTE_DU_DECOR` où se tient le groupe. */
const CAMPEMENT = lieuDeTest('campement');

/** La carte du décor : `CAMPEMENT`, dans une région au Savoir déclaré (un Test au Savoir du lieu, `duLieu`, y a sa voie). */
const CARTE_DU_DECOR = {
  id: 'carte-du-decor', label: 'Carte du décor', routes: [],
  regions: [{ id: 'region-du-decor', label: 'Région du décor', savoir: 'reikland', plan: { pos: { x: 0, y: 0 } } }],
  places: [{ id: CAMPEMENT, label: 'Campement', pos: { x: 0, y: 0 }, scene: { id: 'decor-hors-combat' }, region: { id: 'region-du-decor' } }],
} as unknown as WorldMap;

/** Décor HORS COMBAT des bancs de Test SUBI, posé sur l'état `s` : aucune bataille, aucun intermède, le lieu de repos (`lieuDuDecor`) sur sa
 *  carte, journal et files vides, aucun repos ouvert, entretien à jour — la nuit suivante en traite exactement UN jour. */
export function decorHorsCombat(s: Pick<Jeu, 'compagnies' | 'compagnieDuGroupe'>): Partial<Jeu> {
  const gameTime = 480;
  return {
    worldMap: CARTE_DU_DECOR, ...avecLaPosition(s, { lieu: CAMPEMENT }),
    battle: null, interlude: null, scene: lieuDuDecor(), flags: {}, journal: [], pendingFateSave: null, fateSaveQueue: [], pendingCascade: null, pendingRest: null, pendingLogQueue: [], scheduledEffects: [],
    gameTime, lastUpkeepDay: dayIndex(gameTime), party: groupeDeQuatre(), possessions: [], detenus: [],
  };
}

/** La PORTE MALADIE d'un nœud, lue à son CHAMP porteur : la maladie à contracter, le symptôme dont
 *  l'étape `maladie-test-quotidien` porte le jet, et les jours de phase active avant qu'il ne tombe. `undefined`
 *  pour tout autre nœud. Un symptôme qu'aucune maladie ne porte LÈVE (nœud injouable, nommé). */
export function porteDeMaladie(n: Noeud): { maladie: string; symptom: string; jours: number } | undefined {
  if (n.fichier === 'maladies.json' && n.chemin === '.dailyTest.test') {
    const quotidien = entreeDe('maladies', n.entryId, catalogueDuProcessus())?.dailyTest;
    if (!quotidien) throw new Error(`maladie « ${n.entryId} » : aucun Test quotidien (\`dailyTest\`) dans maladies.json`);
    return { maladie: n.entryId, symptom: quotidien.symptom, jours: 0 };
  }
  if (n.fichier === 'symptoms.json' && n.chemin === '.onTick.test') {
    const porteuse = maladies.find((m) => m.symptoms.some((x) => x.symptom === n.entryId));
    if (!porteuse) throw new Error(`symptôme « ${n.entryId} » : aucune maladie de maladies.json ne le porte`);
    const cycle = entreeDe('symptoms', n.entryId, catalogueDuProcessus())?.onTick;
    if (!cycle) throw new Error(`symptôme « ${n.entryId} » : aucun cycle (\`onTick\`) dans symptoms.json`);
    return { maladie: porteuse.id, symptom: n.entryId, jours: dureeEnJours(cycle.afterDays ?? 0) };
  }
  return undefined;
}

/** Le héros `c` rendu MALADE de la maladie qui porte le nœud, par le VRAI cycle (phase active, jours
 *  écoulés jusqu'au premier jet dû). Rend une COPIE : le banc la pose au décor. */
export function rendreMalade(c: Combatant, n: Noeud): Combatant {
  const porte = porteDeMaladie(n);
  if (!porte) throw new Error(`${n.fichier} ${n.entryId}${n.chemin} : pas un nœud de maladie`);
  const dz = maladieAuxDes(porte.maladie, battleRng(), { incubation: 'instant' });
  if (!dz) throw new Error(`maladie « ${porte.maladie} » inconnue de la base`);
  const h: Combatant = { ...structuredClone(c), diseases: [...(c.diseases ?? []), dz] };
  for (let j = 0; j < porte.jours; j++) tickDisease(h, MINUTES_PER_DAY, auxDes(battleRng()), () => {});
  delete dz.vecueJusqua;
  return h;
}

/** La NUIT du malade (repos → « Dormir »), par les gestes du joueur : l'étape `maladie-test-quotidien` du nœud reçoit
 *  un dé POSÉ (« Dés fixés », `draineCascade`) — 1 pour une réussite, 100 pour un échec —, toute autre
 *  rangée un 1. Aucun dé tiré : deux nuits de même décor ne divergent que par l'issue du jet du nœud. */
export function nuitDuMalade(get: Get, n: Noeud, sujetId: string, reussite: boolean): void {
  const { symptom: symptomId } = porteDeMaladie(n)!;
  get().offrirLeRepos({ lieu: sceneLieu(get) });
  get().fenetreValider('repos');
  const p = get().pendingCascade;
  const vise = (s: CascadeStep): boolean => s.kind === 'maladie-test-quotidien' && s.meta?.symptom === symptomId
    && (s.participants ? s.participants.some((r) => r.id === sujetId) : s.actorId === sujetId);
  if (!p?.participants.some(vise)) throw new Error(`${n.entryId} : la nuit n’a posé aucune étape \`maladie-test-quotidien\` de « ${symptomId} » chez ${sujetId} (nuit : ${(p?.participants ?? []).map((s) => `${s.kind}:${String(s.meta?.symptom ?? '')}`).join(' ') || 'aucune cascade'} ; jour ${dayIndex(get().gameTime)}, entretien ${get().lastUpkeepDay})`);
  draineCascade(get, 200, (etape, rangee) => (vise(etape) && (rangee ? rangee.id === sujetId : true) && !reussite ? 100 : 1));
}
