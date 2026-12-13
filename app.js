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

  agentSteps.innerHTML = agents.map((agent, index) => `
    <div class="agent-step" data-index="${index}">
      <div class="agent-step-icon">${agent.icon}</div>
      <div><strong>${agent.name}</strong><small>${index === 0 ? "يحلل الفكرة ويجهز السيناريو" : "بانتظار المهمة السابقة"}</small></div>
      <span class="agent-step-status">قيد الانتظار</span>
    </div>
  `).join("");

  generationModal.classList.add("open");
  generationModal.setAttribute("aria-hidden", "false");

  let progress = 0;
  let activeIndex = 0;
  const timer = setInterval(() => {
    progress = Math.min(progress + 5, 100);
    progressBar.style.width = `${progress}%`;
    progressPercent.textContent = `${progress}%`;

    const nextIndex = Math.min(Math.floor(progress / (100 / agents.length)), agents.length - 1);
    if (nextIndex !== activeIndex) {
      const previous = agentSteps.querySelector(`[data-index="${activeIndex}"]`);
      if (previous) {
        previous.classList.remove("running");
        previous.classList.add("done");
        previous.querySelector(".agent-step-status").textContent = "تم";
      }
      activeIndex = nextIndex;
    }

    const activeStep = agentSteps.querySelector(`[data-index="${activeIndex}"]`);
    if (activeStep) {
      activeStep.classList.add("running");
      activeStep.querySelector(".agent-step-status").textContent = "يعمل";
      const small = activeStep.querySelector("small");
      small.textContent = ["يحلل الفكرة ويجهز السيناريو", "يصمم المشاهد والإيقاع", "ينشئ لقطات متناسقة", "ينتج التعليق والموسيقى", "يركب المشهد النهائي", "يفحص الجودة والمقاس"][activeIndex];
    }

    if (progress >= 100) {
      clearInterval(timer);
      agentSteps.querySelectorAll(".agent-step").forEach(step => {
        step.classList.remove("running");
        step.classList.add("done");
        step.querySelector(".agent-step-status").textContent = "تم";
      });
      document.getElementById("generationTitle").textContent = "الفيديو جاهز للمراجعة";
      document.getElementById("generationEyebrow").textContent = "اكتمل الإنتاج";
      document.getElementById("viewProjectButton").classList.remove("hidden");
      saveProject(project);
    }
  }, 220);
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

renderAgents();
renderProjects();
