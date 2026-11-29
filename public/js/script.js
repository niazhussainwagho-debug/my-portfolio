document.documentElement.classList.add("js-ready");

const menuToggle = document.querySelector(".menu-toggle");
const navMenu = document.querySelector(".nav-menu");
const navLinks = document.querySelectorAll(".nav-link");
const currentYear = document.querySelector("#current-year");
const projectGrid = document.querySelector("#projects-grid");
const servicesGrid = document.querySelector("#services-grid");
const skillsGrid = document.querySelector("#skills-grid");
const testimonialCard = document.querySelector("#testimonial-card");
const testimonialDots = document.querySelector("#testimonial-dots");
const contactForm = document.querySelector("#contact-form");
const formStatus = document.querySelector("#form-status");

currentYear.textContent = new Date().getFullYear();

menuToggle.addEventListener("click", () => {
  const isExpanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!isExpanded));
  menuToggle.setAttribute("aria-label", isExpanded ? "Open navigation menu" : "Close navigation menu");
  navMenu.classList.toggle("is-open", !isExpanded);
});

function closeMenu() {
  navMenu.classList.remove("is-open");
  menuToggle.setAttribute("aria-expanded", "false");
  menuToggle.setAttribute("aria-label", "Open navigation menu");
}

navLinks.forEach((link) => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") closeMenu();
});

const revealObserver = new IntersectionObserver((entries, observer) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      entry.target.classList.add("is-visible");
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

function watchRevealElements(root = document) {
  root.querySelectorAll(".reveal:not(.is-visible)").forEach((element) => revealObserver.observe(element));
}
watchRevealElements();

const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (entry.isIntersecting) {
      navLinks.forEach((link) => {
        const active = link.getAttribute("href") === `#${entry.target.id}`;
        link.classList.toggle("active", active);
        if (active) link.setAttribute("aria-current", "location");
        else link.removeAttribute("aria-current");
      });
    }
  });
}, { rootMargin: "-30% 0px -60% 0px" });
document.querySelectorAll("main section[id]").forEach((section) => sectionObserver.observe(section));

async function getJSON(endpoint) {
  const response = await fetch(endpoint);
  if (!response.ok) throw new Error(`Could not load ${endpoint} (${response.status}).`);
  return response.json();
}

function makeElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function showLoadError(container, message) {
  container.replaceChildren(makeElement("p", "error-note", message));
}

async function loadProjects() {
  try {
    const projects = await getJSON("/api/projects");
    if (!Array.isArray(projects) || projects.length === 0) {
      showLoadError(projectGrid, "No projects are available yet.");
      return;
    }

    projectGrid.replaceChildren();
    const visibleInitially = 6;
    projects.forEach((project, index) => {
      const card = makeElement("article", "project-card");
      card.dataset.mark = String(index + 1).padStart(2, "0");
      if (index >= visibleInitially) card.hidden = true;

      const content = makeElement("div", "project-content");
      content.append(
        makeElement("span", "project-label", project.label || "Project"),
        makeElement("p", "project-category", project.category || "Web project"),
        makeElement("h3", "", project.name || "Untitled project"),
        makeElement("p", "", project.description || ""),
      );

      const overlay = makeElement("div", "project-overlay");
      overlay.append(
        makeElement("h3", "", project.name || "Untitled project"),
        makeElement("p", "", project.description || ""),
      );
      if (project.url && /^https?:\/\//i.test(project.url)) {
        const link = makeElement("a", "", "View project ↗");
        link.href = project.url;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        overlay.append(link);
      } else {
        overlay.append(makeElement("span", "project-placeholder", "Project details coming soon"));
      }

      card.append(content, overlay);
      projectGrid.append(card);
    });

    const viewAllButton = document.querySelector("#view-all-projects");
    if (projects.length > visibleInitially) {
      viewAllButton.hidden = false;
      viewAllButton.addEventListener("click", () => {
        const expanded = viewAllButton.getAttribute("aria-expanded") === "true";
        projectGrid.querySelectorAll(".project-card").forEach((card, index) => {
          card.hidden = !expanded && index >= visibleInitially;
        });
        viewAllButton.setAttribute("aria-expanded", String(!expanded));
        viewAllButton.textContent = expanded ? "View All" : "Show Less";
      });
    }
  } catch (error) {
    console.error(error);
    showLoadError(projectGrid, "Projects could not be loaded. Please refresh the page.");
  }
}

async function loadServices() {
  try {
    const services = await getJSON("/api/services");
    if (!Array.isArray(services) || services.length === 0) throw new Error("No services returned.");
    servicesGrid.replaceChildren(...services.map((service) => {
      const card = makeElement("article", "service-card");
      const icon = makeElement("div", "service-icon", service.icon || "✦");
      icon.setAttribute("aria-hidden", "true");
      const body = makeElement("div", "service-body");
      body.append(makeElement("h3", "", service.title || "Service"), makeElement("p", "", service.description || ""));
      card.append(icon, body);
      return card;
    }));
  } catch (error) {
    console.error(error);
    showLoadError(servicesGrid, "Services could not be loaded. Please refresh the page.");
  }
}

