/**
 * CE QUE LA FICHE EN SCÈNE MONTRE DE PLUS (MyEdO/game#7875), à côté des zones de la fiche (`zonesDeLaFiche`) : la bande autour du
 * porteur, sa charge et sa bourse, ce que lui coûte une Augmentation, et la chose ouverte par ce qu'en dit le livre, une arme par ses
 * Atouts, ses Défauts et son Test.
 */
import {
  catalogueDu,
  entreeDe,
  etatInitialDuJeu,
  ficheDuPorteur,
  humanizeRefus,
  LOCALISATIONS_DE_COUP,
  membreParId,
  paDeLaFiche,
  porteurEnVue,
  rangeSpecLabel,
  type Catalogue,
  type CatalogueDeLaPartie,
  type Combatant,
  type FicheDuPorteur,
  type Jeu,
  type Renvoyable,
  iconeDuRenvoi,
} from '../noyau/index';
import { testSkillLabel } from '../data/index';
import { dataLabel } from '../data/schemas/dataLabel';
import { enPhrase, enTete, t } from '../i18n';
import { avecSigne } from '../lib/avecSigne';
import { valeurOuTiret } from '../lib/valeurOuTiret';
import { garanti } from '../lib/garanti';
import { chargeDuMembre, type ChargeDuMembre } from './charge';
import { bandeEnScene, type MembreDeLaBande } from './enScene';
import type { Apercu, Entite, FicheOuverte } from './elements';
import { achatsDuHeros, voletDuTerme } from './enTeteDeLaFiche';
import { objetDeLaFiche, zonesDeLaFiche, type ZonesDeLaFiche } from './fiche';
import { apercuDuRenvoyable, termeDuCodex } from './ficheDePnj';
import type { Pastille } from './pastille';
import { achatsEnScene, progressionEnScene, suitUnPlan, type AchatsEnScene, type ProgressionEnScene } from './planEnScene';

/** Un texte du livre, verbatim (Markdown), et ce qu'il décrit quand ce n'est pas la chose ouverte. */
export interface TexteDuLivre { nom: string | null; texte: string }
/** Une part d'un calcul : ce qu'elle est, ce qu'elle vaut. */
export interface PartDuCalcul { nom: string; valeur: string }

/** Les onglets de la fiche. */
export type OngletDeFiche = 'combat' | 'possessions' | 'sorts' | 'progression';

export interface FicheEnScene {
  bande: MembreDeLaBande[];
  /** Sa charge ; `null` pour qui n'est pas du groupe. */
  charge: ChargeDuMembre | null;
  bourse: FicheDuPorteur['bourse'] | null;
  /** L'Augmentation de chaque Caractéristique que sa carrière offre, par sa clé. LDB 07 l.45 */
  caracs: { cle: string; nom: string; icone?: string; valeur: number; px: number | null; refus: string | null }[];
  /** L'arme ouverte (`arme/<rang>`), en volet de la fiche : ses gestes, ceux de l'objet qu'elle est. */
  arme: Entite | null;
  /** Ce que le livre dit de la chose ouverte, quand sa page ne le porte pas. */
  textes: TexteDuLivre[];
  /** Le Test de l'arme ouverte, part après part, son score au bout. */
  test: PartDuCalcul[];
  /** Les Traits que disent déjà ses armes, et ceux que dit une armure qu'il porte, à leur puce. */
  dits: Record<'armes' | 'armure', string[]>;
  /** Ce que son plan lui conseille, de qui en suit un : l'onglet ouvert seul se lit. */
  plan: { progression: ProgressionEnScene | null; achats: AchatsEnScene | null } | null;
}

type Partie = Jeu & Partial<CatalogueDeLaPartie>;
type Arme = FicheDuPorteur['armes'][number];

/** L'id au volet de l'arme de rang `i`. */
const ARME = /^arme\/(\d+)$/;

/** Le Test qui emploie l'arme `a` : sa Caractéristique, les Augmentations de sa Compétence, ce qui le change encore, son score ; rien quand la
 *  Caractéristique seule fait le score. */
function testDeLArme(f: FicheDuPorteur, a: Arme): PartDuCalcul[] {
  if (!a.avances && !a.modificateurs.length) return [];
  const carac = garanti(f.caracteristiques.find((c) => c.cle === a.caracteristique), a.caracteristique, 'Caractéristique de la fiche');
  return [
    { nom: carac.libelle, valeur: valeurOuTiret(carac.valeur) },
    ...(a.avances ? [{ nom: testSkillLabel(a.teste), valeur: avecSigne(a.avances) }] : []),
    ...a.modificateurs.map((m) => ({ nom: m.libelle, valeur: avecSigne(m.valeur) })),
    { nom: t('ecran.statbloc.test'), valeur: String(a.valeur) },
  ];
}

