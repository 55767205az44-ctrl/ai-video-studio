const agents = [
  { name: "كاتب السيناريو", role: "الفكرة والحوار وسرد المشاهد", icon: "✎" },
  { name: "المخرج الإبداعي", role: "الأسلوب والزوايا والإيقاع", icon: "◫" },
  { name: "مصور المشاهد", role: "اللقطات والمرئيات المتماسكة", icon: "⌾" },
  { name: "المهندس الصوتي", role: "تعليق صوتي وموسيقى وأثر", icon: "◉" },
  { name: "المونتير", role: "الانتقالات والسرعة والعناوين", icon: "▦" },
  { name: "مدقق الجودة", role: "التناسق والجودة ومقاس المنصة", icon: "✓" }
];

let selectedStyle = "سينمائي";
let activeProject = null;

const agentSteps = document.getElementById("agentSteps");
const agentsGrid = document.getElementById("agentsGrid");
const projectGrid = document.getElementById("projectGrid");
const generationModal = document.getElementById("generationModal");
const progressBar = document.getElementById("progressBar");
const progressPercent = document.getElementById("progressPercent");
const toast = document.getElementById("toast");

function renderAgents() {
  agentsGrid.innerHTML = agents.map(agent => `
    <article class="agent-card">
      <div class="agent-icon">${agent.icon}</div>
      <h3>${agent.name}</h3>
      <p>${agent.role}</p>
      <div class="agent-state">جاهز للعمل</div>
    </article>
  `).join("");
}

function getProjects() {
  try {
    return JSON.parse(localStorage.getItem("nova-projects") || "[]");
  } catch {
    return [];
  }
}

function saveProject(project) {
  const projects = getProjects();
  projects.unshift(project);
  localStorage.setItem("nova-projects", JSON.stringify(projects.slice(0, 12)));
}

function renderProjects() {
  const projects = getProjects();
  if (!projects.length) {
    projectGrid.innerHTML = `
      <div class="empty-projects">
        <strong>لا توجد مشاريع بعد</strong>
        ابدأ بفكرة جديدة ودع فريق الوكلاء يصنعها لك.
      </div>
    `;
    return;
  }

  projectGrid.innerHTML = projects.map((project, index) => `
    <article class="project-card">
      <div class="project-thumb variant-${index % 3}">
        <span class="agent-state">جاهز للمراجعة</span>
      </div>
      <div class="project-info">
        <h3>${escapeHTML(project.title)}</h3>
        <p>${escapeHTML(project.style)} • ${project.format} • ${project.duration} ثانية</p>
      </div>
    </article>
  `).join("");
}

function escapeHTML(value) {
  const div = document.createElement("div");
  div.textContent = value;
  return div.innerHTML;
}

function switchView(viewName) {
  document.querySelectorAll(".view").forEach(view => view.classList.remove("active"));
  document.querySelectorAll("[data-view]").forEach(button => button.classList.remove("active"));
  document.getElementById(`${viewName}View`).classList.add("active");
  document.querySelectorAll(`[data-view="${viewName}"]`).forEach(button => button.classList.add("active"));

  const titles = { create: "إنشاء فيديو جديد", projects: "مشاريعي", agents: "الوكلاء المتخصصون" };
  document.getElementById("pageTitle").textContent = titles[viewName];
  if (viewName === "projects") renderProjects();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

document.querySelectorAll("[data-view]").forEach(button => {
  button.addEventListener("click", () => switchView(button.dataset.view));
});

document.querySelectorAll("[data-go-create]").forEach(button => {
  button.addEventListener("click", () => switchView("create"));
});

document.querySelectorAll("[data-prompt]").forEach(button => {
  button.addEventListener("click", () => {
    document.getElementById("ideaInput").value = button.dataset.prompt;
  });
});

document.querySelectorAll("#styleOptions .option").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll("#styleOptions .option").forEach(option => option.classList.remove("active"));
    button.classList.add("active");
    selectedStyle = button.dataset.style;
  });
});

function createTitle(idea) {
  const words = idea.trim().replace(/[.!?،؛]/g, "").split(/\s+/).filter(Boolean);
  if (!words.length) return "مشروع جديد";
  return words.slice(0, 7).join(" ");
}

