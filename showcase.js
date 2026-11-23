(() => {
  'use strict';
  const progressBar = document.querySelector('#progressBar');
  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const revealItems = [...document.querySelectorAll('.reveal')];
  const workflowSteps = [...document.querySelectorAll('.workflow-step')];

  function updateProgress() {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressBar.style.width = `${max > 0 ? Math.min(100, Math.max(0, window.scrollY / max * 100)) : 0}%`;
  }

  function updateModel() {
    const cases = Math.max(1, Number(document.querySelector('#casesInput').value) || 1);
    const interviews = Math.max(1, Number(document.querySelector('#interviewsInput').value) || 1);
    const minutes = Math.max(5, Number(document.querySelector('#minutesInput').value) || 5);
    const multiplier = Math.max(1, Number(document.querySelector('#multiplierInput').value) || 1);
    const rate = Math.max(1, Number(document.querySelector('#rateInput').value) || 1);
    const platformCost = Math.max(0, Number(document.querySelector('#platformCostInput').value) || 0);
    const reduction = Math.min(90, Math.max(0, Number(document.querySelector('#reductionInput').value) || 0)) / 100;
    const baseline = interviews * minutes / 60 * multiplier;
    const returned = baseline * reduction;
    const value = returned * rate;
    const monthlyHours = returned * cases;
    const monthlyValue = value * cases;
    const netValue = monthlyValue - platformCost;
    const formatCurrency = amount => `$${Math.round(amount).toLocaleString('en-US')}`;
    const formatBand = bandReduction => {
      const bandHours = baseline * bandReduction * cases;
      const bandNetValue = bandHours * rate - platformCost;
      return `${bandHours.toFixed(1)} hrs · ${formatCurrency(bandNetValue)}/mo`;
    };
    document.querySelector('#baselineOutput').textContent = `${baseline.toFixed(1)} hrs`;
    document.querySelector('#hoursOutput').textContent = `${monthlyHours.toFixed(1)} hrs`;
    document.querySelector('#monthlyValueOutput').textContent = formatCurrency(monthlyValue);
    document.querySelector('#netValueOutput').textContent = formatCurrency(netValue);
    document.querySelector('#caseValueNote').textContent = `${formatCurrency(value)} per case`;
    document.querySelector('#valueNote').textContent = platformCost ? `after entered ${formatCurrency(platformCost)} platform cost` : 'no platform cost entered';
    document.querySelector('#lowEstimate').textContent = formatBand(.10);
    document.querySelector('#baseEstimate').textContent = formatBand(.20);
    document.querySelector('#highEstimate').textContent = formatBand(.30);
  }

  if (prefersReduced) revealItems.forEach(item => item.classList.add('is-visible'));
  else if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('is-visible'); observer.unobserve(entry.target); } }), {threshold: .14, rootMargin: '0px 0px -8%'});
    revealItems.forEach(item => observer.observe(item));
  } else revealItems.forEach(item => item.classList.add('is-visible'));

  if ('IntersectionObserver' in window && workflowSteps.length) {
    const workflowObserver = new IntersectionObserver(entries => entries.forEach(entry => {
      if (!entry.isIntersecting) return;
      const activeIndex = workflowSteps.indexOf(entry.target);
      workflowSteps.forEach((step, index) => step.classList.toggle('active', index === activeIndex));
      const rail = document.querySelector('.workflow-rail span');
      if (rail) rail.style.height = `${((activeIndex + 1) / workflowSteps.length) * 100}%`;
    }), {threshold: .6, rootMargin: '-12% 0px -30%'});
    workflowSteps.forEach(step => workflowObserver.observe(step));
  }

  ['#casesInput', '#interviewsInput', '#minutesInput', '#multiplierInput', '#rateInput', '#platformCostInput', '#reductionInput'].forEach(selector => document.querySelector(selector).addEventListener('input', updateModel));
  updateModel();
  updateProgress();
  window.addEventListener('scroll', updateProgress, {passive: true});
  window.addEventListener('resize', updateProgress);
})();
