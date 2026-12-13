// admin-10 D7: what the finance uploads accept, checked in the browser before a file is hashed or sent (docs/06 §5.3 FileDrop: type and size first). Its own
// tiny module, so the deed screen doesn't load the payment screens' words. The server checks again, by the bytes.

/** What an upload accepts, as the server checks it (`worker/docs-upload.ts` `PROOF_RULES`, `worker/deeds.ts` `DEED_UPLOAD_RULES`): size, then the name's extension. */
export type UploadLimit = { readonly maxBytes: number; readonly extensions: readonly string[] };
/** L10: a payment's proof, a bank's letter, a remittance advice or a reduction's letter: PDF, JPEG or PNG, at most 5 MB. */
export const PROOF_UPLOAD: UploadLimit = {
  maxBytes: 5 * 1024 * 1024,
  extensions: ["pdf", "jpg", "jpeg", "png"],
};
/** L4 (T11): the signed deed: a PDF of at most 10 MB. */
export const DEED_UPLOAD: UploadLimit = { maxBytes: 10 * 1024 * 1024, extensions: ["pdf"] };

/**
 * admin-10 D7 (docs/06 §5.3 FileDrop: type and size checked before upload): the code the server would answer for this file, or null. Checked when the file is
 * picked, so a file the server refuses is never hashed or sent (the server still checks the bytes).
 */
export function uploadProblem(
  file: { name: string; size: number },
  limit: UploadLimit = PROOF_UPLOAD,
): "empty_file" | "file_too_large" | "file_type_not_allowed" | null {
  // admin-10 review 2 T3: the server refuses an empty file (400 `empty_file`), so it is refused here before it is hashed or sent
  if (file.size === 0) return "empty_file";
  if (file.size > limit.maxBytes) return "file_too_large";
  const dot = file.name.lastIndexOf(".");
  const ext = dot < 0 ? "" : file.name.slice(dot + 1).toLowerCase();
  return limit.extensions.includes(ext) ? null : "file_type_not_allowed";
}

/** 07-ZW S49: an empty file, refused when picked (the server's `empty_file`). */
export const EMPTY_FILE_LINE = "The file is empty. Choose the file again.";
