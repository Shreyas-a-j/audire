import { previewClassrooms } from "./demo-data";
export function classNames(ids: string[]): string {
  return ids
    .map(
      (id) =>
        previewClassrooms.find((room) => room.id === id)?.name ??
        "Unknown classroom",
    )
    .join(", ");
}
export function formatTime(value: string): string {
  return (
    new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "numeric",
      month: "short",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(value)) + " IST"
  );
}
