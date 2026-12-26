/**
 * L'ÉCRAN DE LA GRANDE SCÈNE (MyEdO/game#7827) : le plateau du lieu en plein écran, la vue sur le meneur, ce que le groupe
 * peut aborder à son nom, ses sorties, puis ce que le kit pose autour (`grandeScene`, `origines`). Un clic marche ou
 * aborde, un glisser déplace la vue, la molette la rapproche, une touche joue le geste qui la porte (`data-touche`). Le
 * groupe marche le long de son chemin, la vue avec lui ; ce qui l'attend s'ouvre quand il arrive.
 */
import { precisionsDuDepart } from '../../src/hote/enScene';
import { plateauEnVue, terrainDeLaScene, terrainEnVue } from '../../src/hote/projection';
import type { Appel, Jeu } from '../../src/hote/elements';
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { garanti } from '../../src/lib/garanti';
import type { DessinsDeLHote } from '../kit/elements';
import type { VueDeLaCompagnie } from '../kit/compagnieDeScene';
import { monterLeGabarit } from '../kit/gabarits';
import { reconnaitreLesGestes } from '../kit/gestes';
import type { VueDeLaGrandeScene } from '../kit/grandeScene';
import type { VueDesOrigines, VueDesPersonnages } from '../kit/origines';
import { poserLEcran } from '../kit/pose';
import { hauteurDeLaFigurine } from './figures';
import { poserLePas } from './ecranDeCombat';
import { caseSousLePoint, ECHELLE_DES_FIGURINES, PIED_DU_PION, placeDuPion, type SolDuCombat } from './plateau';

type Etat = ReturnType<PartieDeLHote['partie']['etat']>;

/** La hauteur de vue des maquettes, et l'échelle du plateau à cette hauteur : à l'ouverture, au plus loin, au plus près. */
const VUE = { hauteur: 1080, ouverture: 2.1, loin: 0.9, pres: 3.4 };
/** Le rapport d'un cran de molette. */
const CRAN = 1.18;
/** Où se tient le meneur dans la hauteur de l'écran : au milieu, remonté quand la conversation en prend le pied. */
const HAUTEUR_DU_MENEUR = { libre: 0.54, parle: 0.33 };

/** La marche du groupe à l'écran : ce que dure une case, une marche au plus court et au plus long, et ce que la vue met à
 *  rejoindre le meneur (ms). */
const MARCHE = { parCase: 165, auMoins: 260, auPlus: 2600, suivi: 190 };
/** Ce que la vue, une fois tenue, met à se redessiner nette à son échelle (ms). */
const NETTE_MS = 220;
/** Les bords de l'écran que les sorties laissent libres, en cotes de la maquette : l'histoire et les outils en haut, `entre`
 *  lesquels elles montent jusqu'au `faite`, au pied le groupe et le lieu, plus haut au-dessus de la frise ou des gestes qui montent
 *  davantage ; `rang` : du milieu d'une sortie à celui de sa voisine, `pied` : à ce qu'elle surplombe. */
const BORDS_DES_SORTIES = { haut: 300, faite: 60, entre: [700, 1470], bas: 250, cotes: 40, rang: 75, pied: 36 };
/** Du milieu d'une sortie au sol (`.gs-seuil`) à son bord, en cotes du plateau, puis de ce bord au milieu de son nom, en
 *  cotes de la maquette ; `auDessus` : ce dont le nom d'une porte se tient au-dessus d'elle, en cotes du plateau. */
const SEUIL = { demi: 13.5, nom: 30, auDessus: 88 };
/** La part de l'écran que la vue montre au plus hors de la carte, de chaque côté ; au pied, ce que la conversation couvre en plus. */
const HORS_CARTE = { haut: 0.16, bas: 0.26, cotes: 0.12, parle: 0.3 };

/** Un point du plateau et son rang de profondeur. */
type Pas = readonly [px: number, py: number, rang: number];
interface Marcheur { el: HTMLElement; pas: Pas[] }

/** Où en est la marche `pas` à la part `f` de sa durée : le point, et le rang du pas qui se fait. */
function pointDeLaMarche(pas: readonly Pas[], f: number): { ou: Pas; k: number } {
  const k = Math.min(pas.length - 2, Math.floor(f * (pas.length - 1))), part = f * (pas.length - 1) - k;
  const [a, b] = [pas[k], pas[k + 1]];
  return { ou: [a[0] + (b[0] - a[0]) * part, a[1] + (b[1] - a[1]) * part, part < 0.5 ? a[2] : b[2]], k };
}

