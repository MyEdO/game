/** Ce que montrent les volets du portail, de l'enseigne, des tours et de la vis. */
import { type Atelier, coiffeChoisie, selection, valider } from './atelier';
import { emprisesDe, peutRelier, pilierDe, tourelles } from './ville';
import { erreurIllustration, illustration } from './facades';
import { dessiner } from './dessin';
import { COIFFES, FUT_PAR_DEFAUT_M } from './gabarit';

export function chargerPortail(atelier: Atelier) {
  const e = selection(atelier), pilier = pilierDe(e);
  if (!e || !pilier) return;
  const lien = pilier.portailVers;
  const candidats = emprisesDe(atelier.etat).filter((autre) => peutRelier(e, autre));
  atelier.oppose.replaceChildren(...candidats.map((p) => new Option(p.label || p.id, p.id)));
  if (lien) atelier.oppose.value = lien.pilier;
  atelier.oppose.disabled = !candidats.length;
  if (!candidats.length) atelier.oppose.add(new Option('Aucun autre pilier disponible', ''));
  atelier.hauteurCour.value = lien ? String(lien.hauteurM) : atelier.hauteurCour.defaultValue;
  atelier.teinteCour.value = lien?.teinte ?? atelier.teinteCour.defaultValue;
  atelier.grilleCour.value = lien?.grille ?? '';
  atelier.entree('ouvert-cour').checked = !!lien?.ouverteAuDepart;
  atelier.pavesRue.valueAsNumber = lien?.parvis?.rueM ?? 0;
  atelier.pavesCour.valueAsNumber = lien?.parvis?.courM ?? 0;
  atelier.bouton('poser-cour').textContent = lien ? 'Appliquer les modifications' : 'Poser le portail';
  atelier.bouton('retirer-cour').hidden = !lien;
}
export function proportionnerLIllustration(atelier: Atelier) {
  const image = atelier.miniature.querySelector('img'), largeur = atelier.entree('largeur-enseigne').valueAsNumber;
  if (atelier.typeEnseigne.value === 'enseigneSuspendue' && image?.naturalWidth && largeur > 0)
    atelier.entree('hauteur-enseigne').valueAsNumber = Math.round((1e3 * largeur * image.naturalHeight) / image.naturalWidth) / 1e3;
}
export function montrerIllustration(atelier: Atelier) {
  atelier.miniature.replaceChildren();
  atelier.etatEnseigne.textContent = '';
  if (atelier.typeEnseigne.value !== 'enseigneSuspendue' || !atelier.imageEnseigne.value) return;
  const nom = atelier.imageEnseigne.value;
  if (atelier.options.dossierEnseignes && atelier.options.trace.fichierEnseigneSchema.safeParse(nom).success) {
    const image = illustration(atelier, nom);
    image.hidden = true;
    image.onload = image.onerror = () => {
      if (!atelier.miniature.contains(image)) return;
      image.hidden = !image.naturalWidth;
      proportionnerLIllustration(atelier);
      atelier.etatEnseigne.textContent = erreurIllustration(atelier, nom) ?? '';
      if (atelier.mode === 'enseigne') dessiner(atelier);
    };
    atelier.miniature.append(image);
  }
  atelier.etatEnseigne.textContent = erreurIllustration(atelier, nom) ?? '';
}
export function afficherTypeEnseigne(atelier: Atelier) {
  montrerIllustration(atelier);
  const peinte = atelier.typeEnseigne.value === 'enseignePeinte';
  atelier.chercher('[data-peinte]').hidden = !peinte;
  atelier.chercher('[data-suspendue]').hidden = peinte;
  atelier.entree('hauteur-enseigne').readOnly = !peinte;
  atelier.chercher('[data-legende-enseigne]').textContent = (peinte ? 'Centre' : 'Bas') + ' au-dessus du sol du niveau (m)';
}
export function chargerVis(atelier: Atelier) {
  const e = selection(atelier);
  if (!e?.repere || e.batisseur?.type !== 'maisonMarchande') throw new Error('Sélectionnez une tour en pierre avec un toit tracé.');
  const b = e.batisseur;
  if (b.floors < 2) throw new Error('La vis exige au moins un étage au-dessus du rez-de-chaussée.');
  const cote = e.contour.findIndex((_, i) => !e.cotesAveugles?.includes(i));
  if (cote < 0) throw new Error('Le palier a besoin d’un mur non aveugle.');
  const vis = b.visExterieure ?? { cote, niveau: b.floors - 1, largeurM: 1.5, rapportSommet: 1, toursComplets: 0, departDeg: 0 };
  valider(atelier, [{ ...e, batisseur: { ...b, visExterieure: vis } }]);
  atelier.entree('vis-niveau').max = String(b.floors - 1);
  atelier.entree('vis-niveau').valueAsNumber = vis.niveau;
  atelier.entree('vis-largeur').valueAsNumber = vis.largeurM;
  atelier.entree('vis-rapport').valueAsNumber = vis.rapportSommet;
  atelier.entree('vis-tours').valueAsNumber = vis.toursComplets;
}
export function legenderCoiffe(atelier: Atelier) {
  atelier.chercher('[data-legende-coiffe]').textContent = COIFFES[coiffeChoisie(atelier)].legende;
  const { sansTeinte } = COIFFES[coiffeChoisie(atelier)];
  atelier.chercher('[data-heritage-legende]').textContent = sansTeinte ?? '';
  atelier.chercher('[data-couverture]').hidden = !sansTeinte;
  atelier.chercher('[data-vers]').hidden = !atelier.figureDuSommet.value;
  atelier.chercher('[data-bardeaux]').hidden = coiffeChoisie(atelier) !== 'poivriere';
  atelier.chercher('[data-dome]').hidden = coiffeChoisie(atelier) !== 'coupole';
  atelier.teinteCoiffe.disabled = atelier.heritageCoiffe.checked;
  const bati = selection(atelier)?.batisseur;
  if (atelier.heritageCoiffe.checked && bati?.type === 'maisonMarchande') atelier.teinteCoiffe.value = bati.couleurDuToit;
}
export function chargerHauteurs(atelier: Atelier) {
  const t = tourelles(selection(atelier))[Number(atelier.tours.value)];
  atelier.coiffe.value = t?.coiffe ?? 'poivriere';
  atelier.heritageCoiffe.checked = !t?.couleurDeCoiffe;
  if (t?.couleurDeCoiffe) atelier.teinteCoiffe.value = t.couleurDeCoiffe;
  atelier.entree('recourbee').checked = !!t?.recourbee;
  atelier.entree('ouverte').checked = !!t?.ouverte;
  atelier.entree('tortueuse').checked = !!t?.tortueuse;
  atelier.figureDuSommet.value = t?.couronnement ?? '';
  atelier.entree('lacet-de-la-figure').valueAsNumber = t?.lacetDeLaFigure ?? 180;
  legenderCoiffe(atelier);
  atelier.entree('fut').valueAsNumber = t?.futM ?? FUT_PAR_DEFAUT_M;
  atelier.entree('fleche').valueAsNumber = t?.flecheM ?? 4;
}
