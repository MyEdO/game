/** Chaque geste écrit dans la ville tenue, vérifié puis annulable. */
import { type Atelier, message, selection, tenter, texteDErreur, toit, traceChoisi, valider } from './atelier';
import type { Jeu } from '../../../src/hote/elements';
import { type GesteDuFormulaire, refusDeValeurDit } from '../../../src/hote/formulaire';
import type { Batiment, Decor, Emprise, SecteurTrace } from '../documentEmprises';
import { gesteDuTrace } from '../formulaireDuTrace';
import { ouvertApres } from './formulaire';
import { ouvrirLeCatalogue } from '../catalogueDuTrace';
import type { Etat, Outil, Point, TraceDe } from './contrat';
import { AUCUN_SECTEUR, avecBatiments, avecLesDecors, batimentsDe, emprisesDe, estVide, idDeDecorLibre, redistribuer, secteurDuBatiment } from './ville';
import { distance } from './geometrie';
import { basculer, lister, menu } from './menu';
import { verifierEncadrements } from './facades';
import { contourDuNiveau } from '../../../src/geometry/contour';

/** Ce qu'écrit le geste du formulaire `jeu` sur l'emprise choisie : la valeur à son chemin, la hauteur suivant ses
 *  niveaux (`hauteurAuxNiveaux`), ou l'élément de liste monté ; ou son refus. */
function ecritureDuJeu(atelier: Atelier, jeu: Jeu): { geste: GesteDuFormulaire<unknown>; emprise: Emprise } | string | undefined {
  const e = selection(atelier), montre = atelier.formulaireMontre;
  if (!e || !montre || montre.emprise !== e || atelier.conteneurDuFormulaire.disabled) return undefined;
  const geste = gesteDuTrace(jeu, [...montre.valeurs, ...montre.ajout]);
  if (!geste || geste.porteur !== e.id) return undefined;
  const ecrite = geste.geste === 'valeur' ? atelier.options.formulaire.ecritureDEmprise(e, geste.chemin, geste.valeur, atelier.options.catalogue, atelier.repere.metresPerTile)
    : atelier.options.formulaire.monteeDEmprise(e, geste.chemin, atelier.options.catalogue, atelier.repere.metresPerTile);
  if (!ecrite.ok) return refusDeValeurDit(ecrite.refus, geste.chemin);
  const [tete, cle] = geste.chemin;
  return { geste, emprise: tete === 'batisseur' && (cle === 'floors' || cle === 'story') ? atelier.options.trace.hauteurAuxNiveaux(e, ecrite.valeur) : ecrite.valeur };
}
/** Joue le geste du formulaire `jeu` sur l'emprise choisie (`ecritureDuJeu`). */
export function jouerLeFormulaire(atelier: Atelier, jeu: Jeu) {
  const ecrite = ecritureDuJeu(atelier, jeu), e = selection(atelier), montre = atelier.formulaireMontre;
  if (typeof ecrite === 'string') return message(atelier, ecrite, true);
  if (!ecrite || !e || !montre) return;
  const [tete, cle] = ecrite.geste.chemin;
  if (tete === 'id') return renommer(atelier, e, ecrite.emprise.id);
  if (tete === 'ajouts' && typeof cle === 'number') montre.ouvert = ouvertApres(montre.ouvert, ecrite.geste, e.ajouts?.length ?? 0);
  remplacer(atelier, ecrite.emprise);
}
/** Le catalogue en images des choix du formulaire montré, ceux de l'ajout ouvert en tête. */
export function montrerLeCatalogue(atelier: Atelier) {
  const montre = atelier.formulaireMontre;
  if (!montre) return;
  ouvrirLeCatalogue(atelier.cadre, {
    elements: [...montre.ajout, ...montre.valeurs],
    peindre(jeu, taille) {
      const ecrite = ecritureDuJeu(atelier, jeu);
      if (!ecrite) return '';
      if (typeof ecrite === 'string') return ecrite;
      const [tete, rang] = ecrite.geste.chemin;
      try {
        return atelier.options.trace.vignetteDuTrace(ecrite.emprise, atelier.repere, atelier.options.catalogue, taille, tete === 'ajouts' && typeof rang === 'number' ? rang : undefined);
      } catch (refus) { return texteDErreur(refus); }
    },
    jouer: (jeu) => tenter(atelier, () => jouerLeFormulaire(atelier, jeu)),
  });
}
/** Le geste qui rend la liste aplatie `emprises` et la sélection `choisie` : ses secteurs redistribués, puis
 *  l'outil `suivant`. */
