"use strict";

(() => {
  const planForm = document.getElementById("plan-form");
  const choicesPane = document.getElementById("planner-choices");
  const resultPane = document.getElementById("planner-result");
  const countEl = document.getElementById("plan-count");
  const reviewBtn = document.getElementById("plan-review-btn");
  const questionList = document.getElementById("question-list");
  const downloadStatus = document.getElementById("download-status");
  const checkboxes = planForm ? [...planForm.querySelectorAll('input[name="question"]')] : [];

  function selectedLines() {
    return checkboxes
      .filter((cb) => cb.checked)
      .map((cb) => cb.closest("label")?.innerText.trim() || "");
  }

  function updateCount() {
    const total = checkboxes.filter((cb) => cb.checked).length;
    if (countEl) countEl.textContent = `${total} selected`;
    if (reviewBtn) reviewBtn.disabled = total === 0;
  }

  function showResults(show) {
    if (choicesPane) choicesPane.hidden = show;
    if (resultPane) resultPane.hidden = !show;
  }

  planForm?.addEventListener("change", updateCount);
  planForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const lines = selectedLines();
    if (!lines.length || !questionList) return;
    questionList.replaceChildren(
      ...lines.map((txt) => {
        const li = document.createElement("li");
        li.textContent = txt;
        return li;
      })
    );
    if (downloadStatus) downloadStatus.hidden = true;
    showResults(true);
    document.getElementById("result-heading")?.focus({ preventScroll: true });
  });

  document.getElementById("plan-edit-btn")?.addEventListener("click", () => {
    showResults(false);
  });

  document.getElementById("plan-download-btn")?.addEventListener("click", () => {
    if (!questionList) return;
    const lines = [...questionList.children].map((li) => "• " + li.textContent);
    const body = [
      "Quiet Harbor Therapy",
      "My questions for an introductory call",
      "",
      ...lines,
      "",
      "Personal call notes from a fictional portfolio practice. No appointment has been booked.",
    ].join("\n");
    if (window.SiteFile?.save) {
      window.SiteFile.save("Quiet-Harbor-Therapy-Call-Notes.txt", body);
    }
    if (downloadStatus) {
      downloadStatus.textContent = "Your text file is ready to save.";
      downloadStatus.hidden = false;
    }
  });

  const intakeForm = document.getElementById("intake-form");
  const intakeStatus = document.getElementById("intake-status");
  intakeForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    const data = new FormData(intakeForm);
    if (intakeStatus) {
      intakeStatus.textContent = `Demo inquiry prepared: ${data.get("format")} · Focus: ${data.get("focus")} · Window: ${data.get("timing")}. No personal information was sent.`;
      intakeStatus.hidden = false;
    }
  });

  updateCount();
})();
