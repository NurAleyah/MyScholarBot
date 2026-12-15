import { searchKnowledge } from "./knowledge.js";

const MALAY_MARKERS = /\b(saya|sila|boleh|apakah|bagaimana|biasiswa|tajaan|permohonan|kelayakan|dokumen|untuk|dengan|dan|yang|pelajar|minat|bidang|kursus|ijazah|sarjana|sains|teknologi|kejuruteraan|kewangan|perniagaan|pengurusan|pentadbiran|awam|ekonomi|perakaunan)\b/iu;
const ANCHOR_TO_PROVIDER = new Map([
  ["b40", "MARA"], ["bumiputera", "MARA"], ["ytp", "MARA"], ["tesp", "MARA"]
]);

export function isMalay(text, previousMalay = false) {
  if (MALAY_MARKERS.test(text) || /\b(?:apa|siapa|bila|kenapa|berapa|mana|macam|cuaca|hari|nak|tak|tolong|cerita|lawak|terima kasih|baik|tiada|soalan|sahaja|hai|salam|assalamualaikum|keputusan|menunggu|belum|kurang|pasti|pendapatan|daftar|syarat|yuran|tarikh|memohon|layak|kimia|fizik|biologi|matematik|statistik)\b/iu.test(text)) return true;
  if (/\b(?:what|who|when|where|why|which|how|can|could|do|does|is|are|tell|give|write|please|the|weather|joke|i|my|thanks?|you|hello|hi|questions?|done|noted|scholarships?|eligibility|apply|applications?|deadlines?|requirements?|documents?|science|engineering|business|finance|accounting|administration|pending|awaiting|below|sure|above)\b/iu.test(text)) return false;
  return previousMalay;
}

export function isConversationClosing(text) {
  return /^(?:(?:tiada|tak ada|dah tak ada|tidak ada)\s+(?:soalan|pertanyaan)(?:\s+lagi)?|(?:tiada|tak ada)\s+lagi\s+(?:soalan|pertanyaan)|itu sahaja|baik|ok(?:ay)?|noted|no more questions?|nothing more|that(?:'s| is) all|i(?:'m| am) done|thanks?|thank you|terima kasih)[!. ]*$/iu.test(text.trim());
}

export function closingReply(malay) {
  return malay
    ? "Terima kasih kerana menggunakan MYScholarbot 😊 Semoga anda berjaya mendapat biasiswa yang diimpikan. Jika ada soalan lain pada masa hadapan, saya sedia membantu."
    : "Thank you for using MYScholarbot 😊 I hope you receive the scholarship you are aiming for. If you have more questions in the future, I am here to help.";
}

function educationLevelQuestion(malay) {
  return malay
    ? "Tahap pendidikan semasa anda: SPM, STPM, Diploma atau Ijazah?"
    : "Your current education level: SPM, STPM, Diploma, or Degree?";
}

function sensitiveDataWarning(malay) {
  return malay
    ? "Untuk keselamatan, jangan hantar nombor IC, nombor akaun bank, kata laluan, atau alamat penuh di sini."
    : "For your safety, do not send an IC number, bank-account number, password, or full home address here.";
}

function hasPotentialSensitiveData(text) {
  return /\b\d{6}[- ]?\d{2}[- ]?\d{4}\b/u.test(text) || /\b(?:bank|akaun|account|password|kata laluan)\b/iu.test(text);
}

function fallback(malay) {
  return malay
    ? "Saya tidak mempunyai maklumat yang disahkan tentang perkara ini lagi. Sila semak laman web rasmi penyedia biasiswa atau hubungi mereka secara terus."
    : "I do not have confirmed information on this yet. Please check the official scholarship provider website or contact them directly.";
}

export function outOfScopeReply(malay) {
  return malay
    ? "Maaf, perkara ini di luar bidang saya."
    : "Sorry, this topic is outside my area of expertise.";
}

export function isScholarshipTopic(text) {
  return Boolean(incomeCategory(text) || courseInterest(text) || studyLevelFromQuestion(text))
    || /\b(?:biasiswa|beasiswa|scholarships?|tajaan|penajaan|sponsors?(?:ship)?s?|bursar(?:y|ies)|financial aid|bantuan pendidikan|pinjaman pendidikan|jpa|mara|petronas|ptptn|bnm|bank negara|khazanah|kijang|bumiputera|ytp|tesp|pidn|pil|ppf)\b/iu.test(text)
    || /\b(?:memohon|permohonan|kelayakan|layak|tarikh tutup|syarat|yuran|elaun|pengajian|kursus|cgpa|pngk|applications?|apply|eligib(?:le|ility)|deadlines?|tuition|allowances?|requirements?|documents?|dokumen)\b/iu.test(text);
}

