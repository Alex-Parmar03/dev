const movieForm = document.getElementById('movieForm');
const storyInput = document.getElementById('storyInput');
const submitButton = document.getElementById('submitButton');
const rendererStatus = document.getElementById('rendererStatus');
const progressPanel = document.getElementById('progressPanel');
const errorPanel = document.getElementById('errorPanel');
const movieResult = document.getElementById('movieResult');
let pollTimer = null;
let activeJobId = null;
let rendererReady = false;
let rendererStatusLoaded = false;
let rendererStatusFailed = false;
let rendererInstalled = false;
let submissionInProgress = false;

document.getElementById('characterCount').textContent = `0 / ${storyInput.maxLength.toLocaleString()}`;
storyInput.addEventListener('input', () => {
  document.getElementById('characterCount').textContent =
    `${storyInput.value.length.toLocaleString()} / ${storyInput.maxLength.toLocaleString()}`;
});
movieForm.addEventListener('submit', submitStory);
refreshRendererStatus();
setInterval(refreshRendererStatus, 15000);

async function refreshRendererStatus() {
  try {
    const response = await fetch('/api/video3d/status');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || `Status request failed (${response.status}).`);
    const ready = Boolean(data.ready);
    rendererReady = ready;
    rendererStatusLoaded = true;
    rendererStatusFailed = false;
    rendererInstalled = Boolean(data.installed);
    rendererStatus.dataset.ready = String(ready);
    rendererStatus.textContent = ready
      ? `Low-memory Blender preset · ${data.renderResolution} at ${data.renderFps} fps · ${data.freeMemoryMB} MB free RAM. Render compatibility has not yet been benchmarked on this PC.`
      : data.installed
        ? `Rendering paused for PC safety · ${data.freeMemoryMB} MB free; ${data.minimumFreeMemoryMB} MB required. Close other apps and retry.`
        : 'Blender is not installed. Install Blender 4.3 or newer to render real 3D scenes.';
    updateSubmitButton();
  } catch (error) {
    rendererReady = false;
    rendererStatusLoaded = true;
    rendererStatusFailed = true;
    rendererInstalled = false;
    rendererStatus.dataset.ready = 'false';
    rendererStatus.textContent = `Local renderer status unavailable: ${error.message}`;
    updateSubmitButton();
  }
}

async function submitStory(event) {
  event.preventDefault();
  if (activeJobId) return;
  if (!rendererReady) {
    showError(rendererStatus.textContent || 'The local renderer is not ready.');
    return;
  }
  const topic = storyInput.value.trim();
  if (!topic) {
    showError('Add your story before submitting.');
    return;
  }

  clearError();
  movieResult.hidden = true;
  progressPanel.hidden = false;
  setProgress(0, 'Submitting your story…', 'Checking local renderer and memory safety.');
  submissionInProgress = true;
  updateSubmitButton();

  try {
    const response = await fetch('/api/create-short', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic,
        videoEngine: 'blender3d',
        durationSec: 30,
        enableSubtitles: true,
        subtitleFontSize: 20,
      }),
    });
    const data = await response.json();
    if (!response.ok || !data.success || !data.job) {
      throw new Error(data.error || `Could not submit the movie (${response.status}).`);
    }
    activeJobId = data.job.id;
    submissionInProgress = false;
    updateSubmitButton();
    pollJob();
  } catch (error) {
    activeJobId = null;
    submissionInProgress = false;
    progressPanel.hidden = true;
    showError(error.message);
    updateSubmitButton();
    refreshRendererStatus();
  }
}

async function pollJob() {
  if (!activeJobId) return;
  try {
    const response = await fetch(`/api/jobs/${encodeURIComponent(activeJobId)}`);
    const job = await response.json();
    if (!response.ok) throw new Error(job.error || `Could not read production status (${response.status}).`);

    setProgress(
      job.progressPercent || 0,
      job.status === 'PROCESSING' ? 'Creating your 3D cartoon movie…' : 'Your story is in the production queue…',
      job.stepDescription || 'Waiting for the local production queue.'
    );

    if (job.status === 'COMPLETED') {
      await showCompletedMovie(job);
      return;
    }
    if (job.status === 'FAILED') {
      throw new Error(job.error || 'Movie rendering failed. The job output has been preserved for retry.');
    }
    pollTimer = setTimeout(pollJob, 1200);
  } catch (error) {
    activeJobId = null;
    if (pollTimer) clearTimeout(pollTimer);
    progressPanel.hidden = true;
    showError(error.message);
    updateSubmitButton();
  }
}

async function showCompletedMovie(job) {
  if (!job.videoUrl) throw new Error('Production completed without a video URL; download is withheld.');
  const videoResponse = await fetch(job.videoUrl, { method: 'HEAD' });
  if (!videoResponse.ok) throw new Error('The rendered MP4 is missing or cannot be opened; download is withheld.');

  const player = document.getElementById('moviePlayer');
  const downloadButton = document.getElementById('downloadButton');
  const videoUrl = `${job.videoUrl}?t=${Date.now()}`;
  player.src = videoUrl;
  downloadButton.href = job.videoUrl;
  downloadButton.download = `${(job.story?.title || 'toonshorts-movie').replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`;
  downloadButton.hidden = false;
  document.getElementById('movieDetails').textContent =
    `QC verified · ${job.story?.scenes?.length || 0} scenes · ${job.durationSec}s · Blender procedural 3D`;
  movieResult.hidden = false;
  setProgress(100, 'Your movie is ready.', 'The final MP4 passed the production quality checks.');
  activeJobId = null;
  updateSubmitButton();
}

function updateSubmitButton() {
  const label = submitButton.querySelector('span:last-child');
  submitButton.disabled = !rendererReady || !rendererStatusLoaded || submissionInProgress || Boolean(activeJobId);
  if (submissionInProgress) {
    label.textContent = 'PREPARING YOUR MOVIE…';
  } else if (activeJobId) {
    label.textContent = 'MOVIE IN PRODUCTION…';
  } else if (!rendererStatusLoaded) {
    label.textContent = 'CHECKING LOCAL RENDERER…';
  } else if (rendererStatusFailed) {
    label.textContent = 'RENDERER STATUS UNAVAILABLE';
  } else if (!rendererInstalled) {
    label.textContent = 'BLENDER REQUIRED';
  } else if (!rendererReady) {
    label.textContent = 'WAITING FOR SAFE MEMORY';
  } else {
    label.textContent = 'CREATE MY 3D CARTOON MOVIE';
  }
}

function setProgress(percent, label, description) {
  const bounded = Math.max(0, Math.min(100, Number(percent) || 0));
  document.getElementById('progressBar').style.width = `${bounded}%`;
  document.getElementById('progressPercent').textContent = `${Math.round(bounded)}%`;
  document.getElementById('progressLabel').textContent = label;
  document.getElementById('progressDescription').textContent = description;
}

function showError(message) {
  errorPanel.textContent = message;
  errorPanel.hidden = false;
}

function clearError() {
  errorPanel.textContent = '';
  errorPanel.hidden = true;
}
