/** Les biens porteurs du héros et la coque commune sur sa fiche. MyEdO/game#5236, #614, #267 */
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { cargoTotalEnc } from '../engine/cargo';
import { catalogueDu } from '../engine/catalogueDu';
import { possessionCapacity, possessionLabel, possessionLoadEnc, type Possession } from '../engine/possession';
import { nomDuNavire } from './carriers';
import { compagnieDeLaPlace, placeDuHeros } from './compagnies';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { porteurParId } from './monde/combatants';
import { ownedPossessions } from './possessionsFlow';
import { nomDuLieu } from './worldMap';

interface BienEnVue {
  uid: string;
  nature: Possession['nature'] | 'campagne';
  nom: string;
  charge: number;
  capacite?: number;
  lieu?: string;
  aBord?: string;
  blessures?: { current: number; max: number };
  moral?: number;
  eau?: number;
}

/** Aucun bien d'une autre compagnie. Le navire de campagne est commun aux membres du groupe et reste
 *  distinct des navires qu'ils possèdent en propre, même quand les coques ont le même modèle. */
export function possessionsEnVue(s: Jeu & Partial<CatalogueDeLaPartie>, id: string): BienEnVue[] {
  const place = placeDuHeros(s, id);
  if (!place || compagnieDeLaPlace(s, place) !== s.compagnieDuGroupe) return [];
  const cat = catalogueDu(s);
  const biens: BienEnVue[] = ownedPossessions(s.possessions, id).filter((p) => !p.destroyed).map((p) => {
    const { location } = p;
    const hote = location.kind === 'embarquee' && s.possessions.find((x) => x.uid === location.hostUid && !x.destroyed);
    return {
      uid: p.uid, nature: p.nature, nom: possessionLabel(p, cat),
      charge: possessionLoadEnc(p, s.possessions, cat), capacite: possessionCapacity(p, cat),
      lieu: location.kind === 'au-lieu' ? nomDuLieu(s.worldMap, location.ref.lieu) : undefined,
      aBord: hote ? possessionLabel(hote, cat) : undefined,
      blessures: p.nature === 'bete' ? porteurParId(s, p.uid)?.wounds : 'wounds' in p ? p.wounds : undefined,
      ...(p.nature === 'navire' ? { moral: p.naval.morale.score, eau: p.naval.waterLitres } : {}),
    };
  });
  const v = s.vessel;
  if (v) biens.push({
    uid: 'campagne', nature: 'campagne', nom: nomDuNavire(v, cat),
    charge: cargoTotalEnc(v.cargo ?? []), capacite: entreeDe('vehicles', v.vehicleId, cat)?.ship?.capacity,
    lieu: v.escale && nomDuLieu(s.worldMap, v.escale), blessures: v.wounds, moral: v.morale.score, eau: v.waterLitres,
  });
  return biens;
}
