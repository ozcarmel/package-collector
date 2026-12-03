const creationDateFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Jerusalem",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

export function getPackageCreatedDate(createdAt?: string) {
  if (!createdAt?.trim()) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  const fullDate = creationDateFormatter.format(date);
  const parts = creationDateFormatter.formatToParts(date);
  const day = parts.find(part => part.type === "day")!.value;
  const month = parts.find(part => part.type === "month")!.value;
  return {
    label: `${day}/${month}`,
    fullDate,
    dateTime: date.toISOString(),
  };
}