export function appliquer(atelier: Atelier, emprises: Emprise[], choisie = atelier.etat.selection, suivant: Outil = 'choisir') {
  valider(atelier, emprises);
  poser(atelier, { ...atelier.etat, secteurs: redistribuer(atelier.etat, emprises, atelier.options.trace.batimentsSansLEmprise), selection: choisie }, 'fait', suivant);
}
/** Refuse l'état `suite` si un bâtiment qu'il change, ou dont il change une emprise, n'a plus de plan : la ville ne
 *  s'ouvrirait plus. */
function verifierLesInterieurs(atelier: Atelier, suite: Etat) {
  const anciens = new Set(batimentsDe(atelier.etat)), anciennes = new Map(emprisesDe(atelier.etat).map((e) => [e.id, e])), emprises = emprisesDe(suite);
  const inchangee = (e: Emprise) => { const avant = anciennes.get(e.id); return !!avant && atelier.options.trace.memeDedans(avant, e); };
  const changees = new Map(emprises.filter((e) => !inchangee(e)).map((e) => [e.id, e]));
  for (const b of batimentsDe(suite)) {
    if (anciens.has(b) && !b.emprises.some((id) => changees.has(id))) continue;
    const refus = atelier.interieur.refus(b, emprises);
    if (refus) throw new Error(`Intérieur de « ${b.label || emprises.find((e) => e.id === b.emprises[0])?.label || b.id} » : ${refus}`);
  }
}
/** Refuse l'état `suite` si une maison qu'il change en recouvre une autre. */
function verifierLesPlaces(atelier: Atelier, suite: Etat) {
  const anciennes = new Set(emprisesDe(atelier.etat)), emprises = emprisesDe(suite), nom = (e: Emprise) => e.label || e.id;
  const [paire] = atelier.options.trace.maisonsConfondues(emprises, atelier.repere.metresPerTile, new Set(emprises.filter((e) => !anciennes.has(e))));
  if (paire) throw new Error(`« ${nom(paire[0])} » et « ${nom(paire[1])} » occupent la même place.`);
}
function verifierLesFixations(atelier: Atelier, suite: Etat) {
  const secteurs = new Map(suite.secteurs.map((s) => [s.id, s]));
  for (const secteur of atelier.etat.secteurs) {
    const suivant = secteurs.get(secteur.id);
    if (!suivant?.decors.length || suivant.emprises === secteur.emprises) continue;
    const gardees = new Set(suivant.emprises), anciennes = new Set(secteur.emprises);
    const retirees = secteur.emprises.filter((e) => !gardees.has(e));
    if (!retirees.length) continue;
    const nouvelles = suivant.emprises.filter((e) => !anciennes.has(e));
    for (const d of suivant.decors) {
      const appui = (e: Emprise) => atelier.options.trace.surelevationMaximale(d, e, atelier.repere, atelier.options.catalogue);
      const mur = retirees.find((e) => appui(e) !== undefined);
      if (!mur || nouvelles.some((e) => (appui(e) ?? -1) >= (d.sureleveM ?? 0))) continue;
      throw new Error(`Retirez d’abord le décor fixé en façade de « ${mur.label || mur.id} » dans le volet Intérieur.`);
    }
  }
}
/** Pose `decors` à la place de ceux que tient le bâtiment `b` (`avecLesDecors`). */
export function ecrireLesDecors(atelier: Atelier, b: Batiment, decors: Decor[]) {
  poser(atelier, { ...atelier.etat, secteurs: avecLesDecors(atelier.etat, b, decors) }, 'fait', atelier.mode);
}
/** Pose `suite` à la place du bâtiment `b`, ou le retire ; ses emprises sont d'un même secteur. */
export function ecrireLeBatiment(atelier: Atelier, b: Batiment, suite?: Batiment) {
  const secteur = secteurDuBatiment(atelier.etat, b)!;
  const etrangere = suite?.emprises.find((id) => !secteur.emprises.some((e) => e.id === id));
  if (etrangere) throw new Error(`« ${etrangere} » n’est pas du secteur « ${secteur.id} » : passez-la d’abord dans ce secteur.`);
  const anciens = secteur.batiments ?? [], poses = suite ? [suite] : [];
  const batiments = anciens.includes(b) ? anciens.flatMap((x) => (x === b ? poses : [x])) : [...anciens, ...poses];
  poser(atelier, { ...atelier.etat, secteurs: atelier.etat.secteurs.map((s) => (s === secteur ? avecBatiments(s, batiments) : s)) }, 'fait', atelier.mode === 'vide' || atelier.mode === 'volee' ? 'choisir' : atelier.mode);
}
/** Pose l'état `suite`, à l'historique et à la file d'écriture, qui l'envoie après l'image ; Annuler et Rétablir
 *  gardent le secteur ouvert ; l'outil devient `suivant`. */
