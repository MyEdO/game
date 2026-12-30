/** Le PNJ de l'atelier au format du système « wfrp4e » de Foundry VTT : l'acteur que lit son « Importer les données ».
 *  Schémas : `src/model/actor/`, `src/model/item/` et `src/system/config-wfrp4e.js` de
 *  https://github.com/moo-man/WFRP4e-FoundryVTT. Chaque entrée porte sa valeur et son texte, sans les scripts des
 *  modules payants : les Caractéristiques, les Blessures et la charge sont donc celles de la fiche. MyEdO/game#7946 */
import {
  bonusDe,
  emptyNarratif,
  entreeDe,
  estEquipee,
  estSpecialisable,
  ficheDuCombattant,
  ficheEditee,
  isPrayerFamily,
  maxEncumbrance,
  totalEncumbrance,
  type CharKey,
  type Combatant,
  type FicheDuPorteur,
  type ItemInstance,
  type SceneEntity,
} from '../../src/noyau';
import { texteDuCatalogue } from '../../hotes/pions/pageDAtelier';
import { SORTES_DE_PIECES, type Renvoi } from '../../src/hote/ficheDePnj';
import { catalogue, competencesDuPersonnage, entreesDuCodex, grilleDuPersonnage, libelleDe } from './atelier';
import { entreeDuCodex } from './listes';

const CARACTERISTIQUES: Record<CharKey, string> = {
  'capacite-de-combat': 'ws', 'capacite-de-tir': 'bs', force: 's', endurance: 't', initiative: 'i',
  agilite: 'ag', dexterite: 'dex', intelligence: 'int', 'force-mentale': 'wp', sociabilite: 'fel',
};
const TAILLES: Record<NonNullable<Combatant['size']>, string> = { minuscule: 'tiny', tresPetite: 'ltl', petite: 'sml', moyenne: 'avg', grande: 'lrg', enorme: 'enor', monstrueuse: 'mnst' };
const ALLONGES: Record<string, string> = { Personnelle: 'personal', 'Très courte': 'vshort', Courte: 'short', Moyenne: 'average', Longue: 'long', 'Très longue': 'vLong', Considérable: 'massive' };
const LOCALISATIONS = { tete: 'head', brasG: 'lArm', brasD: 'rArm', corps: 'body', jambeG: 'lLeg', jambeD: 'rLeg' } as const;
const PIECES = { gold: ['Couronne d’or', 240], silver: ['Pistole d’argent', 12], brass: ['Sou de cuivre', 1] } as const;

type Systeme = Record<string, unknown>;
export interface ObjetFoundry { _id: string; name: string; type: string; system: Systeme }
export interface ActeurFoundry { name: string; type: 'npc'; system: Systeme; items: ObjetFoundry[] }

const v = <T>(value: T) => ({ value });
const html = (md: string | null | undefined): { value: string } => v(md ? texteDuCatalogue(md, 'texte') : '');

/** Les Atouts et Défauts `qualites`, chacun à la liste que nomme sa polarité ; ceux que le système ne connaît pas gardent leur nom. */
function proprietes(qualites: NonNullable<ItemInstance['qualities']>): Systeme {
  const deType = (polarite: 'atout' | 'defaut') => v(qualites.flatMap((q) => {
    const fiche = entreeDe('qualities', q.id, catalogue());
    return fiche?.polarite === polarite ? [{ name: fiche.foundry ?? fiche.label, ...(q.value === undefined ? {} : { value: q.value }) }] : [];
  }));
  return { qualities: deType('atout'), flaws: deType('defaut') };
}

