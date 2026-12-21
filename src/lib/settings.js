export const CORE_SKILLS = ["research", "coding", "writing", "data-math", "document"];
export const OPTIONAL_SKILLS = [
  ["photoshop", "Photoshop Designer"], ["excel-sheets", "Excel & Sheets"],
  ["file-organiser", "File Organiser"], ["browser-research", "Browser Research"],
  ["email-writer", "Email Writer"], ["social-post", "Social Post Maker"],
  ["code-helper", "Code Helper"], ["presentation", "Presentation Builder"],
  ["pdf-docs", "PDF & Docs"], ["meeting-notes", "Meeting Notes"],
  ["translation", "Translation — All Languages"], ["data-entry", "Data Entry"],
  ["time-management", "Time Management"],
];
export const DEFAULTS = {
  assistantName: "Doivo", wakePhrase: "Hey Doivo", language: "auto",
  gatewayUrl: "", enabledSkills: [], permissionMode: "ask-first",
  alwaysConfirm: ["delete", "send", "pay", "install", "password", "otp", "uac"],
  blackoutApps: ["password-manager", "banking"], privateOffline: false, voiceMode: "push-to-talk", proactive: true, macros: [],
  annotationColor: "#6D28D9", sessionLimitMinutes: 0, routines: [], customInstructions: "",
};
const KEY = "doivo-desktop-settings";
export const loadSettings = () => {
  try { return { ...DEFAULTS, ...JSON.parse(localStorage.getItem(KEY) || "{}") }; }
  catch { return { ...DEFAULTS }; }
};
export const saveSettings = (s) => localStorage.setItem(KEY, JSON.stringify(s));
