// @vitest-environment jsdom
/** L'arrivée d'un visiteur en ville et ses premiers pas, joués par la visite que montent la carte et la planche
 *  (`ouvrirLaScene`) : seuls WebGL, la toile, les images et les fichiers servis sont doublés. #7142 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ouvrirLaScene, type Visite } from '../../../hotes/pions/immersion';
import { glb, habitantArticule, poserLaPageDeLImmersion } from '../../../hotes/pions/immersion.testkit';
import { preparerVilleDuCommun } from '../../../src/hote/partieDuCommun';
import { carreDeLaDistanceAuSegment, dansLeContour, decorsDuBati, type EmploiEnArmes, preparerEmpreinteDuBati } from '../../../src/noyau';
import { releverLeBati } from '../../../src/noyau/monde/bati/atelierDuMonde';
import { ecrireLeReleve, ecrireLeReleveServi } from '../../../src/noyau/monde/bati/releve';
import adresses from '../adresses.json';
import { visites } from '../visites';

const DEPOT = resolve(import.meta.dirname, '../../..');
const lire = (chemin: string) => readFileSync(resolve(DEPOT, chemin), 'utf8');
let vie: AbortController;
let instant = 0;

const HABITANT = habitantArticule();

/** Une barque de trois sommets et de 4 m, proue vers +Z, et le listage qui la sert au passeur. */
const LISTAGE = JSON.stringify({ manifestes: { barque: { categorie: 'vehicule', cle: { definition: 'barque-fluviale' }, liaison: { mode: 'rigide' }, glb: { sha256: '0' }, surfaces: [] } } });
function barque(): Uint8Array<ArrayBuffer> {
  const points = new Uint8Array(new Float32Array([-0.6, 0, -2, 0.6, 0, -2, 0, 0.5, 2]).buffer);
  return glb({
    asset: { version: '2.0' }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0 }], meshes: [{ primitives: [{ attributes: { POSITION: 0, NORMAL: 0 } }] }],
    accessors: [{ bufferView: 0, componentType: 5126, count: 3, type: 'VEC3', min: [-0.6, 0, -2], max: [0.6, 0.5, 2] }],
    bufferViews: [{ buffer: 0, byteLength: points.length }], buffers: [{ byteLength: points.length }],
  }, points);
}

const page = poserLaPageDeLImmersion();
beforeEach(() => { vie = new AbortController(); });
afterEach(() => vie.abort());

/** Ouvre la visite de la ville dont `fichiers` sont servis, tout autre fichier absent. */
async function visiter(fichiers: Parameters<typeof page.servir>[0], scenario: string, vue: string, adresse?: string, partie: Pick<Visite, 'auPoste' | 'ecarts'> = {}) {
  page.servir(fichiers);
  const racine = document.createElement('main');
  document.body.append(racine);
  for (const cote of ['clientWidth', 'clientHeight']) vi.spyOn(Element.prototype, cote as 'clientWidth', 'get').mockReturnValue(600);
  const { immersion } = await ouvrirLaScene(racine, { scenario, ville: 'ville', vue, adresse, ...partie }, 'aucune', false, vie.signal, false);
  // L'horloge n'avance que d'une image à l'autre : ce qu'une image fait ne dépend pas de la machine.
  vi.spyOn(performance, 'now').mockImplementation(() => instant);
  const passer = (images: number) => { for (let i = 0; i < images; i++) page.image(instant += 100); };
  const { position } = immersion.camera;
  return {
    immersion, position, passer,
    /** Une image à l'instant courant : ce qui se charge se pose sans que l'horloge de la ville avance. */
    attendre: () => page.image(instant),
    /** Met l'horloge de la ville à cette minute du jour. */
    aLaMinute(minute: number) {
      const curseur = racine.querySelector<HTMLInputElement>('[aria-label="Minute du jour"]')!;
      curseur.value = String(minute);
      curseur.dispatchEvent(new Event('input'));
    },
    /** S'y rend par le guide. */
    rejoindre(id: string) {
      for (const geste of ['[data-guide]', `[data-choisir="adresse/${id}"]`, '[data-aller]']) racine.querySelector<HTMLElement>(geste)!.click();
    },
    /** Vrai si l'une des quatre directions fait avancer de plus de 0,3 m. */
    marcher() {
      return ['KeyW', 'KeyS', 'KeyA', 'KeyD'].some((code) => {
        const { x, z } = position;
        document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
        passer(4);
        document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
        return Math.hypot(position.x - x, position.z - z) > 0.3;
      });
    },
  };
}

