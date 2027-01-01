/** Les volets montrés selon l'outil et l'emprise choisie, et la liste des emprises. */
import { type Atelier, choisirNiveau, dedans, message, selection, traceChoisi, tracesDe } from './atelier';
import { montrerLeFormulaire } from './formulaire';
import { GENRES, type Outil, estDuTerrain, estEnseigne, estOuverture } from './contrat';
import { distance } from './geometrie';
import { estDInterieur } from '../atelierInterieur';
import { activerImage, tracerFond } from './vue';
import { COIFFES, consignes } from './gabarit';
import { pointsAuMoins } from './construction';
import { emprisesDe, tourelles } from './ville';
import { dessiner } from './dessin';
import { afficherTypeEnseigne, chargerHauteurs, chargerPortail, chargerVis } from './volets';
import type { Emprise } from '../documentEmprises';
import { esc } from '../../kit/kit';
import { pluriel } from '../../../src/i18n';

const optionsEcrites = new WeakMap<Element, string[]>();
export function menu(atelier: Atelier) {
  const e = selection(atelier);
  atelier.choix.value = e?.id ?? '';
  const maison = e?.batisseur?.type === 'maisonMarchande' ? e.batisseur : undefined;
  const cloture = e?.batisseur?.type === 'cloture' ? e.batisseur : undefined;
  atelier.bouton('toiture').disabled = !!cloture;
  atelier.bouton('supprimer').textContent = cloture ? 'Supprimer la clôture' : 'Supprimer le bâtiment';
  const figee = !e || atelier.mode !== 'choisir' || !!atelier.prise;
  montrerLeFormulaire(atelier, e, figee);
  atelier.interieur.montrer(e, figee);
  atelier.panneauAcces.hidden = !maison;
  atelier.chercher('[data-portail-cour]').hidden = cloture?.nature !== 'pilierDeCloture';
  atelier.bouton('poser-cour').disabled = figee || atelier.oppose.disabled;
  atelier.bouton('retirer-cour').disabled = figee || !cloture?.portailVers;
  for (const panneau of [...GENRES, 'porte', 'portail', 'fenetre', 'enseigne', 'facade', 'decaler']) atelier.chercher('[data-options-' + panneau + ']').hidden = atelier.mode !== panneau;
  atelier.chercher('[data-etage]').hidden = !choisirNiveau(atelier);
  if (maison && atelier.niveau.options.length !== maison.floors)
    atelier.niveau.innerHTML = Array.from({ length: maison.floors }, (_, i) => '<option value="' + i + '">' + (i ? 'Étage ' + i : 'Rez-de-chaussée') + '</option>').join('');
  if (maison) {
    const dernier = atelier.niveau.options[maison.floors - 1];
    dernier.disabled = atelier.mode === 'decaler';
    if (dernier.disabled && dernier.selected) atelier.niveau.selectedIndex = 0;
  }
  const perimetre = e?.contour.reduce((s, p, i, mur) => s + distance(p, mur[(i + 1) % mur.length]) * atelier.repere.metresPerTile, 0);
  const description = cloture ? `${cloture.nature} · hauteur ${cloture.h.toLocaleString('fr-FR')} m`
    : `${e?.contour.length} murs`;
  atelier.chercher('[data-mesures]').textContent = e ? `${description} · ${perimetre?.toLocaleString('fr-FR', { maximumFractionDigits: 1 })} m de périmètre` : 'Aucune emprise sélectionnée';
  for (const b of atelier.cadre.querySelectorAll<HTMLButtonElement>('[data-outil]')) {
    b.setAttribute('aria-pressed', String(atelier.mode === b.dataset.outil));
    b.disabled = estDInterieur(b.dataset.outil!) ? !atelier.interieur.actif() : b.dataset.outil === 'porte' ? !maison || !!(maison.ossatureBois || maison.aile || maison.gabarit)
      : b.dataset.outil === 'fenetre' ? !maison || !!(maison.sansFenetres || maison.aile || maison.gabarit)
      : b.dataset.outil === 'retrait' ? !maison || !e?.ajouts?.some(estOuverture)
      : b.dataset.outil === 'decaler' ? !maison || maison.floors < 2 || !!maison.visExterieure
      : b.dataset.outil === 'enseigne' || b.dataset.outil === 'tourelle' || b.dataset.outil === 'portail' || b.dataset.outil === 'facade' ? !maison
      : !maison && ['couper', 'pignon', 'croupes', 'pans', 'vis'].includes(b.dataset.outil!);
  }
  atelier.panneauTour.hidden = atelier.mode !== 'tourelle';
  activerImage(atelier);
  atelier.panneauVis.hidden = atelier.mode !== 'vis';
  if (atelier.mode === 'vis') {
    atelier.chercher('[data-editer-vis]').hidden = !maison?.visExterieure || !!atelier.points.length;
    atelier.chercher('[data-aide-vis]').textContent = atelier.points.length
      ? 'Cliquez dans la direction du départ depuis le centre. La largeur fixe le décalage au mur. Retour arrière pour reprendre le palier.'
      : maison?.visExterieure ? 'Appliquez les réglages ou cliquez sur un mur pour retracer la vis.' : consignes.vis;
  }
  atelier.tours.disabled = !!atelier.points.length;
  atelier.chercher('[data-editer-tour]').hidden = Number(atelier.tours.value) < 0 || !!atelier.points.length;
  atelier.bouton('annuler').disabled = !atelier.avant.length && !atelier.points.length && !atelier.pans.length;
  atelier.bouton('retablir').disabled = !atelier.reprises.length && (!atelier.apres.length || !!atelier.points.length || !!atelier.pans.length);
  const tenu = estDuTerrain(atelier.mode) ? traceChoisi(atelier, atelier.mode)?.points : atelier.mode === 'choisir' ? e?.contour : undefined;
  atelier.bouton('sommet').disabled = !tenu || atelier.rang < 0 || tenu.length <= pointsAuMoins(atelier);
  for (const genre of GENRES) atelier.bouton('regler-' + genre).disabled = atelier.bouton('retirer-' + genre).disabled = !traceChoisi(atelier, genre) || !!atelier.points.length;
  atelier.bouton('planter').disabled = atelier.bouton('regler-sol').disabled;
  atelier.bouton('supprimer').disabled = !e || atelier.mode !== 'choisir';
  atelier.bouton('vers-secteur').disabled = !e || atelier.mode !== 'choisir' || !!atelier.prise || !atelier.etat.secteurOuvert
    || !!atelier.etat.secteurs.find((secteur) => secteur.id === atelier.etat.secteurOuvert)?.emprises.includes(e);
  atelier.bouton('desencombrer').disabled = atelier.mode !== 'choisir' || !!atelier.prise;
  atelier.bouton('garnir').disabled = atelier.bouton('niveler').disabled = atelier.bouton('degager').disabled = atelier.bouton('maconner').disabled = atelier.bouton('habiller').disabled = atelier.mode !== 'choisir' || !!atelier.prise || !atelier.etat.secteurOuvert;
  atelier.bouton('centrer').disabled = !e;
  atelier.bouton('valider').disabled = atelier.mode !== 'pans' || !!atelier.points.length || !atelier.pans.length;
  atelier.bouton('valider').textContent = atelier.pans.length ? `Valider le toit (${atelier.pans.length} pan${pluriel(atelier.pans.length)})` : 'Valider le toit';
  atelier.bouton('fermer').disabled = atelier.points.length < pointsAuMoins(atelier);
  atelier.bouton('fermer').textContent = atelier.mode === 'pans' ? 'Fermer le pan' : atelier.mode === 'volee' ? 'Terminer l’escalier' : atelier.mode === 'couloir' ? 'Terminer le couloir' : atelier.mode === 'vide' ? 'Fermer le trou' : atelier.mode === 'piece' ? 'Fermer la pièce' : estDuTerrain(atelier.mode) ? `Fermer ${atelier.volets[atelier.mode].nom}` : 'Fermer les murs';
  atelier.bouton('stop').disabled = atelier.mode === 'choisir' && !atelier.prise;
  atelier.bouton('diagonale').disabled = atelier.mode === 'caler' || !!atelier.prise;
  atelier.chercher('[data-pente-egale]').hidden = !maison;
  for (const b of ['egale-pignon', 'egale-croupes']) atelier.bouton(b).disabled = figee;
  atelier.bouton('auto').hidden = !(e?.batisseur?.type === 'maisonMarchande' && e.batisseur.toit);
  atelier.bouton('rectangle').hidden = atelier.mode !== 'murs' || atelier.points.length < 3;
  atelier.bouton('rectangle').textContent = atelier.points.length === 3 ? 'Compléter le 4ᵉ angle · B' : 'Fermer à angle droit · B';
  atelier.bouton('oublier').hidden = !atelier.reference;
  const voir = atelier.bouton('voir');
  const raison = !emprisesDe(atelier.etat).length ? 'Tracez une emprise pour ouvrir l’aperçu 3D.'
    : atelier.points.length || atelier.pans.length ? 'Terminez le tracé en cours pour ouvrir l’aperçu 3D.' : '';
  voir.disabled = !!raison;
  voir.title = raison;
  if (raison) voir.setAttribute('aria-description', raison);
  else voir.removeAttribute('aria-description');
  atelier.plan.dataset.mode = atelier.mode;
  message(atelier, atelier.mode === 'choisir' && !emprisesDe(atelier.etat).length ? raison
    : atelier.mode === 'vis' && atelier.points.length ? 'Cliquez dans la direction du départ de la vis.'
    : atelier.mode === 'rectangle' && atelier.points.length === 1 ? 'Cliquez le deuxième angle de la façade. Maintenez P pour suivre la référence ou le premier mur du bâtiment choisi.'
    : atelier.mode === 'rectangle' && atelier.points.length === 2 ? 'Cliquez la profondeur, d’équerre sur la façade : le rectangle se ferme.'
    : atelier.mode === 'tourelle' && atelier.points.length ? 'Cliquez sur le bord du fût. Rayon minimal de 0,50 m. Retour arrière pour reprendre le centre.'
    : atelier.mode === 'tourelle' && Number(atelier.tours.value) >= 0 ? 'Modifiez la coiffe ou les hauteurs puis cliquez sur Appliquer. Pour retracer, cliquez sur le nouveau centre puis sur le bord.'
    : atelier.mode === 'choisir' && dedans(atelier) ? 'Cliquez une pièce, une porte, un escalier ou un meuble pour l’ouvrir, puis tirez ses points. Fermez le volet « Intérieur » pour revenir aux murs.'
    : atelier.bouton('rectangle').hidden ? consignes[atelier.mode]
    : atelier.points.length === 3 ? 'B pour compléter le parallélogramme et fermer les murs.'
    : 'B pour ajouter le dernier angle droit. Entrée pour fermer directement.');
  dessiner(atelier);
}
/** Porte dans `liste` les options `options`, en ne réécrivant que celles qui changent entre le début et la fin communs :
 *  un geste en change une sur 1100. */
