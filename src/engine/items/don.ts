import { garanti } from '../../lib/garanti';
import type { Combatant, ItemInstance, QualityInstance, EffectSource } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeSiege, avecLaQualite } from '../../data/schemas/catalogue/objets';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { etatDeRecolteSchema } from '../../data/schemas/grammaire/valeurs/recolte';
import type { EffetDurableId } from '../../data/schemas/grammaire/valeurs/enums';
import { libelleDeValeur } from '../../data/schemas/grammaire/meta';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { enDR } from '../../lib/avecSigne';
import { t } from '../../i18n';
import type { Money } from '../money';
import type { FabriqueDId } from '../fabriqueDId';
import { instanceDuGabarit, gabaritSpecialise } from './gabarit';
import type { GabaritDObjet } from './gabarit';
import type { ContexteDeNaissanceDObjet } from './naissance';
import { deciderALaNaissance, trappingDuCatalogue } from './naissance';
import { apprendreLesQualites, nomDeLInconnu, qualitesSues, rendreInconnu } from './connaissance';

/** Objet « custom » minimal (trinket / objet de quête) quand le nom n'est PAS un vrai trapping de la
 *  base : permet de donner un objet au groupe via `giveTrapping` sans entrée de données (cf. retrait de
 *  l'inventaire de groupe — « donner un objet = un trapping custom OU réel »). kind `misc`, sans stats. */
export function customTrapping(name: string, idNeuf: FabriqueDId): ItemInstance {
  return instanceDuGabarit(gabaritCustom(name), idNeuf('it'));
}

/** Le gabarit d'un objet custom (`customTrapping`). */
const gabaritCustom = (name: string): GabaritDObjet => ({ label: name, kind: 'misc', qualities: [], enc: 0, equipped: false });

/** Résout l'ItemInstance d'un don : objet du catalogue (`trappingId`) ou objet personnalisé
 *  (`custom`, nom libre hors-base). SOURCE UNIQUE (applyEffects + ramassage de prop). `source` (optionnel) =
 *  entité déclenchante (sort/talent/…) — stampée sur l'instance pour l'ancrage de règle (`ItemInstance.source`). */
export function itemFromGive(
  give: DonDObjet,
  idNeuf: FabriqueDId,
  source: EffectSource | undefined = undefined,
  resolveTrapping: TrappingResolver | undefined = undefined,
  contexte: ContexteDeNaissanceDObjet | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): ItemInstance {
  return instanceDuGabarit(gabaritDuDon(give, source, resolveTrapping, contexte, cat), idNeuf('it'));
}

/** Paramètres de construction d'une instance d'objet. */
type DonDObjet = { trappingId?: string; spec?: string; sortsEcrits?: string[]; custom?: string; langue?: string; qty?: number; teinte?: { id: string }; appearance?: { id: string }; qualities?: string[]; price?: Money; identified?: false; qualitesSues?: string[] };

/** Le gabarit de l'objet d'un Effet `giveTrapping` : la couture de `itemFromGive`, sans uid. */
function gabaritDuDon(
  give: DonDObjet,
  source: EffectSource | undefined,
  resolveTrapping: TrappingResolver | undefined,
  contexte: ContexteDeNaissanceDObjet | undefined,
  cat: Catalogue,
): GabaritDObjet {
  const it = (give.trappingId ? gabaritSpecialise({ id: give.trappingId, spec: give.spec }, resolveTrapping, cat) : null) ?? gabaritCustom(give.custom ?? give.trappingId ?? 'Objet');
  if (source) it.source = source;
  if (give.langue) it.langue = give.langue;
  if (give.teinte) it.teinte = give.teinte.id;
  if (give.sortsEcrits) it.sortsEcrits = [...give.sortsEcrits];
  if (give.price) it.valeurDeMarche = give.price;
  if (give.qty !== undefined) it.qty = give.qty;
  it.qualities = withGiveQualities(it.qualities, give, cat);
  const ne = deciderALaNaissance(it, contexte, resolveTrapping, give.appearance, cat);
  if (give.identified === false) {
    rendreInconnu(ne, give.trappingId === undefined ? undefined : (resolveTrapping ?? trappingDuCatalogue(cat))(give.trappingId), cat);
    const sues = [...(give.qualitesSues ?? [])];
    const estSue = ({ id }: { id: string }): boolean => sues.includes(id) && sues.splice(sues.indexOf(id), 1).length > 0;
    qualitesSues(ne).forEach(estSue);
    apprendreLesQualites(ne, estSue);
  }
  return ne;
}

/** Fusionne les qualités MAGIQUES ajoutées d'un `giveTrapping` (`give.qualities` = ids de scène) aux
 *  qualités de base d'un objet — SOURCE UNIQUE du merge (apply giveTrapping + affichage du butin). */
export function withGiveQualities(base: QualityInstance[], give: { qualities?: string[] }, cat: Catalogue): QualityInstance[] {
  return (give.qualities ?? []).reduce((lues, id) => avecLaQualite(lues, { id }, cat), base);
}

