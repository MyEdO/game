import {
  copiesDeLaSelection,
  fautesDeLEntite,
  areteDessinee,
  sceneEditee,
  segmentDeLaSelection,
  BORNES_DE_LA_TROUPE,
  casesDuDefaut,
  poigneeDeLaSelection,
  sameSel,
  refusDeLaValeur,
  refusDuPatch,
  refusDuRenommage,
  refusDuTirage,
  casesDuRect,
  editer,
  memoByRef,
  vueDeLaScene,
} from '../../noyau/index';
import type { GesteDEdition, Scene, SessionDEdition } from '../../noyau/index';
import { t } from '../../i18n';
import { memeJsonCanonique } from '../../lib/jsonCanonique.mjs';
import { estObjet } from '../../lib/objet.mjs';
import type { Bouton, Choix, Formulaire, Ligne, Plan } from '../elements';
import { refusDeValeurDit, valeurDuFormulaire } from '../formulaire';
import { memoParIdentiteEtDeps } from '../../lib/memoParIdentite';
import { ErreurDeGeste, valider } from '../partie';
import { terrainDeLaScene } from '../projection';
import type { TerrainEnVue } from '../formesDeLaProjection';
import type { SurcoucheDeLEdition, ZoneDeLEdition, ZonesDeLEditeur } from './zones';
import { zonesLues, ouvragesLus } from './zonesDeScene';
import { reperes, contourDeLaZoneJouable, zonesDeLEditeur } from './vues';
import type { PorteurDeValeur } from './champs';
import { refusHorsCouche } from './champs';
import { tientALaCase } from './placement';

/** La surcouche du geste en cours de la session `s`, sur sa couche éditée, ses repères, ses zones et la poignée de la
 *  sélection. */
export function surcoucheDeLEdition(s: SessionDEdition): SurcoucheDeLEdition {
  const scene = sceneEditee(s);
  const g = s.geste;
  const cases = g?.sorte === 'trait' ? g.trace : g?.sorte === 'rectangle' ? casesDuRect(g.rect) : [];
  const seg = segmentDeLaSelection(scene, s.sel);
  const poignee = poigneeDeLaSelection(scene, s.sel, s.z);
  const aLaCouche = (c: { x: number; y: number }) => ({ x: c.x, y: c.y, z: s.z });
  return {
    cases: [...cases, ...s.volee].map(aLaCouche),
    arete: seg ? areteDessinee(scene, seg, s.catalogue) : null,
    reperes: reperes(s),
    zones: [
      ...[...zonesLues(scene), ...(s.outil.mode === 'architecture' ? ouvragesLus(s) : [])].filter((z) => z.z === s.z).map((z) => ({ sorte: z.sorte, nom: z.nom, cases: z.cases.map(aLaCouche), choisi: sameSel(z.sel, s.sel) })),
      ...defautSuivi(s),
    ],
    poignee: poignee && aLaCouche(poignee),
    zoneJouable: contourDeLaZoneJouable(scene).map(aLaCouche),
  };
}

/** Le défaut de plan que suit la session `s`, ses cases de la couche éditée, choisi ; aucun sans lui, ou corrigé. */
function defautSuivi(s: SessionDEdition): ZoneDeLEdition[] {
  const cases = casesDuDefaut(s).filter((c) => c.z === s.z);
  return cases.length ? [{ sorte: 'defaut', nom: t('ecran.editeur.validation.defaut'), cases, choisi: true }] : [];
}

/** Le bouton des zones `z`, toutes ou certaines, qui joue le geste d'édition `edition`, un qui l'offre sans refus
 *  d'abord ; `undefined` si aucun ne le joue. */
export function boutonDeLEdition(z: Partial<ZonesDeLEditeur>, edition: unknown): Bouton | undefined {
  const joue = { edition };
  const geste = estObjet(edition) ? edition.geste : undefined;
  const jouant = Object.values(z).flat().flatMap((e: Ligne | Choix | Bouton | Formulaire | Plan) => (e.type === 'bouton' ? [e] : e.type === 'choix' || e.type === 'liste' ? e.valeurs : []))
    .filter((b) => 'edition' in b.jeu && b.jeu.edition.geste === geste && memeJsonCanonique(b.jeu, joue));
  return jouant.find((b) => !b.refus) ?? jouant[0];
}

