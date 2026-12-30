/** L’évaluation entière d’une base, ses appuis, ses silhouettes et ses articulations. */
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';
import {
  AnimationClip,
  Bone,
  InterpolateDiscrete,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  Skeleton,
  SkinnedMesh,
  QuaternionKeyframeTrack,
  Uint16BufferAttribute,
  VectorKeyframeTrack,
} from 'three';
import { ecrireGlb } from '../glb.ts';
import { chargerScene } from './chargement.ts';
import { echantillonner, poseDeRepos } from './echantillonnage.ts';
import { evaluer, monter, poidsDesFormesDe } from './evaluer.ts';
import { nomDeCleDuGabarit } from '../gabarit.ts';
import { FACTEURS_NEUTRES } from '../facteursDuGabarit.ts';
import { tableTotale } from '../../../../src/lib/tableTotale.ts';
import { CARRURE_MOINS, CARRURE_PLUS, FEMININ } from '../silhouettes.ts';
import { validerManifesteDeBase } from '../manifesteDeBase.ts';
import { mesurerAppuis, type PoseDuPied } from './gardes/appuis.ts';
import { gardePistesDeChaine, suivreLesChaines } from './gardes/chaines.ts';
import { ETIREMENT_AU_REPOS, ETIREMENT_EN_CLIP } from './gardes/etirement.ts';
import { SOL_TOLERANCE_M } from './gardes/piedsAuSol.ts';
import { anneauLePlusEpais, anneauxArticulaires, mesurerSilhouettes, sectionsDeRepos, sousLesFormes, TOLERANCE_EPAISSEUR } from './gardes/silhouettes.ts';
import { ANNEAU, TABLE, formesAvecGabarit, glbFabrique, manifesteDe, osLibres } from './glbFabrique.testkit.ts';
import { cylindre } from './evaluateur.testkit.ts';

/** Les déplacements d'une shape key de l'anneau : `f` appliquée à chaque sommet du cercle, `sol` à chaque sommet du triangle. */
const formeDeLAnneau = (f: (x: number, y: number, z: number) => readonly number[], sol: readonly number[] = [0, 0, 0]) =>
  Array.from({ length: ANNEAU.length / 3 }, (_, i) => (i < 6 ? f(ANNEAU[i * 3], ANNEAU[i * 3 + 1], ANNEAU[i * 3 + 2]) : sol)).flat();
/** L'homothétie de rapport `k` du cercle autour de l'axe Y : sa carrure exacte. */
const homothetie = (k: number) => formeDeLAnneau((x, _y, z) => [(k - 1) * x, 0, (k - 1) * z]);

const JUSTES = { feminin: homothetie(1.1), [CARRURE_MOINS]: homothetie(TABLE.st.min), [CARRURE_PLUS]: homothetie(TABLE.st.max) };

describe('evaluer', () => {
  it('une base et un élément aux mêmes noms comptent chacun leurs triangles et leurs influences', async () => {
    const g = glbFabrique({ jeuEtendu: true, clips: { Repos: [0, 0] } });
    const seul = await evaluer({ base: g, pas: 0.5 });
    const double = await evaluer({ base: g, elements: [g], pas: 0.5 });
    expect(double.mesures.triangles.parMesh).toEqual([...seul.mesures.triangles.parMesh, ...seul.mesures.triangles.parMesh.map((m) => ({ ...m, mesh: 'élément 1/Corps#0' }))]);
    expect(double.mesures.triangles.total).toBe(2 * seul.mesures.triangles.total);
    expect(double.ecarts.filter((e) => e.code === 'influences-au-dela-de-4').map((e) => e.mesh)).toEqual(['base/Corps#0', 'élément 1/Corps#0']);
  });
  it('mesure une base au sol sans aucun écart, silhouettes comprises', async () => {
    const base = glbFabrique({ image: true, anneau: JUSTES, clips: { Repos: [0, 0] }, cibleDuClip: 'racine' });
    const fiche = await evaluer({ base, pas: 0.5 });
    expect(fiche.ecarts).toEqual([]);
    expect(fiche.mesures).toMatchObject({ triangles: { total: 3, parMesh: [{ mesh: 'base/Corps#0', triangles: 3 }] }, sommets: 9, os: 2, images: 1, corps: ['base/Corps#0'] });
    expect(fiche.mesures.silhouettes.anneaux).toBe(1);
    expect(fiche.mesures.silhouettes.silhouettes.map((s) => s.nom)).toEqual(Object.keys(JUSTES));
    expect(fiche.mesures.silhouettes.carrure).toBeNull();
    expect(fiche.mesures.clips).toEqual([{ nom: 'Repos', duree: 1, echantillons: 3, plusBas: { min: 0, max: 0 } }]);
  });

  it('ROUGE : le binaire et l’animation composent leurs écarts, le manifeste invalide est un écart', async () => {
    const fiche = await evaluer({ base: glbFabrique({ jeuEtendu: true, clips: { Plonge: [0, -0.1] } }), manifeste: { schema: 2 }, pas: 0.5 });
    expect(fiche.ecarts.map((e) => `${e.garde}/${e.code}`)).toEqual(expect.arrayContaining(['manifeste/version-inconnue', 'poids/influences-au-dela-de-4', 'piedsAuSol/sous-le-sol']));
  });

  it('les os à position animée viennent du manifeste ; sans lui, seule la racine', async () => {
    const base = glbFabrique({ pelvis: true, clips: { Marche: [0, 0.1] } });
    const positionsAnimees = (fiche: Awaited<ReturnType<typeof evaluer>>) => fiche.ecarts.filter((e) => e.garde === 'pistesDEchelle').map((e) => e.detail);
    expect(positionsAnimees(await evaluer({ base, pas: 0.5 }))).toEqual(['pelvis.position animée ; valeur : son amplitude en m']);
    const fiche = await evaluer({ base, manifeste: manifesteDe(base, ['racine', 'pelvis']), pas: 0.5 });
    expect(fiche.ecarts.filter((e) => e.garde === 'manifeste')).toEqual([]);
    expect(positionsAnimees(fiche)).toEqual([]);
  });

  it('refuse des facteurs de gabarit sans table de gabarit valide, et un clip absent, demandé ou plafonné', async () => {
    await expect(evaluer({ base: glbFabrique(), facteurs: { legs: 1.1 } })).rejects.toThrow(/sans table de gabarit/);
    await expect(evaluer({ base: glbFabrique(), clips: ['Absent'] })).rejects.toThrow(/Absent/);
    await expect(evaluer({ base: glbFabrique(), plafondsDesMembres: { Absent: 1 } })).rejects.toThrow(/Absent/);
  });

  it('refuse une silhouette ou une carrure que la base ne porte pas', async () => {
    const base = glbFabrique({ clips: { Repos: [0, 0] } });
    expect((await evaluer({ base, silhouettes: { feminin: 1 }, pas: 0.5 })).mesures.silhouettes.silhouettes.map((s) => s.nom)).toEqual(['feminin']);
    await expect(evaluer({ base, silhouettes: { feminin: 1, masculin: 1 }, pas: 0.5 })).rejects.toThrow(/\[silhouette-absente\] masculin /);
    await expect(evaluer({ base, manifeste: manifesteDe(base), facteurs: { st: 1.1 }, pas: 0.5 })).rejects.toThrow(/\[carrure-absente\] st=1\.1 .*carrure_plus/);
  });
});

