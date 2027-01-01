/**
 * LE TRAVAIL DES COMPAGNIES (MyEdO/game#5906, MyEdO/game#6083, MyEdO/game#7147), au tour de campagne : une compagnie, celle
 * du groupe comme une compagnie pilotée, se met au travail par l'ordre `travailler` (`seMettreAuTravail`,
 * `Compagnie.travail`), dans une agglomération seulement. Chaque semaine complète au travail, chaque membre vivant qui y
 * travaille depuis son début fait ses Revenus (`payerLeTravail`), nets de sa subsistance : l'entretien ne lui débite ni
 * la nuit ni la pitance d'une semaine où il travaille (`runDailyUpkeep`). Elle reste au travail tant qu'une semaine
 * complète lui est due ou qu'aucune ne lui a été payée (`retenueAuTravail`). Aucun entre-deux ne s'y ouvre ni ne s'y clôt.
 * LDB 08 l.107-118 ; CRB 021 l.236, l.736 ; CRB 048 l.143-153 ; Lustria 83 l.100 ; MyEdO/game#7009 ; MyEdO/game#7129
 */
import { flattenFlow } from '../engine/flowCore';
import { conditionCtxDe } from './bourseFlow';
import { dataLabel } from '../data/schemas/dataLabel';
import { issueDeTest } from '../engine/issueDeTest';
import type { Get, Set } from './flowTypes';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeCompagnie } from './designations';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { Cloture } from './pendings/cloture';
import { compagnieParId, effectifDeLaCompagnie, avecLaCompagnie, changerLaCompagnie } from './compagnies';
import { estHabite, lieuDuGroupe, type MapPlace } from './worldMap';
import type { RefDeLieu } from '../data/schemas/grammaire/lieu';
import { couvreSaNote, logementDuLieu, logerLaCompagnieASonLieu, noteDuJour } from './lieuDeLaReserve';
import { revenusAPrendre } from './verdictsDInterlude/revenus';
import { revenusOuverts } from './verdictsDInterlude/accueil';
import { testDeGain } from './verdictsDInterlude/voiesDuTest';
import { contexteDuJet } from '../engine/tests';
import { catalogueDu } from '../engine/catalogueDu';
import { composeRollLabel } from './libellesDeJet';
import { groupeDUnSeul } from './jetDeGroupe';
import { idDansLaSequence, monoStep, openSequence } from './rollSeam';
import { cloturer, comptePorteursDeSuite } from './effets/suites';
import { MAIN_RENDUE } from './effets/marche';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { prendreLeGain } from './gainDesRevenus';
import type { BuiltCascadeStep } from './stepBrand';
import { activityById } from '../engine/activities';
import { jouerLesSuitesDuGain } from './gainsDEntreprise';
import { fromBrass } from '../engine/money';
import { sourceDeGain, sourceDuHeros, type IdDeSource } from './entreprises';
import { semaineCourante } from '../engine/gages';
import { garanti } from '../lib/garanti';
import { entrepris } from './gardesDuTest';

const REVENUS_DU_TRAVAIL = 'revenusDuTravail';

/** Chaque membre vivant de la compagnie `id` de `s` couvre-t-il de sa bourse un jour de sa note au logement `ref`
 *  (`noteDuJour`, `couvreSaNote`) ? PUR. LDB 08 l.107 ; MyEdO/game#6083 ; MyEdO/game#7129 */
function noteCouverte(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, ref: RefDeLieu): boolean {
  return effectifDeLaCompagnie(s, id).filter((h) => !h.dead).every((h) => couvreSaNote(s, h, fromBrass(noteDuJour(h, ref, s))));
}

/** L'ordre de travailler s'offre-t-il à la compagnie `id` de `s` : un membre vivant a ses Revenus à l'interlude
 *  (`revenusOuverts`). PUR. LDB 08 l.107 ; LDB 21 l.108-110 */
export const travailOffert = (s: Jeu & Partial<CatalogueDeLaPartie>, id: IdDeCompagnie): boolean =>
  effectifDeLaCompagnie(s, id).some((h) => !h.dead && revenusOuverts(h, catalogueDu(s)));

/** La compagnie `id` de `s` sera-t-elle nourrie au lieu `lieu` : il la loge (`logementDuLieu`), et soit il est habité
 *  (`estHabite`), où elle travaille (`travailOffert`), soit chaque membre couvre sa note (`noteCouverte`). PUR.
 *  LDB 08 l.107 ; MyEdO/game#6083, MyEdO/game#6112 */
