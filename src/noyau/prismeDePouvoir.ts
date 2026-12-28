/**
 * Le PRISME DE POUVOIR posé au lieu (`TrappingData.refraction`) : le Test étendu par lequel un lanceur de Sorts y donne à son Vent
 * ce que le lieu donnait à un autre (`Scene.magie.refraction`), lu par `sousLePrisme` et `ventsDominants`. VDM 03 l.773-789
 */
import type { TrappingData } from '../data/schemas/trappings.types';
import type { Combatant } from '../engine/types';
import { entreeDeJalon, type RaisonDuRefus } from '../engine/journal';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { dataLabel } from '../data/schemas/dataLabel';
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
import { effectiveTarget } from './rollSeam';
import { refusDInventaire, refuseSi } from './verrousDeFiche';

type Refraction = NonNullable<MagicEnvironment['refraction']>;
export type UsageDuPrisme = NonNullable<TrappingData['refraction']>[number];

/** Ce que l'usage `usage` donnerait ici au Vent de `hero` : de chacun de ses Vents et de chaque Vent réfracté, la paire qui
 *  lui rapporte le plus ; `null` quand le lieu ne donne rien de plus à un autre. VDM 03 l.777-789 */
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
  if (skill && !peutTenter(hero, { skill }, cat)) return refusNePeutTenter(hero, { skill });
  return refractionIci(s, hero, usage, cat) ? null : { motif: 'aucunVentARefracter', qui: nomDe(hero) };
}

/** Ouvre le Test étendu par lequel le porteur du prisme `uid` le pose au lieu pour l'usage `voie`. VDM 03 l.783, l.787 */
function poserLePrisme(get: Get, set: Set, uid: string, voie: UsageDuPrisme['voie']): void {
  if (refuseSi(get, set, refusDInventaire) || refuseSi(get, set, (s) => refusDuHerosPorteur(s, uid))) return;
  const { catalogue: cat, ouvrirLeTestEtendu } = get();
  const hero = garanti(membreParId(get(), garanti(porteurDeLObjet(get(), uid), uid, 'porteur du prisme')), uid, 'héros du prisme');
  const objet = garanti(hero.items?.find((i) => i.uid === uid)?.trappingId, uid, 'prisme');
  const usage = entreeDe('trappings', objet, cat)?.refraction?.find((u) => u.voie === voie);
  if (!usage || refuseSi(get, set, (s) => refusDeRefracter(s, hero, usage))) return;
  const { test: { skill, difficulty }, drCible } = usage;
  const { de, vers, echange } = garanti(refractionIci(get(), hero, usage, cat), objet, 'Vent à réfracter');
  const stake = derivedStake({ kind: 'objet', id: objet }, cat);
  ouvrirLeTestEtendu({
    actorId: hero.id, label: dataLabel(refLabel('trappings', { id: objet }, undefined, cat)), skillLabel: refLabel('skills', skill, undefined, cat), skill,
    ...effectiveTarget(hero, { skill }, difficulty, undefined, cat), drCible,
    outcome: { kind: 'prismeDePouvoir', meta: { de: de.id, vers: vers.id, echange: echange === true } },
    ...(stake ? { stake } : {}),
  });
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['prismeDePouvoir'] as const;

export const TABLES = {
  issuesDeTestEtendu: {
    prismeDePouvoir: (get, set, p, _total, done) => {
      const { scene } = get();
      const { de, vers, echange } = p.outcome?.meta ?? {};
      if (!done || !scene) return;
      set({ scene: { ...scene, magie: { ...scene.magie, refraction: { de: { id: String(de) }, vers: { id: String(vers) }, ...(echange ? { echange: true } : {}) } as Refraction } } });
      return { applique: [entreeDeJalon({ flux: 'prisme', moment: 'pose', de: { id: String(de) }, vers: { id: String(vers) } })] };
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
} satisfies FragmentDeTables;

export const creerActionsDuPrisme = (get: Get, set: Set) => ({
  poserLePrisme: (uid, voie) => poserLePrisme(get, set, uid, voie),
}) satisfies FabriqueDuNoyau;