function openGeneration(project) {
  activeProject = project;
  document.getElementById("previewTitle").textContent = project.title;
  document.getElementById("previewMeta").textContent = `فيديو ${project.style} • ${project.duration} ثانية`;
  document.getElementById("generationTitle").textContent = "جارٍ إنشاء الفيديو";
  document.getElementById("generationEyebrow").textContent = "قيد التنفيذ";
  document.getElementById("progressPercent").textContent = "0%";
  progressBar.style.width = "0%";
  document.getElementById("viewProjectButton").classList.add("hidden");
  const downloadButton = document.getElementById("downloadVideoButton");
  downloadButton.classList.add("hidden");
  downloadButton.removeAttribute("href");
  const videoPlayer = document.getElementById("videoPlayer");
  videoPlayer.pause();
  videoPlayer.removeAttribute("src");
  videoPlayer.load();
  videoPlayer.classList.add("hidden");
  document.querySelector(".preview-content").classList.remove("hidden");
  const githubGenerationButton = document.getElementById("githubGenerationButton");
  githubGenerationButton.classList.add("hidden");
  const professionalIssueTitle = `إنشاء فيديو احترافي: ${project.title}`;
  const professionalIssueBody = [
    "يرجى إنشاء الفيديو بالوكلاء المتاحة في GitHub Actions.",
    "",
    `الفكرة: ${project.idea}`,
    `النمط: ${project.style}`,
    `المقاس: ${project.format}`,
    `المدة: ${project.duration} ثانية`,
    "",
    "الأداة المطلوبة: صور سينمائية، تعليق صوتي، ترجمة عربية، موسيقى، ومونتاج نهائي."
  ].join("\n");
  githubGenerationButton.href =
    `https://github.com/55767205az44-ctrl/ai-video-studio/issues/new?title=${encodeURIComponent(professionalIssueTitle)}&body=${encodeURIComponent(professionalIssueBody)}&labels=nova-video`;

  agentSteps.innerHTML = agents.map((agent, index) => `
    <div class="agent-step" data-index="${index}">
      <div class="agent-step-icon">${agent.icon}</div>
      <div><strong>${agent.name}</strong><small>${index === 0 ? "يحلل الفكرة ويجهز السيناريو" : "بانتظار المهمة السابقة"}</small></div>
      <span class="agent-step-status">قيد الانتظار</span>
    </div>
  `).join("");

  generationModal.classList.add("open");
  generationModal.setAttribute("aria-hidden", "false");

  generateLocalVideo(project).then(result => {
    agentSteps.querySelectorAll(".agent-step").forEach(step => {
      step.classList.remove("running");
      step.classList.add("done");
      step.querySelector(".agent-step-status").textContent = "تم";
    });
    progressBar.style.width = "100%";
    progressPercent.textContent = "100%";
    document.getElementById("generationTitle").textContent = "الفيديو جاهز للتنزيل";
    document.getElementById("generationEyebrow").textContent = "اكتمل الإنتاج";
    const videoPlayer = document.getElementById("videoPlayer");
    videoPlayer.src = result.url;
    videoPlayer.classList.remove("hidden");
    document.querySelector(".preview-content").classList.add("hidden");
    downloadButton.href = result.url;
    downloadButton.download = `nova-${Date.now()}.webm`;
    downloadButton.classList.remove("hidden");
    githubGenerationButton.classList.remove("hidden");
    document.getElementById("viewProjectButton").classList.remove("hidden");
    project.videoUrl = result.url;
    saveProject(project);
  }).catch(error => {
    console.error(error);
    document.getElementById("generationTitle").textContent = "تعذر إنشاء الفيديو";
    document.getElementById("generationEyebrow").textContent = "خطأ في المتصفح";
    showToast("المتصفح لا يدعم التسجيل المباشر للفيديو");
  });
}

function wrapText(context, text, x, y, maxWidth, lineHeight, maxLines = 3) {
  const words = text.split(/\s+/);
  let line = "";
  const lines = [];

  for (const word of words) {
    const testLine = line ? `${line} ${word}` : word;
    if (context.measureText(testLine).width > maxWidth && line) {
      lines.push(line);
      line = word;
    } else {
      line = testLine;
    }
  }
  if (line) lines.push(line);

  lines.slice(0, maxLines).forEach((item, index) => {
    context.fillText(item, x, y + index * lineHeight);
  });
}

