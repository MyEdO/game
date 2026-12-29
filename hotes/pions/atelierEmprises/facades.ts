/** Les ouvertures, enseignes et décalages d'une façade, lus au pointeur et vérifiés. */
import { type Atelier, auNiveau, contourActif, niveauActif, taille } from './atelier';
import { type Ajout, type Enseigne, type Maison, type Ouverture, type Point, type VoletsDeFenetre, estEnseigne, estOuverture } from './contrat';
import type { Emprise, SegmentTrace } from '../documentEmprises';
import { demiOuverture, distance, milieu, niveauDe } from './geometrie';
import { carreDeLaDistanceAuSegment, contourDuNiveau } from '../../../src/geometry/contour';

export function segmentAcces(atelier: Atelier, contour: Point[], cote: number, x: number, demi: number): SegmentTrace {
  const a = contour[cote], b = contour[(cote + 1) % contour.length];
  const centreMur = milieu(a, b), longueur = distance(a, b) * atelier.repere.metresPerTile;
  const position = (u: number) => ({
    x: centreMur.x + (a.x - b.x) * u / longueur,
    y: centreMur.y + (a.y - b.y) * u / longueur,
  });
  return [position(x - demi), position(x + demi)];
}
function reglerFacade(atelier: Atelier, e: Emprise, maison: Maison, cote: number, longueur: number, ajouts: Ajout[]) {
  const etroite = longueur <= 4.5;
  const actuel = e.cotesAveugles?.includes(cote) ? 'mur aveugle'
    : e.devantsLibres?.etroite.includes(cote) ? 'devanture étroite'
    : e.devantsLibres?.baie.includes(cote) ? e.sansAuvent?.includes(cote) ? 'baie sans auvent' : 'baie avec auvent'
    : 'façade normale';
  const suspendue = ajouts.some((a) => a.type === 'porteDeFacade' || a.type === 'portail');
  const info = 'Mur ' + (cote + 1) + ' · ' + actuel + (suspendue ? ' · devanture désactivée par l’accès. ' : '. ');
  const aveugle = atelier.facade.value === 'aveugle', devanture = atelier.facade.value === 'devanture';
  if (aveugle && ajouts.length) return { info, erreur: 'Retirez les ajouts de ce mur avant de le rendre aveugle.' };
  if (devanture) {
    if (ajouts.some((a) => estOuverture(a) || a.type === 'partiesDuChantier'))
      return { info, erreur: 'Une ouverture ou un chantier occupe déjà ce mur.' };
    if (maison.sansFenetres || maison.aile || maison.gabarit || (!maison.ossatureBois
        && (maison.floors < 2 || !['marchand', 'artisan', 'place'].includes(maison.genre))))
      return { info, erreur: 'Ce modèle ne permet pas de devanture.' };
    if (longueur < 1.53) return { info, erreur: 'Mur trop court pour une devanture.' };
  }
  const suite = { ...e };
  const regler = (rangs: number[] = [], activer: boolean) => {
    const autres = rangs.filter((i) => i !== cote);
    if (activer) autres.push(cote);
    return autres;
  };
  suite.cotesAveugles = regler(e.cotesAveugles, aveugle);
  suite.sansAuvent = regler(e.sansAuvent, devanture && !etroite && atelier.entree('sans-auvent').checked);
  suite.devantsLibres = {
    etroite: regler(e.devantsLibres?.etroite, devanture && etroite),
    baie: regler(e.devantsLibres?.baie, devanture && !etroite),
  };
  if (!suite.cotesAveugles.length) delete suite.cotesAveugles;
  if (!suite.sansAuvent.length) delete suite.sansAuvent;
  if (!suite.devantsLibres.etroite.length && !suite.devantsLibres.baie.length) delete suite.devantsLibres;
  return { info, suite };
}
export function murProche(atelier: Atelier, e: Emprise, point: Point, contour = e.contour) {
  let cote = -1, limite = (12 / taille(atelier)) ** 2;
  contour.forEach((a, i, mur) => {
    const d = carreDeLaDistanceAuSegment(point, a, mur[(i + 1) % mur.length]);
    if (d < limite) { limite = d; cote = i; }
  });
  return cote;
}
function abscisseMur(atelier: Atelier, point: Point, a: Point, b: Point) {
  const m = milieu(a, b);
  return ((point.x - m.x) * (a.x - b.x) + (point.y - m.y) * (a.y - b.y)) * atelier.repere.metresPerTile / distance(a, b);
}
function murDuNiveau(atelier: Atelier, e: Emprise, maison: Maison, cote: number, etage: number) {
  const contour = maison.retraitsDeNiveau?.length
    ? contourDuNiveau(e.contour, maison.retraitsDeNiveau, etage, atelier.repere.metresPerTile) : e.contour;
  const a = contour[cote], b = contour[(cote + 1) % contour.length];
  const retrait = maison.retraitsDeNiveau?.find((r) => r.niveau === etage && r.cote === cote)?.retraitM ?? 0;
  return { a, b, retrait, longueur: distance(a, b) * atelier.repere.metresPerTile };
}
function verifierEnseigne(atelier: Atelier, e: Emprise, maison: Maison, cote: number, a: Enseigne) {
  const { bas, haut, demi, decalage = 0 } = atelier.options.trace.encombrementDHabillage(a, maison);
  const pied = Math.min(bas, a.y), sommet = a.type === 'enseigneSuspendue' ? Math.max(haut, a.y + a.h) : haut;
  if (pied < 0 || sommet > maison.h) return 'L’enseigne et son attache doivent tenir entre le sol et la rive.';
  const origine = murDuNiveau(atelier, e, maison, cote, niveauDe(a, maison));
  for (let i = 0; i < maison.floors; i++) {
    if (sommet <= i * maison.story || (i < maison.floors - 1 && pied >= (i + 1) * maison.story)) continue;
    const mur = murDuNiveau(atelier, e, maison, cote, i);
    if (mur.retrait !== origine.retrait) return 'L’enseigne ne peut pas chevaucher deux niveaux décalés sur ce mur.';
    const x = a.x + decalage + abscisseMur(atelier, milieu(origine.a, origine.b), mur.a, mur.b);
    if (Math.abs(x) + demi > mur.longueur / 2) return 'L’enseigne ou son attache dépasse le bord du mur.';
  }
}
export function verifierEncadrements(atelier: Atelier, e: Emprise, maison: Maison, etage: number, contour: Point[]) {
  for (const a of e.ajouts ?? []) {
    if (a.cote === undefined || !atelier.options.trace.estHabillageDeMur(a)) continue;
    if (estEnseigne(a)) {
      const erreur = verifierEnseigne(atelier, e, maison, a.cote, a);
      if (erreur) throw new Error(erreur);
      continue;
    }
    if (niveauDe(a, maison) !== etage) continue;
    const longueur = distance(contour[a.cote], contour[(a.cote + 1) % contour.length]) * atelier.repere.metresPerTile;
    if (Math.abs(a.x) + atelier.options.trace.encombrementDHabillage(a, maison).demi > longueur / 2)
      throw new Error('Une ouverture, son encadrement ou ses volets dépasseraient le mur ' + (a.cote + 1) + '.');
  }
}
function decalerMur(atelier: Atelier, e: Emprise, maison: Maison, cote: number, etage: number) {
  const champ = atelier.entree('decalage'), retraitM = champ.valueAsNumber;
  if (!champ.validity.valid || !Number.isFinite(retraitM)) throw new Error('Indiquez un décalage en mètres.');
  if (!Number.isInteger(etage) || etage < 0 || etage >= maison.floors - 1)
    throw new Error('Choisissez un niveau sous le dernier étage.');
  const retraits = maison.retraitsDeNiveau ?? [];
  const cible = (r: typeof retraits[number]) => r.niveau === etage && r.cote === cote;
  const actuel = retraits.find(cible)?.retraitM ?? 0;
  const retraitsDeNiveau = retraits.filter((r) => !cible(r));
  if (retraitM !== 0) retraitsDeNiveau.push({ niveau: etage, cote, retraitM });
  const batisseur = { ...maison };
  if (retraitsDeNiveau.length) batisseur.retraitsDeNiveau = retraitsDeNiveau;
  else delete batisseur.retraitsDeNiveau;
  const apercu = contourDuNiveau(e.contour, batisseur.retraitsDeNiveau, etage, atelier.repere.metresPerTile);
  verifierEncadrements(atelier, e, batisseur, etage, apercu);
  const info = 'Mur ' + (cote + 1) + ' · décalage actuel ' + actuel.toLocaleString('fr-FR') + ' m. ';
  return { suite: { ...e, batisseur }, apercu, info };
}
export function facadeAuPoint(atelier: Atelier, e: Emprise, point: Point, contour = contourActif(atelier, e)): { segment?: SegmentTrace; suite?: Emprise; erreur?: string; info?: string; apercu?: Point[] } {
  const maison = e.batisseur;
  if (maison?.type !== 'maisonMarchande') return { erreur: 'Sélectionnez une maison marchande.' };
  const ajouts = e.ajouts ?? [];
  if (atelier.mode === 'retrait') {
    let limite = (12 / taille(atelier)) ** 2;
    let segment: SegmentTrace | undefined, index = -1;
    ajouts.forEach((a, i) => {
      if (!auNiveau(atelier, a, maison)) return;
      const s = segmentAcces(atelier, contour, a.cote, a.x, demiOuverture(a));
      const d = carreDeLaDistanceAuSegment(point, ...s);
      if (d < limite) { limite = d; segment = s; index = i; }
    });
    if (!segment) return { erreur: 'Cliquez plus près d’une ouverture de ce niveau.' };
    const suite: Emprise = { ...e, ajouts: ajouts.filter((_, i) => i !== index) };
    const retire = ajouts[index];
    if ((retire.type === 'porteDeFacade' || retire.type === 'portail') && retire.cote !== undefined
        && (e.devantsLibres?.etroite.includes(retire.cote) || e.devantsLibres?.baie.includes(retire.cote))
        && suite.ajouts?.some((p) => p.cote === retire.cote && p.type === 'fenetre')
        && !suite.ajouts.some((p) => p.cote === retire.cote && (p.type === 'porteDeFacade' || p.type === 'portail')))
      return { segment, erreur: 'Passez ce mur en façade normale pour éviter de réactiver la devanture sur une fenêtre.' };
    if (!suite.ajouts?.length) delete suite.ajouts;
    return { segment, suite };
  }
  const cote = murProche(atelier, e, point, contour);
  if (cote < 0) return { erreur: 'Cliquez plus près d’un mur du bâtiment choisi.' };
  const a = contour[cote], b = contour[(cote + 1) % contour.length];
  const etage = niveauActif(atelier);
  if (atelier.mode === 'decaler') {
    try {
      const proposition = decalerMur(atelier, e, maison, cote, etage);
      const { apercu } = proposition;
      return { segment: [apercu[cote], apercu[(cote + 1) % apercu.length]], ...proposition };
    } catch (erreur) {
      return { segment: [a, b], erreur: erreur instanceof Error ? erreur.message : String(erreur) };
    }
  }
  const longueur = distance(a, b) * atelier.repere.metresPerTile, surMur = ajouts.filter((p) => p.cote === cote);
  if (atelier.mode === 'facade') return { segment: [a, b], ...reglerFacade(atelier, e, maison, cote, longueur, surMur) };
  const x = abscisseMur(atelier, point, a, b);
  const teinte = '#70472f';
  let ajout: Ouverture | Enseigne;
  if (atelier.mode === 'enseigne') {
    if (['largeur', 'hauteur', 'y', 'z'].some((cle) => !atelier.entree(cle + '-enseigne').validity.valid))
      return { segment: [a, b], erreur: 'Indiquez des dimensions positives et des distances au sol et au mur positives ou nulles.' };
    const w = atelier.entree('largeur-enseigne').valueAsNumber, h = atelier.entree('hauteur-enseigne').valueAsNumber;
    const y = etage * maison.story + atelier.entree('y-enseigne').valueAsNumber, z = atelier.entree('z-enseigne').valueAsNumber;
    if (atelier.typeEnseigne.value === 'enseignePeinte') {
      const texte = atelier.entree('texte-enseigne').value.trim();
      if (!texte) return { segment: [a, b], erreur: 'Indiquez l’inscription de l’enseigne peinte.' };
      if ((maison.aile || maison.gabarit) && !maison.retraitsDeNiveau?.length)
        return { segment: [a, b], erreur: 'Sur cette annexe, choisissez une enseigne suspendue.' };
      ajout = { type: 'enseignePeinte', cote, x, y, z, w, h, texte, couleur: atelier.entree('couleur-enseigne').value };
    } else {
      const image = atelier.imageEnseigne.value, montage = atelier.montageEnseigne.value;
      const erreur = erreurIllustration(atelier, image);
      if (erreur) return { segment: [a, b], erreur };
      ajout = { type: 'enseigneSuspendue', cote, x, y, z, w, h, image };
      if (montage === 'applique' || montage === 'potence') ajout.montage = montage;
    }
  } else if (atelier.mode === 'fenetre') {
    if (['largeur-fenetre', 'hauteur-fenetre', 'allege'].some((cle) => !atelier.entree(cle).validity.valid))
      return { erreur: 'Vérifiez les dimensions de la fenêtre et son allège.' };
    const h = atelier.entree('hauteur-fenetre').valueAsNumber, w = atelier.entree('largeur-fenetre').valueAsNumber;
    const y = etage * maison.story + atelier.entree('allege').valueAsNumber + h / 2;
    const vitrail = atelier.vitrailNeuf.value as keyof typeof atelier.options.trace.MODELES_DE_VITRAIL | '';
    if (vitrail === 'lancette' && h <= w) return { erreur: 'Une lancette est plus haute que large.' };
    ajout = { type: 'fenetre', cote, x, y, z: 0.06, w, h, graine: e.graine, couleur: '#674633',
      ...(vitrail ? { vitrail } : { ...(atelier.voletsNeufs.value && { volets: atelier.voletsNeufs.value as VoletsDeFenetre }), cintree: atelier.entree('cintree').checked }) };
  } else {
    const acces = atelier.mode === 'porte' ? 'porte' : 'portail';
    const largeur = atelier.entree('largeur-' + acces), hauteur = atelier.entree('hauteur-' + acces);
    if (!largeur.validity.valid || !hauteur.validity.valid)
      return { erreur: 'Indiquez une largeur et une hauteur positives.' };
    if (acces === 'porte') {
      const modele = atelier.modelePorte.value as Extract<Ajout, { type: 'porteDeFacade' }>['modele'];
      if (modele === 'cintree' && hauteur.valueAsNumber <= largeur.valueAsNumber / 2) return { erreur: 'La hauteur totale de la porte doit dépasser la moitié de sa largeur.' };
      ajout = { type: 'porteDeFacade', modele, cote, x, z: 0.1, largeurM: largeur.valueAsNumber, hauteurM: hauteur.valueAsNumber, couleur: maison.pierre, teinte };
    } else {
      ajout = { type: 'portail', cote, x, largeurM: largeur.valueAsNumber, hauteurM: hauteur.valueAsNumber, treuil: atelier.entree('treuil').checked, teinte, modele: atelier.modelePortail.value as Extract<Ajout, { type: 'portail' }>['modele'] };
    }
  }
  const { bas, haut, demi, decalage = 0 } = atelier.options.trace.encombrementDHabillage(ajout, maison);
  const segment = segmentAcces(atelier, contour, cote, x + decalage, estEnseigne(ajout) ? demi : demiOuverture(ajout));
  if (e.cotesAveugles?.includes(cote)) return { segment, erreur: 'Ce mur est aveugle.' };
  if (estEnseigne(ajout)) {
    if (niveauDe(ajout, maison) !== etage) return { segment, erreur: 'Choisissez le niveau du point de fixation.' };
    const erreur = verifierEnseigne(atelier, e, maison, cote, ajout);
    if (erreur) return { segment, erreur };
  } else if (ajout.type === 'fenetre') {
    if (ajout.cintree && ajout.h <= ajout.w / 2) return { segment, erreur: 'La hauteur du cintre doit dépasser la demi-largeur.' };
    const plafond = etage === maison.floors - 1 ? maison.h : (etage + 1) * maison.story;
    if (bas < etage * maison.story || haut > plafond) return { segment, erreur: 'La fenêtre et son appui doivent tenir dans le niveau.' };
    if (Math.abs(x) + demi > longueur / 2) return { segment, erreur: 'La fenêtre, ses volets ou son appui dépassent le mur.' };
    if ((e.devantsLibres?.etroite.includes(cote) || e.devantsLibres?.baie.includes(cote))
        && !surMur.some((p) => p.type === 'porteDeFacade' || p.type === 'portail'))
      return { segment, erreur: 'Passez d’abord ce mur en façade normale.' };
  } else if (ajout.type === 'porteDeFacade' && haut > (maison.floors === 1 ? maison.h : maison.story))
    return { segment, erreur: 'La porte et son encadrement doivent tenir sous le plafond du rez-de-chaussée.' };
  else if (Math.abs(x) + demi > longueur / 2 || haut > maison.h)
    return { segment, erreur: 'Le cadre de l’accès dépasse le bord ou le haut du mur.' };
  if (surMur.some((p) => {
    if (!atelier.options.trace.estHabillageDeMur(p)) return false;
    const autre = atelier.options.trace.encombrementDHabillage(p, maison);
    if (bas >= autre.haut || haut <= autre.bas) return false;
    const mur = murDuNiveau(atelier, e, maison, cote, niveauDe(p, maison));
    const centre = p.x + (autre.decalage ?? 0) + abscisseMur(atelier, milieu(mur.a, mur.b), a, b);
    return Math.abs(x + decalage - centre) < demi + autre.demi;
  })) return { segment, erreur: 'Une enseigne, une ouverture, son appui ou ses volets occupent déjà cet emplacement.' };
  const suite = { ...e, ajouts: [...ajouts, ajout] };
  try { atelier.options.trace.verifierLargeurDesPortes(suite, atelier.repere); } catch { return { segment, erreur: 'L’accès dépasse le bord du mur.' }; }
  return { segment, suite };
}
export function illustration(atelier: Atelier, nom: string) {
  const image = new Image();
  image.alt = nom;
  image.width = 120;
  image.height = 96;
  image.style.objectFit = 'contain';
  image.src = atelier.options.dossierEnseignes + '/' + atelier.options.trace.fichierEnseigneSchema.parse(nom);
  return image;
}
const imageAbsente = (nom: string) => 'Illustration introuvable ou illisible dans le dossier des enseignes du relevé : ' + nom;
export function erreurIllustration(atelier: Atelier, nom: string) {
  const resultat = atelier.options.trace.fichierEnseigneSchema.safeParse(nom);
  if (!resultat.success) return resultat.error.issues[0].message;
  if (!atelier.options.dossierEnseignes) return;
  const image = atelier.miniature.querySelector('img');
  if (!image || image.alt !== nom || !image.complete) return 'Vérification de l’illustration en cours…';
  if (!image.naturalWidth) return imageAbsente(nom);
}
