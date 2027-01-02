/**
 * #7465 — l'op `naitreLeFamilier` jouée sur le lanceur : la Possession du familier créé, les Points que son maître lui cède,
 * les choix de sa naissance, son Domaine et les Traits du Rituel. VDM 12 l.147-173 ; VDM 82 l.23-30, VDM 83 l.23-81
 */
import { describe, expect, it } from 'vitest';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { parseRefKey, refKey } from '../engine/careerSlots';
import { bonus, effectiveChar } from '../engine/characteristics';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { estNeeEnPersonnage, type Possession } from '../engine/possession';
import { garanti } from '../lib/garanti';
import { texteRedige } from '../hote/journal.testkit';
import { testScene } from '../scenes/scene.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { avanceEtapeCascade, draineCascade } from './cascade.testkit';
import { setCascadeChoice } from './jetDeLEtape';
import { applyLeafOps } from './effets/ops';
import { laBeteHorsRencontre } from './monde/spawn';
import type { CascadeStep } from './pendings/cascade';
import { chargerSurLeBanc, sauverLeBanc } from './persistance/save.testkit';

type Bete = Possession & { nature: 'bete' };
type Creation = NonNullable<Extract<GameOp, { op: 'naitreLeFamilier' }>['creation']>;
type Fiche = Creation['creature']['id'];
type Domaine = Creation['domain']['id'];

const COMBAT = 'familier-de-combat';
const POUVOIR = 'familier-de-pouvoir';
const SORTS = 'familier-de-sorts';
/** Les Possessions de départ aux choix proposés. VDM 82 l.66, VDM 83 l.138-140 */
const DEPART: Partial<Record<Fiche, string[]>> = {
  [COMBAT]: ['brassards', 'jambieres-d-acier', 'heaume', 'plastron', 'zweihander', 'dague'], [POUVOIR]: ['dague'], [SORTS]: ['grimoire', 'dague'],
};

/** Un maître à 2 Points de Destin et 1 de Résilience. */
function ouvrir(): Banc {
  const maitre = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'sorcier', label: 'Mage', seed: 1 });
  Object.assign(maitre, { fate: 2, resilience: 1 });
  const banc = ouvrirLeBanc({ graine: 13, desFixes: true, etat: { party: [maitre] } });
  banc.actions.lancerLaScene(testScene());
  draineCascade(banc.getState);
  banc.setState({ possessions: [] });
  return banc;
}
const mage = (b: Banc) => b.getState().party[0];
const etape = (b: Banc): CascadeStep | undefined => { const p = b.getState().pendingCascade; return p?.participants[p.cursor]; };
const choisir = (b: Banc, cle: string) => avanceEtapeCascade(b.getState, () => undefined, () => cle);
const creer = (b: Banc, creature: Fiche, domaine: Domaine, traits: Creation['traits'] = []) =>
  applyLeafOps(b.getState, b.setState, mage(b), { type: 'ops', on: 'caster', ops: [{ op: 'naitreLeFamilier', creation: { creature: { id: creature }, domain: { id: domaine }, traits } }] },
    { idNeuf: idsDeTest, auteurId: mage(b).id });
const familier = (b: Banc): Bete => garanti(b.getState().possessions.find((p): p is Bete => p.nature === 'bete'), 'familier', 'Possession');
const projete = (b: Banc) => laBeteHorsRencontre(familier(b), b.getState().catalogue);

/** Le familier né par les choix proposés, `dons` cédés d'abord. */
function naitre(creature: Fiche, domaine: Domaine, traits: Creation['traits'] = [], dons: string[] = []): Banc {
  const banc = ouvrir();
  creer(banc, creature, domaine, traits);
  for (const don of [...dons, 'rien']) { expect(etape(banc)?.kind).toBe('cederAuFamilier'); choisir(banc, don); }
  expect(etape(banc)?.kind).toBe('naissanceDuFamilier');
  choisir(banc, 'garder');
  draineCascade(banc.getState);
  expect(estNeeEnPersonnage(familier(banc))).toBe(true);
  return banc;
}
const talents = (b: Banc) => familier(b).corps!.talents!.map((x) => x.talentId);
const empreints = (b: Banc) => {
  const tous = collectionDuCatalogue('domains', b.getState().catalogue).flatMap((d) => (d.empreinte ? [d.empreinte.id as string] : []));
  return talents(b).filter((id) => tous.includes(id));
};

