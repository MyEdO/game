/**
 * L'ÉCRAN DE LA CARTE DU MONDE DES PIONS (MyEdO/game#5858) : la carte du monde plein écran, son sol (`dessinerLeSol`)
 * dessiné une fois, ses lieux (`dessinerLaCarte`), ses compagnies en pions et leurs trajets (`dessinerLesCompagnies`)
 * redessinés à chaque cran, les noms au corps que le plan leur donne pour sa boîte (`Plan.ecran`), quelle que soit la
 * taille de l'écran, et par-dessus les pions ; par-dessus, la scène d'un lieu du kit (`ecran({ classe: 'lieu' })`) : le
 * cartouche de l'écran, les ronds des panneaux du projet, le panneau du choix du joueur (une compagnie, un lieu, ou un
 * panneau du projet), à gauche le panneau du projet qui s'y tient (`aGauche`), la mini-carte et son cadre de vue, le zoom, le geste du coin (l'appel du projet) et le socle,
 * chaque compagnie en carte.
 *
 * On la glisse au pointeur, on la rapproche à la molette (`reconnaitreLesGestes`), au double clic, au clavier (flèches, + et −, Échap) et aux
 * ronds du zoom, chaque changement de cran glissé d'une fenêtre à l'autre ; un clic sur un pion, une carte du socle ou
 * un lieu le choisit (une sortie, le lieu où elle mène, `lieuDesigne`, MyEdO/game#7300), un clic dans le vide le lâche ; la mini-carte recentre la vue. Un geste du projet (`data-…` de son
 * appel, de ses panneaux, de ses rencontres, et l'appel du noyau qui entre dans une ville par son symbole ou sort de
 * son plan, `data-jeu`, MyEdO/game#4277) n'est pas lu ici : le projet l'écoute sur la même racine, puis redessine
 * l'écran, ses pions glissés de leur ancienne position à la nouvelle quand il le demande.
 */
import {
  bornerLaVue, dessinerLaCarte, dessinerLeSol, styleDeLaTeinte, viewBoxDeLaVue, VUE_D_ENSEMBLE, type DessinsDeLaCarte, type MondeAMontrer, type VueDeLaCarte,
} from './carte';
import {
  dessinerLesCompagnies, ecuDuPlan,
  type CompagnieAMontrer, type RencontreAMarquer,
} from './compagnies';
import { contracter, t } from '../../src/i18n';
import { ajusterLaScene, cadreA, CADRES, ecran, place, PLACES_SUR_LA_SURFACE } from '../kit/ecran';
import { accesALaVisite, accesDuJoueur, filtrerLesDomaines, nomDeLaFiche, registreDesDomaines, type Consultation, type Registre } from '../kit/domaines';
import { cliquerAuClavier, joue, lieuDesigne, pointsAuCadre } from '../kit/elements';
import { carte, cartouche } from '../kit/figures';
import { reconnaitreLesGestes } from '../kit/gestes';
import {
  cadre,
  croix,
  esc,
  gesteEnRond,
  jauge,
  plaque,
  reposerLesRondsDuZoom,
  rond,
  rondsDuZoom,
  type Apercu,
  type DessinDIcone,
  type GesteEnRond,
} from '../kit/kit';
import { defilerAuPied, ligneDeListe, puce } from '../kit/listes';
import { glose, ligne, rubrique } from '../kit/textes';
import { piedsDesPions, pointDeLaCompagnie, pointDeLEndroit, quandDuMonde, teintesDesFactions } from '../../src/hote/projection';
import { dessinDeLIcone } from '../../src/hote/icones';
import { deElide, enTete } from '../../src/i18n';

/** Un panneau du projet, ouvert par son rond : son id, son nom, le dessin de son rond et son contenu (HTML du kit) ;
 *  `aGauche` : il se tient à gauche de la carte, ouvert dès l'arrivée sur un grand écran, et la fiche qu'on y ouvre
 *  s'affiche au panneau de droite. MyEdO/game#7320 */
export interface PanneauDeLaCarte { id: string; nom: string; icone: DessinDIcone; contenu: string | Registre; aGauche?: true }

/** Ce que le projet montre sur l'écran de la carte : le cartouche (son nom, sa ligne, son étiquette, le dessin de son
 *  médaillon), le
 *  plan et ses dessins, les rencontres à marquer, ses panneaux, son appel du coin (`fermee` : il ne se presse pas) et ce
 *  qui l'avertit (`null` : rien),
 *  les cartes de son socle (`socle`, HTML du kit ; sans elles, chaque compagnie du plan),
 *  et les dessins des gestes de l'écran (`DessinDIcone` : `interface/fermer`, `interface/zoom-avant`,
 *  `interface/zoom-arriere`, et celui qui centre la vue). */
export interface EcranDeLaCarte {
  titre: { nom: string; sous: string; marque?: string; icone: DessinDIcone };
  monde: MondeAMontrer;
  motifs: DessinsDeLaCarte;
  rencontres: readonly RencontreAMarquer[];
  panneaux: readonly PanneauDeLaCarte[];
  /** L'appel du coin ; absent : la carte se regarde. */
  appel?: { libelle: string; attrs: string; icone: DessinDIcone; fermee: boolean };
  /** le geste qui quitte la carte, au bout des ronds ; absent : aucun. */
  sortie?: GesteEnRond;
  /** Le geste local (`data-geste`) hors du jeu, avant sa sortie. */
  aide?: GesteEnRond;
  /** les autres vues que la page offre de ce que la carte montre, à côté du zoom. */
  vues?: readonly GesteEnRond[];
  avertissement: string | null;
  /** Le geste du groupe vers le lieu montré, en tête de son panneau ; absent : aucun. MyEdO/game#7827 */
  partir?: (lieu: string) => string;
  /** Le geste (HTML) qui met la compagnie du joueur sur la piste de la compagnie choisie, en tête de son panneau, vide pour celle qui ne se suit pas. MyEdO/game#7875 */
  pister?: (compagnie: CompagnieAMontrer) => string;
  socle?: string[];
  icones: { fermer: DessinDIcone; zoomAvant: DessinDIcone; zoomArriere: DessinDIcone; centrer: DessinDIcone };
}

