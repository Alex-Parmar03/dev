/**
 * TOONSHORTS STUDIO PRO - FRONTEND APPLICATION CONTROLLER
 */

let activeJobId = null;
let currentStory = null;
let pollTimer = null;

document.addEventListener('DOMContentLoaded', () => {
  fetchSystemStatus();
  setInterval(fetchSystemStatus, 6000);

  const form = document.getElementById('createShortForm');
  if (form) form.addEventListener('submit', handleFormSubmit);

  loadProductionHistory();
  loadImageSettings();
  document.getElementById('image-settings-tab')?.addEventListener('shown.bs.tab', loadImageSettings);
  document.getElementById('refreshImageSettingsBtn')?.addEventListener('click', loadImageSettings);
  document.getElementById('testComfyConnectionBtn')?.addEventListener('click', testComfyConnection);
  document.getElementById('testComfyModelBtn')?.addEventListener('click', testComfyModel);
  document.getElementById('enableCinematicBtn')?.addEventListener('click', enableCinematicGeneration);
  document.getElementById('disableCinematicBtn')?.addEventListener('click', disableCinematicGeneration);
  document.getElementById('comfyUrlInput')?.addEventListener('input', updateCinematicEnableButton);
  document.getElementById('comfyCheckpointSelect')?.addEventListener('change', updateCinematicEnableButton);
});

function setTopic(text) {
  document.getElementById('topicInput').value = text;
}

function switchToEditorTab() {
  const triggerEl = document.getElementById('editor-tab');
  if (triggerEl) bootstrap.Tab.getOrCreateInstance(triggerEl).show();
}

function openImageSettings() {
  const triggerEl = document.getElementById('image-settings-tab');
  if (triggerEl) bootstrap.Tab.getOrCreateInstance(triggerEl).show();
}

async function loadImageSettings() {
  const alertBox = document.getElementById('imageSettingsAlert');
  if (!alertBox) return;
  try {
    const response = await fetch('/api/images/settings');
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Could not load local image-generation status.');
    renderImageSettings(data);
  } catch (error) {
    alertBox.className = 'alert alert-danger';
    alertBox.textContent = `Image settings could not be loaded: ${error.message}`;
  }
}

