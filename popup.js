const DEFAULTS = {
	intervalMs: 30000,
	showToast: false,
	debug: false,
	keepTabsAlive: true
}

const MIN_SEC = 30
const MAX_SEC = 3600

const $ = (id) => document.getElementById(id)

let currentTab = null

function isPrUrl(url) {
	return /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(url || '')
}

function setTabStatus(text, on = false) {
	const el = $('tabStatus')
	el.textContent = text
	el.classList.toggle('on', on)
}

function setButtons({ canStart, canStop }) {
	$('start').disabled = !canStart
	$('stop').disabled = !canStop
}

async function refreshTabState() {
	const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
	currentTab = tab
	if (!tab || !isPrUrl(tab.url)) {
		setTabStatus('Open a GitHub PR to start.', false)
		setButtons({ canStart: false, canStop: false })
		$('runNow').disabled = true
		return
	}
	$('runNow').disabled = false
	const { running } = await new Promise((resolve) =>
		chrome.runtime.sendMessage({ type: 'is-tab-running', tabId: tab.id }, (r) => resolve(r || { running: false }))
	)
	if (running) {
		setTabStatus(`Running on this PR tab`, true)
		setButtons({ canStart: false, canStop: true })
	} else {
		setTabStatus(`Ready. Click Start to enable on this PR.`, false)
		setButtons({ canStart: true, canStop: false })
	}
}

function loadSettings() {
	chrome.storage.sync.get(DEFAULTS, (s) => {
		const merged = { ...DEFAULTS, ...s }
		$('intervalSec').value = Math.round(merged.intervalMs / 1000)
		$('keepTabsAlive').checked = merged.keepTabsAlive
		$('showToast').checked = merged.showToast
		$('debug').checked = merged.debug
	})
}

function flashSaved() {
	const status = $('status')
	status.textContent = 'Saved'
	status.style.opacity = '1'
	setTimeout(() => {
		status.style.opacity = '0'
	}, 800)
}

function saveSettings() {
	const intervalSec = parseInt($('intervalSec').value, 10) || MIN_SEC
	const clamped = Math.max(MIN_SEC, Math.min(MAX_SEC, intervalSec))
	if (clamped !== intervalSec) $('intervalSec').value = clamped
	chrome.storage.sync.set(
		{
			intervalMs: clamped * 1000,
			keepTabsAlive: $('keepTabsAlive').checked,
			showToast: $('showToast').checked,
			debug: $('debug').checked
		},
		flashSaved
	)
}

document.addEventListener('DOMContentLoaded', () => {
	loadSettings()
	refreshTabState()

	for (const id of ['intervalSec', 'keepTabsAlive', 'showToast', 'debug']) {
		$(id).addEventListener('change', saveSettings)
	}

	$('start').addEventListener('click', () => {
		if (!currentTab) return
		chrome.runtime.sendMessage({ type: 'start-tab', tabId: currentTab.id }, () => {
			refreshTabState()
		})
	})

	$('stop').addEventListener('click', () => {
		if (!currentTab) return
		chrome.runtime.sendMessage({ type: 'stop-tab', tabId: currentTab.id }, () => {
			refreshTabState()
		})
	})

	$('runNow').addEventListener('click', () => {
		if (!currentTab) return
		chrome.runtime.sendMessage({ type: 'force-tick', tabId: currentTab.id }, () => {
			const status = $('status')
			status.textContent = 'Ticked'
			status.style.opacity = '1'
			setTimeout(() => {
				status.style.opacity = '0'
			}, 800)
		})
	})
})