export function incomeCategory(question) {
  if (/\bb40\b/iu.test(question)) return "b40";
  if (/\bm40\b/iu.test(question)) return "m40";
  if (/\bt20\b/iu.test(question)) return "t20";
  return null;
}

function b40Reply(malay) {
  if (malay) {
    return [
      `Jawapan ringkas: Berdasarkan sumber diluluskan, MARA YTP ialah laluan persediaan untuk lepasan SPM semasa yang berprestasi tinggi, dengan keutamaan dinyatakan bagi pelajar B40: ${MARA_YTP_URL}.`,
      `• TESP pula menyokong pelajar Bumiputera terpilih yang mengikuti diploma atau ijazah pertama yang diluluskan di Malaysia: ${MARA_TESP_URL}.`,
      "• Sumber tidak mengesahkan bahawa permohonan sedang dibuka atau bahawa semua pelajar B40 layak. Sila semak syarat program MARA yang terkini.",
      "Tarikh, syarat, kursus, liputan dan terma boleh berubah setiap tahun. Sila sahkan dengan penyedia rasmi.",
      "Apakah tahap pendidikan anda sekarang? (SPM/STPM/Diploma/Degree)"
    ].join("\n\n");
  }

  return [
    `Short answer: the approved source identifies MARA YTP as a preparatory pathway for high-achieving current-year SPM leavers, with priority stated for B40 students: ${MARA_YTP_URL}.`,
    `• TESP also supports selected Bumiputera students pursuing approved diploma or first-degree studies in Malaysia: ${MARA_TESP_URL}.`,
    "• The source does not confirm that applications are currently open or that every B40 student is eligible. Verify the latest MARA programme requirements.",
    "Dates, requirements, courses, coverage, and terms can change yearly. Verify with the official provider.",
    "What is your current education level? (SPM/STPM/Diploma/Degree)"
  ].join("\n\n");
}

function incomeCategoryReply(category, malay) {
  if (category === "b40") return b40Reply(malay);

  if (malay && category === "m40") {
    return [
      "Untuk pelajar M40, anda masih boleh meneroka beberapa pilihan biasiswa.",
      `• MARA YTP menyatakan keutamaan untuk kumpulan B40 dan M40 bagi pengambilan yang memenuhi syarat: ${MARA_YTP_URL}.`,
      `• Anda juga boleh menyemak BNM Kijang: ${BNM_SCHOLARSHIPS_URL}, tajaan PETRONAS: ${PETRONAS_SPONSORSHIP_URL}, dan JPA: ${JPA_SPONSORSHIP_URL}.`,
      "Setiap program menggunakan syarat sendiri. Sila semak syarat semasa sebelum memohon."
    ].join("\n\n");
  }

  if (malay) {
    return [
      "Untuk pelajar T20, saya tidak mempunyai padanan biasiswa khusus berdasarkan kategori pendapatan dalam maklumat yang tersedia.",
      `• Anda masih boleh menyemak BNM Kijang: ${BNM_SCHOLARSHIPS_URL}, tajaan PETRONAS: ${PETRONAS_SPONSORSHIP_URL}, JPA: ${JPA_SPONSORSHIP_URL}, dan Yayasan Khazanah: ${YAYASAN_KHAZANAH_URL}.`,
      "Syarat kewangan dan kelayakan berbeza mengikut program. Sila sahkan dengan penyedia rasmi sebelum memohon."
    ].join("\n\n");
  }

  if (category === "m40") {
    return [
      "As an M40 student, you can still explore several scholarship options.",
      `• MARA YTP states priority for B40 and M40 groups in intakes that meet its requirements: ${MARA_YTP_URL}.`,
      `• You can also check BNM Kijang: ${BNM_SCHOLARSHIPS_URL}, PETRONAS sponsorship: ${PETRONAS_SPONSORSHIP_URL}, and JPA: ${JPA_SPONSORSHIP_URL}.`,
      "Each programme uses its own requirements. Verify the current criteria before applying."
    ].join("\n\n");
  }

  return [
    "For T20 students, I do not have a confirmed scholarship match based specifically on income category in the available information.",
    `• You can still check BNM Kijang: ${BNM_SCHOLARSHIPS_URL}, PETRONAS sponsorship: ${PETRONAS_SPONSORSHIP_URL}, JPA: ${JPA_SPONSORSHIP_URL}, and Yayasan Khazanah: ${YAYASAN_KHAZANAH_URL}.`,
    "Financial criteria and eligibility differ by programme. Verify with the official provider before applying."
  ].join("\n\n");
}

