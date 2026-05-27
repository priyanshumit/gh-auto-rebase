const ALARM_NAME = 'gh-auto-rebase-tick'

const DEFAULTS = {
	intervalMs: 30000,
	showToast: false,
	debug: false,
	keepTabsAlive: true
}

const LOG_PREFIX = '[gh-auto-rebase:sw]'

const enabledTabs = new Set()

let enabledTabsLock = Promise.resolve()

function withEnabledTabsLock(fn) {
	const next = enabledTabsLock.then(fn, fn)
	enabledTabsLock = next.then(
		() => undefined,
		() => undefined
	)
	return next
}

function getSettings() {
	return new Promise((resolve) => {
		chrome.storage.sync.get(DEFAULTS, (s) => resolve({ ...DEFAULTS, ...s }))
	})
}

function log(settings, ...args) {
	if (settings && settings.debug) console.log(LOG_PREFIX, ...args)
}

async function loadEnabledRaw() {
	const { enabledTabs: arr = [] } = await chrome.storage.local.get({ enabledTabs: [] })
	enabledTabs.clear()
	for (const id of arr) enabledTabs.add(id)
}

async function saveEnabledRaw() {
	await chrome.storage.local.set({ enabledTabs: [...enabledTabs] })
}

async function readEnabled() {
	return withEnabledTabsLock(async () => {
		await loadEnabledRaw()
		return [...enabledTabs]
	})
}

async function setEnabled(tabId, on) {
	return withEnabledTabsLock(async () => {
		await loadEnabledRaw()
		if (on) enabledTabs.add(tabId)
		else enabledTabs.delete(tabId)
		await saveEnabledRaw()
	})
}

async function hasEnabled(tabId) {
	return withEnabledTabsLock(async () => {
		await loadEnabledRaw()
		return enabledTabs.has(tabId)
	})
}

async function removeManyEnabled(tabIds) {
	return withEnabledTabsLock(async () => {
		if (!tabIds.length) return []
		await loadEnabledRaw()
		const actuallyRemoved = []
		for (const id of tabIds) {
			if (enabledTabs.delete(id)) actuallyRemoved.push(id)
		}
		if (actuallyRemoved.length) await saveEnabledRaw()
		return actuallyRemoved
	})
}

async function restoreAutoDiscardable(tabId) {
	try {
		await chrome.tabs.update(tabId, { autoDiscardable: true })
	} catch {}
}

async function rescheduleAlarm() {
	const settings = await getSettings()
	const periodInMinutes = settings.intervalMs / 1000 / 60
	await chrome.alarms.clear(ALARM_NAME)
	chrome.alarms.create(ALARM_NAME, { periodInMinutes, delayInMinutes: periodInMinutes })
	log(settings, 'alarm scheduled every', periodInMinutes, 'min')
}

async function ensureAlarm() {
	const a = await chrome.alarms.get(ALARM_NAME)
	if (!a) await rescheduleAlarm()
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
	} catch {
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
	const snapshot = await readEnabled()
	if (snapshot.length === 0) {
		log(settings, 'tick - no enabled tabs')
		return
	}
	log(settings, 'tick - enabled tabs:', snapshot)

	const dead = []
	for (const tabId of snapshot) {
		const ok = await tickTab(tabId, settings)
		if (!ok) dead.push(tabId)
	}

	if (dead.length) {
		const removed = await removeManyEnabled(dead)
		for (const id of removed) await restoreAutoDiscardable(id)
	}
}

chrome.runtime.onInstalled.addListener(async () => {
	await withEnabledTabsLock(async () => {
		enabledTabs.clear()
		await saveEnabledRaw()
	})
	await rescheduleAlarm()
})

chrome.runtime.onStartup.addListener(async () => {
	await withEnabledTabsLock(async () => {
		enabledTabs.clear()
		await saveEnabledRaw()
	})
	await rescheduleAlarm()
})

chrome.alarms.onAlarm.addListener((alarm) => {
	if (alarm.name === ALARM_NAME) tick()
})

chrome.storage.onChanged.addListener((changes, area) => {
	if (area === 'sync' && changes.intervalMs) rescheduleAlarm()
})

chrome.tabs.onRemoved.addListener(async (tabId) => {
	const removed = await removeManyEnabled([tabId])
	for (const id of removed) await restoreAutoDiscardable(id)
})

chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
	if (!changeInfo.url) return
	const isPr = /^https:\/\/github\.com\/[^/]+\/[^/]+\/pull\/\d+/.test(changeInfo.url)
	if (isPr) return
	const removed = await removeManyEnabled([tabId])
	for (const id of removed) await restoreAutoDiscardable(id)
})

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
	const tabId = msg?.tabId ?? sender?.tab?.id

	if (msg?.type === 'start-tab' && tabId != null) {
		;(async () => {
			await setEnabled(tabId, true)
			const settings = await getSettings()
			tickTab(tabId, settings)
			sendResponse({ ok: true, running: true })
		})()
		return true
	}

	if (msg?.type === 'stop-tab' && tabId != null) {
		;(async () => {
			await setEnabled(tabId, false)
			await restoreAutoDiscardable(tabId)
			sendResponse({ ok: true, running: false })
		})()
		return true
	}

	if (msg?.type === 'is-tab-running' && tabId != null) {
		hasEnabled(tabId).then((running) => sendResponse({ running }))
		return true
	}

	if (msg?.type === 'force-tick') {
		;(async () => {
			const settings = await getSettings()
			if (tabId != null) {
				await tickTab(tabId, settings)
			} else {
				await tick()
			}
			sendResponse({ ok: true })
		})()
		return true
	}
})

ensureAlarm()