/** Les dessins des gestes de l'écran, au jeu d'icônes de l'hôte. */
export const ICONES_DE_LA_CARTE: EcranDeLaCarte['icones'] = {
  fermer: dessinDeLIcone('interface/fermer'), zoomAvant: dessinDeLIcone('interface/zoom-avant'), zoomArriere: dessinDeLIcone('interface/zoom-arriere'), centrer: dessinDeLIcone('interface/oeil'),
};

/** Le choix du joueur : une compagnie, un lieu, ou un panneau du projet. */
type Choix = { compagnie: string } | { lieu: string } | { panneau: string; fiche?: Consultation; filtre?: string } | null;

/** La durée d'un glissement de la vue, et celle du pas d'un pion au tour, en millisecondes. */
const GLISSEMENT = 260;
const PAS_DES_PIONS = 900;
/** Le pas d'une flèche du clavier, en part de la fenêtre montrée. */
const PAS_DU_CLAVIER = 0.12;
/** Chaque flèche du clavier et le sens où elle déplace la fenêtre. */
const FLECHES: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

/** Les nombres d'une `viewBox`. */
const boite = (v: string): number[] => v.split(' ').map(Number);
/** « n membre(s) ». */
const membres = (n: number) => `${n} membre${n > 1 ? 's' : ''}`;
/** Le nom du lieu `id` du plan `monde`. */
const nomDuLieu = (monde: MondeAMontrer, id: string) => monde.lieux.find((l) => l.id === id)?.nom ?? id;

/** Où se tient la compagnie `c`, en une ligne. */
const ouEst = (monde: MondeAMontrer, c: CompagnieAMontrer): string => ('lieu' in c.ou
  ? c.vueLe !== undefined ? `Vue la dernière fois ${contracter('à', nomDuLieu(monde, c.ou.lieu))}, le ${quandDuMonde(c.vueLe)}` : contracter('À', nomDuLieu(monde, c.ou.lieu))
  : `En marche vers ${nomDuLieu(monde, c.ou.marche.vers)}, arrivée le ${quandDuMonde(c.ou.marche.arrivee)}`);

/** L'aperçu de la compagnie `c` au survol. */
const apercuDeLaCompagnie = (monde: MondeAMontrer, c: CompagnieAMontrer): Apercu =>
  ({ nom: c.nom, nature: `${c.faction?.nom ?? 'Sans faction'} · ${membres(c.effectif)}`, texte: ouEst(monde, c) });

/** Les compagnies du plan `monde` qui se tiennent au lieu `id` (`ici`), celles qui y marchent (`viennent`) et celles qu'on y a vues la dernière fois (`vues`), chaque point du
 *  plan lu au lieu qu'il désigne (`lieuDesigne`), une sortie à celui où elle mène. MyEdO/game#7300 */
function compagniesDuLieu(monde: MondeAMontrer, id: string): { ici: CompagnieAMontrer[]; viennent: CompagnieAMontrer[]; vues: CompagnieAMontrer[] } {
  const designe = (n: string) => lieuDesigne(monde.lieux, n);
  const la = monde.compagnies.filter((c) => 'lieu' in c.ou && designe(c.ou.lieu) === id);
  return {
    ici: la.filter((c) => c.vueLe === undefined), vues: la.filter((c) => c.vueLe !== undefined),
    viennent: monde.compagnies.filter((c) => 'marche' in c.ou && designe(c.ou.marche.vers) === id),
  };
}

/** L'aperçu du lieu `l` au survol : sa Taille et son tenant, ses établissements, les compagnies qui se tiennent au lieu
 *  qu'il désigne ou y marchent (`compagniesDuLieu`), et au pied le geste qui ouvre son panneau. MyEdO/game#7300 */
function apercuDuLieu(monde: MondeAMontrer, l: MondeAMontrer['lieux'][number]): Apercu {
  const nature = [l.taille, l.tenant?.nom ? `tenu par ${l.tenant.nom}` : ''].filter(Boolean).join(' · ');
  const { ici, viennent, vues } = compagniesDuLieu(monde, lieuDesigne(monde.lieux, l.id));
  const noms = (cs: CompagnieAMontrer[]) => cs.map((c) => c.nom).join(', ');
  const texte = [l.etablissements.length ? `Établissements : ${l.etablissements.join(', ')}.` : '', ici.length ? `Ici : ${noms(ici)}.` : '', viennent.length ? `En route vers lui : ${noms(viennent)}.` : '', vues.length ? `Vues ici la dernière fois : ${noms(vues)}.` : ''].filter(Boolean).join(' ');
  return { nom: l.nom, ...(nature ? { nature: enTete(nature) } : {}), ...(texte ? { texte } : {}), pied: 'Un clic ouvre sa fiche.' };
}

/** La teinte de chaque faction du plan (`teintesDesFactions`). */
type TeinteDesFactions = ReturnType<typeof teintesDesFactions>;

/** La mini-carte du plan `monde` : son sol et ses eaux (les fragments du décor), ses routes par leur tracé, ses lieux en points, ses
 *  compagnies et ses rencontres en marques, et le cadre de la vue `vue`, au repère du cadre. */