/** Une chose où l'on entre, ou dont on s'approche : son nom se tient aux bords comme celui d'une sortie. */
const estUnePorte = (p: VueDeLaGrandeScene['scene']['porteurs'][number]): boolean => !p.personne && p.role !== null;

/** Le verbe qu'un clic du champ joue, sur une case ou sur une chose. */
export type ClicDeScene = (cible: { x: number; y: number; z: number }, id?: string) => void;

export function monterLEcranDeScene(racine: HTMLElement, dessins: DessinsDeLHote, { cliquer, vie }: { cliquer: ClicDeScene; vie: AbortSignal }) {
  racine.className = 'grande-scene';
  racine.hidden = true;
  const boite = (classe: string) => Object.assign(document.createElement('div'), { className: classe });
  const [champ, plateau, pose] = [boite('gs-champ'), boite('plateau'), boite('gs-pose')];
  champ.append(plateau);
  const [noms, sorties] = [boite('gs-noms'), boite('gs-sorties')];
  racine.replaceChildren(champ, boite('gs-lumiere'), boite('gs-ombre'), sorties, pose);
  let sol: SolDuCombat | null = null;
  let cran = 1;
  // Où regarde la vue, dans le repère du plateau ; le joueur l'a glissée jusqu'à ce que le meneur bouge.
  let regard: [number, number] = [0, 0];
  let meneur = '';
  let parle = false;
  let porteurs = new Map<string, VueDeLaGrandeScene['scene']['porteurs'][number]>();
  let seuils: { bouton: HTMLButtonElement; pos: { x: number; y: number }; px: number; py: number }[] = [];
  // Ce qui tient le pied de l'écran, d'où les sorties s'écartent : la frise du groupe, les gestes du lieu.
  let auPied: DOMRect[] = [];
  const mesurerLePied = () => { auPied = [...pose.querySelectorAll('.gs-equipe, .gs-lieu')].map((e) => e.getBoundingClientRect()); };
  // Où chaque héros se montre, pas après pas.
  let figures = new Map<string, Pas>();
  // La marche en cours : ce qui la finit d'un coup, ce qui reste au meneur à parcourir, et ce qui attend son arrivée.
  let marche: { finir: () => void; arreter: () => Pas[]; attendue: boolean; puis: (() => void) | null } | null = null;
  let nette: ReturnType<typeof setTimeout> | undefined;
  const zoom = () => Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * cran)) * (racine.clientHeight / VUE.hauteur || 1);
  /** Pose chaque sortie à sa case, au bord de l'écran quand la vue ne la montre pas, à l'écart des autres. */
  const poserLesSorties = (x: number, y: number, k: number) => {
    const u = Math.min(racine.clientWidth / 1920, racine.clientHeight / 1080);
    const posees: { x: number; y: number }[] = [], { rang, pied } = BORDS_DES_SORTIES;
    for (const { bouton, px, py } of [...seuils].sort((a, b) => a.py - b.py)) {
      const vrai = [x + px * k, y + (py + SEUIL.demi) * k + SEUIL.nom * u];
      const demi = bouton.offsetWidth / 2 + BORDS_DES_SORTIES.cotes * u;
      const x0 = Math.min(racine.clientWidth - demi, Math.max(demi, vrai[0]));
      const [de, a] = BORDS_DES_SORTIES.entre;
      const haut = BORDS_DES_SORTIES[x0 - demi > de * u && x0 + demi < a * u ? 'faite' : 'haut'] * u;
      const bas = Math.min(racine.clientHeight - BORDS_DES_SORTIES.bas * u, ...auPied.filter((r) => x0 + demi > r.left && x0 - demi < r.right).map((r) => r.top - pied * u));
      const ou = { x: x0, y: Math.min(bas, Math.max(haut, vrai[1])) };
      // À l'écart d'une voisine : dessous, sinon, le pied atteint, au-dessus.
      const voisine = () => posees.find((p) => Math.abs(p.x - ou.x) < 2 * demi && Math.abs(p.y - ou.y) < (rang - 1) * u);
      for (let p = voisine(), sens = 1; p; p = voisine()) {
        ou.y = p.y + sens * rang * u;
        if (ou.y <= bas) continue;
        ou.y = bas;
        sens = -1;
      }
      posees.push(ou);
      const [dx, dy] = [vrai[0] - ou.x, vrai[1] - ou.y];
      bouton.classList.toggle('au-bord', Math.hypot(dx, dy) > 60 * u);
      bouton.style.setProperty('--vers', `${Math.atan2(dy, dx)}rad`);
      bouton.style.transform = `translate(${ou.x}px, ${ou.y}px) translate(-50%, -50%)`;
    }
  };
  /** Le point `r` du plateau où la vue regarde, tenue près de la carte (`HORS_CARTE`), au milieu d'une carte plus petite qu'elle. */
  const surLaCarte = (r: [number, number]): [number, number] => {
    if (!sol) return r;
    const { x, y, largeur, hauteur } = sol.cadrage, k = zoom();
    const [vw, vh] = [racine.clientWidth / k, racine.clientHeight / k], part = HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre'];
    const tenir = (v: number, bas: number, haut: number) => (bas > haut ? (bas + haut) / 2 : Math.min(haut, Math.max(bas, v)));
    return [
      tenir(r[0], x + vw * (0.5 - HORS_CARTE.cotes), x + largeur - vw * (0.5 - HORS_CARTE.cotes)),
      tenir(r[1], y + vh * (part - HORS_CARTE.haut), y + hauteur - vh * (1 - part - HORS_CARTE.bas - (parle ? HORS_CARTE.parle : 0))),
    ];
  };
  const viser = () => {
    const k = zoom(), vu = surLaCarte(regard);
    const [x, y] = [racine.clientWidth / 2 - vu[0] * k, racine.clientHeight * HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre'] - vu[1] * k];
    if (plateau.style.getPropertyValue('--k') !== String(k)) {
      plateau.style.setProperty('--k', String(k));
      // Le navigateur garde le dessin d'un calque à l'échelle où il l'a peint : une fois la vue tenue, il le repeint.
      clearTimeout(nette);
      nette = setTimeout(() => {
        champ.classList.add('a-repeindre');
        requestAnimationFrame(() => requestAnimationFrame(() => champ.classList.remove('a-repeindre')));
      }, NETTE_MS);
    }
    plateau.style.transform = `translate(${x}px, ${y}px) scale(${k})`;
    poserLesSorties(x, y, k);
  };
  /** Mène chaque marcheur le long de ses pas, le meneur en tête, la vue avec lui, puis joue `arriver`. */
  const marcher = (marcheurs: readonly Marcheur[], attendue: boolean, arriver: () => void) => {
    const [{ pas }] = marcheurs;
    const duree = Math.min(MARCHE.auPlus, Math.max(MARCHE.auMoins, (pas.length - 1) * MARCHE.parCase));
    let image = 0, debut: number | null = null, avant = 0, k = 0;
    const poser = (f: number) => {
      for (const m of marcheurs) {
        const { ou } = pointDeLaMarche(m.pas, f);
        figures.set(m.el.dataset.id!, ou);
        Object.assign(m.el.style, { left: `${ou[0] - PIED_DU_PION[0]}px`, top: `${ou[1] - PIED_DU_PION[1]}px`, zIndex: String(ou[2]) });
      }
    };
    const cesser = () => {
      cancelAnimationFrame(image);
      champ.classList.remove('marche');
      sorties.classList.remove('marche');
      for (const { el } of marcheurs) el.classList.remove('marche');
      marche = null;
    };
    const finir = () => {
      const { puis } = marche!;
      poser(1);
      cesser();
      arriver();
      puis?.();
    };
    const avancer = (instant: number) => {
      debut ??= avant = instant;
      const f = (instant - debut) / duree;
      if (f >= 1) return finir();
      poser(f);
      ({ k } = pointDeLaMarche(pas, f));
      const [px, py] = figures.get(marcheurs[0].el.dataset.id!)!;
      const part = 1 - Math.exp((avant - instant) / MARCHE.suivi);
      regard = [regard[0] + (px - regard[0]) * part, regard[1] + (py - regard[1]) * part];
      avant = instant;
      viser();
      image = requestAnimationFrame(avancer);
    };
    for (const { el } of marcheurs) {
      el.style.transition = 'none';
      el.classList.add('marche');
    }
    champ.classList.add('marche');
    sorties.classList.add('marche');
    marche = { finir, attendue, puis: null, arreter: () => { cesser(); return pas.slice(k + 1); } };
    poser(0);
    image = requestAnimationFrame(avancer);
  };
  addEventListener('resize', () => {
    if (racine.hidden) return;
    mesurerLePied();
    viser();
  }, { signal: vie });
  addEventListener('keydown', (e) => {
    if (marche?.attendue && !racine.hidden) return void (e.preventDefault(), marche.finir());
    if (racine.hidden || e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.(`input, textarea, select, dialog, .pause${e.key !== 'Escape' && racine.matches('.en-fond, .sous-fenetre') ? ', .vue' : ''}`)) return;
    const touche = e.key === 'Enter' ? 'Entrée' : e.key === 'Escape' ? 'Échap' : e.key.toUpperCase();
    // Le bouton qui tient le focus répond lui-même à Entrée, hors le début déjà choisi.
    if (touche === 'Entrée' && pose.contains(document.activeElement) && document.activeElement!.getAttribute('aria-pressed') !== 'true') return;
    const reponses = pose.querySelectorAll<HTMLElement>('.gs-reponse');
    const bouton = [...pose.querySelectorAll<HTMLElement>('[data-touche]')].find((b) => b.dataset.touche === touche)
      ?? (touche === 'Entrée' && reponses.length === 1 ? reponses[0] : undefined)
      ?? (touche === 'Échap' ? document.querySelector<HTMLElement>('.en-scene .retour') : null);
    if (!bouton || bouton.closest('[aria-disabled="true"], :disabled')) return;
    e.preventDefault();
    bouton.click();
  }, { signal: vie });
  /** Le point du plateau sous le point (x, y) de l'écran. */
  const auPlateau = (x: number, y: number): [number, number] => {
    const k = zoom(), r = racine.getBoundingClientRect(), vu = surLaCarte(regard);
    return [vu[0] + (x - r.left - racine.clientWidth / 2) / k, vu[1] + (y - r.top - racine.clientHeight * HAUTEUR_DU_MENEUR[parle ? 'parle' : 'libre']) / k];
  };
  reconnaitreLesGestes(champ, {
    glisser: (dx, dy) => {
      const k = zoom();
      regard = surLaCarte(regard);
      regard = surLaCarte([regard[0] - dx / k, regard[1] - dy / k]);
      viser();
    },
    zoomer: (pas) => {
      cran = Math.min(VUE.pres, Math.max(VUE.loin, VUE.ouverture * cran * CRAN ** pas)) / VUE.ouverture;
      viser();
    },
  });
  const porteurSous = (cible: EventTarget | null) => porteurs.get((cible as Element | null)?.closest<HTMLElement>('.pion[data-id], .gs-nom[data-id]')?.dataset.id ?? '');
  /** La chose que montre la case sous le point : un décor ne prend pas le pointeur, sa case si. */
  const viseeA = (ev: MouseEvent) => {
    const debout = porteurSous(ev.target);
    if (debout) return { case: debout.pos, id: debout.id };
    const c = caseSousLePoint(sol!, ...auPlateau(ev.clientX, ev.clientY), 0);
    const pose = [...porteurs.values()].find((p) => !p.personne && p.pos.x === c.x && p.pos.y === c.y);
    return pose ? { case: pose.pos, id: pose.id } : { case: { ...c, z: 0 }, id: undefined };
  };
  champ.addEventListener('click', (ev) => {
    if (!sol || parle || !meneur) return;
    if (marche?.attendue) return marche.finir();
    const { case: c, id } = viseeA(ev);
    const seuil = id === undefined && seuils.find((x) => x.pos.x === c.x && x.pos.y === c.y);
    if (seuil) return seuil.bouton.click();
    cliquer(c, id);
  });
  champ.addEventListener('pointermove', (ev) => {
    if (!sol || !meneur) return;
    const { id } = viseeA(ev);
    for (const el of racine.querySelectorAll<HTMLElement>('.gs-nom, .pion')) el.classList.toggle('vise', !!id && el.dataset.id === id);
  });
  const montrer = (ecran: Parameters<typeof poserLEcran>[1], { moment, au }: { moment: string; au: 'depart' | 'jeu' | 'fond' }) => {
    racine.hidden = false;
    racine.dataset.moment = moment;
    racine.classList.toggle('au-depart', au === 'depart');
    racine.classList.toggle('en-fond', au === 'fond');
    racine.classList.toggle('parle', parle);
    poserLEcran(pose, ecran);
  };
  return {
    cacher: () => { racine.hidden = true; },
    /** Assombrit la scène montrée derrière la page du groupe, ou la fenêtre qui s'ouvre sur le héros `heros` ; aucune scène
     *  montrée encore : rien. */
    enFond(ecran: { compagnie: VueDeLaCompagnie } | { heros: string | null }): void {
      if (!sol) return;
      montrer('compagnie' in ecran ? monterLeGabarit('compagnieDeScene', ecran.compagnie, dessins) : monterLeGabarit('fondDeScene', ecran, dessins), { moment: racine.dataset.moment ?? 'jour', au: 'fond' });
    },
    /** Joue `suite` quand la marche en cours arrive, sur-le-champ sans elle ; jamais si un autre geste l'interrompt. */
    aLArrivee: (suite: () => void) => { if (marche) marche.puis = suite; else suite(); },
    /** Montre la scène de `etat` et ce que la vue `v` en dit, le groupe marchant d'abord le long des cases `chemin`. */
    montrer(etat: Etat, v: VueDeLaGrandeScene, chemin: readonly { x: number; y: number; z: number }[] = []): void {
      const reste = marche?.arreter() ?? [];
      const arrivee = racine.hidden !== false || racine.classList.contains('au-depart');
      const vus = plateauEnVue(etat);
      const [chef] = vus;
      sol = poserLePas(plateau, { plateau: vus, marques: {}, terrain: terrainEnVue(etat), actif: null });
      porteurs = new Map(v.scene.porteurs.map((p) => [p.id, p]));
      for (const el of plateau.querySelectorAll<HTMLElement>('.pion')) {
        el.classList.toggle('abordable', porteurs.has(el.dataset.id!));
        el.classList.toggle('cle', !!porteurs.get(el.dataset.id!)?.cle);
        delete el.dataset.bulle;
      }
      noms.replaceChildren(...v.scene.porteurs.filter((p) => !estUnePorte(p)).map((p) => {
        // `cle` : c'est vers elle que mène le but.
        const el = boite(`gs-nom${p.cle ? ' cle' : ''}${p.personne ? '' : ' chose'}`);
        el.dataset.id = p.id;
        const ecrit = (balise: 'b' | 'small', textContent: string) => Object.assign(document.createElement(balise), { textContent });
        el.append(...(p.cle ? [Object.assign(document.createElement('i'), { className: 'gs-marque' })] : []), ecrit('b', p.nom), ...(p.role ? [ecrit('small', p.role)] : []));
        const { px, py, rang } = placeDuPion(sol!, p.pos.x, p.pos.y, 1, p.pos.z);
        const pion = vus.find((c) => c.id === p.id);
        el.style.left = `${px}px`;
        el.style.top = `${py - (pion ? hauteurDeLaFigurine(pion) + 16 : 40) * ECHELLE_DES_FIGURINES}px`;
        el.style.zIndex = String(rang);
        return el;
      }));
      plateau.append(noms);
      const [offertes, portes] = v.scene.conversation || v.fenetre ? [[], []] : [v.scene.sorties, v.scene.porteurs.filter(estUnePorte)];
      const pastille = (nom: string, dessous: string | null, bulle: string): HTMLButtonElement => {
        const bouton = Object.assign(document.createElement('button'), { type: 'button', className: 'gs-sortie' });
        const ecrit = (balise: 'b' | 'small' | 'i', textContent = '') => Object.assign(document.createElement(balise), { textContent });
        bouton.append(ecrit('i'), ecrit('b', nom), ...(dessous ? [ecrit('small', dessous)] : []));
        bouton.dataset.bulle = bulle;
        return bouton;
      };
      seuils = [
        ...offertes.map(({ nom, pos, depart }) => {
          const bouton = pastille(nom, precisionsDuDepart({ ...depart, vivres: null }).join(' · '), depart.refus ?? depart.geste);
          bouton.dataset.partir = depart.lieu;
          if (depart.refus !== null) bouton.setAttribute('aria-disabled', 'true');
          const { px, py } = placeDuPion(sol!, pos.x, pos.y, 1, pos.z);
          const seuil = boite('gs-seuil');
          Object.assign(seuil.style, { left: `${px}px`, top: `${py}px` });
          noms.append(seuil);
          return { bouton, pos, px, py };
        }),
        ...portes.map(({ id, nom, role, pos, cle }) => {
          const bouton = pastille(nom, role, role!);
          bouton.classList.add('porte', ...(cle ? ['cle'] : []));
          bouton.dataset.id = id;
          bouton.onclick = () => meneur && !marche?.attendue && cliquer(pos, id);
          const { px, py } = placeDuPion(sol!, pos.x, pos.y, 1, pos.z);
          return { bouton, pos, px, py: py - SEUIL.auDessus };
        }),
      ];
      sorties.replaceChildren(...seuils.map((x) => x.bouton));
      const parti = figures;
      const groupe = new Set(etat.party.map((h) => h.id));
      figures = new Map(vus.flatMap((c) => {
        if (!groupe.has(c.id) || !c.pos) return [];
        const { px, py, rang } = placeDuPion(sol!, c.pos[0], c.pos[1], c.empreinte, c.pos[2]);
        return [[c.id, [px, py, rang] as Pas]];
      }));
      const ou = chef?.pos ? `${etat.scene!.id}/${chef.pos.join()}` : '';
      const memeScene = ou.startsWith(`${meneur.split('/')[0]}/`);
      const poser = () => {
        const change = parle !== !!v.scene.conversation;
        parle = !!v.scene.conversation;
        const place = figures.get(chef?.id ?? '');
        if (place && (arrivee || change || ou !== meneur)) regard = [place[0], place[1]];
        champ.classList.toggle('tout-de-suite', arrivee || !memeScene);
        meneur = ou;
        montrer(monterLeGabarit('grandeScene', v, dessins), { moment: v.scene.moment, au: 'jeu' });
        racine.classList.toggle('sous-fenetre', v.fenetre);
        mesurerLePied();
        viser();
      };
      const cases = chemin.map((c): Pas => { const { px, py, rang } = placeDuPion(sol!, c.x, c.y, 1, c.z); return [px, py, rang]; });
      const depuis = parti.get(chef?.id ?? '');
      if (arrivee || !memeScene || cases.length < 2 || !depuis || typeof Worker === 'undefined' || matchMedia('(prefers-reduced-motion: reduce)').matches) return poser();
      const duMeneur = [depuis, ...reste, ...cases.slice(1)];
      // Les autres suivent la trace du meneur, chacun un peu plus loin derrière, puis prennent leur place autour de lui.
      const marcheurs = vus.filter((c) => figures.has(c.id)).map((c, i): Marcheur => ({
        el: garanti(plateau.querySelector<HTMLElement>(`.pion[data-id="${CSS.escape(c.id)}"]`), c.id, 'pion du groupe'),
        pas: i === 0 ? duMeneur : [parti.get(c.id) ?? depuis, ...duMeneur.slice(0, Math.max(1, duMeneur.length + 1 - 2 * i)), figures.get(c.id)!],
      }));
      viser();
      marcher(marcheurs, !!v.scene.conversation || v.fenetre, poser);
    },
    /** Montre le choix d'un personnage ou d'une origine, devant la scène `scene` où l'histoire commence. */
    montrerLeDepart(etat: Etat, ecran: { personnages: VueDesPersonnages } | { origines: VueDesOrigines }, scene: string): void {
      const document = garanti(etat.campaignDoc?.scenes.find((s) => s.id === scene), scene, 'scène d’une origine');
      const terrain = terrainDeLaScene(document, etat.catalogue);
      parle = false;
      meneur = '';
      porteurs = new Map();
      marche?.arreter();
      figures = new Map();
      seuils = [];
      noms.replaceChildren();
      sorties.replaceChildren();
      sol = poserLePas(plateau, { plateau: [], marques: {}, terrain, actif: null });
      const { x, y, largeur, hauteur } = sol.cadrage;
      regard = [x + largeur / 2, y + hauteur / 2];
      champ.classList.add('tout-de-suite');
      montrer('origines' in ecran ? monterLeGabarit('origines', ecran.origines, dessins) : monterLeGabarit('personnages', ecran.personnages, dessins), { moment: 'soir', au: 'depart' });
      viser();
    },
  };
}

/** Le jeu d'un clic du champ `verbe` sur la case ou la chose visée. */
export const jeuDuClicDeScene = (verbe: Appel['type']) => (cible: { x: number; y: number; z: number }, id?: string): Jeu => ({ type: verbe, args: id === undefined ? [cible] : [cible, id] });
