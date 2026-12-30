import { checkProfile, limits, type Errors, type Profile } from "@/lib/profile";
import { useT } from "./prefs";

export const readProfile = (form: FormData) => checkProfile({ name: form.get("name"), phone: form.get("phone"), address: form.get("address") });

export function ProfileFields({ profile, errors }: { profile: Profile; errors: Errors }) {
  const t = useT();
  const field = (name: keyof Profile, label: string, extra: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="field">
      <span>{t(label)}</span>
      <input name={name} defaultValue={t(profile[name])} aria-invalid={!!errors[name]} aria-describedby={errors[name] ? `${name}-error` : undefined} {...extra} />
      {errors[name] && <span className="error" id={`${name}-error`}>{t(errors[name])}</span>}
    </label>
  );
  return (
    <>
      {field("name", "الاسم", { autoComplete: "name", maxLength: limits.name })}
      {field("phone", "رقم الموبايل", { type: "tel", inputMode: "tel", autoComplete: "tel", dir: "ltr", maxLength: limits.phone })}
      {field("address", "العنوان", { autoComplete: "street-address", maxLength: limits.address })}
    </>
  );
}

export function focusFirstError(form: HTMLFormElement, errors: Errors) {
  const first = (["name", "phone", "address"] as const).find((k) => errors[k]);
  if (first) (form.elements.namedItem(first) as HTMLInputElement).focus();
}
