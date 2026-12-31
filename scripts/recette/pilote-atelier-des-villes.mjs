// Le pilote de l'Atelier des villes : il joue un lot de tracé (`<lot>.txt`) dans la page de l'Atelier, comme l'humain,
// sur la ville `--ville` du dépôt `--depot`, que la page écrit par sa file d'écriture. Le serveur est
// `hotes/godot/servir.mjs --web dist/atelier-des-villes --depot <racine>`, lancé comme processus ; le
// navigateur, le lanceur épinglé (`scripts/recette/navigateur.mjs`). Aucun serveur ni navigateur ne lui survit.
//
// Lot : un titre `<secteur> X Z L H` (secteur ouvert, centre et largeur du cadrage en mètres, hauteur de la fenêtre),
// puis, dans l'ordre des gestes :
//   cle <modèle> <points> / <toit> / <nom> / <tour>   une emprise tracée sur le modèle des nouveaux murs <modèle> ;
//   > cle x,y|#rang [x,yl …] x,y                       le sommet de l'emprise `cle`, pris sous un point ou à son rang
//                                                      dans le contour, tiré jusqu'au dernier point ; les points `l`
//                                                      qui le précèdent prennent la référence, oubliée ensuite ;
//   / cle neuve [x,yl …] x,y x,y / <toit> / <nom> / <tour>
//                                                      l'emprise `cle` coupée d'un mur à l'autre ; la part à gauche du
//                                                      trait naît sous la clé `neuve`, avec son toit, son nom, sa tour ;
//   ^ cle <toit> / <nom> / <tour>                      l'emprise `cle`, coupée ou déjà présente, habillée ; ses valeurs
//                                                      s'y règlent, et non à sa naissance ;
//   - cle                                            l'emprise `cle` supprimée (une cour découpée dans l'îlot) ;
//   = cle chemin=valeur …                              les valeurs de l'emprise `cle`, réglées au formulaire ; un choix
//                                                      s'écrit par sa valeur au schéma (`false`, `clay`), une valeur
//                                                      refusée se rejoue après les autres ;
//   desencombrer                                       les ajouts logés chez un voisin, retirés de toute la ville ;
//   habiller <secteur> …                               les maisons ordinaires de chaque secteur, habillées selon leur métier ;
//   niveler <secteur> …                                les toits de biais de chaque secteur, remis de niveau ;
//   degager <secteur> …                                les décors de chaque secteur pris dans un mur, écartés ;
//   maconner <secteur> …                               les maisons de pierre de chaque secteur, renforcées ;
//   garnir <secteur> …                                 les places vides de chaque secteur, garnies ;
//   devant <maison> …                                  le devant de chaque maison, refait selon son métier ;
//   planter <sol> <décor> <dehors|dedans|rangs> <pas> <écart>
//                                                      le décor répété au bord du sol tracé `sol`, ou en rangs dessus, en mètres ;
//   * …                                                le dedans et la façade d'une maison présente, en mètres du
//                                                      relevé : `scripts/recette/pilote-atelier-dedans.mjs`.
// Points en pixels de la vue, ou en mètres du relevé sous le suffixe `m`, suffixés `s` (Maj), `l` (Alt, référence), `a`,
// `r`, `p` ; marqueurs `b` (fermer), `o`
// (effacer la référence), `q` (rectangle orienté). Toit : `p a b` (pignon), `c a b` (croupes), `t sommet` (pans
// autour d'un sommet), `libres` (sans toit posé par le lot), ou `- [h] [pierre] [bois]` pour une clôture. Tour :
// `p|c fût flèche x,y x,y`.
// L'id d'une emprise : la paire `= cle id=<id>`, sinon `cle` si elle commence par `lieu-`, sinon `<secteur>-<cle>`.
// Garde de rejeu : les ids du lot sont comparés à la ville avant tout geste ; présents, le lot est refusé, ou, avec
// `--remplacer`, leurs emprises sont supprimées dans la page avant de jouer le lot, qui les recrée depuis lui seul. Une
// emprise présente qui porte des ajouts, un portail ou un intérieur refuse le lot, même avec `--remplacer`. En fin de
// lot, les emprises du secteur du titre que le lot ne porte pas s'impriment, hors des ids libres de l'Atelier.
//
// Usage : node scripts/recette/pilote-atelier-des-villes.mjs --ville=<id> --depot=<racine> [--remplacer]
//           [--continuer] [--mode=plan|grille|murs|examen] [--sortie=<dossier>] [--navigateur=<exécutable>] <lot.txt>
// `--continuer` saute un geste du dedans que l'Atelier refuse, écrit les autres, et sort en erreur avec la liste des refus ;
// une page en panne arrête le lot.
// `--navigateur` trace dans un Chromium de la machine, où le lanceur épinglé n'est pas installé ; ses captures ne s'opposent
// à aucun étalon.
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { chromium } from 'playwright';
import { lancerLeNavigateurEpingle } from './navigateur.mjs';
import { dedansDeLaPage, lireLeGesteDuDedans } from './pilote-atelier-dedans.mjs';

