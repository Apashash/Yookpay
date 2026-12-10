import { z } from "zod";

export const positiveAdminIdSchema = z.coerce.number().int().positive().safe();

const adminNotesSchema = z.string().trim().max(500).optional();

export const approveExchangeBodySchema = z.object({
  notes: adminNotesSchema,
  finalAmount: z.number()
    .finite()
    .positive()
    .max(Number.MAX_SAFE_INTEGER / 100)
    .refine((value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-7, "Montant invalide")
    .optional(),
}).strict();

export const rejectExchangeBodySchema = z.object({
  notes: adminNotesSchema,
}).strict();