describe('Val des Aulnes, une ville à relevé et sans rivière', () => {
  // L'origine du relevé est (-40, 120) ; l'auberge couvre x de -19 à -5 et z de 126 à 140.
  const PLACE = { x: -12, z: 154, lacet: 0, tangage: 0 };
  const lieux = [
    { id: 'place', nom: 'Place', arrivee: PLACE },
    { id: 'auberge', nom: 'Auberge', vue: 'salle', arrivee: { ...PLACE, z: 136 } },
  ];
  const fichiers = {
    'ville/ville.json': lire('src/scenes/villes/val-des-aulnes.json'),
    'ville/adresses.json': JSON.stringify(lieux),
    'ville/panoramas.json': '[{"id":"haut","nom":"Haut"}]',
    'ville/releve/climat.json': '{"jour":68,"minute":600,"cycleSecondes":360,"temps":"sec"}',
    'ville/releve/vehicules.json': '[]',
    'ville/releve/habitants.json': '[]',
    'vues/val-des-aulnes.json': JSON.stringify([
      { nom: 'place', regard: 'immersion', case: { x: 14, y: 17 }, lacet: 0, tangage: 0 },
      { nom: 'salle', regard: 'immersion', case: { x: 14, y: 8 }, lacet: 0, tangage: 0, champDeg: 50 },
    ]),
  };
  const val = (autres: Parameters<typeof page.servir>[0] = {}, adresse?: string, partie?: Pick<Visite, 'auPoste' | 'ecarts'>) => visiter({ ...fichiers, ...autres }, 'val-des-aulnes', 'place', adresse, partie);
  /** L'habitant qui se tient à cette place, d'un bout à l'autre de la matinée. */
  const aSaPlace = (place: object, armes?: EmploiEnArmes) => ({
    'ville/releve/places.json': JSON.stringify([{ id: 'sienne', ...place }]),
    'ville/releve/habitants.json': JSON.stringify([{ id: 'odo', nom: 'Odo', metier: 'Charron', vie: 'charron', quartier: 'val', modele: 'homme', repliques: ['…'], emploi: { ou: [{ place: 'sienne' }], armes } }]),
    'ville/releve/habitants/index.json': '{"modeles":[{"id":"homme","fichier":"homme.glb","hauteur":1.8,"distanceParCycle":1}]}',
    'ville/releve/habitants/homme.glb': HABITANT,
  });

  it.each([
    ['sans eau au relevé', undefined],
    ['à l’eau servie sans fleuve', { plan: { centre: [0, -2.5, 0], dimensions: [100, 100] } }],
  ])('%s, elle s’ouvre, sans miroir d’eau, et le visiteur y marche', async (_, eau) => {
    const v = await val(eau && { 'ville/releve/eau.json': JSON.stringify(eau) });
    expect(v.immersion.scene.getObjectByName('Eau')).toBeUndefined();
    expect(v.marcher()).toBe(true);
  });

  it('une adresse à vue précise posée dans le bâti arrive dehors, sous le champ de sa vue', async () => {
    const v = await val();
    v.rejoindre('auberge');
    expect(v.position.z + 120, 'au sud du mur de l’auberge').toBeGreaterThan(140);
    expect(v.immersion.camera.fov).toBe(50);
    expect(v.marcher()).toBe(true);
  });

  // La porte de l’auberge est en z = 140, au milieu de sa façade sud.
  it.each([
    ['depuis la cour, une porte s’ouvre et laisse entrer', 142, 'E · Fermer la porte', true],
    ['sur la course de son battant, elle se refuse et le dit', 138, 'Porte refusée : quelqu’un se tient sur la course du battant.', false],
  ])('%s', async (_, z, dit, entre) => {
    const v = await val();
    v.immersion.poser({ nom: 'porte', regard: 'immersion', case: { x: 14, y: (z - 120) / 2 }, lacet: z > 140 ? 0 : 180, tangage: 0 } as never);
    const presser = (code: string, images: number) => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { code, bubbles: true }));
      v.passer(images);
      document.body.dispatchEvent(new KeyboardEvent('keyup', { code, bubbles: true }));
    };
    const aide = () => [...document.querySelectorAll('button')].find((b) => !b.hidden && /porte/i.test(b.textContent!))?.textContent;
    v.passer(1);
    presser('KeyE', 10);
    expect(aide()).toBe(dit);
    presser('KeyW', 20);
    expect((v.position.z + 120 < 140) !== (z < 140)).toBe(entre);
  });

  const ecart = (v: Awaited<ReturnType<typeof val>>) => {
    const { x, z } = v.immersion.scene.getObjectByName('habitant')!.position;
    return Math.hypot(v.position.x - x, v.position.z - z);
  };
  const installer = async (v: Awaited<ReturnType<typeof val>>) => {
    await vi.waitFor(() => { v.passer(1); expect(v.immersion.scene.getObjectByName('habitant')).toBeDefined(); });
    v.passer(1);
  };

  it('signale une posture étrangère au catalogue à la lecture du relevé', async () => {
    const donnees = aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0 });
    const [fiche] = JSON.parse(donnees['ville/releve/habitants.json']);
    await val({ ...donnees, 'ville/releve/habitants.json': JSON.stringify([{ ...fiche, posture: 'inconnue' }]) });
    await vi.waitFor(() => expect(console.warn).toHaveBeenCalledWith('Habitants indisponibles.', new Error('Posture invalide pour odo')));
  });

  /** Frida et Odo à leur étal ; entre eux un garde, qu'un tour mène de son guet à la porte à 610, trois mètres plus loin, et qui en revient à 613. */
  async function tourDuGarde(assis: boolean) {
    const poste = { x: PLACE.x, z: PLACE.z, lacet: -90 }, donnees = aSaPlace({ ...poste, x: poste.x + 2 });
    const [fiche] = JSON.parse(donnees['ville/releve/habitants.json']), places = [
      ...JSON.parse(donnees['ville/releve/places.json']), { id: 'porte', ...poste, x: poste.x - 3 }, { id: 'guet', ...poste, ...(assis && { solM: 4.4, assise: { sur: 'siege', hautM: 0.55 } }) }, { id: 'etal', ...poste, x: poste.x + 3.5 },
    ];
    const ailleurs = (id: string, place: string) => ({ ...fiche, id, emploi: { ou: [{ place }] } });
    const v = await val({
      ...donnees, 'ville/releve/places.json': JSON.stringify(places),
      'ville/releve/habitants.json': JSON.stringify([fiche, { ...ailleurs('garde', 'guet'), posture: 'attentive', evenements: [{ id: 'tour', tournee: [{ place: 'porte' }] }] }, ailleurs('frida', 'etal')]),
      'ville/releve/evenements.json': JSON.stringify([{ id: 'tour', nom: 'Le tour', adresse: 'place', debut: 610, fin: 613 }]),
    }, 'auberge');
    const corps = () => v.immersion.scene.getObjectsByProperty('name', 'habitant');
    v.aLaMinute(609);
    await vi.waitFor(() => { v.attendre(); expect(corps()).toHaveLength(3); });
    v.passer(4);
    const [attentif, detendu, detendue] = corps().sort((a, b) => a.position.x - b.position.x);
    return { v, attentif, detendu, detendue };
  }

  it('posture debout, bras animés au repos et retour de marche sans changer les appuis', async () => {
    const { v, attentif, detendu, detendue } = await tourDuGarde(false);
    const ecarts = [detendu, detendue].map((personne) =>
      personne.getObjectByName('elbow_L')!.rotation.x - personne.getObjectByName('elbow_R')!.rotation.x);
    expect(ecarts[0] * ecarts[1], 'les deux habitants détendus fléchissent des bras opposés').toBeLessThan(0);
    const bras = attentif.getObjectByName('elbow_L')!, coude = detendu.getObjectByName('elbow_L')!;
    const pied = detendu.getObjectByName('ankle_L')!;
    const autreBras = attentif.getObjectByName('elbow_R')!;
    const flexion = bras.rotation.x, autreFlexion = autreBras.rotation.x;
    const depart = attentif.position.x, initiale = coude.quaternion.clone(), appui = pied.quaternion.toArray();
    expect(bras.rotation.x).toBeLessThan(coude.rotation.x - 0.5);
    v.aLaMinute(610);
    v.passer(18);
    expect(attentif.position.x).toBeLessThan(depart - 0.3);
    expect(bras.rotation.x).toBeGreaterThan(0.7);
    expect(coude.quaternion.angleTo(initiale)).toBeGreaterThan(0.001);
    expect(pied.quaternion.toArray()).toEqual(appui);
    v.passer(22);
    expect(attentif.position.x).toBeCloseTo(depart - 3);
    expect(bras.rotation.x).toBeLessThan(coude.rotation.x - 0.5);
    const decalage = Math.hypot(bras.rotation.x - flexion, autreBras.rotation.x - autreFlexion);
    expect(decalage, 'cadence propre après les quatre secondes du cycle source').toBeGreaterThan(0.001);
    expect(decalage, 'la marche ne remet pas la phase à zéro').toBeLessThan(0.025);
    expect(attentif.getObjectByName('ankle_L')!.quaternion.toArray()).toEqual(appui);
  });

  it('posture attentive après avoir quitté le siège, puis assise retrouvée au retour', async () => {
    const { v, attentif } = await tourDuGarde(true);
    const hanche = attentif.getObjectByName('thigh_L')!, coude = attentif.getObjectByName('elbow_L')!;
    const depart = attentif.position.clone();
    expect(hanche.rotation.x).toBeLessThan(-1);
    expect(depart.y).toBeGreaterThan(4);
    v.aLaMinute(610);
    v.passer(16);
    expect(attentif.position.x).toBeLessThan(depart.x - 0.3);
    expect(attentif.position.y).toBeLessThan(1);
    expect(hanche.rotation.x).toBeCloseTo(0);
    expect(coude.rotation.x).toBeGreaterThan(0.7);
    v.passer(24);
    expect(attentif.position.x).toBeCloseTo(depart.x - 3);
    expect(attentif.position.y).toBeLessThan(1);
    expect(coude.rotation.x).toBeLessThan(-0.5);
    v.aLaMinute(613);
    v.passer(30);
    v.aLaMinute(614);
    v.passer(30);
    expect(attentif.position.distanceTo(depart)).toBeLessThan(0.001);
    expect(hanche.rotation.x).toBeLessThan(-1);
  });

  it('l’arrivée s’écarte de l’habitant déjà en place', async () => {
    const v = await val(aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0 }), 'auberge');
    await installer(v);
    v.rejoindre('place');
    expect(ecart(v)).toBeGreaterThan(1.4);
    expect(v.marcher()).toBe(true);
  });

  it('l’habitant posté à l’étage se tient sur son plancher, au-dessus de la rue', async () => {
    const v = await val(aSaPlace({ x: -16, z: 137.5, lacet: 0, solM: 3.4 }), 'place');
    await installer(v);
    expect(v.immersion.scene.getObjectByName('habitant')!.position.y).toBeCloseTo(3.4, 1);
  });

  it('l’ouvrier posté sur un échafaudage se tient à la cote de ses planches', async () => {
    const v = await val(aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0, solM: 4.4 }), 'auberge');
    await installer(v);
    expect(v.immersion.scene.getObjectByName('habitant')!.position.y).toBeCloseTo(4.4, 1);
  });

  it('l’habitant en selle porte ses hanches au-dessus de sa monture, qui occupe déjà la place', async () => {
    const v = await val(aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0, assise: { sur: 'selle', hautM: 1.5 } }), 'auberge');
    await installer(v);
    const corps = v.immersion.scene.getObjectByName('habitant')!, hanche = corps.getObjectByName('thigh_L')!;
    hanche.updateWorldMatrix(true, false);
    expect(hanche.matrixWorld.elements[13]).toBeCloseTo(1.6, 1);
  });

  it('l’enfant a la tête plus grosse et garde sa hauteur', async () => {
    const donnees = aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0 }), [enfant] = JSON.parse(donnees['ville/releve/habitants.json']);
    const v = await val({ ...donnees, 'ville/releve/habitants.json': JSON.stringify([{ ...enfant, hauteur: 1.2, teteRelative: 1.3 }]) }, 'auberge');
    await installer(v);
    const tete = v.immersion.scene.getObjectByName('habitant')!.getObjectByName('head')!;
    tete.updateWorldMatrix(true, false);
    const grossie = tete.matrixWorld.elements[5];
    // La tête du modèle occupe les 0,3 m du haut de ses 1,8 m.
    expect(1.5 * grossie / 1.3 + 0.3 * grossie).toBeCloseTo(1.2, 5);
  });

  it('l’habitant laisse sa place au visiteur qui s’y tient, et la reprend quand il s’en va', async () => {
    const v = await val(aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0 }), 'place');
    expect([v.position.x - 40, v.position.z + 120]).toEqual([PLACE.x, PLACE.z]);
    await new Promise((r) => setTimeout(r, 200));
    v.passer(10);
    expect(v.immersion.scene.getObjectByName('habitant')).toBeUndefined();
    v.rejoindre('auberge');
    await installer(v);
    expect(ecart(v)).toBeGreaterThan(1.4);
  });

  it('l’homme en armes quitte la rue avec son poste, et y revient avec lui (MyEdO/game#7672)', async () => {
    const emploi: EmploiEnArmes = { lieu: 'val', poste: 'guet' }, demandes: unknown[] = [];
    let tenu = true;
    const v = await val(aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0 }, emploi), 'auberge', { auPoste: (e, rang) => { demandes.push([e, rang]); return tenu; } });
    await installer(v);
    const present = () => { v.passer(4); return !!v.immersion.scene.getObjectByName('habitant'); };
    expect(present()).toBe(true);
    expect(demandes[0]).toEqual([emploi, 0]);
    tenu = false;
    expect(present()).toBe(false);
    tenu = true;
    await installer(v);
    expect(present()).toBe(true);
  });

  it('l’habitant que la partie fait mourir quitte la rue, et lui seul (MyEdO/game#8169)', async () => {
    const donnees = aSaPlace({ x: PLACE.x, z: PLACE.z, lacet: 0 }), [odo] = JSON.parse(donnees['ville/releve/habitants.json']);
    let ecarts: ReturnType<NonNullable<Visite['ecarts']>> = {};
    const voisine = { ...odo, id: 'ada', nom: 'Ada', emploi: { ou: [{ place: 'voisine' }] } };
    const v = await val({
      ...donnees, 'ville/releve/habitants.json': JSON.stringify([odo, voisine]),
      'ville/releve/places.json': JSON.stringify([{ id: 'sienne', x: PLACE.x, z: PLACE.z, lacet: 0 }, { id: 'voisine', x: PLACE.x + 3, z: PLACE.z, lacet: 0 }]),
    }, 'auberge', { ecarts: () => ecarts });
    await installer(v);
    const corps = () => { v.passer(4); const la: unknown[] = []; v.immersion.scene.traverse((o) => { if (o.name === 'habitant') la.push(o); }); return la.length; };
    await vi.waitFor(() => expect(corps()).toBe(2));
    ecarts = { odo: { fin: { depuis: 0, mort: true } } };
    expect(corps()).toBe(1);
    expect(v.immersion.habitant('odo')).toBeUndefined();
    expect(v.immersion.habitant('ada')).toBeDefined();
  });
});