function studyLevelReply(level, malay) {
  if (malay && level === "spm") {
    return [
      "Untuk lepasan SPM, anda boleh meneroka beberapa pilihan berdasarkan maklumat yang tersedia:",
      `• MARA YTP ialah laluan persediaan untuk lepasan SPM semasa yang berprestasi tinggi, dengan keutamaan dinyatakan bagi pelajar B40: ${MARA_YTP_URL}.`,
      `• PETRONAS juga mempunyai tajaan untuk lepasan SPM, dengan syarat dan bidang yang berubah mengikut pengambilan: ${PETRONAS_SPONSORSHIP_URL}.`,
      "Sila semak laman rasmi penyedia untuk permohonan semasa. Bidang kursus anda apa?"
    ].join("\n\n");
  }

  if (malay && level === "stpm") {
    return [
      "Untuk pelajar STPM, syarat dan program yang sesuai berbeza mengikut penyedia.",
      `• BNM Kijang boleh diterokai bagi bidang terpilih seperti ekonomi, perakaunan, kewangan, matematik, statistik, sains data, sains komputer dan undang-undang: ${BNM_SCHOLARSHIPS_URL}.`,
      "Sila semak laman rasmi penyedia untuk syarat dan pengambilan semasa. Bidang kursus anda apa?"
    ].join("\n\n");
  }

  if (malay && level === "diploma") {
    return [
      "Ya, anda boleh meneroka beberapa pilihan berdasarkan maklumat yang tersedia:",
      `• MARA TESP menyokong pelajar terpilih yang mengikuti diploma atau ijazah pertama yang diluluskan di Malaysia: ${MARA_TESP_URL}.`,
      `• BNM Kijang juga relevan untuk pertanyaan pemohon diploma, khususnya bidang seperti ekonomi, kewangan, data sains, komputer sains dan undang-undang: ${BNM_SCHOLARSHIPS_URL}.`,
      "Permohonan semasa dan kelayakan tidak dapat dijamin. Sila semak laman rasmi MARA dan BNM. Bidang kursus anda apa?"
    ].join("\n\n");
  }

  if (malay) {
    return [
      "Untuk pelajar ijazah, anda boleh meneroka pilihan berikut:",
      `• MARA TESP untuk pengajian ijazah pertama yang diluluskan di Malaysia: ${MARA_TESP_URL}.`,
      `• JPA PIDN: ${JPA_SPONSORSHIP_URL}, BNM Kijang Undergraduate: ${BNM_SCHOLARSHIPS_URL}, dan Yayasan Khazanah: ${YAYASAN_KHAZANAH_URL}.`,
      "Syarat, kursus dan permohonan berbeza mengikut program. Sila semak laman rasmi penyedia. Bidang pengajian anda apa?"
    ].join("\n\n");
  }

  if (level === "spm") {
    return [
      "For SPM leavers, you can explore a few options based on the available information:",
      `• MARA YTP is a preparatory pathway for high-achieving current-year SPM leavers, with priority stated for B40 students: ${MARA_YTP_URL}.`,
      `• PETRONAS also has sponsorship for SPM leavers, with requirements and fields varying by intake: ${PETRONAS_SPONSORSHIP_URL}.`,
      "Please check the providers’ official websites for current applications. What course are you interested in?"
    ].join("\n\n");
  }

  if (level === "stpm") {
    return [
      "For STPM students, suitable programmes and requirements differ by provider.",
      `• BNM Kijang may be explored for selected fields such as economics, accounting, finance, mathematics, statistics, data science, computer science, and law: ${BNM_SCHOLARSHIPS_URL}.`,
      "Please check the providers’ official websites for current requirements and intakes. What course are you interested in?"
    ].join("\n\n");
  }

  if (level === "diploma") {
    return [
      "Yes, you can explore a few options based on the available information:",
      `• MARA TESP supports selected students pursuing approved diploma or first-degree studies in Malaysia: ${MARA_TESP_URL}.`,
      `• BNM Kijang is also relevant to diploma-applicant questions, especially for areas such as economics, finance, data science, computer science, and law: ${BNM_SCHOLARSHIPS_URL}.`,
      "Current applications and eligibility are not guaranteed. Please check the official MARA and BNM websites. What course are you interested in?"
    ].join("\n\n");
  }

  return [
    "For degree students, you may explore these options:",
    `• MARA TESP for approved first-degree studies in Malaysia: ${MARA_TESP_URL}.`,
    `• JPA PIDN: ${JPA_SPONSORSHIP_URL}, BNM Kijang Undergraduate: ${BNM_SCHOLARSHIPS_URL}, and Yayasan Khazanah: ${YAYASAN_KHAZANAH_URL}.`,
    "Requirements, courses, and applications differ by programme. Please check each provider’s official website. What field are you interested in?"
  ].join("\n\n");
}

