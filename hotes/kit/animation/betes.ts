/** Les temps du combat lus sur le squelette d'une bête. MyEdO/game#8159 */
import { adoucie, fenetre } from '../peinture';
import type { Corps, PieceDuCorps } from './corps';
import { anglesDeLaBete, hauteurDesPattes, phaseDe, type Allure } from './pose';
import type { Temps } from './postures';
import { suivre, type Repere } from './temps';
import { composee, parLaMatrice, type Matrice, type Point } from './trace';

export const aUneGueule = (corps: Corps) => !corps.bras && corps.pieces.some((q) => q.nom === 'machoire');
export const estQuadrupede = (corps: Corps) => !corps.jambes && corps.pieces.some((q) => q.nom === 'patte-arriere') && corps.pieces.some((q) => q.nom === 'patte-avant') && corps.pieces.some((q) => q.nom === 'tete');

/** Une bête ramassée, dressée, projetée ou couchée : son élan, l'inclinaison du tronc et du cou, ses pattes repliées et sa gueule. */
function appui([t, , nom, , q]: Temps): Repere {
  if (nom === 'surLeDos' || nom === 'surLeVentre') return [t, -0.22, 0.13, 0.45, 1, 0];
  if (nom === 'assis' || nom === 'prostre') return [t, -0.16, 0.06, 0.1, 0.86, 0.1];
  if (nom === 'cede' || nom === 'genou') return [t, -0.23, -0.08, 0.35, 0.66, 0.25];
  if (nom === 'projete' || nom === 'recule' || nom === 'elan' || nom === 'elanHaut') return [t, -0.27, -0.14, (q?.hoche ?? 16) / 75, 0.18, 0.42];
  if (nom === 'plie' || nom === 'pare' || nom === 'effraye') return [t, -0.24, 0.08, 0.35, 0.42, 0.36];
  if (nom === 'ramasse' || nom === 'baisse' || nom === 'accroupi' || nom === 'boule') return [t, -0.2, 0.08, -0.14, 0.5, 0.3];
  if (nom === 'fente' || nom === 'abat' || nom === 'suite' || nom === 'projette') return [t, (q?.penche ?? 38) / 78, 0.12, (q?.hoche ?? 2) / 68, 0.12, 0];
  if (nom === 'rugit' || nom === 'bond') return [t, 0.14, -0.11, (q?.hoche ?? -20) / 72, 0.06, 1];
  return [t, 0, (q?.penche ?? 0) / 265, (q?.hoche ?? 0) / 110, q?.bassin?.[1] ?? 0, 0];
}

/** Le poitrail cède avant la croupe. Sur deux pattes, la bascule accompagne toute la chute. */
function appuisDeLaBete(jeu: readonly Temps[], ms: number, quadrupede: boolean): number[] {
  const reperes: Repere[] = jeu.map((temps) => [...appui(temps), 0]);
  for (let fin = jeu.length - 1; fin >= 0; fin--) {
    const [t, , nom] = jeu[fin];
    if (nom === 'genou' && jeu[fin - 1]?.[2] === 'accroupi' && jeu[fin - 2]?.[2] === 'assis') {
      const de = jeu[fin - 2][0];
      if (ms >= de && ms < t) return suivre(ms, [reperes[fin - 2], reperes[fin]]);
    }
    if (nom !== 'surLeDos' && nom !== 'surLeVentre') continue;
    if (quadrupede) reperes[fin] = [t, -0.22, -0.1, 0.45, 1, 0, 0];
    let i = fin;
    while (i > 0 && ['plie', 'projete', 'recule', 'cede'].includes(jeu[i - 1][2])) i--;
    if (i > 0 && i < fin && ms >= jeu[i - 1][0] && ms < t) {
      const de = jeu[i - 1][0], duree = t - de;
      if (!quadrupede) {
        const choc = de + 0.18 * duree;
        const appuis = suivre(ms, [reperes[i - 1], [choc, -0.25, 0.06, 0.32, 0.45, 0.42, 0], reperes[fin]]);
        if (ms > choc) appuis[3] = 0.45 + 0.55 * fenetre(ms, choc, t);
        return appuis;
      }
      reperes.splice(i, fin - i,
        [de + 0.21 * duree, -0.24, 0.06, 0.28, 0.34, 0.4, 0.13],
        [de + 0.5 * duree, -0.26, 0.24, 0.42, 0.58, 0.3, 0.31],
        [de + 0.77 * duree, -0.24, 0.07, 0.49, 0.82, 0.12, 0.16]);
    }
    fin = i;
  }
  return suivre(ms, reperes);
}