type Emprise = { id: string; contour: { x: number; y: number }[] };

type Adresses = typeof adresses;
/** Le bâti gardé autour d'une arrivée, en mètres : tout ce qu'elle et ses premiers pas rencontrent, tant qu'ils restent à un mètre
 *  du bord. */
const ABORDS_M = 8;
const ORIGINE = JSON.parse(lire('src/scenes/villes/ubersreik.json')).scene.origineDuReleve;

/** Où arrivent les `siennes`, en cases. */
const arriveesDe = (siennes: Adresses) => siennes.map(({ arrivee: { x, z } }) => ({ x: (x - ORIGINE.x) / 2, y: (z - ORIGINE.z) / 2 }));
/** La ville d'Ubersreik réduite au bâti des abords (`ABORDS_M`) de `siennes`, un bâtiment toujours entier, et aux décors posés à
 *  quatre mètres de plus. */
function bordsDesArrivees(siennes: Adresses) {
  const ville = JSON.parse(lire('src/scenes/villes/ubersreik.json'));
  const points = arriveesDe(siennes);
  for (const secteur of ville.secteurs) {
    secteur.decors = secteur.decors?.filter(({ pos }: { pos: { x: number; y: number } }) => points.some((p) => Math.hypot(p.x - pos.x, p.y - pos.y) < (ABORDS_M + 4) / 2));
    const pres = ({ contour }: Emprise) => points.some((p) =>
      dansLeContour(p, contour) || contour.some((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length]) < (ABORDS_M / 2) ** 2));
    const gardees = new Set((secteur.emprises as Emprise[]).filter(pres).map(({ id }) => id));
    secteur.batiments = secteur.batiments?.filter(({ emprises }: { emprises: string[] }) => emprises.some((id) => gardees.has(id)));
    for (const { emprises } of secteur.batiments ?? []) for (const id of emprises) gardees.add(id);
    secteur.emprises = (secteur.emprises as Emprise[]).filter(({ id }) => gardees.has(id));
  }
  return JSON.stringify(ville);
}