const BNM_SCHOLARSHIPS_URL = "https://www.bnm.gov.my/careers/scholarships";
const JPA_SPONSORSHIP_URL = "https://penajaan.jpa.gov.my";
const MARA_YTP_URL = "https://www.mara.gov.my/bm/pendidikan/pembiayaan-pelajaran/peringkat-persediaan/";
const MARA_TESP_URL = "https://www.mara.gov.my/bm/pendidikan/pembiayaan-pelajaran/peringkat-diploma-ijazah/";
const PETRONAS_SPONSORSHIP_URL = "https://www.petronas.com/careers/students-graduates";
const YAYASAN_KHAZANAH_URL = "https://www.yayasankhazanah.com.my/apply-now";

export function courseInterest(question) {
  if (/\b(public administration|public admin|administration|administration awam|pentadbiran awam)\b/iu.test(question)) return "publicAdmin";
  if (/\b(business|finance|financial|accounting|economics|management|entrepreneurship|perniagaan|kewangan|perakaunan|ekonomi|pengurusan)\b/iu.test(question)) return "business";
  if (/\b(stem|science|technology|engineering|mathematics|statistics|data science|data analytics|computer science|artificial intelligence|machine learning|actuarial|sains|teknologi|kejuruteraan|matematik|statistik|sains data|analitik data|sains komputer|kecerdasan buatan|pembelajaran mesin)\b/iu.test(question)) return "stem";
  if (/\b(architecture|biotechnology|biology|chemistry|physics|environmental science|robotics|biomedical|agriculture|seni bina|bioteknologi|biologi|kimia|fizik|alam sekitar|robotik|bioperubatan|pertanian)\b/iu.test(question)) return "otherStem";
  return null;
}

export function isSpecificCourseInterest(question, interest = courseInterest(question)) {
  if (interest === "stem") {
    return /\b(science|sains|technology|teknologi|engineering|kejuruteraan|mathematics|matematik|statistics|statistik|data science|data analytics|computer science|artificial intelligence|machine learning|sains data|analitik data|sains komputer|kecerdasan buatan|pembelajaran mesin|actuarial|sains aktuari)\b/iu.test(question);
  }
  if (interest === "business") {
    return /\b(finance|financial|accounting|economics|management|entrepreneurship|kewangan|perakaunan|ekonomi|pengurusan)\b/iu.test(question);
  }
  return false;
}

function stemFieldStatus(question, malay) {
  if (/\b(artificial intelligence|machine learning|kecerdasan buatan|pembelajaran mesin)\b/iu.test(question)) {
    return { label: malay ? "kecerdasan buatan" : "artificial intelligence", relatedField: malay ? "sains komputer" : "computer science" };
  }
  if (/\b(data analytics|analitik data)\b/iu.test(question)) {
    return { label: malay ? "analitik data" : "data analytics", relatedField: malay ? "sains data dan sains komputer" : "data science and computer science" };
  }
  if (/\b(data science|sains data)\b/iu.test(question)) return { label: malay ? "sains data" : "data science", listed: true };
  if (/\b(computer science|sains komputer)\b/iu.test(question)) return { label: malay ? "sains komputer" : "computer science", listed: true };
  if (/\b(actuarial|sains aktuari)\b/iu.test(question)) return { label: malay ? "sains aktuari" : "actuarial science", listed: true };
  if (/\b(mathematics|matematik)\b/iu.test(question)) return { label: malay ? "matematik" : "mathematics", listed: true };
  if (/\b(technology|teknologi)\b/iu.test(question)) return { label: malay ? "teknologi" : "technology", listed: false };
  if (/\b(engineering|kejuruteraan)\b/iu.test(question)) return { label: malay ? "kejuruteraan" : "engineering", listed: false };
  if (/\b(science|sains)\b/iu.test(question)) return { label: malay ? "sains" : "science", listed: false };
  return { label: malay ? "statistik" : "statistics", listed: true };
}

function businessFieldStatus(question, malay) {
  if (/\b(finance|financial|kewangan)\b/iu.test(question)) return { label: malay ? "kewangan" : "finance", listed: true };
  if (/\b(accounting|perakaunan)\b/iu.test(question)) return { label: malay ? "perakaunan" : "accounting", listed: true };
  if (/\b(economics|ekonomi)\b/iu.test(question)) return { label: malay ? "ekonomi" : "economics", listed: true };
  return { label: malay ? "pengurusan atau keusahawanan" : "management or entrepreneurship", listed: false };
}

