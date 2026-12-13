<script>
	import { tick } from "svelte";
	import { resourceSurfaceClass } from "../utils/siteLinks.js";
	import { pageShortcuts, generalShortcuts } from "../utils/shortcuts.js";
	import { siteResourceGroups, siteResourceForHref } from "../data/guidedPlannerData.js";
	import QuickJumpPalette from "./QuickJumpPalette.svelte";
	import Icon from "./ReferenceIcon.svelte";
	import SiteResourceDirectory from "./SiteResourceDirectory.svelte";

	let {
		authEnabled = false,
		authUser = null,
		authEmail = "",
		authMessage = "",
		authAccessDebug = "",
		authLoading = false,
		authAccessAllowed = false,
		authAccessLoading = false,
		authAccessChecked = false,
		onAuthEmailInput = () => {},
		onUpdateUsername = async () => {},
		onSendMagicLink = () => {},
		onLogout = () => {},
		onQuickJump = () => {},
		currentPath = "/",
	} = $props();

	const NAV_PAGE_COUNT = siteResourceGroups.reduce((count, group) => count + group.items.filter(item => !item.disabled).length, 0);
	const REDDIT_URL = "https://old.reddit.com/r/civmoddingcentral/";
	const DISCORD_URL = "https://discord.gg/yf8jUXf";

	let userOpen = $state(false);
	let helpOpen = $state(false);
	let navMenuOpen = $state(false);
	let navMenuTop = $state(0);
	let navTriggerEl = $state();
	let usernameInput = $state("");
	let usernameSaving = $state(false);
	let userWrapEl = $state();
	let helpWrapEl = $state();
	let navWrapEl = $state();

	let navbar;
	let panelTop = $state(0);
	let panelRight = $state(0);
	let returnFocus;
	const resourcePath = $derived(currentPath === "/unit-flag-previewer" ? "/ui-screen-viewer" :
		currentPath.startsWith("/modded-civs-pedia/") ? "/modded-civs-pedia" : currentPath);
	const resource = $derived(siteResourceForHref(resourcePath));

	$effect(() => {
		currentPath;
		closeAll();
	});

	function closeAll() {
		helpOpen = userOpen = false;
		closeNavMenus();
	}

	function positionPanel() {
		const rect = navbar.getBoundingClientRect();
		panelTop = Math.max(10, Math.min(rect.bottom + 8, innerHeight - 210));
		panelRight = Math.max(10, innerWidth - rect.right);
	}

	function dismissPanel() {
		closeAll();
		returnFocus?.focus({ preventScroll: true });
	}

	async function togglePanel(help) {
		if (help ? helpOpen : userOpen) return dismissPanel();
		closeAll();
		if (!document.activeElement?.closest(".nav-panel")) returnFocus = document.activeElement;
		positionPanel();
		helpOpen = help;
		userOpen = !help;
		await tick();
		const wrap = help ? helpWrapEl : userWrapEl;
		(wrap?.querySelector("input") || wrap?.querySelector(".panel-close"))?.focus({ preventScroll: true });
	}

	$effect(() => {
		authUser?.username;
		if (!usernameSaving) {
			usernameInput = String(authUser?.username || "");
		}
	});

	function isTypingTarget(target) {
		return Boolean(target?.closest?.("input, textarea, select, [contenteditable='true']"));
	}

	function updateNavMenuPosition() {
		navMenuTop = navWrapEl.getBoundingClientRect().bottom + 12;
	}

	function openNavMenu() {
		navMenuOpen = true;
		userOpen = false;
		helpOpen = false;
		updateNavMenuPosition();
	}

	function closeNavMenus() {
		navMenuOpen = false;
	}

	function dismissNavMenu() {
		closeNavMenus();
		navTriggerEl.focus();
	}

	function toggleNavMenu() {
		if (navMenuOpen) {
			closeNavMenus();
			return;
		}

		openNavMenu();
	}

	function handleNavShellFocusOut(event) {
		const nextTarget = event.relatedTarget;
		if (!nextTarget || navWrapEl.contains(nextTarget)) {
			return;
		}
		closeNavMenus();
	}

	function handleWindowKeyDown(event) {
		if (event.defaultPrevented || event.isComposing || event.altKey || event.ctrlKey || event.metaKey ||
			document.querySelector("dialog[open], .quick-jump-overlay")) return;
		if (event.key === "Escape" && (userOpen || helpOpen || navMenuOpen)) {
			event.preventDefault();
			event.stopImmediatePropagation();
			if (navMenuOpen) dismissNavMenu();
			else dismissPanel();
			return;
		}
		if (isTypingTarget(event.target) || event.repeat) return;
		if (["/", "f", "[", "]"].includes(event.key.toLowerCase())) closeAll();
		if (event.key === "?" && currentPath === "/dds-converter") {
			closeAll();
			return;
		}
		if (event.key === "?" || (event.key.toLowerCase() === "u" && !event.shiftKey)) {
			event.preventDefault();
			togglePanel(event.key === "?");
		}
	}

	function handleWindowClick(event) {
		const target = event.target;
		if (userOpen && userWrapEl && !userWrapEl.contains(target)) {
			userOpen = false;
		}
		if (helpOpen && helpWrapEl && !helpWrapEl.contains(target)) {
			helpOpen = false;
		}
		if (navWrapEl && !navWrapEl.contains(target)) {
			closeNavMenus();
		}
	}

	function handleWindowViewportChange() {
		if (helpOpen || userOpen) positionPanel();
		if (navMenuOpen) {
			updateNavMenuPosition();
		}
	}

	async function handleUsernameSave() {
		if (!authUser) {
			return;
		}

		usernameSaving = true;
		try {
			await onUpdateUsername(String(usernameInput || "").trim());
		} finally {
			usernameSaving = false;
		}
	}
