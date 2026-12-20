import { z } from 'zod';
import type { Brand } from '../src/types.js';
import { InputError } from './validation.js';

const person = z.strictObject({
  id: z.uuid(),
  phone: z.string().regex(/^\+[1-9]\d{9,14}$/).optional(),
  email: z.email().max(180).optional(),
});
const rule = z.union([
  z.strictObject({ sector: z.uuid() }),
  z.strictObject({ members: z.array(person).max(100)
    .refine(list => new Set(list.map(m => m.id)).size === list.length) }),
]);
const rules = z.strictObject({ acha: rule.optional(), construalv: rule.optional() });

export function validateRules(input: unknown, brands: Brand[]) {
  const result = rules.safeParse(input);
  if (!result.success || Object.keys(result.data).some(key => !brands.includes(key as Brand)))
    throw new InputError('Confira os responsáveis, o e-mail e o telefone com país e DDD.');
  if (Object.values(result.data).some(rule => rule && 'members' in rule && !rule.members.length))
    throw new InputError('Selecione pelo menos uma pessoa ou volte à opção padrão.');
  return result.data;
}
