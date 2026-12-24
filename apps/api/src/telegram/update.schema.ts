import { z } from 'zod';

const chatSchema = z.object({ id: z.union([z.number(), z.string()]).transform(String) });

/** The two updates the bot understands, with only the fields it uses. */
export const telegramUpdateSchema = z.union([
  z.object({ message: z.object({ chat: chatSchema, text: z.string() }) }),
  z.object({
    callback_query: z.object({
      id: z.string(),
      data: z.string(),
      message: z.object({ chat: chatSchema }),
    }),
  }),
]);
export type TelegramUpdate = z.infer<typeof telegramUpdateSchema>;