const estEntier = (v: unknown): v is number => Number.isInteger(v);
const estNombre = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/** Le geste du formulaire de l'inspecteur que portent les zones `z`, joué `{ type, args }` : celui qui nomme la
 *  sélection ou la scène (`formulaireDuNom`), `{ geste: 'nommer', nom }`, le nom saisi, absent s'il est laissé vide ;
 *  celui qui change l'identifiant de la scène, de la carte du monde ou de la zone d'effet (`formulaireDeLIdentifiant`), `{ geste: 'identifier', id }`, ou
 *  d'un élément d'un porteur, l'action d'un décor ou le nœud d'un dialogue (`identifiantsDesElements`), `{ geste: 'identifier',
 *  id, element }`, ou la réponse d'un nœud, `{ geste: 'identifier', id, element, parent }`, quand les saisies fixes d'un
 *  formulaire des zones sont exactement les arguments qui précèdent l'identifiant ; celui
 *  qui décrit la scène, sa description, retirée si elle est laissée vide ; celui qui ajoute un drapeau de départ à la
 *  scène, vrai ; celui qui pose une troupe du personnage sélectionné, `{ geste: 'troupe', nombre }`, un entier entre
 *  `BORNES_DE_LA_TROUPE` ; celui qui tire d'un générateur en imposant des étapes (`formulaireDuTirage`), `{ geste: 'tirer',
 *  generateur, etablissement?, des? }`, chaque dé l'un de ceux qu'offre son étape, une étape au hasard sans dé ; celui qui écrit une valeur d'un formulaire tiré du schéma (`valeurDuFormulaire`), `args` son porteur,
 *  son chemin et la valeur saisie, `{ geste: 'valeur', porteur, chemin, valeur }`, quand un formulaire des zones porte
 *  ce porteur et ce chemin, ou qu'une valeur d'un de leurs choix joue ce geste même ; `undefined` si les zones ne
 *  portent pas ce formulaire ou si `args` n'est pas ce qu'il saisit. */
export function gesteDuFormulaire(z: Pick<ZonesDeLEditeur, 'editeur.inspecteur'>, jeu: unknown): GesteDEdition | undefined {
  const verbes: readonly unknown[] = VERBES_DE_FORMULAIRE;
  if (!estObjet(jeu) || Object.keys(jeu).length !== 2 || !verbes.includes(jeu.type) || !Array.isArray(jeu.args)) return undefined;
  const formulaires = z['editeur.inspecteur'].filter((e): e is Formulaire => e.type === 'formulaire' && e.verbe === jeu.type);
  if (jeu.type === 'valeur') {
    const lu = valeurDuFormulaire(z['editeur.inspecteur'], jeu);
    return lu && { ...lu, porteur: lu.porteur as PorteurDeValeur };
  }
  if (jeu.type === 'identifier') {
    const designe = (jeu.args as unknown[]).slice(0, -1);
    const id: unknown = jeu.args[jeu.args.length - 1];
    const offert = formulaires.some((f) => memeJsonCanonique(f.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : [])), designe));
    if (!offert || typeof id !== 'string') return undefined;
    const [element, parent] = [...designe].reverse() as (string | undefined)[];
    return { geste: 'identifier', id, ...(element === undefined ? {} : { element }), ...(parent === undefined ? {} : { parent }) };
  }
  if (jeu.type === 'troupe') {
    const [nombre, ...reste] = jeu.args as unknown[];
    const borne = estEntier(nombre) && nombre >= BORNES_DE_LA_TROUPE.min && nombre <= BORNES_DE_LA_TROUPE.max;
    return formulaires.length && !reste.length && borne ? { geste: 'troupe', nombre } : undefined;
  }
  if (jeu.type === 'tirer') {
    const designe = (jeu.args as unknown[]).slice(0, -1);
    const des: unknown = jeu.args[jeu.args.length - 1];
    const offert = formulaires.find((f) => memeJsonCanonique(f.champs.flatMap((c) => (c.type === 'fixe' ? [c.valeur] : [])), designe));
    const saisies = offert?.champs.flatMap((c) => (c.type === 'saisieObjet' ? c.champs : []));
    if (!saisies || !estObjet(des)) return undefined;
    const offre = ([etape, de]: [string, unknown]) => saisies.some((c) => c.type === 'saisieChoix' && c.nom === etape && c.valeurs.some((v) => v.valeur === de));
    if (!Object.entries(des).every(offre)) return undefined;
    const imposes = Object.fromEntries(Object.entries(des as Record<string, number | null>).flatMap(([etape, de]) => (de === null ? [] : [[etape, de]])));
    const [generateur, etablissement] = [...designe].reverse() as [string, string?];
    return { geste: 'tirer', generateur, ...(etablissement === undefined ? {} : { etablissement }), ...(Object.keys(imposes).length ? { des: imposes } : {}) };
  }
  const [valeur, ...reste] = jeu.args as unknown[];
  const vide = valeur === undefined || valeur === null;
  const optionnel = jeu.type === 'nommer' || jeu.type === 'decrire';
  if (reste.length || !(typeof valeur === 'string' || (vide && optionnel))) return undefined;
  if (!formulaires.length) return undefined;
  const texte = typeof valeur === 'string' ? valeur : undefined;
  switch (jeu.type) {
    case 'decrire': return { geste: 'scene', patch: { scalaires: { desc: texte?.trim() || null } } };
    case 'drapeau': return texte?.trim() ? { geste: 'scene', patch: { drapeaux: { [texte.trim()]: true } } } : undefined;
    default: return { geste: 'nommer', ...(texte !== undefined ? { nom: texte } : {}) };
  }
}