async function generateLocalVideo(project) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("MediaRecorder or canvas captureStream is unavailable");
  }

  const isLandscape = project.format === "16:9";
  const width = isLandscape ? 1280 : 720;
  const height = isLandscape ? 720 : 1280;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const durationSeconds = Math.min(Math.max(Number(project.duration) || 30, 15), 60);
  const scenes = ["البداية", "الفكرة", "الصورة", "الحركة", "الصوت", "الخاتمة"];
  const palette = project.style === "ملهم"
    ? ["#dcecae", "#9ebf83", "#6c8061", "#efe8d5"]
    : project.style === "واقعي"
      ? ["#b9cbb9", "#879d91", "#4f6258", "#d8cdbc"]
      : ["#c8d2a5", "#7c916a", "#2f3b33", "#e8e1c9"];

  const stream = canvas.captureStream(24);
  let audioContext;
  let audioTrack;
  try {
    audioContext = new AudioContext();
    const destination = audioContext.createMediaStreamDestination();
    const gain = audioContext.createGain();
    gain.gain.value = 0.035;
    gain.connect(destination);

    [110, 164.81].forEach((frequency, index) => {
      const oscillator = audioContext.createOscillator();
      const oscillatorGain = audioContext.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      oscillatorGain.gain.value = index === 0 ? 0.7 : 0.45;
      oscillator.connect(oscillatorGain);
      oscillatorGain.connect(gain);
      oscillator.start();
    });

    destination.stream.getAudioTracks().forEach(track => stream.addTrack(track));
    audioTrack = destination.stream.getAudioTracks()[0];
  } catch (error) {
    console.warn("Audio track unavailable", error);
  }

  const chunks = [];
  const mimeTypes = ["video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"];
  const mimeType = mimeTypes.find(type => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 3500000 } : undefined);
  recorder.ondataavailable = event => {
    if (event.data.size) chunks.push(event.data);
  };

  const completed = new Promise((resolve, reject) => {
    recorder.onstop = resolve;
    recorder.onerror = event => reject(event.error || new Error("Recording failed"));
  });
  recorder.start(1000);

  const startedAt = performance.now();
  const totalMs = durationSeconds * 1000;

  await new Promise(resolve => {
    function draw(now) {
      const elapsed = now - startedAt;
      const clamped = Math.min(elapsed, totalMs);
      const overallProgress = clamped / totalMs;
      const sceneIndex = Math.min(Math.floor(overallProgress * 6), 5);
      const sceneProgress = (overallProgress * 6) - sceneIndex;

      context.fillStyle = palette[sceneIndex % palette.length];
      context.fillRect(0, 0, width, height);

      context.globalAlpha = 0.16;
      context.fillStyle = "#ffffff";
      context.beginPath();
      context.arc(width * (0.78 - sceneProgress * 0.12), height * 0.28, Math.min(width, height) * 0.24, 0, Math.PI * 2);
      context.fill();
      context.globalAlpha = 1;

      context.fillStyle = "rgba(20, 28, 23, 0.92)";
      context.fillRect(0, height * 0.64, width, height * 0.36);

      context.textAlign = "center";
      context.fillStyle = "#d9edaf";
      context.font = `800 ${isLandscape ? 25 : 34}px Arial, sans-serif`;
      context.fillText(`NOVA • ${scenes[sceneIndex]}`, width / 2, height * 0.72);

      context.fillStyle = "#ffffff";
      context.font = `800 ${isLandscape ? 48 : 62}px Arial, sans-serif`;
      wrapText(context, project.title, width / 2, height * 0.79, width * 0.78, isLandscape ? 58 : 76, 3);

      context.font = `700 ${isLandscape ? 20 : 28}px Arial, sans-serif`;
      context.fillStyle = "rgba(255,255,255,0.82)";
      context.fillText(`${project.style} • ${project.format} • ${project.duration} ثانية`, width / 2, height * 0.91);

      const stageProgress = Math.round(overallProgress * 100);
      progressBar.style.width = `${stageProgress}%`;
      progressPercent.textContent = `${stageProgress}%`;

      if (stageProgress > 0) {
        const stepIndex = Math.min(Math.floor(overallProgress * agents.length), agents.length - 1);
        agentSteps.querySelectorAll(".agent-step").forEach((step, index) => {
          step.classList.toggle("done", index < stepIndex);
          step.classList.toggle("running", index === stepIndex);
          step.querySelector(".agent-step-status").textContent =
            index < stepIndex ? "تم" : index === stepIndex ? "يعمل" : "قيد الانتظار";
        });
      }

      if (clamped < totalMs) {
        requestAnimationFrame(draw);
      } else {
        resolve();
      }
    }
    requestAnimationFrame(draw);
  });

  recorder.stop();
  await completed;
  stream.getTracks().forEach(track => track.stop());
  if (audioContext && typeof audioContext.close === "function") {
    await audioContext.close();
  }

  const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
  return { url: URL.createObjectURL(blob), blob };
}

