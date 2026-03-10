import { Router, Request, Response } from 'express';
import bcrypt from 'bcrypt';
import { z } from 'zod';
import { prisma }    from '../lib/prisma';
import { signToken } from '../lib/jwt';
import { validate }  from '../middleware/validate';

const router = Router();

const AuthBody = z.object({
  email:    z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

// ── POST /auth/register ──────────────────────────────────────────────────────

router.post('/register', validate(AuthBody), async (req: Request, res: Response) => {
  const { email, password } = req.body as z.infer<typeof AuthBody>;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    res.status(409).json({ error: 'An account with that email already exists' });
    return;
  }

  const passwordHash = await bcrypt.hash(password, 12);

  const user = await prisma.user.create({
    data: {
      email,
      passwordHash,
      goals: {
        create: {
          dailyTargetMinutes: 120,
          weeklyTargetDays:   5,
        },
      },
    },
    select: { id: true, email: true, createdAt: true },
  });

  const token = signToken({ sub: user.id, email: user.email });

  res.status(201).json({ token, user });
});

// ── POST /auth/login ─────────────────────────────────────────────────────────

router.post('/login', validate(AuthBody), async (req: Request, res: Response) => {
  const { email, password } = req.body as z.infer<typeof AuthBody>;

  const user = await prisma.user.findUnique({ where: { email } });

  // Constant-time path: always run bcrypt to prevent timing attacks
  const hash         = user?.passwordHash ?? '$2b$12$invalidhashpadding000000000000000000000000000000000000';
  const passwordMatch = await bcrypt.compare(password, hash);

  if (!user || !passwordMatch) {
    res.status(401).json({ error: 'Invalid email or password' });
    return;
  }

  const token = signToken({ sub: user.id, email: user.email });

  res.json({ token, user: { id: user.id, email: user.email, createdAt: user.createdAt } });
});

export default router;
