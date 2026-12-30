import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// The password typed at registration waits in the same browser until the link in the email is opened there. It is encrypted, because browsers store cookies as plain text.
const keyOf = (secret: string) => createHash("sha256").update(`pending ${secret}`).digest();

export function seal(email: string, password: string, secret: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keyOf(secret), iv);
  const text = Buffer.concat([cipher.update(JSON.stringify([email, password]), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), text]).toString("base64url");
}

/** The password, when it was typed for this very address. */
export function unseal(sealed: string, email: string, secret: string): string | undefined {
  try {
    const data = Buffer.from(sealed, "base64url");
    const decipher = createDecipheriv("aes-256-gcm", keyOf(secret), data.subarray(0, 12), { authTagLength: 16 });
    decipher.setAuthTag(data.subarray(12, 28));
    const [owner, password] = JSON.parse(Buffer.concat([decipher.update(data.subarray(28)), decipher.final()]).toString("utf8")) as [string, string];
    return owner === email ? password : undefined;
  } catch {
    return undefined;
  }
}
