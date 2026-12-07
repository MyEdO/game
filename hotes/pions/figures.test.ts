import { describe, expect, it } from 'vitest';
import { apparenceDuCombattant, type CombattantProjete } from '../../src/hote/projection';
import { combattantDeTest } from '../../src/engine/combattantDeTest.testkit';
import { buste, figurine } from './figures';

type Apparence = Pick<CombattantProjete, 'portee' | 'forme'>;
type Portee = NonNullable<Apparence['portee']>;
type Element = Portee['portees'][number];

const humain = (portees: Element[], autres: Partial<Portee> = {}): Apparence => ({
  portee: { portees, rapport: [], sex: 'M', facteurs: { sl: 1, st: 1, legs: 1, arms: 1, head: 1 }, ...autres },
  forme: { echelle: 1 },
});

describe('figurines depuis l’apparence de l’hôte', () => {
  it('dessine la forme de l’objet et place une arme à deux mains entre ses deux poings', () => {
    const hache = (mains: 1 | 2): Element => ({
      cle: { champ: 'apparence', id: 'hache_naine', racine: 'hache' }, label: 'Épée', point: 'main', mains,
    });
    const uneMain = figurine(humain([hache(1)]), 'heros');
    const deuxMains = figurine(humain([hache(2)]), 'heros');
    expect(uneMain).toContain('M17.6,-67C25,-72.4');
    expect(deuxMains).toContain('M17.6,-67C25,-72.4');
    expect(uneMain).toContain('translate(6.5,-20.0) rotate(-0.8,12.5,-30)');
    expect(deuxMains).toContain('translate(-4.5,-7.0) rotate(13.2,12.5,-30)');
  });

  it.each([
    ['fleau_armes', 'M17,-52Q23,-60 27,-51'],
    ['masse', 'M11.6,-24L15.6,-23L24.6,-55'],
    ['demi_lance', 'M19.2,-83.4L15.6,-88.4'],
    ['couteau', 'M13.4,-38.4L15.8,-37.6'],
    ['arbalete_poing', 'translate(8,-36.6) scale(.7) translate(-8,36.6)'],
  ])('dessine la forme %s portée en main', (id, trace) => {
    const tenue: Element = { cle: { champ: 'apparence', id }, label: 'Objet', point: 'main', mains: 1 };
    expect(figurine(humain([tenue]), 'heros')).toContain(trace);
    expect(figurine(humain([]), 'heros')).not.toContain(trace);
  });

  it('prend ses couleurs et son cadrage du corps d’un loup, y compris au buste', () => {
    const loup: Apparence = {
      portee: null,
      forme: { echelle: 1.2, corps: { id: 'loup', famille: 'quadrupede', palette: { yeux: '#aa0201', fourrure: '#446655' } } },
    };
    expect(figurine(loup, 'ennemi')).toContain('cx="35" cy="-44.4" r="1.4" fill="#aa0201"');
    expect(buste(loup, 'ennemi')).toContain('fill="url(#f-446655)"');
    expect(buste(loup, 'ennemi')).toContain('<linearGradient id="f-446655" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#446655"/>');
    expect(buste(loup, 'ennemi')).toContain('scale(-1,1) scale(1.2)');
  });

  it('dessine chaque matériau depuis la pièce portée, sans cuirasse sous un casque seul', () => {
    const groupe = (id: string, groupeDArmure: string): Element => ({
      cle: { champ: 'piece', id }, label: 'Armure', groupeDArmure,
    });
    const traceDeLaPlate = 'M-6.6,-51C-7.8,-47 -7.6,-44 -7,-41.6';
    const traceDeLaMaille = 'M-10.6,-50.6Q0,-48 10.6,-50.6';
    const traceDuCuir = 'M-1.8,-49h3.6M-1.8,-45h3.6';
    const traceDuCasque = 'M-7,-2.6C-7.4,-12.6 7.4,-12.6 7,-2.6Z';
    expect(figurine(humain([groupe('plastron', 'cuir-souple')]), 'heros')).toContain(traceDuCuir);
    expect(figurine(humain([groupe('plastron', 'mailles')]), 'heros')).toContain(traceDeLaMaille);
    expect(figurine(humain([groupe('plastron', 'plate')]), 'heros')).toContain(traceDeLaPlate);
    const justaucorps = figurine(humain([groupe('plastron', 'cuir-souple'), groupe('brassards', 'cuir-souple'), groupe('tassettes', 'cuir-souple'), { cle: { champ: 'apparence', id: 'epee' }, point: 'main', label: 'Épée' }], { palette: { vet1: '#8e2a24' } }), 'heros');
    expect(justaucorps, 'le cuir se porte en justaucorps : les manches gardent l’étoffe').toMatch(/stroke="url\(#f-8e2a24\)" stroke-width="4.4"/);
    expect(justaucorps, 'la jupe aussi').toContain(`d="${'M-11,-34.6L-12.8,-20.6Q0,-18 12.8,-20.6L11,-34.6Q0,-32.6 -11,-34.6Z'}" fill="url(#f-8e2a24)"`);
    const casque = figurine(humain([groupe('casque', 'plate')]), 'heros');
    expect(casque).toContain(traceDuCasque);
    expect(casque).not.toContain(traceDeLaPlate);
  });

  it('une pièce variante sans dessin garde celui de sa pièce racine (#3446) : le milicien coiffé d’un heaume garde son casque', () => {
    const traceDuCasque = 'M-7,-2.6C-7.4,-12.6 7.4,-12.6 7,-2.6Z';
    const heaume = { uid: 'h', label: 'Heaume', trappingId: 'heaume', kind: 'armor' as const, enc: 1, qualities: [], equipped: true, locs: ['tete' as const] };
    const milicien = apparenceDuCombattant(combattantDeTest({ kind: 'heros', species: 'humain', career: 'milicien', items: [heaume] }));
    expect(milicien.portee?.portees.map(({ cle }) => cle)).toContainEqual({ champ: 'piece', id: 'chapel-de-fer', racine: 'casque' });
    expect(figurine(milicien, 'heros')).toContain(traceDuCasque);
  });

  it('peint la tenue et la barbe selon la portée, sous la coiffe du buste', () => {
    const portees: Element[] = [
      { cle: { champ: 'tete', id: 'nain' }, label: 'Tête' },
      { cle: { champ: 'piece', id: 'chapeau-pointu' }, point: 'tete', label: 'Coiffe' },
      { cle: { champ: 'piece', id: 'robe' }, label: 'Tenue' },
    ];
    const palette = { vet1: '#654a26', cheveux: '#aa5511' };
    const manteau = 'M-15,-6Q0,-.6 15,-6';
    const coiffe = 'M-6.6,-5C-5,-12 -3,-19 5.6,-25.4';
    const barbe = 'M-6.4,.6C-8.6,10 -5,19';
    const nain = buste(humain(portees, { palette }), 'heros');
    const naine = buste(humain(portees, { palette, sex: 'F' }), 'heros');
    expect(nain).toContain(manteau);
    expect(nain).toContain(coiffe);
    expect(nain).toContain('fill="url(#f-654a26)"');
    expect(nain).toContain('stop-color="#654a26"');
    expect(nain).toContain(barbe);
    expect(nain.indexOf(barbe)).toBeLessThan(nain.indexOf(coiffe));
    expect(naine).not.toContain(barbe);
  });
});