/** L'attaque passe par les mêmes temps que la morsure du studio. Le corps reste sur ses appuis jusqu'au bond. */
export function allureDeLaBete(corps: Corps, ms: number, jeu: readonly Temps[], mord?: number | null): Allure {
  const [elan, penche, hoche, plie, ouvre, retardDesHanches] = appuisDeLaBete(jeu, ms, estQuadrupede(corps));
  const [gueule, bond] = mord == null ? [ouvre, 0] : suivre(ms - mord, [[-500, 0, 0], [-190, 0.8, 0], [-80, 1, 0.28], [0, 0, 0.12], [110, 0.05, 0], [290, 0.2, 0], [650, 0, 0]]);
  const taille = Math.min(42, hauteurDesPattes(corps)), aTerre = adoucie((plie - 0.45) / 0.55);
  const bascule = corps.jambes || !corps.pieces.some((q) => q.nom === 'tete') ? aTerre * 1.36 : 0.18 * aTerre;
  return { vue: 'profil', bassin: [elan * taille, -bond * taille], penche: penche + bascule, hoche, plie, retardDesHanches, visage: { ouvre: gueule }, souffle: 0.5 + 0.5 * Math.sin(ms / 620) };
}

/** Rotation d'une pièce rigide autour de sa jointure. */
const articulation = ([x, y]: Point, angle: number): Matrice => {
  const c = Math.cos(angle), s = Math.sin(angle);
  return [c, s, -s, c, x - c * x + s * y, y - s * x - c * y];
};

