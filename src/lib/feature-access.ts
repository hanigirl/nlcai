/**
 * "התמונה תכנס ביצירה הראשונה אם שמתי אותה כרפרנס" (Hani, 2026-11-05): an
 * image attached in the AI panel's first question is put INTO the first
 * generation as it is (lib/media-brief withPlacedImages, lib/placed-check).
 * Hani only while she tries it. Everyone else gets exactly what they had:
 * every attached image is a look reference — no strict mode, no check.
 * Enforced on the server (the four generate routes), not only in the panel.
 */
export const REF_PLACE_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canPlaceRefs(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); REF_PLACE_EMAILS kept for reference.
  return !!email
}

/**
 * The generate routes' split: her pictures to place, and look references.
 * Off the gate, pictures sent to place are looks like the rest — as before.
 */
export function gatePlacement(
  email: string | null | undefined,
  place: string[],
  looks: string[],
): { place: string[]; looks: string[] } {
  return canPlaceRefs(email) ? { place, looks } : { place: [], looks: [...place, ...looks] }
}

/**
 * "שתשתלב בעיצוב שהוא עשה" (Hani, 2026-11-05): in a b-roll AI edit, a picture
 * she attaches is blended into the existing background (api/b-roll/edit),
 * not pasted as is. Hani only while she tries it; everyone else keeps her
 * photo over a blurred fill. Enforced on the server.
 */
export const BROLL_BLEND_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canBlendBRoll(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); BROLL_BLEND_EMAILS kept for reference.
  return !!email
}

/**
 * "כשאני מבקשת שמשהו ישתלב הוא כבר יעשה את זה כמו שצריך" (Hani, 2026-11-05):
 * when a carousel AI edit asks to change a PICTURE on a slide itself — remove
 * the text from it, clean it, extend it, blend it in, recolour it to fit —
 * the picture goes through the image model (lib/picture-edit) and the result
 * is placed back on the slide, instead of a CSS crop that hides the problem.
 * Hani only while she tries it; enforced on the server (api/media/ai-edit,
 * api/carousel/generate-ai). Everyone else keeps main's behaviour.
 */
export const PICTURE_EDIT_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canEditPictures(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); PICTURE_EDIT_EMAILS kept for reference.
  return !!email
}

/**
 * "תעשה לי כזה" (Hani, 2026-11-07): a carousel built on another carousel's
 * structure (link or screenshots), in her brand or exactly like it. Hani +
 * Nataliya while they try it; enforced on the server (api/carousel/generate-ai,
 * api/carousel/reference-slides) and in the panel.
 */
export const COPY_STRUCTURE_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canCopyStructure(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); COPY_STRUCTURE_EMAILS kept for reference.
  return !!email
}

/**
 * Talking head AI edit (Notion: "עריכת דיבור למצלמה, עריכה עם כתוביות",
 * Hani, 2026-11-07): ✨ on her talking-head video, captions / supporting
 * elements / her own prompt, a plan to approve before the paid edit, a cover
 * made on request (not automatically) with a reminder before approval.
 * Everyone else keeps today's flow exactly — the automatic cover included.
 */
export const TALKING_HEAD_AI_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canTalkingHeadAi(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); TALKING_HEAD_AI_EMAILS kept for reference.
  return !!email
}

/**
 * Her own media + the script's text on it, every format and every way in
 * (Hani, 2026-11-09 — the launch was held back for this). The fixed paths run
 * for her only; everyone else keeps today's paths until she opens it.
 */
export const OWN_MEDIA_TEXT_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canOwnMediaText(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); OWN_MEDIA_TEXT_EMAILS kept for reference.
  return !!email
}

/**
 * IRON RULE 1 (Hani, 2026-11-09): her picture is ALWAYS the background, the
 * script's text in front of it — never a small inset inside an AI design.
 * The generate routes that would place it inside a design refuse instead
 * (fixed path, gated); her picture + text is "שים טקסט מעל" in the chat.
 */
export const PICTURE_IS_BACKGROUND = {
  error: "picture_is_background",
  message: 'התמונה שלכם תמיד תהיה הרקע, והטקסט מהסקריפט מעליה. צרפו אותה ולחצו "שים טקסט מעל".',
}

export function refusesPlacingIntoDesign(email: string | null | undefined, place: string[]): boolean {
  return canOwnMediaText(email) && place.length > 0
}

/**
 * The AI edit chat is off for these accounts (Hani, 2026-11-09: "the chat is
 * deleted for me until we rebuild it smart enough" — lib/edit-agent). No
 * "עריכה עם AI" on media, no chat panel, and no "חדש לגמרי" tile (it only
 * works by talking first); every other style generates straight away.
 */
export const NO_AI_CHAT_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function canUseAiChat(email: string | null | undefined): boolean {
  // Launch (Hani, 2026-11-16): the edit agent replaces the old chat for everyone; NO_AI_CHAT_EMAILS kept for reference.
  return false
}

/**
 * The AI edit chat as an agent (Hani, 2026-11-10 — lib/edit-agent): it sees
 * the media and the whole conversation, works in steps, looks at its result,
 * asks when unsure and explains what happened; it runs on the server. B-roll
 * first. Never on her own media from Drive / her computer (iron rule).
 */
