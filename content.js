(() => {
	const DEFAULTS = {
		showToast: false,
		debug: false
	}

	const LOG_PREFIX = '[gh-auto-rebase]'

	const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

	function fullClick(el) {
		if (!el) return
		const opts = { bubbles: true, cancelable: true, view: window, button: 0 }
		try {
			el.dispatchEvent(new PointerEvent('pointerdown', opts))
		} catch {}
		el.dispatchEvent(new MouseEvent('mousedown', opts))
		try {
			el.dispatchEvent(new PointerEvent('pointerup', opts))
		} catch {}
		el.dispatchEvent(new MouseEvent('mouseup', opts))
		el.click()
	}

	function log(settings, ...args) {
		if (settings && settings.debug) console.log(LOG_PREFIX, ...args)
	}

	function getSettings() {
		return new Promise((resolve) => {
			try {
				chrome.storage.sync.get(DEFAULTS, (s) => resolve({ ...DEFAULTS, ...s }))
			} catch {
				resolve({ ...DEFAULTS })
			}
		})
	}

	function onPrPage() {
		return /^\/[^/]+\/[^/]+\/pull\/\d+/.test(location.pathname)
	}

	function isVisible(el) {
		if (!el) return false
		const rect = el.getBoundingClientRect()
		if (rect.width === 0 || rect.height === 0) return false
		const style = getComputedStyle(el)
		return style.visibility !== 'hidden' && style.display !== 'none'
	}

	function buttonWithText(predicate) {
		const buttons = Array.from(document.querySelectorAll('button, summary, [role="button"]'))
		return (
			buttons.find((b) => {
				const text = (b.textContent || '').replace(/\s+/g, ' ').trim()
				return predicate(text) && isVisible(b)
			}) || null
		)
	}

	function findUpdateBranchButton() {
		return buttonWithText((t) => t === 'Update branch')
	}

	function findRebaseBranchButton() {
		return buttonWithText((t) => t === 'Rebase branch' || /^Rebase branch\b/.test(t))
	}

	function findCaretSibling(mainBtn) {
		if (!mainBtn) return null

		let sibling = mainBtn.nextElementSibling
		while (sibling) {
			if (sibling.matches('button, summary, [role="button"]')) {
				const ah = sibling.getAttribute('aria-haspopup')
				if (ah === 'true' || ah === 'menu' || ah === 'listbox') return sibling
			}
			sibling = sibling.nextElementSibling
		}

		const container =
			mainBtn.closest('[data-component="ButtonGroup"]') ||
			mainBtn.closest('[class*="ButtonGroup"]') ||
			mainBtn.closest('.BtnGroup') ||
			mainBtn.closest('details')
		if (!container) return null

		const haspopup = Array.from(
			container.querySelectorAll('[aria-haspopup="true"], [aria-haspopup="menu"], [aria-haspopup="listbox"]')
		).filter((c) => c !== mainBtn && !mainBtn.contains(c) && !c.contains(mainBtn))
		if (haspopup.length) return haspopup[0]

		const candidates = Array.from(container.querySelectorAll('button, summary')).filter(
			(c) => c !== mainBtn && !mainBtn.contains(c) && !c.contains(mainBtn)
		)
		for (const c of candidates) {
			const label =
				c.getAttribute('aria-label') ||
				c.getAttribute('title') ||
				(c.textContent || '').trim()
			if (label === '' && c.querySelector('svg')) return c
			if (/dropdown|caret|more options/i.test(label)) return c
		}
		return null
	}

	function dumpOpenMenus(settings) {
		const menus = document.querySelectorAll(
			'dialog[open], [role="menu"], [role="listbox"], .ActionList, .SelectMenu-list, .dropdown-menu, ul[aria-labelledby], div[role="dialog"]'
		)
		log(settings, 'open menu candidates:', menus.length)
		menus.forEach((m, i) => {
			if (!isVisible(m)) return
			log(settings, `menu[${i}] tag=${m.tagName} role=${m.getAttribute('role')} html:`, m.outerHTML.slice(0, 600))
		})
	}

	async function clickRebaseMenuItem(settings, timeoutMs = 6000) {
		const start = Date.now()
		let lastDumpAt = 0
		while (Date.now() - start < timeoutMs) {
			const candidates = Array.from(
				document.querySelectorAll(
					'button, [role="menuitem"], [role="menuitemradio"], [role="menuitemcheckbox"], [role="option"], a.SelectMenu-item, li.ActionList-item, li[role], [data-action]'
				)
			)

			const matches = candidates.filter((el) => {
				if (!isVisible(el)) return false
				const text = (el.textContent || '').replace(/\s+/g, ' ').trim()
				if (!/Update with rebase/i.test(text)) return false
				if (/Update with merge/i.test(text)) return false
				return true
			})

			if (matches.length) {
				matches.sort((a, b) => {
					const ta = (a.textContent || '').replace(/\s+/g, ' ').trim()
					const tb = (b.textContent || '').replace(/\s+/g, ' ').trim()
					const aExact = ta === 'Update with rebase' ? 0 : 1
					const bExact = tb === 'Update with rebase' ? 0 : 1
					if (aExact !== bExact) return aExact - bExact

					const aMenu = /menuitem|option/.test(a.getAttribute('role') || '') ? 0 : 1
					const bMenu = /menuitem|option/.test(b.getAttribute('role') || '') ? 0 : 1
					if (aMenu !== bMenu) return aMenu - bMenu

					const ra = a.getBoundingClientRect()
					const rb = b.getBoundingClientRect()
					return rb.width * rb.height - ra.width * ra.height
				})
				log(settings, 'clicking match:', matches[0].outerHTML.slice(0, 300))
				fullClick(matches[0])
				return true
			}

			if (settings.debug && Date.now() - lastDumpAt > 1500) {
				dumpOpenMenus(settings)
				lastDumpAt = Date.now()
			}

			await sleep(150)
		}
		return false
	}

	async function waitForRebaseBranchButton(settings, timeoutMs = 4000) {
		const start = Date.now()
		while (Date.now() - start < timeoutMs) {
			const btn = findRebaseBranchButton()
			if (btn) return btn
			await sleep(150)
		}
		return null
	}

	function showToast(msg) {
		const toast = document.createElement('div')
		toast.textContent = msg
		Object.assign(toast.style, {
			position: 'fixed',
			bottom: '20px',
			right: '20px',
			background: '#1f6feb',
			color: '#fff',
			padding: '10px 14px',
			borderRadius: '6px',
			zIndex: '999999',
			fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
			fontSize: '13px',
			boxShadow: '0 4px 12px rgba(0,0,0,0.3)',
			pointerEvents: 'none'
		})
		document.body.appendChild(toast)
		setTimeout(() => toast.remove(), 2500)
	}

	let inFlight = false
	let lastClickAt = 0
	const COOLDOWN_MS = 30000

	async function tick() {
		if (inFlight) return
		if (!onPrPage()) return

		const settings = await getSettings()

		if (Date.now() - lastClickAt < COOLDOWN_MS) {
			log(settings, 'cooldown active, skipping')
			return
		}

		const directRebase = findRebaseBranchButton()
		if (directRebase) {
			inFlight = true
			try {
				log(settings, 'Rebase branch button visible — clicking directly')
				fullClick(directRebase)
				lastClickAt = Date.now()
				if (settings.showToast) showToast('Rebased branch')
			} finally {
				inFlight = false
			}
			return
		}

		const updateBtn = findUpdateBranchButton()
		if (!updateBtn) {
			log(settings, 'neither Update branch nor Rebase branch visible')
			return
		}

		const caret = findCaretSibling(updateBtn)
		if (!caret) {
			log(settings, 'caret not found next to Update branch')
			return
		}

		inFlight = true
		try {
			log(settings, 'opening dropdown:', caret.outerHTML.slice(0, 200))
			fullClick(caret)
			await sleep(300)
			const menuClicked = await clickRebaseMenuItem(settings)
			if (!menuClicked) {
				log(settings, 'Update with rebase item not found in menu')
				if (settings.debug) dumpOpenMenus(settings)
				document.body.click()
				return
			}

			log(settings, 'selected Update with rebase — waiting for Rebase branch button')
			const confirmBtn = await waitForRebaseBranchButton(settings)
			if (confirmBtn) {
				log(settings, 'clicking Rebase branch:', confirmBtn.outerHTML.slice(0, 200))
				fullClick(confirmBtn)
				lastClickAt = Date.now()
				if (settings.showToast) showToast('Rebased branch')
			} else {
				log(settings, 'no Rebase branch button appeared after menu selection — may be done already')
				lastClickAt = Date.now()
			}
		} catch (err) {
			console.warn(LOG_PREFIX, 'error:', err)
		} finally {
			inFlight = false
		}
	}

	try {
		chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
			if (msg?.type === 'tick') {
				tick().then(() => sendResponse?.({ ok: true }))
				return true
			}
		})
	} catch {}

	const origPush = history.pushState
	const origReplace = history.replaceState
	const onNav = () => setTimeout(tick, 500)
	history.pushState = function () {
		origPush.apply(this, arguments)
		onNav()
	}
	history.replaceState = function () {
		origReplace.apply(this, arguments)
		onNav()
	}
	window.addEventListener('popstate', onNav)
})()
