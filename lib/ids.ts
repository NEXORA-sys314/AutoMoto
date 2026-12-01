/** Client-safe validators (no server imports). */

/** Israeli ID / business number (ע.מ. or ח.פ.): 9 digits with a Luhn-style check digit. */
export function validBusinessId(input: string): boolean {
  const id = String(input ?? "").replace(/\D/g, "");
  if (id.length !== 9) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) { let d = Number(id[i]) * ((i % 2) + 1); if (d > 9) d -= 9; sum += d; }
  return sum % 10 === 0;
}

/** Israeli mobile or landline. */
export const validPhoneNumber = (p: string) => /^0(5\d|[2-4]|[89]|7\d)\d{7}$/.test(String(p ?? "").replace(/[\s-]/g, ""));
