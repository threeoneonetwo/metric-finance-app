/** Removes every dash from model output, even if the model slips. */
export function scrub<T>(value: T): T {
  if (typeof value === "string") {
    return value
      .replace(/\s*[—–]\s*/g, ", ")
      .replace(/\s+-\s+/g, ", ")
      .replace(/(?<=[A-Za-z])-(?=[A-Za-z])/g, " ")
      .replace(/(?<=\d)-(?=\d)/g, " to ") as T;
  }
  if (Array.isArray(value)) return value.map((item) => scrub(item)) as T;
  if (value && typeof value === "object") {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, scrub(item)])) as T;
  }
  return value;
}
