/** Termes d'une Condition `flag` — « v1,!v2 », espaces tolérés : chaque drapeau NOMMÉ et sa négation.
 *  SOURCE UNIQUE du parse de `expr`, lue par `evalCondition` et par tout lecteur des drapeaux d'un paquet. */
export function termesDuDrapeau(expr: string): { flag: string; negated: boolean }[] {
  return expr.split(',').map((c) => c.trim()).filter(Boolean)
    .map((c) => (c.startsWith('!') ? { flag: c.slice(1), negated: true } : { flag: c, negated: false }));
}
