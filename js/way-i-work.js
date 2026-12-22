(() => {
  const experience = document.querySelector("[data-way-work]");
  if (!experience) return;

  const stages = {
    understand: {
      index: "01 / 03",
      title: "First, understand the problem.",
      description: "I start by understanding the goals, users, constraints and desired outcomes before deciding what to build.",
      focus: [
        "Business requirements",
        "Existing workflows",
        "Technical constraints",
        "The actual problem worth solving"
      ],
      closing: "DISCOVERY BEFORE DEVELOPMENT"
    },
    build: {
      index: "02 / 03",
      title: "Build with purpose.",
      description: "I turn the plan into clean, secure, maintainable and scalable solutions that create real value.",
      focus: [
        "Cloud infrastructure",
        "Serverless engineering",
        "AI and workflow automation",
        "System integrations",
        "Security and reliability"
      ],
      closing: "DESIGN WITH INTENTION"
    },
    refine: {
      index: "03 / 03",
      title: "Refine every detail.",
      description: "I test, validate and improve the solution to make sure it performs reliably and delivers the intended outcome.",
      focus: [
        "Functional testing",
        "Performance",
        "Accessibility",
        "Security",
        "Continuous improvement"
      ],
      closing: "QUALITY IS PART OF THE BUILD"
    }
  };

  const controls = Array.from(experience.querySelectorAll("[data-stage-trigger]"));
  const panel = experience.querySelector("[data-stage-panel]");
  const closeButton = experience.querySelector("[data-stage-close]");
  const index = experience.querySelector("[data-stage-index]");
  const title = experience.querySelector("[data-stage-title]");
  const description = experience.querySelector("[data-stage-description]");
  const focusList = experience.querySelector("[data-stage-focus]");
  const closing = experience.querySelector("[data-stage-closing]");

  if (!controls.length || !panel || !closeButton || !index || !title || !description || !focusList || !closing) return;

  let selected = experience.dataset.selectedStage in stages ? experience.dataset.selectedStage : "build";
  let isOpen = true;

  const render = () => {
    const stage = stages[selected];
    experience.dataset.selectedStage = selected;
    panel.hidden = !isOpen;
    index.textContent = stage.index;
    title.textContent = stage.title;
    description.textContent = stage.description;

    focusList.replaceChildren(...stage.focus.map((item) => {
      const listItem = document.createElement("li");
      listItem.textContent = item;
      return listItem;
    }));
    focusList.hidden = stage.focus.length === 0;
    closing.textContent = stage.closing;
    closing.hidden = stage.closing.length === 0;

    controls.forEach((control) => {
      const active = control.dataset.stageTrigger === selected;
      control.setAttribute("aria-pressed", String(active));
      control.setAttribute("aria-expanded", String(isOpen && active));
    });
  };

  controls.forEach((control) => {
    control.addEventListener("click", () => {
      selected = control.dataset.stageTrigger;
      isOpen = true;
      render();
    });
  });

  closeButton.addEventListener("click", () => {
    isOpen = false;
    render();
    controls.find((control) => control.dataset.stageTrigger === selected)?.focus();
  });

  // Lets the scroll scene choose a stage without moving keyboard focus.
  experience.addEventListener("way-work:set", ({ detail }) => {
    if (detail.stage in stages) selected = detail.stage;
    isOpen = detail.open;
    render();
  });

  render();
})();
