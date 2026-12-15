import { Markup, Telegraf } from "telegraf";
import http from "node:http";
import { config } from "./config.js";
import { loadKnowledge } from "./knowledge.js";
import {
  answerQuestion,
  asksForEducationLevel,
  closingReply,
  courseInterest,
  courseInterestFollowUp,
  educationLevelFollowUp,
  incomeCategory,
  isConversationClosing,
  isMalay,
  isScholarshipTopic,
  outOfScopeReply,
  isSpecificCourseInterest,
  studyLevelFromQuestion
} from "./responder.js";

const MAX_MESSAGE_LENGTH = 1_200;
const MINIMUM_GAP_MS = 1_000;
const lastMessageAt = new Map();
const pendingCourseInterest = new Map();
const pendingEducationByChat = new Map();
const preferredMalayByChat = new Map();
const guidedProfilesByChat = new Map();

function educationPrompt(malay) {
  return malay
    ? "Untuk saya cadangkan pilihan yang sesuai, apakah tahap pendidikan semasa anda? (SPM/STPM/Diploma/Ijazah)"
    : "To suggest suitable options, what is your current education level? (SPM/STPM/Diploma/Degree)";
}

function incomePrompt(malay) {
  return malay
    ? "Adakah anda tahu kategori pendapatan keluarga anda? (B40/M40/T20/Tidak pasti)"
    : "Do you know your household-income category? (B40/M40/T20/Not sure)";
}

function academicResultPrompt(level, malay) {
  if (level === "spm") {
    return malay
      ? "Bagaimanakah kumpulan keputusan SPM anda? (5A dan ke atas / Kurang daripada 5A / Menunggu keputusan). Ini hanya untuk memadankan pilihan, bukan syarat rasmi."
      : "Which SPM result group describes you? (5A and above / Below 5A / Awaiting results). This helps match options and is not an official cutoff.";
  }
  return malay
    ? "Bagaimanakah kumpulan keputusan akademik anda? (CGPA 3.30 dan ke atas / CGPA bawah 3.30 / Keputusan terkini belum ada). Ini hanya untuk memadankan pilihan, bukan syarat rasmi."
    : "Which academic-result group describes you? (CGPA 3.30 and above / CGPA below 3.30 / Latest result pending). This helps match options and is not an official cutoff.";
}

function academicResultCategory(level, text) {
  const value = text.trim();
  if (/\b(awaiting|pending|not yet|menunggu|belum(?:\s+ada)?|belum keluar)\b/iu.test(value)) return "pending";

  if (level === "spm") {
    if (/(?:5\s*A\s*(?:and\s+above|ke\s+atas)|5A\+|at\s+least\s+5A)/iu.test(value)) return "spm5plus";
    if (/(?:below\s+5\s*A|kurang\s+(?:daripada|dari)\s+5\s*A)/iu.test(value)) return "spmBelow5";
    const match = value.match(/\b(\d{1,2})\s*A\b/iu);
    if (match) return Number(match[1]) >= 5 ? "spm5plus" : "spmBelow5";
    return null;
  }

  if (/(?:3[.,]30\s*(?:and\s+above|ke\s+atas)|cgpa\s*(?:≥|>=)\s*3[.,]30)/iu.test(value)) return "cgpa3_3plus";
  if (/(?:below\s+3[.,]30|bawah\s+3[.,]30|cgpa\s*(?:<|kurang)\s*3[.,]30)/iu.test(value)) return "cgpaBelow3_3";
  const match = value.match(/\b(?:cgpa\s*)?(\d(?:[.,]\d{1,2})?)\b/iu);
  if (!match) return null;
  return Number(match[1].replace(",", ".")) >= 3.3 ? "cgpa3_3plus" : "cgpaBelow3_3";
}

function academicResultLabel(level, category, malay) {
  if (category === "pending") return malay ? "Menunggu keputusan" : "Awaiting results";
  if (level === "spm") return category === "spm5plus" ? (malay ? "5A dan ke atas" : "5A and above") : (malay ? "Kurang daripada 5A" : "Below 5A");
  return category === "cgpa3_3plus" ? (malay ? "CGPA 3.30 dan ke atas" : "CGPA 3.30 and above") : (malay ? "CGPA bawah 3.30" : "CGPA below 3.30");
}

