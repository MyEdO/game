import type { Weapon, QualityInstance } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { qualityInstance } from '../../data/schemas/catalogue/objets';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { indiceDeRecharge, qualitesDeLArmeEtDeSonObjet } from '../qualities/dispatch';
import type { QualityCarrier } from '../qualities/dispatch';
import { tableTotale } from '../../lib/tableTotale';
import type { TraitInstance } from '../statEntry';
import type { GabaritDObjet } from './gabarit';

/** Les champs d'une arme que la fiche en vigueur remplace tels quels quand elle en imprime d'autres que le cœur. */
const CHAMPS_IMPRIMES = ['reach', 'range', 'onHitEffects', 'minRangeM', 'munitionOrdinaire'] as const satisfies readonly (keyof GabaritDObjet & keyof TrappingData)[];

type ChampsDuProfilDObjet = Pick<GabaritDObjet, 'trappingId' | 'qualities' | 'damage' | 'manieAussi' | 'defaultAmmo' | (typeof CHAMPS_IMPRIMES)[number]>;

/** Le second maniement d'un objet (`manieAussi`) : celui de sa fiche en vigueur quand une variante le change, sinon le sien. */
export function maniementDuProfil(
  it: Pick<ChampsDuProfilDObjet, 'manieAussi'>,
  duCoeur: TrappingData | undefined,
  effectif: TrappingData | undefined,
): GabaritDObjet['manieAussi'] {
  return duCoeur?.variants?.some((v) => v.manieAussi !== undefined) ? effectif?.manieAussi : it.manieAussi;
}

function qualitesHorsGabarit(qualites: QualityInstance[], imprimees: TrappingData['qualities']): QualityInstance[] {
  const reste = [...qualites];
  for (const ref of imprimees) {
    const q = qualityInstance(ref);
    const i = reste.findIndex((e) => e.id === q.id && e.arg === q.arg && e.value === q.value && e.majoration === q.majoration);
    if (i >= 0) reste.splice(i, 1);
  }
  return reste;
}

/** Profil à la lecture d'une instance dont le gabarit du cœur est porté en état ; une armure porte en état celui des règles
 *  en vigueur (`armuresSousLesRegles`). AA 04 l.7, l.11 ; AA 48 l.55 */
export function objetAuProfilEffectif<T extends ChampsDuProfilDObjet>(it: T, cat: Catalogue = catalogueDuProcessus()): T {
  const duCoeur = entreeDuCoeurDe('trappings', it.trappingId, cat);
  if (!duCoeur?.variants?.length || duCoeur.categorie === 'armor') return it;
  const effectif = entreeDe('trappings', duCoeur.id, cat) ?? duCoeur;
  const manieAussi = maniementDuProfil(it, duCoeur, effectif);
  if (effectif === duCoeur && manieAussi === it.manieAussi) return it;
  return {
    ...it,
    damage: effectif.damage === duCoeur.damage ? it.damage : structuredClone(effectif.damage) ?? undefined,
    ...Object.fromEntries(CHAMPS_IMPRIMES.flatMap((cle) => (effectif[cle] === duCoeur[cle] ? [] : [[cle, structuredClone(effectif[cle])]]))),
    ...(effectif.munitions === duCoeur.munitions ? {} : { defaultAmmo: effectif.munitions?.[0] }),
    qualities: effectif.qualities === duCoeur.qualities ? it.qualities : [
      ...effectif.qualities.map(qualityInstance),
      ...qualitesHorsGabarit(it.qualities, duCoeur.qualities),
    ],
    manieAussi,
  };
}

/** Ce que le profil d'une arme portée lit d'elle et des Traits qui l'ajustent. */
export type ProfilDArmePorte = Pick<Weapon, 'damage' | 'range' | 'traitsConferes'> & {
  ajustements?: TraitInstance['profilDArme'];
};

/** Les Dégâts du `profil` de fiche que porte `arme`, projetée d'`objet` : d'un total imprimé (`bfInclus`), ce que les Qualités
 *  de la fiche ajoutent à plat à tout coup (`weaponDamageMod.flat`) se retire, elles le rendent au coup. Ni une Qualité posée
 *  pour un temps, ni une rune gravée en jeu ne sont de la fiche. LDB 85 l.35 ; LSS 23 l.23-29 ; DPG 34 l.15 */
function degatsDuProfil({ damage, ajustements }: ProfilDArmePorte, arme: Weapon, objet: QualityCarrier | undefined, cat: Catalogue): Weapon['damage'] {
  if (!('bfInclus' in damage) || !damage.bfInclus) return damage;
  const deLaFiche = <T extends QualityCarrier>(w: T): T => ({ ...w, qualities: w.qualities.filter((q) => q.jusquA === undefined && !q.rune) });
  const imprimees = ajustements?.qualities ?? [];
  const portee = deLaFiche({ ...arme, qualities: [...arme.qualities.filter((q) => !imprimees.some((i) => i.id === q.id)), ...imprimees.map((q) => qualityInstance(q))] });
  const aPlat = qualitesDeLArmeEtDeSonObjet(portee, objet && deLaFiche(objet), cat)
    .reduce((n, r) => r.passive.reduce((m, op) => m + (op.op === 'weaponDamageMod' && !op.envers && !op.enversTraits ? op.flat ?? 0 : 0), n), 0);
  return aPlat ? { ...damage, flat: damage.flat - aPlat } : damage;
}

/** LDB 85 l.9, l.31 ; ADE II 12 l.108 ; ZI 44 l.85, l.101, l.103 ; Guide de Frenchy, chap. 26, ligne 882 */
export function appliquerProfilDuTrait(arme: Weapon, profil: ProfilDArmePorte | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), objet: QualityCarrier | undefined = undefined): Weapon {
  if (!profil) return arme;
  const damage = degatsDuProfil(profil, arme, objet, cat);
  const { range, traitsConferes, ajustements } = profil;
  const w: Weapon = {
    ...arme,
    damage,
    ...(range != null ? { range } : {}),
    ...(traitsConferes?.length ? { traitsConferes } : {}),
  };
  if (!ajustements) return w;
  const { reach: allonge, ajusteeAuPorteur, groupesDeManiement, qualities: qualites, removeQualities, sansSpecialisation, value: valeur } = ajustements;
  if (allonge !== undefined) w.reach = allonge;
  if (ajusteeAuPorteur) w.sizeless = true;
  if (groupesDeManiement) {
    const maniements = tableTotale(groupesDeManiement, () => ({}));
    w.manieAussi = { ...maniements, ...w.manieAussi };
  }
  if (sansSpecialisation) w.sansSpecialisation = true;
  if (valeur !== undefined) w.valeurDeTest = valeur;
  if (qualites === undefined && removeQualities === undefined) return w;
  const ajoutees = new Map<string, QualityInstance>(qualites?.map((q) => [q.id, qualityInstance(q)]));
  const retirees = new Set<string>(removeQualities);
  w.qualities = [
    ...w.qualities.filter((q) => !ajoutees.has(q.id) && !retirees.has(q.id)),
    ...[...ajoutees.values()].filter((q) => !retirees.has(q.id)),
  ];
  if (retirees.size) w.removedQualities = [...new Set([...(w.removedQualities ?? []), ...retirees])];
  w.reload = indiceDeRecharge(w, cat);
  return w;
}