/** Le refus du formulaire de verbe `verbe` de l'inspecteur que portent les zones `z` qui se refuse (`Formulaire.refus`,
 *  le nom d'un porteur que désigne la carte du monde) ; `null` sans lui. */
const refusDuFormulaire = (z: Pick<ZonesDeLEditeur, 'editeur.inspecteur'>, verbe: unknown): string | null =>
  z['editeur.inspecteur'].find((e): e is Formulaire => e.type === 'formulaire' && e.verbe === verbe && e.refus !== null)?.refus ?? null;

/** Pourquoi la session `s` n'écrit pas la valeur du geste `g` (`refusDeLaValeur`), dit à l'auteur (`refusDeValeurDit`) ;
 *  `null` si elle l'écrit. */
function refusDeLaValeurDit(s: SessionDEdition, g: Extract<GesteDEdition, { geste: 'valeur' }>): string | null {
  const refus = refusDeLaValeur(s, g);
  return refus === null ? null : refusDeValeurDit(refus, g.chemin);
}

/** Pourquoi la session `s` ne joue pas le tirage du geste `g` (`refusDuTirage`), dit à l'auteur ; `null` si elle le joue. */
function refusDuTirageDit(s: SessionDEdition, g: Parameters<typeof refusDuTirage>[1]): string | null {
  const refus = refusDuTirage(s, g);
  return refus === null ? null : refusDeValeurDit(refus, ['tirage']);
}

/** Pourquoi la session `s` n'écrit pas le patch du geste `g` (`refusDuPatch`), dit à l'auteur ; `null` si elle l'écrit. */
function refusDuPatchDit(s: SessionDEdition, g: Parameters<typeof refusDuPatch>[1]): string | null {
  const refus = refusDuPatch(s, g);
  return refus === null ? null : refusDeValeurDit(refus, [g.geste]);
}

/** Le refus du geste `g` que dit la session `s` à l'auteur ; `null` si elle le joue. */
function refusDuGeste(s: SessionDEdition, g: GesteDEdition): string | null {
  switch (g.geste) {
    case 'valeur': return refusDeLaValeurDit(s, g);
    case 'entite':
    case 'poste': return refusDuPatchDit(s, g);
    case 'nommer':
    case 'identifier': return refusDuRenommage(s, g);
    case 'tirer':
    case 'relancer': return refusDuTirageDit(s, g);
    case 'dupliquer':
    case 'troupe': return copiesDeLaSelection(s, g) ? null : t('ecran.editeur.copies.refus');
    default: return null;
  }
}