describe('evaluer : clés cuites du gabarit', () => {
  const deplacement = (y: number) => [0, y, 0, 0, y, 0, 0, y, 0];
  const propre = nomDeCleDuGabarit('arms', 'plus');
  const croisee = nomDeCleDuGabarit('arms', 'plus', FEMININ);

  it('pose les poids propres et croisés feminin + arms sur la base et les éléments qui les portent', async () => {
    const formes = formesAvecGabarit({ feminin: deplacement(-0.01) }, { [propre]: deplacement(-0.1), [croisee]: deplacement(-0.2) });
    const base = glbFabrique({ bande: formes, clips: { Repos: [0, 0] } });
    const manifeste = manifesteDe(base, ['racine', 'pelvis']);
    const f = await evaluer({ base, manifeste, facteurs: { arms: 1.25 }, silhouettes: { feminin: 0.4 }, pas: 0.5 });
    expect(f.mesures.clips[0].plusBas.min).toBeCloseTo(-0.094, 6);
    expect(f.mesures.silhouettes.silhouettes[0].deplacementMax).toBeCloseTo(0.11, 6);
    const element = glbFabrique({ nom: 'Element', bande: { [croisee]: [0, 0, 0, 0, 0, 0, 0, 40, 0] } });
    const avecElement = await evaluer({ base, manifeste, elements: [element], facteurs: { arms: 1.25 }, silhouettes: { feminin: 0.4 }, pas: 0.5 });
    expect(avecElement.ecarts.find((e) => e.mesh === 'élément 1/Element#0' && e.code === 'arete-repos-enflee')?.valeur).toBeCloseTo(9, 6);
  });

  it('calcule la référence d’étirement avec les clés propres et les croisées nulles', async () => {
    const sommet = (y: number) => [0, 0, 0, 0, 0, 0, 0, y, 0];
    const base = glbFabrique({ bande: formesAvecGabarit({ feminin: sommet(0.2) }, { [propre]: sommet(1), [croisee]: sommet(8) }), clips: { Repos: [0, 0] } });
    const f = await evaluer({ base, manifeste: manifesteDe(base, ['racine', 'pelvis']), facteurs: { arms: 1.5 }, silhouettes: { feminin: 1 }, pas: 0.5 });
    expect(f.ecarts.find((e) => e.code === 'arete-repos-enflee')?.valeur).toBeCloseTo(5.1, 6);
  });

  it.each([propre, nomDeCleDuGabarit('legs', 'moins', FEMININ)])('refuse la clé absente %s, même à poids nul', async (absente) => {
    const formes = formesAvecGabarit({ feminin: deplacement(0) });
    delete formes[absente];
    const base = glbFabrique({ bande: formes, clips: { Repos: [0, 0] } });
    await expect(evaluer({ base, manifeste: manifesteDe(base, ['racine', 'pelvis']), facteurs: { arms: 1.25 }, pas: 0.5 })).rejects.toThrow(new RegExp('\\[gabarit-absent\\].*' + absente));
  });

  it('mesure le segment d’un os du gabarit à S_b sur ses trois axes, contre le repos sans les clés gabarit_* (#3097)', async () => {
    const tete = nomDeCleDuGabarit('head', 'plus'), teteFeminin = nomDeCleDuGabarit('head', 'plus', FEMININ);
    const feminin = [0, 0, 0, 0, 0.3, 0.4, 0, 0, 0];
    const base = glbFabrique({ bande: formesAvecGabarit({ feminin }, { [tete]: [0, 0, 0, 1, 0, 0, 0, 0, 0], [teteFeminin]: feminin }), clips: { Repos: [0, 0] } });
    const manifeste = { ...manifesteDe(base, ['racine', 'pelvis']), gabarit: { ...TABLE, legs: [], head: ['racine'] } };
    const f = await evaluer({ base, manifeste, facteurs: { head: 1.5 }, silhouettes: { feminin: 1 }, pas: 0.5 });
    expect(f.ecarts.filter((e) => e.garde === 'segments' || e.garde === 'manifeste')).toEqual([]);
    expect(f.mesures.segments?.segments.map((s) => [s.os, s.attendu, s.rapport.map((r) => +(r ?? 0).toFixed(6))])).toEqual([['racine', [1.5, 1.5, 1.5], [1.5, 1.5, 1.5]]]);
  });

  it('les poids explicites de carrure priment sur st avant le calcul des croisées', async () => {
    const silhouettes = { feminin: deplacement(0), [CARRURE_MOINS]: deplacement(0), [CARRURE_PLUS]: deplacement(-0.1) };
    const croiseeDeCarrure = nomDeCleDuGabarit('arms', 'plus', CARRURE_PLUS);
    const base = glbFabrique({ bande: formesAvecGabarit(silhouettes, { [croiseeDeCarrure]: deplacement(-0.4) }), clips: { Repos: [0, 0] } });
    const manifeste = { ...manifesteDe(base, ['racine', 'pelvis']), silhouettes: Object.keys(silhouettes) };
    const f = await evaluer({ base, manifeste, facteurs: { arms: 1.25, st: 1.2 }, silhouettes: { [CARRURE_PLUS]: 0.3 }, pas: 0.5 });
    expect(f.mesures.clips[0].plusBas.min).toBeCloseTo(-0.09, 6);
  });
});