function academicResultGuidance(level, category, malay) {
  if (category === "pending") {
    return malay
      ? "• Anda boleh mula menyemak pilihan sekarang. Sahkan keputusan sebenar anda dengan syarat pengambilan semasa sebelum memohon."
      : "• You can start exploring options now. Compare your actual result with the current intake requirements before applying.";
  }
  if (level === "spm" && category === "spm5plus") {
    return malay
      ? "• Kumpulan 5A dan ke atas membantu anda memberi tumpuan kepada pilihan lepasan SPM seperti MARA YTP dan tajaan PETRONAS di bawah. Sumber menyatakan MARA YTP untuk pelajar berprestasi tinggi, tetapi tidak mengesahkan 5A sebagai syarat rasmi."
      : "• A 5A-and-above profile helps you prioritise the SPM options below, such as MARA YTP and PETRONAS sponsorship. The source describes MARA YTP for high-achieving students, but does not confirm 5A as an official cutoff.";
  }
  if (level === "spm") {
    return malay
      ? "• Saya masih akan menyenaraikan pilihan lepasan SPM di bawah. Sumber tidak mengesahkan bilangan A minimum untuk semua program, jadi semak panduan pengambilan semasa."
      : "• I will still list SPM-leaver options below. The source does not confirm a minimum number of As for every programme, so check the current intake guide.";
  }
  if (category === "cgpa3_3plus") {
    return malay
      ? "• CGPA 3.30 dan ke atas boleh digunakan untuk memberi tumpuan kepada pilihan peringkat anda di bawah, tetapi sumber ini tidak mengesahkannya sebagai syarat minimum rasmi."
      : "• A CGPA of 3.30 and above can help you prioritise the study-level options below, but the source does not confirm it as an official minimum requirement.";
  }
  return malay
    ? "• Saya masih akan menyenaraikan pilihan peringkat anda di bawah. Sumber ini tidak mengesahkan CGPA minimum untuk semua program, jadi semak syarat semasa penyedia."
    : "• I will still list options for your study level below. The source does not confirm a minimum CGPA for every programme, so verify each provider’s current requirements.";
}

function coursePrompt(malay) {
  return malay
    ? "Apakah kursus atau bidang yang anda minati? Contohnya sains komputer, kejuruteraan, perniagaan, kewangan, atau pentadbiran awam."
    : "What course or field are you interested in? For example, computer science, engineering, business, finance, or public administration.";
}

function miniAppKeyboard(malay) {
  if (!config.telegramWebAppUrl) return undefined;
  return Markup.keyboard([
    [Markup.button.webApp(malay ? "Buka MYScholarbot" : "Open MYScholarbot", config.telegramWebAppUrl)]
  ]).resize();
}