describe('l’op crée la Possession de son lanceur, puis la fait naître (VDM 82 l.23-30, VDM 83 l.25-65)', () => {
  it.each<[Fiche, Domaine, string[]]>([
    [COMBAT, 'feu', ['empreint-d-aqshy']], [POUVOIR, 'feu', ['empreint-d-aqshy']], [SORTS, 'feu', ['empreint-d-aqshy']],
    [COMBAT, 'necromancie', []], [POUVOIR, 'necromancie', []], [SORTS, 'demonologie', []], [POUVOIR, 'sorcellerie', []], [POUVOIR, 'magie-naturelle', []],
  ])('%s, Domaine %s : avec son maître, ses Possessions de départ dans son sac, empreint de %j', (creature, domaine, attendus) => {
    const banc = naitre(creature, domaine);
    expect(familier(banc)).toMatchObject({ ownerId: mage(banc).id, ref: { id: creature }, location: { kind: 'avec-son-proprietaire' } });
    expect(familier(banc).items.map((i) => i.trappingId)).toEqual(DEPART[creature]);
    expect(familier(banc).learnedTraits).toBeUndefined();
    expect(empreints(banc)).toEqual(attendus);
    expect([mage(banc).fate, mage(banc).resilience]).toEqual([2, 1]);
  });

  it('« Dés fixés » : chaque dé de sa naissance se pose, le premier fait la Capacité de Combat, et tous se lisent au journal (#7589)', () => {
    const banc = ouvrir();
    const avant = banc.getState().journal.length;
    creer(banc, COMBAT, 'feu');
    choisir(banc, 'rien');
    choisir(banc, 'garder');
    const des = banc.getState().pendingCascade!.participants.filter((x) => x.kind === 'naissance');
    expect(des.map((x) => x.de!.spec.sides)).toEqual(Array(10).fill(10));
    expect(etape(banc)).toMatchObject({ kind: 'naissance', worldOwner: true });
    const face = des[0].de!.forcedRoll === 10 ? 9 : 10;
    avanceEtapeCascade(banc.getState, () => face);
    draineCascade(banc.getState);
    const { charsRolled } = familier(banc);
    expect(charsRolled!['capacite-de-combat'], 'VDM 83 l.42 : 1d10 + 30').toBe(face + 30);
    const [tirages] = banc.getState().journal.slice(avant).flatMap((e) => (e.sorte === 'tirages' ? [e] : []));
    expect(tirages.entrees).toHaveLength(des.length);
    expect(tirages.entrees[0]).toMatchObject({ sorte: 'de', roll: face, deFixe: true });
  });

  it('dit la création, le nom, le maître et les Caractéristiques au journal', () => {
    const banc = naitre(COMBAT, 'feu');
    const { charsRolled } = familier(banc);
    const lignes = banc.getState().journal.map(texteRedige);
    expect(lignes).toContainEqual(expect.stringMatching(new RegExp(`^Mage crée un familier, Familier de combat\\..* ${charsRolled!.sociabilite}\\.$`)));
  });

  it('un maître que ne tient aucun siège : tout par défaut, ses seuls dés au siège du monde', () => {
    const banc = ouvrir();
    mage(banc).aiControlled = true;
    creer(banc, SORTS, 'feu');
    expect(banc.getState().pendingCascade!.participants.every((x) => x.kind === 'naissance' && x.worldOwner)).toBe(true);
    draineCascade(banc.getState);
    expect(estNeeEnPersonnage(familier(banc))).toBe(true);
    expect(empreints(banc)).toEqual(['empreint-d-aqshy']);
  });

  it('« Choisir » n’offre ni Vent, ni Taille ; la naissance suit les choix', () => {
    const banc = ouvrir();
    creer(banc, SORTS, 'feu', [{ id: 'taille', arg: 'minuscule' }]);
    choisir(banc, 'rien');
    choisir(banc, 'choisir');
    const pris: string[] = [];
    const offertes: string[] = [];
    while (etape(banc)?.kind === 'choixDeNaissance') {
      const cles = etape(banc)!.options!.map((x) => x.key);
      offertes.push(...cles);
      pris.push(cles[cles.length - 1]);
      choisir(banc, cles[cles.length - 1]);
    }
    draineCascade(banc.getState);
    expect(pris).toHaveLength(7);
    expect(offertes.map(parseRefKey).filter((r) => r.id === 'focalisation').map((r) => r.spec)).toEqual(expect.arrayContaining(['feu']));
    expect(new Set(offertes.map(parseRefKey).filter((r) => r.id === 'focalisation').map((r) => r.spec)).size).toBe(1);
    expect(offertes.filter((k) => k.startsWith('empreint'))).toEqual([]);
    expect(talents(banc)).toContain(pris[6]);
  });
});

describe('le Domaine de création (VDM 83 l.25-27)', () => {
  const designees = (b: Banc) => Object.values(Object.assign({}, ...Object.values(familier(b).corps!.careerSlotChoices ?? {})) as Record<string, string>).sort();

  it('désigne la carrière à venir : Focalisation et Magie des Arcanes du même Domaine', () => {
    expect(designees(naitre(SORTS, 'feu'))).toEqual([refKey('focalisation', 'feu'), refKey('magie-des-arcanes', 'feu')]);
    expect(designees(naitre(SORTS, 'mort'))).toEqual([refKey('focalisation', 'mort'), refKey('magie-des-arcanes', 'mort')]);
    expect(designees(naitre(COMBAT, 'feu'))).toEqual([]);
  });
});