export function nourrieAuLieu(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie, lieu: MapPlace): boolean {
  const ref = logementDuLieu(s, lieu, id);
  return ref !== undefined && ((estHabite(s.worldMap, lieu, s.catalogue) && travailOffert(s, id)) || noteCouverte(s, id, ref));
}

/** La compagnie `id` de `s`, posée à un lieu habité (`estHabite`), est-elle sans le sou : un membre vivant
 *  ne couvre pas un jour de sa note au logement du lieu (`logementDuLieu`, `noteCouverte`) ? Ailleurs, jamais. PUR. LDB 08 l.107 ; MyEdO/game#6083 */
export function sansLeSou(s: Jeu & CatalogueDeLaPartie, id: IdDeCompagnie): boolean {
  const lieu = lieuDuGroupe(s, id);
  const ref = lieu && estHabite(s.worldMap, lieu, s.catalogue) ? logementDuLieu(s, lieu, id) : undefined;
  return ref !== undefined && !noteCouverte(s, id, ref);
}

/** La compagnie `id` de `s` doit-elle rester au travail : au travail (`Compagnie.travail`), une semaine complète lui est
 *  encore due, ou aucune de ses semaines n'est payée depuis sa première semaine de travail (`travail.depuis`). PUR. */
export function retenueAuTravail(s: Jeu, id: IdDeCompagnie): boolean {
  const travail = compagnieParId(s, id)?.travail;
  return travail !== undefined && !(travail.semaine === semaineCourante(s) && travail.semaine > Math.min(...Object.values(travail.depuis)));
}

/** La compagnie `id` se met au travail sur son ordre `travailler` : sans travail, sa première semaine due est la semaine
 *  courante (`semaineCourante`, `travail.semaine`) ; chaque membre vivant absent de `travail.depuis` y
 *  entre à la semaine courante, et la compagnie loge à son lieu (`logerLaCompagnieASonLieu`). MyEdO/game#6083 */
export function seMettreAuTravail(get: Get, set: Set, id: IdDeCompagnie): void {
  const s = get();
  const travail = compagnieParId(s, id)?.travail;
  const courante = semaineCourante(s);
  const depuis = Object.fromEntries(effectifDeLaCompagnie(s, id).filter((h) => !h.dead).map((h) => [h.id, travail?.depuis[h.id] ?? courante]));
  set({ compagnies: avecLaCompagnie(s.compagnies, id, (c) => ({ ...c, travail: { semaine: travail?.semaine ?? courante, depuis } })) });
  logerLaCompagnieASonLieu(get, set, id);
}

/** La compagnie `id` quitte le travail : son travail retiré (`Compagnie.travail`) ; sans travail, rien. Retrait UNIQUE du
 *  travail : son ordre autre que `travailler`, une rencontre qui l'engage, un déplacement, sa chasse hors de la carte. */
export function quitterLeTravail(get: Get, set: Set, id: IdDeCompagnie): void {
  if (!compagnieParId(get(), id)?.travail) return;
  changerLaCompagnie(set, id, ({ travail: _travail, ...c }) => c);
}

/** La première semaine due de la compagnie au travail `id` (`travail.semaine`, avant la semaine courante), hors combat et
 *  le groupe debout (`partyWiped`), est payée : `travail.semaine` passe à la suivante, puis chaque membre vivant qui y travaille (`travail.depuis`), hors un membre à gages, que ses gages paient
 *  (`Combatant.gages`, `reglerLesGages`), fait son Test de gain (`testDeGain`), par la Source de son Entreprise qui passe son Statut
 *  (`sourceDeGain`) et dont les autres n'occupent pas toutes les pièces, s'il en a une, aux modificateurs de ses Tests de gain sur la cible, chacun une étape mono (`monoStep`,
 *  résolue à l'applier `revenusDuTravail`), toutes dans une séquence (`openSequence`) ; puis la paie se poursuit
 *  (`poursuivreLaPaie`), à la clôture de la séquence quand elle tient la main (`cloturer`). LDB 08 l.107-118 ; LDB 75 l.5 ;
 *  CRB 021 l.236, l.736 ; CRB 048 l.143-153 ; ADE3 06 l.40 ; MyEdO/game#7060 ; MyEdO/game#7129 */