/** Libellé d'affichage d'un Effet `giveTrapping` (catalogue → label et sa spécialisation, le nom d'un artefact non identifié (`nomDeLInconnu`), sinon nom custom), et les unités de son lot. */
export function giveTrappingLabel(
  give: { objet?: { id: string; spec?: string }; custom?: string; qty?: number; identified?: false },
  resolveTrapping: TrappingResolver | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): string {
  const id = give.objet?.id;
  const fiche = id === undefined ? undefined : garanti((resolveTrapping ?? trappingDuCatalogue(cat))(id), id, 'objet donné');
  const base = fiche?.label ?? give.custom ?? 'Objet';
  const nom = (give.identified === false ? nomDeLInconnu(fiche, cat) : undefined) ?? (id && give.objet?.spec ? refLabel('trappings', { id, spec: give.objet.spec }, base, cat) : base);
  return give.qty !== undefined && give.qty > 1 ? t('eff.lotDonne', { objet: nom, unites: give.qty }) : nom;
}

/** Ce que l'écrit `it` fixe de son Rituel, en mots. VDM 74 l.52-56 */
function choixDuRituelEcrit({ spec, rituel }: Pick<ItemInstance, 'spec' | 'rituel'>, cat: Catalogue): string[] {
  if (!rituel) return [];
  const { sorte, domaine, traits = [], creature = rituel.familier?.creature, cn } = rituel;
  return [
    ...(entreeDe('spells', spec, cat)?.ritual?.sortes ?? []).flatMap((x) => (x.id === sorte ? [x.label] : [])),
    ...(creature ? [refLabel('creatures', { id: creature }, undefined, cat)] : cn === undefined ? [] : [t('objet.rituel.ni', { ni: cn })]),
    ...(domaine ? [refLabel('domains', { id: domaine }, undefined, cat)] : []),
    ...traits.map((x) => refLabel('traits', { id: x.id, spec: x.arg === undefined ? undefined : String(x.arg) }, undefined, cat)),
  ];
}

/** Libellé D'AFFICHAGE d'une instance d'objet, DÉRIVÉ de son id STABLE (`trappingId` → libellé FR du
 *  catalogue via `refLabel`) — id = logique, label = affichage. Le repli est le libellé de l’instance
 *  pour les objets du narratif et les objets personnalisés. SOURCE UNIQUE de l'affichage
 *  du nom d'un objet catalogué (fiche/sac/pickers) : un objet CATALOGUÉ ne rend jamais son id brut, même si
 *  son champ `label` a dérivé (save ancienne, donnée fautive). Une pièce récoltée dit son état, une préparation le DR du
 *  Test qui l'a faite. */
export function itemLabel(it: Pick<ItemInstance, 'trappingId' | 'label' | 'spec' | 'subType' | 'ebauche' | 'recolte' | 'dosesPrises' | 'preparee' | 'nomTu' | 'rituel'>, cat: Catalogue = catalogueDuProcessus()): string {
  if (!it.trappingId || it.nomTu !== undefined) return it.label;
  const categorie = groupeDeSiege(it.subType, cat) ? 'siegeEngines' : 'trappings';
  const nom = refLabel(categorie, { id: it.trappingId, spec: it.spec }, it.label, cat);
  if (it.recolte) return t('objet.recolte', { objet: nom, etat: libelleDeValeur(etatDeRecolteSchema, it.recolte.etat) });
  const doses = it.dosesPrises && entreeDe('trappings', it.trappingId, cat)?.doses;
  if (doses) return t('objet.entame', { objet: nom, reste: doses - (it.dosesPrises ?? 0), doses });
  if (it.preparee?.issue) return t('objet.prepare', { objet: nom, dr: enDR(it.preparee.issue.sl, it.preparee.issue.reussi) });
  const fixe = choixDuRituelEcrit(it, cat);
  const ecrit = fixe.length ? t('objet.rituel', { objet: nom, choix: fixe.join(', ') }) : nom;
  return it.ebauche ? t('objet.ebauche', { objet: ecrit }) : ecrit;
}

/** L'exemplaire de `c` où poser l'effet durable `effet` de l'objet `id` : le premier porté, sinon le premier rangé, qui ne l'a
 *  pas encore. TOS 20 l.9 */
export function exemplaireSansEffet(c: Combatant, id: string, effet: EffetDurableId): ItemInstance | undefined {
  const libres = (c.items ?? []).filter((i) => i.trappingId === id && !i.destroyed && !i.effetsDurables?.includes(effet));
  return libres.find((i) => i.equipped) ?? libres[0];
}

/** Lève l'effet durable `effet` de l'exemplaire `it` ; l'avait-il ? TOS 20 l.9 */
export function leverDeLExemplaire(it: ItemInstance, effet: EffetDurableId): boolean {
  if (!it.effetsDurables?.includes(effet)) return false;
  const restants = it.effetsDurables.filter((e) => e !== effet);
  if (restants.length) it.effetsDurables = restants;
  else delete it.effetsDurables;
  return true;
}