describe('evaluer : étirement contre la longueur de repos sous gabarit, silhouettes à 0', () => {
  /** Le déplacement du seul sommet (0, 1, 0) de la bande, en shape key. */
  const auSommet = (dy: number) => [0, 0, 0, 0, 0, 0, 0, dy, 0];
  const etirement = async (entree: Omit<Parameters<typeof evaluer>[0], 'pas'>) =>
    (await evaluer({ ...entree, pas: 0.5 })).ecarts.filter((e) => e.garde === 'etirement').map((e) => [e.code, e.clip, e.seuil]);

  it('ROUGE : un repos posé effondré, signalé une fois par mesh quel que soit le nombre de clips', async () => {
    const base = glbFabrique({ bande: { effondree: auSommet(-0.95) }, clips: { Repos: [0, 0], Immobile: [0, 0] } });
    expect(await etirement({ base, silhouettes: { effondree: 1 } })).toEqual([['arete-repos-effondree', undefined, ETIREMENT_AU_REPOS[0]]]);
  });

  it('ROUGE : un repos posé enflé', async () => {
    const base = glbFabrique({ bande: { enflee: auSommet(4) }, clips: { Repos: [0, 0] } });
    expect(await etirement({ base, silhouettes: { enflee: 1 } })).toEqual([['arete-repos-enflee', undefined, ETIREMENT_AU_REPOS[1]], ['arete-etiree', 'Repos', ETIREMENT_EN_CLIP[1]]]);
  });

  it('ROUGE : un clip qui étire, un clip qui écrase, contre la longueur de repos', async () => {
    const base = glbFabrique({ bande: { inerte: auSommet(0) }, clips: { Tire: [0, 4], Ecrase: [0, -0.995] } });
    expect(await etirement({ base })).toEqual([['arete-etiree', 'Tire', ETIREMENT_EN_CLIP[1]], ['arete-ecrasee', 'Ecrase', ETIREMENT_EN_CLIP[0]]]);
  });

  it('refuse une forme indépendante comme silhouette, même avec ses clés croisées présentes', async () => {
    const nom = 'autre_forme';
    const base = glbFabrique({ bande: formesAvecGabarit({ [FEMININ]: auSommet(0), [nom]: auSommet(4) }), clips: { Repos: [0, 0] } });
    const manifeste = { ...manifesteDe(base, ['racine', 'pelvis']), silhouettes: [FEMININ] };
    await expect(etirement({ base, manifeste, facteurs: { arms: 1.25 }, silhouettes: { [nom]: 1 } })).rejects.toThrow('[silhouette-absente] autre_forme : nom(s) absent(s) des silhouettes déclarées');
  });

  it('refuse la carrure physique non déclarée comme silhouette', async () => {
    const base = glbFabrique({ bande: formesAvecGabarit({ feminin: auSommet(0), [CARRURE_PLUS]: auSommet(1) }), clips: { Repos: [0, 0] } });
    await expect(etirement({ base, manifeste: manifesteDe(base, ['racine', 'pelvis']), facteurs: { st: 1.1 } })).rejects.toThrow('[carrure-absente] st=1.1 : carrure_plus est absente des silhouettes déclarées');
  });

  it('VERT : `sl` seul garde les clés du gabarit nulles et ne rapporte aucun écart', async () => {
    const base = glbFabrique({ bande: formesAvecGabarit({ feminin: auSommet(0) }), clips: { Repos: [0, 0] } });
    expect(await etirement({ base, manifeste: manifesteDe(base), facteurs: { sl: 5 } })).toEqual([]);
  });

  it('VERT : une shape key qui raccourcit le repos, un clip qui ne double pas la longueur de repos sans clé', async () => {
    const base = glbFabrique({ bande: { hanche: auSommet(-0.7) }, clips: { Hanche: [0, 1.7] } });
    expect(await etirement({ base, silhouettes: { hanche: 1 } })).toEqual([]);
  });
});

// Capture en jeu de Walk_Loop au corps neutre, pied gauche (#3086).
const CAPTURE_MARCHE_GAUCHE = [
  [0.0707085, 0, 0, -0.11246191, -0.11284936, 0.09574059, -0.26655561, -0.12011719, 0.00010814, -0.25937098, -0.09849565, 0.0435616, -0.43306649],
  [0.10256667, 0, 0, -0.14569519, -0.11304501, 0.09497812, -0.27678993, -0.12012406, 0.00045212, -0.25902572, -0.09876552, 0.02206329, -0.43532777],
  [0.13737517, 0, 0, -0.18200615, -0.11321594, 0.09360695, -0.2855407, -0.12014006, 0.00078346, -0.25938869, -0.0989795, 0.00369915, -0.43510276],
  [0.16904183, 0, 0, -0.21503967, -0.1132801, 0.09594563, -0.28921235, -0.1201072, 0.00381556, -0.26036453, -0.09904663, -0.0001147, -0.43489996],
  [0.20098628, 0, 0, -0.24836296, -0.11330403, 0.09605509, -0.28905168, -0.12004607, 0.00380718, -0.2605024, -0.09905297, 0.00000163, -0.43474269],
  [0.23709739, 0, 0, -0.28603277, -0.11332093, 0.0959456, -0.28897357, -0.11994945, 0.0038756, -0.2599414, -0.09903658, -0.00009974, -0.43466729],
  [0.26886822, 0, 0, -0.31917495, -0.11336192, 0.09606364, -0.2888993, -0.11989119, 0.00406108, -0.2596719, -0.09904499, -0.00005632, -0.43455142],
  [0.30404183, 0, 0, -0.35586679, -0.11348814, 0.0975756, -0.28964216, -0.11982051, 0.00579298, -0.25963464, -0.0990366, -0.00008873, -0.43444914],
  [0.33564167, 0, 0, -0.3888306, -0.11375353, 0.10092899, -0.29140389, -0.11979483, 0.00968969, -0.25964186, -0.09904699, -0.00002052, -0.43434024],
  [0.36705833, 0, 0, -0.42160332, -0.11416374, 0.10565892, -0.29415828, -0.1198386, 0.01539009, -0.25961536, -0.09905694, 0.00001853, -0.43423784],
  [0.40024167, 0, 0, -0.45621896, -0.11476545, 0.11169714, -0.29807839, -0.12001293, 0.0230553, -0.2594837, -0.09905757, 0.00001921, -0.43413609],
  [0.4345, 0, 0, -0.491956, -0.11557055, 0.11850277, -0.30303222, -0.12038515, 0.03218829, -0.25946522, -0.09905209, -0.00000624, -0.43402526],
] as const;

