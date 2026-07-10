import { z } from "zod";

export const PERSONAS = [
  "👤 The Shadow",
  "💔 The Ex",
  "🎓 The Classmate",
  "😇 Your Conscience",
  "🕵️ The Admirer",
  "👻 Nobody",
] as const;

export type Persona = (typeof PERSONAS)[number];

export const postRoastSchema = z.object({
  target: z
    .string()
    .trim()
    .min(1, "Who are you roasting?")
    .max(60, "Target is too long"),
  body: z
    .string()
    .trim()
    .min(10, "Make it hurt more than that")
    .max(280, "Keep it under 280 characters"),
  isAnon: z.boolean(),
  persona: z.string().trim().max(40).optional().nullable(),
});
export type PostRoastInput = z.infer<typeof postRoastSchema>;

export const reactionSchema = z.object({
  roastId: z.string().uuid(),
  type: z.enum(["fire", "skull"]),
});
export type ReactionInput = z.infer<typeof reactionSchema>;

export const counterSchema = z.object({
  roastId: z.string().uuid(),
  body: z.string().trim().min(1).max(280),
});
export type CounterInput = z.infer<typeof counterSchema>;

export type PublicRoast = {
  id: string;
  target: string;
  body: string;
  isAnon: boolean;
  persona: string | null;
  createdAt: string;
  authorUsername: string | null;
  authorColor: string | null;
  fire: number;
  skull: number;
  myReaction: "fire" | "skull" | null;
  counters: Array<{
    id: string;
    body: string;
    createdAt: string;
    authorUsername: string;
    authorColor: string;
  }>;
};

export type LeaderboardEntry = {
  id: string;
  target: string;
  body: string;
  displayName: string;
  fire: number;
  skull: number;
  score: number;
};