function renderImageSettings(data) {
  const provider = data.provider || {};
  const settings = data.settings || {};
  const testResult = data.testResult;
  const urlInput = document.getElementById('comfyUrlInput');
  const checkpointSelect = document.getElementById('comfyCheckpointSelect');
  const currentUrl = document.activeElement === urlInput ? urlInput.value : settings.url || 'http://127.0.0.1:8188';
  const selectedCheckpoint = document.activeElement === checkpointSelect ? checkpointSelect.value : settings.checkpoint || '';
  urlInput.value = currentUrl;

  checkpointSelect.replaceChildren();
  const checkpoints = Array.isArray(provider.checkpoints) ? provider.checkpoints : [];
  const availableSelection = checkpoints.includes(selectedCheckpoint) ? selectedCheckpoint : '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = checkpoints.length ? 'Select an installed checkpoint' : 'No checkpoints discovered';
  checkpointSelect.appendChild(placeholder);
  checkpoints.forEach((name) => {
    const option = document.createElement('option');
    option.value = name;
    option.textContent = name;
    checkpointSelect.appendChild(option);
  });
  if (selectedCheckpoint && !checkpoints.includes(selectedCheckpoint)) {
    const missingOption = document.createElement('option');
    missingOption.value = selectedCheckpoint;
    missingOption.textContent = `${selectedCheckpoint} (not installed)`;
    checkpointSelect.appendChild(missingOption);
  }
  checkpointSelect.value = selectedCheckpoint;

  document.getElementById('comfyConnectionState').textContent = provider.online ? 'Connected' : 'Unavailable';
  document.getElementById('comfyModelState').textContent = provider.modelAvailable
    ? `${provider.checkpoint} (installed)`
    : provider.checkpoint ? `${provider.checkpoint} (not installed)` : 'No checkpoint selected';
  document.getElementById('comfyLoadState').textContent = data.testInProgress || testResult?.status === 'testing'
    ? 'Generation test running...'
    : testResult?.passed ? 'Loaded and generated a real test image' : testResult?.status === 'failed'
      ? 'Test failed' : testResult?.status === 'stale' ? 'Retest required' : 'Not tested';

  const memory = provider.memory || {};
  document.getElementById('comfyMemoryState').textContent = Number.isFinite(memory.freeMB)
    ? `${memory.freeMB} MB free / ${memory.minimumFreeMB} MB required${memory.eligible ? '' : ' (insufficient)'}`
    : 'Unavailable';
  document.getElementById('comfyQueueState').textContent = provider.queueCheckError
    ? `Could not verify: ${provider.queueCheckError}`
    : provider.queueBusy ? 'Busy' : provider.online ? 'Idle' : 'Unavailable';

  const performance = document.getElementById('comfyPerformanceResults');
  if (testResult?.generationMs !== undefined) {
    const elapsed = (testResult.generationMs / 1000).toFixed(1);
    const ramMinimum = testResult.ram?.minimumFreeDuringGenerationMB;
    const imageSize = testResult.width && testResult.height ? `${testResult.width} × ${testResult.height}` : 'Unknown size';
    performance.textContent = `Provider: ${testResult.provider || 'ComfyUI'} · Model: ${testResult.model || 'unknown'} · Time: ${elapsed}s · Image: ${imageSize}${Number.isFinite(ramMinimum) ? ` · Lowest free RAM: ${ramMinimum} MB` : ''}${testResult.reason ? ` · ${testResult.reason}` : ''}`;
  } else {
    performance.textContent = testResult?.reason || 'No successful real image test has been recorded.';
  }

  const imagePanel = document.getElementById('comfyTestImagePanel');
  if (testResult?.imageUrl) {
    const imageUrl = `${testResult.imageUrl}?t=${encodeURIComponent(testResult.testedAt || '')}`;
    imagePanel.hidden = false;
    document.getElementById('comfyTestImage').src = imageUrl;
    document.getElementById('comfyTestImageLink').href = testResult.imageUrl;
    document.getElementById('comfyTestImageDetails').textContent =
      `${testResult.width || '?'} × ${testResult.height || '?'} PNG · ${testResult.imageBytes ? `${Math.round(testResult.imageBytes / 1024)} KB` : 'size unavailable'} · ${testResult.imagePath || ''}`;
  } else {
    imagePanel.hidden = true;
    document.getElementById('comfyTestImage').removeAttribute('src');
  }

  const alertBox = document.getElementById('imageSettingsAlert');
  if (data.testInProgress || testResult?.status === 'testing') {
    alertBox.className = 'alert alert-info';
    alertBox.textContent = 'ComfyUI is loading the selected checkpoint and generating a real test image. Generation remains disabled until all checks pass.';
  } else if (provider.generationAllowed) {
    alertBox.className = 'alert alert-success';
    alertBox.textContent = `Cinematic generation is enabled using ${provider.checkpoint}.`;
  } else {
    alertBox.className = 'alert alert-warning';
    alertBox.textContent = provider.reason || 'ComfyUI is not ready. Follow the setup guide and run a real model test.';
  }

  document.getElementById('testComfyModelBtn').disabled =
    Boolean(data.testInProgress) || Boolean(provider.localGenerationBusy) || !provider.online ||
    !provider.modelAvailable || !memory.eligible || Boolean(provider.queueBusy);
  document.getElementById('disableCinematicBtn').disabled = !settings.enabled;
  window.imageSettingsData = data;
  updateCinematicEnableButton();
}

function updateCinematicEnableButton() {
  const data = window.imageSettingsData || {};
  const settings = data.settings || {};
  const result = data.testResult;
  const urlInput = document.getElementById('comfyUrlInput');
  const checkpointSelect = document.getElementById('comfyCheckpointSelect');
  if (!urlInput || !checkpointSelect) return;
  let urlMatches = false;
  try {
    const currentUrl = new URL(urlInput.value).toString().replace(/\/$/, '');
    urlMatches = currentUrl === settings.url;
  } catch (error) {
    urlMatches = false;
  }
  const resultMatches = result?.passed && result.serverUrl === settings.url && result.model === settings.checkpoint;
  const ready = Boolean(
    resultMatches &&
    urlMatches &&
    checkpointSelect.value === settings.checkpoint &&
    data.provider?.online &&
    data.provider?.modelAvailable &&
    data.provider?.memory?.eligible &&
    !data.provider?.queueBusy
  );
  document.getElementById('enableCinematicBtn').disabled = !ready || Boolean(settings.enabled) || Boolean(data.testInProgress);
}