function ecrireLesOptions(liste: Element, options: string[]) {
  const avant = optionsEcrites.get(liste) ?? [];
  optionsEcrites.set(liste, options);
  const communes = Math.min(avant.length, options.length);
  let debut = 0, fin = 0;
  while (debut < communes && avant[debut] === options[debut]) debut++;
  while (fin < communes - debut && avant[avant.length - 1 - fin] === options[options.length - 1 - fin]) fin++;
  for (let i = debut; i < avant.length - fin; i++) liste.children[debut].remove();
  const neuves = options.slice(debut, options.length - fin).join('');
  if (liste.children[debut]) liste.children[debut].insertAdjacentHTML('beforebegin', neuves);
  else liste.insertAdjacentHTML('beforeend', neuves);
}
export function lister(atelier: Atelier) {
  chargerPortail(atelier);
  const ancien = atelier.modele.value;
  const cloture = (e: Emprise) => e.batisseur?.type === 'cloture';
  const option = (e: Emprise) => `<option value="${esc(e.id)}">${cloture(e) ? 'Clôture · ' : ''}${esc(e.label || e.id)}</option>`;
  const disponibles = emprisesDe(atelier.etat);
  ecrireLesOptions(atelier.choix, ['<option value="">Choisir une emprise…</option>', ...disponibles.map(option)]);
  ecrireLesOptions(atelier.chercher('#ae-secteurs'), atelier.etat.secteurs.map((secteur) => `<option value="${esc(secteur.id)}"></option>`));
  const maisons = disponibles.filter((e) => e.batisseur?.type === 'maisonMarchande' && e.repere);
  ecrireLesOptions(atelier.modele, [...maisons, ...disponibles.filter(cloture)].map(option));
  if ([...atelier.modele.options].some((o) => o.value === ancien)) atelier.modele.value = ancien;
  else if ([...atelier.modele.options].some((o) => o.value === atelier.etat.selection)) atelier.modele.value = atelier.etat.selection!;
  const murs = disponibles.filter(cloture).length, batiments = disponibles.length - murs;
  atelier.chercher('[data-total]').textContent = `${batiments} bâtiment${pluriel(batiments)}` + (murs ? ` · ${murs} clôture${pluriel(murs)}` : '');
  for (const genre of GENRES) {
    const { liste, neuf } = atelier.volets[genre], traces = tracesDe(atelier, atelier.etat, genre), choisi = liste.value;
    ecrireLesOptions(liste, [`<option value="">${neuf}</option>`, ...traces.map(({ trace, libelle }) => `<option value="${esc(trace.id)}">${esc(libelle)} · ${esc(trace.id)}</option>`)]);
    liste.value = traces.some(({ trace }) => trace.id === choisi) ? choisi : '';
  }
  tracerFond(atelier);
}
export function basculer(atelier: Atelier, suite: Outil) {
  if (suite === 'enseigne') {
    afficherTypeEnseigne(atelier);
    atelier.enseignes.replaceChildren();
    selection(atelier)?.ajouts?.forEach((a, i) => {
      if (!estEnseigne(a) || a.cote === undefined) return;
      const libelle = a.type === 'enseignePeinte' ? a.texte : a.image;
      atelier.enseignes.add(new Option(`${i + 1} · Mur ${a.cote + 1} · ${libelle}`, String(i)));
    });
    atelier.chercher('[data-enseignes-posees]').hidden = !atelier.enseignes.length;
  }
  if (suite === 'vis') chargerVis(atelier);
  atelier.diagonaleArmee = false;
  if (suite === 'tourelle') {
    atelier.tours.innerHTML = '<option value="-1">Nouvelle tourelle</option>' + tourelles(selection(atelier)).map((t, i) =>
      `<option value="${i}">${i + 1} · ${COIFFES[t.coiffe ?? 'poivriere'].nom} · rayon ${t.radiusM.toLocaleString('fr-FR', { maximumFractionDigits: 2 })} m</option>`).join('');
    chargerHauteurs(atelier);
  }
  atelier.reprises.length = 0;
  atelier.plan.classList.remove('ae-glisse');
  atelier.points = []; atelier.pans = []; atelier.prise = undefined; atelier.rang = -1; atelier.mode = suite;
  menu(atelier);
  if (suite === 'tourelle') atelier.panneauTour.scrollIntoView({ block: 'nearest' });
  if (suite === 'vis') atelier.panneauVis.scrollIntoView({ block: 'nearest' });
}
export function choisir(atelier: Atelier, id?: string) {
  atelier.etat = { ...atelier.etat, selection: id };
  chargerPortail(atelier);
  if (id && [...atelier.modele.options].some((o) => o.value === id)) atelier.modele.value = id;
  basculer(atelier, 'choisir');
}
