import test from "node:test";
import assert from "node:assert/strict";
import { searchKnowledge } from "../src/knowledge.js";
import { answerQuestion, closingReply, educationLevelFollowUp, incomeCategory, isConversationClosing, studyLevelFromQuestion } from "../src/responder.js";

const knowledge = {
  chunks: [
    { page: 1, text: "MARA provides education support for eligible Malaysian students." },
    { page: 2, text: "PETRONAS sponsorship information is listed in this source." },
    { page: 3, text: "Students must verify deadlines with the official provider." }
  ]
};

test("unrelated questions receive just the requested sentence despite incidental PDF matches", async () => {
  const settings = { maxSourceExcerpts: 1 };
  assert.equal(await answerQuestion("Apa cuaca hari ini?", knowledge, settings, { malay: false }),
    "Maaf, perkara ini di luar bidang saya.");
  assert.equal(await answerQuestion("What games do Malaysian students play?", knowledge, settings, { malay: true }),
    "Sorry, this topic is outside my area of expertise.");
});

test("searchKnowledge prioritises chunks containing question terms", () => {
  const results = searchKnowledge(knowledge, "What does MARA support?", 2);
  assert.equal(results[0].page, 1);
});

test("searchKnowledge ignores conversational filler words", () => {
  const results = searchKnowledge(knowledge, "What does the source say about PETRONAS?", 2);
  assert.equal(results[0].page, 2);
});

test("searchKnowledge prioritises B40 evidence over generic scholarship passages", () => {
  const results = searchKnowledge({
    chunks: [
      { page: 1, text: "MARA YTP gives priority to B40 students." },
      { page: 2, text: "Scholarships are available for students." }
    ]
  }, "Which scholarship is available for B40 students?", 2);
  assert.equal(results[0].page, 1);
});

test("B40 questions use a concise MARA-specific response", async () => {
  const reply = await answerQuestion("What is available for B40 students?", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /MARA YTP/);
  assert.match(reply, /does not confirm/i);
});

test("income categories are recognised without requiring household-income numbers", () => {
  assert.equal(incomeCategory("Saya daripada keluarga B40"), "b40");
  assert.equal(incomeCategory("I am M40"), "m40");
  assert.equal(incomeCategory("T20"), "t20");
});

test("M40 questions receive category guidance and official provider links", async () => {
  const reply = await answerQuestion("I am M40", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /M40 student/i);
  assert.match(reply, /MARA YTP/);
  assert.match(reply, /https:\/\/www\.petronas\.com\/careers\/students-graduates/);
});

test("source-only replies do not expose document names or page numbers", async () => {
  const reply = await answerQuestion("Tell me about PETRONAS", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.doesNotMatch(reply, /Malaysian_Scholarship_Knowledge_Base|page \d/i);
});

test("diploma questions receive a direct, grounded study-level answer", async () => {
  const reply = await answerQuestion("Can you tell me scholarships for diploma students?", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /MARA TESP/);
  assert.match(reply, /BNM Kijang/);
  assert.doesNotMatch(reply, /I do not have confirmed information/i);
});

test("degree questions receive a direct, grounded study-level answer", async () => {
  const reply = await answerQuestion("What scholarships are available for degree students?", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /JPA PIDN/);
  assert.match(reply, /Yayasan Khazanah/);
});

test("a Bahasa Melayu chat stays in Bahasa Melayu after the student replies with degree", async () => {
  const reply = await answerQuestion("degree", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  }, { malay: true });
  assert.match(reply, /Untuk pelajar ijazah/i);
  assert.doesNotMatch(reply, /For degree students/i);
});

test("STEM questions use the confirmed BNM field match", async () => {
  const reply = await answerQuestion("I am interested in STEM", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /BNM Kijang/);
  assert.match(reply, /data science/i);
});

test("Bahasa Melayu STEM terms receive a Bahasa Melayu reply", async () => {
  const reply = await answerQuestion("Saya minat sains", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /Untuk sains/);
  assert.match(reply, /Tahap pendidikan semasa anda/);
});

test("sains receives a link and education-level follow-up instead of a repeated STEM question", async () => {
  const reply = await answerQuestion("sains", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /untuk sains/i);
  assert.match(reply, /https:\/\/www\.bnm\.gov\.my\/careers\/scholarships/);
  assert.match(reply, /tahap pendidikan semasa anda/i);
  assert.doesNotMatch(reply, /bidang STEM yang mana/i);
});

test("sains komputer is recognised as computer science, not general science", async () => {
  const reply = await answerQuestion("saya dari bidang sains komputer", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /Untuk sains komputer/i);
  assert.doesNotMatch(reply, /Untuk sains, BNM/i);
});

test("artificial intelligence is treated as a computer-science-related interest", async () => {
  const reply = await answerQuestion("Saya minat kecerdasan buatan", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /kecerdasan buatan/i);
  assert.match(reply, /sains komputer/i);
  assert.match(reply, /tidak menamakan.*secara khusus/i);
  assert.match(reply, /MARA YTP: https:\/\/www\.mara\.gov\.my/);
  assert.match(reply, /tajaan PETRONAS: https:\/\/www\.petronas\.com/);
});