/** Le type et les données de l'objet `i`, au compte `nombre`. */
function possession(i: ItemInstance, nombre: number, equipe: boolean, profil: FicheDuPorteur['armes'][number]['profil'] | undefined): Pick<ObjetFoundry, 'type' | 'system'> {
  const fiche = entreeDe('trappings', i.trappingId, catalogue());
  const prix = fiche?.price && typeof fiche.price === 'object' && 'gold' in fiche.price ? fiche.price : { gold: 0, silver: 0, brass: 0 };
  const commun = {
    description: html(i.desc), quantity: v(nombre), encumbrance: v(i.enc), price: { gc: prix.gold, ss: prix.silver, bp: prix.brass },
  };
  const groupe = entreeDe('weaponGroups', i.weaponGroup ?? i.subType, catalogue());
  const formule = profil?.degats?.formule ?? i.damage;
  const degats = v(formule && 'flat' in formule ? `${formule.plusBF ? 'SB+' : ''}${formule.flat}` : '');
  const portee = profil?.portee ?? (typeof i.range === 'number' ? i.range : null);
  switch (i.kind) {
    case 'melee': case 'distance': return { type: 'weapon', system: {
      ...commun, ...proprietes(i.qualities), equipped: v(equipe), damage: degats, weaponGroup: v(groupe?.foundry ?? 'basic'),
      reach: v(ALLONGES[i.reach ?? ''] ?? ''), range: v(portee === null ? '' : String(portee)), modeOverride: v(i.kind === 'melee' ? 'melee' : 'ranged'),
      twohanded: v(i.hands === 2), ammunitionGroup: v(i.kind === 'distance' ? groupe?.munitionsFoundry ?? 'none' : 'none'),
    } };
    case 'armor': return { type: 'armour', system: {
      ...commun, ...proprietes(i.qualities), equipped: v(equipe), armorType: v(groupe?.foundry ?? 'other'),
      AP: Object.fromEntries(Object.entries(LOCALISATIONS).map(([loc, cle]) => [cle, i.locs?.some((l) => l === loc) ? i.pa ?? 0 : 0])),
    } };
    case 'ammo': return { type: 'ammunition', system: { ...commun, ...proprietes(i.qualities), damage: degats, ...(groupe?.munitionsFoundry ? { ammunitionType: v(groupe.munitionsFoundry) } : {}) } };
    case 'misc': return i.container
      ? { type: 'container', system: { ...commun, carries: v(i.container.capacity), wearable: v(true), countEnc: v(false) } }
      : { type: 'trapping', system: { ...commun, trappingType: v(groupe?.foundry ?? 'misc') } };
  }
}

/** Le maximum du Talent `id`, d'une forme que le système calcule. */
function maximum(id: string): string {
  const max = entreeDe('talents', id, catalogue())?.max;
  if (max === null) return 'none';
  if (typeof max === 'number') return String(max);
  return typeof max === 'object' && 'bonusOf' in max ? CARACTERISTIQUES[max.bonusOf] : '';
}

/** Un sort ou une prière connus. */
function sort(id: string): Pick<ObjetFoundry, 'type' | 'system'> {
  const fiche = entreeDe('spells', id, catalogue())!;
  const faits = entreeDuCodex('spells', id)?.meta ?? [];
  const fait = (label: string) => v(faits.find((f) => f.label === label)?.value ?? '');
  const degats = typeof fiche.damage === 'number' ? String(fiche.damage) : '';
  const dieu = fiche.dieu && libelleDe('gods', fiche.dieu.id);
  const commun = { description: html(fiche.desc), range: fait('Portée'), target: { ...fait('Cible'), aoe: fiche.target?.kind === 'area' }, duration: fait('Durée'), damage: v(degats) };
  if (isPrayerFamily(fiche.famille)) return { type: 'prayer', system: { ...commun, type: v(fiche.famille === 'beni' ? 'blessing' : 'miracle'), god: v(dieu ?? '') } };
  const domaine = entreeDe('domains', fiche.domain?.id, catalogue());
  const lore = fiche.famille === 'mineure' ? ['petty'] : domaine ? [domaine.foundry ?? domaine.label] : dieu ? [dieu] : [];
  return { type: 'spell', system: { ...commun, lore: v(lore), cn: v(fiche.cn ?? 0), magicMissile: v(!!fiche.missile), memorized: v(true) } };
}

/** Ce que précise le nom `libelle` d'un Trait au-delà de celui de son entrée : son argument, son Indice. */
const precisionDuTrait = (libelle: string, nom: string): string => {
  const reste = libelle.slice(nom.length).trim().replace(/^\+/, '');
  return /^\([^()]*\)$/.test(reste) ? reste.slice(1, -1) : reste;
};

