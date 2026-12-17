interface RegistrationAdminNotificationDetails {
  name: string | null;
  email: string;
  phone: string | null;
  country: string | null;
}

function oneLine(value: string | null | undefined, maxLength: number): string {
  const normalized = value
    ?.replace(/[\u0000-\u001f\u007f]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLength);

  return normalized || "—";
}

export function formatRegistrationAdminNotification(
  details: RegistrationAdminNotificationDetails,
): string {
  return [
    `👤 Nom : ${oneLine(details.name, 120)}`,
    `📧 Email : ${oneLine(details.email, 254)}`,
    `📞 Téléphone : ${oneLine(details.phone, 40)}`,
    `🌍 Pays : ${oneLine(details.country, 2)}`,
  ].join("\n");
}
