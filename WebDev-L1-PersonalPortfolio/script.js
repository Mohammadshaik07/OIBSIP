/* ==========================================================================
   Personal Portfolio — Interactive Enhancements
   ========================================================================== */

(() => {
  const root = document.documentElement;
  const themeToggle = document.getElementById("theme-toggle");
  const themeIcon = document.getElementById("theme-icon");
  const themeLabel = document.getElementById("theme-label");

  // 1. Dark / Light Theme Persistence
  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (theme === "light") {
      themeIcon.textContent = "☾";
      themeLabel.textContent = "Dark";
    } else {
      themeIcon.textContent = "☀";
      themeLabel.textContent = "Light";
    }
  }

  const savedTheme = localStorage.getItem("portfolio-theme") || "dark";
  applyTheme(savedTheme);

  themeToggle.addEventListener("click", () => {
    const next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
    applyTheme(next);
    localStorage.setItem("portfolio-theme", next);
  });

  // 2. Subtle Rotating Role Title
  const roles = [
    "Full-Stack React & Node Developer",
    "Web Developer & UI Designer",
    "Oasis Infobyte Intern (Levels 1–3)",
  ];
  const typedRoleEl = document.getElementById("typed-role");
  let roleIndex = 0;

  setInterval(() => {
    roleIndex = (roleIndex + 1) % roles.length;
    typedRoleEl.textContent = roles[roleIndex];
  }, 3200);

  // 3. Skill Category Filter
  const skillButtons = document.querySelectorAll("[data-skill-filter]");
  const skillCards = document.querySelectorAll("#skills-grid .skill-card");

  skillButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      skillButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const filter = btn.dataset.skillFilter;

      skillCards.forEach((card) => {
        const match = filter === "all" || card.dataset.category === filter;
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  // 4. Project Stack Filter
  const projectButtons = document.querySelectorAll("[data-project-filter]");
  const projectCards = document.querySelectorAll(".project-card");

  projectButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      projectButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const filter = btn.dataset.projectFilter;

      projectCards.forEach((card) => {
        const stack = card.dataset.stack || "";
        const match = filter === "all" || stack.includes(filter);
        card.classList.toggle("is-hidden", !match);
      });
    });
  });

  // 5. Project Details Modal
  const modal = document.getElementById("project-modal");
  const modalTitle = document.getElementById("modal-title");
  const modalStack = document.getElementById("modal-stack");
  const modalSummary = document.getElementById("modal-summary");
  const modalHighlights = document.getElementById("modal-highlights");
  const modalRepoLink = document.getElementById("modal-repo-link");
  const modalClose = document.getElementById("modal-close");

  document.querySelectorAll(".project-detail-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      modalTitle.textContent = btn.dataset.title;
      modalStack.textContent = btn.dataset.stack;
      modalSummary.textContent = btn.dataset.summary;
      modalRepoLink.href = btn.dataset.repo;

      modalHighlights.innerHTML = "";
      (btn.dataset.highlights || "").split("|").forEach((item) => {
        const li = document.createElement("li");
        li.textContent = item;
        modalHighlights.appendChild(li);
      });

      modal.hidden = false;
      modalClose.focus();
    });
  });

  function closeModal() {
    modal.hidden = true;
  }

  modalClose.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.hidden) closeModal();
  });

  // 6. One-Click Email Copy
  const copyBtn = document.getElementById("copy-email-btn");
  const emailText = document.getElementById("email-text").textContent.trim();

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(emailText);
      copyBtn.textContent = "Copied!";
    } catch {
      copyBtn.textContent = "Ready";
    }
    setTimeout(() => {
      copyBtn.textContent = "Copy";
    }, 1800);
  });

  // 7. Interactive Contact Inquiry Form
  const contactForm = document.getElementById("contact-form");
  const formFeedback = document.getElementById("form-feedback");

  contactForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = document.getElementById("sender-name").value.trim();
    const email = document.getElementById("sender-email").value.trim();
    const msg = document.getElementById("sender-msg").value.trim();

    if (!name || !email.includes("@") || !msg) {
      formFeedback.textContent = "Please fill in your name, a valid email, and a message.";
      formFeedback.classList.add("is-error");
      return;
    }

    formFeedback.classList.remove("is-error");
    formFeedback.textContent = `Thanks, ${name}! Your message has been prepared for Shaik Mohammad.`;
    contactForm.reset();
  });

  // 8. Scroll-Spy Active Navigation Highlight
  const navAnchors = document.querySelectorAll(".nav-links a[href^='#']");
  const sections = Array.from(navAnchors)
    .map((a) => document.querySelector(a.getAttribute("href")))
    .filter(Boolean);

  const scrollBar = document.getElementById("scroll-progress");
  const backToTopBtn = document.getElementById("back-to-top");

  function updateActiveNav() {
    const scrollPos = window.scrollY + 120;
    let currentId = sections[0] ? sections[0].id : "";
    sections.forEach((sec) => {
      if (sec.offsetTop <= scrollPos) currentId = sec.id;
    });
    navAnchors.forEach((a) => {
      a.classList.toggle("active-link", a.getAttribute("href") === `#${currentId}`);
    });

    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollBar && docHeight > 0) {
      scrollBar.style.width = `${Math.min(100, (window.scrollY / docHeight) * 100)}%`;
    }
    if (backToTopBtn) {
      backToTopBtn.hidden = window.scrollY < 420;
    }
  }

  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  window.addEventListener("scroll", updateActiveNav, { passive: true });
  updateActiveNav();

  // 9. Sync live Level 3 Pie Pulse Pizza port when served locally
  const portfolioL3Live = document.getElementById("portfolio-l3-live");
  if (portfolioL3Live) {
    fetch("../WebDev-L3-PizzaDeliveryApp/data/server-port.json", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((info) => {
        if (!info || !info.url) return;
        portfolioL3Live.href = info.url;
        portfolioL3Live.textContent = "Live App →";
      })
      .catch(() => {});
  }
})();