describe('mesurerAppuis sur les poses de marche', () => {
  const poses = (): PoseDuPied[] => CAPTURE_MARCHE_GAUCHE.map((v) => ({
    clip: 'Walk_Loop', pied: 'foot_l', t: v[0], racine: [v[1], v[2], v[3]], os: [v[4], v[5], v[6]],
    sommets: [[v[7], v[8], v[9]], [v[10], v[11], v[12]]],
  }));
  const mesurer = (images: readonly PoseDuPied[]) => mesurerAppuis(images, { Walk_Loop: 1.04315 });

  it.each([1, 2])('mesure la capture avec une image sur %s, sans contact ni dérive au-delà de 5 mm', (cadence) => {
    const r = mesurer(poses().filter((_, n) => n % cadence === 0));
    expect(r.ecarts).toEqual([]);
    const pied = r.mesures[0].pieds[0];
    expect(pied.intervalles).toBeGreaterThanOrEqual(4);
    expect(pied.duree).toBeGreaterThanOrEqual(0.2);
    expect(pied.contactMax).toBeLessThanOrEqual(SOL_TOLERANCE_M);
    expect(pied.glissementMax).toBeLessThanOrEqual(SOL_TOLERANCE_M);
  });

  it.each([0.001, 0.0025, 0.005, 0.01])('refuse la dérive injectée de %s m/image dans les sommets', (pente) => {
    const images = poses().map((p, n): PoseDuPied => ({ ...p, sommets: p.sommets.map((v) => [v[0] + pente * n, v[1], v[2]]) }));
    expect(mesurer(images).ecarts.map((e) => e.code)).toContain('glissement');
  });

  it('signale un pied sans surface', () => {
    const sansSurface = mesurer(poses().map((p) => ({ ...p, sommets: [] })));
    expect(sansSurface.ecarts.map((e) => e.code)).toEqual(['pied-sans-surface']);
    expect(sansSurface.mesures[0].pieds[0].intervalles).toBe(0);
  });
});

describe('appuis des clips marche', () => {
  const mesurer = async (marche: NonNullable<Parameters<typeof glbFabrique>[0]>['marche'] = {}, vitesseAuSol = 2, pas = 0.125, sl = 1) => {
    const base = glbFabrique({ marche, formes: formesAvecGabarit({ [FEMININ]: new Array<number>(18).fill(0) }) });
    const manifeste = { ...manifesteDe(base, ['racine', 'piedG', 'piedD']), appuis: { pieds: ['piedG', 'piedD'], plusBas: [{ position: [0, 0, 0], os: [{ nom: 'piedG', poids: 1 }], deltas: {} }], vitesseAuSol } };
    return evaluer({ base, manifeste, pas, facteurs: { sl } });
  };
  const ecarts = (f: Awaited<ReturnType<typeof evaluer>>) => f.ecarts.filter((e) => e.garde === 'appuis');

  it.each([0, 2])('mesure 2 m/s par pied et clip avec une translation de racine de %s m/s, sans la doubler', async (racine) => {
    const f = await mesurer({ racine });
    expect(ecarts(f)).toEqual([]);
    expect(f.mesures.clips[0].appuis?.vitesseAuSol).toBeCloseTo(2, 6);
    expect(f.mesures.clips[0].appuis?.pieds).toHaveLength(2);
    for (const p of f.mesures.clips[0].appuis?.pieds ?? []) {
      expect(p.vitesseAuSol).toBeCloseTo(2, 6);
      expect(p.contactMax).toBe(0);
      expect(p.glissementMax).toBeLessThan(1e-6);
      expect(p.intervalles).toBeGreaterThan(0);
    }
  });

  it.each([0.5, 1.5])('déclare au gabarit sl=%s la vitesse au sol multipliée par `sl`', async (sl) => {
    const f = await mesurer({}, 2, 0.125, sl);
    expect(ecarts(f)).toEqual([]);
    expect(f.mesures.clips[0].appuis?.vitesseDeclaree).toBeCloseTo(2 * sl, 9);
    expect(f.mesures.clips[0].appuis?.vitesseAuSol).toBeCloseTo(2 * sl, 6);
  });

  it('refuse une vitesse déclarée fausse et mesure le glissement dans le monde', async () => {
    const f = await mesurer({}, 1);
    expect(ecarts(f).map((e) => e.code)).toEqual(['vitesse-declaree', 'glissement', 'vitesse-declaree', 'glissement']);
    expect(f.mesures.clips[0].appuis?.pieds[0].glissementMax).toBeCloseTo(0.5, 6);
  });

  it('oriente la marche sur place et conserve la phase de vol hors de l’appui', async () => {
    const f = await mesurer({ sens: -1 });
    expect(ecarts(f)).toEqual([]);
    expect(f.mesures.clips[0].appuis?.direction[1]).toBeCloseTo(-1, 6);
    expect(f.mesures.clips[0].appuis?.vitesseAuSol).toBeCloseTo(2, 6);
  });

  it('mesure le contact par pied même si l’autre pied garde le corps au sol', async () => {
    const f = await mesurer({ decolle: 0.03 });
    expect(ecarts(f).map((e) => [e.code, e.detail.split(' : ')[0]])).toEqual([['contact', 'piedG']]);
    expect(f.mesures.clips[0].appuis?.pieds[0].contactMax).toBeCloseTo(0.03, 6);
  });

  it('ne laisse pas deux vitesses de pied se compenser dans la moyenne du clip', async () => {
    const f = await mesurer({ vitesseDroite: 0.5 });
    expect(ecarts(f).map((e) => e.code)).toContain('vitesse-declaree');
    expect(f.mesures.clips[0].appuis?.pieds[1].vitesseAuSol).toBeCloseTo(1, 6);
  });

  it('refuse un appui indétectable plutôt que de déclarer une mesure verte', async () => {
    expect(ecarts(await mesurer({ bloque: true })).map((e) => e.code)).toEqual(['appui-indetectable', 'appui-indetectable']);
  });

  it('cumule une dérive latérale inférieure à 5 mm par intervalle', async () => {
    const f = await mesurer({ lateral: 0.04 }, 2, 0.05);
    expect(ecarts(f).map((e) => e.code)).toContain('glissement');
  });

  it('mesure le seul clip du rôle `marche`, à sa vitesse déclarée, indépendamment de son nom', async () => {
    const base = glbFabrique({ marche: { nom: 'Allure_lente' }, autresMarches: [{ nom: 'Allure_rapide', vitesse: 2 }, { nom: 'Walk_Loop' }] });
    const manifeste = { ...manifesteDe(base, ['racine', 'piedG', 'piedD']), clips: { marche: 'Allure_rapide' }, appuis: { pieds: ['piedG', 'piedD'], plusBas: [{ position: [0, 0, 0], os: [{ nom: 'piedG', poids: 1 }], deltas: {} }], vitesseAuSol: 4 } };
    const f = await evaluer({ base, manifeste, pas: 0.125 });
    expect(ecarts(f)).toEqual([]);
    expect(f.mesures.clips.map((c) => [c.nom, c.appuis?.vitesseDeclaree, c.appuis?.vitesseAuSol])).toEqual([
      ['Allure_lente', undefined, undefined], ['Allure_rapide', 4, expect.closeTo(4, 6)], ['Walk_Loop', undefined, undefined],
    ]);
  });
});