document.getElementById("creatorForm").addEventListener("submit", event => {
  event.preventDefault();
  const ideaInput = document.getElementById("ideaInput");
  const idea = ideaInput.value.trim();

  if (!idea) {
    ideaInput.focus();
    showToast("اكتب فكرة الفيديو أولًا");
    return;
  }

  const project = {
    title: createTitle(idea),
    idea,
    style: selectedStyle,
    format: document.getElementById("formatSelect").value,
    duration: document.getElementById("durationSelect").value,
    createdAt: new Date().toISOString()
  };

  openGeneration(project);
});

document.getElementById("closeModal").addEventListener("click", closeGeneration);

generationModal.addEventListener("click", event => {
  if (event.target === generationModal) closeGeneration();
});

document.getElementById("viewProjectButton").addEventListener("click", () => {
  closeGeneration();
  switchView("projects");
});

document.getElementById("historyButton").addEventListener("click", () => switchView("projects"));

function closeGeneration() {
  generationModal.classList.remove("open");
  generationModal.setAttribute("aria-hidden", "true");
}

function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 2200);
}

let deferredInstallPrompt = null;
const installButton = document.getElementById("installButton");

window.addEventListener("beforeinstallprompt", event => {
  event.preventDefault();
  deferredInstallPrompt = event;
  installButton.classList.remove("hidden");
});

installButton.addEventListener("click", async () => {
  if (!deferredInstallPrompt) {
    showToast("من متصفح الهاتف اختر قائمة Chrome ثم إضافة إلى الشاشة الرئيسية");
    return;
  }
  deferredInstallPrompt.prompt();
  await deferredInstallPrompt.userChoice;
  deferredInstallPrompt = null;
  installButton.classList.add("hidden");
});

window.addEventListener("appinstalled", () => {
  installButton.classList.add("hidden");
  showToast("تم تثبيت NOVA على هاتفك");
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(console.error);
  });
}

const supportPanel = document.getElementById("supportPanel");
const chatMessages = document.getElementById("chatMessages");
const chatInput = document.getElementById("chatInput");
const supportFab = document.getElementById("supportFab");

function getChatMessages() {
  try {
    return JSON.parse(localStorage.getItem("nova-chat") || "[]");
  } catch {
    return [];
  }
}

function saveChatMessages(messages) {
  localStorage.setItem("nova-chat", JSON.stringify(messages.slice(-30)));
}

function renderChat() {
  const messages = getChatMessages();
  if (!messages.length) {
    chatMessages.innerHTML = `<div class="chat-message system">مرحبًا! اكتب ملاحظتك أو طلَب التعديل وسنجهز رسالة GitHub.</div>`;
    return;
  }

  chatMessages.innerHTML = messages.map(message => `
    <div class="chat-message ${message.role === "user" ? "user" : "system"}">
      ${escapeHTML(message.text)}
    </div>
  `).join("");
  chatMessages.scrollTop = chatMessages.scrollHeight;
}

function openSupport() {
  supportPanel.classList.add("open");
  supportPanel.setAttribute("aria-hidden", "false");
  renderChat();
  window.setTimeout(() => chatInput.focus(), 100);
}

function closeSupport() {
  supportPanel.classList.remove("open");
  supportPanel.setAttribute("aria-hidden", "true");
}

supportFab.addEventListener("click", openSupport);
document.getElementById("closeSupport").addEventListener("click", closeSupport);

document.getElementById("chatForm").addEventListener("submit", event => {
  event.preventDefault();
  const text = chatInput.value.trim();
  if (!text) return;

  const messages = getChatMessages();
  messages.push({ role: "user", text, createdAt: new Date().toISOString() });
  saveChatMessages(messages);
  chatInput.value = "";
  renderChat();

  const title = `رسالة من تطبيق NOVA: ${text.slice(0, 80)}`;
  const body = [
    "مرسل من تطبيق NOVA على الهاتف",
    "",
    text,
    "",
    "---",
    `التاريخ: ${new Date().toLocaleString("ar-SA")}`
  ].join("\n");
  const issueUrl = `https://github.com/55767205az44-ctrl/ai-video-studio/issues/new?title=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`;

  const systemMessage = {
    role: "system",
    text: "تم تجهيز الرسالة. اضغط إرسال GitHub لإكمالها.",
    createdAt: new Date().toISOString()
  };
  messages.push(systemMessage);
  saveChatMessages(messages);
  renderChat();
  window.open(issueUrl, "_blank", "noopener,noreferrer");
});

renderAgents();
renderProjects();