function incomeIsUnknown(text) {
  return /^(?:tidak pasti|tak pasti|tidak tahu|tak tahu|not sure|i don't know|dont know)$/iu.test(text.trim());
}

function profileSummary(malay, level, category, academicResult, course) {
  const categoryText = category ? category.toUpperCase() : (malay ? "tidak pasti" : "not sure");
  const levelText = level === "degree" ? (malay ? "ijazah" : "degree") : level.toUpperCase();
  return malay
    ? ["Profil anda 😊", `• Tahap pendidikan: ${levelText}`, `• Kumpulan keputusan: ${academicResultLabel(level, academicResult, true)}`, `• Kategori pendapatan: ${categoryText}`, `• Minat kursus: ${course}`, "Pilihan seterusnya:"].join("\n")
    : ["Your profile 😊", `• Education level: ${levelText}`, `• Result group: ${academicResultLabel(level, academicResult, false)}`, `• Income category: ${categoryText}`, `• Course interest: ${course}`, "Next steps:"].join("\n");
}

function guidedProfileReply(malay, level, category, academicResult, course, interest) {
  return `${profileSummary(malay, level, category, academicResult, course)}\n\n${academicResultGuidance(level, academicResult, malay)}\n\n${educationLevelFollowUp(level, interest, malay)}`;
}

function isRateLimited(chatId) {
  const now = Date.now();
  const previous = lastMessageAt.get(chatId) ?? 0;
  lastMessageAt.set(chatId, now);
  return now - previous < MINIMUM_GAP_MS;
}

console.log("Loading the approved scholarship PDF...");
const knowledge = await loadKnowledge(config.knowledgePdfPath);
console.log(`Loaded ${knowledge.sourceName}${knowledge.pageCount ? ` (${knowledge.pageCount} pages)` : ""}.`);
const bot = new Telegraf(config.telegramToken);

bot.start((ctx) => {
  const malay = ctx.from?.language_code?.toLowerCase().startsWith("ms") ?? false;
  preferredMalayByChat.set(ctx.chat.id, malay);
  guidedProfilesByChat.set(ctx.chat.id, { step: "education", malay });
  return ctx.reply(
    `${malay ? "Hai, saya MYScholarbot" : "Hi, I am MYScholarbot"} 😊 ${malay ? "Jangan hantar nombor IC, butiran bank, kata laluan, atau alamat penuh." : "Please do not send your IC number, bank details, password, or full home address."}\n\n${educationPrompt(malay)}`,
    miniAppKeyboard(malay)
  );
});

bot.command("miniapp", (ctx) => {
  const malay = preferredMalayByChat.get(ctx.chat.id) ?? (ctx.from?.language_code?.toLowerCase().startsWith("ms") ?? false);
  return ctx.reply(
    malay ? "Tekan butang di bawah untuk membuka MYScholarbot Mini App." : "Use the button below to open MYScholarbot Mini App.",
    miniAppKeyboard(malay)
  );
});

bot.command("help", (ctx) => ctx.reply(
  "Ask one scholarship question at a time, for example: ‘What does the knowledge source say about MARA eligibility?’ I will only answer from the approved source."
));

bot.command("sources", (ctx) => ctx.reply(
  `Approved source: ${knowledge.sourceName}${knowledge.pageCount ? ` (${knowledge.pageCount} pages)` : ""}. Information may change, so verify the latest requirements and deadline with the official provider.`
));

bot.command("interests", (ctx) => ctx.reply(
  "Tell me your course interest, for example: STEM, business, or public administration. I will suggest only options that the available information supports."
));

bot.command("done", (ctx) => ctx.reply(closingReply(preferredMalayByChat.get(ctx.chat.id) ?? false)));

bot.on("web_app_data", async (ctx) => {
  let profile;
  try {
    profile = JSON.parse(ctx.message.web_app_data.data);
  } catch {
    await ctx.reply("I could not read that Mini App form. Please try again.");
    return;
  }

  const level = studyLevelFromQuestion(String(profile.education ?? ""));
  const category = incomeCategory(String(profile.income ?? ""));
  const academicResult = academicResultCategory(level, String(profile.academicResult ?? ""));
  const course = String(profile.course ?? "").trim();
  const interest = courseInterest(course);
  const chosenLanguage = String(profile.language ?? "").toLowerCase();
  const malay = chosenLanguage === "ms" || (chosenLanguage !== "en" && isMalay(course));

  if (!level || !academicResult || !course || course.length > 80 || !interest) {
    await ctx.reply(malay
      ? "Saya tidak dapat memadankan profil itu lagi. Sila pilih tahap pendidikan dan masukkan bidang seperti sains komputer, kejuruteraan, perniagaan, kewangan atau pentadbiran awam."
      : "I could not match that profile yet. Please choose an education level and enter a field such as computer science, engineering, business, finance, or public administration.");
    return;
  }

  const chatId = ctx.chat.id;
  preferredMalayByChat.set(chatId, malay);
  guidedProfilesByChat.set(chatId, { step: "complete", malay });
  const reply = guidedProfileReply(malay, level, category, academicResult, course, interest);
  await ctx.reply(reply.slice(0, 4_000));
});

bot.on("text", async (ctx) => {
  const question = ctx.message.text.trim();
  if (!question || question.startsWith("/")) return;
  const chatId = ctx.chat.id;
  const previousMalay = preferredMalayByChat.get(chatId) ?? ctx.from?.language_code?.toLowerCase().startsWith("ms");
  const malay = isMalay(question, previousMalay);
  preferredMalayByChat.set(chatId, malay);
  if (isConversationClosing(question)) {
    await ctx.reply(closingReply(malay));
    return;
  }
  if (question.length > MAX_MESSAGE_LENGTH) {
    await ctx.reply(malay ? "Sila pendekkan soalan anda (maksimum 1,200 aksara)." : "Please send a shorter question (maximum 1,200 characters).");
    return;
  }
  if (isRateLimited(ctx.chat.id)) {
    await ctx.reply(malay ? "Sila tunggu sebentar sebelum menghantar soalan lain." : "Please wait a moment before sending another question.");
    return;
  }

  await ctx.sendChatAction("typing");
  let guidedProfile = guidedProfilesByChat.get(chatId);

  const profileAnswer = (guidedProfile?.step === "income" && incomeIsUnknown(question))
    || (guidedProfile?.step === "result" && academicResultCategory(guidedProfile.level, question)
      && /^(?:\d(?:[.,]\d{1,2})?|.*\b(?:\d{1,2}\s*a|cgpa|result[s]?|keputusan|menunggu|belum|pending|awaiting|below|bawah)\b.*)$/iu.test(question));
  const greeting = /^(?:hi|hai|hello|helo|salam|assalamualaikum)[!. ]*$/iu.test(question);
  if (guidedProfile?.step !== "complete" && !profileAnswer && !greeting && !isScholarshipTopic(question)) {
    await ctx.reply(outOfScopeReply(malay));
    return;
  }

  if (!guidedProfile) {
    guidedProfile = { step: "education", malay };
    guidedProfilesByChat.set(chatId, guidedProfile);
    await ctx.reply(educationPrompt(malay));
    return;
  }

  const guidedMalay = malay;
  if (guidedProfile.step === "education") {
    const level = studyLevelFromQuestion(question);
    if (!level) {
      await ctx.reply(educationPrompt(guidedMalay));
      return;
    }
    guidedProfile.level = level;
    guidedProfile.step = "income";
    await ctx.reply(incomePrompt(guidedMalay));
    return;
  }

  if (guidedProfile.step === "income") {
    const category = incomeCategory(question);
    if (!category && !incomeIsUnknown(question)) {
      await ctx.reply(incomePrompt(guidedMalay));
      return;
    }
    guidedProfile.category = category;
    guidedProfile.step = "result";
    await ctx.reply(academicResultPrompt(guidedProfile.level, guidedMalay));
    return;
  }

  if (guidedProfile.step === "result") {
    const academicResult = academicResultCategory(guidedProfile.level, question);
    if (!academicResult) {
      await ctx.reply(academicResultPrompt(guidedProfile.level, guidedMalay));
      return;
    }
    guidedProfile.academicResult = academicResult;
    guidedProfile.step = "course";
    await ctx.reply(coursePrompt(guidedMalay));
    return;
  }

  if (guidedProfile.step === "course") {
    const interest = courseInterest(question);
    if (!interest) {
      await ctx.reply(coursePrompt(guidedMalay));
      return;
    }
    const reply = guidedProfileReply(guidedMalay, guidedProfile.level, guidedProfile.category, guidedProfile.academicResult, question, interest);
    guidedProfilesByChat.set(chatId, { step: "complete", malay: guidedMalay });
    await ctx.reply(reply.slice(0, 4_000));
    return;
  }

  const pendingInterest = pendingCourseInterest.get(chatId);
  const pendingEducation = pendingEducationByChat.get(chatId);
  const detectedInterest = courseInterest(question);
  const educationLevel = studyLevelFromQuestion(question);
  const isFollowUpAnswer = pendingInterest
    && detectedInterest === pendingInterest
    && isSpecificCourseInterest(question, pendingInterest);
  let reply;
  if (pendingEducation && educationLevel) {
    reply = educationLevelFollowUp(educationLevel, pendingEducation.interest, malay);
  } else if (isFollowUpAnswer) {
    reply = courseInterestFollowUp(pendingInterest, question, malay);
  } else {
    reply = await answerQuestion(question, knowledge, config, { malay });
  }

  if (detectedInterest && !isSpecificCourseInterest(question, detectedInterest)) {
    pendingCourseInterest.set(chatId, detectedInterest);
  } else {
    pendingCourseInterest.delete(chatId);
  }

  const followUpInterest = detectedInterest ?? (isFollowUpAnswer ? pendingInterest : null);
  if (asksForEducationLevel(reply) && followUpInterest) {
    pendingEducationByChat.set(chatId, { interest: followUpInterest, malay });
  } else if (educationLevel || !asksForEducationLevel(reply)) {
    pendingEducationByChat.delete(chatId);
  }
  await ctx.reply(reply.slice(0, 4_000));
});

bot.catch((error) => {
  console.error("Telegram bot error:", error.message);
});

console.log("Connecting to Telegram...");
await bot.launch();
console.log(`MYScholarbot is running with ${knowledge.sourceName}. Press Ctrl+C to stop.`);

if (config.telegramWebAppUrl) {
  await bot.telegram.setChatMenuButton({
    menu_button: {
      type: "web_app",
      text: "Open MYScholarbot",
      web_app: { url: config.telegramWebAppUrl }
    }
  });
  console.log("Telegram Mini App menu button configured.");
}

if (config.port) {
  const healthServer = http.createServer((request, response) => {
    if (request.url !== "/health") {
      response.writeHead(404).end();
      return;
    }
    response.writeHead(200, { "content-type": "application/json" });
    response.end(JSON.stringify({ status: "ok", source: knowledge.sourceName }));
  });
  healthServer.listen(config.port, "0.0.0.0", () => {
    console.log(`Health check available at /health on port ${config.port}.`);
  });
}

process.once("SIGINT", () => bot.stop("SIGINT"));
process.once("SIGTERM", () => bot.stop("SIGTERM"));

