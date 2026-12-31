/** Les `ajouts` d'un côté, posés à son repère (conception V2a-1 E3-D § 3.1, § 3.2, § 3.5). */
import type { Emprise } from '../../scene';
import { niveauDeLaCabane } from '../../../../data/schemas/grammaire/encombrementDesAjouts';
import { poserAbri } from '../abri';
import { poserPortique } from '../portique';
import type { AtelierDeBati } from '../atelier';
import { poserBanniere } from '../bannieres';
import type { MaisonMarchande } from '../comble';
import { poserEchafaudage } from '../echafaudage';
import { poserGalerie } from '../galerie';
import { poserGuichet } from '../guichet';
import { couleur, lotDe, type Plan } from '../lot';
import { poserMascaron } from '../mascaron';
import { porteAPoser } from '../modelesDePorte';
import { poserPasserelle } from '../passerelle';
import { poserOriel } from '../oriel';
import { poserPerron } from '../perronDePierre';
import { poserPassageCouvert } from '../passageCouvert';
import { poserPortail } from '../portail';
import { poserPorteDeCharge } from '../porteDeCharge';
import { ETENDUE_DES_PARTIES, linteau, partiesDuChantier } from './chantier';
import type { PosteDesDevantures, SceneDuReleve } from './poste';
import { awning, shutter } from './toiles';

/** Pose l'atelier au milieu du côté `j` d'un `anneau` du lot, la rue en +z ; rend la longueur du côté. */
export function auCote(atelier: AtelierDeBati, { x, z, a }: NonNullable<Emprise['repere']>, anneau: readonly Plan[], j: number) {
  const { base, pt } = atelier;
  const [u, v] = anneau[j], [U, V] = anneau[(j + 1) % anneau.length];
  base(x, z, a);
  const [cx, , cz] = pt((u + U) / 2, 0, (v + V) / 2);
  base(cx, cz, a + Math.atan2(v - V, u - U));
  return Math.hypot(U - u, V - v);
}

/** Les `ajouts` du côté, posés à son repère ; un `partiesDuChantier` pose ses parties à l'échelle et au centre de leur
 *  union au POC, sur sa longueur utile `longueurM` centrée en `x`, puis leur linteau (conception V2a-1 E3-D § 3.1). */
