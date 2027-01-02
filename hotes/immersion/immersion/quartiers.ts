/** Les battants des portes, et les quartiers d'une ville relevée dessinés autour de l'œil. */
import { type Immersion, vieillirLesOmbres } from './vivante';
import { type EtatDesPortes, type Passant, poserLesPortes } from '../portes';
import { type PorteDuBati, type Pt, espaceDeLaScene, portesBatiesAuContact } from '../../../src/noyau/index';
import { pied } from './marche';
import type { Lieu } from './lieu';
import { lecteurDeDessins } from '../dessins';
import { dessinerAutour } from '../autourDeLOeil';
import { brulerLesFoyers } from '../flammes';
import { meublerAutour } from '../mobilierAutour';
import { meubleACharger } from './poses';
import type { Servis } from './contrat';
import { boiteDe } from '../../../src/geometry/indexDeBoites';

/** Les quartiers dont le dessin se lit à la fois : le réseau des uns pendant que les autres se déplient. */
const LECTURES = 12;
const passant = (im: Immersion, zone: Parameters<Passant>[0]) => im.habitants?.occupe(zone) ?? false;
/** Pose les battants des portes, que le visiteur ouvre et qu'un passant retient. */
export const poserLesBattants = async (im: Immersion) => {
  im.battants = await poserLesPortes(im.racine, im.camera, im.portes, im.mobiles, { ...im.milieu, altitude: im.altitude }, im.matiere, im.scene3d, {
    signal: im.vie.signal,
    auContact: () => new Set(portesBatiesAuContact(im.jouee, pied(im), im.cat).map(({ id }) => id)),
    actionner: im.reglages.actionnerLaPorte && ((porte) => im.reglages.actionnerLaPorte!(porte, pied(im))),
    passant: (zone) => passant(im, zone),
  });
};
/** Dessine autour de l'œil les quartiers d'une ville relevée. */
export const ouvrirLesQuartiers = async (im: Immersion, depart: Pt, { fichiers, siennesDe }: NonNullable<Lieu['dessins']>, avancer: (part: number) => void) => {
  const lire = lecteurDeDessins(im.vie.signal), portesDe = new Map<string, PorteDuBati[]>();
  for (const p of im.portes) {
    const siennes = portesDe.get(p.emprise);
    if (siennes) siennes.push(p);
    else portesDe.set(p.emprise, [p]);
  }
  im.quartiers = dessinerAutour(depart, {
    boites: siennesDe.map((siennes) => boiteDe(siennes.flatMap((e) => e.contour.map(im.enReleve)))),
    travaux: LECTURES,
    porteesM: im.porteesM,
    async dessiner(i, vue) {
      const { lots, vantaux } = await lire(`${im.releve}/dessins/${fichiers[i][vue]}`), ouvrages = new Map(vantaux), dessin = await im.dessinerLesLots(lots);
      if (vue !== 'detail') return dessin;
      try {
        const effacer = await im.battants?.monter(siennesDe[i].flatMap((e) => portesDe.get(e.id) ?? []).map((p) => ({ ...p, vantail: ouvrages.get(p.id) })), im.compiler);
        return { ...dessin, oublier() { effacer?.(); dessin.oublier(); } };
      } catch (erreur) {
        dessin.oublier();
        throw erreur;
      }
    },
    changer(remplacement) {
      if (remplacement) im.occultations?.perimer();
      vieillirLesOmbres(im);
      im.averses?.perimerLesAbris();
      im.aDessiner = true;
    },
  });
  await im.quartiers.ouvrir(avancer);
};
/** Meuble autour de l'œil les maisons que personne n'a décrites. */
export function meublerLesMaisons(im: Immersion, servis: Servis) {
  const delabrees = new Set((im.scene3d.emprises ?? []).filter(({ batisseur: b }) => b?.type === 'maisonMarchande' && b.delabrement === 'forte').map((e) => e.id));
  const mobilier = im.mobilier = meublerAutour(im.maisonsDOffice, im.mobiles, {
    compiler: (objet) => im.compiler!(objet), signal: im.vie.signal,
    origine: im.origine, altitudeDe: (emprise) => im.altitude?.deLEmprise(emprise) ?? 0, pauvre: (emprise) => delabrees.has(emprise),
    charger: (prop, vieilli) => meubleACharger(prop, vieilli, im.cat, im.saison, servis, im.lire, im.milieu.atmosphere),
    bruler: (foyers) => brulerLesFoyers(im.scene, foyers), changer() { im.aDessiner = true; },
  });
  im.flammes.push(mobilier.flammes);
}
export function accorderLesPortes(im: Immersion, { flags }: EtatDesPortes) {
  if (im.demonte || flags === im.jouee.flags) return;
  im.jouee = { ...im.jouee, flags };
  im.espace = espaceDeLaScene(im.jouee, im.cat);
  im.battants?.accorder(im.jouee);
}