</script>

<svelte:window onkeydowncapture={handleWindowKeyDown} onclick={handleWindowClick} onresize={handleWindowViewportChange} onscroll={handleWindowViewportChange} />

{#snippet shortcuts(title, keys)}
	<section>
		<h3>{title}</h3>
		<ul class="help-list">
			{#each keys as [key, description]}
				<li><span>{description}</span><kbd>{key}</kbd></li>
			{/each}
		</ul>
	</section>
{/snippet}

<header bind:this={navbar} class={"navbar " + resourceSurfaceClass(resourcePath)}
	style:--panel-top={panelTop + "px"} style:--panel-right={panelRight + "px"}>
	<div class="brand inline">
		<a href="/" class="brand-link inline">
			<img class="brand-logo" src="/brand/cmc-navbar-logo.jpg" alt="Civ Modding Central logo" width="100" height="100" />
		</a>
		<div>
			<p class="brand-overline uppercase">Community Web Hub</p>
			<p class="brand-title">Civ Modding Central</p>
		</div>
	</div>

	<div class="nav-tools inline">
		<div class="page-nav-shell relative" bind:this={navWrapEl} role="group" aria-label="Tool navigation" onfocusout={handleNavShellFocusOut}>
			<button
				type="button"
				class={`nav-menu-trigger nav-menu-trigger-primary ${navMenuOpen ? "is-open" : ""}`}
				aria-expanded={navMenuOpen ? "true" : "false"}
				aria-controls="primary-navigation"
				bind:this={navTriggerEl}
				onclick={toggleNavMenu}
			>
				<span class="nav-menu-text">
					<span class="nav-menu-label">Browse All Tools & Resources</span>
					<span class="nav-menu-copy">{siteResourceGroups.length} Groups, {NAV_PAGE_COUNT} Pages</span>
				</span>
				<Icon name={navMenuOpen ? "up" : "down"} size={18} />
			</button>

			<nav id="primary-navigation" class="page-nav" class:is-open={navMenuOpen} style:--page-nav-top={navMenuTop + "px"} aria-label="Primary navigation">
				{#if navMenuOpen}
					<div class="page-nav-header">
						<p class="nav-group-panel-kicker">Your full civ modding toolkit</p>
						<span class="nav-start">
							New here? Try the <a href="/template-generators?generator=civilization-starter" onclick={closeNavMenus}>Civilization Starter</a>
						</span>
						<button type="button" class="nav-close" aria-label="Close tools and resources" onclick={dismissNavMenu}>
							<Icon name="close" size={20} />
						</button>
					</div>
					<div class="page-nav-sections">
						<SiteResourceDirectory groups={siteResourceGroups} compact {currentPath} onNavigate={closeNavMenus} />
					</div>
				{/if}
			</nav>
		</div>

		<div class="nav-actions inline">
			<QuickJumpPalette {currentPath} onOpen={closeAll} onJump={onQuickJump} />

			<a class="social-trigger" href={REDDIT_URL} aria-label="Reddit" title="Reddit" target="_blank" rel="noopener noreferrer">
				<svg class="social-icon" viewBox="0 0 512 512" aria-hidden="true">
					<path
						d="M0 256C0 114.6 114.6 0 256 0S512 114.6 512 256 397.4 512 256 512L37.1 512c-13.7 0-20.5-16.5-10.9-26.2L75 437C28.7 390.7 0 326.7 0 256zM349.6 153.6c23.6 0 42.7-19.1 42.7-42.7s-19.1-42.7-42.7-42.7c-20.6 0-37.8 14.6-41.8 34-34.5 3.7-61.4 33-61.4 68.4l0 .2c-37.5 1.6-71.8 12.3-99 29.1-10.1-7.8-22.8-12.5-36.5-12.5-33 0-59.8 26.8-59.8 59.8 0 24 14.1 44.6 34.4 54.1 2 69.4 77.6 125.2 170.6 125.2s168.7-55.9 170.6-125.3c20.2-9.6 34.1-30.2 34.1-54 0-33-26.8-59.8-59.8-59.8-13.7 0-26.3 4.6-36.4 12.4-27.4-17-62.1-27.7-100-29.1l0-.2c0-25.4 18.9-46.5 43.4-49.9 4.4 18.8 21.3 32.8 41.5 32.8l.1 .2zM177.1 246.9c16.7 0 29.5 17.6 28.5 39.3s-13.5 29.6-30.3 29.6-31.4-8.8-30.4-30.5 15.4-38.3 32.1-38.3l.1-.1zm190.1 38.3c1 21.7-13.7 30.5-30.4 30.5s-29.3-7.9-30.3-29.6 11.8-39.3 28.5-39.3 31.2 16.6 32.1 38.3l.1 .1zm-48.1 56.7c-10.3 24.6-34.6 41.9-63 41.9s-52.7-17.3-63-41.9c-1.2-2.9 .8-6.2 3.9-6.5 18.4-1.9 38.3-2.9 59.1-2.9s40.7 1 59.1 2.9c3.1 .3 5.1 3.6 3.9 6.5z"
					/>
				</svg>
			</a>

			<a class="social-trigger" href={DISCORD_URL} aria-label="Discord" title="Discord" target="_blank" rel="noopener noreferrer">
				<svg class="social-icon" viewBox="0 0 640 640" aria-hidden="true">
					<path
						d="M524.5 133.8C524.3 133.5 524.1 133.2 523.7 133.1C485.6 115.6 445.3 103.1 404 96C403.6 95.9 403.2 96 402.9 96.1C402.6 96.2 402.3 96.5 402.1 96.9C396.6 106.8 391.6 117.1 387.2 127.5C342.6 120.7 297.3 120.7 252.8 127.5C248.3 117 243.3 106.8 237.7 96.9C237.5 96.6 237.2 96.3 236.9 96.1C236.6 95.9 236.2 95.9 235.8 95.9C194.5 103 154.2 115.5 116.1 133C115.8 133.1 115.5 133.4 115.3 133.7C39.1 247.5 18.2 358.6 28.4 468.2C28.4 468.5 28.5 468.7 28.6 469C28.7 469.3 28.9 469.4 29.1 469.6C73.5 502.5 123.1 527.6 175.9 543.8C176.3 543.9 176.7 543.9 177 543.8C177.3 543.7 177.7 543.4 177.9 543.1C189.2 527.7 199.3 511.3 207.9 494.3C208 494.1 208.1 493.8 208.1 493.5C208.1 493.2 208.1 493 208 492.7C207.9 492.4 207.8 492.2 207.6 492.1C207.4 492 207.2 491.8 206.9 491.7C191.1 485.6 175.7 478.3 161 469.8C160.7 469.6 160.5 469.4 160.3 469.2C160.1 469 160 468.6 160 468.3C160 468 160 467.7 160.2 467.4C160.4 467.1 160.5 466.9 160.8 466.7C163.9 464.4 167 462 169.9 459.6C170.2 459.4 170.5 459.2 170.8 459.2C171.1 459.2 171.5 459.2 171.8 459.3C268 503.2 372.2 503.2 467.3 459.3C467.6 459.2 468 459.1 468.3 459.1C468.6 459.1 469 459.3 469.2 459.5C472.1 461.9 475.2 464.4 478.3 466.7C478.5 466.9 478.7 467.1 478.9 467.4C479.1 467.7 479.1 468 479.1 468.3C479.1 468.6 479 468.9 478.8 469.2C478.6 469.5 478.4 469.7 478.2 469.8C463.5 478.4 448.2 485.7 432.3 491.6C432.1 491.7 431.8 491.8 431.6 492C431.4 492.2 431.3 492.4 431.2 492.7C431.1 493 431.1 493.2 431.1 493.5C431.1 493.8 431.2 494 431.3 494.3C440.1 511.3 450.1 527.6 461.3 543.1C461.5 543.4 461.9 543.7 462.2 543.8C462.5 543.9 463 543.9 463.3 543.8C516.2 527.6 565.9 502.5 610.4 469.6C610.6 469.4 610.8 469.2 610.9 469C611 468.8 611.1 468.5 611.1 468.2C623.4 341.4 590.6 231.3 524.2 133.7zM222.5 401.5C193.5 401.5 169.7 374.9 169.7 342.3C169.7 309.7 193.1 283.1 222.5 283.1C252.2 283.1 275.8 309.9 275.3 342.3C275.3 375 251.9 401.5 222.5 401.5zM417.9 401.5C388.9 401.5 365.1 374.9 365.1 342.3C365.1 309.7 388.5 283.1 417.9 283.1C447.6 283.1 471.2 309.9 470.7 342.3C470.7 375 447.5 401.5 417.9 401.5z"
					/>
				</svg>
			</a>

			<div class="user-wrap relative" bind:this={userWrapEl}>
				<button
					type="button"
					class="user-trigger"
					aria-label="User menu"
					aria-haspopup="dialog"
					aria-expanded={userOpen}
					onclick={() => togglePanel(false)}
				>
					<svg class="user-icon" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2" fill="none" aria-hidden="true">
						<path d="M18 20a6 6 0 0 0-12 0" />
						<circle cx="12" cy="10" r="4" />
						<circle cx="12" cy="12" r="10" />
					</svg>
				</button>

				{#if userOpen}
					<div class="user-dropdown nav-panel" role="dialog" aria-labelledby="account-heading">
						<div class="panel-heading">
							<h2 id="account-heading">{authUser ? "My Account" : "Sign In"}</h2>
							<button class="panel-close" aria-label="Close account" onclick={dismissPanel}><Icon name="close" /></button>
						</div>
						{#if authUser}
							<p class="user-meta">{authUser.email}</p>
							<label>
								Username
								<input type="text" placeholder="Your author name" value={usernameInput} oninput={(event) => (usernameInput = event.currentTarget.value)} />
							</label>
							<p class={`user-access ${authAccessLoading ? "is-loading" : authAccessAllowed ? "is-enabled" : authAccessChecked ? "is-denied" : ""}`}>
								{#if authAccessLoading}
									Checking editor access...
								{:else if authAccessAllowed}
									Editor access enabled
								{:else if authAccessChecked}
									Editor access not granted
								{:else}
									Editor access pending
								{/if}
							</p>
							<div class="user-actions inline half flex-wrap">
								<button type="button" class="primary" onclick={handleUsernameSave} disabled={usernameSaving || String(usernameInput || "").trim() === String(authUser?.username || "").trim()}>
									{usernameSaving ? "Saving..." : "Save Username"}
								</button>
								<button type="button" onclick={onLogout}>Sign Out</button>
							</div>
						{:else}
							<p>Enter your registered email to receive a sign-in link.</p>
							<form onsubmit={event => { event.preventDefault(); if (authEnabled && !authLoading) onSendMagicLink(); }}>
								<label>
									Email
									<input type="email" required autocomplete="email" placeholder="you@example.com" value={authEmail} oninput={(event) => onAuthEmailInput(event.currentTarget.value)} />
								</label>
								<div class="user-actions inline half flex-wrap">
									{#if authEnabled}
										<button type="submit" class="primary" disabled={authLoading}>
											{authLoading ? "Sending..." : "Send Sign-In Link"}
										</button>
									{/if}
								</div>
							</form>
							<p class="register">Need an account? Message Coiot to register.</p>
							{#if !authEnabled}
								<p class="user-message">Sign in is unavailable on this site.</p>
							{/if}
						{/if}
						{#if authMessage}
							<p class="user-message" role="status" aria-live="polite">{authMessage}</p>
						{/if}

						{#if !authEnabled && authAccessDebug}
							<p class="user-message user-message--debug">Access checks: {authAccessDebug}</p>
						{/if}

					</div>
				{/if}
			</div>

			<div class="help-wrap relative" bind:this={helpWrapEl}>
				<button
					type="button"
					class="help-trigger"
					aria-label="Help and keyboard shortcuts"
					aria-haspopup="dialog"
					aria-expanded={helpOpen}
					onclick={() => togglePanel(true)}
				>
					<svg class="help-icon" viewBox="0 0 640 640" aria-hidden="true">
						<path
							d="M224 224C224 171 267 128 320 128C373 128 416 171 416 224C416 266.7 388.1 302.9 349.5 315.4C321.1 324.6 288 350.7 288 392L288 416C288 433.7 302.3 448 320 448C337.7 448 352 433.7 352 416L352 392C352 390.3 352.6 387.9 355.5 384.7C358.5 381.4 363.4 378.2 369.2 376.3C433.5 355.6 480 295.3 480 224C480 135.6 408.4 64 320 64C231.6 64 160 135.6 160 224C160 241.7 174.3 256 192 256C209.7 256 224 241.7 224 224zM320 576C342.1 576 360 558.1 360 536C360 513.9 342.1 496 320 496C297.9 496 280 513.9 280 536C280 558.1 297.9 576 320 576z"
						/>
					</svg>
				</button>

				{#if helpOpen}
					<div class="help-dropdown nav-panel" role="dialog" aria-labelledby="help-heading">
						<div class="panel-heading">
							<h2 id="help-heading">Quick Help</h2>
							<button class="panel-close" aria-label="Close help" onclick={dismissPanel}><Icon name="close" /></button>
						</div>
						{@render shortcuts("General", generalShortcuts(currentPath))}
						{#if pageShortcuts[resourcePath]}
							{@render shortcuts(resource?.label || "On this page", pageShortcuts[resourcePath])}
						{/if}
					</div>
				{/if}
			</div>
		</div>
	</div>
</header>

<style>
	.navbar {
		z-index: 20;
		container: navbar / inline-size;
		display: flex;
		justify-content: space-between;
		gap: clamp(0.75rem, 1.5cqi, 1.15rem);
		background: var(--navbar-bg);
		box-shadow: 0 2px 4px var(--shadow-soft);
		border: 1px solid var(--panel-border);
		border-radius: 0.85rem;
		padding-block: 0.75rem 0.615rem;
		padding-inline: clamp(0.8rem, 1.75cqi, 1rem);
	}

	.brand {
		min-inline-size: 0;
		inline-size: fit-content;
		flex: 0 1 auto;
		gap: 0.75rem;
	}

	.brand-logo {
		inline-size: 40px;
		block-size: 40px;
		min-inline-size: 40px;
		min-block-size: 40px;
		flex: 0 0 40px;
		border-radius: 0.5rem;
		object-fit: contain;
	}

	.brand-overline {
		color: var(--muted-ink);
		font-size: 0.75rem;
		letter-spacing: 0.12em;
	}

	.brand-overline,
	.brand-title {
		white-space: pre;
		line-height: 1.15;
		margin-block: 0;
	}

	.brand-title {
		color: var(--ink);
		font-size: 1.125rem;
		font-weight: 700;
		padding-block-start: 0.5rem;
	}

	.nav-tools {
		min-inline-size: 0;
		flex: 1 1 auto;
		justify-content: flex-end;
		gap: clamp(0.45rem, 1cqi, 0.7rem);
	}

	.page-nav-shell {
		z-index: 5;
		min-inline-size: 0;
		flex: 0 1 auto;
	}

	.nav-menu-trigger:focus-visible,
	.nav-close:focus-visible,
	.nav-start a:focus-visible,
	.social-trigger:focus-visible,
	.help-trigger:focus-visible,
	.user-trigger:focus-visible,
	.user-actions button:focus-visible,
	.user-dropdown input:focus-visible {
		outline: 2px solid var(--tone, var(--accent-soft));
		outline-offset: 2px;
		border-color: var(--tone, var(--accent-soft));
	}

	.social-trigger,
	.help-trigger,
	.user-trigger,
	.user-actions button {
		color: var(--ink);
		font: inherit;
		background: var(--control-bg);
		border: 1px solid var(--panel-border);
		border-radius: 0.55rem;
		padding-block: 0.42rem;
		padding-inline: 0.62rem;
		transition:
			background 150ms ease,
			border-color 150ms ease,
			color 150ms ease;
		cursor: pointer;
	}

	.nav-menu-label {
		white-space: pre;
		font-size: 0.95rem;
	}

	.nav-menu-label { color: var(--ink); font-weight: 700; }

	.nav-group-panel-kicker,
	.nav-menu-copy {
		text-transform: uppercase;
		font-size: 0.8rem;
		letter-spacing: 0.12em;
	}

	.nav-menu-copy, .nav-group-panel-kicker { color: var(--muted-ink); }

	.nav-actions {
		flex: 0 0 auto;
		gap: clamp(0.35rem, 0.8cqi, 0.5rem);
	}

	.help-trigger,
	.social-trigger {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		text-decoration: none;
		padding-inline: 0.48rem;
	}

	.social-trigger,
	.help-trigger,
	.user-trigger {
		color: var(--ink);
	}

	.social-trigger:hover,
	.help-trigger:hover,
	.user-trigger:hover {
		background: color-mix(in oklch, var(--ink) 8%, var(--control-bg));
		border-color: var(--panel-border);
	}

	.social-icon,
	.help-icon {
		inline-size: 1rem;
		block-size: 1rem;
		fill: currentColor;
	}

	.user-trigger {
		display: inline-flex;
		justify-content: center;
		align-items: center;
		padding-inline: 0.48rem;
	}

	.user-icon {
		inline-size: 1rem;
		block-size: 1rem;
		color: var(--ink);
	}

	.nav-panel {
		--tone: var(--surface-highlight, var(--accent-soft));
		position: fixed;
		z-index: 5;
		top: var(--panel-top);
		right: var(--panel-right);
		width: min(23rem, 100vw - 2 * var(--panel-right));
		max-height: calc(100dvh - var(--panel-top) - .65rem);
		overflow: auto;
		overscroll-behavior: contain;
		display: grid;
		gap: .85rem;
		padding: 1rem;
		color: var(--ink);
		background: linear-gradient(150deg, color-mix(in srgb, var(--tone) 5%, #1e1d20), #19191b 70%);
		border: 1px solid color-mix(in srgb, var(--tone) 36%, var(--panel-border));
		border-radius: .95rem;
		box-shadow: 0 16px 36px #0009;
		font-size: .9rem;
		overflow-wrap: anywhere;
	}
	.navbar.is-tool .nav-panel { --tone: var(--accent-soft); }
	.panel-heading, .help-list li { display:flex; align-items:center; justify-content:space-between; gap:.8rem; }
	.panel-heading { border-bottom:1px solid var(--panel-border); padding-bottom:.65rem; }
	.panel-heading h2 { font:700 1.12rem var(--font-heading); margin:0; }
	.panel-close {
		display:grid; place-items:center; width:2rem; height:2rem; cursor:pointer;
		color:var(--ink); border:1px solid var(--panel-border); border-radius:.55rem; background:var(--control-bg);
	}
	.panel-close:focus-visible { outline:2px solid var(--tone); outline-offset:2px; }
	.panel-close:hover, .user-actions button:hover { border-color: var(--tone); }
	.nav-panel h3 { color:var(--tone); font:800 .88rem var(--font-body); margin:0 0 .4rem; }
	.help-list { display:grid; gap:.35rem; padding:0; margin:0; list-style:none; }
	.help-list li { min-height:1.85rem; }
	.help-list kbd {
		flex:none; min-width:1.8rem; text-align:center; padding:.16rem .45rem;
		font:600 .8rem/1.4 ui-monospace, monospace; color:var(--ink);
		background:#29292c; border:1px solid #49494b; border-radius:.38rem; box-shadow:0 1px 0 #111;
	}
	.user-dropdown p { margin:0; line-height:1.5; color:var(--muted-ink); }
	.user-dropdown label, .user-dropdown form { display:grid; gap:.45rem; min-width:0; }
	.user-dropdown label { font-weight:700; }
	.user-dropdown input {
		min-width:0; width:100%; padding:.6rem; font:400 1rem var(--font-body);
		color:var(--ink); border:1px solid var(--panel-border); border-radius:.55rem; background:var(--input-bg);
	}
	.user-actions button { font-weight:800; min-height:2.4rem; }
	.user-actions button.primary {
		color:var(--tone); border-color:color-mix(in srgb,var(--tone) 60%,var(--panel-border));
		background:color-mix(in srgb,var(--tone) 10%,#202022);
	}
	.user-actions button.primary:hover { border-color:var(--tone); }
	.user-actions button:disabled { opacity:.55; cursor:default; }
	form .user-actions button { width:100%; margin-top:.25rem; }
	.register, .user-message, .user-access { font-size:.84rem; }
	.register, .user-access { border-top:1px solid var(--panel-border); padding-top:.75rem; }
	.user-dropdown .is-enabled { color:#a9e6bb; }
	.user-dropdown .is-denied { color:#f4bd94; }
	@media (width <= 550px) {
		.nav-panel { width:auto; left:var(--panel-right); }
	}

	.nav-menu-text {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: .15rem .75rem;
	}

	.nav-menu-trigger :global(svg) { flex: none; }

	.nav-menu-trigger {
		inline-size: fit-content;
		min-inline-size: 0;
		max-inline-size: 100%;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 0.55rem;
		color: var(--ink);
		font: inherit;
		text-align: left;
		border-radius: 0.78rem;
		padding-block: 0.56rem;
		padding-inline: 0.72rem;
		transition:
			background 160ms ease,
			border-color 160ms ease,
			transform 160ms ease,
			box-shadow 160ms ease;
		cursor: pointer;

		.nav-menu-copy {
			display: inline;
			flex: 0 0 auto;
			white-space: nowrap;
			font-size: 0.63rem;
			letter-spacing: 0.1em;
		}

		&.nav-menu-trigger-primary {
			background:
				radial-gradient(circle at 100% 0, color-mix(in oklch, var(--accent) 10%, transparent) 0%, transparent 42%),
				linear-gradient(145deg, color-mix(in oklch, var(--control-bg) 82%, black) 0%, color-mix(in oklch, var(--control-bg) 72%, black 28%) 100%);
			box-shadow:
				inset 0 1px 0 color-mix(in oklch, white 10%, transparent),
				0 6px 16px color-mix(in oklch, var(--shadow-soft) 70%, transparent);
			border: 1px solid color-mix(in oklch, var(--accent) 80%, var(--panel-border));
			border-radius: 0.9rem;
		}

		&.nav-menu-trigger-primary:hover {
			background: color-mix(in oklch, var(--control-bg) 80%, black) !important;
			box-shadow:
				inset 0 1px 0 color-mix(in oklch, white 12%, transparent),
				0 8px 12px color-mix(in oklch, var(--shadow-soft) 80%, transparent);
			border-color: color-mix(in oklch, var(--accent) 80%, var(--panel-border));
			transform: translateY(0) !important;
		}

		&.nav-menu-trigger-primary.is-open {
			background: color-mix(in oklch, var(--control-bg) 70%, black);
			box-shadow:
				inset 0 1px 0 color-mix(in oklch, white 14%, transparent),
				0 8px 12px color-mix(in oklch, var(--shadow-soft) 80%, transparent);
			border-color: color-mix(in oklch, var(--accent) 90%, var(--panel-border));
			transform: translateY(-1px);
		}
	}

	.page-nav {
		--top: clamp(.5rem, var(--page-nav-top), 100dvh - 14rem);
		position: fixed;
		inset-block-start: var(--top);
		inset-inline: 0;
		margin-inline: auto;
		inline-size: min(84rem, 95vw);
		max-block-size: calc(100dvh - var(--top) - .75rem);
		display: none;
		grid-template-rows: auto minmax(0, 1fr);
		background:
			radial-gradient(ellipse at top right, color-mix(in srgb, var(--accent) 9%, transparent), transparent 45%),
			#171616;
		box-shadow: 0 14px 32px #000a;
		border: 1px solid color-mix(in srgb, var(--accent) 40%, var(--panel-border));
		border-radius: 1rem;
		overflow: hidden;

		&.is-open {
			display: grid;
		}
	}

	.page-nav-header {
		display: flex;
		align-items: center;
		gap: .5rem 1rem;
		padding: .55rem .8rem .55rem 1.1rem;
		border-block-end: 1px solid var(--panel-border);
	}

	.nav-group-panel-kicker {
		flex: 1;
		font-weight: 700;
	}

	.nav-start {
		font-size: .875rem;
		color: var(--muted-ink);
		text-wrap: balance;
	}

	.nav-start a {
		color: var(--surface-generator-highlight-strong);
		font-weight: 700;
		text-underline-offset: .18em;
	}

	.nav-close {
		display: grid;
		place-items: center;
		width: 2.125rem;
		aspect-ratio: 1;
		cursor: pointer;
		background: var(--control-bg);
		border: 1px solid var(--panel-border);
		border-radius: .6rem;
	}

	.page-nav-sections {
		padding: .85rem 1.1rem 1.1rem;
		overflow-y: auto;
		overscroll-behavior: contain;
		scroll-padding-block: .85rem;
	}

	@media (980px < width <= 1120px) {
		.nav-menu-text { flex-direction: column; }
	}

	@media (width <= 980px) {
		.nav-menu-label {
			white-space: normal;
		}
	}

	@media (width <= 42rem) {
		.nav-group-panel-kicker {
			display: none;
		}

		.page-nav-header {
			justify-content: space-between;
			padding: .45rem .65rem;
		}

		.nav-close {
			width: 2.5rem;
			flex: none;
		}

		.page-nav-sections {
			padding: .65rem;
		}
	}

	@media (width <= 550px) {
		.navbar {
			padding: 0.5rem;
		}

		.nav-menu-trigger {
			padding-block: 0.52rem;
			padding-inline: 0.62rem;
		}

		.nav-actions {
			gap: 0.25rem;

			.social-trigger {
				padding: 0.3rem;
			}
		}
	}

	@media (width <= 980px) {
		.navbar {
			display: grid;
			grid-template-columns: minmax(0, 1fr) auto;
			grid-template-areas:
				"brand actions"
				"trigger trigger";
			align-items: start;
		}

		.brand {
			grid-area: brand;
			gap: clamp(0.55rem, 1.4vw, 0.75rem);
		}

		.brand-overline {
			font-size: clamp(0.68rem, 0.9vw, 0.75rem);
			letter-spacing: clamp(0.08em, 0.18vw, 0.12em);
		}

		.brand-title {
			font-size: clamp(1rem, 2.2vw, 1.125rem);
			padding-block-start: clamp(0.22rem, 0.6vw, 0.5rem);
		}

		.nav-tools {
			display: contents;
		}

		.page-nav-shell {
			inline-size: 100%;
			grid-area: trigger;
			justify-self: stretch;
		}

		.nav-menu-trigger {
			inline-size: 100%;
		}

		.nav-actions {
			grid-area: actions;
			justify-content: flex-end;
			flex-wrap: wrap;
			padding-block-start: 0.15rem;
		}
	}

	@media (width <= 550px) {
		.brand {
			align-items: center;
		}

		.brand-title,
		.brand-overline {
			white-space: normal;
			overflow-wrap: anywhere;
		}
	}

	@media (width <= 430px) {
		.brand-overline {
			display: none;
		}
	}

	@media (width <= 350px) {
		.brand-title {
			display: none;
		}
	}
</style>