/** Les verbes des formulaires de l'inspecteur. */
export const VERBES_DE_FORMULAIRE = ['nommer', 'identifier', 'decrire', 'drapeau', 'valeur', 'troupe', 'tirer'] as const;

/** Si `g` est l'issue de l'écriture d'un enregistrement au dépôt : `{ geste: 'enregistrement', reussi }`, rien de plus. */
function estLIssueDUnEnregistrement(g: unknown): g is Extract<GesteDEdition, { geste: 'enregistrement' }> {
  return estObjet(g) && g.geste === 'enregistrement' && typeof g.reussi === 'boolean' && Object.keys(g).length === 2;
}

/** Si `g` est l'issue du chargement d'une planche : `{ geste: 'chargement', image }`, `image` nulle ou
 *  `{ largeur, hauteur }` en pixels entiers positifs, rien de plus. */
function estLIssueDUnChargement(g: unknown): g is Extract<GesteDEdition, { geste: 'chargement' }> {
  if (!estObjet(g) || g.geste !== 'chargement' || Object.keys(g).length !== 2 || !('image' in g)) return false;
  const { image } = g;
  return image === null || (estObjet(image) && Object.keys(image).length === 2 && [image.largeur, image.hauteur].every((n) => estEntier(n) && n > 0));
}

/** Si `g` est l'issue du chargement d'un chapitre du `Source/` : `{ geste: 'chapitre', book, ch, texte }`, son livre et
 *  son chapitre en chaînes, `texte` le Markdown du chapitre ou `null` s'il n'a pas pu se charger, rien de plus. */
export function estLIssueDUnChapitre(g: unknown): g is Extract<GesteDEdition, { geste: 'chapitre' }> {
  return estObjet(g) && g.geste === 'chapitre' && Object.keys(g).length === 4 && typeof g.book === 'string' && typeof g.ch === 'string'
    && 'texte' in g && (g.texte === null || typeof g.texte === 'string');
}

/** Si `g` est un geste du pointeur : `{ geste: 'appui' | 'glisse' | 'relache', point: { case: { x, y }, f: { x, y } } }`,
 *  la case en entiers, le point fractionnaire en nombres finis, rien de plus. */
function estUnGesteDuPointeur(g: unknown): g is Extract<GesteDEdition, { point: unknown }> {
  if (!estObjet(g) || !['appui', 'glisse', 'relache'].includes(g.geste as string) || Object.keys(g).length !== 2 || !estObjet(g.point)) return false;
  const { point } = g;
  if (Object.keys(point).length !== 2 || !estObjet(point.case) || !estObjet(point.f)) return false;
  const { case: c, f } = point;
  return Object.keys(c).length === 2 && estEntier(c.x) && estEntier(c.y) && Object.keys(f).length === 2 && estNombre(f.x) && estNombre(f.y);
}

/** Le geste d'édition que joue `jeu` sur la session `s`, le même pour tous les hôtes : `{ type, args }`, le formulaire de
 *  l'inspecteur (`gesteDuFormulaire`), refusé en `validation` s'il n'est pas celui des zones, en `regle` de son refus
 *  (`refusDuFormulaire`) ; ou `{ edition }` : l'issue d'un enregistrement, d'un chargement de planche ou du chapitre
 *  attendu, refusée en `validation` hors de leur attente, un geste du pointeur, l'entité `entite` venue d'ailleurs à
 *  coller (`{ geste: 'coller', entite }`), refusée en `regle` sans case pointée sur la couche (`refusHorsCouche`) ou de sa
 *  première faute (`fautesDeLEntite`, dite par `refusDeValeurDit`), ou le geste d'un bouton des zones
 *  (`boutonDeLEdition`), refusé en `validation` sans lui, en `regle` de son refus. Une valeur que la session n'écrit pas
 *  (`refusDeLaValeurDit`), un patch d'entité ou de poste qu'elle refuse (`refusDuPatchDit`), un nom, un identifiant qu'elle ne donne pas (`refusDuRenommage`), un tirage qu'elle ne joue pas
 *  (`refusDuTirageDit`), une copie sans case où tenir (`copiesDeLaSelection`, #6653), ou, au placement, une case où le personnage glissé ne tient pas (`tientALaCase`) se refuse en `regle`. Les
 *  effets d'`enregistrer` et de `tester` restent à l'hôte qui les porte. #6548 */
