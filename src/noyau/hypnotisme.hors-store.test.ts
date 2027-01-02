/** L'HYPNOTISME, règle optionnelle : les Carrières qui l'apprennent, la transe, ses questions et ce qu'elle fait oublier. PDT 73 l.5-43 ; #2999 */
import { describe, expect, it } from 'vitest';
import { catalogueDuBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { lesDesA } from './battleRng.testkit';
import { avanceEtapeCascade } from './cascade.testkit';
import { cat, lu, mage, ouvrir, pion } from './sortsJoues.testkit';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effetAgit } from '../engine/suspension';
import { oublie } from '../engine/engagement';
import { stacks } from '../engine/pionsDEtat';
import type { Combatant } from '../engine/types';
import { offresDesGestesOfferts } from './combat/gestes/offerts';
import { fichesGardees } from './monde/sceneNpc';
import type { SceneEntity } from './monde/scene';
import type { CascadeStep } from './pendings/cascade';

const GESTE = 'skills/hypnotisme';
const SUJET = { id: 'sujet', kind: 'personnage', label: 'sujet', creature: { id: 'humain' }, pos: { x: 6, y: 5 } } as unknown as SceneEntity;
const hypnotiseur = (plus: Partial<Combatant> = {}) => mage({ skills: [{ id: 'hypnotisme', characteristic: 'intelligence', advances: 30 }], ...plus } as Partial<Combatant>);
const enScene = (heros: Combatant[] = [hypnotiseur()], regle = true): Banc => ouvrir('4e', heros, false, { entities: [SUJET] }, { hypnotisme: regle });

const MOMENTS = ['interroger', 'oublier', 'reveiller'];
type Des = (kind: string, tests: number) => number;

const sujet = (b: Banc): Combatant | undefined => fichesGardees(b.getState()).find((x) => x.fiche.id === 'sujet')?.fiche;

/** Joue la séance sur `sur` : le dé de chaque Test, les moments choisis, puis le réveil ; rend les seuils jetés, les moments offerts et les
 *  Étourdissements du sujet, dont chaque dé fait `sien`. */
function seance(b: Banc, de: Des, moments: string[] = [], { sur = 'sujet', sien = 60 } = {}) {
  const reste = [...moments], seuils: [string, number][] = [];
  let offerts = 0;
  const jouer = (): void => {
    b.getState().jouerLeGesteOffert('mage', GESTE, sur);
    while (b.getState().pendingCascade) avancer();
  };
  const avancer = (): void => {
    const { participants, cursor } = b.getState().pendingCascade!;
    const e: CascadeStep = participants[cursor];
    const cles = e.options?.map((o) => o.key) ?? [];
    const moment = cles.includes('reveiller');
    if (moment) { expect(cles).toEqual(MOMENTS); offerts += 1; }
    if (e.target != null) seuils.push([e.kind, e.target]);
    avanceEtapeCascade(b.getState, (x) => (x.target != null ? de(x.kind, seuils.length) : undefined), () => (moment ? reste.shift() ?? 'reveiller' : cles[0]));
  };
  lesDesA(5, sien, jouer);
  return { seuils, offerts, sonne: stacks(sujet(b) ?? lu(b, sur), 'sonne', cat(b)) };
}
const questions = (r: ReturnType<typeof seance>) => r.seuils.filter(([kind]) => kind === 'testDeclenche').map(([, n]) => n);

const fois = (n: number): string[] => Array<string>(n).fill('interroger');
const reussit: Des = () => 5;