function miniCarte(m: EcranDeLaCarte, vue: VueDeLaCarte, teinte: TeinteDesFactions): string {
  const { monde } = m;
  const { w: L, h: H } = monde.cadre;
  const e = monde.emprise;
  const r = monde.symbole * L;
  const routes = monde.routes.map((x) => `<polyline fill="none" points="${pointsAuCadre(x.trace, L, H)}"/>`).join('');
  const lieux = monde.lieux.map((l) => `<circle class="lieu${l.bandeau ? ` ${l.bandeau}` : ''}" cx="${l.x * L}" cy="${l.y * H}" r="${r * (l.bandeau ? 0.28 : 0.16)}"/>`).join('');
  const compagnies = monde.compagnies.map((c) => {
    const p = pointDeLaCompagnie(monde, c);
    return `<circle class="compagnie"${styleDeLaTeinte(teinte(c.faction))} cx="${p.x * L}" cy="${p.y * H}" r="${r * 0.42}"/>`;
  }).join('');
  const rencontres = m.rencontres.map((x) => {
    const p = pointDeLEndroit(monde, x.ou);
    return `<circle class="rencontre" cx="${p.x * L}" cy="${p.y * H}" r="${r * 0.5}"/>`;
  }).join('');
  const [vx, vy, vl, vh] = boite(viewBoxDeLaVue(monde, vue));
  return `<svg class="mini-carte-du-monde" viewBox="${e.x * L} ${e.y * H} ${e.largeur * L} ${e.hauteur * H}" role="img" aria-label="Mini-carte : un clic y centre la vue">`
    + `<g class="decor">${monde.decor.fragments.join('')}</g><g class="routes">${routes}</g><g class="lieux">${lieux}</g><g class="rencontres">${rencontres}</g><g class="compagnies">${compagnies}</g>`
    + `<rect class="cadre-de-vue" x="${vx}" y="${vy}" width="${vl}" height="${vh}"/></svg>`;
}

/** Le geste qui sort du plan de la ville montrée par `monde` (`PlanMisEnPage.ville.sortie`, `data-jeu`) ; aucun sur la
 *  carte du monde. MyEdO/game#4277 */
export const sortieDeLaVille = ({ ville }: Pick<MondeAMontrer, 'ville'>): Omit<GesteEnRond, 'icone'> | null =>
  ville && { libelle: `Sortir ${deElide(ville.nom)}`, attrs: joue({ type: ville.sortie.verbe, args: ville.sortie.args }) };
/** Le geste qui centre la vue sur le choix du joueur. */
const centrerLaVue = (m: EcranDeLaCarte) => `<div class="gestes">${plaque('Centrer la vue', 'data-centrer', { icone: m.icones.centrer, taille: 'petite' })}</div>`;

/** Le panneau de la compagnie `c` : son écu, sa faction, son effectif, où elle se tient ou sa marche, ses membres. */
function panneauDeLaCompagnie(m: EcranDeLaCarte, c: CompagnieAMontrer, teinte: string): string {
  const { monde } = m;
  const marche = 'marche' in c.ou ? c.ou.marche : null;
  const ou = marche
    ? ligne({ libelle: 'En marche', valeur: `${esc(nomDuLieu(monde, marche.de))} → ${esc(nomDuLieu(monde, marche.vers))}`, variante: 'empilee' })
      + ligne({ libelle: 'Arrivée', valeur: esc(quandDuMonde(marche.arrivee)), variante: 'empilee', dessous: jauge(marche.part) })
    : ligne({ libelle: c.vueLe === undefined ? 'Se tient à' : 'Vue la dernière fois à', valeur: esc(nomDuLieu(monde, (c.ou as { lieu: string }).lieu)) })
      + (c.vueLe === undefined ? '' : ligne({ libelle: 'Le', valeur: esc(quandDuMonde(c.vueLe)) }));
  const liste = c.membres.length
    ? c.membres.map((x) => ligneDeListe({ marque: puce(), nom: esc(x.nom), precision: esc([x.carriere, x.rang && t(`ecran.bande.${x.rang}`)].filter(Boolean).join(' · ')) })).join('')
    : `<p class="aucun">${glose({ texte: 'Aucun membre.' })}</p>`;
  return `<div class="fiche-de-la-carte"><div class="tete">${ecuDuPlan(c, teinte, 48, m.motifs.emblemes)}<div><div class="nom-propre moyen gothique">${esc(c.nom)}</div><div class="sous-titre">${esc(c.faction?.nom ?? 'Sans faction')}</div></div></div>`
    + `${m.pister?.(c) ?? ''}${centrerLaVue(m)}${ligne({ libelle: 'Effectif', valeur: membres(c.effectif) })}${ou}${c.membres.length || !c.effectif ? `${rubrique({ texte: 'Membres' })}<div class="membres">${liste}</div>` : ''}</div>`;
}

/** Le panneau du lieu `id` : sa Taille, son tenant, ses établissements, les compagnies qui s'y tiennent et celles qui y marchent
 *  (`compagniesDuLieu`), chacune qu'un clic choisit, les lieux où mènent ses routes, chacun qu'un clic choisit, et les rencontres qui s'y sont
 *  tenues ; chaque point du plan s'y lit au lieu qu'il désigne (`lieuDesigne`), une sortie à celui où elle mène.
 *  MyEdO/game#7300 */