function relatedCourseAlternatives(field, malay) {
  if (!field.relatedField) return null;
  if (malay) {
    return `• Untuk lepasan SPM yang berminat dalam ${field.relatedField}, semak juga MARA YTP: ${MARA_YTP_URL} dan tajaan PETRONAS: ${PETRONAS_SPONSORSHIP_URL}. Sahkan sama ada ${field.label} diterima bagi pengambilan semasa.`;
  }
  return `• For SPM leavers interested in ${field.relatedField}, also check MARA YTP: ${MARA_YTP_URL} and PETRONAS Education Sponsorship: ${PETRONAS_SPONSORSHIP_URL}. Confirm whether ${field.label} is accepted for the current intake.`;
}

export function courseInterestFollowUp(interest, question, languageMalay) {
  const malay = typeof languageMalay === "boolean" ? languageMalay : isMalay(question);

  if (interest === "stem") {
    const field = stemFieldStatus(question, malay);
    if (malay) {
      return [
        field.listed
          ? `Untuk ${field.label}, bidang ini disenaraikan dalam maklumat BNM Kijang yang tersedia.`
          : field.relatedField
            ? `Untuk ${field.label}, ia merupakan minat yang berkaitan dengan ${field.relatedField}. BNM Kijang menyenaraikan ${field.relatedField}, tetapi tidak menamakan ${field.label} secara khusus.`
          : `Untuk ${field.label}, BNM Kijang tidak menyenaraikannya secara khusus dalam maklumat yang tersedia.`,
        "• Bidang STEM yang dinyatakan termasuk matematik, statistik, sains data, sains komputer dan sains aktuari.",
        relatedCourseAlternatives(field, true),
        `Anda boleh melayari ${BNM_SCHOLARSHIPS_URL} untuk menyemak senarai bidang yang diluluskan, syarat dan tarikh permohonan terkini.`,
        educationLevelQuestion(true)
      ].filter(Boolean).join("\n\n");
    }
    return [
      field.listed
        ? `For ${field.label}, this field is listed in the available BNM Kijang information.`
        : field.relatedField
          ? `For ${field.label}, it is related to ${field.relatedField}. BNM Kijang lists ${field.relatedField}, but does not name ${field.label} specifically.`
        : `For ${field.label}, the available information does not specifically list it under BNM Kijang.`,
      "• The listed STEM fields are mathematics, statistics, data science, computer science, and actuarial science.",
      relatedCourseAlternatives(field, false),
      `You can visit ${BNM_SCHOLARSHIPS_URL} to check the current approved-field list, requirements, and application dates.`,
      educationLevelQuestion(false)
    ].filter(Boolean).join("\n\n");
  }

  const field = businessFieldStatus(question, malay);
  if (malay) {
    return [
      field.listed
        ? `Untuk ${field.label}, bidang ini disenaraikan untuk BNM Kijang dalam maklumat yang tersedia.`
        : `Untuk ${field.label}, bidang ini tidak disenaraikan secara khusus untuk BNM Kijang dalam maklumat yang tersedia.`,
      `Anda boleh melayari ${BNM_SCHOLARSHIPS_URL} untuk menyemak syarat, bidang yang diluluskan dan tarikh permohonan terkini.`,
      educationLevelQuestion(true)
    ].join("\n\n");
  }
  return [
    field.listed
      ? `${field.label[0].toUpperCase()}${field.label.slice(1)} is listed for BNM Kijang in the available information.`
      : `${field.label[0].toUpperCase()}${field.label.slice(1)} is not specifically listed for BNM Kijang in the available information.`,
    `You can visit ${BNM_SCHOLARSHIPS_URL} to check the current requirements, approved fields, and application dates.`,
    educationLevelQuestion(false)
  ].join("\n\n");
}

export function studyLevelFromQuestion(question) {
  if (/\bspm\b/iu.test(question)) return "spm";
  if (/\bstpm\b/iu.test(question)) return "stpm";
  if (/\bdiploma\b/iu.test(question)) return "diploma";
  if (/\b(degree|undergraduate|ijazah)\b/iu.test(question)) return "degree";
  return null;
}

export function asksForEducationLevel(reply) {
  return /(?:tahap pendidikan semasa anda|apakah tahap (?:pendidikan|pengajian) anda sekarang|your current education level|what is your current study level)/iu.test(reply);
}