export function poser(atelier: Atelier, suite: Etat, mouvement: 'fait' | 'undo' | 'redo' = 'fait', suivant: Outil = 'choisir') {
  if (mouvement === 'fait') {
    verifierLesFixations(atelier, suite);
    verifierLesInterieurs(atelier, suite);
    verifierLesPlaces(atelier, suite);
    atelier.apres.length = 0;
  }
  else (mouvement === 'undo' ? atelier.avant : atelier.apres).pop();
  const pile = mouvement === 'undo' ? atelier.apres : atelier.avant;
  pile.push(atelier.etat);
  if (pile.length > 100) pile.shift();
  atelier.etat = mouvement === 'fait' ? suite : { ...suite, secteurOuvert: atelier.etat.secteurOuvert };
  const { ecriture } = atelier.options;
  if (ecriture) {
    ecriture.geste(atelier.etat.secteurs);
    requestAnimationFrame(() => setTimeout(() => ecriture.envoyer(), 0));
  }
  if (atelier.reference) {
    const [u, v] = atelier.reference;
    const correspond = (a: Point, b: Point) => (distance(a, u) < 1e-8 && distance(b, v) < 1e-8)
      || (distance(a, v) < 1e-8 && distance(b, u) < 1e-8);
    if (!emprisesDe(atelier.etat).some((e) => e.contour.some((a, i) => correspond(a, e.contour[(i + 1) % e.contour.length]))
      || toit(atelier, e).some(([a, b]) => correspond(a, b)))) atelier.reference = undefined;
  }
  lister(atelier);
  basculer(atelier, suivant);
}
export function verifierHabillages(atelier: Atelier, e: Emprise): Emprise {
  if (e.batisseur?.type !== 'maisonMarchande') return e;
  const maison = e.batisseur;
  if (maison.visExterieure || maison.retraitsDeNiveau || atelier.mode === 'decaler') valider(atelier, [e]);
  if (maison.visExterieure) atelier.tracesVis.set(e, atelier.options.trace.trajetDeVis(e, atelier.repere));
  if (maison.retraitsDeNiveau && e.contour !== emprisesDe(atelier.etat).find((a) => a.id === e.id)?.contour)
    for (const etage of new Set(maison.retraitsDeNiveau.map((r) => r.niveau)))
      verifierEncadrements(atelier, e, maison, etage, contourDuNiveau(e.contour, maison.retraitsDeNiveau, etage, atelier.repere.metresPerTile));
  return e;
}
/** `voisins` arrivent déjà passés par `verifierHabillages`, sous le nom de chacun (`finir`). */
export function remplacer(atelier: Atelier, choisie: Emprise, ...voisins: Emprise[]) {
  const parId = new Map([verifierHabillages(atelier, choisie), ...voisins].map((e) => [e.id, e]));
  appliquer(atelier, emprisesDe(atelier.etat).map((a) => parId.get(a.id) ?? a), choisie.id);
}
/** Renomme l'emprise `e` en `id` à son rang dans son secteur, et les liaisons suivies qui la citent
 *  (`portailVers.pilier`, `courtines`), chacune dans le sien. */