export function gesteDuJeuDeLEdition(s: SessionDEdition, jeu: object): GesteDEdition {
  let geste: GesteDEdition;
  if ('type' in jeu) {
    const zones = zonesDeLEditeur(s);
    const nomme = gesteDuFormulaire(zones, jeu);
    valider(nomme, 'editer : un formulaire des zones editeur.*, { type: nommer | identifier | decrire | drapeau, args: [texte] }, { type: tirer, args: [etablissement?, generateur, des] } ou { type: valeur, args: [porteur, chemin, valeur?] }');
    const refuse = refusDuFormulaire(zones, jeu.type);
    if (refuse) throw new ErreurDeGeste('regle', refuse);
    geste = nomme!;
  } else {
    const edition = 'edition' in jeu ? jeu.edition : undefined;
    if (estLIssueDUnEnregistrement(edition)) valider(s.depot?.enCours, 'editer : aucun enregistrement en cours');
    else if (estLIssueDUnChargement(edition)) valider(s.chargement, 'editer : aucun chargement de planche en cours');
    else if (estLIssueDUnChapitre(edition)) {
      const { book, ch } = edition;
      valider(s.source.chapitreEnAttente?.book === book && s.source.chapitreEnAttente.ch === ch, `editer : chapitre, ${book} ch.${ch} n’est pas le chapitre attendu`);
    }
    else if (estObjet(edition) && edition.geste === 'coller' && 'entite' in edition && Object.keys(edition).length === 2) {
      const horsCouche = refusHorsCouche(s);
      if (horsCouche) throw new ErreurDeGeste('regle', horsCouche);
      const [faute] = fautesDeLEntite(edition.entite, s.catalogue);
      if (faute) throw new ErreurDeGeste('regle', refusDeValeurDit({ regle: faute.message }, faute.chemin));
    }
    else if (estUnGesteDuPointeur(edition)) {
      if (s.placementDePersonnages && edition.geste === 'glisse' && s.geste && !tientALaCase(s, edition.point.case)) throw new ErreurDeGeste('regle', t('ecran.editeur.placement.refus'));
    }
    else {
      const b = boutonDeLEdition(zonesDeLEditeur(s), edition);
      valider(b, 'editer : edition, un geste du pointeur ({ geste: appui | glisse | relache, point: { case: { x, y }, f: { x, y } } }, la case en entiers), l’issue d’un enregistrement ({ geste: enregistrement, reussi }), celle d’un chargement de planche ({ geste: chargement, image: { largeur, hauteur } | null }), celle du chapitre attendu ({ geste: chapitre, book, ch, texte: texte | null }) ou le geste `{ edition }` d’un bouton des zones editeur.*');
      if (b!.refus) throw new ErreurDeGeste('regle', b!.refus);
    }
    geste = edition as GesteDEdition;
  }
  const refus = refusDuGeste(s, geste);
  if (refus) throw new ErreurDeGeste('regle', refus);
  return geste;
}

/** La session `s` après le jeu `jeu` (`gesteDuJeuDeLEdition`, puis `editer`) : ce que joue un hôte sans effet propre à
 *  `enregistrer` ni à `tester`. #6548 */
export const jouerDansLEdition = (s: SessionDEdition, jeu: object): SessionDEdition => editer(s, gesteDuJeuDeLEdition(s, jeu));

/** Le terrain de la scène en jeu d'une session (`terrainDeLaScene`), une fois par scène et par catalogue. */
const terrainDeLaVue = memoParIdentiteEtDeps<Scene, TerrainEnVue>(memoByRef);

/** Le terrain de la scène éditée de la session `s`, telle qu'elle se joue (`vueDeLaScene`), tout en vue sous le catalogue
 *  de la session : le même objet tant que ni la scène ni le catalogue ne changent. #6548 */
export const terrainDeLEdition = (s: SessionDEdition, couche?: number): TerrainEnVue => {
  const scene = vueDeLaScene(s);
  return terrainDeLaVue(scene, [s.catalogue, couche], () => terrainDeLaScene(scene, s.catalogue, couche));
};
