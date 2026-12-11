/* ==========================================================================
   Level 2 Task 2 · Tribute Page — Interactive Pillars, Timeline, Quotes & Wall
   ========================================================================== */

(() => {
  const PILLARS = {
    space: {
      badge: "ISRO · 1969–1982",
      title: "India's First Indigenous Satellite Launch Vehicle (SLV-3)",
      desc: "Handpicked by Dr. Vikram Sarabhai, Dr. Kalam led a multidisciplinary team at VSSC to build solid-propellant rocket stages and composite materials from scratch. On 18 July 1980, SLV-3 placed the 35 kg Rohini RS-1 satellite into orbit, making India the seventh nation with orbital launch capability.",
      points: [
        "Developed indigenous fibreglass-reinforced rocket motor casings",
        "Overcame the 1979 maiden test failure within 11 months with team accountability",
        "Pioneered satellite launch readiness at Sriharikota (SHAR)",
      ],
    },
    defence: {
      badge: "DRDO · 1983–1998",
      title: "Integrated Guided Missile Programme & Strategic Deterrence",
      desc: "As Director of DRDO's missile programme, Dr. Kalam united public labs, armed forces, and university researchers to design Prithvi, Agni, Akash, Trishul, and Nag—reducing foreign dependency and earning the title 'Missile Man of India.'",
      points: [
        "First successful Prithvi test (1988) and Agni technology demonstrator (1989)",
        "Built academic-industry consortiums across Indian universities",
        "Co-led the Pokhran-II scientific tests as Chief Scientific Adviser (1998)",
      ],
    },
    health: {
      badge: "Innovation · 1994–2007",
      title: "Affordable Healthcare & Rural PURA Connectivity",
      desc: "Dr. Kalam believed advanced science must serve everyday citizens. Collaborating with cardiologist Dr. B. Soma Raju, he created an ultra-affordable indigenous coronary stent and later championed PURA (Providing Urban Amenities to Rural Areas).",
      points: [
        "Kalam-Raju Stent lowered cardiac stent costs dramatically for patients",
        "Kalam-Raju Tablet supported frontline rural healthcare diagnostics",
        "PURA linked physical, electronic, and knowledge connectivity for villages",
      ],
    },
    youth: {
      badge: "Education · 2002–2015",
      title: "People's President, Author & Lifelong Teacher",
      desc: "Throughout his presidency and post-presidency years, Dr. Kalam met hundreds of thousands of students, reminding them that small aims are a crime and encouraging scientific curiosity through bestsellers like Wings of Fire and Ignited Minds.",
      points: [
        "Authored Wings of Fire, India 2020, Ignited Minds, and Target 3 Billion",
        "Delivered his final lecture 'Creating a Livable Planet Earth' at IIM Shillong",
        "15 October honoured as World Students' Day in tribute to his mentorship",
      ],
    },
  };

  const QUOTES = [
    {
      text: "“Dream is not that which you see while sleeping; it is something that does not let you sleep.”",
      source: "— Dr. A. P. J. Abdul Kalam",
    },
    {
      text: "“Excellence is a continuous process and not an accident.”",
      source: "— Dr. A. P. J. Abdul Kalam",
    },
    {
      text: "“If you want to shine like a sun, first burn like a sun.”",
      source: "— Dr. A. P. J. Abdul Kalam",
    },
    {
      text: "“Failure will never overtake me if my determination to succeed is strong enough.”",
      source: "— Dr. A. P. J. Abdul Kalam",
    },
    {
      text: "“You have to dream before your dreams can come true.”",
      source: "— Dr. A. P. J. Abdul Kalam, Wings of Fire",
    },
    {
      text: "“Teaching is a very noble profession that shapes the character, caliber, and future of an individual.”",
      source: "— Dr. A. P. J. Abdul Kalam",
    },
  ];

  // 1. Mission Pillar Tabs
  const pillarTabs = document.querySelectorAll("[data-pillar]");
  const pillarBadge = document.getElementById("pillar-badge");
  const pillarTitle = document.getElementById("pillar-title");
  const pillarDesc = document.getElementById("pillar-desc");
  const pillarPoints = document.getElementById("pillar-points");

  pillarTabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      pillarTabs.forEach((t) => t.classList.remove("is-active"));
      tab.classList.add("is-active");
      const data = PILLARS[tab.dataset.pillar];
      if (!data) return;
      pillarBadge.textContent = data.badge;
      pillarTitle.textContent = data.title;
      pillarDesc.textContent = data.desc;
      pillarPoints.innerHTML = "";
      data.points.forEach((pt) => {
        const li = document.createElement("li");
        li.textContent = pt;
        pillarPoints.appendChild(li);
      });
    });
  });

  // 2. Timeline Era Filter
  const eraButtons = document.querySelectorAll("[data-era].era-btn");
  const milestoneCards = document.querySelectorAll(".milestone-card");

  eraButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      eraButtons.forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      const selectedEra = btn.dataset.era;

      milestoneCards.forEach((card) => {
        const matches = selectedEra === "all" || card.dataset.era === selectedEra;
        card.classList.toggle("is-hidden", !matches);
      });
    });
  });

  // 3. Interactive Quote Carousel + Copy
  const quoteText = document.getElementById("quote-text");
  const quoteSource = document.getElementById("quote-source");
  const prevQuoteBtn = document.getElementById("prev-quote-btn");
  const nextQuoteBtn = document.getElementById("next-quote-btn");
  const copyQuoteBtn = document.getElementById("copy-quote-btn");
  const quoteDots = document.getElementById("quote-dots");
  let quoteIndex = 0;

  function renderQuote(index) {
    quoteIndex = (index + QUOTES.length) % QUOTES.length;
    quoteText.textContent = QUOTES[quoteIndex].text;
    quoteSource.textContent = QUOTES[quoteIndex].source;
    if (quoteDots) {
      Array.from(quoteDots.children).forEach((dot, idx) => {
        dot.classList.toggle("is-active", idx === quoteIndex);
      });
    }
  }

  if (quoteDots) {
    QUOTES.forEach((_, idx) => {
      const dot = document.createElement("button");
      dot.type = "button";
      dot.className = idx === 0 ? "quote-dot is-active" : "quote-dot";
      dot.setAttribute("aria-label", `Show quote ${idx + 1}`);
      dot.addEventListener("click", () => renderQuote(idx));
      quoteDots.appendChild(dot);
    });
  }

  if (prevQuoteBtn) prevQuoteBtn.addEventListener("click", () => renderQuote(quoteIndex - 1));
  if (nextQuoteBtn) nextQuoteBtn.addEventListener("click", () => renderQuote(quoteIndex + 1));

  if (copyQuoteBtn) {
    copyQuoteBtn.addEventListener("click", async () => {
      const text = `${QUOTES[quoteIndex].text} ${QUOTES[quoteIndex].source}`;
      try {
        await navigator.clipboard.writeText(text);
        copyQuoteBtn.textContent = "Copied!";
      } catch {
        copyQuoteBtn.textContent = "Ready";
      }
      setTimeout(() => {
        copyQuoteBtn.textContent = "Copy Quote";
      }, 1400);
    });
  }

  // 4. Community Tribute Wall (localStorage)
  const TRIBUTE_KEY = "oibsip_l2_kalam_tributes_v1";
  const DEFAULT_TRIBUTES = [
    {
      author: "Shaik Mohammad",
      note: "Reading Wings of Fire taught me that humble beginnings never limit how high you can aim with discipline.",
    },
    {
      author: "Ananya R.",
      note: "Dr. Kalam's humility as both an aerospace pioneer and the People's President remains timeless.",
    },
  ];

  function loadTributes() {
    try {
      const raw = localStorage.getItem(TRIBUTE_KEY);
      const parsed = raw ? JSON.parse(raw) : null;
      return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_TRIBUTES;
    } catch {
      return DEFAULT_TRIBUTES;
    }
  }

  let tributes = loadTributes();
  const tributeForm = document.getElementById("tribute-form");
  const tributeList = document.getElementById("tribute-list");
  const tributeFeedback = document.getElementById("tribute-feedback");

  function renderTributes() {
    if (!tributeList) return;
    tributeList.innerHTML = "";
    tributes.forEach((item) => {
      const li = document.createElement("li");
      li.className = "tribute-note-card";
      const p = document.createElement("p");
      p.textContent = item.note;
      const span = document.createElement("span");
      span.textContent = `— ${item.author}`;
      li.append(p, span);
      tributeList.appendChild(li);
    });
  }

  if (tributeForm) {
    tributeForm.addEventListener("submit", (e) => {
      e.preventDefault();
      const author = document.getElementById("tribute-author").value.trim();
      const note = document.getElementById("tribute-note").value.trim();

      if (!author || !note) {
        tributeFeedback.classList.add("is-error");
        tributeFeedback.textContent = "Please enter both your name and reflection.";
        return;
      }

      tributeFeedback.classList.remove("is-error");
      tributes.unshift({ author, note });
      try {
        localStorage.setItem(TRIBUTE_KEY, JSON.stringify(tributes));
      } catch {
        // Ignore storage errors
      }
      renderTributes();
      tributeForm.reset();
      tributeFeedback.textContent = "Your tribute has been added to the wall.";
    });
  }

  renderTributes();

  // 5. Reading Progress & Back-to-Top
  const scrollBar = document.getElementById("scroll-progress");
  const backToTopBtn = document.getElementById("back-to-top");

  function handleScrollUI() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollBar && docHeight > 0) {
      scrollBar.style.width = `${Math.min(100, (window.scrollY / docHeight) * 100)}%`;
    }
    if (backToTopBtn) {
      backToTopBtn.hidden = window.scrollY < 450;
    }
  }

  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  window.addEventListener("scroll", handleScrollUI, { passive: true });
  handleScrollUI();
})();
