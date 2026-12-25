// Chaque forme sert deux fois : `clean` vérifie une valeur venue du réseau et ne garde que ce qui
// est prévu, `schema` la décrit à Claude. `ctx` contient ce que la demande elle-même autorise.

export class Invalid extends Error {}

const invalid = () => {
  throw new Invalid('valeur refusée');
};

/**
 * Sans caractères de contrôle ni invisibles (largeur nulle, sens d'écriture, étiquettes Unicode) :
 * ils servent à cacher une consigne dans un libellé.
 */
export const plain = value =>
  value
    .toWellFormed()
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .replace(/[\p{C}\ufffd]/gu, '')
    .trim();

export const text = (max, { url = false } = {}) => ({
  schema: () => ({ type: 'string' }),
  clean(value) {
    if (typeof value !== 'string') invalid();
    const kept = plain(value.slice(0, max * 4));
    return (url ? kept : kept.replace(/\s*(https?:\/\/|www\.)\S*/gi, '')).slice(0, max).trim();
  },
});

/** Vide si le format n'est pas le bon, ou refusé avec `strict`. */
export const pattern = (regex, { strict = false } = {}) => ({
  schema: () => ({ type: 'string' }),
  clean: value =>
    typeof value === 'string' && regex.test(value) ? value : strict ? invalid() : '',
});

export const number = (min, max) => ({
  schema: () => ({ type: 'number' }),
  clean: value => (Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : invalid()),
});

export const bool = {
  schema: () => ({ type: 'boolean' }),
  clean: value => (typeof value === 'boolean' ? value : invalid()),
};

/** Une valeur parmi celles que donne `values(ctx)`. */
export const oneOf = values => ({
  schema: ctx => ({ type: 'string', enum: values(ctx) }),
  clean: (value, ctx) => (values(ctx).includes(value) ? value : invalid()),
});

/**
 * Comme `oneOf`, pour une longue liste déjà donnée dans le message : la répéter dans la forme
 * coûterait des milliers de jetons à chaque demande. Une valeur hors liste devient `other`.
 */
export const listed = (values, other) => ({
  schema: () => ({ type: 'string' }),
  clean: (value, ctx) => (values(ctx).includes(value) ? value : other),
});

/** Que Claude omet au lieu d'écrire une valeur vide : ce qu'il n'écrit pas ne coûte rien. */
export const spare = (shape, empty) => ({
  optional: true,
  schema: shape.schema,
  clean: (value, ctx) => (value === null || value === undefined ? empty : shape.clean(value, ctx)),
});

/** Le numéro d'une ligne envoyée, de 0 à `count(ctx)` exclu. */
export const index = count => ({
  schema: () => ({ type: 'integer' }),
  clean: (value, ctx) =>
    Number.isInteger(value) && value >= 0 && value < count(ctx) ? value : invalid(),
});

export const maybe = shape => ({
  schema: ctx => ({ anyOf: [shape.schema(ctx), { type: 'null' }] }),
  clean: (value, ctx) => (value === null || value === undefined ? null : shape.clean(value, ctx)),
});

/** `loose` jette les éléments faux au lieu de tout refuser : pour les réponses de Claude. */
export const list = (shape, max, { loose = false } = {}) => ({
  schema: ctx => ({ type: 'array', items: shape.schema(ctx) }),
  clean(value, ctx) {
    if (!Array.isArray(value) || (!loose && value.length > max)) invalid();
    const kept = [];
    for (const item of value.slice(0, max)) {
      try {
        kept.push(shape.clean(item, ctx));
      } catch (error) {
        if (!loose || !(error instanceof Invalid)) throw error;
      }
    }
    return kept;
  },
});

export const object = shapes => ({
  schema: ctx => ({
    type: 'object',
    properties: Object.fromEntries(Object.entries(shapes).map(([k, s]) => [k, s.schema(ctx)])),
    required: Object.keys(shapes).filter(k => !shapes[k].optional),
    additionalProperties: false,
  }),
  clean(value, ctx) {
    if (!value || typeof value !== 'object' || Array.isArray(value)) invalid();
    return Object.fromEntries(
      Object.entries(shapes).map(([k, s]) => [
        k,
        s.clean(Object.hasOwn(value, k) ? value[k] : undefined, ctx),
      ]),
    );
  },
});
