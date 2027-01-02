/**
 * Le PRISME DE POUVOIR posé au lieu (`TrappingData.refraction`) : le Test étendu par lequel un lanceur de Sorts y donne à son Vent
 * ce que le lieu donnait à un autre (`Scene.magie.refraction`), lu par `sousLePrisme` et `ventsDominants`. VDM 21 l.150-166
 */
import type { TrappingData } from '../data/schemas/trappings.types';
import type { Combatant } from '../engine/types';
import { entreeDeJalon } from '../engine/journal';
import { type RaisonDuRefus } from '../engine/raisonsDuRefus';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { catalogueDu } from '../engine/catalogueDu';
import { domainesPratiques } from '../engine/grimoire';
import { domainEnvironmentBonus } from '../engine/domainAttributes';
import { faveurDuVent } from '../engine/magic';
import { sousLePrisme, ventsDominants, type MagicEnvironment } from '../engine/magicEnvironment';
import { nomDe } from '../engine/nom';
import { peutTenter, refusNePeutTenter } from '../engine/skills';
import { garanti } from '../lib/garanti';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { seaMagicContext } from './combatOrParty';
import { membreParId } from './compagnies';
import { magieDuLieu, sceneDuLieu } from './magieDuLieu';
import { porteurDeLObjet, refusDuHerosPorteur } from './monde/carrier';
import { jetDuPorteurSeul } from './effets/testEtendu';
import { refusDInventaire, refuseSi } from './verrousDeFiche';
import type { IdDObjet } from './designations';
import type { GestesDe } from './classesDesActions';

type Refraction = NonNullable<MagicEnvironment['refraction']>;
export type UsageDuPrisme = NonNullable<TrappingData['refraction']>[number];

/** Ce que l'usage `usage` donnerait ici au Vent de `hero` : de chacun de ses Vents et de chaque Vent réfracté, la paire qui
 *  lui rapporte le plus ; `null` quand le lieu ne donne rien de plus à un autre. VDM 21 l.154-166 */
function refractionIci(s: Jeu, hero: Combatant, usage: UsageDuPrisme, cat: Catalogue): Refraction | null {
  const scene = sceneDuLieu(s);
  if (!scene) return null;
  const { refraction: _pose, ...nu } = magieDuLieu(s, hero);
  const sea = seaMagicContext(s);
  const { environment } = scene;
  const faveur = (vent: string, env: MagicEnvironment): number => faveurDuVent(hero, vent, { env, sea }, cat) * 2
    + (domainEnvironmentBonus(sousLePrisme({ domain: { id: vent } }, env), environment, 'focalisation', cat) || ventsDominants(env)?.includes(vent) ? 1 : 0);
  const refractes = usage.de ? [usage.de.id] : collectionDuCatalogue('domains', cat).flatMap((d) => (d.ventDeMagie && d.arcane && !d.famille ? [d.id] : []));
  const paires = domainesPratiques(hero, cat).filter((v) => entreeDe('domains', v, cat)?.ventDeMagie)
    .flatMap((vers) => refractes.map((de) => {
      const refraction = { de: { id: de }, vers: { id: vers }, ...(usage.de ? {} : { echange: true as const }) } as Refraction;
      return { refraction, gain: faveur(vers, { ...nu, refraction }) - faveur(vers, nu) };
    }));
  return paires.reduce<{ refraction: Refraction | null; gain: number }>((m, p) => (p.gain > m.gain ? p : m), { refraction: null, gain: 0 }).refraction;
}

/** Pourquoi `hero` ne peut pas poser ici un prisme pour l'usage `usage`, ou `null` ; lu par son geste et son offre (`gestesDeLObjet`). */
export function refusDeRefracter(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, usage: UsageDuPrisme): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { skill } = usage.test;
  if (skill && !peutTenter(hero, { skill }, cat)) return refusNePeutTenter(hero, { skill }, cat);
  return refractionIci(s, hero, usage, cat) ? null : { motif: 'aucunVentARefracter', qui: nomDe(hero) };
}

/** Ouvre le Test étendu par lequel le porteur du prisme `uid` le pose au lieu pour l'usage `voie`. VDM 21 l.160, l.164 */
function poserLePrisme(get: Get, set: Set, uid: string, voie: UsageDuPrisme['voie']): void {
  if (refuseSi(get, set, refusDInventaire) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid))) return;
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  const hero = garanti(membreParId(get(), garanti(porteurDeLObjet(get(), uid), uid, 'porteur du prisme')), uid, 'héros du prisme');
  const objet = garanti(hero.items?.find((i) => i.uid === uid)?.trappingId, uid, 'prisme');
  const usage = entreeDe('trappings', objet, cat)?.refraction?.find((u) => u.voie === voie);
  if (!usage || refuseSi(get, set, (s) => refusDeRefracter(s, hero, usage))) return;
  const { test, drCible } = usage;
  const { de, vers, echange } = garanti(refractionIci(get(), hero, usage, cat), objet, 'Vent à réfracter');
  const stake = derivedStake({ kind: 'objet', id: objet }, cat);
  ouvrirLeTestEtendu({
    jet: jetDuPorteurSeul(hero, test, cat), label: refLabel('trappings', { id: objet }, undefined, cat), drCible,
    outcome: { kind: 'prismeDePouvoir', meta: { de: de.id, vers: vers.id, echange: echange === true } },
    ...(stake ? { stake } : {}),
  });
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['prismeDePouvoir'] as const;

export const TABLES = {
  issuesDeTestEtendu: {
    prismeDePouvoir: (get, set, p, done) => {
      const { scene } = get();
      const { de, vers, echange } = p.outcome?.meta ?? {};
      if (!done || !scene) return;
      const refracte = { id: garanti(de, p.outcome?.kind, 'Vent réfracté') }, devenu = { id: garanti(vers, p.outcome?.kind, 'Vent de la réfraction') };
      set({ scene: { ...scene, magie: { ...scene.magie, refraction: { de: refracte, vers: devenu, ...(echange ? { echange: true } : {}) } as Refraction } } });
      return { applique: [entreeDeJalon({ flux: 'prisme', moment: 'pose', de: { ...refracte }, vers: { ...devenu } })] };
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;

/** Les actions que `creerActionsDuPrisme` joue. */
export interface ActionsDuPrisme {
  /** Pose le prisme de pouvoir `uid` d'un héros au lieu, pour l'usage `voie` : ouvre son Test étendu. VDM 21 l.154-166 */
  poserLePrisme: (uid: IdDObjet, voie: UsageDuPrisme['voie']) => void;
}

/** La classe coop de chacun, le siège qui le joue et ce qu'il touche. */
export const gestes = {
  poserLePrisme: { classe: 'invité', qui: 'porteurDeLObjet' },
} as const satisfies GestesDe<ActionsDuPrisme>;

export const creerActionsDuPrisme = (get: Get, set: Set) => ({
  poserLePrisme: (uid, voie) => poserLePrisme(get, set, uid, voie),
}) satisfies FabriqueDuNoyau;