describe('gardeSilhouettes', () => {
  it('conserve les formes hors silhouettes dans la pose mesurée et restaure toute influence à la sortie', () => {
    const { scene, mesh } = cylindre();
    const nom = nomDeCleDuGabarit('legs', 'moins');
    mesh.geometry.morphTargetsRelative = true;
    mesh.geometry.morphAttributes.position = [FEMININ, nom].map((nom, i) => {
      const forme = new Float32BufferAttribute(Array.from({ length: mesh.geometry.attributes.position.count }, () => [i ? 2 : 0, 0, 0]).flat(), 3);
      forme.name = nom;
      return forme;
    });
    mesh.updateMorphTargets();
    mesh.morphTargetInfluences?.splice(0, 2, 0.7, 0.5);
    const x = mesh.geometry.attributes.position.getX(0);
    for (const interrompre of [false, true]) {
      const mesurer = () => sousLesFormes(scene, [FEMININ], (poser) => {
        const repos = poser({}, [mesh]);
        expect(mesh.morphTargetInfluences).toEqual([0, 0.5]);
        expect(repos.positions.get(mesh)?.[0]).toBeCloseTo(x + 1, 6);
        expect(() => poser({ [FEMININ]: 1, [nom]: 0 }, [mesh])).toThrow(nom);
        expect(mesh.morphTargetInfluences).toEqual([0, 0.5]);
        poser({ [FEMININ]: 1 }, [mesh]);
        expect(mesh.morphTargetInfluences).toEqual([1, 0.5]);
        if (interrompre) throw new Error('mesure interrompue');
      }, poidsDesFormesDe(null, FACTEURS_NEUTRES));
      if (interrompre) expect(mesurer).toThrow('mesure interrompue');
      else mesurer();
      expect(mesh.morphTargetInfluences).toEqual([0.7, 0.5]);
    }
  });

  const evaluerAnneau = async (formes: Record<string, readonly number[]>, entree: Partial<Parameters<typeof evaluer>[0]> = {}) => {
    const base = glbFabrique({ anneau: formes, clips: { Repos: [0, 0] } });
    return evaluer({ base, manifeste: { ...manifesteDe(base, ['racine', 'pelvis']), silhouettes: Object.keys(formes) }, pas: 0.5, ...entree });
  };
  const ecarts = (f: Awaited<ReturnType<typeof evaluer>>) => f.ecarts.filter((e) => e.garde === 'silhouettes');

  it.each([undefined, { schema: 2 }])('mesure toutes les formes du GLB sans manifeste valide (%j)', async (manifeste) => {
    const formes = { ...JUSTES, [nomDeCleDuGabarit('legs', 'moins')]: homothetie(1.3) };
    const base = glbFabrique({ anneau: formes, clips: { Repos: [0, 0] } });
    const f = await evaluer({ base, manifeste, pas: 0.5 });
    expect(f.mesures.silhouettes.silhouettes.map((s) => [s.nom, s.poids])).toEqual(Object.keys(JUSTES).map((nom) => [nom, { [nom]: 1 }]));
    expect(f.mesures.silhouettes.carrure).toBeNull();
  });

  it('VERT : silhouette homothétique, carrure exacte ; épaisseur, extrêmes et linéarité mesurés', async () => {
    const f = await evaluerAnneau(JUSTES);
    expect(f.ecarts.filter((e) => e.garde === 'manifeste')).toEqual([]);
    expect(ecarts(f)).toEqual([]);
    const m = f.mesures.silhouettes;
    expect(m?.anneaux).toBe(1);
    expect(m?.silhouettes.map((s) => [s.nom, s.centrePire?.os])).toEqual([['feminin', 'pelvis'], ['st=0.8', 'pelvis'], ['st=1.2', 'pelvis']]);
    expect(m?.carrure?.os).toBe('pelvis');
    expect(m?.carrure?.rayonDeRepos).toBeCloseTo(0.1, 6);
    expect(m?.carrure?.points.map((p) => p.st)).toEqual([0.8, 0.9, 1, 1.1, 1.2]);
    for (const p of m?.carrure?.points ?? []) expect(p.rapport).toBeCloseTo(p.st, 6);
    expect(m?.carrure?.ecartAuSegment).toBeLessThan(1e-6);
  });

  /** Une clé qui décale le centre de l'anneau d'un demi-rayon. */
  const DECALE = formeDeLAnneau(() => [0.05, 0, 0]);

  it('ROUGE : une clé non portée qui décale l’anneau', async () => {
    const decale = await evaluerAnneau({ ...JUSTES, feminin: DECALE });
    expect(ecarts(decale).map((e) => [e.code, e.valeur, e.detail])).toEqual([
      ['centre-deplace', expect.closeTo(0.5, 5), 'feminin : centre de l’anneau de pelvis déplacé, en fraction de son rayon de repos ; 1/1 anneau(x) au-delà'],
    ]);
  });

  /** L'anneau évalué sous `osDesSilhouettes`, `pelvis` déplacé de `[0,05, 0, 0]` sous chaque silhouette de `portees`. */
  const evaluerPorte = async (formes: Record<string, readonly number[]>, portees: readonly string[]) => {
    const base = glbFabrique({ anneau: formes, clips: { Repos: [0, 0] } });
    const m = manifesteDe(base, ['racine', 'pelvis']);
    const osDesSilhouettes = tableTotale(portees, () => ({ pelvis: [0.05, 0, 0] as const }));
    const f = await evaluer({ base, manifeste: { ...m, silhouettes: Object.keys(formes), gabarit: { ...m.gabarit, osDesSilhouettes } }, pas: 0.5 });
    expect(f.ecarts.filter((e) => e.garde === 'manifeste')).toEqual([]);
    return f;
  };

  it('VERT : une clé portée qui décale l’anneau ne contrôle aucun centre', async () => {
    const f = await evaluerPorte({ ...JUSTES, feminin: DECALE }, [FEMININ]);
    expect(ecarts(f)).toEqual([]);
    expect(f.mesures.silhouettes.silhouettes.find((s) => s.nom === FEMININ)?.centrePire).toBeNull();
  });

  it('une silhouette portée et une non portée dans la même base suivent chacune sa règle', async () => {
    const carrureDecalee = formeDeLAnneau((x, _y, z) => [(TABLE.st.max - 1) * x + 0.05, 0, (TABLE.st.max - 1) * z]);
    const f = await evaluerPorte({ ...JUSTES, feminin: DECALE, [CARRURE_PLUS]: carrureDecalee }, [CARRURE_PLUS]);
    expect(ecarts(f).map((e) => [e.code, e.valeur, e.detail.split(' : ')[0]])).toEqual([['centre-deplace', expect.closeTo(0.5, 5), FEMININ]]);
    expect(f.mesures.silhouettes.silhouettes.map((s) => [s.nom, s.centrePire?.os ?? null])).toEqual([['feminin', 'pelvis'], ['st=0.8', 'pelvis'], ['st=1.2', null]]);
  });

  it('ROUGE : une clé nulle, portée ou non', async () => {
    const formes = { ...JUSTES, feminin: formeDeLAnneau(() => [0, 0, 0]) };
    for (const f of [await evaluerAnneau(formes), await evaluerPorte(formes, [FEMININ])]) expect(ecarts(f).map((e) => e.code)).toEqual(['silhouette-inerte']);
  });

  it('ROUGE : une carrure qui n’atteint pas `st`', async () => {
    const courte = await evaluerAnneau({ ...JUSTES, [CARRURE_PLUS]: homothetie(1.1) });
    expect(ecarts(courte).map((e) => [e.code, e.valeur])).toEqual([['epaisseur-hors-st', expect.closeTo(0.1 / 1.2, 5)]]);
    expect(courte.mesures.silhouettes.carrure?.ecartAuSegment).toBeCloseTo(0.05, 5);
  });

  it('ROUGE : un corps sans anneau articulaire ne se déclare pas mesuré', async () => {
    const base = glbFabrique({ clips: { Repos: [0, 0] } });
    const f = await evaluer({ base, manifeste: manifesteDe(base), pas: 0.5 });
    expect(ecarts(f).map((e) => e.code)).toContain('anneau-indetectable');
  });

  /** Une bande cylindrique de rayon 0,1 m couchée sur X : trois cercles de huit sommets, sans couture dupliquée, en
   *  x = 0,4, 0,5 et 0,6 m, mi-`racine` mi-`haut` ; `racine` tourné pour que l'axe Y de `haut` (en x = 0,5 m) suive X.
   *  Par shape key, l'homothétie radiale de rapport k autour de X. */
  function bandeCouchee(formes: Record<string, number>) {
    const geometrie = new BufferGeometry();
    geometrie.setAttribute('position', new Float32BufferAttribute([0.4, 0.5, 0.6].flatMap((x) =>
      Array.from({ length: 8 }, (_, k) => [x, 0.1 * Math.cos(k * Math.PI / 4), 0.1 * Math.sin(k * Math.PI / 4)]).flat()), 3));
    const p = geometrie.attributes.position;
    geometrie.setAttribute('skinIndex', new Uint16BufferAttribute(Array.from({ length: p.count }, () => [0, 1, 0, 0]).flat(), 4));
    geometrie.setAttribute('skinWeight', new Float32BufferAttribute(Array.from({ length: p.count }, () => [0.5, 0.5, 0, 0]).flat(), 4));
    geometrie.morphAttributes.position = Object.entries(formes).map(([nom, k]) => Object.assign(
      new Float32BufferAttribute(Array.from({ length: p.count }, (_, i) => [0, (k - 1) * p.getY(i), (k - 1) * p.getZ(i)]).flat(), 3), { name: nom }));
    geometrie.morphTargetsRelative = true;
    const racine = Object.assign(new Bone(), { name: 'racine' });
    racine.rotation.z = -Math.PI / 2;
    const haut = Object.assign(new Bone(), { name: 'haut' });
    haut.position.y = 0.5;
    racine.add(haut);
    const mesh = Object.assign(new SkinnedMesh(geometrie, new MeshBasicMaterial()), { name: 'Corps' });
    mesh.updateMorphTargets();
    const scene = new Group();
    scene.add(mesh);
    mesh.add(racine);
    scene.updateMatrixWorld(true);
    mesh.bind(new Skeleton([racine, haut]));
    return mesurerSilhouettes({ scene, corps: [mesh], silhouettes: Object.keys(formes), st: ST_DE_LA_BASE, poidsDesFormes: poidsDesFormesDe(null, FACTEURS_NEUTRES) });
  }
  const ST_DE_LA_BASE = { min: 0.72, max: 1.7 };

  it('le rayon d’un anneau d’étendue axiale non nulle se mesure perpendiculairement à son os : homothétie radiale k, rapport k', () => {
    const { mesures, ecarts: e } = bandeCouchee({ [CARRURE_MOINS]: ST_DE_LA_BASE.min, [CARRURE_PLUS]: ST_DE_LA_BASE.max });
    expect(e).toEqual([]);
    expect(mesures.carrure?.os).toBe('haut');
    expect(mesures.carrure?.rayonDeRepos).toBeCloseTo(0.1, 6);
    expect(mesures.carrure?.points.map((q) => q.st)).toEqual([0.72, 0.86, 1, 1.35, 1.7]);
    for (const q of mesures.carrure?.points ?? []) expect(q.rapport).toBeCloseTo(q.st, 6);
  });

  /** Deux anneaux sur une chaîne `racine` → `haut` → `bout` : un cercle de rayon 0,1 m en x = 0,5 m, mi-`racine`
   *  mi-`haut`, puis un cercle de rayon 0,15 m en x = 0,8 m, 0,6 `haut` et 0,4 `bout`. `racine` tourné sur Z, `haut`
   *  sur X : les matrices monde des os ne sont pas symétriques. */
  function deuxAnneaux() {
    const cercle = (x: number, r: number) => Array.from({ length: 8 }, (_, k) => [x, r * Math.cos(k * Math.PI / 4), r * Math.sin(k * Math.PI / 4)]).flat();
    const geometrie = new BufferGeometry();
    geometrie.setAttribute('position', new Float32BufferAttribute([...cercle(0.5, 0.1), ...cercle(0.8, 0.15)], 3));
    geometrie.setAttribute('skinIndex', new Uint16BufferAttribute([...Array(8).fill([0, 1, 0, 0]), ...Array(8).fill([2, 1, 0, 0])].flat(), 4));
    geometrie.setAttribute('skinWeight', new Float32BufferAttribute([...Array(8).fill([0.5, 0.5, 0, 0]), ...Array(8).fill([0.4, 0.6, 0, 0])].flat(), 4));
    const [racine, haut, bout] = ['racine', 'haut', 'bout'].map((name) => Object.assign(new Bone(), { name }));
    racine.rotation.z = -Math.PI / 2;
    haut.position.y = 0.5;
    haut.rotation.x = 0.4;
    bout.position.y = 0.3;
    racine.add(haut);
    haut.add(bout);
    const mesh = Object.assign(new SkinnedMesh(geometrie, new MeshBasicMaterial()), { name: 'Corps' });
    const scene = new Group();
    scene.add(mesh);
    mesh.add(racine);
    scene.updateMatrixWorld(true);
    mesh.bind(new Skeleton([racine, haut, bout]));
    return { scene, mesh };
  }

  it('anneaux.mjs rend, sur le vidage d’un corps (matrices par colonnes, influences), les anneaux, sections de repos et anneau le plus épais de la garde', () => {
    const { scene, mesh } = deuxAnneaux();
    const repos = poseDeRepos(scene, [mesh]);
    const vidage = {
      os: mesh.skeleton.bones.map((b) => ({ nom: b.name, parent: b.parent instanceof Bone ? b.parent.name : null, matrice: b.matrixWorld.toArray() })),
      corps: [{
        nom: mesh.name, positions: Array.from(repos.positions.get(mesh) ?? []),
        indices: Array.from(mesh.geometry.attributes.skinIndex.array), poids: Array.from(mesh.geometry.attributes.skinWeight.array),
      }],
    };
    const r = spawnSync(process.execPath, ['scripts/personnage-3d/base/anneaux.mjs'], { input: JSON.stringify(vidage), encoding: 'utf8', timeout: 60000 });
    expect(r.stderr).toBe('');
    expect(r.status).toBe(0);
    const anneaux = anneauxArticulaires([mesh]);
    const sections = sectionsDeRepos(anneaux, repos);
    expect(anneaux.map((a) => a.os)).toEqual(['haut', 'bout']);
    expect(anneauLePlusEpais(sections)).toBe(1);
    expect(JSON.parse(r.stdout)).toEqual({ anneaux: anneaux.map((a, i) => ({ ...a, sommets: a.sommets.map(({ mesh: m, indice }) => ({ mesh: m.name, indice })), ...sections[i] })), lePlusEpais: anneauLePlusEpais(sections) });
  });

  it('l’épaisseur suit st en écart relatif : 1,5 % de 1,7 passe, 2,5 % non', () => {
    const passe = bandeCouchee({ [CARRURE_MOINS]: ST_DE_LA_BASE.min, [CARRURE_PLUS]: ST_DE_LA_BASE.max * 1.015 });
    expect(passe.ecarts).toEqual([]);
    expect(passe.mesures.carrure?.ecartASt).toBeCloseTo(0.015, 6);
    const hors = bandeCouchee({ [CARRURE_MOINS]: ST_DE_LA_BASE.min, [CARRURE_PLUS]: ST_DE_LA_BASE.max * 1.025 });
    expect(hors.ecarts.map((x) => [x.code, x.valeur, x.seuil])).toEqual([['epaisseur-hors-st', expect.closeTo(0.025, 6), TOLERANCE_EPAISSEUR]]);
  });

  it('restaure les silhouettes demandées avant l’échantillonnage des clips', async () => {
    const formes = { ...JUSTES, feminin: formeDeLAnneau((x, _y, z) => [0.1 * x, 0, 0.1 * z], [0, -0.05, 0]) };
    const plusBasDuRepos = async (entree: Partial<Parameters<typeof evaluer>[0]>) => (await evaluerAnneau(formes, entree)).mesures.clips[0].plusBas.min;
    expect(await plusBasDuRepos({})).toBeCloseTo(0, 6);
    expect(await plusBasDuRepos({ silhouettes: { feminin: 1 } })).toBeCloseTo(-0.05, 6);
  });
});

