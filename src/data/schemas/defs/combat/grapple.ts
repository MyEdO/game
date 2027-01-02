import { nommerChamps } from '../../grammaire/meta';
/** LDB 14 l.157-167 ; CRB 036 l.223-229 ; VDM 27 l.230 ; VDM 69 l.269. */
import { z } from 'zod';
import { document } from '../../grammaire/document';
import { LIBELLES_DES_ISSUES_D_EMPOIGNADE } from '../../grammaire/valeurs/enums';
import { opsExecutees } from '../../grammaire/mecanique/opsExecutees';

export const file = 'grapple.json';
export const famille = 'config';

const doc = document(
  'grapple',
  famille,
  {
    init: opsExecutees(),
    win: nommerChamps(z.strictObject({
      degats: opsExecutees(),
      empetrer: opsExecutees(),
      liberer: opsExecutees(),
      etrangler: opsExecutees(),
      dissoudre: opsExecutees(),
    }), {
      degats: { label: LIBELLES_DES_ISSUES_D_EMPOIGNADE.degats },
      empetrer: { label: LIBELLES_DES_ISSUES_D_EMPOIGNADE.empetrer },
      liberer: { label: LIBELLES_DES_ISSUES_D_EMPOIGNADE.liberer },
      etrangler: { label: LIBELLES_DES_ISSUES_D_EMPOIGNADE.etrangler },
      dissoudre: { label: LIBELLES_DES_ISSUES_D_EMPOIGNADE.dissoudre },
    }),
  },
  {
    init: {
      label: "Effets posés à l'engagement",
      hint: "Effets posés sur l'ADVERSAIRE touché quand l'Empoignade est déclarée (État Empêtré + relation d'Empoignade)",
    },
    win: {
      label: 'Issues du Test opposé gagné',
      hint: 'Les issues offertes à CELUI des deux empoignés qui remporte le Test opposé de Force ; celles du Trait qui les nomme, sinon dégâts, entraver et se libérer',
    },
  },
  { codex: { keys: ['grapple'] }, edit: { object: 'unique' } },
  { variantes: ['source', 'win'] },
);

export const schema = doc.schema;
export const meta = doc.meta;

export const exposition = doc.exposition;
