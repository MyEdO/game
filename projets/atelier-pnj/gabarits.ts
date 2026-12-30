/** Les gabarits posés sur le personnage, et les aides qu'on lui applique. */
import { tableTotale } from '../../src/lib/tableTotale';
import { AIDES, type Aide, type CompetenceDAide } from './aides';
import {
  CHAR_KEYS,
  entreeDe,
  ficheEditee,
  choixOuvertsDuGabarit,
  choixParDefautDuGabarit,
  libelleDeLOption,
  emplacementsDeDotation,
  emplacementsOuverts,
  libelleDeLaValeur,
  porteurDuProfil,
  refusDesGabarits,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  parseRefKey,
  refKey,
  talentMaxById,
  type CharKey,
  type SceneEntity,
} from '../../src/noyau';
import {
  auCombat,
  auStatbloc,
  auStatblocDuProfil,
  caracteristiqueDeLaCompetence,
  catalogue,
  type Choix,
  entreesDe,
  libelleDe,
  NARRATIF,
  portees,
  sansCorps,
  type SorteSpecialisable,
  specialisationsDe,
  type Statbloc,
  valeur,
  valeurDeLaCompetence,
} from './atelier';

/** Le profil `char` où chaque Caractéristique chiffrée gagne ce que `plus` lui donne. */
function augmente(char: Statbloc['char'], plus: Readonly<Partial<Record<CharKey, number>>>): Statbloc['char'] {
  const neuf = { ...char };
  for (const k of CHAR_KEYS) if (neuf[k] !== undefined) neuf[k] += plus[k] ?? 0;
  return neuf;
}

/** `sb` au profil `char`, chaque Compétence gardant ses avances sur sa Caractéristique. */
function auProfilGardantLesAvances(sb: Statbloc, char: Statbloc['char']): Statbloc {
  const skills = sb.skills?.map((s) => {
    const k = caracteristiqueDeLaCompetence(s.id);
    return { ...s, value: s.value - valeur(sb.char, k) + valeur(char, k) };
  });
  return { ...sb, char, ...(skills ? { skills } : {}) };
}

/** `sb` où la Compétence `c` a `avances(actuelles)` avances, ajoutée à 0 avance si elle manque. */
function aLaCompetence(sb: Statbloc, c: CompetenceDAide, avances: (actuelles: number | undefined) => number): Statbloc {
  const k = caracteristiqueDeLaCompetence(c.id);
  const skills = [...(sb.skills ?? [])];
  const i = skills.findIndex((s) => s.id === c.id && s.spec === c.spec);
  const actuelles = i >= 0 ? skills[i].value - valeur(sb.char, k) : undefined;
  const value = valeurDeLaCompetence(sb.char, c.id, avances(actuelles));
  if (i >= 0) skills[i] = { ...skills[i], value };
  else skills.push({ id: c.id, ...(c.spec ? { spec: c.spec } : {}), value });
  return { ...sb, skills };
}

/** `sb` où le Talent `id` est pris `fois` fois au moins, ajouté s'il manque. */
function auTalent(sb: Statbloc, id: string, fois: number): Statbloc {
  const talents = [...(sb.talents ?? [])];
  const i = talents.findIndex((t) => t.id === id && t.spec === undefined);
  const times = Math.max(fois, i >= 0 ? talents[i].times ?? 1 : 1);
  const talent = { id, ...(times > 1 ? { times } : {}) };
  if (i >= 0) talents[i] = { ...talents[i], ...talent };
  else talents.push(talent);
  return { ...sb, talents };
}

/** `sb` où le Trait `id` sans argument est posé, son Indice augmenté de `plus` s'il en a un chiffré, ou posé à `plus`
 *  s'il manque et que `poser`. */
function auTrait(sb: Statbloc, id: string, plus: number | undefined, poser: boolean): Statbloc {
  const traits = [...(sb.traits ?? [])];
  const i = traits.findIndex((t) => t.id === id && t.arg === undefined);
  if (i >= 0) {
    const v = traits[i].value;
    if (plus !== undefined && typeof v === 'number') traits[i] = { ...traits[i], value: v + plus };
  } else if (poser) traits.push(plus === undefined ? { id } : { id, value: plus });
  return { ...sb, traits };
}