/** Un élément dont le nœud `lame`, mesh rigide de `primitives` primitives, pend à l'articulation `racine` de son skin. */
function glbRigide(primitives: number): Uint8Array {
  const bin = new Uint8Array(Float32Array.from([0, 0, 0, 1, 0, 0, 0, 1, 0]).buffer);
  return ecrireGlb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }],
    nodes: [{ name: 'racine', children: [1] }, { name: 'lame', mesh: 0, translation: [0, 0.1, 0] }], skins: [{ joints: [0] }],
    meshes: [{ primitives: Array.from({ length: primitives }, () => ({ attributes: { POSITION: 0 }, material: 0 })) }], materials: [{ name: 'metal' }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [0, 0, 0], max: [1, 1, 0] }],
    bufferViews: [{ buffer: 0, byteLength: bin.byteLength }], buffers: [{ byteLength: bin.byteLength }],
  }, bin);
}

describe('monter', () => {
  it.each([1, 2])('un rigide à %i primitive(s) passe, nœud entier, sous l’os de la base de même nom, à sa position locale', async (primitives) => {
    const base = await chargerScene(glbFabrique());
    monter(base, await chargerScene(glbRigide(primitives)));
    const os = base.scene.getObjectByName('racine');
    const lame = base.scene.getObjectByName('lame');
    expect(lame?.parent === os && os !== undefined).toBe(true);
    expect(lame?.position.toArray()).toEqual([0, 0.1, 0]);
    expect(os?.getObjectsByProperty('isMesh', true).length).toBe(primitives);
  });
});

