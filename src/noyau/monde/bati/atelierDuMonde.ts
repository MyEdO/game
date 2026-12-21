import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import type { Scene } from '../scene';
import { atelierDeBati, flush } from './atelier';
import { merchantHouse } from './maison';
import { couleur, lotDe } from './lot';
import { devantures } from './devantures';
import { house } from './maisonDeLieu';
import { roofscape } from './toiture';
import { reglerLesAngles } from './angles';
import { poserLesCroisees } from './fenetresPeintes';
import { portesDuBati } from './portesDuBati';
import { coteDuPalier, escaliersDuBati, HAUTEUR_RAMPE } from './escaliersDuBati';
import { ouvrirLeBati } from './ouvertures';
import { tracerRondes } from './ronde';
import { poserOuvragesFluviaux } from './ouvragesFluviaux';
import { hersesDesPassages } from './archesFluviales';
import { poserLesTourelles, toitureDuLogis } from './tourelles';
import { poserLesCheminees } from './cheminees';
import { portailsDesClotures, poserClotures } from './clotures';

/** Les lots des maisons et la scène restante pour le volume et les toits. */
export function atelierDuMonde(scene: Scene, cat: Catalogue) {
  const marchandes = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonMarchande');
  const deLieu = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'maisonDeLieu');
  const clotures = (scene.emprises ?? []).filter((e) => e.batisseur?.type === 'cloture');
  const portees = new Set([...marchandes, ...deLieu, ...clotures]);
  const sceneDuVolume = portees.size ? { ...scene, emprises: scene.emprises!.filter((e) => !portees.has(e)) } : scene;

  const atelier = atelierDeBati();
  const toiture = roofscape(atelier);
  const devanture = devantures(atelier);
  for (const e of marchandes) {
    merchantHouse(e, scene, atelier, toitureDuLogis(e, scene, toiture));
    if (e.batisseur?.type === 'maisonMarchande' && e.batisseur.visExterieure) {
      const { ring, repere } = lotDe(e, scene);
      for (const p of e.ajouts ?? []) {
        if (p.type !== 'porteCintree' || p.cote === undefined) continue;
        const [u, v] = ring[p.cote], [U, V] = ring[(p.cote + 1) % ring.length];
        atelier.rattacher(e.id, p.cote, 'habillage');
        atelier.base(repere.x, repere.z, repere.a);
        const [x, , z] = atelier.pt((u + U) / 2, 0, (v + V) / 2);
        atelier.base(x, z, repere.a + Math.atan2(v - V, u - U));
        devanture.menuiserie.archedDoor(p.x, p.z, p.r, p.naissance, couleur(p.couleur), couleur(p.teinte));
      }
      continue;
    }
    devanture.dressLanes(e, scene);
    devanture.habillerAiles(e, scene);
  }
  for (const e of deLieu) house(e, atelier, toiture, devanture.menuiserie, devanture);
  // `masonry` (`city.js`)
  const angles = reglerLesAngles(atelier.pieces, scene);
  const portes = portesDuBati(scene, angles.pieces, cat);
  const croisees = poserLesCroisees(angles.pieces, scene, atelier, devanture.menuiserie, portes);
  const dehors = atelierDeBati();
  poserClotures(dehors, scene, clotures);
  const escaliers = escaliersDuBati(scene, portes, dehors);
  const paliers = escaliers.flatMap((s) => (s.comble?.tours ?? []).map((tour) => ({
    tour, sol: coteDuPalier(tour, 1), hauteurRampe: HAUTEUR_RAMPE,
  })));
  const exterieur = poserLesTourelles(scene, croisees.pieces, atelier, devanture.menuiserie, paliers);
  const ronde = tracerRondes(scene, escaliers);
  const pieces = ouvrirLeBati(scene, exterieur, portes, escaliers, ronde.baies);
  const { solsFluviaux, courtines } = poserOuvragesFluviaux(dehors, scene, ronde);
  const portails = portailsDesClotures(scene, dehors);
  pieces.push(...dehors.pieces);
  const { conduits, cheminees } = poserLesCheminees(scene, cat, toiture.souches, pieces, portes, escaliers);
  portes.push(...portails, ...hersesDesPassages(ronde));
  const origine = scene.origineDuReleve ?? { x: 0, z: 0 };
  const lots = flush(pieces, origine);
  return { sceneDuVolume, lots, cheminees, portes, escaliers, conduits, solsFluviaux, courtines };
}