/** L'acteur « PNJ » de `ent`, à la biographie `biographie` et aux notes du MJ `notes` ; `undefined` si `ent` est refusé. */
export function acteurFoundry(ent: SceneEntity, { biographie, notes }: { biographie: readonly string[]; notes?: string }): ActeurFoundry | undefined {
  const cat = catalogue();
  const c = ficheEditee(ent, emptyNarratif(), cat);
  const grille = grilleDuPersonnage(ent);
  if (!c || !grille) return undefined;
  const f: FicheDuPorteur = ficheDuCombattant(c, () => undefined, cat)!;
  const items: ObjetFoundry[] = [];
  const poser = (name: string, type: string, system: Systeme): string => {
    const _id = `atelierpnj${String(items.length + 1).padStart(6, '0')}`;
    items.push({ _id, name, type, system });
    return _id;
  };
  const texteDe = (r: Renvoi | null) => html(r ? entreeDuCodex(r.categorie, r.id)?.desc : undefined);

  const competences = competencesDuPersonnage(ent);
  const tenues = new Set(competences.map((x) => x.id));
  const deBase = entreesDuCodex('skills').map((x) => entreeDe('skills', x.id, cat)!)
    .filter((x) => x.acces === 'base' && !estSpecialisable('skill', x.id, cat) && !tenues.has(x.id))
    .map((x) => ({ id: x.id, spec: undefined, libelle: x.label, caracteristique: x.characteristic as CharKey, augm: 0, valeur: undefined }));
  for (const x of [...competences, ...deBase]) {
    const total = grille.caracteristiques.find((k) => k.cle === x.caracteristique)!.total ?? 0;
    poser(x.libelle, 'skill', {
      description: texteDe({ categorie: 'skills', id: x.id }), advanced: v(entreeDe('skills', x.id, cat)!.acces === 'base' ? 'bsc' : 'adv'), grouped: v(x.spec ? 'isSpec' : 'noSpec'),
      characteristic: v(CARACTERISTIQUES[x.caracteristique]), advances: v(x.augm), modifier: v(x.valeur === undefined ? 0 : x.valeur - total - x.augm),
    });
  }
  for (const x of f.talents) poser(x.libelle, 'talent', {
    description: html(x.desc), advances: v(x.fois), max: v(maximum(x.id)), tests: v(entreeDe('talents', x.id, cat)?.test?.raw ?? ''),
  });
  const bf = bonusDe(c, 'force', undefined, cat);
  // Le Trait que tient une arme de l'inventaire n'est pas exporté une seconde fois.
  const traits = (c.traits ?? []).map((x, k) => ({ x, montre: f.traits[k] })).filter(({ x }) => x.src?.kind !== 'objet');
  for (const { x, montre } of traits) {
    const nom = libelleDe('traits', x.id);
    const arme = f.armes.find((a) => a.uid === x.uid && a.uid !== null);
    const degats = arme?.profil.degats?.total;
    poser(nom, 'trait', {
      description: html(montre.desc), specification: v(precisionDuTrait(montre.libelle, nom)),
      ...(arme && degats !== undefined ? {
        attack: { type: arme.profil.portee === null ? 'melee' : 'ranged', range: arme.profil.portee === null ? '' : String(arme.profil.portee), damage: { value: degats - bf, characteristic: 's', SL: true } },
        test: { self: { characteristic: CARACTERISTIQUES[arme.caracteristique] } },
      } : {}),
    });
  }
  for (const p of f.traits.slice(c.traits?.length ?? 0)) poser(p.libelle, 'psychology', { description: html(p.desc) });
  for (const id of ent.mutations ?? []) {
    const fiche = entreeDe('mutations', id, cat)!;
    poser(fiche.label, 'mutation', { description: html(fiche.desc), mutationType: v(fiche.kind === 'mentale' ? 'mental' : 'physical') });
  }
  for (const x of [...f.sorts, ...f.prieres]) if (x.renvoi) {
    const { type, system } = sort(x.renvoi.id);
    poser(x.libelle, type, system);
  }
  const contenants = new Map<string, string>();
  const rangees = [...f.possessions].sort((a, b) => Number(!!a.contenant) - Number(!!b.contenant));
  for (const p of rangees) {
    const i = c.items!.find((o) => o.uid === p.uid)!;
    const { type, system } = possession(i, p.nombre, estEquipee(p), f.armes.find((a) => a.uid === p.uid)?.profil);
    contenants.set(p.uid, poser(p.libelle, type, { ...system, location: v((p.contenant && contenants.get(p.contenant.uid)) ?? '') }));
  }
  for (const [, cle] of SORTES_DE_PIECES) poser(PIECES[cle][0], 'money', { quantity: v(f.bourse[cle]), encumbrance: v(0.005), coinValue: v(PIECES[cle][1]) });

  return {
    name: f.nom, type: 'npc', items,
    system: {
      characteristics: Object.fromEntries(grille.caracteristiques.map((k) => [CARACTERISTIQUES[k.cle], { initial: k.profil, advances: k.augm, modifier: k.modif }])),
      status: { wounds: { value: f.blessures[0], max: f.blessures[1] }, encumbrance: { max: Math.max(maxEncumbrance(c, cat), totalEncumbrance(c, cat)) } },
      details: {
        species: v(f.espece?.libelle ?? f.profil?.libelle ?? ''), gender: v(({ M: 'Homme', F: 'Femme' } as Record<string, string>)[ent.appearance?.sex ?? ''] ?? ''),
        move: v(f.mouvementSansCharge), size: v(TAILLES[c.size ?? 'moyenne']),
        biography: html([...biographie, ...f.mentions.map((m) => `**${m.titre}** : ${m.mentions.map((x) => x.libelle).join(', ')}`), ...(f.source ? [f.source.libelle] : [])].join('\n\n')), gmnotes: html(notes),
      },
      settings: { autoCalc: { wounds: false, encumbrance: false } },
    },
  };
}