async function loadSkills() {
  try {
    const skills = await getJSON("/api/skills");
    if (!Array.isArray(skills) || skills.length === 0) throw new Error("No skills returned.");
    skillsGrid.replaceChildren(...skills.map((skill) => {
      const card = makeElement("article", "skill-card");
      const icon = makeElement("span", "skill-icon", skill.icon || "✦");
      icon.setAttribute("aria-hidden", "true");
      const content = makeElement("div", "");
      content.append(makeElement("h3", "", skill.name || "Skill"), makeElement("p", "", skill.description || ""));
      card.append(icon, content);
      return card;
    }));
  } catch (error) {
    console.error(error);
    showLoadError(skillsGrid, "Skills could not be loaded. Please refresh the page.");
  }
}

let testimonials = [];
let currentTestimonial = 0;
let testimonialTimer;

function renderTestimonial(index) {
  if (!testimonials.length) return;
  currentTestimonial = (index + testimonials.length) % testimonials.length;
  const testimonial = testimonials[currentTestimonial];
  const image = document.createElement("img");
  image.className = "testimonial-photo";
  image.src = testimonial.photo || "/images/testimonial-placeholder.svg";
  image.alt = "";
  image.loading = "lazy";

  const name = makeElement("h3", "testimonial-name", testimonial.name || "Portfolio visitor");
  const role = makeElement("p", "testimonial-role", testimonial.role || "");
  const rating = Math.max(0, Math.min(5, Number(testimonial.rating) || 0));
  const stars = makeElement("div", "testimonial-stars", "★".repeat(rating) + "☆".repeat(5 - rating));
  stars.setAttribute("aria-label", `${rating} out of 5 stars`);
  const review = makeElement("p", "testimonial-review", testimonial.review || "");
  testimonialCard.replaceChildren(image, name, role, stars, review);
  testimonialDots.querySelectorAll(".slider-dot").forEach((dot, dotIndex) => {
    dot.classList.toggle("active", dotIndex === currentTestimonial);
    dot.setAttribute("aria-pressed", String(dotIndex === currentTestimonial));
  });
}

function startTestimonialTimer() {
  window.clearInterval(testimonialTimer);
  if (testimonials.length > 1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    testimonialTimer = window.setInterval(() => renderTestimonial(currentTestimonial + 1), 6000);
  }
}

async function loadTestimonials() {
  try {
    testimonials = await getJSON("/api/testimonials");
    if (!Array.isArray(testimonials) || testimonials.length === 0) {
      showLoadError(testimonialCard, "No testimonials are available yet.");
      return;
    }
    testimonialDots.replaceChildren(...testimonials.map((item, index) => {
      const dot = makeElement("button", "slider-dot");
      dot.type = "button";
      dot.setAttribute("aria-label", `Show testimonial ${index + 1}`);
      dot.setAttribute("aria-pressed", "false");
      dot.addEventListener("click", () => {
        renderTestimonial(index);
        startTestimonialTimer();
      });
      return dot;
    }));
    renderTestimonial(0);
    document.querySelector("#testimonial-prev").addEventListener("click", () => {
      renderTestimonial(currentTestimonial - 1);
      startTestimonialTimer();
    });
    document.querySelector("#testimonial-next").addEventListener("click", () => {
      renderTestimonial(currentTestimonial + 1);
      startTestimonialTimer();
    });
    testimonialCard.addEventListener("mouseenter", () => window.clearInterval(testimonialTimer));
    testimonialCard.addEventListener("mouseleave", startTestimonialTimer);
    startTestimonialTimer();
  } catch (error) {
    console.error(error);
    showLoadError(testimonialCard, "Testimonials could not be loaded. Please refresh the page.");
  }
}

contactForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  formStatus.textContent = "";
  formStatus.classList.remove("error");

  const submitButton = contactForm.querySelector('button[type="submit"]');
  const originalButtonText = submitButton.textContent;
  submitButton.disabled = true;
  submitButton.textContent = "Sending…";

  try {
    const formData = new FormData(contactForm);
    const response = await fetch("/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: formData.get("name"),
        email: formData.get("email"),
        message: formData.get("message"),
      }),
    });
    const result = await response.json();
    if (!response.ok) {
      if (result.saved) contactForm.reset();
      throw new Error(result.error || "Your message could not be sent.");
    }
    contactForm.reset();
    formStatus.textContent = result.message || "Thanks! Your message has been sent.";
  } catch (error) {
    formStatus.textContent = error.message || "A network error occurred. Please try again.";
    formStatus.classList.add("error");
  } finally {
    submitButton.disabled = false;
    submitButton.textContent = originalButtonText;
  }
});

Promise.all([loadProjects(), loadServices(), loadSkills(), loadTestimonials()]);