function additionalOptions(level, malay) {
  if (malay && level === "spm") return [
    `• BNM Kijang bagi bidang terpilih: ${BNM_SCHOLARSHIPS_URL}`,
    `• MARA YTP untuk lepasan SPM yang memenuhi syarat: ${MARA_YTP_URL}`,
    `• Tajaan PETRONAS untuk lepasan SPM: ${PETRONAS_SPONSORSHIP_URL}`
  ];
  if (malay && level === "diploma") return [
    `• BNM Kijang bagi bidang terpilih: ${BNM_SCHOLARSHIPS_URL}`,
    `• MARA TESP untuk pengajian diploma atau ijazah pertama yang diluluskan: ${MARA_TESP_URL}`
  ];
  if (malay && level === "degree") return [
    `• BNM Kijang bagi bidang terpilih: ${BNM_SCHOLARSHIPS_URL}`,
    `• MARA TESP: ${MARA_TESP_URL}`,
    `• JPA PIDN: ${JPA_SPONSORSHIP_URL}`,
    `• Yayasan Khazanah: ${YAYASAN_KHAZANAH_URL}`
  ];
  if (malay) return [
    `• BNM Kijang bagi bidang terpilih: ${BNM_SCHOLARSHIPS_URL}`,
    `• Pengumuman penajaan JPA: ${JPA_SPONSORSHIP_URL}`
  ];
  if (level === "spm") return [
    `• BNM Kijang for selected fields: ${BNM_SCHOLARSHIPS_URL}`,
    `• MARA YTP for eligible SPM leavers: ${MARA_YTP_URL}`,
    `• PETRONAS Education Sponsorship for SPM leavers: ${PETRONAS_SPONSORSHIP_URL}`
  ];
  if (level === "diploma") return [
    `• BNM Kijang for selected fields: ${BNM_SCHOLARSHIPS_URL}`,
    `• MARA TESP for approved diploma or first-degree study: ${MARA_TESP_URL}`
  ];
  if (level === "degree") return [
    `• BNM Kijang for selected fields: ${BNM_SCHOLARSHIPS_URL}`,
    `• MARA TESP: ${MARA_TESP_URL}`,
    `• JPA PIDN: ${JPA_SPONSORSHIP_URL}`,
    `• Yayasan Khazanah: ${YAYASAN_KHAZANAH_URL}`
  ];
  return [
    `• BNM Kijang for selected fields: ${BNM_SCHOLARSHIPS_URL}`,
    `• Current JPA sponsorship announcements: ${JPA_SPONSORSHIP_URL}`
  ];
}

export function educationLevelFollowUp(level, interest, malay) {
  if (malay && level === "spm") {
    return [
      "Langkah seterusnya untuk SPM 😊",
      "• Selepas menerima keputusan SPM, anda boleh mula menyemak dan membuat persediaan untuk permohonan biasiswa yang dibuka.",
      ...additionalOptions(level, true),
      "• Kelayakan dan tarikh permohonan boleh berubah, jadi sila sahkan dengan penyedia rasmi sebelum memohon."
    ].join("\n\n");
  }

  if (malay && level === "diploma") {
    return [
      "Langkah seterusnya untuk diploma 😊",
      "• Selepas menerima transkrip penuh dan tawaran kemasukan ijazah, anda boleh mempertimbangkan untuk memohon bagi pengambilan yang menerima pemohon diploma.",
      ...additionalOptions(level, true),
      "• Ini bukan jaminan kelayakan, kerana syarat dan tarikh permohonan boleh berubah."
    ].join("\n\n");
  }

  if (malay && level === "stpm") {
    return [
      "Langkah seterusnya untuk STPM 😊",
      "• Untuk pilihan yang dibincangkan, semak keputusan STPM anda apabila tersedia dan bandingkan dengan syarat pengambilan semasa.",
      ...additionalOptions(level, true),
      "• Kelayakan dan tarikh permohonan boleh berubah, jadi sila sahkan dengan penyedia rasmi sebelum memohon."
    ].join("\n\n");
  }

  if (malay) {
    return [
      "Langkah seterusnya untuk ijazah 😊",
      "• Anda boleh menggunakan keputusan atau transkrip ijazah semasa untuk menyemak kelayakan bagi pengambilan yang menerima pelajar ijazah semasa.",
      ...additionalOptions(level, true),
      "• Ini bukan jaminan kelayakan, kerana syarat dan tarikh permohonan boleh berubah."
    ].join("\n\n");
  }

  if (level === "spm") {
    return [
      "Next steps for SPM 😊",
      "• After receiving your SPM results, you can start checking and preparing for scholarship applications that are open.",
      ...additionalOptions(level, false),
      "• Eligibility and application dates can change, so verify with the official provider before applying."
    ].join("\n\n");
  }

  if (level === "stpm") {
    return [
      "Next steps for STPM 😊",
      "• For the option we discussed, check your STPM result when it is available and compare it with the current intake requirements.",
      ...additionalOptions(level, false),
      "• Eligibility and application dates can change, so verify with the official provider before applying."
    ].join("\n\n");
  }

  if (level === "diploma") {
    return [
      "Next steps for diploma 😊",
      "• After receiving your full transcript and a degree admission offer, you may consider applying to intakes that accept diploma applicants.",
      ...additionalOptions(level, false),
      "• This does not guarantee eligibility because requirements and application dates can change."
    ].join("\n\n");
  }

  return [
    "Next steps for degree 😊",
    "• You may use your current degree results or transcript to check eligibility for intakes that accept students who are already pursuing a degree.",
    ...additionalOptions(level, false),
    "• This does not guarantee eligibility because requirements and application dates can change."
  ].join("\n\n");
}

