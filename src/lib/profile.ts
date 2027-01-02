/** `area` is the id of a place the app delivers to. */
export type Profile = { name: string; phone: string; area: string; address: string };
export type Errors = Partial<Record<keyof Profile, string>>;
export const limits = { name: 60, phone: 20, area: 40, address: 160 };

/** Arabic digits as 0-9. */
export const toDigits = (typed: unknown) => String(typed ?? "").replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d))).trim();

/** The address as it is stored, or undefined when it is not one. */
export function checkEmail(typed: unknown) {
  const email = typeof typed === "string" ? typed.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : undefined;
}

/** Passwords keep their exact characters. bcrypt reads only the first 72 bytes. */
export const checkPassword = (typed: unknown) => (typeof typed === "string" && typed.length >= 8 && new TextEncoder().encode(typed).length <= 72 ? typed : undefined);

/** The same check runs in the form and on the server. Accepts Arabic digits and spaces in the phone number. */
export function checkProfile(typed: Record<keyof Profile, unknown>): { profile: Profile; errors: Errors } {
  const field = (name: keyof Profile) => String(typed[name] ?? "").trim().slice(0, limits[name]);
  const phone = toDigits(field("phone")).replace(/[\s-]/g, "").replace(/^(\+?20|0020)(?=1)/, "0");
  const profile = { name: field("name"), phone, area: field("area"), address: field("address") };
  const errors: Errors = {};
  if (profile.name.length < 2) errors.name = "اكتب اسمك ليعرفك المندوب.";
  if (!/^01[0125]\d{8}$/.test(phone)) errors.phone = "اكتب رقم هاتف مصريًا من 11 رقمًا، مثل 01012345678.";
  if (!profile.area) errors.area = "اختر منطقتك.";
  if (profile.address.length < 8) errors.address = "اكتب الشارع ورقم العمارة والشقة.";
  return { profile, errors };
}