function payerLaSemaineDue(get: Get, set: Set, id: IdDeCompagnie): void {
  const travail = compagnieParId(get(), id)?.travail;
  if (get().battle || get().partyWiped || !travail || travail.semaine >= semaineCourante(get())) return;
  const w = travail.semaine;
  changerLaCompagnie(set, id, (c) => ({ ...c, travail: { ...garanti(c.travail, id, 'travail de la compagnie'), semaine: w + 1 } }));
  const cat = get().catalogue;
  const prises: IdDeSource[] = [];
  const etapes = effectifDeLaCompagnie(get(), id).flatMap((h) => {
    const depuis = travail.depuis[h.id];
    if (h.dead || h.gages || depuis === undefined || depuis > w) return [];
    const source = sourceDeGain(get(), h, prises);
    const gain = testDeGain(get(), h, source);
    if (gain && source) prises.push(source.id);
    const step = gain && monoStep({
      id: `${idDansLaSequence(get, REVENUS_DU_TRAVAIL, 'test')}-${h.id}`, kind: REVENUS_DU_TRAVAIL, groupe: groupeDUnSeul(h), test: gain.voies, label: composeRollLabel(h, gain.revenus.label, {}, cat), difficulty: gain.difficulty,
      stake: stakeRef('activite', gain.revenus.id, undefined, cat),
      ligne: { surLaCible: gain.mods }, ...contexteDuJet(gain),
      meta: source ? { activite: gain.revenus.id, sourceDeRevenu: source.id } : { activite: gain.revenus.id },
    }, cat);
    return step ? [{ step, titre: dataLabel(gain.revenus.label) }] : [];
  });
  const avant = comptePorteursDeSuite(get());
  if (etapes.length) openSequence(get, set, { title: etapes[0].titre, purpose: 'test', steps: etapes.map((e) => e.step) });
  cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'poursuivreLaPaie', compagnie: id }]);
}

/** La paie de la compagnie au travail `id` après les Tests d'une semaine : sa semaine due suivante
 *  (`payerLaSemaineDue`). */
function poursuivreLaPaie(get: Get, set: Set, suite: Extract<Cloture, { verbe: 'poursuivreLaPaie' }>): void {
  payerLaSemaineDue(get, set, suite.compagnie);
}

/** Les Revenus des semaines complètes au travail : hors combat, pour chaque compagnie au travail, sa première semaine due
 *  (`payerLaSemaineDue`), dont la paie se poursuit semaine après semaine (`poursuivreLaPaie`). MyEdO/game#7009 ;
 *  MyEdO/game#7147 */
export function payerLeTravail(get: Get, set: Set): void {
  if (get().battle) return;
  for (const { id } of get().compagnies) payerLaSemaineDue(get, set, id);
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [REVENUS_DU_TRAVAIL] as const;

/** L'effet Revenus de la branche que l'issue `issue` du Test de `def` ouvre. LDB 08 l.110 */
function brancheDesRevenus(get: Get, def: NonNullable<ReturnType<typeof activityById>>, issue: ReturnType<typeof issueDeTest>) {
  const cat = get().catalogue;
  const enchainement = garanti(def.flow?.kind === 'test' ? def.flow : undefined, def.id, 'Test des Revenus');
  return garanti(flattenFlow(issue.reussi ? enchainement.reussite : enchainement.echec, { ...conditionCtxDe(get()), issue }, cat).find((e) => e.type === 'revenus'), def.id, 'part des Revenus');
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le gain des Revenus du membre à la part que l'issue de l'Activité lui rend (Effet `revenus`, `prendreLeGain`), au
     *  Statut de la Source de son Entreprise qu'il a prise quand il passe le sien, crédité à sa bourse. LDB 08 l.110-118 ;
     *  CRB 048 l.145-153 ; ADE3 06 l.40 ; ADE3 18 l.31 */
    [REVENUS_DU_TRAVAIL]: entrepris((get, set, step, hero) => {
      if (!hero || !step.result) return {};
      const cat = get().catalogue;
      const def = garanti(activityById(String(step.meta?.activite), cat), String(step.meta?.activite), 'Activité de Revenus');
      const issue = issueDeTest(step.result, { requis: 0 }, cat);
      const part = brancheDesRevenus(get, def, issue);
      const source = sourceDuHeros(get(), hero.id, step.meta?.sourceDeRevenu === undefined ? undefined : String(step.meta.sourceDeRevenu));
      const revenus = revenusAPrendre(get(), hero, part.pct,
        source ? { statut: source.statut, sourceId: source.id } : { gain: { carriere: hero.career, reussi: step.result.success } });
      const insert: BuiltCascadeStep[] = [];
      const pris = prendreLeGain(get, set, hero, revenus, 'bourse', (etape) => insert.push(etape));
      return { applique: source ? [...pris, ...jouerLesSuitesDuGain(get, set, hero, source.id)] : pris, insert };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    /** La paie d'une compagnie au travail après les Tests de sa semaine — verbe de CLÔTURE (#1508). MyEdO/game#7147 */
    poursuivreLaPaie,
  },
} satisfies FragmentDeTables;