const RACINE = fileURLToPath(new URL('../..', import.meta.url));
const MODES = ['plan', 'grille', 'murs', 'examen'];
/** Les mètres d'une case de la page, qui embarque les semences du dépôt. */
const METRES_PAR_CASE = JSON.parse(readFileSync(join(RACINE, 'src/data/semences-de-scene.json'), 'utf8')).metresPerTile;

class RefusDuLot extends Error {}

/** Les points `texte` d'une trace : `[x, y, suffixe]`, ou `[0, 0, marqueur]`. */
function points(texte) {
  if (!texte.trim()) return [];
  return texte.trim().split(/ +/).map((x) => {
    if (['b', 'o', 'q'].includes(x)) return [0, 0, x];
    const lu = x.match(/^(\d+(?:\.\d+)?),(\d+(?:\.\d+)?)([rlaspm]*)$/);
    if (!lu) throw new RefusDuLot(`point illisible : ${x}`);
    return [Number(lu[1]), Number(lu[2]), lu[3]];
  });
}

/** Le toit `texte` d'une emprise du lot : sa forme et ses points. */
function lireLeToit(texte) {
  const [forme, ...faite] = texte.split(/ +/);
  return { forme, faite };
}

/** La tour `texte` d'une emprise du lot, en mots ; nulle sans texte. */
const lireLaTour = (texte) => (texte ? texte.split(/ +/) : null);

/** Le lot `texte` lu entier : son titre, ses gestes dans l'ordre et l'id de chaque emprise ; deux emprises au même id
 *  le refusent. */