/** La même chaîne de pivots place une pièce et ce qui s'y attache, jusqu'aux crocs. */
export function poseDeLaBete(corps: Corps, allure: Allure) {
  const angle = anglesDeLaBete(corps, allure), nommee = new Map(corps.pieces.map((q) => [q.nom, q]));
  const [x, y] = allure.bassin ?? [0, 0], phase = phaseDe(corps, allure.marche);
  const penche = (allure.penche ?? 0) + (corps.jambes ? 0.15 + 0.07 * Math.cos(2 * phase - 0.6) : -0.085 * Math.cos(phase)) * (allure.marche?.ampleur ?? 0);
  const axe: Point = [0, -hauteurDesPattes(corps)];
  const incliner = (angle: number) => composee([1, 0, 0, 1, x, 0], articulation(axe, angle));
  const racine = incliner(penche);
  const hanches = corps.jambes && allure.marche ? incliner(allure.penche ?? 0) : racine;
  const pattes = nommee.has('tete') ? racine : incliner(penche * adoucie(((allure.plie ?? 0) - 0.45) / 0.55));
  const pivot = Math.abs(allure.torse ?? 0);
  const appui = nommee.get('pied-droite'), libre = nommee.get('pied-gauche'), cuisse = nommee.get('jambe-gauche');
  let rassemble = 0;
  if (pivot && appui && libre && cuisse) {
    const dx = libre.pivot[0] - cuisse.pivot[0], dy = libre.pivot[1] - cuisse.pivot[1];
    const cible = (-appui.pivot[0] - cuisse.pivot[0]) / Math.max(1, Math.hypot(dx, dy));
    rassemble = (Math.atan2(dx, dy) - Math.asin(Math.max(-1, Math.min(1, cible)))) * pivot;
  }
  const poses = new Map<PieceDuCorps, Matrice>();
  const poser = (q: PieceDuCorps): Matrice => {
    const deja = poses.get(q);
    if (deja) return deja;
    const porteuse = q.parent === undefined ? undefined : nommee.get(q.parent);
    const base = porteuse ? poser(porteuse) : q.nom.startsWith('patte-') ? pattes : q.nom.startsWith('jambe-') || q.nom === 'queue' ? hanches : racine;
    const pas = q === cuisse ? rassemble : q === libre ? -rassemble : 0;
    const m = composee(base, articulation(q.pivot, angle(q.nom) + pas));
    poses.set(q, m);
    return m;
  };
  const dessous = (q: PieceDuCorps) => {
    let bas = -Infinity;
    const [, b, , d, , f] = poser(q);
    for (const trace of q.traces) for (const ligne of trace.lignes) {
      for (const [u, v] of ligne.points) bas = Math.max(bas, b * u + d * v + f);
    }
    return bas;
  };
  /** Les épaules passent sur la jambe d’appui. L’autre se plie sous la hanche sans déformer le pied. */
  if (corps.jambes && (allure.marche || pivot)) for (const cote of ['gauche', 'droite']) {
    const jambe = nommee.get(`jambe-${cote}`), pied = nommee.get(`pied-${cote}`);
    if (!jambe || !pied) continue;
    const leve = Math.max(0, Math.cos(phase) * (cote === 'droite' ? -1 : 1));
    const sol = axe[1] * (0.08 + 0.08 * Math.sin(phase) ** 2 + 0.17 * leve ** 2);
    const change = pivot && (cote === 'gauche') === (allure.torse! > 0) ? Math.sin(Math.PI * pivot) : 0;
    const bas = dessous(pied);
    const dy = (sol - bas) * (allure.marche?.ampleur ?? 0) - pivot * bas + 0.16 * axe[1] * change;
    const hanche = parLaMatrice(poser(jambe), ...jambe.pivot)[1], cheville = parLaMatrice(poser(pied), ...pied.pivot)[1];
    const pli = dy / (cheville - hanche);
    poses.set(jambe, composee([1, 0, 0, 1 + pli, 0, -pli * hanche], poser(jambe)));
    poses.set(pied, composee([1, 0, 0, 1, 0, dy], poser(pied)));
  }
  /** La patte d'appui, puis le flanc quand les pattes se replient, portent le poids. */
  const bas = Math.max(...corps.pieces.map(dessous));
  const flanc = !corps.jambes && nommee.has('tete') ? adoucie(((allure.plie ?? 0) - 0.58) / 0.42) : 0;
  const hauteur = 1 - 0.36 * flanc;
  const sol: Matrice = [1, 0, 0.3 * flanc, hauteur, -0.3 * flanc * bas, y - hauteur * bas];
  if (!pivot) return (q: PieceDuCorps) => composee(sol, poser(q));

  /** Chaque chaîne conserve sa largeur propre quand les épaules et les hanches se superposent. */
  const tronc = nommee.get('corps') ?? nommee.get('buste'), tete = nommee.get('tete');
  const largeur = tronc?.boite[2] ?? corps.largeur;
  const deFace = new Map<string, Matrice>();
  const projeter = (q: PieceDuCorps): Matrice => {
    const deja = deFace.get(q.nom);
    if (deja) return deja;
    const parent = q.parent && nommee.get(q.parent);
    const patte = /^patte-(avant|arriere)(-loin)?$/.test(q.nom);
    const yeux = !tete && (q.nom === 'yeux' || q.nom === 'sourcils');
    const gueule = !tete && (q.nom === 'machoire' || q.nom === 'crocs-du-haut');
    const piece = (yeux && nommee.get('yeux')) || (gueule && nommee.get('machoire')) || q;
    const [u, v, l, h] = piece.boite;
    const centre = parLaMatrice(poser(piece), u + l / 2, v + h / 2)[0];
    let cible = 0, facteur = 1;
    if (patte) {
      const loin = q.nom.endsWith('-loin');
      const cote = nommee.has('patte-avant-loin') ? (loin ? 1 : -1) : Math.sign(q.pivot[0]);
      cible = cote * largeur * (q.nom.startsWith('patte-avant') ? 0.17 : 0.13);
      facteur = 0.81;
    } else if (q.nom === 'queue') facteur = 0.32;
    else if (q.nom === 'tete' || q.nom === 'cou') facteur = 0.76;
    else if (q.nom === 'corps' || q.nom === 'buste') facteur = tete ? 0.58 : 0.91;
    else if (gueule) facteur = 0.9;
    else if (!yeux && parent) return projeter(parent);
    else if (!yeux) cible = q.nom.startsWith('bras-') ? centre * 0.72 : centre;
    const echelle = 1 + pivot * (facteur - 1);
    const projection: Matrice = [echelle, 0, 0, 1, pivot * (cible - facteur * centre), 0];
    deFace.set(q.nom, projection);
    return projection;
  };
  return (q: PieceDuCorps) => composee(sol, composee(projeter(q), poser(q)));
}

/** La pointe des griffes du premier plan, sur la patte ou son dernier segment. */
export function griffeDeLaBete(corps: Corps, allure: Allure): Point | null {
  const patte = corps.pieces.find((q) => q.nom === 'patte-avant-bas') ?? corps.pieces.find((q) => q.nom === 'patte-avant');
  if (!patte) return null;
  const [x, y, l, h] = patte.boite;
  const [u, v] = parLaMatrice(poseDeLaBete(corps, allure)(patte), x + 0.8 * l, y + 0.92 * h);
  return [u * (allure.versLaGauche ? -1 : 1) * (allure.mince ?? 1), v];
}