describe('les Traits du Rituel (VDM 12 l.160-173)', () => {
  it.each([
    ['amphibie', undefined], ['foulee', undefined], ['infravision', undefined], ['protection', 10], ['vol', 20],
  ])('%s %s : porté par le familier né', (id, value) => {
    const banc = naitre(COMBAT, 'feu', [{ id, ...(value === undefined ? {} : { value }) }]);
    const porte = projete(banc).traits!.find((x) => x.id === id);
    expect(porte).toBeDefined();
    expect(porte!.value).toBe(value);
  });

  it.each(['minuscule', 'tresPetite', undefined] as const)('Taille %s : prime sur Petit, ses Blessures à la table des Tailles (VDM 83 l.54 ; LDB 85 l.393-401)', (taille) => {
    const banc = naitre(SORTS, 'feu', taille ? [{ id: 'taille', arg: taille }] : []);
    const c = projete(banc);
    const { catalogue: cat } = banc.getState();
    const [be, bfm] = [bonus(effectiveChar(c, 'endurance', cat)), bonus(effectiveChar(c, 'force-mentale', cat))];
    expect(talents(banc)).toContain('petit');
    expect(c.size).toBe(taille ?? 'petite');
    expect(c.traits!.filter((x) => x.id === 'taille').map((x) => x.arg)).toEqual([taille ?? 'petite']);
    expect(c.wounds.max).toBe({ minuscule: 1, tresPetite: be, petite: 2 * be + bfm }[taille ?? 'petite']);
  });
});

describe('les Points cédés (VDM 83 l.61)', () => {
  const reserves = (b: Banc) => [familier(b).corps!.fate, familier(b).corps!.resilience];
  const imprimees = (b: Banc, id: string) => { const f = entreeDe('species', entreeDe('creatures', id, b.getState().catalogue)!.especeDeNaissance!.id, b.getState().catalogue)!.fate; return [f.fate, f.resilience]; };

  it('deux Points croisés quittent le maître pour toujours, dits au journal, et naissent dans l’autre réserve', () => {
    const banc = naitre(SORTS, 'feu', [], ['fate-perteDeResilience', 'perteDeResilience-fate']);
    const [destin, resilience] = imprimees(banc, SORTS);
    expect(reserves(banc)).toEqual([destin + 1, resilience + 1]);
    expect([mage(banc).fate, mage(banc).resilience]).toEqual([1, 0]);
    expect(familier(banc).corps).toMatchObject({ fortune: destin + 1, resolve: resilience + 1 });
    const pertes = [...JSON.stringify(banc.getState().journal).matchAll(/"genre":"reserve"[^}]*"champ":"(\w+)"/g)].map((m) => m[1]);
    expect(pertes, 'chaque Point cédé, puis celui que sa réserve ne contient plus (LDB 17 l.7)').toEqual(['fate', 'fortune', 'resilience', 'resolve']);
  });

  it('deux Points de Destin vont tous deux au Destin', () => {
    const banc = naitre(SORTS, 'feu', [], ['fate-fate', 'fate-fate']);
    expect(reserves(banc)).toEqual([imprimees(banc, SORTS)[0] + 2, imprimees(banc, SORTS)[1]]);
    expect(mage(banc).fate).toBe(0);
  });

  it('une réserve vide refuse le don et le dit', () => {
    const banc = ouvrir();
    creer(banc, SORTS, 'feu');
    const refusees = () => etape(banc)!.options!.filter((o) => o.refus).map((o) => [o.key, o.refus!.motif]);
    expect([refusees(), etape(banc)!.defaultChoice]).toEqual([[], 'rien']);
    choisir(banc, 'perteDeResilience-fate');
    expect(refusees()).toEqual([['perteDeResilience-fate', 'reserveInsuffisante'], ['perteDeResilience-perteDeResilience', 'reserveInsuffisante']]);
    const id = etape(banc)!.id;
    setCascadeChoice(banc.getState, banc.setState, id, 'perteDeResilience-fate');
    expect([etape(banc)!.id, mage(banc).resilience]).toEqual([id, 0]);
  });
});

it('le familier né survit à une sauvegarde relue', () => {
  const banc = naitre(SORTS, 'feu', [{ id: 'vol', value: 20 }, { id: 'taille', arg: 'tresPetite' }], ['fate-fate']);
  const avant = structuredClone(familier(banc));
  chargerSurLeBanc(banc, sauverLeBanc(banc));
  expect(familier(banc)).toEqual(avant);
  expect(projete(banc)).toMatchObject({ size: 'tresPetite' });
});