/** Ce que la fiche `ouverte` montre en scène, à côté de ses zones, son plan à l'`onglet` ouvert, tu sans lui ; `null` sans son porteur, ou hors de vue. */
export function ficheEnScene(etat: Partie, ouverte: FicheOuverte, onglet?: OngletDeFiche): FicheEnScene | null {
  const f = porteurEnVue(etat, ouverte.porteur) && ficheDuPorteur(etat, ouverte.porteur);
  if (!f) return null;
  const cat = catalogueDu(etat);
  const membre = membreParId(etat, f.id);
  const texteDe = (r: Renvoyable, nom: string | null): TexteDuLivre[] => {
    const texte = termeDuCodex(r.renvoi, cat)?.texte;
    return texte ? [{ nom, texte }] : [];
  };
  const rang = ARME.exec(ouverte.objet ?? '')?.[1];
  const arme = rang === undefined ? undefined : f.armes[Number(rang)];
  const possession = f.possessions.find((p) => p.uid === (arme ? arme.uid : ouverte.objet))
    ?? (arme && f.possessions.find((p) => p.renvoi !== null && p.renvoi.id === arme.renvoi?.id));
  const tenue = arme ?? (possession && f.armes.find((a) => (a.uid ? a.uid === possession.uid : a.renvoi !== null && a.renvoi.id === possession.renvoi?.id)));
  const textes = [...(possession ? texteDe(possession, null) : []), ...(tenue?.qualites ?? []).flatMap((q) => texteDe(q, q.libelle))];
  // Une arme que rien d'autre ne décrit est celle que dit son Trait.
  const dite = arme && !arme.renvoi && f.traits.find((x) => x.renvoi?.id === (arme.profil.portee === null ? 'arme' : 'a-distance'));
  const volet = !arme ? null : (possession && objetDeLaFiche(etat, f, { porteur: f.id, objet: possession.uid }, new Map())[0]) ?? voletDuTerme(`arme/${rang}`, arme, arme.icone, cat);
  return {
    bande: bandeEnScene(etat),
    charge: membre ? chargeDuMembre(membre, cat) : null,
    bourse: membre ? f.bourse : null,
    caracs: [...achatsDuHeros(etat, f.id)?.caracs.values() ?? []].flatMap((o) => {
      const c = f.caracteristiques.find((x) => x.cle === o.id);
      return c && c.valeur !== null ? [{ cle: c.cle, nom: c.libelle, icone: iconeDuRenvoi({ categorie: 'characteristics', id: c.cle }, cat), valeur: c.valeur, px: o.cout, refus: humanizeRefus(o.refus, cat) }] : [];
    }),
    arme: volet,
    textes: textes.length || !dite ? textes : texteDe(dite, null),
    test: arme ? testDeLArme(f, arme) : [],
    dits: { armes: traitsDits(f, D_ARMES), armure: traitsDits(f, D_ARMURE) },
    plan: onglet === 'progression' && suitUnPlan(etat, f.id) ? { progression: progressionEnScene(etat, f.id), achats: achatsEnScene(etat, f.id, ouverte.objet) } : null,
  };
}

/** La fiche en scène du personnage `c` qu'aucune partie ne porte, ouverte à sa chose `objet` : ses zones, sans Compendium où aller, ni
 *  carrière à suivre, ni réserves de Points toutes vides, et ce que la scène y ajoute. */
export function ficheSansPartie(c: Combatant, cat: Catalogue, objet?: string): { zones: ZonesDeLaFiche; scene: FicheEnScene } {
  const etat = { ...etatInitialDuJeu(), catalogue: cat, pnjsHeberges: [{ fiche: c, sceneId: '' }] } as Partie;
  const ouverte = { porteur: c.id, ...(objet === undefined ? {} : { objet }) };
  const zones = zonesDeLaFiche(etat, ouverte), scene = garanti(ficheEnScene(etat, ouverte), c.id, 'porteur de la fiche');
  const [porteur] = zones['fiche.porteur'], reserves = porteur.elements.filter((x) => x.id.startsWith('reserve/'));
  const tus = ['espece', 'carriere', ...(reserves.some((x) => x.type === 'puce' && x.valeur !== '0') ? [] : reserves.map((x) => x.id))];
  const sansRenvoi = (e: Entite): Entite => ({ ...e, elements: e.elements.filter((x) => x.type !== 'bouton' || !('compendium' in x.jeu)) });
  return {
    zones: {
      ...zones, 'fiche.source': [], 'fiche.objet': zones['fiche.objet'].map(sansRenvoi),
      'fiche.porteur': [{ ...porteur, elements: porteur.elements.filter((x) => !tus.includes(x.id)) }],
    },
    scene: { ...scene, arme: scene.arme && sansRenvoi(scene.arme) },
  };
}

/** Ce qu'un membre montre de lui à la page de la bande, ou ce que plusieurs ont en commun : ses scores, ce qu'il porte, ce qu'il a dans son sac, ses Talents et ses Traits ; `apercu` : ce qu'en dit le livre. */
export interface CommunDesMembres { scores: PartDuCalcul[]; porte: Pastille[]; sac: string[]; distingue: { nom: string; icone?: string; apercu?: Apercu }[] }