test("data analytics is treated as a data-science-related interest", async () => {
  const reply = await answerQuestion("I am interested in data analytics", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /data analytics/i);
  assert.match(reply, /data science and computer science/i);
});

test("engineering receives a useful STEM follow-up instead of the generic STEM question", async () => {
  const reply = await answerQuestion("kejuruteraan", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /tidak menyenaraikannya secara khusus/i);
  assert.match(reply, /https:\/\/www\.bnm\.gov\.my\/careers\/scholarships/);
  assert.doesNotMatch(reply, /bidang STEM yang mana/i);
});

test("business questions use the confirmed BNM field match", async () => {
  const reply = await answerQuestion("I am interested in business and finance", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /finance is listed for BNM Kijang/i);
});

test("public-administration questions do not invent a field match", async () => {
  const reply = await answerQuestion("I want to study public administration", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /do not have a confirmed public-administration-specific/i);
  assert.match(reply, /https:\/\/penajaan\.jpa\.gov\.my/);
});

test("unlisted STEM fields receive a cautious official-link follow-up", async () => {
  const reply = await answerQuestion("I want to study biotechnology", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /do not have a confirmed scholarship match/i);
  assert.match(reply, /https:\/\/www\.bnm\.gov\.my\/careers\/scholarships/);
});

test("a Bahasa Melayu diploma follow-up keeps the language and avoids guaranteeing eligibility", () => {
  const reply = educationLevelFollowUp("diploma", "business", true);
  assert.match(reply, /Langkah seterusnya untuk diploma 😊/);
  assert.match(reply, /transkrip penuh dan tawaran kemasukan ijazah/i);
  assert.match(reply, /bukan jaminan kelayakan/i);
  assert.doesNotMatch(reply, /Thanks, you are currently/i);
});

test("studyLevelFromQuestion recognises one-word education-level replies", () => {
  assert.equal(studyLevelFromQuestion("SPM"), "spm");
  assert.equal(studyLevelFromQuestion("I am currently taking STPM"), "stpm");
  assert.equal(studyLevelFromQuestion("diploma"), "diploma");
  assert.equal(studyLevelFromQuestion("ijazah"), "degree");
});

test("an SPM follow-up is friendly and remains conditional", () => {
  const reply = educationLevelFollowUp("spm", "stem", true);
  assert.match(reply, /Langkah seterusnya untuk SPM 😊/);
  assert.match(reply, /Selepas menerima keputusan SPM/);
  assert.match(reply, /• MARA YTP untuk lepasan SPM/);
  assert.match(reply, /• Tajaan PETRONAS untuk lepasan SPM/);
  assert.match(reply, /https:\/\/www\.mara\.gov\.my\/bm\/pendidikan\/pembiayaan-pelajaran\/peringkat-persediaan/);
  assert.match(reply, /https:\/\/www\.petronas\.com\/careers\/students-graduates/);
  assert.match(reply, /boleh berubah/);
});

test("a degree follow-up recommends more than BNM where the source supports it", () => {
  const reply = educationLevelFollowUp("degree", "business", false);
  assert.match(reply, /BNM Kijang/);
  assert.match(reply, /MARA TESP:/);
  assert.match(reply, /JPA PIDN:/);
  assert.match(reply, /Yayasan Khazanah:/);
  assert.match(reply, /https:\/\/www\.yayasankhazanah\.com\.my\/apply-now/);
});

test("an STPM follow-up keeps a finance conversation with BNM", () => {
  const reply = educationLevelFollowUp("stpm", "business", false);
  assert.match(reply, /Next steps for STPM 😊/);
  assert.match(reply, /https:\/\/www\.bnm\.gov\.my\/careers\/scholarships/);
  assert.doesNotMatch(reply, /PETRONAS/i);
});

test("an STPM public-administration follow-up links both JPA and BNM when both are named", () => {
  const reply = educationLevelFollowUp("stpm", "publicAdmin", false);
  assert.match(reply, /https:\/\/penajaan\.jpa\.gov\.my/);
  assert.match(reply, /https:\/\/www\.bnm\.gov\.my\/careers\/scholarships/);
});

test("closing messages are recognised in Bahasa Melayu and English", () => {
  assert.equal(isConversationClosing("Tiada soalan lagi"), true);
  assert.equal(isConversationClosing("Itu sahaja"), true);
  assert.equal(isConversationClosing("noted"), true);
  assert.equal(isConversationClosing("nothing more"), true);
  assert.equal(isConversationClosing("That's all"), true);
  assert.equal(isConversationClosing("What is MARA?"), false);
  assert.match(closingReply(true), /Terima kasih kerana menggunakan MYScholarbot 😊/);
  assert.match(closingReply(false), /Thank you for using MYScholarbot 😊/);
});

test("administration is treated as public administration", async () => {
  const reply = await answerQuestion("I am interested in administration", knowledge, {
    maxSourceExcerpts: 1,
    ollamaModel: null
  });
  assert.match(reply, /public-administration-specific/i);
});

test("searchKnowledge returns no result for unrelated terms", () => {
  assert.deepEqual(searchKnowledge(knowledge, "astronomy telescope", 2), []);
});

