import { errors, jwtVerify, SignJWT } from "jose";

const ALGORITHM = "HS256";
const LIFETIME = "30d";
const key = () => new TextEncoder().encode(process.env.JWT_SECRET);

export const issueToken = (personId: string) =>
  new SignJWT().setProtectedHeader({ alg: ALGORITHM }).setSubject(personId).setIssuedAt().setExpirationTime(LIFETIME).sign(key());

/** Кто прислал запрос; null — без токена или с негодным. */
export async function personOf(request: Request): Promise<string | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  return token ? readToken(token) : null;
}

/** Человек, которому выдан токен; null — токен чужой, испорчен или истёк. */
export async function readToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: [ALGORITHM], requiredClaims: ["sub", "exp"] });
    return payload.sub ?? null;
  } catch (error) {
    if (error instanceof errors.JOSEError) return null;
    throw error;
  }
}