const ESQUIVE_ET_CALME = ['esquive', 'calme'];
/** Les Traits que disent déjà les armes d'un membre, puis son armure. */
const D_ARMES = ['arme', 'a-distance'], D_ARMURE = ['armure'], D_EQUIPEMENT = [...D_ARMES, ...D_ARMURE];
/** La puce de chaque Trait de `f` que nomme `ids`. */
const traitsDits = (f: FicheDuPorteur, ids: readonly string[]): string[] => f.traits.flatMap((x, i) => (ids.includes(x.renvoi?.id ?? '') ? [`trait/${i}`] : []));

function ceQueMontre(f: FicheDuPorteur, cat: Catalogue): CommunDesMembres {
  const lu = (x: Renvoyable) => ({ apercu: apercuDuRenvoyable(x, cat) });
  const meilleure = (nom: string, armes: readonly Arme[]): PartDuCalcul[] => (armes.length ? [{ nom, valeur: String(Math.max(...armes.map((a) => a.valeur))) }] : []);
  const pa = f.armure.map((l) => l.pa), partout = f.armure.length === LOCALISATIONS_DE_COUP.length, [moins, plus] = [partout ? Math.min(...pa) : 0, Math.max(...pa)];
  const nombre = (p: FicheDuPorteur['possessions'][number]) => (p.nombre > 1 ? `${p.libelle} ×${p.nombre}` : p.libelle);
  return {
    scores: [
      ...meilleure(t('ecran.bande.melee'), f.armes.filter((a) => a.profil.portee === null)),
      ...meilleure(t('ecran.bande.tir'), f.armes.filter((a) => a.profil.portee !== null)),
      ...ESQUIVE_ET_CALME.map((id) => {
        const { label, characteristic } = garanti(entreeDe('skills', id, cat), id, 'Compétence de base');
        const sue = f.competences.find((c) => c.id === id) ?? garanti(f.caracteristiques.find((c) => c.cle === characteristic), characteristic, 'Caractéristique de la fiche');
        return { nom: dataLabel(label), valeur: String(sue.valeur) };
      }),
    ],
    porte: [
      ...f.armes.flatMap((a): Pastille[] => {
        const portee = rangeSpecLabel(a.profil.portee), apercu = apercuDuRenvoyable(a, cat);
        return [{
          icone: a.icone, nom: a.libelle, ...(a.profil.degats ? { valeur: t('ecran.bande.degats', { n: avecSigne(a.profil.degats.total) }) } : {}),
          apercu: { nom: a.libelle, ...apercu, lignes: [
            { nom: t('ecran.bande.test'), valeur: String(a.valeur) },
            ...(portee ? [{ nom: t('ecran.fiche.portee'), valeur: portee }] : a.profil.allonge ? [{ nom: t('ecran.comptoir.allonge'), valeur: a.profil.allonge.toLowerCase() }] : []),
            ...(a.qualites.length ? [{ nom: t('ecran.bande.qualites'), valeur: a.qualites.map((q) => q.libelle).join(', ') }] : []),
          ] },
        }, ...(a.munitionManquante ? [{ icone: 'interface/attention', nom: enTete(t('ecran.arme.sansMunition', { munition: enPhrase(a.munitionManquante) })), mal: true }] : [])];
      }),
      ...f.possessions.filter((p) => p.etat?.sorte === 'portee').map((p): Pastille => ({ ...lu(p), icone: p.icone, nom: p.libelle })),
      ...(plus > 0 ? [{ icone: 'objet/bouclier', nom: t('ecran.bande.armure'), valeur: moins === plus ? String(plus) : t('ecran.bande.armureDe', { moins, plus }), apercu: { nom: t('ecran.bande.armure'), lignes: f.armure.map((l) => ({ nom: l.localisation.nom, valeur: paDeLaFiche(l) })) } }] : []),
    ],
    sac: f.possessions.filter((p) => p.etat === null || !['enMain', 'portee', 'autrePanoplie'].includes(p.etat.sorte)).map(nombre),
    distingue: [...f.talents.map((x) => ({ ...lu(x), icone: iconeDuRenvoi(x.renvoi, cat), nom: x.fois > 1 ? `${x.libelle} ${x.fois}` : x.libelle })), ...f.traits.filter((x) => !D_EQUIPEMENT.includes(x.renvoi?.id ?? '')).map((x) => ({ ...lu(x), icone: iconeDuRenvoi(x.renvoi, cat), nom: x.libelle }))],
  };
}

/** Ce que les membres `ids` ont tous, dans l'ordre du premier : à un seul, tout ce qu'il montre. MyEdO/game#7875 */
export function enCommun(etat: Partie, ids: readonly string[]): CommunDesMembres {
  const montres = ids.flatMap((id) => { const f = ficheDuPorteur(etat, id); return f ? [ceQueMontre(f, catalogueDu(etat))] : []; });
  const partage = <T>(lire: (m: CommunDesMembres) => readonly T[]): T[] => {
    const [premier, ...autres] = montres.map((m) => new Map(lire(m).map((x) => [JSON.stringify(x), x])));
    return premier ? [...premier].flatMap(([cle, x]) => (autres.every((a) => a.has(cle)) ? [x] : [])) : [];
  };
  return { scores: partage((m) => m.scores), porte: partage((m) => m.porte), sac: partage((m) => m.sac), distingue: partage((m) => m.distingue) };
}