async function postImageSettings(endpoint, payload) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {}),
  });
  const data = await response.json();
  if (!response.ok || data.success === false) {
    const error = new Error(data.error || data.provider?.reason || data.testResult?.reason || `Request failed (${response.status}).`);
    error.data = data;
    throw error;
  }
  return data;
}

async function testComfyConnection() {
  const button = document.getElementById('testComfyConnectionBtn');
  button.disabled = true;
  button.textContent = 'Testing...';
  try {
    const data = await postImageSettings('/api/images/test-connection', {
      url: document.getElementById('comfyUrlInput').value.trim(),
    });
    renderImageSettings(data);
    if (!data.success) throw new Error(data.provider?.reason || 'ComfyUI is unavailable.');
  } catch (error) {
    if (error.data) renderImageSettings(error.data);
    const alertBox = document.getElementById('imageSettingsAlert');
    alertBox.className = 'alert alert-danger';
    alertBox.textContent = error.message;
  } finally {
    button.disabled = false;
    button.textContent = 'Test ComfyUI';
  }
}

async function testComfyModel() {
  const button = document.getElementById('testComfyModelBtn');
  const payload = {
    url: document.getElementById('comfyUrlInput').value.trim(),
    checkpoint: document.getElementById('comfyCheckpointSelect').value,
  };
  button.disabled = true;
  button.innerHTML = '<span class="spinner-border spinner-border-sm me-1" role="status"></span> Loading model and generating...';
  document.getElementById('comfyLoadState').textContent = 'Generation test running...';
  const poll = setInterval(loadImageSettings, 3000);
  try {
    const data = await postImageSettings('/api/images/test-model', payload);
    renderImageSettings(data);
  } catch (error) {
    if (error.data) renderImageSettings(error.data);
    const alertBox = document.getElementById('imageSettingsAlert');
    alertBox.className = 'alert alert-danger';
    alertBox.textContent = error.message;
  } finally {
    clearInterval(poll);
    button.disabled = false;
    button.innerHTML = '<i class="bi bi-image me-1"></i> Test Model (generate image)';
    loadImageSettings();
  }
}

async function enableCinematicGeneration() {
  const button = document.getElementById('enableCinematicBtn');
  button.disabled = true;
  try {
    renderImageSettings(await postImageSettings('/api/images/enable'));
  } catch (error) {
    if (error.data) renderImageSettings(error.data);
    const alertBox = document.getElementById('imageSettingsAlert');
    alertBox.className = 'alert alert-danger';
    alertBox.textContent = error.message;
  }
}

async function disableCinematicGeneration() {
  const button = document.getElementById('disableCinematicBtn');
  button.disabled = true;
  try {
    renderImageSettings(await postImageSettings('/api/images/disable'));
  } catch (error) {
    const alertBox = document.getElementById('imageSettingsAlert');
    alertBox.className = 'alert alert-danger';
    alertBox.textContent = error.message;
  } finally {
    button.disabled = false;
  }
}

/**
 * Fetch engine readiness and RAM from backend
 */