describe('qui apprend l’Hypnotisme (PDT 73 l.5)', () => {
  const auNiveau = (carriere: string, c: Catalogue) => collectionDuCatalogue('careerLevels', c).filter((n) => n.carriere?.id === carriere).map((n) => n.skills.some((s) => 'id' in s && s.id === 'hypnotisme'));

  it.each([['4e', 'medecin'], ['4e', 'charlatan'], ['5e', 'medecin'], ['5e', 'medecin-5e']] as const)('en %s, la Carrière « %s » l’ouvre dès son premier niveau, sous la règle seulement', (coeur, carriere) => {
    const sous = (hypnotisme: boolean) => (coeur === '5e' ? catalogueDuJeu5e({ hypnotisme }) : catalogueDuBanc({ hypnotisme }));
    expect(auNiveau(carriere, sous(false))).not.toContain(true);
    expect(auNiveau(carriere, sous(true))).toEqual([true, false, false, false]);
  });

  it('aucune autre Carrière ne l’ouvre', () => expect(auNiveau('soldat', catalogueDuBanc({ hypnotisme: true }))).not.toContain(true));
});

describe('la transe (PDT 73 l.7-33)', () => {
  it('le sujet qui résiste n’y entre pas', () => {
    const b = enScene();
    expect(seance(b, () => 95, fois(3), { sien: 5 })).toEqual({ seuils: [['adverseDuTestOppose', 70]], offerts: 0, sonne: 0 });
  });

  it('la première question est libre, chacune des suivantes demande un Test, de 5 de plus en plus dur ; dix moments au plus', () => {
    const b = enScene(), r = seance(b, reussit, fois(20));
    expect([questions(r), r.offerts]).toEqual([[65, 60, 55, 50, 45, 40, 35, 30, 25], 10]);
    expect([r.sonne, effetAgit(sujet(b)!, 'en-transe')]).toEqual([0, false]);
  });

  it.each([[2, 75, 3, 0], [2, 95, 2, 0], [4, 95, 4, 1], [8, 95, 8, 2]])('à sa question %i manquée au dé %i, %i moments joués, Sonné %i', (rang, de, offerts, sonne) => {
    const b = enScene(), r = seance(b, (kind, n) => (kind === 'testDeclenche' && n === 2 * (rang - 1) + 1 ? de : 5), fois(rang));
    expect([r.offerts, r.sonne]).toEqual([offerts, sonne]);
  });

  it.each([[25, 1], [5, 0]])('le sujet s’en arrache à son dé %i : Sonné %i', (sien, sonne) => {
    const b = enScene(), r = seance(b, (_, n) => (n === 1 ? 5 : 75), fois(3), { sien });
    expect([r.offerts, r.sonne]).toEqual([1, sonne]);
  });

  it('à sa suggestion, il l’oublie', () => {
    const b = enScene();
    seance(b, reussit, ['oublier']);
    expect([oublie(sujet(b)!, 'mage'), effetAgit(sujet(b)!, 'en-transe')]).toEqual([true, false]);
  });
});

describe('le compagnon et ses cauchemars (PDT 73 l.35-43)', () => {
  const ami = (nightmares?: true) => pion('ami', 'groupe', 6, nightmares ? { nightmares } : {});
  const offerts = (b: Banc) => offresDesGestesOfferts(b.getState(), 'mage').filter((o) => !o.refus).map((o) => o.geste.args[2]);

  it('seul le compagnon qui en souffre s’y prête', () => {
    expect([offerts(enScene([hypnotiseur(), ami(true)])), offerts(enScene([hypnotiseur(), ami()]))]).toEqual([['ami', 'sujet'], ['sujet']]);
  });

  it.each([[5, undefined], [95, true]])('au dé %i de l’hypnotiseur, ses cauchemars : %s ; qui désire la suggestion y résiste à −30', (de, reste) => {
    const b = enScene([hypnotiseur(), ami(true)]), r = seance(b, (_, n) => (n === 1 ? de : 60), [], { sur: 'ami' });
    expect([lu(b, 'ami').nightmares, r.seuils[1]?.[1]]).toEqual([reste, reste ? undefined : 10]);
  });

  it('en combat, le geste ne s’offre pas', () => {
    const b = ouvrir('4e', [hypnotiseur(), ami(true), pion('loin', 'ennemis', 8)], true, {}, { hypnotisme: true });
    expect(offerts(b)).toEqual([]);
  });
});