function lireLeLot(texte) {
  const [titre, ...lignes] = texte.split('\n').map((l) => l.trim()).filter((l) => l && !l.startsWith('#'));
  const [secteur, X, Z, L, H] = (titre ?? '').split(/ +/);
  if (!secteur || [X, Z, L, H].some((v) => !Number.isFinite(Number(v)))) throw new RefusDuLot(`titre illisible : « ${titre ?? ''} » (attendu : <secteur> X Z L H)`);
  const valeurs = new Map();
  for (const l of lignes.filter((l) => l.startsWith('='))) {
    const [, cle, ...paires] = l.split(/ +/);
    const lues = paires.map((p) => {
      const i = p.indexOf('=');
      if (i < 1) throw new RefusDuLot(`valeur illisible : ${p} (ligne « ${l} »)`);
      return [p.slice(0, i), p.slice(i + 1)];
    });
    valeurs.set(cle, [...(valeurs.get(cle) ?? []), ...lues]);
  }
  const gestes = lignes.filter((l) => !l.startsWith('=')).map((l) => {
    if (l.startsWith('*')) return lireLeGesteDuDedans(l, (raison) => { throw new RefusDuLot(raison); });
    if (l.startsWith('>')) {
      const [, cle, de, ...suite] = l.split(/ +/), references = points(suite.join(' ')), vers = references.pop();
      if (!vers || references.some(([, , m]) => m !== 'l')) throw new RefusDuLot(`glisser illisible : « ${l} »`);
      return { sorte: 'tirer', cle, de: /^#\d+$/.test(de) ? Number(de.slice(1)) : points(de)[0], references, vers };
    }
    if (l === 'desencombrer') return { sorte: 'desencombrer' };
    const parSecteur = l.match(/^(habiller|maconner|niveler|degager|garnir) +(.+)$/);
    if (parSecteur) return { sorte: 'garnirLesSecteurs', bouton: parSecteur[1], secteurs: parSecteur[2].split(/ +/) };
    if (l.startsWith('devant ')) return { sorte: 'refaireLesDevants', maisons: l.split(/ +/).slice(1) };
    if (l.startsWith('planter ')) {
      const [, sol, decor, disposition, pas, ecart] = l.split(/ +/);
      if (!(Number(pas) > 0) || !(Number(ecart) >= 0)) throw new RefusDuLot(`plantation illisible : « ${l} »`);
      return { sorte: 'planter', sol, decor, disposition, pas, ecart };
    }
    if (/^- \S+$/.test(l)) return { sorte: 'supprimer', cle: l.slice(2) };
    if (l.startsWith('^')) {
      const [tete, nom = '', tour = ''] = l.slice(1).split('/').map((t) => t.trim()), [cle, ...toit] = tete.split(/ +/);
      return { sorte: 'habiller', cle, toit: lireLeToit(toit.join(' ')), nom, tour: lireLaTour(tour), valeurs: valeurs.get(cle) ?? [] };
    }
    const coupe = l.startsWith('/');
    const [tete, toit = '', nom = '', tour = ''] = (coupe ? l.slice(1) : l).split('/').map((t) => t.trim());
    const [premier, second, ...trace] = tete.split(/ +/);
    const reste = { points: points(trace.join(' ')), toit: lireLeToit(toit), nom, tour: lireLaTour(tour) };
    if (!coupe) return { sorte: 'tracer', cle: premier, modele: second, ...reste };
    if (reste.points.length < 2 || reste.points.slice(0, -2).some(([, , m]) => m !== 'l')) throw new RefusDuLot(`coupe illisible : « ${l} »`);
    return { sorte: 'couper', cle: second, de: premier, ...reste };
  });
  const habilles = new Set(gestes.filter((g) => g.sorte === 'habiller').map((g) => g.cle));
  const traces = gestes.filter((g) => g.sorte === 'tracer' || g.sorte === 'couper');
  for (const t of traces) {
    const paire = (valeurs.get(t.cle) ?? []).find(([chemin]) => chemin === 'id');
    t.id = paire ? paire[1] : t.cle.startsWith('lieu-') ? t.cle : `${secteur}-${t.cle}`;
    t.valeurs = habilles.has(t.cle) ? [] : (valeurs.get(t.cle) ?? []).filter(([chemin]) => chemin !== 'id');
  }
  const cles = new Set([...traces.map((t) => t.cle), ...habilles]);
  for (const cle of valeurs.keys()) if (!cles.has(cle)) throw new RefusDuLot(`valeurs de « ${cle} », qu'aucune ligne du lot ne trace ni n'habille`);
  const vus = new Map();
  for (const t of traces) {
    if (vus.has(t.id)) throw new RefusDuLot(`id ${t.id} donné deux fois, par les clés ${vus.get(t.id)} et ${t.cle}`);
    vus.set(t.id, t.cle);
  }
  return { secteur, cadrage: { x: Number(X), z: Number(Z), largeur: Number(L), hauteur: Number(H) }, gestes, traces };
}

/** Le serveur du dépôt `depot`, lancé comme processus, et l'adresse qu'il imprime. */
async function lancerLeServeur(depot) {
  const serveur = spawn(process.execPath, ['hotes/godot/servir.mjs', '--web', 'dist/atelier-des-villes', '--depot', depot],
    { cwd: RACINE, stdio: ['ignore', 'pipe', 'inherit'] });
  const origine = await new Promise((ok, ko) => {
    serveur.stdout.once('data', (b) => ok(String(b).trim().replace(/\/$/, '')));
    serveur.once('exit', (code) => ko(new Error(`le serveur du dépôt est sorti avant d'écouter (code ${code})`)));
  });
  return { serveur, origine };
}

/** La ville `id`, lue par `GET villes/<id>` : son repère du relevé, et chaque emprise par son id, avec son secteur. */
async function lireLaVille(origine, id) {
  const r = await fetch(`${origine}/villes/${encodeURIComponent(id)}`);
  if (!r.ok) throw new Error(`lecture de la ville ${id} : ${r.status} ${await r.text()}`);
  const { ville } = await r.json();
  return {
    repere: { ...ville.scene.origineDuReleve, m: METRES_PAR_CASE },
    emprises: new Map(ville.secteurs.flatMap((s) => s.emprises.map((e) => [e.id, { secteur: s.id, emprise: e, batiment: s.batiments?.find((b) => b.emprises.includes(e.id)) }]))),
  };
}

/** Les touches tenues pendant un clic de suffixe `m`. */
const touches = (m) => [...(m ?? '')].filter((v) => v !== 'm').map((v) => ({ s: 'Shift', l: 'Alt' })[v] ?? v);

/** Les gestes de la page `p` : points, outils, refus, champs du formulaire. */
function gestesDeLaPage(p, zone) {
  const texteDeLaBarre = () => p.locator('footer [role=status]').innerText();
  async function refus(quoi) {
    if (await p.locator('[role=status].ae-erreur').count()) throw new Error(`${quoi} : ${await texteDeLaBarre()}`);
  }
  async function finDuGeste(quoi) {
    await refus(quoi);
    if (await p.locator('.ae-plan').getAttribute('data-mode') !== 'choisir') throw new Error(`${quoi} : geste inachevé · ${await texteDeLaBarre()}`);
  }
  /** Le pixel de la zone où tombe le point `[x, y, m]` d'une trace. */
  async function pixel([x, y, m]) {
    if (!m?.includes('m')) return [x, y];
    const [gauche, haut, largeur] = (await p.locator('.ae-sol').getAttribute('viewBox')).split(' ').map(Number), k = zone.width / largeur;
    return [((x - zone.repere.x) / zone.repere.m - gauche) * k, ((y - zone.repere.z) / zone.repere.m - haut) * k];
  }
  async function point([x, y, m]) {
    if (m === 'b') return p.keyboard.press('b');
    if (m === 'o') return p.locator('[data-oublier]').click({ timeout: 2000 });
    if (m === 'q') return;
    const keys = touches(m);
    for (const k of keys) await p.keyboard.down(k);
    const [a, b] = await pixel([x, y, m]);
    await p.mouse.click(zone.x + a, zone.y + b);
    for (const k of keys) await p.keyboard.up(k);
  }
  const outil = (o) => p.locator(`[data-outil="${o}"]`).click({ timeout: 3000 });
  /** Règle la valeur `valeur` au champ du formulaire de chemin `chemin` (`a.b.c`), un geste, comme l'humain. */
  async function regler(quoi, chemin, valeur) {
    const id = `valeur/${chemin.split('.').join('/')}`;
    const saisie = p.locator(`form[data-id="${id}"]`);
    if (await saisie.count()) {
      await saisie.locator('input, textarea').first().fill(valeur);
      await saisie.locator('[data-a="formulaire"]').click();
    } else {
      const choix = p.locator([valeur, JSON.stringify(valeur)].map((v) => `[data-id=${JSON.stringify(`${id}/${v}`)}]`).join(', '));
      if (!(await choix.count())) {
        const offerts = await p.locator(`[data-id^="${id}/"]`).evaluateAll((els) => els.map((el) => el.dataset.id));
        throw new Error(`${quoi} : ni champ « ${chemin} » ni choix « ${valeur} » au formulaire${offerts.length ? `, qui offre ${offerts.join(' ; ')}` : ''}`);
      }
      await choix.click();
    }
    await refus(`${quoi} ${chemin}=${valeur}`);
  }
  return { point, pixel, outil, refus, finDuGeste, regler };
}

/** Trace l'emprise `t` du lot dans la page `p` sous son id, puis l'habille. */
async function tracer(p, zone, t) {
  const { point, outil, refus, finDuGeste } = gestesDeLaPage(p, zone);
  await p.locator('[data-modele]').selectOption(t.modele, { timeout: 2000 });
  await p.locator('[data-id-neuf]').fill(t.id);
  const rectangle = t.points[0]?.[2] === 'q';
  await outil(rectangle ? 'rectangle' : 'murs');
  for (const v of t.points) await point(v);
  if (rectangle) { await refus(t.id); await p.keyboard.press('Escape'); }
  else if (t.points.at(-1)?.[2] !== 'b') await p.keyboard.press('Enter');
  await finDuGeste(t.id);
  const choisie = await p.locator('[data-choix]').inputValue();
  if (choisie !== t.id) throw new Error(`${t.id} : la sélection porte « ${choisie} » · ${await p.locator('footer [role=status]').innerText()}`);
  await habiller(p, zone, t);
}

/** Choisit l'emprise d'id `id` dans la page `p`, sous le cadrage du lot. */
async function choisir(p, id) {
  await p.locator('[data-choix]').selectOption(id, { timeout: 2000 });
  await p.locator('[data-cadrer]').click();
}

/** Supprime l'emprise d'id `id` dans la page `p`. */
async function supprimer(p, id) {
  await p.locator('[data-choix]').selectOption(id);
  await p.locator('[data-supprimer]').click();
  if (await p.locator('[data-choix]').inputValue() === id) throw new Error(`${id} : suppression refusée · ${await p.locator('footer [role=status]').innerText()}`);
}

/** Coupe l'emprise d'id `de` dans la page `p` ; la part neuve `t` reçoit son toit, sa tour, son nom et ses valeurs. */
async function couper(p, zone, de, t) {
  const { point, outil, refus } = gestesDeLaPage(p, zone);
  await choisir(p, de);
  await p.locator('[data-id-neuf]').fill(t.id);
  await outil('couper');
  for (const v of t.points) await point(v);
  await refus(t.id);
  if (await p.locator('[data-id-neuf]').inputValue()) throw new Error(`${t.id} : coupe inachevée · ${await p.locator('footer [role=status]').innerText()}`);
  await p.keyboard.press('Escape');
  await choisir(p, t.id);
  await habiller(p, zone, t);
}

/** Pose le toit `toit` de l'emprise choisie dans la page `p`, d'id `id`. */
async function couvrir(p, zone, id, { forme, faite }) {
  const { point, outil, finDuGeste, regler } = gestesDeLaPage(p, zone);
  if (forme === '-') {
    const [h, pierre, bois] = faite;
    for (const [chemin, valeur] of [['batisseur.h', h], ['batisseur.pierre', pierre], ['batisseur.bois', bois]]) if (valeur) await regler(id, chemin, valeur);
  } else if (forme === 't') {
    if (!(await p.locator('[data-avance]').evaluate((el) => el.open))) await p.locator('[data-avance] summary').click();
    await outil('pans');
    const sommet = points(faite.join(' '))[0];
    const sommets = await sommetsChoisis(p, zone);
    for (let i = 0; i < sommets.length; i++) {
      await p.locator('[name=ae-hauteur][value="0"]').check();
      for (const j of [i, (i + 1) % sommets.length]) await point([...sommets[j], 'a']);
      await p.locator('[name=ae-hauteur][value="1"]').check();
      await point([sommet[0], sommet[1], sommet[2].includes('m') ? 'am' : 'a']);
      await p.keyboard.press('Enter');
    }
    await p.locator('[data-valider]').click({ timeout: 3000 });
  } else if (forme === 'p' || forme === 'c') {
    await outil(forme === 'p' ? 'pignon' : 'croupes');
    const [a, b] = points(faite.join(' '));
    await point(a); await point(b);
  } else if (forme !== 'libres') throw new Error(`${id} : toit inconnu « ${forme} »`);
  await finDuGeste(id);
}

/** Donne à l'emprise choisie dans la page `p` le toit, la tour, le nom et les valeurs de `t`. */
async function habiller(p, zone, t) {
  const { point, outil, finDuGeste, regler } = gestesDeLaPage(p, zone);
  await couvrir(p, zone, t.id, t.toit);
  if (t.tour) {
    const [coiffe, fut, fleche, ...coins] = t.tour;
    await outil('tourelle');
    await p.locator('[data-coiffe]').selectOption({ c: 'coupole', f: 'cheminee' }[coiffe] ?? 'poivriere');
    await p.locator('[data-fut]').fill(fut);
    await p.locator('[data-fleche]').fill(fleche);
    for (const c of points(coins.join(' '))) await point(c);
    await finDuGeste(t.id);
  }
  if (t.nom) await regler(t.id, 'label', t.nom);
  let restantes = t.valeurs;
  while (restantes.length) {
    const refusees = [], motifs = [];
    for (const [chemin, valeur] of restantes) await regler(t.id, chemin, valeur).catch((e) => { refusees.push([chemin, valeur]); motifs.push(e); });
    if (refusees.length === restantes.length) throw motifs[0];
    restantes = refusees;
  }
}

/** Les sommets de l'emprise choisie dans la page `p`, en pixels de la zone `zone`. */
async function sommetsChoisis(p, zone) {
  const plan = await p.locator('.ae-plan').boundingBox();
  return (await p.locator('.ae-dessin polygon.ae-choisi').getAttribute('points')).trim().split(/ +/)
    .map((v) => v.split(',').map(Number)).map(([x, y]) => [plan.x - zone.x + x, plan.y - zone.y + y]);
}

/** Tire, dans la page `p`, un sommet de l'emprise d'id `id`, pris au point ou au rang `de`, jusqu'au point `vers`, guidé
 *  par les références `references`. */
async function tirer(p, zone, id, { de: depart, references, vers }) {
  const { point, pixel, finDuGeste } = gestesDeLaPage(p, zone);
  await choisir(p, id);
  for (const r of references) await point(r);
  const de = typeof depart === 'number' ? (await sommetsChoisis(p, zone))[depart] : await pixel(depart), au = await pixel(vers);
  if (!de) throw new RefusDuLot(`${id} : aucun sommet de rang ${depart}`);
  const vue = await p.locator('.ae-sol').getAttribute('viewBox');
  const keys = touches(vers[2]);
  await p.mouse.move(zone.x + de[0], zone.y + de[1]);
  await p.mouse.down();
  for (const k of keys) await p.keyboard.down(k);
  await p.mouse.move(zone.x + au[0], zone.y + au[1], { steps: 5 });
  await p.mouse.up();
  for (const k of keys) await p.keyboard.up(k);
  if (await p.locator('.ae-sol').getAttribute('viewBox') !== vue) throw new Error(`${id} : aucun sommet de l'emprise sous ${de.join(',')}`);
  await finDuGeste(id);
  if (references.length) await p.locator('[data-oublier]').click({ timeout: 2000 });
}

/** La capture du mode `mode` dans le dossier `sortie`, sous le nom du lot `nom`. */
async function capturer(p, mode, sortie, nom, premier) {
  if (mode === 'examen') {
    await p.locator('[data-choix]').selectOption(premier);
    await p.locator('[data-voir]').click();
    await p.waitForSelector('.apercu-du-trace canvas, .apercu-du-trace [role=alert]', { timeout: 45000 });
    if (await p.locator('.apercu-du-trace [role=alert]').count()) throw new Error((await p.locator('.apercu-du-trace [role=alert]').innerText()).slice(0, 500));
    await p.waitForFunction(() => !!globalThis.immersion, undefined, { timeout: 35000 });
    for (const [titre, f] of [['Survol', 'toit'], ['Autre versant', 'rue'], ['À pied', 'pied']]) {
      if (f !== 'toit') await p.getByText(titre, { exact: true }).first().click({ timeout: 45000, force: true });
      await p.waitForTimeout(1100);
      await p.screenshot({ path: join(sortie, `${nom}-${f}.jpg`), quality: 96, timeout: 65000 });
    }
    return;
  }
  if (mode !== 'plan') await p.locator('[data-toits]').uncheck();
  if (mode === 'grille') {
    await p.locator('[data-murs]').uncheck();
    await p.locator('.ae-sol').evaluate((svg) => {
      const [x, y, w, h] = svg.getAttribute('viewBox').split(' ').map(Number);
      const k = w / svg.clientWidth;
      let g = '';
      for (let i = 0; i < 2; i++) {
        const l = i ? y : x, o = i ? 863 : 1050;
        for (let j = Math.ceil(l * 2 + o); j < o + 2 * (l + (i ? h : w)); j++) {
          const t = (j - o) / 2;
          g += `<path d="${i ? `M${x} ${t}h${w}` : `M${t} ${y}v${h}`}" stroke="${j % 5 ? '#6ed0cc' : '#ff5622'}" opacity="${j % 5 ? 0.28 : 0.8}" stroke-width="${k}"/>`;
          if (j % 5 === 0) g += `<text x="${i ? x + 3 * k : t + 2 * k}" y="${i ? t - 3 * k : y + 18 * k}" font-size="${15 * k}" fill="white" stroke="black" stroke-width="${2 * k}" paint-order="stroke">${j}</text>`;
        }
      }
      svg.insertAdjacentHTML('beforeend', g);
    });
  }
  await p.mouse.move(1510, 230);
  await p.waitForTimeout(300);
  await (mode === 'grille' ? p.locator('.ae-plan') : p).screenshot({ path: join(sortie, `${nom}.jpg`), quality: 96, timeout: 65000 });
}

/** Ce qu'un geste attend d'un bouton ou d'un champ avant d'être refusé, en ms. */
const ATTENTE_D_UN_GESTE_MS = 30_000;

async function principal() {
  const { values: o, positionals: [chemin] } = parseArgs({
    allowPositionals: true,
    options: { ville: { type: 'string' }, depot: { type: 'string' }, remplacer: { type: 'boolean', default: false }, continuer: { type: 'boolean', default: false }, mode: { type: 'string' }, sortie: { type: 'string' }, navigateur: { type: 'string' } },
  });
  if (!o.ville || !o.depot || !chemin) throw new RefusDuLot('--ville=<id>, --depot=<racine> et le lot sont exigés, sans défaut ; --depot=. trace la ville du dépôt');
  if (o.mode && (!MODES.includes(o.mode) || !o.sortie)) throw new RefusDuLot(`--mode vaut ${MODES.join(', ')}, avec --sortie=<dossier>`);
  const lot = lireLeLot(readFileSync(chemin, 'utf8'));
  const nom = basename(chemin).replace(/\.txt$/, '');
  const { serveur, origine } = await lancerLeServeur(resolve(o.depot));
  let navigateur;
  try {
    const { emprises: lues, repere } = await lireLaVille(origine, o.ville);
    const presents = lot.traces.filter((t) => lues.has(t.id));
    const ou = (t) => `${t.id} (secteur ${lues.get(t.id).secteur})`;
    if (presents.length && !o.remplacer)
      throw new RefusDuLot(`ids du lot déjà dans la ville, rien n'est écrit (--remplacer les retire) : ${presents.map(ou).join(', ')}`);
    const ornees = presents.filter((t) => lues.get(t.id).emprise.ajouts?.length || lues.get(t.id).emprise.batisseur?.portailVers || lues.get(t.id).batiment);
    if (ornees.length) {
      const detail = (t) => {
        const { emprise: { ajouts = [], batisseur }, batiment } = lues.get(t.id);
        const parType = Object.entries(Object.groupBy(ajouts, (a) => a.type)).map(([type, l]) => `${l.length} ${type}`);
        return `${ou(t)} : ${[...parType, ...(batisseur?.portailVers ? ['un portail'] : []), ...(batiment ? ['un intérieur'] : [])].join(', ')}`;
      };
      throw new RefusDuLot(`emprises présentes ornées depuis l'Atelier, que le lot ne recrée pas, rien n'est écrit : ${ornees.map(detail).join(' ; ')}`);
    }
    navigateur = o.navigateur ? await chromium.launch({ headless: true, executablePath: o.navigateur }) : await lancerLeNavigateurEpingle({ headless: true });
    const p = await navigateur.newPage({ viewport: { width: 1540, height: lot.cadrage.hauteur } });
    p.setDefaultTimeout(ATTENTE_D_UN_GESTE_MS);
    let panne;
    p.on('pageerror', (e) => { panne ??= e.message.slice(0, 600); console.log(panne); });
    p.on('dialog', (d) => d.accept());
    let cadre = false;
    await p.route(`${origine}/**/atelier.json`, async (r) => {
      cadre = true;
      const plan = await (await r.fetch()).json();
      await r.fulfill({ json: { ...plan, centre: { x: lot.cadrage.x, z: lot.cadrage.z }, largeur: lot.cadrage.largeur } });
    });
    await p.goto(`${origine}/index.html?ville=${encodeURIComponent(o.ville)}`);
    await p.waitForSelector('body[data-pret="oui"], .erreur-de-planche', { state: 'attached', timeout: 60000 });
    if (await p.locator('.erreur-de-planche').count()) throw new Error(await p.locator('.erreur-de-planche').innerText());
    if (!cadre) throw new RefusDuLot(`la ville ${o.ville} n'a pas de relevé (releve/atelier.json) : le cadrage du titre ne s'y pose pas`);
    const zone = { ...await p.locator('.ae-sol').boundingBox(), repere };
    for (const t of presents) {
      await supprimer(p, t.id);
      console.log(`retiré : ${ou(t)}`);
    }
    if (presents.length) await p.locator('[data-cadrer]').click();
    await p.locator('[data-secteur-ouvert]').fill(lot.secteur);
    await p.locator('[data-secteur-ouvert]').dispatchEvent('change');
    const idDe = new Map(lot.traces.map((t) => [t.cle, t.id]));
    const dedans = dedansDeLaPage(p, repere, gestesDeLaPage(p, zone), o.sortie && resolve(o.sortie));
    const refuses = [];
    let manque = false;
    for (const g of lot.gestes) {
      if (g.sorte === 'dedans') {
        // Ce qui devait agir sur un meuble resté introuvable n'agit sur rien.
        if (manque && ['retirer', 'remplacer'].includes(g.geste)) { refuses.push(`« ${g.ligne} » : rien n'est pris`); continue; }
        try {
          await dedans.jouer(g);
          manque = false;
          console.log(g.ligne);
        } catch (e) {
          if (!o.continuer) throw e;
          if (panne) throw new Error(`la page est en panne, le lot s'arrête à « ${g.ligne} » : ${panne}`, { cause: e });
          manque = g.geste === 'prendre';
          refuses.push(e.message.replace(/\nCall log:[\s\S]*/, ''));
          console.log(`refusé : ${g.ligne} : ${refuses.at(-1).split('\n')[0]}`);
          await p.keyboard.press('Escape');
        }
        continue;
      }
      if (g.sorte === 'desencombrer') {
        await p.locator('[data-desencombrer]').click({ timeout: 120_000 });
        console.log(await p.locator('footer [role=status]').innerText());
        continue;
      }
      if (g.sorte === 'planter') {
        await p.locator('[data-outil="sol"]').click();
        await p.locator('[data-sols]').selectOption(g.sol);
        await p.locator('[data-decor-a-planter]').selectOption(g.decor);
        await p.locator('[data-disposition]').selectOption(g.disposition);
        await p.locator('[data-pas-des-pieds]').fill(g.pas);
        await p.locator('[data-ecart-des-pieds]').fill(g.ecart);
        await p.locator('[data-planter]').click({ timeout: 120_000 });
        await gestesDeLaPage(p, zone).refus(`planter ${g.sol}`);
        console.log(await p.locator('footer [role=status]').innerText());
        await p.locator('[data-outil="choisir"]').click();
        continue;
      }
      if (g.sorte === 'refaireLesDevants') {
        for (const maison of g.maisons) {
          await choisir(p, maison);
          await p.locator('[data-devant]').click({ timeout: 120_000 });
          await gestesDeLaPage(p, zone).refus(`devant ${maison}`);
          console.log(await p.locator('footer [role=status]').innerText());
        }
        continue;
      }
      if (g.sorte === 'garnirLesSecteurs') {
        const ouvrir = async (secteur) => {
          await p.locator('[data-secteur-ouvert]').fill(secteur);
          await p.locator('[data-secteur-ouvert]').dispatchEvent('change');
        };
        for (const secteur of g.secteurs) {
          await ouvrir(secteur);
          await p.locator(`[data-${g.bouton}]`).click({ timeout: 120_000 });
          await gestesDeLaPage(p, zone).refus(`${g.bouton} ${secteur}`);
          console.log(await p.locator('footer [role=status]').innerText());
        }
        await ouvrir(lot.secteur);
        continue;
      }
      const id = idDe.get(g.cle) ?? g.cle;
      if (g.sorte === 'tirer') await tirer(p, zone, id, g);
      else if (g.sorte === 'couper') await couper(p, zone, idDe.get(g.de) ?? g.de, g);
      else if (g.sorte === 'supprimer') { await supprimer(p, id); await p.locator('[data-cadrer]').click(); }
      else if (g.sorte === 'habiller') { await choisir(p, id); await habiller(p, zone, { ...g, id }); }
      else await tracer(p, zone, g);
      console.log(`${{ tirer: 'tiré', couper: 'coupé', habiller: 'habillé', supprimer: 'supprimé', tracer: 'tracé' }[g.sorte]} : ${id}`);
    }
    for (const s of await dedans.signalements()) console.log(`signalé : ${s}`);
    try {
      await p.waitForSelector('footer[data-ecriture="a-jour"]', { timeout: 30000 });
    } catch {
      throw new Error(`écriture inachevée : ${await p.locator('[data-texte-ecriture]').innerText()}`);
    }
    const { emprises: apres } = await lireLaVille(origine, o.ville);
    const duLot = new Set(lot.traces.map((t) => t.id));
    const libre = new RegExp(`^${lot.secteur.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}-(batiment|cloture)-\\d+$`);
    const restes = [...apres].filter(([id, { secteur }]) => secteur === lot.secteur && !duLot.has(id) && !libre.test(id)).map(([id]) => id);
    if (duLot.size && restes.length) console.log(`emprises du secteur ${lot.secteur} hors du lot : ${restes.join(', ')}`);
    if (o.mode) await capturer(p, o.mode, resolve(o.sortie), nom, lot.traces[0]?.id ?? lot.gestes[0].cle ?? await p.locator('[data-choix]').inputValue());
    console.log(`lot ${nom} écrit : ${lot.traces.length} emprises tracées dans le secteur ${lot.secteur}`);
    if (refuses.length) throw new RefusDuLot(`${refuses.length} gestes du dedans sautés, le reste est écrit\n${refuses.join('\n')}`);
  } finally {
    await navigateur?.close();
    serveur.kill();
  }
}

try {
  await principal();
} catch (erreur) {
  console.error(erreur instanceof RefusDuLot ? `lot refusé : ${erreur.message}` : erreur);
  process.exitCode = 1;
}
