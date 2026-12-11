import { randomUUID } from "node:crypto";
import createHttpError from "http-errors";
import jwt, { type JwtPayload } from "jsonwebtoken";

export type TokenType = "access" | "refresh";

export interface AuthTokenPayload extends JwtPayload {
  sub: string;
  tokenType: TokenType;
}

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not configured");
  }
  return secret;
};

export const createTokenPair = (userId: number): TokenPair => {
  const secret = getJwtSecret();
  const subject = String(userId);

  return {
    accessToken: jwt.sign(
      { sub: subject, tokenType: "access", jti: randomUUID() },
      secret,
      { expiresIn: "15m" },
    ),
    refreshToken: jwt.sign(
      { sub: subject, tokenType: "refresh", jti: randomUUID() },
      secret,
      { expiresIn: "7d" },
    ),
  };
};