function courseInterestReply(interest, malay) {
  if (malay && interest === "otherStem") {
    return [
      "Saya belum mempunyai padanan biasiswa khusus yang disahkan untuk bidang ini dalam maklumat yang tersedia.",
      `Anda boleh melayari ${BNM_SCHOLARSHIPS_URL} untuk menyemak senarai bidang BNM Kijang yang diluluskan bagi pengambilan semasa.`,
      `Jangan anggap bidang ini diliputi sehingga ia disahkan dalam panduan permohonan semasa. ${educationLevelQuestion(true)}`
    ].join("\n\n");
  }
  if (malay && interest === "stem") {
    return [
      "Untuk minat STEM, padanan paling jelas dalam maklumat tersedia ialah BNM Kijang.",
      "• Bidang yang disenaraikan termasuk matematik, statistik, sains data, sains komputer dan sains aktuari.",
      `• Semak syarat akademik, umur dan bidang yang diluluskan di ${BNM_SCHOLARSHIPS_URL} kerana setiap pengambilan boleh berubah.`,
      "Anda berminat dalam bidang STEM yang mana?"
    ].join("\n\n");
  }
  if (malay && interest === "business") {
    return [
      "Untuk minat perniagaan, anda boleh meneroka BNM Kijang.",
      "• Bidang yang disenaraikan termasuk ekonomi, perakaunan dan kewangan.",
      `• Sila semak syarat akademik, umur dan bidang yang diluluskan di ${BNM_SCHOLARSHIPS_URL} sebelum memohon.`,
      "Anda lebih berminat dalam ekonomi, perakaunan atau kewangan?"
    ].join("\n\n");
  }
  if (malay) {
    return [
      "Saya belum mempunyai padanan biasiswa khusus untuk pentadbiran awam dalam maklumat yang disahkan.",
      "• Anda boleh semak pengumuman semasa JPA untuk program ijazah atau pascasiswazah yang berkaitan.",
      `• Anda boleh melayari ${JPA_SPONSORSHIP_URL} untuk pengumuman dan panduan permohonan JPA yang terkini. Jangan anggap bidang ini diliputi sehingga ia disahkan.`,
      educationLevelQuestion(true)
    ].join("\n\n");
  }
  if (interest === "otherStem") {
    return [
      "I do not have a confirmed scholarship match for this field in the available information.",
      `You can visit ${BNM_SCHOLARSHIPS_URL} to check the current BNM Kijang approved-field list.`,
      `Do not assume this field is covered until the current application guide confirms it. ${educationLevelQuestion(false)}`
    ].join("\n\n");
  }
  if (interest === "stem") {
    return [
      "For a STEM interest, the clearest match in the available information is BNM Kijang.",
      "• Its listed fields include mathematics, statistics, data science, computer science, and actuarial science.",
      `• Check ${BNM_SCHOLARSHIPS_URL} for current academic, age, and approved-field requirements, as each intake can change.`,
      "Which STEM field are you most interested in?"
    ].join("\n\n");
  }
  if (interest === "business") {
    return [
      "For a business interest, you can explore BNM Kijang.",
      "• Its listed fields include economics, accounting, and finance.",
      `• Check ${BNM_SCHOLARSHIPS_URL} for current academic, age, and approved-field requirements before applying.`,
      "Are you more interested in economics, accounting, or finance?"
    ].join("\n\n");
  }
  return [
    "I do not have a confirmed public-administration-specific scholarship match in the approved information.",
    "• You can check JPA’s current degree or postgraduate announcements for relevant programmes.",
    `• You can visit ${JPA_SPONSORSHIP_URL} for current JPA announcements and application guidance. Do not assume this field is covered until the current guide confirms it.`,
    educationLevelQuestion(false)
  ].join("\n\n");
}