function renommer(atelier: Atelier, e: Emprise, id: string) {
  const suivre = (a: Emprise): Emprise => {
    const b = a.batisseur;
    if (b?.type === 'cloture' && b.portailVers?.pilier === e.id) return { ...a, batisseur: { ...b, portailVers: { ...b.portailVers, pilier: id } } };
    if (b?.type === 'maisonMarchande' && b.courtines?.some((c) => c.vers === e.id))
      return { ...a, batisseur: { ...b, courtines: b.courtines.map((c) => (c.vers === e.id ? { ...c, vers: id } : c)) } };
    return a;
  };
  const renommee = { ...suivre(e), id };
  const secteurs = atelier.etat.secteurs.map((secteur) => {
    const emprises = secteur.emprises.map((a) => (a === e ? renommee : suivre(a)));
    if (emprises.every((a, i) => a === secteur.emprises[i])) return secteur;
    return avecBatiments({ ...secteur, emprises }, atelier.options.trace.batimentsDeLEmpriseRenommee(secteur.batiments ?? [], e.id, id));
  });
  valider(atelier, secteurs.flatMap((secteur) => secteur.emprises));
  poser(atelier, { ...atelier.etat, secteurs, selection: id });
}
/** Retire de toute la ville les ajouts qu'une maison voisine avale. */
export function desencombrer(atelier: Atelier) {
  const anciennes = emprisesDe(atelier.etat), emprises = atelier.options.trace.sansAjoutsAvales(anciennes, atelier.repere);
  const compte = (liste: readonly Emprise[]) => liste.reduce((n, e) => n + (e.ajouts?.length ?? 0), 0), retires = compte(anciennes) - compte(emprises);
  if (retires) appliquer(atelier, emprises);
  message(atelier, retires ? `${retires} ajouts logés chez un voisin retirés.` : 'Aucun ajout n’est logé chez un voisin.');
}
/** Habille les maisons ordinaires du secteur ouvert : le métier que dit leur nom, son enseigne, une lanterne et des objets devant la porte. */
export function habillerLeSecteur(atelier: Atelier) {
  const { etat, repere, options: { trace, catalogue } } = atelier, secteur = etat.secteurs.find((s) => s.id === etat.secteurOuvert);
  if (!secteur) throw new Error(AUCUN_SECTEUR);
  const autres = etat.secteurs.filter((s) => s !== secteur), pris = new Set<string>();
  const suite = trace.habillerLesMaisons(secteur, { emprises: autres.flatMap((s) => s.emprises), decors: autres.flatMap((s) => s.decors) },
    new Set(batimentsDe(etat).flatMap((b) => b.emprises)), repere, catalogue, (maison, prop) => {
      const id = idDeDecorLibre(etat, maison, prop, pris);
      pris.add(id);
      return id;
    });
  const maisons = suite.emprises.filter((e, i) => e !== secteur.emprises[i]);
  if (maisons.length) {
    valider(atelier, maisons);
    poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? suite : s)) });
  }
  message(atelier, maisons.length ? `Maisons habillées dans « ${secteur.id} » : ${maisons.length}, objets devant leurs portes : ${pris.size}.` : `Aucune maison de « ${secteur.id} » n’attend d’habillage.`);
}
/** Renforce les maisons de pierre du secteur ouvert : contreforts sur l'appareil, soubassements et chaînes d'angle sur le mur lisse. */
export function maconnerLeSecteur(atelier: Atelier) {
  const { etat, repere, options: { trace, catalogue } } = atelier, secteur = etat.secteurs.find((s) => s.id === etat.secteurOuvert);
  if (!secteur) throw new Error(AUCUN_SECTEUR);
  const emprises = trace.maconnerLesMaisons(secteur.emprises, etat.secteurs.filter((s) => s !== secteur).flatMap((s) => s.emprises), repere, catalogue);
  const maisons = emprises.filter((e, i) => e !== secteur.emprises[i]);
  if (maisons.length) {
    valider(atelier, maisons);
    poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? { ...secteur, emprises } : s)) });
  }
  message(atelier, maisons.length ? `Maisons de pierre renforcées dans « ${secteur.id} » : ${maisons.length}.` : `Aucune maison de pierre de « ${secteur.id} » n’attend de renfort.`);
}
/** Remet de niveau les égouts de biais du secteur ouvert. */
export function mettreLeSecteurDeNiveau(atelier: Atelier) {
  const { etat, repere, options: { trace } } = atelier, secteur = etat.secteurs.find((s) => s.id === etat.secteurOuvert);
  if (!secteur) throw new Error(AUCUN_SECTEUR);
  const { emprises, laissees } = trace.mettreLesToitsDeNiveau(secteur.emprises, repere);
  const maisons = emprises.filter((e, i) => e !== secteur.emprises[i]);
  if (maisons.length) {
    valider(atelier, maisons);
    poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? { ...secteur, emprises } : s)) });
  }
  message(atelier, (maisons.length ? `Toits remis de niveau dans « ${secteur.id} » : ${maisons.length}.` : `Aucun toit de « ${secteur.id} » n’est à remettre de niveau.`)
    + (laissees.length ? ` À tracer à la main : ${laissees.join(', ')}.` : ''));
}
/** Écarte des murs les décors du dehors du secteur ouvert. */
export function degagerLeSecteur(atelier: Atelier) {
  const { etat, repere, options: { trace, catalogue } } = atelier, secteur = etat.secteurs.find((s) => s.id === etat.secteurOuvert);
  if (!secteur) throw new Error(AUCUN_SECTEUR);
  const tous = <K extends 'decors' | 'terrasses' | 'montees'>(cle: K) => etat.secteurs.flatMap((s): NonNullable<SecteurTrace[K]>[number][] => s[cle] ?? []);
  const { ecartes, coinces } = trace.decorsHorsDesMurs(secteur.decors, { emprises: emprisesDe(etat), decors: tous('decors'), terrasses: tous('terrasses'), montees: tous('montees') }, repere, catalogue);
  if (ecartes.size) poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? { ...s, decors: s.decors.map((d) => ecartes.get(d) ?? d) } : s)) });
  message(atelier, (ecartes.size ? `Décors de « ${secteur.id} » écartés d’un mur : ${ecartes.size}.` : `Aucun décor de « ${secteur.id} » n’est à écarter d’un mur.`)
    + (coinces.length ? ` Sans place à portée : ${coinces.map((d) => d.id).join(', ')}.` : ''));
}
/** Garnit les places vides du secteur ouvert : au large de ses maisons, ce que leur genre ou l'herbe y tient. */
export function garnirLeSecteur(atelier: Atelier) {
  const { etat, repere, options: { trace, catalogue, fleuve } } = atelier, secteur = etat.secteurs.find((s) => s.id === etat.secteurOuvert);
  if (!secteur) throw new Error(AUCUN_SECTEUR);
  const pris = new Set<string>(), tous = <K extends 'decors' | 'sols' | 'montees' | 'terrasses'>(cle: K) => etat.secteurs.flatMap((s): NonNullable<SecteurTrace[K]>[number][] => s[cle] ?? []);
  const decors = trace.garnirLesPlaces(secteur.emprises, { emprises: emprisesDe(etat), decors: tous('decors'), sols: tous('sols'), montees: tous('montees'), terrasses: tous('terrasses'), fleuve }, repere, catalogue, (maison, prop) => {
    const id = idDeDecorLibre(etat, maison, prop, pris);
    pris.add(id);
    return id;
  });
  if (decors.length) poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? { ...s, decors: [...s.decors, ...decors] } : s)) });
  message(atelier, decors.length ? `Places de « ${secteur.id} » garnies : ${decors.length} décors.` : `Aucune place vide dans « ${secteur.id} ».`);
}
/** Refait le devant de la maison choisie : ce que son métier tient dehors, sa pièce maîtresse d'abord. */
export function refaireLeDevant(atelier: Atelier) {
  const { etat, repere, options: { trace, catalogue } } = atelier, e = selection(atelier);
  if (!e) throw new Error('Choisissez d’abord une maison.');
  const secteur = etat.secteurs.find((s) => s.emprises.includes(e))!, autres = etat.secteurs.filter((s) => s !== secteur), poses: string[] = [];
  const suite = trace.refaireLeDevant(secteur, { emprises: autres.flatMap((s) => s.emprises), decors: autres.flatMap((s) => s.decors) }, e.id, repere, catalogue, (maison, prop) => {
    const id = idDeDecorLibre(etat, maison, prop, new Set(poses));
    poses.push(id);
    return id;
  });
  if (suite !== secteur) poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? suite : s)) });
  message(atelier, suite === secteur ? `« ${e.id} » n’a pas de métier dont garnir le devant.` : `Devant « ${e.id} » : ${poses.join(', ') || 'aucun objet ne tient'}.`);
}
/** Garnit le sol choisi du décor à planter, au bord ou en rangs ; les pieds naissent au secteur du sol. */
export function planterLeSolChoisi(atelier: Atelier) {
  const { etat, repere, options: { trace, catalogue }, pasDesPieds, ecartDesPieds, decorAPlanter, disposition } = atelier, sol = traceChoisi(atelier, 'sol')!.trace as TraceDe<'sol'>;
  if (![pasDesPieds, ecartDesPieds].every((c) => c.reportValidity())) return;
  const secteur = etat.secteurs.find((s) => s.sols?.some((x) => x === sol))!, prop = decorAPlanter.value as NonNullable<Decor['decor']>['id'], pris = new Set<string>();
  const decors = trace.planterLeSol(sol, { prop, disposition: disposition.value as keyof typeof trace.DISPOSITIONS, pasM: pasDesPieds.valueAsNumber, ecartM: ecartDesPieds.valueAsNumber },
    { emprises: emprisesDe(etat), decors: etat.secteurs.flatMap((s) => s.decors), sols: etat.secteurs.flatMap((s) => s.sols ?? []) }, repere, catalogue, () => {
      const id = idDeDecorLibre(etat, sol.id, prop, pris);
      pris.add(id);
      return id;
    });
  if (decors.length) {
    poser(atelier, { ...etat, secteurs: etat.secteurs.map((s) => (s === secteur ? { ...s, decors: [...s.decors, ...decors] } : s)) }, 'fait', 'sol');
    atelier.volets.sol.liste.value = sol.id;
    menu(atelier);
  }
  message(atelier, decors.length ? `Pieds plantés sur « ${sol.id} » : ${decors.length}.` : `Aucun pied ne tient sur « ${sol.id} » : rapprochez-le du bord, ou changez de décor.`);
}
/** Passe l'emprise choisie, et le bâtiment qu'elle fait seule, à la fin du secteur ouvert. */
export function versLeSecteurOuvert(atelier: Atelier) {
  const e = selection(atelier), cible = atelier.etat.secteurOuvert;
  if (!e || !cible) return;
  const batiment = batimentsDe(atelier.etat).find((b) => b.emprises.includes(e.id));
  if (batiment && batiment.emprises.length > 1) throw new Error('Cette maison est réunie à d’autres : sortez-la d’abord de leur bâtiment.');
  const a = <T,>(secteur: SecteurTrace, liste: readonly T[], el?: T) => [...liste.filter((x) => x !== el), ...(secteur.id === cible && el ? [el] : [])];
  const deplacee = (secteur: SecteurTrace) => avecBatiments({ ...secteur, emprises: a(secteur, secteur.emprises, e) }, a(secteur, secteur.batiments ?? [], batiment));
  const secteurs = atelier.etat.secteurs.flatMap((secteur): SecteurTrace[] => {
    if (secteur.id !== cible && !secteur.emprises.includes(e)) return [secteur];
    const suite = deplacee(secteur);
    return estVide(suite) ? [] : [suite];
  });
  if (!atelier.etat.secteurs.some((secteur) => secteur.id === cible)) secteurs.push(avecBatiments({ id: cible, emprises: [e], decors: [] }, batiment ? [batiment] : []));
  poser(atelier, { ...atelier.etat, secteurs });
}