async function fetchSystemStatus() {
  try {
    const res = await fetch('/api/status');
    const data = await res.json();

    // RAM indicator
    const ramStat = document.getElementById('ramStat');
    if (data.system) {
      ramStat.innerText = `${data.system.freeRamGB} GB free`;
      const ramPill = document.getElementById('ramPill');
      if (data.system.isMemoryLow) {
        ramPill.className = 'engine-pill border-danger text-danger';
      } else {
        ramPill.className = 'engine-pill';
      }
    }

    // Ollama indicator
    const ollamaStat = document.getElementById('ollamaStat');
    if (data.tools && data.tools.ollama) {
      if (data.tools.ollama.online) {
        ollamaStat.innerText = data.tools.ollama.hasModel ? 'llama3.2:1b' : 'Online';
        ollamaStat.className = 'text-success';
      } else {
        ollamaStat.innerText = 'Offline (Story Engine Active)';
        ollamaStat.className = 'text-body-secondary';
      }
    }

    const imageStat = document.getElementById('imageStat');
    const imagePill = document.getElementById('imagePill');
    if (data.tools && data.tools.images && imageStat && imagePill) {
      const state = data.tools.images.comfyui;
      if (data.tools.images.defaultProvider === 'cinematic_storybook' || data.tools.images.cinematicStorybookAvailable) {
        imageStat.innerText = 'Storybook Engine Ready';
        imageStat.className = 'text-success';
        imagePill.title = 'Cinematic Storybook Studio Engine: 100% offline, hand-painted art, zero RAM crashes';
      } else {
        imageStat.innerText = data.tools.images.localImageGenerationEnabled
          ? 'ComfyUI Ready'
          : !state.online ? 'ComfyUI offline'
            : !state.memory?.eligible ? 'Low RAM'
              : !state.modelAvailable ? 'Model setup'
                : !state.hardwareTestPassed ? 'Model test required'
                  : state.enabled ? 'Provider not ready' : 'Ready to enable';
        imageStat.className = data.tools.images.localImageGenerationEnabled ? 'text-success' : 'text-warning';
        imagePill.title = state.reason || 'Local illustration provider status';
      }
    }

    // Piper indicator
    const piperStat = document.getElementById('piperStat');
    if (data.tools && data.tools.piper) {
      const languages = data.tools.piper.voices || [];
      piperStat.innerText = data.tools.piper.installed ? `Online (${languages.join('/').toUpperCase()})` : 'Missing';
      piperStat.className = data.tools.piper.installed ? 'text-success' : 'text-danger';
      const gujaratiRadio = document.getElementById('langGu');
      if (gujaratiRadio) {
        gujaratiRadio.disabled = !languages.includes('gu');
        const gujaratiLabel = document.querySelector('label[for="langGu"] small');
        if (gujaratiLabel && !languages.includes('gu')) gujaratiLabel.innerText = 'Voice unavailable';
      }
    }

    // FFmpeg indicator
    const ffmpegStat = document.getElementById('ffmpegStat');
    if (data.tools && data.tools.ffmpeg) {
      ffmpegStat.innerText = data.tools.ffmpeg.installed ? 'Ready (9:16 H.264)' : 'Missing';
      ffmpegStat.className = data.tools.ffmpeg.installed ? 'text-success' : 'text-danger';
    }
  } catch (err) {
    console.warn('Status check failed:', err);
  }
}

/**
 * Submit job to backend queue
 */
async function handleFormSubmit(e) {
  e.preventDefault();

  const topic = document.getElementById('topicInput').value.trim();
  const language = document.querySelector('input[name="language"]:checked').value;
  const category = document.getElementById('categorySelect').value;
  const artStyle = document.getElementById('styleSelect').value;
  const durationSec = document.getElementById('durationSelect').value;
  const characterChoice = document.getElementById('characterSelect').value;
  const enableSubtitles = document.getElementById('subtitlesToggle').checked;
  const subtitleFontSize = parseInt(document.getElementById('subtitleSizeSelect').value, 10);
  const imageProvider = document.getElementById('imageProviderSelect').value;

  if (!topic) return;

  const btn = document.getElementById('generateBtn');
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-border spinner-border-sm" role="status"></span> Submitting Production...`;

  try {
    const res = await fetch('/api/create-short', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        topic,
        language,
        category,
        artStyle,
        imageProvider,
        subtitleFontSize,
        durationSec,
        characterChoice,
        enableSubtitles,
      }),
    });

    const data = await res.json();
    if (data.success && data.job) {
      activeJobId = data.job.id;

      // Show progress card, hide results & empty state
      document.getElementById('emptyStateCard').style.display = 'none';
      document.getElementById('resultCard').style.display = 'none';
      document.getElementById('progressCard').style.display = 'block';

      startPolling(activeJobId);
    } else {
      alert('Error creating job: ' + (data.error || 'Unknown error'));
      btn.disabled = false;
      btn.innerHTML = `<i class="bi bi-play-circle-fill fs-5"></i> <span>Generate Storybook Short</span>`;
    }
  } catch (err) {
    alert('Failed to connect to server: ' + err.message);
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-play-circle-fill fs-5"></i> <span>Generate Storybook Short</span>`;
  }
}

