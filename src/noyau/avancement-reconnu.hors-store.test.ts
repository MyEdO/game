/**
 * Le niveau de Carrière gagné en jeu (op `ouvrirLePassage`, règle `avancement-reconnu-en-jeu`) : fermé tant que personne
 * n'a reconnu ce que le héros a fait, il se prend ensuite hors intermède, contre les cases et les PX d'usage, sans
 * Activité ; une autre Carrière s'ouvre de même. CRB 018 l.21-27 ; CRB 048 l.45 ; MyEdO/game#7827
 */
import { describe, expect, it } from 'vitest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { createHero } from '../engine/character';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { careers } from '../data';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer, type Composition } from '../data/schemas/catalogue/catalogue';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { porterAuNiveau } from './monde/planDuNiveau';
import { sourceDeLaGraine } from './rollSeam';

const SOLDAT = 'soldat-5e';
const classeDe = (id: string) => careers.find((c) => c.id === id)!.class.id;
const parmi = (meme: boolean) => careers.find((c) => c.id !== SOLDAT && c.id.endsWith('-5e') && c.races?.includes('humain') && (classeDe(c.id) === classeDe(SOLDAT)) === meme)!;
const CONFRERE = parmi(true).id;
const AILLEURS = classeDe(parmi(false).id);

/** Un Soldat 5e, son premier Niveau achevé, 1 000 PX, hors intermède, la règle posée ou non. */
function banc(regles: Composition['regles'] = { 'avancement-reconnu-en-jeu': true }): Banc {
  const catalogue = composer(BIBLIOTHEQUE, { coeur: '5e', regles });
  const ne: Combatant = { ...createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: SOLDAT, label: 'H', seed: 7827 }), progression: '5e' };
  return ouvrirLeBanc({ graine: 7, desFixes: true, catalogue, etat: { party: [{ ...porterAuNiveau(ne, 1, idsDeTest, sourceDeLaGraine, catalogue, () => true, true), xp: 1000 }] } });
}
const lui = (b: Banc) => b.getState().party[0];
const reconnaitre = (b: Banc, o: Omit<Extract<GameOp, { op: 'ouvrirLePassage' }>, 'op'> = {}) =>
  applyEffects(b.getState, b.setState, [{ type: 'ops', on: 'heros', heroId: lui(b).id, ops: [{ op: 'ouvrirLePassage', ...o }] }]);
const monter = (b: Banc, carriere = SOLDAT, niveau = 2) => { b.actions.changerDeCarriere(lui(b).id, carriere, niveau); return [lui(b).career, lui(b).careerLevel, lui(b).xp]; };

describe('le niveau de Carrière reconnu en jeu', () => {
  it('cases cochées et PX en main ne suffisent pas ; reconnu, il se prend sur la fiche, une fois', () => {
    const b = banc();
    expect(monter(b)).toEqual([SOLDAT, 1, 1000]);
    reconnaitre(b);
    expect(lui(b).passagesOuverts).toEqual({ [SOLDAT]: 2 });
    expect(monter(b)).toEqual([SOLDAT, 2, 900]);
    expect(lui(b).passagesOuverts).toBeUndefined();
  });

  it('reconnu deux fois avant d’avoir rien pris, il prend deux Niveaux, l’un après l’autre', () => {
    const b = banc();
    reconnaitre(b);
    reconnaitre(b);
    expect(lui(b).passagesOuverts).toEqual({ [SOLDAT]: 3 });
    expect(monter(b)).toEqual([SOLDAT, 2, 900]);
    expect(lui(b).passagesOuverts).toEqual({ [SOLDAT]: 3 });
  });

  it('ne dispense ni des cases ni des PX', () => {
    const b = banc();
    b.setState((s) => ({ party: s.party.map((h) => ({ ...h, xp: 50 })) }));
    reconnaitre(b);
    expect(monter(b)).toEqual([SOLDAT, 1, 50]);
  });

  it('celui d’une autre Classe que les siennes ne reconnaît rien', () => {
    const b = banc();
    reconnaitre(b, { classes: [AILLEURS] });
    expect(lui(b).passagesOuverts).toBeUndefined();
    reconnaitre(b, { classes: [AILLEURS, classeDe(SOLDAT)] });
    expect(lui(b).passagesOuverts).toEqual({ [SOLDAT]: 2 });
  });

  it('une autre Carrière s’ouvre à son premier Niveau ; un Niveau déjà tenu se reprend sans être reconnu de nouveau', () => {
    const b = banc();
    expect(monter(b, CONFRERE, 1)).toEqual([SOLDAT, 1, 1000]);
    reconnaitre(b, { carrieres: [CONFRERE] });
    expect(monter(b, CONFRERE, 1)).toEqual([CONFRERE, 1, 900]);
    expect(monter(b, SOLDAT, 1).slice(0, 2)).toEqual([SOLDAT, 1]);
  });

  it('sans la règle, l’avancement suit l’intermède, reconnu ou non', () => {
    const b = banc({});
    reconnaitre(b);
    expect(monter(b)).toEqual([SOLDAT, 1, 1000]);
  });
});