export const EDIT_AGENT_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function canUseEditAgent(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); EDIT_AGENT_EMAILS kept for reference.
  return !!email
}

/**
 * B-roll text appears at once — no animation on the words; only elements may
 * move (Hani for Nataliya, 2026-11-10).
 */
export const STATIC_BROLL_TEXT_EMAILS = ["nataliya@nataliyarey.com"]
export function staticBRollText(email: string | null | undefined): boolean {
  // Retired at launch (Hani, 2026-11-16): one rule for everyone, Nataliya
  // included — all the text visible from the first frame, a highlight or the
  // elements may move (textAtOnceBRoll). STATIC_BROLL_TEXT_EMAILS kept for reference.
  void email
  return false
}

/**
 * EXPERIMENT (Hani, 2026-11-10): her visual-language b-roll builds one file
 * from her Drive b-roll folder into the composition (lib/broll-animation/library-media).
 */
export const DRIVE_IN_BROLL_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function driveInBRoll(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); DRIVE_IN_BROLL_EMAILS kept for reference.
  return !!email
}

/**
 * "עריכה עם AI" on her OWN b-roll (Drive / upload), the caption only — its
 * position, colours and size (Hani, 2026-11-10: "רק במה שאמרתי"). Never her
 * pixels, never the words (the script).
 */
export const OWN_BROLL_CAPTION_EDIT_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function canEditOwnBRollCaption(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); OWN_BROLL_CAPTION_EDIT_EMAILS kept for reference.
  return !!email
}

/**
 * Her words are on screen from the first frame — no fade-in, no delayed
 * entrance — but they may still move a little once there (Hani, 2026-11-10:
 * "שתהיה אנימציה מסוימת ... אבל שלא יכנס בפייד או באיחור").
 */
/**
 * Every format since 2026-11-12 (Hani: "All text, in all formats, should
 * always appear right away") — Hani + Nataliya until launch.
 */
export const TEXT_AT_ONCE_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function textAtOnceBRoll(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); TEXT_AT_ONCE_EMAILS kept for reference.
  return !!email
}

/**
 * The QA round of 2026-11-12 (Hani + Nataliya until launch): no visual
 * language → the "שפת המותג" tile says so; "שפת המותג" copy; the text chat's
 * "עריכת הטקסט של…"; her own media always gets the script's text; never one
 * word alone on a line.
 */
export const QA_1112_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function qaFixes1112(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); QA_1112_EMAILS kept for reference.
  return !!email
}

/** Her b-roll words on screen from frame 0, enforced in the page (lib/broll-animation/compose TEXT_HOLD). */
export function holdsBRollText(email: string | null | undefined): boolean {
  return textAtOnceBRoll(email) || staticBRollText(email)
}

/**
 * "דוגמאות לשימוש" are part of the visual language (Hani, 2026-11-11): one
 * more accordion on שפה ויזואלית, after the graphic elements, instead of a
 * page of their own, with a "מומלץ!" tip. Examples teach structure only:
 * each generation takes a few at random, so uneven examples give uneven
 * results; the colours are always her brand colours (with none set, the
 * examples' colours too). Uneven examples never make the language
 * "inconsistent". Hani + Nataliya while they try it.
 */
export const EXAMPLES_IN_LANGUAGE_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function examplesInLanguage(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); EXAMPLES_IN_LANGUAGE_EMAILS kept for reference.
  return !!email
}

/**
 * "שפת המותג" takes her media from her Drive folder when she has one
 * (Nataliya, PM, 2026-11-14, Notion #1 — lib/brand-drive-media). Without a
 * folder the brand language stays graphics-only (lib/visual-language/graphic-only).
 */
// Hani + Nataliya (2026-11-15: "תעלה הכל הכל לנטליה").
export const BRAND_DRIVE_MEDIA_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function brandDriveMedia(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); BRAND_DRIVE_MEDIA_EMAILS kept for reference.
  return !!email
}

/**
 * After a generation the agent chat stays open with "להחליף מדיה" / "להסיר
 * תמונות, טקסט בלבד", and every agent change offers "חזרה לגרסה הקודמת"
 * (Hani, 2026-11-14). Hani + Nataliya since 2026-11-15.
 */
export const AFTER_GEN_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]
export function afterGenChoices(email: string | null | undefined): boolean {
  // Open to every signed-in user at launch (Hani, 2026-11-16); AFTER_GEN_EMAILS kept for reference.
  return !!email
}

/**
 * "ייצוא הנתונים שלי" (Hani, 2026-12-01): Settings → ייצוא נתונים downloads
 * business, products, hooks and posts (with the media we host) as one ZIP for
 * Claude on the user's own computer (lib/export/build-export). Hani + Nataliya
 * while they test it; the export reads only through the user's own session.
 */
export const EXPORT_DATA_EMAILS = ["hanigirl@gmail.com", "nataliya@nataliyarey.com", "hanigirl+qa@gmail.com"]

export function canExportData(email: string | null | undefined): boolean {
  return !!email && EXPORT_DATA_EMAILS.includes(email.toLowerCase())
}