/**
 * Poll job status until complete or failed
 */
function startPolling(jobId) {
  if (pollTimer) clearInterval(pollTimer);

  pollTimer = setInterval(async () => {
    try {
      const res = await fetch(`/api/jobs/${jobId}`);
      if (!res.ok) return;

      const job = await res.json();
      updateProgressUi(job);

      if (job.status === 'COMPLETED') {
        clearInterval(pollTimer);
        onJobCompleted(job);
      } else if (job.status === 'FAILED') {
        clearInterval(pollTimer);
        onJobFailed(job);
      }
    } catch (e) {
      console.warn('Poll error:', e);
    }
  }, 1000);
}

/**
 * Update the 5-step progress UI
 */
function updateProgressUi(job) {
  const percent = job.progressPercent || 0;
  document.getElementById('mainProgressBar').style.width = `${percent}%`;
  document.getElementById('progressPercentBadge').innerText = `${percent}%`;
  document.getElementById('stepDescription').innerText = job.stepDescription || 'Processing...';

  const currentStep = job.currentStep || 0;
  for (let i = 1; i <= 5; i++) {
    const el = document.getElementById(`step_${i}`);
    if (!el) continue;
    el.className = 'col';

    if (i < currentStep) {
      el.classList.add('step-done');
    } else if (i === currentStep) {
      el.classList.add('step-active');
    }
  }
}

/**
 * Job Completed: Update UI, Video Player, and Story Editor
 */
function onJobCompleted(job) {
  const btn = document.getElementById('generateBtn');
  btn.disabled = false;
  btn.innerHTML = `<i class="bi bi-play-circle-fill fs-5"></i> <span>Produce Another Short</span>`;

  document.getElementById('progressCard').style.display = 'none';
  document.getElementById('resultCard').style.display = 'block';

  currentStory = job.story;

  // Set Title & Video Source
  document.getElementById('resultTitle').innerText = job.story ? job.story.title : job.topic;
  document.getElementById('durationBadge').innerText = `~${job.durationSec}s`;

  const videoPlayer = document.getElementById('videoPlayer');
  const videoSource = document.getElementById('videoSource');
  videoSource.src = job.videoUrl + '?t=' + Date.now();
  videoPlayer.load();

  // Set Download link
  const downloadBtn = document.getElementById('downloadBtn');
  downloadBtn.href = job.videoUrl;
  downloadBtn.setAttribute('download', `${(job.story?.title || 'cartoon_short').replace(/[^a-zA-Z0-9_-]/g, '_')}.mp4`);

  // Character Tags in Header
  if (job.story && job.story.characters) {
    const names = job.story.characters.map((c) => c.name || c.type).join(' & ');
    document.getElementById('charactersTag').innerText = `Featuring: ${names}`;
  }

  // Render Scene breakdown in Section D
  renderSceneBreakdown(job);

  // Render Story & Scene Editor in Tab 2
  renderEditorTab(job);

  // Refresh history list
  loadProductionHistory();
}

/**
 * Render scene breakdown in Preview section
 */