function panneauDuLieu(m: EcranDeLaCarte, id: string, teinte: TeinteDesFactions): string {
  const { monde } = m;
  const l = monde.lieux.find((x) => x.id === id)!;
  const ligneDeCompagnie = (c: CompagnieAMontrer) => ligneDeListe({
    marque: ecuDuPlan(c, teinte(c.faction), 26, m.motifs.emblemes), nom: esc(c.nom), precision: esc(c.faction?.nom ?? 'Sans faction'),
    fin: plaque('Voir', `data-choisir-compagnie="${esc(c.id)}"`, { taille: 'petite' }),
  });
  const liste = (titre: string, cs: CompagnieAMontrer[]) => (cs.length ? `${rubrique({ texte: titre })}${cs.map(ligneDeCompagnie).join('')}` : '');
  const designe = (n: string) => lieuDesigne(monde.lieux, n);
  const { ici, viennent, vues } = compagniesDuLieu(monde, id);
  const rencontres = m.rencontres.filter((r) => 'lieu' in r.ou && r.ou.lieu === id);
  const voisins = [...new Set(monde.routes.flatMap((r) => (designe(r.de) === id ? [designe(r.vers)] : designe(r.vers) === id ? [designe(r.de)] : [])))]
    .map((v) => monde.lieux.find((x) => x.id === v)!).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const registre = m.panneaux.find((p) => typeof p.contenu !== 'string' && p.contenu.entree === 'lieux' && p.contenu.domaines.some((d) => d.id === id));
  const contenu = registre && typeof registre.contenu !== 'string' ? registre.contenu : undefined;
  const jouer = contenu?.joueur ? accesDuJoueur(l) : '';
  const explorer = accesALaVisite(id, contenu?.lieuxAExplorer);
  const consulter = registre ? plaque('Ouvrir le registre', `data-ouvrir-registre="${esc(registre.id)}" data-domaine="${esc(id)}"`, { taille: 'petite' }) : '';
  const etablissements = l.etablissements.length
    ? `${rubrique({ texte: 'Établissements' })}${l.etablissements.map((e) => ligneDeListe({ marque: puce(), nom: esc(e), cle: 'etablissement' })).join('')}`
    : '';
  const routes = voisins.length
    ? `${rubrique({ texte: 'Routes vers' })}${voisins.map((v) => ligneDeListe({ marque: puce(), nom: esc(v.nom), precision: esc(v.taille ?? ''), fin: plaque('Voir', `data-choisir-lieu="${esc(v.id)}"`, { taille: 'petite' }) })).join('')}`
    : '';
  return `<div class="fiche-de-la-carte">${m.partir?.(id) ?? ''}${centrerLaVue(m)}${ligne({ libelle: 'Taille', valeur: esc(l.taille ?? 'Hors agglomération') })}${ligne({ libelle: 'Tenu par', valeur: esc(l.tenant?.nom ?? 'Personne') })}`
    + consulter + explorer + jouer + etablissements
    + (ici.length || viennent.length || vues.length ? liste('Compagnies ici', ici) + liste('En route vers lui', viennent) + liste('Vues ici la dernière fois', vues) : `<p class="aucun">${glose({ texte: 'Aucune compagnie ici ni en route.' })}</p>`)
    + routes
    + (rencontres.length ? `${rubrique({ texte: 'Rencontres' })}${rencontres.map((r) => ligneDeListe({ marque: puce(), nom: esc(r.apercu.nom), precision: esc(r.apercu.nature ?? ''), ...(r.revoir ? { fin: plaque(esc(r.revoir.geste), r.revoir.attrs, { taille: 'petite' }) } : {}) })).join('')}` : '')
    + '</div>';
}

/** Ce que l'écran ouvert offre au projet : le redessiner, après un geste qui a changé la partie ; `anime` : les pions
 *  glissent de leur ancienne position à la nouvelle. */
export interface EcranDeLaCarteOuvert { redessiner(o?: { anime?: boolean }): void }

/** Ouvre l'écran de la carte sous `racine`, écran à surface du kit (`.ecran-a-surface`, `ecran.css`), montrant ce que
 *  rend `modele`, relu à chaque redessin, ses écoutes finies avec `vie` ; `compagnie` : celle que l'écran centre à son ouverture, quand son plan la montre, et choisit, sauf `centree` seulement. */