/** Le Maxi du Talent `id` pour le personnage `ent` (`talentMaxById`), `undefined` s'il n'en a pas. */
function maxiDuTalent(ent: SceneEntity, id: string): number | undefined {
  const c = ficheEditee(ent, NARRATIF, catalogue());
  return (c && talentMaxById(c, id, undefined, catalogue())) ?? undefined;
}

/** Les gabarits de créature que `ent` applique (`combat.gabarits`). */
const gabaritsDe = (ent: SceneEntity): NonNullable<NonNullable<SceneEntity['combat']>['gabarits']> => ent.combat?.gabarits ?? [];
/** `ent` aux gabarits `gabarits`, retirés s'il n'en reste aucun. */
export const auxGabarits = (ent: SceneEntity, gabarits: ReturnType<typeof gabaritsDe>): SceneEntity => auCombat(ent, 'gabarits', gabarits.length ? gabarits : undefined);
/** Le porteur des armes que dotent les gabarits de `ent` : son profil du bestiaire (`porteurDuProfil`). */
const porteurDe = (ent: SceneEntity) => porteurDuProfil(entreeDe('creatures', ent.creature?.id, catalogue()) ?? {}, catalogue());

/** Le gabarit `id` appliqué par `ent`, chaque choix à sa première option (`choixParDefautDuGabarit`). */
const gabaritNeuf = (ent: SceneEntity, id: string) => {
  const choix = choixParDefautDuGabarit(id, porteurDe(ent), catalogue());
  return { id, ...(Object.keys(choix).length ? { choix } : {}) } as ReturnType<typeof gabaritsDe>[number];
};

/** Les gabarits de créature offerts à `ent`, groupés par leur livre : ceux qu'il n'applique pas et qu'il prend sans faute
 *  (`refusDesGabarits`) à la suite des siens. TT 03 l.110, l.220, l.276, l.324 ; TT 10 l.97-111 ; MyEdO/game#6005, MyEdO/game#6016 */
export function gabaritsOfferts(ent: SceneEntity): Choix[] {
  const appliques = gabaritsDe(ent);
  return entreesDe('creatureTemplates').flatMap(({ id, label }) => {
    const def = entreeDe('creatureTemplates', id, catalogue())!;
    return appliques.some((g) => g.id === id) || refusDesGabarits([...appliques, gabaritNeuf(ent, id)], ent.creature?.id, catalogue()).length
      ? [] : [{ id, label, ...(def.source ? { group: libelleDe('books', def.source.book) } : {}) }];
  });
}

/** `ent` qui applique de plus le gabarit `id`, chaque choix à sa première option (`choixParDefautDuGabarit`). */
export const avecLeGabarit = (ent: SceneEntity, id: string): SceneEntity => auxGabarits(ent, [...gabaritsDe(ent), gabaritNeuf(ent, id)]);
/** `ent` sans son `rang`-ième gabarit. */
export const sansLeGabarit = (ent: SceneEntity, rang: number): SceneEntity => auxGabarits(ent, gabaritsDe(ent).filter((_, i) => i !== rang));

/** Un choix d'un gabarit appliqué : sa clé (`skills:<rang>`, `talents:<rang>`, `options:<id>` ou l'adresse d'une
 *  dotation), son nom, ses valeurs et celle retenue. */
export interface ChoixDuGabarit { cle: string; libelle: string; valeurs: Choix[]; valeur: string | undefined }
/** Un gabarit que le personnage applique : son rang, son id, son nom et ses choix. */
export interface GabaritDuPersonnage { rang: number; id: string; libelle: string; choix: ChoixDuGabarit[] }

/** Le nom de la désignation `d` de la Compétence (`skills`) ou du Talent (`talents`). */
export const libelleDeDesignation = (ds: SorteSpecialisable, d: { id: string; spec?: string }): string =>
  `${libelleDe(ds, d.id)}${d.spec ? ` (${specialisationsDe(ds, d.id)?.find((c) => c.id === d.spec)?.label ?? d.spec})` : ''}`;