function renderSceneBreakdown(job) {
  const container = document.getElementById('scenesContainer');
  container.innerHTML = '';

  if (job.story && job.story.scenes) {
    job.story.scenes.forEach((s, idx) => {
      const card = document.createElement('div');
      card.className = 'scene-card-preview';

      const thumbUrl = `/output/${job.id}/scene_${idx + 1}.png`;
      const audioUrl = `/output/${job.id}/scene_${idx + 1}_paced.wav`;

      card.innerHTML = `
        <img src="${thumbUrl}" alt="Scene ${idx + 1}" class="scene-thumb-preview shadow-sm" onerror="this.style.visibility='hidden'">
        <div class="flex-grow-1">
          <div class="d-flex align-items-center justify-content-between mb-1">
            <span class="badge bg-warning-subtle text-warning">Scene ${idx + 1} (${s.setting || 'clearing'})</span>
            <span class="badge bg-secondary-subtle text-body-secondary">${s.imageProvider === 'comfyui' ? 'ComfyUI artwork' : 'Legacy vector (not AI)'}</span>
            <span class="badge bg-secondary-subtle text-body-secondary">${(s.duration || 5.0).toFixed(1)}s</span>
          </div>
          <p class="small mb-2 text-body">${s.narration}</p>
          <audio controls preload="none" class="w-100" style="height: 28px;">
            <source src="${audioUrl}" type="audio/wav">
          </audio>
          ${s.imageProvider === 'comfyui' ? `<button class="btn btn-sm btn-outline-warning mt-2" onclick="regenerateSceneImage('${job.id}', ${idx + 1}, this)"><i class="bi bi-arrow-repeat me-1"></i>Regenerate image & video</button>` : ''}
        </div>
      `;
      container.appendChild(card);
    });
  }
}

async function regenerateSceneImage(jobId, sceneNumber, button) {
  button.disabled = true;
  button.innerHTML = '<span class="spinner-border spinner-border-sm me-1"></span> Regenerating scene and video...';
  try {
    const res = await fetch(`/api/jobs/${jobId}/scenes/${sceneNumber}/regenerate-image`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok || !data.success) throw new Error(data.error || 'Scene image regeneration failed.');
    onJobCompleted(data.job);
  } catch (error) {
    alert(error.message);
    button.disabled = false;
    button.innerHTML = '<i class="bi bi-arrow-repeat me-1"></i>Regenerate image & video';
  }
}

/**
 * Render Cast and Scene details in Story Editor Tab
 */
function renderEditorTab(job) {
  const emptyState = document.getElementById('editorEmptyState');
  const editorContent = document.getElementById('editorContent');
  if (!emptyState || !editorContent) return;

  emptyState.style.display = 'none';
  editorContent.style.display = 'block';

  // Render Cast Cards
  const castContainer = document.getElementById('castContainer');
  castContainer.innerHTML = '';
  if (job.story && job.story.characters) {
    job.story.characters.forEach((c) => {
      const col = document.createElement('div');
      col.className = 'col-md-6';
      const emojiMap = { monkey: '🐒', rabbit: '🐰', fox: '🦊', bear: '🐻', boy: '👦', girl: '👧' };
      const icon = emojiMap[c.type] || '✨';

      col.innerHTML = `
        <div class="cast-card">
          <div class="cast-avatar-icon">${icon}</div>
          <div>
            <h6 class="fw-bold mb-0">${c.name || 'Hero'}</h6>
            <span class="badge bg-secondary-subtle text-body-secondary text-capitalize">${c.type}</span>
            <p class="small text-body-secondary mt-2 mb-0">${(job.story.characterBible || []).find((ref) => ref.id === c.id)?.description || ''}</p>
          </div>
        </div>
      `;
      castContainer.appendChild(col);
    });
  }

  // Render Scene Timeline Script
  const timeline = document.getElementById('editorScenesTimeline');
  timeline.innerHTML = '';
  if (job.story && job.story.scenes) {
    job.story.scenes.forEach((s, idx) => {
      const card = document.createElement('div');
      card.className = 'editor-timeline-card';
      const thumbUrl = `/output/${job.id}/scene_${idx + 1}.png`;

      card.innerHTML = `
        <div class="d-flex gap-3 align-items-start">
          <img src="${thumbUrl}" alt="Scene ${idx + 1}" class="scene-thumb-preview" style="width: 80px; height: 142px;">
          <div class="flex-grow-1">
            <div class="d-flex align-items-center justify-content-between mb-2">
              <h6 class="fw-bold mb-0 text-warning">Scene ${idx + 1}: ${s.setting || 'forest'}</h6>
              <div>
                <span class="badge bg-dark border border-secondary-subtle text-secondary me-1">Camera: ${s.cameraDirection || 'pan_right'}</span>
                <span class="badge bg-secondary-subtle text-body">${(s.duration || 5.0).toFixed(1)}s</span>
              </div>
            </div>
            <div class="mb-2">
              <label class="form-label small fw-semibold text-secondary mb-1">Narration Dialogue:</label>
              <textarea class="form-control form-control-sm" rows="2" readonly>${s.narration}</textarea>
            </div>
            <div class="small text-body-secondary">
              <strong>Characters & Poses:</strong> ${(s.characterActions || []).map((a) => `${a.characterType} (${a.pose}, ${a.mood})`).join(' • ')}
            </div>
          </div>
        </div>
      `;
      timeline.appendChild(card);
    });
  }
}