describe('pistes de chaîne (#3102)', () => {
  const brin = () => {
    const racine = new Bone();
    racine.name = 'pelvis';
    const os = new Bone();
    os.name = 'jupe_01';
    os.position.set(0, -0.2, 0);
    racine.add(os);
    const scene = new Group();
    scene.add(racine);
    scene.updateMatrixWorld(true);
    return scene;
  };
  const QUART_DE_TOUR_X = [0, 0, 0, 1, Math.SQRT1_2, 0, 0, Math.SQRT1_2];
  const JUPE = { jupe: ['jupe_01'] };

  it('rejoue la piste LINEAR d’un os de chaîne et mesure sa rotation locale la plus forte depuis son repos', () => {
    const scene = brin();
    const clip = new AnimationClip('Walk_Loop', 1, [new QuaternionKeyframeTrack('jupe_01.quaternion', [0, 1], QUART_DE_TOUR_X)]);
    const { ecarts, clipsPistes } = gardePistesDeChaine(scene, [clip], JUPE);
    expect(ecarts).toEqual([]);
    const suivi = suivreLesChaines(scene, JUPE, poseDeRepos(scene, []));
    for (const e of echantillonner(scene, [], [clip], 0.5)) suivi.echantillon(e);
    const [mesure] = suivi.mesures(clipsPistes);
    expect(mesure).toMatchObject({ chaine: 'jupe', os: 1, clipsPistes: 1, rotationMax: { os: 'jupe_01', clip: 'Walk_Loop', t: 1 } });
    expect(mesure.rotationMax?.degres).toBeCloseTo(90, 3);
  });

  it('refuse un clip sans piste de rotation pour un os de chaîne, et une piste de rotation non LINEAR', () => {
    const scene = brin();
    const sans = new AnimationClip('Idle_Loop', 1, [new VectorKeyframeTrack('jupe_01.position', [0, 1], [0, -0.2, 0, 0, -0.3, 0])]);
    const marche = new QuaternionKeyframeTrack('jupe_01.quaternion', [0, 1], QUART_DE_TOUR_X);
    marche.setInterpolation(InterpolateDiscrete);
    const { ecarts, clipsPistes } = gardePistesDeChaine(scene, [sans, new AnimationClip('Walk_Loop', 1, [marche])], JUPE);
    expect(ecarts.map(({ code, clip, detail }) => [code, clip, detail])).toEqual([
      ['piste-de-chaine-absente', 'Idle_Loop', 'jupe : sans piste de rotation : jupe_01'],
      ['piste-de-chaine-non-lineaire', 'Walk_Loop', 'jupe : piste de rotation non LINEAR : jupe_01'],
    ]);
    expect(clipsPistes).toEqual({ jupe: 0 });
  });

  it('l’évaluateur juge les chaînes du manifeste : un clip de la base sans leurs pistes est un écart, chaque chaîne mesurée', async () => {
    const base = glbFabrique({ pelvis: true, clips: { Repos: [0, 0] } });
    const fiche = await evaluer({ base, manifeste: manifesteDe(base, ['racine', 'pelvis']), pas: 1 });
    expect(fiche.ecarts.filter((e) => e.garde === 'chaines').map(({ code, clip }) => [code, clip])).toEqual([['piste-de-chaine-absente', 'Repos']]);
    expect(fiche.mesures.chaines).toMatchObject([{ chaine: 'jambe', os: 1, clipsPistes: 0, rotationMax: { os: 'racine', degres: 0 } }]);
  });
});