/** Les gabarits que `ent` applique, chacun ses choix ouverts (`choixOuvertsDuGabarit`), ses dotations au choix et ses
 *  options : celles que sa créature prend (`pour`, TT 03 l.537-565 ; MyEdO/game#6016), et celles qu'il a prises. */
export function gabaritsDuPersonnage(ent: SceneEntity): GabaritDuPersonnage[] {
  return gabaritsDe(ent).map((g, rang) => {
    const gabarit = entreeDe('creatureTemplates', g.id, catalogue())!;
    const avancement = choixOuvertsDuGabarit(g.id, catalogue(), porteurDe(ent).groups).map(({ sorte, rang: r, options }) => {
      const retenu = g.choix?.[sorte]?.[r];
      return {
        cle: `${sorte}:${r}`, libelle: sorte === 'skills' ? 'Compétence' : 'Talent',
        valeurs: options.map((o) => ({ id: refKey(o.id, o.spec), label: libelleDeDesignation(sorte, o) })), valeur: retenu && refKey(retenu.id, retenu.spec),
      };
    });
    const choisis = (g.choix?.dotations ?? {}) as ChoixDeDotation;
    const dotations = emplacementsOuverts(gabarit.dotations ?? [], choisis, catalogue()).map((e) => ({
      cle: e.adresse, libelle: 'Dotation',
      valeurs: valeursDeLEmplacement(e, porteurDe(ent), catalogue()).map((v) => ({ id: String(v), label: libelleDeLaValeur(e, v, catalogue()) })),
      valeur: choisis[e.adresse] === undefined ? undefined : String(choisis[e.adresse]),
    }));
    const creature = ent.creature?.id;
    const admises = (gabarit.options ?? []).filter((o) => g.choix?.options?.includes(o.id) || creature === undefined || !o.pour || o.pour.some((x) => x === creature));
    const options = admises.map((o) => ({
      cle: `options:${o.id}`, libelle: libelleDeLOption(o, catalogue()),
      valeurs: [{ id: 'sans', label: 'Sans' }, { id: 'avec', label: 'Avec' }], valeur: g.choix?.options?.includes(o.id) ? 'avec' : 'sans',
    }));
    return { rang, id: g.id, libelle: gabarit.label, choix: [...avancement, ...dotations, ...options] };
  });
}

/** `ent` où le choix `cle` de son `rang`-ième gabarit (`ChoixDuGabarit`) retient `valeur`. */
export function auChoixDuGabarit(ent: SceneEntity, rang: number, cle: string, valeur: string): SceneEntity {
  return auxGabarits(ent, gabaritsDe(ent).map((g, i) => {
    if (i !== rang) return g;
    const [sorte, r] = cle.split(':');
    if (sorte === 'skills' || sorte === 'talents') {
      const liste = [...(g.choix?.[sorte] ?? [])];
      const { id, spec } = parseRefKey(valeur);
      liste[Number(r)] = { id, ...(spec ? { spec } : {}) };
      return { ...g, choix: { ...g.choix, [sorte]: liste } };
    }
    if (sorte === 'options') {
      const prises = (g.choix?.options ?? []).filter((o) => o !== r);
      return { ...g, choix: { ...g.choix, options: valeur === 'avec' ? [...prises, r] : prises } };
    }
    const e = emplacementsDeDotation(entreeDe('creatureTemplates', g.id, catalogue())!.dotations ?? [], catalogue()).find((x) => x.adresse === cle)!;
    return { ...g, choix: { ...g.choix, dotations: { ...g.choix?.dotations, [cle]: e.sorte === 'branches' ? Number(valeur) : valeur } } };
  }));
}

/** Le statbloc de `ent` : le sien, sinon celui de son profil du bestiaire. */
export const statblocDe = (ent: SceneEntity): Statbloc => ent.statblock ?? auStatblocDuProfil(ent, ent.creature!.id).statblock!;

