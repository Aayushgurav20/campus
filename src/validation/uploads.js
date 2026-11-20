import { PERSONAL_NOTE_LIMITS } from "../lib/config/constants.js";

export function validatePersonalNoteFile({ name, size, type }) {
  const errors = [];
  const lowerName = String(name || "").toLowerCase();
  const ext = lowerName.includes(".") ? `.${lowerName.split(".").pop()}` : "";

  if (!name) errors.push("File name is required.");
  if (!Number.isFinite(Number(size)) || Number(size) <= 0) errors.push("File size must be greater than 0.");
  if (Number(size) > PERSONAL_NOTE_LIMITS.MAX_BYTES) {
    errors.push(`File exceeds maximum size of ${PERSONAL_NOTE_LIMITS.MAX_BYTES} bytes.`);
  }
  if (!PERSONAL_NOTE_LIMITS.ALLOWED_MIME_TYPES.includes(type)) {
    errors.push("Unsupported file type.");
  }
  if (!PERSONAL_NOTE_LIMITS.ALLOWED_EXTENSIONS.includes(ext)) {
    errors.push("Unsupported file extension.");
  }

  return {
    ok: errors.length === 0,
    errors,
    normalized: {
      name: String(name || ""),
      extension: ext,
      mimeType: type || "",
      sizeBytes: Number(size) || 0,
    },
  };
}