describe('amplitude articulaire (#2992)', () => {
  /** Un GLB dont le clip `Flexion` tourne `pelvis` de `degres` autour de x. */
  const flechi = (degres: number) => glbFabrique({ pelvis: true, rotations: { Flexion: [Math.sin((degres * Math.PI) / 360), 0, 0, Math.cos((degres * Math.PI) / 360)] } });
  const base = flechi(90);
  const bornesArticulaires = { ...osLibres(['racine']), pelvis: { x: [-10, 45], y: [0, 0], z: [0, 0] } };
  const amplitudes = async (glb: Uint8Array) => (await evaluer({ base: glb, manifeste: { ...manifesteDe(glb, ['racine', 'pelvis']), bornesArticulaires }, pas: 0.25 })).ecarts.filter((e) => e.garde === 'amplitude');

  it('ROUGE : un clip tourne un os au-delà de sa borne, le pire dépassement de l’axe est rapporté', async () => {
    const ecarts = await amplitudes(base);
    expect(ecarts.map((e) => [e.garde, e.code, e.clip, e.t, e.seuil])).toEqual([['amplitude', 'amplitude-hors-bornes', 'Flexion', 1, 45]]);
    expect(ecarts[0].valeur).toBeCloseTo(90, 4);
  });

  it('VERT : le même clip corrigé, sa rotation dans les bornes', async () => {
    expect(await amplitudes(flechi(40))).toEqual([]);
  });

  it('ROUGE : sous la borne basse, en sens inverse', async () => {
    expect((await amplitudes(flechi(-30))).map((e) => [e.seuil, Math.round(e.valeur as number)])).toEqual([[-10, -30]]);
  });

  it('un os déclaré libre ne se juge pas', async () => {
    expect((await evaluer({ base, manifeste: manifesteDe(base, ['racine', 'pelvis']), pas: 0.25 })).ecarts.filter((e) => e.garde === 'amplitude')).toEqual([]);
  });

  it.each([
    ['un os non déclaré', { fantome: { x: [0, 0], y: [0, 0], z: [0, 0] } }, [['os-inconnu', 'bornesArticulaires.fantome']]],
    ['des bornes qui excluent le repos', { pelvis: { x: [10, 20], y: [0, 0], z: [0, 0] } }, [['forme', 'bornesArticulaires.pelvis.x']]],
    ['un axe absent', { pelvis: { x: [0, 0], y: [0, 0] } }, [['forme', 'bornesArticulaires.pelvis.z']]],
    ['un axe inconnu', { pelvis: { x: [0, 0], y: [0, 0], z: [0, 0], w: [0, 0] } }, [['forme', 'bornesArticulaires.pelvis.w']]],
    ['une borne au-delà de 180°', { pelvis: { x: [-190, 0], y: [0, 0], z: [0, 0] } }, [['forme', 'bornesArticulaires.pelvis.x']]],
    ['un os déclaré sans bornes', { pelvis: undefined }, [['forme', 'bornesArticulaires.pelvis']]],
  ])('refuse %s', (_nom, bornes, attendus) => {
    const bornesArticulaires = JSON.parse(JSON.stringify({ ...osLibres(['racine', 'pelvis']), ...bornes }));
    const v = validerManifesteDeBase({ ...manifesteDe(base, ['racine', 'pelvis']), bornesArticulaires }, base);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.ecarts.map(({ code, ou }) => [code, ou])).toEqual(attendus);
  });

  it('refuse un manifeste sans bornes articulaires', () => {
    const { bornesArticulaires: _bornes, ...sans } = manifesteDe(base, ['racine', 'pelvis']);
    const v = validerManifesteDeBase(sans, base);
    expect(v.ok).toBe(false);
    if (!v.ok) expect(v.ecarts.map(({ code, ou }) => [code, ou])).toEqual([['forme', 'bornesArticulaires']]);
  });
});