/** Les aides choisies pour un statbloc : au plus une de chaque sorte, par son id, le modèle de carrière à son Niveau. */
export type AidesChoisies = Partial<Record<Aide['sorte'], { id: string; niveau: number }>>;

/** `ent` au statbloc `base` où les aides `choisies` sont appliquées dans l'ordre de l'atelier d'origine (modèle de
 *  carrière, renfort, rôle de bête) : chacune une fois, le modèle au Niveau `niveau` valant 5 avances par Niveau. Ses
 *  possessions du catalogue et ses Traits facultatifs (`combat.optionals`) s'ajoutent à ceux de `ent` ; le modèle
 *  appliqué est rendu pour ce qu'il nomme hors du statbloc. */
export function appliquerLesAides(ent: SceneEntity, base: Statbloc, choisies: AidesChoisies): { ent: SceneEntity; modele?: Extract<Aide, { sorte: 'modele' }> } {
  const choisie = <S extends Aide['sorte']>(sorte: S) => AIDES.find((a): a is Extract<Aide, { sorte: S }> => a.sorte === sorte && a.id === choisies[sorte]?.id);
  const avecTalents = (talents: readonly string[], fois: (id: string) => number) => {
    for (const id of talents) sb = auTalent(sb, id, fois(id));
  };
  let sb = base;
  let neuf: SceneEntity = { ...sansCorps(ent), ...(ent.creature ? { creature: ent.creature } : {}), statblock: sb, label: ent.label ?? base.label };
  const modele = choisie('modele');
  if (modele) {
    const niveau = choisies.modele!.niveau;
    const avances = 5 * niveau;
    sb = auProfilGardantLesAvances(sb, augmente(sb.char, tableTotale(modele.caracteristiques, () => avances)));
    for (const c of modele.competences) sb = aLaCompetence(sb, c, (a) => Math.max(a ?? 0, avances));
    const ici = auStatbloc(neuf, sb);
    avecTalents(modele.talents, (id) => Math.max(1, Math.min(niveau, maxiDuTalent(ici, id) ?? niveau)));
    const deja = new Set((ent.combat?.optionals ?? []).flatMap((o) => ('id' in o ? [o.id] : [])));
    const optionals = [...(ent.combat?.optionals ?? []), ...modele.traitsFacultatifs.filter((id) => !deja.has(id)).map((id) => ({ id }))];
    neuf = auCombat({ ...neuf, inventaire: { ...ent.inventaire, ...portees(modele.possessions) } }, 'optionals', optionals.length ? optionals : undefined);
  }
  const renfort = choisie('renfort');
  if (renfort) {
    sb = auProfilGardantLesAvances(sb, augmente(sb.char, renfort.profil));
    if (renfort.arme) sb = auTrait(sb, 'arme', renfort.arme, false);
    if (renfort.armure) sb = auTrait(sb, 'armure', renfort.armure, true);
    for (const id of renfort.traits ?? []) sb = auTrait(sb, id, undefined, true);
    avecTalents(renfort.talents ?? [], () => 1);
  }
  const role = choisie('role');
  if (role) {
    sb = aLaCompetence(sb, role.competence, (a) => (a ?? 0) + 20);
    avecTalents([role.talent], (id) => maxiDuTalent(auStatbloc(neuf, sb), id) ?? 1);
  }
  return { ent: auStatbloc(neuf, sb), ...(modele ? { modele } : {}) };
}

/** `sb` où l'auteur ajoute l'entrée `id` à sa liste `sorte` : une Compétence à 0 avance, un Trait, ou un Talent, dont
 *  le rang augmente s'il le tient (LDB 10 l.9, MyEdO/game#5815). */
export function ajouterAuStatbloc(sb: Statbloc, sorte: 'skills' | 'talents' | 'traits', id: string): Statbloc {
  if (sorte === 'skills') return aLaCompetence(sb, { id }, (a) => a ?? 0);
  if (sorte === 'talents') return auTalent(sb, id, (sb.talents?.find((t) => t.id === id && t.spec === undefined)?.times ?? 0) + 1);
  return { ...sb, traits: [...(sb.traits ?? []), { id }] };
}
