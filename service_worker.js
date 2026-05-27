const ALARM_NAME = 'gh-auto-rebase-tick'

const DEFAULTS = {
	intervalMs: 30000,
	showToast: false,
	debug: false,
	keepTabsAlive: true
}

const LOG_PREFIX = '[gh-auto-rebase:sw]'

const enabledTabs = new Set()

function getSettings() {
	return new Promise((resolve) => {
		chrome.storage.sync.get(DEFAULTS, (s) => resolve({ ...DEFAULTS, ...s }))
	})
}

function log(settings, ...args) {
	if (settings && settings.debug) console.log(LOG_PREFIX, ...args)
}

async function saveEnabled() {
	await chrome.storage.local.set({ enabledTabs: [...enabledTabs] })
}

async function loadEnabled() {
	const { enabledTabs: arr = [] } = await chrome.storage.local.get({ enabledTabs: [] })
	enabledTabs.clear()
	for (const id of arr) enabledTabs.add(id)
}

async function rescheduleAlarm() {
	const settings = await getSettings()
	const periodInMinutes = settings.intervalMs / 1000 / 60
	await chrome.alarms.clear(ALARM_NAME)
	chrome.alarms.create(ALARM_NAME, { periodInMinutes, delayInMinutes: periodInMinutes })
	log(settings, 'alarm scheduled every', periodInMinutes, 'min')
}

async function tickTab(tabId, settings) {
	if (settings.keepTabsAlive) {
		try {
			await chrome.tabs.update(tabId, { autoDiscardable: false })
		} catch {}
	}
	try {
		await chrome.tabs.sendMessage(tabId, { type: 'tick' })
		return true
	} catch (e) {
		log(settings, 'sendMessage failed on tab', tabId, '— re-injecting')
		try {
			await chrome.scripting.executeScript({ target: { tabId }, files: ['content.js'] })
			await chrome.tabs.sendMessage(tabId, { type: 'tick' })
			return true
		} catch (e2) {
			log(settings, 'inject + retry failed for tab', tabId, e2?.message)
			return false
		}
	}
}

async function tick() {
	const settings = await getSettings()
	await loadEnabled()
	if (enabledTabs.size === 0) {
		log(settings, 'tick - no enabled tabs')
		return
	}
	log(settings, 'tick - enabled tabs:', [...enabledTabs])

	const stillAlive = new Set()
	for (const tabId of enabledTabs) {
		const ok = await tickTab(tabId, settings)
		if (ok) stillAlive.add(tabId)
	}
	if (stillAlive.size !== enabledTabs.size) {
		enabledTabs.clear()
		for (const id of stillAlive) enabledTabs.add(id)
		await saveEnabled()
	}
}

chrome.runtime.onInstalled.addListener(async () => {
	enabledTabs.clear()
	await saveEnabled()
	await rescheduleAlarm()
})

chrome.runtime.onStartup.addListener(async () => {
	enabledTabs.clear()
	await saveEnabled()
	await rescheduleAlarm()
})

chrome.alarms.onAlarm.addListener((alarm) => {
	if (alarm.name === ALARM_NAME) tick()
})

chrome.storage.onChanged.addListener((changes, area) => {
	if (area === 'sync' && changes.intervalMs) rescheduleAlarm()
})

chrome.tabs.onRemoved.addListener(async (tabId) => {
	await loadEnabled()
	if (enabledTabs.delete(tabId)) {
		await saveEnabled()
		try {
			await chrome.tabs.update(tabId, { autoDiscardable: true })
		} catch {}
	}
})

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
	if (!changeInfo.url) return
	const isPr = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(changeInfo.url)
	if (!isPr) {
		await loadEnabled()
		if (enabledTabs.delete(tabId)) {
			await saveEnabled()
			try {
				await chrome.tabs.update(tabId, { autoDiscardable: true })
			} catch {}
		}
	}
})

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	const tabId = msg?.tabId ?? sender?.tab?.id

	if (msg?.type === 'start-tab' && tabId != null) {
		(async () => {
			await loadEnabled()
			enabledTabs.add(tabId)
			await saveEnabled()
			const settings = await getSettings()
			tickTab(tabId, settings)
			sendResponse({ ok: true, running: true })
		})()
		return true
	}

	if (msg?.type === 'stop-tab' && tabId != null) {
		(async () => {
			await loadEnabled()
			enabledTabs.delete(tabId)
			await saveEnabled()
			try {
				await chrome.tabs.update(tabId, { autoDiscardable: true })
			} catch {}
			sendResponse({ ok: true, running: false })
		})()
		return true
	}

	if (msg?.type === 'is-tab-running' && tabId != null) {
		loadEnabled().then(() => sendResponse({ running: enabledTabs.has(tabId) }))
		return true
	}

	if (msg?.type === 'force-tick') {
		tick().then(() => sendResponse({ ok: true }))
		return true
	}
})

rescheduleAlarm()