export function ouvrirLEcranDeLaCarte(racine: HTMLElement, modele: () => EcranDeLaCarte, vie: AbortSignal, compagnie?: string, { centree = false } = {}): EcranDeLaCarteOuvert {
  racine.innerHTML = '<div class="ecran-a-surface ecran-de-la-carte"><div class="surface-de-l-ecran fond-de-carte" tabindex="0" aria-label="Carte du monde : glisser pour la déplacer, molette, + et − pour la rapprocher ou l’éloigner, Échap pour lâcher le choix"></div><div class="hud"></div></div>';
  const fond = racine.querySelector<HTMLElement>('.fond-de-carte')!;
  const hud = racine.querySelector<HTMLElement>('.hud')!;
  let m = modele();
  let vue: VueDeLaCarte = bornerLaVue(m.monde, VUE_D_ENSEMBLE);
  let choix: Choix = null;
  /** Le panneau de gauche : ouvert, et ce que sa recherche filtre. */
  const gauche = { ouvert: !matchMedia?.('(max-width: 899px)').matches, filtre: '' };
  const panneauAGauche = () => m.panneaux.find((p) => p.aGauche);
  /** Le dessin posé de chaque couche de la carte, et celui de ce qui se pose dessus. */
  let sol = '', lieux = '', pose = '';
  const svg = () => fond.querySelector<SVGSVGElement>('svg.carte-du-monde')!;
  /** Les deux `<svg>` de la carte, le sol puis les lieux, qui montrent la même `viewBox`, et le plan qui les porte, que
   *  le glisser transforme d'un bloc. */
  const couches = () => fond.querySelectorAll<SVGSVGElement>('.plan-de-la-carte > svg');
  const plan = () => fond.querySelector<HTMLElement>('.plan-de-la-carte')!;
  const teinte = () => teintesDesFactions(m.monde);
  const compagnieChoisie = () => (choix && 'compagnie' in choix ? choix.compagnie : null);
  /** L'échelle des noms : celle qui donne à une ligne sous un nom le corps que la boîte du plan lui tient
   *  (`Plan.ecran.corps`), aux pixels que le fond donne à une unité du cadre (`xMidYMid slice`, le corps de la ligne
   *  divisé par le zoom du cran comme la fenêtre) ; jamais au-delà de 1, le nom gardant alors sa place dans la carte. */
  let echelle = 1;
  const echelleDuFond = () => {
    const { ecran: b, emprise: e, cadre, corps } = m.monde;
    const [W, H] = [fond.clientWidth, fond.clientHeight];
    if (!W || !H) return 1;
    return Math.min(1, b.corps / (corps * cadre.w * Math.max(W / (e.largeur * cadre.w), H / (e.hauteur * cadre.h))));
  };

  const calque = () => dessinerLesCompagnies(m.monde, vue.niveau, echelle, {
    apercu: (c) => apercuDeLaCompagnie(m.monde, c), choisie: compagnieChoisie(), emblemes: m.motifs.emblemes,
    rencontres: m.rencontres,
  });
  /** Redessine les lieux au cran de la vue, sous la `viewBox` de la carte ; `avecLeSol` : le sol aussi, s'il a changé
   *  (le modèle relu). */
  const poserLaCarte = (avecLeSol = false) => {
    const ancienne = fond.querySelector('svg.carte-du-monde');
    const viewBox = ancienne?.getAttribute('viewBox') ?? viewBoxDeLaVue(m.monde, vue);
    const neuf = avecLeSol ? dessinerLeSol(m.monde, m.motifs) : sol;
    echelle = echelleDuFond();
    const auCran = dessinerLaCarte(m.monde, m.motifs, vue, { apercuDuLieu: (l) => apercuDuLieu(m.monde, l), calque: calque(), echelle, choisi: choix && 'lieu' in choix ? choix.lieu : null });
    if (neuf !== sol || !ancienne) fond.innerHTML = `<div class="plan-de-la-carte">${neuf}${auCran}</div>`;
    else if (auCran !== lieux) ancienne.outerHTML = auCran;
    [sol, lieux] = [neuf, auCran];
    for (const c of couches()) c.setAttribute('viewBox', viewBox);
  };
  /** Le cadre de vue de la mini-carte, à la vue. */
  const poserLeCadreDeVue = () => {
    const [x, y, l, h] = boite(viewBoxDeLaVue(m.monde, vue));
    const r = hud.querySelector('.cadre-de-vue');
    if (r) for (const [a, v] of [['x', x], ['y', y], ['width', l], ['height', h]] as const) r.setAttribute(a, String(v));
  };

  const panneau = (): string => {
    if (!choix) return '';
    const o = { classe: 'panneau-de-la-carte', tete: croix(m.icones.fermer, 'data-lacher', 'petit') };
    if ('panneau' in choix) {
      const p = m.panneaux.find((x) => x.id === (choix as { panneau: string }).panneau)!;
      const lieu = choix.fiche?.lieu;
      const contenu = typeof p.contenu === 'string' ? p.contenu : registreDesDomaines({ ...p.contenu, carte: m.monde.lieux.some((l) => l.id === lieu) }, choix.fiche, choix.filtre);
      return cadreA(PLACES_SUR_LA_SURFACE.panneau, contenu, { ...o, ruban: esc((typeof p.contenu === 'string' ? undefined : nomDeLaFiche(p.contenu, choix.fiche)) ?? p.nom) });
    }
    if ('lieu' in choix) return cadreA(PLACES_SUR_LA_SURFACE.panneau, panneauDuLieu(m, choix.lieu, teinte()), { ...o, ruban: esc(nomDuLieu(m.monde, choix.lieu)) });
    const c = m.monde.compagnies.find((x) => x.id === (choix as { compagnie: string }).compagnie)!;
    return cadreA(PLACES_SUR_LA_SURFACE.panneau, panneauDeLaCompagnie(m, c, teinte()(c.faction)), { ...o, ruban: 'Compagnie' });
  };
  /** La colonne de gauche : l'avertissement, puis le panneau de gauche ouvert, sa liste seule, des lieux du plan montré
   *  sans ses sorties. */
  const colonneDeGauche = (): string => {
    const p = panneauAGauche();
    const surLePlan = new Set(m.monde.lieux.flatMap((l) => (l.sortie ? [] : [l.id])));
    const avis = m.avertissement ? `<div class="avertissement-de-la-carte">${glose({ texte: esc(m.avertissement), variante: 'avertissement' })}</div>` : '';
    const ouvert = p && gauche.ouvert
      ? cadre(typeof p.contenu === 'string' ? p.contenu : registreDesDomaines({ ...p.contenu, domaines: p.contenu.domaines.filter((d) => surLePlan.has(d.id)) }, undefined, gauche.filtre), {
        fond: 'parchemin', ruban: esc(p.nom), classe: 'pan panneau-a-gauche', tete: croix(m.icones.fermer, `data-panneau="${esc(p.id)}"`, 'petit'),
      })
      : '';
    return avis || ouvert ? `<div class="place-cadre gauche-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.gauche)}>${avis}${ouvert}</div>` : '';
  };
  /** Chaque registre ouvert, filtré par sa recherche. */
  const filtrer = () => {
    const a = hud.querySelector<HTMLElement>('.panneau-a-gauche');
    const d = hud.querySelector<HTMLElement>('.panneau-de-la-carte');
    if (a) filtrerLesDomaines(a, gauche.filtre);
    if (d && choix && 'panneau' in choix) filtrerLesDomaines(d, choix.filtre ?? '');
  };
  /** Pose le focus en tête du registre ouvert à droite. */
  const viserLeRegistre = () => hud.querySelector<HTMLElement>('.panneau-de-la-carte :is([data-registre], [data-recherche-domaine])')?.focus();
  /** Les ronds du zoom, à leur place, chacun fermé au cran de sa borne. */
  const zoom = () => rondsDuZoom(m.icones, { rapprocher: vue.niveau < m.monde.niveaux.length - 1, eloigner: vue.niveau > 0 }, place(PLACES_SUR_LA_SURFACE.zoom));
  /** Les autres vues de la carte, en pile à côté du zoom : celles de la page, et la région d'où sort le plan d'une ville ;
   *  sur un écran étroit, le geste hors du jeu, qui quitte alors les ronds. */
  const vues = () => {
    const sortie = sortieDeLaVille(m.monde);
    const gestes = [...(m.vues ?? []), ...(sortie ? [{ ...sortie, icone: dessinDeLIcone('expedition/cartographie') }] : []), ...(m.aide ? [m.aide] : [])];
    return gestes.length ? `<div class="vues-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.vues)}>${gestes.map((g) => gesteEnRond(g, 'moyen')).join('')}</div>` : '';
  };
  const poserLeHud = () => {
    const t = teinte();
    const liste = () => hud.querySelector<HTMLElement>('.panneau-a-gauche > .fond');
    const haut = liste()?.scrollTop ?? 0;
    const ouvert = choix && 'panneau' in choix ? choix.panneau : null;
    const arme = (p: PanneauDeLaCarte) => (p.aGauche ? gauche.ouvert : p.id === ouvert);
    const cartes = m.socle ?? m.monde.compagnies.map((c) => carte({
      nom: esc(c.nom), sous: esc('lieu' in c.ou ? ouEst(m.monde, c) : `Vers ${nomDuLieu(m.monde, c.ou.marche.vers)}`),
      attrs: `data-choisir-compagnie="${esc(c.id)}"`, apercu: apercuDeLaCompagnie(m.monde, c),
      portrait: `<div class="portrait-de-compagnie">${ecuDuPlan(c, t(c.faction), 44, m.motifs.emblemes)}</div>`,
      choisie: c.id === compagnieChoisie(),
    }));
    const neuf = ecran({
      nom: m.titre.nom, classe: 'lieu',
      cadres: `<div class="place-cadre" ${place(CADRES.cartouche)}>${cartouche({ icone: m.titre.icone, nom: esc(m.titre.nom), sous: esc(m.titre.sous), ...(m.titre.marque ? { marque: esc(m.titre.marque) } : {}), taille: 'titre' })}</div>`
        + colonneDeGauche()
        + `<div class="ronds-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.ronds)}>${m.panneaux.map((p) => rond(p.icone, esc(p.nom), `data-panneau="${esc(p.id)}" aria-pressed="${arme(p)}"`, 'grand', { arme: arme(p) })).join('')}${[m.aide, m.sortie].flatMap((g) => (g ? [gesteEnRond(g)] : [])).join('')}</div>`
        + panneau()
        + cadreA(PLACES_SUR_LA_SURFACE.miniCarte, miniCarte(m, vue, t), { fond: 'bois', classe: 'mini-carte' })
        + zoom()
        + vues()
        + (m.appel ? `<div class="appel-de-la-carte" ${place(PLACES_SUR_LA_SURFACE.appel)}>${plaque(esc(m.appel.libelle), m.appel.attrs, { icone: m.appel.icone, armee: !m.appel.fermee, fermee: m.appel.fermee, taille: 'appel' })}</div>` : ''),
      socle: { cartes, vide: 'Aucune compagnie sur la carte.' },
    });
    if (neuf === pose) return filtrer();
    hud.innerHTML = pose = neuf;
    filtrer();
    const relue = liste();
    if (relue) relue.scrollTop = haut;
    ajusterLaScene(720);
    defilerAuPied(hud);
  };

  /** L'échelle (pixels par unité du cadre) et le décalage, en pixels, de la `viewBox` `b` dans le fond, qu'elle couvre
   *  (`xMidYMid slice`). */
  const ecranDe = (b: number[]) => {
    const [W, H] = [fond.clientWidth, fond.clientHeight];
    const e = Math.max(W / b[2], H / b[3]);
    return { e, dx: (W - b[2] * e) / 2, dy: (H - b[3] * e) / 2 };
  };
  /** La `viewBox` posée sur la carte. */
  const boiteDeLaCarte = () => boite(svg().getAttribute('viewBox')!);
  /** La transformation CSS qui montre la `viewBox` `a` avec le dessin de la `viewBox` `b` : le compositeur seul la
   *  joue, sans redessiner la carte. */
  const transformation = (a: number[], b: number[]) => {
    const [A, B] = [ecranDe(a), ecranDe(b)];
    const k = A.e / B.e;
    return `translate(${A.dx - k * B.dx + A.e * (b[0] - a[0])}px, ${A.dy - k * B.dy + A.e * (b[1] - a[1])}px) scale(${k})`;
  };
  /** Transforme le plan de la carte par `t`, en `transition`. */
  const transformer = (t: string, transition = 'none') => {
    const p = plan();
    p.style.transition = transition;
    p.style.transform = t;
  };
  /** Montre la vue `v` sans redessiner la carte (au glisser) : la carte garde sa `viewBox`, transformée. */
  const montrer = (v: VueDeLaCarte) => {
    vue = bornerLaVue(m.monde, v);
    transformer(transformation(boite(viewBoxDeLaVue(m.monde, vue)), boiteDeLaCarte()));
    poserLeCadreDeVue();
  };
  /** Pose la `viewBox` de la vue, sans transformation. */
  const fixer = () => {
    const v = viewBoxDeLaVue(m.monde, vue);
    for (const c of couches()) c.setAttribute('viewBox', v);
    transformer('');
  };
  /** Pose la `viewBox` de la vue et glisse de la fenêtre `de` à elle, en `GLISSEMENT` ms, par une transformation que le
   *  compositeur joue ; sans mouvement quand l'écran le refuse. */
  const glisser = (de: number[]) => {
    fixer();
    if (!fond.clientWidth || matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    transformer(transformation(de, boiteDeLaCarte()));
    void plan().getBoundingClientRect();
    transformer('', `transform ${GLISSEMENT}ms cubic-bezier(.2, .7, .3, 1)`);
  };
  /** Passe au cran voisin `pas`, en gardant fixe le point `p` du plan : la carte se redessine au nouveau cran, et glisse
   *  de l'ancienne fenêtre à la nouvelle. */
  const zoomer = (pas: number, p = vue.centre) => {
    const niveau = Math.max(0, Math.min(m.monde.niveaux.length - 1, vue.niveau + pas));
    if (niveau === vue.niveau) return;
    const de = boite(viewBoxDeLaVue(m.monde, vue));
    const r = m.monde.niveaux[vue.niveau] / m.monde.niveaux[niveau];
    vue = bornerLaVue(m.monde, { niveau, centre: { x: p.x + (vue.centre.x - p.x) * r, y: p.y + (vue.centre.y - p.y) * r } });
    poserLaCarte();
    glisser(de);
    reposerLesRondsDuZoom(hud.querySelector('.ronds-du-zoom')!, zoom());
    filtrer();
    ajusterLaScene(720);
    poserLeCadreDeVue();
  };
  /** Centre la vue sur le point `p` du plan, glissée. */
  const centrer = (p: { x: number; y: number }) => {
    const de = boite(viewBoxDeLaVue(m.monde, vue));
    vue = bornerLaVue(m.monde, { ...vue, centre: p });
    glisser(de);
    poserLeCadreDeVue();
  };
  /** Le point du plan, en fractions, du choix du joueur. */
  const pointDuChoix = (): { x: number; y: number } | null => {
    if (!choix || 'panneau' in choix) return null;
    if ('lieu' in choix) { const l = m.monde.lieux.find((x) => x.id === (choix as { lieu: string }).lieu)!; return { x: l.x, y: l.y }; }
    return pointDeLaCompagnie(m.monde, m.monde.compagnies.find((c) => c.id === (choix as { compagnie: string }).compagnie)!);
  };
  /** Choisit `c` : les lieux, leurs pions et le panneau se redessinent ; `centre` : la vue le rejoint. */
  const choisir = (c: Choix, centre = false) => {
    choix = c;
    poserLaCarte();
    poserLeHud();
    const p = centre ? pointDuChoix() : null;
    if (p) centrer(p);
  };

  /** Le point du plan, en fractions, sous le pointeur `(x, y)` de l'écran : dans la mini-carte, ou dans la carte, à sa
   *  `viewBox`. */
  const sousLaMiniCarte = (x: number, y: number) => {
    const p = new DOMPoint(x, y).matrixTransform(hud.querySelector<SVGSVGElement>('svg.mini-carte-du-monde')!.getScreenCTM()!.inverse());
    return { x: p.x / m.monde.cadre.w, y: p.y / m.monde.cadre.h };
  };
  const sousLePointeur = (x: number, y: number) => {
    const b = boiteDeLaCarte();
    const { e, dx, dy } = ecranDe(b);
    const r = fond.getBoundingClientRect();
    return { x: (b[0] + (x - r.left - dx) / e) / m.monde.cadre.w, y: (b[1] + (y - r.top - dy) / e) / m.monde.cadre.h };
  };

  /** L'appui du pointeur sur la mini-carte : la vue suit le pointeur tant qu'il dure ; et la carte glisse-t-elle. */
  let surLaMiniCarte = false;
  let glisse = false;
  racine.addEventListener('pointerdown', (e) => {
    const mini = (e.target as Element).closest<SVGSVGElement>('svg.mini-carte-du-monde');
    if (!mini && !fond.contains(e.target as Node)) return;
    e.preventDefault();
    if (!mini) return fond.focus({ preventScroll: true });
    mini.setPointerCapture(e.pointerId);
    surLaMiniCarte = true;
    montrer({ ...vue, centre: sousLaMiniCarte(e.clientX, e.clientY) });
  });
  /** La vue que le dernier déplacement du pointeur demande, montrée à l'image suivante : une seule par image. */
  let aMontrer: VueDeLaCarte | null = null;
  const montrerALImage = (v: VueDeLaCarte) => {
    if (!aMontrer) requestAnimationFrame(() => { if (aMontrer) montrer(aMontrer); aMontrer = null; });
    aMontrer = v;
  };
  racine.addEventListener('pointermove', (e) => {
    if (surLaMiniCarte) montrerALImage({ ...vue, centre: sousLaMiniCarte(e.clientX, e.clientY) });
  });
  reconnaitreLesGestes(fond, {
    glisser: (dx, dy) => {
      glisse = true;
      const v = aMontrer ?? vue;
      const { e: pixels } = ecranDe(boiteDeLaCarte());
      montrerALImage({ ...v, centre: { x: v.centre.x - dx / pixels / m.monde.cadre.w, y: v.centre.y - dy / pixels / m.monde.cadre.h } });
    },
    zoomer: (pas, p) => zoomer(pas, sousLePointeur(p.x, p.y)),
  });
  const lacherLAppui = () => {
    if (aMontrer) montrer(aMontrer);
    aMontrer = null;
    if (glisse || surLaMiniCarte) fixer();
    glisse = false;
    setTimeout(() => { surLaMiniCarte = false; });
  };
  racine.addEventListener('pointerup', lacherLAppui);
  racine.addEventListener('pointercancel', lacherLAppui);
  hud.addEventListener('input', (e) => {
    if (!(e.target instanceof HTMLInputElement && e.target.hasAttribute('data-recherche-domaine'))) return;
    if (e.target.closest('.panneau-a-gauche')) gauche.filtre = e.target.value;
    else if (choix && 'panneau' in choix) choix.filtre = e.target.value;
    filtrer();
  });
  cliquerAuClavier(racine);
  racine.addEventListener('click', (e) => {
    const cible = e.target as Element;
    if (surLaMiniCarte) return;
    const zoom = cible.closest<HTMLElement>('[data-zoom]');
    if (zoom) return zoomer(Number(zoom.dataset.zoom));
    const p = cible.closest<HTMLElement>('[data-panneau]');
    if (p && p.dataset.panneau === panneauAGauche()?.id) { gauche.ouvert = !gauche.ouvert; return poserLeHud(); }
    if (p) return choisir(choix && 'panneau' in choix && choix.panneau === p.dataset.panneau ? null : { panneau: p.dataset.panneau! });
    const fiche = cible.closest<HTMLElement>('[data-domaine]');
    const consultation = fiche && { lieu: fiche.dataset.domaine!, etablissement: fiche.dataset.etablissement };
    if (fiche?.dataset.ouvrirRegistre) return choisir({ panneau: fiche.dataset.ouvrirRegistre, fiche: { lieu: fiche.dataset.domaine! } });
    if (consultation && cible.closest('.panneau-a-gauche')) { choisir({ panneau: panneauAGauche()!.id, fiche: consultation }); return viserLeRegistre(); }
    if (choix && 'panneau' in choix && (consultation || cible.closest('[data-registre]'))) {
      if (!consultation && choix.panneau === panneauAGauche()?.id) {
        gauche.ouvert = true;
        choisir(null);
        return hud.querySelector<HTMLElement>('.panneau-a-gauche [data-recherche-domaine]')?.focus();
      }
      choix.fiche = consultation ?? undefined;
      poserLeHud();
      return viserLeRegistre();
    }
    if (cible.closest('[data-lacher]')) return choisir(null);
    if (cible.closest('[data-centrer]')) { const q = pointDuChoix(); return q ? centrer(q) : undefined; }
    const c = cible.closest<HTMLElement>('[data-choisir-compagnie]')?.dataset.choisirCompagnie;
    if (c) return choisir({ compagnie: c }, true);
    const voisin = cible.closest<HTMLElement>('[data-choisir-lieu]')?.dataset.choisirLieu;
    if (voisin) return choisir({ lieu: voisin }, true);
    if (!fond.contains(cible) || cible.closest('.rencontre, [data-jeu]')) return;
    const pion = cible.closest<SVGGElement>('[data-compagnie]')?.dataset.compagnie;
    if (pion) return choisir({ compagnie: pion });
    const lieu = cible.closest<SVGGElement>('.lieu[data-lieu]')?.dataset.lieu;
    if (lieu) return choisir({ lieu: lieuDesigne(m.monde.lieux, lieu) });
    if (choix && !('panneau' in choix)) choisir(null);
  });
  fond.addEventListener('dblclick', (e) => zoomer(1, sousLePointeur(e.clientX, e.clientY)));
  fond.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') return choisir(null);
    const fleche = FLECHES[e.key];
    const pas = { '+': 1, '=': 1, '-': -1, '−': -1 }[e.key];
    if (!fleche && pas === undefined) return;
    e.preventDefault();
    if (pas !== undefined) return zoomer(pas);
    const [, , l, h] = boite(viewBoxDeLaVue(m.monde, vue));
    centrer({ x: vue.centre.x + (fleche[0] * PAS_DU_CLAVIER * l) / m.monde.cadre.w, y: vue.centre.y + (fleche[1] * PAS_DU_CLAVIER * h) / m.monde.cadre.h });
  });
  /** Au redimensionnement : la scène du kit suit, et les lieux se redessinent si l'échelle des noms a changé. */
  addEventListener('resize', () => {
    filtrer();
    ajusterLaScene(720);
    if (Math.abs(echelleDuFond() - echelle) > 0.02) poserLaCarte();
  }, { signal: vie });

  /** Glisse chaque pion de son pied `avant` (au repère du cadre) à sa place. */
  const fairePasserLesPions = (avant: ReadonlyMap<string, { x: number; y: number }>) => {
    const apres = piedsDesPions(m.monde, vue.niveau, echelle);
    if (matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    for (const g of svg().querySelectorAll<SVGGElement>('.pion-de-compagnie')) {
      const a = avant.get(g.dataset.compagnie!);
      const b = apres.get(g.dataset.compagnie!)!;
      if (!a || (a.x === b.x && a.y === b.y)) continue;
      g.style.transition = 'none';
      g.style.transform = `translate(${a.x}px, ${a.y}px)`;
      void g.getBoundingClientRect();
      g.style.transition = `transform ${PAS_DES_PIONS}ms ease-in-out`;
      g.style.transform = `translate(${b.x}px, ${b.y}px)`;
      g.addEventListener('transitionend', () => { g.style.transition = ''; g.style.transform = ''; }, { once: true });
    }
  };

  const redessiner = (o: { anime?: boolean } = {}) => {
    const avant = piedsDesPions(m.monde, vue.niveau, echelle);
    m = modele();
    vue = bornerLaVue(m.monde, vue);
    const reste = (x: Choix) => !x || ('compagnie' in x ? m.monde.compagnies.some((c) => c.id === x.compagnie) : 'lieu' in x ? m.monde.lieux.some((l) => l.id === x.lieu) : m.panneaux.some((p) => p.id === x.panneau));
    if (!reste(choix)) choix = null;
    poserLaCarte(true);
    poserLeHud();
    if (o.anime) fairePasserLesPions(avant);
  };
  poserLaCarte(true);
  poserLeHud();
  if (compagnie && m.monde.compagnies.some((c) => c.id === compagnie)) {
    choisir({ compagnie }, true);
    if (centree) choisir(null);
  }
  return { redessiner };
}