export function poserLesAjouts(poste: PosteDesDevantures, ajouts: readonly NonNullable<Emprise['ajouts']>[number][], h: number, maison: MaisonMarchande, placer?: (y: number, niveau?: number) => void) {
  const { atelier, menuiserie, appliques } = poste;
  const { face, box, panel } = atelier;
  const { sansFenetres, fenetres, auvents } = maison;
  for (const ajout of ajouts) {
    placer?.('y' in ajout ? ajout.y : 0, ajout.type === 'boite' ? ajout.acces?.niveau : ajout.type === 'passerelle' ? ajout.niveau : undefined);
    if (ajout.type === 'boite') box(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, ajout.d, ajout.matiere, couleur(ajout.couleur));
    else if (ajout.type === 'porteDeFacade') menuiserie.porteDeFacade(ajout.modele, porteAPoser(ajout));
    else if (ajout.type === 'portail') poserPortail(atelier, ajout, h, couleur(maison.pierre));
    else if (ajout.type === 'mascaron') poserMascaron(atelier, ajout);
    else if (ajout.type === 'applique') appliques.applique(ajout.modele, { ...ajout, pierre: couleur(maison.pierre), toit: couleur(maison.couleurDuToit), enduit: couleur(maison.enduit) });
    else if (ajout.type === 'etai') appliques.etai(ajout);
    else if (ajout.type === 'cabane') atelier.horsDuMur(() => appliques.cabane({ ...ajout, y: niveauDeLaCabane(ajout, maison.story) * maison.story, ...(maison.ossatureBois === 'mortar' && { enduit: couleur(maison.enduit) }) }));
    else if (ajout.type === 'oriel') atelier.horsDuMur(() => poserOriel(atelier, ajout, { ...maison, toit: couleur(maison.couleurDuToit) }, couleur(ajout.couleur)));
    else if (ajout.type === 'galerie') poserGalerie(atelier, ajout, maison, couleur(ajout.couleur));
    else if (ajout.type === 'traverse') appliques.traverse(ajout);
    else if (ajout.type === 'echafaudage') atelier.horsDuMur(() => poserEchafaudage(atelier, ajout));
    else if (ajout.type === 'portique') atelier.horsDuMur(() => poserPortique(atelier, ajout, { bois: couleur(ajout.couleur), pierre: couleur(maison.pierre), tuile: couleur(maison.couleurDuToit) }));
    else if (ajout.type === 'abri') atelier.horsDuMur(() => poserAbri(atelier, ajout));
    else if (ajout.type === 'passerelle') {
      const sol = ajout.niveau * maison.story + (ajout.sureleveM ?? 0);
      atelier.horsDuMur(() => (ajout.matiere ? poserPerron(atelier, ajout, sol, couleur(maison.pierre)) : poserPasserelle(atelier, ajout, sol, maison.delabrement)));
    }
    else if (ajout.type === 'porteDeCharge') poserPorteDeCharge(atelier, ajout);
    else if (ajout.type === 'guichet') poserGuichet(atelier, ajout);
    else if (ajout.type === 'passageCouvert') atelier.horsDuMur(() => poserPassageCouvert(atelier, menuiserie, maison, ajout));
    else if (ajout.type === 'fenetre') {
      if (sansFenetres) continue;
      if (ajout.vitrail) {
        menuiserie.vitrail(ajout.vitrail, ajout.x, ajout.y, ajout.z, ajout.w, ajout.h);
        continue;
      }
      const poser = ajout.cintree ? menuiserie.fenetreCintree : menuiserie.windowAt;
      poser(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, couleur(ajout.couleur), ajout.graine, ajout.volets, fenetres);
    } else if (ajout.type === 'lanterne') menuiserie.lantern(ajout.x, ajout.y, ajout.z, ajout.modele);
    else if (ajout.type === 'volet') shutter(poste, ajout.x, ajout.y, ajout.z, ajout.w, ajout.h);
    else if (ajout.type === 'auvent') awning(poste, ajout.x, ajout.y, ajout.z, ajout.w, couleur(ajout.couleur), auvents);
    else if (ajout.type === 'enseignePeinte') menuiserie.fascia(ajout.x, ajout.y, ajout.z, ajout.w, ajout.h, ajout.texte, couleur(ajout.couleur), ajout.cadre);
    else if (ajout.type === 'enseigneSuspendue') {
      const { x, y, z, w, h, image, montage } = ajout;
      const matiere = 'enseigne-image:enseignes/' + image;
      const haut = y + h, fer = 0x443d37;
      const epaisseur = 0.09 * h, traverse = haut - epaisseur / 2;
      const consoleEnFer = (u: number, portee: number) => {
        const levee = Math.min(0.42, 0.4 * Math.max(0, portee));
        box(u, traverse + levee / 2, 0.015, 0.125, levee + 0.16, 0.085, 'iron', fer);
        atelier.rod([u, traverse, -0.055], [u, traverse, portee], 0.06, montage === 'applique' ? 0.05 : epaisseur, fer, 'iron');
        if (portee > 0.12) atelier.rod([u, traverse + levee, 0.035], [u, traverse, portee * 0.73], 0.043, 0.043, fer, 'iron');
      };
      if (montage === 'applique') {
        panel(matiere, 0xffffff, x, y, z, w, h);
        box(x, traverse, z - 0.032, w + 0.08, epaisseur, 0.06, 'iron', fer);
        for (const sens of [-1, 1]) consoleEnFer(x + sens * 0.36 * w, z - 0.025);
      } else {
        const bout = z + (montage === 'potence' ? w : 0.85 * w);
        const fond = montage === 'potence' ? z : bout - w;
        for (const [de, a] of [[bout, fond], [fond, bout]]) face(matiere, 0xffffff, [[x, y, de], [x, y, a], [x, haut, a], [x, haut, de]]);
        if (montage === 'potence') consoleEnFer(x - 0.032, bout + 0.045);
      }
    } else if (ajout.type === 'banniereMurale') poserBanniere(atelier, ajout);
    else {
      const de = Math.min(...ajout.parties.map((p) => ETENDUE_DES_PARTIES[p][0])), a = Math.max(...ajout.parties.map((p) => ETENDUE_DES_PARTIES[p][1]));
      const s = Math.min(1, ajout.longueurM / (a - de));
      // f = 4,5 : la façade +z de `house` au POC, où `site(48)` est posé ; 9,265 : la largeur du linteau au POC
      partiesDuChantier(poste, ajout.parties, ajout.x, (de + a) / 2, s, 4.5, sansFenetres);
      linteau(atelier, ajout.x, Math.min(ajout.longueurM, s * 9.265), 4.5);
    }
  }
}

export function habillerTour(poste: PosteDesDevantures, emprise: Emprise, scene: SceneDuReleve) {
  const { atelier } = poste;
  const { maison, repere, ring } = lotDe(emprise, scene);
  for (let j = 0; j < ring.length; j++) {
    atelier.rattacher(emprise.id, j, 'habillage');
    auCote(atelier, repere, ring, j);
    poserLesAjouts(poste, (emprise.ajouts ?? []).filter((ajout) => ajout.cote === j), maison.h, maison);
  }
}