/**
 * Trigger story script regeneration
 */
async function triggerRegenerateStory() {
  if (!activeJobId) {
    alert('Please create a video first.');
    return;
  }

  const btn = document.getElementById('regenerateStoryBtn');
  btn.disabled = true;
  btn.innerHTML = `<span class="spinner-border spinner-border-sm me-1"></span> Regenerating...`;

  try {
    const res = await fetch(`/api/jobs/${activeJobId}/regenerate-story`, { method: 'POST' });
    const data = await res.json();
    if (data.success && data.story) {
      alert('Story regenerated! You can produce the updated video from Create Video.');
      renderEditorTab({ id: activeJobId, story: data.story });
    } else {
      alert('Regeneration failed: ' + (data.error || 'Unknown error'));
    }
  } catch (err) {
    alert('Failed to regenerate: ' + err.message);
  } finally {
    btn.disabled = false;
    btn.innerHTML = `<i class="bi bi-arrow-repeat me-1"></i> Regenerate Story Script`;
  }
}

/**
 * Load Production History Gallery
 */
async function loadProductionHistory() {
  const grid = document.getElementById('historyGrid');
  if (!grid) return;

  try {
    const res = await fetch('/api/jobs');
    const jobs = await res.json();

    const completed = jobs.filter((j) => j.status === 'COMPLETED');
    if (completed.length === 0) {
      grid.innerHTML = `
        <div class="col-12 text-center py-5 text-body-secondary">
          <i class="bi bi-inbox fs-1 mb-2"></i>
          <p>No previous productions found yet.</p>
        </div>
      `;
      return;
    }

    grid.innerHTML = '';
    completed.forEach((j) => {
      const col = document.createElement('div');
      col.className = 'col-md-6 col-lg-4 col-xl-3';

      const thumb = j.thumbnailUrl || (j.story?.scenes?.[0]?.thumbnail) || `/output/${j.id}/scene_1.png`;
      const title = j.story?.title || j.topic;
      const date = new Date(j.completedAt || j.createdAt).toLocaleDateString();

      col.innerHTML = `
        <div class="history-card shadow-sm h-100 d-flex flex-column">
          <div class="history-thumb-wrap">
            <img src="${thumb}" alt="${title}" class="history-thumb-img" onerror="this.src='/placeholder.png'">
          </div>
          <div class="p-3 d-flex flex-column flex-grow-1 justify-content-between">
            <div>
              <div class="d-flex align-items-center justify-content-between mb-1">
                <span class="badge bg-warning-subtle text-warning">${j.language.toUpperCase()}</span>
                <small class="text-body-secondary">${date}</small>
              </div>
              <h6 class="fw-bold mb-2 text-truncate" title="${title}">${title}</h6>
            </div>
            <div class="pt-2">
              <a href="${j.videoUrl}" class="btn btn-sm btn-outline-success w-100 fw-bold" download>
                <i class="bi bi-download me-1"></i> Download MP4
              </a>
            </div>
          </div>
        </div>
      `;
      grid.appendChild(col);
    });
  } catch (err) {
    console.warn('History load error:', err);
  }
}

/**
 * Job Failed: Display error
 */
function onJobFailed(job) {
  const btn = document.getElementById('generateBtn');
  btn.disabled = false;
  btn.innerHTML = `<i class="bi bi-play-circle-fill fs-5"></i> <span>Try Again</span>`;
  alert(`Production failed: ${job.error || 'Unknown error'}`);
}
