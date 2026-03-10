import { Router, Request, Response } from 'express';
import { z } from 'zod';
import { prisma }      from '../lib/prisma';
import { requireAuth, AuthRequest } from '../middleware/auth';
import { validate }    from '../middleware/validate';

const router = Router();

// All /user routes require authentication
router.use(requireAuth);

// ── GET /user/profile ────────────────────────────────────────────────────────

router.get('/profile', async (req: Request, res: Response) => {
  const { userId } = req as AuthRequest;

  const user = await prisma.user.findUnique({
    where:  { id: userId },
    select: {
      id:        true,
      email:     true,
      createdAt: true,
      goals: {
        select: {
          dailyTargetMinutes: true,
          weeklyTargetDays:   true,
          updatedAt:          true,
        },
      },
    },
  });

  if (!user) {
    res.status(404).json({ error: 'User not found' });
    return;
  }

  res.json({ user });
});

// ── PUT /user/goals ──────────────────────────────────────────────────────────

const GoalsBody = z.object({
  dailyTargetMinutes: z.number().int().min(1).max(1440).optional(),
  weeklyTargetDays:   z.number().int().min(1).max(7).optional(),
}).refine(
  (data) => data.dailyTargetMinutes !== undefined || data.weeklyTargetDays !== undefined,
  { message: 'Provide at least one field to update' },
);

router.put('/goals', validate(GoalsBody), async (req: Request, res: Response) => {
  const { userId } = req as AuthRequest;
  const data       = req.body as z.infer<typeof GoalsBody>;

  const goals = await prisma.userGoals.upsert({
    where:  { userId },
    update: data,
    create: {
      userId,
      dailyTargetMinutes: data.dailyTargetMinutes ?? 120,
      weeklyTargetDays:   data.weeklyTargetDays   ?? 5,
    },
    select: {
      dailyTargetMinutes: true,
      weeklyTargetDays:   true,
      updatedAt:          true,
    },
  });

  res.json({ goals });
});

export default router;
