import {
  Box3, BoxGeometry, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, type Material,
  Matrix4, type PerspectiveCamera, Ray, Raycaster, TorusGeometry, Vector2, Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { seCoupent } from '../../src/geometry/contour';
import { boiteDe, indexDeBoites } from '../../src/geometry/indexDeBoites';
import {
  type AltitudeDeLaScene, battantDePorte, distanceAuDebattement, EYE_H, type LotDeBati, porteBatieOuverte, type PorteDuBati, RAYON_DE_L_OEIL_M, type Scene, vantauxDePorte,
} from '../../src/noyau/index';
import { boutonDuGeste } from './geste';
import type { DecorPose, DecorsReunis, DessinDuDecor } from './decorsReunis';
import { dessinsDUnModele } from './dessinsDuDecor';
import type { Compiler } from './prechauffe';
import { maillageDuLot } from './lotDuBati';

type Point = { x: number; z: number };
export type Passant = (zone: (position: Point) => boolean) => boolean;
const plan = ({ x, z }: Point) => ({ x, y: z });
/** La scène dont les drapeaux disent les portes ouvertes (`porteBatieOuverte`). */
export type EtatDesPortes = Pick<Scene, 'flags'>;
/** D'où l'œil désigne une porte d'un clic (m). */
const PORTEE_M = 3.6;
const DUREE_S = 0.6;
/** Le côté (m) des cellules où se rangent les portes de la rue. */
const CELLULE_M = 8;
/** D'où un passant pousse la porte devant lui, et de combien il la laisse derrière lui avant qu'elle se referme (m). */
const POUSSEE_M = 1.5, DERRIERE_M = 0.7;
const dureeDe = (p: PorteDuBati) => (p.leveeM ? 2 : DUREE_S);

/** La teinte dont la rouille couvre les ferrures d'une porte délabrée. */
const ROUILLE = new Color(0x5f4a3d);

/** Un seul modèle par matière, exprimé en fractions de largeur et de hauteur depuis le gond, profondeur en mètres. */
function menuiserie() {
  const cadre: BufferGeometry[] = [], planches: BufferGeometry[] = [], ferrures: BufferGeometry[] = [];
  const peindre = (g: BufferGeometry, teinte: number) => {
    const couleur = new Color(teinte);
    const valeurs = new Float32Array(g.getAttribute('position').count * 3);
    for (let i = 0; i < valeurs.length; i += 3) couleur.toArray(valeurs, i);
    return g.setAttribute('color', new Float32BufferAttribute(valeurs, 3));
  };
  const boite = (lot: BufferGeometry[], teinte: number, x: number, y: number, z: number, l: number, h: number, p: number, angle = 0) => {
    const g = new BoxGeometry(l, h, p);
    const uv = g.getAttribute('uv');
    for (let i = 0; i < uv.count; i++) uv.setXY(i, x + l * uv.getX(i), y + h * 1.4 * uv.getY(i));
    lot.push(peindre(g.rotateZ(angle).translate(x, y, z), teinte));
  };
  for (const x of [-0.039, 1.039]) {
    boite(cadre, 0x75472b, x, 0.5, 0, 0.082, 1, 0.096);
    boite(cadre, 0xa9774c, x, 0.1, 0, 0.113, 0.2, 0.13);
    boite(cadre, 0x996c44, x, 0.95, 0, 0.113, 0.1, 0.125);
  }
  boite(cadre, 0x835136, 0.5, 1.029, 0, 1.2, 0.063, 0.105);
  boite(planches, 0x412719, 0.5, 0.5, 0, 0.996, 0.997, 0.062);
  for (let i = 0; i < 10; i++) {
    boite(planches, [0x966345, 0x895536, 0xa16a43, 0x865231][i % 4], (i + 0.5) / 10, 0.502, 0, 0.094, 0.986, 0.083);
  }
  const fer = 0x453e39, bronze = 0xd5a266;
  for (const s of [-1, 1]) {
    for (const y of [0.21, 0.8]) {
      boite(ferrures, fer, 0.36, y, s * 0.052, 0.72, 0.037, 0.027);
      boite(ferrures, fer, 0.035, y, s * 0.071, 0.045, 0.09, 0.056);
      for (const direction of [-1, 1]) boite(ferrures, fer, 0.67, y + direction * 0.034, s * 0.051, 0.18, 0.018, 0.024, direction * 0.41);
      for (let i = 0; i < 5; i++) boite(ferrures, bronze, 0.1 + i * 0.126, y, s * 0.07, 0.022, 0.014, 0.014);
    }
    boite(ferrures, fer, 0.81, 0.51, s * 0.06, 0.114, 0.132, 0.044);
    boite(ferrures, bronze, 0.81, 0.54, s * 0.093, 0.04, 0.028, 0.063);
    ferrures.push(peindre(new TorusGeometry(0.083, 0.014, 6, 18).scale(0.75, 0.47, 1).translate(0.81, 0.502, s * 0.122), bronze));
  }
  return { cadre: mergeGeometries(cadre), planches: mergeGeometries(planches), ferrures: mergeGeometries(ferrures) };
}

/** Le vantail `lot` en miroir : son décor reste dehors quand son gond est à droite. */
function retourne(lot: LotDeBati): LotDeBati {
  const [positions, normales, indices] = [lot.positions.slice(), lot.normales.slice(), lot.indices.slice()];
  for (let i = 2; i < positions.length; i += 3) positions[i] *= -1;
  for (let i = 2; i < normales.length; i += 4) normales[i] *= -1;
  for (let i = 0; i < indices.length; i += 3) [indices[i], indices[i + 1]] = [indices[i + 1], indices[i]];
  return { ...lot, positions, normales, indices };
}

/** Les portes de la ville : ce que l'œil en touche et en ouvre ; `monter` en dessine. */
export async function poserLesPortes(
  racine: HTMLElement, camera: PerspectiveCamera, portes: readonly PorteDuBati[], decors: Pick<DecorsReunis, 'decor'>,
  milieu: { origine: Point; contours: readonly (readonly Point[])[]; altitude?: AltitudeDeLaScene }, matiere: (nom: string) => Promise<Material>,
  scene: EtatDesPortes, { auContact, actionner: jouer, passant, signal }: {
    signal: AbortSignal;
    /** Les portes que l'œil touche (`PorteDuBati.id`). */
    auContact: () => ReadonlySet<string>;
    /** Actionne la porte dans la partie : le refus à dire, `null` jouée. */
    actionner?: (porte: PorteDuBati) => string | null;
    passant: Passant;
  },
) {
  if (!portes.length) return null;
  const [bois, metal] = await Promise.all([matiere('ash'), matiere('iron')]);
  const modele = menuiserie(), vieillis = new Map<number, Promise<Record<keyof typeof modele, DessinDuDecor[]>>>();
  /** Les dessins des trois pièces d'une porte simple, usées comme elle. */
  function modeleDe({ delabrement = 0 }: PorteDuBati) {
    const deja = vieillis.get(delabrement);
    if (deja) return deja;
    const dessins = async (geometrie: BufferGeometry, m: Material, rouille: Color) => {
      const usee = new BufferGeometry().copy(geometrie), couleurs = usee.getAttribute('color'), usures = new Uint8Array(4 * couleurs.count);
      for (let i = 0; i < couleurs.count; i++) {
        couleurs.setXYZ(i, couleurs.getX(i) * rouille.r, couleurs.getY(i) * rouille.g, couleurs.getZ(i) * rouille.b);
        usures[4 * i + 2] = Math.round(255 * delabrement);
      }
      return dessinsDUnModele(usee.setAttribute('usure', new BufferAttribute(usures, 4, true)), m);
    };
    const neuf = new Color(1, 1, 1), vieilli = Promise.all([dessins(modele.cadre, bois, neuf), dessins(modele.planches, bois, neuf), dessins(modele.ferrures, metal, neuf.clone().lerp(ROUILLE, delabrement))])
      .then(([cadre, planches, ferrures]) => ({ cadre, planches, ferrures }));
    vieillis.set(delabrement, vieilli);
    return vieilli;
  }
  const rangs = new Map(portes.map((p, i) => [p.id, i]));
  const vantaux = portes.map(vantauxDePorte);
  const debattements = vantaux.map((groupe) => groupe.map(distanceAuDebattement));
  const occupee = (i: number, point: Point) => debattements[i].some((distance) => distance(plan(point)) < RAYON_DE_L_OEIL_M - 1e-8);
  /** Les portes de plain-pied, chacune sous la boîte de ses vantaux ouverts ou fermés. */
  const aLaRue = indexDeBoites(portes.flatMap((p, i) => (p.baseM ? [] : [[boiteDe(vantaux[i].map((v) => plan(battantDePorte(v, 0)[0])), p.largeur + RAYON_DE_L_OEIL_M), i] as const])), CELLULE_M);
  /** La porte est-elle à l'étage de l'œil. */
  const auNiveau = (p: PorteDuBati) => Math.abs(camera.position.y - (p.baseM ?? 0) - EYE_H) < 1.4;
  const { origine, altitude } = milieu;
  const niveauDe = (p: PorteDuBati) => altitude?.deLEmprise(p.emprise) ?? altitude?.rue(p.x, p.z) ?? 0;
  const murs = milieu.contours.map((contour) => contour.map(plan));
  const yeux = () => ({ x: camera.position.x + origine.x, z: camera.position.z + origine.z });
  const animations = new Map<number, { ouvre: boolean; temps: number }>();
  const estOuverte = (p: PorteDuBati) => porteBatieOuverte(scene, p);
  const mouvoir = (i: number, ouvre: boolean) => {
    const joue = animations.get(i);
    animations.set(i, { ouvre, temps: joue ? dureeDe(portes[i]) - joue.temps : 0 });
  };
  /** Les portes fermées dans la partie qu'un passant tient ouvertes. */
  const poussees = new Set<number>();
  const matrice = new Matrix4();
  const pose = (p: PorteDuBati, fraction: number) => {
    const [a, b] = battantDePorte(p, fraction);
    const x = b.x - a.x, z = b.z - a.z;
    return matrice.set(
      x, 0, -z / p.largeur, a.x - origine.x,
      0, p.hauteur - (p.repliM ?? 0) * fraction, 0, niveauDe(p) + (p.baseM ?? 0) + (p.leveeM ?? 0) * fraction,
      z, 0, x / p.largeur, a.z - origine.z,
      0, 0, 0, 1,
    );
  };
  const retourner = new Matrix4().makeRotationY(Math.PI).setPosition(1, 0, 0);
  const interieur = new Matrix4().makeTranslation(0, 0, -0.235), exterieur = new Matrix4().makeTranslation(0, 0, 0.165);
  const dormant = new Matrix4();
  /** Les battants dessinés de chaque porte, posés à la matrice de sa pose. */
  const mobiles = new Map<number, ((m: Matrix4) => void)[]>();
  function placer(i: number, fraction: number) {
    mobiles.get(i)?.forEach((poser, j) => poser(pose(vantaux[i][j], fraction)));
  }
  /** Dessine `parmi` des portes, leurs vantaux ouvragés avec elles ; la fonction rendue les efface. */
  async function monter(parmi: readonly PorteDuBati[], compiler?: Compiler): Promise<() => void> {
    const ouvrages: DecorPose[] = [], installes: number[] = [];
    const poserUn = (dessins: readonly DessinDuDecor[]) => { const decor = decors.decor(dessins, false); ouvrages.push(decor); return decor; };
    async function preparerLOuvrage(p: PorteDuBati, lots: NonNullable<PorteDuBati['vantail']>) {
      const pieces = await Promise.all(lots.map((lot) => maillageDuLot(p.gondADroite ? retourne(lot) : lot, matiere)));
      // Le modèle vient centré en mètres.
      const repere = new Matrix4().makeScale(1 / p.largeur, 1 / p.hauteur, 1).setPosition(0.5, 0, 0);
      return () => {
        const vantail = pieces.map(({ geometry: geometrie, material, castShadow: ombre }) => poserUn([{ geometrie, matiere: material, peint: true, ombre, deM: 0, aM: Infinity }]));
        return (m: Matrix4) => { m.multiply(repere); for (const decor of vantail) decor.placer(m.elements); };
      };
    }
    function installer(i: number, battants: ((m: Matrix4) => void)[]) {
      mobiles.set(i, battants);
      installes.push(i);
      placer(i, estOuverte(portes[i]) ? 1 : 0);
    }
    const siens = await Promise.all(parmi.map(async (p) => {
      const i = rangs.get(p.id)!;
      if (p.vantail) {
        const lots = p.vantail;
        const battants = await Promise.all(vantaux[i].map((v) => preparerLOuvrage(v, lots)));
        return () => {
          const mobilesDuVantail = battants.map((monterLeBattant) => monterLeBattant());
          return () => installer(i, mobilesDuVantail);
        };
      }
      const { cadre, planches, ferrures } = await modeleDe(p);
      return () => {
        const cotes = p.epaisseurM !== undefined ? [] : p.maconnerie ? [interieur] : [interieur, exterieur];
        const cadres = cotes.map((cote) => ({ cote, decor: poserUn(cadre) }));
        const battants = vantaux[i].map(() => {
          const battant = [poserUn(planches), poserUn(ferrures)];
          return (m: Matrix4) => { for (const decor of battant) decor.placer(m.elements); };
        });
        return () => {
          if (cadres.length) {
            const fixe = pose(p, 0);
            if (p.gondADroite) fixe.multiply(retourner);
            for (const { cote, decor } of cadres) decor.placer(dormant.multiplyMatrices(fixe, cote).elements);
          }
          installer(i, battants);
        };
      };
    }));
    const effacer = () => {
      for (const i of installes) mobiles.delete(i);
      for (const o of ouvrages) o.oublier();
    };
    try {
      signal.throwIfAborted();
      if (compiler) {
        const installations = siens.map((creer) => creer());
        await Promise.all(ouvrages.map((ouvrage) => ouvrage.preparer(compiler)));
        signal.throwIfAborted();
        for (const installerLaPorte of installations) installerLaPorte();
      } else {
        for (const creer of siens) creer()();
      }
      return effacer;
    } catch (erreur) {
      effacer();
      throw erreur;
    }
  }

  const rayon = new Raycaster(), local = new Ray();
  const baie = new Box3(new Vector3(-0.02, 0, -0.07), new Vector3(1.02, 1, 0.07));
  const impact = new Vector3();
  function touche(p: PorteDuBati, fraction: number) {
    local.copy(rayon.ray).applyMatrix4(pose(p, fraction).invert());
    if (!local.intersectBox(baie, impact)) return false;
    const naissance = p.seuil?.naissance;
    const y = impact.y * p.hauteur;
    return naissance === undefined || y <= naissance || naissance === p.hauteur || Math.hypot((impact.x - 0.5) * p.largeur, y - naissance) <= p.largeur / 2;
  }
  const visee = (clic?: PointerEvent) => {
    if (clic) {
      const r = racine.getBoundingClientRect();
      camera.updateMatrixWorld();
      rayon.setFromCamera(new Vector2(2 * (clic.clientX - r.left) / r.width - 1, 1 - 2 * (clic.clientY - r.top) / r.height), camera);
    }
    const oeil = yeux();
    const depart = plan(camera.position);
    const dx = -Math.sin(camera.rotation.y), dz = -Math.cos(camera.rotation.y);
    const touchees = clic ? null : auContact();
    let indice = -1, meilleur = Infinity;
    for (let i = 0; i < portes.length; i++) {
      const p = portes[i], x = p.x - oeil.x, z = p.z - oeil.z;
      const lateral = p.leveeM ? Math.max(-p.largeur / 2, Math.min(p.largeur / 2, x * p.nz - z * p.nx)) : 0;
      const u = x - lateral * p.nz, v = z + lateral * p.nx;
      const d2 = u * u + v * v;
      if (animations.has(i) || (touchees ? !touchees.has(p.id) : d2 > PORTEE_M ** 2 || !auNiveau(p))) continue;
      const devant = dx * x + dz * z;
      const ecart = Math.abs(dx * z - dz * x);
      if (clic) {
        if (!touche(p, 0) && !(estOuverte(p) && vantaux[i].some((v) => touche(v, 1)))) continue;
      } else {
        const distanceAuPlan = x * p.nx + z * p.nz;
        const face = dx * p.nx + dz * p.nz;
        const devantElle = Math.abs(distanceAuPlan) <= RAYON_DE_L_OEIL_M + 0.25
          && face * distanceAuPlan > 0 && Math.abs(x * p.nz - z * p.nx) <= p.largeur / 2;
        if (!devantElle) {
          const h = camera.position.y - (p.baseM ?? 0) + devant * Math.tan(camera.rotation.x);
          if (devant <= 0 || ecart > p.largeur / 2 + 0.19 * devant || h < -0.4 * devant || h > p.hauteur + 0.4 * devant) {
            if (!p.seuil?.deuxVantaux || !estOuverte(p)) continue;
            rayon.ray.origin.setFromMatrixPosition(camera.matrixWorld);
            camera.getWorldDirection(rayon.ray.direction);
            if (!vantaux[i].some((v) => touche(v, 1))) continue;
          }
        }
      }
      const score = d2 + (clic ? 0 : 5 * (p.leveeM ? Math.max(0, ecart - p.largeur / 2) : ecart) ** 2);
      if (score >= meilleur) continue;
      // Le regard s'arrête à la face du mur que la porte traverse, dont les deux maisons mitoyennes ont chacune leur contour.
      const aLaFace = Math.max(0, 1 - Math.max(0.001, ((p.epaisseurM ?? 0) / 2 + 0.01) / Math.abs(u * p.nx + v * p.nz)));
      const cible = { x: depart.x + u * aLaFace, y: depart.y + v * aLaFace };
      if (!p.baseM && murs.some((mur) => mur.some((a, j) => seCoupent(depart, cible, a, mur[(j + 1) % mur.length])))) continue;
      indice = i;
      meilleur = score;
    }
    return indice;
  };
  const aide = boutonDuGeste(racine);
  const indiquer = (auRez = true) => {
    const i = auRez ? visee() : -1;
    aide.hidden = i < 0;
    if (i < 0) return;
    const p = portes[i];
    const texte = p.leveeM
      ? estOuverte(p) ? 'E · Abaisser la herse' : 'E · Lever la herse'
      : estOuverte(p) ? 'E · Fermer la porte' : 'E · Ouvrir la porte';
    if (aide.textContent !== texte) aide.textContent = texte;
  };
  const actionner = (clic?: PointerEvent) => {
    const i = visee(clic);
    if (i < 0) return false;
    const p = portes[i];
    const refus = !p.baseM && (!p.leveeM || estOuverte(p)) && passant((point) => occupee(i, point))
      ? estOuverte(p) ? 'Un passant empêche la fermeture · E pour réessayer' : 'Un passant empêche l’ouverture · E pour réessayer'
      : jouer?.(p);
    aide.hidden = !refus;
    if (refus) aide.textContent = refus;
    return true;
  };
  aide.onclick = () => actionner();
  return {
    actionner, indiquer,
    /** Rejoue le battant de chaque porte dont `suivante` change l'état. */
    accorder(suivante: EtatDesPortes) {
      portes.forEach((p, i) => {
        const ouvre = porteBatieOuverte(suivante, p);
        if (ouvre !== estOuverte(p) && !poussees.has(i)) mouvoir(i, ouvre);
      });
      scene = suivante;
    },
    /** Pousse les portes fermées que franchissent les `pas` des habitants, et les referme derrière eux. */
    laisserPasser(pas: readonly { de: Point; vers: Point; solM: number }[]) {
      const franchies = new Set<number>();
      for (const { de, vers, solM } of pas) {
        const l = Math.hypot(vers.x - de.x, vers.z - de.z) || 1, recul = { x: de.x - DERRIERE_M * (vers.x - de.x) / l, z: de.z - DERRIERE_M * (vers.z - de.z) / l };
        for (const i of mobiles.keys()) {
          const p = portes[i];
          if (p.leveeM || Math.hypot(p.x - de.x, p.z - de.z) > POUSSEE_M || Math.abs((p.baseM ?? 0) - solM) > 1) continue;
          const [a, b] = battantDePorte(p, 0);
          if (seCoupent(plan(recul), plan(vers), plan(a), plan(b))) franchies.add(i);
        }
      }
      for (const i of franchies) if (!poussees.has(i) && !estOuverte(portes[i])) { poussees.add(i); mouvoir(i, true); }
      for (const i of poussees) if (!franchies.has(i)) { poussees.delete(i); if (!estOuverte(portes[i])) mouvoir(i, false); }
    },
    horsDebattement(x: number, z: number) {
      const point = { x, z };
      return !aLaRue(plan(point), plan(point), (i) => occupee(i, point));
    },
    passageLibre(x: number, z: number) {
      for (const i of animations.keys()) {
        if (auNiveau(portes[i]) && occupee(i, { x: x + origine.x, z: z + origine.z })) return false;
      }
      return true;
    },
    avancer(dt: number) {
      if (!animations.size) return false;
      for (const [i, mouvement] of animations) {
        const p = portes[i];
        mouvement.temps += dt;
        const t = Math.min(1, mouvement.temps / dureeDe(p));
        const f = t * t * (3 - 2 * t);
        placer(i, mouvement.ouvre ? f : 1 - f);
        if (t === 1) animations.delete(i);
      }
      return true;
    },
    monter,
    demonter() {
      aide.remove();
      for (const g of Object.values(modele)) g.dispose();
    },
  };
}
