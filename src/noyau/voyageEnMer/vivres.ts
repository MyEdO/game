import { garanti } from '../../lib/garanti';
import { meteoDuLieu } from '../meteoDuLieu';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { porteursABord } from '../conseilDeBord';
import { stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { refLabel as refLabelDuCatalogue } from '../../data/schemas/catalogue/libelles';
import { dayIndex } from '../../engine/clock';
import { windForces } from '../../engine/navigationAuVent';
import { groupsFor } from '../../engine/groups';
import { diseaseDefs, maladieDeclaree, difficulteDeContraction } from '../../engine/disease';
import { expositionDue } from '../../engine/expositionDeMaladie';
import { testDeRegle } from '../../engine/reglesChiffrees';
import type { Get, Set } from '../flowTypes';
import type { CampaignVessel } from '../etat';
import { buildBand, pousseSi } from '../bandes';
import { ligneDeContraction } from '../contraction';
import type { BuiltCascadeStep } from '../stepBrand';
import { t } from '../../i18n';
import type { PlayerText } from '../../i18n/playerText';
import { nomDe } from '../../engine/nom';
import { talentQuiDispense } from '../../engine/talentsPossedes';
import { conditionsTenues } from '../soldeDuJet';
import { entreeDeSansObjet } from '../../engine/journal';
import type { SeaVoyageState } from './etat';
import { meteoDuJour, tell } from './journal';

/** Tonneau d'eau contaminé (MDG 75 l.8) — DEUX volets INDÉPENDANTS, chacun UNE bande dont les porteurs à bord
 *  (`porteursABord` : PJ et équipage collectif) sont les RANGÉES : (a) EXPOSITION de qui boit AUJOURD'HUI au tonneau
 *  contaminé la veille (`CampaignVessel.tonneauContamine`) ; (b) sinon, Test de Résistance de chaque porteur d'une maladie
 *  DÉCLARÉE qui `contaminatesWaterBarrel` (`maladies.json`). Ne lit QUE `vessel.waterLitres`. MDG 75 l.8 */
export function buildBarrelSteps(get: Get, set: Set, vessel: CampaignVessel | null): BuiltCascadeStep[] {
  if (!vessel?.waterLitres) return [];
  const { catalogue } = get();
  const maladies = diseaseDefs(catalogue);
  const aBord = porteursABord(get, set);
  if (vessel.tonneauContamine) {
    const { maladie: diseaseId } = vessel.tonneauContamine;
    const disease = refLabelDuCatalogue('maladies', { id: diseaseId }, undefined, catalogue);
    const bande = buildBand(get, {
      id: 'mer-tonneau-expose', kind: 'mer-tonneau-expose', label: t('sv.waterBarrelTainted'),
      stake: stakeRef('voyage', 'mer-tonneau-expose', { values: { disease } }, catalogue), meta: { diseaseId },
      difficulty: 'intermediaire',
      porteurs: aBord.filter(({ porteur }) => expositionDue(porteur, diseaseId, dayIndex(get().gameTime), catalogue))
        .map((p) => ({ ...p.contraction(diseaseId), difficulty: difficulteDeContraction(diseaseId, p.porteur, catalogue) })),
    });
    return bande ? [bande] : [];
  }
  const porteurs = aBord.flatMap(({ porteur, rangee }) => {
    const dz = (porteur.diseases ?? []).find((d) => maladieDeclaree(d) && maladies[d.id]?.contaminatesWaterBarrel);
    return dz ? [{ ...rangee, meta: { diseaseId: dz.id } }] : [];
  });
  const disease = [...new Set(porteurs.map((r) =>
    refLabelDuCatalogue('maladies', { id: r.meta.diseaseId }, undefined, catalogue)))].join(', ');
  const bande = buildBand(get, {
    id: 'mer-tonneau-contamine', kind: 'mer-tonneau-contamine', label: t('sv.waterBarrel'),
    stake: stakeRef('voyage', 'mer-tonneau-contamine', { values: { disease } }, catalogue),
    difficulty: 'intermediaire', porteurs,
  });
  return bande ? [bande] : [];
}

/** Immunité elfe au mal de mer (MDG 75 l.14) : groupe `elfe` de l'espèce (`grantGroups`). */
const isElfSpecies = (species: string | undefined, cat: Catalogue): boolean => groupsFor({ speciesId: species }, cat).includes('elfe');

/** Une bande par forme du mal de mer, chacune de sa maladie (`meta.diseaseId`) : le premier voyage contracte
 *  `mal-de-mer`, le mauvais temps `mal-de-mer-temporaire`. Le héros qu'un Talent dispense n'y a pas de rangée, et le
 *  journal le dit. MDG 75 l.14-19 ; CRB 021 l.562 */
export function buildSeasicknessSteps(get: Get, set: Set, sea: SeaVoyageState): BuiltCascadeStep[] {
  const { party, catalogue } = get();
  const forces = windForces(catalogue);
  const badWeather = forces.indexOf(meteoDuJour(sea).weather.vent) >= forces.indexOf('vent-violent');
  const contexte = badWeather ? 'tempeteEnMer' as const : 'premierJourEnMer' as const;
  const bande = (id: string, label: PlayerText, diseaseId: string): BuiltCascadeStep | undefined => {
    const porteurs = party.filter((h) => !h.dead && !isElfSpecies(h.species, catalogue) && expositionDue(h, diseaseId, dayIndex(get().gameTime), catalogue)).flatMap((h) => {
      const ligne = ligneDeContraction(h, diseaseId, meteoDuLieu(get()).subi, catalogue);
      const difficulty = difficulteDeContraction(diseaseId, h, catalogue);
      const test = { ...ligne.test, contexte, menace: 'maladie' as const };
      const talent = talentQuiDispense(h, test, difficulty, conditionsTenues(get()), catalogue);
      if (!talent) return [{ actor: h, ligne: { ...ligne, test }, menace: test.menace, difficulty }];
      tell(get, set, [entreeDeSansObjet(nomDe(h), { motif: 'dispenseDuTest', talent })]);
      return [];
    });
    return buildBand(get, {
      id, kind: 'mer-mal-de-mer', label,
      stake: stakeRef('voyage', 'mer-mal-de-mer', { entryId: diseaseId, values: { disease: refLabelDuCatalogue('maladies', { id: diseaseId }, undefined, catalogue) } }, catalogue),
      difficulty: 'intermediaire', meta: { diseaseId }, porteurs,
    });
  };
  const out: BuiltCascadeStep[] = [];
  if (sea.daysAtSea === 0) pousseSi(out, bande('mer-mal-de-mer-premier', t('sv.seasickFirst'), 'mal-de-mer'));
  if (badWeather) pousseSi(out, bande('mer-mal-de-mer-tempete', t('sv.seasickStorm'), 'mal-de-mer-temporaire'));
  return out;
}

/** Les jours d'un mois sans vivre frais, et ceux de soupe de chou fermenté qui rendent le Test Facile. Donnée maison. MDG 75 l.29 ; #4243 */
export const regleDuScorbut = (cat: Catalogue) => garanti(entreeDe('regles', 'maladies-a-bord', cat)?.scorbut, 'maladies-a-bord', 'cadence du scorbut');

/**
 * SCORBUT — UNE bande dont les porteurs à bord appelés sont les RANGÉES (`porteursABord` : PJ et équipage
 * collectif), comme le Mal de mer ci-dessus. Appelé : le porteur dont les jours sans vivre frais
 * (`regimeDeBord`) atteignent un multiple de `joursDuMois`. Difficulté de RANGÉE : celle de la règle `prevenir-le-scorbut` pour qui a mangé
 * `joursDeSoupe` jours de soupe de chou fermenté, celle de la maladie sinon. `avant` : les comptes d'avant un
 * repas, seul appelé qui l'a vu changer. MDG 75 l.29-31
 */
export function buildScurvySteps(get: Get, set: Set, avant?: ReadonlyMap<string, number>): BuiltCascadeStep[] {
  const { catalogue } = get();
  const { joursDuMois, joursDeSoupe } = regleDuScorbut(catalogue);
  const appeles = porteursABord(get, set).filter(({ id, porteur }) => {
    const jours = porteur.regimeDeBord?.joursSansVivreFrais ?? 0;
    return jours > 0 && jours % joursDuMois === 0 && avant?.get(id) !== jours && expositionDue(porteur, 'scorbut', dayIndex(get().gameTime), catalogue);
  });
  if (!appeles.length) return [];
  const disease = refLabelDuCatalogue('maladies', { id: 'scorbut' }, undefined, catalogue);
  const bande = buildBand(get, {
    id: 'mer-scorbut', kind: 'mer-scorbut', label: t('sv.scurvy'),
    stake: stakeRef('voyage', 'mer-scorbut', { entryId: 'scorbut', values: { disease } }, catalogue),
    difficulty: 'intermediaire',
    porteurs: appeles.map(({ porteur, contraction }) => {
      const soupe = (porteur.regimeDeBord?.joursDeSoupe ?? 0) >= joursDeSoupe;
      const difficulty = soupe ? testDeRegle('prevenir-le-scorbut', 'a-la-soupe-de-chou', catalogue).difficulty : difficulteDeContraction('scorbut', porteur, catalogue);
      return { ...contraction('scorbut'), difficulty };
    }),
  });
  return bande ? [bande] : [];
}

/** Les jours sans vivre frais de chaque porteur à bord, par id de rangée (`buildScurvySteps`). */
export function joursSansFraisABord(get: Get, set: Set): Map<string, number> {
  return new Map(porteursABord(get, set).map(({ id, porteur }) => [id, porteur.regimeDeBord?.joursSansVivreFrais ?? 0]));
}
