export function normalizeIndonesianPhone(input: string): string {
  const stripped = input.replace(/[\s\-().]/g, "").replace(/^\+/, "");

  let normalized = stripped;
  if (normalized.startsWith("0")) {
    normalized = `62${normalized.slice(1)}`;
  } else if (normalized.startsWith("8")) {
    normalized = `62${normalized}`;
  }

  if (!/^628\d{8,12}$/.test(normalized)) {
    throw new Error(
      "Nomor HP Indonesia harus dimulai 08 atau 628 dengan panjang 10-15 digit.",
    );
  }

  return normalized;
}

export function isValidIndonesianPhone(input: string): boolean {
  try {
    normalizeIndonesianPhone(input);
    return true;
  } catch {
    return false;
  }
}

export function buildWhatsappUrl(phone: string, message: string): string {
  const normalizedPhone = normalizeIndonesianPhone(phone);
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