function sourceOnlyReply(matches, knowledge, malay, question) {
  if (!matches.length) return fallback(malay);
  const heading = malay ? "Ini yang saya jumpa:" : "Here’s what I found:";
  const reminder = malay
    ? "Tarikh, syarat, kursus, liputan dan terma boleh berubah setiap tahun. Sila sahkan dengan penyedia rasmi."
    : "Dates, requirements, courses, coverage, and terms can change yearly. Verify with the official provider.";
  const provider = question.match(/\b(JPA|MARA|PETRONAS|PTPTN|BNM|Bank Negara Malaysia|Yayasan Khazanah)\b/iu)?.[0];
  const anchor = question.match(/\b(B40|Bumiputera|YTP|TESP)\b/iu)?.[0];
  const sectionName = provider || ANCHOR_TO_PROVIDER.get(anchor?.toLowerCase());
  const excerpts = matches.map(({ text, page }) => {
    const providerIndex = sectionName ? text.toLowerCase().indexOf(sectionName.toLowerCase()) : -1;
    const excerptStart = providerIndex >= 0 ? providerIndex : 0;
    const excerpt = text.slice(excerptStart);
    const sentences = excerpt.split(/(?<=[.!?])\s+/u);
    const anchorSentenceIndex = anchor ? sentences.findIndex((sentence) => sentence.toLowerCase().includes(anchor.toLowerCase())) : -1;
    const anchorExcerpt = anchorSentenceIndex >= 0
      ? sentences.slice(Math.max(0, anchorSentenceIndex - 1), anchorSentenceIndex + 1).join(" ")
      : excerpt;
    const conciseText = anchorExcerpt.length > 360 ? `${anchorExcerpt.slice(0, 357).trimEnd()}...` : anchorExcerpt;
    return `• ${conciseText}`;
  }).join("\n\n");
  return `${heading}\n\n${excerpts}\n\n${reminder}`;
}

function systemPrompt(malay) {
  return `You are MYScholarbot, a friendly Malaysian scholarship Q&A chatbot for students. Reply in ${malay ? "Bahasa Melayu" : "English"}. Use ONLY the supplied excerpts; never use outside knowledge or guess. Do not mention internal documents, sources, retrieval, citations, page numbers, or knowledge bases unless the student explicitly asks. If the excerpts do not confirm the answer, reply exactly: "${fallback(malay)}" Start with a warm, direct answer, then use no more than three short bullets. Keep the whole reply under 120 words and do not quote long passages. Use simple, encouraging language suitable for Malaysian students. Ask at most one relevant follow-up question. Never ask for or repeat IC numbers, bank details, passwords, or full home addresses. Always state that dates, requirements, courses, coverage, and sponsorship terms may change yearly and students must verify with the official provider before applying.`;
}

async function askOllama(question, matches, knowledge, settings, malay) {
  const evidence = matches.map(({ text, page }) => `[${knowledge.sourceName}, page ${page}]\n${text}`).join("\n\n");
  const response = await fetch(`${settings.ollamaBaseUrl}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: settings.ollamaModel,
      stream: false,
      options: { temperature: 0.1 },
      messages: [
        { role: "system", content: systemPrompt(malay) },
        { role: "user", content: `Question:\n${question}\n\nApproved source excerpts:\n${evidence}` }
      ]
    }),
    signal: AbortSignal.timeout(45_000)
  });
  if (!response.ok) throw new Error(`Ollama returned ${response.status}`);
  const data = await response.json();
  const answer = data.message?.content?.trim();
  return answer || fallback(malay);
}

export async function answerQuestion(question, knowledge, settings, options = {}) {
  const malay = isMalay(question, options.malay);
  if (hasPotentialSensitiveData(question)) return sensitiveDataWarning(malay);
  if (!isScholarshipTopic(question)) return outOfScopeReply(malay);
  const category = incomeCategory(question);
  if (category) return incomeCategoryReply(category, malay);
  const interest = courseInterest(question);
  if (interest && isSpecificCourseInterest(question, interest)) return courseInterestFollowUp(interest, question, malay);
  if (interest) return courseInterestReply(interest, malay);
  const level = studyLevelFromQuestion(question);
  if (level) return studyLevelReply(level, malay);
  const matches = searchKnowledge(knowledge, question, settings.maxSourceExcerpts);
  if (!matches.length) return fallback(malay);

  if (!settings.ollamaModel) return sourceOnlyReply(matches, knowledge, malay, question);

  try {
    const answer = await askOllama(question, matches, knowledge, settings, malay);
    return answer;
  } catch {
    return sourceOnlyReply(matches, knowledge, malay, question);
  }
}