/** Le bâti de `ville` tel que sa page le sert, relevé sans dessin, et le dedans des seules maisons où arrive l'une des `siennes`, et des `visitees`. */
function batiDe(ville: string, siennes: Adresses, visitees: readonly string[]) {
  const { scene, catalogue } = preparerVilleDuCommun(JSON.parse(ville)).ouvrir().etat(), decors = decorsDuBati(scene!, catalogue), points = arriveesDe(siennes);
  const entieres = new Set([...visitees, ...scene!.emprises!.filter(({ contour }) => points.some((p) => dansLeContour(p, contour))).map(({ id }) => id)]);
  const morceau = ecrireLeReleve(releverLeBati(scene!, decors, entieres));
  return gzipSync(ecrireLeReleveServi(preparerEmpreinteDuBati(scene!, decors).lire(), [morceau]), { level: 1 });
}

describe('Ubersreik', () => {
  /** La visite des abords de `siennes` et du dedans des maisons `visitees`, depuis l'accueil aux Marchands. */
  const visiterLesAbords = (siennes: Adresses, visitees: readonly string[] = []) => {
    const ville = bordsDesArrivees(siennes);
    const releve = (f: string) => [`ville/releve/${f}`, lire(`projets/ubersreik/releve/${f}`)] as const;
    return visiter({
      'ville/ville.json': ville,
      'ville/releve/bati.bin': batiDe(ville, siennes, visitees),
      'ville/adresses.json': JSON.stringify(siennes),
      'ville/panoramas.json': lire('projets/ubersreik/panoramas.json'),
      'vues/rue-du-48.json': lire('hotes/pions/immersion/vues/rue-du-48.json'),
      ...Object.fromEntries([releve('eau.json'), releve('climat.json')]),
      'ville/releve/vehicules.json': '[]',
      'ville/releve/habitants.json': '[]',
      'modeles/listage.json': LISTAGE,
      'modeles/barque.glb?v=0': barque(),
    }, 'rue-du-48', 'face-48');
  };

  it('chaque adresse pose le visiteur en un point libre d’où il avance', async () => {
    const v = await visiterLesAbords(adresses);
    expect(v.marcher(), 'l’accueil aux Marchands').toBe(true);
    vi.mocked(console.warn).mockClear();
    const auBord: string[] = [];
    const figees = adresses.filter(({ id, arrivee }) => {
      const ecart = () => Math.hypot(v.position.x + ORIGINE.x - arrivee.x, v.position.z + ORIGINE.z - arrivee.z);
      v.rejoindre(id);
      const arrive = ecart(), avance = v.marcher();
      if (Math.max(arrive, ecart()) > ABORDS_M - 1) auBord.push(id);
      return !avance;
    });
    expect(figees.map(({ id }) => id)).toEqual([]);
    expect(auBord, 'arrivées au bord du bâti gardé').toEqual([]);
    expect(vi.mocked(console.warn).mock.calls.flat().filter((avis) => String(avis).startsWith('Arrivée sans point libre'))).toEqual([]);
  }, 180_000);

  it('au pied de la Tour de Magnus, l’ascenseur se prend dès l’arrivée et mène à son troisième étage (MyEdO/game#7264)', async () => {
    const v = await visiterLesAbords(adresses.filter(({ id }) => id === 'tour-de-magnus'), ['lieu-63']);
    const bouton = () => [...document.querySelectorAll('button')].find((b) => !b.hidden && /ascenseur/.test(b.textContent!));
    v.rejoindre('tour-de-magnus');
    const rue = v.position.y;
    expect(bouton()?.textContent).toBe('E · Monter par l’ascenseur');
    bouton()!.click();
    v.passer(300);
    expect(v.position.y - rue).toBeCloseTo(15, 1);
    expect(v.marcher()).toBe(true);
    expect(bouton()?.textContent).toBe('E · Descendre par l’ascenseur');
  }, 180_000);

  it('l’arrivée déclarée d’un quartier prime sur ses adresses ; les autres quartiers gardent la leur', () => {
    const arrivee = (lieu: string) => visites.get(lieu)?.adresse;
    expect(visites.get('marchands')).toEqual({ scenario: 'rue-du-48', ville: 'ville', vue: 'face-48' });
    expect(['artisans', 'wandiene', 'dunkelfeucht', 'teubrucke', 'schwarzehalle'].map(arrivee))
      .toEqual(['maison-du-pont', 'wandiene', 'cabanes-de-dunkelfeucht', adresses.find((a) => a.lieu === 'teubrucke')!.id, 'fosse-aux-cochons']);
  });
});
