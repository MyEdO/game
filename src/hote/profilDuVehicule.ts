/** La ligne de profil d'un véhicule ou d'un navire possédé à sa fiche. MDG 12 l.52 ; SWC 05 l.45 ; EDOC 07 l.231-243 ; EW 16 l.17 */
import { pluriel, t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import type { dossierDuBien } from '../noyau';
import { puce, type Puce } from './elements';

type Bien = NonNullable<ReturnType<typeof dossierDuBien>>;
type Traction = NonNullable<NonNullable<Bien['vehicule']>['traction']>;
/** Ce qui tire ou porte le véhicule, son nombre `n` écrit et sa marque de pluriel `s`. */
type TractionEcrite = Omit<Traction, 'part'> & { n: string; s: string };

/** La traction `x` écrite. EDOC 07 l.231-243 */
export const ecrireLaTraction = (x: Traction): TractionEcrite => ({ ...x, n: x.min === x.max ? String(x.min) : `${x.min}-${x.max}`, s: pluriel(x.max) });

/** Les cases du profil de `b` ; aucune pour ce qui n'est pas un véhicule. */
export function profilDuVehicule(b: Pick<Bien, 'nature' | 'vehicule' | 'coque' | 'navire' | 'capacite'>, traction: TractionEcrite | undefined): Puce[] {
  const v = b.vehicule, [premiere] = v?.propulsions ?? [];
  if (!v) return [];
  const casier = (ab: string, nom: string, valeur?: number, ecrire: (n: number) => string = String): Puce[] =>
    (valeur === undefined ? [] : [puce('profil/' + ab, ab, ecrire(valeur), nom)]);
  const soutes = (v.bords ?? []).filter((x) => x.chargement !== undefined);
  return [
    ...casier('M', t('ecran.jauge.mouvement'), premiere && 'm' in premiere ? premiere.m : v.travel?.movement),
    ...casier('E', t('ecran.bien.endurance'), b.coque?.endurance),
    ...casier('B', t('ecran.jauge.blessures'), b.coque?.B),
    ...casier('Man', t('ecran.bien.manoeuvre'), v.manoeuvre, avecSigne),
    ...casier('Éq', t('ecran.bien.equipage'), b.navire?.crew),
    ...casier('Enc', t('ecran.bien.encombrement'), v.enc ?? undefined),
    ...soutes.map((x) => puce('profil/Ch/' + x.id, t(x.closed ? 'ecran.bien.chargementDuBord.ferme.ab' : 'ecran.bien.chargementDuBord.ouvert.ab'), String(x.chargement), t('ecran.bien.chargementDuBord', { bord: t(x.closed ? 'ecran.bord.ferme' : 'ecran.bord.ouvert').toLowerCase() }))),
    ...(b.nature !== 'vehicule' ? casier('Cap', t('ecran.bien.capacite'), b.capacite) : soutes.length ? [] : casier('Ch', t('ecran.bien.chargement'), b.capacite)),
    ...(traction ? [puce('profil/Att', t(`ecran.bien.traction.${traction.par}.ab`), traction.n, t(`ecran.bien.traction.${traction.par}.dit`, traction))] : []),
  ];
}
