import jwt from 'jsonwebtoken';

const SECRET  = process.env.JWT_SECRET!;
const EXPIRES = parseInt(process.env.JWT_EXPIRES_IN ?? '604800', 10); // 7 days

export interface JwtPayload {
  sub: string;   // userId
  email: string;
}

export function signToken(payload: JwtPayload): string {
  return jwt.sign(payload, SECRET, { expiresIn: EXPIRES });
}

export function verifyToken(token: string): JwtPayload {
  return jwt.verify(token, SECRET) as JwtPayload;
}
