/* ==========================================================================
   Kairo Acoustic Workspace — Interactive Frontend & Backend Client
   ========================================================================== */

(() => {
  const FALLBACK_CATALOG = {
    editions: [
      { id: "desk-hood", name: "Kairo Desk Hood", basePrice: 29900, leadTimeDays: 7 },
      { id: "kairo-one", name: "Kairo One Studio", basePrice: 48500, leadTimeDays: 10 },
      { id: "studio-pro", name: "Kairo Studio Pro", basePrice: 74000, leadTimeDays: 14 }
    ],
    finishes: [
      { id: "pine", name: "Walnut Veneer · Pine Acoustic Felt", short: "Walnut & Pine", surcharge: 0 },
      { id: "slate", name: "Smoked Ash · Midnight Slate Felt", short: "Ash & Slate", surcharge: 2500 },
      { id: "terracotta", name: "Natural Oak · Warm Clay Felt", short: "Oak & Clay", surcharge: 1500 }
    ],
    addons: [
      { id: "monitor-riser", name: "Walnut Monitor Riser", price: 3400 },
      { id: "privacy-wings", name: "Dual Acoustic Wings", price: 6500 },
      { id: "headphone-dock", name: "Magnetic Headphone Dock", price: 1800 },
      { id: "cable-tray", name: "Concealed Cable Tray", price: 2200 }
    ]
  };

  const FALLBACK_REVIEWS = [
    {
      id: "rev-1",
      name: "Ananya Rao",
      role: "Staff Product Designer, Bengaluru",
      rating: 5,
      comment:
        "My desk sits three metres from a busy street. Inside Kairo One, client calls sound like I am in a soundproof booth and my afternoon focus doubled."
    },
    {
      id: "rev-2",
      name: "Daniel Mercer",
      role: "Software Architect, Manchester",
      rating: 5,
      comment:
        "Assembly took twelve minutes by myself. The hidden power channel cured my cable mess instantly, and the overhead circadian light makes evening reading effortless."
    },
    {
      id: "rev-3",
      name: "Meera Krishnan",
      role: "Studio Director, Studio Neev",
      rating: 5,
      comment:
        "We outfitted six corners of our architecture office with Kairo pods. Clients always ask where they came from — they look and feel like bespoke joinery."
    }
  ];

  const LOCAL_KEYS = {
    reservations: "kairo_local_reservations_v1",
    reviews: "kairo_local_reviews_v1",
    contacts: "kairo_local_contacts_v1",
    subscribers: "kairo_local_subscribers_v1"
  };

  const state = {
    backendOnline: false,
    editionId: "kairo-one",
    finishId: "pine",
    addonIds: [],
    rating: 5
  };

  const formatINR = (amount) => `₹${Number(amount).toLocaleString("en-IN")}`;

  // Toast helper
  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(message) {
    if (!toastEl) return;
    toastEl.textContent = message;
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl.hidden = true;
    }, 3200);
  }

  function setFeedback(el, message, isError = false) {
    if (!el) return;
    el.textContent = message;
    el.classList.toggle("is-error", isError);
  }

  // LocalStorage fallback helpers
  function readLocal(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeLocal(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // Ignore storage quota issues
    }
  }

  // 1. Mobile Navigation Drawer & Scroll Reveal
  const navToggle = document.getElementById("nav-toggle");
  const primaryNav = document.getElementById("primary-nav");

  if (navToggle && primaryNav) {
    navToggle.addEventListener("click", () => {
      const open = primaryNav.classList.toggle("is-open");
      navToggle.setAttribute("aria-expanded", String(open));
    });

    primaryNav.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        primaryNav.classList.remove("is-open");
        navToggle.setAttribute("aria-expanded", "false");
      });
    });
  }

  const revealEls = document.querySelectorAll(".reveal");
  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-visible");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach((el) => observer.observe(el));
  } else {
    revealEls.forEach((el) => el.classList.add("is-visible"));
  }

  // 2. Backend Health Check
  const statusPill = document.getElementById("backend-status-pill");
  const statusText = document.getElementById("backend-status-text");

  async function detectBackend() {
    if (window.location.protocol === "file:") {
      state.backendOnline = false;
      if (statusText) statusText.textContent = "Demo Mode (Local Storage)";
      return;
    }

    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (res.ok) {
        state.backendOnline = true;
        if (statusPill) statusPill.classList.add("is-online");
        if (statusText) statusText.textContent = "Live Server Connected";
        return;
      }
    } catch {
      // Fallback below
    }

    state.backendOnline = false;
    if (statusText) statusText.textContent = "Demo Mode (Local Storage)";
  }

  // 3. Acoustic Estimator Slider
  const ambientSlider = document.getElementById("ambient-slider");
  const ambientDbVal = document.getElementById("ambient-db-value");
  const ambientEnvLabel = document.getElementById("ambient-env-label");
  const podDbVal = document.getElementById("pod-db-value");
  const acousticBadge = document.getElementById("acoustic-badge");
  const callClarityVal = document.getElementById("call-clarity-value");

  function updateAcousticReadout() {
    if (!ambientSlider) return;
    const ambient = Number(ambientSlider.value);
    const inside = Math.max(20, ambient - 34);

    let envDesc = "(Quiet Bedroom)";
    if (ambient >= 76) envDesc = "(City Traffic / Construction)";
    else if (ambient >= 64) envDesc = "(Busy Home / Street)";
    else if (ambient >= 54) envDesc = "(Shared Office)";

    let badge = "Whisper Quiet";
    let clarity = "Broadcast Crisp";
    if (inside >= 44) {
      badge = "Focused Calm";
      clarity = "Clear Voice";
    } else if (inside >= 34) {
      badge = "Library Quiet";
      clarity = "Studio Crisp";
    }

    ambientDbVal.textContent = `${ambient} dB`;
    ambientEnvLabel.textContent = envDesc;
    podDbVal.textContent = `${inside} dB`;
    acousticBadge.textContent = badge;
    callClarityVal.textContent = clarity;
  }

  if (ambientSlider) {
    ambientSlider.addEventListener("input", updateAcousticReadout);
    updateAcousticReadout();
  }

  // 4. Configurator & Hero Finish Sync
  const cfgEditions = document.getElementById("cfg-editions");
  const cfgFinishes = document.getElementById("cfg-finishes");
  const cfgAddons = document.getElementById("cfg-addons");
  const cfgTotal = document.getElementById("cfg-total");
  const cfgBreakdown = document.getElementById("cfg-breakdown");
  const heroFinishPrice = document.getElementById("hero-finish-price");

  function getSelectedPriceDetails() {
    const edition = FALLBACK_CATALOG.editions.find((e) => e.id === state.editionId) || FALLBACK_CATALOG.editions[1];
    const finish = FALLBACK_CATALOG.finishes.find((f) => f.id === state.finishId) || FALLBACK_CATALOG.finishes[0];
    const addons = FALLBACK_CATALOG.addons.filter((a) => state.addonIds.includes(a.id));
    const total = edition.basePrice + finish.surcharge + addons.reduce((s, a) => s + a.price, 0);
    return { edition, finish, addons, total };
  }

  function renderConfigurator() {
    if (cfgEditions) {
      cfgEditions.querySelectorAll("[data-edition-id]").forEach((btn) => {
        btn.classList.toggle("is-selected", btn.dataset.editionId === state.editionId);
      });
    }

    if (cfgFinishes) {
      cfgFinishes.querySelectorAll("[data-finish-id]").forEach((btn) => {
        btn.classList.toggle("is-selected", btn.dataset.finishId === state.finishId);
      });
    }

    const heroRadio = document.getElementById(`finish-${state.finishId}`);
    if (heroRadio) heroRadio.checked = true;

    const { edition, finish, addons, total } = getSelectedPriceDetails();
    if (cfgTotal) cfgTotal.textContent = formatINR(total);
    if (cfgBreakdown) {
      const addonPart = addons.length ? ` + ${addons.length} add-on${addons.length > 1 ? "s" : ""}` : "";
      cfgBreakdown.textContent = `${edition.name} · ${finish.short}${addonPart} · Ships in ~${edition.leadTimeDays} days`;
    }
    if (heroFinishPrice) {
      heroFinishPrice.textContent = `From ${formatINR(48500 + finish.surcharge)}`;
    }
  }

  document.querySelectorAll('input[name="pod-finish"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      state.finishId = radio.value;
      renderConfigurator();
    });
  });

  if (cfgEditions) {
    cfgEditions.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-edition-id]");
      if (!btn) return;
      state.editionId = btn.dataset.editionId;
      renderConfigurator();
    });
  }

  if (cfgFinishes) {
    cfgFinishes.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-finish-id]");
      if (!btn) return;
      state.finishId = btn.dataset.finishId;
      renderConfigurator();
    });
  }

  if (cfgAddons) {
    cfgAddons.addEventListener("change", () => {
      state.addonIds = Array.from(cfgAddons.querySelectorAll("input:checked")).map((el) => el.value);
      renderConfigurator();
    });
  }

  document.querySelectorAll(".select-edition-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.editionId = btn.dataset.edition;
      renderConfigurator();
      document.getElementById("cta")?.scrollIntoView({ behavior: "smooth" });
      showToast("Edition loaded into configurator.");
    });
  });

  // 5. Reservations Feed & Submission
  const recentList = document.getElementById("recent-bookings-list");
  const batchRemainingEl = document.getElementById("batch-remaining");
  const announcementSlotsEl = document.getElementById("announcement-slots");
  const recentCountPill = document.getElementById("recent-count-pill");

  function renderReservations(recent, remainingSlots, totalBooked) {
    if (batchRemainingEl) batchRemainingEl.textContent = String(remainingSlots);
    if (announcementSlotsEl) announcementSlotsEl.textContent = String(remainingSlots);
    if (recentCountPill) recentCountPill.textContent = `${totalBooked} booked`;

    if (!recentList) return;
    recentList.innerHTML = "";

    if (!recent.length) {
      const li = document.createElement("li");
      li.textContent = "Be the first to reserve a Batch 04 pod.";
      recentList.appendChild(li);
      return;
    }

    recent.slice(0, 4).forEach((item) => {
      const li = document.createElement("li");
      const left = document.createElement("strong");
      left.textContent = `${item.firstName} (${item.city}) · ${item.editionName}`;
      const right = document.createElement("span");
      right.textContent = `${item.id} · ${formatINR(item.totalPrice)}`;
      li.append(left, right);
      recentList.appendChild(li);
    });
  }

  async function loadReservations() {
    if (state.backendOnline) {
      try {
        const res = await fetch("/api/reservations", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          renderReservations(data.recent, data.remainingSlots, data.totalBooked);
          return;
        }
      } catch {
        // Fallback below
      }
    }

    const local = readLocal(LOCAL_KEYS.reservations, [
      {
        id: "KRO-84219A",
        firstName: "Aarav",
        city: "Bengaluru",
        editionName: "Kairo One Studio",
        totalPrice: 51900
      },
      {
        id: "KRO-73104B",
        firstName: "Priya",
        city: "Hyderabad",
        editionName: "Kairo Studio Pro",
        totalPrice: 85200
      }
    ]);
    renderReservations([...local].reverse(), Math.max(0, 50 - local.length), local.length);
  }

  // Receipt Modal
  const receiptModal = document.getElementById("receipt-modal");
  const receiptDetails = document.getElementById("receipt-details");
  const receiptClose = document.getElementById("receipt-close");
  const receiptDone = document.getElementById("receipt-done");

  function openReceiptModal(reservation, leadTimeDays) {
    if (!receiptModal || !receiptDetails) return;
    receiptDetails.innerHTML = "";

    const rows = [
      ["Booking Reference", reservation.id],
      ["Edition", reservation.editionName],
      ["Finish", reservation.finishName],
      ["Add-Ons", reservation.addons?.length ? reservation.addons.join(", ") : "None"],
      ["Delivery City", reservation.city],
      ["Est. Dispatch", `${leadTimeDays || 10} business days`],
      ["Reserved Total", formatINR(reservation.totalPrice)]
    ];

    rows.forEach(([label, value]) => {
      const row = document.createElement("div");
      row.className = "receipt-row";
      const span = document.createElement("span");
      span.textContent = label;
      const strong = document.createElement("strong");
      strong.textContent = value;
      row.append(span, strong);
      receiptDetails.appendChild(row);
    });

    receiptModal.hidden = false;
    receiptClose?.focus();
  }

  function closeReceiptModal() {
    if (receiptModal) receiptModal.hidden = true;
  }

  receiptClose?.addEventListener("click", closeReceiptModal);
  receiptDone?.addEventListener("click", closeReceiptModal);
  receiptModal?.addEventListener("click", (e) => {
    if (e.target === receiptModal) closeReceiptModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && receiptModal && !receiptModal.hidden) closeReceiptModal();
  });

  const reservationForm = document.getElementById("reservation-form");
  const resFeedback = document.getElementById("res-feedback");

  if (reservationForm) {
    reservationForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("res-name").value.trim();
      const phone = document.getElementById("res-phone").value.trim();
      const email = document.getElementById("res-email").value.trim();
      const city = document.getElementById("res-city").value.trim();
      const notes = document.getElementById("res-notes").value.trim();

      if (name.length < 2 || !email.includes("@") || phone.replace(/\D/g, "").length < 7 || city.length < 2) {
        setFeedback(resFeedback, "Please enter a valid name, email, phone number, and city.", true);
        return;
      }

      const payload = {
        name,
        phone,
        email,
        city,
        notes,
        editionId: state.editionId,
        finishId: state.finishId,
        addonIds: state.addonIds
      };

      if (state.backendOnline) {
        try {
          const res = await fetch("/api/reservations", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload)
          });
          const data = await res.json();
          if (!res.ok) {
            setFeedback(resFeedback, data.error || "Could not complete reservation.", true);
            return;
          }

          setFeedback(resFeedback, `Confirmed! Reference ${data.reservation.id}`);
          reservationForm.reset();
          openReceiptModal(data.reservation, data.leadTimeDays);
          await loadReservations();
          showToast(`Reservation ${data.reservation.id} saved on backend.`);
          return;
        } catch {
          // Fall through to local fallback
        }
      }

      const { edition, finish, addons, total } = getSelectedPriceDetails();
      const local = readLocal(LOCAL_KEYS.reservations, []);
      const reservation = {
        id: `KRO-${Math.random().toString(16).slice(2, 8).toUpperCase()}`,
        firstName: name.split(/\s+/)[0],
        city,
        editionName: edition.name,
        finishName: finish.name,
        addons: addons.map((a) => a.name),
        totalPrice: total
      };
      local.push(reservation);
      writeLocal(LOCAL_KEYS.reservations, local);
      setFeedback(resFeedback, `Saved locally! Reference ${reservation.id}`);
      reservationForm.reset();
      openReceiptModal(reservation, edition.leadTimeDays);
      await loadReservations();
      showToast(`Reservation ${reservation.id} saved in demo storage.`);
    });
  }

  // 6. Newsletter / Sizing Guide Form
  const newsletterForm = document.getElementById("newsletter-form");
  const newsletterFeedback = document.getElementById("newsletter-feedback");

  if (newsletterForm) {
    newsletterForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const emailInput = document.getElementById("newsletter-email");
      const email = emailInput.value.trim();

      if (!email.includes("@")) {
        setFeedback(newsletterFeedback, "Please enter a valid email address.", true);
        return;
      }

      if (state.backendOnline) {
        try {
          const res = await fetch("/api/newsletter", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email })
          });
          const data = await res.json();
          if (!res.ok) {
            setFeedback(newsletterFeedback, data.error || "Subscription failed.", true);
            return;
          }
          setFeedback(newsletterFeedback, data.message);
          newsletterForm.reset();
          showToast("Room sizing guide sent!");
          return;
        } catch {
          // Fallback
        }
      }

      const subs = readLocal(LOCAL_KEYS.subscribers, []);
      if (!subs.includes(email.toLowerCase())) {
        subs.push(email.toLowerCase());
        writeLocal(LOCAL_KEYS.subscribers, subs);
      }
      setFeedback(newsletterFeedback, "Sizing guide & Batch 04 alerts saved for your email.");
      newsletterForm.reset();
      showToast("Room sizing guide queued!");
    });
  }

  // 7. Reviews Grid & Submission
  const reviewsGrid = document.getElementById("reviews-grid");
  const reviewForm = document.getElementById("review-form");
  const revFeedback = document.getElementById("rev-feedback");
  const starButtons = document.querySelectorAll(".star-btn");

  function renderStars(count) {
    const safeCount = Math.max(1, Math.min(5, Number(count) || 5));
    return "★".repeat(safeCount) + "☆".repeat(5 - safeCount);
  }

  function renderReviews(reviews) {
    if (!reviewsGrid) return;
    reviewsGrid.innerHTML = "";

    reviews.slice(0, 6).forEach((rev) => {
      const card = document.createElement("blockquote");
      card.className = "testimonial-card";

      const stars = document.createElement("div");
      stars.className = "stars";
      stars.setAttribute("aria-label", `${rev.rating} out of 5 stars`);
      stars.textContent = renderStars(rev.rating);

      const p = document.createElement("p");
      p.textContent = `“${rev.comment}”`;

      const footer = document.createElement("footer");
      const strong = document.createElement("strong");
      strong.textContent = rev.name;
      const span = document.createElement("span");
      span.textContent = rev.role;
      footer.append(strong, span);

      card.append(stars, p, footer);
      reviewsGrid.appendChild(card);
    });
  }

  async function loadReviews() {
    if (state.backendOnline) {
      try {
        const res = await fetch("/api/reviews", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          renderReviews(data.reviews);
          return;
        }
      } catch {
        // Fallback
      }
    }

    const localReviews = readLocal(LOCAL_KEYS.reviews, FALLBACK_REVIEWS);
    renderReviews([...localReviews].reverse());
  }

  starButtons.forEach((btn) => {
    btn.addEventListener("click", () => {
      state.rating = Number(btn.dataset.rating);
      starButtons.forEach((star) => {
        star.classList.toggle("is-active", Number(star.dataset.rating) <= state.rating);
      });
    });
  });

  if (reviewForm) {
    reviewForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("rev-name").value.trim();
      const role = document.getElementById("rev-role").value.trim();
      const comment = document.getElementById("rev-comment").value.trim();

      if (name.length < 2 || role.length < 2 || comment.length < 10) {
        setFeedback(revFeedback, "Please enter your name, role/city, and a comment (10+ chars).", true);
        return;
      }

      if (state.backendOnline) {
        try {
          const res = await fetch("/api/reviews", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, role, comment, rating: state.rating })
          });
          const data = await res.json();
          if (!res.ok) {
            setFeedback(revFeedback, data.error || "Could not post review.", true);
            return;
          }
          setFeedback(revFeedback, "Thank you! Your review is live.");
          reviewForm.reset();
          await loadReviews();
          showToast("Review published to backend.");
          return;
        } catch {
          // Fallback
        }
      }

      const localReviews = readLocal(LOCAL_KEYS.reviews, FALLBACK_REVIEWS);
      localReviews.push({
        id: `rev-${Date.now()}`,
        name,
        role,
        rating: state.rating,
        comment
      });
      writeLocal(LOCAL_KEYS.reviews, localReviews);
      setFeedback(revFeedback, "Review published locally!");
      reviewForm.reset();
      await loadReviews();
      showToast("Review saved!");
    });
  }

  // 8. Creator Email Copy & Studio Contact Form
  const copyEmailBtn = document.getElementById("copy-creator-email");
  const creatorEmailEl = document.getElementById("creator-email");

  if (copyEmailBtn && creatorEmailEl) {
    copyEmailBtn.addEventListener("click", async () => {
      const email = creatorEmailEl.textContent.trim();
      try {
        await navigator.clipboard.writeText(email);
        copyEmailBtn.textContent = "Copied!";
        showToast(`Copied ${email}`);
      } catch {
        copyEmailBtn.textContent = "Ready";
      }
      setTimeout(() => {
        copyEmailBtn.textContent = "Copy";
      }, 1800);
    });
  }

  const contactForm = document.getElementById("contact-form");
  const contactFeedback = document.getElementById("contact-feedback");

  if (contactForm) {
    contactForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const name = document.getElementById("contact-name").value.trim();
      const email = document.getElementById("contact-email").value.trim();
      const topic = document.getElementById("contact-topic").value;
      const message = document.getElementById("contact-message").value.trim();

      if (name.length < 2 || !email.includes("@") || message.length < 8) {
        setFeedback(contactFeedback, "Please fill in a valid name, email, and message (8+ chars).", true);
        return;
      }

      if (state.backendOnline) {
        try {
          const res = await fetch("/api/contact", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ name, email, topic, message })
          });
          const data = await res.json();
          if (!res.ok) {
            setFeedback(contactFeedback, data.error || "Could not send inquiry.", true);
            return;
          }
          setFeedback(contactFeedback, `${data.message} Ticket: ${data.ticketId}`);
          contactForm.reset();
          showToast(`Inquiry ${data.ticketId} received!`);
          return;
        } catch {
          // Fallback
        }
      }

      const contacts = readLocal(LOCAL_KEYS.contacts, []);
      const ticketId = `INQ-${Math.random().toString(16).slice(2, 8).toUpperCase()}`;
      contacts.push({ id: ticketId, name, email, topic, message, createdAt: new Date().toISOString() });
      writeLocal(LOCAL_KEYS.contacts, contacts);
      setFeedback(contactFeedback, `Saved locally! Ticket ${ticketId} queued for Shaik Mohammad.`);
      contactForm.reset();
      showToast(`Inquiry ${ticketId} saved!`);
    });
  }

  // Scroll progress & Back-to-Top button
  const scrollBar = document.getElementById("scroll-progress");
  const backToTopBtn = document.getElementById("back-to-top");

  function handleScrollUI() {
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    if (scrollBar && docHeight > 0) {
      scrollBar.style.width = `${Math.min(100, (window.scrollY / docHeight) * 100)}%`;
    }
    if (backToTopBtn) {
      backToTopBtn.hidden = window.scrollY < 480;
    }
  }

  window.addEventListener("scroll", handleScrollUI, { passive: true });
  if (backToTopBtn) {
    backToTopBtn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
    });
  }

  // Initialize app
  async function init() {
    handleScrollUI();
    renderConfigurator();
    await detectBackend();
    await Promise.all([loadReservations(), loadReviews()]);
  }

  init();
})();
